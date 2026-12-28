import { useEffect, useState } from 'react';

export interface ThemeDef {
  id: string;
  name: string;
  tagline: string;
  scheme: 'dark' | 'light';
  /** [background, panel, accent, text] used for the preview swatch. */
  swatch: [string, string, string, string];
}

export const THEMES: ThemeDef[] = [
  {
    id: 'indigo',
    name: 'Indigo & Teal',
    tagline: 'Deep indigo with electric teal accents',
    scheme: 'dark',
    swatch: ['#11101F', '#2A2945', '#5EEAD4', '#F1F0F7'],
  },
  {
    id: 'midnight',
    name: 'Midnight & Champagne',
    tagline: 'Slate navy with warm gold highlights',
    scheme: 'dark',
    swatch: ['#0B0E17', '#2A3348', '#D9B877', '#EDEDF0'],
  },
  {
    id: 'wine',
    name: 'Burgundy & Apricot',
    tagline: 'Dark wine cellar with glowing apricot',
    scheme: 'dark',
    swatch: ['#170C12', '#422434', '#F2A65A', '#F8EEE9'],
  },
  {
    id: 'forest',
    name: 'Forest & Terracotta',
    tagline: 'Deep pine green with fired clay orange',
    scheme: 'dark',
    swatch: ['#0C1712', '#244237', '#E8875A', '#F4F0E3'],
  },
  {
    id: 'navy',
    name: 'Navy & Coral',
    tagline: 'Abyss blue with bright coral accents',
    scheme: 'dark',
    swatch: ['#0A1324', '#1F3459', '#FF8168', '#F2F5FA'],
  },
  {
    id: 'paper',
    name: 'Paper & Ink',
    tagline: 'Light parchment with terracotta ink',
    scheme: 'light',
    swatch: ['#F3EFE5', '#EAE3D4', '#C2542D', '#1E2738'],
  },
];

export const DEFAULT_THEME = 'indigo';
const STORAGE_KEY = 'toclab.theme';
const CHANGE_EVENT = 'toclab:themechange';

function findTheme(id: string | null | undefined): ThemeDef {
  return THEMES.find((t) => t.id === id) ?? THEMES.find((t) => t.id === DEFAULT_THEME)!;
}

export function storedThemeId(): string {
  try {
    const id = window.localStorage.getItem(STORAGE_KEY);
    return findTheme(id).id;
  } catch {
    return DEFAULT_THEME;
  }
}

/** Apply a theme to <html>, update browser chrome colour and persist it. */
export function applyTheme(id: string, persist = true): ThemeDef {
  const theme = findTheme(id);
  const root = document.documentElement;
  root.dataset.theme = theme.id;
  root.style.colorScheme = theme.scheme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme.swatch[0]);
  if (persist) {
    try {
      window.localStorage.setItem(STORAGE_KEY, theme.id);
    } catch {
      /* storage may be unavailable (private mode) — theme still applies for this visit */
    }
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: theme.id }));
  return theme;
}

/** Resolve a CSS custom property (e.g. "--bg") from the active theme. */
export function cssVar(name: string, fallback = ''): string {
  if (typeof window === 'undefined') return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

/** React hook: current theme plus a setter. Keeps all pickers in sync. */
export function useTheme(): { theme: ThemeDef; setTheme: (id: string) => void } {
  const [theme, setThemeState] = useState<ThemeDef>(() => findTheme(storedThemeId()));

  useEffect(() => {
    const sync = () => setThemeState(findTheme(document.documentElement.dataset.theme));
    window.addEventListener(CHANGE_EVENT, sync);
    sync();
    return () => window.removeEventListener(CHANGE_EVENT, sync);
  }, []);

  const setTheme = (id: string) => {
    const next = applyTheme(id);
    setThemeState(next);
  };

  return { theme, setTheme };
}
