import { useState, useRef, useEffect, useCallback } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogOverlay } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  X,
  Zap,
  ZapOff,
  SwitchCamera,
  ImageIcon,
  Camera,
  Sparkles,
  RotateCcw,
  Check,
  Clock,
  Eye,
  Users,
  Lock
} from 'lucide-react';
import { useCameraStream } from './hooks/useCameraStream';
import { FILTER_PRESETS, applyFilterPreset, getFilterById, type FilterPreset } from './utils/filters';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { getVenues } from '@/lib/api';
import type { Venue } from '@shared/schema';

export interface CameraOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onStoryCreated?: () => void;
}

type OverlayMode = 'capture' | 'preview' | 'details';
type PrivacySetting = 'public' | 'followers' | 'private';

export function CameraOverlay({ isOpen, onClose, onStoryCreated }: CameraOverlayProps) {
  const [mode, setMode] = useState<OverlayMode>('capture');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [selectedFilter, setSelectedFilter] = useState<FilterPreset>(FILTER_PRESETS[0]);
  const [showFilters, setShowFilters] = useState(false);
  const [flashEnabled, setFlashEnabled] = useState(false);
  const [caption, setCaption] = useState('');
  const [venueId, setVenueId] = useState<string>('');
  const [privacy, setPrivacy] = useState<PrivacySetting>('public');
  const [expiration, setExpiration] = useState('24');
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const {
    stream,
    isActive,
    error: cameraError,
    permissionDenied,
    currentFacing,
    startCamera,
    stopCamera,
    switchCamera,
    captureFrame
  } = useCameraStream();

  const { data: venues = [] } = useQuery<Venue[]>({
    queryKey: ['/api/venues'],
    queryFn: () => getVenues(),
    enabled: isOpen
  });

  const createStoryMutation = useMutation({
    mutationFn: async (data: { imageUrl: string; caption?: string; venueId?: number; privacy?: string; expiresInHours?: number }) => {
      const res = await apiRequest('POST', '/api/stories', data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/stories'] });
      onStoryCreated?.();
      handleClose();
    }
  });

  useEffect(() => {
    if (isOpen && mode === 'capture' && !capturedImage) {
      startCamera();
    }
  }, [isOpen, mode, capturedImage, startCamera]);

  useEffect(() => {
    if (stream && videoRef.current) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      resetState();
    }
  }, [isOpen, stopCamera]);

  const resetState = () => {
    setMode('capture');
    setCapturedImage(null);
    setSelectedFilter(FILTER_PRESETS[0]);
    setShowFilters(false);
    setCaption('');
    setVenueId('');
    setPrivacy('public');
    setExpiration('24');
  };

  const handleClose = () => {
    stopCamera();
    resetState();
    onClose();
  };

  const handleCapture = useCallback(() => {
    if (videoRef.current) {
      const dataUrl = captureFrame(videoRef.current);
      if (dataUrl) {
        stopCamera();
        setCapturedImage(dataUrl);
        setMode('preview');
      }
    }
  }, [captureFrame, stopCamera]);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        stopCamera();
        setCapturedImage(reader.result as string);
        setMode('preview');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRetake = () => {
    setCapturedImage(null);
    setSelectedFilter(FILTER_PRESETS[0]);
    setMode('capture');
    startCamera();
  };

  const handleUse = () => {
    setMode('details');
  };

  const handlePost = async () => {
    if (!capturedImage) return;

    await createStoryMutation.mutateAsync({
      imageUrl: capturedImage,
      caption: caption || undefined,
      venueId: venueId ? parseInt(venueId) : undefined,
      privacy,
      expiresInHours: parseInt(expiration)
    });
  };

  const handleFilterSelect = (filter: FilterPreset) => {
    setSelectedFilter(filter);
  };

  const renderCaptureMode = () => (
    <>
      <div className="relative flex-1 bg-black rounded-2xl overflow-hidden">
        {cameraError ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
            <div className="w-16 h-16 rounded-full bg-surface-1 flex items-center justify-center">
              <Camera className="w-8 h-8 text-muted-foreground" />
            </div>
            <p className="text-sm text-muted-foreground">{cameraError}</p>
            <Button
              variant="outline"
              className="camera-overlay-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <ImageIcon className="w-4 h-4 mr-2" />
              Upload Photo Instead
            </Button>
          </div>
        ) : (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
            style={{
              transform: currentFacing === 'user' ? 'scaleX(-1)' : 'none',
              ...applyFilterPreset(selectedFilter)
            }}
          />
        )}

        {showFilters && (
          <div className="absolute bottom-4 left-0 right-0 px-4">
            <div className="camera-overlay-filters-bar">
              {FILTER_PRESETS.map((filter) => (
                <button
                  key={filter.id}
                  onClick={() => handleFilterSelect(filter)}
                  className={`camera-overlay-filter-chip ${
                    selectedFilter.id === filter.id ? 'active' : ''
                  }`}
                >
                  {filter.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="camera-overlay-bottom-dock">
        <button
          className="camera-overlay-dock-btn"
          onClick={() => fileInputRef.current?.click()}
        >
          <ImageIcon className="w-6 h-6" />
        </button>

        <button
          className="camera-overlay-shutter"
          onClick={handleCapture}
          disabled={!isActive}
        >
          <div className="camera-overlay-shutter-inner" />
        </button>

        <button
          className={`camera-overlay-dock-btn ${showFilters ? 'active' : ''}`}
          onClick={() => setShowFilters(!showFilters)}
        >
          <Sparkles className="w-6 h-6" />
        </button>
      </div>
    </>
  );

  const renderPreviewMode = () => (
    <>
      <div className="relative flex-1 bg-black rounded-2xl overflow-hidden">
        {capturedImage && (
          <img
            src={capturedImage}
            alt="Captured"
            className="w-full h-full object-cover"
            style={applyFilterPreset(selectedFilter)}
          />
        )}

        {showFilters && (
          <div className="absolute bottom-4 left-0 right-0 px-4">
            <div className="camera-overlay-filters-bar">
              {FILTER_PRESETS.map((filter) => (
                <button
                  key={filter.id}
                  onClick={() => handleFilterSelect(filter)}
                  className={`camera-overlay-filter-chip ${
                    selectedFilter.id === filter.id ? 'active' : ''
                  }`}
                >
                  {filter.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center gap-3 p-4">
        <Button
          variant="outline"
          className="flex-1 camera-overlay-btn"
          onClick={handleRetake}
        >
          <RotateCcw className="w-4 h-4 mr-2" />
          Retake
        </Button>
        <Button
          className="flex-1 camera-overlay-btn-primary"
          onClick={handleUse}
        >
          <Check className="w-4 h-4 mr-2" />
          Use
        </Button>
      </div>

      <div className="px-4 pb-4">
        <button
          className={`camera-overlay-dock-btn-inline ${showFilters ? 'active' : ''}`}
          onClick={() => setShowFilters(!showFilters)}
        >
          <Sparkles className="w-5 h-5" />
          <span>Filters</span>
        </button>
      </div>
    </>
  );

  const renderDetailsMode = () => (
    <>
      <div className="relative h-48 bg-black rounded-2xl overflow-hidden mb-4">
        {capturedImage && (
          <img
            src={capturedImage}
            alt="Preview"
            className="w-full h-full object-cover"
            style={applyFilterPreset(selectedFilter)}
          />
        )}
      </div>

      <div className="space-y-4 flex-1 overflow-y-auto">
        <div>
          <label className="text-sm font-medium text-foreground mb-2 block">Caption</label>
          <Textarea
            placeholder="What's tonight's look?"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            className="camera-overlay-input resize-none"
            rows={2}
          />
        </div>

        <div>
          <label className="text-sm font-medium text-foreground mb-2 block">Tag Venue</label>
          <Select value={venueId} onValueChange={setVenueId}>
            <SelectTrigger className="camera-overlay-input">
              <SelectValue placeholder="Select a venue (optional)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No venue</SelectItem>
              {venues.map((venue) => (
                <SelectItem key={venue.id} value={venue.id.toString()}>
                  {venue.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="text-sm font-medium text-foreground mb-2 block">Who can see this?</label>
          <div className="flex gap-2">
            <button
              onClick={() => setPrivacy('public')}
              className={`camera-overlay-privacy-btn ${privacy === 'public' ? 'active' : ''}`}
            >
              <Eye className="w-4 h-4" />
              Public
            </button>
            <button
              onClick={() => setPrivacy('followers')}
              className={`camera-overlay-privacy-btn ${privacy === 'followers' ? 'active' : ''}`}
            >
              <Users className="w-4 h-4" />
              Followers
            </button>
            <button
              onClick={() => setPrivacy('private')}
              className={`camera-overlay-privacy-btn ${privacy === 'private' ? 'active' : ''}`}
            >
              <Lock className="w-4 h-4" />
              Private
            </button>
          </div>
        </div>

        <div>
          <label className="text-sm font-medium text-foreground mb-2 block">Expires in</label>
          <Select value={expiration} onValueChange={setExpiration}>
            <SelectTrigger className="camera-overlay-input">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="6">6 hours</SelectItem>
              <SelectItem value="12">12 hours</SelectItem>
              <SelectItem value="24">24 hours</SelectItem>
              <SelectItem value="48">48 hours</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex items-center gap-3 pt-4">
        <Button
          variant="outline"
          className="flex-1 camera-overlay-btn"
          onClick={() => setMode('preview')}
        >
          Back
        </Button>
        <Button
          className="flex-1 camera-overlay-btn-primary"
          onClick={handlePost}
          disabled={createStoryMutation.isPending}
        >
          {createStoryMutation.isPending ? 'Posting...' : 'Post Story'}
        </Button>
      </div>
    </>
  );

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogOverlay className="bg-black/90 backdrop-blur-sm" />
      <DialogContent className="camera-overlay-container">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileUpload}
        />

        <div className="camera-overlay-topbar">
          <button
            className="camera-overlay-icon-btn"
            onClick={handleClose}
          >
            <X className="w-6 h-6" />
          </button>

          {mode === 'capture' && isActive && (
            <>
              <button
                className={`camera-overlay-icon-btn ${flashEnabled ? 'active' : ''}`}
                onClick={() => setFlashEnabled(!flashEnabled)}
              >
                {flashEnabled ? <Zap className="w-5 h-5" /> : <ZapOff className="w-5 h-5" />}
              </button>

              <button
                className="camera-overlay-icon-btn"
                onClick={switchCamera}
              >
                <SwitchCamera className="w-5 h-5" />
              </button>
            </>
          )}
        </div>

        <div className="camera-overlay-content">
          {mode === 'capture' && renderCaptureMode()}
          {mode === 'preview' && renderPreviewMode()}
          {mode === 'details' && renderDetailsMode()}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default CameraOverlay;
