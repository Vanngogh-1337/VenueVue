import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useOnboardingStore } from '@/lib/onboardingStore';
import { TAB_COACHMARKS, MAX_TAB_EXPOSURES } from '@/content/onboardingCopy';

interface TooltipCoachmarksProps {
  tabKey: string;
}

export default function TooltipCoachmarks({ tabKey }: TooltipCoachmarksProps) {
  const [currentIndex, setCurrentIndex] = useState<number | null>(null);
  const [position, setPosition] = useState<{ top: number; left: number; arrowLeft: number; above: boolean } | null>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);

  const {
    globalCompleted,
    tabSeenCounts,
    canShowInSession,
    incrementTabSeen,
    markSessionShown,
  } = useOnboardingStore();

  const coachmarks = TAB_COACHMARKS[tabKey] || [];
  const seenCount = tabSeenCounts[tabKey] || 0;

  const prefersReducedMotion = useRef(
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );

  const positionTooltip = useCallback((targetSelector: string) => {
    const target = document.querySelector(targetSelector);
    if (!target) return false;

    const rect = target.getBoundingClientRect();
    const tooltipHeight = 160;
    const tooltipWidth = 288;
    const padding = 12;

    const above = rect.top > tooltipHeight + padding;
    const top = above
      ? rect.top - tooltipHeight - padding
      : rect.bottom + padding;

    let left = rect.left + rect.width / 2 - tooltipWidth / 2;
    left = Math.max(8, Math.min(left, window.innerWidth - tooltipWidth - 8));

    const arrowLeft = Math.max(16, Math.min(rect.left + rect.width / 2 - left, tooltipWidth - 16));

    setPosition({ top, left, arrowLeft, above });
    return true;
  }, []);

  const findNextVisible = useCallback((startIndex: number): number | null => {
    for (let i = startIndex; i < coachmarks.length; i++) {
      const target = document.querySelector(coachmarks[i].target);
      if (target) return i;
    }
    return null;
  }, [coachmarks]);

  const dismiss = useCallback(() => {
    setCurrentIndex(null);
    setPosition(null);
    incrementTabSeen(tabKey);
    markSessionShown();
  }, [tabKey, incrementTabSeen, markSessionShown]);

  const advance = useCallback(() => {
    if (currentIndex === null) return;
    const nextIdx = findNextVisible(currentIndex + 1);
    if (nextIdx !== null) {
      setCurrentIndex(nextIdx);
    } else {
      dismiss();
    }
  }, [currentIndex, findNextVisible, dismiss]);

  useEffect(() => {
    if (!globalCompleted) return;
    if (seenCount >= MAX_TAB_EXPOSURES) return;
    if (!canShowInSession()) return;
    if (coachmarks.length === 0) return;
    if (prefersReducedMotion.current) return;

    timerRef.current = setTimeout(() => {
      rafRef.current = requestAnimationFrame(() => {
        if (document.querySelector('[data-story-overlay]')) return;
        if (document.querySelector('[data-checkout]')) return;

        const idx = findNextVisible(0);
        if (idx !== null) {
          setCurrentIndex(idx);
        }
      });
    }, 500);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [globalCompleted, seenCount, canShowInSession, coachmarks.length, findNextVisible]);

  useEffect(() => {
    if (currentIndex === null || !coachmarks[currentIndex]) return;
    const ok = positionTooltip(coachmarks[currentIndex].target);
    if (!ok) {
      const nextIdx = findNextVisible(currentIndex + 1);
      if (nextIdx !== null) {
        setCurrentIndex(nextIdx);
      } else {
        dismiss();
      }
    }
  }, [currentIndex, coachmarks, positionTooltip, findNextVisible, dismiss]);

  useEffect(() => {
    if (currentIndex === null) return;

    const handleResize = () => {
      if (coachmarks[currentIndex]) {
        positionTooltip(coachmarks[currentIndex].target);
      }
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleResize, true);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleResize, true);
    };
  }, [currentIndex, coachmarks, positionTooltip]);

  if (currentIndex === null || !position || !coachmarks[currentIndex]) return null;

  const step = coachmarks[currentIndex];
  const isLast = findNextVisible(currentIndex + 1) === null;
  const visibleSteps = coachmarks.filter((c) => document.querySelector(c.target));
  const currentVisibleIdx = visibleSteps.indexOf(step);

  return createPortal(
    <div
      ref={tooltipRef}
      className="fixed z-[9999] max-w-xs w-72 rounded-xl bg-popover text-popover-foreground shadow-2xl p-4"
      style={{
        top: position.top,
        left: position.left,
        transition: prefersReducedMotion.current ? 'none' : 'top 0.2s ease, left 0.2s ease',
      }}
      role="tooltip"
    >
      <div
        className="absolute w-3 h-3 bg-popover rotate-45"
        style={{
          left: position.arrowLeft,
          ...(position.above
            ? { bottom: -6 }
            : { top: -6 }),
        }}
      />

      <p className="font-bold text-sm mb-1">{step.title}</p>
      <p className="text-sm text-muted-foreground mb-3">{step.description}</p>

      <div className="flex items-center justify-between">
        <button
          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
          onClick={dismiss}
        >
          Skip
        </button>

        <div className="flex items-center gap-3">
          {visibleSteps.length > 1 && (
            <span className="text-xs text-muted-foreground/70">
              {currentVisibleIdx + 1} of {visibleSteps.length}
            </span>
          )}
          <button
            className="text-xs font-semibold bg-primary text-primary-foreground px-3 py-1 rounded-lg hover:bg-primary/90 transition-colors"
            onClick={isLast ? dismiss : advance}
          >
            {isLast ? 'Got it' : 'Next'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
