import { ThemeConfig } from './themes';

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}

const LIGHT_TOKENS: Record<string, string> = {
  '--vv-bg-0': '#FBFAF7',
  '--vv-bg-1': '#F3F4F6',
  '--vv-bg-2': '#EEF2F7',
  '--vv-text-0': '#0B0F14',
  '--vv-text-1': 'rgba(11,15,20,0.72)',
  '--vv-text-2': 'rgba(11,15,20,0.55)',
  '--vv-text-disabled': 'rgba(11,15,20,0.35)',
  '--vv-surface-0': 'rgba(255,255,255,0.78)',
  '--vv-surface-1': 'rgba(255,255,255,0.86)',
  '--vv-surface-2': 'rgba(255,255,255,0.92)',
  '--vv-glass-blur': '12px',
  '--vv-glass-blur-strong': '16px',
  '--vv-glass-saturate': '112%',
  '--vv-border-0': 'rgba(15,23,42,0.10)',
  '--vv-border-1': 'rgba(15,23,42,0.14)',
  '--vv-edge-highlight': 'rgba(255,255,255,0.65)',
  '--vv-focus-gold': '#D6B15C',
  '--vv-focus-gold-soft': 'rgba(214,177,92,0.35)',
  '--vv-shadow-low': '0 6px 18px rgba(15,23,42,0.10)',
  '--vv-shadow-med': '0 14px 40px rgba(15,23,42,0.14)',
  '--vv-shadow-high': '0 24px 70px rgba(15,23,42,0.18)',
  '--vv-inset': 'inset 0 1px 0 rgba(255,255,255,0.65)',
  '--vv-halo-opacity': '0.22',
  '--vv-halo-blur': '8px',
};

const DARK_TOKENS: Record<string, string> = {
  '--vv-bg-0': '#05070c',
  '--vv-bg-1': '#070a12',
  '--vv-bg-2': '#0e1320',
  '--vv-text-0': 'rgba(255,255,255,0.94)',
  '--vv-text-1': 'rgba(255,255,255,0.72)',
  '--vv-text-2': 'rgba(255,255,255,0.55)',
  '--vv-text-disabled': 'rgba(255,255,255,0.35)',
  '--vv-surface-0': 'rgba(12,16,28,0.12)',
  '--vv-surface-1': 'rgba(12,16,28,0.22)',
  '--vv-surface-2': 'rgba(12,16,28,0.32)',
  '--vv-glass-blur': '22px',
  '--vv-glass-blur-strong': '28px',
  '--vv-glass-saturate': '170%',
  '--vv-border-0': 'rgba(255,255,255,0.10)',
  '--vv-border-1': 'rgba(255,255,255,0.18)',
  '--vv-edge-highlight': 'rgba(255,255,255,0.10)',
  '--vv-focus-gold': '#D6B15C',
  '--vv-focus-gold-soft': 'rgba(214,177,92,0.35)',
  '--vv-shadow-low': '0 12px 36px rgba(0,0,0,0.30)',
  '--vv-shadow-med': '0 16px 48px rgba(0,0,0,0.40)',
  '--vv-shadow-high': '0 24px 70px rgba(0,0,0,0.50)',
  '--vv-inset': 'inset 0 1px 0 rgba(255,255,255,0.10)',
  '--vv-halo-opacity': '0.65',
  '--vv-halo-blur': '20px',
};

export function applyCssVarsWeb(config: ThemeConfig): void {
  const root = document.documentElement;

  const resolvedMode = config.mode === 'system'
    ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : config.mode;

  root.classList.toggle('dark', resolvedMode === 'dark');
  root.classList.toggle('light', resolvedMode === 'light');

  root.setAttribute('data-theme', resolvedMode);
  root.setAttribute('data-theme-tint', config.tint);

  const isDark = resolvedMode === 'dark';
  const modeTokens = isDark ? DARK_TOKENS : LIGHT_TOKENS;
  for (const [prop, value] of Object.entries(modeTokens)) {
    root.style.setProperty(prop, value);
  }

  const accentColor = `hsl(${config.accentHue}, 92%, 55%)`;
  const [r, g, b] = hslToRgb(config.accentHue, 92, 55);

  root.style.setProperty('--vv-accent-h', String(config.accentHue));
  root.style.setProperty('--vv-accent', accentColor);
  root.style.setProperty('--neon-cyan', accentColor);
  root.style.setProperty('--vv-accent-s', '92%');
  root.style.setProperty('--vv-accent-l', '55%');

  const glowA1 = isDark ? 0.5 : 0.20;
  const glowA2 = isDark ? 0.3 : 0.12;
  root.style.setProperty('--neon-glow-cyan', `0 0 12px rgba(${r}, ${g}, ${b}, ${glowA1}), 0 0 24px rgba(${r}, ${g}, ${b}, ${glowA2})`);

  const accentSoftA = isDark ? 0.25 : 0.15;
  root.style.setProperty('--vv-accent-soft', `rgba(${r}, ${g}, ${b}, ${accentSoftA})`);

  const glowSpread = isDark ? 24 : 14;
  root.style.setProperty('--vv-accent-glow', `0 0 ${glowSpread}px rgba(${r}, ${g}, ${b}, ${glowA1})`);

  root.style.setProperty('--vv-rim-1', `rgba(${r}, ${g}, ${b}, 0.70)`);
  root.style.setProperty('--rgb-gradient', `linear-gradient(90deg, rgba(${r}, ${g}, ${b}, 1), rgba(122, 92, 255, 1), rgba(255, 79, 216, 1), rgba(${r}, ${g}, ${b}, 1))`);

  root.style.setProperty('--vv-accent-a', String(config.accentIntensity / 100));
  root.style.setProperty('--vv-tint-h', String(config.glassTintHue));
  root.style.setProperty('--vv-glass-a', String(config.glassIntensity / 100));
  root.style.setProperty('--neon-intensity', `${config.accentIntensity}%`);
  root.style.setProperty('--vv-trim-opacity', String(config.accentIntensity / 100));
  root.style.setProperty('--glass-blur', `${config.glassIntensity / 5}px`);

  root.setAttribute('data-halo', config.haloIntensity);
  root.setAttribute('data-bubble-speed', config.rgbSpeed);
  root.setAttribute('data-bloom', config.bloomStyle);

  if (config.reduceMotion) {
    root.classList.add('reduce-motion');
  } else {
    root.classList.remove('reduce-motion');
  }
}
