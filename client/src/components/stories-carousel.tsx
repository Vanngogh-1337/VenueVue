import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getStories } from "@/lib/api";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { X, ChevronLeft, ChevronRight, MapPin, Clock, Plus, Sparkles, Loader2 } from "lucide-react";
import type { Story, User, Venue } from "@shared/schema";
import { formatTimeAgo as i18nFormatTimeAgo, formatTimeRemaining } from '@/i18n/relativeTime';

interface EnrichedStory extends Story {
  user?: User & { displayName?: string };
  venue?: Venue;
  authorDisplayName?: string;
  authorUsername?: string;
  authorProfilePictureUrl?: string | null;
}

interface StoriesCarouselProps {
  venueId: number;
  isCheckedIn: boolean;
  onAddStory: () => void;
}

export default function StoriesCarousel({ venueId, isCheckedIn, onAddStory }: StoriesCarouselProps) {
  const [selectedStoryIndex, setSelectedStoryIndex] = useState<number | null>(null);
  const [showViewer, setShowViewer] = useState(false);

  const { data: stories = [], isLoading } = useQuery<EnrichedStory[]>({
    queryKey: ['/api/stories', venueId],
    queryFn: () => getStories({ venueId }),
    refetchInterval: 60000,
  });

  const activeStories = stories.filter(story => {
    const expiresAt = new Date(story.expiresAt);
    if (expiresAt <= new Date()) return false;
    if ((story as any).status === 'REJECTED') return false;
    return true;
  });

  const userStoriesMap = activeStories.reduce((acc, story) => {
    const userId = story.userId;
    if (!acc[userId]) {
      acc[userId] = [];
    }
    acc[userId].push(story);
    return acc;
  }, {} as Record<number, EnrichedStory[]>);

  const usersWithStories = Object.entries(userStoriesMap).map(([userId, userStories]) => ({
    userId: parseInt(userId),
    stories: userStories,
    latestStory: userStories[0],
    user: userStories[0].user,
  }));

  const allStoriesFlat = activeStories;

  const handleStoryClick = (userId: number) => {
    const storyIndex = allStoriesFlat.findIndex(s => s.userId === userId);
    if (storyIndex !== -1) {
      setSelectedStoryIndex(storyIndex);
      setShowViewer(true);
    }
  };

  const handlePrevStory = () => {
    if (selectedStoryIndex !== null && selectedStoryIndex > 0) {
      setSelectedStoryIndex(selectedStoryIndex - 1);
    }
  };

  const handleNextStory = () => {
    if (selectedStoryIndex !== null && selectedStoryIndex < allStoriesFlat.length - 1) {
      setSelectedStoryIndex(selectedStoryIndex + 1);
    } else {
      setShowViewer(false);
      setSelectedStoryIndex(null);
    }
  };

  const handleCloseViewer = () => {
    setShowViewer(false);
    setSelectedStoryIndex(null);
  };

  const formatTimeAgo = (date: Date) => {
    const diff = Date.now() - date.getTime();
    return i18nFormatTimeAgo(Math.max(0, diff));
  };

  const selectedStory = selectedStoryIndex !== null ? allStoriesFlat[selectedStoryIndex] : null;

  if (isLoading) {
    return (
      <div className="flex space-x-3 overflow-x-auto pb-2 scrollbar-hide">
        <div className="flex-shrink-0 flex flex-col items-center gap-1">
          <div className="w-16 h-16 rounded-full bg-gray-200 dark:bg-gray-700 animate-pulse" />
          <span className="text-xs text-gray-500">Add</span>
        </div>
        {[...Array(4)].map((_, i) => (
          <div key={i} className="flex-shrink-0 flex flex-col items-center gap-1">
            <div className="w-16 h-16 rounded-full bg-gray-200 dark:bg-gray-700 animate-pulse" />
            <div className="w-10 h-3 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <>
      <div className="flex space-x-3 overflow-x-auto pb-2 scrollbar-hide">
        <button
          onClick={onAddStory}
          className="flex-shrink-0 flex flex-col items-center gap-1 group"
        >
          <div className="relative w-16 h-16">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-700 dark:to-gray-600 flex items-center justify-center border-2 border-dashed border-gray-300 dark:border-gray-500 group-hover:border-primary transition-colors">
              <Plus className="h-6 w-6 text-gray-500 dark:text-gray-400 group-hover:text-primary transition-colors" />
            </div>
          </div>
          <span className="text-xs text-gray-600 dark:text-gray-400 font-medium">Your Look</span>
        </button>

        {usersWithStories.map(({ userId, stories: userStories, user, latestStory }) => {
          const displayName = latestStory?.authorDisplayName || user?.displayName || user?.username || 'User';
          return (
            <button
              key={userId}
              data-testid={`story-thumbnail-${userId}`}
              onClick={() => handleStoryClick(userId)}
              className="flex-shrink-0 flex flex-col items-center gap-1 group"
            >
              <div className="relative">
                <div className="w-16 h-16 rounded-full p-[3px] bg-gradient-to-tr from-pink-500 via-purple-500 to-orange-400">
                  <div className="w-full h-full rounded-full bg-white dark:bg-gray-900 p-[2px]">
                    {user?.profilePictureUrl ? (
                      <img
                        src={user.profilePictureUrl}
                        alt={displayName}
                        className="w-full h-full rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full rounded-full bg-gradient-to-br from-primary/80 to-teal-500 flex items-center justify-center text-white font-bold text-lg uppercase">
                        {displayName.charAt(0) || '?'}
                      </div>
                    )}
                  </div>
                </div>
                {userStories.some(s => (s as any).status === 'PROCESSING') && (
                  <div className="absolute inset-0 rounded-full flex items-center justify-center bg-black/30">
                    <Loader2 className="h-4 w-4 text-white animate-spin" />
                  </div>
                )}
                {userStories.length > 1 && (
                  <div className="absolute -bottom-1 -right-1 bg-primary text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center">
                    {userStories.length}
                  </div>
                )}
              </div>
              <span className="text-xs text-gray-700 dark:text-gray-300 font-medium max-w-14 truncate">
                {displayName}
              </span>
            </button>
          );
        })}

        {usersWithStories.length === 0 && (
          <div className="flex items-center justify-center w-full py-4 text-gray-500 dark:text-gray-400">
            <Sparkles className="h-4 w-4 mr-2" />
            <span className="text-sm">No stories yet. Share your look!</span>
          </div>
        )}
      </div>

      <Dialog open={showViewer} onOpenChange={(open) => !open && handleCloseViewer()}>
        <DialogContent className="max-w-lg p-0 border-0 overflow-hidden vv-sheet-panel" data-testid="story-viewer">
          {selectedStory && (() => {
            const storyDisplayName = selectedStory.authorDisplayName || selectedStory.user?.displayName || selectedStory.user?.username || 'User';
            return (
            <div className="relative h-[80vh] flex flex-col">
              <div className="absolute top-0 left-0 right-0 z-10 p-4 bg-gradient-to-b from-black/60 to-transparent">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {selectedStory.user?.profilePictureUrl ? (
                      <img
                        src={selectedStory.user.profilePictureUrl}
                        alt={storyDisplayName}
                        className="w-10 h-10 rounded-full object-cover border-2 border-white"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-teal-500 flex items-center justify-center text-white font-bold uppercase border-2 border-white">
                        {storyDisplayName.charAt(0) || '?'}
                      </div>
                    )}
                    <div>
                      <p className="text-white font-semibold text-sm">
                        {storyDisplayName}
                      </p>
                      <div className="flex items-center gap-2 text-white/70 text-xs">
                        <Clock className="h-3 w-3" />
                        <span data-testid="story-timer">{formatTimeRemaining(Math.max(0, new Date(selectedStory.expiresAt).getTime() - Date.now()))}</span>
                        {selectedStory.venue && (
                          <>
                            <span>•</span>
                            <MapPin className="h-3 w-3" />
                            <span>{selectedStory.venue.name}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleCloseViewer}
                    className="text-white hover:bg-white/20 rounded-full h-8 w-8 p-0"
                  >
                    <X className="h-5 w-5" />
                  </Button>
                </div>

                <div data-testid="story-progress-bar" className="mt-3 flex gap-1">
                  {allStoriesFlat.map((story, idx) => (
                    <div
                      key={story.id}
                      className={`h-0.5 flex-1 rounded-full ${
                        idx === selectedStoryIndex
                          ? 'bg-white'
                          : idx < (selectedStoryIndex || 0)
                          ? 'bg-white/70'
                          : 'bg-white/30'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex-1 flex items-center justify-center bg-black">
                {(selectedStory as any).mediaType === 'video' ? (
                  <video
                    src={selectedStory.imageUrl}
                    poster={(selectedStory as any).posterUrl || undefined}
                    autoPlay
                    playsInline
                    muted
                    className="max-w-full max-h-full object-contain"
                    onError={(e) => {
                      const target = e.currentTarget;
                      if (!target.dataset.retried) {
                        target.dataset.retried = '1';
                        target.load();
                      }
                    }}
                  />
                ) : (
                  <img
                    src={selectedStory.imageUrl}
                    alt={selectedStory.caption || 'Story'}
                    className="max-w-full max-h-full object-contain"
                    onError={(e) => {
                      const target = e.currentTarget;
                      if (!target.dataset.retried) {
                        target.dataset.retried = '1';
                        target.src = selectedStory.imageUrl;
                      } else {
                        target.style.display = 'none';
                      }
                    }}
                  />
                )}
              </div>

              {selectedStory.caption && (
                <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent">
                  <p className="text-white text-sm">{selectedStory.caption}</p>
                </div>
              )}

              {selectedStoryIndex !== null && selectedStoryIndex > 0 && (
                <button
                  onClick={handlePrevStory}
                  className="vv-glass-pill absolute left-2 top-1/2 -translate-y-1/2 w-10 h-10 p-0 flex items-center justify-center text-white transition-colors"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
              )}

              {selectedStoryIndex !== null && selectedStoryIndex < allStoriesFlat.length - 1 && (
                <button
                  onClick={handleNextStory}
                  className="vv-glass-pill absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 p-0 flex items-center justify-center text-white transition-colors"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              )}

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
    </>
  );
}
