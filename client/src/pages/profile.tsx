/* VenueVue Profile Page — Stack Summary:
   Router: wouter
   Styling: Tailwind CSS + shadcn/ui
   Data: TanStack Query + PostgreSQL via Drizzle ORM
   Files touched: client/src/pages/profile.tsx, client/src/index.css
*/

import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getCurrentUser, getVenue, toggleDatingMode, updateUserProfile, getStories } from "@/lib/api";
import { MapPin, Heart, Briefcase, Camera, Clock, ExternalLink, Users, Check, MessageCircle, MoreHorizontal, Plus, GraduationCap, PartyPopper, X } from "lucide-react";
import ProfileEditModal from "@/components/profile-edit-modal";
import StoryViewerOverlay, { StoryPeekPreview } from "@/components/story-viewer-overlay";
import { Skeleton } from "@/components/ui/skeleton";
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
  { id: 'Dating', label: 'Dating', icon: Heart, color: 'dating' },
  { id: 'Business', label: 'Business', icon: Briefcase, color: 'business' },
  { id: 'Academic', label: 'Academic', icon: GraduationCap, color: 'academic' },
  { id: 'Social', label: 'Social', icon: PartyPopper, color: 'social' },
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
    <div className="profile-page min-h-screen flex items-start justify-center p-6 text-white animate-fade-in">
      <div className="w-full max-w-[420px] space-y-6">
      
      {/* (1) CurrentlyAtBannerCard */}
      {currentCheckIn && currentVenue && (
        <div 
          data-testid="profile-currently-at"
          className="rounded-card bg-gradient-to-r from-pink-500/40 to-orange-400/40 p-5 shadow-mid backdrop-blur-md"
        >
          <div className="flex justify-between items-center">
            <div>
              <p className="text-sm opacity-80">📍 Currently at</p>
              <h2 className="text-xl font-medium">{currentVenue.name}</h2>
              <p className="text-xs opacity-70">Checked in {currentCheckIn.createdAt ? formatTimeAgo(new Date(currentCheckIn.createdAt)) : ""} • {countdown}</p>
            </div>
            <button 
              onClick={() => setLocation(`/venue/${currentVenue.id}`)}
              className="px-3 py-2 rounded-full bg-black/30 border border-white/10"
            >
              View ↗
            </button>
          </div>
        </div>
      )}

      {/* (2) Identity Card */}
      <div 
        data-testid="profile-identity"
        className="rounded-card bg-glass p-5 shadow-mid backdrop-blur-md"
      >
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-cyan-400 to-pink-500 p-[2px]">
            {userProfile?.profilePictureUrl ? (
              <img src={userProfile.profilePictureUrl} alt={userProfile.username} className="w-full h-full rounded-full object-cover" />
            ) : (
              <div className="w-full h-full rounded-full bg-black flex items-center justify-center">
                <span className="text-2xl font-bold text-gray-300 uppercase">
                  {(userProfile?.username || 'U').charAt(0)}
                </span>
              </div>
            )}
          </div>
          <div>
            <h3 className="text-lg">{userProfile?.username || 'User'}{userProfile?.age ? `, ${userProfile.age}` : ''}</h3>
            <p className="text-sm opacity-70">📍 {userProfile?.city || 'No location set'}</p>
          </div>
        </div>

        {userProfile?.bio && (
          <p className="mt-3 opacity-80">{userProfile.bio}</p>
        )}

        <div className="flex justify-between text-xs mt-4 opacity-70">
          <span>12 CHECK-INS</span>
          <span>5 MATCHES</span>
          <span>28 REACTIONS</span>
        </div>

        <div className="flex gap-3 mt-4">
          <button 
            onClick={() => setShowEditModal(true)} 
            className="flex-1 rounded-full border border-white/10 py-2"
          >
            Edit Profile
          </button>
          <button 
            onClick={() => currentCheckIn ? setLocation(`/venue/${currentCheckIn.venueId}`) : setLocation('/venues')}
            className="flex-1 rounded-full bg-gradient-to-r from-cyan-400 to-teal-400 text-black py-2 shadow-high"
          >
            {currentCheckIn ? 'View Venue' : 'Check In'}
          </button>
        </div>
      </div>

      {/* (3) Mode Toggle */}
      <div 
        data-testid="profile-mode-toggle"
        className="rounded-card bg-glass p-4 shadow-low backdrop-blur-md flex justify-between"
      >
        {PROFILE_MODES.map((mode) => {
          const isActive = profileModes.includes(mode.id);
          return (
            <button
              key={mode.id}
              onClick={() => toggleProfileMode(mode.id)}
              disabled={profileModeMutation.isPending}
              aria-pressed={isActive}
              className={isActive
                ? "px-4 py-2 rounded-full bg-cyan-400/20 border border-cyan-400 shadow-high"
                : "px-4 py-2 rounded-full border border-white/10 opacity-70"
              }
            >
              {mode.label}
            </button>
          );
        })}
      </div>

      {/* (4) Tonight's Look */}
      <TonightsLookCard 
        enrichedStories={enrichedStories}
        currentCheckIn={currentCheckIn}
        handleStoryLongPressStart={handleStoryLongPressStart}
        handleStoryLongPressEnd={handleStoryLongPressEnd}
        handleStoryClick={handleStoryClick}
        toast={toast}
      />

      {/* (5) Photo Gallery */}
      <PhotoGalleryCard 
        userProfile={userProfile}
        galleryTab={galleryTab}
        setGalleryTab={setGalleryTab}
        setSelectedPhoto={setSelectedPhoto}
        toast={toast}
      />

      {/* (6) About Me */}
      <AboutMeCard userProfile={userProfile} profileModes={profileModes} />

      {/* Photo lightbox dialog */}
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
    if (storyUploadRef.current) storyUploadRef.current.value = '';
  };
  
  return (
    <div 
      data-testid="profile-tonights-look"
      className="rounded-card bg-glass p-4 shadow-low backdrop-blur-md"
    >
      <h4 className="mb-3 opacity-80">Tonight's Look · 24h</h4>
      
      <div className="flex gap-3">
          {enrichedStories.map((story, index) => (
            <button
              key={story.id}
              className="w-24 h-24 rounded-xl bg-black/40 flex items-end p-2 text-xs overflow-hidden relative"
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
                className="absolute inset-0 w-full h-full object-cover"
              />
              <span className="relative z-10 bg-black/50 px-1 rounded text-[10px]">
                {formatCountdown(new Date(story.expiresAt))}
              </span>
            </button>
          ))}
          <button
            onClick={() => storyUploadRef.current?.click()}
            className="w-24 h-24 rounded-xl bg-black/40 flex items-center justify-center text-xs border-2 border-dashed border-white/20"
          >
            + Upload
          </button>
          <input
            ref={storyUploadRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleStoryUpload}
            className="hidden"
          />
        </div>
    </div>
  );
}

function PhotoGalleryCard({ 
  userProfile, 
  galleryTab, 
  setGalleryTab, 
  setSelectedPhoto,
  toast 
}: {
  userProfile: UserType | undefined;
  galleryTab: string;
  setGalleryTab: (tab: string) => void;
  setSelectedPhoto: (photo: string | null) => void;
  toast: any;
}) {
  const galleryUploadRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  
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
    if (galleryUploadRef.current) galleryUploadRef.current.value = '';
    if (cameraRef.current) cameraRef.current.value = '';
  };
  
  const photos = userProfile?.photoGallery || [];
  
  return (
    <div 
      data-testid="profile-photo-gallery"
      className="rounded-card bg-glass p-4 shadow-low backdrop-blur-md"
    >
      <h4 className="mb-3 opacity-80">Photo Gallery</h4>
      <div className="grid grid-cols-3 gap-3">
        <button
          onClick={() => galleryUploadRef.current?.click()}
          className="h-24 rounded-xl bg-black/40 flex items-center justify-center text-xs border-2 border-dashed border-white/20"
        >
          + Upload
        </button>
        <input
          ref={galleryUploadRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleGalleryUpload}
          className="hidden"
          data-testid="gallery-upload-input"
        />
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleGalleryUpload}
          className="hidden"
        />
        {photos.slice(0, 5).map((photo, index) => (
          <button 
            key={index} 
            className="h-24 rounded-xl bg-black/40 flex items-center justify-center text-xs overflow-hidden"
            onClick={() => setSelectedPhoto(photo)}
          >
            <img 
              src={photo} 
              alt={`Photo ${index + 1}`} 
              className="w-full h-full object-cover"
            />
          </button>
        ))}
        {photos.length === 0 && (
          <>
            <div className="h-24 rounded-xl bg-black/40 flex items-center justify-center text-xs">Photo</div>
            <div className="h-24 rounded-xl bg-black/40 flex items-center justify-center text-xs">Photo</div>
          </>
        )}
      </div>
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
  const fields = [
    { label: 'Occupation', value: userProfile?.occupation },
    { label: 'Relationship', value: userProfile?.relationshipStatus },
    { label: 'Languages', value: userProfile?.languages?.join(', ') },
    { label: 'Music Taste', value: userProfile?.favoriteMusic },
    { label: 'Interests', value: userProfile?.interests?.join(', ') },
    { label: 'Looking for', value: userProfile?.lookingFor?.join(', ') },
    { label: 'Here for', value: profileModes.length > 0 ? profileModes.join(', ') : null },
    { label: 'Cities visited', value: userProfile?.citiesTraveled?.join(', ') },
    { label: 'Likes', value: userProfile?.funFact },
    { label: 'Dislikes', value: userProfile?.dislikes },
  ].filter(f => f.value);
  
  const chips = ['Cocktails', 'Photography', 'Festivals', 'Networking', 'Vibes'];
  
  return (
    <div 
      data-testid="profile-about-me"
      className="rounded-card bg-glass p-4 shadow-low backdrop-blur-md"
    >
      <h4 className="mb-2 opacity-80">About Me</h4>
      <p className="text-sm opacity-70">Occupation: {userProfile?.occupation || 'Not set'}</p>
      <p className="text-sm opacity-70">Relationship: {userProfile?.relationshipStatus || 'Not set'}</p>
      <p className="text-sm opacity-70">Languages: {userProfile?.languages?.join(', ') || 'Not set'}</p>
      <p className="text-sm opacity-70">Music: {userProfile?.favoriteMusic || 'Not set'}</p>

      <div className="flex flex-wrap gap-2 mt-3">
        {(userProfile?.interests || ['Cocktails', 'Photography', 'Festivals', 'Networking']).map((interest) => (
          <span key={interest} className="px-3 py-1 rounded-full border border-white/10 text-xs">
            {interest}
          </span>
        ))}
      </div>
    </div>
  );
}
