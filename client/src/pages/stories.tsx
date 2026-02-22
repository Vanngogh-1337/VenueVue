import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { getStories } from "@/lib/api";
import { useLocation } from "wouter";
import { Input } from "@/components/ui/input";
import { Search, SlidersHorizontal, X, ChevronLeft, ChevronRight, MapPin, Clock, Sparkles, Plus, MoreVertical, Trash2, Building2, Film, Send, Loader2 } from "lucide-react";
import { CameraOverlay } from "@/features/camera/CameraOverlay";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from 'react-i18next';
import type { Story, User, Venue } from "@shared/schema";
import { featureFlags } from '@/lib/featureFlags';
import { formatTimeAgo as i18nFormatTimeAgo, formatTimeRemaining as i18nFormatTimeRemaining } from '@/i18n/relativeTime';
import StoryPlayer from '@/components/story-player';
import type { StoryItem } from '@/components/story-player';

interface EnrichedStory extends Story {
  user?: User & { displayName?: string; userType?: string };
  venue?: Venue;
  authorDisplayName?: string;
  authorUsername?: string;
  authorProfilePictureUrl?: string | null;
  posterUrl?: string | null;
}

type CategoryFilter = "all" | "users" | "venues" | "hot";

export default function Stories() {
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState("");
  const [venueFilter, setVenueFilter] = useState<string | null>(null);
  const [userFilter, setUserFilter] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [showFilters, setShowFilters] = useState(false);
  const [selectedStoryIndex, setSelectedStoryIndex] = useState<number | null>(null);
  const [showViewer, setShowViewer] = useState(false);
  const [showCameraOverlay, setShowCameraOverlay] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [dialogReplyText, setDialogReplyText] = useState("");

  const { user } = useAuth();
  const { toast } = useToast();

  const { data: allStories = [], isLoading, error } = useQuery<EnrichedStory[]>({
    queryKey: ['/api/stories'],
    queryFn: () => getStories(),
    refetchInterval: 60000,
  });

  const dialogReplyMutation = useMutation({
    mutationFn: async ({ storyId, text }: { storyId: number; text: string }) => {
      const res = await apiRequest('POST', `/api/stories/${storyId}/reply`, { text });
      return res.json();
    },
    onSuccess: (data: any) => {
      setDialogReplyText('');
      toast({
        title: data.messageType === 'request' ? "Message request sent" : "Reply sent!",
        description: data.messageType === 'request' ? "The story author will see your message in their requests" : "Your reply has been delivered",
      });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteStoryMutation = useMutation({
    mutationFn: async (storyId: number) => {
      const res = await apiRequest('DELETE', `/api/stories/${storyId}`);
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Story deleted",
        description: "The story has been removed",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/stories'] });
      handleCloseViewer();
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to delete story",
        description: error.message || "An error occurred",
        variant: "destructive",
      });
    },
  });

  const canDeleteStory = (story: EnrichedStory): boolean => {
    if (!user) return false;
    if (user.isAdmin) return true;
    if (story.userId === user.id) return true;
    return false;
  };

  const handleDeleteClick = () => {
    setShowDeleteConfirm(true);
  };

  const handleDeleteConfirm = () => {
    if (selectedStory) {
      deleteStoryMutation.mutate(selectedStory.id);
    }
    setShowDeleteConfirm(false);
  };

  // Filter out expired stories
  const activeStories = useMemo(() => {
    return allStories.filter(story => {
      const expiresAt = new Date(story.expiresAt);
      return expiresAt > new Date();
    });
  }, [allStories]);

  // Get unique venues and users
  const venues = useMemo(() => {
    const venueSet = new Map<number, Venue>();
    activeStories.forEach(story => {
      if (story.venue && story.venueId) {
        venueSet.set(story.venueId, story.venue);
      }
    });
    return Array.from(venueSet.values());
  }, [activeStories]);

  const users = useMemo(() => {
    const userSet = new Map<number, User>();
    activeStories.forEach(story => {
      if (story.user && story.userId) {
        userSet.set(story.userId, story.user);
      }
    });
    return Array.from(userSet.values());
  }, [activeStories]);

  // Apply filters and sort by time (newest first)
  const filteredStories = useMemo(() => {
    return activeStories
      .filter(story => {
        const matchesSearch = 
          (story.user?.username && story.user.username.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (story.caption && story.caption.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (story.venue?.name && story.venue.name.toLowerCase().includes(searchQuery.toLowerCase()));
        
        const matchesVenue = !venueFilter || story.venueId === parseInt(venueFilter);
        const matchesUser = !userFilter || story.userId === parseInt(userFilter);
        
        // Category filter logic
        let matchesCategory = true;
        if (categoryFilter === "users") {
          matchesCategory = story.userId !== null;
        } else if (categoryFilter === "venues") {
          matchesCategory = story.venueId !== null;
        }
        // "hot" and "all" show everything (sorted by recency)
        
        return matchesSearch && matchesVenue && matchesUser && matchesCategory;
      })
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  }, [activeStories, searchQuery, venueFilter, userFilter, categoryFilter]);

  interface StoryGroup {
    userId: number;
    displayName: string;
    username: string;
    profilePictureUrl: string | null;
    userType: string | null;
    stories: EnrichedStory[];
  }

  const groupedStories = useMemo(() => {
    const groups = new Map<number, StoryGroup>();
    filteredStories.forEach(story => {
      const uid = story.userId;
      if (!groups.has(uid)) {
        groups.set(uid, {
          userId: uid,
          displayName: story.authorDisplayName || story.user?.displayName || story.user?.username || 'Unknown',
          username: story.authorUsername || story.user?.username || '',
          profilePictureUrl: story.authorProfilePictureUrl || story.user?.profilePictureUrl || null,
          userType: story.user?.userType || null,
          stories: [],
        });
      }
      groups.get(uid)!.stories.push(story);
    });
    return Array.from(groups.values()).sort((a, b) => {
      const aLatest = new Date(a.stories[0].createdAt || 0).getTime();
      const bLatest = new Date(b.stories[0].createdAt || 0).getTime();
      return bLatest - aLatest;
    });
  }, [filteredStories]);

  const hasActiveFilters = venueFilter || userFilter || searchQuery || categoryFilter !== "all";

  const clearFilters = () => {
    setVenueFilter(null);
    setUserFilter(null);
    setSearchQuery("");
    setCategoryFilter("all");
  };

  const formatTimeAgo = (date: Date) => {
    const diff = Date.now() - date.getTime();
    return i18nFormatTimeAgo(Math.max(0, diff));
  };

  const formatTimeRemaining = (expiresAt: Date | string): string => {
    const timeLeft = Math.max(0, new Date(expiresAt).getTime() - Date.now());
    return i18nFormatTimeRemaining(timeLeft);
  };

  const handleStoryClick = (index: number) => {
    setSelectedStoryIndex(index);
    setShowViewer(true);
  };

  const handlePrevStory = () => {
    if (selectedStoryIndex !== null && selectedStoryIndex > 0) {
      setSelectedStoryIndex(selectedStoryIndex - 1);
    }
  };

  const handleNextStory = () => {
    if (selectedStoryIndex !== null && selectedStoryIndex < filteredStories.length - 1) {
      setSelectedStoryIndex(selectedStoryIndex + 1);
    } else {
      setShowViewer(false);
      setSelectedStoryIndex(null);
    }
  };

  const [selectedGroupUserId, setSelectedGroupUserId] = useState<number | null>(null);

  const handleCloseViewer = () => {
    setShowViewer(false);
    setSelectedStoryIndex(null);
    setSelectedGroupUserId(null);
  };

  const handleGroupStoryClick = (userId: number, storyIndex: number) => {
    setSelectedGroupUserId(userId);
    setSelectedStoryIndex(storyIndex);
    setShowViewer(true);
  };

  const selectedStory = selectedStoryIndex !== null ? filteredStories[selectedStoryIndex] : null;
  const [, setLocation] = useLocation();
  const [storyProgress, setStoryProgress] = useState(0);
  const progressIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearStoryTimer = () => {
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }
  };

  useEffect(() => {
    if (showViewer && selectedStoryIndex !== null) {
      setStoryProgress(0);
      clearStoryTimer();

      const currentStoryItem = filteredStories[selectedStoryIndex];
      const displayDuration = currentStoryItem?.mediaType === 'video' && currentStoryItem?.videoDuration
        ? currentStoryItem.videoDuration
        : 7;
      const steps = displayDuration * 10;
      
      progressIntervalRef.current = setInterval(() => {
        setStoryProgress(prev => {
          if (prev >= 100) {
            clearStoryTimer();
            setTimeout(() => handleNextStory(), 50);
            return 100;
          }
          return prev + (100 / steps);
        });
      }, 100);
    }

    return () => clearStoryTimer();
  }, [showViewer, selectedStoryIndex]);

  const handleUserClick = (userId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    handleCloseViewer();
    setLocation(`/u/${userId}`);
  };

  return (
    <div className="animate-fade-in vv-page-root">
      <div className="mb-8">
        <h2 className="text-headline mb-2">{t('stories.title')}</h2>
        <p className="text-caption mb-6">Discover what everyone's wearing tonight</p>
        
        <div className="space-y-4">
          <div className="flex gap-2">
            <div className="relative flex-1 vv-glass vv-glass-v3 rounded-full overflow-hidden">
              <Input
                placeholder="Search stories, users, venues..."
                className="bg-transparent border-0 focus:ring-0 focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 pl-12"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <div className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none z-10">
                <Search className="text-cyan-400/70 h-5 w-5" />
              </div>
            </div>
            <Button
              className={`vv-btn-outline rounded-2xl px-4 h-11 press-scale ${showFilters ? 'bg-cyan-500/10 border-cyan-400/50' : ''}`}
              onClick={() => setShowFilters(!showFilters)}
            >
              <SlidersHorizontal className="h-5 w-5" />
            </Button>
          </div>
          
          {/* Category Filter Chips */}
          <div className="flex gap-2 flex-wrap">
            <button
              data-testid="category-chip-all"
              onClick={() => setCategoryFilter("all")}
              className={`vv-btn-outline px-4 py-2 text-sm font-medium rounded-full transition-all ${
                categoryFilter === "all"
                  ? "bg-cyan-500/10 border-cyan-400/50 text-cyan-400"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              All
            </button>
            <button
              data-testid="category-chip-users"
              onClick={() => setCategoryFilter("users")}
              className={`vv-btn-outline px-4 py-2 text-sm font-medium rounded-full transition-all ${
                categoryFilter === "users"
                  ? "bg-cyan-500/10 border-cyan-400/50 text-cyan-400"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Users
            </button>
            <button
              data-testid="category-chip-venues"
              onClick={() => setCategoryFilter("venues")}
              className={`vv-btn-outline px-4 py-2 text-sm font-medium rounded-full transition-all ${
                categoryFilter === "venues"
                  ? "bg-cyan-500/10 border-cyan-400/50 text-cyan-400"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Venues
            </button>
            <button
              data-testid="category-chip-hot"
              onClick={() => setCategoryFilter("hot")}
              className={`vv-btn-outline px-4 py-2 text-sm font-medium rounded-full transition-all ${
                categoryFilter === "hot"
                  ? "bg-cyan-500/10 border-cyan-400/50 text-cyan-400"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Sparkles className="w-4 h-4 inline-block mr-1" />
              Hot Now
            </button>
          </div>
          
          {showFilters && (
            <div className="vv-sheet-panel space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-title">Filters</h3>
                {hasActiveFilters && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearFilters}
                    className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                  >
                    <X className="h-4 w-4 mr-1" />
                    Clear all
                  </Button>
                )}
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Filter by Venue
                  </label>
                  <Select value={venueFilter || "all"} onValueChange={(value) => setVenueFilter(value === "all" ? null : value)}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="All venues" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All venues</SelectItem>
                      {venues.map((venue) => (
                        <SelectItem key={venue.id} value={venue.id.toString()}>
                          {venue.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Filter by User
                  </label>
                  <Select value={userFilter || "all"} onValueChange={(value) => setUserFilter(value === "all" ? null : value)}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="All users" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All users</SelectItem>
                      {users.map((user) => (
                        <SelectItem key={user.id} value={user.id.toString()}>
                          {user.username}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}
          
          {hasActiveFilters && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-caption">Active filters:</span>
              {venueFilter && (
                <Badge variant="secondary" className="gap-1">
                  Venue: {venues.find(v => v.id === parseInt(venueFilter))?.name}
                  <X
                    className="h-3 w-3 cursor-pointer"
                    onClick={() => setVenueFilter(null)}
                  />
                </Badge>
              )}
              {userFilter && (
                <Badge variant="secondary" className="gap-1">
                  User: {users.find(u => u.id === parseInt(userFilter))?.username}
                  <X
                    className="h-3 w-3 cursor-pointer"
                    onClick={() => setUserFilter(null)}
                  />
                </Badge>
              )}
              {searchQuery && (
                <Badge variant="secondary" className="gap-1">
                  Search: "{searchQuery}"
                  <X
                    className="h-3 w-3 cursor-pointer"
                    onClick={() => setSearchQuery("")}
                  />
                </Badge>
              )}
              {categoryFilter !== "all" && (
                <Badge variant="secondary" className="gap-1">
                  Category: {categoryFilter === "hot" ? "Hot Now" : categoryFilter.charAt(0).toUpperCase() + categoryFilter.slice(1)}
                  <X
                    className="h-3 w-3 cursor-pointer"
                    onClick={() => setCategoryFilter("all")}
                  />
                </Badge>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Glass Tablet Rim Frame */}
      <div 
        className="vv-trim-frame vv-trim-frame--cyan" 
        data-testid="stories-rim"
      >
        <div 
          className="vv-glass vv-glass-v3 vv-glass-card p-4 md:p-6 rounded-[20px]"
          data-glass="true"
        >
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="vv-glass-v3 vv-glass-card overflow-hidden h-full animate-pulse" data-glass="true">
              <Skeleton className="h-56 w-full" />
              <div className="space-y-3">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="text-center py-16 vv-glass-v3 vv-glass-card" data-glass="true">
          <span className="text-6xl mb-4 block">😕</span>
          <p className="text-red-500 text-lg font-medium">Error loading stories</p>
          <p className="text-muted-foreground mt-2 mb-4">Please try again later</p>
          <Button variant="outline" onClick={() => queryClient.invalidateQueries({ queryKey: ['/api/stories'] })}>
            Try Again
          </Button>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between mb-4">
            <p className="text-caption">
              {filteredStories.length === 0 
                ? (hasActiveFilters ? "No stories match your filters" : "No stories yet")
                : `Showing ${filteredStories.length} story${filteredStories.length !== 1 ? 's' : ''}`}
            </p>
            {hasActiveFilters && filteredStories.length === 0 && (
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            )}
          </div>
          <div className="space-y-6 animate-stagger">
            <div
              data-testid="post-story-cta"
              className="cursor-pointer group"
              onClick={() => setShowCameraOverlay(true)}
            >
              <div className="vv-activity-card vv-trim-frame overflow-hidden transition-all duration-300">
                <div className="flex items-center gap-4 p-4">
                  <div className="w-14 h-14 rounded-full bg-gradient-to-br from-cyan-500/30 to-purple-500/30 flex items-center justify-center border-2 border-dashed border-cyan-400/50 group-hover:border-cyan-400 group-hover:shadow-[0_0_15px_rgba(0,255,255,0.4)] transition-all duration-300 flex-shrink-0">
                    <Plus className="w-7 h-7 text-cyan-400 group-hover:scale-110 transition-transform duration-200" />
                  </div>
                  <div>
                    <p className="text-base font-semibold text-foreground group-hover:text-cyan-400 transition-colors">
                      {t('stories.addStory')}
                    </p>
                    <p className="text-sm text-muted-foreground">Share your look</p>
                  </div>
                </div>
              </div>
            </div>

            {groupedStories.map((group) => (
              <div key={group.userId} data-testid={`story-group-${group.userId}`}>
                <div className="flex items-center gap-3 mb-3">
                  {group.profilePictureUrl ? (
                    <img
                      src={group.profilePictureUrl}
                      alt={group.displayName}
                      className="w-10 h-10 rounded-full object-cover ring-2 ring-cyan-400/30"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-teal-500 flex items-center justify-center text-white font-bold text-sm ring-2 ring-cyan-400/30">
                      {group.displayName.charAt(0) || '?'}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="font-semibold text-foreground text-sm truncate">{group.displayName}</p>
                      {featureFlags.enableMediaFixV2 && group.userType === 'venue' && (
                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 gap-0.5 bg-purple-500/20 text-purple-400 border-purple-500/30 shrink-0">
                          <Building2 className="h-2.5 w-2.5" />
                          Venue
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {group.stories.length} {group.stories.length === 1 ? 'story' : 'stories'}
                    </p>
                  </div>
                </div>

                <div
                  className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory [&::-webkit-scrollbar]:hidden"
                  style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' } as React.CSSProperties}
                >
                  {group.stories.map((story, storyIdx) => (
                    <div
                      key={story.id}
                      data-testid={`story-thumbnail-${story.id}`}
                      className="flex-shrink-0 w-[160px] cursor-pointer group/thumb hover-glow snap-start"
                      onClick={() => handleGroupStoryClick(group.userId, storyIdx)}
                    >
                      <div className="vv-activity-card overflow-hidden rounded-xl">
                        <div className="relative h-[220px] bg-gray-200 dark:bg-gray-700 overflow-hidden">
                          {story.mediaType === 'video' ? (
                            <video
                              src={story.imageUrl + '#t=0.5'}
                              className="w-full h-full object-cover group-hover/thumb:scale-110 transition-transform duration-200"
                              muted
                              playsInline
                              preload="metadata"
                              poster={story.posterUrl || undefined}
                            />
                          ) : (
                            <img
                              src={story.imageUrl}
                              alt={`${group.displayName}'s story`}
                              className="w-full h-full object-cover group-hover/thumb:scale-110 transition-transform duration-200"
                            />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                          {story.mediaType === 'video' && (
                            <div className="absolute top-2 left-2 bg-black/60 text-white text-[10px] px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                              <Film className="h-2.5 w-2.5" />
                              {story.videoDuration ? `${story.videoDuration}s` : 'Video'}
                            </div>
                          )}
                          <div className="absolute top-2 right-2 text-white text-[10px] bg-black/40 backdrop-blur-sm px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                            <Clock className="h-2.5 w-2.5" />
                            {formatTimeRemaining(story.expiresAt)}
                          </div>
                          <div className="absolute bottom-2 left-2 right-2">
                            {story.caption && (
                              <p className="text-white text-[11px] line-clamp-2 leading-tight" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.7)' }}>
                                {story.caption}
                              </p>
                            )}
                            {story.venue && (
                              <div className="flex items-center gap-1 text-white/70 text-[10px] mt-0.5">
                                <MapPin className="h-2.5 w-2.5 flex-shrink-0" />
                                <span className="truncate">{story.venue.name}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
        </div>
      </div>

      {/* Story Viewer - StoryPlayer when flag ON, Dialog when OFF */}
      {showViewer && featureFlags.enableMediaStackV1 ? (
        (() => {
          const viewerStories = selectedGroupUserId !== null
            ? filteredStories.filter(s => s.userId === selectedGroupUserId)
            : filteredStories;
          const storyItems: StoryItem[] = viewerStories.map(s => ({
            id: s.id,
            type: (s.mediaType === 'video' ? 'video' : 'image') as 'image' | 'video',
            url: s.imageUrl,
            posterUrl: s.posterUrl || null,
            duration: s.videoDuration || undefined,
            caption: s.caption,
            userId: s.userId,
            authorDisplayName: s.authorDisplayName,
            authorUsername: s.authorUsername,
            authorProfilePictureUrl: s.authorProfilePictureUrl,
            expiresAt: s.expiresAt,
            venueId: s.venueId ?? undefined,
            privacy: (s as any).privacy || 'public',
          }));
          return (
            <StoryPlayer
              stories={storyItems}
              initialIndex={selectedStoryIndex || 0}
              currentUser={user}
              onClose={handleCloseViewer}
              onDelete={(storyId) => {
                deleteStoryMutation.mutate(storyId);
              }}
            />
          );
        })()
      ) : (
      <Dialog open={showViewer} onOpenChange={(open) => !open && handleCloseViewer()}>
        <DialogContent className="story-viewer-modal max-w-md p-0 border-0 overflow-hidden rounded-3xl vv-sheet-panel" data-testid="story-viewer">
          {selectedStory && (() => {
            const viewerDisplayName = selectedStory.authorDisplayName || selectedStory.user?.displayName || selectedStory.user?.username || 'User';
            return (
            <div className="relative h-[85vh] max-h-[700px] flex flex-col bg-black">
              {/* Header with user info and close - glass bar styling */}
              <div className="absolute top-0 left-0 right-0 z-10 p-4 vv-glass-pill">
                <div className="flex items-center justify-between">
                  <button 
                    className="flex items-center gap-3 hover:opacity-80 transition-opacity"
                    onClick={(e) => selectedStory.userId && handleUserClick(selectedStory.userId, e)}
                  >
                    {selectedStory.user?.profilePictureUrl ? (
                      <img
                        src={selectedStory.user.profilePictureUrl}
                        alt={viewerDisplayName}
                        className="w-10 h-10 rounded-full object-cover ring-2 ring-cyan-400/50"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-500 to-purple-500 flex items-center justify-center text-white font-bold uppercase ring-2 ring-cyan-400/50">
                        {viewerDisplayName.charAt(0) || '?'}
                      </div>
                    )}
                    <div className="text-left">
                      <div className="flex items-center gap-1.5">
                        <p className="text-white font-semibold text-sm">
                          {viewerDisplayName}
                        </p>
                        {featureFlags.enableMediaFixV2 && selectedStory.user?.userType === 'venue' && (
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 gap-0.5 bg-purple-500/20 text-purple-300 border-purple-500/30">
                            <Building2 className="h-2.5 w-2.5" />
                            Venue
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-white/70 text-xs">
                        <Clock className="h-3 w-3" />
                        <span data-testid="story-timer">{formatTimeRemaining(selectedStory.expiresAt)}</span>
                        {selectedStory.venue && (
                          <>
                            <span>•</span>
                            <MapPin className="h-3 w-3" />
                            <span className="truncate max-w-[120px]">{selectedStory.venue.name}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </button>
                  <div className="flex items-center gap-1">
                    {canDeleteStory(selectedStory) && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-white hover:bg-white/20 rounded-full h-10 w-10 p-0"
                            data-testid="story-delete-btn"
                          >
                            <MoreVertical className="h-5 w-5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem 
                            onClick={handleDeleteClick}
                            className="text-red-500 focus:text-red-500 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            {t('stories.deleteStory')}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleCloseViewer}
                      className="text-white hover:bg-white/20 rounded-full h-10 w-10 p-0"
                    >
                      <X className="h-5 w-5" />
                    </Button>
                  </div>
                </div>

                {/* Animated Progress bar */}
                <div data-testid="story-progress-bar" className="mt-3 flex gap-1">
                  {filteredStories.map((_, idx) => (
                    <div
                      key={idx}
                      className="h-1 flex-1 rounded-full bg-white/20 overflow-hidden"
                    >
                      <div 
                        className="h-full bg-gradient-to-r from-cyan-400 to-purple-400 transition-all duration-100 ease-linear"
                        style={{
                          width: idx === selectedStoryIndex 
                            ? `${storyProgress}%` 
                            : idx < (selectedStoryIndex || 0) 
                              ? '100%' 
                              : '0%'
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Story Media */}
              <div className="flex-1 flex items-center justify-center bg-black">
                {selectedStory.mediaType === 'video' ? (
                  <video
                    src={selectedStory.imageUrl}
                    autoPlay
                    playsInline
                    className="max-w-full max-h-full object-contain"
                    poster={selectedStory.posterUrl || undefined}
                  />
                ) : (
                  <img
                    src={selectedStory.imageUrl}
                    alt="Story"
                    className="max-w-full max-h-full object-contain"
                  />
                )}
              </div>

              {/* Caption + Reply */}
              <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 via-black/60 to-transparent">
                {selectedStory.caption && (
                  <p className="text-white text-sm mb-2">{selectedStory.caption}</p>
                )}
                {selectedStory.userId !== user?.id && (
                  <div className="flex items-center gap-2">
                    <Input
                      type="text"
                      placeholder="Reply to story..."
                      value={dialogReplyText}
                      onChange={(e) => setDialogReplyText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && dialogReplyText.trim()) {
                          e.preventDefault();
                          dialogReplyMutation.mutate({ storyId: selectedStory.id, text: dialogReplyText.trim() });
                        }
                      }}
                      className="flex-1 bg-white/10 backdrop-blur-sm border-white/20 text-white placeholder:text-white/50 rounded-full h-9 text-sm"
                    />
                    <Button
                      size="icon"
                      onClick={() => {
                        if (dialogReplyText.trim()) {
                          dialogReplyMutation.mutate({ storyId: selectedStory.id, text: dialogReplyText.trim() });
                        }
                      }}
                      disabled={!dialogReplyText.trim() || dialogReplyMutation.isPending}
                      className="rounded-full bg-cyan-500 hover:bg-cyan-600 disabled:opacity-50 h-9 w-9 flex-shrink-0"
                    >
                      {dialogReplyMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                )}
              </div>

              {/* Navigation arrows - glass pill styling */}
              {selectedStoryIndex !== null && selectedStoryIndex > 0 && (
                <button
                  onClick={handlePrevStory}
                  className="absolute left-2 top-1/2 -translate-y-1/2 w-10 h-10 vv-glass-pill flex items-center justify-center text-white transition-colors hover:border-cyan-400/50"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
              )}

              {selectedStoryIndex !== null && selectedStoryIndex < filteredStories.length - 1 && (
                <button
                  onClick={handleNextStory}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 vv-glass-pill flex items-center justify-center text-white transition-colors hover:border-cyan-400/50"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              )}

              {/* Click zones for navigation */}
              <div
                className="absolute inset-0 z-0"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = e.clientX - rect.left;
                  const width = rect.width;
                  
                  if (x < width / 3) {
                    handlePrevStory();
                  } else if (x > (width * 2) / 3) {
                    handleNextStory();
                  }
                }}
              />
            </div>
            );
          })()}
        </DialogContent>
      </Dialog>
      )}

      {/* Camera Overlay for posting stories */}
      <CameraOverlay
        isOpen={showCameraOverlay}
        onClose={() => setShowCameraOverlay(false)}
        onStoryCreated={() => {
          queryClient.invalidateQueries({ queryKey: ['/api/stories'] });
        }}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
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
              onClick={handleDeleteConfirm}
              className="bg-red-500 hover:bg-red-600 text-white"
              data-testid="story-delete-confirm-btn"
            >
              {deleteStoryMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
