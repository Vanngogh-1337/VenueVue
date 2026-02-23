import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { X, ChevronLeft, ChevronRight, UserPlus, UserCheck, Loader2, Send, Volume2, VolumeX, Gift } from "lucide-react";
import { followUser, unfollowUser, getFollowStatus } from "@/lib/api";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { Story, User } from "@shared/schema";
import { featureFlags } from '@/lib/featureFlags';
import { tryAwardFollowBadge } from '@/badges/badgeService';
import StoryPlayer from '@/components/story-player';
import type { StoryItem } from '@/components/story-player';
import { useSafeAreaMetrics } from '@/hooks/useSafeAreaMetrics';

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

const REACTION_EMOJIS = ['🔥', '😍', '😂', '😮', '👏'];

export default function StoryViewerOverlay({
  stories,
  initialIndex = 0,
  currentUser,
  onClose,
  onReaction
}: StoryViewerOverlayProps) {
  useEffect(() => {
    const scrollY = window.scrollY;
    document.body.style.top = `-${scrollY}px`;
    document.body.classList.add('vv-modal-open');
    const appRoot = document.getElementById('root');
    if (appRoot) appRoot.setAttribute('aria-hidden', 'true');
    return () => {
      document.body.classList.remove('vv-modal-open');
      document.body.style.top = '';
      window.scrollTo(0, scrollY);
      if (appRoot) appRoot.removeAttribute('aria-hidden');
    };
  }, []);

  if (featureFlags.enableMediaStackV1) {
    const storyItems: StoryItem[] = stories.map(s => ({
      id: s.id,
      type: ((s as any).mediaType === 'video' ? 'video' : 'image') as 'image' | 'video',
      url: s.imageUrl,
      posterUrl: (s as any).posterUrl || null,
      duration: (s as any).videoDuration || undefined,
      caption: s.caption,
      userId: s.userId,
      authorDisplayName: s.authorDisplayName || s.username,
      authorUsername: s.authorUsername || s.username,
      authorProfilePictureUrl: s.authorProfilePictureUrl || s.userProfilePicture,
      expiresAt: s.expiresAt,
      venueId: s.venueId ?? undefined,
      status: (s as any).status || 'READY',
    }));
    return createPortal(
      <div className="story-viewer-portal" style={{
        position: 'fixed',
        inset: 0,
        zIndex: 999999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(0,0,0,0.65)',
      }}>
        <StoryPlayer stories={storyItems} initialIndex={initialIndex} currentUser={currentUser} onClose={onClose} onReaction={onReaction} onDelete={(storyId) => {
          queryClient.invalidateQueries({ queryKey: ['/api/stories'] });
        }} />
      </div>,
      document.body
    );
  }

  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const safeArea = useSafeAreaMetrics();
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [reactionSentEmoji, setReactionSentEmoji] = useState<string | null>(null);
  const [timeLeftDisplay, setTimeLeftDisplay] = useState<string>('');
  const [isFallbackMuted, setIsFallbackMuted] = useState(false);
  const [showGiftTray, setShowGiftTray] = useState(false);
  const [giftSending, setGiftSending] = useState(false);
  const progressInterval = useRef<NodeJS.Timeout | null>(null);
  const progressRef = useRef(0);
  const holdTimerRef = useRef<NodeJS.Timeout | null>(null);
  const fallbackVideoRef = useRef<HTMLVideoElement>(null);
  const STORY_DURATION = 5000;

  const currentStory = stories[currentIndex];
  const storyUserId = currentStory?.userId;
  const isOwnStory = currentUser?.id === storyUserId;

  const { data: followStatus } = useQuery({
    queryKey: ['/api/follow/status', storyUserId],
    queryFn: () => getFollowStatus(storyUserId!),
    enabled: !!storyUserId && !isOwnStory,
  });

  const canInteract = !isOwnStory && (followStatus as any)?.isMutual;

  const followMutation = useMutation({
    mutationFn: () => followStatus?.isFollowing ? unfollowUser(storyUserId!) : followUser(storyUserId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/follow/status', storyUserId] });
      queryClient.invalidateQueries({ queryKey: ['/api/followers'] });
      queryClient.invalidateQueries({ queryKey: ['/api/following'] });
      if (!followStatus?.isFollowing) {
        tryAwardFollowBadge();
      }
      toast({
        title: followStatus?.isFollowing ? "Unfollowed" : "Following",
        description: followStatus?.isFollowing 
          ? `You unfollowed ${currentStory?.authorDisplayName || currentStory?.username}`
          : `You are now following ${currentStory?.authorDisplayName || currentStory?.username}`,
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

  const reactionMutation = useMutation({
    mutationFn: async (emoji: string) => {
      const response = await apiRequest('POST', `/api/stories/${currentStory?.id}/react`, { emoji });
      return { emoji, ...(await response.json()) };
    },
    onSuccess: (data: { emoji: string }) => {
      setReactionSentEmoji(data.emoji);
      setTimeout(() => setReactionSentEmoji(null), 1500);
      toast({
        title: "Sent!",
        description: "Your reaction has been sent",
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

  const { data: giftCatalog = [] } = useQuery({
    queryKey: ['/api/gifts/catalog'],
    enabled: showGiftTray && canInteract,
  });

  const giftSendMutation = useMutation({
    mutationFn: async ({ giftId, receiverId }: { giftId: string; receiverId: number }) => {
      const response = await apiRequest('POST', '/api/gifts/send', { giftId, receiverId });
      return response.json();
    },
    onSuccess: (data: any) => {
      setShowGiftTray(false);
      toast({
        title: "Gift Sent! 🎁",
        description: `Your gift was delivered successfully`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Couldn't send gift",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSendGift = (giftId: string) => {
    if (!storyUserId || giftSending) return;
    setGiftSending(true);
    giftSendMutation.mutate(
      { giftId, receiverId: storyUserId },
      { onSettled: () => setGiftSending(false) }
    );
  };

  const replyMutation = useMutation({
    mutationFn: async (text: string) => {
      const response = await apiRequest('POST', `/api/stories/${currentStory?.id}/reply`, { text });
      return response.json();
    },
    onSuccess: (data: any) => {
      setReplyText('');
      if (data.messageType === 'request') {
        toast({
          title: "Message request sent",
          description: "The story author will see your message in their requests",
        });
      } else {
        toast({
          title: "Reply sent!",
          description: "Your reply has been delivered",
        });
      }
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
    const startProgress = progressRef.current;
    const remainingDuration = STORY_DURATION * (1 - startProgress / 100);
    
    progressInterval.current = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const newProgress = startProgress + (elapsed / remainingDuration) * (100 - startProgress);
      
      if (newProgress >= 100) {
        progressRef.current = 0;
        if (currentIndex < stories.length - 1) {
          setCurrentIndex(prev => prev + 1);
          setProgress(0);
        } else {
          onClose();
        }
      } else {
        progressRef.current = newProgress;
        setProgress(newProgress);
      }
    }, 50);

    return () => {
      if (progressInterval.current) {
        clearInterval(progressInterval.current);
      }
    };
  }, [currentIndex, isPaused, stories.length, onClose, currentStory]);

  useEffect(() => {
    progressRef.current = 0;
    setProgress(0);
  }, [currentIndex]);

  useEffect(() => {
    if (!currentStory?.expiresAt) return;
    
    const updateTimeLeft = () => {
      setTimeLeftDisplay(formatTimeLeft(currentStory.expiresAt));
    };
    
    updateTimeLeft();
    const interval = setInterval(updateTimeLeft, 60000);
    
    return () => clearInterval(interval);
  }, [currentStory?.expiresAt, currentIndex]);

  const handlePause = () => {
    setIsPaused(true);
  };

  const handleResume = () => {
    setIsPaused(false);
  };

  const goToNext = () => {
    progressRef.current = 0;
    if (currentIndex < stories.length - 1) {
      setCurrentIndex(prev => prev + 1);
      setProgress(0);
    } else {
      onClose();
    }
  };

  const goToPrev = () => {
    progressRef.current = 0;
    if (currentIndex > 0) {
      setCurrentIndex(prev => prev - 1);
      setProgress(0);
    }
  };

  const handleReaction = (emoji: string) => {
    reactionMutation.mutate(emoji);
    if (onReaction && currentStory) {
      onReaction(currentStory.id, emoji);
    }
  };

  const handleReply = () => {
    if (replyText.trim()) {
      replyMutation.mutate(replyText.trim());
    }
  };

  const handleReplyKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleReply();
    }
  };

  const getAuthorDisplayName = () => {
    return currentStory?.authorDisplayName || currentStory?.username || 'User';
  };

  if (!currentStory) return null;

  const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 768;

  return (
    <div 
      data-testid="story-viewer"
      data-story-overlay="true"
      className="fixed inset-0 z-[999999] flex flex-col"
      style={{ touchAction: 'none', overscrollBehavior: 'none' }}
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black" />
      
      <div 
        data-testid="story-hold-area"
        data-story-viewer
        className={isMobileViewport
          ? "relative flex-1 w-full overflow-hidden"
          : "relative w-full max-w-md mx-auto my-auto aspect-[9/16] rounded-3xl overflow-hidden"
        }
        style={isMobileViewport
          ? { background: 'hsl(225, 14%, 11%)' }
          : {
              background: 'hsl(225, 14%, 11%)',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.05)',
              maxHeight: 'calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 24px)',
            }
        }
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => {
          holdTimerRef.current = setTimeout(() => {
            setIsPaused(true);
          }, 200);
        }}
        onPointerUp={(e) => {
          if (holdTimerRef.current) {
            clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
          }
          if (isPaused) {
            setIsPaused(false);
            return;
          }
          const rect = (e.target as HTMLElement).closest('[data-story-viewer]')?.getBoundingClientRect();
          if (rect) {
            const x = e.clientX - rect.left;
            if (x < rect.width * 0.3) {
              goToPrev();
            } else if (x > rect.width * 0.7) {
              goToNext();
            }
          }
        }}
        onPointerLeave={() => {
          if (holdTimerRef.current) {
            clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
          }
          if (isPaused) {
            setIsPaused(false);
          }
        }}
      >
        <div data-testid="story-progress-bar" className="absolute top-0 left-0 right-0 z-20 flex gap-1 p-3">
          {stories.map((story, idx) => (
            <div
              key={story.id}
              className="flex-1 h-0.5 rounded-full overflow-hidden"
              style={{ background: 'rgba(255, 255, 255, 0.2)' }}
            >
              <div
                className="h-full rounded-full transition-[width] duration-100"
                style={{
                  background: 'rgba(255, 255, 255, 0.9)',
                  width: idx < currentIndex ? '100%' : idx === currentIndex ? `${progress}%` : '0%'
                }}
              />
            </div>
          ))}
        </div>

        {isPaused && (
          <div 
            data-testid="story-paused-pill"
            className="vv-glass-pill absolute top-16 left-1/2 -translate-x-1/2 z-30"
          >
            <span className="text-white/90 text-sm font-medium">Paused</span>
          </div>
        )}

        <div className="absolute top-8 left-0 right-0 z-20 px-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              data-testid={`view-profile-btn-${storyUserId}`}
              onClick={(e) => {
                e.stopPropagation();
                if (storyUserId && !isOwnStory) {
                  onClose();
                  setLocation(`/u/${storyUserId}`);
                }
              }}
              className="w-10 h-10 rounded-full overflow-hidden border-2 border-cyan-400/50 cursor-pointer hover:border-cyan-400 transition-colors"
            >
              {currentStory.userProfilePicture || currentStory.authorProfilePictureUrl ? (
                <img 
                  src={currentStory.authorProfilePictureUrl || currentStory.userProfilePicture} 
                  alt="" 
                  className="w-full h-full object-cover" 
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-cyan-500 to-purple-600 flex items-center justify-center">
                  <span className="text-white text-sm font-bold">
                    {getAuthorDisplayName().charAt(0).toUpperCase()}
                  </span>
                </div>
              )}
            </button>
            <div>
              <div className="flex items-center gap-2">
                <button 
                  data-testid="story-author-name"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (storyUserId && !isOwnStory) {
                      onClose();
                      setLocation(`/u/${storyUserId}`);
                    }
                  }}
                  className="text-white font-semibold text-sm hover:underline cursor-pointer"
                >
                  {getAuthorDisplayName()}
                </button>
                {!isOwnStory && storyUserId && (
                  <button
                    data-testid="story-follow-pill"
                    onClick={(e) => {
                      e.stopPropagation();
                      followMutation.mutate();
                    }}
                    disabled={followMutation.isPending}
                    className={`vv-neon-bubble inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-medium transition-colors ${
                      followStatus?.isFollowing
                        ? ''
                        : ''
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
              </div>
              <p className="text-white/60 text-xs flex items-center gap-2">
                <span>Tonight's Look</span>
                <span data-testid="story-timer" className="px-2 py-0.5 rounded-full bg-white/10 text-[10px]">
                  {timeLeftDisplay || formatTimeLeft(currentStory.expiresAt)}
                </span>
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            {(currentStory as any).mediaType === 'video' && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsFallbackMuted(prev => !prev);
                  if (fallbackVideoRef.current) {
                    fallbackVideoRef.current.muted = !fallbackVideoRef.current.muted;
                  }
                }}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
              >
                {isFallbackMuted ? (
                  <VolumeX className="h-4 w-4 text-white" />
                ) : (
                  <Volume2 className="h-4 w-4 text-white" />
                )}
              </button>
            )}
            <button
              data-testid="story-overlay-close"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
            >
              <X className="h-5 w-5 text-white" />
            </button>
          </div>
        </div>

        {(currentStory as any).mediaType === 'video' ? (
          <video
            ref={fallbackVideoRef}
            src={currentStory.imageUrl}
            poster={(currentStory as any).posterUrl || undefined}
            autoPlay
            muted={isFallbackMuted}
            playsInline
            className="w-full h-full object-cover"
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
            src={currentStory.imageUrl}
            alt={currentStory.caption || 'Story'}
            className="w-full h-full object-cover"
            onError={(e) => {
              const target = e.currentTarget;
              if (!target.dataset.retried) {
                target.dataset.retried = '1';
                target.src = currentStory.imageUrl;
              } else {
                target.style.display = 'none';
              }
            }}
          />
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/30 pointer-events-none" />

        {reactionSentEmoji && (
          <div 
            data-testid="story-reaction-sent-animation"
            className="absolute inset-0 flex items-center justify-center z-30 pointer-events-none"
          >
            <div className="animate-bounce text-7xl" style={{ animation: 'reaction-float 1.5s ease-out forwards' }}>
              {reactionSentEmoji}
            </div>
          </div>
        )}
        <style>{`
          @keyframes reaction-float {
            0% { transform: scale(0.5); opacity: 0; }
            30% { transform: scale(1.3); opacity: 1; }
            60% { transform: scale(1); opacity: 1; }
            100% { transform: scale(1.5) translateY(-50px); opacity: 0; }
          }
        `}</style>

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

        {currentStory.caption && (
          <div className="absolute left-4 right-4 z-20" style={{ bottom: isMobileViewport ? '8px' : '36px' }}>
            <p className="text-white text-sm drop-shadow-lg">{currentStory.caption}</p>
          </div>
        )}
      </div>

      <div
        data-testid="story-reaction-row"
        className="relative z-20 w-full px-4 py-3 space-y-3"
        style={{
          background: 'rgba(0,0,0,0.85)',
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)',
          flexShrink: 0,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 overflow-x-auto no-scrollbar justify-center" data-testid="story-emoji-scroll-row">
          {REACTION_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              data-testid={`story-reaction-emoji-${emoji}`}
              onClick={(e) => {
                e.stopPropagation();
                handleReaction(emoji);
              }}
              disabled={reactionMutation.isPending}
              className="vv-neon-bubble w-11 h-11 min-w-[2.75rem] p-0 flex items-center justify-center transition-transform hover:scale-110 active:scale-95"
            >
              <span className="text-xl">{emoji}</span>
            </button>
          ))}
          {canInteract && !isOwnStory && (
            <button
              data-testid="story-gift-button"
              onClick={(e) => {
                e.stopPropagation();
                setShowGiftTray(!showGiftTray);
              }}
              className="vv-neon-bubble w-11 h-11 min-w-[2.75rem] p-0 flex items-center justify-center transition-transform hover:scale-110 active:scale-95"
            >
              <Gift className="w-5 h-5 text-pink-400" />
            </button>
          )}
        </div>

        {showGiftTray && canInteract && (
          <div
            data-testid="story-gift-tray"
            className="rounded-2xl p-3 space-y-2"
            style={{
              background: 'rgba(15, 15, 25, 0.85)',
              backdropFilter: 'blur(16px)',
              border: '1px solid rgba(255,255,255,0.08)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-white/70 text-xs font-medium">Send a Gift</span>
              <button
                onClick={() => setShowGiftTray(false)}
                className="text-white/40 hover:text-white/70 text-xs"
              >
                Close
              </button>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {(giftCatalog as any[]).length > 0 ? (
                (giftCatalog as any[]).slice(0, 8).map((gift: any) => (
                  <button
                    key={gift.giftId}
                    onClick={() => handleSendGift(gift.giftId)}
                    disabled={giftSending}
                    className="flex flex-col items-center gap-1 min-w-[60px] p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
                  >
                    <span className="text-2xl">{gift.emoji || '🎁'}</span>
                    <span className="text-[10px] text-white/60">{gift.label}</span>
                    <span className="text-[9px] text-cyan-400">{gift.costCredits}c</span>
                  </button>
                ))
              ) : (
                <div className="text-xs text-white/40 py-2 px-4">Loading gifts...</div>
              )}
            </div>
          </div>
        )}

        {!isOwnStory && (
          <div className="flex items-center gap-2">
            <Input
              data-testid="story-reply-input"
              type="text"
              placeholder="Reply..."
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              onKeyDown={handleReplyKeyDown}
              onFocus={handlePause}
              onBlur={handleResume}
              className="vv-glass-pill flex-1 text-white placeholder:text-white/50"
            />
            <Button
              data-testid="story-reply-send"
              size="icon"
              onClick={(e) => {
                e.stopPropagation();
                handleReply();
              }}
              disabled={!replyText.trim() || replyMutation.isPending}
              className="rounded-full bg-cyan-500 hover:bg-cyan-600 disabled:opacity-50"
            >
              {replyMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
        )}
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
      className="fixed z-[210] pointer-events-none"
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
          <p className="text-white text-xs font-medium truncate">{story.authorDisplayName || story.username}</p>
          {story.caption && (
            <p className="text-white/70 text-[10px] truncate">{story.caption}</p>
          )}
        </div>
      </div>
      <div
        className="absolute left-1/2 -translate-x-1/2 -bottom-2 w-4 h-4 rotate-45"
        style={{ background: 'hsl(225, 14%, 11%)' }}
      />
    </div>
  );
}
