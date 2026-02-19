export const MEDIA_LIMITS = {
  STORY_MAX_DURATION_S: 60,
  PROFILE_MAX_DURATION_S: 120,
  STORY_MAX_SIZE_MB: 100,
  PROFILE_MAX_SIZE_MB: 60,
  IMAGE_MAX_SIZE_MB: 20,
  SUPPORTED_VIDEO_TYPES: ['video/mp4', 'video/webm', 'video/quicktime'],
  SUPPORTED_IMAGE_TYPES: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
};

export type MediaContext = 'story' | 'profile';

export interface MediaValidationResult {
  valid: boolean;
  error?: string;
  warning?: string;
  duration?: number | null;
  width?: number;
  height?: number;
  fileSize: number;
  isVideo: boolean;
}

export function isVideoFile(file: File): boolean {
  const baseType = file.type.split(';')[0].trim().toLowerCase();
  return MEDIA_LIMITS.SUPPORTED_VIDEO_TYPES.includes(baseType);
}

export function isImageFile(file: File): boolean {
  const baseType = file.type.split(';')[0].trim().toLowerCase();
  return MEDIA_LIMITS.SUPPORTED_IMAGE_TYPES.includes(baseType);
}

export function isSupportedMediaFile(file: File): boolean {
  return isVideoFile(file) || isImageFile(file);
}

function isValidDuration(d: number): boolean {
  return typeof d === 'number' && isFinite(d) && !isNaN(d) && d > 0;
}

async function seekTrickDuration(video: HTMLVideoElement): Promise<number | null> {
  return new Promise((resolve) => {
    const timeout = setTimeout(() => resolve(null), 4000);
    const handler = () => {
      clearTimeout(timeout);
      video.removeEventListener('timeupdate', handler);
      video.removeEventListener('durationchange', handler);
      const d = video.duration;
      video.currentTime = 0;
      resolve(isValidDuration(d) ? d : null);
    };
    video.addEventListener('timeupdate', handler, { once: true });
    video.addEventListener('durationchange', handler, { once: true });
    video.currentTime = 1e101;
  });
}

export async function getVideoDuration(file: File): Promise<number | null> {
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.src = url;

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Metadata load timeout')), 6000);
      video.onloadedmetadata = () => { clearTimeout(timeout); resolve(); };
      video.onerror = () => { clearTimeout(timeout); reject(new Error('Failed to load video metadata')); };
    });

    if (isValidDuration(video.duration)) {
      return video.duration;
    }

    const seeked = await seekTrickDuration(video);
    return seeked;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function getVideoMetadata(file: File): Promise<{ duration: number | null; width: number; height: number }> {
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.src = url;

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Metadata load timeout')), 6000);
      video.onloadedmetadata = () => { clearTimeout(timeout); resolve(); };
      video.onerror = () => { clearTimeout(timeout); reject(new Error('Failed to load video metadata')); };
    });

    let duration: number | null = video.duration;
    if (!isValidDuration(duration)) {
      duration = await seekTrickDuration(video);
    }

    return {
      duration,
      width: video.videoWidth,
      height: video.videoHeight,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function generateVideoPoster(file: File, seekTime: number = 1): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'auto';
    video.muted = true;
    const url = URL.createObjectURL(file);
    video.src = url;

    video.onloadeddata = () => {
      video.currentTime = Math.min(seekTime, video.duration * 0.1 || seekTime);
    };

    video.onseeked = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => {
          URL.revokeObjectURL(url);
          if (blob) resolve(blob);
          else reject(new Error('Failed to generate poster'));
        }, 'image/jpeg', 0.85);
      } catch (e) {
        URL.revokeObjectURL(url);
        reject(e);
      }
    };

    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load video for poster'));
    };
  });
}

export async function validateMedia(file: File, context: MediaContext): Promise<MediaValidationResult> {
  const fileSize = file.size;
  const isVideo = isVideoFile(file);

  if (!isSupportedMediaFile(file)) {
    return { valid: false, error: 'Unsupported file type', fileSize, isVideo };
  }

  const maxSizeMB = isVideo
    ? (context === 'story' ? MEDIA_LIMITS.STORY_MAX_SIZE_MB : MEDIA_LIMITS.PROFILE_MAX_SIZE_MB)
    : MEDIA_LIMITS.IMAGE_MAX_SIZE_MB;

  if (fileSize > maxSizeMB * 1024 * 1024) {
    return { valid: false, error: `File too large. Maximum ${maxSizeMB}MB allowed.`, fileSize, isVideo };
  }

  if (isVideo) {
    try {
      const { duration, width, height } = await getVideoMetadata(file);
      const maxDuration = context === 'story' ? MEDIA_LIMITS.STORY_MAX_DURATION_S : MEDIA_LIMITS.PROFILE_MAX_DURATION_S;

      if (duration !== null && duration > maxDuration) {
        return {
          valid: false,
          error: `Video is ${Math.ceil(duration)}s. Maximum ${maxDuration}s allowed for ${context}.`,
          duration, width, height, fileSize, isVideo
        };
      }

      if (duration === null) {
        return {
          valid: true,
          warning: "We'll validate video length after upload. If >60s it will be rejected.",
          duration: null, width, height, fileSize, isVideo
        };
      }

      return { valid: true, duration, width, height, fileSize, isVideo };
    } catch (e) {
      return { valid: false, error: 'Could not read video metadata', fileSize, isVideo };
    }
  }

  return { valid: true, fileSize, isVideo };
}

export async function compressImage(file: File, maxWidth: number = 1920, quality: number = 0.85): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.src = url;
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxWidth) {
        height = (height * maxWidth) / width;
        width = maxWidth;
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Compression failed'));
      }, 'image/jpeg', quality);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };
  });
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}
