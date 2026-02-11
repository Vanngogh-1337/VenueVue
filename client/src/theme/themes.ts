import { ThemeMode, GlassTint } from './tokens';

export interface ThemeConfig {
  mode: ThemeMode;
  tint: GlassTint;
}

export const DEFAULT_THEME: ThemeConfig = { mode: 'dark', tint: 'teal' };

export const TINT_OPTIONS: { value: GlassTint; label: string; color: string }[] = [
  { value: 'teal', label: 'Teal', color: '#14b8a6' },
  { value: 'purple', label: 'Purple', color: '#a855f7' },
  { value: 'rose', label: 'Rose', color: '#f43f5e' },
  { value: 'amber', label: 'Amber', color: '#f59e0b' },
];

export const MODE_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'System' },
];
