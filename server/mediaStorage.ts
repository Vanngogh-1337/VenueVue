import { createClient, SupabaseClient } from '@supabase/supabase-js';

export interface MediaUploadResult {
  objectPath: string;
  publicUrl: string;
  bytes: number;
}

export interface MediaStorageProvider {
  name: string;
  uploadFile(params: { objectPath: string; data: Buffer; contentType: string; cacheControl?: string }): Promise<MediaUploadResult>;
  deleteFile(params: { objectPath: string }): Promise<void>;
  getPublicUrl(params: { objectPath: string }): string;
}

let _supabaseClient: SupabaseClient | null = null;
let _supabaseInitError: string | null = null;
let _supabaseServiceClient: SupabaseClient | null = null;
let _supabaseServiceInitError: string | null = null;

function getSupabaseClient(): SupabaseClient | null {
  if (_supabaseClient) return _supabaseClient;

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;

  if (!url || !key) {
    _supabaseInitError = 'Missing SUPABASE_URL or SUPABASE_ANON_KEY env vars';
    return null;
  }

  try {
    _supabaseClient = createClient(url, key);
    _supabaseInitError = null;
  } catch (e: any) {
    _supabaseInitError = e.message || 'Failed to create Supabase client';
  }

  return _supabaseClient;
}

function getSupabaseServiceClient(): SupabaseClient | null {
  if (_supabaseServiceClient) return _supabaseServiceClient;

  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

  if (!url || !serviceKey) {
    _supabaseServiceInitError = 'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY/SUPABASE_ANON_KEY env vars';
    return null;
  }

  try {
    _supabaseServiceClient = createClient(url, serviceKey);
    _supabaseServiceInitError = null;
    const keyType = process.env.SUPABASE_SERVICE_ROLE_KEY ? 'service_role' : 'anon (fallback)';
    console.log(`[MediaStorage] Service client initialized with ${keyType} key`);
  } catch (e: any) {
    _supabaseServiceInitError = e.message || 'Failed to create Supabase service client';
  }

  return _supabaseServiceClient;
}

export class SupabaseStorageProvider implements MediaStorageProvider {
  name = 'supabase';
  private bucket: string;

  constructor() {
    this.bucket = process.env.MEDIA_BUCKET || 'venuevue-media';
  }

  async uploadFile(params: { objectPath: string; data: Buffer; contentType: string; cacheControl?: string }): Promise<MediaUploadResult> {
    const client = getSupabaseServiceClient();
    if (!client) throw new Error(_supabaseServiceInitError || 'No Supabase service client available');

    const { data, error } = await client.storage
      .from(this.bucket)
      .upload(params.objectPath, params.data, {
        contentType: params.contentType,
        cacheControl: params.cacheControl,
        upsert: true,
      });

    if (error) {
      console.error(`[MediaStorage] Upload failed — bucket: ${this.bucket}, path: ${params.objectPath}, contentType: ${params.contentType}, error: ${error.message}`);
      throw new Error(`Supabase upload failed: ${error.message}`);
    }

    const publicUrl = this.getPublicUrl({ objectPath: params.objectPath });

    return {
      objectPath: params.objectPath,
      publicUrl,
      bytes: params.data.length,
    };
  }

  async deleteFile(params: { objectPath: string }): Promise<void> {
    const client = getSupabaseServiceClient();
    if (!client) throw new Error(_supabaseServiceInitError || 'No Supabase service client available');

    const { error } = await client.storage
      .from(this.bucket)
      .remove([params.objectPath]);

    if (error) throw new Error(`Supabase delete failed: ${error.message}`);
  }

  async deleteFiles(objectPaths: string[]): Promise<void> {
    if (objectPaths.length === 0) return;
    const client = getSupabaseServiceClient();
    if (!client) throw new Error(_supabaseServiceInitError || 'No Supabase service client available');

    const { error } = await client.storage
      .from(this.bucket)
      .remove(objectPaths);

    if (error) throw new Error(`Supabase batch delete failed: ${error.message}`);
  }

  getPublicUrl(params: { objectPath: string }): string {
    const client = getSupabaseClient();
    if (!client) throw new Error(_supabaseInitError || 'No Supabase client available');

    const { data } = client.storage
      .from(this.bucket)
      .getPublicUrl(params.objectPath);

    return data.publicUrl;
  }

  async getSignedUrl(objectPath: string, expiresIn: number = 60): Promise<string> {
    const client = getSupabaseServiceClient();
    if (!client) throw new Error(_supabaseServiceInitError || 'No Supabase service client available');

    const { data, error } = await client.storage
      .from(this.bucket)
      .createSignedUrl(objectPath, expiresIn);

    if (error) throw new Error(`Supabase signed URL failed: ${error.message}`);
    return data.signedUrl;
  }
}

export class GCSStorageProvider implements MediaStorageProvider {
  name = 'gcs';

  async uploadFile(_params: { objectPath: string; data: Buffer; contentType: string; cacheControl?: string }): Promise<MediaUploadResult> {
    throw new Error('GCS not implemented yet');
  }

  async deleteFile(_params: { objectPath: string }): Promise<void> {
    throw new Error('GCS not implemented yet');
  }

  getPublicUrl(_params: { objectPath: string }): string {
    throw new Error('GCS not implemented yet');
  }
}

let _provider: MediaStorageProvider | null = null;

export function getMediaStorageProvider(): MediaStorageProvider {
  if (_provider) return _provider;

  const providerName = process.env.MEDIA_STORAGE_PROVIDER || 'supabase';

  switch (providerName) {
    case 'gcs':
      _provider = new GCSStorageProvider();
      break;
    case 'supabase':
    default:
      _provider = new SupabaseStorageProvider();
      break;
  }

  console.log(`[MediaStorage] Initialized provider: ${_provider.name}`);
  return _provider;
}

export function resolveMediaUrl(row: { storage_provider: string; object_path: string; public_url: string }): string {
  if (row.storage_provider === 'supabase') return row.public_url;
  if (row.storage_provider === 'gcs') return row.public_url;
  return row.public_url;
}

export function isMediaStorageAvailable(): boolean {
  return getSupabaseClient() !== null;
}

const MEDIA_STACK_SQL = `
CREATE TABLE IF NOT EXISTS profile_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('image', 'video')),
  storage_provider TEXT NOT NULL DEFAULT 'supabase',
  object_path TEXT NOT NULL,
  public_url TEXT NOT NULL,
  poster_object_path TEXT,
  poster_url TEXT,
  duration_s INTEGER,
  width INTEGER,
  height INTEGER,
  bytes INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS story_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('image', 'video')),
  storage_provider TEXT NOT NULL DEFAULT 'supabase',
  object_path TEXT NOT NULL,
  public_url TEXT NOT NULL,
  poster_object_path TEXT,
  poster_url TEXT,
  duration_s INTEGER,
  bytes INTEGER,
  caption TEXT,
  venue_tag TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '24 hours')
);

CREATE INDEX IF NOT EXISTS idx_profile_media_user ON profile_media(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_story_media_user ON story_media(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_story_media_expires ON story_media(expires_at);

CREATE OR REPLACE VIEW active_story_media AS
SELECT * FROM story_media WHERE expires_at > now();
`;

export function getSupabaseClientForMedia(): SupabaseClient | null {
  return getSupabaseClient();
}

export async function checkMediaTables(): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: _supabaseInitError || 'No Supabase client' };

  try {
    const { error } = await client.from('profile_media').select('id').limit(1);

    if (error) {
      console.warn('[MediaStorage] Media tables not found in Supabase. Please create them in your Supabase SQL Editor:\n' + MEDIA_STACK_SQL);
      return { ok: false, error: `Tables missing: ${error.message}. Run the SQL shown in server logs in your Supabase SQL Editor.` };
    }

    console.log('[MediaStorage] Media tables verified OK');
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e.message };
  }
}

export function getMediaStackSql(): string {
  return MEDIA_STACK_SQL;
}
