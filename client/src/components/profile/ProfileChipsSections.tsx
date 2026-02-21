import { PROFILE_FIELD_SPECS, type ProfileFieldSpec } from '@/lib/profile/profileFieldSpec';

interface ProfileChipsSectionsProps {
  profile: any;
  compact?: boolean;
  isSelfView?: boolean;
}

function getChipLabel(spec: ProfileFieldSpec, value: string): string {
  const option = spec.options.find(o => o.value === value);
  return option ? `${option.emoji ? option.emoji + ' ' : ''}${option.label}` : value.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

export default function ProfileChipsSections({ profile, compact, isSelfView }: ProfileChipsSectionsProps) {
  if (!profile) return null;

  const chipFields = PROFILE_FIELD_SPECS.filter(spec => spec.visibleOnCard !== false);

  const sections: { spec: ProfileFieldSpec; values: string[] }[] = [];

  for (const spec of chipFields) {
    const raw = profile[spec.dbColumn];
    if (!raw) continue;

    let values: string[] = [];
    if (spec.selectionType === 'single') {
      if (typeof raw === 'string' && raw) values = [raw];
    } else {
      if (Array.isArray(raw) && raw.length > 0) values = Array.from(new Set(raw));
    }

    if (values.length === 0) continue;
    if (compact && sections.length >= 3) break;

    sections.push({ spec, values: compact ? values.slice(0, 4) : values });
  }

  if (sections.length === 0) return null;

  return (
    <div className="space-y-3" data-testid="profile-chips-sections">
      {sections.map(({ spec, values }) => (
        <div key={spec.key} data-testid={`chips-${spec.key === 'energyTags' ? 'vibe' : spec.key === 'lookingFor' ? 'herefor' : spec.key}`}>
          <p className="text-xs text-white/50 uppercase tracking-wider mb-1.5">{spec.label}</p>
          <div className="flex flex-wrap gap-1.5">
            {values.map(v => (
              <span
                key={v}
                className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-white/5 border border-white/10 text-white/80"
              >
                {getChipLabel(spec, v)}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
