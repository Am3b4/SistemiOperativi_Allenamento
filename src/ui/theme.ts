import { useCallback, useEffect, useState } from 'preact/hooks';

export type ThemePref = 'system' | 'light' | 'sepia' | 'dark';

const KEY = 'so-theme';

const THEME_COLORS: Record<'light' | 'sepia' | 'dark', string> = {
  light: '#f6f7f9',
  sepia: '#f3ede0',
  dark: '#0f131a',
};

let transitionTimer: ReturnType<typeof setTimeout> | undefined;

function readTheme(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'sepia' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

function resolveTheme(pref: ThemePref): 'light' | 'sepia' | 'dark' {
  if (pref !== 'system') return pref;
  if (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'light';
}

function syncThemeColor(pref: ThemePref): void {
  if (typeof document === 'undefined') return;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', THEME_COLORS[resolveTheme(pref)]);
  }
}

export function applyTheme(pref: ThemePref, animate = false): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (animate) {
    root.classList.add('theme-transition');
    if (transitionTimer) clearTimeout(transitionTimer);
    transitionTimer = setTimeout(() => {
      root.classList.remove('theme-transition');
      transitionTimer = undefined;
    }, 240);
  }
  if (pref === 'system') delete root.dataset['theme'];
  else root.dataset['theme'] = pref;
  syncThemeColor(pref);
}

export function initTheme(): ThemePref {
  const pref = readTheme();
  applyTheme(pref, false);
  return pref;
}

export function useTheme(): [ThemePref, (next: ThemePref) => void] {
  const [pref, setPref] = useState<ThemePref>(() => readTheme());

  const updateTheme = useCallback((next: ThemePref) => {
    applyTheme(next, true);
    setPref(next);
  }, []);

  useEffect(() => {
    applyTheme(pref, false);
    try {
      if (pref === 'system') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, pref);
    } catch {
      // Ignorato in navigazione privata restrittiva.
    }

    if (pref !== 'system' || typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onSchemeChange = () => syncThemeColor('system');
    mq.addEventListener('change', onSchemeChange);
    return () => mq.removeEventListener('change', onSchemeChange);
  }, [pref]);

  return [pref, updateTheme];
}
