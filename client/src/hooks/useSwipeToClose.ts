import { useEffect, useCallback, useRef } from 'react';

interface SwipeToCloseOptions {
  threshold?: number;
  maxHorizontal?: number;
}

export function useSwipeToClose(
  handleRef: React.RefObject<HTMLElement | null>,
  onClose: () => void,
  options: SwipeToCloseOptions = {}
) {
  const { threshold = 60, maxHorizontal = 30 } = options;
  const startY = useRef(0);
  const startX = useRef(0);
  const tracking = useRef(false);

  const onPointerDown = useCallback((e: PointerEvent) => {
    startY.current = e.clientY;
    startX.current = e.clientX;
    tracking.current = true;
  }, []);

  const onPointerUp = useCallback((e: PointerEvent) => {
    if (!tracking.current) return;
    tracking.current = false;
    const dy = e.clientY - startY.current;
    const dx = Math.abs(e.clientX - startX.current);
    if (Math.abs(dy) >= threshold && dx < maxHorizontal) {
      onClose();
    }
  }, [onClose, threshold, maxHorizontal]);

  const onPointerCancel = useCallback(() => {
    tracking.current = false;
  }, []);

  useEffect(() => {
    const el = handleRef.current;
    if (!el) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;
    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointerup', onPointerUp);
    el.addEventListener('pointercancel', onPointerCancel);
    return () => {
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointerup', onPointerUp);
      el.removeEventListener('pointercancel', onPointerCancel);
    };
  }, [handleRef, onPointerDown, onPointerUp, onPointerCancel]);
}
