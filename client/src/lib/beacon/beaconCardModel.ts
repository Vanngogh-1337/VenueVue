import { normalizeStringField, normalizeChips, containsPreferNot } from '@/lib/profile/normalizeProfile';

export type BeaconMode = 'dating' | 'business' | 'academic' | 'social';

export interface BeaconCardField {
  label: string;
  value: string;
  type: 'chip' | 'text' | 'badge';
}

export interface BeaconCardModel {
  mode: BeaconMode;
  relationshipChip: string | null;
  hereForItems: string[];
  quickChips: string[];
  interestChips: string[];
  snippets: { label: string; value: string }[];
  modeBadgeLabel: string;
  modeBadgeColor: string;
}

function parseModeProfilePacks(raw: string | null): Record<string, any> {
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { return {}; }
}

export function getBeaconCardModel(candidate: {
  interests?: string[] | null;
  languages?: string[] | null;
  occupation?: string | null;
  company?: string | null;
  education?: string | null;
  city?: string | null;
  favoriteMusic?: string | null;
  relationshipStatus?: string | null;
  modeProfilePacks?: string | null;
  energyTags?: string[] | null;
  lookingFor?: string[] | null;
  bio?: string | null;
  aboutShort?: string | null;
}, mode: BeaconMode): BeaconCardModel {
  const packs = parseModeProfilePacks(candidate.modeProfilePacks ?? null);
  const energyTags = candidate.energyTags || [];

  const modeLabels: Record<BeaconMode, { label: string; color: string }> = {
    dating: { label: 'Dating', color: 'pink' },
    business: { label: 'Business', color: 'blue' },
    academic: { label: 'Academic', color: 'purple' },
    social: { label: 'Social', color: 'green' },
  };

  const base: BeaconCardModel = {
    mode,
    relationshipChip: null,
    hereForItems: [],
    quickChips: [],
    interestChips: [],
    snippets: [],
    modeBadgeLabel: modeLabels[mode].label,
    modeBadgeColor: modeLabels[mode].color,
  };

  switch (mode) {
    case 'dating': {
      const dPack = packs.dating || {};
      const relRaw = (candidate as any).relationshipStatus || dPack.relationship_status;
      const relNorm = normalizeStringField(relRaw);
      base.relationshipChip = relNorm;

      const intentRaw = dPack.relationship_intent || (candidate as any).hereFor;
      if (Array.isArray(intentRaw)) {
        base.hereForItems = normalizeChips(intentRaw, 2);
      } else if (intentRaw) {
        const norm = normalizeStringField(intentRaw);
        if (norm) base.hereForItems = [norm];
      }
      if (base.hereForItems.length === 0) {
        base.hereForItems = ['Meeting new people'];
      }

      const vibes = normalizeChips(dPack.vibe_tags, 2);
      const activities = normalizeChips(dPack.activities, 2);
      const langs = normalizeChips(candidate.languages, 2);
      const musicNorm = normalizeStringField(candidate.favoriteMusic ?? null);
      const energyNorm = normalizeChips(energyTags, 1);

      base.quickChips = [...langs, ...vibes, ...(musicNorm ? [musicNorm] : []), ...energyNorm].slice(0, 4);
      base.interestChips = normalizeChips(candidate.interests, 6);

      if (base.interestChips.length === 0 && activities.length > 0) {
        base.interestChips = activities;
      }

      base.snippets = [];
      if (dPack.relationship_intent) {
        const n = normalizeStringField(dPack.relationship_intent);
        if (n) base.snippets.push({ label: '', value: n });
      }
      if (vibes.length > 0) base.snippets.push({ label: '', value: vibes.join(', ') });
      if (activities.length > 0) base.snippets.push({ label: '', value: activities.join(', ') });
      break;
    }

    case 'business': {
      const bPack = packs.business || {};
      const profession = normalizeStringField(bPack.profession || candidate.occupation);
      const companyNorm = normalizeStringField(candidate.company ?? null);
      if (profession) base.snippets.push({ label: '', value: companyNorm ? `${profession} @ ${companyNorm}` : profession });

      base.quickChips = normalizeChips(bPack.skills, 5);
      const seeking = normalizeChips(bPack.seeking, 2);
      base.hereForItems = seeking.length > 0 ? seeking : ['Networking'];

      const certs = normalizeChips(bPack.certifications, 2);
      base.interestChips = [...base.quickChips.slice(0, 3), ...certs].slice(0, 5);

      if (bPack.skills?.length > 0) base.snippets.push({ label: '', value: normalizeChips(bPack.skills, 3).join(', ') });
      if (seeking.length > 0) base.snippets.push({ label: '', value: seeking.join(', ') });
      break;
    }

    case 'academic': {
      const aPack = packs.academic || {};
      const field = normalizeStringField(aPack.field || candidate.education);
      if (field) base.snippets.push({ label: '', value: field });

      const goal = normalizeStringField(aPack.current_goal);
      if (goal) base.snippets.push({ label: '', value: goal });

      base.quickChips = normalizeChips(aPack.study_style, 3);
      base.interestChips = normalizeChips(aPack.academic_interests || candidate.interests, 5);
      base.hereForItems = normalizeChips(aPack.seeking || ['Studying'], 2);
      if (base.hereForItems.length === 0) base.hereForItems = ['Studying'];

      const langs = normalizeChips(candidate.languages, 2);
      if (langs.length > 0) base.quickChips = [...base.quickChips, ...langs].slice(0, 4);
      break;
    }

    case 'social': {
      const sPack = packs.social || {};
      const vibes = normalizeChips(energyTags, 3);
      const activities = normalizeChips(sPack.activities, 3);
      const goingOut = normalizeChips(sPack.going_out_style, 2);

      base.quickChips = [...vibes, ...goingOut].slice(0, 4);
      base.interestChips = normalizeChips(candidate.interests, 5);
      base.hereForItems = activities.length > 0 ? activities.slice(0, 2) : ['Hanging out'];

      if (activities.length > 0) base.snippets.push({ label: '', value: activities.join(', ') });
      if (goingOut.length > 0) base.snippets.push({ label: '', value: goingOut.join(', ') });
      if (sPack.group_size?.length > 0) base.snippets.push({ label: '', value: normalizeChips(sPack.group_size, 2).join(', ') });
      break;
    }
  }

  if (base.snippets.length === 0 && base.interestChips.length === 0 && base.quickChips.length === 0) {
    base.interestChips = ['New to VenueVue'];
  }

  base.snippets = base.snippets.slice(0, 3);

  return base;
}
