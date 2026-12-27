import {
  CloudSyncBundle,
  CourtDistrict,
  InspectionRecord,
  RegisteredExpert,
  SyncTombstoneMap,
} from "../types";

export const DEFAULT_TOMBSTONE_TTL_DAYS = 180;

/**
 * Varsayılan örnek veri kayıtlarını tespit eder (kullanıcının kendi girdiği keşifleri korur, örnek verileri ayıklar)
 */
export function isSampleInspectionRecord(item: any): boolean {
  if (!item || typeof item !== "object") return true;
  const idStr = String(item.id || "");
  return idStr.startsWith("fatsa-kesif-") || idStr.startsWith("sample-");
}

/**
 * Kayıtlarda ada/parsel metin içinde yazılmışsa ayrıştırır (sahte poligon üretmez)
 */
export function enrichLegacyRecord(item: any): InspectionRecord {
  const district: CourtDistrict = item.district || "Fatsa";
  let adaNo: string | undefined = item.adaNo;
  let parselNo: string | undefined = item.parselNo;

  if ((!adaNo || !parselNo) && typeof item.addressDetail === "string") {
    const m = item.addressDetail.match(/(\d+)\s*Ada\s*(\d+)\s*Parsel/i);
    if (m) {
      adaNo = adaNo || m[1];
      parselNo = parselNo || m[2];
    }
  }

  return {
    ...item,
    district,
    adaNo,
    parselNo,
  };
}

function parseIsoMs(val?: string | null): number {
  if (!val) return 0;
  const parsed = Date.parse(val);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function getRecordTimestampMs(rec: InspectionRecord): number {
  return (
    parseIsoMs(rec.updatedAt) ||
    parseIsoMs(rec.minutesPreparedAt) ||
    parseIsoMs(rec.createdAt) ||
    0
  );
}

export function getExpertTimestampMs(exp: RegisteredExpert): number {
  return parseIsoMs(exp.updatedAt) || parseIsoMs(exp.createdAt) || 0;
}

export function pruneTombstones(
  map?: SyncTombstoneMap,
  ttlDays: number = DEFAULT_TOMBSTONE_TTL_DAYS
): SyncTombstoneMap {
  if (!map || typeof map !== "object") return {};
  const cutoffMs = Date.now() - ttlDays * 24 * 60 * 60 * 1000;
  const result: SyncTombstoneMap = {};
  for (const [id, ts] of Object.entries(map)) {
    if (!id || typeof ts !== "string") continue;
    const ms = parseIsoMs(ts);
    if (ms >= cutoffMs) {
      result[id] = ts;
    }
  }
  return result;
}

/**
 * Buluttan gelen (inline dataUrl/audioDataUrl soyulmuş) bir kayıt yerel kaydı yenerse,
 * aynı foto/ses ID'lerine ait yerel IndexedDB anahtarlarını veya inline verilerini korur.
 */
export function mergeRecordMediaMetadata(
  winner: InspectionRecord,
  other?: InspectionRecord
): InspectionRecord {
  if (!other) return winner;

  let mergedPhotos = winner.photos;
  if (Array.isArray(winner.photos) && Array.isArray(other.photos)) {
    const otherPhotoById = new Map(other.photos.map((p) => [p.id, p]));
    mergedPhotos = winner.photos.map((p) => {
      const match = otherPhotoById.get(p.id);
      if (!match) return p;
      return {
        ...p,
        dataUrl: p.dataUrl || match.dataUrl || "",
        mediaStorageKey: p.mediaStorageKey || match.mediaStorageKey,
        sizeBytes: p.sizeBytes ?? match.sizeBytes,
      };
    });
  }

  let mergedVoiceNotes = winner.voiceNotes;
  if (Array.isArray(winner.voiceNotes) && Array.isArray(other.voiceNotes)) {
    const otherVoiceById = new Map(other.voiceNotes.map((v) => [v.id, v]));
    mergedVoiceNotes = winner.voiceNotes.map((v) => {
      const match = otherVoiceById.get(v.id);
      if (!match) return v;
      return {
        ...v,
        audioDataUrl: v.audioDataUrl || match.audioDataUrl,
        audioStorageKey: v.audioStorageKey || match.audioStorageKey,
        sizeBytes: v.sizeBytes ?? match.sizeBytes,
      };
    });
  }

  if (mergedPhotos === winner.photos && mergedVoiceNotes === winner.voiceNotes) {
    return winner;
  }

  return {
    ...winner,
    photos: mergedPhotos,
    voiceNotes: mergedVoiceNotes,
  };
}

export interface SyncStateSnapshot {
  records: InspectionRecord[];
  deletedIds: SyncTombstoneMap;
  registeredExperts: RegisteredExpert[];
  deletedExpertIds: SyncTombstoneMap;
  staffSicils: Record<string, string>;
}

export interface SyncMergeStats {
  added: number;
  updated: number;
  deleted: number;
  expertsMerged: number;
}

export interface SyncMergeResult extends SyncStateSnapshot {
  stats: SyncMergeStats;
}

function mergeTombstoneMaps(
  localMap?: SyncTombstoneMap,
  remoteMap?: SyncTombstoneMap
): SyncTombstoneMap {
  const combined: SyncTombstoneMap = {
    ...pruneTombstones(localMap),
  };
  const remotePruned = pruneTombstones(remoteMap);
  for (const [id, remoteTs] of Object.entries(remotePruned)) {
    const localTs = combined[id];
    if (!localTs || parseIsoMs(remoteTs) > parseIsoMs(localTs)) {
      combined[id] = remoteTs;
    }
  }
  return combined;
}

/**
 * İki cihaz arasındaki keşif kayıtlarını, tombstone (silinenler) haritasını,
 * kayıtlı bilirkişi listesini ve personel sicil eşleşmelerini deterministik olarak birleştirir.
 */
export function mergeSyncState(
  local: SyncStateSnapshot,
  remote: Partial<CloudSyncBundle>
): SyncMergeResult {
  // 1. Deleted record tombstones
  const mergedDeletedIds = mergeTombstoneMaps(local.deletedIds, remote.deletedIds);
  const localRecordsById = new Map<string, InspectionRecord>();
  for (const item of local.records || []) {
    if (item && item.id && !isSampleInspectionRecord(item)) {
      localRecordsById.set(item.id, enrichLegacyRecord(item));
    }
  }

  const remoteRecordsById = new Map<string, InspectionRecord>();
  if (Array.isArray(remote.records)) {
    for (const item of remote.records) {
      if (item && item.id && !isSampleInspectionRecord(item)) {
        remoteRecordsById.set(item.id, enrichLegacyRecord(item));
      }
    }
  }

  const allRecordIds = new Set<string>([
    ...localRecordsById.keys(),
    ...remoteRecordsById.keys(),
  ]);

  const finalRecords: InspectionRecord[] = [];
  let added = 0;
  let updated = 0;
  let deleted = 0;

  for (const id of allRecordIds) {
    const localRec = localRecordsById.get(id);
    const remoteRec = remoteRecordsById.get(id);
    const deletedTs = mergedDeletedIds[id];
    const deletedMs = parseIsoMs(deletedTs);

    let winner: InspectionRecord | undefined;
    let loser: InspectionRecord | undefined;

    if (localRec && remoteRec) {
      const localMs = getRecordTimestampMs(localRec);
      const remoteMs = getRecordTimestampMs(remoteRec);
      if (remoteMs > localMs) {
        winner = remoteRec;
        loser = localRec;
      } else {
        winner = localRec;
        loser = remoteRec;
      }
    } else {
      winner = localRec || remoteRec;
    }

    if (!winner) continue;

    const winnerMs = getRecordTimestampMs(winner);
    // Tombstone kayıttan daha yeniyse veya eşitse kaydı silinmiş say
    if (deletedTs && deletedMs >= winnerMs) {
      if (localRec) {
        deleted += 1;
      }
      continue;
    }

    // Kayıt tombstone'dan daha yeniyse eski tombstone'u temizle (yeniden oluşturma/düzenleme)
    if (deletedTs && winnerMs > deletedMs) {
      delete mergedDeletedIds[id];
    }

    const merged = mergeRecordMediaMetadata(winner, loser);
    finalRecords.push(merged);

    if (!localRec && remoteRec) {
      added += 1;
    } else if (
      localRec &&
      remoteRec &&
      getRecordTimestampMs(remoteRec) > getRecordTimestampMs(localRec)
    ) {
      updated += 1;
    }
  }

  // 2. Registered experts + expert tombstones (yalnızca uzak paket registeredExperts içeriyorsa birleştir)
  let mergedExperts: RegisteredExpert[] = [...(local.registeredExperts || [])];
  let mergedDeletedExpertIds: SyncTombstoneMap = pruneTombstones(
    local.deletedExpertIds
  );
  let expertsMerged = 0;

  if (Array.isArray(remote.registeredExperts)) {
    mergedDeletedExpertIds = mergeTombstoneMaps(
      local.deletedExpertIds,
      remote.deletedExpertIds
    );
    const localExpById = new Map(
      (local.registeredExperts || [])
        .filter((e) => e && e.id)
        .map((e) => [e.id, e])
    );
    const remoteExpById = new Map(
      remote.registeredExperts
        .filter((e) => e && e.id)
        .map((e) => [e.id, e])
    );
    const allExpIds = new Set<string>([
      ...localExpById.keys(),
      ...remoteExpById.keys(),
    ]);
    const nextExperts: RegisteredExpert[] = [];

    for (const expId of allExpIds) {
      const localExp = localExpById.get(expId);
      const remoteExp = remoteExpById.get(expId);
      const expDelTs = mergedDeletedExpertIds[expId];
      const expDelMs = parseIsoMs(expDelTs);

      let expWinner: RegisteredExpert | undefined;
      if (localExp && remoteExp) {
        expWinner =
          getExpertTimestampMs(remoteExp) > getExpertTimestampMs(localExp)
            ? remoteExp
            : localExp;
      } else {
        expWinner = localExp || remoteExp;
      }

      if (!expWinner) continue;

      const expWinnerMs = getExpertTimestampMs(expWinner);
      if (expDelTs && expDelMs >= expWinnerMs) {
        if (localExp) expertsMerged += 1;
        continue;
      }
      if (expDelTs && expWinnerMs > expDelMs) {
        delete mergedDeletedExpertIds[expId];
      }

      nextExperts.push(expWinner);
      if (
        (!localExp && remoteExp) ||
        (localExp &&
          remoteExp &&
          getExpertTimestampMs(remoteExp) > getExpertTimestampMs(localExp))
      ) {
        expertsMerged += 1;
      }
    }

    mergedExperts = nextExperts;
  }

  // 3. Staff sicils (boş olmayan değerleri koru, uzaktaki dolu değerler yerel üzerine yazılır)
  const mergedStaffSicils: Record<string, string> = {};
  for (const [name, sicil] of Object.entries(local.staffSicils || {})) {
    const cleanName = name.trim();
    const cleanSicil = (sicil || "").trim();
    if (cleanName && cleanSicil) {
      mergedStaffSicils[cleanName] = cleanSicil;
    }
  }
  if (remote.staffSicils && typeof remote.staffSicils === "object") {
    for (const [name, sicil] of Object.entries(remote.staffSicils)) {
      const cleanName = name.trim();
      const cleanSicil = (sicil || "").trim();
      if (cleanName && cleanSicil) {
        mergedStaffSicils[cleanName] = cleanSicil;
      }
    }
  }

  return {
    records: finalRecords,
    deletedIds: mergedDeletedIds,
    registeredExperts: mergedExperts,
    deletedExpertIds: mergedDeletedExpertIds,
    staffSicils: mergedStaffSicils,
    stats: {
      added,
      updated,
      deleted,
      expertsMerged,
    },
  };
}
