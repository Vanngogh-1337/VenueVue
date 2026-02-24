import { useQuery } from "@tanstack/react-query";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { useLocation, useParams } from "wouter";
import { useTranslation } from 'react-i18next';
import { getPublicProfile, blockUser, unblockUser, reportUser, type PublicProfile } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { useFollowStatus } from "@/hooks/useFollowStatus";
import { FollowActionButton } from '@/components/FollowActionButton';
import { GiftSendModal } from '@/components/GiftSendModal';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { MapPin, MessageCircle, Ban, Flag, Heart, Briefcase, Users, ArrowLeft, Sparkles, ImageIcon, MoreHorizontal, Check, Clock, GraduationCap, Globe, Music, ThumbsUp, ThumbsDown, Zap, Award, X, Gift } from "lucide-react";
import { useState, useEffect, useMemo, useCallback } from "react";
import { getBadgeDefinition } from '@/badges/badgeRegistry';
import type { BadgeDefinition, EarnedBadge } from '@/badges/types';
import BadgeChip from '@/ui/Badge/BadgeChip';
import BadgePopover from '@/ui/Badge/BadgePopover';
import type { Story } from "@shared/schema";
import ProfileChipsSections from '@/components/profile/ProfileChipsSections';

function formatCountdown(expiryTime: Date): string {
  const now = new Date();
  const diff = expiryTime.getTime() - now.getTime();
  if (diff <= 0) return "Expired";
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  if (hours > 0) return `${hours}h left`;
  return `${minutes}m left`;
}

export default function UserProfile() {
  const { t } = useTranslation();
  const params = useParams<{ id: string }>();
  const userId = parseInt(params?.id || "0", 10);
  const [_, setLocation] = useLocation();
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  const [isBlockingUser, setIsBlockingUser] = useState(false);
  const [isReporting, setIsReporting] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [showBlockDialog, setShowBlockDialog] = useState(false);
  const [showReportDialog, setShowReportDialog] = useState(false);
  const [showGiftModal, setShowGiftModal] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(0);

  useEffect(() => {
    if (currentUser?.id === userId) {
      setLocation('/profile');
    }
  }, [currentUser?.id, userId, setLocation]);

  if (currentUser?.id === userId) {
    return null;
  }

  const { data: user, isLoading } = useQuery<PublicProfile>({
    queryKey: ['/api/users', userId, 'public-profile'],
    queryFn: () => getPublicProfile(userId),
    enabled: userId > 0,
  });

  const { data: blockedUsersData } = useQuery({
    queryKey: ['/api/user/blocked'],
    queryFn: () => fetch('/api/user/blocked', { credentials: 'include' }).then(r => r.json()),
  });

  const { data: userBadgesData } = useQuery<{ success: boolean; badges: Array<{ badgeKey: string; earnedAt: string }> }>({
    queryKey: ['/api/badges', userId],
    queryFn: async () => {
      const res = await fetch(`/api/badges/${userId}`, { credentials: 'include' });
      if (!res.ok) return { success: false, badges: [] };
      return res.json();
    },
    enabled: userId > 0,
  });

  const { data: proBadgesData } = useQuery<Array<{ id: number; badgeName: string; issuer: string; category: string; status?: string; badgeId?: number }>>({
    queryKey: ['/api/pro-badges/user', userId],
    queryFn: async () => {
      const res = await fetch(`/api/pro-badges/user/${userId}`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: userId > 0,
  });

  const { data: userStories = [] } = useQuery<Story[]>({
    queryKey: ['/api/stories', { userId }],
    queryFn: async () => {
      const res = await fetch(`/api/stories?userId=${userId}`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: userId > 0,
  });

  const {
    relationship,
    isMutual,
    followerCount,
    followingCount,
  } = useFollowStatus(userId);

  const blockedUsers = Array.isArray(blockedUsersData) ? blockedUsersData : [];
  const isUserBlocked = blockedUsers.some((u: any) => u.blockedUserId === userId);

  const earnedBadges = userBadgesData?.badges || [];
  const earnedKeys = new Set(earnedBadges.map((b: any) => b.badgeKey));

  const featuredDefs = useMemo(() => {
    return earnedBadges
      .slice(0, 6)
      .map((b: any) => getBadgeDefinition(b.badgeKey))
      .filter((d): d is BadgeDefinition => d !== undefined);
  }, [earnedBadges]);

  const activeStories = userStories.filter(story => {
    const now = new Date();
    return new Date(story.expiresAt) > now;
  });

  const gallery: string[] = user?.photoGallery || [];

  const openPhoto = useCallback((photo: string, index: number) => {
    setSelectedPhotoIndex(index);
    setSelectedPhoto(photo);
  }, []);

  const nextPhoto = useCallback(() => {
    if (gallery.length === 0) return;
    const nextIndex = (selectedPhotoIndex + 1) % gallery.length;
    setSelectedPhotoIndex(nextIndex);
    setSelectedPhoto(gallery[nextIndex]);
  }, [gallery, selectedPhotoIndex]);

  const prevPhoto = useCallback(() => {
    if (gallery.length === 0) return;
    const prevIndex = selectedPhotoIndex === 0 ? gallery.length - 1 : selectedPhotoIndex - 1;
    setSelectedPhotoIndex(prevIndex);
    setSelectedPhoto(gallery[prevIndex]);
  }, [gallery, selectedPhotoIndex]);

  useEffect(() => {
    if (!selectedPhoto) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') nextPhoto();
      else if (e.key === 'ArrowLeft') prevPhoto();
      else if (e.key === 'Escape') setSelectedPhoto(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedPhoto, nextPhoto, prevPhoto]);

  const handleBlock = async () => {
    try {
      setIsBlockingUser(true);
      const name = user?.displayName || user?.username || 'User';
      if (isUserBlocked) {
        await unblockUser(userId);
        toast({
          title: "User Unblocked",
          description: `${name} has been unblocked`,
        });
      } else {
        await blockUser(userId);
        toast({
          title: "User Blocked",
          description: `${name} has been blocked`,
        });
      }
      queryClient.invalidateQueries({ queryKey: ['/api/user/blocked'] });
      queryClient.invalidateQueries({ queryKey: ['/api/follow/status', userId] });
      setShowBlockDialog(false);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to update block status",
        variant: "destructive",
      });
    } finally {
      setIsBlockingUser(false);
    }
  };

  const handleReport = async () => {
    if (!reportReason.trim()) {
      toast({
        title: "Error",
        description: "Please provide a reason for reporting",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsReporting(true);
      await reportUser(userId, reportReason);
      toast({
        title: "Report Submitted",
        description: "Thank you for helping us keep our community safe",
      });
      setShowReportDialog(false);
      setReportReason("");
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to submit report",
        variant: "destructive",
      });
    } finally {
      setIsReporting(false);
    }
  };

  if (isLoading) {
    return (
      <div data-testid="public-profile-page" className="profile-page px-4 py-4 lg:px-8 max-w-[1400px] mx-auto overflow-x-hidden">
        <div className="vv-card p-6 animate-fade-in mx-4">
          <div className="space-y-6">
            <Skeleton className="w-28 h-28 rounded-full mx-auto" />
            <Skeleton className="h-6 w-32 mx-auto" />
            <div className="flex justify-center gap-8">
              <Skeleton className="h-12 w-16" />
              <Skeleton className="h-12 w-16" />
              <Skeleton className="h-12 w-16" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div data-testid="public-profile-page" className="profile-page animate-fade-in px-2 pt-16 pb-4 lg:px-6 max-w-[1400px] mx-auto overflow-x-hidden">
        <div className="px-4">
          <button
            onClick={() => window.history.back()}
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-4"
          >
            <ArrowLeft className="h-5 w-5" />
            <span className="text-sm font-medium">{t('common.back')}</span>
          </button>
          <div className="vv-glass vv-glass-v3 vv-glass-card p-6" data-glass="true">
            <div className="text-center py-12">
              <h3 className="text-lg font-medium text-foreground mb-2">{t('profile.userNotFound')}</h3>
              <p className="text-muted-foreground">
                {t('profile.userNotFoundDesc')}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const displayName = user.displayName || user.username;
  const isDatingMode = user.profileModes?.includes('Dating');
  const isBusinessMode = user.profileModes?.includes('Business');
  const canMessage = relationship === 'following' || isMutual;

  const aboutFields = [
    { label: t('profile.occupation'), value: user.occupation ? `${user.occupation}${user.company ? ` at ${user.company}` : ''}` : null },
    { label: t('profile.relationship'), value: isDatingMode ? user.relationshipStatus?.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : null },
    { label: t('profile.education'), value: user.education },
    { label: t('profile.musicTaste'), value: user.favoriteMusic },
    { label: t('profile.hereFor'), value: user.profileModes && user.profileModes.length > 0 ? user.profileModes.join(', ') : null },
    { label: t('profile.citiesVisited'), value: user.citiesTraveled?.join(', ') },
    { label: t('profile.likes'), value: user.funFact },
    { label: t('profile.dislikes'), value: user.dislikes },
  ].filter(f => f.value);

  return (
    <div data-testid="public-profile-page" className="profile-page animate-fade-in px-2 pt-16 pb-4 lg:px-6 max-w-[1400px] mx-auto overflow-x-hidden">

      <div className="px-4 mb-4">
        <button
          onClick={() => window.history.back()}
          className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
          <span className="text-sm font-medium">{t('common.back')}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 px-4">

        <div className="space-y-4">
          <div
            className="vv-glass vv-glass-v3 vv-glass-card vv-neon-bubble p-5"
            data-glass="true"
            data-golden="true"
          >
            <div className="flex items-start gap-4">
              <div className="vv-rgb-rim profile-avatar-ring w-20 h-20 flex-shrink-0">
                {user.profilePictureUrl ? (
                  <img src={user.profilePictureUrl} alt={displayName} className="profile-avatar-inner" />
                ) : (
                  <div className="profile-avatar-inner bg-gray-200 dark:bg-gray-700 flex items-center justify-center">
                    <span className="text-3xl font-bold text-gray-600 dark:text-gray-300 uppercase">
                      {displayName.charAt(0)}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <div className="min-w-0">
                    <h2 className="text-xl font-bold text-foreground flex items-center gap-2 truncate">
                      {displayName}
                      {user.age && <span className="opacity-70">, {user.age}</span>}
                    </h2>
                    {isDatingMode && user.relationshipStatus && (
                      <div className="flex items-center text-pink-600 dark:text-pink-300 text-sm mt-0.5">
                        <Heart className="h-3.5 w-3.5 mr-1 fill-current" />
                        {user.relationshipStatus.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
                      </div>
                    )}
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className="p-2 text-muted-foreground hover:text-foreground transition-colors flex-shrink-0">
                        <MoreHorizontal className="h-5 w-5" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="vv-glass border-white/10">
                      <DropdownMenuItem
                        onClick={() => setShowBlockDialog(true)}
                        className="cursor-pointer"
                      >
                        <Ban className="h-4 w-4 mr-2" />
                        {isUserBlocked ? t('profile.unblockUser') : t('profile.blockUser')}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => setShowReportDialog(true)}
                        className="text-destructive cursor-pointer"
                      >
                        <Flag className="h-4 w-4 mr-2" />
                        {t('profile.reportUser')}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                {user.city && (
                  <div className="flex items-center text-muted-foreground text-sm mt-2">
                    <MapPin className="h-3.5 w-3.5 mr-1 flex-shrink-0" />
                    <span className="truncate">{user.city}</span>
                  </div>
                )}

                {user.bio && (
                  <p className="text-gray-600 dark:text-gray-300 text-sm leading-relaxed mt-3 line-clamp-2">
                    {user.bio}
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-around text-center mt-4 pt-4 border-t border-border">
              <div
                onClick={() => setLocation(`/following?tab=people&subtab=followers`)}
                className="cursor-pointer hover:opacity-80 transition-opacity"
              >
                <p className="text-lg font-bold text-foreground">{user.followerCount ?? followerCount ?? 0}</p>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider hover:underline">{t('profile.followers')}</p>
              </div>
              <div
                onClick={() => setLocation(`/following?tab=people&subtab=following`)}
                className="cursor-pointer hover:opacity-80 transition-opacity"
              >
                <p className="text-lg font-bold text-foreground">{user.followingCount ?? followingCount ?? 0}</p>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider hover:underline">{t('profile.following')}</p>
              </div>
              <div>
                <p className="text-lg font-bold text-foreground">0</p>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{t('profile.venues')}</p>
              </div>
            </div>

            <div className="flex gap-2 mt-4">
              <FollowActionButton targetUserId={userId} size="sm" className="flex-1" />
              {canMessage && (
                <button
                  onClick={() => setLocation(`/chat/${userId}?returnTo=/profile`)}
                  className="vv-btn-outline flex-1 text-sm py-2 flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>{t('profile.message')}</span>
                </button>
              )}
              <button
                onClick={() => setShowGiftModal(true)}
                className="vv-btn-outline text-sm py-2 px-3 flex items-center justify-center gap-1.5"
                data-testid="user-profile-send-gift-btn"
              >
                <Gift className="h-4 w-4 text-pink-400" />
              </button>
            </div>
          </div>

          <div
            className="vv-glass vv-glass-v3 vv-glass-card p-5"
            data-glass="true"
          >
            <h3 className="font-semibold text-foreground text-sm mb-4">{t('profile.aboutMe')}</h3>
            <div className="space-y-2.5">
              {aboutFields.map((field, i) => (
                <div key={field.label} className="flex items-start gap-3 text-sm">
                  <span className="text-muted-foreground w-24 flex-shrink-0">{field.label}</span>
                  <span className="text-foreground">{field.value}</span>
                </div>
              ))}

              {aboutFields.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">{t('profile.noDetailsShared')}</p>
              )}
            </div>

            <div className="mt-4 pt-4 border-t border-border" data-testid="chips-viewed-user" data-user-id={user.id} data-chips-render-source="viewedUser">
              <ProfileChipsSections profile={user} />
            </div>
          </div>

          {proBadgesData && proBadgesData.length > 0 && (
            <div className="vv-glass vv-glass-v3 vv-glass-card p-5" data-glass="true">
              <div className="flex items-center gap-2 mb-4">
                <Briefcase className="h-5 w-5 text-blue-400" />
                <h3 className="font-semibold text-foreground">{t('profile.professionalBadges')}</h3>
                <Badge variant="secondary" className="text-[10px] px-2 py-0.5 bg-muted text-muted-foreground border-0">
                  {proBadgesData.length}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-2">
                {proBadgesData.map((badge: any) => {
                  const isVerified = badge.status === 'verified';
                  return (
                    <div
                      key={badge.id}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs border transition-colors ${
                        isVerified
                          ? 'bg-amber-500/10 border-amber-400/40 text-amber-300'
                          : 'bg-foreground/5 border-border text-foreground'
                      }`}
                      title={isVerified ? 'Verified by admin' : 'Imported badge'}
                    >
                      <Briefcase className="w-3 h-3" />
                      <span className="font-medium">{badge.badgeName || `Badge #${badge.badgeId || badge.id}`}</span>
                      {isVerified && <Check className="w-3 h-3 text-amber-400" />}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4">
          {earnedBadges.length > 0 && (
            <div
              className="vv-glass vv-glass-v3 vv-glass-card p-5"
              data-glass="true"
            >
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-foreground text-sm">{t('profile.badgeCase')}</h3>
                <span className="text-muted-foreground text-xs">{t('profile.earnedCount', { count: earnedBadges.length })}</span>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                {featuredDefs.map(def => {
                  const earned = earnedKeys.has(def.key);
                  const earnedData = earnedBadges.find((b: any) => b.badgeKey === def.key);
                  return (
                    <BadgePopover key={def.key} badge={def} earned={earned} earnedAt={earnedData?.earnedAt}>
                      <div>
                        <BadgeChip badge={def} earned={earned} earnedAt={earnedData?.earnedAt} />
                      </div>
                    </BadgePopover>
                  );
                })}
              </div>
              {earnedBadges.length > 6 && (
                <ScrollArea className="w-full mt-3">
                  <div className="flex gap-1.5 pb-2">
                    {earnedBadges.slice(6).map((earned: any) => {
                      const def = getBadgeDefinition(earned.badgeKey);
                      if (!def) return null;
                      return (
                        <BadgePopover key={earned.badgeKey} badge={def} earned={true} earnedAt={earned.earnedAt}>
                          <div className="shrink-0">
                            <BadgeChip badge={def} earned={true} earnedAt={earned.earnedAt} />
                          </div>
                        </BadgePopover>
                      );
                    })}
                  </div>
                  <ScrollBar orientation="horizontal" />
                </ScrollArea>
              )}
            </div>
          )}

          {activeStories.length > 0 && (
            <div
              className="vv-glass vv-glass-v3 vv-glass-card p-5"
              data-glass="true"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-foreground">{t('profile.tonightsLook')}</h3>
                  <Badge variant="secondary" className="text-[10px] px-2 py-0.5 bg-muted text-muted-foreground border-0">24h</Badge>
                </div>
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Clock className="h-3 w-3" /> {t('profile.activeCount', { count: activeStories.length })}
                </span>
              </div>
              <ScrollArea className="w-full">
                <div className="flex gap-3 pb-2">
                  {activeStories.map((story) => (
                    <div
                      key={story.id}
                      className="flex-shrink-0 w-20 h-28 rounded-xl overflow-hidden relative group"
                    >
                      <img
                        src={story.imageUrl}
                        alt="Story"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                      <div className="absolute bottom-1.5 left-1 right-1 text-center">
                        <span className="text-[9px] text-white/80 bg-black/40 px-1.5 py-0.5 rounded-full flex items-center justify-center gap-0.5">
                          <Clock className="h-2.5 w-2.5" /> {formatCountdown(new Date(story.expiresAt))}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
                <ScrollBar orientation="horizontal" />
              </ScrollArea>
            </div>
          )}

          <div
            className="vv-glass vv-glass-v3 vv-glass-card p-5"
            data-glass="true"
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-foreground text-sm flex items-center gap-1.5">
                <ImageIcon className="h-4 w-4" /> {t('profile.photos')}
              </h3>
              {gallery.length > 0 && (
                <span className="text-muted-foreground text-xs">{gallery.length} photo{gallery.length !== 1 ? 's' : ''}</span>
              )}
            </div>
            {gallery.length > 0 ? (
              <div className="grid grid-cols-3 gap-2">
                {gallery.map((photo, idx) => (
                  <div
                    key={photo}
                    className="aspect-square rounded-lg overflow-hidden bg-muted relative group cursor-pointer"
                    onClick={() => openPhoto(photo, idx)}
                    data-testid={`gallery-photo-${idx}`}
                  >
                    <img src={photo} alt="" className="w-full h-full object-cover transition-transform group-hover:scale-105" loading="lazy" />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <ImageIcon className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">{t('profile.noPhotos')}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <AlertDialog open={showBlockDialog} onOpenChange={setShowBlockDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isUserBlocked ? t('profile.unblockUser') : t('profile.blockUser')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isUserBlocked
                ? t('profile.confirmUnblock', { name: displayName })
                : t('profile.confirmBlock', { name: displayName })
              }
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleBlock}
              disabled={isBlockingUser}
              className={isUserBlocked ? '' : 'bg-red-600 hover:bg-red-700 text-white'}
            >
              {isBlockingUser ? t('common.loading') : (isUserBlocked ? t('profile.unblock') : t('profile.block'))}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showReportDialog} onOpenChange={setShowReportDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('profile.reportUser')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('profile.reportDescription', { name: displayName })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4">
            <Textarea
              placeholder={t('profile.reportPlaceholder')}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full"
            />
          </div>
          <p className="text-xs text-muted-foreground px-1 -mt-2">
            For urgent matters, email us at{' '}
            <a href="mailto:support@venuevue.social" className="text-cyan-400 hover:underline">support@venuevue.social</a>
          </p>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setReportReason("")}>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleReport}
              disabled={isReporting || !reportReason.trim()}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {isReporting ? t('profile.submitting') : t('profile.report')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={!!selectedPhoto} onOpenChange={() => setSelectedPhoto(null)}>
        <DialogContent
          className="max-w-3xl p-0 bg-black/95 border-0"
          data-testid="gallery-viewer"
        >
          <button
            onClick={() => setSelectedPhoto(null)}
            className="absolute top-4 right-4 z-10 w-10 h-10 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-colors"
          >
            <X className="h-6 w-6" />
          </button>
          {selectedPhoto && gallery.length > 0 && (
            <>
              <button
                onClick={prevPhoto}
                data-testid="gallery-prev"
                className="absolute left-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
                aria-label="Previous photo"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <img
                src={selectedPhoto}
                alt="Photo"
                className="w-full h-auto max-h-[85vh] object-contain"
              />
              <button
                onClick={nextPhoto}
                data-testid="gallery-next"
                className="absolute right-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
                aria-label="Next photo"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
              <div data-testid="gallery-photo-index" className="absolute bottom-4 right-4 z-10 bg-black/50 text-white text-sm px-3 py-1.5 rounded-full">
                {selectedPhotoIndex + 1} / {gallery.length}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ErrorBoundary>
        <GiftSendModal
          open={showGiftModal}
          onClose={() => setShowGiftModal(false)}
          receiverId={userId}
          receiverName={user?.displayName || user?.username || 'User'}
        />
      </ErrorBoundary>
    </div>
  );
}
