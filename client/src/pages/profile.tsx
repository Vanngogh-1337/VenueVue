import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getCurrentUser, getVenue, toggleDatingMode, updateUserProfile, getStories } from "@/lib/api";
import { MapPin, Heart, Briefcase, Camera, Clock, ExternalLink, Users, Store, BarChart3, Globe, Music, ThumbsDown, Sparkles, X, Settings, Plus, Check, MessageCircle, MoreHorizontal } from "lucide-react";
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
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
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
  if (hours > 0) return `${hours}h left`;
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

function formatExpiryTime(checkInTime: Date): string {
  const expiryTime = new Date(checkInTime.getTime() + 2 * 60 * 60 * 1000);
  const now = new Date();
  const diff = expiryTime.getTime() - now.getTime();
  if (diff <= 0) return "Expired";
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  return `${hours}h ${minutes}m left`;
}

const PROFILE_MODES = [
  { id: 'Dating', label: 'Dating', icon: Heart },
  { id: 'Business', label: 'Business', icon: Briefcase },
  { id: 'Academic', label: 'Academic', icon: () => <span>📚</span> },
  { id: 'Social', label: 'Social', icon: Users },
];

export default function Profile() {
  const [_, setLocation] = useLocation();
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
  const [showStoryViewer, setShowStoryViewer] = useState(false);
  const [storyViewerIndex, setStoryViewerIndex] = useState(0);
  const [peekStory, setPeekStory] = useState<EnrichedStory | null>(null);
  const [peekPosition, setPeekPosition] = useState({ x: 0, y: 0 });
  const [galleryTab, setGalleryTab] = useState("photos");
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

  const activeUserStory = userStories.find(story => {
    const now = new Date();
    return new Date(story.expiresAt) > now;
  });
  const hasActiveStory = !!activeUserStory;

  if (userLoading) {
    return (
      <div className="profile-page px-4 py-4 lg:px-8">
        <div className="ps5-card p-6 animate-fade-in">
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

  const CurrentlyAtBanner = () => {
    if (!currentCheckIn || !currentVenue) return null;
    
    return (
      <div 
        data-testid="profile-currentlyat-banner"
        className="rounded-full px-5 py-3 flex items-center justify-between"
        style={{
          background: 'linear-gradient(135deg, rgba(236, 72, 153, 0.8) 0%, rgba(249, 115, 22, 0.8) 100%)',
          border: '1px solid rgba(255, 255, 255, 0.2)',
          margin: '0 8px 16px 8px'
        }}
      >
        <div className="flex items-center gap-2 text-white text-sm">
          <span>Currently at <strong>{currentVenue.name}</strong></span>
          <span className="opacity-70">•</span>
          <span className="opacity-80">Checked in {currentCheckIn.createdAt ? formatTimeAgo(new Date(currentCheckIn.createdAt)) : ""}</span>
          <span className="opacity-70">•</span>
          <span className="opacity-80">{countdown}</span>
        </div>
        <button 
          onClick={() => setLocation(`/venue/${currentVenue.id}`)}
          className="flex items-center gap-1 text-white font-medium text-sm hover:underline"
        >
          View <ExternalLink className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  };

  const IdentityCard = () => (
    <div 
      data-testid="profile-identity-card"
      className="ps5-card p-5"
      style={{ margin: '0 8px' }}
    >
      <div className="flex items-start gap-4">
        <div className={`profile-avatar-ring ${hasActiveStory ? 'has-story' : ''} w-20 h-20 flex-shrink-0`}>
          {userProfile?.profilePictureUrl ? (
            <img src={userProfile.profilePictureUrl} alt={userProfile.username} className="profile-avatar-inner" />
          ) : (
            <div className="profile-avatar-inner bg-gray-700 flex items-center justify-center">
              <span className="text-3xl font-bold text-gray-300 uppercase">
                {(userProfile?.username || 'U').charAt(0)}
              </span>
            </div>
          )}
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                {userProfile?.username || 'User'}
                {userProfile?.age && <span className="opacity-70">, {userProfile.age}</span>}
                <Check className="h-4 w-4 text-cyan-400" />
              </h2>
              {userProfile?.relationshipStatus && (
                <div className="flex items-center text-pink-300 text-sm mt-0.5">
                  <Heart className="h-3.5 w-3.5 mr-1 fill-current" /> {userProfile.relationshipStatus}
                </div>
              )}
            </div>
            <button className="p-2 text-gray-400 hover:text-white transition-colors">
              <MoreHorizontal className="h-5 w-5" />
            </button>
          </div>
          
          {userProfile?.city && (
            <div className="flex items-center text-gray-400 text-sm mt-2">
              <MapPin className="h-3.5 w-3.5 mr-1" /> {userProfile.city}
            </div>
          )}
          
          <div className="flex gap-2 mt-4">
            <button 
              onClick={() => setShowEditModal(true)} 
              className="ps5-btn-outline flex-1 text-sm py-2"
            >
              Edit Profile
            </button>
            <button className="ps5-btn-outline flex-1 text-sm py-2">
              Customize
            </button>
            <button 
              onClick={() => setLocation('/inbox')}
              className="ps5-btn-outline flex-1 text-sm py-2"
            >
              Message
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const ModesRow = () => (
    <div 
      data-testid="profile-modes-card"
      className="ps5-card p-3"
      style={{ margin: '0 8px' }}
    >
      <div className="flex gap-2 justify-center">
        {PROFILE_MODES.map((mode) => {
          const Icon = mode.icon;
          const isActive = profileModes.includes(mode.id);
          return (
            <button
              key={mode.id}
              onClick={() => toggleProfileMode(mode.id)}
              disabled={profileModeMutation.isPending}
              className={`profile-mode-chip ${isActive ? 'active' : ''}`}
              data-mode={mode.id.toLowerCase()}
            >
              <Icon className="h-4 w-4" />
              <span>{mode.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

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
        className="ps5-card p-4"
        style={{ margin: '0 8px' }}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-white">Tonight's Look</h3>
            <Badge variant="secondary" className="text-[10px] px-2 py-0.5 bg-white/10 text-white/60 border-0">24h</Badge>
          </div>
          <span className="text-xs text-gray-400 flex items-center gap-1">
            <Clock className="h-3 w-3" /> Long-press for preview
          </span>
        </div>
        
        <ScrollArea className="w-full">
          <div className="flex gap-3 pb-2">
            <button
              onClick={() => storyUploadRef.current?.click()}
              className="flex-shrink-0 w-20 h-28 rounded-xl border-2 border-dashed border-cyan-500/40 hover:border-cyan-500/70 flex flex-col items-center justify-center gap-1 transition-all hover:bg-cyan-500/5"
            >
              <Plus className="h-5 w-5 text-cyan-400" />
              <span className="text-[10px] text-cyan-300">Upload</span>
            </button>
            <input
              ref={storyUploadRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleStoryUpload}
              className="hidden"
            />
            
            {enrichedStories.map((story, index) => (
              <button
                key={story.id}
                className="flex-shrink-0 w-20 h-28 rounded-xl overflow-hidden relative group story-tile"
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
                <div className="absolute bottom-1.5 left-1 right-1 text-center">
                  <span className="text-[9px] text-white/80 bg-black/40 px-1.5 py-0.5 rounded-full flex items-center justify-center gap-0.5">
                    <Clock className="h-2.5 w-2.5" /> {formatCountdown(new Date(story.expiresAt))}
                  </span>
                </div>
              </button>
            ))}
            
            {enrichedStories.length === 0 && (
              <div className="flex-shrink-0 w-20 h-28 rounded-xl bg-white/5 flex items-center justify-center">
                <p className="text-[10px] text-gray-500 text-center px-1">No stories</p>
              </div>
            )}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    );
  };

  const PhotoGalleryCard = () => {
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
        className="ps5-card p-4"
        style={{ margin: '0 8px' }}
      >
        <h3 className="font-semibold text-white mb-3">Photo Gallery Card</h3>
        
        <Tabs value={galleryTab} onValueChange={setGalleryTab} className="w-full">
          <TabsList className="grid grid-cols-3 mb-4 bg-white/5 p-1 rounded-lg">
            <TabsTrigger value="photos" className="text-xs data-[state=active]:bg-cyan-500/20 data-[state=active]:text-cyan-300 rounded">Photos</TabsTrigger>
            <TabsTrigger value="tagged" className="text-xs data-[state=active]:bg-cyan-500/20 data-[state=active]:text-cyan-300 rounded">Tagged</TabsTrigger>
            <TabsTrigger value="favorites" className="text-xs data-[state=active]:bg-cyan-500/20 data-[state=active]:text-cyan-300 rounded">Favorites</TabsTrigger>
          </TabsList>
          
          <TabsContent value="photos">
            <div className="grid grid-cols-3 gap-2">
              {photos.map((photo, index) => (
                <button 
                  key={index} 
                  className="aspect-square rounded-lg overflow-hidden relative group"
                  onClick={() => setSelectedPhoto(photo)}
                >
                  <img 
                    src={photo} 
                    alt={`Photo ${index + 1}`} 
                    className="w-full h-full object-cover transition-transform group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />
                </button>
              ))}
              
              <button
                onClick={() => galleryUploadRef.current?.click()}
                className="aspect-square rounded-lg border-2 border-dashed border-cyan-500/30 hover:border-cyan-500/60 flex flex-col items-center justify-center gap-1 transition-all hover:bg-cyan-500/5"
              >
                <Plus className="h-5 w-5 text-cyan-400" />
                <span className="text-[10px] text-cyan-300">Upload</span>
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
            </div>
          </TabsContent>
          
          <TabsContent value="tagged">
            <div className="text-center py-8 text-gray-500 text-sm">
              No tagged photos yet
            </div>
          </TabsContent>
          
          <TabsContent value="favorites">
            <div className="text-center py-8 text-gray-500 text-sm">
              No favorites yet
            </div>
          </TabsContent>
        </Tabs>
      </div>
    );
  };

  const AboutMeCard = () => {
    const fields = [
      { label: 'Occupation', value: userProfile?.occupation, color: 'text-cyan-300' },
      { label: 'Languages', value: userProfile?.languages?.join(', '), color: 'text-cyan-300' },
      { label: 'Music', value: userProfile?.favoriteMusic, color: 'text-cyan-300' },
      { label: 'Interests', value: userProfile?.interests?.join(', '), color: 'text-cyan-300' },
      { label: 'Looking for', value: userProfile?.lookingFor?.join(', '), color: 'text-cyan-300' },
      { label: 'Here for', value: profileModes.length > 0 ? profileModes.join(', ') : null, color: 'text-cyan-300' },
      { label: 'Cities visited', value: userProfile?.citiesTraveled?.join(', '), color: 'text-cyan-300' },
      { label: 'Likes', value: userProfile?.funFact, color: 'text-cyan-300' },
      { label: 'Dislikes', value: userProfile?.dislikes, color: 'text-cyan-300' },
    ].filter(f => f.value);
    
    return (
      <div 
        data-testid="profile-about-card"
        className="ps5-card p-4"
        style={{ margin: '0 8px' }}
      >
        <h3 className="font-semibold text-white mb-4">About Me Card</h3>
        
        <div className="space-y-3">
          {fields.map((field, i) => (
            <div key={i} className="flex items-start gap-3">
              <span className="text-gray-400 text-sm w-24 flex-shrink-0">{field.label}</span>
              <span className={`${field.color} text-sm`}>{field.value}</span>
            </div>
          ))}
          
          {userProfile?.bio && (
            <p className="text-gray-300 text-sm leading-relaxed pt-2 border-t border-white/10 mt-4">
              {userProfile.bio}
            </p>
          )}
          
          {userProfile?.relationshipStatus && (
            <div className="pt-3 border-t border-white/10">
              <div className="flex items-start gap-3">
                <span className="text-gray-400 text-sm w-24 flex-shrink-0">Relationship Status</span>
                <span className="text-cyan-300 text-sm">{userProfile.relationshipStatus}</span>
              </div>
            </div>
          )}
          
          <div className="flex items-center justify-between pt-3 border-t border-white/10">
            <span className="text-gray-400 text-sm">Boundaries</span>
            <Switch checked={false} />
          </div>
        </div>
      </div>
    );
  };

  const StatsMiniCard = () => (
    <div 
      data-testid="profile-stats-card"
      className="ps5-card p-4"
      style={{ margin: '0 8px' }}
    >
      <h3 className="font-semibold text-white mb-4">Stats Mini Card</h3>
      <div className="flex justify-around text-center">
        <div>
          <p className="text-2xl font-bold text-white">12</p>
          <p className="text-[10px] text-gray-400 uppercase tracking-wider">Check-ins</p>
        </div>
        <div>
          <p className="text-2xl font-bold text-white">5</p>
          <p className="text-[10px] text-gray-400 uppercase tracking-wider">Matches</p>
        </div>
        <div>
          <p className="text-2xl font-bold text-white">28</p>
          <p className="text-[10px] text-gray-400 uppercase tracking-wider">Reactions</p>
        </div>
      </div>
    </div>
  );

  const QuickLinksSection = () => (
    <div className="space-y-2" style={{ margin: '0 8px' }}>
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
          className="text-sm text-gray-400 hover:text-white transition-colors inline-flex items-center gap-1.5"
        >
          <Settings className="h-3.5 w-3.5" /> Account Settings
        </button>
      </div>
    </div>
  );

  return (
    <div className="profile-page animate-fade-in px-2 py-4 lg:px-6 max-w-3xl mx-auto">
      
      <CurrentlyAtBanner />
      
      <div className="space-y-4">
        <IdentityCard />
        
        <ModesRow />
        
        <TonightsLookCard />
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <PhotoGalleryCard />
          <AboutMeCard />
        </div>
        
        <StatsMiniCard />
        
        <QuickLinksSection />
      </div>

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

      <ProfileEditModal 
        show={showEditModal} 
        onClose={() => setShowEditModal(false)} 
        currentUser={userProfile || null} 
        currentCheckIn={currentCheckIn} 
        onSuccess={handleEditSuccess} 
      />

      {showStoryViewer && enrichedStories.length > 0 && (
        <StoryViewerOverlay
          stories={enrichedStories}
          initialIndex={storyViewerIndex}
          currentUser={userProfile}
          onClose={() => setShowStoryViewer(false)}
        />
      )}

      {peekStory && (
        <StoryPeekPreview story={peekStory} position={peekPosition} />
      )}
    </div>
  );
}
