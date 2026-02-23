import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { ThemeConfig, DEFAULT_THEME } from './themes';
import { loadTheme, saveTheme, resetTheme } from './themeStore';
import { applyCssVarsWeb } from './applyCssVarsWeb';
import type { ThemeMode, GlassTint } from './tokens';

interface VVThemeContextValue {
  config: ThemeConfig;
  resolvedMode: 'dark' | 'light';
  setPartial: (patch: Partial<ThemeConfig>) => void;
  save: () => Promise<void>;
  reset: () => void;
  setMode: (mode: ThemeMode) => void;
  setTint: (tint: GlassTint) => void;
  loaded: boolean;
}

const VVThemeContext = createContext<VVThemeContextValue | null>(null);

export function VVThemeProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<ThemeConfig>(loadTheme);
  const [loaded, setLoaded] = useState(false);
  const configRef = useRef(config);
  configRef.current = config;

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

  useEffect(() => {
    fetch('/api/auth/user', { credentials: 'include' })
      .then(res => {
        if (!res.ok) throw new Error('not authenticated');
        return res.json();
      })
      .then(user => {
        if (user && user.uiTheme) {
          try {
            const saved = typeof user.uiTheme === 'string' ? JSON.parse(user.uiTheme) : user.uiTheme;
            const merged: ThemeConfig = {
              ...DEFAULT_THEME,
              ...configRef.current,
              mode: saved.theme_mode || saved.mode || configRef.current.mode,
              accentHue: saved.accentHue ?? configRef.current.accentHue,
              glassTintHue: saved.glassTintHue ?? configRef.current.glassTintHue,
              accentIntensity: saved.accentIntensity ?? configRef.current.accentIntensity,
              glassIntensity: saved.glassIntensity ?? configRef.current.glassIntensity,
              haloIntensity: saved.haloIntensity ?? configRef.current.haloIntensity,
              rgbSpeed: saved.rgbSpeed ?? configRef.current.rgbSpeed,
              bloomStyle: saved.bloomStyle ?? configRef.current.bloomStyle,
              reduceMotion: saved.reduceMotion ?? configRef.current.reduceMotion,
            };
            setConfig(merged);
            applyCssVarsWeb(merged);
            saveTheme(merged);
          } catch {}
        }
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  const setPartial = useCallback((patch: Partial<ThemeConfig>) => {
    setConfig(prev => {
      const next = { ...prev, ...patch };
      applyCssVarsWeb(next);
      return next;
    });
  }, []);

  const save = useCallback(async (): Promise<void> => {
    saveTheme(configRef.current);
    fetch('/api/user/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        uiTheme: JSON.stringify({
          theme_mode: configRef.current.mode,
          accentHue: configRef.current.accentHue,
          glassTintHue: configRef.current.glassTintHue,
          accentIntensity: configRef.current.accentIntensity,
          glassIntensity: configRef.current.glassIntensity,
          haloIntensity: configRef.current.haloIntensity,
          rgbSpeed: configRef.current.rgbSpeed,
          bloomStyle: configRef.current.bloomStyle,
          reduceMotion: configRef.current.reduceMotion,
        }),
      }),
    }).catch(() => {});
  }, []);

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
    <VVThemeContext.Provider value={{ config, resolvedMode, setPartial, save, reset, setMode, setTint, loaded }}>
      {children}
    </VVThemeContext.Provider>
  );
}

export function useVVTheme() {
  const ctx = useContext(VVThemeContext);
  if (!ctx) throw new Error('useVVTheme must be used within VVThemeProvider');
  return ctx;
}
