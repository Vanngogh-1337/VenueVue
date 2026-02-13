import { ThemeConfig } from './themes';

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}

export function applyCssVarsWeb(config: ThemeConfig): void {
  const root = document.documentElement;

  const resolvedMode = config.mode === 'system'
    ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : config.mode;

  root.classList.toggle('dark', resolvedMode === 'dark');
  root.classList.toggle('light', resolvedMode === 'light');

  root.setAttribute('data-theme', resolvedMode);
  root.setAttribute('data-theme-tint', config.tint);

  const accentColor = `hsl(${config.accentHue}, 92%, 55%)`;
  const [r, g, b] = hslToRgb(config.accentHue, 92, 55);

  root.style.setProperty('--vv-accent-h', String(config.accentHue));
  root.style.setProperty('--vv-accent', accentColor);
  root.style.setProperty('--neon-cyan', accentColor);
  root.style.setProperty('--neon-glow-cyan', `0 0 12px rgba(${r}, ${g}, ${b}, 0.5), 0 0 24px rgba(${r}, ${g}, ${b}, 0.3)`);
  root.style.setProperty('--vv-accent-s', '92%');
  root.style.setProperty('--vv-accent-l', '55%');

  root.style.setProperty('--vv-rim-1', `rgba(${r}, ${g}, ${b}, 0.70)`);
  root.style.setProperty('--rgb-gradient', `linear-gradient(90deg, rgba(${r}, ${g}, ${b}, 1), rgba(122, 92, 255, 1), rgba(255, 79, 216, 1), rgba(${r}, ${g}, ${b}, 1))`);

  root.style.setProperty('--vv-accent-a', String(config.accentIntensity / 100));
  root.style.setProperty('--vv-tint-h', String(config.glassTintHue));
  root.style.setProperty('--vv-glass-a', String(config.glassIntensity / 100));
  root.style.setProperty('--neon-intensity', `${config.accentIntensity}%`);
  root.style.setProperty('--vv-trim-opacity', String(config.accentIntensity / 100));
  root.style.setProperty('--vv-glass-blur', `${config.glassIntensity / 5}px`);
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
