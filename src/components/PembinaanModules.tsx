import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  FileDown,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import type { DataClient } from '../lib/dataClient';
import { downloadBeritaAcaraDoc, getTahapLabel } from '../lib/beritaAcara';
import {
  getJenisBKLabel,
  isGuruBKUser,
  KEBIJAKAN_KEPALA_PRESETS,
  PELANGGARAN_TINGKATAN_LIST,
  PERBUATAN_POSITIF_TINGKATAN_LIST,
  PRESTASI_TINGKATAN_LIST,
  type CatatanBKSiswaRecord,
  type JenisBK,
  type KelasRecord,
  type MasterKategoriBKRecord,
  type RiwayatPenangananBKRecord,
  type SiswaRecord,
  type StatusPenangananBK,
  type TingkatanBK,
  type UserRecord,
} from '../types';

const PELANGGARAN_TINGKATAN: TingkatanBK[] = PELANGGARAN_TINGKATAN_LIST;
const PRESTASI_TINGKATAN: TingkatanBK[] = PRESTASI_TINGKATAN_LIST;
const PERBUATAN_POSITIF_TINGKATAN: TingkatanBK[] = PERBUATAN_POSITIF_TINGKATAN_LIST;
const CUSTOM_POLICY_SENTINEL = '__MANUAL__';

function getTodayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function getTierTextClass(jenis: JenisBK, tingkatan: string): string {
  if (jenis === 'prestasi')
    return 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900';
  if (jenis === 'perbuatan_positif')
    return 'text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-900';
  if (tingkatan === 'Berat')
    return 'text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900';
  if (tingkatan === 'Sedang')
    return 'text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-950/50 border-orange-200 dark:border-orange-900';
  return 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900';
}

function getStageBadgeClass(tahap: number): string {
  switch (tahap) {
    case 1:
      return 'text-blue-800 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-900';
    case 2:
      return 'text-indigo-800 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200 dark:border-indigo-900';
    case 3:
      return 'text-purple-800 dark:text-purple-200 bg-purple-50 dark:bg-purple-950/50 border-purple-200 dark:border-purple-900';
    case 4:
      return 'text-red-800 dark:text-red-200 bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900';
    default:
      return 'text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700';
  }
}

interface CaseCardProps {
  catatan: CatatanBKSiswaRecord;
  user: UserRecord;
  client: DataClient;
  waliKelasIds: Set<string>;
  onUpdated: () => Promise<void>;
  onNotify: (msg: { type: 'ok' | 'err'; text: string }) => void;
  allowDelete?: boolean;
}

const CaseTimelineCard: React.FC<CaseCardProps> = ({
  catatan,
  user,
  client,
  waliKelasIds,
  onUpdated,
  onNotify,
  allowDelete = false,
}) => {
  const [showHandleForm, setShowHandleForm] = useState(false);
  const [showEscalateBox, setShowEscalateBox] = useState(false);
  const [showPolicyForm, setShowPolicyForm] = useState(false);

  const [tanggal, setTanggal] = useState(getTodayStr());
  const [pembinaan, setPembinaan] = useState('');
  const [tindakLanjut, setTindakLanjut] = useState('');
  const [selesaikan, setSelesaikan] = useState(false);
  const [catatanPengalihan, setCatatanPengalihan] = useState('');
  const [kebijakan, setKebijakan] = useState<string>('Skorsing');
  const [customKebijakan, setCustomKebijakan] = useState('');
  const [catatanKepala, setCatatanKepala] = useState('');
  const [busy, setBusy] = useState(false);

  const tahap = catatan.tahap_saat_ini || 1;
  const isProses = catatan.status_penanganan === 'Proses';
  const isPelanggaran = catatan.jenis === 'pelanggaran';
  const isAdmin = user.role === 'admin';
  const isKepala = user.role === 'kepala_madrasah';
  const isWaliOfCase = Boolean(catatan.kelas_id && waliKelasIds.has(catatan.kelas_id));
  const isReporter =
    catatan.pelapor_id === user.id ||
    catatan.guru_bk_id === user.id ||
    (Boolean(catatan.pelapor_email) && catatan.pelapor_email === user.email);

  const currentCount =
    tahap === 1
      ? catatan.jumlah_penanganan_mapel
      : tahap === 2
        ? catatan.jumlah_penanganan_wali
        : tahap === 3
          ? catatan.jumlah_penanganan_bk
          : 0;

  const canHandleCurrentStage =
    isPelanggaran &&
    isProses &&
    tahap <= 3 &&
    currentCount < 3 &&
    (isAdmin ||
      (tahap === 1 && isReporter) ||
      (tahap === 2 && isWaliOfCase) ||
      (tahap === 3 && isGuruBKUser(user)));

  // Eskalasi 1->2 oleh Pelapor, 2->3 oleh Wali Kelas, 3->4 oleh Wali Kelas (atau Guru BK/Admin)
  const canEscalate =
    isPelanggaran &&
    isProses &&
    tahap <= 3 &&
    currentCount >= 1 &&
    (isAdmin ||
      (tahap === 1 && isReporter) ||
      (tahap === 2 && isWaliOfCase) ||
      (tahap === 3 && (isWaliOfCase || isGuruBKUser(user))));

  const canSetKepalaPolicy =
    isPelanggaran && isProses && tahap === 4 && (isKepala || isAdmin);

  const nextStageTargetLabel =
    tahap === 1
      ? 'Wali Kelas (Tahap 2)'
      : tahap === 2
        ? 'Guru BK (Tahap 3)'
        : 'Kepala Sekolah/Madrasah (Tahap 4)';

  const handleSavePenanganan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pembinaan.trim() || !tindakLanjut.trim()) return;
    setBusy(true);
    try {
      await client.bkAddPenanganan(catatan, {
        tanggal,
        catatan_pembinaan: pembinaan,
        tindak_lanjut: tindakLanjut,
        selesaikan,
      });
      setPembinaan('');
      setTindakLanjut('');
      setSelesaikan(false);
      setShowHandleForm(false);
      onNotify({
        type: 'ok',
        text: `Penanganan Tahap ${tahap} ke-${currentCount + 1} tersimpan. Anda dapat mengunduh Berita Acara Bimbingan.`,
      });
      await onUpdated();
    } catch (err) {
      onNotify({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan penanganan.' });
    } finally {
      setBusy(false);
    }
  };

  const handleEscalate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await client.bkEscalateCatatan(catatan, catatanPengalihan);
      setCatatanPengalihan('');
      setShowEscalateBox(false);
      onNotify({
        type: 'ok',
        text: `Penanganan kasus ${catatan.nama_siswa} berhasil dialihkan ke ${getTahapLabel(res.tahap_saat_ini)}.`,
      });
      await onUpdated();
    } catch (err) {
      onNotify({ type: 'err', text: err instanceof Error ? err.message : 'Gagal mengalihkan penanganan.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSetPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedKebijakan =
      kebijakan === CUSTOM_POLICY_SENTINEL ? customKebijakan.trim() : kebijakan.trim();
    if (!resolvedKebijakan) {
      onNotify({ type: 'err', text: 'Tuliskan kebijakan resmi Kepala Sekolah/Madrasah terlebih dahulu.' });
      return;
    }
    if (resolvedKebijakan.length > 200) {
      onNotify({ type: 'err', text: 'Teks kebijakan maksimal 200 karakter.' });
      return;
    }
    if (!catatanKepala.trim()) return;
    setBusy(true);
    try {
      await client.bkSetKebijakanKepala(catatan, {
        kebijakan_kepala: resolvedKebijakan,
        catatan_kepala: catatanKepala.trim(),
        tanggal,
      });
      setCatatanKepala('');
      setCustomKebijakan('');
      setKebijakan('Skorsing');
      setShowPolicyForm(false);
      onNotify({
        type: 'ok',
        text: `Kebijakan Kepala Madrasah (${resolvedKebijakan}) ditetapkan dan kasus selesai.`,
      });
      await onUpdated();
    } catch (err) {
      onNotify({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menetapkan kebijakan.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await client.bkDeleteCatatan(catatan.id);
      onNotify({ type: 'ok', text: 'Catatan berhasil dihapus.' });
      await onUpdated();
    } catch (err) {
      onNotify({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menghapus catatan.' });
    } finally {
      setBusy(false);
    }
  };

  const riwayatList: RiwayatPenangananBKRecord[] = catatan.riwayat_penanganan || [];

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-bold text-slate-900 dark:text-slate-100 text-base">{catatan.nama_siswa || 'Siswa'}</h4>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {catatan.nisn} · {catatan.nama_kelas}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Tanggal Kejadian: <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">{catatan.tanggal}</span>
            {catatan.pelapor_nama && ` · Pelapor: ${catatan.pelapor_nama}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`px-2.5 py-1 text-xs font-semibold border rounded-md ${getTierTextClass(
              catatan.jenis,
              catatan.tingkatan
            )}`}
          >
            {getJenisBKLabel(catatan.jenis)} · {catatan.tingkatan}
          </span>

          {isPelanggaran && (
            <span className={`px-2.5 py-1 text-xs font-semibold border rounded-md ${getStageBadgeClass(tahap)}`}>
              {getTahapLabel(tahap)}
            </span>
          )}

          <span
            className={`px-2.5 py-1 text-xs font-semibold border rounded-md ${
              catatan.status_penanganan === 'Selesai'
                ? 'text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900'
                : 'text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900'
            }`}
          >
            {catatan.status_penanganan}
          </span>
        </div>
      </div>

      <div className="space-y-1.5">
        {catatan.kategori_nama && (
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">Kategori: {catatan.kategori_nama}</p>
        )}
        <p className="text-sm text-slate-800 dark:text-slate-200">{catatan.deskripsi_kejadian}</p>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Status Tindak Lanjut Terkini:{' '}
          <strong className="text-slate-900 dark:text-slate-100">{catatan.tindak_lanjut_atau_penghargaan}</strong>
        </p>
      </div>

      {isPelanggaran && (
        <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
          <div
            className={`px-3 py-2 rounded-lg border ${
              tahap === 1
                ? 'border-blue-300 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60'
            }`}
          >
            <div className="text-slate-500 dark:text-slate-400">Tahap 1 · Guru Mapel</div>
            <div className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
              {catatan.jumlah_penanganan_mapel}/3 penanganan
            </div>
          </div>
          <div
            className={`px-3 py-2 rounded-lg border ${
              tahap === 2
                ? 'border-indigo-300 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60'
            }`}
          >
            <div className="text-slate-500 dark:text-slate-400">Tahap 2 · Wali Kelas</div>
            <div className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
              {catatan.jumlah_penanganan_wali}/3 penanganan
            </div>
          </div>
          <div
            className={`px-3 py-2 rounded-lg border ${
              tahap === 3
                ? 'border-purple-300 dark:border-purple-800 bg-purple-50/70 dark:bg-purple-950/40'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60'
            }`}
          >
            <div className="text-slate-500 dark:text-slate-400">Tahap 3 · Guru BK</div>
            <div className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
              {catatan.jumlah_penanganan_bk}/3 penanganan
            </div>
          </div>
        </div>
      )}

      {catatan.kebijakan_kepala && (
        <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 space-y-1">
          <p className="text-xs font-bold text-red-900 dark:text-red-200">
            Kebijakan Resmi Kepala Sekolah/Madrasah: {catatan.kebijakan_kepala}
          </p>
          {catatan.catatan_kepala && <p className="text-sm text-red-800 dark:text-red-300">{catatan.catatan_kepala}</p>}
        </div>
      )}

      {/* Riwayat Penanganan & Tombol Unduh Berita Acara */}
      {isPelanggaran && riwayatList.length > 0 && (
        <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Riwayat Bimbingan &amp; Berita Acara ({riwayatList.length} sesi)
          </p>
          <div className="space-y-2">
            {riwayatList.map((r) => (
              <div
                key={r.id}
                className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {getTahapLabel(r.tahap)} · Penanganan Ke-{r.penanganan_ke} ·{' '}
                    <span className="font-mono font-normal text-slate-600 dark:text-slate-400">{r.tanggal}</span>
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    Petugas: <span className="font-medium text-slate-800 dark:text-slate-200">{r.petugas_nama}</span> ({r.petugas_jabatan})
                  </div>
                  <div className="text-xs text-slate-700 dark:text-slate-300">{r.catatan_pembinaan}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Tindak lanjut: <span className="font-medium text-slate-700 dark:text-slate-300">{r.tindak_lanjut}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => downloadBeritaAcaraDoc(catatan, r)}
                  className="px-3 py-1.5 text-xs font-semibold text-[var(--app-accent-soft-text)] bg-white dark:bg-slate-900 border border-blue-300 dark:border-blue-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-center"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Unduh Berita Acara
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Peringatan batas 3 kali penanganan */}
      {isPelanggaran && isProses && tahap <= 3 && currentCount >= 3 && (
        <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-900 dark:text-amber-200">
          Batas maksimal 3 kali penanganan pada {getTahapLabel(tahap)} telah tercapai.
          {tahap === 3
            ? ' Sesuai alur madrasah, Wali Kelas dapat mengalihkan penanganan ke Kepala Sekolah/Madrasah (Tahap 4).'
            : ` Silakan alihkan laporan penanganan ke ${nextStageTargetLabel}.`}
        </div>
      )}

      {/* Action Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          {canHandleCurrentStage && (
            <button
              type="button"
              onClick={() => {
                setShowHandleForm((v) => !v);
                setShowEscalateBox(false);
              }}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] rounded-lg flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Catat Penanganan Ke-{currentCount + 1} (Maks. 3)
            </button>
          )}

          {canEscalate && (
            <button
              type="button"
              onClick={() => {
                setShowEscalateBox((v) => !v);
                setShowHandleForm(false);
              }}
              className="px-3.5 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/50 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
              Laporkan &amp; Alihkan ke {nextStageTargetLabel}
            </button>
          )}

          {canSetKepalaPolicy && (
            <button
              type="button"
              onClick={() => setShowPolicyForm((v) => !v)}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Laksanakan Pembinaan &amp; Tetapkan Kebijakan
            </button>
          )}
        </div>

        {(allowDelete || isAdmin || (isReporter && tahap === 1)) && (
          <button
            type="button"
            disabled={busy}
            onClick={handleDelete}
            className="px-2.5 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg flex items-center gap-1 whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Hapus
          </button>
        )}
      </div>

      {/* Form Tambah Penanganan */}
      {showHandleForm && canHandleCurrentStage && (
        <form onSubmit={handleSavePenanganan} className="p-4 rounded-xl bg-blue-50/50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 space-y-3">
          <p className="text-xs font-bold text-blue-900 dark:text-blue-200">
            Rekam {getTahapLabel(tahap)} · Penanganan Ke-{currentCount + 1} dari 3
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Tanggal Bimbingan</label>
              <input
                type="date"
                required
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Tindak Lanjut Bimbingan</label>
              <input
                type="text"
                required
                value={tindakLanjut}
                onChange={(e) => setTindakLanjut(e.target.value)}
                placeholder="Misal: Pembinaan lisan & surat pernyataan"
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Catatan Hasil Pembinaan</label>
            <textarea
              required
              rows={2}
              value={pembinaan}
              onChange={(e) => setPembinaan(e.target.value)}
              placeholder="Tuliskan pokok bahasan bimbingan dan komitmen perbaikan siswa..."
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-800 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={selesaikan}
              onChange={(e) => setSelesaikan(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 text-[var(--app-accent)]"
            />
            <span>Siswa berkomitmen berubah dan permasalahan selesai (tutup kasus)</span>
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowHandleForm(false)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-1.5 text-xs font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] rounded-lg"
            >
              {busy ? 'Menyimpan...' : 'Simpan Penanganan'}
            </button>
          </div>
        </form>
      )}

      {/* Box Pengalihan / Eskalasi */}
      {showEscalateBox && canEscalate && (
        <form onSubmit={handleEscalate} className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 space-y-3">
          <p className="text-xs font-bold text-amber-950 dark:text-amber-200">
            Pengalihan Penanganan ke {nextStageTargetLabel}
          </p>
          <textarea
            rows={2}
            value={catatanPengalihan}
            onChange={(e) => setCatatanPengalihan(e.target.value)}
            placeholder={`Tambahkan ringkasan laporan pengalihan untuk ${nextStageTargetLabel} (opsional)...`}
            className="w-full px-3 py-2 text-sm border border-amber-300 dark:border-amber-800 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowEscalateBox(false)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-1.5 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg"
            >
              {busy ? 'Mengalihkan...' : `Kirim Laporan ke ${nextStageTargetLabel}`}
            </button>
          </div>
        </form>
      )}

      {/* Form Kebijakan Kepala Madrasah (Tahap 4) */}
      {showPolicyForm && canSetKepalaPolicy && (
        <form onSubmit={handleSetPolicy} className="p-4 rounded-xl bg-red-50/60 dark:bg-red-950/30 border border-red-200 dark:border-red-900 space-y-3">
          <p className="text-xs font-bold text-red-950 dark:text-red-200">
            Pembinaan Puncak &amp; Kebijakan Resmi Kepala Sekolah/Madrasah
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Tanggal Pembinaan</label>
              <input
                type="date"
                required
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Kebijakan yang Ditetapkan</label>
              <select
                value={kebijakan}
                onChange={(e) => setKebijakan(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {KEBIJAKAN_KEPALA_PRESETS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
                <option value={CUSTOM_POLICY_SENTINEL}>Kebijakan Lainnya (Isi Manual)</option>
              </select>
            </div>
          </div>

          {kebijakan === CUSTOM_POLICY_SENTINEL && (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Tuliskan Kebijakan Manual Kepala Madrasah
              </label>
              <input
                type="text"
                required
                maxLength={200}
                value={customKebijakan}
                onChange={(e) => setCustomKebijakan(e.target.value)}
                placeholder="Misal: Pembinaan khusus bersama orang tua & wajib lapor 2 minggu"
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Isi kolom ini sesuai keputusan resmi pembinaan kepala sekolah/madrasah (maks. 200 karakter).
              </p>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Catatan Pembinaan Kepala Madrasah</label>
            <textarea
              required
              rows={3}
              value={catatanKepala}
              onChange={(e) => setCatatanKepala(e.target.value)}
              placeholder="Tuliskan hasil pembinaan dan pertimbangan kebijakan..."
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowPolicyForm(false)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg"
            >
              {busy ? 'Menyimpan...' : 'Tetapkan Kebijakan & Selesaikan'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

// ==================== 1. SEMUA GURU: INPUT PELANGGARAN & PEMBINAAN TAHAP 1 ====================
export const PelanggaranGuruPanel: React.FC<{
  client: DataClient;
  user: UserRecord;
  waliKelasList: KelasRecord[];
}> = ({ client, user, waliKelasList }) => {
  const [siswaList, setSiswaList] = useState<SiswaRecord[]>([]);
  const [masterList, setMasterList] = useState<MasterKategoriBKRecord[]>([]);
  const [catatanList, setCatatanList] = useState<CatatanBKSiswaRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [siswaSearch, setSiswaSearch] = useState('');
  const [selectedSiswaId, setSelectedSiswaId] = useState('');
  const [tanggal, setTanggal] = useState(getTodayStr());
  const [jenis, setJenis] = useState<JenisBK>('pelanggaran');
  const [tingkatan, setTingkatan] = useState<TingkatanBK>('Ringan');
  const [masterKategoriId, setMasterKategoriId] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [tindakLanjut, setTindakLanjut] = useState('');
  const [statusPenanganan, setStatusPenanganan] = useState<StatusPenangananBK>('Proses');

  const waliKelasIds = useMemo(() => new Set(waliKelasList.map((k) => k.id)), [waliKelasList]);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [s, m, c] = await Promise.all([
        client.bkListSiswa(),
        client.bkListMaster(),
        client.bkListCatatan(),
      ]);
      setSiswaList(s);
      setMasterList(m);
      setCatatanList(c);
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memuat data pembinaan.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const selectedSiswa = siswaList.find((s) => s.id === selectedSiswaId);
  const canInputPrestasiForStudent =
    user.role === 'admin' ||
    isGuruBKUser(user) ||
    (selectedSiswa ? waliKelasIds.has(selectedSiswa.kelas_id) : waliKelasList.length > 0);

  useEffect(() => {
    if (jenis === 'prestasi' && !canInputPrestasiForStudent) {
      setJenis('pelanggaran');
    }
  }, [selectedSiswaId, canInputPrestasiForStudent, jenis]);

  useEffect(() => {
    setTingkatan(
      jenis === 'pelanggaran'
        ? 'Ringan'
        : jenis === 'prestasi'
          ? 'Sekolah'
          : 'Kebersihan & Lingkungan'
    );
    setMasterKategoriId('');
  }, [jenis]);

  const tingkatanOptions =
    jenis === 'pelanggaran'
      ? PELANGGARAN_TINGKATAN
      : jenis === 'prestasi'
        ? PRESTASI_TINGKATAN
        : PERBUATAN_POSITIF_TINGKATAN;
  const matchingMasterItems = useMemo(
    () => masterList.filter((m) => m.jenis === jenis && m.tingkatan === tingkatan),
    [masterList, jenis, tingkatan]
  );

  const filteredStudents = useMemo(() => {
    const q = siswaSearch.trim().toLowerCase();
    if (!q) return siswaList.slice(0, 15);
    return siswaList
      .filter(
        (s) =>
          s.nama_siswa.toLowerCase().includes(q) ||
          s.nisn.toLowerCase().includes(q) ||
          (s.nama_kelas || '').toLowerCase().includes(q)
      )
      .slice(0, 20);
  }, [siswaList, siswaSearch]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSiswa) {
      setMessage({ type: 'err', text: 'Pilih siswa terlebih dahulu.' });
      return;
    }
    if (jenis === 'prestasi' && !isGuruBKUser(user) && user.role !== 'admin' && !waliKelasIds.has(selectedSiswa.kelas_id)) {
      setMessage({
        type: 'err',
        text: 'Prestasi hanya dapat diinput oleh Wali Kelas siswa tersebut atau Guru BK.',
      });
      return;
    }

    setSaving(true);
    setMessage(null);
    try {
      await client.bkCreateCatatan(selectedSiswa, {
        jenis,
        tingkatan,
        master_kategori_id: masterKategoriId || null,
        tanggal,
        deskripsi_kejadian: deskripsi,
        tindak_lanjut_atau_penghargaan: tindakLanjut,
        status_penanganan: jenis === 'pelanggaran' ? statusPenanganan : 'Selesai',
        mulai_tahap: 1,
      });
      setDeskripsi('');
      setTindakLanjut('');
      setMasterKategoriId('');
      setMessage({
        type: 'ok',
        text:
          jenis === 'pelanggaran'
            ? `Pelanggaran ${selectedSiswa.nama_siswa} tercatat (Tahap 1, Penanganan Ke-1/3). Anda dapat langsung mengunduh Berita Acara.`
            : jenis === 'perbuatan_positif'
              ? `Catatan perbuatan positif ${selectedSiswa.nama_siswa} berhasil disimpan.`
              : `Prestasi ${selectedSiswa.nama_siswa} berhasil disimpan.`,
      });
      await loadAll();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan catatan.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Input Pelanggaran, Perbuatan Positif &amp; Penanganan Awal (Tahap 1)</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Seluruh guru dapat mencatat pelanggaran siswa dan melakukan pembinaan Tahap 1 maksimal 3 kali, mengunduh Berita Acara, lalu mengalihkan ke Wali Kelas bila berlanjut, serta mencatat perbuatan positif siswa. Input prestasi khusus untuk Wali Kelas siswa terkait atau Guru BK.
        </p>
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 pb-3 border-b border-slate-200 dark:border-slate-800">
            Form Catatan Siswa
          </h3>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Cari Siswa (Nama / NISN / Kelas)</label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={siswaSearch}
                onChange={(e) => setSiswaSearch(e.target.value)}
                placeholder="Ketik nama, NISN, atau kelas..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)]"
              />
            </div>
            <select
              required
              value={selectedSiswaId}
              onChange={(e) => setSelectedSiswaId(e.target.value)}
              className="mt-2 w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="">-- Pilih Siswa ({filteredStudents.length} hasil) --</option>
              {filteredStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama_siswa} · {s.nama_kelas} ({s.nisn})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Tanggal</label>
              <input
                type="date"
                required
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Jenis Catatan</label>
              <select
                value={jenis}
                onChange={(e) => setJenis(e.target.value as JenisBK)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="pelanggaran">Pelanggaran</option>
                <option value="perbuatan_positif">Catatan Perbuatan Positif</option>
                {canInputPrestasiForStudent && <option value="prestasi">Prestasi (Wali Kelas / BK)</option>}
              </select>
            </div>
          </div>

          {!canInputPrestasiForStudent && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Catatan prestasi hanya dapat diinput oleh Wali Kelas siswa yang bersangkutan atau Guru BK, sedangkan catatan perbuatan positif dapat diinput semua guru.
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                {jenis === 'perbuatan_positif' ? 'Kategori Positif' : 'Tingkatan'}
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
            {jenis === 'pelanggaran' && (
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Status Awal</label>
                <select
                  value={statusPenanganan}
                  onChange={(e) => setStatusPenanganan(e.target.value as StatusPenangananBK)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="Proses">Proses (Dalam Pembinaan)</option>
                  <option value="Selesai">Selesai</option>
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Item dari Katalog (Opsional)</label>
            <select
              value={masterKategoriId}
              onChange={(e) => {
                const id = e.target.value;
                setMasterKategoriId(id);
                const found = matchingMasterItems.find((m) => m.id === id);
                if (found && !deskripsi) {
                  setDeskripsi(found.nama_item);
                }
              }}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="">-- Input Manual / Kejadian Khusus --</option>
              {matchingMasterItems.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nama_item}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              {jenis === 'pelanggaran'
                ? 'Deskripsi Pelanggaran & Pembinaan Ke-1'
                : jenis === 'perbuatan_positif'
                  ? 'Deskripsi Perbuatan Positif'
                  : 'Deskripsi Prestasi'}
            </label>
            <textarea
              required
              rows={3}
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              placeholder={
                jenis === 'perbuatan_positif'
                  ? 'Jelaskan perbuatan positif siswa, misal menjaga kebersihan kelas atau membantu teman...'
                  : 'Jelaskan kronologi kejadian atau capaian prestasi siswa...'
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              {jenis === 'pelanggaran'
                ? 'Tindak Lanjut Penanganan Ke-1'
                : jenis === 'perbuatan_positif'
                  ? 'Bentuk Apresiasi / Catatan Pendukung'
                  : 'Bentuk Penghargaan / Apresiasi'}
            </label>
            <input
              type="text"
              required
              value={tindakLanjut}
              onChange={(e) => setTindakLanjut(e.target.value)}
              placeholder={
                jenis === 'pelanggaran'
                  ? 'Misal: Teguran lisan dan perjanjian tidak mengulangi'
                  : jenis === 'perbuatan_positif'
                    ? 'Misal: Pujian lisan dan poin keteladanan karakter'
                    : 'Misal: Piagam Penghargaan Madrasah'
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 px-4 bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] disabled:opacity-60 text-white text-sm font-semibold rounded-lg"
          >
            {saving
              ? 'Menyimpan...'
              : jenis === 'pelanggaran'
                ? 'Simpan Pelanggaran & Catat Penanganan Ke-1'
                : jenis === 'perbuatan_positif'
                  ? 'Simpan Catatan Perbuatan Positif'
                  : 'Simpan Prestasi Siswa'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-5 py-3.5 flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Daftar Kasus &amp; Penanganan Anda</h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">{catatanList.length} catatan</span>
          </div>

          {loading ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Memuat catatan pembinaan...
            </div>
          ) : catatanList.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Belum ada catatan pelanggaran atau pembinaan yang Anda laporkan.
            </div>
          ) : (
            <div className="space-y-4">
              {catatanList.map((c) => (
                <CaseTimelineCard
                  key={c.id}
                  catatan={c}
                  user={user}
                  client={client}
                  waliKelasIds={waliKelasIds}
                  onUpdated={loadAll}
                  onNotify={setMessage}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ==================== 2. WALI KELAS: PEMBINAAN TAHAP 2, PRESTASI & ESKALASI KE KEPALA ====================
export const WaliKelasBKRiwayatPanel: React.FC<{
  client: DataClient;
  user: UserRecord;
  waliKelasList: KelasRecord[];
}> = ({ client, user, waliKelasList }) => {
  const [selectedKelasId, setSelectedKelasId] = useState(waliKelasList[0]?.id || '');
  const [records, setRecords] = useState<CatatanBKSiswaRecord[]>([]);
  const [siswaKelas, setSiswaKelas] = useState<SiswaRecord[]>([]);
  const [masterList, setMasterList] = useState<MasterKategoriBKRecord[]>([]);
  const [filterTab, setFilterTab] = useState<'semua' | 'tahap2' | 'tahap3_bk' | 'prestasi' | 'positif'>('semua');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Quick input Prestasi form for Wali Kelas
  const [showPrestasiForm, setShowPrestasiForm] = useState(false);
  const [prestasiSiswaId, setPrestasiSiswaId] = useState('');
  const [prestasiTingkatan, setPrestasiTingkatan] = useState<TingkatanBK>('Sekolah');
  const [prestasiTanggal, setPrestasiTanggal] = useState(getTodayStr());
  const [prestasiDeskripsi, setPrestasiDeskripsi] = useState('');
  const [prestasiPenghargaan, setPrestasiPenghargaan] = useState('');
  const [savingPrestasi, setSavingPrestasi] = useState(false);

  const waliKelasIds = useMemo(() => new Set(waliKelasList.map((k) => k.id)), [waliKelasList]);

  const load = async () => {
    if (!selectedKelasId) return;
    setLoading(true);
    try {
      const [notes, siswa, master] = await Promise.all([
        client.waliGetBKRiwayat(selectedKelasId),
        client.waliListSiswa(selectedKelasId),
        client.bkListMaster(),
      ]);
      setRecords(notes);
      setSiswaKelas(siswa);
      setMasterList(master);
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memuat riwayat pembinaan kelas.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [selectedKelasId]);

  const filtered = useMemo(() => {
    if (filterTab === 'tahap2') return records.filter((r) => r.jenis === 'pelanggaran' && r.tahap_saat_ini === 2);
    if (filterTab === 'tahap3_bk') return records.filter((r) => r.jenis === 'pelanggaran' && r.tahap_saat_ini === 3);
    if (filterTab === 'prestasi') return records.filter((r) => r.jenis === 'prestasi');
    if (filterTab === 'positif') return records.filter((r) => r.jenis === 'perbuatan_positif');
    return records;
  }, [records, filterTab]);

  const handleSavePrestasi = async (e: React.FormEvent) => {
    e.preventDefault();
    const s = siswaKelas.find((x) => x.id === prestasiSiswaId);
    if (!s) return;
    setSavingPrestasi(true);
    try {
      await client.bkCreateCatatan(s, {
        jenis: 'prestasi',
        tingkatan: prestasiTingkatan,
        master_kategori_id: null,
        tanggal: prestasiTanggal,
        deskripsi_kejadian: prestasiDeskripsi,
        tindak_lanjut_atau_penghargaan: prestasiPenghargaan,
        status_penanganan: 'Selesai',
      });
      setPrestasiDeskripsi('');
      setPrestasiPenghargaan('');
      setShowPrestasiForm(false);
      setMessage({ type: 'ok', text: `Prestasi ${s.nama_siswa} berhasil ditambahkan.` });
      await load();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan prestasi.' });
    } finally {
      setSavingPrestasi(false);
    }
  };

  const countTahap2 = records.filter((r) => r.jenis === 'pelanggaran' && r.tahap_saat_ini === 2 && r.status_penanganan === 'Proses').length;
  const countTahap3Pending = records.filter(
    (r) => r.jenis === 'pelanggaran' && r.tahap_saat_ini === 3 && r.status_penanganan === 'Proses' && r.jumlah_penanganan_bk >= 1
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Pembinaan Berjenjang &amp; Prestasi Kelas Perwalian</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Tangani laporan pelanggaran dari Guru Mapel (Tahap 2, maks. 3x), unduh Berita Acara, catat prestasi siswa perwalian, atau alihkan kasus ke Guru BK dan Kepala Madrasah.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {waliKelasList.length > 1 && (
            <select
              value={selectedKelasId}
              onChange={(e) => setSelectedKelasId(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              {waliKelasList.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama_kelas}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => setShowPrestasiForm((v) => !v)}
            className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg flex items-center gap-2 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Input Prestasi Siswa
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

      {showPrestasiForm && (
        <form onSubmit={handleSavePrestasi} className="bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900 rounded-xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Input Prestasi Siswa Kelas Perwalian</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Siswa</label>
              <select
                required
                value={prestasiSiswaId}
                onChange={(e) => setPrestasiSiswaId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="">-- Pilih Siswa --</option>
                {siswaKelas.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama_siswa} ({s.nisn})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Tingkatan Prestasi</label>
              <select
                value={prestasiTingkatan}
                onChange={(e) => setPrestasiTingkatan(e.target.value as TingkatanBK)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {PRESTASI_TINGKATAN.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Tanggal</label>
              <input
                type="date"
                required
                value={prestasiTanggal}
                onChange={(e) => setPrestasiTanggal(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Uraian Prestasi</label>
              <input
                type="text"
                required
                value={prestasiDeskripsi}
                onChange={(e) => setPrestasiDeskripsi(e.target.value)}
                placeholder={
                  masterList.find((m) => m.jenis === 'prestasi')?.nama_item || 'Misal: Juara 1 KSM Geografi Kabupaten'
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Penghargaan / Apresiasi</label>
              <input
                type="text"
                required
                value={prestasiPenghargaan}
                onChange={(e) => setPrestasiPenghargaan(e.target.value)}
                placeholder="Misal: Piagam Penghargaan & Pembinaan"
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowPrestasiForm(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingPrestasi}
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
            >
              {savingPrestasi ? 'Menyimpan...' : 'Simpan Prestasi'}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-2">
        {[
          { key: 'semua' as const, label: `Semua Catatan (${records.length})` },
          { key: 'tahap2' as const, label: `Tugas Wali Kelas · Tahap 2 (${countTahap2})` },
          { key: 'tahap3_bk' as const, label: `Dalam Penanganan BK · Siap Alih ke Kepala (${countTahap3Pending})` },
          { key: 'prestasi' as const, label: 'Prestasi Kelas' },
          { key: 'positif' as const, label: 'Perbuatan Positif' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setFilterTab(t.key)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
              filterTab === t.key
                ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          Memuat data pembinaan kelas...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          Belum ada catatan pada filter ini.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((r) => (
            <CaseTimelineCard
              key={r.id}
              catatan={r}
              user={user}
              client={client}
              waliKelasIds={waliKelasIds}
              onUpdated={load}
              onNotify={setMessage}
            />
          ))}
        </div>
      )}
    </div>
  );
};

// ==================== 3. GURU BK: PENANGANAN TAHAP 3, INPUT & MONITORING ====================
export const GuruBKPanel: React.FC<{ client: DataClient; user: UserRecord }> = ({ client, user }) => {
  const [subTab, setSubTab] = useState<'tahap3' | 'input' | 'monitoring'>('tahap3');
  const [siswaList, setSiswaList] = useState<SiswaRecord[]>([]);
  const [masterList, setMasterList] = useState<MasterKategoriBKRecord[]>([]);
  const [catatanList, setCatatanList] = useState<CatatanBKSiswaRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Stage filter on kasus tab
  const [stageFilter, setStageFilter] = useState<'tahap3' | 'semua'>('tahap3');

  // Form states
  const [siswaSearch, setSiswaSearch] = useState('');
  const [selectedSiswaId, setSelectedSiswaId] = useState('');
  const [tanggal, setTanggal] = useState(getTodayStr());
  const [jenis, setJenis] = useState<JenisBK>('pelanggaran');
  const [tingkatan, setTingkatan] = useState<TingkatanBK>('Ringan');
  const [masterKategoriId, setMasterKategoriId] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [tindakLanjut, setTindakLanjut] = useState('');
  const [statusPenanganan, setStatusPenanganan] = useState<StatusPenangananBK>('Proses');

  // Monitoring filters
  const [filterKelas, setFilterKelas] = useState('');
  const [filterJenis, setFilterJenis] = useState<'' | JenisBK>('');
  const [filterTingkatan, setFilterTingkatan] = useState('');
  const [monitorSearch, setMonitorSearch] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [s, m, c] = await Promise.all([
        client.bkListSiswa(),
        client.bkListMaster(),
        client.bkListCatatan(),
      ]);
      setSiswaList(s);
      setMasterList(m);
      setCatatanList(c);
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memuat data BK.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const tingkatanOptions =
    jenis === 'pelanggaran'
      ? PELANGGARAN_TINGKATAN
      : jenis === 'prestasi'
        ? PRESTASI_TINGKATAN
        : PERBUATAN_POSITIF_TINGKATAN;

  useEffect(() => {
    setTingkatan(
      jenis === 'pelanggaran'
        ? 'Ringan'
        : jenis === 'prestasi'
          ? 'Sekolah'
          : 'Kebersihan & Lingkungan'
    );
    setMasterKategoriId('');
  }, [jenis]);

  const matchingMasterItems = useMemo(
    () => masterList.filter((m) => m.jenis === jenis && m.tingkatan === tingkatan),
    [masterList, jenis, tingkatan]
  );

  const filteredStudentsForPicker = useMemo(() => {
    const q = siswaSearch.trim().toLowerCase();
    if (!q) return siswaList.slice(0, 12);
    return siswaList
      .filter(
        (s) =>
          s.nama_siswa.toLowerCase().includes(q) ||
          s.nisn.toLowerCase().includes(q) ||
          (s.nama_kelas || '').toLowerCase().includes(q)
      )
      .slice(0, 15);
  }, [siswaList, siswaSearch]);

  const selectedSiswa = siswaList.find((s) => s.id === selectedSiswaId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSiswa) {
      setMessage({ type: 'err', text: 'Pilih siswa terlebih dahulu.' });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      await client.bkCreateCatatan(selectedSiswa, {
        jenis,
        tingkatan,
        master_kategori_id: masterKategoriId || null,
        tanggal,
        deskripsi_kejadian: deskripsi,
        tindak_lanjut_atau_penghargaan: tindakLanjut,
        status_penanganan: jenis === 'pelanggaran' ? statusPenanganan : 'Selesai',
        mulai_tahap: 3,
      });
      setDeskripsi('');
      setTindakLanjut('');
      setMasterKategoriId('');
      setMessage({
        type: 'ok',
        text: `Catatan ${getJenisBKLabel(jenis)} untuk ${selectedSiswa.nama_siswa} berhasil disimpan.`,
      });
      await loadAll();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan catatan BK.' });
    } finally {
      setSaving(false);
    }
  };

  const tahap3List = useMemo(
    () =>
      stageFilter === 'tahap3'
        ? catatanList.filter((c) => c.jenis === 'pelanggaran' && c.tahap_saat_ini === 3)
        : catatanList,
    [catatanList, stageFilter]
  );

  const kelasOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of siswaList) {
      if (s.kelas_id && s.nama_kelas) map.set(s.kelas_id, s.nama_kelas);
    }
    return Array.from(map.entries()).map(([id, nama]) => ({ id, nama }));
  }, [siswaList]);

  const monitoringRows = useMemo(() => {
    const q = monitorSearch.trim().toLowerCase();
    return siswaList
      .filter((s) => {
        if (filterKelas && s.kelas_id !== filterKelas) return false;
        if (q && !s.nama_siswa.toLowerCase().includes(q) && !s.nisn.toLowerCase().includes(q)) return false;
        return true;
      })
      .map((s) => {
        const notes = catatanList.filter((c) => c.siswa_id === s.id);
        const ringan = notes.filter((n) => n.jenis === 'pelanggaran' && n.tingkatan === 'Ringan').length;
        const sedang = notes.filter((n) => n.jenis === 'pelanggaran' && n.tingkatan === 'Sedang').length;
        const berat = notes.filter((n) => n.jenis === 'pelanggaran' && n.tingkatan === 'Berat').length;
        const prestasi = notes.filter((n) => n.jenis === 'prestasi').length;
        const positif = notes.filter((n) => n.jenis === 'perbuatan_positif').length;
        const proses = notes.filter((n) => n.status_penanganan === 'Proses').length;
        return { siswa: s, ringan, sedang, berat, prestasi, positif, proses, notes };
      })
      .filter((row) => {
        if (filterJenis === 'pelanggaran' && row.ringan + row.sedang + row.berat === 0) return false;
        if (filterJenis === 'prestasi' && row.prestasi === 0) return false;
        if (filterJenis === 'perbuatan_positif' && row.positif === 0) return false;
        if (filterTingkatan) return row.notes.some((n) => n.tingkatan === filterTingkatan);
        return true;
      });
  }, [siswaList, catatanList, filterKelas, filterJenis, filterTingkatan, monitorSearch]);

  const emptySet = useMemo(() => new Set<string>(), []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Bimbingan Konseling (Tahap 3, Prestasi, Positif &amp; Monitoring)</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Tangani laporan pelanggaran dari Wali Kelas pada Tahap 3 (maks. 3 kali), unduh Berita Acara Bimbingan, serta kelola prestasi, perbuatan positif, dan monitoring kesiswaan sesuai kelas binaan.
          </p>
        </div>
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 self-start">
          <button
            type="button"
            onClick={() => setSubTab('tahap3')}
            className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              subTab === 'tahap3'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Penanganan Tahap 3 ({catatanList.filter((c) => c.jenis === 'pelanggaran' && c.tahap_saat_ini === 3 && c.status_penanganan === 'Proses').length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('input')}
            className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              subTab === 'input'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Input Pelanggaran, Prestasi &amp; Positif
          </button>
          <button
            type="button"
            onClick={() => setSubTab('monitoring')}
            className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              subTab === 'monitoring'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Monitoring Kesiswaan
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

      {subTab === 'tahap3' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setStageFilter('tahap3')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg border ${
                stageFilter === 'tahap3'
                  ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
              }`}
            >
              Kasus Tahap 3 (Dari Wali Kelas / BK)
            </button>
            <button
              type="button"
              onClick={() => setStageFilter('semua')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg border ${
                stageFilter === 'semua'
                  ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
              }`}
            >
              Semua Kasus &amp; Prestasi ({catatanList.length})
            </button>
          </div>

          {loading ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Memuat kasus BK...
            </div>
          ) : tahap3List.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Tidak ada kasus pada tampilan ini.
            </div>
          ) : (
            <div className="space-y-4">
              {tahap3List.map((c) => (
                <CaseTimelineCard
                  key={c.id}
                  catatan={c}
                  user={user}
                  client={client}
                  waliKelasIds={emptySet}
                  onUpdated={loadAll}
                  onNotify={setMessage}
                  allowDelete
                />
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'input' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleSubmit} className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 pb-3 border-b border-slate-200 dark:border-slate-800">
              Form Input Catatan BK &amp; Prestasi
            </h3>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Cari Siswa (Nama / NISN / Kelas)</label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={siswaSearch}
                  onChange={(e) => setSiswaSearch(e.target.value)}
                  placeholder="Ketik nama, NISN, atau kelas..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)]"
                />
              </div>
              <select
                required
                value={selectedSiswaId}
                onChange={(e) => setSelectedSiswaId(e.target.value)}
                className="mt-2 w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="">-- Pilih Siswa ({filteredStudentsForPicker.length} hasil) --</option>
                {filteredStudentsForPicker.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama_siswa} · {s.nama_kelas} ({s.nisn})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Tanggal</label>
                <input
                  type="date"
                  required
                  value={tanggal}
                  onChange={(e) => setTanggal(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Jenis Catatan</label>
                <select
                  value={jenis}
                  onChange={(e) => setJenis(e.target.value as JenisBK)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="pelanggaran">Pelanggaran</option>
                  <option value="prestasi">Prestasi</option>
                  <option value="perbuatan_positif">Catatan Perbuatan Positif</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {jenis === 'perbuatan_positif' ? 'Kategori Positif' : 'Tingkatan'}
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
              {jenis === 'pelanggaran' && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Status Penanganan</label>
                  <select
                    value={statusPenanganan}
                    onChange={(e) => setStatusPenanganan(e.target.value as StatusPenangananBK)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Proses">Proses</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Item dari Katalog (Opsional)</label>
              <select
                value={masterKategoriId}
                onChange={(e) => {
                  const id = e.target.value;
                  setMasterKategoriId(id);
                  const found = matchingMasterItems.find((m) => m.id === id);
                  if (found && !deskripsi) setDeskripsi(found.nama_item);
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="">-- Input Manual / Kejadian Khusus --</option>
                {matchingMasterItems.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nama_item}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                {jenis === 'pelanggaran'
                  ? 'Deskripsi Kejadian Pelanggaran'
                  : jenis === 'perbuatan_positif'
                    ? 'Deskripsi Perbuatan Positif'
                    : 'Deskripsi Prestasi'}
              </label>
              <textarea
                required
                rows={3}
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
                placeholder="Jelaskan kronologi kejadian, perbuatan positif, atau pencapaian siswa..."
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                {jenis === 'pelanggaran'
                  ? 'Tindak Lanjut Konseling'
                  : jenis === 'perbuatan_positif'
                    ? 'Bentuk Apresiasi / Catatan Pendukung'
                    : 'Bentuk Penghargaan / Apresiasi'}
              </label>
              <input
                type="text"
                required
                value={tindakLanjut}
                onChange={(e) => setTindakLanjut(e.target.value)}
                placeholder={
                  jenis === 'pelanggaran'
                    ? 'Misal: Konseling individu & komitmen tertulis'
                    : jenis === 'perbuatan_positif'
                      ? 'Misal: Apresiasi karakter positif & keteladanan'
                      : 'Misal: Piagam Penghargaan'
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)]"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 px-4 bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] disabled:opacity-60 text-white text-sm font-semibold rounded-lg"
            >
              {saving ? 'Menyimpan Catatan...' : 'Simpan Catatan BK'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            {catatanList.slice(0, 8).map((c) => (
              <CaseTimelineCard
                key={c.id}
                catatan={c}
                user={user}
                client={client}
                waliKelasIds={emptySet}
                onUpdated={loadAll}
                onNotify={setMessage}
                allowDelete
              />
            ))}
          </div>
        </div>
      )}

      {subTab === 'monitoring' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={monitorSearch}
                onChange={(e) => setMonitorSearch(e.target.value)}
                placeholder="Cari siswa atau NISN..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <select
              value={filterKelas}
              onChange={(e) => setFilterKelas(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="">Semua Kelas</option>
              {kelasOptions.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama}
                </option>
              ))}
            </select>
            <select
              value={filterJenis}
              onChange={(e) => {
                setFilterJenis(e.target.value as '' | JenisBK);
                setFilterTingkatan('');
              }}
              className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="">Semua Kategori</option>
              <option value="pelanggaran">Hanya Pelanggaran</option>
              <option value="prestasi">Hanya Prestasi</option>
              <option value="perbuatan_positif">Hanya Perbuatan Positif</option>
            </select>
            <select
              value={filterTingkatan}
              onChange={(e) => setFilterTingkatan(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="">Semua Tingkatan</option>
              {[...PELANGGARAN_TINGKATAN, ...PRESTASI_TINGKATAN, ...PERBUATAN_POSITIF_TINGKATAN].map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-4 font-medium">NISN</th>
                    <th className="py-3 px-4 font-medium">Nama Siswa</th>
                    <th className="py-3 px-4 font-medium">Kelas</th>
                    <th className="py-3 px-4 font-medium">Ringan</th>
                    <th className="py-3 px-4 font-medium">Sedang</th>
                    <th className="py-3 px-4 font-medium">Berat</th>
                    <th className="py-3 px-4 font-medium">Prestasi</th>
                    <th className="py-3 px-4 font-medium">Positif</th>
                    <th className="py-3 px-4 font-medium text-right">Dalam Proses</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {monitoringRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-500 dark:text-slate-400">
                        Tidak ada siswa yang sesuai filter monitoring.
                      </td>
                    </tr>
                  ) : (
                    monitoringRows.map((row) => (
                      <tr key={row.siswa.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                        <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">{row.siswa.nisn}</td>
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{row.siswa.nama_siswa}</td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{row.siswa.nama_kelas}</td>
                        <td className="py-3 px-4 font-mono tabular-nums text-amber-700 dark:text-amber-400">{row.ringan}</td>
                        <td className="py-3 px-4 font-mono tabular-nums text-orange-700 dark:text-orange-400">{row.sedang}</td>
                        <td className="py-3 px-4 font-mono tabular-nums text-red-700 dark:text-red-400">{row.berat}</td>
                        <td className="py-3 px-4 font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{row.prestasi}</td>
                        <td className="py-3 px-4 font-mono tabular-nums text-blue-700 dark:text-blue-400">{row.positif}</td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                          {row.proses > 0 ? (
                            <span className="text-amber-700 dark:text-amber-400 font-semibold">{row.proses} kasus</span>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-500">0</span>
                          )}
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

// ==================== 4. KEPALA SEKOLAH / MADRASAH: PEMBINAAN PUNCAK (TAHAP 4) ====================
export const KepalaMadrasahPanel: React.FC<{ client: DataClient; user: UserRecord }> = ({ client, user }) => {
  const [catatanList, setCatatanList] = useState<CatatanBKSiswaRecord[]>([]);
  const [tab, setTab] = useState<'tahap4_proses' | 'selesai' | 'semua'>('tahap4_proses');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      setCatatanList(await client.bkListCatatan());
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memuat data pembinaan.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const emptySet = useMemo(() => new Set<string>(), []);

  const tahap4Pending = useMemo(
    () => catatanList.filter((c) => c.jenis === 'pelanggaran' && c.tahap_saat_ini === 4 && c.status_penanganan === 'Proses'),
    [catatanList]
  );
  const selesaiPolicy = useMemo(
    () => catatanList.filter((c) => c.jenis === 'pelanggaran' && Boolean(c.kebijakan_kepala)),
    [catatanList]
  );

  const displayed = useMemo(() => {
    if (tab === 'tahap4_proses') return tahap4Pending;
    if (tab === 'selesai') return selesaiPolicy;
    return catatanList;
  }, [tab, tahap4Pending, selesaiPolicy, catatanList]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Pembinaan Puncak &amp; Kebijakan Kepala Madrasah (Tahap 4)</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Laksanakan pembinaan terhadap siswa yang dialihkan dari Guru BK/Wali Kelas, tinjau seluruh Berita Acara Tahap 1–3, dan tetapkan kebijakan resmi (Skorsing, Menyerahkan Sementara kepada Orang Tua, Mutasi, atau Kebijakan Lainnya yang diisi secara manual).
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Menunggu Pembinaan Kepala (Tahap 4)</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-red-700 dark:text-red-400">{tahap4Pending.length}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Kebijakan Kepala Telah Ditetapkan</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{selesaiPolicy.length}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Prestasi Tercatat</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {catatanList.filter((c) => c.jenis === 'prestasi').length}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Perbuatan Positif</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
            {catatanList.filter((c) => c.jenis === 'perbuatan_positif').length}
          </div>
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

      <div className="flex flex-wrap gap-2">
        {[
          { key: 'tahap4_proses' as const, label: `Perlu Pembinaan & Kebijakan (${tahap4Pending.length})` },
          { key: 'selesai' as const, label: `Kebijakan Ditetapkan (${selesaiPolicy.length})` },
          { key: 'semua' as const, label: `Semua Catatan Pembinaan, Prestasi & Positif (${catatanList.length})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg border whitespace-nowrap ${
              tab === t.key
                ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          Memuat data pembinaan puncak...
        </div>
      ) : displayed.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500 dark:text-slate-400 flex flex-col items-center gap-2">
          <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
          <span>Tidak ada kasus yang menunggu kebijakan pada tab ini.</span>
        </div>
      ) : (
        <div className="space-y-4">
          {displayed.map((c) => (
            <CaseTimelineCard
              key={c.id}
              catatan={c}
              user={user}
              client={client}
              waliKelasIds={emptySet}
              onUpdated={load}
              onNotify={setMessage}
            />
          ))}
        </div>
      )}
    </div>
  );
};
