// Preferiti (localStorage `so-bookmarks`). Banca: id 'b:…'; generati: id completo
// 'gen:<kind>:<seed>:<d>', così si rigenera esattamente lo stesso quesito.

import { useEffect, useState } from 'preact/hooks';

export const BOOKMARKS_KEY = 'so-bookmarks';
const EVENT = 'app:bookmarks';

export interface Bookmark {
  id: string;
  kind: string;
  lesson: string;
  /** Istante di aggiunta. */
  ts: number;
}

export function isBookmark(x: unknown): x is Bookmark {
  if (!x || typeof x !== 'object') return false;
  const b = x as Record<string, unknown>;
  return (
    typeof b.id === 'string' &&
    /^(b|gen):/.test(b.id) &&
    typeof b.kind === 'string' &&
    typeof b.lesson === 'string' &&
    typeof b.ts === 'number' &&
    Number.isFinite(b.ts)
  );
}

/** Elenco valido e senza duplicati (vince la prima occorrenza). */
export function cleanBookmarks(x: unknown): Bookmark[] {
  if (!Array.isArray(x)) return [];
  const seen = new Set<string>();
  const out: Bookmark[] = [];
  for (const b of x) {
    if (!isBookmark(b) || seen.has(b.id)) continue;
    seen.add(b.id);
    out.push({ id: b.id, kind: b.kind, lesson: b.lesson, ts: b.ts });
  }
  return out;
}

export function toggleBookmark(list: readonly Bookmark[], b: Bookmark): Bookmark[] {
  return list.some((x) => x.id === b.id) ? list.filter((x) => x.id !== b.id) : [b, ...list];
}

type KeyValue = Pick<Storage, 'getItem' | 'setItem'>;

const defaultStorage = (): KeyValue | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

let memory: Bookmark[] = [];

export function loadBookmarks(ls: KeyValue | null = defaultStorage()): Bookmark[] {
  if (!ls) return memory;
  try {
    return cleanBookmarks(JSON.parse(ls.getItem(BOOKMARKS_KEY) ?? '[]'));
  } catch {
    return memory;
  }
}

export function saveBookmarks(list: readonly Bookmark[], ls: KeyValue | null = defaultStorage()) {
  memory = cleanBookmarks(list);
  try {
    ls?.setItem(BOOKMARKS_KEY, JSON.stringify(memory));
  } catch {
    /* quota piena o storage non disponibile: resta la copia in memoria */
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENT));
}

/** Preferiti aggiornati in tempo reale (anche da altre schede del browser). */
export function useBookmarks(): [Bookmark[], (b: Bookmark) => void, (id: string) => void] {
  const [list, setList] = useState<Bookmark[]>(() => loadBookmarks());
  useEffect(() => {
    const reload = () => setList(loadBookmarks());
    const onStorage = (e: StorageEvent) => e.key === BOOKMARKS_KEY && reload();
    window.addEventListener(EVENT, reload);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(EVENT, reload);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  const toggle = (b: Bookmark) => saveBookmarks(toggleBookmark(loadBookmarks(), b));
  const remove = (id: string) => saveBookmarks(loadBookmarks().filter((x) => x.id !== id));
  return [list, toggle, remove];
}
