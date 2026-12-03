import { describe, expect, it } from 'vitest';
import { renderC, simulate, staticForks, staticPrints, type Stmt } from './fork';

const F: Stmt = { t: 'fork' };
const P = (s: string): Stmt => ({ t: 'print', s });

describe('simulate', () => {
  it('fork in sequenza: 2^k processi', () => {
    const r = simulate([F, F, P('A')]);
    expect(r.processes).toBe(4);
    expect(r.lines).toBe(4);
    expect(r.forkCalls).toBe(3);
  });

  it('ciclo for con fork: 2^n', () => {
    expect(simulate([{ t: 'for', n: 3, body: [F] }]).processes).toBe(8);
    expect(simulate([{ t: 'for', n: 0, body: [F] }]).processes).toBe(1);
  });

  it('if (fork() == 0): solo il figlio stampa A', () => {
    const r = simulate([{ t: 'if', cond: { k: 'fork', cmp: '== 0' }, then: [P('A')] }, P('B')]);
    expect(r).toMatchObject({ processes: 2, lines: 3, perLabel: { A: 1, B: 2 } });
  });

  it('&& con corto circuito: 3 processi, una sola stampa', () => {
    const c = { k: 'fork', cmp: '== 0' } as const;
    const r = simulate([{ t: 'if', cond: { k: 'and', a: c, b: c }, then: [P('A')] }]);
    expect(r).toMatchObject({ processes: 3, lines: 1 });
  });

  it('|| con corto circuito: 3 processi, due stampe', () => {
    const c = { k: 'fork', cmp: '== 0' } as const;
    const r = simulate([{ t: 'if', cond: { k: 'or', a: c, b: c }, then: [P('A')] }]);
    expect(r).toMatchObject({ processes: 3, lines: 2 });
  });

  it('pid = fork() in un ciclo: i figli ereditano pid', () => {
    const r = simulate([
      {
        t: 'for',
        n: 2,
        body: [{ t: 'assign' }, { t: 'if', cond: { k: 'pid', cmp: '== 0' }, then: [P('A')] }],
      },
    ]);
    expect(r.processes).toBe(4);
    expect(r.perLabel.A).toBe(3);
  });

  it('else e allTrue', () => {
    const prog: Stmt[] = [
      { t: 'assign' },
      { t: 'if', cond: { k: 'pid', cmp: '> 0' }, then: [F], else: [P('F')] },
    ];
    expect(simulate(prog)).toMatchObject({ processes: 3, lines: 1 });
    expect(simulate(prog, { allTrue: true }).processes).toBe(4);
  });

  it('limite sui processi', () => {
    expect(() => simulate([{ t: 'for', n: 20, body: [F] }])).toThrow();
  });
});

describe('conteggi statici e rendering', () => {
  it('staticForks e staticPrints srotolano i cicli', () => {
    const prog: Stmt[] = [{ t: 'for', n: 3, body: [F, P('x')] }, P('y')];
    expect(staticForks(prog)).toBe(3);
    expect(staticPrints(prog)).toBe(4);
  });

  it('renderC produce C plausibile', () => {
    const c = renderC([
      { t: 'for', n: 2, body: [F] },
      { t: 'assign' },
      { t: 'if', cond: { k: 'pid', cmp: '== 0' }, then: [P('A')] },
    ]);
    expect(c).toContain('for (int i = 0; i < 2; i++) fork();');
    expect(c).toContain('int pid;');
    expect(c).toContain('if (pid == 0) {');
    expect(c).toContain('printf("A\\n");');
  });
});
