// Registro dei generatori parametrici. Ogni famiglia esporta `GENERATORS: Record<kind, Generator>`.
// Id dei quesiti generati: 'gen:<kind>:<seed>:<difficoltà>' (riproducibile, anche per prove condivise).

import { buildQuestion, type Difficulty, type Generator, type Question } from '../engine/question';
import { rng } from '../engine/rng';
import { GENERATORS as BASICS } from './basics';
import { GENERATORS as BREVI } from './brevi';
import { GENERATORS as CONCURRENCY } from './concurrency';
import { GENERATORS as FS } from './fs';
import { GENERATORS as MEMORY } from './memory';
import { GENERATORS as SCHED } from './sched';
import { GENERATORS as SCHED2 } from './sched2';
import { GENERATORS as STORAGE } from './storage';
import { GENERATORS as TLB } from './tlb';
import { GENERATORS as VM } from './vm';

export const GENERATORS: Readonly<Record<string, Generator>> = {
  ...BASICS,
  ...BREVI,
  ...SCHED,
  ...SCHED2,
  ...MEMORY,
  ...TLB,
  ...VM,
  ...CONCURRENCY,
  ...STORAGE,
  ...FS,
};

export function hasGenerator(kind: string): boolean {
  return Object.prototype.hasOwnProperty.call(GENERATORS, kind);
}

export function genId(kind: string, seed: number, difficulty: Difficulty): string {
  return `gen:${kind}:${seed >>> 0}:${difficulty}`;
}

export function parseGenId(
  id: string,
): { kind: string; seed: number; difficulty: Difficulty } | null {
  const m = /^gen:([a-z0-9]+\.[a-z]+):(\d+)(?::([123]))?$/.exec(id);
  if (!m) return null;
  const seed = Number(m[2]);
  if (!Number.isSafeInteger(seed) || seed > 0xffffffff) return null;
  return { kind: m[1]!, seed, difficulty: Number(m[3] ?? 2) as Difficulty };
}

/** Genera il quesito `gen:<kind>:<seed>:<difficulty>` (deterministico). */
export function generate(kind: string, seed: number, difficulty: Difficulty): Question {
  const g = GENERATORS[kind];
  if (!g) throw new Error(`Nessun generatore per ${kind}`);
  const data = g(rng(seed >>> 0), difficulty);
  const q = buildQuestion({ ...data, kind }, seed >>> 0, genId(kind, seed, difficulty));
  return { ...q, seed: seed >>> 0 };
}

/** Rigenera un quesito dal suo id (null se l'id non è valido o il generatore manca). */
export function fromGenId(id: string): Question | null {
  const p = parseGenId(id);
  if (!p || !hasGenerator(p.kind)) return null;
  return generate(p.kind, p.seed, p.difficulty);
}
