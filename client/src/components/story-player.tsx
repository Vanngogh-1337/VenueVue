import { useState, useRef, useCallback, useEffect } from 'react';
import { X, Volume2, VolumeX, Loader2 } from 'lucide-react';
import { getDebugParams } from '@/lib/featureFlags';
import { formatDuration } from '@/lib/mediaUtils';
import { formatTimeAgo as i18nFormatTimeAgo } from '@/i18n/relativeTime';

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
}

interface StoryPlayerProps {
  stories: StoryItem[];
  initialIndex?: number;
  currentUser?: any;
  onClose: () => void;
  onReaction?: (storyId: number, reaction: string) => void;
  isPaused?: boolean;
}

const IMAGE_DURATION = 6;
const SWIPE_DISMISS_THRESHOLD = 100;

export default function StoryPlayer({ stories, initialIndex = 0, currentUser, onClose, onReaction, isPaused: externalPaused }: StoryPlayerProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [progress, setProgress] = useState(0);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [remainingTime, setRemainingTime] = useState(0);
  const [showPaused, setShowPaused] = useState(false);
  const [translateY, setTranslateY] = useState(0);
  const [isDismissing, setIsDismissing] = useState(false);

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

  const currentStory = stories[currentIndex];
  const { freezeAnimations } = getDebugParams();

  const getDuration = useCallback(() => {
    if (!currentStory) return IMAGE_DURATION;
    if (currentStory.type === 'video' && currentStory.duration) {
      return currentStory.duration;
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

  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center">
      <div
        className="relative w-full h-full max-w-md max-h-[100dvh] mx-auto overflow-hidden select-none"
        style={containerStyle}
        onMouseDown={handleHoldStart}
        onMouseUp={handleHoldEnd}
        onMouseLeave={handleHoldEnd}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div className="absolute top-0 left-0 right-0 z-30 flex gap-1 px-2 pt-2">
          {stories.map((_, idx) => (
            <div key={idx} className="flex-1 h-0.5 rounded-full bg-white/30 overflow-hidden">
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

        <div className="absolute top-4 left-0 right-0 z-30 px-3 flex items-center justify-between">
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
            {currentStory.expiresAt && (
              <span className="text-white/50 text-xs flex-shrink-0" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.5)' }}>
                {formatTimeAgo(currentStory.expiresAt)}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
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
              key={currentStory.id}
              src={currentStory.url}
              poster={currentStory.posterUrl || undefined}
              autoPlay
              muted={isMuted}
              playsInline
              className="w-full h-full object-contain"
              style={filterStyle}
              onWaiting={handleVideoWaiting}
              onPlaying={handleVideoPlaying}
              onEnded={handleVideoEnded}
            />
          ) : (
            <img
              key={currentStory.id}
              src={currentStory.url}
              alt={currentStory.caption || 'Story'}
              className="w-full h-full object-contain"
              style={filterStyle}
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
          <div className="absolute bottom-16 left-4 right-4 z-30" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
            <p className="text-white text-sm" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.7)' }}>
              {currentStory.caption}
            </p>
          </div>
        )}

        <div className="absolute bottom-4 right-4 z-30" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
          <span className="text-white/80 text-xs font-mono tabular-nums" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.7)' }}>
            {formatDuration(Math.ceil(remainingTime))}
          </span>
        </div>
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
