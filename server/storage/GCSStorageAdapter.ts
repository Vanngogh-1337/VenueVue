import { StorageAdapter, StorageUploadParams } from './StorageAdapter';

export class GCSStorageAdapter implements StorageAdapter {
  name = 'gcs';

  async isAvailable(): Promise<boolean> {
    return false;
  }

  async upload(_params: StorageUploadParams): Promise<{ publicUrl: string }> {
    throw new Error('GCS storage adapter not implemented. Use Supabase.');
  }

  async delete(_params: { bucket: string; path: string }): Promise<void> {
    throw new Error('GCS storage adapter not implemented. Use Supabase.');
  }
}
