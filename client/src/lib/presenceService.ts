import { featureFlags } from './featureFlags';
import { apiRequest } from './queryClient';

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
let _selfRepairTimer: ReturnType<typeof setInterval> | null = null;
let _tableNotConfigured = false;
let _tableRetryCount = 0;
let _locationWatchId: number | null = null;
let _currentLat: number | null = null;
let _currentLng: number | null = null;
let _currentAccuracy: number | null = null;
let _locationTimestamp: string | null = null;
let _consecutiveFailures = 0;
let _lastSuccessfulHeartbeat: number = 0;
let _selfRepairLog: string[] = [];
let _repairInProgress = false;
let _lastRepairAttempt: number = 0;
let _lastHeartbeatPayload: any = null;
let _lastNearbyParams: any = null;
let _lastNearbyCandidateCount: number = 0;
let _selfFilterApplied = false;
let _backgroundHeartbeatTimer: ReturnType<typeof setInterval> | null = null;
let _isBackgrounded = false;
let _currentBoostActive = false;
let _visibilityHandler: (() => void) | null = null;
let _beforeUnloadHandler: (() => void) | null = null;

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

function logRepair(action: string, detail?: any) {
  const entry = `[${new Date().toISOString()}] REPAIR: ${action}${detail ? ' ' + JSON.stringify(detail) : ''}`;
  _selfRepairLog.push(entry);
  if (_selfRepairLog.length > 50) _selfRepairLog.shift();
  logPresence('SELF_REPAIR', { action, detail });
}

export function getSelfRepairLog(): string[] {
  return [..._selfRepairLog];
}

async function doHeartbeat(userId: number, mode: string, presence: string, venueId: number | null, boostActive: boolean, placeId: string | null) {
  if (!featureFlags.enablePresenceBackendV1) return;

  if (_tableNotConfigured) {
    _tableRetryCount++;
    if (_tableRetryCount < 6) return;
    logRepair('TABLE_RETRY', { attempt: _tableRetryCount });
    _tableNotConfigured = false;
    _tableRetryCount = 0;
  }

  _debugState.lastUpsertAttempt = new Date().toISOString();

  try {
    _lastHeartbeatPayload = {
      mode,
      presence,
      venue_id: venueId ? String(venueId) : null,
      lat: _currentLat,
      lng: _currentLng,
      accuracy_m: _currentAccuracy,
      boost_active: boostActive,
      place_id: placeId,
      sentAt: new Date().toISOString(),
    };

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
      _consecutiveFailures = 0;
      _lastSuccessfulHeartbeat = Date.now();

      if (data.diagnostics) {
        if (data.diagnostics.locationFallback === 'pg_stored') {
          logRepair('SERVER_USED_PG_FALLBACK', { 
            fallbackLat: data.diagnostics.fallbackLat, 
            fallbackLng: data.diagnostics.fallbackLng 
          });
          if (!_currentLat || !_currentLng) {
            _currentLat = data.diagnostics.fallbackLat;
            _currentLng = data.diagnostics.fallbackLng;
            _debugState.localLat = data.diagnostics.fallbackLat;
            _debugState.localLng = data.diagnostics.fallbackLng;
            logRepair('COORDS_SYNCED_FROM_SERVER', { lat: _currentLat, lng: _currentLng });
          }
        }
        if (data.diagnostics.locationMissing) {
          logRepair('LOCATION_MISSING_HINT', 'Server reports no location — triggering geo re-request');
          attemptLocationRecovery();
        }
        if (data.diagnostics.locationInaccurate) {
          logRepair('LOCATION_INACCURATE', { accuracy: data.diagnostics.accuracy });
        }
      }
      if (data.effectiveLat && data.effectiveLng && !_currentLat && !_currentLng) {
        _currentLat = data.effectiveLat;
        _currentLng = data.effectiveLng;
        _debugState.localLat = data.effectiveLat;
        _debugState.localLng = data.effectiveLng;
        logRepair('COORDS_FROM_HEARTBEAT_RESPONSE', { lat: data.effectiveLat, lng: data.effectiveLng });
      }
    } else {
      _consecutiveFailures++;
      _debugState.lastUpsertSuccess = false;
      _debugState.lastUpsertError = data.error || 'Unknown error';
      if (data.tableNotConfigured) {
        _tableNotConfigured = true;
        _tableRetryCount = 0;
        logRepair('TABLE_NOT_CONFIGURED', 'Will retry after 6 heartbeat cycles');
      }
    }

  } catch (e: any) {
    _consecutiveFailures++;
    _debugState.lastUpsertSuccess = false;
    _debugState.lastUpsertError = e.message;
    logPresence('HEARTBEAT_ERROR', e.message);
  }
}

function attemptLocationRecovery() {
  if (_locationWatchId !== null) {
    navigator.geolocation.clearWatch(_locationWatchId);
    _locationWatchId = null;
  }
  startLocationWatch();
  logRepair('GEO_RESTARTED');
}

async function fetchServerCoords(): Promise<{ lat: number | null; lng: number | null } | null> {
  try {
    const res = await fetch('/api/presence/server-coords', { credentials: 'include' });
    if (!res.ok) return null;
    const data = await res.json();
    if (data.ok && data.lat && data.lng) {
      logRepair('SERVER_COORDS_FETCHED', { lat: data.lat, lng: data.lng });
      return { lat: data.lat, lng: data.lng };
    }
    return null;
  } catch {
    return null;
  }
}

function runSelfRepairCheck() {
  // Prevent re-entrant repair attempts
  if (_repairInProgress) {
    return;
  }

  const now = Date.now();
  
  // Check repair cooldown: skip if less than 45 seconds since last attempt
  if (_lastRepairAttempt > 0 && now - _lastRepairAttempt < 45000) {
    return;
  }

  _repairInProgress = true;

  if (!_currentLat || !_currentLng) {
    const locAge = _locationTimestamp ? now - new Date(_locationTimestamp).getTime() : Infinity;
    if (locAge > 30000 || !_locationTimestamp) {
      logRepair('NO_LOCATION_DETECTED', { locAge: locAge === Infinity ? 'never' : `${Math.round(locAge / 1000)}s` });
      _lastRepairAttempt = now;
      attemptLocationRecovery();
      
      fetchServerCoords().then(coords => {
        if (coords && coords.lat && coords.lng && !_currentLat && !_currentLng) {
          _currentLat = coords.lat;
          _currentLng = coords.lng;
          _debugState.localLat = coords.lat;
          _debugState.localLng = coords.lng;
          _locationTimestamp = new Date().toISOString();
          _debugState.locationTimestamp = _locationTimestamp;
          logRepair('SERVER_COORDS_APPLIED', { lat: coords.lat, lng: coords.lng, source: 'pg_fallback' });
        }
      }).catch(() => {});
    }
  }

  if (_heartbeatTimer && _lastSuccessfulHeartbeat > 0) {
    const heartbeatAge = now - _lastSuccessfulHeartbeat;
    if (heartbeatAge > 60000) {
      logRepair('HEARTBEAT_STALE', { ageMs: heartbeatAge, consecutiveFailures: _consecutiveFailures });
      if (_debugState.userId) {
        const uid = parseInt(_debugState.userId);
        logRepair('HEARTBEAT_RESTART', { userId: uid });
        _lastRepairAttempt = now;
        stopHeartbeat();
        // Note: boost_active is not available in _debugState, passing false as fallback
        startHeartbeat(uid, _debugState.beaconMode, _debugState.presenceState,
          _debugState.venueId ? parseInt(_debugState.venueId) : null,
          false, _debugState.placeId);
      }
    }
  }

  if (_consecutiveFailures >= 5) {
    logRepair('CONSECUTIVE_FAILURES', { count: _consecutiveFailures });
    _consecutiveFailures = 0;
    if (_debugState.userId) {
      const uid = parseInt(_debugState.userId);
      logRepair('FULL_RECOVERY', { userId: uid });
      _lastRepairAttempt = now;
      stopHeartbeat();
      attemptLocationRecovery();
      setTimeout(() => {
        _repairInProgress = false;
        // Note: boost_active is not available in _debugState, passing false as fallback
        startHeartbeat(uid, _debugState.beaconMode, _debugState.presenceState,
          _debugState.venueId ? parseInt(_debugState.venueId) : null,
          false, _debugState.placeId);
      }, 2000);
      return;
    }
  }

  _repairInProgress = false;
}

function startSelfRepair() {
  if (_selfRepairTimer) return;
  _selfRepairTimer = setInterval(runSelfRepairCheck, 30000);
  logRepair('SELF_REPAIR_STARTED', { checkInterval: '30s' });
}

function stopSelfRepair() {
  if (_selfRepairTimer) {
    clearInterval(_selfRepairTimer);
    _selfRepairTimer = null;
    logRepair('SELF_REPAIR_STOPPED');
  }
}

function setupVisibilityHandler() {
  teardownVisibilityHandler();

  _visibilityHandler = () => {
    if (!_debugState.userId) return;
    const userId = parseInt(_debugState.userId);
    const mode = _debugState.beaconMode;
    const presence = _debugState.presenceState;
    const venueId = _debugState.venueId ? parseInt(_debugState.venueId) : null;
    const boostActive = _currentBoostActive;
    const placeId = _debugState.placeId;

    if (document.hidden) {
      _isBackgrounded = true;
      if (_heartbeatTimer) {
        clearInterval(_heartbeatTimer);
        _heartbeatTimer = null;
      }
      _backgroundHeartbeatTimer = setInterval(() => {
        doHeartbeat(userId, mode, presence, venueId, boostActive, placeId);
      }, 30000);
      logPresence('HEARTBEAT_BACKGROUND', { interval: '30s' });
    } else {
      _isBackgrounded = false;
      if (_backgroundHeartbeatTimer) {
        clearInterval(_backgroundHeartbeatTimer);
        _backgroundHeartbeatTimer = null;
      }
      doHeartbeat(userId, mode, presence, venueId, boostActive, placeId);
      _heartbeatTimer = setInterval(() => {
        doHeartbeat(userId, mode, presence, venueId, boostActive, placeId);
      }, 10000);
      logPresence('HEARTBEAT_FOREGROUND', { interval: '10s' });
    }
  };

  _beforeUnloadHandler = () => {
    if (!_debugState.userId) return;
    const payload = {
      mode: _debugState.beaconMode,
      presence: _debugState.presenceState,
      venue_id: _debugState.venueId,
      lat: _currentLat,
      lng: _currentLng,
      accuracy_m: _currentAccuracy,
      boost_active: _currentBoostActive,
      place_id: _debugState.placeId,
    };
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    navigator.sendBeacon('/api/presence/heartbeat', blob);
    logPresence('HEARTBEAT_BEACON_SENT');
  };

  document.addEventListener('visibilitychange', _visibilityHandler);
  window.addEventListener('beforeunload', _beforeUnloadHandler);
}

function teardownVisibilityHandler() {
  if (_visibilityHandler) {
    document.removeEventListener('visibilitychange', _visibilityHandler);
    _visibilityHandler = null;
  }
  if (_beforeUnloadHandler) {
    window.removeEventListener('beforeunload', _beforeUnloadHandler);
    _beforeUnloadHandler = null;
  }
  if (_backgroundHeartbeatTimer) {
    clearInterval(_backgroundHeartbeatTimer);
    _backgroundHeartbeatTimer = null;
  }
  _isBackgrounded = false;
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
  _currentBoostActive = boostActive;
  _consecutiveFailures = 0;
  _lastSuccessfulHeartbeat = 0;

  doHeartbeat(userId, mode, presence, venueId, boostActive, placeId);

  _heartbeatTimer = setInterval(() => {
    doHeartbeat(userId, mode, presence, venueId, boostActive, placeId);
  }, 10000);

  setupVisibilityHandler();
  startSelfRepair();
  logPresence('HEARTBEAT_STARTED', { userId, mode, interval: '10s', selfRepair: 'enabled', backgroundSurvival: 'enabled' });
}

export function updateHeartbeatParams(mode: string, presence: string, venueId: number | null, boostActive: boolean, placeId: string | null) {
  _debugState.beaconMode = mode;
  _debugState.presenceState = presence;
  _debugState.venueId = venueId ? String(venueId) : null;
  _debugState.placeId = placeId;
  _currentBoostActive = boostActive;

  if ((_heartbeatTimer || _backgroundHeartbeatTimer) && _debugState.userId) {
    stopHeartbeat();
    startHeartbeat(parseInt(_debugState.userId), mode, presence, venueId, boostActive, placeId);
  }
}

export function isHeartbeatRunning(): boolean {
  return _heartbeatTimer !== null || _backgroundHeartbeatTimer !== null;
}

export function stopHeartbeat() {
  if (_heartbeatTimer) {
    clearInterval(_heartbeatTimer);
    _heartbeatTimer = null;
    logPresence('HEARTBEAT_STOPPED');
  }
  teardownVisibilityHandler();
  stopSelfRepair();
  _debugState.beaconOn = false;
  _consecutiveFailures = 0;
}

export async function fetchNearbyPresence(mode: string, lat: number, lng: number, radiusMeters: number, placeId?: string | null, venueId?: number | null): Promise<NearbyCandidate[]> {
  if (!featureFlags.enablePresenceBackendV1) return [];

  try {
    const params = new URLSearchParams({ mode });
    _lastNearbyParams = { mode, lat, lng, radiusMeters, placeId, venueId, requestedAt: new Date().toISOString() };
    if (!isNaN(lat) && !isNaN(lng)) {
      params.set('lat', String(lat));
      params.set('lng', String(lng));
    }
    params.set('radius', String(radiusMeters));
    if (venueId) {
      params.set('venue_id', String(venueId));
    } else if (placeId) {
      params.set('place_id', placeId);
    }

    const res = await fetch(`/api/presence/nearby?${params}`, { credentials: 'include' });
    const data = await res.json();

    if (data.candidates) {
      _debugState.nearbyRawCount = data.rawCount || 0;
      _debugState.nearbyAfterDistanceCount = data.candidates.length;
      _lastNearbyCandidateCount = data.candidates?.length || 0;
      _selfFilterApplied = true;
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

export function getPresenceAuditInfo() {
  const supabaseUrl = '__SUPABASE_FINGERPRINT__';
  return {
    buildEnv: import.meta.env.MODE || 'unknown',
    supabaseFingerprint: supabaseUrl,
    userId: _debugState.userId,
    lastHeartbeatPayload: _lastHeartbeatPayload,
    lastNearbyParams: _lastNearbyParams,
    lastNearbyCandidateCount: _lastNearbyCandidateCount,
    selfFilterApplied: _selfFilterApplied,
    beaconOn: _debugState.beaconOn,
    beaconMode: _debugState.beaconMode,
    locationAvailable: !!_currentLat && !!_currentLng,
    isBackgrounded: _isBackgrounded,
  };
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
