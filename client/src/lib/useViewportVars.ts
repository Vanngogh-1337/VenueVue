import { useEffect } from 'react';

export function useViewportVars() {
  useEffect(() => {
    let rafId: number;
    
    const update = () => {
      const vvh = window.visualViewport?.height ?? window.innerHeight;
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
