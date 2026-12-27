import React from "react";
import { Eye, EyeOff, Globe, Lock, ShieldCheck } from "lucide-react";

interface LoginScreenProps {
  passwordInput: string;
  showPassword: boolean;
  rememberDeviceAuth: boolean;
  authError: string | null;
  onChangePassword: (value: string) => void;
  onToggleShowPassword: () => void;
  onChangeRemember: (checked: boolean) => void;
  onSubmit: (e: React.FormEvent) => void;
  onOpenPublishModal: () => void;
  publishModalNode?: React.ReactNode;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  passwordInput,
  showPassword,
  rememberDeviceAuth,
  authError,
  onChangePassword,
  onToggleShowPassword,
  onChangeRemember,
  onSubmit,
  onOpenPublishModal,
  publishModalNode,
}) => {
  return (
    <div className="min-h-screen flex flex-col justify-between bg-slate-900 text-slate-100 p-4 sm:p-6">
      <div className="flex-1 flex items-center justify-center">
        <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-800/90 shadow-2xl backdrop-blur-md">
          {/* Kurumsal Başlık Şeridi */}
          <div className="border-b border-slate-700 bg-slate-950/70 px-6 py-5 text-center space-y-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">
              T.C. FATSA ADLİYESİ · SULH HUKUK MAHKEMESİ
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight">
              Akıllı Keşif Planlama &amp; CBS Sistemi
            </h1>
            <p className="text-xs text-slate-400">
              Fatsa, Çamaş ve Çatalpınar İlçeleri Yargı Çevresi Güvenli Giriş Kapısı
            </p>
          </div>

          {/* Şifre Giriş Formu */}
          <form onSubmit={onSubmit} className="p-6 space-y-4">
            <div>
              <label
                htmlFor="court-password-input"
                className="block text-xs font-bold text-slate-200 mb-1.5"
              >
                Mahkeme Erişim Şifresi
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="court-password-input"
                  type={showPassword ? "text" : "password"}
                  autoFocus={!publishModalNode}
                  value={passwordInput}
                  onChange={(e) => onChangePassword(e.target.value)}
                  placeholder="Erişim şifresini giriniz..."
                  className="w-full rounded-xl border border-slate-600 bg-slate-900/90 pl-10 pr-10 py-2.5 text-sm font-mono text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/20"
                />
                <button
                  type="button"
                  onClick={onToggleShowPassword}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  title={showPassword ? "Şifreyi Gizle" : "Şifreyi Göster"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {authError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3.5 py-2.5 text-xs font-medium text-rose-200">
                {authError}
              </div>
            )}

            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300 select-none">
              <input
                type="checkbox"
                checked={rememberDeviceAuth}
                onChange={(e) => onChangeRemember(e.target.checked)}
                className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-emerald-500 focus:ring-emerald-500"
              />
              <span>Bu cihazda oturumu açık tut (Beni hatırla)</span>
            </label>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition-colors hover:bg-emerald-400"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Sisteme Güvenli Giriş Yap</span>
            </button>

            <button
              type="button"
              onClick={onOpenPublishModal}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-400/50 bg-indigo-600/90 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-indigo-500"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>Dosyaları GitHub &lsquo;ksf&rsquo; Hesabımda Yayınla</span>
            </button>

            <div className="border-t border-slate-700/80 pt-3 flex items-center justify-between text-[11px] text-slate-400">
              <span>Yetkili Birim: Fatsa Sulh Hukuk Kalemi</span>
              <span className="font-mono text-emerald-400">SHA-256 Kilit</span>
            </div>
          </form>
        </div>
      </div>

      <footer className="text-center text-xs text-slate-500 py-2">
        T.C. Fatsa Adliyesi (Fatsa · Çamaş · Çatalpınar) — Yetkisiz erişim güvenlik politikası gereği kısıtlanmıştır.
      </footer>

      {publishModalNode}
    </div>
  );
};
