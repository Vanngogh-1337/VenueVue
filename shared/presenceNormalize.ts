export type BeaconModeNorm = 'dating' | 'business' | 'social' | 'academic';
export type PresenceStateNorm = 'checked_in' | 'out_and_about' | 'off_grid';

const MODE_MAP: Record<string, BeaconModeNorm> = {
  dating: 'dating',
  date: 'dating',
  business: 'business',
  biz: 'business',
  social: 'social',
  academic: 'academic',
  school: 'academic',
};

const PRESENCE_MAP: Record<string, PresenceStateNorm> = {
  checked_in: 'checked_in',
  checkedin: 'checked_in',
  out_and_about: 'out_and_about',
  outandabout: 'out_and_about',
  off_grid: 'off_grid',
  offgrid: 'off_grid',
};

export function normalizeBeaconMode(input: string | null | undefined): BeaconModeNorm {
  if (!input) return 'social';
  const key = input.toLowerCase().trim();
  return MODE_MAP[key] || 'social';
}

export function normalizePresenceState(input: string | null | undefined): PresenceStateNorm {
  if (!input) return 'off_grid';
  const key = input.toLowerCase().trim().replace(/[\s-]/g, '_');
  return PRESENCE_MAP[key] || 'off_grid';
}
