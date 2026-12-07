import { useEffect, useState } from 'preact/hooks';

export type FontScale = 'md' | 'lg' | 'xl';

export interface A11yPrefs {
  fontScale: FontScale;
  highContrast: boolean;
  dsaReading: boolean;
  reducedMotion: boolean;
}

export const DEFAULT_A11Y: A11yPrefs = {
  fontScale: 'md',
  highContrast: false,
  dsaReading: false,
  reducedMotion: false,
};

const KEY = 'so-a11y';
const EVENT = 'app:a11y';

function sanitize(raw: unknown): A11yPrefs {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_A11Y };
  const obj = raw as Record<string, unknown>;
  const fs = obj['fontScale'];
  const fontScale: FontScale = fs === 'lg' || fs === 'xl' ? fs : 'md';
  return {
    fontScale,
    highContrast: obj['highContrast'] === true,
    dsaReading: obj['dsaReading'] === true,
    reducedMotion: obj['reducedMotion'] === true,
  };
}

export function getA11y(): A11yPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_A11Y };
    return sanitize(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_A11Y };
  }
}

export function applyA11y(prefs: A11yPrefs): void {
  const root = document.documentElement;
  if (prefs.fontScale === 'md') delete root.dataset['font'];
  else root.dataset['font'] = prefs.fontScale;

  if (prefs.highContrast) root.dataset['contrast'] = 'high';
  else delete root.dataset['contrast'];

  if (prefs.dsaReading) root.dataset['reading'] = 'dsa';
  else delete root.dataset['reading'];

  if (prefs.reducedMotion) root.dataset['motion'] = 'reduce';
  else delete root.dataset['motion'];
}

export function setA11y(next: A11yPrefs): void {
  const clean = sanitize(next);
  try {
    localStorage.setItem(KEY, JSON.stringify(clean));
  } catch {
    // Navigazione privata o quota piena.
  }
  applyA11y(clean);
  window.dispatchEvent(new CustomEvent(EVENT, { detail: clean }));
}

export function initA11y(): void {
  applyA11y(getA11y());
}

export function useA11y(): [A11yPrefs, (next: A11yPrefs) => void, () => void] {
  const [prefs, setState] = useState<A11yPrefs>(getA11y);
  useEffect(() => {
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<A11yPrefs>).detail;
      setState(detail ? sanitize(detail) : getA11y());
    };
    window.addEventListener(EVENT, onChange);
    return () => window.removeEventListener(EVENT, onChange);
  }, []);
  const update = (next: A11yPrefs) => setA11y(next);
  const reset = () => setA11y(DEFAULT_A11Y);
  return [prefs, update, reset];
}
