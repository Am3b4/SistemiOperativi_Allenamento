import { describe, expect, it } from 'vitest';
import {
  bankerRequest,
  closedFormRange,
  detectDeadlock,
  finalValues,
  isSafeSequence,
  needMatrix,
  ragBlocked,
  ragCycleProcesses,
  minSchedule,
  runSchedule,
  safety,
  semRun,
  ticketRun,
} from './concurrency';
import { rng } from './rng';

describe('interleaving (3.1)', () => {
  it('un thread, un incremento: un solo valore', () => {
    expect(finalValues(5, [1])).toEqual([6]);
  });
  it('due thread, un incremento ciascuno', () => {
    expect(finalValues(0, [1, 1])).toEqual([1, 2]);
  });
  it('due thread, due incrementi: da v0+2 a v0+4', () => {
    expect(finalValues(10, [2, 2])).toEqual([12, 13, 14]);
  });
  it('la formula chiusa coincide con la ricerca esaustiva', () => {
    for (const [n, k] of [
      [2, 1],
      [2, 2],
      [2, 3],
      [2, 4],
      [3, 1],
      [3, 2],
    ] as const) {
      const { min, max } = closedFormRange(3, n, k);
      const full = Array.from({ length: max - min + 1 }, (_, i) => min + i);
      expect(finalValues(3, Array(n).fill(k)), `n=${n} k=${k}`).toEqual(full);
    }
  });
  it('runSchedule: lost update e serializzazione', () => {
    // T0 load, T1 load, T0 add, T0 store, T1 add, T1 store -> entrambi leggono 0: finale 1
    expect(runSchedule(0, [1, 1], [0, 1, 0, 0, 1, 1])).toBe(1);
    expect(runSchedule(0, [1, 1], [0, 0, 0, 1, 1, 1])).toBe(2);
  });
  it("ogni schedulazione casuale produce un valore dell'insieme", () => {
    const r = rng(7);
    const ks = [2, 2, 1];
    const set = new Set(finalValues(4, ks));
    for (let i = 0; i < 300; i++) {
      const pool = ks.flatMap((k, t) => Array<number>(k * 3).fill(t));
      expect(set.has(runSchedule(4, ks, r.shuffle(pool)))).toBe(true);
    }
  });
});

describe('minSchedule', () => {
  it('raggiunge il minimo teorico', () => {
    for (const [n, k] of [
      [2, 1],
      [3, 1],
      [2, 2],
      [2, 4],
      [3, 2],
      [4, 3],
    ] as const) {
      const ks = Array<number>(n).fill(k);
      expect(runSchedule(5, ks, minSchedule(n, k)), `n=${n} k=${k}`).toBe(
        closedFormRange(5, n, k).min,
      );
    }
  });
});

describe('ticket lock (3.2)', () => {
  it('trace di riferimento', () => {
    // T1 lock (my=0, entra), T2 lock (my=1), T3 lock (my=2), T1 unlock (turn=1 -> T2), T2 unlock (turn=2 -> T3)
    const res = ticketRun([
      { thread: 1, op: 'lock' },
      { thread: 2, op: 'lock' },
      { thread: 3, op: 'lock' },
      { thread: 1, op: 'unlock' },
      { thread: 2, op: 'unlock' },
    ]);
    expect(res.ticket).toBe(3);
    expect(res.turn).toBe(2);
    expect(res.holder).toBe(3);
    expect(res.waiting).toEqual([]);
    expect(res.acquired).toEqual([1, 2, 3]);
  });
  it('valori iniziali non nulli e rilock', () => {
    const res = ticketRun(
      [
        { thread: 1, op: 'lock' },
        { thread: 2, op: 'lock' },
        { thread: 1, op: 'unlock' },
        { thread: 1, op: 'lock' },
      ],
      5,
      5,
    );
    expect(res.ticket).toBe(8);
    expect(res.turn).toBe(6);
    expect(res.holder).toBe(2);
    expect(res.waiting).toEqual([1]);
    expect(res.myturn.get(1)).toBe(7);
  });
  it('errori', () => {
    expect(() => ticketRun([{ thread: 1, op: 'unlock' }])).toThrow();
    expect(() =>
      ticketRun([
        { thread: 1, op: 'lock' },
        { thread: 2, op: 'lock' },
        { thread: 2, op: 'unlock' },
      ]),
    ).toThrow();
  });
});

describe('semafori (3.4)', () => {
  const w = (thread: number) => ({ thread, op: 'wait' as const });
  const p = (thread: number) => ({ thread, op: 'post' as const });
  it('POSIX: wait bloccanti e post FIFO', () => {
    const res = semRun(0, [w(1), w(2), w(3), p(4), p(4)]);
    expect(res.value).toBe(0);
    expect(res.woken).toEqual([1, 2]);
    expect(res.blocked).toEqual([3]);
  });
  it('Dijkstra: valore negativo = thread in attesa', () => {
    const res = semRun(1, [w(1), w(2), w(3)], { model: 'dijkstra' });
    expect(res.value).toBe(-2);
    expect(res.blocked).toEqual([2, 3]);
    const res2 = semRun(1, [w(1), w(2), w(3), p(1)], { model: 'dijkstra' });
    expect(res2.value).toBe(-1);
    expect(res2.woken).toEqual([2]);
  });
  it('post senza bloccati incrementa; errori tipici differiscono', () => {
    expect(semRun(2, [p(1), p(1)]).value).toBe(4);
    const ops = [w(1), w(2), p(3)];
    expect(semRun(0, ops).woken).toEqual([1]);
    expect(semRun(0, ops, { lifo: true }).woken).toEqual([2]);
    expect(semRun(0, ops, { alwaysIncrement: true }).value).toBe(1);
  });
  it('i modelli concordano su bloccati e risvegli; value_D = value_P - |bloccati| (se bloccati)', () => {
    const r = rng(11);
    for (let i = 0; i < 200; i++) {
      const init = r.int(0, 3);
      const seq: { thread: number; op: 'wait' | 'post' }[] = [];
      // thread di wait sempre nuovi (mai bloccati che operano); post da thread esterni
      let t = 1;
      for (let s = 0; s < 8; s++) {
        if (r.chance(0.5)) seq.push({ thread: t++, op: 'wait' });
        else seq.push({ thread: 100 + s, op: 'post' });
      }
      const a = semRun(init, seq, { model: 'posix' });
      const b = semRun(init, seq, { model: 'dijkstra' });
      expect(b.blocked).toEqual(a.blocked);
      expect(b.woken).toEqual(a.woken);
      expect(b.value).toBe(a.blocked.length > 0 ? -a.blocked.length : a.value);
    }
  });
});

describe('Banchiere (3.5)', () => {
  // Esempio indipendente: 4 processi, 2 risorse.
  const alloc = [
    [1, 0],
    [0, 1],
    [1, 1],
    [0, 0],
  ];
  const max = [
    [2, 1],
    [1, 2],
    [2, 2],
    [1, 1],
  ];
  const avail = [1, 1];
  it('Need = Max - Allocation', () => {
    expect(needMatrix(max, alloc)).toEqual([
      [1, 1],
      [1, 1],
      [1, 1],
      [1, 1],
    ]);
  });
  it('sequenza con indice più basso', () => {
    const s = safety(alloc, max, avail);
    expect(s.safe).toBe(true);
    expect(s.sequence).toEqual([0, 1, 2, 3]);
    expect(s.works[s.works.length - 1]).toEqual([3, 3]);
    expect(isSafeSequence(alloc, max, avail, s.sequence)).toBe(true);
  });
  it('stato non sicuro', () => {
    const s = safety(
      [
        [1, 0],
        [0, 1],
      ],
      [
        [2, 2],
        [2, 2],
      ],
      [0, 0],
    );
    expect(s.safe).toBe(false);
    expect(s.stuck).toEqual([0, 1]);
  });
  it("errori tipici cambiano l'esito", () => {
    const a2 = [
      [1, 0],
      [0, 1],
    ];
    const m2 = [
      [1, 1],
      [1, 1],
    ];
    expect(safety(a2, m2, [1, 0]).sequence).toEqual([1, 0]);
    expect(safety(a2, m2, [1, 0], { noRelease: true }).safe).toBe(false);
    expect(safety(alloc, max, avail, { useMax: true }).safe).toBe(false);
  });
  it('richieste', () => {
    expect(bankerRequest(alloc, max, avail, 0, [1, 1]).outcome).toBe('granted');
    expect(bankerRequest(alloc, max, avail, 0, [2, 0]).outcome).toBe('exceeds-need');
    expect(bankerRequest(alloc, max, [0, 1], 0, [1, 0]).outcome).toBe('exceeds-avail');
    // P0 prende l'unico [1,1]: restano Available [0,0]; nessuno può terminare (Need ≥ [1,1])
    expect(bankerRequest(alloc, max, [1, 1], 3, [1, 1]).outcome).toBe('granted');
    expect(bankerRequest(alloc, max, [1, 0], 0, [1, 0]).outcome).toBe('unsafe');
  });
  it('proprietà: la sequenza restituita è eseguibile; stato non sicuro => nessuna permutazione valida', () => {
    const r = rng(3);
    for (let i = 0; i < 300; i++) {
      const n = r.int(2, 4);
      const m = r.int(1, 3);
      const mx = Array.from({ length: n }, () => Array.from({ length: m }, () => r.int(0, 4)));
      const al = mx.map((row) => row.map((x) => r.int(0, x)));
      const av = Array.from({ length: m }, () => r.int(0, 3));
      const s = safety(al, mx, av);
      if (s.safe) expect(isSafeSequence(al, mx, av, s.sequence)).toBe(true);
      const perms = permutations(Array.from({ length: n }, (_, k) => k));
      expect(perms.some((q) => isSafeSequence(al, mx, av, q))).toBe(s.safe);
    }
  });
});

function permutations(xs: number[]): number[][] {
  if (xs.length <= 1) return [xs];
  return xs.flatMap((x, i) =>
    permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]),
  );
}

describe('rilevamento (3.5)', () => {
  it('grafo: ciclo P0 -> P1 -> P0 con P2 in attesa', () => {
    // R0 in P0, R1 in P1, R2 in P2. P0 chiede R1, P1 chiede R0, P2 chiede R0.
    const g = { holder: [0, 1, 2], requests: [[1], [0], [0]] };
    expect(ragCycleProcesses(g)).toEqual([0, 1]);
    expect(ragBlocked(g)).toEqual([0, 1, 2]);
  });
  it('grafo senza ciclo', () => {
    const g = { holder: [0, 1], requests: [[1], [], []] };
    expect(ragCycleProcesses(g)).toEqual([]);
    expect(ragBlocked(g)).toEqual([]);
  });
  it('multi-istanza: riferimento', () => {
    const alloc = [
      [0, 1],
      [1, 0],
      [1, 1],
      [0, 0],
    ];
    const request = [
      [1, 0],
      [0, 1],
      [0, 0],
      [0, 0],
    ];
    // P3 senza risorse è finito; P2 non chiede nulla e termina (+[1,1]); Work=[1,1]: P0 e poi P1 terminano.
    const res = detectDeadlock(alloc, request, [0, 0]);
    expect(res.deadlocked).toEqual([]);
    expect(res.order).toEqual([2, 0, 1]);
    // senza restituzione solo P2 termina (richieste nulle)
    expect(detectDeadlock(alloc, request, [0, 0], { noRelease: true }).deadlocked).toEqual([0, 1]);
    // P0 e P1 si aspettano a vicenda
    const dead = detectDeadlock(
      [
        [1, 0],
        [0, 1],
      ],
      [
        [0, 1],
        [1, 0],
      ],
      [0, 0],
    );
    expect(dead.deadlocked).toEqual([0, 1]);
  });
  it('istanza singola: il rilevamento matriciale coincide con ragBlocked', () => {
    const r = rng(5);
    for (let i = 0; i < 300; i++) {
      const n = r.int(2, 5);
      const m = r.int(2, 4);
      const holder = Array.from({ length: m }, () => (r.chance(0.8) ? r.int(0, n - 1) : null));
      const requests = Array.from({ length: n }, (_, p) =>
        r.chance(0.7) ? [r.int(0, m - 1)].filter((x) => holder[x] !== p) : [],
      );
      const g = { holder, requests };
      const alloc = Array.from({ length: n }, (_, p) => holder.map((h) => (h === p ? 1 : 0)));
      const req = requests.map((rs) =>
        Array.from({ length: m }, (_, j) => (rs.includes(j) ? 1 : 0)),
      );
      const avail = holder.map((h) => (h === null ? 1 : 0));
      // una richiesta su risorsa libera è soddisfacibile: il matriciale la gestisce con Work
      expect(detectDeadlock(alloc, req, avail).deadlocked).toEqual(ragBlockedFree(g, n));
    }
  });
});

/** Come ragBlocked, ma i processi che richiedono solo risorse libere non sono mai bloccati. */
function ragBlockedFree(
  g: { holder: (number | null)[]; requests: number[][] },
  n: number,
): number[] {
  // Riferimento indipendente: iterazione di punto fisso su "può terminare".
  const fin = new Array<boolean>(n).fill(false);
  const held = (p: number) => g.holder.some((h) => h === p);
  for (let p = 0; p < n; p++) if (!held(p)) fin[p] = true;
  const free = new Set(g.holder.flatMap((h, r) => (h === null ? [r] : [])));
  for (let ch = true; ch;) {
    ch = false;
    for (let p = 0; p < n; p++) {
      if (fin[p]) continue;
      if (g.requests[p]!.every((r) => free.has(r))) {
        fin[p] = true;
        g.holder.forEach((h, r) => {
          if (h === p) free.add(r);
        });
        ch = true;
      }
    }
  }
  return fin.flatMap((f, p) => (f ? [] : [p]));
}
