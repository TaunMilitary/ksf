import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Cloud,
  Database,
  Download,
  GitBranch,
  Globe,
  KeyRound,
  Lock,
  Monitor,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  UserCheck,
} from "lucide-react";
import {
  AppPreferences,
  CloudSyncConfig,
  FontScalePreference,
  ThemePreference,
  UserProfileConfig,
} from "../types";
import { USER_TITLE_OPTIONS } from "../data/fatsaData";
import { formatUserProfileCreator } from "../services/geoService";
import { GitHubPublishResult } from "../services/githubPagesPublisher";
import {
  changeAppPassword,
  hasCustomAppPassword,
  resetAppPasswordToDefault,
} from "../services/authService";
import {
  clearAllMedia,
  getMediaStorageStats,
} from "../services/mediaStorageService";

interface SettingsViewProps {
  userProfile: UserProfileConfig;
  autoDetectedDeviceLabel: string;
  onSaveUserProfile: (nextProfile: UserProfileConfig) => void;
  onShowBanner: (msg: string, durationMs?: number) => void;
  cloudConfig: CloudSyncConfig;
  onOpenCloudModal: () => void;
  publishResult: GitHubPublishResult | null;
  onOpenPublishModal: () => void;
  appPrefs: AppPreferences;
  onUpdateAppPrefs: (patch: Partial<AppPreferences>) => void;
  inspectionsCount: number;
  registeredExpertsCount: number;
  onDownloadLocalBackup: () => void;
  onRestoreLocalBackup: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onLockApp: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  userProfile,
  autoDetectedDeviceLabel,
  onSaveUserProfile,
  onShowBanner,
  cloudConfig,
  onOpenCloudModal,
  publishResult,
  onOpenPublishModal,
  appPrefs,
  onUpdateAppPrefs,
  inspectionsCount,
  registeredExpertsCount,
  onDownloadLocalBackup,
  onRestoreLocalBackup,
  onLockApp,
}) => {
  // SHA-256 Şifre Yönetimi State
  const [isCustomPass, setIsCustomPass] = useState<boolean>(() =>
    hasCustomAppPassword()
  );
  const [showPassForm, setShowPassForm] = useState<boolean>(false);
  const [currentPassInput, setCurrentPassInput] = useState<string>("");
  const [newPassInput, setNewPassInput] = useState<string>("");
  const [newPassConfirmInput, setNewPassConfirmInput] = useState<string>("");
  const [passFeedback, setPassFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // IndexedDB Medya Depolama İstatistikleri State
  const [mediaStats, setMediaStats] = useState<{
    count: number;
    totalBytes: number;
    available: boolean;
  }>({ count: 0, totalBytes: 0, available: true });
  const [loadingMediaStats, setLoadingMediaStats] = useState<boolean>(false);
  const [confirmClearMedia, setConfirmClearMedia] = useState<boolean>(false);

  const refreshMediaStats = async () => {
    setLoadingMediaStats(true);
    const stats = await getMediaStorageStats();
    setMediaStats(stats);
    setLoadingMediaStats(false);
  };

  useEffect(() => {
    refreshMediaStats();
  }, []);

  const handlePasswordChangeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPassFeedback(null);
    if (newPassInput.trim() !== newPassConfirmInput.trim()) {
      setPassFeedback({
        type: "err",
        text: "Yeni şifre ve şifre tekrarı birbiriyle eşleşmiyor.",
      });
      return;
    }
    const res = changeAppPassword(currentPassInput, newPassInput);
    if (!res.ok) {
      setPassFeedback({
        type: "err",
        text: res.error || "Şifre değiştirilemedi.",
      });
      return;
    }
    setIsCustomPass(true);
    setCurrentPassInput("");
    setNewPassInput("");
    setNewPassConfirmInput("");
    setPassFeedback({
      type: "ok",
      text: "✓ Bu tarayıcı için özel SHA-256 erişim şifresi kaydedildi.",
    });
  };

  const handlePasswordReset = () => {
    setPassFeedback(null);
    const res = resetAppPasswordToDefault(currentPassInput);
    if (!res.ok) {
      setPassFeedback({
        type: "err",
        text:
          res.error ||
          "Varsayılan şifreye dönmek için mevcut şifreyi yukarıya girmelisiniz.",
      });
      return;
    }
    setIsCustomPass(false);
    setCurrentPassInput("");
    setNewPassInput("");
    setNewPassConfirmInput("");
    setPassFeedback({
      type: "ok",
      text: "✓ Özel şifre kaldırıldı, varsayılan kurum erişim şifresi tekrar aktif.",
    });
  };

  const handleClearIndexedDbMedia = async () => {
    await clearAllMedia();
    setConfirmClearMedia(false);
    await refreshMediaStats();
    onShowBanner(
      "Yerel IndexedDB medya önbelleği temizlendi (kayıt açıklamaları ve metaveriler korundu)."
    );
  };

  const mediaMbText =
    mediaStats.totalBytes >= 1024 * 1024
      ? `${(mediaStats.totalBytes / (1024 * 1024)).toFixed(2)} MB`
      : `${Math.round(mediaStats.totalBytes / 1024)} KB`;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
      {/* Left 7 Columns: User Identity & Title Settings */}
      <div className="lg:col-span-7 app-card p-5 sm:p-6 space-y-5">
        <div className="border-b border-slate-200 pb-4">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#246B73]/12 px-2.5 py-0.5 text-[11px] font-bold text-[#246B73] mb-1.5">
            <UserCheck className="h-3.5 w-3.5" />
            <span>Kalem &amp; Heyet Profil Yönetimi</span>
          </span>
          <div className="flex items-center gap-2">
            <h1 className="text-base sm:text-lg font-bold text-slate-900">
              Kullanıcı Profili &amp; Unvan Ayarları
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Burada belirlediğiniz Ad Soyad ve Unvan (Hakim, Zabıt Katibi, Mübaşir, Yazı İşleri Müdürü), yeni eklediğiniz tüm keşiflerde <strong>&ldquo;Keşfi Ekleyen Kişi&rdquo;</strong> olarak otomatik kullanılır.
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1.5">
              1. Görev / Unvan Seçiniz *
            </label>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {USER_TITLE_OPTIONS.map((tOpt) => {
                const isSelected = userProfile.title === tOpt.title;
                return (
                  <button
                    key={tOpt.title}
                    type="button"
                    onClick={() =>
                      onSaveUserProfile({
                        ...userProfile,
                        title: tOpt.title,
                      })
                    }
                    className={`flex items-center gap-2 rounded-xl border p-3 text-left text-xs font-bold transition-all ${
                      isSelected
                        ? "border-[#246B73] bg-[#246B73]/10 text-slate-900 ring-2 ring-[#246B73]/20"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                    }`}
                  >
                    <span className="text-base">{tOpt.icon}</span>
                    <div>
                      <div>{tOpt.title}</div>
                      <div className="text-[10px] font-normal text-slate-500">
                        {tOpt.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                2. Adınız ve Soyadınız *
              </label>
              <input
                type="text"
                value={userProfile.fullName}
                onChange={(e) =>
                  onSaveUserProfile({
                    ...userProfile,
                    fullName: e.target.value,
                  })
                }
                placeholder="Örn: Ahmet Yılmaz"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-900 focus:border-[#246B73] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                3. Sicil Numarası (İsteğe Bağlı)
              </label>
              <input
                type="text"
                value={userProfile.sicilNo || ""}
                onChange={(e) =>
                  onSaveUserProfile({
                    ...userProfile,
                    sicilNo: e.target.value,
                  })
                }
                placeholder="Örn: Sicil No"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs sm:text-sm font-mono text-slate-900 focus:border-[#246B73] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              4. Görevli Mahkeme / Kalem Birimi
            </label>
            <input
              type="text"
              value={userProfile.courtUnit || ""}
              onChange={(e) =>
                onSaveUserProfile({
                  ...userProfile,
                  courtUnit: e.target.value,
                })
              }
              placeholder="Örn: Fatsa Sulh Hukuk Mahkemesi Kalemi"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#246B73] focus:outline-none"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-medium text-slate-800">
            <input
              type="checkbox"
              checked={userProfile.includeDeviceName}
              onChange={(e) =>
                onSaveUserProfile({
                  ...userProfile,
                  includeDeviceName: e.target.checked,
                })
              }
              className="h-4 w-4 rounded border-slate-300 text-[#246B73] focus:ring-[#246B73]"
            />
            <span>
              Keşfi ekleyen kişi bilgisinin yanına bilgisayar/telefon adını da ekle ({autoDetectedDeviceLabel || "Cihaz Adı"})
            </span>
          </label>

          <div className="rounded-xl border border-[#246B73]/30 bg-[#246B73]/8 p-3.5 space-y-1">
            <div className="text-[11px] font-bold text-[#246B73] uppercase">
              KEŞİFLERDE GÖRÜNECEK AKTİF EKLEYEN KİŞİ BİLGİSİ:
            </div>
            <div className="text-sm font-bold text-slate-900 font-mono">
              {formatUserProfileCreator(userProfile, autoDetectedDeviceLabel)}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                onSaveUserProfile(userProfile);
                onShowBanner(
                  `Kullanıcı ayarları kaydedildi: ${formatUserProfileCreator(
                    userProfile,
                    autoDetectedDeviceLabel
                  )}`,
                  4000
                );
              }}
              className="rounded-xl bg-[#246B73] px-4 py-2 text-xs font-bold text-white hover:opacity-95"
            >
              ✓ Ayarları Kaydet &amp; Uygula
            </button>
          </div>
        </div>
      </div>

      {/* Right 5 Columns: Cloud Sync, Theme, Backup, IndexedDB & Security */}
      <div className="lg:col-span-5 app-card p-5 sm:p-6 space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#246B73]/12 px-2.5 py-0.5 text-[11px] font-bold text-[#246B73] mb-1.5">
            <Cloud className="h-3.5 w-3.5" />
            <span>Bulut Eşitleme, Tema &amp; Veri Yedekleme</span>
          </span>
          <h2 className="text-base font-bold text-slate-900">
            Bulut Senkronizasyon (GitHub &amp; Google E-Tablolar)
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Keşifler, bilirkişi listesi, personel sicilleri ve silinen kayıt bilgileri ayrı bir <strong>Private Repo</strong> veya <strong>Secret Gist</strong> üzerinden deterministik olarak eşitlenir.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-700">
              Aktif Senkronizasyon Yöntemi:
            </span>
            <span className="rounded bg-[#1B2733] px-2 py-0.5 font-mono text-[11px] font-bold text-[#63B5B0]">
              {cloudConfig.mode === "github"
                ? `GitHub (${cloudConfig.githubSyncType === "repo" ? "Repository" : "Secret Gist"})`
                : "Google Apps Script"}
            </span>
          </div>
          {cloudConfig.lastSyncAt && (
            <div className="text-[11px] text-slate-600">
              Son Eşitleme: <strong>{cloudConfig.lastSyncAt}</strong>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenCloudModal}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1B2733] px-4 py-2.5 text-xs font-bold text-white hover:opacity-95"
        >
          <Cloud className="h-4 w-4 text-[#63B5B0]" />
          <span>GitHub &amp; Google Apps Script Senkronizasyon Ayarlarını Aç</span>
        </button>

        {/* GitHub Pages Yayınlama Bölümü */}
        <div className="border-t border-slate-200 pt-4 space-y-3">
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-indigo-600" />
            <h3 className="text-sm sm:text-base font-bold text-slate-900">
              GitHub &lsquo;ksf&rsquo; Reposunda Yayınla (GitHub Pages)
            </h3>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Uygulama kodunu GitHub hesabınızdaki <strong>ksf</strong> deposuna yükler ve{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
              https://&lt;kullanici&gt;.github.io/ksf/
            </code>{" "}
            üzerinden ücretsiz yayınlar.
          </p>

          {publishResult && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50/90 p-3 text-xs space-y-1.5">
              <div className="font-bold text-emerald-950 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>GitHub &lsquo;{publishResult.repoName}&rsquo; Deposu Yayında!</span>
              </div>
              <div className="text-[11px] text-slate-700">
                <strong>GitHub Pages Adresi:</strong>{" "}
                <a
                  href={publishResult.pagesUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono font-bold text-indigo-700 underline hover:text-indigo-900 break-all"
                >
                  {publishResult.pagesUrl}
                </a>
              </div>
              <div className="text-[11px] text-slate-700">
                <strong>GitHub Repo:</strong>{" "}
                <a
                  href={publishResult.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-slate-800 underline hover:text-slate-950 break-all"
                >
                  {publishResult.repoUrl}
                </a>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenPublishModal}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 shadow-xs"
          >
            <GitBranch className="h-4 w-4" />
            <span>Projeyi GitHub &lsquo;ksf&rsquo; Reposunda Yayınla (GitHub Pages)</span>
          </button>
        </div>

        {/* Görünüm, Tema & Yazı Boyutu */}
        <div className="border-t border-slate-200 pt-4 space-y-3">
          <div className="flex items-center gap-2">
            <Sun className="h-4 w-4 text-[#246B73]" />
            <h3 className="text-sm font-bold text-slate-900">
              Görünüm, Tema &amp; Yazı Boyutu Ayarları
            </h3>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "light", label: "Açık Tema", icon: <Sun className="h-3.5 w-3.5" /> },
                { id: "dark", label: "Koyu Tema", icon: <Moon className="h-3.5 w-3.5" /> },
                { id: "system", label: "Sistem Teması", icon: <Monitor className="h-3.5 w-3.5" /> },
              ] as { id: ThemePreference; label: string; icon: React.ReactNode }[]
            ).map((tm) => (
              <button
                key={tm.id}
                type="button"
                onClick={() => onUpdateAppPrefs({ themeMode: tm.id })}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-bold transition-all ${
                  appPrefs.themeMode === tm.id
                    ? "border-[#246B73] bg-[#246B73] text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                }`}
              >
                {tm.icon}
                <span>{tm.label}</span>
              </button>
            ))}
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Yazı Boyutu &amp; Yoğunluk:
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "compact", label: "Kompakt" },
                  { id: "normal", label: "Standart" },
                  { id: "large", label: "Büyük (Saha)" },
                ] as { id: FontScalePreference; label: string }[]
              ).map((fs) => (
                <button
                  key={fs.id}
                  type="button"
                  onClick={() => onUpdateAppPrefs({ fontScale: fs.id })}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all ${
                    appPrefs.fontScale === fs.id
                      ? "border-[#246B73] bg-teal-50 text-teal-950 font-bold"
                      : "border-slate-200 bg-white text-slate-700"
                  }`}
                >
                  {fs.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Yerel Veri Yedekleme & Geri Yükleme */}
        <div className="border-t border-slate-200 pt-4 space-y-2.5">
          <div className="flex items-center gap-2">
            <Download className="h-4 w-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Tam Veri Yedekleme &amp; Geri Yükleme (.JSON)
            </h3>
          </div>
          <p className="text-[11px] text-slate-500">
            Mevcut tüm keşif kayıtlarını ({inspectionsCount} dosya), bilirkişi listesini ({registeredExpertsCount} uzman), personel sicillerini ve silinen kayıt bilgilerini yedekleyebilir veya birleştirerek geri yükleyebilirsiniz.
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={onDownloadLocalBackup}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#16845B] px-3 py-2 text-xs font-bold text-white hover:opacity-95"
            >
              <Download className="h-3.5 w-3.5" />
              <span>JSON Yedeği İndir</span>
            </button>
            <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
              <Upload className="h-3.5 w-3.5 text-blue-600" />
              <span>Yedekten Geri Yükle</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={onRestoreLocalBackup}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* IndexedDB Yerel Medya Depolama Kartı */}
        <div className="border-t border-slate-200 pt-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Yerel Medya Depolama (IndexedDB)
              </h3>
            </div>
            <button
              type="button"
              onClick={refreshMediaStats}
              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-semibold text-slate-600 hover:bg-slate-100"
            >
              <RefreshCw
                className={`h-3 w-3 ${loadingMediaStats ? "animate-spin" : ""}`}
              />
              <span>Yenile</span>
            </button>
          </div>
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-900 flex items-center justify-between gap-2">
            <div>
              <div className="font-bold">
                {mediaStats.available
                  ? `${mediaStats.count} Medya Öğesi · ~${mediaMbText}`
                  : "IndexedDB bu tarayıcıda kullanılamıyor"}
              </div>
              <div className="text-[11px] text-blue-800/90 mt-0.5">
                Fotoğraf ve ses kayıtları tarayıcı IndexedDB&rsquo;sinde tutulur; GitHub JSON yedeği 1 MB sınırının altında hafif kalır.
              </div>
            </div>
            {mediaStats.available && mediaStats.count > 0 && !confirmClearMedia && (
              <button
                type="button"
                onClick={() => setConfirmClearMedia(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-50 shrink-0"
              >
                <Trash2 className="h-3 w-3" />
                <span>Önbelleği Temizle</span>
              </button>
            )}
          </div>
          {confirmClearMedia && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-300 bg-rose-50 p-2.5 text-[11px] text-rose-900">
              <span>Bu cihazdaki tüm yerel fotoğraf ve ses dosyaları silinecek. Emin misiniz?</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmClearMedia(false)}
                  className="rounded border border-slate-300 bg-white px-2 py-1 font-semibold text-slate-700"
                >
                  Vazgeç
                </button>
                <button
                  type="button"
                  onClick={handleClearIndexedDbMedia}
                  className="rounded bg-rose-600 px-2.5 py-1 font-bold text-white"
                >
                  Evet, Temizle
                </button>
              </div>
            </div>
          )}
        </div>

        {/* SHA-256 Erişim Şifresi & Oturum Güvenliği */}
        <div className="border-t border-slate-200 pt-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs text-slate-600 space-y-0.5">
              <div className="flex items-center gap-1.5 font-bold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>SHA-256 Erişim Kilidi</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    isCustomPass
                      ? "bg-emerald-100 text-emerald-900"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {isCustomPass ? "Özel Şifre" : "Varsayılan Şifre"}
                </span>
              </div>
              <div className="text-[11px] text-slate-500">
                Açık kaynak kodda düz metin şifre tutulmaz. Gerçek KVKK gizliliği için verileri <strong>Private Repo</strong> veya <strong>Secret Gist</strong> içinde saklayın.
              </div>
            </div>
            <button
              type="button"
              onClick={onLockApp}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-800 hover:bg-rose-100 shrink-0"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Kilitle</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowPassForm((v) => !v);
              setPassFeedback(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-800 hover:bg-slate-50"
          >
            <KeyRound className="h-3.5 w-3.5 text-[#246B73]" />
            <span>
              {showPassForm
                ? "Şifre Değiştirme Formunu Gizle"
                : "Bu Cihaz İçin Erişim Şifresini Değiştir"}
            </span>
          </button>

          {showPassForm && (
            <form
              onSubmit={handlePasswordChangeSubmit}
              className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5 text-xs"
            >
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Mevcut Şifre
                </label>
                <input
                  type="password"
                  required
                  value={currentPassInput}
                  onChange={(e) => setCurrentPassInput(e.target.value)}
                  placeholder="Mevcut erişim şifresi..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono text-slate-900"
                />
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Yeni Şifre (min. 6 karakter)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassInput}
                    onChange={(e) => setNewPassInput(e.target.value)}
                    placeholder="Yeni şifre..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Yeni Şifre (Tekrar)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassConfirmInput}
                    onChange={(e) => setNewPassConfirmInput(e.target.value)}
                    placeholder="Tekrar giriniz..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono text-slate-900"
                  />
                </div>
              </div>
              {passFeedback && (
                <div
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                    passFeedback.type === "ok"
                      ? "bg-emerald-50 border border-emerald-200 text-emerald-900"
                      : "bg-rose-50 border border-rose-200 text-rose-900"
                  }`}
                >
                  {passFeedback.text}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {isCustomPass ? (
                  <button
                    type="button"
                    onClick={handlePasswordReset}
                    className="text-[11px] font-semibold text-rose-700 hover:underline"
                  >
                    Varsayılan Şifreye Sıfırla
                  </button>
                ) : (
                  <span className="text-[10px] text-slate-500">
                    Değişiklik bu tarayıcıda SHA-256 özeti olarak saklanır.
                  </span>
                )}
                <button
                  type="submit"
                  className="rounded-lg bg-[#246B73] px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-95"
                >
                  Şifreyi Kaydet
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
