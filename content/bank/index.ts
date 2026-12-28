// Banche di teoria per lezione, caricate in modo lazy (un chunk per lezione).
// File: `content/bank/<lezione con '-' al posto di '.'>.ts` (es. 2.2 → `2-2.ts`, 4.5b → `4-5b.ts`).

import type { BankItem } from '../../src/engine/question';

type Loader = () => Promise<{ BANK: BankItem[] }>;

const LOADERS: Record<string, Loader> = {
  '1.1': () => import('./1-1'),
  '1.2': () => import('./1-2'),
  '1.3': () => import('./1-3'),
  '1.4': () => import('./1-4'),
  '2.1': () => import('./2-1'),
  '2.2': () => import('./2-2'),
  '2.3': () => import('./2-3'),
  '2.4': () => import('./2-4'),
  '2.5': () => import('./2-5'),
  '2.6': () => import('./2-6'),
  '2.7': () => import('./2-7'),
  '3.1': () => import('./3-1'),
  '3.2': () => import('./3-2'),
  '3.3': () => import('./3-3'),
  '3.4': () => import('./3-4'),
  '3.5': () => import('./3-5'),
  '4.1': () => import('./4-1'),
  '4.2': () => import('./4-2'),
  '4.3': () => import('./4-3'),
  '4.4': () => import('./4-4'),
  '4.5': () => import('./4-5'),
  '4.5b': () => import('./4-5b'),
  '5.1': () => import('./5-1'),
  '5.2': () => import('./5-2'),
};

/** Lezioni che hanno una banca di teoria. */
export const BANK_LESSONS: readonly string[] = Object.keys(LOADERS);

const cache = new Map<string, Promise<BankItem[]>>();

export function loadBank(lesson: string): Promise<BankItem[]> {
  const loader = LOADERS[lesson];
  if (!loader) return Promise.resolve([]);
  let p = cache.get(lesson);
  if (!p) {
    p = loader().then((m) => m.BANK);
    cache.set(lesson, p);
    p.catch(() => cache.delete(lesson));
  }
  return p;
}

export async function loadBanks(lessons: readonly string[] = BANK_LESSONS): Promise<BankItem[]> {
  const all = await Promise.all(lessons.map(loadBank));
  return all.flat();
}
