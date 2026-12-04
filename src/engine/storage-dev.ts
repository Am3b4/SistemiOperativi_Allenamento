// Motore di calcolo per I/O e dispositivi di memorizzazione (Lez. 4.1–4.3): costi di polling/interrupt/DMA,
// prestazioni HDD, scheduling del disco, write amplification ed endurance degli SSD. Puro e deterministico.
//
// Convenzioni: MB = 10^6 byte, KB = 10^3 byte (unità decimali, come per le velocità dei dischi);
// i cilindri sono interi in 0..max; MiB/KiB (binari) solo dove dichiarato dal chiamante.

// --- I/O: polling, interrupt, PIO vs DMA (Lez. 4.1) --------------------------------------------

/** % di CPU spesa a fare polling: poll/s × cicli per poll / frequenza della CPU. */
export function pollingCpuPct(pollsPerSec: number, cyclesPerPoll: number, clockHz: number): number {
  return ((pollsPerSec * cyclesPerPoll) / clockHz) * 100;
}

/** % di CPU spesa a gestire gli interrupt: interrupt/s × cicli per interrupt / frequenza. */
export function interruptCpuPct(intPerSec: number, cyclesPerInt: number, clockHz: number): number {
  return ((intPerSec * cyclesPerInt) / clockHz) * 100;
}

/** Cicli CPU di un trasferimento PIO: ogni parola attraversa la CPU. */
export function pioCycles(bytes: number, wordBytes: number, cyclesPerWord: number): number {
  return (bytes / wordBytes) * cyclesPerWord;
}

/** Dimensione (byte) oltre la quale il DMA, a costo CPU costante, costa meno del PIO. */
export function dmaBreakEvenBytes(
  dmaCycles: number,
  wordBytes: number,
  cyclesPerWord: number,
): number {
  return (dmaCycles / cyclesPerWord) * wordBytes;
}

/** Frazione (%) di tempo CPU sprecata dal polling in un ciclo calcolo + I/O. */
export function pollingWastePct(computeMs: number, ioMs: number): number {
  return (ioMs / (computeMs + ioMs)) * 100;
}

/** CPU per richiesta (µs) con polling vs interrupt e strategia più economica. */
export function pollVsInterrupt(
  latencyUs: number,
  interruptUs: number,
): { best: 'polling' | 'interrupt'; savedUs: number } {
  return latencyUs <= interruptUs
    ? { best: 'polling', savedUs: interruptUs - latencyUs }
    : { best: 'interrupt', savedUs: latencyUs - interruptUs };
}

// --- HDD (Lez. 4.2) --------------------------------------------------------------------------

/** Durata di un giro (ms). */
export function revolutionMs(rpm: number): number {
  return 60000 / rpm;
}

/** Latenza rotazionale media: mezzo giro (ms). */
export function avgRotationMs(rpm: number): number {
  return 0.5 * revolutionMs(rpm);
}

/** Tempo di trasferimento (ms) di `sizeKB` KB a `rateMBs` MB/s: KB / (MB/s) = ms. */
export function transferMs(sizeKB: number, rateMBs: number): number {
  return sizeKB / rateMBs;
}

/** T_I/O = seek + rotazione media + trasferimento (ms). */
export function ioTimeMs(seekMs: number, rpm: number, sizeKB: number, rateMBs: number): number {
  return seekMs + avgRotationMs(rpm) + transferMs(sizeKB, rateMBs);
}

/** Velocità effettiva (MB/s) = dimensione / T_I/O. */
export function effectiveRateMBs(sizeKB: number, totalMs: number): number {
  return sizeKB / totalMs;
}

// --- Scheduling del disco (Lez. 4.2) ---------------------------------------------------------

export type DiskAlgo = 'fcfs' | 'sstf' | 'scan' | 'cscan' | 'look' | 'clook';
export type DiskDir = 'up' | 'down';

export interface DiskStep {
  pos: number;
  /** Vero se in `pos` si serve una richiesta (falso per estremi e salti). */
  served: boolean;
  /** Vero se lo spostamento fino a `pos` è il salto di ritorno circolare. */
  jump?: boolean;
}

export interface DiskResult {
  algo: DiskAlgo;
  path: DiskStep[];
  /** Cilindri richiesti nell'ordine di servizio. */
  order: number[];
  /** Spostamento totale, salto di ritorno incluso. */
  total: number;
  /** Parte di `total` dovuta al salto (0 per gli altri algoritmi). */
  jump: number;
}

function finish(algo: DiskAlgo, head: number, path: DiskStep[]): DiskResult {
  let total = 0;
  let jump = 0;
  let prev = head;
  for (const s of path) {
    const d = Math.abs(s.pos - prev);
    total += d;
    if (s.jump) jump += d;
    prev = s.pos;
  }
  return { algo, path, order: path.filter((s) => s.served).map((s) => s.pos), total, jump };
}

/**
 * Simula l'algoritmo su cilindri 0..maxCyl. Convenzioni:
 * - SSTF: a parità di distanza si serve il cilindro minore.
 * - SCAN: nella direzione iniziale fino all'estremo, poi inverte e arriva all'ultima richiesta.
 * - C-SCAN: fino all'estremo, salto all'estremo opposto (spostamento contato), stessa direzione.
 * - LOOK: come SCAN ma inverte all'ultima richiesta (non raggiunge l'estremo).
 * - C-LOOK: come C-SCAN ma dall'ultima richiesta salta alla più lontana dall'altro lato (salto contato).
 * Se non ci sono richieste prima dell'estremo/dopo l'inversione i tratti vuoti non si percorrono
 * (SCAN/C-SCAN raggiungono comunque l'estremo nella direzione iniziale).
 */
export function diskSchedule(
  algo: DiskAlgo,
  head: number,
  dir: DiskDir,
  requests: number[],
  maxCyl: number,
): DiskResult {
  if (algo === 'fcfs')
    return finish(
      algo,
      head,
      requests.map((pos) => ({ pos, served: true })),
    );
  if (algo === 'sstf') {
    const left = [...requests];
    const path: DiskStep[] = [];
    let cur = head;
    while (left.length) {
      let bi = 0;
      for (let i = 1; i < left.length; i++) {
        const d = Math.abs(left[i]! - cur);
        const bd = Math.abs(left[bi]! - cur);
        if (d < bd || (d === bd && left[i]! < left[bi]!)) bi = i;
      }
      cur = left.splice(bi, 1)[0]!;
      path.push({ pos: cur, served: true });
    }
    return finish(algo, head, path);
  }
  // Algoritmi a ascensore: si lavora in direzione 'up' specchiando le coordinate se serve.
  const mirror = dir === 'down';
  const f = (x: number) => (mirror ? maxCyl - x : x);
  const h = f(head);
  const reqs = requests.map(f);
  const ahead = reqs.filter((x) => x >= h).sort((a, b) => a - b);
  const behind = reqs.filter((x) => x < h).sort((a, b) => a - b);
  const steps: DiskStep[] = ahead.map((pos) => ({ pos, served: true }));
  const edge = (pos: number, jump = false) => steps.push({ pos, served: false, jump });
  if (algo === 'scan') {
    edge(maxCyl);
    for (const pos of [...behind].reverse()) steps.push({ pos, served: true });
  } else if (algo === 'look') {
    for (const pos of [...behind].reverse()) steps.push({ pos, served: true });
  } else if (algo === 'cscan') {
    edge(maxCyl);
    if (behind.length) {
      edge(0, true);
      for (const pos of behind) steps.push({ pos, served: true });
    }
  } else {
    if (behind.length) {
      steps.push({ pos: behind[0]!, served: true, jump: true });
      for (const pos of behind.slice(1)) steps.push({ pos, served: true });
    }
  }
  return finish(
    algo,
    head,
    steps.map((s) => ({ ...s, pos: f(s.pos) })),
  );
}

// --- SSD (Lez. 4.3) --------------------------------------------------------------------------

/** WAF di un ciclo di GC: pagine del blocco / pagine liberate (blocco − valide). */
export function wafFromBlock(pagesPerBlock: number, validPages: number): number {
  if (validPages >= pagesPerBlock) throw new Error('Il blocco non ha pagine da liberare');
  return pagesPerBlock / (pagesPerBlock - validPages);
}

/** WAF = scritture fisiche su flash / scritture dell'host. */
export function waf(flashWrites: number, hostWrites: number): number {
  return flashWrites / hostWrites;
}

/** Endurance in anni: P/E × capacità / (scritture host giornaliere × WAF × 365). */
export function enduranceYears(
  peCycles: number,
  capacityGB: number,
  dailyHostGB: number,
  wafValue: number,
): number {
  return (peCycles * capacityGB) / (dailyHostGB * wafValue * 365);
}

/** TBW (TB di scritture host sopportabili) = P/E × capacità / WAF, con 1 TB = 1000 GB. */
export function tbw(peCycles: number, capacityGB: number, wafValue: number): number {
  return (peCycles * capacityGB) / wafValue / 1000;
}

/** Legge di Little per l'SSD: IOPS = queue depth / latenza (µs), opzionalmente limitati dall'interfaccia. */
export function iops(queueDepth: number, latencyUs: number, cap = Infinity): number {
  return Math.min((queueDepth / latencyUs) * 1e6, cap);
}

/** Queue depth minima (intera) per raggiungere `targetIops` con latenza `latencyUs`. */
export function queueDepthFor(targetIops: number, latencyUs: number): number {
  return Math.ceil((targetIops * latencyUs) / 1e6 - 1e-9);
}
