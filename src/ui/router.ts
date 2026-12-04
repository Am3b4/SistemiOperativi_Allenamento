import { useEffect, useState } from 'preact/hooks';

/**
 * Rotte del sito (Sistemi Operativi). Parametri previsti:
 * - `#/allenamento/<lezione>/<tipologia>` · `#/allenamento/sprint`
 * - `#/simulazione/condivisa/<seed>` (prova condivisa deterministica)
 * - `#/teoria/<scheda>/<ancora>` · `#/guide/<guida>/<ancora>` (alias `#/guide/<tipologia>`)
 */
export const ROUTES = [
  { id: 'home', path: '/', label: 'Home' },
  { id: 'allenamento', path: '/allenamento', label: 'Allenamento' },
  { id: 'simulazione', path: '/simulazione', label: 'Simulazione' },
  { id: 'ripasso', path: '/ripasso', label: 'Ripasso' },
  { id: 'teoria', path: '/teoria', label: 'Teoria' },
  { id: 'guide', path: '/guide', label: 'Guide' },
  { id: 'statistiche', path: '/statistiche', label: 'Statistiche' },
  { id: 'preferiti', path: '/preferiti', label: 'Preferiti' },
] as const;

export type RouteId = (typeof ROUTES)[number]['id'];

export interface Location {
  route: RouteId | null;
  params: string[];
}

export function parseHash(hash: string): Location {
  const path = hash.replace(/^#/, '').split('?')[0] ?? '';
  const segments = path.split('/').filter((s) => s.length > 0);
  const [first, ...rest] = segments;
  if (first === undefined) return { route: 'home', params: [] };
  const found = ROUTES.find((r) => r.path === `/${first.toLowerCase()}`);
  if (!found) return { route: null, params: segments };
  try {
    return { route: found.id, params: rest.map(decodeURIComponent) };
  } catch {
    return { route: null, params: [] };
  }
}

export function href(route: RouteId, ...params: string[]): string {
  const r = ROUTES.find((x) => x.id === route);
  const base = r && r.path !== '/' ? r.path : '/';
  const tail = params.map(encodeURIComponent).join('/');
  return `#${base}${tail ? (base.endsWith('/') ? '' : '/') + tail : ''}`;
}

export function useLocation(): Location {
  const [loc, setLoc] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      setLoc(parseHash(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return loc;
}
