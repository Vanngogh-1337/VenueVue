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
    name: "Neon Night",
    id: "neon-night",
    css: {
      brightness: 1.1,
      contrast: 1.2,
      saturate: 1.5,
      hueRotate: -10
    }
  },
  {
    name: "Warm Lounge",
    id: "warm-lounge",
    css: {
      brightness: 1.05,
      contrast: 1.1,
      saturate: 1.2,
      sepia: 0.25,
      hueRotate: 5
    }
  },
  {
    name: "Film Grain",
    id: "film-grain",
    css: {
      brightness: 0.95,
      contrast: 1.15,
      saturate: 0.9,
      sepia: 0.1
    }
  },
  {
    name: "Crisp Day",
    id: "crisp-day",
    css: {
      brightness: 1.1,
      contrast: 1.05,
      saturate: 1.1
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
      brightness: 1.15,
      contrast: 0.95,
      saturate: 1.05,
      blur: 0.5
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
