import { describe, expect, it } from 'vitest';
import {
  BOOKMARKS_KEY,
  cleanBookmarks,
  isBookmark,
  loadBookmarks,
  saveBookmarks,
  toggleBookmark,
  type Bookmark,
} from './bookmarks';

const b = (id: string, ts = 1): Bookmark => ({ id, kind: 'sched.rr', lesson: '2.2', ts });

function fakeStorage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

describe('preferiti (UAC-26)', () => {
  it('aggiunta e rimozione con toggle; i più recenti in testa', () => {
    let list: Bookmark[] = [];
    list = toggleBookmark(list, b('b:2.2:001'));
    list = toggleBookmark(list, b('gen:sched.rr:42:3', 2));
    expect(list.map((x) => x.id)).toEqual(['gen:sched.rr:42:3', 'b:2.2:001']);
    list = toggleBookmark(list, b('b:2.2:001', 9));
    expect(list.map((x) => x.id)).toEqual(['gen:sched.rr:42:3']);
  });

  it('persistenza: salva e rilegge; dati corrotti o duplicati vengono ripuliti', () => {
    const ls = fakeStorage();
    saveBookmarks([b('b:1.1:001'), b('gen:arch.cache:7:2')], ls);
    expect(loadBookmarks(ls).map((x) => x.id)).toEqual(['b:1.1:001', 'gen:arch.cache:7:2']);
    ls.setItem(
      BOOKMARKS_KEY,
      JSON.stringify([b('b:1.1:001'), b('b:1.1:001', 5), { id: 3 }, b('altro:1'), null]),
    );
    expect(loadBookmarks(ls)).toEqual([b('b:1.1:001')]);
    ls.setItem(BOOKMARKS_KEY, '{non json');
    expect(Array.isArray(loadBookmarks(ls))).toBe(true);
    expect(cleanBookmarks('x')).toEqual([]);
  });

  it('i generati salvano kind, seed e difficoltà nell’id', () => {
    expect(isBookmark(b('gen:sched.rr:123:1'))).toBe(true);
    expect(isBookmark({ ...b('b:2.2:001'), ts: Number.NaN })).toBe(false);
  });
});
