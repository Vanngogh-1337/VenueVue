import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getCurrentUser, getVenue, toggleDatingMode, updateUserProfile, getStories } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { MapPin, Heart, Briefcase, User, Camera, Clock, ExternalLink, Users, Store, BarChart3, Globe, Music, ThumbsDown, Sparkles, X, Settings } from "lucide-react";
import ProfileEditModal from "@/components/profile-edit-modal";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import type { User as UserType, Story } from "@shared/schema";

function formatCountdown(expiryTime: Date): string {
  const now = new Date();
  const diff = expiryTime.getTime() - now.getTime();
  if (diff <= 0) return "Expired";
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  if (hours > 0) return `${hours}h ${minutes}m left`;
  return `${minutes}m left`;
}

function formatTimeAgo(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.floor(diff / (1000 * 60));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ago`;
}

const PROFILE_MODES = [
  { id: 'Dating', label: 'Dating', emoji: '💕' },
  { id: 'Academic', label: 'Academic', emoji: '📚' },
  { id: 'Business', label: 'Business', emoji: '💼' },
  { id: 'Social', label: 'Social', emoji: '🎉' },
];

export default function Profile() {
  const [_, setLocation] = useLocation();
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
  const { user } = useAuth();
  const { toast } = useToast();
  
  const { data: currentCheckIn } = useQuery({
    queryKey: ['/api/user/current'],
    queryFn: getCurrentUser,
  });
  
  const { data: currentVenue } = useQuery({
    queryKey: [`/api/venues/${currentCheckIn?.venueId}`],
    queryFn: () => getVenue(currentCheckIn!.venueId),
    enabled: !!currentCheckIn?.venueId,
  });

  const { data: authData, isLoading: userLoading, refetch: refetchUser } = useQuery<{ success: boolean; user: UserType }>({
    queryKey: ['/api/auth/user'],
  });

  const userProfile = authData?.user;

  const { data: userStories = [] } = useQuery<Story[]>({
    queryKey: ['/api/stories', { userId: userProfile?.id }],
    queryFn: () => getStories({ userId: userProfile?.id }),
    enabled: !!userProfile?.id,
  });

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
  });

  const profileModeMutation = useMutation({
    mutationFn: (profileModes: string[]) => updateUserProfile({ profileModes }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
    },
  });

  const isDatingMode = authData?.user?.datingMode ?? false;
  const profileModes = userProfile?.profileModes || [];

  const activeUserStory = userStories.find(story => {
    const now = new Date();
    return new Date(story.expiresAt) > now;
  });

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
    const expiryTime = new Date(checkInTime.getTime() + 2 * 60 * 60 * 1000);
    const updateCountdown = () => setCountdown(formatCountdown(expiryTime));
    updateCountdown();
    const interval = setInterval(updateCountdown, 60000);
    return () => clearInterval(interval);
  }, [currentCheckIn?.createdAt]);

  if (userLoading) {
    return (
      <div className="profile-page p-4 md:p-6">
        <div className="profile-header-card p-6 animate-fade-in">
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

  const hasActiveStory = !!activeUserStory;

  return (
    <div className="profile-page animate-fade-in px-4 py-4 lg:px-6">
      {/* Check-in Banner */}
      {currentCheckIn && currentVenue && (
        <div className="mb-4 lg:mb-6 p-4 bg-gradient-to-r from-pink-500 to-orange-400 text-white rounded-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                <MapPin className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-medium opacity-90">Currently at</p>
                <h3 className="text-lg font-bold">{currentVenue.name}</h3>
              </div>
            </div>
            <Button variant="ghost" size="sm" className="text-white hover:bg-white/20" onClick={() => setLocation(`/venue/${currentVenue.id}`)}>
              <ExternalLink className="h-4 w-4 mr-1" /> View
            </Button>
          </div>
          <div className="mt-3 flex items-center gap-4 text-sm opacity-90">
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              Checked in {currentCheckIn.createdAt ? formatTimeAgo(new Date(currentCheckIn.createdAt)) : ""}
            </span>
            <span className="flex items-center gap-1 bg-white/20 px-2 py-0.5 rounded-full">⏳ {countdown}</span>
          </div>
        </div>
      )}

      {/* MOBILE LAYOUT - Stack order: Mode bubbles, Header, Tonight's Look, Gallery, About, Settings */}
      <div className="lg:hidden space-y-4">
        {/* Mode Bubbles */}
        <div className="ps5-card-elevated p-4">
          <ScrollArea className="w-full whitespace-nowrap">
            <div className="flex gap-3 pb-2">
              {PROFILE_MODES.map((mode) => (
                <button
                  key={mode.id}
                  onClick={() => toggleProfileMode(mode.id)}
                  disabled={profileModeMutation.isPending}
                  className={`mode-bubble press-scale whitespace-nowrap ${profileModes.includes(mode.id) ? 'active' : ''}`}
                  data-mode={mode.id.toLowerCase()}
                >
                  <span>{mode.emoji}</span>
                  <span>{mode.label}</span>
                </button>
              ))}
            </div>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        </div>

        {/* Profile Header Card */}
        <div className="profile-header-card p-6">
          <div className="flex flex-col items-center text-center">
            <div className={`profile-avatar-ring ${hasActiveStory ? 'has-story' : ''} w-28 h-28 mb-4`}>
              {userProfile?.profilePictureUrl ? (
                <img src={userProfile.profilePictureUrl} alt={userProfile.username} className="profile-avatar-inner" />
              ) : (
                <div className="profile-avatar-inner bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                  <span className="text-gray-600 dark:text-gray-300 uppercase font-bold text-4xl">{(userProfile?.username || 'U').charAt(0)}</span>
                </div>
              )}
            </div>
            {currentCheckIn && (
              <div className="absolute bottom-0 right-0 w-7 h-7 bg-green-500 rounded-full border-3 border-[hsl(225,14%,11%)] flex items-center justify-center" style={{ transform: 'translate(10px, -10px)' }}>
                <span className="text-xs">📍</span>
              </div>
            )}
            <h3 className="text-headline text-[hsl(220,14%,92%)]">
              {userProfile?.username || 'User'}
              {userProfile?.age && <span className="font-normal opacity-70">, {userProfile.age}</span>}
            </h3>
            {userProfile?.city && (
              <div className="flex items-center text-[hsl(220,14%,92%)] opacity-60 mt-1">
                <MapPin className="h-4 w-4 mr-1" /><span>{userProfile.city}</span>
              </div>
            )}
            {userProfile?.relationshipStatus && (
              <Badge className="mt-2 bg-pink-500/20 text-pink-300 border-pink-500/30">
                <Heart className="h-3 w-3 mr-1" />{userProfile.relationshipStatus}
              </Badge>
            )}
            {userProfile?.bio && <p className="text-caption mt-3 text-[hsl(220,14%,92%)] opacity-70">{userProfile.bio}</p>}
          </div>

          {/* Stats Row */}
          <div className="profile-stats-row">
            <div className="profile-stat">
              <p className="text-2xl font-bold text-[hsl(220,14%,92%)]">12</p>
              <p className="text-xs text-[hsl(220,14%,92%)] opacity-50 uppercase">Check-ins</p>
            </div>
            <div className="profile-stat">
              <p className="text-2xl font-bold text-[hsl(220,14%,92%)]">5</p>
              <p className="text-xs text-[hsl(220,14%,92%)] opacity-50 uppercase">Matches</p>
            </div>
            <div className="profile-stat">
              <p className="text-2xl font-bold text-[hsl(220,14%,92%)]">28</p>
              <p className="text-xs text-[hsl(220,14%,92%)] opacity-50 uppercase">Reactions</p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2 mt-4">
            <button onClick={() => setShowEditModal(true)} className="ps5-btn-secondary press-scale flex-1">
              <span className="mr-2">✏️</span> Edit Profile
            </button>
            {!currentCheckIn && (
              <button onClick={() => setLocation('/venues')} className="ps5-btn-primary press-scale flex-1">Check In</button>
            )}
          </div>

          {/* Dating Mode */}
          <div className="pt-4 mt-4 border-t border-[hsl(225,10%,18%)]">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center space-x-2">
                <Heart className={`h-5 w-5 ${isDatingMode ? 'text-pink-500' : 'opacity-30'}`} />
                <Label htmlFor="dating-mode-mobile" className="font-medium text-[hsl(220,14%,92%)]">Dating Mode</Label>
              </div>
              <Switch id="dating-mode-mobile" checked={isDatingMode} onCheckedChange={() => datingModeMutation.mutate()} disabled={datingModeMutation.isPending} />
            </div>
            <p className="text-xs text-[hsl(220,14%,92%)] opacity-50">{isDatingMode ? "You're visible to other singles" : "Enable to match"}</p>
          </div>
        </div>

        {/* Tonight's Look */}
        {activeUserStory && (
          <div className="tonights-look-card">
            <div className="tonights-look-content">
              <div className="flex items-center gap-3 mb-3">
                <span className="tonights-look-badge">
                  <Sparkles className="h-4 w-4" />
                  Tonight's Look
                </span>
                <span className="text-xs text-muted-foreground ml-auto">⏳ {formatCountdown(new Date(activeUserStory.expiresAt))}</span>
              </div>
              <img src={activeUserStory.imageUrl} alt="Tonight's Look" className="tonights-look-media" />
              {activeUserStory.caption && <p className="text-sm text-foreground/80 mt-3">{activeUserStory.caption}</p>}
            </div>
          </div>
        )}

        {/* Photo Gallery */}
        {userProfile?.photoGallery && userProfile.photoGallery.length > 0 && (
          <div className="ps5-card-elevated p-4">
            <h4 className="about-card-title"><Camera className="h-4 w-4" />Photos</h4>
            <div className="profile-gallery">
              {userProfile.photoGallery.map((photo, index) => (
                <div key={index} className="profile-gallery-item" onClick={() => setSelectedPhoto(photo)}>
                  <img src={photo} alt={`Photo ${index + 1}`} />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* About Sections */}
        <div className="about-grid">
          {userProfile?.citiesTraveled && userProfile.citiesTraveled.length > 0 && (
            <div className="about-card">
              <h4 className="about-card-title"><Globe className="h-4 w-4 text-emerald-500" />Cities Traveled</h4>
              <div className="about-card-chips">
                {userProfile.citiesTraveled.map((city, i) => <Badge key={i} variant="secondary" className="bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-300"><MapPin className="h-3 w-3 mr-1" />{city}</Badge>)}
              </div>
            </div>
          )}
          {userProfile?.languages && userProfile.languages.length > 0 && (
            <div className="about-card">
              <h4 className="about-card-title"><span>🗣️</span>Languages</h4>
              <div className="about-card-chips">
                {userProfile.languages.map((lang, i) => <Badge key={i} variant="secondary" className="bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300">{lang}</Badge>)}
              </div>
            </div>
          )}
          {userProfile?.favoriteMusic && (
            <div className="about-card">
              <h4 className="about-card-title"><Music className="h-4 w-4 text-violet-500" />Favorite Music</h4>
              <p className="text-[hsl(220,14%,92%)] opacity-70 text-sm">{userProfile.favoriteMusic}</p>
            </div>
          )}
          {userProfile?.dislikes && (
            <div className="about-card">
              <h4 className="about-card-title"><ThumbsDown className="h-4 w-4 text-red-500" />What I Dislike</h4>
              <p className="text-[hsl(220,14%,92%)] opacity-70 text-sm">{userProfile.dislikes}</p>
            </div>
          )}
          {userProfile?.funFact && (
            <div className="about-card">
              <h4 className="about-card-title"><Sparkles className="h-4 w-4 text-purple-500" />Fun Fact</h4>
              <p className="text-[hsl(220,14%,92%)] opacity-70 text-sm">{userProfile.funFact}</p>
            </div>
          )}
          {userProfile?.lookingFor && userProfile.lookingFor.length > 0 && (
            <div className="about-card">
              <h4 className="about-card-title">What I'm here for</h4>
              <div className="about-card-chips">
                {userProfile.lookingFor.map((item) => <Badge key={item} className="bg-pink-100 dark:bg-pink-900/30 text-pink-800 dark:text-pink-300">{item}</Badge>)}
              </div>
            </div>
          )}
          {userProfile?.interests && userProfile.interests.length > 0 && (
            <div className="about-card">
              <h4 className="about-card-title">Interests</h4>
              <div className="about-card-chips">
                {userProfile.interests.map((interest) => <Badge key={interest} variant="outline" className="capitalize">{interest}</Badge>)}
              </div>
            </div>
          )}
          {(userProfile?.occupation || userProfile?.company) && (
            <div className="about-card flex items-center text-[hsl(220,14%,92%)] opacity-70 text-sm">
              <Briefcase className="h-4 w-4 mr-2" />
              {userProfile.occupation && <span>{userProfile.occupation}</span>}
              {userProfile.occupation && userProfile.company && <span className="mx-1">at</span>}
              {userProfile.company && <span className="font-medium">{userProfile.company}</span>}
            </div>
          )}
        </div>

        {/* Recently Met */}
        <button onClick={() => setLocation('/recently-met')} className="ps5-btn-secondary press-scale w-full text-purple-400">
          <Users className="h-4 w-4 mr-2" /> See Recently Met
        </button>

        {/* Venue Dashboard */}
        {user?.userType === 'venue' && (
          <div className="ps5-card-elevated p-4">
            <h4 className="about-card-title"><Store className="h-4 w-4" />Venue Owner</h4>
            <button onClick={() => setLocation('/venue/dashboard')} className="ps5-btn-primary press-scale w-full"><BarChart3 className="h-4 w-4 mr-2" />Open Venue Dashboard</button>
          </div>
        )}

        {/* Account Settings - Small link */}
        <div className="text-center pt-2 pb-4">
          <button onClick={() => setLocation('/settings')} className="text-sm text-muted-foreground hover:text-foreground transition-colors inline-flex items-center gap-1.5">
            <Settings className="h-3.5 w-3.5" /> Account Settings
          </button>
        </div>
      </div>

      {/* DESKTOP LAYOUT - 2-column grid: LEFT = identity card, RIGHT = content */}
      <div className="hidden lg:block">
        <div className="profile-grid">
          {/* LEFT COLUMN - Profile Sidebar */}
          <div className="profile-sidebar">
            {/* Mode Bubbles */}
            <div className="ps5-card-elevated p-4">
              <div className="flex flex-wrap gap-2">
                {PROFILE_MODES.map((mode) => (
                  <button
                    key={mode.id}
                    onClick={() => toggleProfileMode(mode.id)}
                    disabled={profileModeMutation.isPending}
                    className={`mode-bubble press-scale ${profileModes.includes(mode.id) ? 'active' : ''}`}
                    data-mode={mode.id.toLowerCase()}
                  >
                    <span>{mode.emoji}</span>
                    <span>{mode.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Profile Header Card */}
            <div className="profile-header-card p-6">
              <div className="flex flex-col items-center text-center">
                <div className={`profile-avatar-ring ${hasActiveStory ? 'has-story' : ''} w-36 h-36 mb-4`}>
                  {userProfile?.profilePictureUrl ? (
                    <img src={userProfile.profilePictureUrl} alt={userProfile.username} className="profile-avatar-inner" />
                  ) : (
                    <div className="profile-avatar-inner bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                      <span className="text-gray-600 dark:text-gray-300 uppercase font-bold text-5xl">{(userProfile?.username || 'U').charAt(0)}</span>
                    </div>
                  )}
                </div>
                <h3 className="text-xl font-bold text-[hsl(220,14%,92%)]">
                  {userProfile?.username || 'User'}
                  {userProfile?.age && <span className="font-normal opacity-70">, {userProfile.age}</span>}
                </h3>
                {userProfile?.city && (
                  <div className="flex items-center text-[hsl(220,14%,92%)] opacity-60 mt-1">
                    <MapPin className="h-4 w-4 mr-1" /><span>{userProfile.city}</span>
                  </div>
                )}
                {userProfile?.relationshipStatus && (
                  <Badge className="mt-2 bg-pink-500/20 text-pink-300 border-pink-500/30">
                    <Heart className="h-3 w-3 mr-1" />{userProfile.relationshipStatus}
                  </Badge>
                )}
                {userProfile?.bio && <p className="text-sm mt-3 text-[hsl(220,14%,92%)] opacity-70">{userProfile.bio}</p>}
              </div>

              {/* Stats Row */}
              <div className="profile-stats-row">
                <div className="profile-stat">
                  <p className="text-2xl font-bold text-[hsl(220,14%,92%)]">12</p>
                  <p className="text-xs text-[hsl(220,14%,92%)] opacity-50 uppercase">Check-ins</p>
                </div>
                <div className="profile-stat">
                  <p className="text-2xl font-bold text-[hsl(220,14%,92%)]">5</p>
                  <p className="text-xs text-[hsl(220,14%,92%)] opacity-50 uppercase">Matches</p>
                </div>
                <div className="profile-stat">
                  <p className="text-2xl font-bold text-[hsl(220,14%,92%)]">28</p>
                  <p className="text-xs text-[hsl(220,14%,92%)] opacity-50 uppercase">Reactions</p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 mt-4">
                <button onClick={() => setShowEditModal(true)} className="ps5-btn-secondary press-scale w-full">
                  <span className="mr-2">✏️</span> Edit Profile
                </button>
                {!currentCheckIn && (
                  <button onClick={() => setLocation('/venues')} className="ps5-btn-primary press-scale w-full">Check In</button>
                )}
              </div>

              {/* Dating Mode */}
              <div className="pt-4 mt-4 border-t border-[hsl(225,10%,18%)]">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    <Heart className={`h-5 w-5 ${isDatingMode ? 'text-pink-500' : 'opacity-30'}`} />
                    <Label htmlFor="dating-mode-desktop" className="font-medium text-[hsl(220,14%,92%)]">Dating Mode</Label>
                  </div>
                  <Switch id="dating-mode-desktop" checked={isDatingMode} onCheckedChange={() => datingModeMutation.mutate()} disabled={datingModeMutation.isPending} />
                </div>
                <p className="text-xs text-[hsl(220,14%,92%)] opacity-50">{isDatingMode ? "Visible to singles" : "Enable to match"}</p>
              </div>

              {/* Quick Links */}
              <div className="pt-4 mt-4 border-t border-[hsl(225,10%,18%)] space-y-2">
                <button onClick={() => setLocation('/recently-met')} className="ps5-btn-secondary press-scale w-full text-purple-400 text-sm">
                  <Users className="h-4 w-4 mr-2" /> Recently Met
                </button>
                {user?.userType === 'venue' && (
                  <button onClick={() => setLocation('/venue/dashboard')} className="ps5-btn-primary press-scale w-full text-sm">
                    <BarChart3 className="h-4 w-4 mr-2" /> Dashboard
                  </button>
                )}
              </div>

              {/* Account Settings - Small link */}
              <div className="text-center pt-4 mt-4 border-t border-[hsl(225,10%,18%)]">
                <button onClick={() => setLocation('/settings')} className="text-sm text-muted-foreground hover:text-foreground transition-colors inline-flex items-center gap-1.5">
                  <Settings className="h-3.5 w-3.5" /> Account Settings
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN - Main Content */}
          <div className="profile-main">
            {/* Tonight's Look */}
            {activeUserStory && (
              <div className="tonights-look-card">
                <div className="tonights-look-content">
                  <div className="flex items-center gap-3 mb-3">
                    <span className="tonights-look-badge">
                      <Sparkles className="h-4 w-4" />
                      Tonight's Look
                    </span>
                    <span className="text-xs text-muted-foreground ml-auto">⏳ {formatCountdown(new Date(activeUserStory.expiresAt))}</span>
                  </div>
                  <div className="max-w-md">
                    <img src={activeUserStory.imageUrl} alt="Tonight's Look" className="tonights-look-media" />
                  </div>
                  {activeUserStory.caption && <p className="text-sm text-foreground/80 mt-3">{activeUserStory.caption}</p>}
                </div>
              </div>
            )}

            {/* Photo Gallery */}
            {userProfile?.photoGallery && userProfile.photoGallery.length > 0 && (
              <div className="ps5-card-elevated p-4">
                <h4 className="about-card-title"><Camera className="h-4 w-4" />Photos</h4>
                <div className="profile-gallery">
                  {userProfile.photoGallery.map((photo, index) => (
                    <div key={index} className="profile-gallery-item" onClick={() => setSelectedPhoto(photo)}>
                      <img src={photo} alt={`Photo ${index + 1}`} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* About Grid */}
            <div className="about-grid">
              {userProfile?.citiesTraveled && userProfile.citiesTraveled.length > 0 && (
                <div className="about-card">
                  <h4 className="about-card-title"><Globe className="h-4 w-4 text-emerald-500" />Cities Traveled</h4>
                  <div className="about-card-chips">
                    {userProfile.citiesTraveled.map((city, i) => <Badge key={i} variant="secondary" className="bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-300"><MapPin className="h-3 w-3 mr-1" />{city}</Badge>)}
                  </div>
                </div>
              )}
              {userProfile?.languages && userProfile.languages.length > 0 && (
                <div className="about-card">
                  <h4 className="about-card-title"><span>🗣️</span>Languages</h4>
                  <div className="about-card-chips">
                    {userProfile.languages.map((lang, i) => <Badge key={i} variant="secondary" className="bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300">{lang}</Badge>)}
                  </div>
                </div>
              )}
              {userProfile?.favoriteMusic && (
                <div className="about-card">
                  <h4 className="about-card-title"><Music className="h-4 w-4 text-violet-500" />Favorite Music</h4>
                  <p className="text-[hsl(220,14%,92%)] opacity-70 text-sm">{userProfile.favoriteMusic}</p>
                </div>
              )}
              {userProfile?.dislikes && (
                <div className="about-card">
                  <h4 className="about-card-title"><ThumbsDown className="h-4 w-4 text-red-500" />What I Dislike</h4>
                  <p className="text-[hsl(220,14%,92%)] opacity-70 text-sm">{userProfile.dislikes}</p>
                </div>
              )}
              {userProfile?.funFact && (
                <div className="about-card">
                  <h4 className="about-card-title"><Sparkles className="h-4 w-4 text-purple-500" />Fun Fact</h4>
                  <p className="text-[hsl(220,14%,92%)] opacity-70 text-sm">{userProfile.funFact}</p>
                </div>
              )}
              {userProfile?.lookingFor && userProfile.lookingFor.length > 0 && (
                <div className="about-card">
                  <h4 className="about-card-title">What I'm here for</h4>
                  <div className="about-card-chips">
                    {userProfile.lookingFor.map((item) => <Badge key={item} className="bg-pink-100 dark:bg-pink-900/30 text-pink-800 dark:text-pink-300">{item}</Badge>)}
                  </div>
                </div>
              )}
              {userProfile?.interests && userProfile.interests.length > 0 && (
                <div className="about-card">
                  <h4 className="about-card-title">Interests</h4>
                  <div className="about-card-chips">
                    {userProfile.interests.map((interest) => <Badge key={interest} variant="outline" className="capitalize">{interest}</Badge>)}
                  </div>
                </div>
              )}
              {(userProfile?.occupation || userProfile?.company) && (
                <div className="about-card flex items-center text-[hsl(220,14%,92%)] opacity-70 text-sm">
                  <Briefcase className="h-4 w-4 mr-2" />
                  {userProfile.occupation && <span>{userProfile.occupation}</span>}
                  {userProfile.occupation && userProfile.company && <span className="mx-1">at</span>}
                  {userProfile.company && <span className="font-medium">{userProfile.company}</span>}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Photo Lightbox */}
      <Dialog open={!!selectedPhoto} onOpenChange={() => setSelectedPhoto(null)}>
        <DialogContent className="max-w-3xl p-0 bg-black/95 border-0">
          <button onClick={() => setSelectedPhoto(null)} className="absolute top-4 right-4 z-10 w-10 h-10 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-colors">
            <X className="h-6 w-6" />
          </button>
          {selectedPhoto && <img src={selectedPhoto} alt="Photo" className="w-full h-auto max-h-[85vh] object-contain" />}
        </DialogContent>
      </Dialog>

      {/* Edit Profile Modal */}
      <ProfileEditModal show={showEditModal} onClose={() => setShowEditModal(false)} currentUser={userProfile || null} currentCheckIn={currentCheckIn} onSuccess={handleEditSuccess} />
    </div>
  );
}
