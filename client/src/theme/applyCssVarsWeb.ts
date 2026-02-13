import { ThemeConfig } from './themes';

export function applyCssVarsWeb(config: ThemeConfig): void {
  const root = document.documentElement;

  const resolvedMode = config.mode === 'system'
    ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : config.mode;

  root.classList.toggle('dark', resolvedMode === 'dark');
  root.classList.toggle('light', resolvedMode === 'light');

  root.setAttribute('data-theme', resolvedMode);
  root.setAttribute('data-theme-tint', config.tint);

  root.style.setProperty('--vv-accent-h', String(config.accentHue));
  root.style.setProperty('--vv-accent', `hsl(${config.accentHue}, 92%, 55%)`);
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
