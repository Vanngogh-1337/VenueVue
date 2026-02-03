import { useState, useCallback, useRef, useEffect } from 'react';

export type CameraFacing = 'user' | 'environment';

interface UseCameraStreamReturn {
  stream: MediaStream | null;
  isActive: boolean;
  error: string | null;
  permissionDenied: boolean;
  currentFacing: CameraFacing;
  startCamera: (facing?: CameraFacing) => Promise<void>;
  stopCamera: () => void;
  switchCamera: () => Promise<void>;
  captureFrame: (videoElement: HTMLVideoElement) => string | null;
}

export function useCameraStream(): UseCameraStreamReturn {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isActive, setIsActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [currentFacing, setCurrentFacing] = useState<CameraFacing>('user');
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

    try {
      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: facing,
          width: { ideal: 1280 },
          height: { ideal: 720 }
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
  }, [stopCamera]);

  const switchCamera = useCallback(async () => {
    const newFacing: CameraFacing = currentFacing === 'user' ? 'environment' : 'user';
    await startCamera(newFacing);
  }, [currentFacing, startCamera]);

  const captureFrame = useCallback((videoElement: HTMLVideoElement): string | null => {
    if (!videoElement || !isActive) return null;

    const canvas = document.createElement('canvas');
    canvas.width = videoElement.videoWidth;
    canvas.height = videoElement.videoHeight;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    if (currentFacing === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    
    ctx.drawImage(videoElement, 0, 0);
    
    return canvas.toDataURL('image/jpeg', 0.9);
  }, [isActive, currentFacing]);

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
    startCamera,
    stopCamera,
    switchCamera,
    captureFrame
  };
}
