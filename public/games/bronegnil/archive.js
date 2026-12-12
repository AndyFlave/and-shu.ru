'use strict';

const battleArchive = (() => {
  const storeName = 'runs';
  let connection;

  function open() {
    if (!connection) {
      connection = new Promise((resolve, reject) => {
        const request = indexedDB.open('bronegnil-battles', 1);
        request.onupgradeneeded = () => request.result.createObjectStore(storeName, { keyPath: 'id' });
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const database = request.result;
          database.onversionchange = () => {
            database.close();
            connection = undefined;
          };
          resolve(database);
        };
      }).catch(error => {
        connection = undefined;
        throw error;
      });
    }
    return connection;
  }

  async function save(entry) {
    const database = await open();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(storeName, 'readwrite');
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
      transaction.objectStore(storeName).put(entry);
    });
  }

  async function list() {
    const database = await open();
    return new Promise((resolve, reject) => {
      const request = database.transaction(storeName).objectStore(storeName).getAll();
      request.onsuccess = () => resolve(request.result.sort((a, b) => b.startedAt - a.startedAt));
      request.onerror = () => reject(request.error);
    });
  }

  return { save, list };
})();
