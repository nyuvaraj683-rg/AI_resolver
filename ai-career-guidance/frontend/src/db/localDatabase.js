// Local-first IndexedDB storage layer (WebsiteLocalDatabase) with graceful memory fallback
// Note: IndexedDB is device-specific, origin-specific, and unencrypted at rest.

const DB_NAME = 'WebsiteLocalDatabase';
const DB_VERSION = 1;

export const STORES = {
  USERS: 'users',
  PROFILES: 'profiles',
  SESSIONS: 'sessions',
  PREFERENCES: 'preferences',
  APPLICATION_DATA: 'applicationData'
};

const memoryFallback = {
  [STORES.USERS]: new Map(),
  [STORES.PROFILES]: new Map(),
  [STORES.SESSIONS]: new Map(),
  [STORES.PREFERENCES]: new Map(),
  [STORES.APPLICATION_DATA]: new Map()
};

let dbPromise = null;
let usingMemoryFallback = false;

export function isUsingMemoryFallback() {
  return usingMemoryFallback;
}

function getKeyPath(storeName) {
  if (storeName === STORES.SESSIONS) return 'sessionId';
  return 'userId';
}

export function openLocalDatabase() {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      usingMemoryFallback = true;
      resolve(null);
      return;
    }

    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORES.USERS)) {
          const userStore = db.createObjectStore(STORES.USERS, { keyPath: 'userId' });
          userStore.createIndex('normalizedEmail', 'normalizedEmail', { unique: true });
        }
        if (!db.objectStoreNames.contains(STORES.PROFILES)) {
          const profileStore = db.createObjectStore(STORES.PROFILES, { keyPath: 'userId' });
          profileStore.createIndex('username', 'username', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORES.SESSIONS)) {
          const sessionStore = db.createObjectStore(STORES.SESSIONS, { keyPath: 'sessionId' });
          sessionStore.createIndex('userId', 'userId', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORES.PREFERENCES)) {
          db.createObjectStore(STORES.PREFERENCES, { keyPath: 'userId' });
        }
        if (!db.objectStoreNames.contains(STORES.APPLICATION_DATA)) {
          db.createObjectStore(STORES.APPLICATION_DATA, { keyPath: 'userId' });
        }
      };

      request.onsuccess = (event) => {
        const db = event.target.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        usingMemoryFallback = true;
        resolve(null);
      };

      request.onblocked = () => {
        usingMemoryFallback = true;
        resolve(null);
      };
    } catch {
      usingMemoryFallback = true;
      resolve(null);
    }
  });

  return dbPromise;
}

export async function getRecord(storeName, key) {
  const db = await openLocalDatabase();
  if (!db) {
    return memoryFallback[storeName]?.get(key) ?? null;
  }

  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error || new Error('Failed to read local record.'));
    } catch (err) {
      reject(err);
    }
  });
}

export async function getAllByIndex(storeName, indexName, value) {
  const db = await openLocalDatabase();
  if (!db) {
    const items = Array.from(memoryFallback[storeName]?.values() || []);
    return items.filter((item) => item && item[indexName] === value);
  }

  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const index = store.index(indexName);
      const req = index.getAll(value);
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => reject(req.error || new Error('Failed to query local index.'));
    } catch (err) {
      reject(err);
    }
  });
}

export async function getOneByIndex(storeName, indexName, value) {
  const items = await getAllByIndex(storeName, indexName, value);
  return items[0] ?? null;
}

export async function putRecord(storeName, record) {
  const db = await openLocalDatabase();
  const keyField = getKeyPath(storeName);
  if (!db) {
    memoryFallback[storeName].set(record[keyField], structuredClone(record));
    return record;
  }

  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.put(record);
      req.onsuccess = () => resolve(record);
      req.onerror = () => {
        if (req.error?.name === 'QuotaExceededError') {
          reject(new Error('Browser storage quota exceeded. Try removing large profile images or exporting and clearing old data.'));
          return;
        }
        reject(req.error || new Error('Failed to save local record.'));
      };
    } catch (err) {
      reject(err);
    }
  });
}

export async function deleteRecord(storeName, key) {
  const db = await openLocalDatabase();
  if (!db) {
    memoryFallback[storeName]?.delete(key);
    return;
  }

  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error || new Error('Failed to delete local record.'));
    } catch (err) {
      reject(err);
    }
  });
}

export async function deleteByIndex(storeName, indexName, value) {
  const items = await getAllByIndex(storeName, indexName, value);
  const keyField = getKeyPath(storeName);
  await Promise.all(items.map((item) => deleteRecord(storeName, item[keyField])));
}

export async function putRecordsAtomic(entries) {
  const db = await openLocalDatabase();
  if (!db) {
    const snapshots = entries.map(({ storeName, record }) => {
      const key = record[getKeyPath(storeName)];
      return {
        storeName,
        key,
        had: memoryFallback[storeName].has(key),
        prev: memoryFallback[storeName].get(key)
      };
    });
    try {
      for (const { storeName, record } of entries) {
        const keyField = getKeyPath(storeName);
        memoryFallback[storeName].set(record[keyField], structuredClone(record));
      }
      return;
    } catch (err) {
      for (const snap of snapshots) {
        if (snap.had) memoryFallback[snap.storeName].set(snap.key, snap.prev);
        else memoryFallback[snap.storeName].delete(snap.key);
      }
      throw err;
    }
  }

  const storeNames = [...new Set(entries.map((e) => e.storeName))];
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(storeNames, 'readwrite');
      for (const { storeName, record } of entries) {
        tx.objectStore(storeName).put(record);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => {
        if (tx.error?.name === 'QuotaExceededError') {
          reject(new Error('Browser storage quota exceeded.'));
          return;
        }
        reject(tx.error || new Error('Atomic local write failed.'));
      };
      tx.onabort = () => reject(tx.error || new Error('Atomic local write aborted.'));
    } catch (err) {
      reject(err);
    }
  });
}

export async function deleteUserRecordsAtomic(userId) {
  const userSessions = await getAllByIndex(STORES.SESSIONS, 'userId', userId);
  const db = await openLocalDatabase();
  if (!db) {
    for (const s of userSessions) memoryFallback[STORES.SESSIONS].delete(s.sessionId);
    memoryFallback[STORES.PROFILES].delete(userId);
    memoryFallback[STORES.PREFERENCES].delete(userId);
    memoryFallback[STORES.APPLICATION_DATA].delete(userId);
    memoryFallback[STORES.USERS].delete(userId);
    return;
  }

  const storeNames = [
    STORES.SESSIONS,
    STORES.PROFILES,
    STORES.PREFERENCES,
    STORES.APPLICATION_DATA,
    STORES.USERS
  ];
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(storeNames, 'readwrite');
      const sessionStore = tx.objectStore(STORES.SESSIONS);
      for (const s of userSessions) {
        if (s?.sessionId) sessionStore.delete(s.sessionId);
      }
      tx.objectStore(STORES.PROFILES).delete(userId);
      tx.objectStore(STORES.PREFERENCES).delete(userId);
      tx.objectStore(STORES.APPLICATION_DATA).delete(userId);
      tx.objectStore(STORES.USERS).delete(userId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to delete account records.'));
      tx.onabort = () => reject(tx.error || new Error('Account deletion aborted.'));
    } catch (err) {
      reject(err);
    }
  });
}

export async function clearAllStores() {
  const db = await openLocalDatabase();
  if (!db) {
    Object.values(memoryFallback).forEach((m) => m.clear());
    return;
  }

  const storeNames = Object.values(STORES);
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(storeNames, 'readwrite');
      storeNames.forEach((name) => tx.objectStore(name).clear());
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to clear local database.'));
    } catch (err) {
      reject(err);
    }
  });
}
