import { StorageAdapter } from './StorageAdapter';
import { SupabaseStorageAdapter } from './SupabaseStorageAdapter';
import { GCSStorageAdapter } from './GCSStorageAdapter';

export { StorageAdapter, StorageUploadParams } from './StorageAdapter';

let _adapter: StorageAdapter | null = null;

export function getStorageAdapter(): StorageAdapter {
  if (!_adapter) {
    try {
      _adapter = new SupabaseStorageAdapter();
      console.log('[StorageAdapter] Using Supabase storage');
    } catch {
      console.warn('[StorageAdapter] Supabase not available, no storage adapter configured');
      throw new Error('No storage adapter available');
    }
  }
  return _adapter;
}

export function isStorageAvailable(): boolean {
  try {
    getStorageAdapter();
    return true;
  } catch {
    return false;
  }
}
