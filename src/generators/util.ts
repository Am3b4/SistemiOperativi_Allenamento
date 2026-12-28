// Utility condivise dai generatori: formattazione numerica (punto decimale) e distrattori distinti.

import { DISTRACTORS, type Distractors } from '../engine/question';
import type { Rng } from '../engine/rng';

/** Numero con `decimals` cifre decimali e punto decimale; evita "-0". */
export function fmt(x: number, decimals = 2): string {
  if (!Number.isFinite(x)) throw new Error(`Valore non finito: ${x}`);
  const s = x.toFixed(decimals);
  return /^-0(\.0+)?$/.test(s) ? s.slice(1) : s;
}

/** Numero di decimali "naturale" per un insieme di valori: 0 se tutti interi, altrimenti `max`. */
export function decimalsFor(values: number[], max = 2): number {
  return values.every((v) => Math.abs(v - Math.round(v)) < 1e-9) ? 0 : max;
}

export interface NumericOptions {
  answer: string;
  distractors: Distractors;
  /** Valori numerici dei distrattori scelti (stesso ordine). */
  values: [number, number, number, number];
}

/**
 * Costruisce risposta e 4 distrattori numerici distinti con lo stesso formato.
 * I `candidates` (errori tipici) hanno precedenza nell'ordine dato; se non bastano si usano valori
 * vicini alla risposta (± multipli di `step`), mai negativi se la risposta non è negativa.
 */
export function numericOptions(
  answer: number,
  candidates: number[],
  r: Rng,
  opts: { decimals?: number; unit?: string; step?: number } = {},
): NumericOptions {
  const finite = candidates.filter((c) => Number.isFinite(c));
  const decimals = opts.decimals ?? decimalsFor([answer, ...finite]);
  const unit = opts.unit ? ` ${opts.unit}` : '';
  const show = (v: number) => `${fmt(v, decimals)}${unit}`;
  const ansText = show(answer);
  const seen = new Set([ansText]);
  const chosen: number[] = [];
  const tryAdd = (v: number) => {
    if (chosen.length >= DISTRACTORS || !Number.isFinite(v)) return;
    if (answer >= 0 && v < 0) return;
    const t = show(v);
    if (seen.has(t)) return;
    seen.add(t);
    chosen.push(v);
  };
  for (const c of finite) tryAdd(c);
  const step =
    opts.step ?? (decimals === 0 ? Math.max(1, Math.round(Math.abs(answer) * 0.1)) : 0.25);
  for (let k = 1; chosen.length < DISTRACTORS && k < 1000; k++) {
    const sign = r.chance(0.5) ? 1 : -1;
    tryAdd(answer + sign * k * step);
    tryAdd(answer - sign * k * step);
  }
  if (chosen.length < DISTRACTORS) throw new Error('Impossibile generare distrattori distinti');
  const values = chosen as NumericOptions['values'];
  return {
    answer: ansText,
    distractors: values.map(show) as Distractors,
    values,
  };
}

/**
 * Sceglie 4 distrattori testuali distinti tra loro e dalla risposta: prima i `candidates`
 * (in ordine), poi i `fallbacks` mescolati.
 */
export function pickDistractors(
  answer: string,
  candidates: string[],
  fallbacks: string[],
  r: Rng,
): Distractors {
  const seen = new Set([answer.trim().toLowerCase()]);
  const out: string[] = [];
  for (const c of [...candidates, ...r.shuffle(fallbacks)]) {
    const k = c.trim().toLowerCase();
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(c);
    if (out.length === DISTRACTORS) return out as Distractors;
  }
  throw new Error('Distrattori insufficienti');
}

/** Tabella Markdown semplice. */
export function mdTable(header: string[], rows: (string | number)[][]): string {
  const line = (cells: (string | number)[]) => `| ${cells.join(' | ')} |`;
  return [line(header), line(header.map(() => '---')), ...rows.map(line)].join('\n');
}
