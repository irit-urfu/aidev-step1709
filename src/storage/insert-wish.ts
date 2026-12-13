import { openDatabase, validStore } from './database';
import type { CreateResult, NewWish } from '../features/create/create-wish';

export async function insertWish(factory: IDBFactory, wish: NewWish): Promise<CreateResult> {
  let db: IDBDatabase;
  try {
    db = await openDatabase(factory);
  } catch (error) {
    const versionMismatch = error instanceof Error && error.name === 'VersionError';
    return { ok: false, error: { code: versionMismatch ? 'STORAGE_INVALID' : 'READ_FAILED' } };
  }

  try {
    if (!db.objectStoreNames.contains('wishes')) return { ok: false, error: { code: 'STORAGE_INVALID' } };
    const tx = db.transaction('wishes', 'readwrite');
    const store = tx.objectStore('wishes');
    if (!validStore(store)) return { ok: false, error: { code: 'STORAGE_INVALID' } };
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
