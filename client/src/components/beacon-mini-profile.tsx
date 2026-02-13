import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useBeaconStore } from '@/lib/beaconStore';
import { sendBeaconLike, type BeaconCandidate } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';
import { featureFlags, useFeatureFlag } from '@/lib/featureFlags';
import { tryAwardMatchBadge } from '@/badges/badgeService';
import { getHeroAndStripPhotos, normalizeStringField, normalizeChips, containsPreferNot } from '@/lib/profile/normalizeProfile';
import { getBeaconCardModel, type BeaconMode } from '@/lib/beacon/beaconCardModel';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Heart, X, MessageCircle, UserPlus, Briefcase, GraduationCap,
  Users, Sparkles, MapPin, Globe, ThumbsUp, HandMetal, Send, BookOpen,
  ChevronDown, ImageIcon, Award
} from 'lucide-react';
import { getBadgeDefinition } from '@/badges/badgeRegistry';
import { FollowActionButton } from '@/components/FollowActionButton';

interface BeaconMiniProfileProps {
  candidate: BeaconCandidate;
  onClose: () => void;
}

export function BeaconMiniProfile({ candidate, onClose }: BeaconMiniProfileProps) {
  const { mode } = useBeaconStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [actionTaken, setActionTaken] = useState<string | null>(null);
  const [matched, setMatched] = useState(false);
  const [matchId, setMatchId] = useState<number | null>(null);

  const expandedV2 = useFeatureFlag('beaconCardExpandedV2');
  const { hero, strip } = getHeroAndStripPhotos(candidate.photoGallery, candidate.profilePictureUrl);
  const beaconModel = getBeaconCardModel(candidate as any, (mode as BeaconMode) || 'social');

  const proBadgesEnabled = useFeatureFlag('professionalBadgesV1');
  const isBusiness = mode === 'business';
  const { data: candidateProBadges } = useQuery<any[]>({
    queryKey: ['/api/pro-badges/user', candidate.id],
    enabled: proBadgesEnabled && isBusiness && !!candidate.id,
  });
  const { data: badgeCatalogData } = useQuery<any[]>({
    queryKey: ['/api/pro-badges/catalog'],
    enabled: proBadgesEnabled && isBusiness,
  });

  const isDating = mode === 'dating';
  const { data: candidateBadgesData } = useQuery<{ success: boolean; badges: any[] }>({
    queryKey: ['/api/badges', candidate.id],
    enabled: isDating && !!candidate.id,
  });
  const candidateBadges = candidateBadgesData?.badges || [];

  const likeMutation = useMutation({
    mutationFn: (action: 'like' | 'pass') => sendBeaconLike(candidate.id, mode, action),
    onSuccess: (data) => {
      setActionTaken(data.action);
      if (data.matchId) {
        setMatchId(data.matchId);
      }
      if (data.matched) {
        setMatched(true);
        tryAwardMatchBadge();
        const matchLabel = mode === 'dating' ? "It's a Match!" : "Connected!";
        toast({
          title: matchLabel,
          description: `You and ${candidate.displayName || candidate.username} matched! You can now message each other.`,
        });
      } else if (data.action === 'like') {
        toast({ title: 'Liked!', description: `You liked ${candidate.displayName || candidate.username}` });
      }
      queryClient.invalidateQueries({ queryKey: ['/api/beacon/discover'] });
      queryClient.invalidateQueries({ queryKey: ['/api/beacon/matches'] });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to process action', variant: 'destructive' });
    },
  });

  const renderChips = (items: string[] | null, colorClass: string = 'bg-muted text-muted-foreground') => {
    if (!items || items.length === 0) return null;
    return (
      <div className="flex flex-wrap gap-1.5">
        {items.map((item, i) => (
          <Badge key={i} variant="secondary" className={`${colorClass} text-xs`}>
            {item}
          </Badge>
        ))}
      </div>
    );
  };

  const renderDatingContent = () => {
    if (!expandedV2) {
      return (
        <>
          {candidate.interests && candidate.interests.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Interests</p>
              {renderChips(candidate.interests, 'bg-pink-500/10 text-pink-400 border border-pink-500/20')}
            </div>
          )}
          {candidate.citiesTraveled && candidate.citiesTraveled.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                <Globe className="h-3 w-3" /> Places Traveled
              </p>
              {renderChips(candidate.citiesTraveled, 'bg-blue-500/10 text-blue-400 border border-blue-500/20')}
            </div>
          )}
          {candidate.dislikes && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Dislikes</p>
              <p className="text-sm text-foreground">{candidate.dislikes}</p>
            </div>
          )}
        </>
      );
    }
    const relStatus = normalizeStringField((candidate as any).relationshipStatus);
    const vibes = normalizeChips((candidate as any).energyTags, 4);
    const bio = normalizeStringField(candidate.bio);
    return (
      <>
        {relStatus && !containsPreferNot(relStatus) && (
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Relationship Status</p>
            <Badge variant="outline" className="border-pink-400/30 text-pink-400 text-xs">{relStatus}</Badge>
          </div>
        )}
        {vibes.length > 0 && (
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Vibe</p>
            {renderChips(vibes, 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20')}
          </div>
        )}
        {bio && !containsPreferNot(bio) && (
          <p className="text-sm text-foreground">{bio}</p>
        )}
      </>
    );
  };

  const renderBusinessContent = () => {
    if (!expandedV2) {
      return (
        <>
          {(candidate.occupation || candidate.company) && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                <Briefcase className="h-3 w-3" /> Role
              </p>
              <p className="text-sm text-foreground">
                {candidate.occupation}{candidate.company ? ` at ${candidate.company}` : ''}
              </p>
            </div>
          )}
          {candidate.interests && candidate.interests.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Skills</p>
              {renderChips(candidate.interests, 'bg-blue-500/10 text-blue-400 border border-blue-500/20')}
            </div>
          )}
          {candidate.lookingFor && candidate.lookingFor.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Looking For</p>
              {renderChips(candidate.lookingFor, 'bg-green-500/10 text-green-400 border border-green-500/20')}
            </div>
          )}
        </>
      );
    }
    const bio = normalizeStringField(candidate.bio);
    const langs = normalizeChips(candidate.languages, 4);
    return (
      <>
        {langs.length > 0 && (
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
              <Globe className="h-3 w-3" /> Languages
            </p>
            {renderChips(langs, 'bg-purple-500/10 text-purple-400 border border-purple-500/20')}
          </div>
        )}
        {bio && !containsPreferNot(bio) && (
          <p className="text-sm text-foreground">{bio}</p>
        )}
      </>
    );
  };

  const renderSocialContent = () => {
    if (!expandedV2) {
      return (
        <>
          {candidate.interests && candidate.interests.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Vibe Tags</p>
              {renderChips(candidate.interests, 'bg-green-500/10 text-green-400 border border-green-500/20')}
            </div>
          )}
          {candidate.languages && candidate.languages.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                <Globe className="h-3 w-3" /> Languages
              </p>
              {renderChips(candidate.languages, 'bg-purple-500/10 text-purple-400 border border-purple-500/20')}
            </div>
          )}
          {candidate.funFact && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Fun Fact</p>
              <p className="text-sm text-foreground">{candidate.funFact}</p>
            </div>
          )}
        </>
      );
    }
    const langs = normalizeChips(candidate.languages, 4);
    const music = normalizeStringField((candidate as any).favoriteMusic);
    const bio = normalizeStringField(candidate.bio);
    return (
      <>
        {music && !containsPreferNot(music) && (
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Music Taste</p>
            <p className="text-sm text-foreground">{music}</p>
          </div>
        )}
        {langs.length > 0 && (
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
              <Globe className="h-3 w-3" /> Languages
            </p>
            {renderChips(langs, 'bg-purple-500/10 text-purple-400 border border-purple-500/20')}
          </div>
        )}
        {bio && !containsPreferNot(bio) && (
          <p className="text-sm text-foreground">{bio}</p>
        )}
      </>
    );
  };

  const renderAcademicContent = () => {
    if (!expandedV2) {
      return (
        <>
          {candidate.education && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                <GraduationCap className="h-3 w-3" /> Field / Topic
              </p>
              <p className="text-sm text-foreground">{candidate.education}</p>
            </div>
          )}
          {candidate.languages && candidate.languages.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                <Globe className="h-3 w-3" /> Languages
              </p>
              {renderChips(candidate.languages, 'bg-purple-500/10 text-purple-400 border border-purple-500/20')}
            </div>
          )}
          {candidate.lookingFor && candidate.lookingFor.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                <BookOpen className="h-3 w-3" /> Looking to Collaborate
              </p>
              {renderChips(candidate.lookingFor, 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20')}
            </div>
          )}
        </>
      );
    }
    const langs = normalizeChips(candidate.languages, 4);
    const bio = normalizeStringField(candidate.bio);
    return (
      <>
        {langs.length > 0 && (
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
              <Globe className="h-3 w-3" /> Languages
            </p>
            {renderChips(langs, 'bg-purple-500/10 text-purple-400 border border-purple-500/20')}
          </div>
        )}
        {bio && !containsPreferNot(bio) && (
          <p className="text-sm text-foreground">{bio}</p>
        )}
      </>
    );
  };

  const renderDatingActions = () => (
    <div className="flex gap-3 pt-2">
      <Button
        onClick={() => likeMutation.mutate('pass')}
        disabled={likeMutation.isPending || !!actionTaken}
        variant="outline"
        className="flex-1 vv-btn-outline"
        data-testid="miniProfile.actions.pass"
      >
        <X className="h-4 w-4 mr-1.5" /> Pass
      </Button>
      <Button
        onClick={() => likeMutation.mutate('like')}
        disabled={likeMutation.isPending || !!actionTaken}
        className="flex-1 bg-pink-500 hover:bg-pink-600 text-white"
        data-testid="miniProfile.actions.like"
      >
        <Heart className="h-4 w-4 mr-1.5" /> Like
      </Button>
      {matched && (
        <Button
          onClick={() => { window.location.href = '/inbox'; }}
          className="bg-cyan-500 hover:bg-cyan-600 text-white"
          data-testid="miniProfile.actions.message"
        >
          <MessageCircle className="h-4 w-4 mr-1.5" /> Message
        </Button>
      )}
    </div>
  );

  const renderBusinessActions = () => {
    if (featureFlags.enableMatchEngineV1) {
      return (
        <div className="flex gap-3 pt-2">
          <Button
            onClick={() => likeMutation.mutate('pass')}
            disabled={likeMutation.isPending || !!actionTaken}
            variant="outline"
            className="flex-1 vv-btn-outline"
            data-testid="miniProfile.actions.pass"
          >
            <X className="h-4 w-4 mr-1.5" /> Pass
          </Button>
          <Button
            onClick={() => likeMutation.mutate('like')}
            disabled={likeMutation.isPending || !!actionTaken}
            className="flex-1 bg-blue-500 hover:bg-blue-600 text-white"
            data-testid="miniProfile.actions.connect"
          >
            <UserPlus className="h-4 w-4 mr-1.5" /> Connect
          </Button>
          {matched && (
            <Button
              onClick={() => { window.location.href = '/inbox'; }}
              className="bg-cyan-500 hover:bg-cyan-600 text-white"
              data-testid="miniProfile.actions.message"
            >
              <MessageCircle className="h-4 w-4 mr-1.5" /> Message
            </Button>
          )}
        </div>
      );
    }
    return (
      <div className="flex gap-3 pt-2">
        <Button
          onClick={() => likeMutation.mutate('like')}
          disabled={likeMutation.isPending || !!actionTaken}
          variant="outline"
          className="flex-1 vv-btn-outline"
          data-testid="miniProfile.actions.connect"
        >
          <UserPlus className="h-4 w-4 mr-1.5" /> Connect
        </Button>
        <Button
          onClick={() => { window.location.href = `/chat?userId=${candidate.id}`; }}
          className="flex-1 bg-blue-500 hover:bg-blue-600 text-white"
          data-testid="miniProfile.actions.message"
        >
          <MessageCircle className="h-4 w-4 mr-1.5" /> Message
        </Button>
      </div>
    );
  };

  const renderSocialActions = () => {
    if (featureFlags.enableMatchEngineV1) {
      return (
        <div className="flex gap-3 pt-2">
          <Button
            onClick={() => likeMutation.mutate('pass')}
            disabled={likeMutation.isPending || !!actionTaken}
            variant="outline"
            className="flex-1 vv-btn-outline"
            data-testid="miniProfile.actions.pass"
          >
            <X className="h-4 w-4 mr-1.5" /> Pass
          </Button>
          <Button
            onClick={() => likeMutation.mutate('like')}
            disabled={likeMutation.isPending || !!actionTaken}
            variant="outline"
            className="flex-1 vv-btn-outline"
            data-testid="miniProfile.actions.wave"
          >
            <HandMetal className="h-4 w-4 mr-1.5" /> Wave
          </Button>
          <Button
            onClick={() => likeMutation.mutate('like')}
            disabled={likeMutation.isPending || !!actionTaken}
            className="flex-1 bg-green-500 hover:bg-green-600 text-white"
            data-testid="miniProfile.actions.connect"
          >
            <UserPlus className="h-4 w-4 mr-1.5" /> Connect
          </Button>
          {matched && (
            <Button
              onClick={() => { window.location.href = '/inbox'; }}
              className="bg-cyan-500 hover:bg-cyan-600 text-white"
              data-testid="miniProfile.actions.message"
            >
              <MessageCircle className="h-4 w-4 mr-1.5" /> Message
            </Button>
          )}
        </div>
      );
    }
    return (
      <div className="flex gap-3 pt-2">
        <Button
          onClick={() => likeMutation.mutate('like')}
          disabled={likeMutation.isPending || !!actionTaken}
          variant="outline"
          className="flex-1 vv-btn-outline"
          data-testid="miniProfile.actions.wave"
        >
          <HandMetal className="h-4 w-4 mr-1.5" /> Wave
        </Button>
        <Button
          onClick={() => { window.location.href = `/chat?userId=${candidate.id}`; }}
          className="flex-1 bg-green-500 hover:bg-green-600 text-white"
          data-testid="miniProfile.actions.message"
        >
          <Send className="h-4 w-4 mr-1.5" /> Say Hi
        </Button>
        <Button
          onClick={() => likeMutation.mutate('like')}
          disabled={likeMutation.isPending || !!actionTaken}
          variant="outline"
          className="vv-btn-outline"
          data-testid="miniProfile.actions.connect"
        >
          <UserPlus className="h-4 w-4" />
        </Button>
      </div>
    );
  };

  const renderAcademicActions = () => {
    if (featureFlags.enableMatchEngineV1) {
      return (
        <div className="flex gap-3 pt-2">
          <Button
            onClick={() => likeMutation.mutate('pass')}
            disabled={likeMutation.isPending || !!actionTaken}
            variant="outline"
            className="flex-1 vv-btn-outline"
            data-testid="miniProfile.actions.pass"
          >
            <X className="h-4 w-4 mr-1.5" /> Pass
          </Button>
          <Button
            onClick={() => likeMutation.mutate('like')}
            disabled={likeMutation.isPending || !!actionTaken}
            className="flex-1 bg-purple-500 hover:bg-purple-600 text-white"
            data-testid="miniProfile.actions.connect"
          >
            <UserPlus className="h-4 w-4 mr-1.5" /> Connect
          </Button>
          {matched && (
            <Button
              onClick={() => { window.location.href = '/inbox'; }}
              className="bg-cyan-500 hover:bg-cyan-600 text-white"
              data-testid="miniProfile.actions.message"
            >
              <MessageCircle className="h-4 w-4 mr-1.5" /> Message
            </Button>
          )}
        </div>
      );
    }
    return (
      <div className="flex gap-3 pt-2">
        <Button
          onClick={() => likeMutation.mutate('like')}
          disabled={likeMutation.isPending || !!actionTaken}
          variant="outline"
          className="flex-1 vv-btn-outline"
          data-testid="miniProfile.actions.connect"
        >
          <UserPlus className="h-4 w-4 mr-1.5" /> Connect
        </Button>
        <Button
          onClick={() => { window.location.href = `/chat?userId=${candidate.id}`; }}
          className="flex-1 bg-purple-500 hover:bg-purple-600 text-white"
          data-testid="miniProfile.actions.message"
        >
          <MessageCircle className="h-4 w-4 mr-1.5" /> Message
        </Button>
      </div>
    );
  };

  const contentByMode: Record<string, () => JSX.Element> = {
    dating: renderDatingContent,
    business: renderBusinessContent,
    social: renderSocialContent,
    academic: renderAcademicContent,
  };

  const actionsByMode: Record<string, () => JSX.Element> = {
    dating: renderDatingActions,
    business: renderBusinessActions,
    social: renderSocialActions,
    academic: renderAcademicActions,
  };

  const getCatalogEntry = (badgeId: number) => badgeCatalogData?.find((c: any) => c.id === badgeId);

  const renderModeChipSection = () => {
    switch (mode) {
      case 'dating': {
        const hereFor = beaconModel.hereForItems;
        const interests = normalizeChips(candidate.interests, 8);
        const packs = (() => { try { return JSON.parse((candidate as any).modeProfilePacks || '{}'); } catch { return {}; } })();
        const dPack = packs.dating || {};
        const hobbies = normalizeChips(dPack.hobbies || dPack.activities, 6);
        const rarityColors: Record<string, string> = {
          common: 'bg-zinc-500/10 text-zinc-300 border border-zinc-400/30',
          rare: 'bg-blue-500/10 text-blue-300 border border-blue-400/30',
          epic: 'bg-purple-500/10 text-purple-300 border border-purple-400/30',
          legendary: 'bg-amber-500/10 text-amber-300 border border-amber-400/30',
        };
        return (
          <>
            {hereFor.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Here For</p>
                {renderChips(hereFor, 'bg-pink-500/10 text-pink-400 border border-pink-500/20')}
              </div>
            )}
            {interests.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Interests</p>
                {renderChips(interests, 'bg-pink-500/10 text-pink-400 border border-pink-500/20')}
              </div>
            )}
            {hobbies.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Hobbies</p>
                {renderChips(hobbies, 'bg-rose-500/10 text-rose-400 border border-rose-500/20')}
              </div>
            )}
            {candidateBadges.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                  <Award className="h-3 w-3" /> Badges
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {candidateBadges.slice(0, 6).map((badge: any) => {
                    const def = getBadgeDefinition(badge.badgeKey);
                    const rarity = def?.rarity || 'common';
                    return (
                      <Badge key={badge.id || badge.badgeKey} variant="secondary" className={`text-xs ${rarityColors[rarity] || rarityColors.common}`}>
                        <Award className="h-3 w-3 mr-1" />
                        {def?.name || badge.badgeKey}
                      </Badge>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        );
      }
      case 'business': {
        const role = normalizeStringField(candidate.occupation);
        const company = normalizeStringField(candidate.company ?? null);
        const skills = normalizeChips(candidate.interests, 8);
        const seeking = beaconModel.hereForItems;
        return (
          <>
            {(role || company) && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                  <Briefcase className="h-3 w-3" /> Occupation
                </p>
                <p className="text-sm text-foreground font-medium">
                  {role}{company ? ` at ${company}` : ''}
                </p>
              </div>
            )}
            {skills.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Skills</p>
                {renderChips(skills, 'bg-blue-500/10 text-blue-400 border border-blue-500/20')}
              </div>
            )}
            {seeking.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Open To</p>
                {renderChips(seeking, 'bg-green-500/10 text-green-400 border border-green-500/20')}
              </div>
            )}
            {proBadgesEnabled && candidateProBadges && candidateProBadges.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                  <Briefcase className="h-3 w-3" /> Professional Badges
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {candidateProBadges.map((badge: any) => {
                    const catalog = getCatalogEntry(badge.badgeId);
                    const isVerified = badge.status === 'verified';
                    return (
                      <Badge key={badge.id} variant="secondary" className={`text-xs ${isVerified ? 'bg-amber-500/10 text-amber-300 border border-amber-400/30' : 'bg-blue-500/10 text-blue-300 border border-blue-400/30'}`}>
                        <Briefcase className="h-3 w-3 mr-1" />
                        {catalog?.displayName || catalog?.shortName || '?'}
                        {isVerified && <span className="ml-1 text-[9px]">✓</span>}
                      </Badge>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        );
      }
      case 'academic': {
        const field = normalizeStringField((candidate as any).education);
        const packs = (() => { try { return JSON.parse((candidate as any).modeProfilePacks || '{}'); } catch { return {}; } })();
        const aPack = packs.academic || {};
        const goal = normalizeStringField(aPack.current_goal);
        const studyStyle = normalizeChips(aPack.study_style, 4);
        const academicInterests = normalizeChips(aPack.academic_interests || candidate.interests, 8);
        const seeking = beaconModel.hereForItems;
        return (
          <>
            {field && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                  <GraduationCap className="h-3 w-3" /> Field of Study
                </p>
                <p className="text-sm text-foreground font-medium">{field}</p>
              </div>
            )}
            {goal && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                  <BookOpen className="h-3 w-3" /> Current Goal
                </p>
                <p className="text-sm text-foreground">{goal}</p>
              </div>
            )}
            {academicInterests.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Interested to Learn</p>
                {renderChips(academicInterests, 'bg-purple-500/10 text-purple-400 border border-purple-500/20')}
              </div>
            )}
            {studyStyle.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Study Style</p>
                {renderChips(studyStyle, 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20')}
              </div>
            )}
            {seeking.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Looking For</p>
                {renderChips(seeking, 'bg-violet-500/10 text-violet-400 border border-violet-500/20')}
              </div>
            )}
          </>
        );
      }
      case 'social':
      default: {
        const vibes = normalizeChips((candidate as any).energyTags, 6);
        const activities = normalizeChips(candidate.interests, 8);
        const hereFor = beaconModel.hereForItems;
        return (
          <>
            {hereFor.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Down For</p>
                {renderChips(hereFor, 'bg-green-500/10 text-green-400 border border-green-500/20')}
              </div>
            )}
            {activities.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Activities</p>
                {renderChips(activities, 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20')}
              </div>
            )}
            {vibes.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Vibe</p>
                {renderChips(vibes, 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20')}
              </div>
            )}
          </>
        );
      }
    }
  };

  const matchLabel = mode === 'dating' ? "It's a Match!" : "Connected!";

  return (
    <div 
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
      data-testid="miniProfile.overlay"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative w-full max-w-md mx-auto mb-0 sm:mb-0 vv-glass-v3 vv-glass-card rounded-t-2xl sm:rounded-2xl overflow-hidden animate-in slide-in-from-bottom-5" data-glass="true" data-testid="beacon-card-expanded">
        <button
          onClick={onClose}
          className="absolute top-3 right-3 z-10 p-1.5 rounded-full bg-black/40 text-white hover:bg-black/60 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        {(() => {
          const heroUrl = expandedV2 ? (hero?.url || candidate.profilePictureUrl) : candidate.profilePictureUrl;
          if (heroUrl) {
            return (
              <div className="relative h-48 bg-muted">
                <img
                  src={heroUrl}
                  alt={candidate.displayName || candidate.username}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-4">
                  <h3 className="text-xl font-bold text-white">
                    {candidate.displayName || candidate.username}
                    {candidate.age ? `, ${candidate.age}` : ''}
                  </h3>
                  {candidate.city && (
                    <p className="text-sm text-white/80 flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> {candidate.city}
                    </p>
                  )}
                </div>
              </div>
            );
          }
          return (
            <div className="px-4 pt-6 pb-3">
              <h3 className="text-xl font-bold text-foreground">
                {candidate.displayName || candidate.username}
                {candidate.age ? `, ${candidate.age}` : ''}
              </h3>
              {candidate.city && (
                <p className="text-sm text-muted-foreground flex items-center gap-1">
                  <MapPin className="h-3 w-3" /> {candidate.city}
                </p>
              )}
            </div>
          );
        })()}

        <div className="px-4 pt-2 flex items-center justify-end">
          <FollowActionButton targetUserId={candidate.id} size="sm" compact />
        </div>
        {expandedV2 && (
          <div className="px-4 pt-3 pb-1 space-y-2.5">
            {renderModeChipSection()}
          </div>
        )}

        {expandedV2 && (
          <div className="px-4 py-2" data-testid="beacon-photo-strip">
            <div className="flex gap-1.5">
              {[0, 1, 2, 3].map((slotIdx) => {
                const photo = strip[slotIdx];
                if (photo) {
                  return (
                    <div key={slotIdx} className="flex-1 aspect-square rounded-lg overflow-hidden bg-muted">
                      <img src={photo.thumbUrl} alt="" className="w-full h-full object-cover" loading="lazy" />
                    </div>
                  );
                }
                return (
                  <div key={slotIdx} className="flex-1 aspect-square rounded-lg bg-muted/30 border border-border/50 flex items-center justify-center">
                    <ImageIcon className="h-4 w-4 text-muted-foreground opacity-20" />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <ScrollArea className="max-h-[40vh]">
          <div className="px-4 py-4 space-y-4">
            {expandedV2 ? null : (candidate.bio && (
              <p className="text-sm text-foreground">{candidate.bio}</p>
            ))}

            {(contentByMode[mode] || contentByMode.social)()}

            {actionTaken && !matched && (
              <div className="text-center py-2">
                <p className="text-sm text-muted-foreground">
                  You {actionTaken === 'like' ? 'liked' : 'passed on'} {candidate.displayName || candidate.username}
                </p>
              </div>
            )}

            {matched && (
              <div className="text-center py-2 rounded-lg bg-pink-500/10 border border-pink-500/20">
                <Sparkles className="h-5 w-5 text-pink-400 mx-auto mb-1" />
                <p className="text-sm font-medium text-pink-400">{matchLabel}</p>
                <p className="text-xs text-muted-foreground mt-0.5">You can now message each other</p>
              </div>
            )}
          </div>
        </ScrollArea>

        <div className="px-4 pb-4 pt-1 border-t border-border">
          {(actionsByMode[mode] || actionsByMode.social)()}
        </div>
      </div>
    </div>
  );
}