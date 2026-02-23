/* VenueVue Profile Page — Stack Summary:
   Router: wouter
   Styling: Tailwind CSS + shadcn/ui
   Data: TanStack Query + PostgreSQL via Drizzle ORM
   Files touched: client/src/pages/profile.tsx, client/src/index.css
*/

import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useTranslation } from 'react-i18next';
import { getCurrentUser, getVenue, toggleDatingMode, updateUserProfile, getStories } from "@/lib/api";
import { MapPin, Heart, Briefcase, Camera, Clock, ExternalLink, Users, Check, MessageCircle, MoreHorizontal, Plus, GraduationCap, PartyPopper, X, Shield, Film, Pencil, Gift, Sparkles } from "lucide-react";
import ProfileEditModal from "@/components/profile-edit-modal";
import StoryViewerOverlay, { StoryPeekPreview } from "@/components/story-viewer-overlay";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { CameraOverlay } from "@/features/camera/CameraOverlay";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import type { User as UserType, Story, UserMedia } from "@shared/schema";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Trash2 } from "lucide-react";
import { featureFlags, useFeatureFlag } from '@/lib/featureFlags';
import BadgeCase from '@/ui/BadgeCase/BadgeCase';
import { isVideoFile, validateMedia } from '@/lib/mediaUtils';
import { formatTimeAgo as i18nFormatTimeAgo, formatTimeRemaining as i18nFormatTimeRemaining } from '@/i18n/relativeTime';
import TooltipCoachmarks from "@/components/onboarding/TooltipCoachmarks";
import ProfileChipsSections from '@/components/profile/ProfileChipsSections';

interface EnrichedStory extends Story {
  username?: string;
  userProfilePicture?: string;
  mediaType: string;
}

function formatCountdown(expiryTime: Date): string {
  const diff = expiryTime.getTime() - Date.now();
  return i18nFormatTimeRemaining(diff);
}

function formatTimeAgo(date: Date): string {
  const diff = Date.now() - date.getTime();
  return i18nFormatTimeAgo(Math.max(0, diff));
}

function formatExpiryTime(checkInTime: Date): string {
  const expiryTime = new Date(checkInTime.getTime() + 2 * 60 * 60 * 1000);
  const diff = expiryTime.getTime() - Date.now();
  return i18nFormatTimeRemaining(diff);
}

const PROFILE_MODES = [
  { id: 'Dating', label: 'Dating', icon: Heart, color: 'dating' },
  { id: 'Business', label: 'Business', icon: Briefcase, color: 'business' },
  { id: 'Academic', label: 'Academic', icon: GraduationCap, color: 'academic' },
  { id: 'Social', label: 'Social', icon: PartyPopper, color: 'social' },
];

export default function Profile() {
  const { t } = useTranslation();
  const [_, setLocation] = useLocation();
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState<number>(0);
  const [galleryPhotos, setGalleryPhotos] = useState<string[]>([]);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchStartY, setTouchStartY] = useState<number | null>(null);
  const [showStoryViewer, setShowStoryViewer] = useState(false);
  const [storyViewerIndex, setStoryViewerIndex] = useState(0);
  const [peekStory, setPeekStory] = useState<EnrichedStory | null>(null);
  const [peekPosition, setPeekPosition] = useState({ x: 0, y: 0 });
  const [galleryTab, setGalleryTab] = useState("photos");
  const longPressTimer = useRef<NodeJS.Timeout | null>(null);
  const { user } = useAuth();
  const { toast } = useToast();
  const badgeCaseEnabled = useFeatureFlag('badgeCaseV1');
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('photo', file);
    try {
      const res = await fetch('/api/user/profile-picture', {
        method: 'POST',
        body: formData,
        credentials: 'include'
      });
      if (res.ok) {
        queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
        toast({ title: "Profile photo updated" });
      } else {
        toast({ title: "Upload failed", variant: "destructive" });
      }
    } catch {
      toast({ title: "Upload failed", variant: "destructive" });
    }
    if (avatarInputRef.current) avatarInputRef.current.value = '';
  };

  const handleRemoveAvatar = async () => {
    try {
      const res = await fetch('/api/user/profile-picture', {
        method: 'DELETE',
        credentials: 'include'
      });
      if (res.ok) {
        queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
        toast({ title: "Profile photo removed" });
      }
    } catch {
      toast({ title: "Failed to remove photo", variant: "destructive" });
    }
  };
  
  const { data: currentCheckIn } = useQuery({
    queryKey: ['/api/user/current'],
    queryFn: getCurrentUser,
  });
  
  const { data: currentVenue } = useQuery({
    queryKey: ['/api/venues', currentCheckIn?.venueId],
    queryFn: () => getVenue(currentCheckIn!.venueId),
    enabled: !!currentCheckIn?.venueId,
  });

  const { data: authData, isLoading: userLoading, refetch: refetchUser } = useQuery<{ success: boolean; user: UserType }>({
    queryKey: ['/api/auth/user'],
  });

  const userProfile = authData?.user;

  const { data: followCountsData } = useQuery<{ success: boolean; followers: number; following: number }>({
    queryKey: ['/api/follow/counts'],
    enabled: !!userProfile?.id,
  });
  const followCounts = followCountsData;

  const { data: userStories = [] } = useQuery<Story[]>({
    queryKey: ['/api/stories', { userId: userProfile?.id }],
    queryFn: () => getStories({ userId: userProfile?.id }),
    enabled: !!userProfile?.id,
  });

  const { data: userCosmetics = [] } = useQuery<{ id: number; skuId: number; qty: number; skuCode: string; skuName: string; skuType: string }[]>({
    queryKey: ['/api/users', userProfile?.id, 'cosmetics'],
    enabled: !!userProfile?.id,
  });
  const hasCosmetics = userCosmetics.length > 0;

  const datingModeMutation = useMutation({
    mutationFn: toggleDatingMode,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
      toast({
        title: data.user?.datingMode ? "Dating Mode Enabled" : "Dating Mode Disabled",
        description: data.user?.datingMode 
          ? "You can now see and be seen by other users in dating mode" 
          : "Dating mode has been turned off",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to toggle dating mode. Please try again.",
        variant: "destructive",
      });
    },
  });

  const profileModeMutation = useMutation({
    mutationFn: (profileModes: string[]) => updateUserProfile({ profileModes }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
      toast({
        title: "Error",
        description: "Failed to update profile mode. Please try again.",
        variant: "destructive",
      });
    },
  });

  const profileModes = userProfile?.profileModes || [];

  const toggleProfileMode = (modeId: string) => {
    const newModes = profileModes.includes(modeId)
      ? profileModes.filter(m => m !== modeId)
      : [...profileModes, modeId];
    profileModeMutation.mutate(newModes);
  };

  const handleEditSuccess = () => {
    setShowEditModal(false);
    refetchUser();
    queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
  };

  const [countdown, setCountdown] = useState<string>("");
  
  useEffect(() => {
    if (!currentCheckIn?.createdAt) return;
    const checkInTime = new Date(currentCheckIn.createdAt);
    const updateCountdown = () => setCountdown(formatExpiryTime(checkInTime));
    updateCountdown();
    const interval = setInterval(updateCountdown, 60000);
    return () => clearInterval(interval);
  }, [currentCheckIn?.createdAt]);

  const handleStoryLongPressStart = useCallback((story: EnrichedStory, e: React.MouseEvent | React.TouchEvent) => {
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    
    longPressTimer.current = setTimeout(() => {
      setPeekStory(story);
      setPeekPosition({ x: clientX, y: clientY });
    }, 280);
  }, []);

  const handleStoryLongPressEnd = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
    setPeekStory(null);
  }, []);

  const handleStoryClick = useCallback((index: number) => {
    if (!peekStory) {
      setStoryViewerIndex(index);
      setShowStoryViewer(true);
    }
  }, [peekStory]);

  const handlePhotoClick = useCallback((photo: string, allPhotos: string[]) => {
    const index = allPhotos.indexOf(photo);
    setSelectedPhotoIndex(index >= 0 ? index : 0);
    setGalleryPhotos(allPhotos);
    setSelectedPhoto(photo);
  }, []);

  const nextPhoto = useCallback(() => {
    if (galleryPhotos.length === 0) return;
    const nextIndex = (selectedPhotoIndex + 1) % galleryPhotos.length;
    setSelectedPhotoIndex(nextIndex);
    setSelectedPhoto(galleryPhotos[nextIndex]);
  }, [galleryPhotos, selectedPhotoIndex]);

  const prevPhoto = useCallback(() => {
    if (galleryPhotos.length === 0) return;
    const prevIndex = selectedPhotoIndex === 0 ? galleryPhotos.length - 1 : selectedPhotoIndex - 1;
    setSelectedPhotoIndex(prevIndex);
    setSelectedPhoto(galleryPhotos[prevIndex]);
  }, [galleryPhotos, selectedPhotoIndex]);

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStart(e.touches[0].clientX);
    setTouchStartY(e.touches[0].clientY);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStart === null || touchStartY === null) return;
    const dx = touchStart - e.changedTouches[0].clientX;
    const dy = touchStartY - e.changedTouches[0].clientY;
    if (Math.abs(dx) > Math.abs(dy) * 1.2 && Math.abs(dx) > 50) {
      if (dx > 0) nextPhoto();
      else prevPhoto();
    }
    setTouchStart(null);
    setTouchStartY(null);
  };

  useEffect(() => {
    if (!selectedPhoto) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') prevPhoto();
      if (e.key === 'ArrowRight') nextPhoto();
      if (e.key === 'Escape') setSelectedPhoto(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedPhoto, nextPhoto, prevPhoto]);

  const enrichedStories: EnrichedStory[] = userStories.filter(story => {
    const now = new Date();
    return new Date(story.expiresAt) > now;
  }).map(story => ({
    ...story,
    username: userProfile?.username,
    userProfilePicture: userProfile?.profilePictureUrl || undefined
  }));

  const activeUserStory = userStories.find(story => {
    const now = new Date();
    return new Date(story.expiresAt) > now;
  });
  const hasActiveStory = !!activeUserStory;

  if (userLoading) {
    return (
      <div className="profile-page px-4 py-4 lg:px-8 max-w-[1400px] mx-auto overflow-x-hidden">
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

  return (
    <div className="profile-page animate-fade-in px-2 pt-16 pb-4 lg:px-6 max-w-[1400px] mx-auto overflow-x-hidden">
      
      {/* (1) CurrentlyAtBannerCard */}
      {currentCheckIn && currentVenue && (
        <div 
          data-testid="profile-currently-at"
          className="vv-card vv-card-glow mx-4 mb-4 px-5 py-3.5 flex items-center justify-between"
          style={{
            background: 'linear-gradient(135deg, rgba(236, 72, 153, 0.75) 0%, rgba(249, 115, 22, 0.75) 100%)',
            borderRadius: '9999px',
          }}
        >
          <div className="flex items-center gap-3 text-white text-sm min-w-0">
            <MapPin className="h-4 w-4 flex-shrink-0" />
            <div className="min-w-0">
              <span className="font-medium">{t('profile.currentlyAt')} </span>
              <strong className="truncate">{currentVenue.name}</strong>
            </div>
            <span className="opacity-60 hidden sm:inline">•</span>
            <span className="opacity-80 text-xs hidden sm:inline">Checked in {currentCheckIn.createdAt ? formatTimeAgo(new Date(currentCheckIn.createdAt)) : ""}</span>
            <span className="opacity-60 hidden sm:inline">•</span>
            <span className="opacity-80 text-xs hidden sm:inline">{countdown}</span>
          </div>
          <button 
            onClick={() => setLocation(`/venue/${currentVenue.id}`)}
            className="flex items-center gap-1.5 text-white font-medium text-sm hover:underline flex-shrink-0 bg-white/15 hover:bg-white/25 px-3 py-1.5 rounded-full transition-colors"
          >
            {t('profile.view')} <ExternalLink className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Desktop 2-column grid / Mobile 1-column */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 px-4">
        
        {/* LEFT COLUMN: Identity Card */}
        <div className="space-y-4">
          {/* (2) ProfileIdentityCard */}
          <div 
            data-testid="profile-identity"
            className="vv-glass vv-glass-v3 vv-glass-card vv-neon-bubble p-5"
            data-glass="true"
            data-golden="true"
          >
            <div className="flex items-start gap-4">
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="hidden"
              />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className={`vv-rgb-rim profile-avatar-ring ${hasActiveStory ? 'has-story' : ''} ${hasCosmetics ? 'ring-2 ring-purple-400/60' : ''} w-20 h-20 flex-shrink-0 relative group cursor-pointer`}>
                    {userProfile?.profilePictureUrl ? (
                      <img src={userProfile.profilePictureUrl} alt={userProfile.username} className="profile-avatar-inner" />
                    ) : (
                      <div className="profile-avatar-inner bg-gray-200 dark:bg-gray-700 flex items-center justify-center">
                        <span className="text-3xl font-bold text-gray-600 dark:text-gray-300 uppercase">
                          {(userProfile?.username || 'U').charAt(0)}
                        </span>
                      </div>
                    )}
                    <div className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Camera className="h-5 w-5 text-white" />
                    </div>
                    {hasCosmetics && (
                      <div className="absolute -bottom-1 -right-1 z-10 flex items-center justify-center w-5 h-5 rounded-full bg-purple-500/90 border border-purple-300/50">
                        <Sparkles className="h-3 w-3 text-white" />
                      </div>
                    )}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuItem onClick={() => avatarInputRef.current?.click()}>
                    <Camera className="h-4 w-4 mr-2" />
                    Change Photo
                  </DropdownMenuItem>
                  {userProfile?.profilePictureUrl && (
                    <DropdownMenuItem onClick={handleRemoveAvatar} className="text-red-400 focus:text-red-300 focus:bg-red-900/20">
                      <Trash2 className="h-4 w-4 mr-2" />
                      Remove Photo
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <div className="min-w-0">
                    <h2 className="text-xl font-bold text-foreground flex items-center gap-2 truncate">
                      {userProfile?.username || 'User'}
                      {userProfile?.age && <span className="opacity-70">, {userProfile.age}</span>}
                      <Check className="h-4 w-4 text-cyan-600 dark:text-cyan-400 flex-shrink-0" />
                    </h2>
                    {userProfile?.relationshipStatus && (
                      <div className="flex items-center text-pink-600 dark:text-pink-300 text-sm mt-0.5">
                        <Heart className="h-3.5 w-3.5 mr-1 fill-current" /> {userProfile.relationshipStatus}
                      </div>
                    )}
                  </div>
                </div>
                
                {userProfile?.city && (
                  <div className="flex items-center text-muted-foreground text-sm mt-2">
                    <MapPin className="h-3.5 w-3.5 mr-1 flex-shrink-0" /> 
                    <span className="truncate">{userProfile.city}</span>
                  </div>
                )}
                
                {userProfile?.bio && (
                  <p className="text-gray-600 dark:text-gray-300 text-sm leading-relaxed mt-3 line-clamp-2">
                    {userProfile.bio}
                  </p>
                )}
              </div>
            </div>
            
            {hasCosmetics && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                {userCosmetics.map((item) => (
                  <span
                    key={item.id}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-purple-500/15 text-purple-400 border border-purple-400/30"
                  >
                    <Sparkles className="h-2.5 w-2.5" />
                    {item.skuName || item.skuCode}
                  </span>
                ))}
              </div>
            )}

            {/* Profile Metrics Row */}
            <div className="flex justify-around text-center mt-4 pt-4 border-t border-border">
              <div
                data-testid="profile-metrics-followers"
                onClick={() => setLocation('/following?tab=people&subtab=followers')}
                className="cursor-pointer hover:opacity-80 transition-opacity"
              >
                <p className="text-lg font-bold text-foreground">{followCounts?.followers ?? 0}</p>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider hover:underline">{t('profile.followers')}</p>
              </div>
              <div
                data-testid="profile-metrics-following"
                onClick={() => setLocation('/following?tab=people&subtab=following')}
                className="cursor-pointer hover:opacity-80 transition-opacity"
              >
                <p className="text-lg font-bold text-foreground">{followCounts?.following ?? 0}</p>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider hover:underline">{t('profile.following')}</p>
              </div>
              <div data-testid="profile-metrics-venues">
                <p className="text-lg font-bold text-foreground">0</p>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{t('profile.venues')}</p>
              </div>
            </div>
            
            {/* CTA row */}
            <div className="flex gap-2 mt-4">
              <button 
                onClick={() => setShowEditModal(true)} 
                className="vv-btn-outline flex-1 text-sm py-2"
              >
                {t('profile.edit')}
              </button>
              <button 
                onClick={() => setLocation('/settings')}
                className="vv-btn-outline flex-1 text-sm py-2"
              >
                {t('profile.customize')}
              </button>
              <button 
                onClick={() => setLocation('/gift-box')}
                className="vv-btn-outline flex-1 text-sm py-2"
              >
                <Gift className="h-4 w-4" />
              </button>
              <button 
                onClick={() => setLocation('/inbox')}
                className="vv-btn-outline flex-1 text-sm py-2"
              >
                <MessageCircle className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* (6) AboutMeCard - LEFT COLUMN on desktop */}
          <AboutMeCard userProfile={userProfile} profileModes={profileModes} />
          <ProfessionalBadgesCard userId={userProfile?.id || 0} />
        </div>

        {/* RIGHT COLUMN: Modes, Tonight's Look, Gallery */}
        <div className="space-y-4">
          {/* (3) ModeToggleCard / BadgeCase */}
          <div 
            data-testid={badgeCaseEnabled ? "badge-case-card" : "profile-mode-toggle"}
            className="vv-glass vv-glass-v3 vv-glass-card p-4"
            data-glass="true"
          >
            {badgeCaseEnabled ? (
              <>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-foreground text-sm">{t('profile.badgeCase')}</h3>
                  <span className="text-muted-foreground text-xs">{t('profile.collection')}</span>
                </div>
                <BadgeCase />
              </>
            ) : (
              <>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-foreground text-sm">{t('profile.modeToggle')}</h3>
                  <span className="text-muted-foreground text-xs">{t('profile.bubble')}</span>
                </div>
                <div className="flex gap-2 justify-center flex-wrap">
                  {PROFILE_MODES.map((mode) => {
                    const Icon = mode.icon;
                    const isActive = profileModes.includes(mode.id);
                    return (
                      <button
                        key={mode.id}
                        onClick={() => toggleProfileMode(mode.id)}
                        disabled={profileModeMutation.isPending}
                        aria-pressed={isActive}
                        className={`vv-glass-v3 vv-glass-pill profile-mode-chip ${isActive ? 'active vv-neon-active' : ''}`}
                        data-mode={mode.id.toLowerCase()}
                      >
                        <Icon className="h-4 w-4" />
                        <span className="hidden sm:inline">{mode.label}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* (4) TonightsLookCard */}
          <TonightsLookCard 
            enrichedStories={enrichedStories}
            currentCheckIn={currentCheckIn}
            handleStoryLongPressStart={handleStoryLongPressStart}
            handleStoryLongPressEnd={handleStoryLongPressEnd}
            handleStoryClick={handleStoryClick}
            toast={toast}
          />

          {/* (5) PhotoGalleryCard */}
          <PhotoGalleryCard 
            userProfile={userProfile}
            galleryTab={galleryTab}
            setGalleryTab={setGalleryTab}
            setSelectedPhoto={setSelectedPhoto}
            onPhotoClick={handlePhotoClick}
            toast={toast}
          />
          
          {/* (6) LikedVenuesCard */}
          <LikedVenuesCard />
        </div>
      </div>

      {/* Photo lightbox dialog with swipe/keyboard navigation */}
      <Dialog open={!!selectedPhoto} onOpenChange={() => setSelectedPhoto(null)}>
        <DialogContent 
          className="max-w-3xl p-0 bg-black/95 border-0"
          data-testid="gallery-viewer"
          style={{ touchAction: 'pan-y' }}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <button 
            onClick={() => setSelectedPhoto(null)} 
            className="absolute top-4 right-4 z-10 w-10 h-10 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-colors"
          >
            <X className="h-6 w-6" />
          </button>
          
          {selectedPhoto && galleryPhotos.length > 0 && (
            <>
              {/* Left chevron navigation */}
              <button
                onClick={prevPhoto}
                data-testid="gallery-prev"
                className="absolute left-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors group"
                aria-label="Previous photo"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>

              {/* Photo */}
              <img 
                src={selectedPhoto} 
                alt="Photo" 
                className="w-full h-auto max-h-[85vh] object-contain" 
              />

              {/* Right chevron navigation */}
              <button
                onClick={nextPhoto}
                data-testid="gallery-next"
                className="absolute right-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors group"
                aria-label="Next photo"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>

              {/* Photo counter */}
              <div data-testid="gallery-photo-index" className="absolute bottom-4 right-4 z-10 bg-black/50 text-white text-sm px-3 py-1.5 rounded-full">
                {selectedPhotoIndex + 1} / {galleryPhotos.length}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ProfileEditModal 
        show={showEditModal} 
        onClose={() => setShowEditModal(false)} 
        currentUser={userProfile || null} 
        currentCheckIn={currentCheckIn} 
        onSuccess={handleEditSuccess} 
      />

      {showStoryViewer && enrichedStories.length > 0 && (
        <ErrorBoundary>
          <StoryViewerOverlay
            stories={enrichedStories}
            initialIndex={storyViewerIndex}
            currentUser={userProfile}
            onClose={() => setShowStoryViewer(false)}
          />
        </ErrorBoundary>
      )}

      {peekStory && (
        <StoryPeekPreview story={peekStory} position={peekPosition} />
      )}
      <TooltipCoachmarks tabKey="profile" />
    </div>
  );
}

function TonightsLookCard({ 
  enrichedStories, 
  currentCheckIn, 
  handleStoryLongPressStart, 
  handleStoryLongPressEnd, 
  handleStoryClick,
  toast 
}: {
  enrichedStories: EnrichedStory[];
  currentCheckIn: any;
  handleStoryLongPressStart: (story: EnrichedStory, e: React.MouseEvent | React.TouchEvent) => void;
  handleStoryLongPressEnd: () => void;
  handleStoryClick: (index: number) => void;
  toast: any;
}) {
  const { t } = useTranslation();
  const [showCameraOverlay, setShowCameraOverlay] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [deleteStoryId, setDeleteStoryId] = useState<number | null>(null);
  const { data: storySlots } = useQuery<{ maxSlots: number; usedSlots: number; baseSlots: number }>({
    queryKey: ['/api/stories/slots'],
  });
  const maxStories = storySlots?.maxSlots ?? 5;

  const deleteStoryMutation = useMutation({
    mutationFn: async (storyId: number) => {
      const res = await apiRequest('DELETE', `/api/stories/${storyId}`);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Story deleted", description: "Your story has been removed" });
      queryClient.invalidateQueries({ queryKey: ['/api/stories'] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });
  
  const handleStoryCreated = () => {
    toast({ title: t('profile.storyUploaded'), description: t('profile.storyUploadedDesc') });
  };
  
  return (
    <>
      <CameraOverlay 
        isOpen={showCameraOverlay} 
        onClose={() => setShowCameraOverlay(false)}
        onStoryCreated={handleStoryCreated}
      />
      <div 
        data-testid="profile-tonights-look"
        className="vv-glass vv-glass-v3 vv-card vv-card-glow p-4"
        data-glass="true"
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-foreground">{t('profile.tonightsLook')}</h3>
            <Badge variant="secondary" className="text-[10px] px-2 py-0.5 bg-muted text-muted-foreground border-0">24h</Badge>
            <span className="text-[10px] text-white/50">{enrichedStories.length}/{maxStories}</span>
          </div>
          <div className="flex items-center gap-2">
            {enrichedStories.length > 0 && (
              <button
                onClick={() => setEditMode(!editMode)}
                className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1 transition-colors"
                data-testid="stories-edit-toggle"
              >
                {editMode ? (
                  <><Check className="h-3 w-3" /> Done</>
                ) : (
                  <><Pencil className="h-3 w-3" /> Edit</>
                )}
              </button>
            )}
            {!editMode && (
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Clock className="h-3 w-3" /> {t('profile.longPressPreview')}
              </span>
            )}
          </div>
        </div>
        
        <div className="flex gap-3 pb-2">
          {enrichedStories.length < maxStories && (
            <button
              onClick={() => setShowCameraOverlay(true)}
              data-testid="camera-overlay-trigger"
              className="flex-shrink-0 w-20 h-28 rounded-xl border-2 border-dashed border-cyan-500/40 hover:border-cyan-500/70 flex flex-col items-center justify-center gap-1 transition-all hover:bg-cyan-500/5"
            >
              <Plus className="h-5 w-5 text-cyan-400" />
              <span className="text-[10px] text-cyan-300">{t('common.upload')}</span>
            </button>
          )}
          
          <ScrollArea className="flex-1 min-w-0">
            <div className="flex gap-3 pb-2">
              {enrichedStories.map((story, index) => (
                <div key={story.id} className="relative flex-shrink-0">
                  {editMode && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteStoryId(story.id);
                      }}
                      className="absolute -top-1.5 -right-1.5 z-10 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center shadow-lg hover:bg-red-600 transition-colors"
                      data-testid={`story-delete-badge-${story.id}`}
                    >
                      <X className="h-3 w-3 text-white" />
                    </button>
                  )}
                  <button
                    className={`w-20 h-28 rounded-xl overflow-hidden relative group story-tile ${editMode ? 'ring-1 ring-red-500/30' : ''}`}
                    onMouseDown={(e) => !editMode && handleStoryLongPressStart(story, e)}
                    onMouseUp={() => !editMode && handleStoryLongPressEnd()}
                    onMouseLeave={() => !editMode && handleStoryLongPressEnd()}
                    onTouchStart={(e) => !editMode && handleStoryLongPressStart(story, e)}
                    onTouchEnd={() => !editMode && handleStoryLongPressEnd()}
                    onClick={() => !editMode && handleStoryClick(index)}
                  >
                  {story.mediaType === 'video' || story.imageUrl?.match(/\.(mp4|webm|mov)$/i) ? (
                    <video
                      src={story.imageUrl}
                      className="w-full h-full object-cover"
                      muted
                      playsInline
                      preload="metadata"
                      onLoadedData={(e) => {
                        const vid = e.currentTarget;
                        vid.currentTime = 0.5;
                      }}
                    />
                  ) : (
                    <img 
                      src={story.imageUrl} 
                      alt="Story" 
                      className="w-full h-full object-cover transition-transform group-hover:scale-105"
                      onError={(e) => {
                        const target = e.currentTarget;
                        target.onerror = null;
                        target.src = `https://api.dicebear.com/7.x/shapes/svg?seed=story${story.id}`;
                      }}
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                  {story.mediaType === 'video' && (
                    <div className="absolute top-1 right-1">
                      <Film className="h-3 w-3 text-white/80" />
                    </div>
                  )}
                  <div className="absolute bottom-1.5 left-1 right-1 text-center">
                    <span className="text-[9px] text-white/80 bg-black/40 px-1.5 py-0.5 rounded-full flex items-center justify-center gap-0.5">
                      <Clock className="h-2.5 w-2.5" /> {formatCountdown(new Date(story.expiresAt))}
                    </span>
                  </div>
                </button>
                </div>
              ))}
              
              {enrichedStories.length === 0 && (
                <div className="flex-shrink-0 w-20 h-28 rounded-xl bg-muted flex items-center justify-center">
                  <p className="text-[10px] text-muted-foreground text-center px-1">{t('profile.noStories')}</p>
                </div>
              )}
            </div>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        </div>
      </div>

      <AlertDialog open={deleteStoryId !== null} onOpenChange={(open) => !open && setDeleteStoryId(null)}>
        <AlertDialogContent className="vv-glass-v3">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Story</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this story? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteStoryId !== null) {
                  deleteStoryMutation.mutate(deleteStoryId);
                  setDeleteStoryId(null);
                }
              }}
              className="bg-red-500 hover:bg-red-600 text-white"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function PhotoGalleryCard({ 
  userProfile, 
  galleryTab, 
  setGalleryTab, 
  setSelectedPhoto,
  onPhotoClick,
  toast 
}: {
  userProfile: UserType | undefined;
  galleryTab: string;
  setGalleryTab: (tab: string) => void;
  setSelectedPhoto: (photo: string | null) => void;
  onPhotoClick: (photo: string, allPhotos: string[]) => void;
  toast: any;
}) {
  const { t } = useTranslation();
  const galleryUploadRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [deleteMediaId, setDeleteMediaId] = useState<number | null>(null);
  const [optimisticallyDeleted, setOptimisticallyDeleted] = useState<number[]>([]);
  const [editMode, setEditMode] = useState(false);
  
  const { data: userMediaData } = useQuery<{ success: boolean; media: UserMedia[] }>({
    queryKey: ['/api/users/me/media'],
  });
  
  const userMediaList = userMediaData?.media || [];
  
  const deleteMutation = useMutation({
    mutationFn: async (mediaId: number) => {
      const res = await fetch(`/api/users/me/media/${mediaId}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      if (!res.ok) throw new Error('Failed to delete media');
      return res.json();
    },
    onMutate: (mediaId: number) => {
      setOptimisticallyDeleted(prev => [...prev, mediaId]);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/users/me/media'] });
      queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
      toast({ title: t('profile.photoDeleted'), description: t('profile.photoDeletedDesc') });
    },
    onError: (_, mediaId) => {
      setOptimisticallyDeleted(prev => prev.filter(id => id !== mediaId));
      toast({ title: t('profile.deleteFailed'), description: t('profile.deleteFailedDesc'), variant: "destructive" });
    },
    onSettled: () => {
      setDeleteMediaId(null);
    }
  });
  
  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    
    if (featureFlags.enableMediaStackV1) {
      for (const file of Array.from(files)) {
        if (isVideoFile(file)) {
          const result = await validateMedia(file, 'profile');
          if (!result.valid) {
            toast({ title: t('profile.invalidVideo'), description: result.error || t('profile.invalidVideo'), variant: "destructive" });
            if (galleryUploadRef.current) galleryUploadRef.current.value = '';
            return;
          }
        }
      }
    }
    
    const formData = new FormData();
    Array.from(files).forEach(file => {
      formData.append('photos', file);
    });
    
    try {
      const res = await fetch('/api/users/me/media', {
        method: 'POST',
        body: formData,
        credentials: 'include'
      });
      if (res.ok) {
        queryClient.invalidateQueries({ queryKey: ['/api/users/me/media'] });
        queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
        toast({ title: featureFlags.enableMediaStackV1 ? t('profile.mediaUploaded') : t('profile.photosUploaded'), description: t('profile.galleryUpdated') });
      } else {
        toast({ title: t('profile.uploadFailed'), description: t('profile.uploadFailedDesc'), variant: "destructive" });
      }
    } catch (error) {
      toast({ title: t('profile.uploadFailed'), description: t('profile.uploadFailedDesc'), variant: "destructive" });
    }
    if (galleryUploadRef.current) galleryUploadRef.current.value = '';
    if (cameraRef.current) cameraRef.current.value = '';
  };
  
  const handleConfirmDelete = () => {
    if (deleteMediaId !== null) {
      deleteMutation.mutate(deleteMediaId);
    }
  };
  
  const MAX_GALLERY_PHOTOS = 12;
  const legacyPhotos = userProfile?.photoGallery || [];
  const visibleMedia = userMediaList.filter(m => !optimisticallyDeleted.includes(m.id));
  const totalPhotos = visibleMedia.length + legacyPhotos.filter((_, i) => i < Math.max(0, 5 - visibleMedia.length)).length;
  
  return (
    <div 
      data-testid="user-gallery-card"
      className="vv-glass vv-glass-v3 vv-glass-card p-4"
      data-glass="true"
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-white">{featureFlags.enableMediaStackV1 ? t('profile.mediaGallery') : t('profile.photoGallery')}</h3>
          <Badge variant="secondary" className="text-[10px] px-2 py-0.5 bg-white/10 text-white/60 border-0">{t('profile.gallery')}</Badge>
          <span className="text-[10px] text-white/40 ml-1">{totalPhotos}/{MAX_GALLERY_PHOTOS}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setEditMode(!editMode)}
            className="text-xs text-cyan-400 hover:text-cyan-300 transition-colors flex items-center gap-1"
          >
            {editMode ? <Check className="h-3 w-3" /> : <Pencil className="h-3 w-3" />}
            {editMode ? t('common.done', { defaultValue: 'Done' }) : t('common.edit', { defaultValue: 'Edit' })}
          </button>
          {totalPhotos < MAX_GALLERY_PHOTOS && (
            <button 
              onClick={() => galleryUploadRef.current?.click()}
              className="text-xs text-cyan-400 hover:text-cyan-300 transition-colors flex items-center gap-1"
            >
              <Plus className="h-3 w-3" /> {t('common.upload')}
            </button>
          )}
        </div>
      </div>
      
      <Tabs value={galleryTab} onValueChange={setGalleryTab} className="w-full">
        <TabsList className="grid grid-cols-3 mb-4 bg-white/5 p-1 rounded-lg">
          <TabsTrigger value="photos" className="text-xs data-[state=active]:bg-cyan-500/20 data-[state=active]:text-cyan-300 rounded">{t('profile.photos')}</TabsTrigger>
          <TabsTrigger value="tagged" className="text-xs data-[state=active]:bg-cyan-500/20 data-[state=active]:text-cyan-300 rounded">{t('profile.tagged')}</TabsTrigger>
          <TabsTrigger value="favorites" className="text-xs data-[state=active]:bg-cyan-500/20 data-[state=active]:text-cyan-300 rounded">{t('profile.favorites')}</TabsTrigger>
        </TabsList>
        
        <TabsContent value="photos">
          <div className="grid grid-cols-3 gap-2">
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleGalleryUpload}
              className="hidden"
            />
            {visibleMedia.length === 0 && (
              <button
                onClick={() => galleryUploadRef.current?.click()}
                className="aspect-square rounded-lg border-2 border-dashed border-white/20 hover:border-cyan-500/50 flex flex-col items-center justify-center gap-1 transition-all hover:bg-cyan-500/5"
              >
                <Camera className="h-5 w-5 text-gray-400" />
                <span className="text-[10px] text-gray-400">Add</span>
              </button>
            )}
            
            {visibleMedia.slice(0, MAX_GALLERY_PHOTOS).map((media) => (
              <div 
                key={media.id}
                data-testid={`user-media-tile-${media.id}`}
                className="aspect-square rounded-lg overflow-hidden relative group"
              >
                <button 
                  className="w-full h-full"
                  onClick={() => onPhotoClick(media.url, visibleMedia.map(m => m.url))}
                >
                  {(media.type === 'video' || media.url?.match(/\.(mp4|webm|mov)$/i)) ? (
                    <>
                      <video 
                        src={media.url} 
                        className="w-full h-full object-cover"
                        muted
                        playsInline
                      />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-8 h-8 rounded-full bg-black/50 flex items-center justify-center">
                          <div className="w-0 h-0 border-t-[6px] border-t-transparent border-l-[10px] border-l-white border-b-[6px] border-b-transparent ml-1" />
                        </div>
                      </div>
                    </>
                  ) : (
                    <img 
                      src={media.url} 
                      alt={`Photo ${media.id}`} 
                      className="w-full h-full object-cover transition-transform group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />
                </button>
                
                <div className="absolute top-1 right-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className="w-7 h-7 rounded-full bg-black/60 hover:bg-black/80 flex items-center justify-center text-white transition-colors">
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {media.type !== 'video' && !media.url?.match(/\.(mp4|webm|mov)$/i) && (
                        <DropdownMenuItem
                          onClick={async () => {
                            try {
                              const res = await apiRequest('PUT', '/api/user/profile', { profilePictureUrl: media.url });
                              if (res.ok) {
                                queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
                                toast({ title: "Profile photo updated" });
                              }
                            } catch {
                              toast({ title: "Failed to set profile photo", variant: "destructive" });
                            }
                          }}
                        >
                          <Camera className="h-4 w-4 mr-2" />
                          Set as Profile Photo
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem 
                        data-testid={`user-media-delete-${media.id}`}
                        onClick={() => setDeleteMediaId(media.id)}
                        className="text-red-400 focus:text-red-300 focus:bg-red-900/20"
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        {t('common.delete')}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                
                {editMode && (
                  <button
                    onClick={(e) => { e.stopPropagation(); setDeleteMediaId(media.id); }}
                    className="absolute top-1 right-1 w-6 h-6 rounded-full bg-red-500/80 flex items-center justify-center text-white z-10 hover:bg-red-600 transition-colors"
                    aria-label="Delete media"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
            
            {editMode && totalPhotos < MAX_GALLERY_PHOTOS && (
              <button
                onClick={() => galleryUploadRef.current?.click()}
                className="aspect-square rounded-lg border-2 border-dashed border-white/20 hover:border-cyan-500/50 flex flex-col items-center justify-center gap-1 transition-all hover:bg-cyan-500/5"
              >
                <Plus className="h-5 w-5 text-gray-400" />
                <span className="text-[10px] text-gray-400">Add</span>
              </button>
            )}
            
            {legacyPhotos.filter((_, i) => i < Math.max(0, 5 - visibleMedia.length)).map((photo, index) => (
              <button 
                key={photo} 
                className="aspect-square rounded-lg overflow-hidden relative group"
                onClick={() => onPhotoClick(photo, [...visibleMedia.map(m => m.url), ...legacyPhotos])}
              >
                <img 
                  src={photo} 
                  alt={`Photo ${index + 1}`} 
                  className="w-full h-full object-cover transition-transform group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />
              </button>
            ))}
            
            <input
              ref={galleryUploadRef}
              type="file"
              accept={featureFlags.enableMediaStackV1 ? "image/*,video/mp4,video/webm,video/quicktime" : "image/*"}
              multiple
              onChange={handleGalleryUpload}
              className="hidden"
              data-testid="gallery-upload-input"
            />
          </div>
        </TabsContent>
        
        <TabsContent value="tagged">
          <div className="text-center py-8 text-gray-500 text-sm">
            {t('profile.noTaggedPhotos')}
          </div>
        </TabsContent>
        
        <TabsContent value="favorites">
          <div className="text-center py-8 text-gray-500 text-sm">
            {t('profile.noFavorites')}
          </div>
        </TabsContent>
      </Tabs>
      
      <AlertDialog open={deleteMediaId !== null} onOpenChange={(open) => !open && setDeleteMediaId(null)}>
        <AlertDialogContent data-testid="user-media-confirm-delete">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">{t('profile.deletePhoto')}</AlertDialogTitle>
            <AlertDialogDescription className="text-gray-400">
              {t('profile.deletePhotoConfirm')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-white/10 text-white border-white/10 hover:bg-white/20">{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleConfirmDelete}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function AboutMeCard({ 
  userProfile, 
  profileModes 
}: { 
  userProfile: UserType | undefined; 
  profileModes: string[];
}) {
  const { t } = useTranslation();
  const fields = [
    { label: t('profile.occupation'), value: userProfile?.occupation },
    { label: t('profile.relationship'), value: userProfile?.relationshipStatus },
    { label: t('profile.musicTaste'), value: userProfile?.favoriteMusic },
    { label: t('profile.hereFor'), value: profileModes.length > 0 ? profileModes.join(', ') : null },
    { label: t('profile.citiesVisited'), value: userProfile?.citiesTraveled?.join(', ') },
    { label: t('profile.likes'), value: userProfile?.funFact },
    { label: t('profile.dislikes'), value: userProfile?.dislikes },
  ].filter(f => f.value);
  
  return (
    <div 
      data-testid="profile-about-me"
      className="vv-glass vv-card vv-card-glow p-4"
    >
      <h3 className="font-semibold text-white mb-4">{t('profile.aboutMe')}</h3>
      
      <div className="space-y-2.5">
        {fields.map((field, i) => (
          <div key={field.label} className="flex items-start gap-3 text-sm">
            <span className="text-gray-400 w-24 flex-shrink-0">{field.label}</span>
            <span className="text-cyan-300">{field.value}</span>
          </div>
        ))}
      </div>
      
      <div className="mt-4 pt-4 border-t border-white/10">
        <ProfileChipsSections profile={userProfile} isSelfView={true} />
      </div>
    </div>
  );
}

function ProfessionalBadgesCard({ userId }: { userId: number }) {
  const { t } = useTranslation();
  const proBadgesEnabled = useFeatureFlag('professionalBadgesV1');
  const { toast } = useToast();

  const { data: myProBadges, isLoading } = useQuery<any[]>({
    queryKey: ['/api/pro-badges/mine'],
    enabled: proBadgesEnabled,
  });

  const { data: badgeCatalog } = useQuery<any[]>({
    queryKey: ['/api/pro-badges/catalog'],
    enabled: proBadgesEnabled,
  });

  const deleteMutation = useMutation({
    mutationFn: async (badgeId: number) => {
      const res = await apiRequest('DELETE', `/api/pro-badges/${badgeId}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/pro-badges/mine'] });
      toast({ title: t('profile.badgeRemoved') });
    },
    onError: () => {
      toast({ title: t('common.error'), description: t('profile.badgeRemoveFailed'), variant: "destructive" });
    },
  });

  if (!proBadgesEnabled) return null;

  const getCatalogEntry = (badgeId: number) => badgeCatalog?.find((b: any) => b.id === badgeId);

  return (
    <div data-testid="profile-professional-badges" className="vv-glass vv-card vv-card-glow p-4">
      <div className="flex items-center gap-2 mb-4">
        <Briefcase className="h-5 w-5 text-blue-400" />
        <h3 className="font-semibold text-foreground">{t('profile.professionalBadges')}</h3>
        {myProBadges && myProBadges.length > 0 && (
          <Badge variant="secondary" className="text-[10px] px-2 py-0.5 bg-muted text-muted-foreground border-0">
            {myProBadges.length}
          </Badge>
        )}
      </div>

      {isLoading ? (
        <div className="flex gap-2">
          {[1,2,3].map(i => <div key={i} className="h-8 w-20 rounded-full bg-foreground/5 animate-pulse" />)}
        </div>
      ) : !myProBadges || myProBadges.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-4">
          {t('profile.noProfessionalBadges')}
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {myProBadges.map((badge: any) => {
            const catalog = getCatalogEntry(badge.badgeId);
            const isVerified = badge.status === 'verified';
            const isSubmitted = badge.status === 'submitted';
            const hasImage = !!badge.evidenceUrl;
            return (
              <div
                key={badge.id}
                className={`group relative flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs border transition-colors ${
                  isVerified
                    ? 'bg-amber-500/10 border-amber-400/40 text-amber-300'
                    : 'bg-foreground/5 border-border text-foreground'
                }`}
                title={isVerified ? 'Verified by admin' : 'Imported badge — not verified'}
              >
                {hasImage ? (
                  <img src={badge.evidenceUrl} alt={catalog?.shortName || 'Badge'} className="w-4 h-4 rounded-full object-cover" />
                ) : (
                  <Shield className="w-3 h-3" />
                )}
                <span className="font-medium">{catalog?.shortName || `Badge #${badge.badgeId}`}</span>
                {isVerified && <Check className="w-3 h-3 text-amber-400" />}
                {isSubmitted && <span className="text-[8px] text-cyan-400 ml-1">{t('profile.inReview')}</span>}
                <button
                  onClick={() => deleteMutation.mutate(badge.id)}
                  className="ml-1 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-red-400"
                  title="Remove badge"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function LikedVenuesCard() {
  const { t } = useTranslation();
  const [_, setLocation] = useLocation();
  
  const { data: likedVenuesData, isLoading } = useQuery<{ success: boolean; venues: any[] }>({
    queryKey: ['/api/users/me/liked-venues'],
  });
  
  const likedVenues = likedVenuesData?.venues || [];
  
  if (isLoading) {
    return (
      <div data-testid="profile-liked-venues" className="vv-glass vv-card vv-card-glow p-4">
        <div className="flex items-center gap-2 mb-4">
          <Heart className="h-5 w-5 text-red-500" />
          <h3 className="font-semibold text-foreground">{t('profile.likedVenues')}</h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }
  
  if (likedVenues.length === 0) {
    return (
      <div data-testid="profile-liked-venues" className="vv-glass vv-card vv-card-glow p-4">
        <div className="flex items-center gap-2 mb-4">
          <Heart className="h-5 w-5 text-red-500" />
          <h3 className="font-semibold text-foreground">{t('profile.likedVenues')}</h3>
        </div>
        <p className="text-sm text-muted-foreground text-center py-6">
          {t('profile.noLikedVenues')}
        </p>
      </div>
    );
  }
  
  return (
    <div data-testid="profile-liked-venues" className="vv-glass vv-card vv-card-glow p-4">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Heart className="h-5 w-5 text-red-500 fill-red-500" />
          <h3 className="font-semibold text-foreground">{t('profile.likedVenues')}</h3>
          <Badge variant="secondary" className="text-[10px] px-2 py-0.5 bg-muted text-muted-foreground border-0">
            {likedVenues.length}
          </Badge>
        </div>
      </div>
      
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {likedVenues.map((venue) => (
          <button
            key={venue.id}
            data-testid={`liked-venue-card-${venue.id}`}
            onClick={() => setLocation(`/venue/${venue.id}`)}
            className="relative rounded-xl overflow-hidden h-24 group"
          >
            {venue.imageUrl ? (
              <img 
                src={venue.imageUrl} 
                alt={venue.name} 
                className="w-full h-full object-cover transition-transform group-hover:scale-105"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-primary/20 to-primary/5" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
            <div className="absolute bottom-2 left-2 right-2">
              <p className="text-xs font-medium text-white truncate">{venue.name}</p>
              {venue.category && (
                <p className="text-[10px] text-white/70">{venue.category}</p>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
