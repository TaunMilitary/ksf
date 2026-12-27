import { InspectionPhotoItem, InspectionRecord, InspectionVoiceNote } from "../types";

const MEDIA_DB_NAME = "fatsa_adliyesi_media_db_v1";
const MEDIA_DB_VERSION = 1;
const MEDIA_STORE_NAME = "media_blobs";

interface StoredMediaRecord {
  id: string;
  kind: "photo" | "audio";
  recordId: string;
  dataUrl: string;
  sizeBytes: number;
  createdAt: string;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function estimateDataUrlBytes(dataUrl: string): number {
  if (!dataUrl) return 0;
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) return dataUrl.length;
  const b64Len = dataUrl.length - commaIdx - 1;
  return Math.max(0, Math.floor((b64Len * 3) / 4));
}

function openMediaDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(MEDIA_DB_NAME, MEDIA_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(MEDIA_STORE_NAME)) {
          const store = db.createObjectStore(MEDIA_STORE_NAME, { keyPath: "id" });
          store.createIndex("by_recordId", "recordId", { unique: false });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
      req.onblocked = () => {
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

export async function isMediaDbAvailable(): Promise<boolean> {
  const db = await openMediaDb();
  return Boolean(db);
}

export async function saveMediaItem(
  id: string,
  payload: { kind: "photo" | "audio"; recordId: string; dataUrl: string }
): Promise<{ saved: boolean; storageKey?: string; sizeBytes: number }> {
  const sizeBytes = estimateDataUrlBytes(payload.dataUrl);
  const db = await openMediaDb();
  if (!db || !id || !payload.dataUrl) {
    return { saved: false, sizeBytes };
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MEDIA_STORE_NAME, "readwrite");
      const store = tx.objectStore(MEDIA_STORE_NAME);
      const item: StoredMediaRecord = {
        id,
        kind: payload.kind,
        recordId: payload.recordId,
        dataUrl: payload.dataUrl,
        sizeBytes,
        createdAt: new Date().toISOString(),
      };
      store.put(item);
      tx.oncomplete = () => resolve({ saved: true, storageKey: id, sizeBytes });
      tx.onerror = () => resolve({ saved: false, sizeBytes });
      tx.onabort = () => resolve({ saved: false, sizeBytes });
    } catch {
      resolve({ saved: false, sizeBytes });
    }
  });
}

export async function getMediaDataUrl(id: string): Promise<string | null> {
  if (!id) return null;
  const db = await openMediaDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MEDIA_STORE_NAME, "readonly");
      const store = tx.objectStore(MEDIA_STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => {
        const res = req.result as StoredMediaRecord | undefined;
        resolve(res?.dataUrl || null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteMediaItem(id: string): Promise<void> {
  if (!id) return;
  const db = await openMediaDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MEDIA_STORE_NAME, "readwrite");
      tx.objectStore(MEDIA_STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteMediaForRecord(recordId: string): Promise<void> {
  if (!recordId) return;
  const db = await openMediaDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MEDIA_STORE_NAME, "readwrite");
      const store = tx.objectStore(MEDIA_STORE_NAME);
      if (store.indexNames.contains("by_recordId")) {
        const index = store.index("by_recordId");
        const cursorReq = index.openKeyCursor(IDBKeyRange.only(recordId));
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (cursor) {
            store.delete(cursor.primaryKey);
            cursor.continue();
          }
        };
      } else {
        const cursorReq = store.openCursor();
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (cursor) {
            const val = cursor.value as StoredMediaRecord | undefined;
            if (val?.recordId === recordId) {
              cursor.delete();
            }
            cursor.continue();
          }
        };
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearAllMedia(): Promise<void> {
  const db = await openMediaDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MEDIA_STORE_NAME, "readwrite");
      tx.objectStore(MEDIA_STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getMediaStorageStats(): Promise<{
  count: number;
  totalBytes: number;
  available: boolean;
}> {
  const db = await openMediaDb();
  if (!db) {
    return { count: 0, totalBytes: 0, available: false };
  }

  return new Promise((resolve) => {
    try {
      let count = 0;
      let totalBytes = 0;
      const tx = db.transaction(MEDIA_STORE_NAME, "readonly");
      const req = tx.objectStore(MEDIA_STORE_NAME).openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          const val = cursor.value as StoredMediaRecord | undefined;
          count += 1;
          totalBytes += val?.sizeBytes || estimateDataUrlBytes(val?.dataUrl || "");
          cursor.continue();
        } else {
          resolve({ count, totalBytes, available: true });
        }
      };
      req.onerror = () => resolve({ count: 0, totalBytes: 0, available: false });
    } catch {
      resolve({ count: 0, totalBytes: 0, available: false });
    }
  });
}

export async function hydrateRecordMedia(
  record: InspectionRecord
): Promise<InspectionRecord> {
  let photosChanged = false;
  let voiceChanged = false;

  let nextPhotos = record.photos;
  if (Array.isArray(record.photos) && record.photos.length > 0) {
    const resolvedPhotos: InspectionPhotoItem[] = await Promise.all(
      record.photos.map(async (photo) => {
        if (!photo.dataUrl && photo.mediaStorageKey) {
          const dataUrl = await getMediaDataUrl(photo.mediaStorageKey);
          if (dataUrl) {
            photosChanged = true;
            return { ...photo, dataUrl };
          }
        }
        return photo;
      })
    );
    if (photosChanged) nextPhotos = resolvedPhotos;
  }

  let nextVoices = record.voiceNotes;
  if (Array.isArray(record.voiceNotes) && record.voiceNotes.length > 0) {
    const resolvedVoices: InspectionVoiceNote[] = await Promise.all(
      record.voiceNotes.map(async (vn) => {
        if (!vn.audioDataUrl && vn.audioStorageKey) {
          const audioDataUrl = await getMediaDataUrl(vn.audioStorageKey);
          if (audioDataUrl) {
            voiceChanged = true;
            return { ...vn, audioDataUrl };
          }
        }
        return vn;
      })
    );
    if (voiceChanged) nextVoices = resolvedVoices;
  }

  if (!photosChanged && !voiceChanged) return record;
  return {
    ...record,
    photos: nextPhotos,
    voiceNotes: nextVoices,
  };
}

export async function hydrateRecordsMedia(
  records: InspectionRecord[]
): Promise<InspectionRecord[]> {
  return Promise.all(records.map((r) => hydrateRecordMedia(r)));
}

/**
 * localStorage içinde gömülü (inline) kalmış eski fotoğraf ve ses kayıtlarını
 * IndexedDB'ye taşır. Inline veri yalnızca IndexedDB kaydı doğrulandığında temizlenir.
 */
export async function offloadRecordsMediaToIndexedDB(
  records: InspectionRecord[]
): Promise<{ records: InspectionRecord[]; migratedCount: number }> {
  const available = await isMediaDbAvailable();
  if (!available) {
    return { records, migratedCount: 0 };
  }

  let migratedCount = 0;
  let anyChanged = false;

  const nextRecords = await Promise.all(
    records.map(async (rec) => {
      let recChanged = false;
      let nextPhotos = rec.photos;
      let nextVoices = rec.voiceNotes;

      if (Array.isArray(rec.photos) && rec.photos.length > 0) {
        const updatedPhotos = await Promise.all(
          rec.photos.map(async (photo) => {
            if (photo.dataUrl) {
              const key = photo.mediaStorageKey || `photo:${rec.id}:${photo.id}`;
              const saved = await saveMediaItem(key, {
                kind: "photo",
                recordId: rec.id,
                dataUrl: photo.dataUrl,
              });
              if (saved.saved && saved.storageKey) {
                recChanged = true;
                migratedCount += 1;
                return {
                  ...photo,
                  dataUrl: "",
                  mediaStorageKey: saved.storageKey,
                  sizeBytes: photo.sizeBytes ?? saved.sizeBytes,
                };
              }
            }
            return photo;
          })
        );
        if (recChanged) nextPhotos = updatedPhotos;
      }

      if (Array.isArray(rec.voiceNotes) && rec.voiceNotes.length > 0) {
        let voiceRecChanged = false;
        const updatedVoices = await Promise.all(
          rec.voiceNotes.map(async (vn) => {
            if (vn.audioDataUrl) {
              const key = vn.audioStorageKey || `audio:${rec.id}:${vn.id}`;
              const saved = await saveMediaItem(key, {
                kind: "audio",
                recordId: rec.id,
                dataUrl: vn.audioDataUrl,
              });
              if (saved.saved && saved.storageKey) {
                voiceRecChanged = true;
                recChanged = true;
                migratedCount += 1;
                return {
                  ...vn,
                  audioDataUrl: undefined,
                  audioStorageKey: saved.storageKey,
                  sizeBytes: vn.sizeBytes ?? saved.sizeBytes,
                };
              }
            }
            return vn;
          })
        );
        if (voiceRecChanged) nextVoices = updatedVoices;
      }

      if (!recChanged) return rec;
      anyChanged = true;
      return {
        ...rec,
        photos: nextPhotos,
        voiceNotes: nextVoices,
      };
    })
  );

  return {
    records: anyChanged ? nextRecords : records,
    migratedCount,
  };
}

/**
 * GitHub 1 MB Contents API ve Gist sınırlarını aşmamak için bulut JSON paketinden
 * ağır Base64 fotoğraf/ses gövdelerini ayıklar; tüm açıklama ve metaverileri korur.
 */
export function stripMediaForCloudSync(records: InspectionRecord[]): {
  records: InspectionRecord[];
  strippedMediaCount: number;
} {
  let strippedMediaCount = 0;

  const lightweightRecords = records.map((rec) => {
    const hasInlinePhoto = rec.photos?.some((p) => Boolean(p.dataUrl));
    const hasInlineAudio = rec.voiceNotes?.some((v) => Boolean(v.audioDataUrl));
    if (!hasInlinePhoto && !hasInlineAudio) {
      return rec;
    }

    const nextPhotos = rec.photos?.map((photo) => {
      if (!photo.dataUrl) return photo;
      strippedMediaCount += 1;
      return {
        ...photo,
        dataUrl: "",
        sizeBytes: photo.sizeBytes ?? estimateDataUrlBytes(photo.dataUrl),
      };
    });

    const nextVoices = rec.voiceNotes?.map((vn) => {
      if (!vn.audioDataUrl) return vn;
      strippedMediaCount += 1;
      return {
        ...vn,
        audioDataUrl: undefined,
        sizeBytes: vn.sizeBytes ?? estimateDataUrlBytes(vn.audioDataUrl),
      };
    });

    return {
      ...rec,
      photos: nextPhotos,
      voiceNotes: nextVoices,
    };
  });

  return {
    records: lightweightRecords,
    strippedMediaCount,
  };
}
