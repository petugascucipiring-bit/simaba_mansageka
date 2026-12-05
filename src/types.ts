export type UserRole = 'admin' | 'guru' | 'guru_bk' | 'kepala_madrasah';

export type JenisKelamin = 'L' | 'P';

export type StatusAbsensi = 'Hadir' | 'Sakit' | 'Izin' | 'Alpa';

export type JenisNilai = 'Tugas' | 'UH' | 'UTS' | 'UAS';

export type SemesterType = 'Ganjil' | 'Genap';

export type JenisBK = 'pelanggaran' | 'prestasi' | 'perbuatan_positif';

export type TingkatanPelanggaran = 'Ringan' | 'Sedang' | 'Berat';

export type TingkatanPrestasi = 'Sekolah' | 'Kabupaten/Kota' | 'Provinsi' | 'Nasional/Internasional';

export type TingkatanPerbuatanPositif =
  | 'Kebersihan & Lingkungan'
  | 'Kepedulian Sosial'
  | 'Keorganisasian'
  | 'Kedisiplinan & Karakter';

export type TingkatanBK = TingkatanPelanggaran | TingkatanPrestasi | TingkatanPerbuatanPositif;

export const PELANGGARAN_TINGKATAN_LIST: TingkatanPelanggaran[] = ['Ringan', 'Sedang', 'Berat'];
export const PRESTASI_TINGKATAN_LIST: TingkatanPrestasi[] = [
  'Sekolah',
  'Kabupaten/Kota',
  'Provinsi',
  'Nasional/Internasional',
];
export const PERBUATAN_POSITIF_TINGKATAN_LIST: TingkatanPerbuatanPositif[] = [
  'Kebersihan & Lingkungan',
  'Kepedulian Sosial',
  'Keorganisasian',
  'Kedisiplinan & Karakter',
];

export type StatusPenangananBK = 'Proses' | 'Selesai';

export type TahapPenangananBK = 1 | 2 | 3 | 4;

export const KEBIJAKAN_KEPALA_PRESETS = [
  'Skorsing',
  'Menyerahkan Sementara kepada Orang Tua',
  'Mutasi',
] as const;

export type KebijakanKepalaType = string;

export interface UserRecord {
  id: string;
  nip: string;
  username: string;
  nama_lengkap: string;
  email: string;
  role: UserRole;
  is_guru_bk: boolean;
  bk_kelas_ids?: string[];
  status_aktif: boolean;
  uid?: string;
}

export function isGuruBKUser(user: Pick<UserRecord, 'role' | 'is_guru_bk'> | null | undefined): boolean {
  if (!user) return false;
  return user.role === 'guru_bk' || Boolean(user.is_guru_bk);
}

export function isTeacherRole(role: UserRole | undefined): boolean {
  return role === 'guru' || role === 'guru_bk';
}

export function getUserRoleLabel(role: UserRole): string {
  switch (role) {
    case 'admin':
      return 'Administrator';
    case 'guru_bk':
      return 'Guru BK';
    case 'kepala_madrasah':
      return 'Kepala Sekolah/Madrasah';
    default:
      return 'Guru Mapel';
  }
}

export function getJenisBKLabel(jenis: JenisBK): string {
  switch (jenis) {
    case 'prestasi':
      return 'Prestasi';
    case 'perbuatan_positif':
      return 'Catatan Perbuatan Positif';
    default:
      return 'Pelanggaran';
  }
}

export interface KelasRecord {
  id: string;
  nama_kelas: string;
  tahun_ajaran: string;
  wali_kelas_id: string | null;
  wali_kelas_nama?: string;
  wali_kelas_email?: string;
  kepala_emails?: string[];
  allowed_emails?: string[];
}

export interface MataPelajaranRecord {
  id: string;
  nama_mapel: string;
  kelas_id: string;
  nama_kelas?: string;
  tahun_ajaran?: string;
  guru_id: string;
  guru_nama?: string;
  guru_email?: string;
  allowed_emails?: string[];
  hari: string;
  jam_mulai: string;
  jam_selesai: string;
}

export interface SiswaRecord {
  id: string;
  nisn: string;
  nama_siswa: string;
  jenis_kelamin: JenisKelamin;
  kelas_id: string;
  nama_kelas?: string;
  wali_kelas_email?: string;
  allowed_emails?: string[];
}

export interface AbsensiWaliKelasRecord {
  id: string;
  siswa_id: string;
  kelas_id: string;
  tanggal: string;
  status: StatusAbsensi;
  keterangan: string;
  wali_kelas_email?: string;
  allowed_emails?: string[];
}

export interface AbsensiMapelRecord {
  id: string;
  siswa_id: string;
  mapel_id: string;
  tanggal: string;
  pertemuan_ke: number;
  status: StatusAbsensi;
  keterangan: string;
  guru_email?: string;
  allowed_emails?: string[];
}

export interface NilaiMapelRecord {
  id: string;
  siswa_id: string;
  mapel_id: string;
  jenis_nilai: JenisNilai;
  skor: number;
  semester: SemesterType;
  guru_email?: string;
  allowed_emails?: string[];
}

export interface MasterKategoriBKRecord {
  id: string;
  jenis: JenisBK;
  tingkatan: TingkatanBK;
  nama_item: string;
}

export interface RiwayatPenangananBKRecord {
  id: string;
  catatan_id: string;
  siswa_id?: string;
  kelas_id?: string;
  tahap: TahapPenangananBK;
  penanganan_ke: number;
  petugas_id: string;
  petugas_nama: string;
  petugas_nip?: string;
  petugas_email?: string;
  petugas_jabatan: string;
  tanggal: string;
  catatan_pembinaan: string;
  tindak_lanjut: string;
}

export interface CatatanBKSiswaRecord {
  id: string;
  siswa_id: string;
  nisn?: string;
  nama_siswa?: string;
  kelas_id: string;
  nama_kelas?: string;
  jenis: JenisBK;
  tingkatan: TingkatanBK;
  master_kategori_id: string | null;
  kategori_nama?: string;
  guru_bk_id: string;
  guru_bk_nama?: string;
  guru_bk_email?: string;
  pelapor_id?: string;
  pelapor_nama?: string;
  pelapor_email?: string;
  wali_kelas_email?: string;
  bk_emails?: string[];
  tanggal: string;
  deskripsi_kejadian: string;
  tindak_lanjut_atau_penghargaan: string;
  status_penanganan: StatusPenangananBK;
  tahap_saat_ini: TahapPenangananBK;
  jumlah_penanganan_mapel: number;
  jumlah_penanganan_wali: number;
  jumlah_penanganan_bk: number;
  kebijakan_kepala: KebijakanKepalaType;
  catatan_kepala: string;
  riwayat_penanganan?: RiwayatPenangananBKRecord[];
}

export interface AppSettingsRecord {
  id: string;
  nama_aplikasi: string;
  nama_madrasah: string;
  npsn: string;
  nsm: string;
  alamat_madrasah: string;
  kota_kabupaten: string;
  telepon: string;
  email_madrasah: string;
  website: string;
  nama_kepala_madrasah: string;
  nip_kepala_madrasah: string;
  url_logo_madrasah: string;
  url_logo_kemenag: string;
  tahun_pelajaran_aktif: string;
  semester_aktif: SemesterType;
  kkm_minimal: number;
  kehadiran_minimal_persen: number;
}

export const DEFAULT_APP_SETTINGS: AppSettingsRecord = {
  id: 'default',
  nama_aplikasi: 'SIMABA MANSAGEKA',
  nama_madrasah: 'MAN 1 Gunungkidul',
  npsn: '20402124',
  nsm: '',
  alamat_madrasah: 'Jl. Yogyakarta – Wonosari, Gunungkidul, D.I. Yogyakarta',
  kota_kabupaten: 'Gunungkidul',
  telepon: '',
  email_madrasah: 'info@mansageka.sch.id',
  website: '',
  nama_kepala_madrasah: 'Drs. H. Ahmad Munawar, M.Pd.',
  nip_kepala_madrasah: '197608172002121001',
  url_logo_madrasah: '',
  url_logo_kemenag: '',
  tahun_pelajaran_aktif: '2026/2027',
  semester_aktif: 'Ganjil',
  kkm_minimal: 75,
  kehadiran_minimal_persen: 75,
};

export interface AlumniRecord {
  id: string;
  nisn: string;
  nama_siswa: string;
  jenis_kelamin: JenisKelamin;
  kelas_terakhir: string;
  tahun_lulus: string;
  tanggal_lulus: string;
  status_kelulusan: 'Lulus';
  nomor_ijazah: string;
  catatan: string;
}

export interface SessionContext {
  authMode: 'supabase';
  user: UserRecord;
  waliKelasList: KelasRecord[];
  mapelList: MataPelajaranRecord[];
}
