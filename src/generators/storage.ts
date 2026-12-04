// Generatori della famiglia 'storage' (Lez. 4.1–4.3): costi di I/O, tempi del disco, scheduling del
// disco, write amplification/endurance/IOPS degli SSD. Risposte e distrattori vengono da `engine/storage-dev`.

import type { Difficulty, Generator, QuestionData } from '../engine/question';
import type { Rng } from '../engine/rng';
import {
  avgRotationMs,
  dmaBreakEvenBytes,
  diskSchedule,
  effectiveRateMBs,
  enduranceYears,
  interruptCpuPct,
  iops,
  ioTimeMs,
  pioCycles,
  pollingCpuPct,
  pollingWastePct,
  pollVsInterrupt,
  queueDepthFor,
  revolutionMs,
  transferMs,
  wafFromBlock,
  type DiskAlgo,
  type DiskDir,
  type DiskResult,
} from '../engine/storage-dev';
import { fmt, numericOptions, pickDistractors } from './util';

type Notes = [string?, string?, string?];
interface Cand {
  v: number;
  note: string;
}

/** Risposta e distrattori numerici con nota per ciascun distrattore. */
function pack(
  ans: number,
  cands: Cand[],
  r: Rng,
  opts: { decimals: number; unit?: string; step?: number },
): { answer: string; distractors: [string, string, string]; notes: Notes } {
  const o = numericOptions(
    ans,
    cands.map((c) => c.v),
    r,
    opts,
  );
  const notes = o.values.map(
    (v) =>
      cands.find((c) => fmt(c.v, opts.decimals) === fmt(v, opts.decimals))?.note ??
      'Valore non ottenibile applicando correttamente la formula.',
  ) as Notes;
  return { answer: o.answer, distractors: o.distractors, notes };
}

/** Come `pack`, per opzioni testuali con note. */
function packText(
  ans: string,
  cands: { v: string; note: string }[],
  fallbacks: string[],
  r: Rng,
): { answer: string; distractors: [string, string, string]; notes: Notes } {
  const distractors = pickDistractors(
    ans,
    cands.map((c) => c.v),
    fallbacks,
    r,
  );
  const notes = distractors.map(
    (x) =>
      cands.find((c) => c.v.trim().toLowerCase() === x.trim().toLowerCase())?.note ??
      'Non corrisponde al risultato del calcolo.',
  ) as Notes;
  return { answer: ans, distractors, notes };
}

// --- io.costi (Lez. 4.1) ---------------------------------------------------------------------

type IoVariant = 'poll' | 'int' | 'pio' | 'be' | 'waste' | 'choose';

function genIo(r: Rng, d: Difficulty): QuestionData {
  const variants: IoVariant[][] = [
    ['poll', 'int'],
    ['poll', 'int', 'pio', 'waste'],
    ['pio', 'be', 'waste', 'choose'],
  ];
  const v = r.pick(variants[d - 1]!);
  const sourceRef = 'Lez. 4.1';

  if (v === 'poll' || v === 'int') {
    const ghz = r.pick([1, 2, 3, 4]);
    const rate =
      v === 'poll' ? r.pick([20000, 50000, 100000, 200000]) : r.pick([5000, 10000, 20000, 50000]);
    const cyc =
      v === 'poll' ? r.pick([200, 400, 500, 800, 1000]) : r.pick([2000, 3000, 5000, 8000]);
    const pct =
      v === 'poll' ? pollingCpuPct(rate, cyc, ghz * 1e9) : interruptCpuPct(rate, cyc, ghz * 1e9);
    const what = v === 'poll' ? 'poll' : 'interrupt';
    const stem =
      v === 'poll'
        ? `Una CPU a ${ghz} GHz controlla un registro di stato con polling, ${rate} poll al secondo; ogni poll costa ${cyc} cicli di clock.\n\nQuale percentuale del tempo di CPU è spesa nel polling?`
        : `Una CPU a ${ghz} GHz serve un dispositivo che genera ${rate} interrupt al secondo; gestire un interrupt costa ${cyc} cicli di clock (ingresso, handler, ritorno).\n\nQuale percentuale del tempo di CPU è spesa a gestire gli interrupt?`;
    const p = pack(
      pct,
      [
        { v: pct * 1000, note: 'Hai usato 1 GHz = 10⁶ Hz (MHz) invece di 10⁹ Hz.' },
        { v: pct / 100, note: 'È la frazione, non la percentuale (manca ×100).' },
        { v: pct * ghz, note: 'Hai diviso per 10⁹ senza usare la frequenza in GHz.' },
        { v: pct / ghz / 2, note: 'Hai diviso due volte per la frequenza.' },
      ],
      r,
      { decimals: 2, unit: '%', step: Math.max(0.25, Math.round(pct) / 4) },
    );
    return {
      difficulty: d,
      stem,
      ...p,
      explanation: `Cicli al secondo spesi = ${rate} × ${cyc} = ${rate * cyc}; la CPU ne offre ${ghz}·10⁹ al secondo.\n\n${what === 'poll' ? 'Polling' : 'Interrupt'}: ${rate * cyc} / ${ghz * 1e9} = ${fmt(pct / 100, 4)} = ${fmt(pct, 2)} %.`,
      sourceRef,
    };
  }

  if (v === 'pio') {
    const kib = r.pick([4, 8, 16, 64]);
    const word = r.pick([4, 8]);
    const c = r.pick([1, 2, 4, 5]);
    const ans = pioCycles(kib * 1024, word, c);
    const p = pack(
      ans,
      [
        {
          v: ans * word,
          note: 'Hai contato un ciclo per byte (×parola) invece di uno per parola.',
        },
        { v: pioCycles(kib * 1000, word, c), note: 'Hai usato 1 KiB = 1000 byte invece di 1024.' },
        { v: ans / c, note: 'Hai contato le parole ma non i cicli per parola.' },
      ],
      r,
      { decimals: 0, unit: 'cicli', step: Math.max(1, Math.round(ans * 0.1)) },
    );
    return {
      difficulty: d,
      stem: `Con I/O programmato (PIO) la CPU copia ogni parola da un registro del dispositivo alla RAM: parole da ${word} byte, ${c} ${c === 1 ? 'ciclo' : 'cicli'} di CPU per parola. Si trasferiscono ${kib} KiB (1 KiB = 1024 byte).\n\nQuanti cicli di CPU richiede il trasferimento?`,
      ...p,
      explanation: `${kib} KiB = ${kib * 1024} byte = ${(kib * 1024) / word} parole; ${(kib * 1024) / word} × ${c} = ${fmt(ans, 0)} cicli.`,
      sourceRef,
    };
  }

  if (v === 'be') {
    const word = 4;
    const c = r.pick([2, 4, 5, 10]);
    const k = r.pick([2, 4, 8, 16, 32]);
    const dma = pioCycles(k * 1024, word, c);
    const be = dmaBreakEvenBytes(dma, word, c) / 1024;
    const p = pack(
      be,
      [
        { v: dma / c, note: 'Sono parole, non KiB: manca la conversione (×4 byte, /1024).' },
        {
          v: be * word,
          note: 'Hai moltiplicato per la dimensione della parola invece di dividere i cicli.',
        },
        { v: (dma / c) * word, note: 'Sono byte, non KiB (manca /1024).' },
      ],
      r,
      { decimals: 0, unit: 'KiB', step: Math.max(1, Math.round(be / 4)) },
    );
    return {
      difficulty: d,
      stem: `Il DMA costa alla CPU una quantità fissa di ${dma} cicli (programmazione del controller + interrupt di fine). Il PIO usa parole da ${word} byte e ${c} cicli per parola (1 KiB = 1024 byte).\n\nDa quale dimensione di trasferimento il DMA costa meno cicli di CPU del PIO?`,
      ...p,
      explanation: `PIO: (N/${word})·${c} cicli; DMA: ${dma}. Uguaglianza a N = ${dma}/${c}·${word} = ${(dma / c) * word} byte = ${fmt(be, 0)} KiB. Sopra questa soglia conviene il DMA, sotto il PIO.`,
      sourceRef,
    };
  }

  if (v === 'waste') {
    const comp = r.pick([4, 6, 10, 12, 20]);
    const io = r.pick([2, 5, 8, 10, 15]);
    const pct = pollingWastePct(comp, io);
    const p = pack(
      pct,
      [
        {
          v: (io / comp) * 100,
          note: 'Hai diviso per il solo tempo di calcolo invece che per tutto il ciclo.',
        },
        { v: 100 - pct, note: 'È la quota di CPU utile, non quella sprecata.' },
        { v: (comp / io) * 100, note: 'Hai invertito il rapporto.' },
      ],
      r,
      { decimals: 1, unit: '%', step: 5 },
    );
    return {
      difficulty: d,
      stem: `Un thread esegue in ciclo ${comp} ms di calcolo seguiti da una lettura da disco di ${io} ms, durante la quale attende con polling (nessun altro processo può usare la CPU).\n\nQuale percentuale del tempo di CPU è sprecata?`,
      ...p,
      explanation: `Il ciclo dura ${comp} + ${io} = ${comp + io} ms e ${io} ms sono di attesa attiva: ${io}/${comp + io} = ${fmt(pct, 1)} %. Con interrupt la CPU libera quel tempo agli altri processi e paga solo il costo dell'interrupt.`,
      sourceRef,
    };
  }

  // choose
  let lat = r.pick([1, 2, 3, 5, 10, 20, 50, 100]);
  const irq = r.pick([4, 5, 6, 8, 10]);
  if (lat === irq) lat += 1;
  const res = pollVsInterrupt(lat, irq);
  const name = (b: 'polling' | 'interrupt') => (b === 'polling' ? 'Polling' : 'Interrupt');
  const other = res.best === 'polling' ? 'interrupt' : 'polling';
  const text = (b: 'polling' | 'interrupt', s: number) =>
    `${name(b)}: ${s} µs di CPU in meno per richiesta`;
  const ans = text(res.best, res.savedUs);
  const p = packText(
    ans,
    [
      {
        v: text(other, res.savedUs),
        note: "Hai scelto la strategia più costosa: il polling costa quanto la latenza, l'interrupt il costo fisso.",
      },
      { v: text(res.best, lat), note: 'Hai usato la latenza invece della differenza dei costi.' },
      { v: text(res.best, lat + irq), note: 'Hai sommato i due costi invece di sottrarli.' },
      {
        v: text(res.best, irq),
        note: "Hai usato il costo dell'interrupt invece della differenza.",
      },
    ],
    [text(res.best, res.savedUs + 1), text(other, lat), text(other, irq)],
    r,
  );
  return {
    difficulty: d,
    stem: `Un dispositivo risponde in ${lat} µs; gestire un interrupt costa alla CPU ${irq} µs. Con il polling la CPU resta occupata per tutta la latenza del dispositivo.\n\nQuale strategia usa meno CPU per richiesta, e di quanto?`,
    ...p,
    explanation: `Polling: ${lat} µs di CPU. Interrupt: ${irq} µs. Conviene ${res.best === 'polling' ? 'il polling' : "l'interrupt"} con ${res.savedUs} µs risparmiati. Soglia: il polling vince quando la latenza è minore del costo dell'interrupt (${irq} µs).`,
    sourceRef,
  };
}

// --- disk.tempo (Lez. 4.2) -------------------------------------------------------------------

type TimeVariant = 'rot' | 'tio' | 'rate' | 'seqrnd' | 'trand';

function genDiskTime(r: Rng, d: Difficulty): QuestionData {
  const variants: TimeVariant[][] = [
    ['rot', 'tio'],
    ['tio', 'rate', 'tio'],
    ['rate', 'seqrnd', 'trand'],
  ];
  const v = r.pick(variants[d - 1]!);
  const rpm = r.pick([5400, 7200, 10000, 15000]);
  const seek = r.pick([3, 4, 4.5, 5, 8, 9]);
  const rate = r.pick([80, 100, 125, 150, 200]);
  const sizeKB = r.pick([4, 8, 16, 32, 64, 128]);
  const units = '1 KB = 10³ byte, 1 MB = 10⁶ byte';
  const rev = revolutionMs(rpm);
  const rot = avgRotationMs(rpm);
  const tr = transferMs(sizeKB, rate);
  const tio = ioTimeMs(seek, rpm, sizeKB, rate);
  const sourceRef = 'Lez. 4.2';
  const drive = `Un disco ruota a ${rpm} RPM, ha un seek medio di ${seek} ms e una velocità di trasferimento sostenuta di ${rate} MB/s (${units}).`;

  if (v === 'rot') {
    const p = pack(
      rot,
      [
        { v: rev, note: 'È un giro intero; in media si attende mezzo giro.' },
        { v: rpm / 60, note: 'Sono i giri al secondo, non un tempo in ms.' },
        { v: rot / 2, note: 'Hai diviso per 2 due volte (quarto di giro).' },
        { v: rev * 1.5, note: 'Un giro e mezzo non ha senso: la latenza media è mezzo giro.' },
      ],
      r,
      { decimals: 2, unit: 'ms', step: 0.5 },
    );
    return {
      difficulty: d,
      stem: `Un disco ruota a ${rpm} RPM. Qual è la latenza rotazionale media (tempo medio di attesa del settore sotto la testina)?`,
      ...p,
      explanation: `Un giro dura 60000/${rpm} = ${fmt(rev, 2)} ms; in media si attende mezzo giro: ${fmt(rot, 2)} ms.`,
      sourceRef,
    };
  }

  if (v === 'tio') {
    const p = pack(
      tio,
      [
        { v: rot + tr, note: 'Hai dimenticato il tempo di seek.' },
        { v: seek + rev + tr, note: 'Hai usato un giro intero invece di mezzo giro di rotazione.' },
        { v: seek + tr, note: 'Hai dimenticato la latenza rotazionale.' },
        {
          v: seek + rot + tr * 1000,
          note: 'Hai sbagliato unità nel trasferimento (KB / (MB/s) dà già ms).',
        },
        { v: seek + rot, note: 'Hai dimenticato il tempo di trasferimento.' },
      ],
      r,
      { decimals: 2, unit: 'ms', step: 0.5 },
    );
    return {
      difficulty: d,
      stem: `${drive}\n\nQuanto dura in media la lettura di un blocco casuale di ${sizeKB} KB (seek + rotazione media + trasferimento)?`,
      ...p,
      explanation: `T<sub>seek</sub> = ${seek} ms; T<sub>rot</sub> = ½·60000/${rpm} = ${fmt(rot, 2)} ms; T<sub>transfer</sub> = ${sizeKB} KB / ${rate} MB/s = ${fmt(tr, 3)} ms.\n\nT<sub>I/O</sub> = ${fmt(tio, 2)} ms.`,
      sourceRef,
    };
  }

  if (v === 'rate') {
    const eff = effectiveRateMBs(sizeKB, tio);
    const p = pack(
      eff,
      [
        { v: rate, note: 'È la velocità di picco: ignora seek e rotazione.' },
        { v: effectiveRateMBs(sizeKB, rot + tr), note: 'Hai ignorato il tempo di seek.' },
        {
          v: effectiveRateMBs(sizeKB, seek + rev + tr),
          note: 'Hai usato un giro intero invece di mezzo giro.',
        },
        { v: eff * 1000, note: 'Hai convertito ms in s ma non KB in MB.' },
      ],
      r,
      { decimals: 2, unit: 'MB/s', step: Math.max(0.25, Math.round(eff * 4) / 16) },
    );
    return {
      difficulty: d,
      stem: `${drive}\n\nUno stream di letture casuali da ${sizeKB} KB (ognuna con seek e rotazione medi) che velocità effettiva raggiunge, in MB/s?`,
      ...p,
      explanation: `T<sub>I/O</sub> = ${seek} + ${fmt(rot, 2)} + ${fmt(tr, 3)} = ${fmt(tio, 2)} ms. Velocità effettiva = ${sizeKB} KB / ${fmt(tio, 2)} ms = ${fmt(eff, 2)} MB/s (KB/ms = MB/s), contro i ${rate} MB/s di picco.`,
      sourceRef,
    };
  }

  // seqrnd / trand: file da X MB in blocchi da b KB
  const xMB = r.pick([10, 20, 50, 100]);
  const b = r.pick([4, 8, 16, 64]);
  const n = (xMB * 1000) / b;
  const randMs = n * ioTimeMs(seek, rpm, b, rate);
  const seqMs = seek + rot + (xMB * 1000) / rate;
  const head = `${drive}\n\nSi legge un file di ${xMB} MB`;
  if (v === 'trand') {
    const secs = randMs / 1000;
    const p = pack(
      secs,
      [
        { v: randMs, note: 'È in ms, non in secondi.' },
        {
          v: (n * (rot + transferMs(b, rate))) / 1000,
          note: 'Hai ignorato il seek di ogni lettura.',
        },
        {
          v: seqMs / 1000,
          note: 'È il tempo della lettura sequenziale: un solo seek e una sola rotazione.',
        },
        {
          v: (n * (seek + rev + transferMs(b, rate))) / 1000,
          note: 'Hai usato un giro intero per lettura.',
        },
      ],
      r,
      { decimals: 2, unit: 's', step: Math.max(0.25, Math.round(secs) / 8) },
    );
    return {
      difficulty: d,
      stem: `${head} in ${n} richieste casuali da ${b} KB, ciascuna con seek e rotazione medi.\n\nQuanto tempo richiede in totale, in secondi?`,
      ...p,
      explanation: `T<sub>I/O</sub> per blocco = ${seek} + ${fmt(rot, 2)} + ${fmt(transferMs(b, rate), 3)} = ${fmt(ioTimeMs(seek, rpm, b, rate), 3)} ms; × ${n} richieste = ${fmt(randMs, 1)} ms = ${fmt(secs, 2)} s.`,
      sourceRef,
    };
  }
  const ratio = randMs / seqMs;
  const p = pack(
    ratio,
    [
      {
        v: randMs / ((xMB * 1000) / rate),
        note: 'Hai confrontato con un trasferimento sequenziale senza seek né rotazione iniziali.',
      },
      {
        v: (n * (rot + transferMs(b, rate))) / seqMs,
        note: 'Hai ignorato il seek nelle letture casuali.',
      },
      { v: seqMs / randMs, note: 'Rapporto invertito: il casuale è più lento, non più veloce.' },
      {
        v: (n * (seek + rev + transferMs(b, rate))) / seqMs,
        note: 'Hai usato un giro intero per lettura.',
      },
    ],
    r,
    { decimals: 1, unit: '×', step: Math.max(1, Math.round(ratio / 8)) },
  );
  return {
    difficulty: d,
    stem: `${head}, prima in ${n} richieste casuali da ${b} KB (ognuna con seek e rotazione medi), poi in modo sequenziale (un solo seek e una sola rotazione media, poi trasferimento continuo).\n\nQuante volte è più lenta la lettura casuale di quella sequenziale?`,
    ...p,
    explanation: `Casuale: ${n} × ${fmt(ioTimeMs(seek, rpm, b, rate), 3)} = ${fmt(randMs, 1)} ms. Sequenziale: ${seek} + ${fmt(rot, 2)} + ${(xMB * 1000) / rate} = ${fmt(seqMs, 2)} ms. Rapporto = ${fmt(ratio, 1)}.`,
    sourceRef,
  };
}

// --- disk.scheduling (Lez. 4.2) --------------------------------------------------------------

const ALGO_NAME: Record<DiskAlgo, string> = {
  fcfs: 'FCFS',
  sstf: 'SSTF',
  scan: 'SCAN',
  cscan: 'C-SCAN',
  look: 'LOOK',
  clook: 'C-LOOK',
};

const ALGO_RULE: Record<DiskAlgo, string> = {
  fcfs: "FCFS serve le richieste nell'ordine di arrivo.",
  sstf: 'SSTF serve sempre la richiesta più vicina alla testina; a parità di distanza sceglie il cilindro minore.',
  scan: "SCAN prosegue fino all'ultimo cilindro (estremo) nella direzione iniziale, poi inverte e si ferma all'ultima richiesta.",
  cscan:
    "C-SCAN prosegue fino all'estremo, salta all'estremo opposto (lo spostamento del salto si conta nel totale) e continua nella stessa direzione.",
  look: "LOOK come SCAN, ma inverte alla richiesta più lontana senza raggiungere l'estremo.",
  clook:
    "C-LOOK come C-SCAN, ma dopo l'ultima richiesta salta direttamente alla richiesta più lontana dall'altro lato (lo spostamento del salto si conta nel totale).",
};

const arrows = (xs: number[]) => xs.join(' → ');

function genDiskScheduling(r: Rng, d: Difficulty): QuestionData {
  const maxCyl = d === 1 ? 99 : r.pick([99, 199]);
  const n = d === 1 ? 5 : d === 2 ? 6 : r.int(7, 8);
  const algos: DiskAlgo[][] = [
    ['fcfs', 'sstf', 'scan', 'look'],
    ['sstf', 'scan', 'cscan', 'look', 'clook', 'fcfs'],
    ['sstf', 'scan', 'cscan', 'look', 'clook', 'scan', 'cscan', 'clook'],
  ];
  const algo = r.pick(algos[d - 1]!);
  const dir: DiskDir = r.pick(['up', 'down']);
  const head = r.int(Math.round(maxCyl * 0.15), Math.round(maxCyl * 0.85));
  let reqs: number[] = [];
  for (let attempt = 0; attempt < 100; attempt++) {
    const set = new Set<number>();
    while (set.size < n) {
      const x = r.int(1, maxCyl - 1);
      if (x !== head) set.add(x);
    }
    reqs = r.shuffle([...set]);
    const above = reqs.filter((x) => x > head).length;
    if (above >= 2 && n - above >= 2) break;
  }
  const kinds =
    algo === 'fcfs'
      ? (['total'] as const)
      : d === 1
        ? (['total'] as const)
        : d === 2
          ? (['total', 'order'] as const)
          : (['total', 'order', 'kth'] as const);
  const kind = r.pick([...kinds]);
  const run = (a: DiskAlgo, dr: DiskDir = dir): DiskResult =>
    diskSchedule(a, head, dr, reqs, maxCyl);
  const res = run(algo);
  const dirText = dir === 'up' ? 'verso i cilindri crescenti' : 'verso i cilindri decrescenti';
  const elevator = algo !== 'fcfs' && algo !== 'sstf';
  const head0 = `Un disco ha cilindri numerati da 0 a ${maxCyl}. La testina è sul cilindro ${head}${elevator ? ' e si sta muovendo ' + dirText : ''}. Coda di richieste (in ordine di arrivo): ${reqs.join(', ')}.\n\nConvenzione: ${ALGO_RULE[algo]}`;
  const others = (['fcfs', 'sstf', 'scan', 'cscan', 'look', 'clook'] as DiskAlgo[]).filter(
    (a) => a !== algo,
  );
  const opp: DiskDir = dir === 'up' ? 'down' : 'up';
  const pathText = arrows([head, ...res.path.map((s) => s.pos)]);
  const sumText = (() => {
    const pts = [head, ...res.path.map((s) => s.pos)];
    const terms = pts.slice(1).map((p, i) => Math.abs(p - pts[i]!));
    return `${terms.join(' + ')} = ${res.total}`;
  })();

  if (kind === 'total') {
    const cands: Cand[] = [];
    if (algo === 'cscan' || algo === 'clook')
      cands.push({
        v: res.total - res.jump,
        note: 'Non hai contato lo spostamento del salto di ritorno.',
      });
    if (algo === 'scan')
      cands.push({ v: run('look').total, note: "È il totale di LOOK: SCAN va fino all'estremo." });
    if (algo === 'look')
      cands.push({
        v: run('scan').total,
        note: "È il totale di SCAN: LOOK non raggiunge l'estremo.",
      });
    if (algo === 'scan' || algo === 'look' || algo === 'cscan' || algo === 'clook')
      cands.push({ v: run(algo, opp).total, note: 'Hai usato la direzione iniziale opposta.' });
    for (const o of others)
      cands.push({
        v: run(o).total,
        note: `È il totale di ${ALGO_NAME[o]}, non di ${ALGO_NAME[algo]}.`,
      });
    const p = pack(res.total, cands, r, {
      decimals: 0,
      unit: 'cilindri',
      step: Math.max(2, Math.round(res.total * 0.05)),
    });
    return {
      difficulty: d,
      stem: `${head0}\n\nQuanti cilindri percorre in totale la testina per servire tutte le richieste con ${ALGO_NAME[algo]}?`,
      ...p,
      explanation: `Percorso ${ALGO_NAME[algo]}: ${pathText}.\n\nSpostamenti: ${sumText} cilindri.`,
      sourceRef: 'Lez. 4.2',
    };
  }

  if (kind === 'order') {
    const ans = arrows(res.order);
    const cands = [
      ...others.map((o) => ({
        v: arrows(run(o).order),
        note: `È l'ordine di servizio di ${ALGO_NAME[o]}.`,
      })),
      { v: arrows(run(algo, opp).order), note: 'Hai usato la direzione iniziale opposta.' },
    ].filter((c) => c.v !== ans);
    const swapped = res.order.length > 3 ? [...res.order] : [];
    if (swapped.length) [swapped[1], swapped[2]] = [swapped[2]!, swapped[1]!];
    const fallbacks = [
      ...(swapped.length ? [arrows(swapped)] : []),
      arrows([...res.order].reverse()),
      arrows([...reqs].sort((a, b) => a - b)),
      arrows(r.shuffle(reqs)),
      arrows(r.shuffle(reqs)),
    ];
    const p = packText(ans, cands, fallbacks, r);
    return {
      difficulty: d,
      stem: `${head0}\n\nIn quale ordine vengono servite le richieste da ${ALGO_NAME[algo]}?`,
      ...p,
      explanation: `Percorso ${ALGO_NAME[algo]}: ${pathText}. Le richieste servite, in ordine: ${ans}.`,
      sourceRef: 'Lez. 4.2',
    };
  }

  // kth
  const k = r.int(2, n - 1);
  const ordinal = `${k}ª`;
  const ans = res.order[k - 1]!;
  const cands: { v: string; note: string }[] = [];
  for (const o of others) {
    const x = run(o).order[k - 1]!;
    cands.push({
      v: String(x),
      note: `È la ${ordinal} richiesta servita da ${ALGO_NAME[o]}, non da ${ALGO_NAME[algo]}.`,
    });
  }
  cands.push({
    v: String(run(algo, opp).order[k - 1]!),
    note: 'Hai usato la direzione iniziale opposta.',
  });
  const p = packText(ans.toString(), cands, reqs.map(String), r);
  return {
    difficulty: d,
    stem: `${head0}\n\nQuale cilindro viene servito per ${ordinal} da ${ALGO_NAME[algo]}?`,
    ...p,
    explanation: `Percorso ${ALGO_NAME[algo]}: ${pathText}. Ordine di servizio: ${arrows(res.order)}; la ${ordinal} richiesta è il cilindro ${ans}.`,
    sourceRef: 'Lez. 4.2',
  };
}

// --- ssd.calcoli (Lez. 4.3) ------------------------------------------------------------------

type SsdVariant = 'waf' | 'iops' | 'endur' | 'qd' | 'cap';

function genSsd(r: Rng, d: Difficulty): QuestionData {
  const variants: SsdVariant[][] = [
    ['waf', 'iops'],
    ['waf', 'endur', 'iops', 'qd'],
    ['waf', 'endur', 'cap', 'qd'],
  ];
  const v = r.pick(variants[d - 1]!);
  const sourceRef = 'Lez. 4.3';

  if (v === 'waf') {
    const B = r.pick([64, 128, 256]);
    const freed = d === 3 ? r.int(B / 16, B / 2) : B / r.pick([2, 4, 8]);
    const valid = B - freed;
    const w = wafFromBlock(B, valid);
    const p = pack(
      w,
      [
        { v: B / valid, note: 'Hai diviso per le pagine valide invece che per quelle liberate.' },
        {
          v: valid / freed,
          note: "Sono solo le copie extra per pagina liberata: manca la scrittura dell'host (+1).",
        },
        { v: freed / B, note: 'È il reciproco del WAF.' },
        {
          v: 1 + valid / B,
          note: 'Hai sommato la frazione di pagine valide a 1 (formula errata).',
        },
      ],
      r,
      { decimals: 2, step: 0.25 },
    );
    return {
      difficulty: d,
      stem: `Per fare spazio, la garbage collection sceglie un blocco da ${B} pagine con ${valid} pagine valide: le copia altrove e cancella il blocco. Le ${freed} pagine liberate servono a scrivere dati nuovi dell'host.\n\nQual è il write amplification factor (scritture flash / scritture host) di questo ciclo?`,
      ...p,
      explanation: `Scritture flash = ${valid} copie + ${freed} nuove = ${B}; scritture host = ${freed}. WAF = ${B}/${freed} = ${fmt(w, 2)}.`,
      sourceRef,
    };
  }

  if (v === 'iops' || v === 'cap' || v === 'qd') {
    const lat = r.pick([50, 80, 100, 200]);
    const qd = r.pick([2, 4, 8, 16, 32]);
    const raw = iops(qd, lat);
    if (v === 'qd') {
      const target = raw;
      const q = queueDepthFor(target, lat);
      const p = pack(
        q,
        [
          { v: (target * lat) / 1e3, note: 'Hai trattato la latenza in µs come se fosse in ms.' },
          {
            v: Math.max(1, q / 2),
            note: "Con questa profondità si raggiunge solo metà dell'obiettivo.",
          },
          { v: q * 2, note: "Con questa profondità si supera l'obiettivo: non è il minimo." },
        ],
        r,
        { decimals: 0, step: Math.max(1, Math.round(q / 4)) },
      );
      return {
        difficulty: d,
        stem: `Un SSD risponde a una lettura casuale in ${lat} µs (indipendentemente dal numero di richieste in volo, fino ai limiti dell'interfaccia). Si vogliono ${target} IOPS.\n\nQual è la queue depth minima necessaria?`,
        ...p,
        explanation: `Legge di Little: IOPS = QD / latenza, quindi QD = IOPS × latenza = ${target} × ${lat}·10⁻⁶ s = ${fmt((target * lat) / 1e6, 2)}, cioè ${q}.`,
        sourceRef,
      };
    }
    const cap =
      v === 'cap' ? Math.round((raw * r.pick([0.4, 0.5, 0.6, 0.75])) / 1000) * 1000 : Infinity;
    const ans = iops(qd, lat, cap);
    const capText = v === 'cap' ? ` L'interfaccia non può superare ${cap} IOPS.` : '';
    const cands: Cand[] = [
      { v: (qd / lat) * 1e3, note: 'Hai trattato la latenza in µs come se fosse in ms.' },
      { v: 1e6 / lat, note: 'Hai ignorato la queue depth (IOPS con una sola richiesta).' },
      { v: qd * lat, note: 'Hai moltiplicato la queue depth per la latenza invece di dividere.' },
    ];
    if (v === 'cap') cands.unshift({ v: raw, note: "Hai ignorato il limite dell'interfaccia." });
    const p = pack(ans, cands, r, {
      decimals: 0,
      unit: 'IOPS',
      step: Math.max(100, Math.round(ans / 10 / 100) * 100),
    });
    return {
      difficulty: d,
      stem: `Un SSD risponde a una lettura casuale in ${lat} µs e mantiene ${qd} richieste in volo (queue depth = ${qd}), senza perdere latenza.${capText}\n\nQuanti IOPS ottiene?`,
      ...p,
      explanation: `Legge di Little: IOPS = QD / latenza = ${qd} / ${lat}·10⁻⁶ s = ${raw} IOPS${v === 'cap' ? `; il limite dell'interfaccia (${cap}) è più basso, quindi ${ans} IOPS` : ''}.`,
      sourceRef,
    };
  }

  // endur
  const pe = r.pick([1000, 3000]);
  const cap = r.pick([256, 500, 1000]);
  const daily = r.pick([100, 200, 400, 800]);
  const w = r.pick([2, 3, 4]);
  const years = enduranceYears(pe, cap, daily, w);
  const p = pack(
    years,
    [
      {
        v: years * w,
        note: "Hai ignorato il WAF: la flash subisce più scritture di quelle dell'host.",
      },
      { v: years / w, note: 'Hai applicato il WAF due volte.' },
      { v: years * 365, note: 'Hai dimenticato di dividere per 365: è un numero di giorni.' },
      { v: (pe * cap) / (daily * w * 360), note: 'Hai usato 360 giorni per anno invece di 365.' },
    ].filter((c) => c.v > 0),
    r,
    { decimals: 1, unit: 'anni', step: Math.max(0.5, Math.round(years) / 8) },
  );
  return {
    difficulty: d,
    stem: `Un SSD da ${cap} GB ha celle con ${pe} cicli P/E (wear leveling ideale). L'host scrive ${daily} GB al giorno e il WAF medio è ${w}.\n\nPer quanti anni (365 giorni) dura il disco prima di esaurire i cicli?`,
    ...p,
    explanation: `Scritture flash totali sopportabili = ${pe} × ${cap} GB = ${pe * cap} GB; con WAF ${w} l'host può scriverne ${fmt((pe * cap) / w, 1)} GB. A ${daily} GB/giorno: ${fmt((pe * cap) / w / daily, 1)} giorni = ${fmt(years, 1)} anni.`,
    sourceRef,
  };
}

export const genIoCosti: Generator = genIo;
export const genDiskTempo: Generator = genDiskTime;
export const genDiskScheduling_: Generator = genDiskScheduling;
export const genSsdCalcoli: Generator = genSsd;

export const GENERATORS: Record<string, Generator> = {
  'io.costi': genIoCosti,
  'disk.tempo': genDiskTempo,
  'disk.scheduling': genDiskScheduling_,
  'ssd.calcoli': genSsdCalcoli,
};
