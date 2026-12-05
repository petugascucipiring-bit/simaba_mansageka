import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  ArrowUpRight,
  Award,
  Check,
  Edit2,
  Eye,
  EyeOff,
  FileSpreadsheet,
  GraduationCap,
  KeyRound,
  Plus,
  Save,
  School,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  UserCog,
  X,
} from 'lucide-react';
import type { DataClient } from '../lib/dataClient';
import { exportRowsToExcel } from '../lib/excel';
import { updateOwnPasswordSupabase } from '../lib/supabase';
import {
  DEFAULT_APP_SETTINGS,
  type AlumniRecord,
  type AppSettingsRecord,
  type KelasRecord,
  type SemesterType,
  type SiswaRecord,
  type UserRecord,
} from '../types';

function isSafeDisplayUrl(url: string): boolean {
  const t = url.trim();
  if (!t) return false;
  return t.startsWith('https://') || t.startsWith('http://') || t.startsWith('/');
}

function detectTingkat(namaKelas: string): 'X' | 'XI' | 'XII' | 'LAINNYA' {
  const normalized = namaKelas.trim().toUpperCase();
  if (/^XII(\b|[\s\-_/.])/.test(normalized) || normalized === 'XII' || /^12(\b|[\s\-_/.])/.test(normalized)) {
    return 'XII';
  }
  if (/^XI(\b|[\s\-_/.])/.test(normalized) || normalized === 'XI' || /^11(\b|[\s\-_/.])/.test(normalized)) {
    return 'XI';
  }
  if (/^X(\b|[\s\-_/.])/.test(normalized) || normalized === 'X' || /^10(\b|[\s\-_/.])/.test(normalized)) {
    return 'X';
  }
  return 'LAINNYA';
}

// ==================== 1. PROFIL ADMINISTRATOR ====================
export const AdminProfilPanel: React.FC<{
  client: DataClient;
  user: UserRecord;
  onUserUpdated: (updated: UserRecord) => void;
}> = ({ client, user, onUserUpdated }) => {
  const [namaLengkap, setNamaLengkap] = useState(user.nama_lengkap);
  const [nip, setNip] = useState(user.nip);
  const [username, setUsername] = useState(user.username);
  const [email, setEmail] = useState(user.email);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setNamaLengkap(user.nama_lengkap);
    setNip(user.nip);
    setUsername(user.username);
    setEmail(user.email);
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    if (!namaLengkap.trim() || !nip.trim() || !username.trim() || !email.trim()) {
      setProfileMsg({ type: 'err', text: 'Nama lengkap, NIP/Kode, username login, dan email wajib diisi.' });
      return;
    }
    setSavingProfile(true);
    try {
      const res = await client.updateProfile({
        nama_lengkap: namaLengkap.trim(),
        nip: nip.trim(),
        username: username.trim(),
        email: email.trim(),
      });
      onUserUpdated(res.user);
      setProfileMsg({ type: 'ok', text: 'Data diri dan username login Administrator berhasil diperbarui di Supabase.' });
    } catch (err) {
      setProfileMsg({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memperbarui profil.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);
    if (!newPassword || !confirmPassword) {
      setPasswordMsg({ type: 'err', text: 'Kata sandi baru dan konfirmasi wajib diisi.' });
      return;
    }
    if (newPassword.length < 6) {
      setPasswordMsg({ type: 'err', text: 'Kata sandi baru minimal 6 karakter.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg({ type: 'err', text: 'Konfirmasi kata sandi baru tidak cocok.' });
      return;
    }
    setSavingPassword(true);
    try {
      await updateOwnPasswordSupabase(newPassword, currentPassword || undefined);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMsg({ type: 'ok', text: 'Kata sandi akun Supabase berhasil diperbarui.' });
    } catch (err) {
      setPasswordMsg({ type: 'err', text: err instanceof Error ? err.message : 'Gagal mengubah kata sandi.' });
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Profil Administrator</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Perbarui data diri Administrator, username login, serta kata sandi akun pengelola sistem.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Identitas & Username Login */}
        <form onSubmit={handleSaveProfile} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200 dark:border-slate-800">
            <UserCog className="w-5 h-5 text-[var(--app-accent)]" />
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Data Diri &amp; Username Login</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Digunakan untuk identitas pengelola dan masuk ke sistem</p>
            </div>
          </div>

          {profileMsg && (
            <div
              className={`p-3 rounded-lg text-sm border ${
                profileMsg.type === 'ok'
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
                  : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900 text-red-800 dark:text-red-200'
              }`}
            >
              {profileMsg.text}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Nama Lengkap Administrator</label>
            <input
              type="text"
              value={namaLengkap}
              onChange={(e) => setNamaLengkap(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">NIP / Kode Pengelola</label>
              <input
                type="text"
                value={nip}
                onChange={(e) => setNip(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Username Login</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Email Pengelola</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-4 py-2 text-sm font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] disabled:opacity-50 rounded-lg flex items-center gap-2 whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              {savingProfile ? 'Menyimpan...' : 'Simpan Data Profil'}
            </button>
          </div>
        </form>

        {/* Kata Sandi Akun Pengelola Sistem */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200 dark:border-slate-800">
            <KeyRound className="w-5 h-5 text-[var(--app-accent)]" />
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Kata Sandi Akun Pengelola</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Jaga keamanan akun Administrator secara berkala</p>
            </div>
          </div>

          <form onSubmit={handleSavePassword} className="space-y-4">
            {passwordMsg && (
              <div
                className={`p-3 rounded-lg text-sm border ${
                  passwordMsg.type === 'ok'
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
                    : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900 text-red-800 dark:text-red-200'
                }`}
              >
                {passwordMsg.text}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Kata Sandi Saat Ini (Opsional)
              </label>
              <div className="relative">
                <input
                  type={showCurrent ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Kosongkan jika login via Google & baru membuat kata sandi"
                  className="w-full px-3 py-2 pr-10 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((p) => !p)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  aria-label="Tampilkan kata sandi saat ini"
                >
                  {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Kata Sandi Baru</label>
              <div className="relative">
                <input
                  type={showNew ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full px-3 py-2 pr-10 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((p) => !p)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  aria-label="Tampilkan kata sandi baru"
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Konfirmasi Kata Sandi Baru</label>
              <input
                type={showNew ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi kata sandi baru"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={savingPassword}
                className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 dark:hover:bg-slate-600 disabled:opacity-50 rounded-lg flex items-center gap-2 whitespace-nowrap"
              >
                <KeyRound className="w-4 h-4" />
                {savingPassword ? 'Memproses...' : 'Perbarui Kata Sandi'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

// ==================== 2. PENGATURAN APLIKASI ====================
export const AdminPengaturanPanel: React.FC<{
  client: DataClient;
  settings: AppSettingsRecord;
  onSettingsSaved: (next: AppSettingsRecord) => void;
}> = ({ client, settings, onSettingsSaved }) => {
  const [form, setForm] = useState<AppSettingsRecord>(settings);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [madrasahLogoErr, setMadrasahLogoErr] = useState(false);
  const [kemenagLogoErr, setKemenagLogoErr] = useState(false);

  useEffect(() => {
    setForm(settings);
    setMadrasahLogoErr(false);
    setKemenagLogoErr(false);
  }, [settings]);

  const setField = <K extends keyof AppSettingsRecord>(key: K, val: AppSettingsRecord[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (!form.nama_aplikasi.trim() || !form.nama_madrasah.trim() || !form.tahun_pelajaran_aktif.trim()) {
      setMsg({ type: 'err', text: 'Nama aplikasi, nama madrasah, dan tahun pelajaran aktif wajib diisi.' });
      return;
    }
    if (form.url_logo_madrasah.trim() && !isSafeDisplayUrl(form.url_logo_madrasah)) {
      setMsg({ type: 'err', text: 'URL Logo Madrasah harus diawali https://, http://, atau /.' });
      return;
    }
    if (form.url_logo_kemenag.trim() && !isSafeDisplayUrl(form.url_logo_kemenag)) {
      setMsg({ type: 'err', text: 'URL Logo Kemenag harus diawali https://, http://, atau /.' });
      return;
    }
    const kkm = Number(form.kkm_minimal);
    const hadir = Number(form.kehadiran_minimal_persen);
    if (Number.isNaN(kkm) || kkm < 0 || kkm > 100 || Number.isNaN(hadir) || hadir < 0 || hadir > 100) {
      setMsg({ type: 'err', text: 'Nilai KKM Minimal dan Kehadiran Minimal harus antara 0 sampai 100.' });
      return;
    }

    setSaving(true);
    try {
      const saved = await client.saveSettings({
        ...form,
        kkm_minimal: kkm,
        kehadiran_minimal_persen: hadir,
      });
      onSettingsSaved(saved);
      setMsg({ type: 'ok', text: 'Pengaturan aplikasi berhasil disimpan dan langsung diterapkan ke seluruh sistem.' });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Pengaturan Aplikasi</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Atur identitas sekolah/madrasah, logo kop surat, tahun pelajaran aktif, semester, serta parameter kelulusan KKM dan kehadiran.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setForm({ ...DEFAULT_APP_SETTINGS })}
            className="px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg whitespace-nowrap"
          >
            Muat Nilai Default
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] disabled:opacity-50 rounded-lg flex items-center gap-2 whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </div>
      </div>

      {msg && (
        <div
          className={`p-3.5 rounded-lg text-sm border ${
            msg.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900 text-red-800 dark:text-red-200'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* A. Identitas Madrasah */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
          <School className="w-5 h-5 text-[var(--app-accent)]" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Identitas Sekolah / Madrasah</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Nama Aplikasi</label>
            <input
              type="text"
              value={form.nama_aplikasi}
              onChange={(e) => setField('nama_aplikasi', e.target.value)}
              placeholder="SIMABA MANSAGEKA"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Nama Sekolah / Madrasah</label>
            <input
              type="text"
              value={form.nama_madrasah}
              onChange={(e) => setField('nama_madrasah', e.target.value)}
              placeholder="MAN 1 Gunungkidul"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">NPSN</label>
            <input
              type="text"
              value={form.npsn}
              onChange={(e) => setField('npsn', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">NSM</label>
            <input
              type="text"
              value={form.nsm}
              onChange={(e) => setField('nsm', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg font-mono"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Alamat Lengkap Madrasah</label>
            <input
              type="text"
              value={form.alamat_madrasah}
              onChange={(e) => setField('alamat_madrasah', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Kota / Kabupaten (Titimangsa Cetak)</label>
            <input
              type="text"
              value={form.kota_kabupaten}
              onChange={(e) => setField('kota_kabupaten', e.target.value)}
              placeholder="Gunungkidul"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Nomor Telepon</label>
            <input
              type="text"
              value={form.telepon}
              onChange={(e) => setField('telepon', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Email Madrasah</label>
            <input
              type="email"
              value={form.email_madrasah}
              onChange={(e) => setField('email_madrasah', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Website</label>
            <input
              type="text"
              value={form.website}
              onChange={(e) => setField('website', e.target.value)}
              placeholder="https://mansageka.sch.id"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Nama Kepala Madrasah</label>
            <input
              type="text"
              value={form.nama_kepala_madrasah}
              onChange={(e) => setField('nama_kepala_madrasah', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">NIP Kepala Madrasah</label>
            <input
              type="text"
              value={form.nip_kepala_madrasah}
              onChange={(e) => setField('nip_kepala_madrasah', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg font-mono"
            />
          </div>
        </div>
      </div>

      {/* B. URL Logo Madrasah & Logo Kemenag */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
          <ShieldCheck className="w-5 h-5 text-[var(--app-accent)]" />
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Logo Madrasah &amp; Logo Kementerian Agama</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Ditampilkan pada header aplikasi dan Kop Surat laporan Word/Cetak</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">URL Logo Madrasah</label>
              <input
                type="text"
                value={form.url_logo_madrasah}
                onChange={(e) => {
                  setMadrasahLogoErr(false);
                  setField('url_logo_madrasah', e.target.value);
                }}
                placeholder="https://.../logo-madrasah.png"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg font-mono text-xs"
              />
            </div>
            <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <div className="w-12 h-12 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
                {isSafeDisplayUrl(form.url_logo_madrasah) && !madrasahLogoErr ? (
                  <img
                    src={form.url_logo_madrasah.trim()}
                    alt="Pratinjau Logo Madrasah"
                    referrerPolicy="no-referrer"
                    onError={() => setMadrasahLogoErr(true)}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <School className="w-5 h-5 text-slate-400" />
                )}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400">
                <p className="font-medium text-slate-800 dark:text-slate-200">Pratinjau Logo Madrasah</p>
                <p>{form.url_logo_madrasah ? (madrasahLogoErr ? 'Gagal memuat gambar dari URL tersebut.' : 'Tautan gambar aktif.') : 'Kosongkan untuk menggunakan ikon default.'}</p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">URL Logo Kemenag</label>
              <input
                type="text"
                value={form.url_logo_kemenag}
                onChange={(e) => {
                  setKemenagLogoErr(false);
                  setField('url_logo_kemenag', e.target.value);
                }}
                placeholder="https://.../logo-kemenag.png"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg font-mono text-xs"
              />
            </div>
            <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <div className="w-12 h-12 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
                {isSafeDisplayUrl(form.url_logo_kemenag) && !kemenagLogoErr ? (
                  <img
                    src={form.url_logo_kemenag.trim()}
                    alt="Pratinjau Logo Kemenag"
                    referrerPolicy="no-referrer"
                    onError={() => setKemenagLogoErr(true)}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <Award className="w-5 h-5 text-slate-400" />
                )}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400">
                <p className="font-medium text-slate-800 dark:text-slate-200">Pratinjau Logo Kemenag</p>
                <p>{form.url_logo_kemenag ? (kemenagLogoErr ? 'Gagal memuat gambar dari URL tersebut.' : 'Tautan gambar aktif.') : 'Kosongkan bila tidak menampilkan logo eksternal.'}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* C. Tahun Pelajaran, Semester & Parameter Kelulusan */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
          <Settings className="w-5 h-5 text-[var(--app-accent)]" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Tahun Pelajaran Aktif, Semester &amp; Parameter Kelulusan</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Tahun Pelajaran Aktif</label>
            <input
              type="text"
              value={form.tahun_pelajaran_aktif}
              onChange={(e) => setField('tahun_pelajaran_aktif', e.target.value)}
              placeholder="2026/2027"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Semester Aktif</label>
            <select
              value={form.semester_aktif}
              onChange={(e) => setField('semester_aktif', e.target.value as SemesterType)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Parameter KKM Minimal (0–100)</label>
            <input
              type="number"
              min={0}
              max={100}
              step={0.5}
              value={form.kkm_minimal}
              onChange={(e) => setField('kkm_minimal', Number(e.target.value))}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Kehadiran Minimal (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              step={0.5}
              value={form.kehadiran_minimal_persen}
              onChange={(e) => setField('kehadiran_minimal_persen', Number(e.target.value))}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg font-mono tabular-nums"
            />
          </div>
        </div>
      </div>
    </form>
  );
};

// ==================== 3. KENAIKAN & PINDAH KELAS ====================
export const AdminKenaikanKelasPanel: React.FC<{ client: DataClient }> = ({ client }) => {
  const [mode, setMode] = useState<'kenaikan' | 'pindah'>('kenaikan');
  const [kelasList, setKelasList] = useState<KelasRecord[]>([]);
  const [siswaList, setSiswaList] = useState<SiswaRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [sourceKelasId, setSourceKelasId] = useState('');
  const [targetKelasId, setTargetKelasId] = useState('');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [k, s] = await Promise.all([client.listKelas(), client.listSiswa()]);
      setKelasList(k);
      setSiswaList(s);
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memuat data kelas dan siswa.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const sourceOptions = useMemo(() => {
    if (mode === 'pindah') return kelasList;
    const xAndXi = kelasList.filter((k) => {
      const t = detectTingkat(k.nama_kelas);
      return t === 'X' || t === 'XI';
    });
    return xAndXi.length > 0 ? xAndXi : kelasList;
  }, [kelasList, mode]);

  useEffect(() => {
    if (sourceOptions.length > 0 && !sourceOptions.some((k) => k.id === sourceKelasId)) {
      setSourceKelasId(sourceOptions[0].id);
    }
  }, [sourceOptions, sourceKelasId]);

  const sourceKelas = useMemo(() => kelasList.find((k) => k.id === sourceKelasId) || null, [kelasList, sourceKelasId]);

  const targetOptions = useMemo(() => {
    const others = kelasList.filter((k) => k.id !== sourceKelasId);
    if (mode === 'pindah' || !sourceKelas) return others;
    const srcLevel = detectTingkat(sourceKelas.nama_kelas);
    if (srcLevel === 'X') {
      const xi = others.filter((k) => detectTingkat(k.nama_kelas) === 'XI');
      return xi.length > 0 ? xi : others;
    }
    if (srcLevel === 'XI') {
      const xii = others.filter((k) => detectTingkat(k.nama_kelas) === 'XII');
      return xii.length > 0 ? xii : others;
    }
    return others;
  }, [kelasList, sourceKelasId, sourceKelas, mode]);

  useEffect(() => {
    if (targetOptions.length > 0 && !targetOptions.some((k) => k.id === targetKelasId)) {
      setTargetKelasId(targetOptions[0].id);
    } else if (targetOptions.length === 0) {
      setTargetKelasId('');
    }
  }, [targetOptions, targetKelasId]);

  const siswaInSource = useMemo(() => {
    const q = search.trim().toLowerCase();
    return siswaList.filter(
      (s) =>
        s.kelas_id === sourceKelasId &&
        (!q || s.nama_siswa.toLowerCase().includes(q) || s.nisn.toLowerCase().includes(q))
    );
  }, [siswaList, sourceKelasId, search]);

  useEffect(() => {
    setSelectedIds(new Set());
    setConfirmOpen(false);
  }, [sourceKelasId, mode]);

  const toggleId = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (siswaInSource.length > 0 && siswaInSource.every((s) => selectedIds.has(s.id))) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(siswaInSource.map((s) => s.id)));
    }
  };

  const executeMove = async () => {
    if (selectedIds.size === 0 || !targetKelasId) return;
    setProcessing(true);
    setMsg(null);
    try {
      const res = await client.moveSiswaKelas(Array.from(selectedIds), targetKelasId);
      const targetName = kelasList.find((k) => k.id === targetKelasId)?.nama_kelas || '';
      setMsg({
        type: 'ok',
        text: `${res.moved} siswa berhasil ${mode === 'kenaikan' ? 'dinaikkan' : 'dipindahkan'} ke kelas ${targetName}.`,
      });
      setSelectedIds(new Set());
      setConfirmOpen(false);
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memindahkan siswa.' });
    } finally {
      setProcessing(false);
    }
  };

  const targetKelas = kelasList.find((k) => k.id === targetKelasId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Kenaikan &amp; Pindah Kelas Siswa</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Proses kenaikan kelas untuk siswa kelas X ke kelas XI dan kelas XI ke kelas XII, atau pindah kelas antar rombongan belajar.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 self-start">
          <button
            type="button"
            onClick={() => setMode('kenaikan')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md flex items-center gap-1.5 whitespace-nowrap ${
              mode === 'kenaikan'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <ArrowUpRight className="w-4 h-4" />
            Kenaikan Kelas (X→XI, XI→XII)
          </button>
          <button
            type="button"
            onClick={() => setMode('pindah')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md flex items-center gap-1.5 whitespace-nowrap ${
              mode === 'pindah'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <ArrowRightLeft className="w-4 h-4" />
            Pindah Kelas
          </button>
        </div>
      </div>

      {msg && (
        <div
          className={`p-3.5 rounded-lg text-sm border ${
            msg.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900 text-red-800 dark:text-red-200'
          }`}
        >
          {msg.text}
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              {mode === 'kenaikan' ? 'Kelas Asal (Kelas X atau XI)' : 'Kelas Asal'}
            </label>
            <select
              value={sourceKelasId}
              onChange={(e) => setSourceKelasId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              {sourceOptions.length === 0 && <option value="">Belum ada data kelas</option>}
              {sourceOptions.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama_kelas} ({k.tahun_ajaran})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              {mode === 'kenaikan' ? 'Kelas Tujuan Kenaikan' : 'Kelas Tujuan Pindah'}
            </label>
            <select
              value={targetKelasId}
              onChange={(e) => setTargetKelasId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              {targetOptions.length === 0 && <option value="">Belum ada kelas tujuan yang tersedia</option>}
              {targetOptions.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama_kelas} ({k.tahun_ajaran})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Cari Siswa di Kelas Asal</label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama atau NISN..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>
        </div>

        {mode === 'kenaikan' && targetOptions.length === 0 && sourceKelas && (
          <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300">
            Pastikan rombongan belajar tujuan (misal kelas XI atau XII) sudah dibuat pada menu <strong>Data Kelas</strong> agar proses kenaikan kelas dapat dilanjutkan.
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="text-sm text-slate-600 dark:text-slate-400">
            Terpilih: <span className="font-bold text-slate-900 dark:text-slate-100 tabular-nums">{selectedIds.size}</span> dari{' '}
            <span className="font-semibold tabular-nums">{siswaInSource.length}</span> siswa ditampilkan
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleAll}
              disabled={siswaInSource.length === 0}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg whitespace-nowrap"
            >
              {siswaInSource.length > 0 && siswaInSource.every((s) => selectedIds.has(s.id))
                ? 'Batal Pilih Semua'
                : 'Pilih Semua'}
            </button>
            <button
              type="button"
              disabled={selectedIds.size === 0 || !targetKelasId || processing}
              onClick={() => setConfirmOpen(true)}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] disabled:opacity-50 rounded-lg whitespace-nowrap"
            >
              {mode === 'kenaikan' ? 'Proses Kenaikan Kelas' : 'Pindahkan Siswa Terpilih'}
            </button>
          </div>
        </div>

        {confirmOpen && targetKelas && (
          <div className="p-4 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-blue-950 dark:text-blue-200">
              Konfirmasi: pindahkan <strong>{selectedIds.size} siswa</strong> dari kelas{' '}
              <strong>{sourceKelas?.nama_kelas}</strong> ke kelas <strong>{targetKelas.nama_kelas}</strong>?
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={processing}
                onClick={executeMove}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] rounded-lg flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                {processing ? 'Memproses...' : 'Ya, Lanjutkan'}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4 w-12">
                  <input
                    type="checkbox"
                    checked={siswaInSource.length > 0 && siswaInSource.every((s) => selectedIds.has(s.id))}
                    onChange={toggleAll}
                    aria-label="Pilih semua siswa"
                    className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-[var(--app-accent)]"
                  />
                </th>
                <th className="py-3 px-4 font-medium">NISN</th>
                <th className="py-3 px-4 font-medium">Nama Siswa</th>
                <th className="py-3 px-4 font-medium">L/P</th>
                <th className="py-3 px-4 font-medium">Kelas Saat Ini</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Memuat daftar siswa...
                  </td>
                </tr>
              ) : siswaInSource.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Tidak ada siswa pada kelas ini.
                  </td>
                </tr>
              ) : (
                siswaInSource.map((s) => {
                  const checked = selectedIds.has(s.id);
                  return (
                    <tr
                      key={s.id}
                      onClick={() => toggleId(s.id)}
                      className={`cursor-pointer transition-colors ${
                        checked
                          ? 'bg-blue-50/60 dark:bg-blue-950/35'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleId(s.id)}
                          aria-label={`Pilih ${s.nama_siswa}`}
                          className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-[var(--app-accent)]"
                        />
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">{s.nisn}</td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{s.nama_siswa}</td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{s.jenis_kelamin}</td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{s.nama_kelas || sourceKelas?.nama_kelas || '-'}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ==================== 4. KELULUSAN KELAS XII & DAFTAR ALUMNI ====================
export const AdminAlumniPanel: React.FC<{
  client: DataClient;
  settings: AppSettingsRecord;
}> = ({ client, settings }) => {
  const [tab, setTab] = useState<'kelulusan' | 'daftar'>('kelulusan');
  const [kelasList, setKelasList] = useState<KelasRecord[]>([]);
  const [siswaList, setSiswaList] = useState<SiswaRecord[]>([]);
  const [alumniList, setAlumniList] = useState<AlumniRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Graduation tab state
  const [showAllClasses, setShowAllClasses] = useState(false);
  const [selectedKelasId, setSelectedKelasId] = useState('');
  const [searchSiswa, setSearchSiswa] = useState('');
  const [selectedSiswaIds, setSelectedSiswaIds] = useState<Set<string>>(new Set());
  const [tahunLulus, setTahunLulus] = useState(() => {
    const parts = settings.tahun_pelajaran_aktif.split('/');
    return parts[1] || String(new Date().getFullYear());
  });
  const [tanggalLulus, setTanggalLulus] = useState(() => new Date().toISOString().slice(0, 10));
  const [catatanLulus, setCatatanLulus] = useState('');
  const [confirmGraduate, setConfirmGraduate] = useState(false);
  const [graduating, setGraduating] = useState(false);

  // Alumni directory tab state
  const [searchAlumni, setSearchAlumni] = useState('');
  const [filterTahun, setFilterTahun] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingAlumniId, setEditingAlumniId] = useState<string | null>(null);
  const [almNisn, setAlmNisn] = useState('');
  const [almNama, setAlmNama] = useState('');
  const [almJk, setAlmJk] = useState<'L' | 'P'>('L');
  const [almKelas, setAlmKelas] = useState('XII IPA 1');
  const [almTahun, setAlmTahun] = useState(String(new Date().getFullYear()));
  const [almTanggal, setAlmTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [almIjazah, setAlmIjazah] = useState('');
  const [almCatatan, setAlmCatatan] = useState('');
  const [savingAlumni, setSavingAlumni] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [k, s, a] = await Promise.all([client.listKelas(), client.listSiswa(), client.listAlumni()]);
      setKelasList(k);
      setSiswaList(s);
      setAlumniList(a);
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memuat data kelulusan dan alumni.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const kelasXiiList = useMemo(() => {
    const xii = kelasList.filter((k) => detectTingkat(k.nama_kelas) === 'XII');
    return showAllClasses || xii.length === 0 ? kelasList : xii;
  }, [kelasList, showAllClasses]);

  useEffect(() => {
    if (kelasXiiList.length > 0 && !kelasXiiList.some((k) => k.id === selectedKelasId)) {
      setSelectedKelasId(kelasXiiList[0].id);
    }
  }, [kelasXiiList, selectedKelasId]);

  const siswaCandidates = useMemo(() => {
    const q = searchSiswa.trim().toLowerCase();
    return siswaList.filter(
      (s) =>
        s.kelas_id === selectedKelasId &&
        (!q || s.nama_siswa.toLowerCase().includes(q) || s.nisn.toLowerCase().includes(q))
    );
  }, [siswaList, selectedKelasId, searchSiswa]);

  useEffect(() => {
    setSelectedSiswaIds(new Set());
    setConfirmGraduate(false);
  }, [selectedKelasId]);

  const toggleSiswa = (id: string) => {
    setSelectedSiswaIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllSiswa = () => {
    if (siswaCandidates.length > 0 && siswaCandidates.every((s) => selectedSiswaIds.has(s.id))) {
      setSelectedSiswaIds(new Set());
    } else {
      setSelectedSiswaIds(new Set(siswaCandidates.map((s) => s.id)));
    }
  };

  const handleGraduate = async () => {
    if (selectedSiswaIds.size === 0 || !tahunLulus.trim() || !tanggalLulus) return;
    setGraduating(true);
    setMsg(null);
    try {
      const res = await client.graduateSiswa({
        siswa_ids: Array.from(selectedSiswaIds),
        tahun_lulus: tahunLulus.trim(),
        tanggal_lulus: tanggalLulus,
        catatan: catatanLulus.trim(),
      });
      setMsg({
        type: 'ok',
        text: `${res.graduated} siswa kelas XII berhasil diluluskan dan dipindahkan ke Daftar Alumni.`,
      });
      setSelectedSiswaIds(new Set());
      setConfirmGraduate(false);
      await loadAll();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memproses kelulusan.' });
    } finally {
      setGraduating(false);
    }
  };

  const tahunOptions = useMemo(() => {
    return Array.from(new Set(alumniList.map((a) => a.tahun_lulus))).sort((a, b) => b.localeCompare(a));
  }, [alumniList]);

  const filteredAlumni = useMemo(() => {
    const q = searchAlumni.trim().toLowerCase();
    return alumniList.filter(
      (a) =>
        (!filterTahun || a.tahun_lulus === filterTahun) &&
        (!q ||
          a.nama_siswa.toLowerCase().includes(q) ||
          a.nisn.toLowerCase().includes(q) ||
          a.kelas_terakhir.toLowerCase().includes(q) ||
          a.nomor_ijazah.toLowerCase().includes(q))
    );
  }, [alumniList, filterTahun, searchAlumni]);

  const openAddAlumni = () => {
    setEditingAlumniId(null);
    setAlmNisn('');
    setAlmNama('');
    setAlmJk('L');
    setAlmKelas('XII IPA 1');
    setAlmTahun(tahunLulus || String(new Date().getFullYear()));
    setAlmTanggal(tanggalLulus || new Date().toISOString().slice(0, 10));
    setAlmIjazah('');
    setAlmCatatan('');
    setFormOpen(true);
  };

  const openEditAlumni = (a: AlumniRecord) => {
    setEditingAlumniId(a.id);
    setAlmNisn(a.nisn);
    setAlmNama(a.nama_siswa);
    setAlmJk(a.jenis_kelamin);
    setAlmKelas(a.kelas_terakhir);
    setAlmTahun(a.tahun_lulus);
    setAlmTanggal(a.tanggal_lulus);
    setAlmIjazah(a.nomor_ijazah);
    setAlmCatatan(a.catatan);
    setFormOpen(true);
  };

  const handleSaveAlumni = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (!almNisn.trim() || !almNama.trim() || !almKelas.trim() || !almTahun.trim() || !almTanggal) {
      setMsg({ type: 'err', text: 'NISN, nama alumni, kelas terakhir, tahun lulus, dan tanggal lulus wajib diisi.' });
      return;
    }
    setSavingAlumni(true);
    try {
      await client.saveAlumni({
        id: editingAlumniId || undefined,
        nisn: almNisn.trim(),
        nama_siswa: almNama.trim(),
        jenis_kelamin: almJk,
        kelas_terakhir: almKelas.trim(),
        tahun_lulus: almTahun.trim(),
        tanggal_lulus: almTanggal,
        nomor_ijazah: almIjazah.trim(),
        catatan: almCatatan.trim(),
      });
      setFormOpen(false);
      setMsg({ type: 'ok', text: editingAlumniId ? 'Data alumni berhasil diperbarui.' : 'Data alumni berhasil ditambahkan.' });
      await loadAll();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan data alumni.' });
    } finally {
      setSavingAlumni(false);
    }
  };

  const handleDeleteAlumni = async (a: AlumniRecord) => {
    setMsg(null);
    try {
      await client.deleteAlumni(a.id);
      setMsg({ type: 'ok', text: `Data alumni ${a.nama_siswa} berhasil dihapus.` });
      await loadAll();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menghapus data alumni.' });
    }
  };

  const handleExportAlumni = () => {
    const rows = filteredAlumni.map((a, i) => ({
      No: i + 1,
      NISN: a.nisn,
      'Nama Alumni': a.nama_siswa,
      'L/P': a.jenis_kelamin,
      'Kelas Terakhir': a.kelas_terakhir,
      'Tahun Lulus': a.tahun_lulus,
      'Tanggal Kelulusan': a.tanggal_lulus,
      'Nomor Ijazah': a.nomor_ijazah || '-',
      Catatan: a.catatan || '-',
    }));
    exportRowsToExcel(`Daftar_Alumni_${filterTahun || 'Semua'}.xlsx`, 'Daftar Alumni', rows);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Kelulusan Kelas XII &amp; Daftar Alumni</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Pindahkan siswa kelas XII yang telah lulus ke arsip Daftar Alumni serta kelola direktori alumni madrasah.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 self-start">
          <button
            type="button"
            onClick={() => setTab('kelulusan')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'kelulusan'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            Proses Kelulusan Kelas XII
          </button>
          <button
            type="button"
            onClick={() => setTab('daftar')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'daftar'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Award className="w-4 h-4" />
            Daftar Alumni ({alumniList.length})
          </button>
        </div>
      </div>

      {msg && (
        <div
          className={`p-3.5 rounded-lg text-sm border ${
            msg.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900 text-red-800 dark:text-red-200'
          }`}
        >
          {msg.text}
        </div>
      )}

      {tab === 'kelulusan' ? (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Pilih Kelas XII</label>
                  <button
                    type="button"
                    onClick={() => setShowAllClasses((p) => !p)}
                    className="text-[11px] font-medium text-[var(--app-accent)] hover:underline"
                  >
                    {showAllClasses ? 'Hanya Kelas XII' : 'Tampilkan Semua Kelas'}
                  </button>
                </div>
                <select
                  value={selectedKelasId}
                  onChange={(e) => setSelectedKelasId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  {kelasXiiList.length === 0 && <option value="">Belum ada kelas XII</option>}
                  {kelasXiiList.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama_kelas} ({k.tahun_ajaran})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Tahun Lulus</label>
                <input
                  type="text"
                  value={tahunLulus}
                  onChange={(e) => setTahunLulus(e.target.value)}
                  placeholder="2027"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Tanggal Kelulusan</label>
                <input
                  type="date"
                  value={tanggalLulus}
                  onChange={(e) => setTanggalLulus(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Catatan (Opsional)</label>
                <input
                  type="text"
                  value={catatanLulus}
                  onChange={(e) => setCatatanLulus(e.target.value)}
                  placeholder="Contoh: SK Kelulusan Tahun 2027"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchSiswa}
                  onChange={(e) => setSearchSiswa(e.target.value)}
                  placeholder="Cari nama atau NISN..."
                  className="w-full pl-9 pr-3 py-1.5 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-600 dark:text-slate-400 mr-1">
                  Terpilih: <strong className="text-slate-900 dark:text-slate-100 tabular-nums">{selectedSiswaIds.size}</strong> siswa
                </span>
                <button
                  type="button"
                  onClick={toggleAllSiswa}
                  disabled={siswaCandidates.length === 0}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg whitespace-nowrap"
                >
                  {siswaCandidates.length > 0 && siswaCandidates.every((s) => selectedSiswaIds.has(s.id))
                    ? 'Batal Pilih Semua'
                    : 'Pilih Semua'}
                </button>
                <button
                  type="button"
                  disabled={selectedSiswaIds.size === 0 || graduating}
                  onClick={() => setConfirmGraduate(true)}
                  className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg whitespace-nowrap"
                >
                  Luluskan &amp; Pindahkan ke Alumni
                </button>
              </div>
            </div>

            {confirmGraduate && (
              <div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-sm text-amber-950 dark:text-amber-200">
                  Konfirmasi: <strong>{selectedSiswaIds.size} siswa</strong> akan dicatat sebagai <strong>Alumni Lulus {tahunLulus}</strong> dan dikeluarkan dari rombel kelas aktif. Lanjutkan?
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmGraduate(false)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={graduating}
                    onClick={handleGraduate}
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {graduating ? 'Memproses...' : 'Ya, Luluskan Sekarang'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-4 w-12">
                      <input
                        type="checkbox"
                        checked={siswaCandidates.length > 0 && siswaCandidates.every((s) => selectedSiswaIds.has(s.id))}
                        onChange={toggleAllSiswa}
                        aria-label="Pilih semua siswa kelas XII"
                        className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-emerald-700"
                      />
                    </th>
                    <th className="py-3 px-4 font-medium">NISN</th>
                    <th className="py-3 px-4 font-medium">Nama Siswa</th>
                    <th className="py-3 px-4 font-medium">L/P</th>
                    <th className="py-3 px-4 font-medium">Kelas Saat Ini</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                        Memuat data siswa...
                      </td>
                    </tr>
                  ) : siswaCandidates.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                        Tidak ada siswa aktif pada kelas terpilih. (Jika belum membuat kelas XII, tambahkan di menu Data Kelas.)
                      </td>
                    </tr>
                  ) : (
                    siswaCandidates.map((s) => {
                      const checked = selectedSiswaIds.has(s.id);
                      return (
                        <tr
                          key={s.id}
                          onClick={() => toggleSiswa(s.id)}
                          className={`cursor-pointer transition-colors ${
                            checked
                              ? 'bg-emerald-50/60 dark:bg-emerald-950/35'
                              : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSiswa(s.id)}
                              aria-label={`Pilih ${s.nama_siswa}`}
                              className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-emerald-700"
                            />
                          </td>
                          <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">{s.nisn}</td>
                          <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{s.nama_siswa}</td>
                          <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{s.jenis_kelamin}</td>
                          <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{s.nama_kelas || '-'}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchAlumni}
                  onChange={(e) => setSearchAlumni(e.target.value)}
                  placeholder="Cari nama, NISN, atau ijazah..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <select
                value={filterTahun}
                onChange={(e) => setFilterTahun(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="">Semua Tahun Lulus</option>
                {tahunOptions.map((t) => (
                  <option key={t} value={t}>
                    Angkatan {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={filteredAlumni.length === 0}
                onClick={handleExportAlumni}
                className="px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Ekspor Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={openAddAlumni}
                className="px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] rounded-lg flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Tambah Alumni
              </button>
            </div>
          </div>

          {formOpen && (
            <form onSubmit={handleSaveAlumni} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {editingAlumniId ? 'Edit Data Alumni' : 'Tambah Data Alumni Manual'}
                </h3>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">NISN</label>
                  <input
                    type="text"
                    value={almNisn}
                    onChange={(e) => setAlmNisn(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Nama Alumni</label>
                  <input
                    type="text"
                    value={almNama}
                    onChange={(e) => setAlmNama(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Jenis Kelamin</label>
                  <select
                    value={almJk}
                    onChange={(e) => setAlmJk(e.target.value as 'L' | 'P')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="L">Laki-laki (L)</option>
                    <option value="P">Perempuan (P)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Kelas Terakhir</label>
                  <input
                    type="text"
                    value={almKelas}
                    onChange={(e) => setAlmKelas(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Tahun Lulus</label>
                  <input
                    type="text"
                    value={almTahun}
                    onChange={(e) => setAlmTahun(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Tanggal Lulus</label>
                  <input
                    type="date"
                    value={almTanggal}
                    onChange={(e) => setAlmTanggal(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Nomor Ijazah (Opsional)</label>
                  <input
                    type="text"
                    value={almIjazah}
                    onChange={(e) => setAlmIjazah(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg font-mono"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-4">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Catatan (Opsional)</label>
                  <input
                    type="text"
                    value={almCatatan}
                    onChange={(e) => setAlmCatatan(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingAlumni}
                  className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] disabled:opacity-50 rounded-lg"
                >
                  {savingAlumni ? 'Menyimpan...' : 'Simpan Alumni'}
                </button>
              </div>
            </form>
          )}

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-4 font-medium">NISN</th>
                    <th className="py-3 px-4 font-medium">Nama Alumni</th>
                    <th className="py-3 px-4 font-medium">L/P</th>
                    <th className="py-3 px-4 font-medium">Kelas Terakhir</th>
                    <th className="py-3 px-4 font-medium">Tahun Lulus</th>
                    <th className="py-3 px-4 font-medium">Tanggal Lulus</th>
                    <th className="py-3 px-4 font-medium">No. Ijazah</th>
                    <th className="py-3 px-4 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500 dark:text-slate-400">
                        Memuat daftar alumni...
                      </td>
                    </tr>
                  ) : filteredAlumni.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500 dark:text-slate-400">
                        Belum ada data alumni tercatat.
                      </td>
                    </tr>
                  ) : (
                    filteredAlumni.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                        <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">{a.nisn}</td>
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                          <div>{a.nama_siswa}</div>
                          {a.catatan && <div className="text-xs text-slate-500 dark:text-slate-400">{a.catatan}</div>}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{a.jenis_kelamin}</td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{a.kelas_terakhir}</td>
                        <td className="py-3 px-4 font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">{a.tahun_lulus}</td>
                        <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">{a.tanggal_lulus}</td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-700 dark:text-slate-300">{a.nomor_ijazah || '-'}</td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditAlumni(a)}
                            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-[var(--app-accent)] rounded-md"
                            aria-label={`Edit ${a.nama_siswa}`}
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteAlumni(a)}
                            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-md ml-1"
                            aria-label={`Hapus ${a.nama_siswa}`}
                          >
                            <Trash2 className="w-4 h-4" />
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
      )}
    </div>
  );
};
