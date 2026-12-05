export type ColorMode = 'light' | 'dark' | 'dynamic' | 'auto';

export type DynamicPaletteId =
  | 'auto_waktu'
  | 'safir'
  | 'zamrud'
  | 'indigo'
  | 'teal'
  | 'malam';

export const COLOR_MODE_STORAGE_KEY = 'simaba_color_mode';
export const DYNAMIC_PALETTE_STORAGE_KEY = 'simaba_dynamic_palette';

export interface ColorModeOption {
  id: ColorMode;
  name: string;
  shortLabel: string;
  description: string;
}

export const COLOR_MODE_OPTIONS: ColorModeOption[] = [
  {
    id: 'light',
    name: 'Light Mode',
    shortLabel: 'Terang',
    description: 'Tampilan terang klasik dengan latar bersih dan kontras tajam untuk ruang kelas.',
  },
  {
    id: 'dark',
    name: 'Dark Mode',
    shortLabel: 'Gelap',
    description: 'Mode gelap ramah mata untuk bekerja di malam hari atau ruangan minim cahaya.',
  },
  {
    id: 'dynamic',
    name: 'Dynamic Color',
    shortLabel: 'Dinamis',
    description: 'Palet warna adaptif yang menyelaraskan aksen & permukaan kanvas sesuai waktu atau selera.',
  },
  {
    id: 'auto',
    name: 'Auto / System Default',
    shortLabel: 'Otomatis',
    description: 'Mengikuti pengaturan tema terang/gelap sistem operasi perangkat Anda secara otomatis.',
  },
];

export interface DynamicPalettePreset {
  id: DynamicPaletteId;
  name: string;
  swatch: string;
  isDark: boolean;
  vars: {
    bg: string;
    bgAlt: string;
    surface: string;
    text: string;
    accent: string;
    accentHover: string;
    accentBorder: string;
    accentSoft: string;
    accentSoftText: string;
  };
}

export const DYNAMIC_PALETTE_PRESETS: DynamicPalettePreset[] = [
  {
    id: 'auto_waktu',
    name: 'Otomatis (Ikuti Waktu)',
    swatch: '#0052FF',
    isDark: false,
    vars: {
      bg: '#f0f6ff',
      bgAlt: '#e4efff',
      surface: '#ffffff',
      text: '#0f172a',
      accent: '#0052ff',
      accentHover: '#0041cc',
      accentBorder: '#1d4ed8',
      accentSoft: '#dbeafe',
      accentSoftText: '#1d4ed8',
    },
  },
  {
    id: 'safir',
    name: 'Safir Cerah',
    swatch: '#0052FF',
    isDark: false,
    vars: {
      bg: '#eff6ff',
      bgAlt: '#e2eeff',
      surface: '#ffffff',
      text: '#0f172a',
      accent: '#0052ff',
      accentHover: '#0041cc',
      accentBorder: '#1d4ed8',
      accentSoft: '#dbeafe',
      accentSoftText: '#0052ff',
    },
  },
  {
    id: 'zamrud',
    name: 'Zamrud Madrasah',
    swatch: '#047857',
    isDark: false,
    vars: {
      bg: '#ecfdf5',
      bgAlt: '#e2f8ee',
      surface: '#ffffff',
      text: '#064e3b',
      accent: '#047857',
      accentHover: '#065f46',
      accentBorder: '#065f46',
      accentSoft: '#d1fae5',
      accentSoftText: '#047857',
    },
  },
  {
    id: 'indigo',
    name: 'Indigo Senja',
    swatch: '#4338CA',
    isDark: false,
    vars: {
      bg: '#eef2ff',
      bgAlt: '#e3e8ff',
      surface: '#ffffff',
      text: '#1e1b4b',
      accent: '#4338ca',
      accentHover: '#3730a3',
      accentBorder: '#3730a3',
      accentSoft: '#e0e7ff',
      accentSoftText: '#4338ca',
    },
  },
  {
    id: 'teal',
    name: 'Teal Samudra',
    swatch: '#0F766E',
    isDark: false,
    vars: {
      bg: '#f0fdfa',
      bgAlt: '#e1f7f2',
      surface: '#ffffff',
      text: '#134e4a',
      accent: '#0f766e',
      accentHover: '#115e59',
      accentBorder: '#115e59',
      accentSoft: '#ccfbf1',
      accentSoftText: '#0f766e',
    },
  },
  {
    id: 'malam',
    name: 'Malam Safir',
    swatch: '#1E3A8A',
    isDark: true,
    vars: {
      bg: '#060c1a',
      bgAlt: '#091224',
      surface: '#0f172a',
      text: '#f1f5f9',
      accent: '#1d4ed8',
      accentHover: '#2563eb',
      accentBorder: '#1e40af',
      accentSoft: 'rgba(37, 99, 235, 0.22)',
      accentSoftText: '#93c5fd',
    },
  },
];

export function readSavedColorMode(): ColorMode {
  try {
    const val = window.localStorage.getItem(COLOR_MODE_STORAGE_KEY);
    if (val === 'light' || val === 'dark' || val === 'dynamic' || val === 'auto') {
      return val;
    }
  } catch {
    // ignore storage errors
  }
  return 'light';
}

export function saveColorMode(mode: ColorMode): void {
  try {
    window.localStorage.setItem(COLOR_MODE_STORAGE_KEY, mode);
  } catch {
    // ignore storage errors
  }
}

export function readSavedDynamicPalette(): DynamicPaletteId {
  try {
    const val = window.localStorage.getItem(DYNAMIC_PALETTE_STORAGE_KEY);
    if (
      val === 'auto_waktu' ||
      val === 'safir' ||
      val === 'zamrud' ||
      val === 'indigo' ||
      val === 'teal' ||
      val === 'malam'
    ) {
      return val;
    }
  } catch {
    // ignore storage errors
  }
  return 'auto_waktu';
}

export function saveDynamicPalette(palette: DynamicPaletteId): void {
  try {
    window.localStorage.setItem(DYNAMIC_PALETTE_STORAGE_KEY, palette);
  } catch {
    // ignore storage errors
  }
}

export function resolveTimeBasedDynamicPalette(date = new Date()): DynamicPalettePreset {
  const hour = date.getHours();
  if (hour >= 5 && hour < 11) {
    return DYNAMIC_PALETTE_PRESETS.find((p) => p.id === 'safir')!;
  }
  if (hour >= 11 && hour < 16) {
    return DYNAMIC_PALETTE_PRESETS.find((p) => p.id === 'teal')!;
  }
  if (hour >= 16 && hour < 19) {
    return DYNAMIC_PALETTE_PRESETS.find((p) => p.id === 'indigo')!;
  }
  return DYNAMIC_PALETTE_PRESETS.find((p) => p.id === 'malam')!;
}

export function getResolvedDynamicPreset(paletteId: DynamicPaletteId): DynamicPalettePreset {
  if (paletteId === 'auto_waktu') {
    return resolveTimeBasedDynamicPalette();
  }
  return DYNAMIC_PALETTE_PRESETS.find((p) => p.id === paletteId) || DYNAMIC_PALETTE_PRESETS[1];
}

export function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

const DYNAMIC_VAR_KEYS = [
  '--app-bg',
  '--app-bg-alt',
  '--app-surface',
  '--app-text',
  '--app-accent',
  '--app-accent-hover',
  '--app-accent-border',
  '--app-accent-soft',
  '--app-accent-soft-text',
] as const;

export function applyThemeToDocument(mode: ColorMode, paletteId: DynamicPaletteId): { isDark: boolean } {
  const root = document.documentElement;
  let effectiveDark = false;

  if (mode === 'dark') {
    effectiveDark = true;
    root.classList.remove('theme-dynamic');
    for (const k of DYNAMIC_VAR_KEYS) root.style.removeProperty(k);
  } else if (mode === 'auto') {
    effectiveDark = getSystemPrefersDark();
    root.classList.remove('theme-dynamic');
    for (const k of DYNAMIC_VAR_KEYS) root.style.removeProperty(k);
  } else if (mode === 'dynamic') {
    const preset = getResolvedDynamicPreset(paletteId);
    effectiveDark = preset.isDark;
    root.classList.add('theme-dynamic');
    root.style.setProperty('--app-bg', preset.vars.bg);
    root.style.setProperty('--app-bg-alt', preset.vars.bgAlt);
    root.style.setProperty('--app-surface', preset.vars.surface);
    root.style.setProperty('--app-text', preset.vars.text);
    root.style.setProperty('--app-accent', preset.vars.accent);
    root.style.setProperty('--app-accent-hover', preset.vars.accentHover);
    root.style.setProperty('--app-accent-border', preset.vars.accentBorder);
    root.style.setProperty('--app-accent-soft', preset.vars.accentSoft);
    root.style.setProperty('--app-accent-soft-text', preset.vars.accentSoftText);
  } else {
    effectiveDark = false;
    root.classList.remove('theme-dynamic');
    for (const k of DYNAMIC_VAR_KEYS) root.style.removeProperty(k);
  }

  root.classList.toggle('dark', effectiveDark);
  root.style.colorScheme = effectiveDark ? 'dark' : 'light';
  return { isDark: effectiveDark };
}
