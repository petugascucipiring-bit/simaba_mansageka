import React, { useEffect, useState } from 'react';
import { BookOpen, Eye, EyeOff, Info, Lock, LogIn, Mail, School, User } from 'lucide-react';
import {
  isSupabaseConfigured,
  sendPasswordResetSupabase,
  signInWithGoogleSupabase,
  signInWithPasswordSupabase,
} from '../lib/supabase';
import { sbGetSettings } from '../lib/supabaseService';
import { type ColorMode, type DynamicPaletteId } from '../lib/theme';
import { AboutMeModal, PanduanModal } from './InfoModals';
import { ModeHeaderMenu } from './LayoutSwitcher';
import { DEFAULT_APP_SETTINGS, type AppSettingsRecord, type SessionContext } from '../types';

interface Props {
  onSuccess: (session: SessionContext) => void;
  colorMode: ColorMode;
  dynamicPalette: DynamicPaletteId;
  onChangeColorMode: (mode: ColorMode) => void;
  onChangeDynamicPalette: (palette: DynamicPaletteId) => void;
}

export const LoginView: React.FC<Props> = ({
  onSuccess,
  colorMode,
  dynamicPalette,
  onChangeColorMode,
  onChangeDynamicPalette,
}) => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [panduanOpen, setPanduanOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [appSettings, setAppSettings] = useState<AppSettingsRecord>(DEFAULT_APP_SETTINGS);

  useEffect(() => {
    const loadSettings = async () => {
      if (!isSupabaseConfigured) return;
      try {
        const sbSettings = await sbGetSettings();
        setAppSettings(sbSettings);
      } catch {
        // Sebelum login, RLS Supabase dapat membatasi pembacaan pengaturan; gunakan default
      }
    };
    void loadSettings();
  }, []);

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    if (!identifier.trim() || !password) {
      setError('Masukkan Email, Username, atau NIP beserta kata sandi Anda.');
      return;
    }
    setLoading(true);
    try {
      const session = await signInWithPasswordSupabase(identifier.trim(), password);
      onSuccess(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke Supabase.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    setError('');
    setInfoMsg('');
    if (!identifier.trim()) {
      setError('Masukkan alamat Email Anda terlebih dahulu pada kolom di atas untuk menerima tautan atur/reset kata sandi.');
      return;
    }
    setResetLoading(true);
    try {
      const sentEmail = await sendPasswordResetSupabase(identifier.trim());
      setInfoMsg(
        `Tautan atur/reset kata sandi telah dikirim ke ${sentEmail}. Silakan periksa kotak masuk atau folder spam Anda.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim tautan atur ulang kata sandi.');
    } finally {
      setResetLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setInfoMsg('');
    setGoogleLoading(true);
    try {
      const { bootstrapSupabaseSession } = await import('../lib/supabase');
      await signInWithGoogleSupabase();
      const session = await bootstrapSupabaseSession();
      onSuccess(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk menggunakan akun Google.');
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--app-bg)] flex flex-col">
      {/* Top Header */}
      <header className="bg-[var(--app-accent)] text-white px-4 sm:px-8 h-16 flex items-center justify-between gap-4 border-b border-[var(--app-accent-border)] shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center overflow-hidden shrink-0">
            {appSettings.url_logo_madrasah ? (
              <img
                src={appSettings.url_logo_madrasah}
                alt={appSettings.nama_madrasah}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain bg-white p-0.5"
              />
            ) : (
              <School className="w-5 h-5 text-white" />
            )}
          </div>
          <div className="min-w-0">
            <span className="font-bold tracking-tight text-base whitespace-nowrap block">
              {appSettings.nama_aplikasi}
            </span>
            <span className="text-[11px] text-blue-100 hidden sm:block truncate">
              {appSettings.nama_madrasah}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <ModeHeaderMenu
            colorMode={colorMode}
            dynamicPalette={dynamicPalette}
            onChangeColorMode={onChangeColorMode}
            onChangeDynamicPalette={onChangeDynamicPalette}
          />
          <button
            type="button"
            onClick={() => setPanduanOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded-lg whitespace-nowrap shrink-0 transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Panduan</span>
          </button>
          <button
            type="button"
            onClick={() => setAboutOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded-lg whitespace-nowrap shrink-0 transition-colors"
          >
            <Info className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">About Me</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Left Institutional Panel */}
        <div className="lg:w-1/2 bg-slate-900 dark:bg-slate-950 text-white p-8 lg:p-14 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800">
          <div>
            <p className="text-sm font-semibold text-blue-300">
              {appSettings.nama_madrasah} · Tahun Pelajaran {appSettings.tahun_pelajaran_aktif}
            </p>
            <h1 className="mt-3 text-3xl lg:text-4xl font-bold tracking-tight text-white leading-tight">
              {appSettings.nama_aplikasi}
            </h1>
            <p className="mt-2 text-lg font-medium text-blue-200">
              Sistem Informasi Manajemen Absensi, Bimbingan, dan Akademik {appSettings.nama_madrasah}
            </p>
            <p className="mt-4 text-slate-300 text-sm sm:text-base leading-relaxed max-w-xl">
              Platform terintegrasi bagi Administrator, Kepala Madrasah, Wali Kelas, Guru Mata Pelajaran, dan Guru Bimbingan Konseling untuk memantau kehadiran harian, daftar nilai, serta pembinaan karakter siswa secara berjenjang.
            </p>
          </div>

          <div className="mt-10 pt-8 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
            <div>
              <p className="font-semibold text-white">Pembinaan Berjenjang</p>
              <p className="mt-1 text-slate-400">Alur terstruktur dari Guru Mapel, Wali Kelas, Guru BK hingga Kepala Madrasah.</p>
            </div>
            <div>
              <p className="font-semibold text-white">Berita Acara Bimbingan</p>
              <p className="mt-1 text-slate-400">Unduh Berita Acara resmi di setiap tahap pembinaan untuk ditandatangani.</p>
            </div>
            <div>
              <p className="font-semibold text-white">Impor &amp; Ekspor Excel</p>
              <p className="mt-1 text-slate-400">Template tervalidasi dan laporan rekapitulasi akademik siap cetak (.xlsx).</p>
            </div>
          </div>
        </div>

        {/* Right Login Form Panel */}
        <div className="lg:w-1/2 flex items-center justify-center p-6 sm:p-12">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 shadow-sm">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Masuk ke Akun Anda</h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Gunakan Email terdaftar atau masuk langsung dengan Akun Google (Supabase).
              </p>
            </div>

            {error && (
              <div
                className="mt-5 p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-800 dark:text-red-200"
                role="alert"
              >
                {error}
              </div>
            )}

            {infoMsg && (
              <div
                className="mt-5 p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-sm text-emerald-800 dark:text-emerald-200"
                role="status"
              >
                {infoMsg}
              </div>
            )}

            <form onSubmit={handlePasswordLogin} className="mt-6 space-y-5">
              <div>
                <label htmlFor="identifier" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Email, Username, atau NIP
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="identifier"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Masukkan email terdaftar (mis. guru@madrasah.sch.id)"
                    className="w-full pl-10 pr-4 py-2.5 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 transition-colors"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="password" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                    Kata Sandi
                  </label>
                  <button
                    type="button"
                    onClick={handleResetPassword}
                    disabled={loading || googleLoading || resetLoading}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--app-accent-soft-text)] hover:underline disabled:opacity-50"
                  >
                    <Mail className="w-3 h-3" />
                    {resetLoading ? 'Mengirim...' : 'Atur / Lupa Kata Sandi?'}
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full pl-10 pr-11 py-2.5 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || googleLoading || resetLoading}
                className="w-full py-2.5 px-4 bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 min-h-[44px] whitespace-nowrap"
              >
                <LogIn className="w-4 h-4" />
                {loading ? 'Memeriksa Akun Supabase...' : 'Masuk ke Sistem'}
              </button>
            </form>

            <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading || googleLoading}
                className="w-full py-2.5 px-4 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2.5 min-h-[44px] whitespace-nowrap"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                {googleLoading ? 'Menghubungkan Akun Google...' : 'Masuk dengan Google (Supabase)'}
              </button>
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400 text-center">
                Tidak tersedia pendaftaran publik. Hubungi Admin madrasah jika akun Anda belum aktif.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-[var(--app-accent)] text-white px-4 sm:px-8 py-3.5 text-xs flex flex-col sm:flex-row items-center justify-between gap-2 border-t border-[var(--app-accent-border)] shrink-0">
        <span className="font-semibold">
          {appSettings.nama_aplikasi} — Sistem Informasi Manajemen Absensi, Bimbingan, dan Akademik {appSettings.nama_madrasah}
        </span>
        <span className="text-blue-100">{appSettings.nama_madrasah}</span>
      </footer>

      <PanduanModal open={panduanOpen} onClose={() => setPanduanOpen(false)} appSettings={appSettings} />
      <AboutMeModal open={aboutOpen} onClose={() => setAboutOpen(false)} appSettings={appSettings} />
    </div>
  );
};
