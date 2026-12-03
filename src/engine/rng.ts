// PRNG deterministico con seed (mulberry32). Modulo puro senza dipendenze UI/storage.

export interface Rng {
  /** Numero reale in [0, 1). */
  next(): number;
  /** Intero in [min, max] (estremi inclusi). */
  int(min: number, max: number): number;
  /** Sceglie un elemento casuale dall'array. */
  pick<T>(xs: readonly T[]): T;
  /** Restituisce una copia mescolata (Fisher-Yates). */
  shuffle<T>(xs: readonly T[]): T[];
  /** Vero con probabilità p. */
  chance(p: number): boolean;
}

export function rng(seed: number): Rng {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  return {
    next,
    int,
    pick: (xs) => {
      if (xs.length === 0) throw new Error('pick from empty array');
      return xs[int(0, xs.length - 1)]!;
    },
    shuffle: (xs) => {
      const out = [...xs];
      for (let i = out.length - 1; i > 0; i--) {
        const j = int(0, i);
        [out[i], out[j]] = [out[j]!, out[i]!];
      }
      return out;
    },
    chance: (p) => next() < p,
  };
}

export function newSeed(): number {
  return Math.floor(Math.random() * 4294967296) >>> 0;
}
