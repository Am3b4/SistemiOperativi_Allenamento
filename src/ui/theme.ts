import { useEffect, useState } from 'preact/hooks';

export type ThemePref = 'system' | 'light' | 'dark';

const KEY = 'so-theme';

function readTheme(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

export function applyTheme(pref: ThemePref): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (pref === 'system') delete root.dataset['theme'];
  else root.dataset['theme'] = pref;
}

export function initTheme(): ThemePref {
  const pref = readTheme();
  applyTheme(pref);
  return pref;
}

export function useTheme(): [ThemePref, (next: ThemePref) => void] {
  const [pref, setPref] = useState<ThemePref>(() => readTheme());
  useEffect(() => {
    applyTheme(pref);
    try {
      if (pref === 'system') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, pref);
    } catch {
      // Ignorato in navigazione privata restrittiva.
    }
  }, [pref]);
  return [pref, setPref];
}
