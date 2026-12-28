// Verifica che i numeri degli esempi delle guide «da zero» (concorrenza) coincidano con i motori.
import { describe, expect, it } from 'vitest';
import {
  bankerRequest,
  closedFormRange,
  detectDeadlock,
  finalValues,
  minSchedule,
  needMatrix,
  runScheduleTrace,
  safety,
  semRun,
  ticketRun,
  type Mat,
  type SemOp,
  type TicketEvent,
  type Vec,
} from '../../src/engine/concurrency';
import { semCount } from '../../src/generators/brevi';
import conc from './guida.concorrenza.md?raw';
import dead from './guida.deadlock.md?raw';

const v = (x: Vec): string => `(${x.join(', ')})`;
const P = (i: number): string => `P${i + 1}`;
const T = (i: number): string => `T${i}`;
const list = (xs: string[]): string => (xs.length === 0 ? 'nessuno' : xs.join(', '));

describe('guida.concorrenza: interleaving', () => {
  it('trace 2 thread, k = 1, v0 = 5', () => {
    const tr = runScheduleTrace(5, [1, 1], [0, 1, 1, 1, 0, 0]);
    expect(tr.final).toBe(6);
    const instr = ['load', 'add', 'store'];
    const th = [1, 2, 2, 2, 1, 1];
    const op = [0, 0, 1, 2, 1, 2];
    th.forEach((t, i) =>
      expect(conc).toContain(
        `| ${i + 1} | T${t} | \`${instr[op[i]!]}\` | ${tr.mems[i]} | ${tr.regs[i]} |`,
      ),
    );
    expect(conc).toContain('Valore finale: **6**');
  });
  it('valori possibili', () => {
    const f3 = finalValues(5, [1, 1, 1]);
    expect(conc).toContain(`**${f3.join(', ')}**`);
    const r3 = closedFormRange(5, 3, 1);
    expect(conc).toContain(`5 + 3·1 = ${r3.max}`);
    expect(conc).toContain(`5 + 1 = ${r3.min}`);
    const f2 = finalValues(5, [2, 2]);
    expect(conc).toContain(`**${f2.join(', ')}**`);
    expect(f2).toEqual(
      Array.from({ length: closedFormRange(5, 2, 2).max - 4 }, (_, i) => 5 + 2 + i).slice(0, 3),
    );
  });
  it('schedulazione minima 2x2', () => {
    const s = minSchedule(2, 2);
    expect(conc).toContain(s.map((t) => `T${t + 1}`).join(' '));
    expect(runScheduleTrace(5, [2, 2], s).final).toBe(Math.min(...finalValues(5, [2, 2])));
    expect(conc).toContain(
      `Al passo 12 il contatore vale **${runScheduleTrace(5, [2, 2], s).mems[11]}**`,
    );
  });
});

describe('guida.concorrenza: ticket lock', () => {
  const evs: [number, 'lock' | 'unlock'][] = [
    [2, 'lock'],
    [3, 'lock'],
    [1, 'lock'],
    [2, 'unlock'],
    [2, 'lock'],
    [3, 'unlock'],
  ];
  const events: TicketEvent[] = evs.map(([thread, op]) => ({ thread, op }));
  it('tabella evento per evento', () => {
    events.forEach((e, i) => {
      const r = ticketRun(events.slice(0, i + 1), 4, 4);
      const holder = r.holder === null ? 'nessuno' : T(r.holder);
      expect(conc).toContain(
        `| ${i + 1} | ${T(e.thread)} \`${e.op}\` | ${r.ticket} | ${r.turn} | ${holder} | ${list(r.waiting.map(T))} |`,
      );
    });
  });
  it('stato finale', () => {
    const r = ticketRun(events, 4, 4);
    expect(conc).toContain(
      `\`myturn\`(T1) = ${r.myturn.get(1)}, \`myturn\`(T2) = ${r.myturn.get(2)}`,
    );
    expect(conc).toContain(`Ordine di acquisizione del lock: ${r.acquired.map(T).join(', ')}.`);
    expect(conc).toContain(`4 + 4 \`lock\` = ${r.ticket}, 4 + 2 \`unlock\` = ${r.turn}`);
  });
});

describe('guida.concorrenza: semafori', () => {
  const raw: [number, 'wait' | 'post'][] = [
    [2, 'wait'],
    [4, 'wait'],
    [1, 'wait'],
    [3, 'wait'],
    [4, 'post'],
    [2, 'wait'],
    [1, 'post'],
  ];
  const ops: SemOp[] = raw.map(([thread, op]) => ({ thread, op }));
  it('tabella passo per passo (POSIX e Dijkstra)', () => {
    ops.forEach((o, i) => {
      const r = semRun(2, ops.slice(0, i + 1));
      const d = semRun(2, ops.slice(0, i + 1), { model: 'dijkstra' });
      const eff = r.effects[i];
      const woke = o.op === 'post' && eff !== null ? T(eff!) : 'nessuno';
      expect(conc).toContain(
        `| ${i + 1} | ${T(o.thread)} \`${o.op}\` | ${r.value} | ${list(r.blocked.map(T))} | ${woke} | ${d.value} |`,
      );
    });
  });
  it('risultato finale', () => {
    const r = semRun(2, ops);
    expect(conc).toContain(
      `valore **${r.value}**, un thread bloccato (**${r.blocked.map(T).join(', ')}**), risvegli nell'ordine **${r.woken.map(T).join(', ')}**`,
    );
    expect(r.blocked).toHaveLength(1);
    const d = semRun(2, ops, { model: 'dijkstra' });
    expect(conc).toContain(`il valore finale è −${-d.value}`);
    expect(d.blocked).toHaveLength(1);
  });
});

describe('guida.deadlock: Banchiere', () => {
  const alloc: Mat = [
    [1, 0, 2],
    [2, 1, 0],
    [0, 1, 1],
    [1, 1, 0],
  ];
  const max: Mat = [
    [3, 2, 2],
    [3, 2, 1],
    [1, 2, 3],
    [2, 3, 1],
  ];
  const avail: Vec = [1, 1, 1];
  const L = ['A', 'B', 'C'];
  it('dati di input riportati nella tabella', () => {
    alloc.forEach((row, i) => {
      expect(dead).toContain(`| ${P(i)} | ${row.join(' | ')} | ${max[i]!.join(' | ')} |`);
    });
    expect(L).toHaveLength(3);
  });
  it('Need e sequenza sicura', () => {
    const need = needMatrix(max, alloc);
    expect(dead).toContain(`Need: ${need.map((row, i) => `${P(i)} = ${v(row)}`).join(', ')}.`);
    const s = safety(alloc, max, avail);
    expect(s.safe).toBe(true);
    s.sequence.forEach((p, k) =>
      expect(dead).toContain(`| ${k + 1} | ${v(s.works[k]!)} | ${P(p)} |`),
    );
    expect(dead).toContain(`Work finale ${v(s.works[s.works.length - 1]!)}`);
    expect(dead).toContain(`sequenza **${s.sequence.map(P).join(', ')}**`);
    expect(dead).toContain(`${P(0)} non era eseguibile perché ${v(need[0]!)} ≰ ${v(avail)}`);
  });
  it('richieste', () => {
    expect(bankerRequest(alloc, max, avail, 1, [0, 1, 0]).outcome).toBe('granted');
    expect(bankerRequest(alloc, max, avail, 0, [1, 0, 0]).outcome).toBe('unsafe');
    expect(bankerRequest(alloc, max, avail, 2, [2, 0, 0]).outcome).toBe('exceeds-need');
    expect(bankerRequest(alloc, max, avail, 3, [0, 2, 0]).outcome).toBe('exceeds-avail');
    expect(dead).toContain('P2 chiede (0, 1, 0)');
    expect(dead).toContain('P1 chiede (1, 0, 0)');
    expect(dead).toContain('P3 chiede (2, 0, 0)');
    expect(dead).toContain('P4 chiede (0, 2, 0)');
  });
  it('errori tipici', () => {
    const useMax = safety(alloc, max, avail, { useMax: true });
    expect(useMax.sequence).toEqual([]);
    expect(dead).toContain('nessun processo parte');
    const noRel = safety(alloc, max, avail, { noRelease: true });
    expect(noRel.safe).toBe(false);
    expect(noRel.sequence).toEqual([1]);
  });
});

describe('guida.deadlock: rilevamento', () => {
  const alloc: Mat = [
    [1, 0, 1],
    [0, 2, 0],
    [2, 1, 0],
    [0, 0, 2],
    [1, 1, 1],
  ];
  const req: Mat = [
    [0, 1, 0],
    [0, 3, 0],
    [0, 0, 1],
    [1, 3, 0],
    [0, 0, 2],
  ];
  const avail: Vec = [0, 0, 1];
  it('tabella dati', () => {
    alloc.forEach((row, i) =>
      expect(dead).toContain(`| ${P(i)} | ${row.join(' | ')} | ${req[i]!.join(' | ')} |`),
    );
  });
  it('ordine, Work e deadlock', () => {
    const d = detectDeadlock(alloc, req, avail);
    let work = [...avail];
    d.order.forEach((p, k) => {
      expect(dead).toContain(`| ${k + 1} | ${v(work)} | ${P(p)} |`);
      work = work.map((x, j) => x + alloc[p]![j]!);
    });
    expect(dead).toContain(`Work finale ${v(work)}`);
    expect(dead).toContain(`Processi in deadlock: **${d.deadlocked.map(P).join(', ')}**`);
    expect(dead).toContain(`ordine di terminazione è ${d.order.map(P).join(', ')}`);
    expect(work[1]).toBe(2);
  });
  it('errore tipico: nessuna restituzione', () => {
    const d = detectDeadlock(alloc, req, avail, { noRelease: true });
    expect(dead).toContain(`sembrerebbero in deadlock ${d.deadlocked.map(P).join(', ')}`);
  });
});

describe('guida.concorrenza: valore di un semaforo', () => {
  it('semaforo a 4, 7 wait, 2 post: stessi numeri del simulatore', () => {
    const waits: SemOp[] = Array.from({ length: 7 }, (_, i) => ({ thread: i + 1, op: 'wait' }));
    const posts: SemOp[] = [1, 2].map((thread) => ({ thread, op: 'post' }));
    const row = (label: string, ops: SemOp[], bold: string) => {
      const px = semRun(4, ops, { model: 'posix' });
      const dj = semRun(4, ops, { model: 'dijkstra' });
      expect(dj.blocked).toEqual(px.blocked);
      const dv = dj.value < 0 ? `−${-dj.value}` : `${dj.value}`;
      const k = px.blocked.length;
      expect(conc).toContain(
        `| ${label} | ${7 - k} | ${k} | ${bold}${px.value}${bold} | ${bold}${dv}${bold} |`,
      );
      expect(semCount(4, 7, ops.length - 7)).toMatchObject({ blocked: k, value: px.value });
    };
    row('dopo le 7 `wait`', waits, '');
    row('dopo le 2 `post`', [...waits, ...posts], '**');
  });
});
