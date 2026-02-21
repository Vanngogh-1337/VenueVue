import { useEffect } from 'react';

export function useViewportVars() {
  useEffect(() => {
    let rafId: number;
    let lastHeight = 0;
    let lastUpdateTime = 0;
    const MIN_DELTA = 8;
    const MIN_INTERVAL_MS = 100;
    
    const update = () => {
      const vvh = window.visualViewport?.height ?? window.innerHeight;
      const now = performance.now();
      
      if (Math.abs(vvh - lastHeight) < MIN_DELTA && now - lastUpdateTime < MIN_INTERVAL_MS) {
        return;
      }
      
      lastHeight = vvh;
      lastUpdateTime = now;
      document.documentElement.style.setProperty('--vv-vvh', `${vvh}px`);
    };

    update();

    const debouncedUpdate = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(update);
    };

    window.addEventListener('resize', debouncedUpdate);
    window.visualViewport?.addEventListener('resize', debouncedUpdate);
    window.visualViewport?.addEventListener('scroll', debouncedUpdate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', debouncedUpdate);
      window.visualViewport?.removeEventListener('resize', debouncedUpdate);
      window.visualViewport?.removeEventListener('scroll', debouncedUpdate);
    };
  }, []);
}
