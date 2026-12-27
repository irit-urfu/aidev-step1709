export function openDatabase(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise<IDBDatabase>((resolve, reject) => {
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
}
export function validStore(store: IDBObjectStore) {
  return store.keyPath === 'id' && !store.autoIncrement && store.indexNames.length === 0;
}
