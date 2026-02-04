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

export const FILTER_PRESETS: FilterPreset[] = [
  {
    name: "None",
    id: "none",
    css: {}
  },
  {
    name: "Neon Pop",
    id: "neon-pop",
    css: {
      brightness: 1.15,
      contrast: 1.25,
      saturate: 1.6,
      hueRotate: -5
    }
  },
  {
    name: "Warm Night",
    id: "warm-night",
    css: {
      brightness: 1.05,
      contrast: 1.1,
      saturate: 1.15,
      sepia: 0.3,
      hueRotate: 10
    }
  },
  {
    name: "Cool Night",
    id: "cool-night",
    css: {
      brightness: 0.95,
      contrast: 1.15,
      saturate: 1.1,
      hueRotate: -15
    }
  },
  {
    name: "Noir",
    id: "noir",
    css: {
      brightness: 1.0,
      contrast: 1.3,
      grayscale: 1.0
    }
  },
  {
    name: "Soft Glow",
    id: "soft-glow",
    css: {
      brightness: 1.2,
      contrast: 0.9,
      saturate: 1.1,
      blur: 0.8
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

export function getFilterById(id: string): FilterPreset {
  return FILTER_PRESETS.find(f => f.id === id) || FILTER_PRESETS[0];
}
