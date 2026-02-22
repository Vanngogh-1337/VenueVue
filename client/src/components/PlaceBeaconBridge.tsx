import { useEffect, useRef } from 'react';
import { usePlaceStore } from '@/lib/placeStore';
import { useBeaconStore } from '@/lib/beaconStore';
import { featureFlags } from '@/lib/featureFlags';

export default function PlaceBeaconBridge() {
  const placeId = usePlaceStore((s) => s.currentPlace?.placeId);
  const beaconEnabled = useBeaconStore((s) => s.enabled);
  const setPlaceId = useBeaconStore((s) => s.setPlaceId);
  const lastSyncedPlaceId = useRef<string | null>(null);

  useEffect(() => {
    if (!beaconEnabled) return;
    if (!featureFlags.enablePlaceShadowVenues && !featureFlags.harmonyBrokerV1) return;

    const newPlaceId = placeId ?? null;

    if (newPlaceId === lastSyncedPlaceId.current) return;

    lastSyncedPlaceId.current = newPlaceId;
    if (newPlaceId) {
      setPlaceId(newPlaceId);
    }
  }, [placeId, beaconEnabled, setPlaceId]);

  return null;
}
