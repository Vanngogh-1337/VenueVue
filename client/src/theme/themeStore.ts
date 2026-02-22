import { ThemeConfig, DEFAULT_THEME } from './themes';

const STORAGE_KEY = 'vv-theme';
const THEME_PROVIDER_KEY = 'venuevue-theme';

export function loadTheme(): ThemeConfig {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const themeProviderMode = localStorage.getItem(THEME_PROVIDER_KEY) as 'dark' | 'light' | 'system' | null;
    if (stored) {
      const parsed = { ...DEFAULT_THEME, ...JSON.parse(stored) };
      if (themeProviderMode) {
        parsed.mode = themeProviderMode;
      }
      return parsed;
    }
    if (themeProviderMode) {
      return { ...DEFAULT_THEME, mode: themeProviderMode };
    }
  } catch {}
  return { ...DEFAULT_THEME };
}

export function saveTheme(config: ThemeConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    localStorage.setItem(THEME_PROVIDER_KEY, config.mode);
  } catch {}
}

export function resetTheme(): ThemeConfig {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.setItem(THEME_PROVIDER_KEY, DEFAULT_THEME.mode);
  } catch {}
  return { ...DEFAULT_THEME };
}
