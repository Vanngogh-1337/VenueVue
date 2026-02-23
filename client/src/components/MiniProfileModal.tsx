import { useEffect, useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { useFollowStatus } from '@/hooks/useFollowStatus';
import { getPublicProfile, type PublicProfile } from '@/lib/api';
import { FollowActionButton } from '@/components/FollowActionButton';
import { GiftSendModal } from '@/components/GiftSendModal';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { X, MapPin, MessageCircle, Eye, Lock, Sparkles, ImageIcon, AlertCircle, Hand, SmilePlus, Gift } from 'lucide-react';
import { featureFlags } from '@/lib/featureFlags';
import { apiRequest } from '@/lib/queryClient';

interface MiniProfileModalProps {
  userId: number;
  context: 'followingTab' | 'inYourVue' | 'peopleHere' | 'search' | 'messages';
  onClose: () => void;
}

export function MiniProfileModal({ userId, context, onClose }: MiniProfileModalProps) {
  const [_, setLocation] = useLocation();
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  const [waveSent, setWaveSent] = useState(false);
  const [hiSent, setHiSent] = useState(false);
  const [showGiftModal, setShowGiftModal] = useState(false);
  const { relationship, isMutual } = useFollowStatus(userId);

  const waveMutation = useMutation({
    mutationFn: () => apiRequest('POST', '/api/interactions/wave', { targetUserId: userId }),
    onSuccess: () => setWaveSent(true),
  });

  const hiMutation = useMutation({
    mutationFn: () => apiRequest('POST', '/api/interactions/say-hi', { targetUserId: userId }),
    onSuccess: () => setHiSent(true),
  });

  const { data: user, isLoading, isError, error } = useQuery<PublicProfile>({
    queryKey: ['/api/users', userId, 'public-profile'],
    queryFn: () => getPublicProfile(userId),
    enabled: userId > 0,
    retry: 1,
  });

  useEffect(() => {
    setPortalTarget(document.body);
  }, []);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
  }, [onClose]);

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prev;
    };
  }, [handleKeyDown]);

  const handleBackdropClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onClose();
  }, [onClose]);

  const isFollowing = relationship === 'following';

  const canViewProfile = (() => {
    switch (context) {
      case 'followingTab':
      case 'messages':
        return true;
      case 'inYourVue':
      case 'peopleHere':
        return isMutual;
      case 'search':
        return isFollowing;
      default:
        return false;
    }
  })();

  const canMessage = (() => {
    switch (context) {
      case 'followingTab':
        return isMutual;
      case 'inYourVue':
      case 'peopleHere':
        return isMutual;
      case 'messages':
        return true;
      case 'search':
        return false;
      default:
        return false;
    }
  })();

  const displayName = user?.displayName || user?.username || '';
  const gallery = user?.photoGallery || [];
  const heroUrl = user?.profilePictureUrl;

  if (!portalTarget) return null;

  const modal = (
    <div
      data-testid="mini-profile-modal"
      className="fixed inset-0 z-[9990] flex items-end sm:items-center justify-center"
      onClick={handleBackdropClick}
    >
      <div
        data-testid="mini-profile-backdrop"
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
      />

      <div
        className="relative z-[1] w-full sm:max-w-md sm:mx-auto animate-in slide-in-from-bottom-4 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="vv-glass-v3 vv-glass-card bg-[hsla(225,20%,8%,0.95)] rounded-t-2xl sm:rounded-2xl overflow-hidden">
          <button
            data-testid="mini-profile-close"
            onClick={onClose}
            className="absolute top-3 right-3 z-10 p-1.5 rounded-full bg-black/40 text-white hover:bg-black/60 transition-colors"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>

          {isLoading ? (
            <div className="p-6 space-y-6">
              <Skeleton className="w-full h-48 rounded-xl" />
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : isError ? (
            <div className="text-center py-12 px-4">
              <AlertCircle className="h-10 w-10 text-red-400/60 mx-auto mb-3" />
              <h3 className="text-lg font-medium text-foreground mb-2">Couldn't load profile</h3>
              <p className="text-sm text-muted-foreground mb-4">Something went wrong. Please try again.</p>
              <Button variant="outline" size="sm" onClick={onClose}>Close</Button>
            </div>
          ) : !user ? (
            <div className="text-center py-12 px-4">
              <h3 className="text-lg font-medium text-foreground mb-2">User not found</h3>
              <p className="text-muted-foreground">This user may have deleted their account.</p>
            </div>
          ) : (
            <>
              {heroUrl ? (
                <div
                  className={`relative h-48 bg-muted ${canViewProfile ? 'cursor-pointer' : ''}`}
                  onClick={() => { if (canViewProfile) { onClose(); setLocation(`/u/${userId}`); } }}
                >
                  <img src={heroUrl} alt={displayName} className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-4">
                    <h3 className="text-xl font-bold text-white">
                      {displayName}
                      {user.age && <span>, {user.age}</span>}
                    </h3>
                    {user.city && (
                      <p className="text-sm text-white/80 flex items-center gap-1">
                        <MapPin className="h-3 w-3" /> {user.city}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div
                  className={`relative h-48 bg-gradient-to-br from-cyan-500/20 to-purple-500/20 flex items-center justify-center ${canViewProfile ? 'cursor-pointer' : ''}`}
                  onClick={() => { if (canViewProfile) { onClose(); setLocation(`/u/${userId}`); } }}
                >
                  <span className="text-6xl font-bold text-foreground/20">{displayName.charAt(0)}</span>
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-4">
                    <h3 className="text-xl font-bold text-white">
                      {displayName}
                      {user.age && <span>, {user.age}</span>}
                    </h3>
                    {user.city && (
                      <p className="text-sm text-white/80 flex items-center gap-1">
                        <MapPin className="h-3 w-3" /> {user.city}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {canViewProfile ? (
                <div className="px-4 pt-3">
                  <button
                    onClick={() => { onClose(); setLocation(`/u/${userId}`); }}
                    className="w-full py-2.5 rounded-xl text-sm font-medium bg-white/10 backdrop-blur-sm border border-white/20 hover:bg-white/15 text-white/90 transition-colors flex items-center justify-center gap-2"
                  >
                    <Eye className="h-4 w-4" />
                    View Profile
                  </button>
                </div>
              ) : (context === 'inYourVue' || context === 'peopleHere') && !isMutual ? (
                <div className="px-4 pt-3">
                  <div className="w-full py-2.5 rounded-xl text-sm font-medium bg-white/5 border border-white/10 text-white/40 flex items-center justify-center gap-2 cursor-not-allowed">
                    <Lock className="h-4 w-4" />
                    Mutual follow required
                  </div>
                </div>
              ) : context === 'search' && !isFollowing ? (
                <div className="px-4 pt-3">
                  <div className="w-full py-2.5 rounded-xl text-sm font-medium bg-white/5 border border-white/10 text-white/40 flex items-center justify-center gap-2 cursor-not-allowed">
                    <Lock className="h-4 w-4" />
                    Follow to view profile
                  </div>
                </div>
              ) : null}

              <div className="px-4 pt-2 flex items-center justify-between">
                <div className="flex items-center gap-4 text-sm">
                  <span className="text-foreground">
                    <span className="font-bold">{user.followerCount ?? 0}</span>{' '}
                    <span className="text-muted-foreground">Followers</span>
                  </span>
                  <span className="text-foreground">
                    <span className="font-bold">{user.followingCount ?? 0}</span>{' '}
                    <span className="text-muted-foreground">Following</span>
                  </span>
                </div>
                <FollowActionButton targetUserId={userId} size="sm" compact />
              </div>

              {featureFlags.peopleHereQuickActionsV1 && (context === 'peopleHere') && (
                <div className="px-4 pt-2 flex items-center gap-2" data-testid="quick-actions-row">
                  <button
                    data-testid="wave-btn"
                    onClick={(e) => { e.stopPropagation(); if (!waveSent) waveMutation.mutate(); }}
                    disabled={waveSent || waveMutation.isPending}
                    className={`flex-1 py-2 rounded-xl text-sm font-medium flex items-center justify-center gap-1.5 transition-colors border ${
                      waveSent 
                        ? 'bg-amber-500/20 border-amber-500/30 text-amber-400' 
                        : 'bg-white/5 border-white/10 hover:bg-white/10 text-white/80'
                    }`}
                  >
                    <Hand className="h-4 w-4" />
                    {waveSent ? 'Waved!' : 'Wave'}
                  </button>
                  <button
                    data-testid="say-hi-btn"
                    onClick={(e) => { e.stopPropagation(); if (!hiSent) hiMutation.mutate(); }}
                    disabled={hiSent || hiMutation.isPending}
                    className={`flex-1 py-2 rounded-xl text-sm font-medium flex items-center justify-center gap-1.5 transition-colors border ${
                      hiSent 
                        ? 'bg-cyan-500/20 border-cyan-500/30 text-cyan-400' 
                        : 'bg-white/5 border-white/10 hover:bg-white/10 text-white/80'
                    }`}
                  >
                    <SmilePlus className="h-4 w-4" />
                    {hiSent ? 'Sent!' : 'Say Hi'}
                  </button>
                </div>
              )}

              <div className="max-h-[70vh] overflow-y-auto" style={{ overscrollBehavior: 'contain' }}>
                <div className="px-4 py-4 space-y-4">
                  {user.interests && user.interests.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                        <Sparkles className="h-3 w-3" /> Interests
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {user.interests.map((interest) => (
                          <Badge key={interest} variant="secondary" className="text-xs bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                            {interest.charAt(0).toUpperCase() + interest.slice(1)}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {user.lookingFor && user.lookingFor.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Looking For</p>
                      <div className="flex flex-wrap gap-1.5">
                        {user.lookingFor.map((item) => (
                          <Badge key={item} variant="secondary" className="text-xs bg-green-500/10 text-green-400 border border-green-500/20">
                            {item}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {user.profileModes && user.profileModes.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Here For</p>
                      <div className="flex flex-wrap gap-1.5">
                        {user.profileModes.map((mode) => {
                          const modeStyles: Record<string, string> = {
                            'Dating': 'bg-pink-500/10 text-pink-400 border border-pink-500/20',
                            'Business': 'bg-blue-500/10 text-blue-400 border border-blue-500/20',
                            'Academic': 'bg-purple-500/10 text-purple-400 border border-purple-500/20',
                            'Social': 'bg-green-500/10 text-green-400 border border-green-500/20',
                          };
                          return (
                            <Badge key={mode} variant="secondary" className={`text-xs ${modeStyles[mode] || 'bg-muted text-muted-foreground'}`}>
                              {mode}
                            </Badge>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {user.bio && (
                    <div className="space-y-1">
                      <p className="text-sm text-muted-foreground leading-relaxed">{user.bio}</p>
                    </div>
                  )}

                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Photos</p>
                    <div className="flex gap-1.5">
                      {[0, 1, 2, 3].map((slotIdx) => {
                        const photo = gallery[slotIdx];
                        if (photo) {
                          return (
                            <div key={slotIdx} className="flex-1 aspect-square rounded-lg overflow-hidden bg-muted">
                              <img src={photo} alt="" className="w-full h-full object-cover" loading="lazy" />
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
                </div>
              </div>

              <div className="px-4 pb-4 pt-1 border-t border-border">
                <div className="flex gap-3 pt-2">
                  {canMessage && (
                    <Button
                      className="flex-1 bg-cyan-500 hover:bg-cyan-600 text-white"
                      onClick={() => { onClose(); setLocation(`/chat/${userId}?returnTo=/following`); }}
                    >
                      <MessageCircle className="h-4 w-4 mr-1.5" /> Message
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    className="flex-shrink-0 border-pink-400/30 text-pink-400 hover:bg-pink-400/10"
                    onClick={() => setShowGiftModal(true)}
                    data-testid="mini-profile-send-gift-btn"
                  >
                    <Gift className="h-4 w-4 mr-1.5" /> Gift
                  </Button>
                </div>
              </div>
            </>
          )}

          <ErrorBoundary>
            <GiftSendModal
              open={showGiftModal}
              onClose={() => setShowGiftModal(false)}
              receiverId={userId}
              receiverName={user?.displayName || user?.username || 'User'}
            />
          </ErrorBoundary>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, portalTarget);
}
