import { useState, useEffect, useRef } from 'react';
import { featureFlags } from '@/lib/featureFlags';

interface SafeAreaMetrics {
  viewportHeight: number;
  bottomNavHeight: number;
  safeAreaBottom: number;
  contentHeight: number;
  footerBottomOffset: number;
}

export function useSafeAreaMetrics(): SafeAreaMetrics {
  const [metrics, setMetrics] = useState<SafeAreaMetrics>(() => ({
    viewportHeight: window.innerHeight,
    bottomNavHeight: 0,
    safeAreaBottom: 0,
    contentHeight: window.innerHeight,
    footerBottomOffset: 0,
  }));

  const lastMetricsRef = useRef<SafeAreaMetrics>(metrics);
  const throttleTimeoutRef = useRef<number | null>(null);
  const observerRef = useRef<ResizeObserver | null>(null);

  useEffect(() => {
    if (!featureFlags.storyViewerSafeAreaFitV1) {
      setMetrics({
        viewportHeight: window.innerHeight,
        bottomNavHeight: 0,
        safeAreaBottom: 0,
        contentHeight: window.innerHeight,
        footerBottomOffset: 0,
      });
      return;
    }

    const calculateMetrics = () => {
      const viewportHeight = window.visualViewport?.height || window.innerHeight;
      
      const navElement = document.querySelector('.ps5-bottom-nav') as HTMLElement | null;
      const bottomNavHeight = navElement ? navElement.offsetHeight : 0;
      
      const safeAreaBottomStr = getComputedStyle(document.documentElement).getPropertyValue('--safe-area-inset-bottom') || '0px';
      const safeAreaBottom = parseFloat(safeAreaBottomStr) || 0;
      
      const contentHeight = viewportHeight - bottomNavHeight - safeAreaBottom;
      const footerBottomOffset = bottomNavHeight + safeAreaBottom;

      return {
        viewportHeight,
        bottomNavHeight,
        safeAreaBottom,
        contentHeight,
        footerBottomOffset,
      };
    };

    const updateMetrics = () => {
      const newMetrics = calculateMetrics();
      
      const hasSignificantChange = 
        Math.abs(newMetrics.viewportHeight - lastMetricsRef.current.viewportHeight) > 4 ||
        Math.abs(newMetrics.bottomNavHeight - lastMetricsRef.current.bottomNavHeight) > 4 ||
        Math.abs(newMetrics.safeAreaBottom - lastMetricsRef.current.safeAreaBottom) > 4;

      if (hasSignificantChange) {
        lastMetricsRef.current = newMetrics;
        setMetrics(newMetrics);
      }
    };

    const throttledUpdate = () => {
      if (throttleTimeoutRef.current !== null) {
        clearTimeout(throttleTimeoutRef.current);
      }
      throttleTimeoutRef.current = window.setTimeout(() => {
        updateMetrics();
        throttleTimeoutRef.current = null;
      }, 100);
    };

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', throttledUpdate);
    }

    const navElement = document.querySelector('.ps5-bottom-nav') as HTMLElement | null;
    if (navElement && !observerRef.current) {
      observerRef.current = new ResizeObserver(() => {
        throttledUpdate();
      });
      observerRef.current.observe(navElement);
    }

    updateMetrics();

    return () => {
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', throttledUpdate);
      }
      if (observerRef.current) {
        observerRef.current.disconnect();
        observerRef.current = null;
      }
      if (throttleTimeoutRef.current !== null) {
        clearTimeout(throttleTimeoutRef.current);
      }
    };
  }, []);

  return metrics;
}
