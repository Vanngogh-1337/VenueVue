import { apiRequest } from './queryClient';
import type { MediaContext } from './mediaUtils';
import { generateVideoPoster, isVideoFile } from './mediaUtils';

export interface MediaUploadParams {
  file: File;
  context: MediaContext;
  caption?: string;
  venueId?: number;
}

export interface MediaUploadResult {
  success: boolean;
  media?: {
    id: string;
    publicUrl: string;
    posterUrl?: string;
    type: string;
    durationSeconds?: number;
  };
  error?: string;
}

export async function uploadMedia(params: MediaUploadParams): Promise<MediaUploadResult> {
  const { file, context, caption, venueId } = params;
  const isVideo = isVideoFile(file);

  const formData = new FormData();
  formData.append('media', file);
  formData.append('mediaType', isVideo ? 'video' : 'image');

  if (caption) formData.append('caption', caption);
  if (venueId) formData.append('venueId', String(venueId));

  if (isVideo) {
    try {
      const posterBlob = await generateVideoPoster(file);
      const reader = new FileReader();
      const posterBase64 = await new Promise<string>((resolve) => {
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(posterBlob);
      });
      const base64Data = posterBase64.split(',')[1];
      formData.append('posterData', base64Data);
    } catch (e) {
      console.warn('[MediaService] Poster generation failed, uploading without poster', e);
    }
  }

  const endpoint = context === 'story' ? '/api/media/upload/story' : '/api/media/upload/profile';

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      body: formData,
      credentials: 'include',
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      return { success: false, error: errorData.message || `Upload failed (${res.status})` };
    }

    const data = await res.json();
    return data;
  } catch (e: any) {
    return { success: false, error: e.message || 'Upload failed' };
  }
}

export async function getMediaStatus(): Promise<{ available: boolean; provider?: string; tablesReady?: boolean }> {
  try {
    const res = await fetch('/api/media/status', { credentials: 'include' });
    return await res.json();
  } catch {
    return { available: false };
  }
}
