// Motore per programmi C con fork(): mini-AST, simulazione dell'albero dei processi, resa in C.
// Modello: fork() non fallisce mai; restituisce 0 al figlio e un PID > 0 al padre.

export type Cmp = '== 0' | '!= 0' | '> 0';

export type Cond =
  | { k: 'fork'; cmp: Cmp } // fork() <cmp>
  | { k: 'pid'; cmp: Cmp } // pid <cmp>
  | { k: 'and' | 'or'; a: Cond; b: Cond };

export type Stmt =
  | { t: 'fork' } // fork();
  | { t: 'assign' } // pid = fork();
  | { t: 'print'; s: string } // printf("<s>\n");
  | { t: 'for'; n: number; body: Stmt[] }
  | { t: 'if'; cond: Cond; then: Stmt[]; else?: Stmt[] };

export interface SimResult {
  /** Processi totali (incluso l'iniziale). */
  processes: number;
  /** Righe stampate in totale (ogni printf termina con \n). */
  lines: number;
  /** Righe per etichetta di printf. */
  perLabel: Record<string, number>;
  /** Chiamate a fork() effettivamente eseguite (= processes − 1). */
  forkCalls: number;
}

export interface SimOptions {
  maxProcs?: number;
  /** Errore tipico: tratta ogni condizione `if` come vera (le fork nelle condizioni restano eseguite). */
  allTrue?: boolean;
}

interface State {
  pid: number;
}

const test = (cmp: Cmp, v: number): boolean =>
  cmp === '== 0' ? v === 0 : cmp === '!= 0' ? v !== 0 : v > 0;

/** Simula il programma (corpo di main) e conta processi e righe stampate. */
export function simulate(prog: Stmt[], opts: SimOptions = {}): SimResult {
  const maxProcs = opts.maxProcs ?? 4096;
  let processes = 1;
  let lines = 0;
  let nextPid = 100;
  const perLabel: Record<string, number> = {};

  const forkEval = (st: State, k: (s: State, ret: number) => void) => {
    if (processes >= maxProcs) throw new Error('Troppi processi');
    processes++;
    const child: State = { pid: st.pid };
    k(st, ++nextPid);
    k(child, 0);
  };

  const evalCond = (c: Cond, st: State, k: (s: State, v: boolean) => void) => {
    switch (c.k) {
      case 'fork':
        return forkEval(st, (s, ret) => k(s, test(c.cmp, ret)));
      case 'pid':
        return k(st, test(c.cmp, st.pid));
      case 'and':
        return evalCond(c.a, st, (s, x) => (x ? evalCond(c.b, s, k) : k(s, false)));
      case 'or':
        return evalCond(c.a, st, (s, x) => (x ? k(s, true) : evalCond(c.b, s, k)));
    }
  };

  const execList = (list: Stmt[], i: number, st: State, k: (s: State) => void): void => {
    if (i >= list.length) return k(st);
    execStmt(list[i]!, st, (s) => execList(list, i + 1, s, k));
  };

  const execStmt = (s: Stmt, st: State, k: (s: State) => void): void => {
    switch (s.t) {
      case 'fork':
        return forkEval(st, (x) => k(x));
      case 'assign':
        return forkEval(st, (x, ret) => {
          x.pid = ret;
          k(x);
        });
      case 'print':
        lines++;
        perLabel[s.s] = (perLabel[s.s] ?? 0) + 1;
        return k(st);
      case 'for': {
        const iter = (j: number, x: State): void =>
          j >= s.n ? k(x) : execList(s.body, 0, x, (y) => iter(j + 1, y));
        return iter(0, st);
      }
      case 'if':
        return evalCond(s.cond, st, (x, v) => {
          const taken = opts.allTrue ? true : v;
          const branch = taken ? s.then : (s.else ?? []);
          execList(branch, 0, x, k);
        });
    }
  };

  execList(prog, 0, { pid: 1 }, () => {});
  return { processes, lines, perLabel, forkCalls: processes - 1 };
}

/** Numero di chiamate a fork() nel sorgente, con i cicli srotolati e senza saltare rami. */
export function staticForks(prog: Stmt[]): number {
  const condForks = (c: Cond): number =>
    c.k === 'fork' ? 1 : c.k === 'pid' ? 0 : condForks(c.a) + condForks(c.b);
  let n = 0;
  for (const s of prog) {
    if (s.t === 'fork' || s.t === 'assign') n++;
    else if (s.t === 'for') n += s.n * staticForks(s.body);
    else if (s.t === 'if') n += condForks(s.cond) + staticForks(s.then) + staticForks(s.else ?? []);
  }
  return n;
}

/** Numero di printf nel sorgente, con i cicli srotolati. */
export function staticPrints(prog: Stmt[]): number {
  let n = 0;
  for (const s of prog) {
    if (s.t === 'print') n++;
    else if (s.t === 'for') n += s.n * staticPrints(s.body);
    else if (s.t === 'if') n += staticPrints(s.then) + staticPrints(s.else ?? []);
  }
  return n;
}

const usesPid = (prog: Stmt[]): boolean =>
  prog.some(
    (s) =>
      s.t === 'assign' ||
      (s.t === 'for' && usesPid(s.body)) ||
      (s.t === 'if' && (usesPid(s.then) || usesPid(s.else ?? []))),
  );

export function renderCond(c: Cond): string {
  switch (c.k) {
    case 'fork':
      return `fork() ${c.cmp}`;
    case 'pid':
      return `pid ${c.cmp}`;
    case 'and':
      return `${renderCond(c.a)} && ${renderCond(c.b)}`;
    case 'or':
      return `${renderCond(c.a)} || ${renderCond(c.b)}`;
  }
}

const LOOP_VARS = ['i', 'j', 'k'];

function renderList(list: Stmt[], ind: number, depth: number, out: string[]): void {
  const pad = '    '.repeat(ind);
  for (const s of list) {
    switch (s.t) {
      case 'fork':
        out.push(`${pad}fork();`);
        break;
      case 'assign':
        out.push(`${pad}pid = fork();`);
        break;
      case 'print':
        out.push(`${pad}printf("${s.s}\\n");`);
        break;
      case 'for': {
        const v = LOOP_VARS[depth] ?? 'k';
        const head = `for (int ${v} = 0; ${v} < ${s.n}; ${v}++)`;
        if (s.body.length === 1 && s.body[0]!.t !== 'if' && s.body[0]!.t !== 'for') {
          const inner: string[] = [];
          renderList(s.body, 0, depth + 1, inner);
          out.push(`${pad}${head} ${inner[0]}`);
        } else {
          out.push(`${pad}${head} {`);
          renderList(s.body, ind + 1, depth + 1, out);
          out.push(`${pad}}`);
        }
        break;
      }
      case 'if':
        out.push(`${pad}if (${renderCond(s.cond)}) {`);
        renderList(s.then, ind + 1, depth, out);
        if (s.else && s.else.length > 0) {
          out.push(`${pad}} else {`);
          renderList(s.else, ind + 1, depth, out);
        }
        out.push(`${pad}}`);
        break;
    }
  }
}

/** Sorgente C completo (con include e main). */
export function renderC(prog: Stmt[]): string {
  const body: string[] = [];
  if (usesPid(prog)) body.push('    int pid;');
  renderList(prog, 1, 0, body);
  return [
    '#include <stdio.h>',
    '#include <unistd.h>',
    '',
    'int main(void) {',
    ...body,
    '    return 0;',
    '}',
  ].join('\n');
}
