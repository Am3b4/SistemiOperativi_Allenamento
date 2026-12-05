// Backup JSON di tutto lo stato locale: IndexedDB (tentativi, carte Leitner, prove, meta) e le chiavi
// `localStorage` con prefisso `so-` (preferenze, preferiti, data d'appello). L'import valida tutto
// prima di scrivere e sostituisce il database in un'unica transazione: un file non valido non tocca
// nulla.

import { isAttempt } from './attempts';
import { STORES, type LocalStore, type StoreCollection, type StoreDump } from './kv';
import { isReviewCard } from './review';

export const BACKUP_APP = 'allenamento-so';
export const BACKUP_VERSION = 1;
export const LOCAL_PREFIX = 'so-';
const MAX_LOCAL_VALUE = 1_000_000;

export interface Backup {
  app: typeof BACKUP_APP;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  db: StoreDump;
  local: Record<string, string>;
}

export type StorageLike = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem' | 'removeItem'>;

function localKeys(ls: StorageLike): string[] {
  const out: string[] = [];
  for (let i = 0; i < ls.length; i++) {
    const k = ls.key(i);
    if (k !== null && k.startsWith(LOCAL_PREFIX)) out.push(k);
  }
  return out.sort();
}

export async function exportBackup(
  store: LocalStore,
  ls: StorageLike | null,
  now = Date.now(),
): Promise<Backup> {
  const db = {} as StoreDump;
  for (const s of STORES) db[s] = await store.entries(s);
  const local: Record<string, string> = {};
  if (ls) for (const k of localKeys(ls)) local[k] = ls.getItem(k) ?? '';
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date(now).toISOString(),
    db,
    local,
  };
}

/** Nome file suggerito: `allenamento-so-AAAA-MM-GG.json`. */
export function backupFileName(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `allenamento-so-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`;
}

export type BackupCheck = { ok: true; backup: Backup } | { ok: false; error: string };

const VALUE_CHECK: Partial<Record<StoreCollection, (v: unknown) => boolean>> = {
  attempts: isAttempt,
  review: isReviewCard,
};

const isPlainObject = (x: unknown): x is Record<string, unknown> =>
  !!x && typeof x === 'object' && !Array.isArray(x);

/** Valida un oggetto già letto da JSON. Messaggi d'errore in italiano, per l'utente. */
export function validateBackup(x: unknown): BackupCheck {
  const fail = (error: string): BackupCheck => ({ ok: false, error });
  if (!isPlainObject(x) || x.app !== BACKUP_APP) {
    return fail('Il file non è un backup di Allenamento Sistemi Operativi.');
  }
  if (x.version !== BACKUP_VERSION) {
    return fail(
      `Versione del backup non supportata (${JSON.stringify(x.version)}): questa app legge solo la versione ${BACKUP_VERSION}.`,
    );
  }
  if (!isPlainObject(x.db)) return fail('Backup incompleto: manca la sezione dei dati.');
  const db = {} as StoreDump;
  for (const s of STORES) {
    const rows = x.db[s];
    if (!Array.isArray(rows)) return fail(`Backup incompleto: manca la raccolta «${s}».`);
    const keys = new Set<string>();
    for (const [i, row] of rows.entries()) {
      if (!Array.isArray(row) || row.length !== 2 || typeof row[0] !== 'string') {
        return fail(`Dato non valido in «${s}» (riga ${i + 1}).`);
      }
      const [k, v] = row as [string, unknown];
      const check = VALUE_CHECK[s];
      if (keys.has(k)) return fail(`Chiave duplicata in «${s}»: ${k}.`);
      if (v === null || v === undefined || (check ? !check(v) : !isPlainObject(v))) {
        return fail(`Dato non valido in «${s}» (riga ${i + 1}).`);
      }
      keys.add(k);
    }
    db[s] = rows as [string, unknown][];
  }
  const local = x.local ?? {};
  if (!isPlainObject(local)) return fail('Sezione delle preferenze non valida.');
  for (const [k, v] of Object.entries(local)) {
    if (!k.startsWith(LOCAL_PREFIX) || typeof v !== 'string' || v.length > MAX_LOCAL_VALUE) {
      return fail(`Preferenza non valida: ${k}.`);
    }
  }
  return {
    ok: true,
    backup: {
      app: BACKUP_APP,
      version: BACKUP_VERSION,
      exportedAt: typeof x.exportedAt === 'string' ? x.exportedAt : '',
      db,
      local: local as Record<string, string>,
    },
  };
}

/** Legge il testo di un file di backup (JSON malformato ⇒ errore chiaro). */
export function parseBackup(text: string): BackupCheck {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Il file non è un JSON valido (forse è danneggiato o incompleto).' };
  }
  return validateBackup(data);
}

/**
 * Ripristina un backup già validato: prima il database (transazione unica), poi le preferenze.
 * Se la scrittura del database fallisce, nulla viene modificato.
 */
export async function restoreBackup(b: Backup, store: LocalStore, ls: StorageLike | null) {
  await store.replaceAll(b.db);
  if (!ls) return;
  for (const k of localKeys(ls)) if (!(k in b.local)) ls.removeItem(k);
  for (const [k, v] of Object.entries(b.local)) ls.setItem(k, v);
}

export interface BackupSummary {
  attempts: number;
  review: number;
  exams: number;
  bookmarks: number;
}

export function summarizeBackup(b: Backup): BackupSummary {
  let bookmarks = 0;
  try {
    const raw: unknown = JSON.parse(b.local['so-bookmarks'] ?? '[]');
    bookmarks = Array.isArray(raw) ? raw.length : 0;
  } catch {
    bookmarks = 0;
  }
  return {
    attempts: b.db.attempts.length,
    review: b.db.review.length,
    exams: b.db.exams.filter(([k]) => k.startsWith('h-')).length,
    bookmarks,
  };
}
