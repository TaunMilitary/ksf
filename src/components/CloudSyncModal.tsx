import React, { useEffect, useState } from "react";
import {
  Cloud,
  Copy,
  Check,
  Download,
  Upload,
  RefreshCw,
  BookOpen,
  Server,
  HardDrive,
  X,
  CheckCircle2,
  AlertCircle,
  GitBranch,
  ExternalLink,
  KeyRound,
  ShieldAlert,
  ShieldCheck,
  RefreshCcw,
} from "lucide-react";
import {
  CloudSyncBundle,
  CloudSyncConfig,
  InspectionRecord,
  RegisteredExpert,
  SyncTombstoneMap,
} from "../types";
import { DEFAULT_APPS_SCRIPT_URL } from "../data/fatsaData";
import { isStaticOnlyHost } from "../services/geoService";
import { stripMediaForCloudSync } from "../services/mediaStorageService";
import { mergeSyncState, SyncMergeStats } from "../services/syncMergeService";

export function parseCloudPayload(raw: any): Partial<CloudSyncBundle> {
  if (!raw || typeof raw !== "object") {
    return { records: [] };
  }
  if (Array.isArray(raw)) {
    return { records: raw };
  }
  const records = Array.isArray(raw.records)
    ? raw.records
    : Array.isArray(raw.inspections)
    ? raw.inspections
    : [];
  const bundle: Partial<CloudSyncBundle> = {
    court: typeof raw.court === "string" ? raw.court : undefined,
    schemaVersion:
      typeof raw.schemaVersion === "number" ? raw.schemaVersion : undefined,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
    count: records.length,
    records,
  };
  if (raw.deletedIds && typeof raw.deletedIds === "object") {
    bundle.deletedIds = raw.deletedIds;
  }
  if (Array.isArray(raw.registeredExperts)) {
    bundle.registeredExperts = raw.registeredExperts;
  }
  if (raw.deletedExpertIds && typeof raw.deletedExpertIds === "object") {
    bundle.deletedExpertIds = raw.deletedExpertIds;
  }
  if (raw.staffSicils && typeof raw.staffSicils === "object") {
    bundle.staffSicils = raw.staffSicils;
  }
  return bundle;
}

interface CloudSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: CloudSyncConfig;
  onSaveConfig: (newConfig: CloudSyncConfig) => void;
  records: InspectionRecord[];
  deletedRecordIds: SyncTombstoneMap;
  registeredExperts: RegisteredExpert[];
  deletedExpertIds: SyncTombstoneMap;
  staffSicils: Record<string, string>;
  onApplyMergedSync: (
    remoteBundle: Partial<CloudSyncBundle>,
    mode?: "merge" | "replace"
  ) => { bundle: CloudSyncBundle; stats: SyncMergeStats };
}

/**
 * UTF-8 metni güvenli şekilde Base64'e çevirir (GitHub Repository Contents API için)
 */
function encodeUtf8Base64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, Array.from(chunk));
  }
  return btoa(binary);
}

/**
 * Repo dosya yolundaki her segmenti encodeURIComponent ile güvenli hale getirir
 */
function encodeRepoPath(filePath: string): string {
  return filePath
    .split("/")
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join("/");
}

/**
 * Base64 metni güvenli şekilde UTF-8'e çözer (GitHub Repository Contents API için)
 */
function decodeUtf8Base64(b64: string): string {
  const clean = b64.replace(/\s/g, "");
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder("utf-8").decode(bytes);
}

/**
 * Gist URL veya ID metninden saf Gist ID'sini ayıklar
 */
export function extractGistId(raw?: string): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  const match = trimmed.match(/gist\.github\.com\/(?:[^/]+\/)?([a-f0-9]{10,40})/i);
  if (match && match[1]) return match[1];
  const lastSlash = trimmed.split("/").filter(Boolean).pop() || "";
  return lastSlash.trim();
}

/**
 * Repo URL veya "kullanici/repo" metninden temiz "owner/repo" bilgisini ayıklar
 */
export function extractRepoSlug(raw?: string): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  const match = trimmed.match(/github\.com\/([^/]+\/[^/]+?)(?:\.git|\/|$)/i);
  if (match && match[1]) return match[1];
  return trimmed.replace(/^\/+|\/+$/g, "");
}

/**
 * JSONP (<script>) ile "Google hesabı olan herkes" (Anyone with a Google account)
 * ayarlı Google Apps Script'ten tarayıcıdaki Google oturum çerezleriyle veri okur.
 */
function tryJsonpPullFromAppsScript(
  scriptUrl: string,
  timeoutMs = 7000
): Promise<InspectionRecord[] | null> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const callbackName = `__fatsaGasSyncCb_${Date.now()}_${Math.floor(
      Math.random() * 10000
    )}`;
    const winAny = window as any;
    let settled = false;

    const cleanup = (scriptEl?: HTMLScriptElement) => {
      try {
        delete winAny[callbackName];
      } catch {
        winAny[callbackName] = undefined;
      }
      if (scriptEl && scriptEl.parentNode) {
        scriptEl.parentNode.removeChild(scriptEl);
      }
    };

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup(scriptEl);
        resolve(null);
      }
    }, timeoutMs);

    winAny[callbackName] = (data: any) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup(scriptEl);
      const list = Array.isArray(data?.records)
        ? data.records
        : Array.isArray(data)
        ? data
        : null;
      resolve(list);
    };

    const sep = scriptUrl.includes("?") ? "&" : "?";
    const src = `${scriptUrl}${sep}action=read&callback=${callbackName}&_t=${Date.now()}`;
    const scriptEl = document.createElement("script");
    scriptEl.src = src;
    scriptEl.async = true;
    scriptEl.onerror = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        cleanup(scriptEl);
        resolve(null);
      }
    };
    scriptEl.onload = () => {
      // Eğer script yüklendi ama callback çağrılmadıysa (eski Code.gs sürümü), kısa süre sonra kapat
      setTimeout(() => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          cleanup(scriptEl);
          resolve(null);
        }
      }, 300);
    };
    document.body.appendChild(scriptEl);
  });
}

/**
 * Gizli Iframe + Form POST yöntemi ile "Google hesabı olan herkes" ayarlı
 * Google Apps Script'e tarayıcıdaki aktif Google çerezleriyle veri yazar.
 */
function sendAuthenticatedFormPostToAppsScript(
  scriptUrl: string,
  bodyPayload: string
): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  return new Promise((resolve) => {
    try {
      const iframeName = `fatsa_gas_post_iframe_${Date.now()}`;
      const iframe = document.createElement("iframe");
      iframe.name = iframeName;
      iframe.style.display = "none";
      document.body.appendChild(iframe);

      const form = document.createElement("form");
      form.method = "POST";
      form.action = scriptUrl;
      form.target = iframeName;
      form.enctype = "application/x-www-form-urlencoded";
      form.style.display = "none";

      const input = document.createElement("input");
      input.type = "hidden";
      input.name = "payload";
      input.value = bodyPayload;
      form.appendChild(input);

      document.body.appendChild(form);
      form.submit();

      setTimeout(() => {
        if (form.parentNode) form.parentNode.removeChild(form);
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        resolve();
      }, 1800);
    } catch {
      resolve();
    }
  });
}

function buildSerializedCloudBundle(
  bundleOrRecords: CloudSyncBundle | InspectionRecord[]
): {
  bundle: CloudSyncBundle;
  strippedMediaCount: number;
  contentStr: string;
  payloadBytes: number;
} {
  const inputBundle: CloudSyncBundle = Array.isArray(bundleOrRecords)
    ? {
        court: "Fatsa Adliyesi - Sulh Hukuk Mahkemesi (Fatsa / Çamaş / Çatalpınar)",
        schemaVersion: 2,
        updatedAt: new Date().toISOString(),
        count: bundleOrRecords.length,
        records: bundleOrRecords,
      }
    : {
        ...bundleOrRecords,
        court:
          bundleOrRecords.court ||
          "Fatsa Adliyesi - Sulh Hukuk Mahkemesi (Fatsa / Çamaş / Çatalpınar)",
        schemaVersion: 2,
        updatedAt: bundleOrRecords.updatedAt || new Date().toISOString(),
        count: bundleOrRecords.records.length,
      };

  const { records: lightweightRecords, strippedMediaCount } =
    stripMediaForCloudSync(inputBundle.records);

  const normalizedBundle: CloudSyncBundle = {
    court: inputBundle.court,
    schemaVersion: 2,
    updatedAt: inputBundle.updatedAt,
    count: lightweightRecords.length,
    records: lightweightRecords,
    ...(inputBundle.deletedIds && Object.keys(inputBundle.deletedIds).length > 0
      ? { deletedIds: inputBundle.deletedIds }
      : {}),
    ...(Array.isArray(inputBundle.registeredExperts)
      ? { registeredExperts: inputBundle.registeredExperts }
      : {}),
    ...(inputBundle.deletedExpertIds &&
    Object.keys(inputBundle.deletedExpertIds).length > 0
      ? { deletedExpertIds: inputBundle.deletedExpertIds }
      : {}),
    ...(inputBundle.staffSicils &&
    Object.keys(inputBundle.staffSicils).length > 0
      ? { staffSicils: inputBundle.staffSicils }
      : {}),
  };

  const contentStr = JSON.stringify(normalizedBundle, null, 2);
  const payloadBytes = new TextEncoder().encode(contentStr).length;
  return {
    bundle: normalizedBundle,
    strippedMediaCount,
    contentStr,
    payloadBytes,
  };
}

/**
 * Hem "Herkes (Anyone)" hem de "Google hesabı olan herkes (Anyone with a Google account)"
 * izinli Google Apps Script Web App ile çalışan gönderim fonksiyonu
 */
export async function syncPushToAppsScript(
  scriptUrl: string,
  bundleOrRecords: CloudSyncBundle | InspectionRecord[]
): Promise<{ strippedMediaCount: number; payloadBytes: number }> {
  const cleanUrl = scriptUrl.trim();
  const { bundle, strippedMediaCount, payloadBytes } =
    buildSerializedCloudBundle(bundleOrRecords);
  const bodyPayload = JSON.stringify({
    action: "write",
    ...bundle,
  });

  // 1. Önce standart CORS POST dene ("Herkes / Anyone" izni açıksa anında yanıt döner)
  try {
    const directRes = await fetch(cleanUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: bodyPayload,
      redirect: "follow",
    });
    if (directRes.ok) {
      return { strippedMediaCount, payloadBytes };
    }
  } catch {
    // CORS veya "Google hesabı olan herkes" yönlendirmesi varsa devam et
  }

  // 2. Sunucu vekili üzerinden dene
  if (!isStaticOnlyHost()) {
    try {
      const res = await fetch("/api/cloud-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scriptUrl: cleanUrl,
          action: "push",
          payload: bundle.records,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (!data.error) return { strippedMediaCount, payloadBytes };
      }
    } catch {
      // devam et
    }
  }

  // 3. "Google hesabı olan herkes" seçiliyse tarayıcıdaki aktif Google çerezleriyle (credentials: "include" + no-cors ve gizli form) gönder
  try {
    await fetch(cleanUrl, {
      method: "POST",
      mode: "no-cors",
      credentials: "include",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: bodyPayload,
    });
  } catch {
    // ignore
  }

  await sendAuthenticatedFormPostToAppsScript(cleanUrl, bodyPayload);
  return { strippedMediaCount, payloadBytes };
}

/**
 * Hem "Herkes (Anyone)" hem de "Google hesabı olan herkes (Anyone with a Google account)"
 * izinli Google Apps Script Web App'ten veri okuma fonksiyonu
 */
export async function syncPullFromAppsScript(
  scriptUrl: string
): Promise<Partial<CloudSyncBundle>> {
  const cleanUrl = scriptUrl.trim();
  const readUrl = cleanUrl.includes("?")
    ? `${cleanUrl}&action=read`
    : `${cleanUrl}?action=read`;

  // 1. Doğrudan tarayıcıdan (CORS) oku
  try {
    const directRes = await fetch(readUrl, {
      method: "GET",
      headers: { Accept: "application/json" },
      redirect: "follow",
    });
    if (directRes.ok) {
      const text = await directRes.text();
      if (!text.trim().startsWith("<")) {
        const parsed = JSON.parse(text);
        return parseCloudPayload(parsed);
      }
    }
  } catch {
    // devam et
  }

  // 2. Tarayıcıdaki Google hesabı çerezleriyle (credentials: "include") dene
  try {
    const credRes = await fetch(readUrl, {
      method: "GET",
      credentials: "include",
      headers: { Accept: "application/json" },
      redirect: "follow",
    });
    if (credRes.ok) {
      const text = await credRes.text();
      if (!text.trim().startsWith("<")) {
        const parsed = JSON.parse(text);
        return parseCloudPayload(parsed);
      }
    }
  } catch {
    // devam et
  }

  // 3. "Google hesabı olan herkes" seçiliyse JSONP (<script src="...?callback=...">) ile Google çerezlerini kullanarak çek
  const jsonpRecords = await tryJsonpPullFromAppsScript(cleanUrl);
  if (jsonpRecords && Array.isArray(jsonpRecords)) {
    return { records: jsonpRecords };
  }

  // 4. Sunucu proxy'sini dene
  if (!isStaticOnlyHost()) {
    const res = await fetch("/api/cloud-sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scriptUrl: cleanUrl,
        action: "pull",
      }),
    });
    const data = await res.json();
    if (res.status === 401 && data.code === "GOOGLE_ACCOUNT_AUTH_REQUIRED") {
      const authErr = new Error(
        "Google Apps Script'te 'Google hesabı olan herkes' seçili olduğu için Google oturum doğrulaması gerekiyor. Aşağıdaki 'Google Oturumu ile Yeni Sekmede Aç & Kopyala' butonunu kullanabilir, güncellenmiş Code.gs kodunu yapıştırabilir veya doğrudan 'GitHub Senkronizasyon' sekmesine geçebilirsiniz."
      );
      (authErr as any).code = "GOOGLE_ACCOUNT_AUTH_REQUIRED";
      throw authErr;
    }
    if (!res.ok || data.error) {
      throw new Error(data.error || "Bulut okuma hatası");
    }
    return parseCloudPayload(data.data);
  }

  const fallbackErr = new Error(
    "Google Apps Script'te 'Google hesabı olan herkes' izni seçili olduğunda tarayıcı CORS engeli oluşmaktadır. Çözüm için 'GitHub Senkronizasyon' sekmesini kullanabilir veya aşağıdaki 'Google Oturumu ile Aç' köprüsünü kullanabilirsiniz."
  );
  (fallbackErr as any).code = "GOOGLE_ACCOUNT_AUTH_REQUIRED";
  throw fallbackErr;
}

/**
 * GitHub (Gist veya Repository) üzerine keşif veritabanını yazar (Sunucusuz & CORS Uyumlu)
 */
export async function syncPushToGitHub(
  config: CloudSyncConfig,
  bundleOrRecords: CloudSyncBundle | InspectionRecord[]
): Promise<{
  gistId?: string;
  mergedBundle?: CloudSyncBundle;
  strippedMediaCount: number;
  payloadBytes: number;
}> {
  const token = (config.githubToken || "").trim();
  if (!token) {
    throw new Error(
      "GitHub'a veri göndermek için lütfen bir GitHub Personal Access Token (ghp_... veya github_pat_...) giriniz."
    );
  }

  const syncType = config.githubSyncType || "gist";
  const fileName =
    (config.githubFilePath || "kesif_veritabani.json").trim() ||
    "kesif_veritabani.json";
  let serialized = buildSerializedCloudBundle(bundleOrRecords);

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "X-GitHub-Api-Version": "2022-11-28",
  };

  if (syncType === "gist") {
    const cleanGistId = extractGistId(config.githubGistId);
    if (cleanGistId) {
      const res = await fetch(`https://api.github.com/gists/${cleanGistId}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          description:
            "Fatsa Adliyesi Akıllı Keşif Planlayıcı Veritabanı (Fatsa / Çamaş / Çatalpınar)",
          files: {
            "kesif_veritabani.json": {
              content: serialized.contentStr,
            },
          },
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(
          errData.message ||
            `GitHub Gist güncellenemedi (HTTP ${res.status}). Token 'gist' yetkisini ve Gist ID'yi kontrol edin.`
        );
      }
      return {
        gistId: cleanGistId,
        strippedMediaCount: serialized.strippedMediaCount,
        payloadBytes: serialized.payloadBytes,
      };
    } else {
      // Gist ID boşsa otomatik yeni Secret Gist (public: false) oluştur!
      const res = await fetch("https://api.github.com/gists", {
        method: "POST",
        headers,
        body: JSON.stringify({
          description:
            "Fatsa Adliyesi Akıllı Keşif Planlayıcı Veritabanı (Fatsa / Çamaş / Çatalpınar)",
          public: false,
          files: {
            "kesif_veritabani.json": {
              content: serialized.contentStr,
            },
          },
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(
          errData.message ||
            `Yeni GitHub Secret Gist oluşturulamadı (HTTP ${res.status}). Token'da 'gist' izni açık olmalıdır.`
        );
      }
      const created = await res.json();
      return {
        gistId: created.id,
        strippedMediaCount: serialized.strippedMediaCount,
        payloadBytes: serialized.payloadBytes,
      };
    }
  }

  // GitHub Repository (Depo) Modu
  const repoSlug = extractRepoSlug(config.githubRepo);
  if (!repoSlug || !repoSlug.includes("/")) {
    throw new Error(
      "Lütfen geçerli bir GitHub Repo adı giriniz (Örn: kullaniciadi/kesif-veritabani-gizli)."
    );
  }
  const branch = (config.githubBranch || "main").trim() || "main";
  const encodedPath = encodeRepoPath(fileName);
  const apiUrl = `https://api.github.com/repos/${repoSlug}/contents/${encodedPath}`;

  const fetchLatestSha = async (): Promise<string | undefined> => {
    try {
      const getRes = await fetch(
        `${apiUrl}?ref=${encodeURIComponent(branch)}&_t=${Date.now()}`,
        { headers, cache: "no-store" }
      );
      if (getRes.ok) {
        const existingData = await getRes.json();
        if (existingData?.sha) return existingData.sha;
      }
    } catch {
      // dosya henüz yoksa yeni oluşturulur
    }
    return undefined;
  };

  const sendPut = async (contentStr: string, count: number, sha?: string) => {
    const putBody: Record<string, any> = {
      message: `Keşif veritabanı güncellendi (${count} dosya - ${new Date().toLocaleString("tr-TR")})`,
      content: encodeUtf8Base64(contentStr),
      branch,
    };
    if (sha) {
      putBody.sha = sha;
    }
    return fetch(apiUrl, {
      method: "PUT",
      headers,
      body: JSON.stringify(putBody),
    });
  };

  // Önce mevcut dosyanın SHA bilgisini al (varsa)
  let existingSha = await fetchLatestSha();
  let putRes = await sendPut(
    serialized.contentStr,
    serialized.bundle.count,
    existingSha
  );

  let mergedBundle: CloudSyncBundle | undefined;

  // Çoklu cihaz kaynaklı SHA çakışmasında (HTTP 409) uzak veriyi çek, birleştir ve 1 kez yeniden gönder
  if (putRes.status === 409) {
    try {
      const remoteBundle = await syncPullFromGitHub(config);
      const merged = mergeSyncState(
        {
          records: serialized.bundle.records,
          deletedIds: serialized.bundle.deletedIds || {},
          registeredExperts: serialized.bundle.registeredExperts || [],
          deletedExpertIds: serialized.bundle.deletedExpertIds || {},
          staffSicils: serialized.bundle.staffSicils || {},
        },
        remoteBundle
      );
      const reBuilt = buildSerializedCloudBundle({
        court: serialized.bundle.court,
        schemaVersion: 2,
        updatedAt: new Date().toISOString(),
        count: merged.records.length,
        records: merged.records,
        deletedIds: merged.deletedIds,
        registeredExperts: merged.registeredExperts,
        deletedExpertIds: merged.deletedExpertIds,
        staffSicils: merged.staffSicils,
      });
      serialized = reBuilt;
      mergedBundle = reBuilt.bundle;
    } catch {
      // uzak okuma başarısızsa yine güncel SHA ile 1 kez yeniden dene
    }
    existingSha = await fetchLatestSha();
    putRes = await sendPut(
      serialized.contentStr,
      serialized.bundle.count,
      existingSha
    );
  }

  if (!putRes.ok) {
    const errData = await putRes.json().catch(() => ({}));
    throw new Error(
      errData.message ||
        `GitHub Repo dosyası yazılamadı (HTTP ${putRes.status}). Repo adını (${repoSlug}), dal adını (${branch}) ve Token 'Contents: Read and write' iznini kontrol edin.`
    );
  }
  return {
    mergedBundle,
    strippedMediaCount: serialized.strippedMediaCount,
    payloadBytes: serialized.payloadBytes,
  };
}

/**
 * GitHub (Gist veya Repository) üzerinden keşif veritabanını okur (Sunucusuz & CORS Uyumlu)
 */
export async function syncPullFromGitHub(
  config: CloudSyncConfig
): Promise<Partial<CloudSyncBundle>> {
  const token = (config.githubToken || "").trim();
  const syncType = config.githubSyncType || "gist";
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (syncType === "gist") {
    const cleanGistId = extractGistId(config.githubGistId);
    if (!cleanGistId) {
      throw new Error(
        "GitHub Gist'ten veri çekmek için lütfen Gist ID (veya Gist URL) giriniz."
      );
    }
    const res = await fetch(
      `https://api.github.com/gists/${cleanGistId}?_t=${Date.now()}`,
      { headers, cache: "no-store" }
    );
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(
        errData.message ||
          `GitHub Gist okunamadı (HTTP ${res.status}). Gist ID'yi kontrol edin.`
      );
    }
    const gistData = await res.json();
    const files = gistData.files || {};
    const targetFile =
      files["kesif_veritabani.json"] ||
      Object.values(files).find((f: any) =>
        String(f?.filename || "").endsWith(".json")
      ) ||
      Object.values(files)[0];

    if (!targetFile) {
      throw new Error("Gist içerisinde JSON veritabanı dosyası bulunamadı.");
    }

    let rawContent = (targetFile as any).content;
    if ((targetFile as any).truncated && (targetFile as any).raw_url) {
      const rawRes = await fetch((targetFile as any).raw_url, {
        cache: "no-store",
      });
      if (!rawRes.ok) {
        throw new Error(
          `GitHub Gist büyük dosya içeriği indirilemedi (HTTP ${rawRes.status}).`
        );
      }
      rawContent = await rawRes.text();
    }

    const parsed = JSON.parse(rawContent || "{}");
    return parseCloudPayload(parsed);
  }

  // GitHub Repository (Depo) Modu
  const repoSlug = extractRepoSlug(config.githubRepo);
  if (!repoSlug || !repoSlug.includes("/")) {
    throw new Error(
      "Lütfen geçerli bir GitHub Repo adı giriniz (Örn: kullaniciadi/kesif-veritabani-gizli)."
    );
  }
  const fileName =
    (config.githubFilePath || "kesif_veritabani.json").trim() ||
    "kesif_veritabani.json";
  const branch = (config.githubBranch || "main").trim() || "main";
  const encodedPath = encodeRepoPath(fileName);
  const baseApiUrl = `https://api.github.com/repos/${repoSlug}/contents/${encodedPath}?ref=${encodeURIComponent(
    branch
  )}&_t=${Date.now()}`;

  const fetchRawFromContentsApi = async (): Promise<string> => {
    const rawHeaders: Record<string, string> = {
      ...headers,
      Accept: "application/vnd.github.raw+json",
    };
    const rawRes = await fetch(baseApiUrl, {
      headers: rawHeaders,
      cache: "no-store",
    });
    if (!rawRes.ok) {
      const errData = await rawRes.json().catch(() => ({}));
      throw new Error(
        errData.message ||
          `GitHub Repo'dan '${fileName}' ham içeriği okunamadı (HTTP ${rawRes.status}).`
      );
    }
    return rawRes.text();
  };

  const res = await fetch(baseApiUrl, { headers, cache: "no-store" });
  let jsonText = "";

  if (res.status === 403) {
    // 1 MB üstü dosyalarda GitHub Contents JSON yanıtı 403 'too_large' döndürür; raw başlığı ile 100 MB'a kadar okunur
    jsonText = await fetchRawFromContentsApi();
  } else if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(
      errData.message ||
        `GitHub Repo'dan '${fileName}' okunamadı (HTTP ${res.status}). Önce 'Şimdi GitHub'a Gönder' ile dosyayı oluşturabilirsiniz.`
    );
  } else {
    const fileData = await res.json();
    if (fileData.content && fileData.encoding !== "none") {
      jsonText = decodeUtf8Base64(fileData.content);
    } else {
      try {
        jsonText = await fetchRawFromContentsApi();
      } catch (rawErr) {
        if (fileData.download_url) {
          const dlRes = await fetch(fileData.download_url, {
            cache: "no-store",
          });
          if (!dlRes.ok) {
            throw rawErr;
          }
          jsonText = await dlRes.text();
        } else {
          throw rawErr;
        }
      }
    }
  }

  const parsed = JSON.parse(jsonText || "{}");
  return parseCloudPayload(parsed);
}

/**
 * Aktif seçili bulut sağlayıcısına (GitHub veya Google Apps Script) otomatik veri gönderir
 */
export async function syncPushToActiveCloud(
  config: CloudSyncConfig,
  bundleOrRecords: CloudSyncBundle | InspectionRecord[]
): Promise<{
  synced: boolean;
  gistId?: string;
  mergedBundle?: CloudSyncBundle;
  strippedMediaCount?: number;
  payloadBytes?: number;
}> {
  if (config.mode === "github") {
    if (config.githubToken?.trim()) {
      const res = await syncPushToGitHub(config, bundleOrRecords);
      return {
        synced: true,
        gistId: res.gistId,
        mergedBundle: res.mergedBundle,
        strippedMediaCount: res.strippedMediaCount,
        payloadBytes: res.payloadBytes,
      };
    }
    return { synced: false };
  }
  if (config.appsScriptUrl?.trim()) {
    const res = await syncPushToAppsScript(
      config.appsScriptUrl.trim(),
      bundleOrRecords
    );
    return {
      synced: true,
      strippedMediaCount: res.strippedMediaCount,
      payloadBytes: res.payloadBytes,
    };
  }
  return { synced: false };
}

const APPS_SCRIPT_CODE = `// ============================================================================
// FATSA ADLİYESİ (SULH HUKUK MAHKEMESİ - FATSA / ÇAMAŞ / ÇATALPINAR)
// GOOGLE DRIVE & E-TABLOLAR SENKRONİZASYON KODU
// ("Herkes" VEYA "Google hesabı olan herkes" İzinleriyle %100 Uyumludur!)
// ============================================================================

const DB_FILE_NAME = "kesif_veritabani.json";

function doGet(e) {
  try {
    // Eğer GET üzerinden yazma isteği geldiyse
    if (e && e.parameter && e.parameter.action === "write" && e.parameter.payload) {
      saveRecordsPayload(JSON.parse(e.parameter.payload));
    }

    const file = getOrCreateDbFile();
    const content = file.getBlob().getDataAsString("UTF-8");
    const parsed = content ? JSON.parse(content) : { records: [] };
    const jsonString = JSON.stringify(parsed);

    // "Google hesabı olan herkes" modunda tarayıcıdan CORS'suz JSONP okuması için:
    if (e && e.parameter && e.parameter.callback) {
      return ContentService
        .createTextOutput(e.parameter.callback + "(" + jsonString + ");")
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }

    return ContentService
      .createTextOutput(jsonString)
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    const errJson = JSON.stringify({ error: err.toString(), records: [] });
    if (e && e.parameter && e.parameter.callback) {
      return ContentService
        .createTextOutput(e.parameter.callback + "(" + errJson + ");")
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }
    return ContentService
      .createTextOutput(errJson)
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  try {
    // Hem standart JSON body hem de gizli form POST (e.parameter.payload) desteklenir
    const rawText = (e && e.parameter && e.parameter.payload)
      ? e.parameter.payload
      : (e && e.postData && e.postData.contents ? e.postData.contents : "{}");
    const body = JSON.parse(rawText);
    saveRecordsPayload(body);

    return ContentService
      .createTextOutput(JSON.stringify({ status: "ok", count: (body.records || []).length, updatedAt: new Date().toISOString() }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: "error", message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function saveRecordsPayload(body) {
  const file = getOrCreateDbFile();
  file.setContent(JSON.stringify(body, null, 2));

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (ss && Array.isArray(body.records)) {
      let sheet = ss.getSheetByName("Kesif_Listesi");
      if (!sheet) sheet = ss.insertSheet("Kesif_Listesi");
      sheet.clearContents();
      sheet.appendRow(["İlçe", "Esas No", "Tarih", "Saat", "Mahalle/Köy", "Konu / Parseller / Plaka", "Keşif Türü", "Durum", "Mesafe (KM)", "Bilirkişiler", "Ekleyen Personel", "Notlar"]);
      body.records.forEach(function(r) {
        const subjectInfo = r.subjectType === "arac" && r.vehicleInfo
          ? ("ARAÇ PLAKA: " + r.vehicleInfo.plateNo + " " + (r.vehicleInfo.brandModel || ""))
          : (r.parcels && r.parcels.length > 1
              ? r.parcels.map(function(p) { return (p.adaNo || "0") + "/" + p.parselNo; }).join(", ")
              : ((r.adaNo || "0") + " Ada / " + (r.parselNo || "1") + " Parsel"));
        sheet.appendRow([r.district || "Fatsa", r.esasNo, r.date, r.time, r.neighborhood, subjectInfo, r.caseType, r.status || "planlandi", r.distanceKm, r.experts, r.createdBy || "", r.notes]);
      });
    }
  } catch (sheetErr) {}
}

function getOrCreateDbFile() {
  const files = DriveApp.getFilesByName(DB_FILE_NAME);
  if (files.hasNext()) {
    return files.next();
  }
  return DriveApp.createFile(DB_FILE_NAME, JSON.stringify({ records: [] }, null, 2), MimeType.PLAIN_TEXT);
}`;

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  isOpen,
  onClose,
  config,
  onSaveConfig,
  records,
  deletedRecordIds,
  registeredExperts,
  deletedExpertIds,
  staffSicils,
  onApplyMergedSync,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<
    "github" | "apps_script" | "drive_api" | "guide"
  >(() => (config.mode === "github" ? "github" : "apps_script"));

  const [formState, setFormState] = useState<CloudSyncConfig>(() => ({
    ...config,
    appsScriptUrl: config.appsScriptUrl || DEFAULT_APPS_SCRIPT_URL,
    githubSyncType: config.githubSyncType || "gist",
    githubFilePath: config.githubFilePath || "kesif_veritabani.json",
    githubBranch: config.githubBranch || "main",
  }));

  const [copied, setCopied] = useState(false);
  const [showGoogleAuthBridge, setShowGoogleAuthBridge] = useState(false);
  const [pastedGoogleJson, setPastedGoogleJson] = useState("");
  const [syncStatus, setSyncStatus] = useState<{
    type: "idle" | "loading" | "success" | "error";
    message: string;
  }>({ type: "idle", message: "" });

  useEffect(() => {
    if (!isOpen) return;
    setFormState({
      ...config,
      appsScriptUrl: config.appsScriptUrl || DEFAULT_APPS_SCRIPT_URL,
      githubSyncType: config.githubSyncType || "gist",
      githubFilePath: config.githubFilePath || "kesif_veritabani.json",
      githubBranch: config.githubBranch || "main",
    });
    if (config.mode === "github") {
      setActiveSubTab("github");
    }
  }, [isOpen, config]);

  if (!isOpen) return null;

  const buildCurrentBundle = (): CloudSyncBundle => ({
    court: "Fatsa Adliyesi - Sulh Hukuk Mahkemesi (Fatsa / Çamaş / Çatalpınar)",
    schemaVersion: 2,
    updatedAt: new Date().toISOString(),
    count: records.length,
    records,
    deletedIds: deletedRecordIds,
    registeredExperts,
    deletedExpertIds,
    staffSicils,
  });

  const formatMergeSummary = (stats: SyncMergeStats): string => {
    const parts: string[] = [];
    if (stats.added > 0) parts.push(`${stats.added} yeni eklendi`);
    if (stats.updated > 0) parts.push(`${stats.updated} güncellendi`);
    if (stats.deleted > 0) parts.push(`${stats.deleted} silinen işlendi`);
    if (stats.expertsMerged > 0)
      parts.push(`${stats.expertsMerged} bilirkişi eşitlendi`);
    return parts.length > 0 ? parts.join(", ") : "Tüm kayıtlar güncel";
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(APPS_SCRIPT_CODE);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleSave = () => {
    onSaveConfig(formState);
    setSyncStatus({
      type: "success",
      message: "Bulut senkronizasyon ayarları kaydedildi.",
    });
  };

  // ==========================================================================
  // 1. GOOGLE APPS SCRIPT PUSH / PULL HANDLERS
  // ==========================================================================
  const handlePushToAppsScript = async () => {
    if (!formState.appsScriptUrl.trim()) {
      setSyncStatus({
        type: "error",
        message: "Lütfen önce Google Apps Script Web App URL adresini giriniz.",
      });
      return;
    }

    setSyncStatus({
      type: "loading",
      message: "Keşif veritabanı Google Drive / E-Tablolar bulutuna gönderiliyor...",
    });

    try {
      const pushMeta = await syncPushToAppsScript(
        formState.appsScriptUrl,
        buildCurrentBundle()
      );

      const nowStr = new Date().toLocaleString("tr-TR");
      const updated: CloudSyncConfig = {
        ...formState,
        mode: "apps_script",
        lastSyncAt: nowStr,
      };
      setFormState(updated);
      onSaveConfig(updated);

      setSyncStatus({
        type: "success",
        message: `${records.length} keşif + ${registeredExperts.length} bilirkişi Google Bulut üzerine gönderildi (~${Math.max(
          1,
          Math.round(pushMeta.payloadBytes / 1024)
        )} KB, ${nowStr}).`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Bağlantı hatası";
      setSyncStatus({
        type: "error",
        message: `Buluta gönderilemedi: ${msg}`,
      });
    }
  };

  const handlePullFromAppsScript = async () => {
    if (!formState.appsScriptUrl.trim()) {
      setSyncStatus({
        type: "error",
        message: "Lütfen önce Google Apps Script Web App URL adresini giriniz.",
      });
      return;
    }

    setSyncStatus({
      type: "loading",
      message: "Google Apps Script üzerindeki keşif kayıtları okunuyor...",
    });

    try {
      const remoteBundle = await syncPullFromAppsScript(formState.appsScriptUrl);
      const hasAnyData =
        (remoteBundle.records?.length || 0) > 0 ||
        Boolean(remoteBundle.deletedIds && Object.keys(remoteBundle.deletedIds).length > 0) ||
        Boolean(remoteBundle.registeredExperts && remoteBundle.registeredExperts.length > 0);

      if (!hasAnyData) {
        setSyncStatus({
          type: "error",
          message:
            "Bulutta henüz kayıtlı keşif verisi bulunamadı. Önce 'Şimdi Buluta Gönder' ile mevcut verileri yükleyebilirsiniz.",
        });
        return;
      }

      const { stats } = onApplyMergedSync(remoteBundle, "merge");
      const nowStr = new Date().toLocaleString("tr-TR");
      const updated: CloudSyncConfig = {
        ...formState,
        mode: "apps_script",
        lastSyncAt: nowStr,
      };
      setFormState(updated);
      onSaveConfig(updated);
      setShowGoogleAuthBridge(false);

      setSyncStatus({
        type: "success",
        message: `Google Buluttan birleştirildi (${formatMergeSummary(stats)} — ${nowStr}).`,
      });
    } catch (err: any) {
      if (err?.code === "GOOGLE_ACCOUNT_AUTH_REQUIRED") {
        setShowGoogleAuthBridge(true);
      }
      const msg = err instanceof Error ? err.message : "Bağlantı hatası";
      setSyncStatus({
        type: "error",
        message: `Buluttan veri çekilemedi: ${msg}`,
      });
    }
  };

  const handleImportPastedGoogleJson = () => {
    try {
      const parsed = JSON.parse(pastedGoogleJson.trim());
      const remoteBundle = parseCloudPayload(parsed);
      const hasAnyData =
        (remoteBundle.records?.length || 0) > 0 ||
        Boolean(remoteBundle.deletedIds && Object.keys(remoteBundle.deletedIds).length > 0) ||
        Boolean(remoteBundle.registeredExperts && remoteBundle.registeredExperts.length > 0);
      if (!hasAnyData) {
        setSyncStatus({
          type: "error",
          message: "Yapıştırılan metin içerisinde geçerli keşif kaydı bulunamadı.",
        });
        return;
      }
      const { stats } = onApplyMergedSync(remoteBundle, "merge");
      const nowStr = new Date().toLocaleString("tr-TR");
      const updated: CloudSyncConfig = {
        ...formState,
        mode: "apps_script",
        lastSyncAt: nowStr,
      };
      setFormState(updated);
      onSaveConfig(updated);
      setPastedGoogleJson("");
      setShowGoogleAuthBridge(false);
      setSyncStatus({
        type: "success",
        message: `Google oturumundan birleştirildi (${formatMergeSummary(stats)} — ${nowStr}).`,
      });
    } catch {
      setSyncStatus({
        type: "error",
        message:
          "Yapıştırılan içerik geçerli bir JSON formatında değil. Açılan Google sekmesindeki tüm metni (Ctrl+A / Ctrl+C) kopyaladığınızdan emin olun.",
      });
    }
  };

  // ==========================================================================
  // 2. GITHUB (GIST & REPO) PUSH / PULL / TWO-WAY SMART SYNC HANDLERS
  // ==========================================================================
  const handlePushToGitHub = async () => {
    setSyncStatus({
      type: "loading",
      message: "Keşif veritabanı GitHub bulutuna gönderiliyor...",
    });

    try {
      const res = await syncPushToGitHub(formState, buildCurrentBundle());
      if (res.mergedBundle) {
        onApplyMergedSync(res.mergedBundle, "merge");
      }
      const nowStr = new Date().toLocaleString("tr-TR");
      const updated: CloudSyncConfig = {
        ...formState,
        mode: "github",
        githubGistId: res.gistId || extractGistId(formState.githubGistId),
        lastSyncAt: nowStr,
      };
      setFormState(updated);
      onSaveConfig(updated);
      const sizeKb = Math.max(1, Math.round(res.payloadBytes / 1024));
      const mediaNote =
        res.strippedMediaCount > 0
          ? ` (${res.strippedMediaCount} fotoğraf/ses gövdesi yerel IndexedDB'de tutularak JSON hafifletildi)`
          : "";
      const conflictNote = res.mergedBundle
        ? " · 409 çakışması otomatik birleştirildi!"
        : "";

      setSyncStatus({
        type: "success",
        message: res.gistId
          ? `${records.length} keşif + ${registeredExperts.length} bilirkişi GitHub Secret Gist (${res.gistId}) üzerine kaydedildi (~${sizeKb} KB${mediaNote}, ${nowStr}).`
          : `${records.length} keşif + ${registeredExperts.length} bilirkişi GitHub Repo (${formState.githubRepo}) üzerine kaydedildi (~${sizeKb} KB${mediaNote}${conflictNote}, ${nowStr}).`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "GitHub bağlantı hatası";
      setSyncStatus({
        type: "error",
        message: msg,
      });
    }
  };

  const handlePullFromGitHub = async () => {
    setSyncStatus({
      type: "loading",
      message: "GitHub üzerindeki güncel keşif kayıtları okunuyor...",
    });

    try {
      const remoteBundle = await syncPullFromGitHub(formState);
      const hasAnyData =
        (remoteBundle.records?.length || 0) > 0 ||
        Boolean(remoteBundle.deletedIds && Object.keys(remoteBundle.deletedIds).length > 0) ||
        Boolean(remoteBundle.registeredExperts && remoteBundle.registeredExperts.length > 0);
      if (!hasAnyData) {
        setSyncStatus({
          type: "error",
          message:
            "GitHub üzerinde henüz kayıtlı keşif verisi bulunamadı. Önce 'Şimdi GitHub'a Gönder' butonuna tıklayın.",
        });
        return;
      }

      const { stats } = onApplyMergedSync(remoteBundle, "merge");
      const nowStr = new Date().toLocaleString("tr-TR");
      const updated: CloudSyncConfig = {
        ...formState,
        mode: "github",
        githubGistId: extractGistId(formState.githubGistId),
        lastSyncAt: nowStr,
      };
      setFormState(updated);
      onSaveConfig(updated);

      setSyncStatus({
        type: "success",
        message: `GitHub'dan deterministik birleştirme tamamlandı (${formatMergeSummary(
          stats
        )} — ${nowStr}).`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "GitHub okuma hatası";
      setSyncStatus({
        type: "error",
        message: msg,
      });
    }
  };

  const handleSmartTwoWayGitHubSync = async () => {
    setSyncStatus({
      type: "loading",
      message: "Çift yönlü akıllı eşitleme: 1/2 GitHub verileri çekilip birleştiriliyor...",
    });

    try {
      let stats: SyncMergeStats = {
        added: 0,
        updated: 0,
        deleted: 0,
        expertsMerged: 0,
      };
      let bundleToPush = buildCurrentBundle();

      try {
        const remoteBundle = await syncPullFromGitHub(formState);
        const mergedResult = onApplyMergedSync(remoteBundle, "merge");
        bundleToPush = mergedResult.bundle;
        stats = mergedResult.stats;
      } catch (pullErr: any) {
        const msg = String(pullErr?.message || "");
        const isMissing =
          msg.includes("404") ||
          msg.includes("Not Found") ||
          msg.includes("Gist ID");
        if (!isMissing) {
          throw pullErr;
        }
      }

      setSyncStatus({
        type: "loading",
        message:
          "Çift yönlü akıllı eşitleme: 2/2 Birleştirilmiş paket GitHub'a gönderiliyor...",
      });

      const pushRes = await syncPushToGitHub(formState, bundleToPush);
      if (pushRes.mergedBundle) {
        onApplyMergedSync(pushRes.mergedBundle, "merge");
      }

      const nowStr = new Date().toLocaleString("tr-TR");
      const updated: CloudSyncConfig = {
        ...formState,
        mode: "github",
        githubGistId: pushRes.gistId || extractGistId(formState.githubGistId),
        lastSyncAt: nowStr,
      };
      setFormState(updated);
      onSaveConfig(updated);

      const sizeKb = Math.max(1, Math.round(pushRes.payloadBytes / 1024));
      setSyncStatus({
        type: "success",
        message: `✓ Çift yönlü eşitleme tamamlandı: ${bundleToPush.count} keşif, ${
          bundleToPush.registeredExperts?.length ?? registeredExperts.length
        } bilirkişi (${formatMergeSummary(stats)}) · Paket: ~${sizeKb} KB (${nowStr}).`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Eşitleme hatası";
      setSyncStatus({
        type: "error",
        message: `Akıllı eşitleme başarısız: ${msg}`,
      });
    }
  };

  // ==========================================================================
  // 3. LOCAL JSON DOWNLOAD / UPLOAD
  // ==========================================================================
  const handleDownloadJsonFile = () => {
    const { bundle } = buildSerializedCloudBundle(buildCurrentBundle());
    const payload = {
      ...bundle,
      exportedAt: new Date().toISOString(),
      fileName: "kesif_veritabani.json",
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "kesif_veritabani.json";
    a.click();
    URL.revokeObjectURL(url);
    setSyncStatus({
      type: "success",
      message:
        "kesif_veritabani.json (keşifler + bilirkişiler + siciller + silinen kayıt tombstoneları) indirildi.",
    });
  };

  const handleUploadJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(String(event.target?.result || "{}"));
        const remoteBundle = parseCloudPayload(parsed);
        const hasAnyData =
          (remoteBundle.records?.length || 0) > 0 ||
          Boolean(
            remoteBundle.registeredExperts &&
              remoteBundle.registeredExperts.length > 0
          ) ||
          Boolean(
            remoteBundle.deletedIds &&
              Object.keys(remoteBundle.deletedIds).length > 0
          );

        if (!hasAnyData) {
          throw new Error("Dosya içinde geçerli keşif veya bilirkişi listesi bulunamadı.");
        }

        const { stats } = onApplyMergedSync(remoteBundle, "merge");
        setSyncStatus({
          type: "success",
          message: `kesif_veritabani.json başarıyla birleştirildi (${formatMergeSummary(
            stats
          )}).`,
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Geçersiz JSON formatı";
        setSyncStatus({
          type: "error",
          message: `Dosya okunamadı: ${msg}`,
        });
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-4 py-3.5 sm:px-6 sm:py-4 text-white">
          <div className="flex items-center gap-3">
            <Cloud className="h-5 w-5 text-emerald-400 shrink-0" />
            <div>
              <h2 className="text-sm sm:text-base font-semibold">
                Bulut Senkronizasyon (GitHub & Google Apps Script)
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300">
                Hakim, Yazı İşleri Müdürü, Zabıt Katibi ve Mübaşir için ortak keşif veritabanı eşitleme
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
            aria-label="Kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="flex shrink-0 items-center border-b border-slate-200 bg-slate-50 px-3 sm:px-5 pt-2 overflow-x-auto overflow-y-hidden">
          <button
            onClick={() => {
              setActiveSubTab("github");
              setFormState((s) => ({ ...s, mode: "github" }));
            }}
            className={`flex items-center gap-1.5 border-b-2 px-2.5 sm:px-3 py-2 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeSubTab === "github"
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            <GitBranch className="h-3.5 w-3.5" />
            GitHub Senkronizasyon
          </button>
          <button
            onClick={() => {
              setActiveSubTab("apps_script");
              setFormState((s) => ({ ...s, mode: "apps_script" }));
            }}
            className={`flex items-center gap-1.5 border-b-2 px-2.5 sm:px-3 py-2 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeSubTab === "apps_script"
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            <Server className="h-3.5 w-3.5" />
            Google Apps Script
          </button>
          <button
            onClick={() => setActiveSubTab("drive_api")}
            className={`flex items-center gap-1.5 border-b-2 px-2.5 sm:px-3 py-2 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeSubTab === "drive_api"
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            <HardDrive className="h-3.5 w-3.5" />
            JSON İndir / Yükle
          </button>
          <button
            onClick={() => setActiveSubTab("guide")}
            className={`flex items-center gap-1.5 border-b-2 px-2.5 sm:px-3 py-2 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeSubTab === "guide"
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Kurulum Rehberi
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {syncStatus.type !== "idle" && (
            <div
              className={`flex items-start gap-3 rounded-lg border p-3.5 text-xs ${
                syncStatus.type === "error"
                  ? "border-red-200 bg-red-50 text-red-800"
                  : syncStatus.type === "loading"
                  ? "border-slate-200 bg-slate-50 text-slate-700"
                  : "border-emerald-200 bg-emerald-50 text-emerald-900"
              }`}
            >
              {syncStatus.type === "error" ? (
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
              ) : syncStatus.type === "loading" ? (
                <RefreshCw className="h-4 w-4 shrink-0 animate-spin text-emerald-600 mt-0.5" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
              )}
              <div className="flex-1 leading-relaxed">{syncStatus.message}</div>
            </div>
          )}

          {/* TAB 1: GITHUB SENKRONİZASYONU (GIST VEYA REPOSITORY) */}
          {activeSubTab === "github" && (
            <div className="space-y-4">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950 leading-relaxed flex items-start gap-2.5">
                <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <strong>KVKK &amp; Gizli Depo Önerisi:</strong> Uygulama kodunu ücretsiz GitHub Pages (public <code className="font-mono">ksf</code> repo) üzerinde tutarken, keşif veritabanınızı yalnızca <strong>Secret Gist</strong> (<code className="font-mono">public: false</code>) veya ayrı bir <strong>Private Repo</strong> (<code className="font-mono">kullanici/kesif-veritabani-gizli</code>) üzerinde eşitleyin. Fotoğraf ve ses kayıtları yerel <strong>IndexedDB</strong>&rsquo;de tutulur, GitHub JSON paketi 1 MB altında hafif kalır.
                </div>
              </div>

              {formState.githubSyncType === "repo" &&
                /\/ksf$/i.test(extractRepoSlug(formState.githubRepo)) && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 flex items-start gap-2">
                    <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <strong>Uyarı: Herkese Açık (Public) Repo Seçili!</strong>{" "}
                      <code className="font-mono">{extractRepoSlug(formState.githubRepo)}</code> deposu GitHub Pages için herkese açıktır. Gerçek dava ve taraf verilerinizi ayrı bir <strong>Private Repo</strong> veya <strong>Secret Gist</strong> modunda eşitlemeniz önerilir.
                    </div>
                  </div>
                )}

              {/* GitHub Mod Seçimi: Gist vs Repo */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setFormState({ ...formState, githubSyncType: "gist", mode: "github" })
                  }
                  className={`rounded-lg border p-3 text-left transition-all ${
                    (formState.githubSyncType || "gist") === "gist"
                      ? "border-emerald-600 bg-emerald-50/60 ring-2 ring-emerald-500/20"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="text-xs font-bold text-slate-900">
                    ⚡ GitHub Secret Gist (Önerilen)
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Repo açmaya gerek kalmadan gizli (public: false) bulut dosyası oluşturur
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setFormState({ ...formState, githubSyncType: "repo", mode: "github" })
                  }
                  className={`rounded-lg border p-3 text-left transition-all ${
                    formState.githubSyncType === "repo"
                      ? "border-emerald-600 bg-emerald-50/60 ring-2 ring-emerald-500/20"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="text-xs font-bold text-slate-900">
                    🔒 Private GitHub Repo Modu
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Ayrı özel deponuzdaki kesif_veritabani.json dosyasını günceller
                  </div>
                </button>
              </div>

              {/* GitHub Personal Access Token */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
                  <label className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                    <KeyRound className="h-3.5 w-3.5 text-emerald-600" />
                    <span>GitHub Personal Access Token (Fine-Grained PAT önerilir)</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <a
                      href="https://github.com/settings/personal-access-tokens/new"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline"
                    >
                      <span>Fine-Grained PAT</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <a
                      href="https://github.com/settings/tokens/new?description=Fatsa_Adliyesi_Kesif_Gist&scopes=gist"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:underline"
                    >
                      <span>Classic (Sadece gist)</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
                <input
                  type="password"
                  value={formState.githubToken || ""}
                  onChange={(e) =>
                    setFormState({
                      ...formState,
                      githubToken: e.target.value,
                      mode: "github",
                    })
                  }
                  placeholder="github_pat_... veya ghp_..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-mono text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  <strong>Repo modu:</strong> Fine-Grained PAT oluşturup <em>Only select repositories</em> (özel veri deponuz) ve <strong>Contents: Read and write</strong> izni verin. <strong>Gist modu:</strong> Classic token&rsquo;da yalnızca <strong>gist</strong> kutucuğu yeterlidir.
                </p>
              </div>

              {(formState.githubSyncType || "gist") === "gist" ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    GitHub Gist ID veya URL (Boş Bırakırsanız İlk Gönderimde Otomatik Secret Gist Oluşturulur)
                  </label>
                  <input
                    type="text"
                    value={formState.githubGistId || ""}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        githubGistId: e.target.value,
                        mode: "github",
                      })
                    }
                    placeholder="Örn: a1b2c3d4e5f6... (Boş bırakıp 'Akıllı Eşitle' veya 'Gönder'e basabilirsiniz)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-mono text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      GitHub Private Repo Adı (kullanici/depo) *
                    </label>
                    <input
                      type="text"
                      value={formState.githubRepo || ""}
                      onChange={(e) =>
                        setFormState({
                          ...formState,
                          githubRepo: e.target.value,
                          mode: "github",
                        })
                      }
                      placeholder="Örn: kullanici/kesif-veritabani-gizli"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Branch (Dal)
                    </label>
                    <input
                      type="text"
                      value={formState.githubBranch || "main"}
                      onChange={(e) =>
                        setFormState({
                          ...formState,
                          githubBranch: e.target.value,
                          mode: "github",
                        })
                      }
                      placeholder="main"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3.5 gap-3">
                <div>
                  <div className="text-xs font-semibold text-slate-900">
                    Değişikliklerde Otomatik GitHub Senkronizasyonu
                  </div>
                  <div className="text-xs text-slate-500">
                    Keşif, bilirkişi listesi ve personel sicil güncellemeleri otomatik eşitlenir (409 çakışmasında birleştirerek yeniden dener)
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={formState.autoSync}
                  onChange={(e) =>
                    setFormState({
                      ...formState,
                      autoSync: e.target.checked,
                      mode: "github",
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 shrink-0"
                />
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleSmartTwoWayGitHubSync}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#246B73] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:opacity-95"
                >
                  <RefreshCcw className="h-4 w-4" />
                  <span>
                    Çift Yönlü Akıllı Eşitle (Çek + Birleştir + Gönder) — {records.length} Keşif, {registeredExperts.length} Bilirkişi
                  </span>
                </button>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={handlePushToGitHub}
                    className="flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap"
                  >
                    <Upload className="h-4 w-4" />
                    Sadece GitHub&rsquo;a Gönder ({records.length})
                  </button>
                  <button
                    type="button"
                    onClick={handlePullFromGitHub}
                    className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Download className="h-4 w-4" />
                    Çek &amp; Birleştir
                  </button>
                </div>
              </div>

              {formState.lastSyncAt && (
                <div className="text-xs text-slate-500 font-mono tabular-nums">
                  Son başarılı eşitleme: {formState.lastSyncAt}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: GOOGLE APPS SCRIPT / E-TABLOLAR */}
          {activeSubTab === "apps_script" && (
            <div className="space-y-4">
              {/* Information box explaining why "Herkes" was missing in Sheets/Apps Script */}
              <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-950 space-y-1.5 leading-relaxed">
                <div className="font-bold">
                  💡 Neden &ldquo;Herkes (Anyone)&rdquo; Seçeneği Görünmedi ve Nasıl Çözülür?
                </div>
                <p>
                  Google Apps Script&rsquo;te <strong>Dağıt &rarr; Yeni Dağıtım</strong> ekranında üstteki{" "}
                  <em>&ldquo;Şunun olarak yürüt (Execute as)&rdquo;</em> kısmı{" "}
                  <strong>&ldquo;Web uygulamasına erişen kullanıcı&rdquo;</strong> olarak seçilirse, Google{" "}
                  <em>&ldquo;Herkes&rdquo;</em> seçeneğini gizler ve sadece{" "}
                  <strong>&ldquo;Google hesabı olan herkes&rdquo;</strong> seçeneğini gösterir.
                </p>
                <p>
                  • <strong>Çözüm 1:</strong> Üstteki <em>&ldquo;Şunun olarak yürüt&rdquo;</em> kısmını{" "}
                  <strong>&ldquo;Ben (Google hesabınız)&rdquo;</strong> olarak seçtiğinizde altta{" "}
                  <strong>&ldquo;Herkes (Anyone)&rdquo;</strong> seçeneği açılır.<br />
                  • <strong>Çözüm 2 (&ldquo;Google hesabı olan herkes&rdquo; kalsın isterseniz):</strong>{" "}
                  Sistemimiz tarayıcı çerezi + JSONP ve aşağıdaki{" "}
                  <strong>Google Oturumlu Köprü</strong> ile de çalışmaktadır.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-800">
                    Google Apps Script Web App URL Adresi
                  </label>
                  {formState.appsScriptUrl !== DEFAULT_APPS_SCRIPT_URL && (
                    <button
                      type="button"
                      onClick={() =>
                        setFormState({
                          ...formState,
                          appsScriptUrl: DEFAULT_APPS_SCRIPT_URL,
                        })
                      }
                      className="text-[11px] font-semibold text-emerald-700 hover:underline"
                    >
                      Varsayılan URL&rsquo;yi Geri Yükle
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  value={formState.appsScriptUrl}
                  onChange={(e) =>
                    setFormState({
                      ...formState,
                      appsScriptUrl: e.target.value,
                      mode: "apps_script",
                    })
                  }
                  placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-mono text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3.5 gap-3">
                <div>
                  <div className="text-xs font-semibold text-slate-900">
                    Yeni Keşif Eklendiğinde Otomatik Buluta Gönder
                  </div>
                  <div className="text-xs text-slate-500">
                    Aktif edildiğinde her yeni dosya kaydında Google E-Tablolar / Drive otomatik güncellenir
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={formState.autoSync}
                  onChange={(e) =>
                    setFormState({
                      ...formState,
                      autoSync: e.target.checked,
                      mode: "apps_script",
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 shrink-0"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handlePushToAppsScript}
                  className="flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap"
                >
                  <Upload className="h-4 w-4" />
                  Şimdi Buluta Gönder ({records.length} Keşif)
                </button>
                <button
                  type="button"
                  onClick={handlePullFromAppsScript}
                  className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
                >
                  <Download className="h-4 w-4" />
                  Buluttan Çek &amp; Birleştir
                </button>
              </div>

              {/* Google Hesabı Olan Herkes Oturum Köprüsü */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-900">
                    🔐 &ldquo;Google Hesabı Olan Herkes&rdquo; Oturum Köprüsü
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`${formState.appsScriptUrl.trim()}${
                        formState.appsScriptUrl.includes("?") ? "&" : "?"
                      }action=read`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setShowGoogleAuthBridge(true)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800"
                    >
                      <span>1. Google Oturumu ile Verileri Yeni Sekmede Aç</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        setShowGoogleAuthBridge(!showGoogleAuthBridge)
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      {showGoogleAuthBridge ? "Alanı Gizle" : "2. JSON Yapıştır & Aktar"}
                    </button>
                  </div>
                </div>

                {showGoogleAuthBridge && (
                  <div className="space-y-2 pt-1">
                    <p className="text-[11px] text-slate-600">
                      Yukarıdaki <strong>1. butona</strong> tıkladığınızda Google hesabınızla açılan sekmedeki metni kopyalayıp (Ctrl+A ve Ctrl+C) aşağıya yapıştırarak tek tıkla içe aktarabilirsiniz:
                    </p>
                    <textarea
                      rows={3}
                      value={pastedGoogleJson}
                      onChange={(e) => setPastedGoogleJson(e.target.value)}
                      placeholder='{"records": [ ... ]} metnini buraya yapıştırın...'
                      className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs font-mono text-slate-800 focus:border-emerald-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleImportPastedGoogleJson}
                      className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      Yapıştırılan Keşif Verilerini Yükle
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: JSON DOSYA İNDİR / YÜKLE */}
          {activeSubTab === "drive_api" && (
            <div className="space-y-5">
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  Doğrudan <code className="font-mono">kesif_veritabani.json</code> Dosya İndirme / Yükleme
                </h3>
                <p className="text-xs text-slate-600">
                  Verilerinizi (keşifler + bilirkişi rehberi + personel sicilleri + silinen kayıt tombstoneları) tek tıkla indirip başka bir bilgisayarda birleştirerek içe aktarabilirsiniz.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={handleDownloadJsonFile}
                    className="flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    <Download className="h-4 w-4" />
                    kesif_veritabani.json İndir
                  </button>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0">
                    <Upload className="h-4 w-4" />
                    kesif_veritabani.json Dosyası Yükle
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={handleUploadJsonFile}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: KURULUM & İZİN ÇÖZÜM REHBERİ */}
          {activeSubTab === "guide" && (
            <div className="space-y-4">
              <div className="space-y-3 text-xs text-slate-700">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5">
                  <div className="font-bold text-emerald-950">
                    Yöntem A (Önerilen): GitHub Secret Gist veya Private Repo
                  </div>
                  <p className="mt-1 text-emerald-900">
                    1. <strong>GitHub Senkronizasyon</strong> sekmesinde <em>Fine-Grained PAT</em> (Private Repo için Contents: Read/Write) veya sadece <strong>gist</strong> yetkili Classic token girin.<br />
                    2. <strong>Çift Yönlü Akıllı Eşitle</strong> butonuna tıklayın; iki cihaz arasındaki keşifler, bilirkişi listesi, siciller ve silinen kayıtlar tarih damgasına göre çakışmasız birleştirilir.
                  </p>
                </div>

                <div className="rounded-lg border border-slate-200 bg-white p-3.5">
                  <div className="font-semibold text-slate-900">
                    Yöntem B: Google Apps Script&rsquo;te &ldquo;Herkes&rdquo; Seçeneğini Açma veya JSONP Kullanma
                  </div>
                  <p className="mt-1 text-slate-600">
                    Google E-Tablolar &rarr; <strong>Uzantılar &rarr; Apps Script</strong> ekranında aşağıdaki güncellenmiş kodu yapıştırıp kaydedin. Sağ üstten{" "}
                    <strong>Dağıt &rarr; Yeni Dağıtım</strong> derken:
                    <br />• <strong>Şunun olarak yürüt:</strong> <em>Ben (Google hesabınız)</em> seçin (Bunu seçtiğinizde altta <em>Herkes / Anyone</em> seçeneği görünür!).
                    <br />• Eğer <em>&ldquo;Google hesabı olan herkes&rdquo;</em> seçili bırakırsanız da aşağıdaki yeni kod JSONP desteği sayesinde doğrudan çalışır.
                  </p>
                </div>
              </div>

              <div className="relative">
                <div className="flex items-center justify-between rounded-t-lg bg-slate-800 px-4 py-2 text-xs text-slate-200">
                  <span className="font-mono">Code.gs (JSONP & Form POST Destekli Güncel Kod)</span>
                  <button
                    onClick={handleCopyCode}
                    className="flex items-center gap-1.5 rounded bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-500"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Kopyalandı
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Kodu Kopyala
                      </>
                    )}
                  </button>
                </div>
                <pre className="max-h-56 overflow-x-auto rounded-b-lg bg-slate-900 p-4 text-[11px] leading-relaxed font-mono text-emerald-300">
                  {APPS_SCRIPT_CODE}
                </pre>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-6">
          <span className="text-xs text-slate-500">
            Aktif Mod:{" "}
            <strong className="text-slate-800">
              {formState.mode === "github"
                ? `GitHub (${(formState.githubSyncType || "gist").toUpperCase()})`
                : "Google Apps Script"}
            </strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Kapat
            </button>
            <button
              onClick={handleSave}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Ayarları Kaydet
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

