export const THEME_TOKENS = {
  APP_BG_0: '--vv-bg-0',
  APP_BG_1: '--vv-bg-1',
  APP_BG_SOLID: '--app-bg-solid',
  GLASS_BG: '--vv-glass-tint',
  GLASS_BG_STRONG: '--vv-surface-strong',
  GLASS_BORDER: '--vv-glass-border',
  GLASS_BORDER_STRONG: '--vv-border-strong',
  GLASS_SHADOW_LOW: '--vv-glass-shadow',
  GLASS_BLUR: '--vv-glass-blur',
  GLASS_BLUR_STRONG: '--blur-strong',
  FG: '--vv-text',
  FG_MUTED: '--vv-text-muted',
  FG_SUBTLE: '--vv-text-mute',
  ACCENT_1: '--neon-cyan',
  ACCENT_NEON_2: '--neon-magenta',
  ACCENT_3: '--neon-purple',
  FOCUS_GLOW: '--neon-glow-cyan',
  HALO_OPACITY: '--halo-opacity',
  HALO_DURATION: '--halo-duration',
  ACCENT: '--vv-accent',
  ACCENT_2: '--vv-accent-2',
  ACCENT_GLOW: '--vv-accent-glow',
} as const;

export type ThemeMode = 'dark' | 'light' | 'system';
export type GlassTint = 'teal' | 'purple' | 'rose' | 'amber';
