import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Edit2,
  KeyRound,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { DataClient } from '../lib/dataClient';
import {
  downloadTemplateGuru,
  downloadTemplateJadwalMapel,
  downloadTemplateSiswa,
  parseExcelFile,
} from '../lib/excel';
import {
  getUserRoleLabel,
  isGuruBKUser,
  isTeacherRole,
  PELANGGARAN_TINGKATAN_LIST,
  PERBUATAN_POSITIF_TINGKATAN_LIST,
  PRESTASI_TINGKATAN_LIST,
  type JenisBK,
  type KelasRecord,
  type MasterKategoriBKRecord,
  type MataPelajaranRecord,
  type SiswaRecord,
  type TingkatanBK,
  type UserRecord,
  type UserRole,
} from '../types';

const HARI_OPTIONS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const JENJANG_OPTIONS = ['X', 'XI', 'XII'] as const;
const ROMBEL_OPTIONS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

// ==================== 1. MANAJEMEN DATA GURU ====================
export const AdminGuruPanel: React.FC<{ client: DataClient }> = ({ client }) => {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [kelasList, setKelasList] = useState<KelasRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nip, setNip] = useState('');
  const [username, setUsername] = useState('');
  const [namaLengkap, setNamaLengkap] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('guru');
  const [isGuruBk, setIsGuruBk] = useState(false);
  const [bkKelasIds, setBkKelasIds] = useState<string[]>([]);
  const [statusAktif, setStatusAktif] = useState(true);
  const [initialPassword, setInitialPassword] = useState('');
  const [saving, setSaving] = useState(false);

  // Excel import preview state
  const fileRef = useRef<HTMLInputElement>(null);
  const [previewRows, setPreviewRows] = useState<
    {
      nip: string;
      nama_lengkap: string;
      email: string;
      username: string;
      is_guru_bk: boolean;
      role: UserRole;
      valid: boolean;
      error?: string;
    }[]
  >([]);

  const load = async () => {
    setLoading(true);
    try {
      const [u, k] = await Promise.all([client.listUsers(), client.listKelas()]);
      setUsers(u);
      setKelasList(k);
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memuat data guru.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const kelasMap = useMemo(() => new Map(kelasList.map((k) => [k.id, k.nama_kelas])), [kelasList]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter(
      (u) =>
        !q ||
        u.nama_lengkap.toLowerCase().includes(q) ||
        u.nip.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        getUserRoleLabel(u.role).toLowerCase().includes(q)
    );
  }, [users, search]);

  const openAdd = () => {
    setEditingId(null);
    setNip('');
    setUsername('');
    setNamaLengkap('');
    setEmail('');
    setRole('guru');
    setIsGuruBk(false);
    setBkKelasIds([]);
    setStatusAktif(true);
    setInitialPassword('');
    setFormOpen(true);
  };

  const openEdit = (u: UserRecord) => {
    setEditingId(u.id);
    setNip(u.nip);
    setUsername(u.username);
    setNamaLengkap(u.nama_lengkap);
    setEmail(u.email);
    setRole(u.role);
    setIsGuruBk(isGuruBKUser(u));
    setBkKelasIds(u.bk_kelas_ids || []);
    setStatusAktif(u.status_aktif);
    setInitialPassword('');
    setFormOpen(true);
  };

  const isBkActive = role === 'guru_bk' || (role === 'guru' && isGuruBk);

  const toggleBkKelas = (kelasId: string) => {
    setBkKelasIds((prev) => (prev.includes(kelasId) ? prev.filter((id) => id !== kelasId) : [...prev, kelasId]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setSaving(true);
    try {
      const res = await client.saveUser({
        id: editingId || undefined,
        nip,
        username,
        nama_lengkap: namaLengkap,
        email,
        role,
        is_guru_bk: isBkActive,
        bk_kelas_ids: isBkActive ? bkKelasIds : [],
        status_aktif: statusAktif,
        initialPassword: !editingId && initialPassword.trim() ? initialPassword.trim() : undefined,
      });
      setFormOpen(false);
      setMessage({
        type: 'ok',
        text: editingId
          ? 'Data pengguna diperbarui di Supabase.'
          : res.authProvisioned
            ? 'Pengguna baru disimpan di Supabase dan akun kata sandi didaftarkan ke Supabase Auth.'
            : res.authNote
              ? `Pengguna disimpan di tabel users Supabase (${res.authNote}).`
              : 'Pengguna baru disimpan di Supabase (dapat masuk dengan Google atau atur kata sandi lewat email).',
      });
      await load();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan pengguna.' });
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async (u: UserRecord) => {
    try {
      const res = await client.resetUserPassword(u.id);
      setMessage({ type: 'ok', text: `${u.nama_lengkap}: ${res.resetTo}` });
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal mengirim reset kata sandi.' });
    }
  };

  const handleToggleStatus = async (u: UserRecord) => {
    try {
      await client.saveUser({ ...u, status_aktif: !u.status_aktif });
      await load();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal mengubah status.' });
    }
  };

  const handleDelete = async (u: UserRecord) => {
    try {
      await client.deleteUser(u.id);
      setMessage({ type: 'ok', text: `Akun ${u.nama_lengkap} dihapus.` });
      await load();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menghapus pengguna.' });
    }
  };

  const handleExcelSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const rows = await parseExcelFile(file);
      const mapped = rows.map((r) => {
        const rowNip = String(r.nip || '').trim();
        const rowNama = String(r.nama_lengkap || '').trim();
        const rowEmail = String(r.email || '').trim();
        const rowUser = String(r.username || '').trim();
        const rawBk = String(r.is_guru_bk || '').trim().toLowerCase();
        const rowBk = rawBk === 'true' || rawBk === '1' || rawBk === 'ya';
        const rawRole = String(r.role || 'guru').trim().toLowerCase();
        const rowRole: UserRole =
          rawRole === 'kepala_madrasah' ||
          rawRole === 'kepala' ||
          rawRole === 'kepala sekolah' ||
          rawRole === 'kepala madrasah' ||
          rawRole === 'kepala sekolah/madrasah'
            ? 'kepala_madrasah'
            : rawRole === 'guru_bk' || rawRole === 'guru bk' || rawRole === 'bk'
              ? 'guru_bk'
              : rawRole === 'admin' || rawRole === 'administrator'
                ? 'admin'
                : 'guru';

        const errs: string[] = [];
        if (!rowNip) errs.push('NIP kosong');
        if (!rowNama) errs.push('Nama kosong');
        if (!rowUser) errs.push('Username kosong');
        if (!rowEmail || !rowEmail.includes('@')) errs.push('Email tidak valid');

        return {
          nip: rowNip,
          nama_lengkap: rowNama,
          email: rowEmail,
          username: rowUser,
          is_guru_bk: rowRole === 'guru_bk' || (rowRole === 'guru' && rowBk),
          role: rowRole,
          valid: errs.length === 0,
          error: errs.join(', '),
        };
      });
      setPreviewRows(mapped);
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal membaca file Excel.' });
    }
  };

  const handleConfirmImport = async () => {
    const validRows = previewRows.filter((r) => r.valid);
    if (validRows.length === 0) return;
    setSaving(true);
    try {
      const res = await client.importUsers(validRows);
      setPreviewRows([]);
      setMessage({
        type: 'ok',
        text: `Impor guru selesai: ${res.inserted} ditambahkan, ${res.updated} diperbarui.`,
      });
      await load();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal mengimpor data guru.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Manajemen Data Guru & Akun</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Kelola akun Guru Mapel, Guru BK beserta kelas binaannya, Kepala Sekolah/Madrasah, dan Administrator.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={downloadTemplateGuru}
            className="px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Unduh Template Guru
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            Impor Excel
          </button>
          <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleExcelSelect} className="hidden" />
          <button
            type="button"
            onClick={openAdd}
            className="px-4 py-2 text-sm font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] rounded-lg flex items-center gap-2 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Tambah Guru
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-lg border text-sm flex items-center justify-between ${
            message.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900 text-red-900 dark:text-red-200'
          }`}
        >
          <span>{message.text}</span>
          <button type="button" onClick={() => setMessage(null)} className="text-xs underline ml-4">
            Tutup
          </button>
        </div>
      )}

      {previewRows.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Pratinjau Validasi Impor Guru</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                {previewRows.filter((r) => r.valid).length} baris valid · {previewRows.filter((r) => !r.valid).length} baris bermasalah
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setPreviewRows([])}
                className="px-3.5 py-1.5 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saving || previewRows.filter((r) => r.valid).length === 0}
                onClick={handleConfirmImport}
                className="px-4 py-1.5 text-sm font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] disabled:opacity-50 rounded-lg flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                Simpan Data Valid
              </button>
            </div>
          </div>
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-3 font-medium">NIP</th>
                  <th className="py-2.5 px-3 font-medium">Nama Lengkap</th>
                  <th className="py-2.5 px-3 font-medium">Username</th>
                  <th className="py-2.5 px-3 font-medium">Email</th>
                  <th className="py-2.5 px-3 font-medium">Peran</th>
                  <th className="py-2.5 px-3 font-medium">Guru BK</th>
                  <th className="py-2.5 px-3 font-medium">Status Validasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {previewRows.map((r, i) => (
                  <tr
                    key={i}
                    className={
                      r.valid
                        ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200'
                        : 'bg-red-50 dark:bg-red-950/40 text-red-950 dark:text-red-200'
                    }
                  >
                    <td className="py-2 px-3 font-mono text-xs tabular-nums">{r.nip || '-'}</td>
                    <td className="py-2 px-3">{r.nama_lengkap || '-'}</td>
                    <td className="py-2 px-3 font-mono text-xs">{r.username || '-'}</td>
                    <td className="py-2 px-3">{r.email || '-'}</td>
                    <td className="py-2 px-3">{getUserRoleLabel(r.role)}</td>
                    <td className="py-2 px-3">{r.is_guru_bk ? 'Ya' : 'Tidak'}</td>
                    <td
                      className={`py-2 px-3 text-xs font-medium ${
                        r.valid ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {r.valid ? 'Siap disimpan' : r.error}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {formOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {editingId ? 'Edit Data Guru / Pengguna' : 'Tambah Guru Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">NIP</label>
                  <input
                    type="text"
                    required
                    value={nip}
                    onChange={(e) => setNip(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Username</label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Nama Lengkap & Gelar</label>
                <input
                  type="text"
                  required
                  value={namaLengkap}
                  onChange={(e) => setNamaLengkap(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Peran Sistem</label>
                  <select
                    value={role}
                    onChange={(e) => {
                      const v = e.target.value;
                      const nextRole: UserRole =
                        v === 'admin'
                          ? 'admin'
                          : v === 'guru_bk'
                            ? 'guru_bk'
                            : v === 'kepala_madrasah'
                              ? 'kepala_madrasah'
                              : 'guru';
                      setRole(nextRole);
                      if (nextRole === 'guru_bk') {
                        setIsGuruBk(true);
                      } else if (nextRole !== 'guru') {
                        setIsGuruBk(false);
                        setBkKelasIds([]);
                      }
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="guru">Guru Mapel</option>
                    <option value="guru_bk">Guru BK</option>
                    <option value="kepala_madrasah">Kepala Sekolah/Madrasah</option>
                    <option value="admin">Administrator</option>
                  </select>
                </div>
              </div>

              {!editingId && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Kata Sandi Awal Supabase (Opsional)
                  </label>
                  <input
                    type="password"
                    minLength={6}
                    value={initialPassword}
                    onChange={(e) => setInitialPassword(e.target.value)}
                    placeholder="Minimal 6 karakter (kosongkan jika masuk via Google)"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
              )}

              <div className="pt-2 space-y-3">
                {role === 'guru' && (
                  <label className="flex items-center gap-2.5 text-sm text-slate-800 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isGuruBk}
                      onChange={(e) => {
                        setIsGuruBk(e.target.checked);
                        if (!e.target.checked) setBkKelasIds([]);
                      }}
                      className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-blue-700 focus:ring-blue-600"
                    />
                    <span className="font-medium">Tugaskan juga sebagai Guru BK (Bimbingan Konseling)</span>
                  </label>
                )}

                {isBkActive && (
                  <div className="p-3.5 rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/30 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Checklist Kelas yang Dikelola Guru BK</p>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          Pilih kelas binaan BK. Jika dikosongkan semua, Guru BK dapat mengelola seluruh kelas.
                        </p>
                      </div>
                      {kelasList.length > 0 && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setBkKelasIds(kelasList.map((k) => k.id))}
                            className="px-2.5 py-1 text-xs font-medium text-blue-700 dark:text-blue-300 bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 rounded hover:bg-blue-50 dark:hover:bg-blue-950"
                          >
                            Pilih Semua
                          </button>
                          <button
                            type="button"
                            onClick={() => setBkKelasIds([])}
                            className="px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            Kosongkan
                          </button>
                        </div>
                      )}
                    </div>
                    {kelasList.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">Belum ada data kelas yang dibuat.</p>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-40 overflow-y-auto pt-1">
                        {kelasList.map((k) => (
                          <label
                            key={k.id}
                            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md border text-xs cursor-pointer ${
                              bkKelasIds.includes(k.id)
                                ? 'bg-white dark:bg-slate-900 border-blue-500 text-blue-900 dark:text-blue-200 font-medium'
                                : 'bg-white/70 dark:bg-slate-950/70 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={bkKelasIds.includes(k.id)}
                              onChange={() => toggleBkKelas(k.id)}
                              className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 text-blue-700 focus:ring-blue-600"
                            />
                            <span className="truncate">{k.nama_kelas}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <label className="flex items-center gap-2.5 text-sm text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={statusAktif}
                    onChange={(e) => setStatusAktif(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-blue-700 focus:ring-blue-600"
                  />
                  <span>Status Akun Aktif</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] disabled:opacity-50 rounded-lg"
                >
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative max-w-sm w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, NIP, username, atau email..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">Total: {filtered.length} akun</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4 font-medium">NIP</th>
                <th className="py-3 px-4 font-medium">Nama Lengkap</th>
                <th className="py-3 px-4 font-medium">Username & Email</th>
                <th className="py-3 px-4 font-medium">Peran & Tugas</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Memuat data guru...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Belum ada data guru yang sesuai pencarian.
                  </td>
                </tr>
              ) : (
                filtered.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">{u.nip}</td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{u.nama_lengkap}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                      <div className="font-mono text-xs text-slate-800 dark:text-slate-200">{u.username}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{u.email}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                      <div className="font-medium text-slate-800 dark:text-slate-200">
                        {getUserRoleLabel(u.role)}
                        {u.role === 'guru' && u.is_guru_bk && ' · Guru BK'}
                      </div>
                      {isGuruBKUser(u) && (
                        <div className="text-[11px] text-blue-700 dark:text-blue-400 mt-0.5">
                          Kelas BK:{' '}
                          {u.bk_kelas_ids && u.bk_kelas_ids.length > 0
                            ? u.bk_kelas_ids.map((id) => kelasMap.get(id) || id).join(', ')
                            : 'Semua Kelas'}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(u)}
                        className={`font-medium underline-offset-2 hover:underline ${
                          u.status_aktif ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {u.status_aktif ? 'Aktif' : 'Nonaktif'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleResetPassword(u)}
                          title="Reset Password ke NIP/Username"
                          className="p-2 text-slate-500 dark:text-slate-400 hover:text-amber-700 dark:hover:text-amber-400 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/50"
                        >
                          <KeyRound className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          title="Edit"
                          className="p-2 text-slate-500 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/50"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(u)}
                          title="Hapus"
                          className="p-2 text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ==================== 2. MANAJEMEN DATA KELAS ====================
export const AdminKelasPanel: React.FC<{ client: DataClient }> = ({ client }) => {
  const [kelasList, setKelasList] = useState<KelasRecord[]>([]);
  const [guruList, setGuruList] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [jenjang, setJenjang] = useState<'X' | 'XI' | 'XII' | 'CUSTOM'>('X');
  const [rombel, setRombel] = useState<'A' | 'B' | 'C' | 'D' | 'E' | 'F'>('A');
  const [customNamaKelas, setCustomNamaKelas] = useState('');
  const [tahunAjaran, setTahunAjaran] = useState('2026/2027');
  const [waliKelasId, setWaliKelasId] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [k, u] = await Promise.all([client.listKelas(), client.listUsers()]);
      setKelasList(k);
      setGuruList(u.filter((x) => isTeacherRole(x.role) && x.status_aktif));
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memuat kelas.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const resolvedNamaKelas = jenjang === 'CUSTOM' ? customNamaKelas.trim() : `${jenjang} ${rombel}`;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvedNamaKelas) {
      setMessage({ type: 'err', text: 'Nama kelas wajib diisi.' });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      await client.saveKelas({
        id: editingId || undefined,
        nama_kelas: resolvedNamaKelas,
        tahun_ajaran: tahunAjaran,
        wali_kelas_id: waliKelasId || null,
      });
      setFormOpen(false);
      setMessage({ type: 'ok', text: `Data kelas ${resolvedNamaKelas} berhasil disimpan.` });
      await load();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan kelas.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (k: KelasRecord) => {
    try {
      await client.deleteKelas(k.id);
      setMessage({ type: 'ok', text: `Kelas ${k.nama_kelas} dihapus.` });
      await load();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menghapus kelas.' });
    }
  };

  const openEditKelas = (k: KelasRecord) => {
    setEditingId(k.id);
    const match = k.nama_kelas.trim().match(/^(X|XI|XII)\s+([A-F])$/i);
    if (match) {
      setJenjang(match[1].toUpperCase() as 'X' | 'XI' | 'XII');
      setRombel(match[2].toUpperCase() as 'A' | 'B' | 'C' | 'D' | 'E' | 'F');
      setCustomNamaKelas('');
    } else {
      setJenjang('CUSTOM');
      setRombel('A');
      setCustomNamaKelas(k.nama_kelas);
    }
    setTahunAjaran(k.tahun_ajaran);
    setWaliKelasId(k.wali_kelas_id || '');
    setFormOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Manajemen Data Kelas</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Atur kelas induk (X, XI, XII), nama kelas (A–F), tahun ajaran, dan Wali Kelas.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingId(null);
            setJenjang('X');
            setRombel('A');
            setCustomNamaKelas('');
            setTahunAjaran('2026/2027');
            setWaliKelasId('');
            setFormOpen(true);
          }}
          className="px-4 py-2 text-sm font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] rounded-lg flex items-center gap-2 whitespace-nowrap self-start"
        >
          <Plus className="w-4 h-4" />
          Tambah Kelas
        </button>
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-lg border text-sm ${
            message.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900 text-red-900 dark:text-red-200'
          }`}
        >
          {message.text}
        </div>
      )}

      {formOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{editingId ? 'Edit Kelas' : 'Tambah Kelas Baru'}</h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Kelas Induk (Jenjang)</label>
                  <select
                    value={jenjang}
                    onChange={(e) => {
                      const val = e.target.value as 'X' | 'XI' | 'XII' | 'CUSTOM';
                      setJenjang(val);
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    {JENJANG_OPTIONS.map((j) => (
                      <option key={j} value={j}>
                        Kelas {j}
                      </option>
                    ))}
                    {editingId && jenjang === 'CUSTOM' && <option value="CUSTOM">Format Lama / Kustom</option>}
                  </select>
                </div>
                {jenjang !== 'CUSTOM' ? (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Nama Kelas</label>
                    <select
                      value={rombel}
                      onChange={(e) => setRombel(e.target.value as 'A' | 'B' | 'C' | 'D' | 'E' | 'F')}
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      {ROMBEL_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          Kelas {r}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Nama Kelas Kustom</label>
                    <input
                      type="text"
                      required
                      value={customNamaKelas}
                      onChange={(e) => setCustomNamaKelas(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none"
                    />
                  </div>
                )}
              </div>
              <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300">
                Nama kelas yang disimpan: <span className="font-semibold text-slate-900 dark:text-slate-100">{resolvedNamaKelas || '-'}</span>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Tahun Ajaran</label>
                <input
                  type="text"
                  required
                  placeholder="Misal: 2026/2027"
                  value={tahunAjaran}
                  onChange={(e) => setTahunAjaran(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Wali Kelas</label>
                <select
                  value={waliKelasId}
                  onChange={(e) => setWaliKelasId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="">-- Belum Ditentukan --</option>
                  {guruList.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nama_lengkap} ({g.nip})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] disabled:opacity-50 rounded-lg"
                >
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4 font-medium">Nama Kelas</th>
                <th className="py-3 px-4 font-medium">Tahun Ajaran</th>
                <th className="py-3 px-4 font-medium">Wali Kelas</th>
                <th className="py-3 px-4 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Memuat data kelas...
                  </td>
                </tr>
              ) : kelasList.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Belum ada kelas terdaftar. Klik Tambah Kelas untuk memulai.
                  </td>
                </tr>
              ) : (
                kelasList.map((k) => (
                  <tr key={k.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">{k.nama_kelas}</td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">{k.tahun_ajaran}</td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{k.wali_kelas_nama || 'Belum ditentukan'}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditKelas(k)}
                          className="p-2 text-slate-500 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/50"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(k)}
                          className="p-2 text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ==================== 3. MANAJEMEN DATA SISWA ====================
export const AdminSiswaPanel: React.FC<{ client: DataClient }> = ({ client }) => {
  const [siswaList, setSiswaList] = useState<SiswaRecord[]>([]);
  const [kelasList, setKelasList] = useState<KelasRecord[]>([]);
  const [filterKelas, setFilterKelas] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nisn, setNisn] = useState('');
  const [namaSiswa, setNamaSiswa] = useState('');
  const [jenisKelamin, setJenisKelamin] = useState<'L' | 'P'>('L');
  const [kelasId, setKelasId] = useState('');
  const [saving, setSaving] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const [previewRows, setPreviewRows] = useState<
    {
      nisn: string;
      nama_siswa: string;
      jenis_kelamin: 'L' | 'P';
      nama_kelas: string;
      valid: boolean;
      error?: string;
    }[]
  >([]);

  const load = async () => {
    setLoading(true);
    try {
      const [s, k] = await Promise.all([client.listSiswa(), client.listKelas()]);
      setSiswaList(s);
      setKelasList(k);
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memuat siswa.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return siswaList.filter(
      (s) =>
        (!filterKelas || s.kelas_id === filterKelas) &&
        (!q || s.nama_siswa.toLowerCase().includes(q) || s.nisn.toLowerCase().includes(q))
    );
  }, [siswaList, filterKelas, search]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await client.saveSiswa({
        id: editingId || undefined,
        nisn,
        nama_siswa: namaSiswa,
        jenis_kelamin: jenisKelamin,
        kelas_id: kelasId,
      });
      setFormOpen(false);
      setMessage({ type: 'ok', text: 'Data siswa berhasil disimpan.' });
      await load();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan siswa.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (s: SiswaRecord) => {
    try {
      await client.deleteSiswa(s.id);
      setMessage({ type: 'ok', text: `Siswa ${s.nama_siswa} dihapus.` });
      await load();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menghapus siswa.' });
    }
  };

  const handleExcelSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const rows = await parseExcelFile(file);
      const kelasNames = new Set(kelasList.map((k) => k.nama_kelas.trim().toLowerCase()));
      const mapped = rows.map((r) => {
        const rowNisn = String(r.nisn || '').trim();
        const rowNama = String(r.nama_siswa || '').trim();
        const rowJk = String(r.jenis_kelamin || '').trim().toUpperCase();
        const rowKelas = String(r.nama_kelas || '').trim();

        const errs: string[] = [];
        if (!rowNisn) errs.push('NISN kosong');
        if (!rowNama) errs.push('Nama kosong');
        if (!['L', 'P'].includes(rowJk)) errs.push('Jenis kelamin harus L/P');
        if (!kelasNames.has(rowKelas.toLowerCase())) errs.push('Kelas tidak ditemukan');

        return {
          nisn: rowNisn,
          nama_siswa: rowNama,
          jenis_kelamin: (rowJk === 'P' ? 'P' : 'L') as 'L' | 'P',
          nama_kelas: rowKelas,
          valid: errs.length === 0,
          error: errs.join(', '),
        };
      });
      setPreviewRows(mapped);
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal membaca file Excel.' });
    }
  };

  const handleConfirmImport = async () => {
    const validRows = previewRows.filter((r) => r.valid);
    if (validRows.length === 0) return;
    setSaving(true);
    try {
      const res = await client.importSiswa(validRows);
      setPreviewRows([]);
      setMessage({
        type: 'ok',
        text: `Impor siswa selesai: ${res.inserted} ditambahkan, ${res.updated} diperbarui.`,
      });
      await load();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal mengimpor siswa.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Manajemen Data Siswa</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Kelola data peserta didik per kelas atau impor massal menggunakan template Excel.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={downloadTemplateSiswa}
            className="px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Unduh Template Siswa
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            Impor Excel
          </button>
          <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleExcelSelect} className="hidden" />
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setNisn('');
              setNamaSiswa('');
              setJenisKelamin('L');
              setKelasId(filterKelas || kelasList[0]?.id || '');
              setFormOpen(true);
            }}
            className="px-4 py-2 text-sm font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] rounded-lg flex items-center gap-2 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Tambah Siswa
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-lg border text-sm ${
            message.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900 text-red-900 dark:text-red-200'
          }`}
        >
          {message.text}
        </div>
      )}

      {previewRows.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Pratinjau Validasi Impor Siswa</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                {previewRows.filter((r) => r.valid).length} valid · {previewRows.filter((r) => !r.valid).length} bermasalah (ditandai merah)
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setPreviewRows([])}
                className="px-3.5 py-1.5 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saving || previewRows.filter((r) => r.valid).length === 0}
                onClick={handleConfirmImport}
                className="px-4 py-1.5 text-sm font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] disabled:opacity-50 rounded-lg flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                Simpan Data Valid
              </button>
            </div>
          </div>
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-3 font-medium">NISN</th>
                  <th className="py-2.5 px-3 font-medium">Nama Siswa</th>
                  <th className="py-2.5 px-3 font-medium">L/P</th>
                  <th className="py-2.5 px-3 font-medium">Nama Kelas</th>
                  <th className="py-2.5 px-3 font-medium">Status Validasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {previewRows.map((r, i) => (
                  <tr
                    key={i}
                    className={
                      r.valid
                        ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200'
                        : 'bg-red-50 dark:bg-red-950/40 text-red-950 dark:text-red-200'
                    }
                  >
                    <td className="py-2 px-3 font-mono text-xs tabular-nums">{r.nisn || '-'}</td>
                    <td className="py-2 px-3">{r.nama_siswa || '-'}</td>
                    <td className="py-2 px-3">{r.jenis_kelamin}</td>
                    <td className="py-2 px-3">{r.nama_kelas || '-'}</td>
                    <td
                      className={`py-2 px-3 text-xs font-medium ${
                        r.valid ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {r.valid ? 'Siap disimpan (upsert NISN)' : r.error}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {formOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{editingId ? 'Edit Siswa' : 'Tambah Siswa'}</h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">NISN</label>
                <input
                  type="text"
                  required
                  value={nisn}
                  onChange={(e) => setNisn(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Nama Siswa</label>
                <input
                  type="text"
                  required
                  value={namaSiswa}
                  onChange={(e) => setNamaSiswa(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Jenis Kelamin</label>
                  <select
                    value={jenisKelamin}
                    onChange={(e) => setJenisKelamin(e.target.value === 'P' ? 'P' : 'L')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="L">Laki-laki (L)</option>
                    <option value="P">Perempuan (P)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Kelas</label>
                  <select
                    required
                    value={kelasId}
                    onChange={(e) => setKelasId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="">-- Pilih Kelas --</option>
                    {kelasList.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.nama_kelas}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] disabled:opacity-50 rounded-lg"
                >
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row gap-3 flex-1">
            <div className="relative max-w-xs w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama atau NISN..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <select
              value={filterKelas}
              onChange={(e) => setFilterKelas(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="">Semua Kelas</option>
              {kelasList.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama_kelas}
                </option>
              ))}
            </select>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">Total: {filtered.length} siswa</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4 font-medium">NISN</th>
                <th className="py-3 px-4 font-medium">Nama Siswa</th>
                <th className="py-3 px-4 font-medium">L/P</th>
                <th className="py-3 px-4 font-medium">Kelas</th>
                <th className="py-3 px-4 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Memuat data siswa...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Belum ada siswa pada filter ini.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">{s.nisn}</td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{s.nama_siswa}</td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{s.jenis_kelamin === 'L' ? 'Laki-laki' : 'Perempuan'}</td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{s.nama_kelas}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(s.id);
                            setNisn(s.nisn);
                            setNamaSiswa(s.nama_siswa);
                            setJenisKelamin(s.jenis_kelamin);
                            setKelasId(s.kelas_id);
                            setFormOpen(true);
                          }}
                          className="p-2 text-slate-500 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/50"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(s)}
                          className="p-2 text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ==================== 4. MANAJEMEN MATA PELAJARAN & JADWAL ====================
export const AdminMapelPanel: React.FC<{ client: DataClient }> = ({ client }) => {
  const [mapelList, setMapelList] = useState<MataPelajaranRecord[]>([]);
  const [kelasList, setKelasList] = useState<KelasRecord[]>([]);
  const [guruList, setGuruList] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [namaMapel, setNamaMapel] = useState('');
  const [kelasId, setKelasId] = useState('');
  const [selectedKelasIds, setSelectedKelasIds] = useState<string[]>([]);
  const [guruId, setGuruId] = useState('');
  const [hari, setHari] = useState('');
  const [jamMulai, setJamMulai] = useState('');
  const [jamSelesai, setJamSelesai] = useState('');
  const [saving, setSaving] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const [previewRows, setPreviewRows] = useState<
    {
      nama_mapel: string;
      nama_kelas: string;
      nip_atau_username_guru: string;
      hari: string;
      jam_mulai: string;
      jam_selesai: string;
      valid: boolean;
      error?: string;
    }[]
  >([]);

  const load = async () => {
    setLoading(true);
    try {
      const [m, k, u] = await Promise.all([client.listMapel(), client.listKelas(), client.listUsers()]);
      setMapelList(m);
      setKelasList(k);
      setGuruList(u.filter((x) => isTeacherRole(x.role) && x.status_aktif));
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memuat jadwal mapel.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const toggleSelectedKelas = (id: string) => {
    setSelectedKelasIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (!editingId && selectedKelasIds.length === 0) {
      setMessage({ type: 'err', text: 'Pilih minimal satu kelas pada checklist kelas.' });
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await client.saveMapel({
          id: editingId,
          nama_mapel: namaMapel,
          kelas_id: kelasId,
          guru_id: guruId,
          hari,
          jam_mulai: jamMulai,
          jam_selesai: jamSelesai,
        });
        setMessage({ type: 'ok', text: 'Mata pelajaran dan jadwal berhasil diperbarui.' });
      } else {
        const res = await client.saveMapelBatch({
          nama_mapel: namaMapel,
          kelas_ids: selectedKelasIds,
          guru_id: guruId,
          hari,
          jam_mulai: jamMulai,
          jam_selesai: jamSelesai,
        });
        setMessage({
          type: 'ok',
          text:
            res.skipped && res.skipped > 0
              ? `Mata pelajaran ditambahkan ke ${res.inserted} kelas (${res.skipped} kelas dilewati karena sudah terdaftar).`
              : `Mata pelajaran berhasil ditambahkan ke ${res.inserted} kelas.`,
        });
      }
      setFormOpen(false);
      await load();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan mapel.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (m: MataPelajaranRecord) => {
    try {
      await client.deleteMapel(m.id);
      setMessage({ type: 'ok', text: `Mapel ${m.nama_mapel} (${m.nama_kelas}) dihapus.` });
      await load();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menghapus mapel.' });
    }
  };

  const handleExcelSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const rows = await parseExcelFile(file);
      const kelasNames = new Set(kelasList.map((k) => k.nama_kelas.trim().toLowerCase()));
      const guruIds = new Set<string>();
      for (const g of guruList) {
        guruIds.add(g.nip.trim().toLowerCase());
        guruIds.add(g.username.trim().toLowerCase());
      }

      const mapped = rows.map((r) => {
        const nama_mapel = String(r.nama_mapel || '').trim();
        const nama_kelas = String(r.nama_kelas || '').trim();
        const nip_atau_username_guru = String(r.nip_atau_username_guru || '').trim();
        const rowHari = String(r.hari || '').trim();
        const rowMulai = String(r.jam_mulai || '').trim();
        const rowSelesai = String(r.jam_selesai || '').trim();

        const errs: string[] = [];
        if (!nama_mapel) errs.push('Nama mapel kosong');
        if (!kelasNames.has(nama_kelas.toLowerCase())) errs.push('Kelas tidak ditemukan');
        if (!guruIds.has(nip_atau_username_guru.toLowerCase())) errs.push('Guru (NIP/Username) tidak ditemukan');

        return {
          nama_mapel,
          nama_kelas,
          nip_atau_username_guru,
          hari: rowHari,
          jam_mulai: rowMulai,
          jam_selesai: rowSelesai,
          valid: errs.length === 0,
          error: errs.join(', '),
        };
      });
      setPreviewRows(mapped);
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal membaca file Excel.' });
    }
  };

  const handleConfirmImport = async () => {
    const validRows = previewRows.filter((r) => r.valid);
    if (validRows.length === 0) return;
    setSaving(true);
    try {
      const res = await client.importMapel(validRows);
      setPreviewRows([]);
      setMessage({
        type: 'ok',
        text: `Impor jadwal mapel selesai: ${res.inserted} ditambahkan, ${res.updated} diperbarui.`,
      });
      await load();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal mengimpor jadwal mapel.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Manajemen Mata Pelajaran & Jadwal</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Atur penugasan guru pengampu mata pelajaran per kelas beserta jadwal tatap muka.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={downloadTemplateJadwalMapel}
            className="px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Unduh Template Jadwal Mapel
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            Impor Excel
          </button>
          <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleExcelSelect} className="hidden" />
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setNamaMapel('');
              setKelasId('');
              setSelectedKelasIds([]);
              setGuruId(guruList[0]?.id || '');
              setHari('');
              setJamMulai('');
              setJamSelesai('');
              setFormOpen(true);
            }}
            className="px-4 py-2 text-sm font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] rounded-lg flex items-center gap-2 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Tambah Mapel
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-lg border text-sm ${
            message.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900 text-red-900 dark:text-red-200'
          }`}
        >
          {message.text}
        </div>
      )}

      {previewRows.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Pratinjau Validasi Impor Jadwal Mapel</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                {previewRows.filter((r) => r.valid).length} valid · {previewRows.filter((r) => !r.valid).length} bermasalah
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setPreviewRows([])}
                className="px-3.5 py-1.5 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saving || previewRows.filter((r) => r.valid).length === 0}
                onClick={handleConfirmImport}
                className="px-4 py-1.5 text-sm font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] disabled:opacity-50 rounded-lg flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                Simpan Data Valid
              </button>
            </div>
          </div>
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-3 font-medium">Mata Pelajaran</th>
                  <th className="py-2.5 px-3 font-medium">Kelas</th>
                  <th className="py-2.5 px-3 font-medium">NIP/Username Guru</th>
                  <th className="py-2.5 px-3 font-medium">Jadwal</th>
                  <th className="py-2.5 px-3 font-medium">Validasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {previewRows.map((r, i) => (
                  <tr
                    key={i}
                    className={
                      r.valid
                        ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200'
                        : 'bg-red-50 dark:bg-red-950/40 text-red-950 dark:text-red-200'
                    }
                  >
                    <td className="py-2 px-3">{r.nama_mapel || '-'}</td>
                    <td className="py-2 px-3">{r.nama_kelas || '-'}</td>
                    <td className="py-2 px-3 font-mono text-xs">{r.nip_atau_username_guru || '-'}</td>
                    <td className="py-2 px-3 text-xs">
                      {r.hari} {r.jam_mulai}-{r.jam_selesai}
                    </td>
                    <td
                      className={`py-2 px-3 text-xs font-medium ${
                        r.valid ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {r.valid ? 'Siap disimpan (upsert)' : r.error}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {formOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {editingId ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Nama Mata Pelajaran</label>
                <input
                  type="text"
                  required
                  value={namaMapel}
                  onChange={(e) => setNamaMapel(e.target.value)}
                  placeholder="Misal: Geografi"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Guru Pengampu</label>
                <select
                  required
                  value={guruId}
                  onChange={(e) => setGuruId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="">-- Pilih Guru --</option>
                  {guruList.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nama_lengkap}
                    </option>
                  ))}
                </select>
              </div>

              {editingId ? (
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Kelas</label>
                  <select
                    required
                    value={kelasId}
                    onChange={(e) => setKelasId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="">-- Pilih Kelas --</option>
                    {kelasList.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.nama_kelas}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-200">Checklist Kelas</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Centang beberapa kelas sekaligus untuk menugaskan guru pada mata pelajaran ini.
                      </p>
                    </div>
                    {kelasList.length > 0 && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedKelasIds(kelasList.map((k) => k.id))}
                          className="px-2.5 py-1 text-xs font-medium text-blue-700 dark:text-blue-300 bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 rounded hover:bg-blue-50 dark:hover:bg-blue-950"
                        >
                          Pilih Semua
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedKelasIds([])}
                          className="px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          Kosongkan
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-40 overflow-y-auto pt-1">
                    {kelasList.map((k) => (
                      <label
                        key={k.id}
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md border text-xs cursor-pointer ${
                          selectedKelasIds.includes(k.id)
                            ? 'bg-white dark:bg-slate-900 border-blue-500 text-blue-900 dark:text-blue-200 font-medium'
                            : 'bg-white/70 dark:bg-slate-950/70 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selectedKelasIds.includes(k.id)}
                          onChange={() => toggleSelectedKelas(k.id)}
                          className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 text-blue-700 focus:ring-blue-600"
                        />
                        <span className="truncate">{k.nama_kelas}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Hari (Opsional)</label>
                    <select
                      value={hari}
                      onChange={(e) => setHari(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      <option value="">-- Fleksibel / Kosongkan --</option>
                      {HARI_OPTIONS.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Jam Mulai</label>
                    <input
                      type="time"
                      value={jamMulai}
                      onChange={(e) => setJamMulai(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Jam Selesai</label>
                    <input
                      type="time"
                      value={jamSelesai}
                      onChange={(e) => setJamSelesai(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
                    />
                  </div>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Isian hari, jam mulai, dan jam selesai bersifat fleksibel dan dapat dikosongkan sesuai jadwal guru.
                </p>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] disabled:opacity-50 rounded-lg"
                >
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4 font-medium">Mata Pelajaran</th>
                <th className="py-3 px-4 font-medium">Kelas</th>
                <th className="py-3 px-4 font-medium">Guru Pengampu</th>
                <th className="py-3 px-4 font-medium">Jadwal</th>
                <th className="py-3 px-4 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Memuat mata pelajaran...
                  </td>
                </tr>
              ) : mapelList.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Belum ada penugasan mata pelajaran.
                  </td>
                </tr>
              ) : (
                mapelList.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{m.nama_mapel}</td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{m.nama_kelas}</td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{m.guru_nama}</td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                      {m.hari || m.jam_mulai || m.jam_selesai
                        ? `${m.hari || 'Fleksibel'}${m.jam_mulai || m.jam_selesai ? ` · ${m.jam_mulai || '--:--'} - ${m.jam_selesai || '--:--'}` : ''}`
                        : 'Fleksibel / Belum dijadwalkan'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(m.id);
                            setNamaMapel(m.nama_mapel);
                            setKelasId(m.kelas_id);
                            setSelectedKelasIds([m.kelas_id]);
                            setGuruId(m.guru_id);
                            setHari(m.hari || '');
                            setJamMulai(m.jam_mulai || '');
                            setJamSelesai(m.jam_selesai || '');
                            setFormOpen(true);
                          }}
                          className="p-2 text-slate-500 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/50"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(m)}
                          className="p-2 text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ==================== 5. KATALOG MASTER BK ====================
export const AdminMasterBKPanel: React.FC<{ client: DataClient }> = ({ client }) => {
  const [items, setItems] = useState<MasterKategoriBKRecord[]>([]);
  const [activeTab, setActiveTab] = useState<JenisBK>('pelanggaran');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [tingkatan, setTingkatan] = useState<TingkatanBK>('Ringan');
  const [namaItem, setNamaItem] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setItems(await client.listMasterBK());
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memuat katalog BK.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    setEditingId(null);
    setNamaItem('');
    setTingkatan(
      activeTab === 'pelanggaran'
        ? 'Ringan'
        : activeTab === 'prestasi'
          ? 'Sekolah'
          : 'Kebersihan & Lingkungan'
    );
  }, [activeTab]);

  const tingkatanOptions: TingkatanBK[] =
    activeTab === 'pelanggaran'
      ? PELANGGARAN_TINGKATAN_LIST
      : activeTab === 'prestasi'
        ? PRESTASI_TINGKATAN_LIST
        : PERBUATAN_POSITIF_TINGKATAN_LIST;
  const filtered = items.filter((i) => i.jenis === activeTab);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!namaItem.trim()) return;
    setSaving(true);
    setMessage(null);
    try {
      await client.saveMasterBK({
        id: editingId || undefined,
        jenis: activeTab,
        tingkatan,
        nama_item: namaItem,
      });
      setEditingId(null);
      setNamaItem('');
      setMessage({ type: 'ok', text: 'Item katalog BK berhasil disimpan.' });
      await load();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan katalog BK.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: MasterKategoriBKRecord) => {
    try {
      await client.deleteMasterBK(item.id);
      await load();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menghapus item.' });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Pengaturan Katalog Master BK (Pelanggaran, Prestasi & Perbuatan Positif)</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Klasifikasi pembinaan siswa berdasarkan tingkatan dan kategori sikap tanpa menggunakan sistem poin angka.
        </p>
      </div>

      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
        <button
          type="button"
          onClick={() => setActiveTab('pelanggaran')}
          className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            activeTab === 'pelanggaran'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          Daftar Pelanggaran (Ringan · Sedang · Berat)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('prestasi')}
          className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            activeTab === 'prestasi'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          Daftar Prestasi (Sekolah s.d. Nasional/Internasional)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('perbuatan_positif')}
          className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            activeTab === 'perbuatan_positif'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          Catatan Perbuatan Positif
        </button>
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-lg border text-sm ${
            message.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900 text-red-900 dark:text-red-200'
          }`}
        >
          {message.text}
        </div>
      )}

      <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-3">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              {activeTab === 'perbuatan_positif' ? 'Kategori Sikap' : 'Tingkatan'}
            </label>
            <select
              value={tingkatan}
              onChange={(e) => setTingkatan(e.target.value as TingkatanBK)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              {tingkatanOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-7">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              {activeTab === 'pelanggaran'
                ? 'Nama Jenis Pelanggaran'
                : activeTab === 'prestasi'
                  ? 'Nama Jenis Prestasi'
                  : 'Nama Perbuatan Positif'}
            </label>
            <input
              type="text"
              required
              value={namaItem}
              onChange={(e) => setNamaItem(e.target.value)}
              placeholder={
                activeTab === 'pelanggaran'
                  ? 'Misal: Terlambat hadir tanpa keterangan'
                  : activeTab === 'prestasi'
                    ? 'Misal: Juara Lomba Olimpiade Sains'
                    : 'Misal: Rajin menjaga kebersihan, membantu teman yang sakit, mengikuti organisasi'
              }
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div className="md:col-span-2 flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="w-full py-2 px-4 bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] disabled:opacity-50 text-white text-sm font-semibold rounded-lg whitespace-nowrap"
            >
              {editingId ? 'Perbarui' : 'Tambah'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setNamaItem('');
                }}
                className="py-2 px-3 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Batal
              </button>
            )}
          </div>
        </div>
      </form>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4 font-medium w-56">
                  {activeTab === 'perbuatan_positif' ? 'Kategori Sikap' : 'Tingkatan'}
                </th>
                <th className="py-3 px-4 font-medium">Uraian Item</th>
                <th className="py-3 px-4 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={3} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Memuat katalog...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Belum ada item katalog untuk kategori ini.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                    <td className="py-3 px-4 font-medium">
                      <span
                        className={
                          item.jenis === 'perbuatan_positif'
                            ? 'text-blue-700 dark:text-blue-400'
                            : item.tingkatan === 'Berat'
                              ? 'text-red-700 dark:text-red-400'
                              : item.tingkatan === 'Sedang'
                                ? 'text-orange-700 dark:text-orange-400'
                                : item.tingkatan === 'Ringan'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-emerald-700 dark:text-emerald-400'
                        }
                      >
                        {item.tingkatan}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-800 dark:text-slate-200">{item.nama_item}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(item.id);
                            setTingkatan(item.tingkatan);
                            setNamaItem(item.nama_item);
                          }}
                          className="p-2 text-slate-500 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/50"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          className="p-2 text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
