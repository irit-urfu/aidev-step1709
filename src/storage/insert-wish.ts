import type { CreateResult, NewWish } from '../features/create/create-wish';

export async function insertWish(factory: IDBFactory, wish: NewWish): Promise<CreateResult> {
  let db: IDBDatabase;
  try {
    db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = factory.open('ne-pokupay-poka', 1);
      let blocked = false;
      request.onblocked = () => {
        blocked = true;
        reject(new Error('Database is blocked'));
      };
      request.onupgradeneeded = () => {
        if (blocked) request.transaction?.abort();
        else request.result.createObjectStore('wishes', { keyPath: 'id' });
      };
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        if (blocked) request.result.close();
        else resolve(request.result);
      };
    });
  } catch (error) {
    const versionMismatch = error instanceof Error && error.name === 'VersionError';
    return { ok: false, error: { code: versionMismatch ? 'STORAGE_INVALID' : 'READ_FAILED' } };
  }

  try {
    if (!db.objectStoreNames.contains('wishes')) return { ok: false, error: { code: 'STORAGE_INVALID' } };
    const tx = db.transaction('wishes', 'readwrite');
    const store = tx.objectStore('wishes');
    if (store.keyPath !== 'id' || store.autoIncrement || store.indexNames.length > 0) return { ok: false, error: { code: 'STORAGE_INVALID' } };
    return await new Promise<CreateResult>((resolve, reject) => {
      tx.oncomplete = () => resolve({ ok: true, value: wish });
      tx.onabort = () => reject(tx.error);
      store.add(wish);
    });
  } catch {
    return { ok: false, error: { code: 'WRITE_FAILED' } };
  } finally {
    db.close();
  }
}
