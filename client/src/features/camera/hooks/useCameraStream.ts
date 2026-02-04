import { useState, useCallback, useRef, useEffect } from 'react';

export type CameraFacing = 'user' | 'environment';
export type CameraQuality = 'balanced' | 'high' | 'data-saver';

interface QualityConfig {
  width: number;
  height: number;
  jpegQuality: number;
}

const QUALITY_CONFIGS: Record<CameraQuality, QualityConfig> = {
  'balanced': { width: 1280, height: 720, jpegQuality: 0.88 },
  'high': { width: 1920, height: 1080, jpegQuality: 0.92 },
  'data-saver': { width: 854, height: 480, jpegQuality: 0.75 }
};

interface UseCameraStreamReturn {
  stream: MediaStream | null;
  isActive: boolean;
  error: string | null;
  permissionDenied: boolean;
  currentFacing: CameraFacing;
  quality: CameraQuality;
  startCamera: (facing?: CameraFacing) => Promise<void>;
  stopCamera: () => void;
  switchCamera: () => Promise<void>;
  setQuality: (quality: CameraQuality) => void;
  captureFrame: (videoElement: HTMLVideoElement, filterCss?: string) => string | null;
}

export function useCameraStream(): UseCameraStreamReturn {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isActive, setIsActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [currentFacing, setCurrentFacing] = useState<CameraFacing>('user');
  const [quality, setQualityState] = useState<CameraQuality>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('venuevue-camera-quality') as CameraQuality | null;
      return stored || 'balanced';
    }
    return 'balanced';
  });
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setStream(null);
    setIsActive(false);
  }, []);

  const startCamera = useCallback(async (facing: CameraFacing = 'user') => {
    stopCamera();
    setError(null);
    setPermissionDenied(false);

    const config = QUALITY_CONFIGS[quality];

    try {
      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: facing,
          width: { ideal: config.width, min: 640 },
          height: { ideal: config.height, min: 480 },
          aspectRatio: { ideal: config.width / config.height }
        },
        audio: false
      };

      const mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = mediaStream;
      setStream(mediaStream);
      setIsActive(true);
      setCurrentFacing(facing);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to access camera';
      
      if (err instanceof DOMException) {
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          setPermissionDenied(true);
          setError('Camera access denied. Please allow camera access or upload a photo.');
        } else if (err.name === 'NotFoundError') {
          setError('No camera found on this device.');
        } else if (err.name === 'NotReadableError') {
          setError('Camera is in use by another application.');
        } else {
          setError(errorMessage);
        }
      } else {
        setError(errorMessage);
      }
    }
  }, [stopCamera, quality]);

  const switchCamera = useCallback(async () => {
    const newFacing: CameraFacing = currentFacing === 'user' ? 'environment' : 'user';
    await startCamera(newFacing);
  }, [currentFacing, startCamera]);

  const setQuality = useCallback((newQuality: CameraQuality) => {
    setQualityState(newQuality);
    localStorage.setItem('venuevue-camera-quality', newQuality);
  }, []);

  const captureFrame = useCallback((videoElement: HTMLVideoElement, filterCss?: string): string | null => {
    if (!videoElement || !isActive) return null;

    const config = QUALITY_CONFIGS[quality];
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    
    const canvas = document.createElement('canvas');
    const targetWidth = videoElement.videoWidth * Math.min(dpr, 2);
    const targetHeight = videoElement.videoHeight * Math.min(dpr, 2);
    
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    if (currentFacing === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    
    if (filterCss) {
      ctx.filter = filterCss;
    }
    
    ctx.drawImage(videoElement, 0, 0, canvas.width, canvas.height);
    
    return canvas.toDataURL('image/jpeg', config.jpegQuality);
  }, [isActive, currentFacing, quality]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  return {
    stream,
    isActive,
    error,
    permissionDenied,
    currentFacing,
    quality,
    startCamera,
    stopCamera,
    switchCamera,
    setQuality,
    captureFrame
  };
}
