import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useBeaconStore } from '@/lib/beaconStore';
import { sendBeaconLike, type BeaconCandidate } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';
import { featureFlags } from '@/lib/featureFlags';
import { tryAwardMatchBadge } from '@/badges/badgeService';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Heart, X, MessageCircle, UserPlus, Briefcase, GraduationCap,
  Users, Sparkles, MapPin, Globe, ThumbsUp, HandMetal, Send, BookOpen,
  ChevronDown
} from 'lucide-react';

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

  const renderDatingContent = () => (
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

  const renderBusinessContent = () => (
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

  const renderSocialContent = () => (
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

  const renderAcademicContent = () => (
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

  const matchLabel = mode === 'dating' ? "It's a Match!" : "Connected!";

  return (
    <div 
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
      data-testid="miniProfile.overlay"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative w-full max-w-md mx-auto mb-0 sm:mb-0 vv-glass-v3 vv-glass-card rounded-t-2xl sm:rounded-2xl overflow-hidden animate-in slide-in-from-bottom-5" data-glass="true">
        <button
          onClick={onClose}
          className="absolute top-3 right-3 z-10 p-1.5 rounded-full bg-black/40 text-white hover:bg-black/60 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        {candidate.profilePictureUrl ? (
          <div className="relative h-48 bg-muted">
            <img
              src={candidate.profilePictureUrl}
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
        ) : (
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
        )}

        <ScrollArea className="max-h-[40vh]">
          <div className="px-4 py-4 space-y-4">
            {candidate.bio && (
              <p className="text-sm text-foreground">{candidate.bio}</p>
            )}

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