import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { ThemeConfig, DEFAULT_THEME } from './themes';
import { loadTheme, saveTheme } from './themeStore';
import { applyCssVarsWeb } from './applyCssVarsWeb';
import type { ThemeMode, GlassTint } from './tokens';

interface VVThemeContextValue {
  config: ThemeConfig;
  setMode: (mode: ThemeMode) => void;
  setTint: (tint: GlassTint) => void;
  resolvedMode: 'dark' | 'light';
}

const VVThemeContext = createContext<VVThemeContextValue | null>(null);

export function VVThemeProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<ThemeConfig>(loadTheme);

  const resolvedMode = config.mode === 'system'
    ? (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : config.mode;

  useEffect(() => {
    applyCssVarsWeb(config);
  }, [config]);

  useEffect(() => {
    if (config.mode !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => applyCssVarsWeb(config);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [config]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const modeOverride = params.get('themeMode') as ThemeMode | null;
    const tintOverride = params.get('themeTint') as GlassTint | null;
    if (modeOverride || tintOverride) {
      setConfig(prev => ({
        mode: modeOverride || prev.mode,
        tint: tintOverride || prev.tint,
      }));
    }
  }, []);

  const setMode = useCallback((mode: ThemeMode) => {
    setConfig(prev => {
      const next = { ...prev, mode };
      saveTheme(next);
      return next;
    });
  }, []);

  const setTint = useCallback((tint: GlassTint) => {
    setConfig(prev => {
      const next = { ...prev, tint };
      saveTheme(next);
      return next;
    });
  }, []);

  return (
    <VVThemeContext.Provider value={{ config, setMode, setTint, resolvedMode }}>
      {children}
    </VVThemeContext.Provider>
  );
}

export function useVVTheme() {
  const ctx = useContext(VVThemeContext);
  if (!ctx) throw new Error('useVVTheme must be used within VVThemeProvider');
  return ctx;
}
