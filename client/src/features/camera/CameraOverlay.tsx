import { useState, useRef, useEffect, useCallback } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogOverlay } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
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
  Lock,
  Settings,
  Grid3X3,
  FlipHorizontal,
  Sliders,
  Video,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Building2,
  User
} from 'lucide-react';
import { useCameraStream, type CameraQuality } from './hooks/useCameraStream';
import { FILTER_PRESETS, applyFilterPreset, getFilterById, buildFilterString, serializeFilterMeta, DEFAULT_ADJUSTMENTS, type FilterPreset, type FilterAdjustments } from './utils/filters';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { getVenues, getManagedVenues } from '@/lib/api';
import type { Venue } from '@shared/schema';
import { featureFlags } from '@/lib/featureFlags';
import { isVideoFile, validateMedia, formatDuration, formatFileSize } from '@/lib/mediaUtils';
import { uploadMedia } from '@/lib/mediaService';
import { tryAwardStoryBadge } from '@/badges/badgeService';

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
  const [showSettings, setShowSettings] = useState(false);
  const [flashEnabled, setFlashEnabled] = useState(false);
  const [gridEnabled, setGridEnabled] = useState(false);
  const [mirrorSelfie, setMirrorSelfie] = useState(true);
  const [caption, setCaption] = useState('');
  const [venueId, setVenueId] = useState<string>('');
  const [privacy, setPrivacy] = useState<PrivacySetting>('public');
  const [expiration, setExpiration] = useState('24');
  const [isVideo, setIsVideo] = useState(false);
  const [videoDuration, setVideoDuration] = useState<number | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [adjustments, setAdjustments] = useState<FilterAdjustments>({ ...DEFAULT_ADJUSTMENTS });
  const [showAdjustments, setShowAdjustments] = useState(false);
  const [videoThumbnail, setVideoThumbnail] = useState<string | null>(null);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [thumbnailTime, setThumbnailTime] = useState(0.5);
  const [previewMuted, setPreviewMuted] = useState(false);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [clientRequestId] = useState(() => crypto.randomUUID());
  const [isPosting, setIsPosting] = useState(false);
  const [authorType, setAuthorType] = useState<'user' | 'venue'>('user');
  const [authorVenueId, setAuthorVenueId] = useState<number | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement>(null);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const thumbnailVideoRef = useRef<HTMLVideoElement | null>(null);
  
  const { toast: showToast } = useToast();
  
  const {
    stream,
    isActive,
    error: cameraError,
    permissionDenied,
    currentFacing,
    quality,
    isRecording,
    recordingDuration,
    startCamera,
    stopCamera,
    switchCamera,
    setQuality,
    captureFrame,
    startRecording,
    stopRecording,
    startCameraWithAudio,
    setOnAutoStop
  } = useCameraStream();

  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isHoldingRef = useRef(false);
  const holdCanceledRef = useRef(false);
  const [isPreparingRecord, setIsPreparingRecord] = useState(false);

  const { data: venues = [] } = useQuery<Venue[]>({
    queryKey: ['/api/venues'],
    queryFn: () => getVenues(),
    enabled: isOpen,
    staleTime: 30_000,
  });

  const { data: managedVenuesData } = useQuery({
    queryKey: ['/api/user/managed-venues'],
    queryFn: () => getManagedVenues(),
    enabled: isOpen
  });
  const managedVenues = managedVenuesData?.venues || [];

  const createStoryMutation = useMutation({
    mutationFn: async (data: { imageUrl: string; caption?: string; venueId?: number; privacy?: string; expiresInHours?: number; filterMeta?: string; audioMode?: string; clientRequestId?: string; authorType?: string; authorVenueId?: number | null }) => {
      const res = await apiRequest('POST', '/api/stories', data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/stories'] });
      tryAwardStoryBadge(isVideo);
      onStoryCreated?.();
      handleClose();
    },
    onError: (error: any) => {
      showToast({
        title: "Couldn't Post Story",
        description: error.message || "Something went wrong. Please try again.",
        variant: "destructive",
      });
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
    if (isVideo && capturedImage) {
      URL.revokeObjectURL(capturedImage);
    }
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    isHoldingRef.current = false;
    setIsPreparingRecord(false);
    setMode('capture');
    setCapturedImage(null);
    setSelectedFilter(FILTER_PRESETS[0]);
    setShowFilters(false);
    setShowSettings(false);
    setShowAdjustments(false);
    setAdjustments({ ...DEFAULT_ADJUSTMENTS });
    setCaption('');
    setVenueId('');
    setPrivacy('public');
    setExpiration('24');
    setIsVideo(false);
    setVideoDuration(null);
    setVideoFile(null);
    setImageFile(null);
    setVideoThumbnail(null);
    setThumbnailTime(0.5);
    setPreviewMuted(false);
    setPreviewPlaying(false);
    setIsPosting(false);
    setAuthorType('user');
    setAuthorVenueId(null);
  };

  const generateVideoThumbnail = useCallback((videoUrl: string, seekTime: number = 0.5): Promise<string | null> => {
    return new Promise((resolve) => {
      const video = document.createElement('video');
      video.crossOrigin = 'anonymous';
      video.muted = true;
      video.playsInline = true;
      video.preload = 'metadata';

      video.onloadedmetadata = () => {
        const clampedTime = Math.min(seekTime, video.duration - 0.1);
        video.currentTime = Math.max(0, clampedTime);
      };

      video.onseeked = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = video.videoWidth || 720;
          canvas.height = video.videoHeight || 1280;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
            resolve(dataUrl);
          } else {
            resolve(null);
          }
        } catch {
          resolve(null);
        }
        video.src = '';
        video.load();
      };

      video.onerror = () => resolve(null);
      video.src = videoUrl;
    });
  }, []);

  const handleClose = () => {
    stopCamera();
    resetState();
    onClose();
  };

  const getFilterCssString = (filter: FilterPreset): string => {
    return buildFilterString(filter, adjustments);
  };

  const handleCapture = useCallback(() => {
    if (videoRef.current) {
      const filterCss = buildFilterString(selectedFilter, adjustments);
      const dataUrl = captureFrame(videoRef.current, filterCss);
      if (dataUrl) {
        stopCamera();
        setCapturedImage(dataUrl);
        setMode('preview');
      }
    }
  }, [captureFrame, stopCamera, selectedFilter]);

  const processRecordedVideo = useCallback(async (blob: Blob, duration: number) => {
    const rawMime = blob.type || 'video/webm';
    const baseMime = rawMime.split(';')[0].trim();
    const ext = baseMime.includes('mp4') ? 'mp4' : 'webm';
    const file = new File([blob], `story-video.${ext}`, { type: baseMime });

    if (featureFlags.enableMediaStackV1) {
      const validation = await validateMedia(file, 'story');
      if (!validation.valid) {
        showToast({ title: "Invalid Video", description: validation.error || "Video validation failed", variant: "destructive" });
        startCamera();
        return;
      }
    }

    setIsVideo(true);
    setVideoFile(file);
    setVideoDuration(duration);
    const url = URL.createObjectURL(blob);
    setCapturedImage(url);
    const thumb = await generateVideoThumbnail(url);
    if (thumb) setVideoThumbnail(thumb);
    setMode('preview');
    stopCamera();
  }, [stopCamera, startCamera, showToast, generateVideoThumbnail]);

  const handleRecordStop = useCallback(async () => {
    const result = await stopRecording();
    if (!result) return;
    await processRecordedVideo(result.blob, result.duration);
  }, [stopRecording, processRecordedVideo]);

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    if (!isActive) return;
    e.preventDefault();
    isHoldingRef.current = false;
    holdCanceledRef.current = false;

    holdTimerRef.current = setTimeout(async () => {
      if (holdCanceledRef.current) return;
      isHoldingRef.current = true;
      setIsPreparingRecord(true);

      const hasAudio = stream?.getAudioTracks().length && stream.getAudioTracks().length > 0;
      if (!hasAudio) {
        await startCameraWithAudio();
      }

      if (holdCanceledRef.current) {
        setIsPreparingRecord(false);
        return;
      }

      setIsPreparingRecord(false);
      setOnAutoStop((result: { blob: Blob; duration: number }) => {
        processRecordedVideo(result.blob, result.duration);
      });
      startRecording();
    }, 300);
  }, [isActive, stream, startCameraWithAudio, startRecording, setOnAutoStop, processRecordedVideo]);

  const handlePointerUp = useCallback(() => {
    holdCanceledRef.current = true;
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }

    if (isRecording) {
      handleRecordStop();
    } else if (!isHoldingRef.current && !isPreparingRecord) {
      handleCapture();
    }
    isHoldingRef.current = false;
  }, [isRecording, isPreparingRecord, handleRecordStop, handleCapture]);

  const handlePointerLeaveOrCancel = useCallback(() => {
    holdCanceledRef.current = true;
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (isRecording) {
      handleRecordStop();
    }
  }, [isRecording, handleRecordStop]);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current) {
        clearTimeout(holdTimerRef.current);
      }
    };
  }, []);

  const formatRecordingTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    if (featureFlags.enableMediaStackV1 && isVideoFile(file)) {
      const result = await validateMedia(file, 'story');
      if (!result.valid) {
        showToast({ title: "Invalid Video", description: result.error || "Video validation failed", variant: "destructive" });
        return;
      }
      setIsVideo(true);
      setVideoDuration(result.duration || null);
      setVideoFile(file);
      const url = URL.createObjectURL(file);
      stopCamera();
      setCapturedImage(url);
      const thumb = await generateVideoThumbnail(url);
      if (thumb) setVideoThumbnail(thumb);
      setMode('preview');
      return;
    }
    
    setImageFile(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      stopCamera();
      setCapturedImage(reader.result as string);
      setMode('preview');
    };
    reader.readAsDataURL(file);
  };

  const toggleAudio = useCallback(() => {
    if (stream) {
      const audioTracks = stream.getAudioTracks();
      const newEnabled = !audioEnabled;
      audioTracks.forEach(track => { track.enabled = newEnabled; });
      setAudioEnabled(newEnabled);
    }
  }, [stream, audioEnabled]);

  const handlePreviewMuteToggle = useCallback(() => {
    setPreviewMuted(prev => {
      const newMuted = !prev;
      if (previewVideoRef.current) {
        previewVideoRef.current.muted = newMuted;
      }
      return newMuted;
    });
  }, []);

  const handlePreviewPlayPause = useCallback(async () => {
    const video = previewVideoRef.current;
    if (!video) return;
    try {
      if (video.paused) {
        video.muted = previewMuted;
        video.playsInline = true;
        await video.play();
        setPreviewPlaying(true);
      } else {
        video.pause();
        setPreviewPlaying(false);
      }
    } catch (err) {
      console.error('[StoryComposer] Autoplay blocked:', err);
      video.muted = true;
      setPreviewMuted(true);
      try {
        await video.play();
        setPreviewPlaying(true);
      } catch {}
    }
  }, [previewMuted]);

  useEffect(() => {
    if (stream) {
      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length > 0) {
        setAudioEnabled(audioTracks[0].enabled);
      }
    }
  }, [stream]);

  const handleRetake = () => {
    if (isVideo && capturedImage) {
      URL.revokeObjectURL(capturedImage);
    }
    setCapturedImage(null);
    setSelectedFilter(FILTER_PRESETS[0]);
    setMode('capture');
    setIsVideo(false);
    setVideoDuration(null);
    setVideoFile(null);
    setImageFile(null);
    startCamera();
  };

  const handleUse = () => {
    setMode('details');
  };

  const handlePost = async () => {
    if (isPosting) return;
    setIsPosting(true);
    if (!capturedImage) return;

    const filterMeta = serializeFilterMeta(selectedFilter, adjustments);

    if (featureFlags.enableMediaStackV1 && isVideo && videoFile) {
      try {
        const mediaResult = await uploadMedia({
          file: videoFile,
          context: 'story',
          caption: caption || undefined,
          venueId: venueId ? parseInt(venueId) : undefined,
        });
        
        if (mediaResult.success && mediaResult.media) {
          try {
            await createStoryMutation.mutateAsync({
              imageUrl: mediaResult.media.publicUrl,
              caption: caption || undefined,
              venueId: venueId ? parseInt(venueId) : undefined,
              privacy,
              expiresInHours: parseInt(expiration),
              filterMeta,
              audioMode: previewMuted ? 'muted' : 'original',
              clientRequestId,
              authorType,
              authorVenueId: authorType === 'venue' ? authorVenueId : null,
            });
          } catch {}
          return;
        }
      } catch (error) {
        console.error('Video upload failed:', error);
        setIsPosting(false);
      }
    }

    try {
      const formData = new FormData();

      if (isVideo && videoFile) {
        formData.append('media', videoFile);
        formData.append('mediaType', 'video');
      } else if (imageFile) {
        formData.append('media', imageFile);
        formData.append('mediaType', 'image');
      } else if (capturedImage.startsWith('data:')) {
        const response = await fetch(capturedImage);
        const blob = await response.blob();
        const file = new File([blob], 'story-photo.jpg', { type: blob.type || 'image/jpeg' });
        formData.append('media', file);
        formData.append('mediaType', 'image');
      } else {
        await createStoryMutation.mutateAsync({
          imageUrl: capturedImage,
          caption: caption || undefined,
          venueId: venueId ? parseInt(venueId) : undefined,
          privacy,
          expiresInHours: parseInt(expiration),
          filterMeta,
          audioMode: previewMuted ? 'muted' : 'original',
          clientRequestId,
          authorType,
          authorVenueId: authorType === 'venue' ? authorVenueId : null,
        });
        return;
      }

      if (caption) formData.append('caption', caption);
      if (venueId) formData.append('venueId', venueId);
      if (filterMeta) formData.append('filterMeta', filterMeta);
      if (privacy) formData.append('privacy', privacy);
      formData.append('expiresInHours', expiration);
      formData.append('audioMode', previewMuted ? 'muted' : 'original');
      formData.append('clientRequestId', clientRequestId);
      formData.append('authorType', authorType);
      if (authorType === 'venue' && authorVenueId) formData.append('authorVenueId', String(authorVenueId));

      const res = await fetch('/api/stories', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || 'Failed to create story');
      }

      queryClient.invalidateQueries({ queryKey: ['/api/stories'] });
      tryAwardStoryBadge(isVideo);
      onStoryCreated?.();
      handleClose();
    } catch (error: any) {
      setIsPosting(false);
      showToast({
        title: "Couldn't Post Story",
        description: error.message || "Something went wrong. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleFilterSelect = (filter: FilterPreset) => {
    setSelectedFilter(filter);
  };

  const handleQualityChange = (newQuality: CameraQuality) => {
    setQuality(newQuality);
  };

  const shouldMirror = currentFacing === 'user' && mirrorSelfie;

  const renderGridOverlay = () => (
    <div className="absolute inset-0 pointer-events-none z-10">
      <div className="w-full h-full grid grid-cols-3 grid-rows-3">
        <div className="border-r border-b border-cyan-400/40" />
        <div className="border-r border-b border-cyan-400/40" />
        <div className="border-b border-cyan-400/40" />
        <div className="border-r border-b border-cyan-400/40" />
        <div className="border-r border-b border-cyan-400/40" />
        <div className="border-b border-cyan-400/40" />
        <div className="border-r border-cyan-400/40" />
        <div className="border-r border-cyan-400/40" />
        <div />
      </div>
    </div>
  );

  const renderSettingsPanel = () => (
    <div 
      data-testid="camera-settings"
      className="absolute inset-x-4 top-16 z-30 vv-glass backdrop-blur-xl rounded-2xl p-4 border border-cyan-500/30 shadow-[0_0_20px_rgba(0,255,255,0.15)]"
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-white">Camera Settings</h3>
        <button
          onClick={() => setShowSettings(false)}
          className="p-1 rounded-full hover:bg-white/10 transition-colors"
        >
          <X className="w-4 h-4 text-white/70" />
        </button>
      </div>

      <div className="space-y-4">
        <div>
          <label className="text-xs text-white/70 mb-2 block">Quality</label>
          <div className="flex gap-2">
            {(['balanced', 'high', 'data-saver'] as CameraQuality[]).map((q) => (
              <button
                key={q}
                onClick={() => handleQualityChange(q)}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium transition-all ${
                  quality === q
                    ? 'bg-cyan-500/30 text-cyan-300 border border-cyan-500/50 shadow-[0_0_10px_rgba(0,255,255,0.2)]'
                    : 'bg-white/5 text-white/60 border border-white/10 hover:bg-white/10'
                }`}
              >
                {q === 'balanced' ? 'Balanced' : q === 'high' ? 'High' : 'Data Saver'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between py-2 border-t border-white/10">
          <div className="flex items-center gap-2">
            <Grid3X3 className="w-4 h-4 text-white/70" />
            <span className="text-xs text-white/70">Grid Lines</span>
          </div>
          <button
            onClick={() => setGridEnabled(!gridEnabled)}
            className={`w-10 h-6 rounded-full transition-all ${
              gridEnabled 
                ? 'bg-cyan-500/50 shadow-[0_0_10px_rgba(0,255,255,0.3)]' 
                : 'bg-white/10'
            }`}
          >
            <div className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${
              gridEnabled ? 'translate-x-5' : 'translate-x-1'
            }`} />
          </button>
        </div>

        <div className="flex items-center justify-between py-2 border-t border-white/10">
          <div className="flex items-center gap-2">
            <FlipHorizontal className="w-4 h-4 text-white/70" />
            <span className="text-xs text-white/70">Mirror Selfie</span>
          </div>
          <button
            onClick={() => setMirrorSelfie(!mirrorSelfie)}
            className={`w-10 h-6 rounded-full transition-all ${
              mirrorSelfie 
                ? 'bg-cyan-500/50 shadow-[0_0_10px_rgba(0,255,255,0.3)]' 
                : 'bg-white/10'
            }`}
          >
            <div className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${
              mirrorSelfie ? 'translate-x-5' : 'translate-x-1'
            }`} />
          </button>
        </div>

        <div className="flex items-center justify-between py-2 border-t border-white/10">
          <div className="flex items-center gap-2">
            {flashEnabled ? <Zap className="w-4 h-4 text-yellow-400" /> : <ZapOff className="w-4 h-4 text-white/70" />}
            <span className="text-xs text-white/70">Flash</span>
          </div>
          <button
            onClick={() => setFlashEnabled(!flashEnabled)}
            className={`w-10 h-6 rounded-full transition-all ${
              flashEnabled 
                ? 'bg-yellow-500/50 shadow-[0_0_10px_rgba(255,200,0,0.3)]' 
                : 'bg-white/10'
            }`}
          >
            <div className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${
              flashEnabled ? 'translate-x-5' : 'translate-x-1'
            }`} />
          </button>
        </div>

        <div className="flex items-center justify-between py-2 border-t border-white/10">
          <div className="flex items-center gap-2">
            {audioEnabled ? <Mic className="w-4 h-4 text-cyan-400" /> : <MicOff className="w-4 h-4 text-white/70" />}
            <span className="text-xs text-white/70">Microphone</span>
          </div>
          <button
            onClick={toggleAudio}
            className={`w-10 h-6 rounded-full transition-all ${
              audioEnabled 
                ? 'bg-cyan-500/50 shadow-[0_0_10px_rgba(0,255,255,0.3)]' 
                : 'bg-white/10'
            }`}
          >
            <div className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${
              audioEnabled ? 'translate-x-5' : 'translate-x-1'
            }`} />
          </button>
        </div>
      </div>
    </div>
  );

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
              {featureFlags.enableMediaStackV1 ? "Upload Media Instead" : "Upload Photo Instead"}
            </Button>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
              style={{
                transform: shouldMirror ? 'scaleX(-1)' : 'none',
                filter: buildFilterString(selectedFilter, adjustments)
              }}
            />
            {gridEnabled && renderGridOverlay()}
          </>
        )}

        {showSettings && renderSettingsPanel()}

        {showFilters && !showSettings && (
          <div data-testid="filter-selector" className="absolute bottom-4 left-0 right-0 px-4">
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

        <div className="relative">
          {(isRecording || isPreparingRecord) && (
            <div className="camera-overlay-recording-timer">
              <div className="camera-overlay-recording-dot" />
              {isPreparingRecord ? 'Starting...' : formatRecordingTime(recordingDuration)}
            </div>
          )}
          <button
            className={`camera-overlay-shutter ${isRecording ? 'camera-overlay-shutter--recording' : ''}`}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerLeaveOrCancel}
            onPointerCancel={handlePointerLeaveOrCancel}
            disabled={!isActive && !isRecording}
            style={{ touchAction: 'none' }}
          >
            <div className="camera-overlay-shutter-inner" />
          </button>
        </div>

        <button
          className={`camera-overlay-dock-btn ${showFilters ? 'active' : ''}`}
          onClick={() => setShowFilters(!showFilters)}
        >
          <Sparkles className="w-6 h-6" />
        </button>
      </div>

      {isRecording && (
        <div className="flex justify-center pb-2">
          <button
            onClick={toggleAudio}
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition-all ${
              audioEnabled
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-[0_0_10px_rgba(0,255,255,0.15)]'
                : 'bg-red-500/20 text-red-300 border border-red-500/40 shadow-[0_0_10px_rgba(255,50,50,0.15)]'
            }`}
          >
            {audioEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            {audioEnabled ? 'Mic On' : 'Mic Off'}
          </button>
        </div>
      )}
    </>
  );

  const renderAdjustmentSlider = (
    label: string,
    key: keyof FilterAdjustments,
    min: number,
    max: number,
    step: number,
    formatValue?: (v: number) => string
  ) => (
    <div className="flex items-center gap-3">
      <span className="text-xs text-white/70 w-20 shrink-0">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={adjustments[key]}
        onChange={(e) => setAdjustments(prev => ({ ...prev, [key]: parseFloat(e.target.value) }))}
        className="flex-1 h-1 bg-white/10 rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-cyan-400 [&::-webkit-slider-thumb]:shadow-[0_0_8px_rgba(0,255,255,0.6)] [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-cyan-400 [&::-moz-range-thumb]:shadow-[0_0_8px_rgba(0,255,255,0.6)] [&::-moz-range-thumb]:border-0"
      />
      <span className="text-xs text-cyan-400 w-10 text-right shrink-0">
        {formatValue ? formatValue(adjustments[key]) : adjustments[key].toFixed(2)}
      </span>
    </div>
  );

  const renderAdjustmentsPanel = () => (
    <div className="px-4 py-3 space-y-3 vv-glass backdrop-blur-xl rounded-xl border border-cyan-500/20 mx-4 mb-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-white/80">Adjustments</span>
        <button
          onClick={() => setAdjustments({ ...DEFAULT_ADJUSTMENTS })}
          className="text-xs text-cyan-400 hover:text-cyan-300 transition-colors"
        >
          Reset
        </button>
      </div>
      {renderAdjustmentSlider('Brightness', 'brightness', 0.5, 1.5, 0.01)}
      {renderAdjustmentSlider('Contrast', 'contrast', 0.5, 1.5, 0.01)}
      {renderAdjustmentSlider('Saturation', 'saturation', 0, 2, 0.01)}
      {renderAdjustmentSlider('Temperature', 'temperature', -50, 50, 1, (v) => `${v > 0 ? '+' : ''}${v}`)}
      {renderAdjustmentSlider('Vignette', 'vignette', 0, 1, 0.01)}
      {renderAdjustmentSlider('Grain', 'grain', 0, 1, 0.01)}
    </div>
  );

  const renderPreviewMode = () => (
    <>
      <div className="relative flex-1 bg-black rounded-2xl overflow-hidden">
        {capturedImage && (
          isVideo ? (
            <video
              ref={previewVideoRef}
              src={capturedImage}
              className="w-full h-full object-cover"
              style={{ filter: buildFilterString(selectedFilter, adjustments) }}
              poster={videoThumbnail || undefined}
              muted={previewMuted}
              playsInline
              loop
            />
          ) : (
            <img
              src={capturedImage}
              alt="Captured"
              className="w-full h-full object-cover"
              style={{ filter: buildFilterString(selectedFilter, adjustments) }}
            />
          )
        )}

        {adjustments.vignette > 0 && (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: `radial-gradient(circle, transparent 50%, rgba(0,0,0,${adjustments.vignette}) 100%)`
            }}
          />
        )}

        {adjustments.grain > 0 && (
          <div
            className="absolute inset-0 pointer-events-none mix-blend-overlay"
            style={{
              opacity: adjustments.grain,
              backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.5'/%3E%3C/svg%3E")`,
              backgroundSize: '128px 128px'
            }}
          />
        )}

        {isVideo && videoDuration !== null && (
          <div className="absolute bottom-4 left-4 bg-black/60 text-white text-xs px-2 py-1 rounded-full flex items-center gap-1">
            <span>🎬</span>
            {formatDuration(Math.ceil(videoDuration))}
          </div>
        )}

        {showFilters && (
          <div data-testid="filter-selector" className="absolute bottom-4 left-0 right-0 px-4">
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

      {isVideo && capturedImage && videoDuration && (
        <div className="px-4 py-2">
          <label className="text-xs text-white/70 mb-1 block">Cover Frame</label>
          <div className="flex items-center gap-3">
            {videoThumbnail && (
              <img src={videoThumbnail} alt="Cover" className="w-16 h-20 object-cover rounded-lg border border-cyan-500/30" />
            )}
            <input
              type="range"
              min={0}
              max={Math.max(videoDuration - 0.1, 0)}
              step={0.1}
              value={thumbnailTime}
              onChange={async (e) => {
                const t = parseFloat(e.target.value);
                setThumbnailTime(t);
                const thumb = await generateVideoThumbnail(capturedImage, t);
                if (thumb) setVideoThumbnail(thumb);
              }}
              className="flex-1 h-1 bg-white/10 rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-cyan-400 [&::-webkit-slider-thumb]:shadow-[0_0_8px_rgba(0,255,255,0.6)] [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-cyan-400 [&::-moz-range-thumb]:shadow-[0_0_8px_rgba(0,255,255,0.6)] [&::-moz-range-thumb]:border-0"
            />
            <span className="text-xs text-cyan-400 w-8 text-right">{thumbnailTime.toFixed(1)}s</span>
          </div>
        </div>
      )}

      {showAdjustments && renderAdjustmentsPanel()}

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

      <div data-testid="story-editor-toolbar" className="px-4 pb-4 flex gap-2 overflow-x-auto flex-nowrap scrollbar-hide" style={{ WebkitOverflowScrolling: 'touch' }}>
        <button
          className={`camera-overlay-dock-btn-inline ${showFilters ? 'active' : ''}`}
          onClick={() => { setShowFilters(!showFilters); if (!showFilters) setShowAdjustments(false); }}
        >
          <Sparkles className="w-5 h-5" />
          <span>Filters</span>
        </button>
        <button
          className={`camera-overlay-dock-btn-inline ${showAdjustments ? 'active' : ''}`}
          onClick={() => { setShowAdjustments(!showAdjustments); if (!showAdjustments) setShowFilters(false); }}
        >
          <Sliders className="w-5 h-5" />
          <span>Adjust</span>
        </button>
        {isVideo && (
          <>
            <button
              data-testid="story-audio-mute"
              className={`camera-overlay-dock-btn-inline ${previewMuted ? '' : 'active'}`}
              onClick={handlePreviewMuteToggle}
            >
              {previewMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              <span>{previewMuted ? 'Muted' : 'Sound'}</span>
            </button>
            <button
              data-testid="story-audio-play"
              className={`camera-overlay-dock-btn-inline ${previewPlaying ? 'active' : ''}`}
              onClick={handlePreviewPlayPause}
            >
              {previewPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
              <span>{previewPlaying ? 'Pause' : 'Play'}</span>
            </button>
          </>
        )}
      </div>
    </>
  );

  const renderDetailsMode = () => (
    <>
      <div className="relative h-48 bg-black rounded-2xl overflow-hidden mb-4">
        {capturedImage && (
          isVideo ? (
            <video
              src={capturedImage}
              className="w-full h-full object-cover"
              poster={videoThumbnail || undefined}
              muted
              playsInline
              autoPlay
              loop
            />
          ) : (
            <img
              src={capturedImage}
              alt="Preview"
              className="w-full h-full object-cover"
              style={{ filter: buildFilterString(selectedFilter, adjustments) }}
            />
          )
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

        {managedVenues.length > 0 && (
          <div>
            <label className="text-sm font-medium text-foreground mb-2 block">Post as</label>
            <div className="vv-glass backdrop-blur-xl rounded-xl border border-cyan-500/20 overflow-hidden">
              <button
                onClick={() => { setAuthorType('user'); setAuthorVenueId(null); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 transition-all ${
                  authorType === 'user'
                    ? 'bg-cyan-500/15 border-l-2 border-l-cyan-400'
                    : 'hover:bg-white/5 border-l-2 border-l-transparent'
                }`}
              >
                <User className={`w-4 h-4 ${authorType === 'user' ? 'text-cyan-400' : 'text-white/50'}`} />
                <span className={`text-sm ${authorType === 'user' ? 'text-cyan-300 font-medium' : 'text-white/70'}`}>Post as Me</span>
              </button>
              {managedVenues.map((mv) => (
                <button
                  key={mv.id}
                  onClick={() => { setAuthorType('venue'); setAuthorVenueId(mv.id); }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 transition-all border-t border-white/5 ${
                    authorType === 'venue' && authorVenueId === mv.id
                      ? 'bg-cyan-500/15 border-l-2 border-l-cyan-400'
                      : 'hover:bg-white/5 border-l-2 border-l-transparent'
                  }`}
                >
                  <Building2 className={`w-4 h-4 ${authorType === 'venue' && authorVenueId === mv.id ? 'text-cyan-400' : 'text-white/50'}`} />
                  <span className={`text-sm ${authorType === 'venue' && authorVenueId === mv.id ? 'text-cyan-300 font-medium' : 'text-white/70'}`}>{mv.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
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
          disabled={isPosting || createStoryMutation.isPending}
          data-testid={isPosting ? "story-posting-state" : "story-post-button"}
        >
          {isPosting ? 'Uploading...' : 'Post Story'}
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
          accept={featureFlags.enableMediaStackV1 ? "image/*,video/mp4,video/webm,video/quicktime" : "image/*"}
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
                className={`camera-overlay-icon-btn ${showSettings ? 'active' : ''}`}
                onClick={() => setShowSettings(!showSettings)}
              >
                <Settings className="w-5 h-5" />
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
