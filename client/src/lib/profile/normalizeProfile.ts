const PREFER_NOT_PATTERNS = [
  'prefer not',
  'prefer not to say',
  'n/a',
  'none',
  'null',
  'undefined',
  'not specified',
  'rather not say',
];

export function normalizeStringField(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (PREFER_NOT_PATTERNS.some(p => lower === p || lower.startsWith(p))) return null;
  return trimmed;
}

export function normalizeChips(list: (string | null | undefined)[] | null | undefined, maxCount: number = 5): string[] {
  if (!list) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of list) {
    const normalized = normalizeStringField(item);
    if (!normalized) continue;
    const key = normalized.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(normalized);
    if (result.length >= maxCount) break;
  }
  return result;
}

export interface NormalizedPhoto {
  id: string;
  url: string;
  thumbUrl: string;
  order: number;
}

export function normalizePhotos(photos: string[] | null | undefined): NormalizedPhoto[] {
  if (!photos || photos.length === 0) return [];
  return photos
    .filter(url => url && typeof url === 'string' && url.trim().length > 0)
    .map((url, i) => ({
      id: `photo-${i}`,
      url: url.trim(),
      thumbUrl: url.trim(),
      order: i,
    }));
}

export function computeBeaconCardPhotos(
  photoGallery: string[] | null | undefined,
  profilePictureUrl: string | null | undefined,
  maxPhotos: number = 4
): { photos: NormalizedPhoto[]; count: number } {
  const normalized = normalizePhotos(photoGallery);
  const photos = normalized.slice(0, maxPhotos);
  if (photos.length === 0 && profilePictureUrl) {
    photos.push({
      id: 'profile-pic',
      url: profilePictureUrl.trim(),
      thumbUrl: profilePictureUrl.trim(),
      order: 0,
    });
  }
  return { photos, count: photos.length };
}

export function containsPreferNot(text: string): boolean {
  if (!text) return false;
  const lower = text.toLowerCase().trim();
  return PREFER_NOT_PATTERNS.some(p => lower === p || lower.startsWith(p));
}