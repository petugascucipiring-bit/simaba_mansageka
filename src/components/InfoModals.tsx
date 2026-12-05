import React, { useState } from 'react';
import { BookOpen, Info, School, UserCheck, X } from 'lucide-react';
import type { AppSettingsRecord, UserRole } from '../types';

type PanduanRole = 'admin' | 'mapel' | 'wali' | 'bk' | 'kepala';

export const PanduanModal: React.FC<{
  open: boolean;
  onClose: () => void;
  userRole?: UserRole;
  appSettings?: AppSettingsRecord;
}> = ({ open, onClose, userRole, appSettings }) => {
  const defaultTab: PanduanRole =
    userRole === 'admin'
      ? 'admin'
      : userRole === 'kepala_madrasah'
        ? 'kepala'
        : 'mapel';
  const [roleTab, setRoleTab] = useState<PanduanRole>(defaultTab);
  if (!open) return null;

  const isAdminSession = userRole === 'admin';
  const currentKey: PanduanRole = isAdminSession ? 'admin' : roleTab === 'admin' ? 'mapel' : roleTab;

  const guides: Record<
    PanduanRole,
    { title: string; subtitle: string; steps: { judul: string; rincian: string }[] }
  > = {
    admin: {
      title: 'Panduan Administrator Sistem',
      subtitle:
        'Tata cara pengelolaan akun pengguna, rombongan belajar, kenaikan kelas, kelulusan alumni, pengaturan identitas madrasah, dan pelaporan terpusat.',
      steps: [
        {
          judul: '1. Data Guru Mapel, Guru BK & Kepala Madrasah',
          rincian:
            'Kelola seluruh akun pengguna pada menu "Data Guru, BK & Kepala". Anda dapat memilih peran Guru Mapel, Guru BK (beserta checklist kelas binaan yang dikelola), Kepala Sekolah/Madrasah, atau Administrator, serta mengimpor data secara massal dari Excel (.xlsx) dan mereset kata sandi.',
        },
        {
          judul: '2. Data Kelas, Siswa, Kenaikan & Pindah Kelas',
          rincian:
            'Buat daftar kelas berdasarkan kelas induk (X, XI, XII) dan nama kelas (A–F) lalu tentukan Wali Kelas di menu "Data Kelas". Tambahkan atau impor siswa di menu "Data Siswa", dan gunakan menu "Kenaikan & Pindah Kelas" pada akhir tahun pelajaran.',
        },
        {
          judul: '3. Kelulusan Kelas XII & Daftar Alumni',
          rincian:
            'Gunakan menu "Kelulusan & Daftar Alumni" untuk meluluskan siswa Kelas XII secara massal. Siswa yang diluluskan akan dipindahkan ke arsip Daftar Alumni lengkap dengan tahun lulus, tanggal kelulusan, nomor ijazah, serta fitur ekspor Excel.',
        },
        {
          judul: '4. Mata Pelajaran, Jadwal & Katalog Master BK',
          rincian:
            'Tugaskan Guru Mapel ke beberapa kelas sekaligus menggunakan checklist kelas dengan jadwal hari dan jam yang fleksibel di menu "Mapel & Jadwal". Kelola katalog Pelanggaran, Prestasi, dan Catatan Perbuatan Positif pada menu "Katalog Master BK".',
        },
        {
          judul: '5. Pengaturan Aplikasi & Profil Administrator',
          rincian:
            'Sesuaikan nama aplikasi, identitas madrasah, URL Logo Madrasah, URL Logo Kemenag, Tahun Pelajaran Aktif, Semester, KKM Minimal, dan Kehadiran Minimal melalui menu "Pengaturan Aplikasi". Perbarui data diri, username login, serta kata sandi Anda melalui menu "Profil Administrator".',
        },
        {
          judul: '6. Rekapitulasi & Cetak Laporan Madrasah',
          rincian:
            'Buka menu "Rekap & Ekspor Excel" untuk meninjau rekapitulasi absensi, daftar nilai seluruh mapel, dan catatan BK per kelas maupun per individu siswa, lengkap dengan Pratinjau Cetak dan unduhan Excel (.xlsx), Word (.doc), serta PDF (.pdf).',
        },
      ],
    },
    mapel: {
      title: 'Panduan Guru Mata Pelajaran',
      subtitle: 'Pengelolaan absensi pertemuan, daftar nilai, dan penanganan awal pelanggaran siswa (Tahap 1).',
      steps: [
        {
          judul: '1. Absensi Mata Pelajaran',
          rincian:
            'Pilih mata pelajaran dan kelas yang diampu, tentukan tanggal serta nomor pertemuan, lalu klik "Tandai Semua Hadir" atau ubah status (Hadir/Sakit/Izin/Alpa) dan simpan.',
        },
        {
          judul: '2. Input Daftar Nilai',
          rincian:
            'Buka menu "Input Daftar Nilai", pilih mata pelajaran dan semester (Ganjil/Genap), masukkan nilai Tugas, UH, UTS, dan UAS (0–100). Rata-rata akhir dihitung otomatis.',
        },
        {
          judul: '3. Input Pelanggaran, Perbuatan Positif & Penanganan Tahap 1',
          rincian:
            'Semua guru dapat menginput pelanggaran maupun catatan perbuatan positif siswa melalui menu "Input Pelanggaran & Bimbingan". Setelah mencatat penanganan pelanggaran (maksimal 3 kali pada Tahap 1), klik tombol "Unduh Berita Acara" untuk ditandatangani oleh guru dan siswa.',
        },
        {
          judul: '4. Pengalihan Laporan ke Wali Kelas',
          rincian:
            'Apabila hingga 3 kali penanganan siswa masih mengulangi pelanggaran atau pembinaan perlu dilanjutkan, klik "Laporkan & Alihkan ke Wali Kelas" agar kasus berpindah ke Tahap 2.',
        },
      ],
    },
    wali: {
      title: 'Panduan Wali Kelas',
      subtitle: 'Absensi harian kelas perwalian, pencatatan prestasi, serta penanganan pelanggaran Tahap 2.',
      steps: [
        {
          judul: '1. Absensi Harian Wali Kelas',
          rincian:
            'Buka menu "Absensi Wali Kelas", pilih kelas perwalian dan tanggal berjalan, periksa status kehadiran harian siswa, lalu simpan.',
        },
        {
          judul: '2. Input Prestasi Siswa Kelas Perwalian',
          rincian:
            'Wali Kelas (bersama Guru BK) berwenang menginput capaian prestasi siswa pada kelas perwaliannya mulai dari tingkat Sekolah hingga Nasional/Internasional.',
        },
        {
          judul: '3. Penanganan Laporan dari Guru Mapel (Tahap 2, Maks. 3 Kali)',
          rincian:
            'Buka menu "Pembinaan & Riwayat BK Kelas". Kasus yang dialihkan Guru Mapel akan muncul pada Tahap 2. Catat penanganan hingga maksimal 3 kali dan unduh Berita Acara Bimbingan di setiap sesi untuk ditandatangani Wali Kelas dan siswa.',
        },
        {
          judul: '4. Pengalihan ke Guru BK & Kepala Madrasah',
          rincian:
            'Jika penanganan Wali Kelas belum tuntas, alihkan kasus ke Guru BK (Tahap 3). Apabila penanganan Guru BK hingga 3 kali juga belum selesai, Wali Kelas mengalihkan kasus tersebut ke Kepala Madrasah (Tahap 4).',
        },
      ],
    },
    bk: {
      title: 'Panduan Guru Bimbingan Konseling (BK)',
      subtitle: 'Pendampingan konseling intensif (Tahap 3), pencatatan prestasi/pelanggaran, dan monitoring kesiswaan.',
      steps: [
        {
          judul: '1. Input Pelanggaran, Prestasi & Perbuatan Positif Kelas Binaan',
          rincian:
            'Guru BK mencatat pelanggaran, prestasi, maupun catatan perbuatan positif peserta didik pada kelas binaan yang dikelola melalui menu "Bimbingan Konseling".',
        },
        {
          judul: '2. Penanganan Kasus Eskalasi Wali Kelas (Tahap 3, Maks. 3 Kali)',
          rincian:
            'Tindak lanjuti laporan yang dialihkan oleh Wali Kelas pada Tahap 3 hingga maksimal 3 kali sesi konseling. Setiap sesi dilengkapi tombol "Unduh Berita Acara" untuk ditandatangani Guru BK dan siswa.',
        },
        {
          judul: '3. Pengalihan ke Kepala Madrasah (Tahap 4)',
          rincian:
            'Bila pembinaan intensif hingga 3 kali di ruang BK belum membuahkan penyelesaian, kasus dialihkan ke Kepala Sekolah/Madrasah untuk pembinaan puncak.',
        },
        {
          judul: '4. Monitoring Kesiswaan & Rekap Laporan',
          rincian:
            'Pantau akumulasi pelanggaran dan prestasi per siswa maupun per kelas serta unduh laporan rekap dalam format Excel (.xlsx), Word (.doc), maupun PDF (.pdf).',
        },
      ],
    },
    kepala: {
      title: 'Panduan Kepala Sekolah / Madrasah',
      subtitle: 'Pembinaan puncak siswa bermasalah (Tahap 4), penetapan kebijakan resmi, dan pemantauan laporan madrasah.',
      steps: [
        {
          judul: '1. Pemantauan Pembinaan Puncak (Tahap 4)',
          rincian:
            'Buka menu "Pembinaan Puncak (Tahap 4)" untuk meninjau daftar siswa yang penanganannya telah dialihkan dari Guru Mapel, Wali Kelas, dan Guru BK.',
        },
        {
          judul: '2. Tinjau Riwayat & Berita Acara Sebelumnya',
          rincian:
            'Setiap kasus menampilkan kronologi lengkap dari Tahap 1 hingga Tahap 3 beserta seluruh Berita Acara Bimbingan yang telah diarsipkan.',
        },
        {
          judul: '3. Pelaksanaan Pembinaan & Penetapan Kebijakan Resmi',
          rincian:
            'Setelah melaksanakan pembinaan langsung, isi catatan pembinaan dan pilih kebijakan resmi madrasah: Skorsing, Menyerahkan Sementara kepada Orang Tua, Mutasi, atau isi kebijakan lainnya secara manual. Status kasus otomatis menjadi Selesai.',
        },
        {
          judul: '4. Rekapitulasi Akademik & Kesiswaan Madrasah',
          rincian:
            'Gunakan menu "Rekap & Ekspor Excel" untuk memantau rekapitulasi absensi, capaian nilai mata pelajaran, dan statistik pembinaan karakter di seluruh kelas.',
        },
      ],
    },
  };

  const active = guides[currentKey];
  const appName = appSettings?.nama_aplikasi || 'SIMABA MANSAGEKA';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
        <div className="px-6 py-4 bg-[var(--app-accent)] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5" />
            <div>
              <h3 className="text-base font-bold leading-tight">
                {isAdminSession ? `Panduan Administrator — ${appName}` : `Panduan Penggunaan ${appName}`}
              </h3>
              <p className="text-xs text-blue-100">
                {isAdminSession
                  ? 'Tata cara pengelolaan dan administrasi sistem secara menyeluruh'
                  : 'Tata cara penggunaan sistem sesuai peran masing-masing pengguna'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan"
            className="p-1.5 text-blue-100 hover:text-white rounded-lg hover:bg-white/15"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!isAdminSession && (
          <div className="px-6 pt-4 pb-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 shrink-0">
            <div className="flex flex-wrap gap-2">
              {[
                { key: 'mapel' as PanduanRole, label: 'Guru Mapel' },
                { key: 'wali' as PanduanRole, label: 'Wali Kelas' },
                { key: 'bk' as PanduanRole, label: 'Guru BK' },
                { key: 'kepala' as PanduanRole, label: 'Kepala Madrasah' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setRoleTab(t.key)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    currentKey === t.key
                      ? 'bg-[var(--app-accent)] text-white'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="p-6 overflow-y-auto space-y-4">
          <div>
            <h4 className="text-lg font-bold text-slate-900 dark:text-slate-100">{active.title}</h4>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{active.subtitle}</p>
          </div>
          <div className="space-y-3">
            {active.steps.map((s) => (
              <div
                key={s.judul}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50"
              >
                <h5 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{s.judul}</h5>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{s.rincian}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] rounded-lg"
          >
            Tutup Panduan
          </button>
        </div>
      </div>
    </div>
  );
};

export const AboutMeModal: React.FC<{
  open: boolean;
  onClose: () => void;
  appSettings?: AppSettingsRecord;
}> = ({ open, onClose, appSettings }) => {
  if (!open) return null;

  const appName = appSettings?.nama_aplikasi || 'SIMABA MANSAGEKA';
  const madrasahName = appSettings?.nama_madrasah || 'MAN 1 Gunungkidul';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full overflow-hidden shadow-xl">
        <div className="px-6 py-4 bg-[var(--app-accent)] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Info className="w-5 h-5" />
            <h3 className="text-base font-bold">About Me</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup About Me"
            className="p-1.5 text-blue-100 hover:text-white rounded-lg hover:bg-white/15"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[var(--app-accent-soft-text)] flex items-center justify-center shrink-0">
              <School className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-lg font-bold text-slate-900 dark:text-slate-100">{appName}</h4>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Sistem Informasi Manajemen Absensi, Bimbingan, dan Akademik {madrasahName}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
            Aplikasi pencatatan kehadiran harian siswa, nilai mata pelajaran, dan pembinaan karakter terstruktur.
            Dikembangkan oleh Andi Hidayat, S.Pd., Guru Mapel Geografi MAN 1 Gunungkidul
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400 pt-1">
            <UserCheck className="w-4 h-4 text-[var(--app-accent-soft-text)] shrink-0" />
            <span>{madrasahName} · Daerah Istimewa Yogyakarta</span>
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] rounded-lg"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};

