import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Search,
  Trash2,
} from 'lucide-react';
import type { DataClient } from '../lib/dataClient';
import type {
  CatatanBKSiswaRecord,
  JenisBK,
  JenisNilai,
  KelasRecord,
  MasterKategoriBKRecord,
  MataPelajaranRecord,
  SemesterType,
  SiswaRecord,
  StatusAbsensi,
  StatusPenangananBK,
  TingkatanBK,
} from '../types';

const STATUS_ABSENSI_OPTIONS: StatusAbsensi[] = ['Hadir', 'Sakit', 'Izin', 'Alpa'];
const PELANGGARAN_TINGKATAN: TingkatanBK[] = ['Ringan', 'Sedang', 'Berat'];
const PRESTASI_TINGKATAN: TingkatanBK[] = [
  'Sekolah',
  'Kabupaten/Kota',
  'Provinsi',
  'Nasional/Internasional',
];

function getTodayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function getTierTextClass(jenis: JenisBK, tingkatan: string): string {
  if (jenis === 'prestasi')
    return 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900';
  if (tingkatan === 'Berat')
    return 'text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900';
  if (tingkatan === 'Sedang')
    return 'text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-950/50 border-orange-200 dark:border-orange-900';
  return 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900';
}

// ==================== 1. WALI KELAS: ABSENSI HARIAN ====================
export const WaliKelasAbsensiPanel: React.FC<{
  client: DataClient;
  waliKelasList: KelasRecord[];
}> = ({ client, waliKelasList }) => {
  const [selectedKelasId, setSelectedKelasId] = useState(waliKelasList[0]?.id || '');
  const [tanggal, setTanggal] = useState(getTodayStr());
  const [siswaList, setSiswaList] = useState<SiswaRecord[]>([]);
  const [rows, setRows] = useState<Record<string, { status: StatusAbsensi; keterangan: string }>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const selectedKelas = waliKelasList.find((k) => k.id === selectedKelasId) || waliKelasList[0];

  const loadData = async () => {
    if (!selectedKelas) return;
    setLoading(true);
    setMessage(null);
    try {
      const [siswa, absensi] = await Promise.all([
        client.waliListSiswa(selectedKelas.id),
        client.waliGetAbsensi(selectedKelas.id, tanggal),
      ]);
      setSiswaList(siswa);
      const absMap = new Map(absensi.map((a) => [a.siswa_id, a]));
      const next: Record<string, { status: StatusAbsensi; keterangan: string }> = {};
      for (const s of siswa) {
        const existing = absMap.get(s.id);
        next[s.id] = {
          status: existing ? existing.status : 'Hadir',
          keterangan: existing ? existing.keterangan : '',
        };
      }
      setRows(next);
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memuat absensi wali kelas.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [selectedKelasId, tanggal]);

  const markAllPresent = () => {
    const next: Record<string, { status: StatusAbsensi; keterangan: string }> = {};
    for (const s of siswaList) {
      next[s.id] = { status: 'Hadir', keterangan: rows[s.id]?.keterangan || '' };
    }
    setRows(next);
  };

  const handleSave = async () => {
    if (!selectedKelas) return;
    setSaving(true);
    setMessage(null);
    try {
      const entries = siswaList.map((s) => ({
        siswa_id: s.id,
        status: rows[s.id]?.status || 'Hadir',
        keterangan: rows[s.id]?.keterangan || '',
      }));
      await client.waliSaveAbsensi(selectedKelas, tanggal, entries);
      setMessage({ type: 'ok', text: `Absensi harian kelas ${selectedKelas.nama_kelas} tanggal ${tanggal} tersimpan.` });
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan absensi.' });
    } finally {
      setSaving(false);
    }
  };

  if (!selectedKelas) {
    return (
      <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-600 dark:text-slate-400">
        Anda belum ditugaskan sebagai Wali Kelas.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Absensi Harian Wali Kelas</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Catat kehadiran harian peserta didik untuk kelas perwalian Anda.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={markAllPresent}
            disabled={siswaList.length === 0}
            className="px-3.5 py-2 text-sm font-medium text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/50 flex items-center gap-2 whitespace-nowrap"
          >
            <CheckCircle2 className="w-4 h-4" />
            Tandai Semua Hadir
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || siswaList.length === 0}
            className="px-4 py-2 text-sm font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] disabled:opacity-60 rounded-lg whitespace-nowrap"
          >
            {saving ? 'Menyimpan...' : 'Simpan Absensi'}
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Kelas Perwalian</label>
          <select
            value={selectedKelas.id}
            onChange={(e) => setSelectedKelasId(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            {waliKelasList.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama_kelas} ({k.tahun_ajaran})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Tanggal</label>
          <input
            type="date"
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono tabular-nums"
          />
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

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4 font-medium w-12">No</th>
                <th className="py-3 px-4 font-medium">NISN</th>
                <th className="py-3 px-4 font-medium">Nama Siswa</th>
                <th className="py-3 px-4 font-medium">Status Kehadiran</th>
                <th className="py-3 px-4 font-medium">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Memuat daftar siswa...
                  </td>
                </tr>
              ) : siswaList.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Belum ada siswa terdaftar di kelas ini.
                  </td>
                </tr>
              ) : (
                siswaList.map((s, idx) => {
                  const cur = rows[s.id] || { status: 'Hadir', keterangan: '' };
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                      <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">{idx + 1}</td>
                      <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">{s.nisn}</td>
                      <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">{s.nama_siswa}</td>
                      <td className="py-2.5 px-4">
                        <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
                          {STATUS_ABSENSI_OPTIONS.map((st) => {
                            const active = cur.status === st;
                            const activeCls =
                              st === 'Hadir'
                                ? 'bg-emerald-700 text-white'
                                : st === 'Sakit'
                                  ? 'bg-amber-600 text-white'
                                  : st === 'Izin'
                                    ? 'bg-[var(--app-accent)] text-white'
                                    : 'bg-red-700 text-white';
                            return (
                              <button
                                key={st}
                                type="button"
                                onClick={() => setRows((p) => ({ ...p, [s.id]: { ...cur, status: st } }))}
                                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                                  active
                                    ? activeCls
                                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                }`}
                              >
                                {st}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <input
                          type="text"
                          value={cur.keterangan}
                          onChange={(e) =>
                            setRows((p) => ({ ...p, [s.id]: { ...cur, keterangan: e.target.value } }))
                          }
                          placeholder="Catatan opsional..."
                          className="w-full min-w-[160px] px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)]"
                        />
                      </td>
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

// ==================== 2. WALI KELAS: RIWAYAT BK (READ-ONLY) ====================
export const WaliKelasBKRiwayatPanel: React.FC<{
  client: DataClient;
  waliKelasList: KelasRecord[];
}> = ({ client, waliKelasList }) => {
  const [selectedKelasId, setSelectedKelasId] = useState(waliKelasList[0]?.id || '');
  const [records, setRecords] = useState<CatatanBKSiswaRecord[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedKelasId) return;
    setLoading(true);
    client
      .waliGetBKRiwayat(selectedKelasId)
      .then(setRecords)
      .catch(() => setRecords([]))
      .finally(() => setLoading(false));
  }, [selectedKelasId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Riwayat Catatan BK Kelas Perwalian</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Pemantauan read-only catatan pelanggaran dan prestasi siswa di kelas perwalian Anda.
          </p>
        </div>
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
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4 font-medium">Tanggal</th>
                <th className="py-3 px-4 font-medium">Siswa</th>
                <th className="py-3 px-4 font-medium">Kategori &amp; Tingkatan</th>
                <th className="py-3 px-4 font-medium">Deskripsi Kejadian</th>
                <th className="py-3 px-4 font-medium">Tindak Lanjut / Penghargaan</th>
                <th className="py-3 px-4 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Memuat riwayat BK...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Belum ada catatan pelanggaran atau prestasi pada kelas ini.
                  </td>
                </tr>
              ) : (
                records.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">{r.tanggal}</td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{r.nama_siswa}</div>
                      <div className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">{r.nisn}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 text-xs font-medium border rounded-md ${getTierTextClass(
                          r.jenis,
                          r.tingkatan
                        )}`}
                      >
                        {r.jenis === 'prestasi' ? 'Prestasi' : 'Pelanggaran'} · {r.tingkatan}
                      </span>
                      {r.kategori_nama && <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">{r.kategori_nama}</div>}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 max-w-xs">{r.deskripsi_kejadian}</td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 max-w-xs">{r.tindak_lanjut_atau_penghargaan}</td>
                    <td className="py-3 px-4 text-xs font-medium">
                      <span className={r.status_penanganan === 'Selesai' ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}>
                        {r.status_penanganan}
                      </span>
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

// ==================== 3. GURU MAPEL: ABSENSI MATA PELAJARAN ====================
export const GuruMapelAbsensiPanel: React.FC<{
  client: DataClient;
  mapelList: MataPelajaranRecord[];
}> = ({ client, mapelList }) => {
  const [selectedMapelId, setSelectedMapelId] = useState(mapelList[0]?.id || '');
  const [tanggal, setTanggal] = useState(getTodayStr());
  const [pertemuanKe, setPertemuanKe] = useState(1);
  const [siswaList, setSiswaList] = useState<SiswaRecord[]>([]);
  const [rows, setRows] = useState<Record<string, { status: StatusAbsensi; keterangan: string }>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const selectedMapel = mapelList.find((m) => m.id === selectedMapelId) || mapelList[0];

  useEffect(() => {
    if (!selectedMapel) return;
    setLoading(true);
    setMessage(null);
    Promise.all([
      client.mapelListSiswa(selectedMapel),
      client.mapelGetAbsensi(selectedMapel.id, tanggal, pertemuanKe),
    ])
      .then(([siswa, absensi]) => {
        setSiswaList(siswa);
        const absMap = new Map(absensi.map((a) => [a.siswa_id, a]));
        const next: Record<string, { status: StatusAbsensi; keterangan: string }> = {};
        for (const s of siswa) {
          const ex = absMap.get(s.id);
          next[s.id] = { status: ex ? ex.status : 'Hadir', keterangan: ex ? ex.keterangan : '' };
        }
        setRows(next);
      })
      .catch((err) => {
        setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memuat absensi mapel.' });
      })
      .finally(() => setLoading(false));
  }, [selectedMapelId, tanggal, pertemuanKe]);

  const markAllPresent = () => {
    const next: Record<string, { status: StatusAbsensi; keterangan: string }> = {};
    for (const s of siswaList) {
      next[s.id] = { status: 'Hadir', keterangan: rows[s.id]?.keterangan || '' };
    }
    setRows(next);
  };

  const handleSave = async () => {
    if (!selectedMapel) return;
    setSaving(true);
    setMessage(null);
    try {
      const entries = siswaList.map((s) => ({
        siswa_id: s.id,
        status: rows[s.id]?.status || 'Hadir',
        keterangan: rows[s.id]?.keterangan || '',
      }));
      await client.mapelSaveAbsensi(selectedMapel, tanggal, pertemuanKe, entries);
      setMessage({
        type: 'ok',
        text: `Absensi ${selectedMapel.nama_mapel} (${selectedMapel.nama_kelas}) pertemuan ke-${pertemuanKe} tersimpan.`,
      });
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan absensi.' });
    } finally {
      setSaving(false);
    }
  };

  if (!selectedMapel) {
    return (
      <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-600 dark:text-slate-400">
        Belum ada mata pelajaran yang Anda ampu.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Absensi Mata Pelajaran</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Rekam kehadiran siswa per pertemuan tatap muka pada mata pelajaran yang Anda ampu.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={markAllPresent}
            disabled={siswaList.length === 0}
            className="px-3.5 py-2 text-sm font-medium text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/50 flex items-center gap-2 whitespace-nowrap"
          >
            <CheckCircle2 className="w-4 h-4" />
            Tandai Semua Hadir
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || siswaList.length === 0}
            className="px-4 py-2 text-sm font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] disabled:opacity-60 rounded-lg whitespace-nowrap"
          >
            {saving ? 'Menyimpan...' : 'Simpan Absensi'}
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Mata Pelajaran &amp; Kelas</label>
          <select
            value={selectedMapel.id}
            onChange={(e) => setSelectedMapelId(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            {mapelList.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nama_mapel} — {m.nama_kelas} ({m.hari || 'Jadwal fleksibel'})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Tanggal Pertemuan</label>
          <input
            type="date"
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono tabular-nums"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Pertemuan Ke-</label>
          <input
            type="number"
            min={1}
            max={100}
            value={pertemuanKe}
            onChange={(e) => setPertemuanKe(Math.max(1, Number(e.target.value || 1)))}
            className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono tabular-nums"
          />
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

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4 font-medium w-12">No</th>
                <th className="py-3 px-4 font-medium">NISN</th>
                <th className="py-3 px-4 font-medium">Nama Siswa</th>
                <th className="py-3 px-4 font-medium">Status Kehadiran</th>
                <th className="py-3 px-4 font-medium">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Memuat siswa...
                  </td>
                </tr>
              ) : siswaList.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Tidak ada siswa pada kelas ini.
                  </td>
                </tr>
              ) : (
                siswaList.map((s, idx) => {
                  const cur = rows[s.id] || { status: 'Hadir', keterangan: '' };
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                      <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">{idx + 1}</td>
                      <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">{s.nisn}</td>
                      <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">{s.nama_siswa}</td>
                      <td className="py-2.5 px-4">
                        <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
                          {STATUS_ABSENSI_OPTIONS.map((st) => {
                            const active = cur.status === st;
                            const activeCls =
                              st === 'Hadir'
                                ? 'bg-emerald-700 text-white'
                                : st === 'Sakit'
                                  ? 'bg-amber-600 text-white'
                                  : st === 'Izin'
                                    ? 'bg-[var(--app-accent)] text-white'
                                    : 'bg-red-700 text-white';
                            return (
                              <button
                                key={st}
                                type="button"
                                onClick={() => setRows((p) => ({ ...p, [s.id]: { ...cur, status: st } }))}
                                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                                  active
                                    ? activeCls
                                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                }`}
                              >
                                {st}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <input
                          type="text"
                          value={cur.keterangan}
                          onChange={(e) =>
                            setRows((p) => ({ ...p, [s.id]: { ...cur, keterangan: e.target.value } }))
                          }
                          placeholder="Catatan..."
                          className="w-full min-w-[160px] px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)]"
                        />
                      </td>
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

// ==================== 4. GURU MAPEL: INPUT DAFTAR NILAI ====================
export const GuruMapelNilaiPanel: React.FC<{
  client: DataClient;
  mapelList: MataPelajaranRecord[];
}> = ({ client, mapelList }) => {
  const [selectedMapelId, setSelectedMapelId] = useState(mapelList[0]?.id || '');
  const [semester, setSemester] = useState<SemesterType>('Ganjil');
  const [siswaList, setSiswaList] = useState<SiswaRecord[]>([]);
  const [scores, setScores] = useState<Record<string, Record<JenisNilai, string>>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const selectedMapel = mapelList.find((m) => m.id === selectedMapelId) || mapelList[0];

  useEffect(() => {
    if (!selectedMapel) return;
    setLoading(true);
    setMessage(null);
    Promise.all([
      client.mapelListSiswa(selectedMapel),
      client.mapelGetNilai(selectedMapel.id, semester),
    ])
      .then(([siswa, nilai]) => {
        setSiswaList(siswa);
        const next: Record<string, Record<JenisNilai, string>> = {};
        for (const s of siswa) {
          next[s.id] = { Tugas: '', UH: '', UTS: '', UAS: '' };
        }
        for (const n of nilai) {
          if (next[n.siswa_id]) {
            next[n.siswa_id][n.jenis_nilai] = String(n.skor);
          }
        }
        setScores(next);
      })
      .catch((err) => {
        setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memuat daftar nilai.' });
      })
      .finally(() => setLoading(false));
  }, [selectedMapelId, semester]);

  const handleScoreChange = (siswaId: string, jenis: JenisNilai, val: string) => {
    setScores((prev) => ({
      ...prev,
      [siswaId]: {
        ...(prev[siswaId] || { Tugas: '', UH: '', UTS: '', UAS: '' }),
        [jenis]: val,
      },
    }));
  };

  const handleSave = async () => {
    if (!selectedMapel) return;
    setSaving(true);
    setMessage(null);
    try {
      const entries: { siswa_id: string; jenis_nilai: JenisNilai; skor: number }[] = [];
      for (const s of siswaList) {
        const sc = scores[s.id];
        if (!sc) continue;
        for (const jenis of ['Tugas', 'UH', 'UTS', 'UAS'] as JenisNilai[]) {
          const raw = sc[jenis];
          if (raw !== '') {
            const num = Number(raw);
            if (!Number.isNaN(num) && num >= 0 && num <= 100) {
              entries.push({ siswa_id: s.id, jenis_nilai: jenis, skor: num });
            }
          }
        }
      }
      await client.mapelSaveNilai(selectedMapel, semester, entries);
      setMessage({
        type: 'ok',
        text: `Daftar nilai ${selectedMapel.nama_mapel} (${selectedMapel.nama_kelas}) semester ${semester} berhasil disimpan.`,
      });
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan daftar nilai.' });
    } finally {
      setSaving(false);
    }
  };

  if (!selectedMapel) {
    return (
      <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-600 dark:text-slate-400">
        Belum ada mata pelajaran yang Anda ampu.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Input Daftar Nilai Mata Pelajaran</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Masukkan nilai Tugas, Ulangan Harian (UH), UTS, dan UAS (skala 0–100). Rata-rata dihitung otomatis.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || siswaList.length === 0}
          className="px-4 py-2 text-sm font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] disabled:opacity-60 rounded-lg whitespace-nowrap self-start"
        >
          {saving ? 'Menyimpan...' : 'Simpan Daftar Nilai'}
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Mata Pelajaran &amp; Kelas</label>
          <select
            value={selectedMapel.id}
            onChange={(e) => setSelectedMapelId(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            {mapelList.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nama_mapel} — {m.nama_kelas}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Semester</label>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
            {(['Ganjil', 'Genap'] as SemesterType[]).map((sem) => (
              <button
                key={sem}
                type="button"
                onClick={() => setSemester(sem)}
                className={`px-3.5 py-1 text-sm font-medium rounded-md transition-colors ${
                  semester === sem
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {sem}
              </button>
            ))}
          </div>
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

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4 font-medium">NISN</th>
                <th className="py-3 px-4 font-medium">Nama Siswa</th>
                <th className="py-3 px-4 font-medium text-right w-28">Tugas</th>
                <th className="py-3 px-4 font-medium text-right w-28">UH</th>
                <th className="py-3 px-4 font-medium text-right w-28">UTS</th>
                <th className="py-3 px-4 font-medium text-right w-28">UAS</th>
                <th className="py-3 px-4 font-medium text-right w-32">Rata-rata Akhir</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Memuat daftar nilai...
                  </td>
                </tr>
              ) : siswaList.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Belum ada siswa di kelas ini.
                  </td>
                </tr>
              ) : (
                siswaList.map((s) => {
                  const sc = scores[s.id] || { Tugas: '', UH: '', UTS: '', UAS: '' };
                  const nums = (['Tugas', 'UH', 'UTS', 'UAS'] as JenisNilai[])
                    .map((k) => sc[k])
                    .filter((v) => v !== '' && !Number.isNaN(Number(v)))
                    .map(Number);
                  const avg = nums.length > 0 ? (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2) : '-';
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                      <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">{s.nisn}</td>
                      <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">{s.nama_siswa}</td>
                      {(['Tugas', 'UH', 'UTS', 'UAS'] as JenisNilai[]).map((jenis) => (
                        <td key={jenis} className="py-2 px-3">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="0.5"
                            value={sc[jenis]}
                            onChange={(e) => handleScoreChange(s.id, jenis, e.target.value)}
                            placeholder="0-100"
                            className="w-full px-2.5 py-1.5 text-sm text-right font-mono tabular-nums border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)]"
                          />
                        </td>
                      ))}
                      <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">{avg}</td>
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

// ==================== 5. GURU BK: BIMBINGAN KONSELING & MONITORING ====================
export const GuruBKPanel: React.FC<{ client: DataClient }> = ({ client }) => {
  const [subTab, setSubTab] = useState<'input' | 'monitoring'>('input');
  const [siswaList, setSiswaList] = useState<SiswaRecord[]>([]);
  const [masterList, setMasterList] = useState<MasterKategoriBKRecord[]>([]);
  const [catatanList, setCatatanList] = useState<CatatanBKSiswaRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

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

  const tingkatanOptions = jenis === 'pelanggaran' ? PELANGGARAN_TINGKATAN : PRESTASI_TINGKATAN;

  useEffect(() => {
    setTingkatan(jenis === 'pelanggaran' ? 'Ringan' : 'Sekolah');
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
        status_penanganan: statusPenanganan,
      });
      setDeskripsi('');
      setTindakLanjut('');
      setMasterKategoriId('');
      setMessage({ type: 'ok', text: `Catatan ${jenis} untuk ${selectedSiswa.nama_siswa} berhasil disimpan.` });
      await loadAll();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan catatan BK.' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (c: CatatanBKSiswaRecord) => {
    const next: StatusPenangananBK = c.status_penanganan === 'Proses' ? 'Selesai' : 'Proses';
    try {
      await client.bkUpdateCatatan(c.id, { status_penanganan: next });
      await loadAll();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal mengubah status.' });
    }
  };

  const handleDelete = async (c: CatatanBKSiswaRecord) => {
    try {
      await client.bkDeleteCatatan(c.id);
      await loadAll();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menghapus catatan.' });
    }
  };

  // Monitoring summary per student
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
        const proses = notes.filter((n) => n.status_penanganan === 'Proses').length;
        return {
          siswa: s,
          ringan,
          sedang,
          berat,
          prestasi,
          proses,
          notes,
        };
      })
      .filter((row) => {
        if (filterJenis === 'pelanggaran' && row.ringan + row.sedang + row.berat === 0) return false;
        if (filterJenis === 'prestasi' && row.prestasi === 0) return false;
        if (filterTingkatan) {
          return row.notes.some((n) => n.tingkatan === filterTingkatan);
        }
        return true;
      });
  }, [siswaList, catatanList, filterKelas, filterJenis, filterTingkatan, monitorSearch]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Bimbingan Konseling (Pelanggaran &amp; Prestasi)</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Pencatatan pembinaan karakter dan apresiasi prestasi peserta didik berbasis tingkatan tanpa angka poin.
          </p>
        </div>
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 self-start">
          <button
            type="button"
            onClick={() => setSubTab('input')}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              subTab === 'input'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Input &amp; Riwayat Catatan
          </button>
          <button
            type="button"
            onClick={() => setSubTab('monitoring')}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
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
          className={`p-3.5 rounded-lg border text-sm ${
            message.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900 text-red-900 dark:text-red-200'
          }`}
        >
          {message.text}
        </div>
      )}

      {subTab === 'input' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Form Input */}
          <form onSubmit={handleSubmit} className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 pb-3 border-b border-slate-200 dark:border-slate-800">
              Form Input Catatan Siswa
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
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Tingkatan</label>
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
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Deskripsi Kejadian</label>
              <textarea
                required
                rows={3}
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
                placeholder="Jelaskan kronologi kejadian atau pencapaian siswa..."
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                {jenis === 'pelanggaran' ? 'Tindak Lanjut Pembinaan' : 'Bentuk Penghargaan / Apresiasi'}
              </label>
              <input
                type="text"
                required
                value={tindakLanjut}
                onChange={(e) => setTindakLanjut(e.target.value)}
                placeholder={
                  jenis === 'pelanggaran'
                    ? 'Misal: Teguran Lisan / Panggilan Orang Tua'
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

          {/* Riwayat Terbaru */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Riwayat Catatan Terbaru</h3>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">{catatanList.length} catatan</span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[680px] overflow-y-auto">
              {loading ? (
                <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">Memuat catatan BK...</div>
              ) : catatanList.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">Belum ada catatan BK tercatat.</div>
              ) : (
                catatanList.map((c) => (
                  <div key={c.id} className="p-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/50 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-slate-100 text-sm">
                          {c.nama_siswa}{' '}
                          <span className="font-normal text-slate-500 dark:text-slate-400">
                            · {c.nama_kelas} · <span className="font-mono text-xs tabular-nums">{c.tanggal}</span>
                          </span>
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 text-xs font-medium border rounded-md ${getTierTextClass(
                          c.jenis,
                          c.tingkatan
                        )}`}
                      >
                        {c.jenis === 'prestasi' ? 'Prestasi' : 'Pelanggaran'} · {c.tingkatan}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-300">{c.deskripsi_kejadian}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                      <span className="text-slate-600 dark:text-slate-400">
                        Tindak lanjut: <strong className="text-slate-800 dark:text-slate-200">{c.tindak_lanjut_atau_penghargaan}</strong>
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(c)}
                          className={`font-medium underline-offset-2 hover:underline ${
                            c.status_penanganan === 'Selesai'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          Status: {c.status_penanganan} (Ubah)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(c)}
                          title="Hapus catatan"
                          className="text-slate-400 hover:text-red-700 dark:hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : (
        /* MONITORING KESISWAAN */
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
            </select>
            <select
              value={filterTingkatan}
              onChange={(e) => setFilterTingkatan(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="">Semua Tingkatan</option>
              {[...PELANGGARAN_TINGKATAN, ...PRESTASI_TINGKATAN].map((t) => (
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
                    <th className="py-3 px-4 font-medium">Pelanggaran Ringan</th>
                    <th className="py-3 px-4 font-medium">Pelanggaran Sedang</th>
                    <th className="py-3 px-4 font-medium">Pelanggaran Berat</th>
                    <th className="py-3 px-4 font-medium">Prestasi</th>
                    <th className="py-3 px-4 font-medium text-right">Dalam Proses</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {monitoringRows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500 dark:text-slate-400">
                        Tidak ada siswa yang sesuai filter monitoring.
                      </td>
                    </tr>
                  ) : (
                    monitoringRows.map((row) => (
                      <tr key={row.siswa.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                        <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">{row.siswa.nisn}</td>
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{row.siswa.nama_siswa}</td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{row.siswa.nama_kelas}</td>
                        <td className="py-3 px-4">
                          <span className="inline-block px-2 py-0.5 text-xs font-medium rounded border bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-900 font-mono tabular-nums">
                            Ringan: {row.ringan}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-block px-2 py-0.5 text-xs font-medium rounded border bg-orange-50 dark:bg-orange-950/50 text-orange-800 dark:text-orange-300 border-orange-200 dark:border-orange-900 font-mono tabular-nums">
                            Sedang: {row.sedang}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-block px-2 py-0.5 text-xs font-medium rounded border bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-300 border-red-200 dark:border-red-900 font-mono tabular-nums">
                            Berat: {row.berat}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-block px-2 py-0.5 text-xs font-medium rounded border bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900 font-mono tabular-nums">
                            Prestasi: {row.prestasi}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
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
