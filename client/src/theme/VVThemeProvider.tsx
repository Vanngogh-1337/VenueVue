import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { ThemeConfig, DEFAULT_THEME } from './themes';
import { loadTheme, saveTheme, resetTheme } from './themeStore';
import { applyCssVarsWeb } from './applyCssVarsWeb';
import type { ThemeMode, GlassTint } from './tokens';

interface VVThemeContextValue {
  config: ThemeConfig;
  resolvedMode: 'dark' | 'light';
  setPartial: (patch: Partial<ThemeConfig>) => void;
  save: () => void;
  reset: () => void;
  setMode: (mode: ThemeMode) => void;
  setTint: (tint: GlassTint) => void;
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
        ...prev,
        mode: modeOverride || prev.mode,
        tint: tintOverride || prev.tint,
      }));
    }
  }, []);

  const setPartial = useCallback((patch: Partial<ThemeConfig>) => {
    setConfig(prev => {
      const next = { ...prev, ...patch };
      applyCssVarsWeb(next);
      return next;
    });
  }, []);

  const save = useCallback(() => {
    saveTheme(config);
  }, [config]);

  const reset = useCallback(() => {
    const defaults = resetTheme();
    setConfig(defaults);
    applyCssVarsWeb(defaults);
  }, []);

  const setMode = useCallback((mode: ThemeMode) => {
    setPartial({ mode });
  }, [setPartial]);

  const setTint = useCallback((tint: GlassTint) => {
    setPartial({ tint });
  }, [setPartial]);

  return (
    <VVThemeContext.Provider value={{ config, resolvedMode, setPartial, save, reset, setMode, setTint }}>
      {children}
    </VVThemeContext.Provider>
  );
}

export function useVVTheme() {
  const ctx = useContext(VVThemeContext);
  if (!ctx) throw new Error('useVVTheme must be used within VVThemeProvider');
  return ctx;
}
