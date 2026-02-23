import { useRef, useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { useBeaconStore } from '@/lib/beaconStore';
import { getBeaconCandidates, sendBeaconLike, type BeaconCandidate } from '@/lib/api';
import { featureFlags, getDebugParams } from '@/lib/featureFlags';
import { fetchNearbyPresence, getDeviceLocation, type NearbyCandidate } from '@/lib/presenceService';
import { normalizeBeaconMode } from '@/lib/presenceNormalize';
import { BeaconCardV2 } from '@/components/beacon-card-v2';
import { normalizeStringField } from '@/lib/profile/normalizeProfile';
import { type BeaconMode } from '@/lib/beacon/beaconCardModel';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Radio, Users, Briefcase, GraduationCap, Heart, Sparkles, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import { usePlaceStore } from '@/lib/placeStore';
import { useEffectivePlaceShadowVenues } from '@/lib/remoteFlags';
import { useStableRealtimeList } from '@/hooks/useStableRealtimeList';

const MODE_CONFIG: Record<string, { label: string; icon: typeof Heart; color: string; bgColor: string; borderColor: string }> = {
  dating: { label: 'Dating', icon: Heart, color: 'text-pink-400', bgColor: 'bg-pink-500/10', borderColor: 'border-pink-500/30' },
  business: { label: 'Business', icon: Briefcase, color: 'text-blue-400', bgColor: 'bg-blue-500/10', borderColor: 'border-blue-500/30' },
  social: { label: 'Social', icon: Users, color: 'text-green-400', bgColor: 'bg-green-500/10', borderColor: 'border-green-500/30' },
  academic: { label: 'Academic', icon: GraduationCap, color: 'text-purple-400', bgColor: 'bg-purple-500/10', borderColor: 'border-purple-500/30' },
};

function getModeSnippet(candidate: BeaconCandidate, mode: string): { label: string; value: string }[] {
  const snippets: { label: string; value: string }[] = [];

  let packs: Record<string, any> = {};
  try {
    if ((candidate as any).modeProfilePacks) {
      packs = JSON.parse((candidate as any).modeProfilePacks);
    }
  } catch {}

  const energyTags: string[] = (candidate as any).energyTags || [];

  switch (mode) {
    case 'dating': {
      const dPack = packs.dating || {};
      const intent = normalizeStringField(dPack.relationship_intent);
      if (intent) snippets.push({ label: '', value: intent });
      if (dPack.vibe_tags?.length) snippets.push({ label: '', value: dPack.vibe_tags.slice(0, 2).join(', ') });
      if (dPack.activities?.length) snippets.push({ label: '', value: dPack.activities.slice(0, 2).join(', ') });
      break;
    }
    case 'business': {
      const bPack = packs.business || {};
      const prof = normalizeStringField(bPack.profession);
      if (prof) snippets.push({ label: '', value: prof });
      if (bPack.skills?.length) snippets.push({ label: '', value: bPack.skills.slice(0, 3).join(', ') });
      if (bPack.seeking?.length) snippets.push({ label: '', value: bPack.seeking.slice(0, 2).join(', ') });
      break;
    }
    case 'academic': {
      const aPack = packs.academic || {};
      const field = normalizeStringField(aPack.field);
      if (field) snippets.push({ label: '', value: field });
      const goal = normalizeStringField(aPack.current_goal);
      if (goal) snippets.push({ label: '', value: goal });
      if (aPack.study_style?.length) snippets.push({ label: '', value: aPack.study_style.slice(0, 2).join(', ') });
      break;
    }
    case 'social': {
      const sPack = packs.social || {};
      if (sPack.activities?.length) snippets.push({ label: '', value: sPack.activities.slice(0, 3).join(', ') });
      if (sPack.going_out_style?.length) snippets.push({ label: '', value: sPack.going_out_style.join(', ') });
      if (sPack.group_size?.length) snippets.push({ label: '', value: sPack.group_size.join(', ') });
      break;
    }
  }

  if (snippets.length === 0) {
    const occ = normalizeStringField(candidate.occupation);
    if (occ) snippets.push({ label: '', value: occ });
    const city = normalizeStringField(candidate.city);
    if (city) snippets.push({ label: '', value: city });
  }

  if (energyTags.length > 0 && snippets.length < 3) {
    snippets.push({ label: 'Energy', value: energyTags.slice(0, 2).join(', ') });
  }

  return snippets.slice(0, 3);
}

function presenceToCandidates(nearby: NearbyCandidate[], viewerUserId?: number | null): BeaconCandidate[] {
  const candidates = nearby
    .filter(n => {
      if (!n.profile) return false;
      if (viewerUserId && n.profile.id === viewerUserId) {
        console.warn('[IYV] Self-exclusion: filtered self by profile.id', viewerUserId);
        return false;
      }
      if (viewerUserId && String(n.user_id) === String(viewerUserId)) {
        console.warn('[IYV] Self-exclusion: filtered self by user_id', viewerUserId);
        return false;
      }
      return true;
    })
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
      company: (n.profile as any)?.company || null,
      education: (n.profile as any)?.education || null,
      languages: (n.profile as any)?.languages || null,
      citiesTraveled: null,
      dislikes: null,
      funFact: null,
      photoGallery: (n.profile as any)?.photoGallery || null,
      modeProfilePacks: (n.profile as any)?.modeProfilePacks || null,
      energyTags: (n.profile as any)?.energyTags || null,
      relationshipStatus: (n.profile as any)?.relationshipStatus || null,
      favoriteMusic: (n.profile as any)?.favoriteMusic || null,
      aboutShort: (n.profile as any)?.bio?.substring(0, 90) || null,
      latitude: n.lat ?? null,
      longitude: n.lng ?? null,
      lastSeenAt: n.updated_at ?? null,
      place_id: (n as any).place_id || null,
      boost_active: n.boost_active ?? false,
    } as any));

  candidates.sort((a: any, b: any) => {
    if (a.boost_active && !b.boost_active) return -1;
    if (!a.boost_active && b.boost_active) return 1;
    return a.id - b.id;
  });

  return candidates;
}

interface InYourViewProps {
  onSelectUser: (candidate: BeaconCandidate) => void;
  viewerId?: number | null;
}

export function InYourView({ onSelectUser, viewerId }: InYourViewProps) {
  const { enabled, mode, radiusMeters, latitude, longitude, venueId } = useBeaconStore();
  const { seed } = getDebugParams();
  const railRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const useV2Card = featureFlags.enableBeaconCardV2;
  const effectiveShadowVenues = useEffectivePlaceShadowVenues();
  const currentPlace = usePlaceStore((s) => s.currentPlace);

  const likeMutation = useMutation({
    mutationFn: async ({ candidateId, action }: { candidateId: number; action: 'like' | 'pass' }) => {
      const result = await sendBeaconLike(candidateId, mode, action);
      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/beacon/discover'] });
      queryClient.invalidateQueries({ queryKey: ['/api/beacon/matches'] });
      queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
      if (data?.matched) {
        toast({ title: "It's a Match! 💕", description: 'Check your matches to start chatting!' });
      }
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to process action. Please try again.', variant: 'destructive' });
    },
  });

  const usePresenceBackend = featureFlags.enablePresenceBackendV1;

  const legacyQuery = useQuery({
    queryKey: ['/api/beacon/discover', mode, radiusMeters, seed],
    queryFn: () => getBeaconCandidates({ radius: radiusMeters, seed: seed ?? undefined, mode }),
    enabled: featureFlags.enableBeaconingV1 && enabled,
    refetchInterval: 12000,
    staleTime: 10000,
    refetchOnWindowFocus: false,
  });

  const presenceQuery = useQuery({
    queryKey: ['/api/presence/nearby', mode, radiusMeters, currentPlace?.placeId, venueId],
    queryFn: async () => {
      let loc = getDeviceLocation();
      if (!loc.lat || !loc.lng) {
        if (latitude && longitude) {
          loc = { lat: latitude, lng: longitude, accuracy: null, timestamp: null };
        } else if (!venueId && !(effectiveShadowVenues && currentPlace?.placeId)) {
          throw new Error('LOCATION_UNAVAILABLE');
        } else {
          loc = { lat: 0, lng: 0, accuracy: null, timestamp: null };
        }
      }
      const placeId = effectiveShadowVenues ? currentPlace?.placeId : undefined;
      const contextVenueId = venueId ?? undefined;
      const nearby = await fetchNearbyPresence(normalizeBeaconMode(mode), loc.lat!, loc.lng!, radiusMeters, placeId, contextVenueId);
      const filteredNearby = nearby.filter(n => {
        if (viewerId && n.user_id === String(viewerId)) return false;
        if (viewerId && n.profile?.id === viewerId) return false;
        return true;
      });
      return { candidates: presenceToCandidates(filteredNearby, viewerId) };
    },
    enabled: featureFlags.enableBeaconingV1 && enabled && usePresenceBackend,
    refetchInterval: 12000,
    staleTime: 10000,
    refetchOnWindowFocus: false,
    placeholderData: keepPreviousData,
    retry: 2,
    retryDelay: 5000,
  });

  const presenceCandidates = presenceQuery.data?.candidates || [];
  const legacyCandidates = legacyQuery.data?.candidates || [];
  const usePresenceResults = usePresenceBackend && !presenceQuery.isError;
  const mergedCandidates = usePresenceResults ? presenceCandidates : legacyCandidates;
  const isLoading = legacyQuery.isLoading && presenceQuery.isLoading;
  const isError = legacyQuery.isError && (!usePresenceBackend || presenceQuery.isError);
  const data = { candidates: mergedCandidates };

  // Stable order reducer: prevents heartbeat reshuffle.
  const stableContextKey = `beacon:${mode}:${usePresenceBackend ? 'presence' : 'legacy'}`;
  const { items: stableCandidates, leaving: leavingSet, meta } = useStableRealtimeList(mergedCandidates, stableContextKey);

  const safeCandidates = stableCandidates.filter(c => {
    if (viewerId && c.id === viewerId) {
      console.warn('[IYV] RENDER self-exclusion caught self', viewerId);
      return false;
    }
    return true;
  });

  // Track new arrivals
  const newArrivalsRef = useRef<Map<number, number>>(new Map());
  const [, forceUpdate] = useState(0);

  // Helper function to check if a user is a new arrival
  const isNewArrival = (id: number): boolean => {
    const arrivalTime = newArrivalsRef.current.get(id);
    if (!arrivalTime) return false;
    return Date.now() - arrivalTime < 6000;
  };

  const addedIdsKey = meta.addedIds.join(',');
  useEffect(() => {
    if (meta.addedIds.length > 0) {
      const now = Date.now();
      for (const id of meta.addedIds) {
        newArrivalsRef.current.set(id, now);
      }
      const timer = setTimeout(() => {
        forceUpdate(c => c + 1);
      }, 6100);
      return () => clearTimeout(timer);
    }
  }, [addedIdsKey]);

  if (!featureFlags.enableBeaconingV1 || !enabled) return null;
  if (isError) return null;

  const modeConfig = MODE_CONFIG[mode] || MODE_CONFIG.social;
  const ModeIcon = modeConfig.icon;
  const candidates = safeCandidates;
  const cardWidth = useV2Card ? 'w-[220px]' : 'w-[160px]';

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
          {effectiveShadowVenues && currentPlace && (
            <Badge variant="outline" className="ml-2 text-xs border-cyan-500/30 text-cyan-400 bg-cyan-500/10">
              <MapPin className="h-3 w-3 mr-1" />
              {currentPlace.name}
            </Badge>
          )}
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
            <div key={i} className={`flex-shrink-0 ${cardWidth} vv-glass-v3 vv-glass-card rounded-xl overflow-hidden`} data-glass="true">
              <Skeleton className={`${useV2Card ? 'h-36' : 'h-32'} w-full`} />
              <div className="p-2">
                <Skeleton className="h-4 w-3/4 mb-1" />
                <Skeleton className="h-3 w-1/2" />
                {useV2Card && <Skeleton className="h-3 w-2/3 mt-1" />}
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
            <div
              key={candidate.id}
              className={`flex-shrink-0 transition-all duration-300 ${leavingSet.has(candidate.id) ? 'opacity-0 scale-95' : 'opacity-100 scale-100'}`}
              data-testid={`people-tile-${candidate.id}`}
            >
            {useV2Card ? (
              <div className="relative">
                <BeaconCardV2
                  candidate={candidate}
                  mode={(mode as BeaconMode) || 'social'}
                  viewerId={viewerId}
                  userLat={latitude}
                  userLng={longitude}
                  onSelect={onSelectUser}
                  onLike={(id) => likeMutation.mutate({ candidateId: id, action: 'like' })}
                  onPass={(id) => likeMutation.mutate({ candidateId: id, action: 'pass' })}
                />
                {isNewArrival(candidate.id) && (
                  <div className="absolute top-1 left-1 z-10">
                    <Badge className="bg-green-500 text-white text-[10px] px-1.5 py-0 animate-pulse">
                      NEW
                    </Badge>
                  </div>
                )}
              </div>
            ) : (
            <button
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
                {isNewArrival(candidate.id) && (
                  <div className="absolute top-1 left-1">
                    <Badge className="bg-green-500 text-white text-[10px] px-1.5 py-0 animate-pulse">
                      NEW
                    </Badge>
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
                {mode === 'dating' && (() => {
                  const rel = normalizeStringField((candidate as any).relationshipStatus);
                  return rel ? (
                    <Badge variant="outline" className="text-[8px] px-1 py-0 border-pink-400/30 text-pink-400">
                      {rel}
                    </Badge>
                  ) : null;
                })()}
                {(candidate as any).energyTags?.length > 0 && (
                  <div className="flex gap-0.5 flex-wrap mt-0.5">
                    {((candidate as any).energyTags as string[]).slice(0, 2).map((tag: string) => (
                      <span key={tag} className="text-[8px] px-1 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
                {featureFlags.enableProfileV2 ? (
                  <div className="space-y-0.5">
                    {getModeSnippet(candidate, mode).map((s, i) => (
                      <p key={`${s.label}-${s.value}`} className="text-[10px] text-muted-foreground truncate">{s.value}</p>
                    ))}
                  </div>
                ) : (
                  <p className="text-[10px] text-muted-foreground truncate">
                    {candidate.occupation || candidate.city || ''}
                  </p>
                )}
              </div>
            </button>
            )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
