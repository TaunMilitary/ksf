import React from "react";
import {
  CheckCircle2,
  Copy,
  FileDown,
  FileSpreadsheet,
  Navigation,
  Share2,
  X,
} from "lucide-react";
import { InspectionRecord, PdfExportPeriod } from "../types";
import {
  COURT_BAILIFF_PRESETS,
  COURT_CLERK_PRESETS,
  COURT_JUDGE_PRESETS,
  FATSA_COURTHOUSE,
  getCaseTypeVisualMeta,
} from "../data/fatsaData";
import {
  formatAdaParselLabel,
  formatAddressLabel,
  formatAreaM2,
  formatDateTR,
} from "../services/geoService";

// ============================================================================
// 1. PDF EXPORT MODAL
// ============================================================================
interface PdfExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  pdfPeriod: PdfExportPeriod;
  onChangePeriod: (p: PdfExportPeriod) => void;
  pdfReferenceDate: string;
  onChangeReferenceDate: (d: string) => void;
  pdfPreviewData: {
    filtered: InspectionRecord[];
    title: string;
    subtitle: string;
  };
  isGeneratingPdf: boolean;
  onExport: () => void;
}

export const PdfExportModal: React.FC<PdfExportModalProps> = ({
  isOpen,
  onClose,
  pdfPeriod,
  onChangePeriod,
  pdfReferenceDate,
  onChangeReferenceDate,
  pdfPreviewData,
  isGeneratingPdf,
  onExport,
}) => {
  if (!isOpen) return null;

  const includedPhotoCount = pdfPreviewData.filtered.reduce((acc, rec) => {
    const count = (rec.photos || []).filter(
      (p) => p.includeInReport !== false && (p.dataUrl || p.mediaStorageKey)
    ).length;
    return acc + count;
  }, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-4 py-3 sm:px-6 sm:py-4 text-white">
          <div className="flex items-center gap-2">
            <FileDown className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="text-sm sm:text-base font-semibold">
                Keşif Programını PDF Olarak İndir
              </h2>
              <p className="text-[11px] text-slate-300">
                Fatsa, Çamaş ve Çatalpınar resmi keşif programı (Ada/Parsel &amp; Fotoğraf ekli)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
            aria-label="Kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1.5">
              1. Rapor Kapsamı
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "daily", label: "Günlük PDF", sub: "Tek gün" },
                  { id: "weekly", label: "Haftalık PDF", sub: "Hafta planı" },
                  { id: "monthly", label: "Aylık PDF", sub: "Tüm ay" },
                ] as { id: PdfExportPeriod; label: string; sub: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangePeriod(item.id)}
                  className={`rounded-lg border p-2 sm:p-2.5 text-left transition-all ${
                    pdfPeriod === item.id
                      ? "border-emerald-600 bg-emerald-50/60 ring-2 ring-emerald-500/20"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="text-xs font-bold text-slate-900">
                    {item.label}
                  </div>
                  <div className="text-[10px] text-slate-500">{item.sub}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1">
              2. Referans Tarih
            </label>
            <input
              type="date"
              value={pdfReferenceDate}
              onChange={(e) => onChangeReferenceDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm font-mono text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
            <div className="font-bold text-slate-900">
              {pdfPreviewData.title}
            </div>
            <div className="text-slate-600">{pdfPreviewData.subtitle}</div>
            <div className="font-mono text-emerald-700 font-semibold pt-1">
              Rapordaki dosya sayısı: {pdfPreviewData.filtered.length} Adet Keşif
              {includedPhotoCount > 0 && (
                <span className="ml-2 text-blue-700">
                  · Rapora dahil {includedPhotoCount} Fotoğraf Eki
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Vazgeç
          </button>
          <button
            type="button"
            disabled={isGeneratingPdf}
            onClick={onExport}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <FileDown className="h-4 w-4" />
            {isGeneratingPdf ? "Hazırlanıyor..." : "PDF İndir"}
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. SHARE ROUTE MODAL
// ============================================================================
interface ShareRouteData {
  formattedDate: string;
  suggestedDepartureTime: string;
  records: InspectionRecord[];
  totalKm: string | number;
  totalMin: string | number;
  shareText: string;
  googleMapsUrl: string;
}

interface ShareRouteModalProps {
  shareRouteDate: string | null;
  shareRouteData: ShareRouteData | null;
  copiedRouteFeedback: boolean;
  onCopyText: () => void;
  onClose: () => void;
}

export const ShareRouteModal: React.FC<ShareRouteModalProps> = ({
  shareRouteDate,
  shareRouteData,
  copiedRouteFeedback,
  onCopyText,
  onClose,
}) => {
  if (!shareRouteDate || !shareRouteData) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-3 sm:p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-4 py-3 sm:px-6 sm:py-4 text-white shrink-0">
          <div className="flex items-center gap-2.5">
            <Share2 className="h-5 w-5 text-emerald-400 shrink-0" />
            <div>
              <h2 className="text-sm sm:text-base font-bold">
                Günlük Keşif Güzergahı &amp; Durak Listesi Paylaşımı
              </h2>
              <p className="text-[11px] text-slate-300">
                {shareRouteData.formattedDate} · Çıkış Noktası, Sıralı Duraklar, Dosya Numaraları ve Varış Noktası
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
            aria-label="Kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-3">
            <div className="flex items-start gap-3">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-xs text-white font-bold">
                🏛️
              </div>
              <div className="text-xs">
                <div className="font-bold text-emerald-800 uppercase tracking-wide text-[10px]">
                  ÇIKIŞ NOKTASI (Tahmini Hareket: {shareRouteData.suggestedDepartureTime})
                </div>
                <div className="font-bold text-slate-900">
                  {FATSA_COURTHOUSE.name}
                </div>
                <div className="text-[11px] text-slate-500">
                  {FATSA_COURTHOUSE.address}
                </div>
              </div>
            </div>

            <div className="ml-3.5 border-l-2 border-dashed border-emerald-500 pl-5 space-y-2.5 py-1">
              {shareRouteData.records.map((rec, idx) => {
                const cMeta = getCaseTypeVisualMeta(rec.caseType);
                const adaParselStr = formatAdaParselLabel(rec);
                const addressStr = formatAddressLabel(rec);
                return (
                  <div
                    key={rec.id}
                    className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs shadow-2xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                          {idx + 1}. DURAK · {rec.time}
                        </span>
                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-emerald-950">
                          Dosya: {rec.esasNo}
                        </span>
                        <span
                          style={{
                            backgroundColor: cMeta.badgeBg,
                            color: cMeta.badgeText,
                          }}
                          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold"
                        >
                          <span>{cMeta.icon}</span>
                          <span>{rec.caseType}</span>
                        </span>
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-slate-700">
                        {rec.distanceKm} km (~{rec.durationMin} dk)
                      </span>
                    </div>

                    <div className="mt-1 font-bold text-slate-900">
                      Varış: [{rec.district}] {rec.neighborhood}
                      {adaParselStr && (
                        <span className="ml-1.5 font-mono text-amber-800">
                          ({adaParselStr}
                          {rec.yuzolcumuM2
                            ? ` · ${formatAreaM2(rec.yuzolcumuM2)} m²`
                            : ""}
                          )
                        </span>
                      )}
                      {addressStr && (
                        <span className="ml-1.5 text-teal-800">
                          (🏠 {addressStr})
                        </span>
                      )}
                    </div>

                    {rec.parcels && rec.parcels.length > 1 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {rec.parcels.map((p, pIdx) => (
                          <span
                            key={p.id || pIdx}
                            className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-950"
                          >
                            {pIdx + 1}){" "}
                            {p.neighborhood
                              ? `${p.neighborhood.replace(/\s+Mahallesi$/i, "")} `
                              : ""}
                            {p.adaNo}/{p.parselNo}
                            {p.bagimsizBolumNo
                              ? ` · B.Bölüm No: ${p.bagimsizBolumNo}`
                              : ""}
                          </span>
                        ))}
                      </div>
                    )}

                    {rec.experts && (
                      <div className="mt-0.5 text-[11px] text-slate-600">
                        <strong>Bilirkişi Heyeti:</strong> {rec.experts}
                      </div>
                    )}
                    {rec.createdBy && (
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        <strong>Keşfi Ekleyen:</strong> {rec.createdBy}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-start gap-3">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-xs text-white font-bold">
                🏁
              </div>
              <div className="text-xs">
                <div className="font-bold text-emerald-800 uppercase tracking-wide text-[10px]">
                  SON VARIŞ / DÖNÜŞ NOKTASI
                </div>
                <div className="font-bold text-slate-900">
                  {FATSA_COURTHOUSE.name} (Adliye Merkezine Dönüş)
                </div>
                <div className="font-mono text-[11px] text-slate-600 mt-0.5">
                  Toplam {shareRouteData.records.length} Keşif Dosyası · Gidiş-Dönüş ~{shareRouteData.totalKm} km (~{shareRouteData.totalMin} dk)
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Paylaşılacak Resmi Güzergah Özeti (WhatsApp / UYAP / SMS / E-Posta):
            </label>
            <textarea
              readOnly
              rows={8}
              value={shareRouteData.shareText}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-800 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-6 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onCopyText}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              <Copy className="h-3.5 w-3.5 text-emerald-400" />
              <span>
                {copiedRouteFeedback
                  ? "✓ Güzergah Metni Kopyalandı!"
                  : "Güzergah Metnini Kopyala"}
              </span>
            </button>

            <a
              href={`https://wa.me/?text=${encodeURIComponent(
                shareRouteData.shareText
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>WhatsApp&rsquo;ta Paylaş</span>
            </a>

            <a
              href={shareRouteData.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
            >
              <Navigation className="h-3.5 w-3.5 text-emerald-700" />
              <span>Google Haritalar&rsquo;da Çok Duraklı Aç</span>
            </a>

            {typeof navigator !== "undefined" && "share" in navigator && (
              <button
                type="button"
                onClick={() => {
                  navigator
                    .share({
                      title: `Fatsa Sulh Hukuk - ${shareRouteData.formattedDate} Keşif Güzergahı`,
                      text: shareRouteData.shareText,
                      url: shareRouteData.googleMapsUrl,
                    })
                    .catch(() => {});
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <span>Mobil Paylaş</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. COMPLETION STAFF MODAL
// ============================================================================
interface CompletionStaffModalProps {
  completingInspection: InspectionRecord | null;
  judgeInput: string;
  clerkInput: string;
  bailiffInput: string;
  noteInput: string;
  onChangeJudge: (v: string) => void;
  onChangeClerk: (v: string) => void;
  onChangeBailiff: (v: string) => void;
  onChangeNote: (v: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const CompletionStaffModal: React.FC<CompletionStaffModalProps> = ({
  completingInspection,
  judgeInput,
  clerkInput,
  bailiffInput,
  noteInput,
  onChangeJudge,
  onChangeClerk,
  onChangeBailiff,
  onChangeNote,
  onClose,
  onSubmit,
}) => {
  if (!completingInspection) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-3 sm:p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-5 py-3.5 text-white">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
            <div>
              <h2 className="text-sm sm:text-base font-bold">
                Keşif Yapıldı — Katılan Personel Bilgileri
              </h2>
              <p className="text-[11px] text-slate-300">
                {completingInspection.esasNo} · [{completingInspection.district}]{" "}
                {completingInspection.neighborhood} ({formatDateTR(completingInspection.date)}{" "}
                {completingInspection.time})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
            aria-label="Kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-5 space-y-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950">
            Keşfe katılan <strong>Hakim</strong>, <strong>Katip</strong> ve{" "}
            <strong>Mübaşir</strong> bilgisini aşağıdaki hazır seçeneklerden tıklayarak seçebilir veya kutucuklara elle manuel yazabilirsiniz. Bu bilgiler aylık Excel raporuna doğrudan aktarılır.
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-900">
                1. Keşfe Katılan Hakim *
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {COURT_JUDGE_PRESETS.map((judge) => {
                  const isSelected = judgeInput.trim() === judge;
                  return (
                    <button
                      key={judge}
                      type="button"
                      onClick={() => onChangeJudge(judge)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition-all ${
                        isSelected
                          ? "border-emerald-600 bg-emerald-600 text-white shadow-2xs"
                          : "border-slate-300 bg-white text-slate-800 hover:border-emerald-500"
                      }`}
                    >
                      {isSelected ? "✓ " : ""}
                      {judge}
                    </button>
                  );
                })}
              </div>
            </div>
            <input
              type="text"
              required
              value={judgeInput}
              onChange={(e) => onChangeJudge(e.target.value)}
              placeholder="Hakim adını seçin veya elle yazın..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-900">
                2. Keşfe Katılan Zabıt Katibi *
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {COURT_CLERK_PRESETS.map((clerk) => {
                  const isSelected = clerkInput.trim() === clerk;
                  return (
                    <button
                      key={clerk}
                      type="button"
                      onClick={() => onChangeClerk(clerk)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition-all ${
                        isSelected
                          ? "border-emerald-600 bg-emerald-600 text-white shadow-2xs"
                          : "border-slate-300 bg-white text-slate-800 hover:border-emerald-500"
                      }`}
                    >
                      {isSelected ? "✓ " : ""}
                      {clerk}
                    </button>
                  );
                })}
              </div>
            </div>
            <input
              type="text"
              required
              value={clerkInput}
              onChange={(e) => onChangeClerk(e.target.value)}
              placeholder="Katip adını seçin veya elle yazın..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-900">
                3. Keşfe Katılan Mübaşir *
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {COURT_BAILIFF_PRESETS.map((bailiff) => {
                  const isSelected = bailiffInput.trim() === bailiff;
                  return (
                    <button
                      key={bailiff}
                      type="button"
                      onClick={() => onChangeBailiff(bailiff)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition-all ${
                        isSelected
                          ? "border-emerald-600 bg-emerald-600 text-white shadow-2xs"
                          : "border-slate-300 bg-white text-slate-800 hover:border-emerald-500"
                      }`}
                    >
                      {isSelected ? "✓ " : ""}
                      {bailiff}
                    </button>
                  );
                })}
              </div>
            </div>
            <input
              type="text"
              required
              value={bailiffInput}
              onChange={(e) => onChangeBailiff(e.target.value)}
              placeholder="Mübaşir adını seçin veya elle yazın..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Keşif İcra Notu (İsteğe Bağlı)
            </label>
            <input
              type="text"
              value={noteInput}
              onChange={(e) => onChangeNote(e.target.value)}
              placeholder="Örn: Keşif icra edildi, bilirkişi raporu bekleniyor..."
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Keşif Yapıldı Olarak Kaydet</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ============================================================================
// 4. EXCEL EXPORT MODAL
// ============================================================================
interface ExcelExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  excelYearMonth: string;
  onChangeYearMonth: (ym: string) => void;
  excelOnlyCompleted: boolean;
  onChangeOnlyCompleted: (onlyCompleted: boolean) => void;
  availableYearMonths: string[];
  inspections: InspectionRecord[];
  excelPreviewRecords: InspectionRecord[];
  onEditStaff: (rec: InspectionRecord) => void;
  onExportExcel: () => void;
}

export const ExcelExportModal: React.FC<ExcelExportModalProps> = ({
  isOpen,
  onClose,
  excelYearMonth,
  onChangeYearMonth,
  excelOnlyCompleted,
  onChangeOnlyCompleted,
  availableYearMonths,
  inspections,
  excelPreviewRecords,
  onEditStaff,
  onExportExcel,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-3 sm:p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-5 py-3.5 text-white shrink-0">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="h-5 w-5 text-emerald-400 shrink-0" />
            <div>
              <h2 className="text-sm sm:text-base font-bold">
                Aylık Yapılan Keşifler Excel (.xls) Raporu
              </h2>
              <p className="text-[11px] text-slate-300">
                Dosya Numarası, Keşif Tarihi ve Keşfe Katılan Personellerin (Hakim, Katip, Mübaşir) İsim Listesi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
            aria-label="Kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-end rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="sm:col-span-5">
              <label className="block text-xs font-bold text-slate-800 mb-1">
                1. Rapor Ayı Seçiniz (Yıl / Ay)
              </label>
              <input
                type="month"
                value={excelYearMonth}
                onChange={(e) => onChangeYearMonth(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-mono font-bold text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-7">
              <label className="block text-xs font-bold text-slate-800 mb-1">
                2. Rapor Filtresi
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onChangeOnlyCompleted(true)}
                  className={`rounded-lg border px-3 py-2 text-xs font-bold transition-all ${
                    excelOnlyCompleted
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"
                  }`}
                >
                  ✓ Sadece Yapılan Keşifler
                </button>
                <button
                  type="button"
                  onClick={() => onChangeOnlyCompleted(false)}
                  className={`rounded-lg border px-3 py-2 text-xs font-bold transition-all ${
                    !excelOnlyCompleted
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"
                  }`}
                >
                  Aydaki Tüm Keşifler
                </button>
              </div>
            </div>

            {availableYearMonths.length > 0 && (
              <div className="sm:col-span-12 pt-1 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500">
                  Hızlı Ay Seçimi:
                </span>
                {availableYearMonths.slice(0, 8).map((ym) => {
                  const [y, m] = ym.split("-").map(Number);
                  const label = new Date(y, (m || 1) - 1, 1).toLocaleDateString(
                    "tr-TR",
                    { month: "long", year: "numeric" }
                  );
                  const completedInMonth = inspections.filter(
                    (r) => r.date.startsWith(ym) && r.status === "yapildi"
                  ).length;
                  const totalInMonth = inspections.filter(
                    (r) =>
                      r.date.startsWith(ym) && r.status !== "iptal_edildi"
                  ).length;
                  return (
                    <button
                      key={ym}
                      type="button"
                      onClick={() => onChangeYearMonth(ym)}
                      className={`rounded border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                        excelYearMonth === ym
                          ? "border-emerald-600 bg-emerald-100 text-emerald-950 font-bold"
                          : "border-slate-200 bg-white text-slate-700 hover:border-emerald-400"
                      }`}
                    >
                      {label} ({completedInMonth}/{totalInMonth} Yapıldı)
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-900">
                Excel Tablosu Önizlemesi ({excelPreviewRecords.length} Dosya)
              </div>
              <div className="text-[11px] text-slate-500">
                Personel bilgisini değiştirmek için satırdaki{" "}
                <strong>&ldquo;Heyet Düzenle&rdquo;</strong> butonuna tıklayabilirsiniz.
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-slate-900 text-white">
                    <th className="border-b border-slate-700 px-2.5 py-2 font-bold">
                      Sıra
                    </th>
                    <th className="border-b border-slate-700 px-3 py-2 font-bold">
                      Dosya Numarası
                    </th>
                    <th className="border-b border-slate-700 px-3 py-2 font-bold">
                      Keşif Tarihi
                    </th>
                    <th className="border-b border-slate-700 px-3 py-2 font-bold">
                      Keşfe Katılan Hakim
                    </th>
                    <th className="border-b border-slate-700 px-3 py-2 font-bold">
                      Keşfe Katılan Katip
                    </th>
                    <th className="border-b border-slate-700 px-3 py-2 font-bold">
                      Keşfe Katılan Mübaşir
                    </th>
                    <th className="border-b border-slate-700 px-3 py-2 font-bold text-right">
                      İşlem
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {excelPreviewRecords.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-8 text-center text-xs text-slate-500"
                      >
                        Seçilen ayda ({excelYearMonth}){" "}
                        {excelOnlyCompleted
                          ? '"Yapıldı" olarak işaretlenmiş keşif dosyası bulunamadı. Keşif kartlarındaki "Yapıldı" butonuna tıklayarak katılan personelleri kaydedebilirsiniz veya "Aydaki Tüm Keşifler" filtresine geçebilirsiniz.'
                          : "kayıtlı keşif dosyası bulunamadı."}
                      </td>
                    </tr>
                  ) : (
                    excelPreviewRecords.map((rec, idx) => (
                      <tr key={rec.id} className="hover:bg-slate-50">
                        <td className="px-2.5 py-2 font-mono font-bold text-slate-700">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2 font-mono font-bold text-slate-900">
                          {rec.esasNo}
                        </td>
                        <td className="px-3 py-2 font-mono text-slate-800">
                          {formatDateTR(rec.date)} · {rec.time}
                        </td>
                        <td className="px-3 py-2 font-semibold text-emerald-800">
                          {rec.judgeName || "-"}
                        </td>
                        <td className="px-3 py-2 font-semibold text-blue-900">
                          {rec.clerkName || "-"}
                        </td>
                        <td className="px-3 py-2 font-semibold text-amber-900">
                          {rec.bailiffName || "-"}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => onEditStaff(rec)}
                            className="rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-900 hover:bg-emerald-100 whitespace-nowrap"
                          >
                            Heyet Düzenle
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5 shrink-0">
          <div className="text-xs text-slate-600">
            Toplam <strong>{excelPreviewRecords.length}</strong> keşif kaydı Excel tablosuna aktarılacak.
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Kapat
            </button>
            <button
              type="button"
              onClick={onExportExcel}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>Excel (.xls) Olarak İndir</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
