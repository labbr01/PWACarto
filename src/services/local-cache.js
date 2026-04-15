const DB_NAME = "pwa-carto-db";
const DB_VERSION = 2;
const EXTRACTS_STORE = "extracts";
const PHOTOS_STORE = "photos";

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(EXTRACTS_STORE)) {
        const store = db.createObjectStore(EXTRACTS_STORE, { keyPath: "id" });
        store.createIndex("byLayer", "layerKey", { unique: false });
        store.createIndex("byCreatedAt", "createdAt", { unique: false });
      }

      if (!db.objectStoreNames.contains(PHOTOS_STORE)) {
        const store = db.createObjectStore(PHOTOS_STORE, { keyPath: "id" });
        store.createIndex("byCreatedAt", "createdAt", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Impossible d ouvrir IndexedDB."));
  });
}

export async function saveExtract(record) {
  const db = await openDb();

  const payload = {
    ...record,
    createdAt: Date.now(),
    id: `${record.layerKey}-${Date.now()}`
  };

  await new Promise((resolve, reject) => {
    const tx = db.transaction(EXTRACTS_STORE, "readwrite");
    tx.objectStore(EXTRACTS_STORE).put(payload);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Erreur d ecriture IndexedDB."));
  });

  db.close();
  return payload;
}

export async function getLatestExtract(layerKey) {
  const db = await openDb();

  const all = await new Promise((resolve, reject) => {
    const tx = db.transaction(EXTRACTS_STORE, "readonly");
    const idx = tx.objectStore(EXTRACTS_STORE).index("byLayer");
    const request = idx.getAll(layerKey);
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error || new Error("Erreur de lecture IndexedDB."));
  });

  db.close();

  if (!all.length) {
    return null;
  }

  all.sort((a, b) => b.createdAt - a.createdAt);
  return all[0];
}

function containsCenter(envelope, center) {
  if (!envelope || !center) {
    return false;
  }

  return (
    Number.isFinite(envelope.xmin) &&
    Number.isFinite(envelope.ymin) &&
    Number.isFinite(envelope.xmax) &&
    Number.isFinite(envelope.ymax) &&
    center.lng >= envelope.xmin &&
    center.lng <= envelope.xmax &&
    center.lat >= envelope.ymin &&
    center.lat <= envelope.ymax
  );
}

export async function getBestExtractForCenter(layerKey, center) {
  const db = await openDb();

  const all = await new Promise((resolve, reject) => {
    const tx = db.transaction(EXTRACTS_STORE, "readonly");
    const idx = tx.objectStore(EXTRACTS_STORE).index("byLayer");
    const request = idx.getAll(layerKey);
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error || new Error("Erreur de lecture IndexedDB."));
  });

  db.close();

  if (!all.length) {
    return null;
  }

  const inside = all
    .filter((record) => containsCenter(record.envelope, center))
    .sort((a, b) => b.createdAt - a.createdAt);

  if (inside.length) {
    return inside[0];
  }

  all.sort((a, b) => b.createdAt - a.createdAt);
  return all[0];
}

export async function savePhoto(blob, meta = {}) {
  const db = await openDb();

  const payload = {
    id: `photo-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    createdAt: Date.now(),
    mimeType: blob.type || "image/jpeg",
    size: blob.size || 0,
    blob,
    ...meta
  };

  await new Promise((resolve, reject) => {
    const tx = db.transaction(PHOTOS_STORE, "readwrite");
    tx.objectStore(PHOTOS_STORE).put(payload);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Erreur d ecriture photo IndexedDB."));
  });

  db.close();
  return payload;
}

export async function getLatestPhotos(limit = 12) {
  const db = await openDb();

  const all = await new Promise((resolve, reject) => {
    const tx = db.transaction(PHOTOS_STORE, "readonly");
    const request = tx.objectStore(PHOTOS_STORE).getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error || new Error("Erreur de lecture photos IndexedDB."));
  });

  db.close();

  all.sort((a, b) => b.createdAt - a.createdAt);
  return all.slice(0, limit);
}

export async function clearAllLocalData() {
  const db = await openDb();

  await Promise.all([
    new Promise((resolve, reject) => {
      const tx = db.transaction(EXTRACTS_STORE, "readwrite");
      tx.objectStore(EXTRACTS_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("Erreur de purge extracts IndexedDB."));
    }),
    new Promise((resolve, reject) => {
      const tx = db.transaction(PHOTOS_STORE, "readwrite");
      tx.objectStore(PHOTOS_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("Erreur de purge photos IndexedDB."));
    })
  ]);

  db.close();
}

export async function clearPhotos() {
  const db = await openDb();

  await new Promise((resolve, reject) => {
    const tx = db.transaction(PHOTOS_STORE, "readwrite");
    tx.objectStore(PHOTOS_STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Erreur de purge photos IndexedDB."));
  });

  db.close();
}
