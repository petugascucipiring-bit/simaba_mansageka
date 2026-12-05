import React, { useEffect, useMemo, useState } from 'react';
import { Eye, FileDown, FileSpreadsheet, FileText } from 'lucide-react';
import type { DataClient, RekapAbsensiRow, RekapNilaiRow } from '../lib/dataClient';
import { exportRowsToExcel } from '../lib/excel';
import {
  downloadReportPdf,
  downloadReportWord,
  formatTanggalCetakSekarang,
  type PrintableReportDoc,
  type PrintableReportSection,
} from '../lib/rekapExport';
import {
  DEFAULT_APP_SETTINGS,
  getJenisBKLabel,
  isGuruBKUser,
  type AppSettingsRecord,
  type CatatanBKSiswaRecord,
  type KelasRecord,
  type MataPelajaranRecord,
  type SemesterType,
  type SiswaRecord,
  type UserRecord,
} from '../types';
import { PrintPreviewModal } from './PrintPreviewModal';

function formatTahapSingkat(tahap?: number): string {
  switch (tahap) {
    case 1:
      return 'Tahap 1 (Guru Mapel)';
    case 2:
      return 'Tahap 2 (Wali Kelas)';
    case 3:
      return 'Tahap 3 (Guru BK)';
    case 4:
      return 'Tahap 4 (Kepala Madrasah)';
    default:
      return '-';
  }
}

export const RekapPanel: React.FC<{
  client: DataClient;
  user: UserRecord;
  initialTab?: 'absensi' | 'nilai' | 'bk';
  settings?: AppSettingsRecord;
}> = ({ client, user, initialTab = 'absensi', settings }) => {
  const activeSettings = settings || DEFAULT_APP_SETTINGS;
  const [tab, setTab] = useState<'absensi' | 'nilai' | 'bk'>(initialTab);
  const [kelasOptions, setKelasOptions] = useState<KelasRecord[]>([]);
  const [mapelOptions, setMapelOptions] = useState<MataPelajaranRecord[]>([]);
  const [siswaOptions, setSiswaOptions] = useState<SiswaRecord[]>([]);
  const [loadingOpts, setLoadingOpts] = useState(true);

  // Absensi state
  const [absensiMode, setAbsensiMode] = useState<'wali' | 'mapel'>('wali');
  const [selectedKelasId, setSelectedKelasId] = useState('');
  const [bulan, setBulan] = useState('');
  const [selectedMapelId, setSelectedMapelId] = useState('');
  const [absensiRows, setAbsensiRows] = useState<RekapAbsensiRow[]>([]);
  const [loadingAbsensi, setLoadingAbsensi] = useState(false);

  // Nilai state
  const [nilaiMapelId, setNilaiMapelId] = useState('');
  const [semester, setSemester] = useState<SemesterType>(activeSettings.semester_aktif);
  const [nilaiRows, setNilaiRows] = useState<RekapNilaiRow[]>([]);
  const [loadingNilai, setLoadingNilai] = useState(false);

  // BK state
  const [bkPrintFormat, setBkPrintFormat] = useState<'kelas' | 'individu'>('kelas');
  const [bkKelasId, setBkKelasId] = useState('');
  const [bkGroupBy, setBkGroupBy] = useState<'per_siswa' | 'per_kelas'>('per_siswa');
  const [bkSelectedSiswaId, setBkSelectedSiswaId] = useState('');
  const [bkRows, setBkRows] = useState<CatatanBKSiswaRecord[]>([]);
  const [loadingBk, setLoadingBk] = useState(false);

  // Print preview state
  const [previewDoc, setPreviewDoc] = useState<PrintableReportDoc | null>(null);
  const [previewExcelAction, setPreviewExcelAction] = useState<(() => void) | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | null>(null);

  const canViewAllClasses =
    user.role === 'admin' || user.role === 'kepala_madrasah' || isGuruBKUser(user);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (settings?.semester_aktif) {
      setSemester(settings.semester_aktif);
    }
  }, [settings?.semester_aktif]);

  useEffect(() => {
    let active = true;
    setLoadingOpts(true);
    setLoadError(null);
    Promise.all([client.rekapOptions(), client.bkListSiswa().catch(() => [] as SiswaRecord[])])
      .then(([opts, siswaList]) => {
        if (!active) return;
        const safeKelas = Array.isArray(opts?.kelasList) ? opts.kelasList : [];
        const safeMapel = Array.isArray(opts?.mapelList) ? opts.mapelList : [];
        const safeSiswa = Array.isArray(siswaList) ? siswaList : [];
        setKelasOptions(safeKelas);
        setMapelOptions(safeMapel);
        setSiswaOptions(safeSiswa);
        if (safeKelas.length > 0) {
          setSelectedKelasId(safeKelas[0].id);
          if (!canViewAllClasses) {
            setBkKelasId(safeKelas[0].id);
          }
        } else if (safeMapel.length > 0) {
          setAbsensiMode('mapel');
        }
        if (safeMapel.length > 0) {
          setSelectedMapelId(safeMapel[0].id);
          setNilaiMapelId(safeMapel[0].id);
        }
      })
      .catch((err) => {
        if (!active) return;
        setKelasOptions([]);
        setMapelOptions([]);
        setLoadError(err instanceof Error ? err.message : 'Gagal memuat opsi rekapitulasi.');
      })
      .finally(() => {
        if (active) setLoadingOpts(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load Rekap Absensi
  useEffect(() => {
    if (tab !== 'absensi' || loadingOpts) return;
    let active = true;
    if (absensiMode === 'wali') {
      if (!selectedKelasId) {
        setAbsensiRows([]);
        return;
      }
      setLoadingAbsensi(true);
      client
        .rekapAbsensiWali(selectedKelasId, bulan || undefined)
        .then((rows) => {
          if (active) setAbsensiRows(Array.isArray(rows) ? rows : []);
        })
        .catch((err) => {
          if (active) {
            setAbsensiRows([]);
            setLoadError(err instanceof Error ? err.message : 'Gagal memuat rekap absensi.');
          }
        })
        .finally(() => {
          if (active) setLoadingAbsensi(false);
        });
    } else {
      const m = mapelOptions.find((x) => x.id === selectedMapelId);
      if (!m) {
        setAbsensiRows([]);
        return;
      }
      setLoadingAbsensi(true);
      client
        .rekapAbsensiMapel(m)
        .then((rows) => {
          if (active) setAbsensiRows(Array.isArray(rows) ? rows : []);
        })
        .catch((err) => {
          if (active) {
            setAbsensiRows([]);
            setLoadError(err instanceof Error ? err.message : 'Gagal memuat rekap absensi mapel.');
          }
        })
        .finally(() => {
          if (active) setLoadingAbsensi(false);
        });
    }
    return () => {
      active = false;
    };
  }, [tab, absensiMode, selectedKelasId, bulan, selectedMapelId, loadingOpts]);

  // Load Rekap Nilai
  useEffect(() => {
    if (tab !== 'nilai' || loadingOpts) return;
    const m = mapelOptions.find((x) => x.id === nilaiMapelId);
    if (!m) {
      setNilaiRows([]);
      return;
    }
    let active = true;
    setLoadingNilai(true);
    client
      .rekapNilai(m, semester)
      .then((rows) => {
        if (active) setNilaiRows(Array.isArray(rows) ? rows : []);
      })
      .catch((err) => {
        if (active) {
          setNilaiRows([]);
          setLoadError(err instanceof Error ? err.message : 'Gagal memuat rekap nilai.');
        }
      })
      .finally(() => {
        if (active) setLoadingNilai(false);
      });
    return () => {
      active = false;
    };
  }, [tab, nilaiMapelId, semester, loadingOpts]);

  // Load Rekap BK
  useEffect(() => {
    if (tab !== 'bk' || loadingOpts) return;
    let active = true;
    setLoadingBk(true);
    client
      .rekapBK(bkKelasId || undefined)
      .then((rows) => {
        if (active) setBkRows(Array.isArray(rows) ? rows : []);
      })
      .catch((err) => {
        if (active) {
          setBkRows([]);
          setLoadError(err instanceof Error ? err.message : 'Gagal memuat rekap catatan BK.');
        }
      })
      .finally(() => {
        if (active) setLoadingBk(false);
      });
    return () => {
      active = false;
    };
  }, [tab, bkKelasId, loadingOpts]);

  // Filtered students for Cetak Individu
  const filteredBkSiswaList = useMemo(() => {
    const allowedKelasIds = new Set((kelasOptions || []).map((k) => k.id));
    const map = new Map<string, { id: string; nisn: string; nama_siswa: string; kelas_id: string; nama_kelas: string }>();

    for (const s of siswaOptions) {
      if (!canViewAllClasses && (allowedKelasIds.size === 0 || !allowedKelasIds.has(s.kelas_id))) {
        continue;
      }
      if (bkKelasId && s.kelas_id !== bkKelasId) continue;
      const kelasName =
        s.nama_kelas || kelasOptions.find((k) => k.id === s.kelas_id)?.nama_kelas || '-';
      map.set(s.id, {
        id: s.id,
        nisn: s.nisn,
        nama_siswa: s.nama_siswa,
        kelas_id: s.kelas_id,
        nama_kelas: kelasName,
      });
    }

    for (const r of bkRows) {
      if (!map.has(r.siswa_id)) {
        if (bkKelasId && r.kelas_id !== bkKelasId) continue;
        map.set(r.siswa_id, {
          id: r.siswa_id,
          nisn: r.nisn || '-',
          nama_siswa: r.nama_siswa || '-',
          kelas_id: r.kelas_id,
          nama_kelas: r.nama_kelas || '-',
        });
      }
    }

    return Array.from(map.values()).sort(
      (a, b) => a.nama_kelas.localeCompare(b.nama_kelas) || a.nama_siswa.localeCompare(b.nama_siswa)
    );
  }, [siswaOptions, bkRows, bkKelasId, kelasOptions, canViewAllClasses]);

  useEffect(() => {
    if (bkSelectedSiswaId && !filteredBkSiswaList.some((s) => s.id === bkSelectedSiswaId)) {
      setBkSelectedSiswaId('');
    }
  }, [filteredBkSiswaList, bkSelectedSiswaId]);

  const bkPerSiswa = useMemo(() => {
    const map = new Map<
      string,
      {
        siswa_id: string;
        nisn: string;
        nama_siswa: string;
        nama_kelas: string;
        ringan: number;
        sedang: number;
        berat: number;
        sekolah: number;
        kabkota: number;
        provinsi: number;
        nasional: number;
        positif: number;
      }
    >();
    for (const r of bkRows) {
      const cur = map.get(r.siswa_id) || {
        siswa_id: r.siswa_id,
        nisn: r.nisn || '-',
        nama_siswa: r.nama_siswa || '-',
        nama_kelas: r.nama_kelas || '-',
        ringan: 0,
        sedang: 0,
        berat: 0,
        sekolah: 0,
        kabkota: 0,
        provinsi: 0,
        nasional: 0,
        positif: 0,
      };
      if (r.jenis === 'pelanggaran') {
        if (r.tingkatan === 'Ringan') cur.ringan++;
        else if (r.tingkatan === 'Sedang') cur.sedang++;
        else if (r.tingkatan === 'Berat') cur.berat++;
      } else if (r.jenis === 'prestasi') {
        if (r.tingkatan === 'Sekolah') cur.sekolah++;
        else if (r.tingkatan === 'Kabupaten/Kota') cur.kabkota++;
        else if (r.tingkatan === 'Provinsi') cur.provinsi++;
        else cur.nasional++;
      } else if (r.jenis === 'perbuatan_positif') {
        cur.positif++;
      }
      map.set(r.siswa_id, cur);
    }
    return Array.from(map.values()).sort(
      (a, b) => a.nama_kelas.localeCompare(b.nama_kelas) || a.nama_siswa.localeCompare(b.nama_siswa)
    );
  }, [bkRows]);

  const bkPerKelas = useMemo(() => {
    const map = new Map<
      string,
      {
        nama_kelas: string;
        ringan: number;
        sedang: number;
        berat: number;
        prestasi_sekolah: number;
        prestasi_kabkota: number;
        prestasi_provinsi: number;
        prestasi_nasional: number;
        positif: number;
      }
    >();
    for (const r of bkRows) {
      const key = r.nama_kelas || 'Tanpa Kelas';
      const cur = map.get(key) || {
        nama_kelas: key,
        ringan: 0,
        sedang: 0,
        berat: 0,
        prestasi_sekolah: 0,
        prestasi_kabkota: 0,
        prestasi_provinsi: 0,
        prestasi_nasional: 0,
        positif: 0,
      };
      if (r.jenis === 'pelanggaran') {
        if (r.tingkatan === 'Ringan') cur.ringan++;
        else if (r.tingkatan === 'Sedang') cur.sedang++;
        else if (r.tingkatan === 'Berat') cur.berat++;
      } else if (r.jenis === 'prestasi') {
        if (r.tingkatan === 'Sekolah') cur.prestasi_sekolah++;
        else if (r.tingkatan === 'Kabupaten/Kota') cur.prestasi_kabkota++;
        else if (r.tingkatan === 'Provinsi') cur.prestasi_provinsi++;
        else cur.prestasi_nasional++;
      } else if (r.jenis === 'perbuatan_positif') {
        cur.positif++;
      }
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => a.nama_kelas.localeCompare(b.nama_kelas));
  }, [bkRows]);

  const bkIndividuList = useMemo(() => {
    const grouped = new Map<string, CatatanBKSiswaRecord[]>();
    for (const r of bkRows) {
      const list = grouped.get(r.siswa_id) || [];
      list.push(r);
      grouped.set(r.siswa_id, list);
    }

    const baseList = bkSelectedSiswaId
      ? filteredBkSiswaList.filter((s) => s.id === bkSelectedSiswaId)
      : !bkKelasId && filteredBkSiswaList.length > 60
      ? filteredBkSiswaList.filter((s) => (grouped.get(s.id)?.length || 0) > 0)
      : filteredBkSiswaList;

    return baseList.map((s) => {
      const records = (grouped.get(s.id) || []).slice().sort((a, b) => b.tanggal.localeCompare(a.tanggal));
      const ringan = records.filter((r) => r.jenis === 'pelanggaran' && r.tingkatan === 'Ringan').length;
      const sedang = records.filter((r) => r.jenis === 'pelanggaran' && r.tingkatan === 'Sedang').length;
      const berat = records.filter((r) => r.jenis === 'pelanggaran' && r.tingkatan === 'Berat').length;
      const prestasi = records.filter((r) => r.jenis === 'prestasi').length;
      const positif = records.filter((r) => r.jenis === 'perbuatan_positif').length;
      const proses = records.filter((r) => r.status_penanganan === 'Proses').length;
      return {
        siswa: s,
        records,
        ringan,
        sedang,
        berat,
        prestasi,
        positif,
        proses,
      };
    });
  }, [filteredBkSiswaList, bkRows, bkSelectedSiswaId, bkKelasId]);

  const signatureRightTitle =
    user.role === 'kepala_madrasah'
      ? 'Kepala Madrasah'
      : isGuruBKUser(user)
      ? 'Guru Bimbingan Konseling'
      : 'Wali Kelas / Guru Pembina';

  // --- EXCEL HANDLERS ---
  const handleExportAbsensi = () => {
    const rows = absensiRows.map((r, i) => ({
      No: i + 1,
      NISN: r.nisn,
      'Nama Siswa': r.nama_siswa,
      Kelas: r.nama_kelas,
      Hadir: r.Hadir,
      Sakit: r.Sakit,
      Izin: r.Izin,
      Alpa: r.Alpa,
      'Total Tercatat': r.total,
      'Persentase Hadir (%)': r.persentase_hadir,
    }));
    exportRowsToExcel(
      `Rekap_Absensi_${absensiMode === 'wali' ? 'Wali_Kelas' : 'Mapel'}.xlsx`,
      'Rekap Absensi',
      rows
    );
  };

  const handleExportNilai = () => {
    const m = mapelOptions.find((x) => x.id === nilaiMapelId);
    const rows = nilaiRows.map((r, i) => ({
      No: i + 1,
      NISN: r.nisn,
      'Nama Siswa': r.nama_siswa,
      Kelas: r.nama_kelas,
      Tugas: r.Tugas ?? '-',
      UH: r.UH ?? '-',
      UTS: r.UTS ?? '-',
      UAS: r.UAS ?? '-',
      'Rata-rata Akhir': r.rata_rata ?? '-',
    }));
    exportRowsToExcel(
      `Rekap_Nilai_${(m?.nama_mapel || 'Mapel').replace(/\s+/g, '_')}_${semester}.xlsx`,
      'Rekap Nilai',
      rows
    );
  };

  const handleExportBK = () => {
    if (bkPrintFormat === 'individu') {
      const targetIds = new Set(bkIndividuList.map((item) => item.siswa.id));
      const detailRows = bkRows
        .filter((r) => targetIds.has(r.siswa_id))
        .map((r, i) => ({
          No: i + 1,
          Tanggal: r.tanggal,
          NISN: r.nisn || '-',
          'Nama Siswa': r.nama_siswa || '-',
          Kelas: r.nama_kelas || '-',
          Jenis: getJenisBKLabel(r.jenis),
          Tingkatan: r.tingkatan,
          'Kejadian / Catatan': r.kategori_nama
            ? `${r.kategori_nama} — ${r.deskripsi_kejadian}`
            : r.deskripsi_kejadian,
          Tahap: r.jenis === 'pelanggaran' ? formatTahapSingkat(r.tahap_saat_ini) : '-',
          'Kebijakan Kepala': r.kebijakan_kepala || '-',
          'Tindak Lanjut / Penghargaan': r.tindak_lanjut_atau_penghargaan || '-',
          Status: r.status_penanganan,
        }));
      exportRowsToExcel('Rekap_BK_Individu_Siswa.xlsx', 'Rekap BK Individu', detailRows);
      return;
    }

    if (bkGroupBy === 'per_siswa') {
      const rows = bkPerSiswa.map((r, i) => ({
        No: i + 1,
        NISN: r.nisn,
        'Nama Siswa': r.nama_siswa,
        Kelas: r.nama_kelas,
        'Pelanggaran Ringan': r.ringan,
        'Pelanggaran Sedang': r.sedang,
        'Pelanggaran Berat': r.berat,
        'Prestasi Sekolah': r.sekolah,
        'Prestasi Kab/Kota': r.kabkota,
        'Prestasi Provinsi': r.provinsi,
        'Prestasi Nasional/Int': r.nasional,
        'Perbuatan Positif': r.positif,
      }));
      exportRowsToExcel('Rekap_BK_Kelas_Per_Siswa.xlsx', 'Rekap BK Siswa', rows);
    } else {
      const rows = bkPerKelas.map((r, i) => ({
        No: i + 1,
        Kelas: r.nama_kelas,
        'Pelanggaran Ringan': r.ringan,
        'Pelanggaran Sedang': r.sedang,
        'Pelanggaran Berat': r.berat,
        'Prestasi Sekolah': r.prestasi_sekolah,
        'Prestasi Kab/Kota': r.prestasi_kabkota,
        'Prestasi Provinsi': r.prestasi_provinsi,
        'Prestasi Nasional/Int': r.prestasi_nasional,
        'Perbuatan Positif': r.positif,
      }));
      exportRowsToExcel('Rekap_BK_Per_Kelas.xlsx', 'Rekap BK Kelas', rows);
    }
  };

  const headerConfig = {
    nama_aplikasi: activeSettings.nama_aplikasi,
    nama_madrasah: activeSettings.nama_madrasah,
    alamat_madrasah: activeSettings.alamat_madrasah,
    kota_kabupaten: activeSettings.kota_kabupaten,
    url_logo_madrasah: activeSettings.url_logo_madrasah,
    url_logo_kemenag: activeSettings.url_logo_kemenag,
    nama_kepala_madrasah: activeSettings.nama_kepala_madrasah,
    nip_kepala_madrasah: activeSettings.nip_kepala_madrasah,
    tahun_pelajaran_aktif: activeSettings.tahun_pelajaran_aktif,
    semester_aktif: activeSettings.semester_aktif,
  };

  // --- PRINTABLE DOCUMENT BUILDERS ---
  const buildAbsensiDoc = (): PrintableReportDoc => {
    const kelasObj = kelasOptions.find((k) => k.id === selectedKelasId);
    const mapelObj = mapelOptions.find((m) => m.id === selectedMapelId);
    const totalHadir = absensiRows.reduce((s, r) => s + r.Hadir, 0);
    const totalSakit = absensiRows.reduce((s, r) => s + r.Sakit, 0);
    const totalIzin = absensiRows.reduce((s, r) => s + r.Izin, 0);
    const totalAlpa = absensiRows.reduce((s, r) => s + r.Alpa, 0);

    const subtitle =
      absensiMode === 'wali'
        ? `Kehadiran Harian Wali Kelas — ${kelasObj?.nama_kelas || '-'}`
        : `Kehadiran Mata Pelajaran — ${mapelObj?.nama_mapel || '-'} (${mapelObj?.nama_kelas || '-'})`;

    return {
      filenameBase: `Rekap_Absensi_${absensiMode === 'wali' ? (kelasObj?.nama_kelas || 'Wali').replace(/\s+/g, '_') : (mapelObj?.nama_mapel || 'Mapel').replace(/\s+/g, '_')}`,
      orientation: 'portrait',
      printedBy: user.nama_lengkap,
      printedDateLabel: formatTanggalCetakSekarang(),
      headerConfig,
      sections: [
        {
          title: 'REKAPITULASI ABSENSI SISWA',
          subtitle,
          metadata:
            absensiMode === 'wali'
              ? [
                  { label: 'Sumber Absensi', value: 'Absensi Harian Wali Kelas' },
                  { label: 'Kelas', value: kelasObj?.nama_kelas || '-' },
                  { label: 'Tahun Ajaran', value: kelasObj?.tahun_ajaran || '-' },
                  { label: 'Periode Bulan', value: bulan || 'Semua Bulan Tercatat' },
                ]
              : [
                  { label: 'Sumber Absensi', value: 'Absensi Mata Pelajaran' },
                  { label: 'Mata Pelajaran', value: mapelObj?.nama_mapel || '-' },
                  { label: 'Kelas', value: mapelObj?.nama_kelas || '-' },
                  { label: 'Guru Pengampu', value: mapelObj?.guru_nama || user.nama_lengkap },
                ],
          highlights: [
            { label: 'Jumlah Siswa', value: String(absensiRows.length) },
            { label: 'Total Hadir', value: String(totalHadir) },
            { label: 'Total Sakit', value: String(totalSakit) },
            { label: 'Total Izin', value: String(totalIzin) },
            { label: 'Total Alpa', value: String(totalAlpa) },
          ],
          tables: [
            {
              headers: ['No', 'NISN', 'Nama Siswa', 'Kelas', 'Hadir', 'Sakit', 'Izin', 'Alpa', 'Total', 'Hadir (%)'],
              alignRightCols: [0, 4, 5, 6, 7, 8, 9],
              rows: absensiRows.map((r, i) => [
                i + 1,
                r.nisn,
                r.nama_siswa,
                r.nama_kelas,
                r.Hadir,
                r.Sakit,
                r.Izin,
                r.Alpa,
                r.total,
                `${r.persentase_hadir}%`,
              ]),
            },
          ],
          signatureLeftLabel: 'Mengetahui, Kepala Madrasah',
          signatureRightTitle: absensiMode === 'wali' ? 'Wali Kelas' : 'Guru Mata Pelajaran',
          signatureRightName: user.nama_lengkap,
          signatureRightNip: user.nip,
        },
      ],
    };
  };

  const buildNilaiDoc = (): PrintableReportDoc => {
    const m = mapelOptions.find((x) => x.id === nilaiMapelId);
    const validAvgs = nilaiRows.map((r) => r.rata_rata).filter((v): v is number => v !== null);
    const avgClass =
      validAvgs.length > 0
        ? (validAvgs.reduce((a, b) => a + b, 0) / validAvgs.length).toFixed(2)
        : '-';
    const maxVal = validAvgs.length > 0 ? Math.max(...validAvgs).toFixed(2) : '-';
    const minVal = validAvgs.length > 0 ? Math.min(...validAvgs).toFixed(2) : '-';

    return {
      filenameBase: `Rekap_Nilai_${(m?.nama_mapel || 'Mapel').replace(/\s+/g, '_')}_${semester}`,
      orientation: 'portrait',
      printedBy: user.nama_lengkap,
      printedDateLabel: formatTanggalCetakSekarang(),
      headerConfig,
      sections: [
        {
          title: 'REKAPITULASI DAFTAR NILAI MATA PELAJARAN',
          subtitle: `${m?.nama_mapel || '-'} — Kelas ${m?.nama_kelas || '-'} (Semester ${semester})`,
          metadata: [
            { label: 'Mata Pelajaran', value: m?.nama_mapel || '-' },
            { label: 'Kelas', value: m?.nama_kelas || '-' },
            { label: 'Semester', value: semester },
            { label: 'Guru Pengampu', value: m?.guru_nama || user.nama_lengkap },
          ],
          highlights: [
            { label: 'Jumlah Siswa', value: String(nilaiRows.length) },
            { label: 'Rata-rata Kelas', value: avgClass },
            { label: 'Nilai Tertinggi', value: maxVal },
            { label: 'Nilai Terendah', value: minVal },
          ],
          tables: [
            {
              headers: ['No', 'NISN', 'Nama Siswa', 'Kelas', 'Tugas', 'UH', 'UTS', 'UAS', 'Rata-rata'],
              alignRightCols: [0, 4, 5, 6, 7, 8],
              rows: nilaiRows.map((r, i) => [
                i + 1,
                r.nisn,
                r.nama_siswa,
                r.nama_kelas,
                r.Tugas ?? '-',
                r.UH ?? '-',
                r.UTS ?? '-',
                r.UAS ?? '-',
                r.rata_rata ?? '-',
              ]),
            },
          ],
          signatureLeftLabel: 'Mengetahui, Kepala Madrasah',
          signatureRightTitle: 'Guru Mata Pelajaran',
          signatureRightName: user.nama_lengkap,
          signatureRightNip: user.nip,
        },
      ],
    };
  };

  const buildBKKelasDoc = (): PrintableReportDoc => {
    const kelasObj = kelasOptions.find((k) => k.id === bkKelasId);
    const kelasLabel = kelasObj ? kelasObj.nama_kelas : 'Semua Kelas';
    const totalRingan = bkRows.filter((r) => r.jenis === 'pelanggaran' && r.tingkatan === 'Ringan').length;
    const totalSedang = bkRows.filter((r) => r.jenis === 'pelanggaran' && r.tingkatan === 'Sedang').length;
    const totalBerat = bkRows.filter((r) => r.jenis === 'pelanggaran' && r.tingkatan === 'Berat').length;
    const totalPrestasi = bkRows.filter((r) => r.jenis === 'prestasi').length;
    const totalPositif = bkRows.filter((r) => r.jenis === 'perbuatan_positif').length;

    const summaryTable =
      bkGroupBy === 'per_siswa'
        ? {
            title: 'A. Ringkasan Catatan BK Per Siswa',
            headers: [
              'No',
              'NISN',
              'Nama Siswa',
              'Kelas',
              'Ringan',
              'Sedang',
              'Berat',
              'Sekolah',
              'Kab/Kota',
              'Provinsi',
              'Nas/Int',
              'Positif',
            ],
            alignRightCols: [0, 4, 5, 6, 7, 8, 9, 10, 11],
            rows: bkPerSiswa.map((r, i) => [
              i + 1,
              r.nisn,
              r.nama_siswa,
              r.nama_kelas,
              r.ringan,
              r.sedang,
              r.berat,
              r.sekolah,
              r.kabkota,
              r.provinsi,
              r.nasional,
              r.positif,
            ]),
          }
        : {
            title: 'A. Ringkasan Catatan BK Per Kelas',
            headers: [
              'No',
              'Kelas',
              'Pelanggaran Ringan',
              'Pelanggaran Sedang',
              'Pelanggaran Berat',
              'Prestasi Sekolah',
              'Prestasi Kab/Kota',
              'Prestasi Provinsi',
              'Prestasi Nas/Int',
              'Perbuatan Positif',
            ],
            alignRightCols: [0, 2, 3, 4, 5, 6, 7, 8, 9],
            rows: bkPerKelas.map((r, i) => [
              i + 1,
              r.nama_kelas,
              r.ringan,
              r.sedang,
              r.berat,
              r.prestasi_sekolah,
              r.prestasi_kabkota,
              r.prestasi_provinsi,
              r.prestasi_nasional,
              r.positif,
            ]),
          };

    const detailTable = {
      title: 'B. Rincian Kronologis Catatan Pelanggaran, Prestasi & Perbuatan Positif',
      headers: [
        'No',
        'Tanggal',
        'Nama Siswa',
        'Kelas',
        'Jenis & Tingkatan',
        'Kejadian / Catatan',
        'Tahap & Kebijakan',
        'Tindak Lanjut / Penghargaan',
        'Status',
      ],
      alignRightCols: [0],
      rows: bkRows.map((r, i) => [
        i + 1,
        r.tanggal,
        r.nama_siswa || '-',
        r.nama_kelas || '-',
        `${getJenisBKLabel(r.jenis)} (${r.tingkatan})`,
        r.kategori_nama ? `${r.kategori_nama} — ${r.deskripsi_kejadian}` : r.deskripsi_kejadian,
        r.jenis === 'pelanggaran'
          ? `${formatTahapSingkat(r.tahap_saat_ini)}${r.kebijakan_kepala ? ` | ${r.kebijakan_kepala}` : ''}`
          : '-',
        r.tindak_lanjut_atau_penghargaan || '-',
        r.status_penanganan,
      ]),
    };

    return {
      filenameBase: `Rekap_BK_Kelas_${kelasLabel.replace(/\s+/g, '_')}`,
      orientation: 'landscape',
      printedBy: user.nama_lengkap,
      printedDateLabel: formatTanggalCetakSekarang(),
      headerConfig,
      sections: [
        {
          title: 'REKAPITULASI CATATAN BIMBINGAN KONSELING (FORMAT KELAS)',
          subtitle: `Lingkup Kelas: ${kelasLabel}`,
          metadata: [
            { label: 'Format Laporan', value: 'Rekap Kelas' },
            { label: 'Lingkup Kelas', value: kelasLabel },
            ...(kelasObj?.wali_kelas_nama
              ? [{ label: 'Wali Kelas', value: kelasObj.wali_kelas_nama }]
              : []),
            {
              label: 'Pengelompokan',
              value: bkGroupBy === 'per_siswa' ? 'Rekap Per Siswa' : 'Rekap Per Kelas',
            },
          ],
          highlights: [
            { label: 'Total Catatan', value: String(bkRows.length) },
            { label: 'Pelanggaran Ringan', value: String(totalRingan) },
            { label: 'Pelanggaran Sedang', value: String(totalSedang) },
            { label: 'Pelanggaran Berat', value: String(totalBerat) },
            { label: 'Total Prestasi', value: String(totalPrestasi) },
            { label: 'Perbuatan Positif', value: String(totalPositif) },
          ],
          tables: [summaryTable, detailTable],
          signatureLeftLabel: 'Mengetahui, Kepala Madrasah',
          signatureRightTitle,
          signatureRightName: user.nama_lengkap,
          signatureRightNip: user.nip,
        },
      ],
    };
  };

  const buildBKIndividuDoc = (singleSiswaId?: string): PrintableReportDoc => {
    const items = singleSiswaId
      ? bkIndividuList.filter((x) => x.siswa.id === singleSiswaId)
      : bkIndividuList;

    const kelasObj = kelasOptions.find((k) => k.id === bkKelasId);
    const sections: PrintableReportSection[] = items.map((item, idx) => ({
      title: 'LAPORAN INDIVIDU CATATAN BIMBINGAN KONSELING SISWA',
      subtitle: 'Catatan Perkembangan Karakter, Pelanggaran, Prestasi & Perbuatan Positif Siswa',
      pageBreakBefore: idx > 0,
      metadata: [
        { label: 'Nama Siswa', value: item.siswa.nama_siswa },
        { label: 'NISN', value: item.siswa.nisn },
        { label: 'Kelas', value: item.siswa.nama_kelas },
        { label: 'Total Catatan', value: `${item.records.length} catatan tercatat` },
      ],
      highlights: [
        { label: 'Pelanggaran Ringan', value: String(item.ringan) },
        { label: 'Pelanggaran Sedang', value: String(item.sedang) },
        { label: 'Pelanggaran Berat', value: String(item.berat) },
        { label: 'Total Prestasi', value: String(item.prestasi) },
        { label: 'Perbuatan Positif', value: String(item.positif) },
        { label: 'Kasus Aktif (Proses)', value: String(item.proses) },
      ],
      tables: [
        {
          title: 'Riwayat Catatan Pelanggaran, Prestasi & Perbuatan Positif Siswa',
          headers: [
            'No',
            'Tanggal',
            'Jenis',
            'Tingkatan',
            'Kejadian / Catatan',
            'Tahap & Kebijakan',
            'Tindak Lanjut / Penghargaan',
            'Status',
          ],
          alignRightCols: [0],
          rows: item.records.map((r, rIdx) => [
            rIdx + 1,
            r.tanggal,
            getJenisBKLabel(r.jenis),
            r.tingkatan,
            r.kategori_nama ? `${r.kategori_nama} — ${r.deskripsi_kejadian}` : r.deskripsi_kejadian,
            r.jenis === 'pelanggaran'
              ? `${formatTahapSingkat(r.tahap_saat_ini)}${r.kebijakan_kepala ? ` (${r.kebijakan_kepala})` : ''}`
              : '-',
            r.tindak_lanjut_atau_penghargaan || '-',
            r.status_penanganan,
          ]),
        },
      ],
      emptyMessage:
        'Tidak ada catatan pelanggaran, prestasi, maupun perbuatan positif yang tercatat untuk siswa ini pada periode laporan.',
      signatureLeftLabel: 'Mengetahui, Wali Kelas / Orang Tua',
      signatureRightTitle,
      signatureRightName: user.nama_lengkap,
      signatureRightNip: user.nip,
    }));

    const baseName =
      items.length === 1
        ? `Rekap_BK_Individu_${items[0].siswa.nama_siswa.replace(/\s+/g, '_')}`
        : `Rekap_BK_Individu_${(kelasObj?.nama_kelas || 'Semua_Kelas').replace(/\s+/g, '_')}`;

    return {
      filenameBase: baseName,
      orientation: 'portrait',
      printedBy: user.nama_lengkap,
      printedDateLabel: formatTanggalCetakSekarang(),
      headerConfig,
      sections,
    };
  };

  const getCurrentBkDoc = (): PrintableReportDoc =>
    bkPrintFormat === 'individu' ? buildBKIndividuDoc() : buildBKKelasDoc();

  const openPreview = (docData: PrintableReportDoc, excelFn?: () => void) => {
    setPreviewDoc(docData);
    setPreviewExcelAction(() => excelFn);
  };

  const bkHasData =
    bkPrintFormat === 'individu' ? bkIndividuList.length > 0 : bkRows.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Rekapitulasi, Pratinjau Cetak &amp; Ekspor Laporan
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Laporan terstruktur absensi, daftar nilai, dan catatan BK siap pratinjau serta unduh dalam format Excel, Word, atau PDF.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 self-start">
          <button
            type="button"
            onClick={() => setTab('absensi')}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'absensi'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Rekap Absensi
          </button>
          <button
            type="button"
            onClick={() => setTab('nilai')}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'nilai'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Rekap Daftar Nilai
          </button>
          <button
            type="button"
            onClick={() => setTab('bk')}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'bk'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Rekap Catatan BK
          </button>
        </div>
      </div>

      {loadError && (
        <div className="p-3.5 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 text-sm text-red-900 dark:text-red-200 flex items-center justify-between">
          <span>{loadError}</span>
          <button type="button" onClick={() => setLoadError(null)} className="text-xs underline ml-4">
            Tutup
          </button>
        </div>
      )}

      {/* TAB 1: REKAP ABSENSI */}
      {tab === 'absensi' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Sumber Absensi</label>
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setAbsensiMode('wali')}
                    className={`px-3 py-1 text-xs font-medium rounded-md ${
                      absensiMode === 'wali'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Wali Kelas
                  </button>
                  <button
                    type="button"
                    onClick={() => setAbsensiMode('mapel')}
                    className={`px-3 py-1 text-xs font-medium rounded-md ${
                      absensiMode === 'mapel'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Mata Pelajaran
                  </button>
                </div>
              </div>

              {absensiMode === 'wali' ? (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Kelas</label>
                    <select
                      value={selectedKelasId}
                      onChange={(e) => setSelectedKelasId(e.target.value)}
                      className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      {kelasOptions.length === 0 && <option value="">Tidak ada akses kelas</option>}
                      {kelasOptions.map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.nama_kelas}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Filter Bulan (Opsional)</label>
                    <input
                      type="month"
                      value={bulan}
                      onChange={(e) => setBulan(e.target.value)}
                      className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono tabular-nums"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Mata Pelajaran</label>
                  <select
                    value={selectedMapelId}
                    onChange={(e) => setSelectedMapelId(e.target.value)}
                    className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    {mapelOptions.length === 0 && <option value="">Tidak ada mapel diampu</option>}
                    {mapelOptions.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nama_mapel} — {m.nama_kelas}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={absensiRows.length === 0}
                onClick={() => openPreview(buildAbsensiDoc(), handleExportAbsensi)}
                className="px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--app-accent-soft-text)] bg-[var(--app-accent-soft)] hover:opacity-90 border border-blue-200 dark:border-blue-800 disabled:opacity-50 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
              >
                <Eye className="w-4 h-4" />
                Pratinjau &amp; Cetak
              </button>
              <button
                type="button"
                disabled={absensiRows.length === 0}
                onClick={handleExportAbsensi}
                className="px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 dark:disabled:bg-slate-700 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Excel (.xlsx)
              </button>
              <button
                type="button"
                disabled={absensiRows.length === 0}
                onClick={() => downloadReportWord(buildAbsensiDoc())}
                className="px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] disabled:bg-slate-300 dark:disabled:bg-slate-700 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
              >
                <FileText className="w-4 h-4" />
                Word (.doc)
              </button>
              <button
                type="button"
                disabled={absensiRows.length === 0}
                onClick={() => downloadReportPdf(buildAbsensiDoc())}
                className="px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-red-600 hover:bg-red-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
              >
                <FileDown className="w-4 h-4" />
                PDF (.pdf)
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-4 font-medium">NISN</th>
                    <th className="py-3 px-4 font-medium">Nama Siswa</th>
                    <th className="py-3 px-4 font-medium">Kelas</th>
                    <th className="py-3 px-4 font-medium text-right">Hadir</th>
                    <th className="py-3 px-4 font-medium text-right">Sakit</th>
                    <th className="py-3 px-4 font-medium text-right">Izin</th>
                    <th className="py-3 px-4 font-medium text-right">Alpa</th>
                    <th className="py-3 px-4 font-medium text-right">Kehadiran (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loadingAbsensi ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500 dark:text-slate-400">
                        Menghitung rekap absensi...
                      </td>
                    </tr>
                  ) : absensiRows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500 dark:text-slate-400">
                        Belum ada data absensi untuk pilihan ini.
                      </td>
                    </tr>
                  ) : (
                    absensiRows.map((r) => (
                      <tr key={r.siswa_id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                        <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">{r.nisn}</td>
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{r.nama_siswa}</td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{r.nama_kelas}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{r.Hadir}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">{r.Sakit}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-blue-700 dark:text-blue-400">{r.Izin}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-red-700 dark:text-red-400">{r.Alpa}</td>
                        <td
                          className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${
                            r.total > 0 && r.persentase_hadir < activeSettings.kehadiran_minimal_persen
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {r.persentase_hadir}%
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
              Standar kehadiran minimal aktif: <strong className="text-slate-900 dark:text-slate-100 tabular-nums">{activeSettings.kehadiran_minimal_persen}%</strong> · Tahun Pelajaran {activeSettings.tahun_pelajaran_aktif}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: REKAP NILAI */}
      {tab === 'nilai' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Mata Pelajaran &amp; Kelas</label>
                <select
                  value={nilaiMapelId}
                  onChange={(e) => setNilaiMapelId(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  {mapelOptions.length === 0 && <option value="">Tidak ada mapel tersedia</option>}
                  {mapelOptions.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nama_mapel} — {m.nama_kelas}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Semester</label>
                <select
                  value={semester}
                  onChange={(e) => setSemester(e.target.value as SemesterType)}
                  className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={nilaiRows.length === 0}
                onClick={() => openPreview(buildNilaiDoc(), handleExportNilai)}
                className="px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--app-accent-soft-text)] bg-[var(--app-accent-soft)] hover:opacity-90 border border-blue-200 dark:border-blue-800 disabled:opacity-50 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
              >
                <Eye className="w-4 h-4" />
                Pratinjau &amp; Cetak
              </button>
              <button
                type="button"
                disabled={nilaiRows.length === 0}
                onClick={handleExportNilai}
                className="px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 dark:disabled:bg-slate-700 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Excel (.xlsx)
              </button>
              <button
                type="button"
                disabled={nilaiRows.length === 0}
                onClick={() => downloadReportWord(buildNilaiDoc())}
                className="px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] disabled:bg-slate-300 dark:disabled:bg-slate-700 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
              >
                <FileText className="w-4 h-4" />
                Word (.doc)
              </button>
              <button
                type="button"
                disabled={nilaiRows.length === 0}
                onClick={() => downloadReportPdf(buildNilaiDoc())}
                className="px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-red-600 hover:bg-red-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
              >
                <FileDown className="w-4 h-4" />
                PDF (.pdf)
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-4 font-medium">NISN</th>
                    <th className="py-3 px-4 font-medium">Nama Siswa</th>
                    <th className="py-3 px-4 font-medium">Kelas</th>
                    <th className="py-3 px-4 font-medium text-right">Tugas</th>
                    <th className="py-3 px-4 font-medium text-right">UH</th>
                    <th className="py-3 px-4 font-medium text-right">UTS</th>
                    <th className="py-3 px-4 font-medium text-right">UAS</th>
                    <th className="py-3 px-4 font-medium text-right">Rata-rata Akhir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loadingNilai ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500 dark:text-slate-400">
                        Memuat rekap nilai...
                      </td>
                    </tr>
                  ) : nilaiRows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500 dark:text-slate-400">
                        Belum ada daftar nilai untuk mata pelajaran ini.
                      </td>
                    </tr>
                  ) : (
                    nilaiRows.map((r) => (
                      <tr key={r.siswa_id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                        <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">{r.nisn}</td>
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{r.nama_siswa}</td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{r.nama_kelas}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">{r.Tugas ?? '-'}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">{r.UH ?? '-'}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">{r.UTS ?? '-'}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">{r.UAS ?? '-'}</td>
                        <td
                          className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${
                            r.rata_rata !== null && r.rata_rata < activeSettings.kkm_minimal
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {r.rata_rata ?? '-'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
              Parameter KKM Minimal aktif: <strong className="text-slate-900 dark:text-slate-100 tabular-nums">{activeSettings.kkm_minimal}</strong> · Semester {semester} · Tahun Pelajaran {activeSettings.tahun_pelajaran_aktif}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: REKAP BK */}
      {tab === 'bk' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Format Cetak BK</label>
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setBkPrintFormat('kelas')}
                    className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                      bkPrintFormat === 'kelas'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Cetak Kelas
                  </button>
                  <button
                    type="button"
                    onClick={() => setBkPrintFormat('individu')}
                    className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                      bkPrintFormat === 'individu'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Cetak Individu (Setiap Siswa)
                  </button>
                </div>
              </div>

              {bkPrintFormat === 'kelas' && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Pengelompokan Rekap</label>
                  <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => setBkGroupBy('per_siswa')}
                      className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                        bkGroupBy === 'per_siswa'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Per Siswa
                    </button>
                    <button
                      type="button"
                      onClick={() => setBkGroupBy('per_kelas')}
                      className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                        bkGroupBy === 'per_kelas'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Per Kelas
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Filter Kelas</label>
                <select
                  value={bkKelasId}
                  onChange={(e) => setBkKelasId(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  {canViewAllClasses && <option value="">Semua Kelas</option>}
                  {kelasOptions.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama_kelas}
                    </option>
                  ))}
                </select>
              </div>

              {bkPrintFormat === 'individu' && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Pilih Siswa</label>
                  <select
                    value={bkSelectedSiswaId}
                    onChange={(e) => setBkSelectedSiswaId(e.target.value)}
                    className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 max-w-xs"
                  >
                    <option value="">Semua Siswa (Halaman Terpisah per Siswa)</option>
                    {filteredBkSiswaList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nama_siswa} — {s.nama_kelas}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!bkHasData}
                onClick={() => openPreview(getCurrentBkDoc(), handleExportBK)}
                className="px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--app-accent-soft-text)] bg-[var(--app-accent-soft)] hover:opacity-90 border border-blue-200 dark:border-blue-800 disabled:opacity-50 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
              >
                <Eye className="w-4 h-4" />
                Pratinjau &amp; Cetak
              </button>
              <button
                type="button"
                disabled={!bkHasData || (bkPrintFormat === 'individu' && bkRows.length === 0)}
                onClick={handleExportBK}
                className="px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 dark:disabled:bg-slate-700 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Excel (.xlsx)
              </button>
              <button
                type="button"
                disabled={!bkHasData}
                onClick={() => downloadReportWord(getCurrentBkDoc())}
                className="px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] disabled:bg-slate-300 dark:disabled:bg-slate-700 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
              >
                <FileText className="w-4 h-4" />
                Word (.doc)
              </button>
              <button
                type="button"
                disabled={!bkHasData}
                onClick={() => downloadReportPdf(getCurrentBkDoc())}
                className="px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-red-600 hover:bg-red-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
              >
                <FileDown className="w-4 h-4" />
                PDF (.pdf)
              </button>
            </div>
          </div>

          {bkPrintFormat === 'individu' ? (
            <div className="space-y-4">
              {loadingBk ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  Memuat dossier catatan individu siswa...
                </div>
              ) : bkIndividuList.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  Belum ada siswa atau catatan BK yang sesuai dengan filter kelas ini.
                </div>
              ) : (
                bkIndividuList.map((item) => (
                  <div
                    key={item.siswa.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
                  >
                    <div className="px-4 py-3.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                          {item.siswa.nama_siswa}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          NISN: <span className="font-mono tabular-nums">{item.siswa.nisn}</span> · Kelas:{' '}
                          <span className="font-medium text-slate-800 dark:text-slate-200">{item.siswa.nama_kelas}</span>
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <span className="text-amber-700 dark:text-amber-400 font-semibold tabular-nums">
                          Ringan: {item.ringan}
                        </span>
                        <span className="text-orange-700 dark:text-orange-400 font-semibold tabular-nums">
                          Sedang: {item.sedang}
                        </span>
                        <span className="text-red-700 dark:text-red-400 font-semibold tabular-nums">
                          Berat: {item.berat}
                        </span>
                        <span className="text-emerald-700 dark:text-emerald-400 font-semibold tabular-nums">
                          Prestasi: {item.prestasi}
                        </span>
                        <span className="text-blue-700 dark:text-blue-400 font-semibold tabular-nums">
                          Positif: {item.positif}
                        </span>
                        <button
                          type="button"
                          onClick={() => openPreview(buildBKIndividuDoc(item.siswa.id))}
                          className="px-2.5 py-1 text-xs font-semibold text-[var(--app-accent-soft-text)] bg-[var(--app-accent-soft)] hover:opacity-90 border border-blue-200 dark:border-blue-800 rounded-md flex items-center gap-1 whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Pratinjau Siswa Ini
                        </button>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      {item.records.length === 0 ? (
                        <div className="px-4 py-4 text-xs text-slate-500 dark:text-slate-400 italic">
                          Tidak ada catatan pelanggaran, prestasi, maupun perbuatan positif tercatat untuk siswa ini.
                        </div>
                      ) : (
                        <table className="w-full text-xs sm:text-sm text-left">
                          <thead className="bg-slate-50/70 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                            <tr>
                              <th className="py-2.5 px-4 font-medium">Tanggal</th>
                              <th className="py-2.5 px-4 font-medium">Jenis &amp; Tingkatan</th>
                              <th className="py-2.5 px-4 font-medium">Kejadian / Catatan</th>
                              <th className="py-2.5 px-4 font-medium">Tahap &amp; Kebijakan</th>
                              <th className="py-2.5 px-4 font-medium">Tindak Lanjut / Penghargaan</th>
                              <th className="py-2.5 px-4 font-medium">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {item.records.map((r) => (
                              <tr key={r.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                                <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                                  {r.tanggal}
                                </td>
                                <td className="py-2.5 px-4 whitespace-nowrap">
                                  <span
                                    className={`font-semibold ${
                                      r.jenis === 'pelanggaran'
                                        ? 'text-red-700 dark:text-red-400'
                                        : r.jenis === 'perbuatan_positif'
                                          ? 'text-blue-700 dark:text-blue-400'
                                          : 'text-emerald-700 dark:text-emerald-400'
                                    }`}
                                  >
                                    {getJenisBKLabel(r.jenis)}
                                  </span>{' '}
                                  <span className="text-slate-600 dark:text-slate-400">({r.tingkatan})</span>
                                </td>
                                <td className="py-2.5 px-4 text-slate-800 dark:text-slate-200">
                                  {r.kategori_nama && (
                                    <div className="font-medium text-slate-900 dark:text-slate-100">{r.kategori_nama}</div>
                                  )}
                                  <div className="text-slate-600 dark:text-slate-400">{r.deskripsi_kejadian}</div>
                                </td>
                                <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300 text-xs">
                                  {r.jenis === 'pelanggaran' ? (
                                    <div>
                                      <div>{formatTahapSingkat(r.tahap_saat_ini)}</div>
                                      {r.kebijakan_kepala && (
                                        <div className="font-semibold text-red-700 dark:text-red-400 mt-0.5">
                                          Kebijakan: {r.kebijakan_kepala}
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    '-'
                                  )}
                                </td>
                                <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
                                  {r.tindak_lanjut_atau_penghargaan || '-'}
                                </td>
                                <td className="py-2.5 px-4 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                  {r.status_penanganan}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                {bkGroupBy === 'per_siswa' ? (
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-3 px-4 font-medium">NISN</th>
                        <th className="py-3 px-4 font-medium">Nama Siswa</th>
                        <th className="py-3 px-4 font-medium">Kelas</th>
                        <th className="py-3 px-4 font-medium text-right text-amber-800 dark:text-amber-300">Ringan</th>
                        <th className="py-3 px-4 font-medium text-right text-orange-800 dark:text-orange-300">Sedang</th>
                        <th className="py-3 px-4 font-medium text-right text-red-800 dark:text-red-300">Berat</th>
                        <th className="py-3 px-4 font-medium text-right text-emerald-800 dark:text-emerald-300">Sekolah</th>
                        <th className="py-3 px-4 font-medium text-right text-emerald-800 dark:text-emerald-300">Kab/Kota</th>
                        <th className="py-3 px-4 font-medium text-right text-emerald-800 dark:text-emerald-300">Provinsi</th>
                        <th className="py-3 px-4 font-medium text-right text-emerald-800 dark:text-emerald-300">Nas/Int</th>
                        <th className="py-3 px-4 font-medium text-right text-blue-800 dark:text-blue-300">Positif</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {loadingBk ? (
                        <tr>
                          <td colSpan={11} className="py-8 text-center text-slate-500 dark:text-slate-400">
                            Memuat rekap BK...
                          </td>
                        </tr>
                      ) : bkPerSiswa.length === 0 ? (
                        <tr>
                          <td colSpan={11} className="py-8 text-center text-slate-500 dark:text-slate-400">
                            Belum ada catatan BK pada filter ini.
                          </td>
                        </tr>
                      ) : (
                        bkPerSiswa.map((r, i) => (
                          <tr key={i} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                            <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">{r.nisn}</td>
                            <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{r.nama_siswa}</td>
                            <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{r.nama_kelas}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">{r.ringan}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-orange-700 dark:text-orange-400">{r.sedang}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-red-700 dark:text-red-400">{r.berat}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{r.sekolah}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{r.kabkota}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{r.provinsi}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{r.nasional}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-blue-700 dark:text-blue-400">{r.positif}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                ) : (
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-3 px-4 font-medium">Kelas</th>
                        <th className="py-3 px-4 font-medium text-right text-amber-800 dark:text-amber-300">Pelanggaran Ringan</th>
                        <th className="py-3 px-4 font-medium text-right text-orange-800 dark:text-orange-300">Pelanggaran Sedang</th>
                        <th className="py-3 px-4 font-medium text-right text-red-800 dark:text-red-300">Pelanggaran Berat</th>
                        <th className="py-3 px-4 font-medium text-right text-emerald-800 dark:text-emerald-300">Prestasi Sekolah</th>
                        <th className="py-3 px-4 font-medium text-right text-emerald-800 dark:text-emerald-300">Prestasi Kab/Kota</th>
                        <th className="py-3 px-4 font-medium text-right text-emerald-800 dark:text-emerald-300">Prestasi Provinsi</th>
                        <th className="py-3 px-4 font-medium text-right text-emerald-800 dark:text-emerald-300">Prestasi Nas/Int</th>
                        <th className="py-3 px-4 font-medium text-right text-blue-800 dark:text-blue-300">Perbuatan Positif</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {loadingBk ? (
                        <tr>
                          <td colSpan={9} className="py-8 text-center text-slate-500 dark:text-slate-400">
                            Memuat rekap kelas...
                          </td>
                        </tr>
                      ) : bkPerKelas.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-8 text-center text-slate-500 dark:text-slate-400">
                            Belum ada catatan BK pada filter ini.
                          </td>
                        </tr>
                      ) : (
                        bkPerKelas.map((r) => (
                          <tr key={r.nama_kelas} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                            <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">{r.nama_kelas}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">{r.ringan}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-orange-700 dark:text-orange-400">{r.sedang}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-red-700 dark:text-red-400">{r.berat}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{r.prestasi_sekolah}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{r.prestasi_kabkota}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{r.prestasi_provinsi}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{r.prestasi_nasional}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-blue-700 dark:text-blue-400">{r.positif}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <PrintPreviewModal
        open={Boolean(previewDoc)}
        report={previewDoc}
        onClose={() => setPreviewDoc(null)}
        onExportExcel={previewExcelAction}
      />
    </div>
  );
};

