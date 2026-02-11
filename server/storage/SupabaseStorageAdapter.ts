import { createClient } from '@supabase/supabase-js';
import { StorageAdapter, StorageUploadParams } from './StorageAdapter';

export class SupabaseStorageAdapter implements StorageAdapter {
  name = 'supabase';
  private client;

  constructor() {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_ANON_KEY;
    if (!url || !key) throw new Error('Supabase credentials not configured');
    this.client = createClient(url, key);
  }

  async isAvailable(): Promise<boolean> {
    return !!(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY);
  }

  async upload(params: StorageUploadParams): Promise<{ publicUrl: string }> {
    const { data, error } = await this.client.storage
      .from(params.bucket)
      .upload(params.path, params.file, {
        contentType: params.contentType,
        upsert: true,
      });
    if (error) throw new Error(`Supabase upload failed: ${error.message}`);
    
    const { data: urlData } = this.client.storage
      .from(params.bucket)
      .getPublicUrl(params.path);
    
    return { publicUrl: urlData.publicUrl };
  }

  async delete(params: { bucket: string; path: string }): Promise<void> {
    const { error } = await this.client.storage
      .from(params.bucket)
      .remove([params.path]);
    if (error) throw new Error(`Supabase delete failed: ${error.message}`);
  }
}
