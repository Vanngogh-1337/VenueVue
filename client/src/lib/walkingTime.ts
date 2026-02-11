export const BEACON_RADIUS_M: number =
  Number(import.meta.env.VITE_VV_BEACON_RADIUS_M) || 1800;

export function haversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;

  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatWalkingTime(distanceMeters: number): string | null {
  if (distanceMeters < 200) return "Nearby";
  if (distanceMeters < 400) return "~5 min walk";
  if (distanceMeters < 800) return "~10 min walk";
  if (distanceMeters < 1200) return "~15 min walk";
  if (distanceMeters < 1800) return "~20 min walk";
  return null;
}
