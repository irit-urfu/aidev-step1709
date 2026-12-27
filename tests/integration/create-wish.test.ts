import { IDBFactory } from 'fake-indexeddb';
import { expect, it, vi } from 'vitest';
import { createWish } from '../../src/features/create/create-wish';

const input = { title: '  Лампа ', price: '4500,50', waitHours: 48 };
function setup() {
  return { database: new IDBFactory(), uuid: vi.fn(() => '00000000-0000-4000-8000-000000000001'), now: vi.fn(() => 1795341600000) };
}
function open(factory: IDBFactory, version = 1, init?: (db: IDBDatabase) => void): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open('ne-pokupay-poka', version);
    request.onupgradeneeded = () => init?.(request.result);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function readAll(factory: IDBFactory) {
  const db = await open(factory);
  try {
    return await new Promise<unknown[]>((resolve, reject) => {
      const request = db.transaction('wishes').objectStore('wishes').getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
}
it('persists normalized fields across a new database connection', async () => {
  const deps = setup();
  const expected = { id: deps.uuid(), title: 'Лампа', priceKopecks: 450050, waitHours: 48,
    createdAt: 1795341600000, readyAt: 1795514400000, decision: null, decidedAt: null };
  expect(await createWish(input, deps)).toEqual({ ok: true, value: expected });
  expect(await readAll(deps.database)).toEqual([expected]);
});

it('rejects invalid input before touching time, UUID or storage', async () => {
  const deps = setup();
  expect(await createWish({ ...input, price: '0' }, deps)).toEqual({ ok: false, error: { code: 'VALIDATION', fields: { price: 'E_PRICE' } } });
  expect(deps.now).not.toHaveBeenCalled();
  expect(deps.uuid).not.toHaveBeenCalled();
  expect(await deps.database.databases()).toEqual([]);
});
it('keeps the original record on duplicate id', async () => {
  const deps = setup();
  await createWish(input, deps);
  const original = await readAll(deps.database);
  expect(await createWish({ ...input, title: 'Повтор' }, deps)).toEqual({ ok: false, error: { code: 'WRITE_FAILED' } });
  expect(await readAll(deps.database)).toEqual(original);
});
it('preserves newer databases', async () => {
  const deps = setup();
  (await open(deps.database, 2)).close();
  expect(await createWish(input, deps)).toEqual({ ok: false, error: { code: 'STORAGE_INVALID' } });
  expect((await deps.database.databases())[0].version).toBe(2);
});
it('rejects an incompatible key path', async () => {
  const deps = setup();
  (await open(deps.database, 1, db => db.createObjectStore('wishes', { keyPath: 'wrong' }))).close();
  expect(await createWish(input, deps)).toEqual({ ok: false, error: { code: 'STORAGE_INVALID' } });
  expect(await readAll(deps.database)).toEqual([]);
});
it('maps inaccessible storage to READ_FAILED', async () => {
  const deps = setup();
  vi.spyOn(deps.database, 'open').mockImplementation(() => { throw new Error('storage denied'); });
  expect(await createWish(input, deps)).toEqual({ ok: false, error: { code: 'READ_FAILED' } });
});
it('gives concurrent creations distinct records', async () => {
  const deps = setup();
  deps.uuid.mockReturnValueOnce('00000000-0000-4000-8000-000000000002');
  const results = await Promise.all([createWish(input, deps), createWish(input, deps)]);
  expect(results.map(result => result.ok)).toEqual([true, true]);
  expect(await readAll(deps.database)).toHaveLength(2);
});
