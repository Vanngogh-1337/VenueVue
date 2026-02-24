import { useState, useRef, useCallback, useEffect } from 'react';
import { X, Volume2, VolumeX, Loader2, Send, UserPlus, UserCheck, MoreVertical, Trash2, Music, Globe, Users, Lock } from 'lucide-react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { followUser, unfollowUser, getFollowStatus } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { getDebugParams } from '@/lib/featureFlags';
import { formatDuration } from '@/lib/mediaUtils';
import { formatTimeAgo as i18nFormatTimeAgo } from '@/i18n/relativeTime';
import { tryAwardFollowBadge } from '@/badges/badgeService';

export interface VideoVariant {
  label: string;
  url: string;
}

export interface StoryItem {
  id: number;
  type: 'image' | 'video';
  url: string;
  posterUrl?: string | null;
  duration?: number;
  caption?: string | null;
  userId: number;
  authorDisplayName?: string;
  authorUsername?: string;
  authorProfilePictureUrl?: string | null;
  expiresAt?: Date | string;
  venueId?: number;
  filterCss?: string;
  status?: 'PROCESSING' | 'READY' | 'REJECTED';
  privacy?: 'public' | 'followers' | 'private';
  videoVariants?: VideoVariant[] | null;
}

interface StoryPlayerProps {
  stories: StoryItem[];
  initialIndex?: number;
  currentUser?: any;
  onClose: () => void;
  onReaction?: (storyId: number, reaction: string) => void;
  onDelete?: (storyId: number) => void;
  isPaused?: boolean;
}

const IMAGE_DURATION = 6;
const SWIPE_DISMISS_THRESHOLD = 100;
const REACTION_EMOJIS = ['🔥', '😍', '😂', '😮', '👏'];

export default function StoryPlayer({ stories, initialIndex = 0, currentUser, onClose, onReaction, onDelete, isPaused: externalPaused }: StoryPlayerProps) {
  useEffect(() => {
    const scrollY = window.scrollY;
    document.body.style.top = `-${scrollY}px`;
    document.body.classList.add('vv-modal-open');
    return () => {
      document.body.classList.remove('vv-modal-open');
      document.body.style.top = '';
      window.scrollTo(0, scrollY);
    };
  }, []);

  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [progress, setProgress] = useState(0);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [remainingTime, setRemainingTime] = useState(0);
  const [showPaused, setShowPaused] = useState(false);
  const [translateY, setTranslateY] = useState(0);
  const [isDismissing, setIsDismissing] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [reactionSentEmoji, setReactionSentEmoji] = useState<string | null>(null);
  const [volume, setVolume] = useState(100);
  const [showSongPicker, setShowSongPicker] = useState(false);
  const [selectedSong, setSelectedSong] = useState<{id: string; title: string; artist: string} | null>(null);
  const [storyPrivacy, setStoryPrivacy] = useState<'public' | 'followers' | 'private'>('public');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [selectedQuality, setSelectedQuality] = useState<string | null>(null);
  const [showQualityMenu, setShowQualityMenu] = useState(false);

  const STUB_SONGS = [
    { id: 'stub:track1', title: 'Neon Nights', artist: 'DJ Pulse' },
    { id: 'stub:track2', title: 'City Lights', artist: 'Luna Wave' },
    { id: 'stub:track3', title: 'Summer Breeze', artist: 'Chill Factor' },
    { id: 'stub:track4', title: 'Midnight Drive', artist: 'Synthwave Co' },
    { id: 'stub:track5', title: 'Golden Hour', artist: 'Sunset Club' },
    { id: 'stub:track6', title: 'Electric Dreams', artist: 'Neon Arcade' },
    { id: 'stub:track7', title: 'Ocean Waves', artist: 'Coastal Vibes' },
    { id: 'stub:track8', title: 'Starlight', artist: 'Celestial' },
  ];

  const videoRef = useRef<HTMLVideoElement>(null);
  const rafRef = useRef<number>(0);
  const startTimeRef = useRef(0);
  const totalPausedRef = useRef(0);
  const pauseStartRef = useRef(0);
  const isPausedRef = useRef(false);
  const isBufferingRef = useRef(false);
  const currentIndexRef = useRef(currentIndex);
  const touchStartYRef = useRef<number | null>(null);
  const isSwiping = useRef(false);

  const { toast } = useToast();

  const currentStory = stories[currentIndex];
  const { freezeAnimations } = getDebugParams();
  const isOwnStory = currentUser?.id === currentStory?.userId;

  const { data: followStatus } = useQuery({
    queryKey: ['/api/follow/status', currentStory?.userId],
    queryFn: () => getFollowStatus(currentStory!.userId),
    enabled: !!currentStory?.userId && !isOwnStory,
  });

  const followMutation = useMutation({
    mutationFn: () => followStatus?.isFollowing ? unfollowUser(currentStory!.userId) : followUser(currentStory!.userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/follow/status', currentStory?.userId] });
      queryClient.invalidateQueries({ queryKey: ['/api/followers'] });
      queryClient.invalidateQueries({ queryKey: ['/api/following'] });
      if (!followStatus?.isFollowing) {
        tryAwardFollowBadge();
      }
      toast({
        title: followStatus?.isFollowing ? "Unfollowed" : "Following",
        description: followStatus?.isFollowing
          ? `You unfollowed ${currentStory?.authorDisplayName || currentStory?.authorUsername}`
          : `You are now following ${currentStory?.authorDisplayName || currentStory?.authorUsername}`,
      });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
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
      toast({ title: "Sent!", description: "Your reaction has been sent" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const replyMutation = useMutation({
    mutationFn: async (text: string) => {
      const response = await apiRequest('POST', `/api/stories/${currentStory?.id}/reply`, { text });
      return response.json();
    },
    onSuccess: (data: any) => {
      setReplyText('');
      if (data.messageType === 'request') {
        toast({ title: "Message request sent", description: "The story author will see your message in their requests" });
      } else {
        toast({ title: "Reply sent!", description: "Your reply has been delivered" });
      }
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (storyId: number) => {
      const res = await apiRequest('DELETE', `/api/stories/${storyId}`);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Story deleted", description: "The story has been removed" });
      queryClient.invalidateQueries({ queryKey: ['/api/stories'] });
      if (onDelete && currentStory) {
        onDelete(currentStory.id);
      }
      onClose();
    },
    onError: (error: Error) => {
      toast({ title: "Failed to delete", description: error.message, variant: "destructive" });
    },
  });

  const privacyMutation = useMutation({
    mutationFn: async (newPrivacy: 'public' | 'followers' | 'private') => {
      const res = await apiRequest('PATCH', `/api/stories/${currentStory?.id}/privacy`, { privacy: newPrivacy });
      return res.json();
    },
    onSuccess: (_data, newPrivacy) => {
      setStoryPrivacy(newPrivacy);
      queryClient.invalidateQueries({ queryKey: ['/api/stories'] });
      toast({ title: "Privacy updated", description: `Story is now ${newPrivacy}` });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  useEffect(() => {
    if (currentStory?.privacy) {
      setStoryPrivacy(currentStory.privacy);
    } else {
      setStoryPrivacy('public');
    }
    setShowDeleteConfirm(false);
    setSelectedQuality(null);
    setShowQualityMenu(false);
  }, [currentStory?.id, currentStory?.privacy]);

  const availableVariants = currentStory?.videoVariants?.filter((v): v is VideoVariant => !!v.url && !!v.label) || [];
  const activeVideoUrl = (() => {
    if (currentStory?.type !== 'video') return currentStory?.url || '';
    if (selectedQuality && availableVariants.length > 0) {
      const match = availableVariants.find(v => v.label === selectedQuality);
      if (match) return match.url;
    }
    return currentStory?.url || '';
  })();

  const handleQualityChange = useCallback((label: string) => {
    const video = videoRef.current;
    const currentTime = video?.currentTime || 0;
    setSelectedQuality(label);
    setShowQualityMenu(false);
    setTimeout(() => {
      if (videoRef.current) {
        videoRef.current.currentTime = currentTime;
        videoRef.current.play().catch(() => {});
      }
    }, 100);
  }, []);

  const getDuration = useCallback(() => {
    if (!currentStory) return IMAGE_DURATION;
    if (currentStory.type === 'video') {
      if (currentStory.duration && currentStory.duration > 0) {
        return currentStory.duration;
      }
      if (videoRef.current && videoRef.current.duration && isFinite(videoRef.current.duration)) {
        return videoRef.current.duration;
      }
      return 30;
    }
    return IMAGE_DURATION;
  }, [currentStory]);

  const stopAnimation = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
  }, []);

  const advance = useCallback(() => {
    stopAnimation();
    if (currentIndexRef.current < stories.length - 1) {
      const next = currentIndexRef.current + 1;
      currentIndexRef.current = next;
      setCurrentIndex(next);
    } else {
      onClose();
    }
  }, [stories.length, onClose, stopAnimation]);

  const startAnimation = useCallback(() => {
    if (freezeAnimations) return;

    startTimeRef.current = performance.now();
    totalPausedRef.current = 0;
    pauseStartRef.current = 0;

    const duration = getDuration();

    const tick = (now: number) => {
      if (isPausedRef.current || isBufferingRef.current) {
        rafRef.current = requestAnimationFrame(tick);
        return;
      }

      const elapsed = now - startTimeRef.current - totalPausedRef.current;
      const totalMs = duration * 1000;
      const p = Math.min(elapsed / totalMs, 1);
      setProgress(p);

      const remaining = Math.max(0, (totalMs - elapsed) / 1000);
      setRemainingTime(remaining);

      if (p >= 1) {
        advance();
      } else {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [getDuration, advance, freezeAnimations]);

  useEffect(() => {
    currentIndexRef.current = currentIndex;
    setProgress(0);
    setRemainingTime(getDuration());
    setIsBuffering(false);
    isBufferingRef.current = false;
    isPausedRef.current = false;
    setShowPaused(false);
    pauseStartRef.current = 0;
    totalPausedRef.current = 0;

    stopAnimation();

    if (currentStory?.status === 'PROCESSING') {
      return stopAnimation;
    }

    if (currentStory?.type === 'video' && videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current.play().catch(() => {});
    }

    startAnimation();

    return stopAnimation;
  }, [currentIndex]);

  useEffect(() => {
    if (currentStory?.status === 'REJECTED') {
      const timer = setTimeout(() => {
        advance();
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [currentIndex, currentStory?.status, advance]);

  useEffect(() => {
    const nextStory = stories[currentIndex + 1];
    if (!nextStory) return;

    const links: HTMLLinkElement[] = [];

    const mediaLink = document.createElement('link');
    mediaLink.rel = 'preload';
    mediaLink.as = nextStory.type === 'video' ? 'video' : 'image';
    mediaLink.href = nextStory.url;
    document.head.appendChild(mediaLink);
    links.push(mediaLink);

    if (nextStory.posterUrl) {
      const posterLink = document.createElement('link');
      posterLink.rel = 'preload';
      posterLink.as = 'image';
      posterLink.href = nextStory.posterUrl;
      document.head.appendChild(posterLink);
      links.push(posterLink);
    }

    return () => {
      links.forEach(link => {
        if (link.parentNode) link.parentNode.removeChild(link);
      });
    };
  }, [currentIndex, stories]);

  const handleHoldStart = useCallback(() => {
    if (isPausedRef.current) return;
    isPausedRef.current = true;
    setShowPaused(true);
    pauseStartRef.current = performance.now();
    if (currentStory?.type === 'video' && videoRef.current) {
      videoRef.current.pause();
    }
  }, [currentStory]);

  const handleHoldEnd = useCallback(() => {
    if (!isPausedRef.current) return;
    isPausedRef.current = false;
    setShowPaused(false);
    if (pauseStartRef.current > 0) {
      totalPausedRef.current += performance.now() - pauseStartRef.current;
      pauseStartRef.current = 0;
    }
    if (currentStory?.type === 'video' && videoRef.current) {
      videoRef.current.play().catch(() => {});
    }
  }, [currentStory]);

  const handleVideoLoadedMetadata = useCallback(() => {
    if (currentStory?.type === 'video' && !(currentStory.duration && currentStory.duration > 0)) {
      stopAnimation();
      setProgress(0);
      setRemainingTime(getDuration());
      startAnimation();
    }
  }, [currentStory, stopAnimation, startAnimation, getDuration]);

  const handleVideoWaiting = useCallback(() => {
    isBufferingRef.current = true;
    setIsBuffering(true);
    if (pauseStartRef.current === 0 && !isPausedRef.current) {
      pauseStartRef.current = performance.now();
    }
  }, []);

  const handleVideoPlaying = useCallback(() => {
    if (isBufferingRef.current) {
      isBufferingRef.current = false;
      setIsBuffering(false);
      if (pauseStartRef.current > 0 && !isPausedRef.current) {
        totalPausedRef.current += performance.now() - pauseStartRef.current;
        pauseStartRef.current = 0;
      }
    }
  }, []);

  const handleVideoEnded = useCallback(() => {
    advance();
  }, [advance]);

  const handleTapLeft = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.stopPropagation();
    if (currentIndex > 0) {
      stopAnimation();
      const prev = currentIndex - 1;
      currentIndexRef.current = prev;
      setCurrentIndex(prev);
    }
  }, [currentIndex, stopAnimation]);

  const handleTapRight = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.stopPropagation();
    advance();
  }, [advance]);

  const handleClose = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    stopAnimation();
    onClose();
  }, [onClose, stopAnimation]);

  const toggleMute = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMuted(prev => !prev);
    if (videoRef.current) {
      videoRef.current.muted = !videoRef.current.muted;
    }
  }, []);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (!e.touches || e.touches.length === 0) return;
    touchStartYRef.current = e.touches[0].clientY;
    isSwiping.current = false;
    setIsDismissing(false);
    handleHoldStart();
  }, [handleHoldStart]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (touchStartYRef.current === null || !e.touches || e.touches.length === 0) return;
    const deltaY = e.touches[0].clientY - touchStartYRef.current;
    if (deltaY > 10) {
      isSwiping.current = true;
      setTranslateY(Math.max(0, deltaY));
    }
  }, []);

  const handleTouchEnd = useCallback(() => {
    if (isSwiping.current && translateY > SWIPE_DISMISS_THRESHOLD) {
      setIsDismissing(true);
      setTranslateY(window.innerHeight);
      stopAnimation();
      setTimeout(() => onClose(), 200);
    } else {
      setIsDismissing(true);
      setTranslateY(0);
      setTimeout(() => setIsDismissing(false), 300);
    }
    touchStartYRef.current = null;
    isSwiping.current = false;
    handleHoldEnd();
  }, [translateY, onClose, stopAnimation, handleHoldEnd]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.volume = volume / 100;
    }
  }, [volume, currentIndex]);

  useEffect(() => {
    if (externalPaused === undefined) return;
    if (externalPaused) {
      handleHoldStart();
    } else {
      handleHoldEnd();
    }
  }, [externalPaused, handleHoldStart, handleHoldEnd]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopAnimation();
        onClose();
      } else if (e.key === 'ArrowRight') {
        advance();
      } else if (e.key === 'ArrowLeft' && currentIndex > 0) {
        stopAnimation();
        const prev = currentIndex - 1;
        currentIndexRef.current = prev;
        setCurrentIndex(prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentIndex, advance, onClose, stopAnimation]);

  const handleReplyFocus = useCallback(() => {
    isPausedRef.current = true;
    setShowPaused(false);
    pauseStartRef.current = performance.now();
    if (currentStory?.type === 'video' && videoRef.current) {
      videoRef.current.pause();
    }
  }, [currentStory]);

  const handleReplyBlur = useCallback(() => {
    if (!isPausedRef.current) return;
    isPausedRef.current = false;
    if (pauseStartRef.current > 0) {
      totalPausedRef.current += performance.now() - pauseStartRef.current;
      pauseStartRef.current = 0;
    }
    if (currentStory?.type === 'video' && videoRef.current) {
      videoRef.current.play().catch(() => {});
    }
  }, [currentStory]);

  const handleReply = useCallback(() => {
    if (replyText.trim()) {
      replyMutation.mutate(replyText.trim());
    }
  }, [replyText, replyMutation]);

  const handleReplyKeyDown = useCallback((e: React.KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleReply();
    }
  }, [handleReply]);

  const handleReaction = useCallback((emoji: string) => {
    reactionMutation.mutate(emoji);
    if (onReaction && currentStory) {
      onReaction(currentStory.id, emoji);
    }
  }, [reactionMutation, onReaction, currentStory]);

  if (!stories.length || !currentStory) return null;

  const swipeOpacity = translateY > 0 ? Math.max(0.3, 1 - translateY / 400) : 1;
  const containerStyle: React.CSSProperties = {
    transform: translateY > 0 ? `translateY(${translateY}px)` : undefined,
    opacity: swipeOpacity,
    transition: isDismissing ? 'transform 0.3s ease-out, opacity 0.3s ease-out' : undefined,
  };

  const filterStyle: React.CSSProperties = currentStory.filterCss
    ? { filter: currentStory.filterCss }
    : {};

  const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 768;

  return (
    <div className="fixed inset-0 z-[9999] bg-black flex flex-col" style={{ touchAction: 'none', overscrollBehavior: 'none' }}>
      <div
        className={isMobileViewport
          ? "relative flex-1 w-full overflow-hidden select-none"
          : "relative w-full max-w-md max-h-[100dvh] mx-auto my-auto overflow-hidden select-none aspect-[9/16]"
        }
        style={containerStyle}
        onMouseDown={handleHoldStart}
        onMouseUp={handleHoldEnd}
        onMouseLeave={handleHoldEnd}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div className="absolute top-0 left-0 right-0 z-30 flex gap-1 px-2 pt-2">
          {stories.map((story, idx) => (
            <div key={story.id} className="flex-1 h-0.5 rounded-full bg-white/30 overflow-hidden">
              <div
                className="h-full rounded-full bg-white"
                style={{
                  width: idx < currentIndex ? '100%' : idx === currentIndex ? `${progress * 100}%` : '0%',
                  transition: idx < currentIndex ? 'none' : undefined,
                }}
              />
            </div>
          ))}
        </div>

        <div className="absolute top-4 left-0 right-0 z-30 px-3 flex items-center justify-between"
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-full overflow-hidden border border-white/30 flex-shrink-0">
              {currentStory.authorProfilePictureUrl ? (
                <img
                  src={currentStory.authorProfilePictureUrl}
                  alt=""
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-cyan-500 to-purple-600 flex items-center justify-center">
                  <span className="text-white text-xs font-bold">
                    {(currentStory.authorDisplayName || currentStory.authorUsername || 'U').charAt(0).toUpperCase()}
                  </span>
                </div>
              )}
            </div>
            <span className="text-white text-sm font-semibold truncate" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.5)' }}>
              {currentStory.authorDisplayName || currentStory.authorUsername || 'User'}
            </span>
            {!isOwnStory && currentStory.userId && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  followMutation.mutate();
                }}
                disabled={followMutation.isPending}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-medium rounded-full bg-white/15 backdrop-blur-sm text-white border border-white/20 transition-colors hover:bg-white/25"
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
            {currentStory.expiresAt && (
              <span className="text-white/50 text-xs flex-shrink-0" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.5)' }}>
                {formatTimeAgo(currentStory.expiresAt)}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {isOwnStory && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    onClick={(e) => e.stopPropagation()}
                    className="w-8 h-8 rounded-full bg-black/30 flex items-center justify-center"
                  >
                    <MoreVertical className="h-4 w-4 text-white" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={() => currentStory && deleteMutation.mutate(currentStory.id)}
                    className="text-red-500 focus:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete Story
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {currentStory.type === 'video' && (
              <button
                onClick={toggleMute}
                className="w-8 h-8 rounded-full bg-black/30 flex items-center justify-center"
              >
                {isMuted ? (
                  <VolumeX className="h-4 w-4 text-white" />
                ) : (
                  <Volume2 className="h-4 w-4 text-white" />
                )}
              </button>
            )}
            {currentStory.type === 'video' && !isMuted && (
              <div className="flex items-center gap-2 bg-black/40 rounded-full px-3 py-1">
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={volume}
                  onChange={(e) => {
                    e.stopPropagation();
                    const v = parseInt(e.target.value);
                    setVolume(v);
                    if (videoRef.current) {
                      videoRef.current.volume = v / 100;
                    }
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                  onTouchStart={(e) => e.stopPropagation()}
                  className="w-20 h-1 accent-white cursor-pointer"
                />
                <span className="text-white text-xs w-7 text-right">{volume}</span>
              </div>
            )}
            {currentStory.type === 'video' && availableVariants.length > 1 && (
              <div className="relative">
                <button
                  onClick={(e) => { e.stopPropagation(); setShowQualityMenu(!showQualityMenu); }}
                  className="h-8 px-2 rounded-full bg-black/30 flex items-center justify-center gap-1"
                >
                  <span className="text-white text-xs font-semibold">{selectedQuality || 'Auto'}</span>
                </button>
                {showQualityMenu && (
                  <div
                    className="absolute right-0 top-10 bg-black/80 backdrop-blur-md rounded-lg overflow-hidden border border-white/10 z-50"
                    onMouseDown={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                  >
                    {availableVariants.map(v => (
                      <button
                        key={v.label}
                        onClick={(e) => { e.stopPropagation(); handleQualityChange(v.label); }}
                        className={`block w-full text-left px-4 py-2 text-sm transition-colors ${
                          (selectedQuality || availableVariants[availableVariants.length - 1]?.label) === v.label
                            ? 'text-cyan-400 bg-white/10'
                            : 'text-white hover:bg-white/10'
                        }`}
                      >
                        {v.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {currentStory.type === 'video' && (
              <button
                onClick={(e) => { e.stopPropagation(); setShowSongPicker(!showSongPicker); }}
                className="w-8 h-8 rounded-full bg-black/30 flex items-center justify-center"
              >
                <Music className="h-4 w-4 text-white" />
              </button>
            )}
            <button
              onClick={handleClose}
              className="w-8 h-8 rounded-full bg-black/30 flex items-center justify-center"
            >
              <X className="h-5 w-5 text-white" />
            </button>
          </div>
        </div>

        <div className="absolute inset-0 flex items-center justify-center bg-black">
          {currentStory.status === 'PROCESSING' ? (
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="h-12 w-12 text-white/70 animate-spin" />
              <span className="text-white/70 text-sm font-medium">Processing...</span>
            </div>
          ) : currentStory.status === 'REJECTED' ? (
            <div className="flex flex-col items-center gap-3">
              <X className="h-12 w-12 text-red-400" />
              <span className="text-white/70 text-sm font-medium">Story failed to process</span>
            </div>
          ) : currentStory.type === 'video' ? (
            <video
              ref={videoRef}
              key={`${currentStory.id}-${selectedQuality || 'default'}`}
              src={activeVideoUrl}
              poster={currentStory.posterUrl || undefined}
              autoPlay
              muted={isMuted}
              playsInline
              className="w-full h-full object-contain"
              style={filterStyle}
              onLoadedMetadata={handleVideoLoadedMetadata}
              onWaiting={handleVideoWaiting}
              onPlaying={handleVideoPlaying}
              onEnded={handleVideoEnded}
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
              key={currentStory.id}
              src={currentStory.url}
              alt={currentStory.caption || 'Story'}
              className="w-full h-full object-contain"
              style={filterStyle}
              onError={(e) => {
                const target = e.currentTarget;
                if (!target.dataset.retried) {
                  target.dataset.retried = '1';
                  target.src = currentStory.url;
                } else {
                  target.style.display = 'none';
                }
              }}
            />
          )}
        </div>

        {isBuffering && !currentStory.status && (
          <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
            <Loader2 className="h-10 w-10 text-white/70 animate-spin" />
          </div>
        )}

        {showPaused && !isBuffering && !currentStory.status && (
          <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
            <div className="px-4 py-1.5 rounded-full bg-white/20 backdrop-blur-sm">
              <span className="text-white/50 text-xs font-semibold tracking-wider uppercase">Paused</span>
            </div>
          </div>
        )}

        {reactionSentEmoji && (
          <div className="absolute inset-0 flex items-center justify-center z-40 pointer-events-none">
            <div className="text-7xl" style={{ animation: 'sp-reaction-float 1.5s ease-out forwards' }}>
              {reactionSentEmoji}
            </div>
          </div>
        )}
        <style>{`
          @keyframes sp-reaction-float {
            0% { transform: scale(0.5); opacity: 0; }
            30% { transform: scale(1.3); opacity: 1; }
            60% { transform: scale(1); opacity: 1; }
            100% { transform: scale(1.5) translateY(-50px); opacity: 0; }
          }
        `}</style>

        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/30 pointer-events-none z-10" />

        <div
          className="absolute left-0 top-0 bottom-0 w-1/2 z-20 cursor-pointer"
          onClick={handleTapLeft}
        />
        <div
          className="absolute right-0 top-0 bottom-0 w-1/2 z-20 cursor-pointer"
          onClick={handleTapRight}
        />

        {currentStory.caption && (
          <div className="absolute left-4 right-4 z-30" style={{ bottom: isMobileViewport ? '8px' : '36px' }}>
            <p className="text-white text-sm drop-shadow-lg" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.7)' }}>
              {currentStory.caption}
            </p>
          </div>
        )}

        <div className="absolute bottom-1 right-3 z-30">
          <span className="text-white/60 text-[10px] font-mono tabular-nums" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.7)' }}>
            {formatDuration(Math.ceil(remainingTime))}
          </span>
        </div>

        {showSongPicker && (
          <div 
            className="absolute bottom-4 left-4 right-4 z-40 bg-black/80 backdrop-blur-lg rounded-2xl p-4 max-h-64 overflow-y-auto"
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-white text-sm font-semibold">Add Song</h3>
              <button onClick={(e) => { e.stopPropagation(); setShowSongPicker(false); }} className="text-white/60 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            {selectedSong && (
              <button
                onClick={(e) => { e.stopPropagation(); setSelectedSong(null); }}
                className="w-full mb-2 px-3 py-2 rounded-lg bg-red-500/20 text-red-300 text-xs text-left"
              >
                Remove: {selectedSong.title} - {selectedSong.artist}
              </button>
            )}
            <div className="space-y-1">
              {STUB_SONGS.map((song) => (
                <button
                  key={song.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedSong(song);
                    setShowSongPicker(false);
                  }}
                  className={`w-full px-3 py-2 rounded-lg text-left text-sm transition-colors ${
                    selectedSong?.id === song.id ? 'bg-cyan-500/30 text-white' : 'bg-white/5 text-white/80 hover:bg-white/10'
                  }`}
                >
                  <div className="font-medium">{song.title}</div>
                  <div className="text-xs text-white/50">{song.artist}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div
        data-testid="story-reaction-row"
        className="relative z-30 w-full px-4 py-3 space-y-2"
        style={{
          background: 'rgba(0,0,0,0.9)',
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)',
          flexShrink: 0,
        }}
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {isOwnStory ? (
          showDeleteConfirm ? (
            <div className="flex items-center justify-center gap-2 bg-white/10 backdrop-blur-sm rounded-full px-3 py-1.5">
              <span className="text-white text-xs">Delete this story?</span>
              <button
                onClick={(e) => { e.stopPropagation(); setShowDeleteConfirm(false); }}
                className="px-2.5 py-0.5 text-xs rounded-full text-white/80 hover:bg-white/10 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); currentStory && deleteMutation.mutate(currentStory.id); }}
                disabled={deleteMutation.isPending}
                className="px-2.5 py-0.5 text-xs rounded-full bg-red-500/30 text-red-300 hover:bg-red-500/50 transition-colors border border-red-400/30"
              >
                {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 bg-white/10 backdrop-blur-sm rounded-full px-3 py-1.5">
              {([
                { value: 'public' as const, label: 'Public', icon: Globe, emoji: '🌐' },
                { value: 'followers' as const, label: 'Followers', icon: Users, emoji: '👥' },
                { value: 'private' as const, label: 'Private', icon: Lock, emoji: '🔒' },
              ] as const).map((opt) => (
                <button
                  key={opt.value}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (storyPrivacy !== opt.value) privacyMutation.mutate(opt.value);
                  }}
                  disabled={privacyMutation.isPending}
                  className={`flex items-center gap-1 px-2 py-0.5 text-xs rounded-full transition-colors border ${
                    storyPrivacy === opt.value
                      ? 'bg-cyan-500/30 border-cyan-400/50 text-white'
                      : 'border-transparent text-white/60 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="text-[10px]">{opt.emoji}</span>
                  {opt.label}
                </button>
              ))}
              <button
                onClick={(e) => { e.stopPropagation(); setShowDeleteConfirm(true); }}
                className="ml-auto flex items-center gap-1 px-2 py-0.5 text-xs rounded-full text-red-400 hover:bg-red-500/20 transition-colors"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          )
        ) : (
          <div className="flex items-center justify-center gap-3">
            {REACTION_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                data-testid={`story-reaction-emoji-${emoji}`}
                onClick={(e) => {
                  e.stopPropagation();
                  handleReaction(emoji);
                }}
                disabled={reactionMutation.isPending}
                className="w-10 h-10 rounded-full bg-white/15 backdrop-blur-sm flex items-center justify-center transition-all hover:scale-110 active:scale-95 hover:bg-white/25 border border-white/10"
              >
                <span className="text-lg">{emoji}</span>
              </button>
            ))}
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
              onFocus={handleReplyFocus}
              onBlur={handleReplyBlur}
              className="flex-1 bg-white/10 backdrop-blur-sm border-white/20 text-white placeholder:text-white/50 rounded-full h-9 text-sm"
            />
            <Button
              data-testid="story-reply-send"
              size="icon"
              onClick={(e) => {
                e.stopPropagation();
                handleReply();
              }}
              disabled={!replyText.trim() || replyMutation.isPending}
              className="rounded-full bg-cyan-500 hover:bg-cyan-600 disabled:opacity-50 h-9 w-9 flex-shrink-0"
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

function formatTimeAgo(expiresAt: Date | string): string {
  const expiresMs = new Date(expiresAt).getTime();
  const hoursTotal = 24;
  const postedMs = expiresMs - hoursTotal * 60 * 60 * 1000;
  const agoMs = Date.now() - postedMs;
  if (agoMs < 0) return i18nFormatTimeAgo(0);
  return i18nFormatTimeAgo(agoMs);
}
