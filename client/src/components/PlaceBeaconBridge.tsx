import { useEffect, useRef } from 'react';
import { usePlaceStore } from '@/lib/placeStore';
import { useBeaconStore } from '@/lib/beaconStore';
import { featureFlags } from '@/lib/featureFlags';

export default function PlaceBeaconBridge() {
  const currentPlace = usePlaceStore((s) => s.currentPlace);
  const beaconEnabled = useBeaconStore((s) => s.enabled);
  const setPlaceId = useBeaconStore((s) => s.setPlaceId);
  const lastSyncedPlaceId = useRef<string | null>(null);

  useEffect(() => {
    if (!featureFlags.enablePlaceShadowVenues || !beaconEnabled) return;

    const newPlaceId = currentPlace?.placeId ?? null;

    if (newPlaceId === lastSyncedPlaceId.current) return;

    lastSyncedPlaceId.current = newPlaceId;
    setPlaceId(newPlaceId);
  }, [currentPlace?.placeId, beaconEnabled, setPlaceId]);

  return null;
}
