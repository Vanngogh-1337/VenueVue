import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { X, Heart, ThumbsUp, Laugh, ChevronLeft, ChevronRight, UserPlus, UserCheck, Loader2 } from "lucide-react";
import { followUser, unfollowUser, getFollowStatus } from "@/lib/api";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Story, User } from "@shared/schema";

interface EnrichedStory extends Story {
  username?: string;
  userProfilePicture?: string;
  authorDisplayName?: string;
  authorUsername?: string;
  authorProfilePictureUrl?: string | null;
}

interface StoryViewerOverlayProps {
  stories: EnrichedStory[];
  initialIndex?: number;
  currentUser?: User | null;
  onClose: () => void;
  onReaction?: (storyId: number, reaction: string) => void;
}

function formatTimeLeft(expiresAt: Date | string): string {
  const timeLeft = Math.max(0, new Date(expiresAt).getTime() - Date.now());
  if (timeLeft <= 0) return "Expired";
  const hours = Math.floor(timeLeft / (1000 * 60 * 60));
  const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));
  if (hours > 0) return `${hours}h ${minutes}m left`;
  return `${minutes}m left`;
}

export default function StoryViewerOverlay({
  stories,
  initialIndex = 0,
  currentUser,
  onClose,
  onReaction
}: StoryViewerOverlayProps) {
  const { toast } = useToast();
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const progressInterval = useRef<NodeJS.Timeout | null>(null);
  const STORY_DURATION = 5000;

  const currentStory = stories[currentIndex];
  const storyUserId = currentStory?.userId;
  const isOwnStory = currentUser?.id === storyUserId;

  const { data: followStatus } = useQuery({
    queryKey: ['/api/follow/status', storyUserId],
    queryFn: () => getFollowStatus(storyUserId!),
    enabled: !!storyUserId && !isOwnStory,
  });

  const followMutation = useMutation({
    mutationFn: () => followStatus?.isFollowing ? unfollowUser(storyUserId!) : followUser(storyUserId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/follow/status', storyUserId] });
      queryClient.invalidateQueries({ queryKey: ['/api/followers'] });
      queryClient.invalidateQueries({ queryKey: ['/api/following'] });
      toast({
        title: followStatus?.isFollowing ? "Unfollowed" : "Following",
        description: followStatus?.isFollowing 
          ? `You unfollowed ${currentStory?.username}`
          : `You are now following ${currentStory?.username}`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    if (isPaused || !currentStory) return;

    const startTime = Date.now();
    
    progressInterval.current = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const newProgress = (elapsed / STORY_DURATION) * 100;
      
      if (newProgress >= 100) {
        if (currentIndex < stories.length - 1) {
          setCurrentIndex(prev => prev + 1);
          setProgress(0);
        } else {
          onClose();
        }
      } else {
        setProgress(newProgress);
      }
    }, 50);

    return () => {
      if (progressInterval.current) {
        clearInterval(progressInterval.current);
      }
    };
  }, [currentIndex, isPaused, stories.length, onClose, currentStory]);

  const goToNext = () => {
    if (currentIndex < stories.length - 1) {
      setCurrentIndex(prev => prev + 1);
      setProgress(0);
    } else {
      onClose();
    }
  };

  const goToPrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(prev => prev - 1);
      setProgress(0);
    }
  };

  const handleReaction = (reaction: string) => {
    if (onReaction && currentStory) {
      onReaction(currentStory.id, reaction);
    }
  };

  if (!currentStory) return null;

  return (
    <div 
      data-testid="story-viewer"
      className="fixed inset-0 z-50 flex items-center justify-center"
      onClick={onClose}
    >
      {/* Blur background */}
      <div className="absolute inset-0 bg-black/80 backdrop-blur-md" />
      
      {/* Story card container */}
      <div 
        className="relative w-full max-w-md mx-4 aspect-[9/16] max-h-[85vh] rounded-3xl overflow-hidden"
        style={{
          background: 'hsl(225, 14%, 11%)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.05)',
        }}
        onClick={(e) => e.stopPropagation()}
        onMouseDown={() => setIsPaused(true)}
        onMouseUp={() => setIsPaused(false)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={() => setIsPaused(true)}
        onTouchEnd={() => setIsPaused(false)}
      >
        {/* Progress bars */}
        <div data-testid="story-progress-bar" className="absolute top-0 left-0 right-0 z-20 flex gap-1 p-3">
          {stories.map((_, idx) => (
            <div
              key={idx}
              className="flex-1 h-0.5 rounded-full overflow-hidden"
              style={{ background: 'rgba(255, 255, 255, 0.2)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-100"
                style={{
                  background: 'rgba(255, 255, 255, 0.9)',
                  width: idx < currentIndex ? '100%' : idx === currentIndex ? `${progress}%` : '0%'
                }}
              />
            </div>
          ))}
        </div>

        {/* Header */}
        <div className="absolute top-8 left-0 right-0 z-20 px-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-cyan-400/50">
              {currentStory.userProfilePicture ? (
                <img 
                  src={currentStory.userProfilePicture} 
                  alt="" 
                  className="w-full h-full object-cover" 
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-cyan-500 to-purple-600 flex items-center justify-center">
                  <span className="text-white text-sm font-bold">
                    {currentStory.username?.charAt(0).toUpperCase() || 'U'}
                  </span>
                </div>
              )}
            </div>
            <div>
              <p className="text-white font-semibold text-sm flex items-center gap-2">
                {currentStory.authorDisplayName || currentStory.username || 'User'}
                {!isOwnStory && storyUserId && (
                  <button
                    data-testid="story-follow-pill"
                    onClick={(e) => {
                      e.stopPropagation();
                      followMutation.mutate();
                    }}
                    disabled={followMutation.isPending}
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors ${
                      followStatus?.isFollowing
                        ? 'bg-cyan-500/30 text-cyan-300 border border-cyan-400/50'
                        : 'bg-white/20 text-white hover:bg-white/30'
                    }`}
                  >
                    {followMutation.isPending ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : followStatus?.isFollowing ? (
                      <>
                        <UserCheck className="h-3 w-3" />
                        Following
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-3 w-3" />
                        Follow
                      </>
                    )}
                  </button>
                )}
              </p>
              <p className="text-white/60 text-xs flex items-center gap-2">
                <span>Tonight's Look</span>
                <span data-testid="story-timer" className="px-2 py-0.5 rounded-full bg-white/10 text-[10px]">
                  {formatTimeLeft(currentStory.expiresAt)}
                </span>
              </p>
            </div>
          </div>
          
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
          >
            <X className="h-5 w-5 text-white" />
          </button>
        </div>

        {/* Story image */}
        <img
          src={currentStory.imageUrl}
          alt="Story"
          className="w-full h-full object-cover"
        />

        {/* Gradient overlay for text */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/30 pointer-events-none" />

        {/* Navigation areas */}
        <button
          onClick={goToPrev}
          className="absolute left-0 top-1/4 bottom-1/4 w-1/3 z-10"
          style={{ background: 'transparent' }}
        />
        <button
          onClick={goToNext}
          className="absolute right-0 top-1/4 bottom-1/4 w-1/3 z-10"
          style={{ background: 'transparent' }}
        />

        {/* Navigation arrows (visible on hover) */}
        {currentIndex > 0 && (
          <button
            onClick={goToPrev}
            className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/30 hover:bg-black/50 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity z-20"
          >
            <ChevronLeft className="h-6 w-6 text-white" />
          </button>
        )}
        {currentIndex < stories.length - 1 && (
          <button
            onClick={goToNext}
            className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/30 hover:bg-black/50 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity z-20"
          >
            <ChevronRight className="h-6 w-6 text-white" />
          </button>
        )}

        {/* Caption */}
        {currentStory.caption && (
          <div className="absolute bottom-24 left-4 right-4 z-20">
            <p className="text-white text-sm">{currentStory.caption}</p>
          </div>
        )}

        {/* Reaction bar */}
        <div className="absolute bottom-0 left-0 right-0 z-20 p-4">
          <div className="flex items-center justify-center gap-4">
            <button
              data-testid="story-reaction-heart"
              onClick={() => handleReaction('heart')}
              className="w-12 h-12 rounded-full bg-white/10 hover:bg-pink-500/30 flex items-center justify-center transition-all hover:scale-110"
            >
              <Heart className="h-6 w-6 text-pink-400" />
            </button>
            <button
              data-testid="story-reaction-like"
              onClick={() => handleReaction('like')}
              className="w-12 h-12 rounded-full bg-white/10 hover:bg-cyan-500/30 flex items-center justify-center transition-all hover:scale-110"
            >
              <ThumbsUp className="h-6 w-6 text-cyan-400" />
            </button>
            <button
              data-testid="story-reaction-laugh"
              onClick={() => handleReaction('laugh')}
              className="w-12 h-12 rounded-full bg-white/10 hover:bg-yellow-500/30 flex items-center justify-center transition-all hover:scale-110"
            >
              <Laugh className="h-6 w-6 text-yellow-400" />
            </button>
            <button
              data-testid="story-reaction-fire"
              onClick={() => handleReaction('fire')}
              className="w-12 h-12 rounded-full bg-white/10 hover:bg-orange-500/30 flex items-center justify-center transition-all hover:scale-110"
            >
              <span className="text-2xl">🔥</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface PeekPreviewProps {
  story: EnrichedStory;
  position: { x: number; y: number };
}

export function StoryPeekPreview({ story, position }: PeekPreviewProps) {
  return (
    <div
      data-testid="story-preview-overlay"
      className="fixed z-[60] pointer-events-none"
      style={{
        left: position.x - 100,
        top: position.y - 180,
        transform: 'translateX(-50%)',
      }}
    >
      <div
        className="w-48 aspect-[3/4] rounded-2xl overflow-hidden"
        style={{
          background: 'hsl(225, 14%, 11%)',
          boxShadow: '0 20px 40px -10px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(0, 229, 255, 0.2), 0 0 30px rgba(0, 229, 255, 0.15)',
        }}
      >
        <img
          src={story.imageUrl}
          alt="Preview"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="absolute bottom-2 left-2 right-2">
          <p className="text-white text-xs font-medium truncate">{story.username}</p>
          {story.caption && (
            <p className="text-white/70 text-[10px] truncate">{story.caption}</p>
          )}
        </div>
      </div>
      {/* Tooltip pointer */}
      <div
        className="absolute left-1/2 -translate-x-1/2 -bottom-2 w-4 h-4 rotate-45"
        style={{ background: 'hsl(225, 14%, 11%)' }}
      />
    </div>
  );
}
