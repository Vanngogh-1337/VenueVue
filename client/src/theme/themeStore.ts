import { ThemeConfig, DEFAULT_THEME } from './themes';

const STORAGE_KEY = 'vv-theme';

export function loadTheme(): ThemeConfig {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return { ...DEFAULT_THEME, ...JSON.parse(stored) };
  } catch {}
  return { ...DEFAULT_THEME };
}

export function saveTheme(config: ThemeConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {}
}

export function resetTheme(): ThemeConfig {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {}
  return { ...DEFAULT_THEME };
}
