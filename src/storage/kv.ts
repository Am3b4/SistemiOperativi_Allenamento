// Persistenza locale leggera su IndexedDB con fallback automatico in memoria.

export type StoreCollection = 'attempts' | 'review' | 'exams' | 'meta';

export interface LocalStore {
  readonly persistent: boolean;
  get<T = unknown>(store: StoreCollection, key: string): Promise<T | undefined>;
  set<T = unknown>(store: StoreCollection, key: string, value: T): Promise<void>;
  del(store: StoreCollection, key: string): Promise<void>;
  list<T = unknown>(store: StoreCollection): Promise<T[]>;
  clearAll(): Promise<void>;
}

const DB_NAME = 'allenamento-so';
const DB_VERSION = 1;
const STORES: StoreCollection[] = ['attempts', 'review', 'exams', 'meta'];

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
