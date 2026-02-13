import { featureFlags } from './featureFlags';
import { apiRequest } from './queryClient';
import { usePlaceStore } from '@/lib/placeStore';

export interface PresenceDebugState {
  supabaseConnected: boolean;
  supabaseError: string | null;
  tableOk: boolean;
  tableError: string | null;
  userId: string | null;
  beaconOn: boolean;
  beaconMode: string;
  presenceState: string;
  venueId: string | null;
  localLat: number | null;
  localLng: number | null;
  localAccuracy: number | null;
  locationTimestamp: string | null;
  lastUpsertAttempt: string | null;
  lastUpsertSuccess: boolean | null;
  lastUpsertError: string | null;
  serverUpdatedAt: string | null;
  nearbyRawCount: number;
  nearbyAfterDistanceCount: number;
  placeId: string | null;
  exclusionReasons: {
    MODE_MISMATCH: number;
    NO_LOCATION: number;
    STALE: number;
    OUT_OF_RADIUS: number;
    BEACON_OFF: number;
  };
}

export interface NearbyCandidate {
  user_id: string;
  mode: string;
  presence: string;
  venue_id: string | null;
  lat: number;
  lng: number;
  boost_active: boolean;
  distance_m: number;
  updated_at: string;
  place_id?: string | null;
  profile?: {
    id: number;
    username: string;
    displayName: string | null;
    profilePictureUrl: string | null;
    bio: string | null;
    age: number | null;
    city: string | null;
    interests: string[] | null;
    occupation: string | null;
  };
}

let _debugState: PresenceDebugState = createDefaultDebugState();
let _heartbeatTimer: ReturnType<typeof setInterval> | null = null;
let _locationWatchId: number | null = null;
let _currentLat: number | null = null;
let _currentLng: number | null = null;
let _currentAccuracy: number | null = null;
let _locationTimestamp: string | null = null;

function createDefaultDebugState(): PresenceDebugState {
  return {
    supabaseConnected: false,
    supabaseError: null,
    tableOk: false,
    tableError: null,
    userId: null,
    beaconOn: false,
    beaconMode: 'social',
    presenceState: 'off_grid',
    venueId: null,
    localLat: null,
    localLng: null,
    localAccuracy: null,
    locationTimestamp: null,
    lastUpsertAttempt: null,
    lastUpsertSuccess: null,
    lastUpsertError: null,
    serverUpdatedAt: null,
    nearbyRawCount: 0,
    nearbyAfterDistanceCount: 0,
    placeId: null,
    exclusionReasons: {
      MODE_MISMATCH: 0,
      NO_LOCATION: 0,
      STALE: 0,
      OUT_OF_RADIUS: 0,
      BEACON_OFF: 0,
    },
  };
}

export function getPresenceDebugState(): PresenceDebugState {
  return { ..._debugState };
}

function logPresence(event: string, payload?: any) {
  const ts = new Date().toISOString();
  console.log(`[Presence ${ts}] ${event}`, payload || '');
}

export function startLocationWatch() {
  if (_locationWatchId !== null) return;
  if (!navigator.geolocation) {
    logPresence('GEOLOCATION_UNAVAILABLE');
    return;
  }

  _locationWatchId = navigator.geolocation.watchPosition(
    (pos) => {
      _currentLat = pos.coords.latitude;
      _currentLng = pos.coords.longitude;
      _currentAccuracy = pos.coords.accuracy;
      _locationTimestamp = new Date().toISOString();
      _debugState.localLat = _currentLat;
      _debugState.localLng = _currentLng;
      _debugState.localAccuracy = _currentAccuracy;
      _debugState.locationTimestamp = _locationTimestamp;
    },
    (err) => {
      logPresence('GEOLOCATION_ERROR', { code: err.code, message: err.message });
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
  );
}

export function stopLocationWatch() {
  if (_locationWatchId !== null) {
    navigator.geolocation.clearWatch(_locationWatchId);
    _locationWatchId = null;
  }
}

export function getDeviceLocation(): { lat: number | null; lng: number | null; accuracy: number | null; timestamp: string | null } {
  return { lat: _currentLat, lng: _currentLng, accuracy: _currentAccuracy, timestamp: _locationTimestamp };
}

async function doHeartbeat(userId: number, mode: string, presence: string, venueId: number | null, boostActive: boolean, placeId: string | null) {
  if (!featureFlags.enablePresenceBackendV1) return;

  _debugState.lastUpsertAttempt = new Date().toISOString();

  try {
    const res = await apiRequest('PUT', '/api/presence/heartbeat', {
      mode,
      presence,
      venue_id: venueId ? String(venueId) : null,
      lat: _currentLat,
      lng: _currentLng,
      accuracy_m: _currentAccuracy,
      boost_active: boostActive,
      place_id: placeId,
    });

    const data = await res.json();

    if (data.ok) {
      _debugState.lastUpsertSuccess = true;
      _debugState.lastUpsertError = null;
      _debugState.serverUpdatedAt = data.serverUpdatedAt || null;
      _debugState.supabaseConnected = true;
      _debugState.tableOk = true;
    } else {
      _debugState.lastUpsertSuccess = false;
      _debugState.lastUpsertError = data.error || 'Unknown error';
    }

    if (data.resolvedPlace?.status === 'PLACE_FOUND' && data.resolvedPlace.place) {
      const store = usePlaceStore.getState();
      if (!store.currentPlace || store.currentPlace.placeId !== data.resolvedPlace.place.placeId) {
        usePlaceStore.setState({
          currentPlace: {
            id: 0,
            placeId: data.resolvedPlace.place.placeId,
            name: data.resolvedPlace.place.name,
            displayLabel: data.resolvedPlace.place.displayLabel,
            lat: data.resolvedPlace.place.lat,
            lng: data.resolvedPlace.place.lng,
            address: data.resolvedPlace.place.address,
            types: data.resolvedPlace.place.types,
            isClaimed: false,
            claimedVenueId: null,
            distance: data.resolvedPlace.place.distance || 0,
          },
          isOutAndAbout: false,
        });
      }
    } else if (data.resolvedPlace?.status === 'OUT_AND_ABOUT') {
      usePlaceStore.setState({
        currentPlace: null,
        isOutAndAbout: true,
      });
    }
  } catch (e: any) {
    _debugState.lastUpsertSuccess = false;
    _debugState.lastUpsertError = e.message;
    logPresence('HEARTBEAT_ERROR', e.message);
  }
}

export function startHeartbeat(userId: number, mode: string, presence: string, venueId: number | null, boostActive: boolean, placeId: string | null) {
  if (!featureFlags.enablePresenceBackendV1) return;

  stopHeartbeat();
  startLocationWatch();

  _debugState.userId = String(userId);
  _debugState.beaconOn = true;
  _debugState.beaconMode = mode;
  _debugState.presenceState = presence;
  _debugState.venueId = venueId ? String(venueId) : null;
  _debugState.placeId = placeId;

  doHeartbeat(userId, mode, presence, venueId, boostActive, placeId);

  _heartbeatTimer = setInterval(() => {
    doHeartbeat(userId, mode, presence, venueId, boostActive, placeId);
  }, 5000);

  logPresence('HEARTBEAT_STARTED', { userId, mode, interval: '5s' });
}

export function updateHeartbeatParams(mode: string, presence: string, venueId: number | null, boostActive: boolean, placeId: string | null) {
  _debugState.beaconMode = mode;
  _debugState.presenceState = presence;
  _debugState.venueId = venueId ? String(venueId) : null;

  if (_heartbeatTimer && _debugState.userId) {
    stopHeartbeat();
    startHeartbeat(parseInt(_debugState.userId), mode, presence, venueId, boostActive, placeId);
  }
}

export function stopHeartbeat() {
  if (_heartbeatTimer) {
    clearInterval(_heartbeatTimer);
    _heartbeatTimer = null;
    logPresence('HEARTBEAT_STOPPED');
  }
  _debugState.beaconOn = false;
}

export async function fetchNearbyPresence(mode: string, lat: number, lng: number, radiusMeters: number, placeId?: string | null): Promise<NearbyCandidate[]> {
  if (!featureFlags.enablePresenceBackendV1) return [];

  try {
    const params = new URLSearchParams({
      mode,
      lat: String(lat),
      lng: String(lng),
      radius: String(radiusMeters),
    });
    if (placeId) {
      params.set('place_id', placeId);
    }

    const res = await fetch(`/api/presence/nearby?${params}`, { credentials: 'include' });
    const data = await res.json();

    if (data.candidates) {
      _debugState.nearbyRawCount = data.rawCount || 0;
      _debugState.nearbyAfterDistanceCount = data.candidates.length;
      if (data.exclusionReasons) {
        _debugState.exclusionReasons = data.exclusionReasons;
      }
      return data.candidates;
    }
    return [];
  } catch (e: any) {
    logPresence('NEARBY_QUERY_ERROR', e.message);
    return [];
  }
}

export async function checkPresenceStatus(): Promise<{ connected: boolean; tableOk: boolean; error?: string }> {
  try {
    const res = await fetch('/api/presence/status', { credentials: 'include' });
    const data = await res.json();
    _debugState.supabaseConnected = data.connected;
    _debugState.supabaseError = data.error || null;
    _debugState.tableOk = data.tableOk;
    _debugState.tableError = data.tableError || null;
    return data;
  } catch (e: any) {
    return { connected: false, tableOk: false, error: e.message };
  }
}
