// Motore per il tempo medio di accesso con cache (Lez. 1.1) e conversioni di unità.
// AMAT = t_hit + miss_rate · penalty. Modello "dopo il miss": la memoria viene interrogata solo
// dopo aver cercato in cache (miss = t_cache + t_mem). Modello "in parallelo": miss = t_mem.

export type AccessModel = 'sequenziale' | 'parallelo';

/** Tempo medio di accesso a un livello (hit rate `h` in [0,1]). */
export function amat(
  h: number,
  tCache: number,
  tMem: number,
  model: AccessModel = 'sequenziale',
): number {
  checkRate(h);
  return model === 'sequenziale' ? tCache + (1 - h) * tMem : h * tCache + (1 - h) * tMem;
}

/** Due livelli (modello sequenziale); `h2` è l'hit rate locale di L2 (sui soli miss di L1). */
export function amat2(h1: number, t1: number, h2: number, t2: number, tMem: number): number {
  checkRate(h1);
  checkRate(h2);
  return t1 + (1 - h1) * (t2 + (1 - h2) * tMem);
}

/** Hit rate necessario per ottenere il tempo medio `target`; errore se irraggiungibile. */
export function requiredHitRate(
  target: number,
  tCache: number,
  tMem: number,
  model: AccessModel = 'sequenziale',
): number {
  const h =
    model === 'sequenziale' ? 1 - (target - tCache) / tMem : (tMem - target) / (tMem - tCache);
  if (!(h >= -1e-12 && h <= 1 + 1e-12)) throw new Error('Tempo obiettivo non raggiungibile');
  return Math.min(1, Math.max(0, h));
}

function checkRate(h: number): void {
  if (!(h >= 0 && h <= 1)) throw new Error('Hit rate fuori da [0, 1]');
}

export type SizeUnit = 'B' | 'KiB' | 'MiB' | 'GiB' | 'KB' | 'MB' | 'GB';

const SIZE: Record<SizeUnit, number> = {
  B: 1,
  KiB: 2 ** 10,
  MiB: 2 ** 20,
  GiB: 2 ** 30,
  KB: 1e3,
  MB: 1e6,
  GB: 1e9,
};

/** Byte corrispondenti a `value` nell'unità data (binaria o decimale). */
export function toBytes(value: number, unit: SizeUnit): number {
  return value * SIZE[unit];
}

export type TimeUnit = 'ns' | 'µs' | 'ms';

const TIME: Record<TimeUnit, number> = { ns: 1, µs: 1e3, ms: 1e6 };

/** Converte un tempo in nanosecondi (arrotondato per evitare rumore in virgola mobile). */
export function toNs(value: number, unit: TimeUnit): number {
  return Math.round(value * TIME[unit] * 1e6) / 1e6;
}

/** Numero di linee di una cache: capacità / dimensione linea (deve dividere esattamente). */
export function cacheLines(capacityBytes: number, lineBytes: number): number {
  if (!Number.isInteger(capacityBytes / lineBytes))
    throw new Error('Capacità non multipla della linea');
  return capacityBytes / lineBytes;
}

/** Bit di indirizzo per indirizzare ogni byte di una memoria di `bytes` byte (potenza di 2). */
export function addressBits(bytes: number): number {
  const b = Math.log2(bytes);
  if (!Number.isInteger(b)) throw new Error('Dimensione non potenza di 2');
  return b;
}
