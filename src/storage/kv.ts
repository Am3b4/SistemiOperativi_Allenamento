// Persistenza locale leggera su IndexedDB con fallback automatico in memoria.

export type StoreCollection = 'attempts' | 'review' | 'exams' | 'meta';

/** Contenuto completo del database: coppie [chiave, valore] per collezione. */
export type StoreDump = Record<StoreCollection, [string, unknown][]>;

export interface LocalStore {
  readonly persistent: boolean;
  get<T = unknown>(store: StoreCollection, key: string): Promise<T | undefined>;
  set<T = unknown>(store: StoreCollection, key: string, value: T): Promise<void>;
  del(store: StoreCollection, key: string): Promise<void>;
  list<T = unknown>(store: StoreCollection): Promise<T[]>;
  /** Coppie [chiave, valore] della collezione, in ordine di chiave. */
  entries(store: StoreCollection): Promise<[string, unknown][]>;
  /** Sostituisce tutto il contenuto in un'unica transazione (tutto o niente). */
  replaceAll(dump: StoreDump): Promise<void>;
  clear(store: StoreCollection): Promise<void>;
  clearAll(): Promise<void>;
}

const DB_NAME = 'allenamento-so';
const DB_VERSION = 1;
export const STORES: StoreCollection[] = ['attempts', 'review', 'exams', 'meta'];

export function memoryStore(): LocalStore {
  const map = new Map<StoreCollection, Map<string, unknown>>(
    STORES.map((s) => [s, new Map<string, unknown>()]),
  );
  const clone = <T>(v: T): T => structuredClone(v);
  return {
    persistent: false,
    async get<T>(store: StoreCollection, key: string) {
      const v = map.get(store)?.get(key);
      return v === undefined ? undefined : clone(v as T);
    },
    async set<T>(store: StoreCollection, key: string, value: T) {
      map.get(store)?.set(key, clone(value));
    },
    async del(store: StoreCollection, key: string) {
      map.get(store)?.delete(key);
    },
    async list<T>(store: StoreCollection) {
      return [...(map.get(store)?.values() ?? [])].map((x) => clone(x as T));
    },
    async entries(store: StoreCollection) {
      return [...(map.get(store)?.entries() ?? [])]
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([k, v]): [string, unknown] => [k, clone(v)]);
    },
    async replaceAll(dump: StoreDump) {
      const next = STORES.map((s) => [s, new Map(dump[s].map(([k, v]) => [k, clone(v)]))] as const);
      for (const [s, m] of next) map.set(s, m);
    },
    async clear(store: StoreCollection) {
      map.get(store)?.clear();
    },
    async clearAll() {
      for (const m of map.values()) m.clear();
    },
  };
}

function reqPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((res, rej) => {
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((res, rej) => {
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error ?? new Error('Transazione annullata'));
  });
}

function openIdb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const s of STORES) {
        if (!db.objectStoreNames.contains(s)) db.createObjectStore(s);
      }
    };
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

let cached: Promise<LocalStore> | null = null;

export function getStore(): Promise<LocalStore> {
  if (cached) return cached;
  cached = (async (): Promise<LocalStore> => {
    if (typeof indexedDB === 'undefined') return memoryStore();
    try {
      const db = await openIdb();
      return {
        persistent: true,
        async get<T>(store: StoreCollection, key: string) {
          const tx = db.transaction(store, 'readonly');
          return (await reqPromise(tx.objectStore(store).get(key))) as T | undefined;
        },
        async set<T>(store: StoreCollection, key: string, value: T) {
          const tx = db.transaction(store, 'readwrite');
          await reqPromise(tx.objectStore(store).put(value, key));
        },
        async del(store: StoreCollection, key: string) {
          const tx = db.transaction(store, 'readwrite');
          await reqPromise(tx.objectStore(store).delete(key));
        },
        async list<T>(store: StoreCollection) {
          const tx = db.transaction(store, 'readonly');
          return (await reqPromise(tx.objectStore(store).getAll())) as T[];
        },
        async entries(store: StoreCollection) {
          const tx = db.transaction(store, 'readonly');
          const os = tx.objectStore(store);
          const [keys, values] = await Promise.all([
            reqPromise(os.getAllKeys()),
            reqPromise(os.getAll()),
          ]);
          return keys.map((k, i): [string, unknown] => [String(k), values[i]]);
        },
        async replaceAll(dump: StoreDump) {
          const tx = db.transaction(STORES, 'readwrite');
          const done = txDone(tx);
          try {
            for (const s of STORES) {
              const os = tx.objectStore(s);
              os.clear();
              for (const [k, v] of dump[s]) os.put(v, k);
            }
          } catch (e) {
            tx.abort();
            await done.catch(() => undefined);
            throw e;
          }
          await done;
        },
        async clear(store: StoreCollection) {
          const tx = db.transaction(store, 'readwrite');
          await reqPromise(tx.objectStore(store).clear());
        },
        async clearAll() {
          const tx = db.transaction(STORES, 'readwrite');
          await Promise.all(STORES.map((s) => reqPromise(tx.objectStore(s).clear())));
        },
      };
    } catch {
      return memoryStore();
    }
  })();
  return cached;
}
