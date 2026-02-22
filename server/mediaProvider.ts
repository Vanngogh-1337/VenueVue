export interface MediaUploadResult {
  url: string;
  storageKey: string;
  provider: string;
}

export interface MediaProvider {
  name: string;
  upload(buffer: Buffer, filename: string, contentType: string, bucket?: string): Promise<MediaUploadResult>;
  getSignedUrl(storageKey: string, expiresIn?: number): Promise<string>;
  delete(storageKey: string): Promise<boolean>;
}

class SupabaseMediaProvider implements MediaProvider {
  name = 'supabase';

  async upload(buffer: Buffer, filename: string, contentType: string, bucket = 'media'): Promise<MediaUploadResult> {
    const { getSupabaseClientForMedia } = await import('./mediaStorage');
    const client = getSupabaseClientForMedia();
    if (!client) throw new Error('Supabase media client not available');

    const key = `uploads/${Date.now()}-${filename}`;
    const { error } = await client.storage.from(bucket).upload(key, buffer, {
      contentType,
      upsert: false,
    });
    if (error) throw error;

    const { data: urlData } = client.storage.from(bucket).getPublicUrl(key);

    return {
      url: urlData.publicUrl,
      storageKey: key,
      provider: this.name,
    };
  }

  async getSignedUrl(storageKey: string, expiresIn = 3600): Promise<string> {
    const { getSupabaseClientForMedia } = await import('./mediaStorage');
    const client = getSupabaseClientForMedia();
    if (!client) throw new Error('Supabase media client not available');

    const { data, error } = await client.storage.from('media').createSignedUrl(storageKey, expiresIn);
    if (error) throw error;
    return data.signedUrl;
  }

  async delete(storageKey: string): Promise<boolean> {
    const { getSupabaseClientForMedia } = await import('./mediaStorage');
    const client = getSupabaseClientForMedia();
    if (!client) return false;

    const { error } = await client.storage.from('media').remove([storageKey]);
    return !error;
  }
}

class LocalMediaProvider implements MediaProvider {
  name = 'local';

  async upload(buffer: Buffer, filename: string, contentType: string): Promise<MediaUploadResult> {
    const fs = await import('fs/promises');
    const path = await import('path');
    const uploadsDir = path.join(process.cwd(), 'uploads');
    await fs.mkdir(uploadsDir, { recursive: true });
    const key = `${Date.now()}-${filename}`;
    const filePath = path.join(uploadsDir, key);
    await fs.writeFile(filePath, buffer);
    return {
      url: `/uploads/${key}`,
      storageKey: key,
      provider: this.name,
    };
  }

  async getSignedUrl(storageKey: string): Promise<string> {
    return `/uploads/${storageKey}`;
  }

  async delete(storageKey: string): Promise<boolean> {
    try {
      const fs = await import('fs/promises');
      const path = await import('path');
      await fs.unlink(path.join(process.cwd(), 'uploads', storageKey));
      return true;
    } catch {
      return false;
    }
  }
}

let _provider: MediaProvider | null = null;

export function getMediaProvider(): MediaProvider {
  if (!_provider) {
    const hasSupabase = !!(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY);
    _provider = hasSupabase ? new SupabaseMediaProvider() : new LocalMediaProvider();
    console.log(`[MediaProvider] Using ${_provider.name} provider`);
  }
  return _provider;
}

export function setMediaProvider(provider: MediaProvider): void {
  _provider = provider;
  console.log(`[MediaProvider] Switched to ${provider.name} provider`);
}
