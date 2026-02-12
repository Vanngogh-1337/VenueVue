import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { type BeaconCandidate } from '@/lib/api';
import { type BeaconMode, getBeaconCardModel } from '@/lib/beacon/beaconCardModel';
import { computeBeaconCardPhotos, containsPreferNot, normalizeStringField } from '@/lib/profile/normalizeProfile';
import { haversineDistance, formatWalkingTime } from '@/lib/walkingTime';
import { useFeatureFlag } from '@/lib/featureFlags';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Heart, X, MessageCircle, Users, Clock, MapPin,
  Sparkles, Briefcase, GraduationCap, UserPlus,
  Bookmark, Plus, ImageIcon,
} from 'lucide-react';

type CardState = 'idle' | 'likedPending' | 'matched' | 'blocked';

const MODE_BADGE: Record<BeaconMode, { icon: typeof Heart; colorClass: string; bgClass: string; borderClass: string }> = {
  dating: { icon: Heart, colorClass: 'text-pink-300', bgClass: 'bg-pink-500/20', borderClass: 'border-pink-400/30' },
  business: { icon: Briefcase, colorClass: 'text-blue-300', bgClass: 'bg-blue-500/20', borderClass: 'border-blue-400/30' },
  academic: { icon: GraduationCap, colorClass: 'text-purple-300', bgClass: 'bg-purple-500/20', borderClass: 'border-purple-400/30' },
  social: { icon: Users, colorClass: 'text-green-300', bgClass: 'bg-green-500/20', borderClass: 'border-green-400/30' },
};

interface BeaconCardV2Props {
  candidate: BeaconCandidate;
  mode: BeaconMode;
  viewerId?: number | null;
  userLat?: number | null;
  userLng?: number | null;
  onSelect: (candidate: BeaconCandidate) => void;
  onLike: (candidateId: number) => void;
  onPass: (candidateId: number) => void;
}

export function BeaconCardV2({
  candidate, mode, viewerId, userLat, userLng,
  onSelect, onLike, onPass,
}: BeaconCardV2Props) {
  const [cardState, setCardState] = useState<CardState>('idle');
  const [undoVisible, setUndoVisible] = useState(false);

  const model = getBeaconCardModel(candidate, mode);
  
  const proBadgesEnabled = useFeatureFlag('professionalBadgesV1');
  const isBusiness = mode === 'business';
  const expandedV2 = useFeatureFlag('beaconCardExpandedV2');

  const { data: candidateProBadges } = useQuery<any[]>({
    queryKey: ['/api/pro-badges/user', candidate.id],
    enabled: proBadgesEnabled && isBusiness && !!candidate.id,
  });

  const { data: badgeCatalogData } = useQuery<any[]>({
    queryKey: ['/api/pro-badges/catalog'],
    enabled: proBadgesEnabled && isBusiness,
  });

  const { photos } = computeBeaconCardPhotos(
    candidate.photoGallery,
    candidate.profilePictureUrl,
  );

  let walkingLabel: string | null = null;
  if (userLat && userLng && candidate.latitude && candidate.longitude) {
    const dist = haversineDistance(userLat, userLng, candidate.latitude, candidate.longitude);
    walkingLabel = formatWalkingTime(dist);
  }

  const isActiveNow = candidate.lastSeenAt
    ? Date.now() - new Date(candidate.lastSeenAt).getTime() < 5 * 60 * 1000
    : false;

  const rawBio = candidate.aboutShort || candidate.bio?.substring(0, 90) || null;
  const microBio = normalizeStringField(rawBio);
  const isDating = mode === 'dating';
  const isOwner = viewerId != null && viewerId === candidate.id;

  useEffect(() => {
    if (cardState === 'likedPending') {
      setUndoVisible(true);
      const timer = setTimeout(() => setUndoVisible(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [cardState]);

  const handleLike = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCardState('likedPending');
    onLike(candidate.id);
  };

  const handlePass = (e: React.MouseEvent) => {
    e.stopPropagation();
    onPass(candidate.id);
  };

  const handleMessage = (e: React.MouseEvent) => {
    e.stopPropagation();
    window.location.href = '/inbox';
  };

  if (cardState === 'blocked') return null;

  const modeBadge = MODE_BADGE[mode];
  const ModeIcon = modeBadge.icon;

  const hoverRingColor = isDating ? 'hover:ring-pink-400/30' : 'hover:ring-cyan-400/30';

  return (
    <div
      className={`flex-shrink-0 w-[220px] vv-glass-v3 vv-glass-card rounded-xl overflow-hidden cursor-pointer transition-all hover:scale-[1.02] hover:ring-1 ${hoverRingColor}`}
      data-testid="beacon-card-mini"
      data-glass="true"
      onClick={() => onSelect(candidate)}
    >
      {/* (A) HERO IMAGE */}
      <div className="relative h-36 bg-muted">
        {candidate.profilePictureUrl ? (
          <img
            src={candidate.profilePictureUrl}
            alt={candidate.displayName || candidate.username}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-muted">
            <Users className="h-10 w-10 text-muted-foreground opacity-40" />
          </div>
        )}
        <div className="absolute top-1.5 left-1.5">
          <Badge
            variant="secondary"
            className={`${modeBadge.bgClass} ${modeBadge.colorClass} border ${modeBadge.borderClass} text-[9px] px-1.5 py-0 gap-0.5`}
            data-testid="beacon-card-mode"
          >
            <ModeIcon className="h-2.5 w-2.5" />
            {model.modeBadgeLabel}
          </Badge>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/60 to-transparent" />
      </div>

      {/* (B) IDENTITY STRIP */}
      <div className="px-2.5 py-1.5" data-testid="beacon-card-fieldset">
        <div className="flex items-start justify-between gap-1">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-foreground truncate">
              {candidate.displayName || candidate.username}
              {candidate.age ? `, ${candidate.age}` : ''}
            </p>
            {model.relationshipChip && !containsPreferNot(model.relationshipChip) && (
              <Badge
                variant="outline"
                className={`text-[8px] px-1 py-0 mt-0.5 ${isDating ? 'border-pink-400/30 text-pink-400' : 'border-border text-muted-foreground'}`}
              >
                {model.relationshipChip}
              </Badge>
            )}
          </div>
          <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
            {walkingLabel && (
              <span className="text-[8px] text-muted-foreground flex items-center gap-0.5">
                <MapPin className="h-2 w-2" />
                {walkingLabel}
              </span>
            )}
            <span className={`text-[8px] flex items-center gap-0.5 ${isActiveNow ? 'text-green-400' : 'text-muted-foreground'}`}>
              <Clock className="h-2 w-2" />
              {isActiveNow ? 'Active now' : 'Recently'}
            </span>
          </div>
        </div>

        {/* Here For chips */}
        {model.hereForItems.length > 0 && (
          <div className="flex gap-1 mt-1 flex-wrap" data-testid="beacon-card-tags">
            {model.hereForItems.map((item, i) => {
              if (containsPreferNot(item)) {
                console.error('[BeaconCardV2] "Prefer not" leaked into hereFor chip:', item);
                return null;
              }
              return (
                <span
                  key={i}
                  className={`text-[9px] px-1.5 rounded-full ${isDating ? 'bg-pink-500/10 text-pink-300 border border-pink-500/20' : 'bg-muted/50 text-muted-foreground border border-border'}`}
                >
                  {item}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* (C) QUICK SIGNALS ROW */}
      {model.quickChips.length > 0 && (
        <div className="px-2.5 flex gap-1 flex-wrap" data-testid="beacon-card-quickchips">
          {model.quickChips.map((chip, i) => {
            if (containsPreferNot(chip)) {
              console.error('[BeaconCardV2] "Prefer not" leaked into quick chip:', chip);
              return <span key={i} className="text-[9px] px-1.5 rounded-full bg-muted/50 border border-border text-muted-foreground">—</span>;
            }
            return (
              <span key={i} className="text-[9px] px-1.5 rounded-full bg-muted/50 border border-border text-muted-foreground truncate max-w-[80px]">
                {chip}
              </span>
            );
          })}
        </div>
      )}

      {/* (D) INTERESTS */}
      {model.interestChips.length > 0 && (
        <div className="px-2.5 py-0.5 flex gap-1 flex-wrap" data-testid="beacon-card-interests">
          {model.interestChips.slice(0, 5).map((interest, i) => {
            if (containsPreferNot(interest)) return null;
            return (
              <span key={i} className="text-[9px] px-1.5 rounded-full bg-muted/50 border border-border text-muted-foreground truncate max-w-[70px]">
                {interest}
              </span>
            );
          })}
        </div>
      )}

      {/* (D2) PROFESSIONAL BADGES - Business mode only */}
      {isBusiness && proBadgesEnabled && candidateProBadges && candidateProBadges.length > 0 && (
        <div className="px-2.5 py-0.5 flex gap-1 flex-wrap" data-testid="beacon-card-pro-badges">
          {(() => {
            const sorted = [...candidateProBadges].sort((a, b) => {
              if (a.status === 'verified' && b.status !== 'verified') return -1;
              if (b.status === 'verified' && a.status !== 'verified') return 1;
              return 0;
            });
            const visible = sorted.slice(0, 3);
            const overflow = sorted.length - 3;
            const getCatalog = (badgeId: number) => badgeCatalogData?.find((c: any) => c.id === badgeId);
            return (
              <>
                {visible.map((badge: any) => {
                  const catalog = getCatalog(badge.badgeId);
                  const isVerified = badge.status === 'verified';
                  return (
                    <span
                      key={badge.id}
                      className={`text-[9px] px-1.5 rounded-full flex items-center gap-0.5 ${
                        isVerified
                          ? 'bg-amber-500/10 text-amber-300 border border-amber-400/30'
                          : 'bg-blue-500/10 text-blue-300 border border-blue-400/30'
                      }`}
                      title={isVerified ? `${catalog?.displayName} — Verified` : `${catalog?.displayName} — Imported (not verified)`}
                    >
                      <Briefcase className="h-2 w-2" />
                      {catalog?.shortName || '?'}
                    </span>
                  );
                })}
                {overflow > 0 && (
                  <span
                    className="text-[9px] px-1.5 rounded-full bg-blue-500/10 text-blue-300 border border-blue-400/30"
                    title={`${overflow} more badge${overflow > 1 ? 's' : ''}`}
                  >
                    +{overflow}
                  </span>
                )}
              </>
            );
          })()}
        </div>
      )}

      {/* (E) MICRO BIO */}
      {microBio && !containsPreferNot(microBio) && (
        <div className="px-2.5 py-0.5">
          <p className="text-[10px] text-muted-foreground truncate">{microBio}</p>
        </div>
      )}

      {/* (F) ACTIONS BAR */}
      <div className="px-2.5 pb-1.5 pt-1">
        {cardState === 'idle' && isDating && (
          <div className="flex gap-1.5">
            <Button
              variant="outline"
              size="sm"
              className="flex-1 h-7 text-[10px] px-2 border-border"
              onClick={handlePass}
              data-testid="beacon-card-actions-pass"
            >
              <X className="h-3 w-3 mr-0.5" />
              Pass
            </Button>
            <Button
              size="sm"
              className="flex-1 h-7 text-[10px] px-2 bg-pink-500 hover:bg-pink-600 text-white"
              onClick={handleLike}
              data-testid="beacon-card-actions-like"
            >
              <Heart className="h-3 w-3 mr-0.5" />
              Like
            </Button>
          </div>
        )}

        {cardState === 'idle' && !isDating && (
          <div className="flex gap-1.5">
            <Button
              variant="outline"
              size="sm"
              className="flex-1 h-7 text-[10px] px-2 border-border"
              onClick={(e) => { e.stopPropagation(); onSelect(candidate); }}
              data-testid="beacon-card-actions-connect"
            >
              <UserPlus className="h-3 w-3 mr-0.5" />
              Connect
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="flex-1 h-7 text-[10px] px-2 border-border"
              onClick={handleMessage}
              data-testid="beacon-card-actions-message"
            >
              <MessageCircle className="h-3 w-3 mr-0.5" />
              Message
            </Button>
          </div>
        )}

        {cardState === 'likedPending' && (
          <div data-testid="beacon-card-state-banner">
            <Button
              size="sm"
              disabled
              className="w-full h-7 text-[10px] bg-pink-500/20 text-pink-400 dark:text-pink-300 border border-pink-400/30 shadow-[0_0_8px_rgba(236,72,153,0.15)]"
            >
              <Heart className="h-3 w-3 mr-0.5 fill-current" />
              Liked ✓
            </Button>
          </div>
        )}

        {cardState === 'matched' && (
          <div data-testid="beacon-card-state-banner">
            <div className="text-center mb-1">
              <span className="text-[9px] font-medium text-pink-400 flex items-center justify-center gap-0.5">
                <Sparkles className="h-2.5 w-2.5" />
                It's a match!
              </span>
            </div>
            <Button
              size="sm"
              className="w-full h-7 text-[10px] bg-cyan-500 hover:bg-cyan-600 text-white"
              onClick={handleMessage}
            >
              <MessageCircle className="h-3 w-3 mr-0.5" />
              Message
            </Button>
          </div>
        )}
      </div>

      {/* (G) 4-PHOTO STRIP — hidden in expandedV2 (moved to expanded popup) */}
      {!expandedV2 && <div className="px-2.5 pb-2" data-testid="beacon-card-photo-strip">
        <div className="flex gap-1.5">
          {[0, 1, 2, 3].map((slotIdx) => {
            const photo = photos[slotIdx];
            if (photo) {
              return (
                <div
                  key={slotIdx}
                  className="flex-1 aspect-square rounded-[10px] overflow-hidden bg-muted relative"
                  onClick={(e) => e.stopPropagation()}
                >
                  <img
                    src={photo.thumbUrl}
                    alt=""
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-4 bg-gradient-to-t from-black/30 to-transparent pointer-events-none" />
                </div>
              );
            }
            if (isOwner) {
              return (
                <div
                  key={slotIdx}
                  className="flex-1 aspect-square rounded-[10px] bg-muted/50 border border-border border-dashed flex items-center justify-center cursor-pointer hover:bg-muted/80 transition-colors"
                  onClick={(e) => { e.stopPropagation(); }}
                  title="Upload on Profile"
                >
                  <Plus className="h-3 w-3 text-muted-foreground opacity-50" />
                </div>
              );
            }
            return (
              <div
                key={slotIdx}
                className="flex-1 aspect-square rounded-[10px] bg-muted/30 border border-border/50 flex items-center justify-center"
              >
                <ImageIcon className="h-3 w-3 text-muted-foreground opacity-20" />
              </div>
            );
          })}
        </div>
      </div>}
    </div>
  );
}
