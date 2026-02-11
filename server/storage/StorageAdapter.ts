export interface StorageUploadParams {
  bucket: string;
  path: string;
  file: Buffer | Blob;
  contentType: string;
}

export interface StorageAdapter {
  upload(params: StorageUploadParams): Promise<{ publicUrl: string }>;
  delete(params: { bucket: string; path: string }): Promise<void>;
  isAvailable(): Promise<boolean>;
  name: string;
}
