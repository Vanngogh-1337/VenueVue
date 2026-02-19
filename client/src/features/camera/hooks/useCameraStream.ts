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

const MAX_RECORDING_DURATION = 60;

function getSupportedMimeType(): string {
  const types = [
    'video/webm;codecs=vp9,opus',
    'video/webm',
    'video/mp4',
  ];
  for (const type of types) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return 'video/webm';
}

interface UseCameraStreamReturn {
  stream: MediaStream | null;
  isActive: boolean;
  error: string | null;
  permissionDenied: boolean;
  currentFacing: CameraFacing;
  quality: CameraQuality;
  isRecording: boolean;
  recordingDuration: number;
  startCamera: (facing?: CameraFacing, withAudio?: boolean, keepActive?: boolean) => Promise<void>;
  stopCamera: () => void;
  switchCamera: () => Promise<void>;
  setQuality: (quality: CameraQuality) => void;
  captureFrame: (videoElement: HTMLVideoElement, filterCss?: string) => string | null;
  startRecording: () => void;
  stopRecording: () => Promise<{ blob: Blob; duration: number } | null>;
  startCameraWithAudio: () => Promise<void>;
  setOnAutoStop: (cb: ((result: { blob: Blob; duration: number }) => void) | null) => void;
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
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordingStartTimeRef = useRef<number>(0);
  const hasAudioRef = useRef(false);

  const stopCamera = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current = null;
    }
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    setIsRecording(false);
    setRecordingDuration(0);
    recordedChunksRef.current = [];
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setStream(null);
    setIsActive(false);
  }, []);

  const startCamera = useCallback(async (facing: CameraFacing = 'user', withAudio: boolean = false, keepActive: boolean = false) => {
    if (keepActive) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
        mediaRecorderRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
    } else {
      stopCamera();
    }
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
        audio: withAudio
      };

      const mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = mediaStream;
      hasAudioRef.current = mediaStream.getAudioTracks().length > 0;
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

  const startCameraWithAudio = useCallback(async () => {
    await startCamera(currentFacing, true, true);
  }, [startCamera, currentFacing]);

  const switchCamera = useCallback(async () => {
    const newFacing: CameraFacing = currentFacing === 'user' ? 'environment' : 'user';
    await startCamera(newFacing, hasAudioRef.current);
  }, [currentFacing, startCamera]);

  const onAutoStopRef = useRef<((result: { blob: Blob; duration: number }) => void) | null>(null);

  const cleanupRecordingState = useCallback(() => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    setIsRecording(false);
    setRecordingDuration(0);
  }, []);

  const startRecording = useCallback(() => {
    if (!streamRef.current || isRecording) return;

    recordedChunksRef.current = [];
    const mimeType = getSupportedMimeType();

    try {
      const recorder = new MediaRecorder(streamRef.current, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        cleanupRecordingState();
        if (recordedChunksRef.current.length > 0) {
          const blob = new Blob(recordedChunksRef.current, { type: getSupportedMimeType() });
          const duration = (Date.now() - recordingStartTimeRef.current) / 1000;
          recordedChunksRef.current = [];
          if (onAutoStopRef.current) {
            onAutoStopRef.current({ blob, duration });
            onAutoStopRef.current = null;
          }
        }
      };

      recorder.start(100);
      recordingStartTimeRef.current = Date.now();
      setIsRecording(true);
      setRecordingDuration(0);

      recordingTimerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - recordingStartTimeRef.current) / 1000);
        setRecordingDuration(elapsed);
        if (elapsed >= MAX_RECORDING_DURATION) {
          if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            mediaRecorderRef.current.stop();
          }
        }
      }, 1000);
    } catch (err) {
      console.error('Failed to start recording:', err);
    }
  }, [isRecording, cleanupRecordingState]);

  const stopRecording = useCallback((): Promise<{ blob: Blob; duration: number } | null> => {
    return new Promise((resolve) => {
      if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') {
        cleanupRecordingState();
        resolve(null);
        return;
      }

      const recorder = mediaRecorderRef.current;
      const duration = (Date.now() - recordingStartTimeRef.current) / 1000;

      onAutoStopRef.current = null;

      recorder.onstop = () => {
        cleanupRecordingState();

        if (recordedChunksRef.current.length === 0) {
          resolve(null);
          return;
        }

        const mimeType = getSupportedMimeType();
        const blob = new Blob(recordedChunksRef.current, { type: mimeType });
        recordedChunksRef.current = [];
        resolve({ blob, duration });
      };

      recorder.stop();
    });
  }, [cleanupRecordingState]);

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
    setOnAutoStop: (cb: ((result: { blob: Blob; duration: number }) => void) | null) => {
      onAutoStopRef.current = cb;
    }
  };
}
