import { describe, expect, it } from 'vitest';
import { recordAttempt, type Attempt } from './attempts';
import {
  BACKUP_APP,
  backupFileName,
  exportBackup,
  parseBackup,
  restoreBackup,
  summarizeBackup,
  type StorageLike,
} from './backup';
import { memoryStore, type LocalStore } from './kv';
import { recordAnswers } from './review';

function fakeStorage(
  init: Record<string, string> = {},
): StorageLike & { data: Map<string, string> } {
  const data = new Map(Object.entries(init));
  return {
    data,
    get length() {
      return data.size;
    },
    key: (i: number) => [...data.keys()][i] ?? null,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
  };
}

const att: Attempt = {
  qid: 'gen:sched.rr:7:2',
  kind: 'sched.rr',
  lesson: '2.2',
  outcome: 'wrong',
  ms: 1234,
  ts: 1_800_000_000_000,
  mode: 'allenamento',
};

async function seeded(): Promise<[LocalStore, ReturnType<typeof fakeStorage>]> {
  const store = memoryStore();
  await recordAnswers([att, { ...att, qid: 'b:2.2:001', kind: 'sched.teoria' }], store);
  await store.set('exams', 'h-1', { ts: 2, seed: 9, score: 50 });
  await store.set('exams', 'current', { v: 1, seed: 3 });
  await store.set('meta', 'x', { a: [1, 2] });
  const ls = fakeStorage({
    'so-exam': '{"threshold":40}',
    'so-bookmarks': JSON.stringify([
      { id: 'b:1.1:001', kind: 'arch.teoria', lesson: '1.1', ts: 1 },
    ]),
    'so-appello': '2027-02-01',
    'altro-sito': 'non toccare',
  });
  return [store, ls];
}

describe('backup (UAC-24)', () => {
  it('export → import ripristina identico lo stato', async () => {
    const [store, ls] = await seeded();
    const snap = await exportBackup(store, ls, 0);
    const text = JSON.stringify(snap);

    // Lo stato cambia dopo l'export…
    await recordAttempt({ ...att, ts: att.ts + 5 }, store);
    await store.del('review', 'gen:sched.rr');
    ls.setItem('so-theme', 'dark');
    ls.setItem('so-exam', '{"threshold":50}');

    const parsed = parseBackup(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    await restoreBackup(parsed.backup, store, ls);

    expect(await exportBackup(store, ls, 0)).toEqual(snap);
    expect(ls.getItem('so-theme')).toBeNull();
    expect(ls.getItem('altro-sito')).toBe('non toccare');
    expect(summarizeBackup(parsed.backup)).toEqual({
      attempts: 2,
      review: 2,
      exams: 1,
      bookmarks: 1,
    });
    // Anche su un archivio vuoto (es. altro browser).
    const fresh = memoryStore();
    const ls2 = fakeStorage();
    await restoreBackup(parsed.backup, fresh, ls2);
    expect(await exportBackup(fresh, ls2, 0)).toEqual(snap);
  });

  it('file malformato o di versione ignota: errore chiaro e nessun dato perso', async () => {
    const [store, ls] = await seeded();
    const before = await exportBackup(store, ls, 0);
    const good = JSON.parse(JSON.stringify(before)) as Record<string, unknown>;
    const cases: [string, RegExp][] = [
      ['{"app":', /JSON valido/],
      ['[]', /non è un backup/],
      [JSON.stringify({ ...good, app: 'altro' }), /non è un backup/],
      [JSON.stringify({ ...good, version: 2 }), /Versione del backup non supportata \(2\)/],
      [JSON.stringify({ ...good, db: { ...(good.db as object), review: 'x' } }), /«review»/],
      [
        JSON.stringify({
          ...good,
          db: { ...(good.db as object), attempts: [['k', { qid: 1 }]] },
        }),
        /Dato non valido in «attempts» \(riga 1\)/,
      ],
      [
        JSON.stringify({
          ...good,
          db: {
            ...(good.db as object),
            meta: [
              ['a', {}],
              ['a', {}],
            ],
          },
        }),
        /Chiave duplicata/,
      ],
      [JSON.stringify({ ...good, local: { theme: 'dark' } }), /Preferenza non valida: theme/],
      [JSON.stringify({ ...good, local: { 'so-x': 3 } }), /Preferenza non valida/],
    ];
    for (const [text, re] of cases) {
      const r = parseBackup(text);
      expect(r.ok, text.slice(0, 60)).toBe(false);
      if (!r.ok) expect(r.error).toMatch(re);
    }
    expect(await exportBackup(store, ls, 0)).toEqual(before);
  });

  it('formato e nome file', async () => {
    const b = await exportBackup(memoryStore(), null, Date.UTC(2027, 0, 2));
    expect(b).toMatchObject({
      app: BACKUP_APP,
      version: 1,
      exportedAt: '2027-01-02T00:00:00.000Z',
    });
    expect(b.db).toEqual({ attempts: [], review: [], exams: [], meta: [] });
    expect(backupFileName(new Date(2027, 0, 5))).toBe('allenamento-so-2027-01-05.json');
  });
});
