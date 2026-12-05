import { provisionSupabaseAuthUser, sendPasswordResetSupabase } from './supabase';
import * as sbSvc from './supabaseService';
import {
  isGuruBKUser,
  type AbsensiMapelRecord,
  type AbsensiWaliKelasRecord,
  type AlumniRecord,
  type AppSettingsRecord,
  type CatatanBKSiswaRecord,
  type JenisBK,
  type KebijakanKepalaType,
  type KelasRecord,
  type MasterKategoriBKRecord,
  type MataPelajaranRecord,
  type NilaiMapelRecord,
  type RiwayatPenangananBKRecord,
  type SessionContext,
  type SiswaRecord,
  type TahapPenangananBK,
  type UserRecord,
  type UserRole,
} from '../types';

export interface RekapAbsensiRow {
  siswa_id: string;
  nisn: string;
  nama_siswa: string;
  nama_kelas: string;
  Hadir: number;
  Sakit: number;
  Izin: number;
  Alpa: number;
  total: number;
  persentase_hadir: number;
}

export interface RekapNilaiRow {
  siswa_id: string;
  nisn: string;
  nama_siswa: string;
  nama_kelas: string;
  Tugas: number | null;
  UH: number | null;
  UTS: number | null;
  UAS: number | null;
  rata_rata: number | null;
}

export function createDataClient(session: SessionContext) {
  const user = session.user;

  return {
    // --- ADMIN: USERS ---
    async listUsers(): Promise<UserRecord[]> {
      return sbSvc.sbListUsers();
    },
    async saveUser(
      payload: Omit<UserRecord, 'id'> & { id?: string; initialPassword?: string }
    ): Promise<{ authProvisioned?: boolean; authNote?: string }> {
      const { initialPassword, ...userPayload } = payload;
      const saved = await sbSvc.sbSaveUser(userPayload);
      if (!payload.id && initialPassword && initialPassword.trim().length >= 6) {
        const res = await provisionSupabaseAuthUser(saved.email, initialPassword.trim(), saved.nama_lengkap);
        return {
          authProvisioned: res.status === 'created',
          authNote: res.message,
        };
      }
      return {};
    },
    async resetUserPassword(id: string): Promise<{ resetTo: string }> {
      const users = await sbSvc.sbListUsers();
      const target = users.find((u) => u.id === id);
      if (!target?.email) {
        throw new Error('Email pengguna tidak ditemukan di Supabase.');
      }
      const sentEmail = await sendPasswordResetSupabase(target.email);
      return { resetTo: `Tautan atur ulang kata sandi dikirim ke ${sentEmail}` };
    },
    async deleteUser(id: string): Promise<void> {
      await sbSvc.sbDeleteUser(id);
    },
    async importUsers(
      rows: { nip: string; nama_lengkap: string; email: string; username: string; is_guru_bk: boolean; role?: UserRole }[]
    ): Promise<{ inserted: number; updated: number }> {
      return sbSvc.sbImportUsers(rows);
    },

    // --- ADMIN: KELAS ---
    async listKelas(): Promise<KelasRecord[]> {
      const [kelasList, users] = await Promise.all([sbSvc.sbListKelas(user), sbSvc.sbListUsers()]);
      const uMap = new Map(users.map((u) => [u.id, u]));
      return kelasList.map((k) => ({
        ...k,
        wali_kelas_nama: k.wali_kelas_id ? uMap.get(k.wali_kelas_id)?.nama_lengkap || '' : '',
      }));
    },
    async saveKelas(payload: { id?: string; nama_kelas: string; tahun_ajaran: string; wali_kelas_id: string | null }): Promise<void> {
      await sbSvc.sbSaveKelas(payload);
    },
    async deleteKelas(id: string): Promise<void> {
      await sbSvc.sbDeleteKelas(id);
    },

    // --- ADMIN: SISWA ---
    async listSiswa(kelasId?: string): Promise<SiswaRecord[]> {
      const [siswaList, kelasList] = await Promise.all([sbSvc.sbListSiswa(user, kelasId), sbSvc.sbListKelas(user)]);
      const kMap = new Map(kelasList.map((k) => [k.id, k]));
      return siswaList.map((s) => ({ ...s, nama_kelas: kMap.get(s.kelas_id)?.nama_kelas || '' }));
    },
    async saveSiswa(payload: { id?: string; nisn: string; nama_siswa: string; jenis_kelamin: 'L' | 'P'; kelas_id: string }): Promise<void> {
      await sbSvc.sbSaveSiswa(payload);
    },
    async deleteSiswa(id: string): Promise<void> {
      await sbSvc.sbDeleteSiswa(id);
    },
    async importSiswa(
      rows: { nisn: string; nama_siswa: string; jenis_kelamin: 'L' | 'P'; nama_kelas: string }[]
    ): Promise<{ inserted: number; updated: number }> {
      return sbSvc.sbImportSiswa(user, rows);
    },

    // --- ADMIN: MAPEL ---
    async listMapel(): Promise<MataPelajaranRecord[]> {
      const [mapelList, kelasList, users] = await Promise.all([
        sbSvc.sbListMapel(user),
        sbSvc.sbListKelas(user),
        sbSvc.sbListUsers(),
      ]);
      const kMap = new Map(kelasList.map((k) => [k.id, k]));
      const uMap = new Map(users.map((u) => [u.id, u]));
      return mapelList.map((m) => ({
        ...m,
        nama_kelas: kMap.get(m.kelas_id)?.nama_kelas || '',
        tahun_ajaran: kMap.get(m.kelas_id)?.tahun_ajaran || '',
        guru_nama: uMap.get(m.guru_id)?.nama_lengkap || '',
      }));
    },
    async saveMapel(payload: {
      id?: string;
      nama_mapel: string;
      kelas_id: string;
      guru_id: string;
      hari: string;
      jam_mulai: string;
      jam_selesai: string;
    }): Promise<void> {
      await sbSvc.sbSaveMapel(payload);
    },
    async saveMapelBatch(payload: {
      nama_mapel: string;
      kelas_ids: string[];
      guru_id: string;
      hari: string;
      jam_mulai: string;
      jam_selesai: string;
    }): Promise<{ inserted: number; skipped?: number }> {
      const existingMapel = await sbSvc.sbListMapel(user);
      return sbSvc.sbSaveMapelBatch(payload, existingMapel);
    },
    async deleteMapel(id: string): Promise<void> {
      await sbSvc.sbDeleteMapel(id);
    },
    async importMapel(
      rows: {
        nama_mapel: string;
        nama_kelas: string;
        nip_atau_username_guru: string;
        hari: string;
        jam_mulai: string;
        jam_selesai: string;
      }[]
    ): Promise<{ inserted: number; updated: number }> {
      return sbSvc.sbImportMapel(user, rows);
    },

    // --- ADMIN: MASTER BK ---
    async listMasterBK(): Promise<MasterKategoriBKRecord[]> {
      return sbSvc.sbListMasterBK();
    },
    async saveMasterBK(payload: { id?: string; jenis: JenisBK; tingkatan: string; nama_item: string }): Promise<void> {
      await sbSvc.sbSaveMasterBK(payload);
    },
    async deleteMasterBK(id: string): Promise<void> {
      await sbSvc.sbDeleteMasterBK(id);
    },

    // --- GURU: WALI KELAS ---
    async waliListSiswa(kelasId: string): Promise<SiswaRecord[]> {
      return sbSvc.sbListSiswa(user, kelasId);
    },
    async waliGetAbsensi(kelasId: string, tanggal: string): Promise<AbsensiWaliKelasRecord[]> {
      return sbSvc.sbListAbsensiWali(kelasId, tanggal);
    },
    async waliSaveAbsensi(
      kelas: KelasRecord,
      tanggal: string,
      entries: { siswa_id: string; status: string; keterangan: string }[]
    ): Promise<void> {
      await sbSvc.sbSaveAbsensiWali(kelas, tanggal, entries);
    },
    async waliGetBKRiwayat(kelasId: string): Promise<CatatanBKSiswaRecord[]> {
      const [notes, siswa, kelas, master] = await Promise.all([
        sbSvc.sbListCatatanBK(user, 'wali', kelasId),
        sbSvc.sbListSiswa(user, kelasId),
        sbSvc.sbListKelas(),
        sbSvc.sbListMasterBK(),
      ]);
      const sMap = new Map(siswa.map((s) => [s.id, s]));
      const kMap = new Map(kelas.map((k) => [k.id, k]));
      const mMap = new Map(master.map((m) => [m.id, m]));
      return notes.map((n) => {
        const resolvedKelasId = n.kelas_id || sMap.get(n.siswa_id)?.kelas_id || '';
        return {
          ...n,
          kelas_id: resolvedKelasId,
          nisn: sMap.get(n.siswa_id)?.nisn || '',
          nama_siswa: sMap.get(n.siswa_id)?.nama_siswa || '',
          nama_kelas: kMap.get(resolvedKelasId)?.nama_kelas || '',
          kategori_nama: n.master_kategori_id ? mMap.get(n.master_kategori_id)?.nama_item || '' : '',
        };
      });
    },

    // --- GURU: MAPEL ---
    async mapelListSiswa(mapel: MataPelajaranRecord): Promise<SiswaRecord[]> {
      return sbSvc.sbListSiswa(user, mapel.kelas_id);
    },
    async mapelGetAbsensi(mapelId: string, tanggal: string, pertemuanKe: number): Promise<AbsensiMapelRecord[]> {
      return sbSvc.sbListAbsensiMapel(mapelId, tanggal, pertemuanKe);
    },
    async mapelSaveAbsensi(
      mapel: MataPelajaranRecord,
      tanggal: string,
      pertemuanKe: number,
      entries: { siswa_id: string; status: string; keterangan: string }[]
    ): Promise<void> {
      await sbSvc.sbSaveAbsensiMapel(mapel, tanggal, pertemuanKe, entries);
    },
    async mapelGetNilai(mapelId: string, semester: 'Ganjil' | 'Genap'): Promise<NilaiMapelRecord[]> {
      return sbSvc.sbListNilaiMapel(mapelId, semester);
    },
    async mapelSaveNilai(
      mapel: MataPelajaranRecord,
      semester: 'Ganjil' | 'Genap',
      entries: { siswa_id: string; jenis_nilai: string; skor: number }[]
    ): Promise<void> {
      await sbSvc.sbSaveNilaiMapel(mapel, semester, entries);
    },

    // --- PEMBINAAN KARAKTER, BK & KEPALA MADRASAH ---
    async bkListSiswa(): Promise<SiswaRecord[]> {
      const [siswa, kelas] = await Promise.all([sbSvc.sbListSiswa(user), sbSvc.sbListKelas(user)]);
      const kMap = new Map(kelas.map((k) => [k.id, k]));
      return siswa.map((s) => ({ ...s, nama_kelas: kMap.get(s.kelas_id)?.nama_kelas || '' }));
    },
    async bkListMaster(): Promise<MasterKategoriBKRecord[]> {
      return sbSvc.sbListMasterBK();
    },
    async bkListCatatan(filters?: {
      jenis?: string;
      tingkatan?: string;
      kelas_id?: string;
      tahap?: TahapPenangananBK;
    }): Promise<CatatanBKSiswaRecord[]> {
      const [notes, siswa, kelas, master] = await Promise.all([
        sbSvc.sbListCatatanBK(user, 'bk', filters?.kelas_id),
        sbSvc.sbListSiswa(user),
        sbSvc.sbListKelas(),
        sbSvc.sbListMasterBK(),
      ]);
      const sMap = new Map(siswa.map((s) => [s.id, s]));
      const kMap = new Map(kelas.map((k) => [k.id, k]));
      const mMap = new Map(master.map((m) => [m.id, m]));
      return notes
        .filter(
          (n) =>
            (!filters?.jenis || n.jenis === filters.jenis) &&
            (!filters?.tingkatan || n.tingkatan === filters.tingkatan) &&
            (!filters?.tahap || n.tahap_saat_ini === filters.tahap)
        )
        .map((n) => {
          const resolvedKelasId = n.kelas_id || sMap.get(n.siswa_id)?.kelas_id || '';
          return {
            ...n,
            kelas_id: resolvedKelasId,
            nisn: sMap.get(n.siswa_id)?.nisn || '',
            nama_siswa: sMap.get(n.siswa_id)?.nama_siswa || '',
            nama_kelas: kMap.get(resolvedKelasId)?.nama_kelas || '',
            kategori_nama: n.master_kategori_id ? mMap.get(n.master_kategori_id)?.nama_item || '' : '',
          };
        });
    },
    async bkCreateCatatan(
      siswa: SiswaRecord,
      payload: {
        jenis: JenisBK;
        tingkatan: string;
        master_kategori_id: string | null;
        tanggal: string;
        deskripsi_kejadian: string;
        tindak_lanjut_atau_penghargaan: string;
        status_penanganan: 'Proses' | 'Selesai';
        mulai_tahap?: TahapPenangananBK;
      }
    ): Promise<void> {
      await sbSvc.sbCreateCatatanBK(user, siswa, payload);
    },
    async bkAddPenanganan(
      catatan: CatatanBKSiswaRecord,
      payload: { tanggal: string; catatan_pembinaan: string; tindak_lanjut: string; selesaikan?: boolean }
    ): Promise<RiwayatPenangananBKRecord> {
      return sbSvc.sbAddPenangananBK(user, catatan, payload);
    },
    async bkEscalateCatatan(
      catatan: CatatanBKSiswaRecord,
      catatan_pengalihan?: string
    ): Promise<{ ok?: boolean; tahap_saat_ini: TahapPenangananBK }> {
      const next = await sbSvc.sbEscalateCatatanBK(catatan, catatan_pengalihan);
      return { ok: true, tahap_saat_ini: next };
    },
    async bkSetKebijakanKepala(
      catatan: CatatanBKSiswaRecord,
      payload: { kebijakan_kepala: Exclude<KebijakanKepalaType, ''>; catatan_kepala: string; tanggal: string }
    ): Promise<void> {
      await sbSvc.sbSetKebijakanKepalaBK(user, catatan, payload);
    },
    async bkUpdateCatatan(
      id: string,
      payload: { status_penanganan: 'Proses' | 'Selesai'; tindak_lanjut_atau_penghargaan?: string; deskripsi_kejadian?: string }
    ): Promise<void> {
      await sbSvc.sbUpdateCatatanBK(id, payload);
    },
    async bkDeleteCatatan(id: string): Promise<void> {
      await sbSvc.sbDeleteCatatanBK(id);
    },

    // --- REKAP ---
    async rekapOptions(): Promise<{ kelasList: KelasRecord[]; mapelList: MataPelajaranRecord[] }> {
      return sbSvc.sbGetRekapOptions(user);
    },
    async rekapAbsensiWali(kelasId: string, bulan?: string): Promise<RekapAbsensiRow[]> {
      const [siswa, absensi, kelasList] = await Promise.all([
        sbSvc.sbListSiswa(user, kelasId),
        sbSvc.sbListAbsensiWali(kelasId),
        sbSvc.sbListKelas(),
      ]);
      const namaKelas = kelasList.find((k) => k.id === kelasId)?.nama_kelas || '';
      const filtered = bulan ? absensi.filter((a) => a.tanggal.startsWith(bulan)) : absensi;
      return siswa.map((s) => {
        const rows = filtered.filter((a) => a.siswa_id === s.id);
        const Hadir = rows.filter((r) => r.status === 'Hadir').length;
        const Sakit = rows.filter((r) => r.status === 'Sakit').length;
        const Izin = rows.filter((r) => r.status === 'Izin').length;
        const Alpa = rows.filter((r) => r.status === 'Alpa').length;
        const total = Hadir + Sakit + Izin + Alpa;
        return {
          siswa_id: s.id,
          nisn: s.nisn,
          nama_siswa: s.nama_siswa,
          nama_kelas: namaKelas,
          Hadir,
          Sakit,
          Izin,
          Alpa,
          total,
          persentase_hadir: total > 0 ? Math.round((Hadir / total) * 1000) / 10 : 0,
        };
      });
    },
    async rekapAbsensiMapel(mapel: MataPelajaranRecord): Promise<RekapAbsensiRow[]> {
      const [siswa, absensi] = await Promise.all([
        sbSvc.sbListSiswa(user, mapel.kelas_id),
        sbSvc.sbListAbsensiMapel(mapel.id),
      ]);
      return siswa.map((s) => {
        const rows = absensi.filter((a) => a.siswa_id === s.id);
        const Hadir = rows.filter((r) => r.status === 'Hadir').length;
        const Sakit = rows.filter((r) => r.status === 'Sakit').length;
        const Izin = rows.filter((r) => r.status === 'Izin').length;
        const Alpa = rows.filter((r) => r.status === 'Alpa').length;
        const total = Hadir + Sakit + Izin + Alpa;
        return {
          siswa_id: s.id,
          nisn: s.nisn,
          nama_siswa: s.nama_siswa,
          nama_kelas: mapel.nama_kelas || '',
          Hadir,
          Sakit,
          Izin,
          Alpa,
          total,
          persentase_hadir: total > 0 ? Math.round((Hadir / total) * 1000) / 10 : 0,
        };
      });
    },
    async rekapNilai(mapel: MataPelajaranRecord, semester: 'Ganjil' | 'Genap'): Promise<RekapNilaiRow[]> {
      const [siswa, nilai] = await Promise.all([
        sbSvc.sbListSiswa(user, mapel.kelas_id),
        sbSvc.sbListNilaiMapel(mapel.id, semester),
      ]);
      return siswa.map((s) => {
        const rows = nilai.filter((n) => n.siswa_id === s.id);
        const getVal = (j: string) => rows.find((r) => r.jenis_nilai === j)?.skor ?? null;
        const Tugas = getVal('Tugas');
        const UH = getVal('UH');
        const UTS = getVal('UTS');
        const UAS = getVal('UAS');
        const vals = [Tugas, UH, UTS, UAS].filter((v): v is number => v !== null);
        const rata_rata = vals.length > 0 ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100 : null;
        return {
          siswa_id: s.id,
          nisn: s.nisn,
          nama_siswa: s.nama_siswa,
          nama_kelas: mapel.nama_kelas || '',
          Tugas,
          UH,
          UTS,
          UAS,
          rata_rata,
        };
      });
    },
    async rekapBK(kelasId?: string): Promise<CatatanBKSiswaRecord[]> {
      const scope = user.role === 'admin' || user.role === 'kepala_madrasah' || isGuruBKUser(user) ? 'bk' : 'wali';
      const [notes, siswa, kelas, master] = await Promise.all([
        sbSvc.sbListCatatanBK(user, scope, kelasId),
        sbSvc.sbListSiswa(user),
        sbSvc.sbListKelas(),
        sbSvc.sbListMasterBK(),
      ]);
      const sMap = new Map(siswa.map((s) => [s.id, s]));
      const kMap = new Map(kelas.map((k) => [k.id, k]));
      const mMap = new Map(master.map((m) => [m.id, m]));
      return notes.map((n) => {
        const resolvedKelasId = n.kelas_id || sMap.get(n.siswa_id)?.kelas_id || '';
        return {
          ...n,
          kelas_id: resolvedKelasId,
          nisn: sMap.get(n.siswa_id)?.nisn || '',
          nama_siswa: sMap.get(n.siswa_id)?.nama_siswa || '',
          nama_kelas: kMap.get(resolvedKelasId)?.nama_kelas || '',
          kategori_nama: n.master_kategori_id ? mMap.get(n.master_kategori_id)?.nama_item || '' : '',
        };
      });
    },

    // --- SETTINGS & PROFIL ---
    async getSettings(): Promise<AppSettingsRecord> {
      return sbSvc.sbGetSettings();
    },
    async saveSettings(payload: AppSettingsRecord): Promise<AppSettingsRecord> {
      return sbSvc.sbSaveSettings(payload);
    },
    async updateProfile(payload: {
      nip: string;
      username: string;
      nama_lengkap: string;
      email: string;
    }): Promise<{ user: UserRecord }> {
      const updated = await sbSvc.sbUpdateOwnProfile(user, payload);
      return { user: updated };
    },

    // --- ADMIN: KENAIKAN & PINDAH KELAS ---
    async moveSiswaKelas(siswaIds: string[], targetKelasId: string): Promise<{ moved: number }> {
      const moved = await sbSvc.sbMoveSiswaKelas(siswaIds, targetKelasId);
      return { moved };
    },

    // --- ADMIN: ALUMNI & KELULUSAN ---
    async listAlumni(tahunLulus?: string): Promise<AlumniRecord[]> {
      return sbSvc.sbListAlumni(tahunLulus);
    },
    async graduateSiswa(payload: {
      siswa_ids: string[];
      tahun_lulus: string;
      tanggal_lulus: string;
      catatan?: string;
    }): Promise<{ graduated: number }> {
      const [siswaList, kelasList] = await Promise.all([sbSvc.sbListSiswa(user), sbSvc.sbListKelas(user)]);
      const kMap = new Map(kelasList.map((k) => [k.id, k]));
      const selected = siswaList
        .filter((s) => payload.siswa_ids.includes(s.id))
        .map((s) => ({ ...s, nama_kelas: kMap.get(s.kelas_id)?.nama_kelas || '' }));
      const graduated = await sbSvc.sbGraduateSiswaToAlumni(selected, kMap, payload);
      return { graduated };
    },
    async saveAlumni(payload: Omit<AlumniRecord, 'id' | 'status_kelulusan'> & { id?: string }): Promise<void> {
      await sbSvc.sbSaveAlumni(payload);
    },
    async deleteAlumni(id: string): Promise<void> {
      await sbSvc.sbDeleteAlumni(id);
    },
  };
}

export type DataClient = ReturnType<typeof createDataClient>;
