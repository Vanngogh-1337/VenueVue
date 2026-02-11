export interface FilterPreset {
  name: string;
  id: string;
  css: {
    brightness?: number;
    contrast?: number;
    saturate?: number;
    hueRotate?: number;
    sepia?: number;
    grayscale?: number;
    blur?: number;
  };
}

export interface FilterAdjustments {
  brightness: number;
  contrast: number;
  saturation: number;
  temperature: number;
  vignette: number;
  grain: number;
}

export const DEFAULT_ADJUSTMENTS: FilterAdjustments = {
  brightness: 1.0,
  contrast: 1.0,
  saturation: 1.0,
  temperature: 0,
  vignette: 0,
  grain: 0,
};

export const FILTER_PRESETS: FilterPreset[] = [
  {
    name: "None",
    id: "none",
    css: {}
  },
  {
    name: "Neon Glass",
    id: "neon-glass",
    css: {
      brightness: 1.1,
      contrast: 1.3,
      saturate: 1.5,
      hueRotate: -10
    }
  },
  {
    name: "Midnight",
    id: "midnight",
    css: {
      brightness: 0.85,
      contrast: 1.2,
      saturate: 0.9,
      hueRotate: -20
    }
  },
  {
    name: "Warm Film",
    id: "warm-film",
    css: {
      brightness: 1.05,
      contrast: 1.1,
      saturate: 1.2,
      sepia: 0.25,
      hueRotate: 10
    }
  },
  {
    name: "Clean",
    id: "clean",
    css: {
      brightness: 1.1,
      contrast: 1.05
    }
  },
  {
    name: "Vivid",
    id: "vivid",
    css: {
      brightness: 1.15,
      contrast: 1.25,
      saturate: 1.6
    }
  },
  {
    name: "Mono",
    id: "mono",
    css: {
      grayscale: 1.0,
      contrast: 1.3,
      brightness: 1.05
    }
  },
  {
    name: "Soft Glow",
    id: "soft-glow",
    css: {
      brightness: 1.2,
      contrast: 0.9,
      saturate: 1.1
    }
  }
];

export function applyFilterPreset(preset: FilterPreset): React.CSSProperties {
  const { css } = preset;
  const filters: string[] = [];

  if (css.brightness !== undefined) {
    filters.push(`brightness(${css.brightness})`);
  }
  if (css.contrast !== undefined) {
    filters.push(`contrast(${css.contrast})`);
  }
  if (css.saturate !== undefined) {
    filters.push(`saturate(${css.saturate})`);
  }
  if (css.hueRotate !== undefined) {
    filters.push(`hue-rotate(${css.hueRotate}deg)`);
  }
  if (css.sepia !== undefined) {
    filters.push(`sepia(${css.sepia})`);
  }
  if (css.grayscale !== undefined) {
    filters.push(`grayscale(${css.grayscale})`);
  }
  if (css.blur !== undefined) {
    filters.push(`blur(${css.blur}px)`);
  }

  return {
    filter: filters.length > 0 ? filters.join(' ') : 'none'
  };
}

export function buildFilterString(preset: FilterPreset, adjustments: FilterAdjustments): string {
  const { css } = preset;
  const filters: string[] = [];

  const brightness = (css.brightness ?? 1) * adjustments.brightness;
  const contrast = (css.contrast ?? 1) * adjustments.contrast;
  const saturate = (css.saturate ?? 1) * adjustments.saturation;
  const hueRotate = (css.hueRotate ?? 0) + adjustments.temperature;

  filters.push(`brightness(${brightness.toFixed(2)})`);
  filters.push(`contrast(${contrast.toFixed(2)})`);
  filters.push(`saturate(${saturate.toFixed(2)})`);

  if (hueRotate !== 0) {
    filters.push(`hue-rotate(${hueRotate}deg)`);
  }
  if (css.sepia !== undefined && css.sepia > 0) {
    filters.push(`sepia(${css.sepia})`);
  }
  if (css.grayscale !== undefined && css.grayscale > 0) {
    filters.push(`grayscale(${css.grayscale})`);
  }
  if (css.blur !== undefined && css.blur > 0) {
    filters.push(`blur(${css.blur}px)`);
  }

  return filters.length > 0 ? filters.join(' ') : 'none';
}

export function serializeFilterMeta(preset: FilterPreset, adjustments: FilterAdjustments): string {
  return JSON.stringify({
    presetId: preset.id,
    presetName: preset.name,
    adjustments
  });
}

export function getFilterById(id: string): FilterPreset {
  return FILTER_PRESETS.find(f => f.id === id) || FILTER_PRESETS[0];
}
