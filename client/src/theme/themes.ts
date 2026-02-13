import { ThemeMode, GlassTint } from './tokens';

export interface ThemeConfig {
  mode: ThemeMode;
  tint: GlassTint;
  accentHue: number;
  glassTintHue: number;
  accentIntensity: number;
  glassIntensity: number;
  haloIntensity: string;
  rgbSpeed: string;
  bloomStyle: string;
  reduceMotion: boolean;
}

export const COLOR_PRESETS = [
  { name: 'Cyan', hue: 187, color: 'hsl(187, 92%, 55%)' },
  { name: 'Teal', hue: 168, color: 'hsl(168, 76%, 42%)' },
  { name: 'Green', hue: 142, color: 'hsl(142, 72%, 45%)' },
  { name: 'Purple', hue: 270, color: 'hsl(270, 92%, 55%)' },
  { name: 'Rose', hue: 340, color: 'hsl(340, 82%, 55%)' },
  { name: 'Amber', hue: 38, color: 'hsl(38, 92%, 50%)' },
  { name: 'Blue', hue: 220, color: 'hsl(220, 92%, 55%)' },
];

export const TINT_HUE_MAP: Record<string, number> = {
  cyan: 187,
  teal: 168,
  green: 142,
  purple: 270,
  rose: 340,
  amber: 38,
  blue: 220,
};

export const DEFAULT_THEME: ThemeConfig = {
  mode: 'dark',
  tint: 'teal',
  accentHue: 187,
  glassTintHue: 168,
  accentIntensity: 70,
  glassIntensity: 50,
  haloIntensity: 'med',
  rgbSpeed: 'standard',
  bloomStyle: 'subtle',
  reduceMotion: false,
};

export const TINT_OPTIONS: { value: GlassTint; label: string; color: string }[] = [
  { value: 'cyan', label: 'Cyan', color: 'hsl(187, 92%, 55%)' },
  { value: 'teal', label: 'Teal', color: '#14b8a6' },
  { value: 'green', label: 'Green', color: 'hsl(142, 72%, 45%)' },
  { value: 'purple', label: 'Purple', color: '#a855f7' },
  { value: 'rose', label: 'Rose', color: '#f43f5e' },
  { value: 'amber', label: 'Amber', color: '#f59e0b' },
  { value: 'blue', label: 'Blue', color: 'hsl(220, 92%, 55%)' },
];

export const MODE_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'System' },
];
