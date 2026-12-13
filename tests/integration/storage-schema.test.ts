import { IDBFactory } from 'fake-indexeddb';
import { expect, it, vi } from 'vitest';
import { createWish } from '../../src/features/create/create-wish';

const input = { title: 'Лампа', price: '4500', waitHours: 24 };
const name = 'ne-pokupay-poka';

it('preserves existing data when an unexpected index changes the schema', async () => {
  const database = new IDBFactory();
  const original = { id: 'old', title: 'Исходная запись' };
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = database.open(name, 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore('wishes', { keyPath: 'id' });
      store.createIndex('title', 'title', { unique: true });
      store.add(original);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    expect(await createWish(input, { database, uuid: () => 'new', now: () => 0 })).toEqual({
      ok: false, error: { code: 'STORAGE_INVALID' },
    });
    const rows = await new Promise((resolve, reject) => {
      const request = db.transaction('wishes').objectStore('wishes').getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    expect(rows).toEqual([original]);
  } finally { db.close(); }
});

it('reports a blocked open and closes a late connection without writing', async () => {
  const database = new IDBFactory();
  const nativeOpen = database.open.bind(database);
  const db = await new Promise<IDBDatabase>((resolve) => {
    const request = nativeOpen(name, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('wishes', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
  });
  const pending = new EventTarget() as IDBOpenDBRequest;
  Object.defineProperty(pending, 'result', { value: db });
  vi.spyOn(database, 'open').mockReturnValue(pending);
  const close = vi.spyOn(db, 'close');
  const transaction = vi.spyOn(db, 'transaction');
  const result = createWish(input, { database, uuid: () => 'new', now: () => 0 });
  pending.onblocked!.call(pending, new Event('blocked') as IDBVersionChangeEvent);
  expect(await result).toEqual({ ok: false, error: { code: 'READ_FAILED' } });
  pending.onsuccess!.call(pending, new Event('success'));
  expect(transaction).not.toHaveBeenCalled();
  expect(close).toHaveBeenCalledOnce();
});
