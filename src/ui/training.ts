// Logica pura dell'Allenamento: filtri ↔ URL, pool di quesiti, scelta del prossimo quesito.

import { KINDS, type KindDef } from '../../content/kinds';
import { LESSONS, type LessonDef } from '../../content/topics';
import type { BankItem, Difficulty } from '../engine/question';
import type { Rng } from '../engine/rng';

export type TypeFilter = 'tutti' | 'teoria' | 'esercizi';
export const ALL = 'tutte';

export interface TrainingFilter {
  /** Id lezione oppure 'tutte'. */
  lesson: string;
  /** Tipologie selezionate (vuoto = tutte quelle disponibili). */
  kinds: string[];
  /** 0 = qualsiasi. */
  difficulty: 0 | Difficulty;
  type: TypeFilter;
}

export const DEFAULT_FILTER: TrainingFilter = {
  lesson: ALL,
  kinds: [],
  difficulty: 0,
  type: 'tutti',
};

export interface Availability {
  bankLessons: readonly string[];
  hasGenerator: (kind: string) => boolean;
}

export function isKindAvailable(k: KindDef, av: Availability): boolean {
  return k.mode === 'generatore' ? av.hasGenerator(k.id) : av.bankLessons.includes(k.lesson);
}

export function availableLessons(av: Availability): LessonDef[] {
  return LESSONS.filter((l) => KINDS.some((k) => k.lesson === l.id && isKindAvailable(k, av)));
}

export function availableKinds(lesson: string, av: Availability): KindDef[] {
  return KINDS.filter((k) => (lesson === ALL || k.lesson === lesson) && isKindAvailable(k, av));
}

/** Tipologie effettivamente in gioco con il filtro dato. */
export function selectedKinds(f: TrainingFilter, av: Availability): KindDef[] {
  return availableKinds(f.lesson, av).filter(
    (k) =>
      (f.kinds.length === 0 || f.kinds.includes(k.id)) &&
      (f.type === 'tutti' || (f.type === 'teoria') === (k.mode === 'teoria')),
  );
}

/**
 * URL: `#/allenamento/<lezione>/<kind1,kind2>` con query facoltativa `?d=2&t=teoria`.
 * Qui si convertono solo i segmenti di percorso e la query già separati.
 */
export function filterFromRoute(params: string[], query = ''): TrainingFilter {
  const [lessonP, kindsP] = params;
  const lesson = lessonP && LESSONS.some((l) => l.id === lessonP) ? lessonP : ALL;
  const kinds = (kindsP ?? '')
    .split(',')
    .filter((k) => KINDS.some((x) => x.id === k && (lesson === ALL || x.lesson === lesson)));
  const q = new URLSearchParams(query);
  const d = Number(q.get('d'));
  const t = q.get('t');
  return {
    lesson,
    kinds,
    difficulty: d === 1 || d === 2 || d === 3 ? d : 0,
    type: t === 'teoria' || t === 'esercizi' ? t : 'tutti',
  };
}

export function routeFromFilter(f: TrainingFilter): string {
  const parts = ['#/allenamento'];
  if (f.lesson !== ALL || f.kinds.length > 0) parts.push(encodeURIComponent(f.lesson));
  if (f.kinds.length > 0) parts.push(f.kinds.map(encodeURIComponent).join(','));
  const q = new URLSearchParams();
  if (f.difficulty) q.set('d', String(f.difficulty));
  if (f.type !== 'tutti') q.set('t', f.type);
  const qs = q.toString();
  return parts.join('/') + (qs ? `?${qs}` : '');
}

export type Pick =
  { type: 'bank'; item: BankItem } | { type: 'gen'; kind: string; difficulty: Difficulty };

export interface Pool {
  /** Quesiti di banca per tipologia, già filtrati per difficoltà. */
  bank: Map<string, BankItem[]>;
  genKinds: string[];
}

export function buildPool(f: TrainingFilter, av: Availability, bank: readonly BankItem[]): Pool {
  const kinds = selectedKinds(f, av);
  const ids = new Set(kinds.map((k) => k.id));
  const byKind = new Map<string, BankItem[]>();
  for (const item of bank) {
    if (!ids.has(item.kind)) continue;
    if (f.difficulty && item.difficulty !== f.difficulty) continue;
    const list = byKind.get(item.kind) ?? [];
    list.push(item);
    byKind.set(item.kind, list);
  }
  return {
    bank: byKind,
    genKinds: kinds.filter((k) => k.mode === 'generatore').map((k) => k.id),
  };
}

export function poolSize(p: Pool): number {
  return p.genKinds.length + p.bank.size;
}

/**
 * Sceglie il prossimo quesito: prima una tipologia uniformemente (così gli esercizi non vengono
 * sommersi dalla banca), poi un item evitando quelli in `recent` finché possibile.
 */
export function pickNext(
  p: Pool,
  r: Rng,
  difficulty: 0 | Difficulty,
  recent: readonly string[] = [],
): Pick | null {
  const kinds = [...p.bank.keys(), ...p.genKinds];
  if (kinds.length === 0) return null;
  const kind = r.pick(kinds);
  const items = p.bank.get(kind);
  if (!items) {
    const d = difficulty || (r.int(1, 3) as Difficulty);
    return { type: 'gen', kind, difficulty: d };
  }
  const fresh = items.filter((x) => !recent.includes(x.id));
  return { type: 'bank', item: r.pick(fresh.length > 0 ? fresh : items) };
}
