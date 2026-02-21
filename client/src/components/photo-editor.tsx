import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { X, RotateCw, Check } from 'lucide-react';

interface PhotoEditorProps {
  imageFile: File;
  onSave: (editedBlob: Blob) => void;
  onCancel: () => void;
  aspectRatios?: { label: string; value: number | null }[];
}

const FILTER_PRESETS = [
  { name: 'None', brightness: 0, contrast: 0, saturation: 0, sepia: 0, hueRotate: 0 },
  { name: 'Vivid', brightness: 5, contrast: 15, saturation: 30, sepia: 0, hueRotate: 0 },
  { name: 'Warm', brightness: 5, contrast: 0, saturation: 10, sepia: 20, hueRotate: 0 },
  { name: 'Cool', brightness: 0, contrast: 10, saturation: -10, sepia: 0, hueRotate: 15 },
  { name: 'B&W', brightness: 0, contrast: 0, saturation: -100, sepia: 0, hueRotate: 0 },
  { name: 'Vintage', brightness: -5, contrast: 10, saturation: -20, sepia: 30, hueRotate: 0 },
  { name: 'Dramatic', brightness: -10, contrast: 30, saturation: 10, sepia: 0, hueRotate: 0 },
  { name: 'Soft', brightness: 10, contrast: -15, saturation: -5, sepia: 0, hueRotate: 0 },
  { name: 'Glow', brightness: 15, contrast: -5, saturation: 15, sepia: 0, hueRotate: 0 },
];

const V2_FILTER_PRESETS = [
  { id: 'none', label: 'Original', filter: '' },
  { id: 'neon_glass', label: 'Neon Glass', filter: 'contrast(1.2) saturate(1.3) brightness(0.95) hue-rotate(10deg)' },
  { id: 'midnight', label: 'Midnight', filter: 'contrast(1.1) saturate(0.8) brightness(0.85) hue-rotate(-20deg)' },
  { id: 'warm_film', label: 'Warm Film', filter: 'contrast(1.05) saturate(1.1) sepia(0.3)' },
  { id: 'clean', label: 'Clean', filter: 'contrast(1.15) saturate(0.9) brightness(1.1)' },
  { id: 'vivid', label: 'Vivid', filter: 'contrast(1.3) saturate(1.5) brightness(1.05)' },
  { id: 'mono', label: 'Mono', filter: 'saturate(0) contrast(1.2) brightness(1.05)' },
];

const CROP_PRESETS = [
  { label: 'Free', value: null },
  { label: '1:1', value: 1 },
  { label: '4:5', value: 4 / 5 },
  { label: '9:16', value: 9 / 16 },
];

export default function PhotoEditor({ imageFile, onSave, onCancel }: PhotoEditorProps) {
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [saturation, setSaturation] = useState(0);
  const [sepia, setSepia] = useState(0);
  const [hueRotate, setHueRotate] = useState(0);
  const [rotation, setRotation] = useState(0);
  const [activeFilter, setActiveFilter] = useState('None');
  const [activeV2Filter, setActiveV2Filter] = useState('none');
  const [activeTab, setActiveTab] = useState<'filters' | 'adjust' | 'presets'>('filters');
  const [activeCrop, setActiveCrop] = useState<number | null>(null);
  const [imageUrl, setImageUrl] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const filterThumbnailsRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    const url = URL.createObjectURL(imageFile);
    setImageUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const v2FilterStr = useMemo(() => {
    const preset = V2_FILTER_PRESETS.find(p => p.id === activeV2Filter);
    return preset?.filter || '';
  }, [activeV2Filter]);

  const cssFilter = useMemo(() => {
    const base = `brightness(${100 + brightness}%) contrast(${100 + contrast}%) saturate(${100 + saturation}%) sepia(${sepia}%) hue-rotate(${hueRotate}deg)`;
    return v2FilterStr ? `${base} ${v2FilterStr}` : base;
  }, [brightness, contrast, saturation, sepia, hueRotate, v2FilterStr]);

  const applyPreset = (preset: typeof FILTER_PRESETS[0]) => {
    setBrightness(preset.brightness);
    setContrast(preset.contrast);
    setSaturation(preset.saturation);
    setSepia(preset.sepia);
    setHueRotate(preset.hueRotate);
    setActiveFilter(preset.name);
  };

  const handleRotate = () => {
    setRotation((r) => (r + 90) % 360);
  };

  const generateFilterThumbnail = useCallback((preset: typeof FILTER_PRESETS[0]) => {
    if (filterThumbnailsRef.current.has(preset.name)) {
      return filterThumbnailsRef.current.get(preset.name)!;
    }

    const thumbnail = document.createElement('canvas');
    thumbnail.width = 60;
    thumbnail.height = 60;
    const ctx = thumbnail.getContext('2d');
    if (!ctx || !imageUrl) return '';

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const scale = Math.max(
        thumbnail.width / img.width,
        thumbnail.height / img.height
      );
      const x = (thumbnail.width - img.width * scale) / 2;
      const y = (thumbnail.height - img.height * scale) / 2;

      ctx.filter = `brightness(${100 + preset.brightness}%) contrast(${100 + preset.contrast}%) saturate(${100 + preset.saturation}%) sepia(${preset.sepia}%) hue-rotate(${preset.hueRotate}deg)`;
      ctx.drawImage(img, x, y, img.width * scale, img.height * scale);
    };
    img.src = imageUrl;

    const dataUrl = thumbnail.toDataURL('image/jpeg', 0.85);
    filterThumbnailsRef.current.set(preset.name, dataUrl);
    return dataUrl;
  }, [imageUrl]);

  const handleSave = useCallback(async () => {
    if (!imageUrl || isSaving) return;
    setIsSaving(true);

    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = imageUrl;

      await new Promise((resolve) => {
        img.onload = resolve;
      });

      const isRotated90 = rotation === 90 || rotation === 270;
      const w = isRotated90 ? img.height : img.width;
      const h = isRotated90 ? img.width : img.height;

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        throw new Error('Canvas context unavailable');
      }

      ctx.filter = cssFilter;
      ctx.translate(w / 2, h / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);

      canvas.toBlob(
        (blob) => {
          if (blob) {
            onSave(blob);
          }
          setIsSaving(false);
        },
        'image/jpeg',
        0.9
      );
    } catch (error) {
      console.error('Failed to save image:', error);
      setIsSaving(false);
    }
  }, [imageUrl, cssFilter, rotation, onSave, isSaving]);

  const rotationTransform = `rotate(${rotation}deg)`;

  return (
    <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-xl flex flex-col">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-white/10">
        <button
          onClick={onCancel}
          className="p-2 hover:bg-white/10 rounded-lg transition-colors"
          aria-label="Cancel"
        >
          <X className="w-5 h-5 text-white" />
        </button>
        <h1 className="text-white text-lg font-semibold">Edit Photo</h1>
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="p-2 hover:bg-cyan-500/20 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          aria-label="Save"
        >
          <Check className="w-5 h-5 text-cyan-400" />
        </button>
      </div>

      {/* Main Preview Area */}
      <div className="flex-1 flex items-center justify-center overflow-hidden px-4 py-6">
        {imageUrl && (
          <div className="relative max-w-lg max-h-full flex items-center justify-center">
            <img
              src={imageUrl}
              alt="Editing preview"
              style={{
                filter: cssFilter,
                transform: rotationTransform,
              }}
              className="max-w-full max-h-full object-contain rounded-xl shadow-2xl"
            />
            
            {/* Aspect ratio guides */}
            {activeCrop && activeCrop !== null && (
              <div
                className="absolute border-2 border-cyan-400/30 rounded pointer-events-none"
                style={{
                  aspectRatio: activeCrop,
                }}
              />
            )}
          </div>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="border-t border-white/10 bg-black/50 backdrop-blur-md">
        {/* Rotate & Crop Toolbar */}
        <div className="px-4 py-3 flex items-center justify-between gap-2 border-b border-white/5">
          <button
            onClick={handleRotate}
            className="p-2 hover:bg-white/10 rounded-lg transition-colors"
            title="Rotate 90°"
          >
            <RotateCw className="w-4 h-4 text-white" />
          </button>

          <div className="flex gap-2 overflow-x-auto pb-2">
            {CROP_PRESETS.map((preset) => (
              <button
                key={preset.label}
                onClick={() => setActiveCrop(preset.value)}
                className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                  activeCrop === preset.value
                    ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-400'
                    : 'bg-white/10 text-white/60 hover:bg-white/20'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-white/10">
          <button
            onClick={() => setActiveTab('filters')}
            className={`flex-1 py-3 text-center font-medium transition-colors border-b-2 ${
              activeTab === 'filters'
                ? 'text-cyan-400 border-cyan-400'
                : 'text-white/60 border-transparent hover:text-white/80'
            }`}
          >
            Filters
          </button>
          <button
            onClick={() => setActiveTab('presets')}
            className={`flex-1 py-3 text-center font-medium transition-colors border-b-2 ${
              activeTab === 'presets'
                ? 'text-cyan-400 border-cyan-400'
                : 'text-white/60 border-transparent hover:text-white/80'
            }`}
          >
            Presets
          </button>
          <button
            onClick={() => setActiveTab('adjust')}
            className={`flex-1 py-3 text-center font-medium transition-colors border-b-2 ${
              activeTab === 'adjust'
                ? 'text-cyan-400 border-cyan-400'
                : 'text-white/60 border-transparent hover:text-white/80'
            }`}
          >
            Adjust
          </button>
        </div>

        {/* Tab Content */}
        <div className="px-4 py-4 max-h-40 overflow-y-auto">
          {activeTab === 'filters' && (
            <div className="flex gap-3 overflow-x-auto pb-2">
              {FILTER_PRESETS.map((preset) => {
                const thumbUrl = generateFilterThumbnail(preset);
                return (
                  <button
                    key={preset.name}
                    onClick={() => applyPreset(preset)}
                    className={`flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 transition-[border-color,box-shadow] ${
                      activeFilter === preset.name
                        ? 'border-cyan-400 shadow-lg shadow-cyan-400/20'
                        : 'border-white/10 hover:border-white/30'
                    }`}
                    title={preset.name}
                  >
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={preset.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-white/5" />
                    )}
                    <span className="sr-only">{preset.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {activeTab === 'presets' && (
            <div className="flex gap-3 overflow-x-auto pb-2">
              {V2_FILTER_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => setActiveV2Filter(preset.id)}
                  className={`flex-shrink-0 flex flex-col items-center gap-1.5 transition-colors`}
                >
                  <div
                    className={`w-16 h-16 rounded-lg overflow-hidden border-2 transition-[border-color,box-shadow] ${
                      activeV2Filter === preset.id
                        ? 'border-cyan-400 shadow-lg shadow-cyan-400/20'
                        : 'border-white/10 hover:border-white/30'
                    }`}
                  >
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        alt={preset.label}
                        className="w-full h-full object-cover"
                        style={{ filter: preset.filter || undefined }}
                      />
                    ) : (
                      <div className="w-full h-full bg-white/5" />
                    )}
                  </div>
                  <span className={`text-[10px] font-medium ${
                    activeV2Filter === preset.id ? 'text-cyan-400' : 'text-white/60'
                  }`}>
                    {preset.label}
                  </span>
                </button>
              ))}
            </div>
          )}

          {activeTab === 'adjust' && (
            <div className="space-y-4">
              <div>
                <label className="text-xs text-white/60 font-medium block mb-2">
                  Brightness: {brightness > 0 ? '+' : ''}{brightness}
                </label>
                <input
                  type="range"
                  min="-100"
                  max="100"
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="w-full h-2 bg-white/20 rounded-lg appearance-none cursor-pointer slider"
                />
              </div>

              <div>
                <label className="text-xs text-white/60 font-medium block mb-2">
                  Contrast: {contrast > 0 ? '+' : ''}{contrast}
                </label>
                <input
                  type="range"
                  min="-100"
                  max="100"
                  value={contrast}
                  onChange={(e) => setContrast(Number(e.target.value))}
                  className="w-full h-2 bg-white/20 rounded-lg appearance-none cursor-pointer slider"
                />
              </div>

              <div>
                <label className="text-xs text-white/60 font-medium block mb-2">
                  Saturation: {saturation > 0 ? '+' : ''}{saturation}
                </label>
                <input
                  type="range"
                  min="-100"
                  max="100"
                  value={saturation}
                  onChange={(e) => setSaturation(Number(e.target.value))}
                  className="w-full h-2 bg-white/20 rounded-lg appearance-none cursor-pointer slider"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <canvas ref={canvasRef} className="hidden" />

      <style>{`
        .slider::-webkit-slider-thumb {
          appearance: none;
          width: 18px;
          height: 18px;
          border-radius: 50%;
          background: linear-gradient(135deg, #43d5ff, #6f7cff);
          cursor: pointer;
          border: 2px solid rgba(255, 255, 255, 0.3);
          box-shadow: 0 0 12px rgba(67, 213, 255, 0.5);
        }

        .slider::-moz-range-thumb {
          width: 18px;
          height: 18px;
          border-radius: 50%;
          background: linear-gradient(135deg, #43d5ff, #6f7cff);
          cursor: pointer;
          border: 2px solid rgba(255, 255, 255, 0.3);
          box-shadow: 0 0 12px rgba(67, 213, 255, 0.5);
        }

        .slider::-moz-range-track {
          background: transparent;
          border: none;
        }

        .slider::-webkit-slider-runnable-track {
          background: transparent;
        }
      `}</style>
    </div>
  );
}
