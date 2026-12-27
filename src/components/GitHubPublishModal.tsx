import React from "react";
import {
  CheckCircle2,
  ExternalLink,
  GitBranch,
  Globe,
  KeyRound,
  Sparkles,
  X,
} from "lucide-react";
import { GitHubPublishResult } from "../services/githubPagesPublisher";

interface GitHubPublishModalProps {
  isOpen: boolean;
  onClose: () => void;
  publishToken: string;
  onChangePublishToken: (value: string) => void;
  publishRepoName: string;
  onChangePublishRepoName: (value: string) => void;
  isPublishingKsf: boolean;
  publishProgress: string | null;
  publishError: string | null;
  publishResult: GitHubPublishResult | null;
  onSubmit: (e?: React.FormEvent) => void;
}

export const GitHubPublishModal: React.FC<GitHubPublishModalProps> = ({
  isOpen,
  onClose,
  publishToken,
  onChangePublishToken,
  publishRepoName,
  onChangePublishRepoName,
  isPublishingKsf,
  publishProgress,
  publishError,
  publishResult,
  onSubmit,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-3 sm:p-4 backdrop-blur-xs">
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <Globe className="h-5 w-5 text-indigo-400 shrink-0" />
            <div>
              <h2 className="text-sm sm:text-base font-bold">
                Projeyi GitHub &lsquo;ksf&rsquo; Reposunda Yayınla (GitHub Pages)
              </h2>
              <p className="text-[11px] text-slate-300">
                Tüm güncel proje dosyalarını GitHub hesabınızdaki &lsquo;ksf&rsquo; deposuna yükler ve GitHub Pages&rsquo;i günceller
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
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs text-indigo-950 space-y-1.5">
            <div className="font-bold flex items-center gap-1.5">
              <GitBranch className="h-4 w-4 text-indigo-600 shrink-0" />
              <span>GitHub &lsquo;ksf&rsquo; Repo Güncellemesi &amp; Canlı Paket Aktarımı</span>
            </div>
            <p className="text-[11px] text-slate-700 leading-relaxed">
              <strong>{publishRepoName || "ksf"}</strong> deposu yalnızca ücretsiz{" "}
              <strong>GitHub Pages uygulama kodunu</strong> barındırmalıdır (public depo). Keşif veritabanınızı KVKK güvenliği için{" "}
              <strong>Bulut Senkronizasyon</strong> ekranında ayrı bir{" "}
              <strong>Private Repo</strong> veya <strong>Secret Gist</strong> üzerinde saklamanız önerilir.
            </p>
            <ul className="list-disc pl-4 text-[11px] text-slate-700 space-y-0.5">
              <li>
                <strong>Otomatik Paket Koruması:</strong> <code className="font-mono">base_tree</code> desteği sayesinde depoda bulunan mevcut dosyalarınız silinmez.
              </li>
              <li>
                <strong>Büyük Paket (Git Blobs API) Desteği:</strong> Derlenmiş{" "}
                <code className="font-mono">standalone-bundle.js</code> ve{" "}
                <code className="font-mono">standalone-bundle.css</code> eksiksiz yüklenir.
              </li>
            </ul>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-800 mb-1">
                1. GitHub Personal Access Token (repo / Contents izni) *
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="password"
                  autoFocus={!publishToken}
                  value={publishToken}
                  onChange={(e) => onChangePublishToken(e.target.value)}
                  placeholder="ghp_... veya github_pat_..."
                  className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-2 text-xs font-mono text-slate-900 focus:border-indigo-600 focus:outline-none"
                />
              </div>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <span>Fine-Grained PAT (Contents: R/W) önerilir.</span>
                <div className="flex items-center gap-2">
                  <a
                    href="https://github.com/settings/personal-access-tokens/new"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline"
                  >
                    <span>Fine-Grained Token</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <a
                    href="https://github.com/settings/tokens/new?description=Fatsa-Kesif-ksf-Pages&scopes=repo,gist,workflow"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:underline"
                  >
                    <span>Classic</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                2. Repo Adı *
              </label>
              <input
                type="text"
                value={publishRepoName}
                onChange={(e) => onChangePublishRepoName(e.target.value)}
                placeholder="ksf"
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:border-indigo-600 focus:bg-white focus:outline-none"
              />
              <div className="mt-1 text-[10px] text-slate-500">
                Varsayılan: <code className="font-mono font-bold">ksf</code>
              </div>
            </div>
          </div>

          {publishProgress && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs font-semibold text-indigo-900 flex items-center gap-2">
              <Sparkles className="h-4 w-4 animate-spin text-indigo-600 shrink-0" />
              <span>{publishProgress}</span>
            </div>
          )}

          {publishError && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-900">
              {publishError}
            </div>
          )}

          {publishResult && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 space-y-2 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-emerald-950 text-sm">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>
                  Proje &lsquo;{publishResult.owner}/{publishResult.repoName}&rsquo; Reposuna Yayınlandı!
                </span>
              </div>
              <div className="space-y-1 text-slate-700">
                <div>
                  🌐 <strong>Doğrudan Çalışan GitHub Pages Adresi:</strong>{" "}
                  <a
                    href={publishResult.pagesUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono font-bold text-indigo-700 underline hover:text-indigo-900 break-all"
                  >
                    {publishResult.pagesUrl}
                  </a>
                </div>
                <div>
                  📦 <strong>GitHub Kaynak Kodu Deposu:</strong>{" "}
                  <a
                    href={publishResult.repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-slate-900 underline break-all"
                  >
                    {publishResult.repoUrl}
                  </a>
                </div>
                <div className="text-[11px] text-slate-600 pt-1">
                  Not: GitHub Pages güncellemesinin canlı adrese yansıması 30-60 saniye sürebilir.
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Kapat
            </button>
            <button
              type="submit"
              disabled={isPublishingKsf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Globe className="h-4 w-4" />
              <span>
                {isPublishingKsf
                  ? "GitHub 'ksf' Reposuna Yayınlanıyor..."
                  : "Şimdi 'ksf' Reposunda Yayınla & Güncelle"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
