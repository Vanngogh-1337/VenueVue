import { useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useBeaconStore } from '@/lib/beaconStore';
import { getBeaconCandidates, type BeaconCandidate } from '@/lib/api';
import { featureFlags, getDebugParams } from '@/lib/featureFlags';
import { fetchNearbyPresence, getDeviceLocation, type NearbyCandidate } from '@/lib/presenceService';
import { normalizeBeaconMode } from '@/lib/presenceNormalize';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Radio, Users, Briefcase, GraduationCap, Heart, Sparkles, ChevronLeft, ChevronRight } from 'lucide-react';

const MODE_CONFIG = {
  dating: { label: 'Dating', icon: Heart, color: 'text-pink-400', bgColor: 'bg-pink-500/10', borderColor: 'border-pink-500/30' },
  business: { label: 'Business', icon: Briefcase, color: 'text-blue-400', bgColor: 'bg-blue-500/10', borderColor: 'border-blue-500/30' },
  social: { label: 'Social', icon: Users, color: 'text-green-400', bgColor: 'bg-green-500/10', borderColor: 'border-green-500/30' },
  academic: { label: 'Academic', icon: GraduationCap, color: 'text-purple-400', bgColor: 'bg-purple-500/10', borderColor: 'border-purple-500/30' },
};

function presenceToCandidates(nearby: NearbyCandidate[]): BeaconCandidate[] {
  return nearby
    .filter(n => n.profile)
    .map(n => ({
      id: n.profile!.id,
      username: n.profile!.username,
      displayName: n.profile!.displayName,
      profilePictureUrl: n.profile!.profilePictureUrl,
      bio: n.profile!.bio,
      age: n.profile!.age,
      city: n.profile!.city,
      interests: n.profile!.interests,
      occupation: n.profile!.occupation,
      beaconMode: normalizeBeaconMode(n.mode),
      liked: false,
      lookingFor: null,
      company: null,
      education: null,
      languages: null,
      citiesTraveled: null,
      dislikes: null,
      funFact: null,
      photoGallery: null,
    }));
}

interface InYourViewProps {
  onSelectUser: (candidate: BeaconCandidate) => void;
}

export function InYourView({ onSelectUser }: InYourViewProps) {
  const { enabled, mode, radiusMeters } = useBeaconStore();
  const { seed } = getDebugParams();
  const railRef = useRef<HTMLDivElement>(null);

  const usePresenceBackend = featureFlags.enablePresenceBackendV1;

  const legacyQuery = useQuery({
    queryKey: ['/api/beacon/discover', mode, radiusMeters, seed],
    queryFn: () => getBeaconCandidates({ radius: radiusMeters, seed: seed ?? undefined }),
    enabled: featureFlags.enableBeaconingV1 && enabled && !usePresenceBackend,
    refetchInterval: 30000,
  });

  const presenceQuery = useQuery({
    queryKey: ['/api/presence/nearby', mode, radiusMeters],
    queryFn: async () => {
      const loc = getDeviceLocation();
      if (!loc.lat || !loc.lng) {
        return { candidates: [] as BeaconCandidate[] };
      }
      const nearby = await fetchNearbyPresence(normalizeBeaconMode(mode), loc.lat, loc.lng, radiusMeters);
      return { candidates: presenceToCandidates(nearby) };
    },
    enabled: featureFlags.enableBeaconingV1 && enabled && usePresenceBackend,
    refetchInterval: 25000,
  });

  const activeQuery = usePresenceBackend ? presenceQuery : legacyQuery;
  const isLoading = activeQuery.isLoading;
  const data = activeQuery.data;

  if (!featureFlags.enableBeaconingV1 || !enabled) return null;

  const modeConfig = MODE_CONFIG[mode] || MODE_CONFIG.social;
  const ModeIcon = modeConfig.icon;
  const candidates = data?.candidates || [];

  const scrollRail = (direction: 'left' | 'right') => {
    if (railRef.current) {
      railRef.current.scrollBy({ left: direction === 'left' ? -240 : 240, behavior: 'smooth' });
    }
  };

  return (
    <div className="mb-8" data-testid="inYourVue.section">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="relative">
            <Radio className={`h-5 w-5 ${modeConfig.color}`} />
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-green-500 rounded-full animate-pulse" />
          </div>
          <h3 className="text-lg font-semibold text-foreground" data-testid="inYourVue.title">
            In Your VUE: {modeConfig.label}
          </h3>
          <Badge variant="secondary" className={`${modeConfig.bgColor} ${modeConfig.color} ${modeConfig.borderColor} border`}>
            <ModeIcon className="h-3 w-3 mr-1" />
            {isLoading ? '...' : candidates.length} nearby
          </Badge>
        </div>
        {candidates.length > 3 && (
          <div className="hidden md:flex gap-2">
            <Button variant="outline" size="icon" className="h-8 w-8 rounded-full" onClick={() => scrollRail('left')}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="icon" className="h-8 w-8 rounded-full" onClick={() => scrollRail('right')}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="flex gap-3 overflow-hidden" data-testid="inYourVue.rail">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="flex-shrink-0 w-[160px] vv-glass-v3 vv-glass-card rounded-xl overflow-hidden" data-glass="true">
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
        <div
          ref={railRef}
          className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          data-testid="inYourVue.rail"
        >
          {candidates.map((candidate) => (
            <button
              key={candidate.id}
              onClick={() => onSelectUser(candidate)}
              className="flex-shrink-0 w-[160px] vv-glass-v3 vv-glass-card rounded-xl overflow-hidden text-left transition-all hover:scale-[1.02] hover:ring-1 hover:ring-cyan-400/30 focus:outline-none focus:ring-2 focus:ring-cyan-400/50 press-scale snap-start"
              data-glass="true"
              data-testid={`inYourVue.card.${candidate.id}`}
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
