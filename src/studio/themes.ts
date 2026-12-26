export type StudioThemeId = 'logic' | 'te' | 'abbey' | 'cyber' | 'oled';

export interface StudioThemeDef {
  id: StudioThemeId;
  name: string;
  shortName: string;
  tagline: string;
  dot: string;
  dot2: string;
  previewBg: string;
}

export const THEME_STORAGE_KEY = 'sonic-os-theme-v1';
export const THEME_CHANGED_EVENT = 'sonic-os-theme-changed';

export const STUDIO_THEMES: StudioThemeDef[] = [
  {
    id: 'logic',
    name: 'Logic Pro Glass',
    shortName: 'Logic',
    tagline: 'Ultra-clean dark DAW • smoked graphite & crisp hairlines',
    dot: '#38bdf8',
    dot2: '#f59e0b',
    previewBg: 'linear-gradient(135deg, #12151e, #1d2230)',
  },
  {
    id: 'te',
    name: 'Teenage Engineering',
    shortName: 'TE-1',
    tagline: 'Machined light aluminum • black OLED screen & orange keycaps',
    dot: '#ff5500',
    dot2: '#18181b',
    previewBg: 'linear-gradient(135deg, #e7e5e0, #d4d1ca)',
  },
  {
    id: 'abbey',
    name: 'Abbey Road Console',
    shortName: 'Abbey',
    tagline: 'Luxury obsidian & champagne gold analog mastering desk',
    dot: '#f0b94b',
    dot2: '#d97736',
    previewBg: 'linear-gradient(135deg, #150e0a, #281910)',
  },
  {
    id: 'cyber',
    name: 'Cyber Studio 2.0',
    shortName: 'Cyber',
    tagline: 'Next-gen holographic midnight cyan & electric violet',
    dot: '#00f0ff',
    dot2: '#d078ff',
    previewBg: 'linear-gradient(135deg, #060b1a, #171232)',
  },
  {
    id: 'oled',
    name: 'OLED Stage Black',
    shortName: 'OLED',
    tagline: 'Pure #000000 zero-glare live performance mode',
    dot: '#ffffff',
    dot2: '#00f0ff',
    previewBg: '#000000',
  },
];

// Map legacy 'analog' / 'emerald' saved values cleanly onto the upgraded skins
const LEGACY_MAP: Record<string, StudioThemeId> = {
  analog: 'abbey',
  emerald: 'logic',
};

export function readStoredTheme(): StudioThemeId {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return 'cyber';
    const mapped = LEGACY_MAP[raw] ?? raw;
    return STUDIO_THEMES.some(t => t.id === mapped) ? (mapped as StudioThemeId) : 'cyber';
  } catch {
    return 'cyber';
  }
}

export function applyStudioTheme(theme: StudioThemeId, persist = true): void {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
  }
  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage quota errors
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(THEME_CHANGED_EVENT, { detail: theme }));
  }
}

export function cycleStudioTheme(current: StudioThemeId): StudioThemeId {
  const idx = STUDIO_THEMES.findIndex(t => t.id === current);
  const next = STUDIO_THEMES[(idx + 1) % STUDIO_THEMES.length].id;
  applyStudioTheme(next, true);
  return next;
}
