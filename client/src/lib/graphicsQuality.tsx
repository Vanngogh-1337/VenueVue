import { create } from 'zustand';

export type GraphicsQuality = 'low' | 'balanced' | 'high';

const STORAGE_KEY = 'vv.graphicsQuality';

interface QualityTokenSet {
  blurRadius: number;
  blurRadiusStrong: number;
  noiseOpacity: number;
  haloOpacity: number;
  shadowLayers: number;
  enableHueRotation: boolean;
}

export const QUALITY_TOKENS: Record<GraphicsQuality, QualityTokenSet> = {
  low: {
    blurRadius: 4,
    blurRadiusStrong: 6,
    noiseOpacity: 0,
    haloOpacity: 0.18,
    shadowLayers: 1,
    enableHueRotation: false,
  },
  balanced: {
    blurRadius: 12,
    blurRadiusStrong: 14,
    noiseOpacity: 0.03,
    haloOpacity: 0.35,
    shadowLayers: 2,
    enableHueRotation: true,
  },
  high: {
    blurRadius: 18,
    blurRadiusStrong: 22,
    noiseOpacity: 0.05,
    haloOpacity: 0.50,
    shadowLayers: 3,
    enableHueRotation: true,
  },
};

function detectDefaultQuality(): GraphicsQuality {
  if (typeof window === 'undefined') return 'balanced';
  
  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  if (prefersReduced) return 'low';

  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored && (stored === 'low' || stored === 'balanced' || stored === 'high')) {
    return stored;
  }

  return 'balanced';
}

interface GraphicsQualityState {
  quality: GraphicsQuality;
  tokens: typeof QUALITY_TOKENS['balanced'];
  setQuality: (q: GraphicsQuality) => void;
}

export const useGraphicsQualityStore = create<GraphicsQualityState>((set) => {
  const initial = detectDefaultQuality();
  return {
    quality: initial,
    tokens: QUALITY_TOKENS[initial],
    setQuality: (q: GraphicsQuality) => {
      localStorage.setItem(STORAGE_KEY, q);
      applyQualityCSS(q);
      set({ quality: q, tokens: QUALITY_TOKENS[q] });
    },
  };
});

export function useGraphicsQuality() {
  return useGraphicsQualityStore((s) => s.quality);
}

export function useQualityTokens() {
  return useGraphicsQualityStore((s) => s.tokens);
}

export function applyQualityCSS(quality: GraphicsQuality) {
  const tokens = QUALITY_TOKENS[quality];
  const root = document.documentElement;
  root.style.setProperty('--vv-blur', `${tokens.blurRadius}px`);
  root.style.setProperty('--vv-blur-strong', `${tokens.blurRadiusStrong}px`);
  root.style.setProperty('--vv-noise-opacity', `${tokens.noiseOpacity}`);
  root.style.setProperty('--vv-halo-opacity', `${tokens.haloOpacity}`);
  root.style.setProperty('--vv-shadow-layers', `${tokens.shadowLayers}`);
  root.setAttribute('data-graphics-quality', quality);
  
  if (!tokens.enableHueRotation || quality === 'low') {
    root.classList.add('vv-no-hue-rotation');
  } else {
    root.classList.remove('vv-no-hue-rotation');
  }
}

export function initGraphicsQuality() {
  const quality = detectDefaultQuality();
  applyQualityCSS(quality);
  return quality;
}
