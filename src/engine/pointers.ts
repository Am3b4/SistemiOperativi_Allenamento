// Motore per l'aritmetica dei puntatori in C (Lez. 1.3). Modello: char 1, short 2, int 4,
// double 8, puntatore 8 byte; array contigui in ordine per righe.

export type CType = 'char' | 'short' | 'int' | 'double';

export const TYPE_SIZE: Record<CType, number> = { char: 1, short: 2, int: 4, double: 8 };
export const PTR_SIZE = 8;

export const sizeOf = (t: CType): number => TYPE_SIZE[t];

/** Indirizzo di `p + k` con p di tipo `T *` (k può essere negativo). */
export function ptrAdd(base: number, k: number, t: CType): number {
  return base + k * sizeOf(t);
}

/** Indirizzo di `&a[i][j]` per `T a[R][C]` con base `base`. */
export function elemAddr2D(base: number, i: number, j: number, cols: number, t: CType): number {
  return base + (i * cols + j) * sizeOf(t);
}

/** Valore di `q - p` in elementi (gli indirizzi devono essere allineati al tipo). */
export function ptrDiff(q: number, p: number, t: CType): number {
  const d = q - p;
  if (d % sizeOf(t) !== 0) throw new Error('Puntatori non allineati al tipo');
  return d / sizeOf(t);
}

/** `sizeof` di un array `T a[d0][d1]...`. */
export function arraySize(t: CType, dims: number[]): number {
  return dims.reduce((acc, d) => acc * d, sizeOf(t));
}

/** Formatta un indirizzo come `0x…` (8 cifre, maiuscole o minuscole). */
export function hex(n: number, upper = false, width = 8): string {
  if (!Number.isInteger(n) || n < 0) throw new Error('Indirizzo non valido');
  const s = n.toString(16).padStart(width, '0');
  return '0x' + (upper ? s.toUpperCase() : s);
}

export function parseHex(s: string): number {
  if (!/^0x[0-9a-fA-F]+$/.test(s)) throw new Error('Esadecimale non valido');
  return parseInt(s.slice(2), 16);
}

/** Valore di `*(p + k)` dove `p = a + start`. */
export function valueAt(arr: number[], start: number, k: number): number {
  const idx = start + k;
  if (idx < 0 || idx >= arr.length) throw new Error('Accesso fuori dai limiti');
  return arr[idx]!;
}
