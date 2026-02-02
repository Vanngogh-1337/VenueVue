import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getCurrentUser, getVenue, toggleDatingMode, updateUserProfile, getStories } from "@/lib/api";
import { MapPin, Heart, Briefcase, Camera, Clock, ExternalLink, Users, Store, BarChart3, Globe, Music, ThumbsDown, Sparkles, X, Settings, Plus } from "lucide-react";
import ProfileEditModal from "@/components/profile-edit-modal";
import StoryViewerOverlay, { StoryPeekPreview } from "@/components/story-viewer-overlay";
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

interface EnrichedStory extends Story {
  username?: string;
  userProfilePicture?: string;
}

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
  const [showStoryViewer, setShowStoryViewer] = useState(false);
  const [storyViewerIndex, setStoryViewerIndex] = useState(0);
  const [peekStory, setPeekStory] = useState<EnrichedStory | null>(null);
  const [peekPosition, setPeekPosition] = useState({ x: 0, y: 0 });
  const longPressTimer = useRef<NodeJS.Timeout | null>(null);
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

  const handleStoryLongPressStart = useCallback((story: EnrichedStory, e: React.MouseEvent | React.TouchEvent) => {
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    
    longPressTimer.current = setTimeout(() => {
      setPeekStory(story);
      setPeekPosition({ x: clientX, y: clientY });
    }, 350);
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

  const enrichedStories: EnrichedStory[] = userStories.filter(story => {
    const now = new Date();
    return new Date(story.expiresAt) > now;
  }).map(story => ({
    ...story,
    username: userProfile?.username,
    userProfilePicture: userProfile?.profilePictureUrl || undefined
  }));

  if (userLoading) {
    return (
      <div className="profile-page px-4 py-4 lg:px-8">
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

  const IdentityCard = ({ isMobile = false }: { isMobile?: boolean }) => (
    <div 
      data-testid="profile-identity-card"
      className="profile-header-card p-6"
    >
      <div className="flex flex-col items-center text-center relative">
        <div className={`profile-avatar-ring ${hasActiveStory ? 'has-story' : ''} ${isMobile ? 'w-28 h-28' : 'w-36 h-36'} mb-4`}>
          {userProfile?.profilePictureUrl ? (
            <img src={userProfile.profilePictureUrl} alt={userProfile.username} className="profile-avatar-inner" />
          ) : (
            <div className="profile-avatar-inner bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
              <span className={`text-gray-600 dark:text-gray-300 uppercase font-bold ${isMobile ? 'text-4xl' : 'text-5xl'}`}>
                {(userProfile?.username || 'U').charAt(0)}
              </span>
            </div>
          )}
        </div>
        {currentCheckIn && (
          <div className="absolute bottom-16 right-1/2 translate-x-14 w-7 h-7 bg-green-500 rounded-full border-3 border-[hsl(225,14%,11%)] flex items-center justify-center">
            <span className="text-xs">📍</span>
          </div>
        )}
        <h3 className={`font-bold text-[hsl(220,14%,92%)] ${isMobile ? 'text-2xl' : 'text-xl'}`}>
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
      </div>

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

      <div className="flex gap-2 mt-4">
        <button onClick={() => setShowEditModal(true)} className="ps5-btn-secondary press-scale flex-1">
          <span className="mr-2">✏️</span> Edit Profile
        </button>
        {!currentCheckIn && (
          <button onClick={() => setLocation('/venues')} className="ps5-btn-primary press-scale flex-1">Check In</button>
        )}
      </div>

      <div className="pt-4 mt-4 border-t border-[hsl(225,10%,18%)]">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center space-x-2">
            <Heart className={`h-5 w-5 ${isDatingMode ? 'text-pink-500' : 'opacity-30'}`} />
            <Label htmlFor={`dating-mode-${isMobile ? 'mobile' : 'desktop'}`} className="font-medium text-[hsl(220,14%,92%)]">Dating Mode</Label>
          </div>
          <Switch 
            id={`dating-mode-${isMobile ? 'mobile' : 'desktop'}`} 
            checked={isDatingMode} 
            onCheckedChange={() => datingModeMutation.mutate()} 
            disabled={datingModeMutation.isPending} 
          />
        </div>
        <p className="text-xs text-[hsl(220,14%,92%)] opacity-50">
          {isDatingMode ? "You're visible to other singles" : "Enable to match"}
        </p>
      </div>
    </div>
  );

  const ModesCard = () => (
    <div 
      data-testid="profile-modes-card"
      className="ps5-card-elevated p-4"
      style={{ margin: '0 4px' }}
    >
      <h4 className="about-card-title mb-3">
        <Sparkles className="h-4 w-4 text-cyan-400" />
        My Modes
      </h4>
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
  );

  const CurrentlyAtCard = () => {
    if (!currentCheckIn || !currentVenue) return null;
    
    return (
      <div 
        data-testid="profile-currentlyat-card"
        className="relative overflow-hidden rounded-2xl"
        style={{ 
          background: 'linear-gradient(135deg, rgba(236, 72, 153, 0.9) 0%, rgba(249, 115, 22, 0.9) 100%)',
          margin: '0 4px'
        }}
      >
        <div className="p-4 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-sm">
                <MapPin className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-medium opacity-90">Currently at</p>
                <h3 className="text-lg font-bold">{currentVenue.name}</h3>
              </div>
            </div>
            <button 
              onClick={() => setLocation(`/venue/${currentVenue.id}`)}
              className="px-3 py-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white text-sm font-medium transition-all duration-200 flex items-center gap-1"
            >
              <ExternalLink className="h-3.5 w-3.5" /> View
            </button>
          </div>
          <div className="mt-3 flex items-center gap-4 text-sm opacity-90">
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              Checked in {currentCheckIn.createdAt ? formatTimeAgo(new Date(currentCheckIn.createdAt)) : ""}
            </span>
            <span className="flex items-center gap-1 bg-white/20 px-2 py-0.5 rounded-full">⏳ {countdown}</span>
          </div>
        </div>
      </div>
    );
  };

  const TonightsLookCard = () => {
    const storyUploadRef = useRef<HTMLInputElement>(null);
    
    const handleStoryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      
      const formData = new FormData();
      formData.append('image', file);
      formData.append('storyType', 'tonights_look');
      if (currentCheckIn?.venueId) {
        formData.append('venueId', currentCheckIn.venueId.toString());
      }
      
      try {
        const res = await fetch('/api/stories', {
          method: 'POST',
          body: formData,
          credentials: 'include'
        });
        if (res.ok) {
          queryClient.invalidateQueries({ queryKey: ['/api/stories'] });
          toast({ title: "Story uploaded!", description: "Your Tonight's Look is now live for 24h" });
        }
      } catch (error) {
        toast({ title: "Upload failed", description: "Please try again", variant: "destructive" });
      }
    };
    
    return (
      <div 
        data-testid="profile-tonightslook-card"
        className="ps5-card-elevated p-4"
        style={{ margin: '0 4px' }}
      >
        <div className="flex items-center gap-3 mb-4">
          <span className="tonights-look-badge">
            <Sparkles className="h-4 w-4" />
            Tonight's Look
          </span>
          <Badge variant="secondary" className="text-[10px] px-2 py-0.5 bg-cyan-500/20 text-cyan-300 border-cyan-500/30">24h</Badge>
        </div>
        
        <ScrollArea className="w-full">
          <div className="flex gap-3 pb-2">
            {/* Upload tile */}
            <button
              onClick={() => storyUploadRef.current?.click()}
              className="flex-shrink-0 w-24 h-32 rounded-xl border-2 border-dashed border-cyan-500/30 hover:border-cyan-500/60 flex flex-col items-center justify-center gap-2 transition-all hover:bg-cyan-500/5"
            >
              <div className="w-10 h-10 rounded-full bg-cyan-500/20 flex items-center justify-center">
                <Plus className="h-5 w-5 text-cyan-400" />
              </div>
              <span className="text-xs text-cyan-300">Add Story</span>
            </button>
            <input
              ref={storyUploadRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleStoryUpload}
              className="hidden"
            />
            
            {/* Story tiles */}
            {enrichedStories.map((story, index) => (
              <button
                key={story.id}
                className="flex-shrink-0 w-24 h-32 rounded-xl overflow-hidden relative group"
                style={{
                  boxShadow: '0 0 0 2px rgba(0, 229, 255, 0.3), 0 0 15px rgba(0, 229, 255, 0.15)'
                }}
                onMouseDown={(e) => handleStoryLongPressStart(story, e)}
                onMouseUp={handleStoryLongPressEnd}
                onMouseLeave={handleStoryLongPressEnd}
                onTouchStart={(e) => handleStoryLongPressStart(story, e)}
                onTouchEnd={handleStoryLongPressEnd}
                onClick={() => handleStoryClick(index)}
              >
                <img 
                  src={story.imageUrl} 
                  alt="Story" 
                  className="w-full h-full object-cover transition-transform group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                <div className="absolute bottom-2 left-2 right-2">
                  <span className="text-[10px] text-white/80 bg-black/30 px-1.5 py-0.5 rounded-full">
                    ⏳ {formatCountdown(new Date(story.expiresAt))}
                  </span>
                </div>
              </button>
            ))}
            
            {enrichedStories.length === 0 && (
              <div className="flex-shrink-0 w-24 h-32 rounded-xl bg-white/5 flex items-center justify-center">
                <p className="text-xs text-muted-foreground text-center px-2">No stories yet</p>
              </div>
            )}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    );
  };

  const AboutCard = () => {
    const hasBio = userProfile?.bio;
    const hasOccupation = userProfile?.occupation || userProfile?.company;
    const hasFunFact = userProfile?.funFact;
    const hasFavoriteMusic = userProfile?.favoriteMusic;
    const hasDislikes = userProfile?.dislikes;
    const hasLanguages = userProfile?.languages && userProfile.languages.length > 0;
    const hasCities = userProfile?.citiesTraveled && userProfile.citiesTraveled.length > 0;
    const hasLookingFor = userProfile?.lookingFor && userProfile.lookingFor.length > 0;
    
    if (!hasBio && !hasOccupation && !hasFunFact && !hasFavoriteMusic && !hasDislikes && !hasLanguages && !hasCities && !hasLookingFor) {
      return null;
    }
    
    return (
      <div 
        data-testid="profile-about-card"
        className="ps5-card-elevated p-5"
        style={{ margin: '0 4px' }}
      >
        <h4 className="about-card-title mb-4">
          <span className="text-lg">👤</span>
          About Me
        </h4>
        
        <div className="space-y-4">
          {hasBio && (
            <p className="text-[hsl(220,14%,92%)] opacity-80 text-sm leading-relaxed">{userProfile.bio}</p>
          )}
          
          {hasOccupation && (
            <div className="flex items-center text-[hsl(220,14%,92%)] opacity-70 text-sm">
              <Briefcase className="h-4 w-4 mr-2 text-purple-400" />
              {userProfile?.occupation && <span>{userProfile.occupation}</span>}
              {userProfile?.occupation && userProfile?.company && <span className="mx-1">at</span>}
              {userProfile?.company && <span className="font-medium">{userProfile.company}</span>}
            </div>
          )}
          
          {hasFunFact && (
            <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/20">
              <div className="flex items-center gap-2 text-purple-300 text-xs font-medium mb-1">
                <Sparkles className="h-3.5 w-3.5" /> Fun Fact
              </div>
              <p className="text-[hsl(220,14%,92%)] opacity-80 text-sm">{userProfile.funFact}</p>
            </div>
          )}
          
          {hasFavoriteMusic && (
            <div className="flex items-start gap-2">
              <Music className="h-4 w-4 text-violet-400 mt-0.5" />
              <div>
                <p className="text-xs text-violet-300 font-medium mb-0.5">Favorite Music</p>
                <p className="text-[hsl(220,14%,92%)] opacity-70 text-sm">{userProfile.favoriteMusic}</p>
              </div>
            </div>
          )}
          
          {hasDislikes && (
            <div className="flex items-start gap-2">
              <ThumbsDown className="h-4 w-4 text-red-400 mt-0.5" />
              <div>
                <p className="text-xs text-red-300 font-medium mb-0.5">Not a fan of</p>
                <p className="text-[hsl(220,14%,92%)] opacity-70 text-sm">{userProfile.dislikes}</p>
              </div>
            </div>
          )}
          
          {hasLanguages && (
            <div>
              <div className="flex items-center gap-2 text-blue-300 text-xs font-medium mb-2">
                <span>🗣️</span> Languages
              </div>
              <div className="flex flex-wrap gap-2">
                {userProfile.languages?.map((lang, i) => (
                  <Badge key={i} variant="secondary" className="bg-blue-500/15 text-blue-300 border-blue-500/30">
                    {lang}
                  </Badge>
                ))}
              </div>
            </div>
          )}
          
          {hasCities && (
            <div>
              <div className="flex items-center gap-2 text-emerald-300 text-xs font-medium mb-2">
                <Globe className="h-3.5 w-3.5" /> Cities Traveled
              </div>
              <div className="flex flex-wrap gap-2">
                {userProfile.citiesTraveled?.map((city, i) => (
                  <Badge key={i} variant="secondary" className="bg-emerald-500/15 text-emerald-300 border-emerald-500/30">
                    <MapPin className="h-3 w-3 mr-1" />{city}
                  </Badge>
                ))}
              </div>
            </div>
          )}
          
          {hasLookingFor && (
            <div>
              <div className="flex items-center gap-2 text-pink-300 text-xs font-medium mb-2">
                <Heart className="h-3.5 w-3.5" /> Looking for
              </div>
              <div className="flex flex-wrap gap-2">
                {userProfile.lookingFor?.map((item) => (
                  <Badge key={item} className="bg-pink-500/15 text-pink-300 border-pink-500/30">
                    {item}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const InterestsCard = () => {
    if (!userProfile?.interests || userProfile.interests.length === 0) return null;
    
    return (
      <div 
        data-testid="profile-interests-card"
        className="ps5-card-elevated p-5"
        style={{ margin: '0 4px' }}
      >
        <h4 className="about-card-title mb-3">
          <span className="text-lg">✨</span>
          Interests
        </h4>
        <div className="flex flex-wrap gap-2">
          {userProfile.interests.map((interest) => (
            <span 
              key={interest}
              className="px-3 py-1.5 text-sm font-medium rounded-full capitalize transition-all duration-200"
              style={{
                background: 'hsla(187, 92%, 49%, 0.12)',
                color: 'hsl(187, 92%, 60%)',
                border: '1px solid hsla(187, 92%, 49%, 0.25)',
              }}
            >
              {interest}
            </span>
          ))}
        </div>
      </div>
    );
  };

  const GalleryCard = () => {
    const galleryUploadRef = useRef<HTMLInputElement>(null);
    
    const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (!files || files.length === 0) return;
      
      const formData = new FormData();
      Array.from(files).forEach(file => {
        formData.append('photos', file);
      });
      
      try {
        const res = await fetch('/api/user/photos', {
          method: 'POST',
          body: formData,
          credentials: 'include'
        });
        if (res.ok) {
          queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
          toast({ title: "Photos uploaded!", description: "Your gallery has been updated" });
        }
      } catch (error) {
        toast({ title: "Upload failed", description: "Please try again", variant: "destructive" });
      }
    };
    
    const photos = userProfile?.photoGallery || [];
    
    return (
      <div 
        data-testid="profile-gallery-card"
        className="ps5-card-elevated p-4"
        style={{ margin: '0 4px' }}
      >
        <h4 className="about-card-title mb-3">
          <Camera className="h-4 w-4 text-cyan-400" />
          Photos
        </h4>
        <div className="grid grid-cols-3 gap-2">
          {/* Upload tile */}
          <button
            onClick={() => galleryUploadRef.current?.click()}
            className="aspect-square rounded-xl border-2 border-dashed border-cyan-500/30 hover:border-cyan-500/60 flex flex-col items-center justify-center gap-1 transition-all hover:bg-cyan-500/5"
          >
            <Plus className="h-6 w-6 text-cyan-400" />
            <span className="text-[10px] text-cyan-300">Add</span>
          </button>
          <input
            ref={galleryUploadRef}
            type="file"
            accept="image/*"
            multiple
            capture="environment"
            onChange={handleGalleryUpload}
            className="hidden"
            data-testid="gallery-upload-input"
          />
          
          {/* Photo tiles */}
          {photos.slice(0, 5).map((photo, index) => (
            <button 
              key={index} 
              className="aspect-square rounded-xl overflow-hidden relative group"
              onClick={() => setSelectedPhoto(photo)}
            >
              <img 
                src={photo} 
                alt={`Photo ${index + 1}`} 
                className="w-full h-full object-cover transition-transform group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            </button>
          ))}
        </div>
        {photos.length > 5 && (
          <p className="text-xs text-muted-foreground text-center mt-2">+{photos.length - 5} more</p>
        )}
      </div>
    );
  };

  const QuickLinksSection = ({ isMobile = false }: { isMobile?: boolean }) => (
    <div className={`space-y-2 ${isMobile ? '' : 'pt-4 mt-4 border-t border-[hsl(225,10%,18%)]'}`} style={{ margin: isMobile ? '0 4px' : 0 }}>
      <button 
        onClick={() => setLocation('/recently-met')} 
        className="ps5-btn-secondary press-scale w-full text-purple-400 text-sm"
      >
        <Users className="h-4 w-4 mr-2" /> Recently Met
      </button>
      
      {user?.userType === 'venue' && (
        <button 
          onClick={() => setLocation('/venue/dashboard')} 
          className="ps5-btn-primary press-scale w-full text-sm"
        >
          <BarChart3 className="h-4 w-4 mr-2" /> Venue Dashboard
        </button>
      )}
      
      <div className="text-center pt-2">
        <button 
          onClick={() => setLocation('/settings')} 
          className="text-sm text-muted-foreground hover:text-foreground transition-colors inline-flex items-center gap-1.5"
        >
          <Settings className="h-3.5 w-3.5" /> Account Settings
        </button>
      </div>
    </div>
  );

  return (
    <div className="profile-page animate-fade-in px-4 py-4 lg:px-8">
      
      {/* MOBILE LAYOUT - Single column stacked */}
      <div className="lg:hidden space-y-4">
        <ModesCard />
        <IdentityCard isMobile={true} />
        <CurrentlyAtCard />
        <TonightsLookCard />
        <GalleryCard />
        <AboutCard />
        <InterestsCard />
        <QuickLinksSection isMobile={true} />
      </div>

      {/* DESKTOP LAYOUT - Two column grid */}
      <div className="hidden lg:block">
        <div className="profile-grid">
          {/* LEFT COLUMN - Profile Sidebar (Sticky Identity Card) */}
          <div className="profile-sidebar">
            <div className="sticky top-24 space-y-4">
              <IdentityCard isMobile={false} />
              <QuickLinksSection isMobile={false} />
            </div>
          </div>

          {/* RIGHT COLUMN - Activity Cards Stack */}
          <div className="profile-main space-y-4">
            <CurrentlyAtCard />
            <ModesCard />
            <TonightsLookCard />
            <AboutCard />
            <InterestsCard />
            <GalleryCard />
          </div>
        </div>
      </div>

      {/* Photo Lightbox */}
      <Dialog open={!!selectedPhoto} onOpenChange={() => setSelectedPhoto(null)}>
        <DialogContent className="max-w-3xl p-0 bg-black/95 border-0">
          <button 
            onClick={() => setSelectedPhoto(null)} 
            className="absolute top-4 right-4 z-10 w-10 h-10 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-colors"
          >
            <X className="h-6 w-6" />
          </button>
          {selectedPhoto && (
            <img 
              src={selectedPhoto} 
              alt="Photo" 
              className="w-full h-auto max-h-[85vh] object-contain" 
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Profile Modal */}
      <ProfileEditModal 
        show={showEditModal} 
        onClose={() => setShowEditModal(false)} 
        currentUser={userProfile || null} 
        currentCheckIn={currentCheckIn} 
        onSuccess={handleEditSuccess} 
      />

      {/* Story Viewer Overlay */}
      {showStoryViewer && enrichedStories.length > 0 && (
        <StoryViewerOverlay
          stories={enrichedStories}
          initialIndex={storyViewerIndex}
          currentUser={userProfile}
          onClose={() => setShowStoryViewer(false)}
        />
      )}

      {/* Peek Preview */}
      {peekStory && (
        <StoryPeekPreview story={peekStory} position={peekPosition} />
      )}
    </div>
  );
}
