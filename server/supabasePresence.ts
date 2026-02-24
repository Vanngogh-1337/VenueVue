import { createClient, SupabaseClient } from '@supabase/supabase-js';

let _client: SupabaseClient | null = null;
let _initError: string | null = null;
let _tableChecked = false;
let _tableOk = false;
let _tableLastCheckTime = 0;
const TABLE_RECHECK_INTERVAL_MS = 5 * 60 * 1000;

const SAFE_COLUMNS = 'user_id, beacon_on, mode, presence, venue_id, lat, lng, accuracy_m, boost_active, updated_at';
const SAFE_COLUMNS_WITH_PLACE = 'user_id, beacon_on, mode, presence, venue_id, place_id, lat, lng, accuracy_m, boost_active, updated_at';
let _placeIdMissing = false;

export interface PresenceRow {
  user_id: string;
  beacon_on: boolean;
  mode: string;
  presence: string;
  venue_id: string | null;
  place_id: string | null;
  lat: number | null;
  lng: number | null;
  accuracy_m: number | null;
  boost_active: boolean;
  updated_at: string;
}

export interface PresenceUpsertInput {
  user_id: string;
  beacon_on: boolean;
  mode: string;
  presence: string;
  venue_id: string | null;
  place_id: string | null;
  lat: number | null;
  lng: number | null;
  accuracy_m: number | null;
  boost_active: boolean;
}

function getClient(): SupabaseClient | null {
  if (_client) return _client;

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;

  if (!url || !key) {
    _initError = 'Missing SUPABASE_URL or SUPABASE_ANON_KEY env vars';
    return null;
  }

  try {
    _client = createClient(url, key);
    _initError = null;
  } catch (e: any) {
    _initError = e.message || 'Failed to create Supabase client';
  }

  return _client;
}

export function getPresenceClient(): SupabaseClient | null {
  return getClient();
}

export function getPresenceInitError(): string | null {
  if (!_client) getClient();
  return _initError;
}

export function isPresenceAvailable(): boolean {
  return getClient() !== null;
}

export async function checkPresenceTable(): Promise<{ ok: boolean; error?: string }> {
  const now = Date.now();
  if (_tableChecked && _tableOk) return { ok: true };
  if (_tableChecked && !_tableOk && (now - _tableLastCheckTime) < TABLE_RECHECK_INTERVAL_MS) {
    return { ok: false, error: 'presence_sessions table not configured' };
  }

  const client = getClient();
  if (!client) return { ok: false, error: _initError || 'No Supabase client' };

  try {
    const { error } = await client.from('presence_sessions').select('user_id').limit(1);
    _tableChecked = true;
    _tableLastCheckTime = now;

    if (error) {
      _tableOk = false;
      const createSQL = `
CREATE TABLE IF NOT EXISTS presence_sessions (
  user_id TEXT PRIMARY KEY,
  beacon_on BOOLEAN NOT NULL DEFAULT false,
  mode TEXT NOT NULL DEFAULT 'social',
  presence TEXT NOT NULL DEFAULT 'off_grid',
  venue_id TEXT,
  place_id TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  accuracy_m DOUBLE PRECISION,
  boost_active BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_presence_beacon_mode ON presence_sessions(beacon_on, mode);
CREATE INDEX IF NOT EXISTS idx_presence_updated ON presence_sessions(updated_at);
CREATE INDEX IF NOT EXISTS idx_presence_place_id_mode ON presence_sessions(place_id, mode, beacon_on);
CREATE INDEX IF NOT EXISTS idx_presence_lat ON presence_sessions(lat);
CREATE INDEX IF NOT EXISTS idx_presence_lng ON presence_sessions(lng);
CREATE INDEX IF NOT EXISTS idx_presence_lat_lng ON presence_sessions(lat, lng);`;
      console.warn('[Presence] presence_sessions table not found. Run this SQL in Supabase:\n' + createSQL);
      return { ok: false, error: 'presence_sessions table not configured' };
    }

    _tableOk = true;
    console.log('[Presence] Table OK.');
    return { ok: true };
  } catch (e: any) {
    _tableChecked = true;
    _tableOk = false;
    _tableLastCheckTime = now;
    return { ok: false, error: e.message };
  }
}

export function isPresenceTableAvailable(): boolean {
  return _tableOk;
}

async function resilientSelect(
  client: SupabaseClient,
  queryBuilder: (cols: string) => any
): Promise<{ data: any[]; error?: string }> {
  if (_placeIdMissing) {
    const { data, error } = await queryBuilder(SAFE_COLUMNS);
    if (error) return { data: [], error: error.message };
    return { data: (data || []).map((r: any) => ({ ...r, place_id: null })) };
  }

  const { data, error } = await queryBuilder(SAFE_COLUMNS_WITH_PLACE);
  if (!error) return { data: data || [] };

  const errMsg = (error.message || '').toLowerCase();
  if (errMsg.includes('column') || errMsg.includes('place_id')) {
    if (!_placeIdMissing) {
      console.warn(`[Presence] place_id column not found in presence_sessions, using fallback (this message will not repeat)`);
      _placeIdMissing = true;
    }
    const retry = await queryBuilder(SAFE_COLUMNS);
    if (retry.error) {
      return { data: [], error: retry.error.message };
    }
    return { data: (retry.data || []).map((r: any) => ({ ...r, place_id: null })) };
  }

  return { data: [], error: error.message };
}

function retryWithoutMissingColumn(error: any, row: Record<string, any>): string | null {
  const errLower = (error.message || '').toLowerCase();
  if (errLower.includes("could not find") && errLower.includes("column")) {
    const colMatch = error.message.match(/'(\w+)' column/i);
    const missingCol = colMatch?.[1];
    if (missingCol && row[missingCol] !== undefined) {
      if (!_placeIdMissing && missingCol === 'place_id') {
        _placeIdMissing = true;
        console.warn(`[Presence] Column '${missingCol}' missing from presence_sessions, using fallback`);
      }
      delete row[missingCol];
      return missingCol;
    }
  }
  if (errLower.includes("column") && errLower.includes("does not exist")) {
    const colMatch = error.message.match(/column\s+"?(\w+)"?/i);
    const missingCol = colMatch?.[1];
    if (missingCol && row[missingCol] !== undefined) {
      console.warn(`[Presence] Column '${missingCol}' does not exist in presence_sessions, retrying without it`);
      delete row[missingCol];
      return missingCol;
    }
  }
  return null;
}

export async function upsertPresence(input: PresenceUpsertInput): Promise<{ ok: boolean; error?: string; serverUpdatedAt?: string; tableNotConfigured?: boolean }> {
  const client = getClient();
  if (!client) return { ok: false, error: _initError || 'No Supabase client' };

  if (_tableChecked && !_tableOk) {
    const recheck = await checkPresenceTable();
    if (!recheck.ok) {
      return { ok: false, error: 'presence_sessions table not configured', tableNotConfigured: true };
    }
  }

  if (!_tableChecked) {
    const check = await checkPresenceTable();
    if (!check.ok) {
      return { ok: false, error: check.error || 'Table not available', tableNotConfigured: true };
    }
  }

  const row: Record<string, any> = {
    ...input,
    updated_at: new Date().toISOString(),
  };
  if (_placeIdMissing) delete row.place_id;

  const { data, error } = await client
    .from('presence_sessions')
    .upsert(row, { onConflict: 'user_id' })
    .select('updated_at')
    .single();

  if (error) {
    const removed = retryWithoutMissingColumn(error, row);
    if (removed) {
      const retry = await client
        .from('presence_sessions')
        .upsert(row, { onConflict: 'user_id' })
        .select('updated_at')
        .single();
      if (retry.error) {
        const removed2 = retryWithoutMissingColumn(retry.error, row);
        if (removed2) {
          const retry2 = await client
            .from('presence_sessions')
            .upsert(row, { onConflict: 'user_id' })
            .select('updated_at')
            .single();
          if (retry2.error) return { ok: false, error: retry2.error.message };
          return { ok: true, serverUpdatedAt: retry2.data?.updated_at };
        }
        return { ok: false, error: retry.error.message };
      }
      return { ok: true, serverUpdatedAt: retry.data?.updated_at };
    }
    return { ok: false, error: error.message };
  }

  return { ok: true, serverUpdatedAt: data?.updated_at };
}

export async function getNearbyPresence(params: {
  mode: string;
  excludeUserId: string;
  ttlSeconds: number;
}): Promise<{ rows: PresenceRow[]; error?: string }> {
  const client = getClient();
  if (!client) return { rows: [], error: _initError || 'No Supabase client' };

  const cutoff = new Date(Date.now() - params.ttlSeconds * 1000).toISOString();

  const result = await resilientSelect(client, (cols) =>
    client
      .from('presence_sessions')
      .select(cols)
      .eq('beacon_on', true)
      .eq('mode', params.mode)
      .gte('updated_at', cutoff)
      .neq('user_id', params.excludeUserId)
  );

  if (result.error) {
    return { rows: [], error: result.error };
  }

  return { rows: result.data as PresenceRow[] };
}

export async function getOwnPresence(userId: string): Promise<{ row: PresenceRow | null; error?: string }> {
  const client = getClient();
  if (!client) return { row: null, error: _initError || 'No Supabase client' };

  const result = await resilientSelect(client, (cols) =>
    client
      .from('presence_sessions')
      .select(cols)
      .eq('user_id', userId)
      .single()
  );

  if (result.error && !result.error.includes('PGRST116')) {
    return { row: null, error: result.error };
  }

  return { row: (result.data?.[0] ?? result.data) as PresenceRow | null };
}

export async function clearPresence(userId: string): Promise<{ ok: boolean; error?: string }> {
  const client = getClient();
  if (!client) return { ok: false, error: _initError || 'No Supabase client' };

  const row: Record<string, any> = {
    user_id: userId,
    beacon_on: false,
    mode: 'social',
    presence: 'off_grid',
    venue_id: null,
    lat: null,
    lng: null,
    accuracy_m: null,
    boost_active: false,
    updated_at: new Date().toISOString(),
  };
  if (!_placeIdMissing) row.place_id = null;

  const { error } = await client
    .from('presence_sessions')
    .upsert(row, { onConflict: 'user_id' });

  if (error) {
    const removed = retryWithoutMissingColumn(error, row);
    if (removed) {
      const retry = await client.from('presence_sessions').upsert(row, { onConflict: 'user_id' });
      if (retry.error) {
        const removed2 = retryWithoutMissingColumn(retry.error, row);
        if (removed2) {
          const retry2 = await client.from('presence_sessions').upsert(row, { onConflict: 'user_id' });
          if (retry2.error) return { ok: false, error: retry2.error.message };
          return { ok: true };
        }
        return { ok: false, error: retry.error.message };
      }
      return { ok: true };
    }
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function clearAllPresence(): Promise<{ ok: boolean; clearedCount: number; error?: string }> {
  const client = getClient();
  if (!client) return { ok: false, clearedCount: 0, error: _initError || 'No Supabase client' };

  const { data: allRows } = await client
    .from('presence_sessions')
    .select('user_id')
    .eq('beacon_on', true);

  const count = allRows?.length || 0;

  const { error } = await client
    .from('presence_sessions')
    .update({ beacon_on: false, updated_at: new Date().toISOString() })
    .eq('beacon_on', true);

  if (error) return { ok: false, clearedCount: 0, error: error.message };
  return { ok: true, clearedCount: count };
}

export async function getPresenceByPlaceId(params: {
  placeId: string;
  mode: string;
  excludeUserId: string;
  ttlSeconds?: number;
}): Promise<{ rows: PresenceRow[]; error?: string }> {
  const client = getClient();
  if (!client) return { rows: [], error: 'No client' };
  
  const { placeId, mode, excludeUserId, ttlSeconds = 90 } = params;
  const cutoff = new Date(Date.now() - ttlSeconds * 1000).toISOString();
  
  const result = await resilientSelect(client, (cols) =>
    client
      .from('presence_sessions')
      .select(cols)
      .eq('place_id', placeId)
      .eq('mode', mode)
      .eq('beacon_on', true)
      .neq('user_id', excludeUserId)
      .gte('updated_at', cutoff)
  );
  
  if (result.error) return { rows: [], error: result.error };
  return { rows: result.data as PresenceRow[] };
}

export async function getPresenceByVenueId(params: {
  venueId: string;
  mode: string;
  excludeUserId: string;
  ttlSeconds?: number;
}): Promise<{ rows: PresenceRow[]; error?: string }> {
  const client = getClient();
  if (!client) return { rows: [], error: 'No client' };
  
  const { venueId, mode, excludeUserId, ttlSeconds = 90 } = params;
  const cutoff = new Date(Date.now() - ttlSeconds * 1000).toISOString();
  
  const result = await resilientSelect(client, (cols) =>
    client
      .from('presence_sessions')
      .select(cols)
      .eq('venue_id', venueId)
      .eq('mode', mode)
      .eq('beacon_on', true)
      .neq('user_id', excludeUserId)
      .gte('updated_at', cutoff)
  );
  
  if (result.error) return { rows: [], error: result.error };
  return { rows: result.data as PresenceRow[] };
}

export async function getAllPresenceRows(): Promise<{ rows: PresenceRow[]; error?: string }> {
  const client = getClient();
  if (!client) return { rows: [], error: _initError || 'No Supabase client' };

  const result = await resilientSelect(client, (cols) =>
    client
      .from('presence_sessions')
      .select(cols)
      .eq('beacon_on', true)
  );

  if (result.error) return { rows: [], error: result.error };
  return { rows: result.data as PresenceRow[] };
}

export async function refreshPresenceRow(userId: string, lat: number, lng: number, mode: string): Promise<{ ok: boolean; error?: string }> {
  const client = getClient();
  if (!client) return { ok: false, error: 'No client' };

  const row: Record<string, any> = {
    user_id: userId,
    beacon_on: true,
    mode,
    lat,
    lng,
    updated_at: new Date().toISOString(),
  };

  const { error } = await client
    .from('presence_sessions')
    .upsert(row, { onConflict: 'user_id' });

  if (error) {
    const removed = retryWithoutMissingColumn(error, row);
    if (removed) {
      const retry = await client.from('presence_sessions').upsert(row, { onConflict: 'user_id' });
      if (retry.error) return { ok: false, error: retry.error.message };
      return { ok: true };
    }
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function markPresenceInactive(userId: string): Promise<{ ok: boolean; error?: string }> {
  const client = getClient();
  if (!client) return { ok: false, error: 'No client' };

  const { error } = await client
    .from('presence_sessions')
    .update({ beacon_on: false, updated_at: new Date().toISOString() })
    .eq('user_id', userId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function getAllPresenceRowsUnfiltered(): Promise<{ rows: PresenceRow[]; error?: string }> {
  const client = getClient();
  if (!client) return { rows: [], error: _initError || 'No Supabase client' };

  const result = await resilientSelect(client, (cols) =>
    client.from('presence_sessions').select(cols)
  );

  if (result.error) return { rows: [], error: result.error };
  return { rows: result.data as PresenceRow[] };
}

export function haversineDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface BoundingBox {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export function calculateBoundingBox(lat: number, lng: number, radiusMeters: number): BoundingBox {
  const R = 6371000;
  const latDelta = (radiusMeters / R) * (180 / Math.PI);
  const lngDelta = (radiusMeters / (R * Math.cos((lat * Math.PI) / 180))) * (180 / Math.PI);
  return {
    minLat: lat - latDelta,
    maxLat: lat + latDelta,
    minLng: lng - lngDelta,
    maxLng: lng + lngDelta,
  };
}

export async function getNearbyPresenceWithBounds(params: {
  lat: number;
  lng: number;
  radiusMeters: number;
  mode: string;
  excludeUserId: string;
  ttlSeconds: number;
}): Promise<{ rows: PresenceRow[]; error?: string }> {
  const client = getClient();
  if (!client) return { rows: [], error: _initError || 'No Supabase client' };

  const { lat, lng, radiusMeters, mode, excludeUserId, ttlSeconds } = params;
  const cutoff = new Date(Date.now() - ttlSeconds * 1000).toISOString();
  const bounds = calculateBoundingBox(lat, lng, radiusMeters);

  const result = await resilientSelect(client, (cols) =>
    client
      .from('presence_sessions')
      .select(cols)
      .eq('beacon_on', true)
      .eq('mode', mode)
      .gte('updated_at', cutoff)
      .neq('user_id', excludeUserId)
      .gte('lat', bounds.minLat)
      .lte('lat', bounds.maxLat)
      .gte('lng', bounds.minLng)
      .lte('lng', bounds.maxLng)
  );

  if (result.error) {
    return { rows: [], error: result.error };
  }

  return { rows: result.data as PresenceRow[] };
}
