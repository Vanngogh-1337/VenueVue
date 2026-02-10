import { useQuery } from '@tanstack/react-query';
import { useBeaconStore } from '@/lib/beaconStore';
import { getBeaconCandidates, type BeaconCandidate } from '@/lib/api';
import { featureFlags, getDebugParams } from '@/lib/featureFlags';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Radio, Users, Briefcase, GraduationCap, Heart, Sparkles } from 'lucide-react';

const MODE_CONFIG = {
  dating: { label: 'Dating', icon: Heart, color: 'text-pink-400', bgColor: 'bg-pink-500/10', borderColor: 'border-pink-500/30' },
  business: { label: 'Business', icon: Briefcase, color: 'text-blue-400', bgColor: 'bg-blue-500/10', borderColor: 'border-blue-500/30' },
  social: { label: 'Social', icon: Users, color: 'text-green-400', bgColor: 'bg-green-500/10', borderColor: 'border-green-500/30' },
  academic: { label: 'Academic', icon: GraduationCap, color: 'text-purple-400', bgColor: 'bg-purple-500/10', borderColor: 'border-purple-500/30' },
};

interface InYourViewProps {
  onSelectUser: (candidate: BeaconCandidate) => void;
}

export function InYourView({ onSelectUser }: InYourViewProps) {
  const { enabled, mode, radiusMeters } = useBeaconStore();
  const { seed } = getDebugParams();

  const { data, isLoading } = useQuery({
    queryKey: ['/api/beacon/discover', mode, radiusMeters, seed],
    queryFn: () => getBeaconCandidates({ radius: radiusMeters, seed: seed ?? undefined }),
    enabled: featureFlags.enableBeaconingV1 && enabled,
    refetchInterval: 30000,
  });

  if (!featureFlags.enableBeaconingV1 || !enabled) return null;

  const modeConfig = MODE_CONFIG[mode] || MODE_CONFIG.social;
  const ModeIcon = modeConfig.icon;
  const candidates = data?.candidates || [];

  return (
    <div className="mb-8" data-testid="inYourView.section">
      <div className="flex items-center gap-2 mb-4">
        <div className="relative">
          <Radio className={`h-5 w-5 ${modeConfig.color}`} />
          <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-green-500 rounded-full animate-pulse" />
        </div>
        <h3 className="text-lg font-semibold text-foreground" data-testid="inYourView.title">
          In Your View: {modeConfig.label}
        </h3>
        <Badge variant="secondary" className={`${modeConfig.bgColor} ${modeConfig.color} ${modeConfig.borderColor} border`}>
          <ModeIcon className="h-3 w-3 mr-1" />
          {isLoading ? '...' : candidates.length} nearby
        </Badge>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="vv-glass-v3 vv-glass-card rounded-xl overflow-hidden" data-glass="true">
              <Skeleton className="h-32 w-full" />
              <div className="p-2">
                <Skeleton className="h-4 w-3/4 mb-1" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : candidates.length === 0 ? (
        <div className="vv-glass-v3 vv-glass-card rounded-xl p-6 text-center" data-glass="true">
          <Users className="h-8 w-8 text-muted-foreground mx-auto mb-2 opacity-40" />
          <p className="text-muted-foreground text-sm">No one nearby in {modeConfig.label} mode right now</p>
          <p className="text-muted-foreground text-xs mt-1">Check back soon or try a different mode</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {candidates.map((candidate) => (
            <button
              key={candidate.id}
              onClick={() => onSelectUser(candidate)}
              className="vv-glass-v3 vv-glass-card rounded-xl overflow-hidden text-left transition-all hover:scale-[1.02] hover:ring-1 hover:ring-cyan-400/30 focus:outline-none focus:ring-2 focus:ring-cyan-400/50 press-scale"
              data-glass="true"
              data-testid={`inYourView.userCard.${candidate.id}`}
            >
              <div className="relative h-32 bg-muted">
                {candidate.profilePictureUrl ? (
                  <img
                    src={candidate.profilePictureUrl}
                    alt={candidate.displayName || candidate.username}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-muted">
                    <Users className="h-8 w-8 text-muted-foreground opacity-40" />
                  </div>
                )}
                {candidate.liked && (
                  <div className="absolute top-1 right-1">
                    <Badge variant="secondary" className="bg-cyan-500/20 text-cyan-400 border border-cyan-400/30 text-[10px] px-1.5 py-0">
                      <Sparkles className="h-2.5 w-2.5 mr-0.5" />
                      Liked
                    </Badge>
                  </div>
                )}
              </div>
              <div className="p-2">
                <p className="text-sm font-medium text-foreground truncate">
                  {candidate.displayName || candidate.username}
                  {candidate.age ? `, ${candidate.age}` : ''}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {candidate.city || candidate.occupation || 'Nearby'}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
