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

  console.log(
    `[VV Theme] mode=${resolvedMode} tint=${config.tint}`,
    `accent=${getComputedStyle(root).getPropertyValue('--neon-cyan').trim()}`,
    `glass-bg=${getComputedStyle(root).getPropertyValue('--vv-glass-tint').trim()}`,
    `text=${getComputedStyle(root).getPropertyValue('--vv-text').trim()}`,
    `border=${getComputedStyle(root).getPropertyValue('--vv-glass-border').trim()}`,
    `bg-solid=${getComputedStyle(root).getPropertyValue('--app-bg-solid').trim()}`,
    `surface-1=${getComputedStyle(root).getPropertyValue('--surface-1').trim()}`,
    `blur=${getComputedStyle(root).getPropertyValue('--vv-glass-blur').trim()}`,
    `glow=${getComputedStyle(root).getPropertyValue('--neon-glow-cyan').trim()}`
  );
}
