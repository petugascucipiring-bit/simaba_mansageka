import { supabase } from './supabase';
import {
  DEFAULT_APP_SETTINGS,
  isGuruBKUser,
  isTeacherRole,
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
  type SiswaRecord,
  type TahapPenangananBK,
  type UserRecord,
  type UserRole,
} from '../types';
import type { SupabaseClient } from '@supabase/supabase-js';

function getSb(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Konfigurasi Supabase belum diatur. Pastikan VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY sudah diisi.'
    );
  }
  return supabase;
}

function nowIso(): string {
  return new Date().toISOString();
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

function normEmail(email: string | null | undefined): string {
  return (email || '').trim().toLowerCase();
}

function parseRole(raw: unknown): UserRole {
  if (raw === 'admin') return 'admin';
  if (raw === 'guru_bk') return 'guru_bk';
  if (raw === 'kepala_madrasah') return 'kepala_madrasah';
  return 'guru';
}

function parseBkKelasIds(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return Array.from(
      new Set(raw.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((x) => x.trim()))
    );
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return Array.from(
          new Set(
            parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((x) => x.trim())
          )
        );
      }
    } catch {
      return [];
    }
  }
  return [];
}

function isSafeLogoUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  return trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('/');
}

async function insertRowWithIdFallback(
  client: SupabaseClient,
  table: string,
  preferredId: string,
  payload: Record<string, unknown>,
  duplicateMessage: string
): Promise<Record<string, unknown>> {
  let workingPayload: Record<string, unknown> = { id: preferredId, ...payload };

  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await client.from(table).insert(workingPayload).select('*').single();
    if (!res.error && res.data) {
      return res.data as Record<string, unknown>;
    }
    if (res.error?.code === '22P02' && 'id' in workingPayload) {
      const { id: _omit, ...withoutId } = workingPayload;
      workingPayload = withoutId;
      continue;
    }
    if (res.error?.code === 'PGRST204' && res.error.message) {
      const match = res.error.message.match(/Could not find the '([^']+)' column/);
      if (match?.[1] && match[1] in workingPayload) {
        const { [match[1]]: _drop, ...rest } = workingPayload;
        workingPayload = rest;
        continue;
      }
    }
    if (res.error?.code === '23505') {
      throw new Error(duplicateMessage);
    }
    throw new Error(res.error?.message || `Gagal menyimpan data ke tabel ${table}.`);
  }

  throw new Error(`Gagal menyimpan data ke tabel ${table}.`);
}

function mapUserRow(row: Record<string, unknown>): UserRecord {
  const role = parseRole(row.role);
  const isGuruBk = role === 'guru_bk' || (role === 'guru' && Boolean(row.is_guru_bk));
  return {
    id: String(row.id ?? ''),
    nip: String(row.nip ?? ''),
    username: String(row.username ?? ''),
    nama_lengkap: String(row.nama_lengkap ?? ''),
    email: String(row.email ?? ''),
    role,
    is_guru_bk: isGuruBk,
    bk_kelas_ids: isGuruBk ? parseBkKelasIds(row.bk_kelas_ids) : [],
    status_aktif: row.status_aktif !== false,
    uid: row.uid ? String(row.uid) : undefined,
  };
}

function mapSettingsRow(row: Record<string, unknown> | null | undefined): AppSettingsRecord {
  if (!row) return { ...DEFAULT_APP_SETTINGS };
  return {
    id: String(row.id || 'default'),
    nama_aplikasi: String(row.nama_aplikasi || DEFAULT_APP_SETTINGS.nama_aplikasi),
    nama_madrasah: String(row.nama_madrasah || DEFAULT_APP_SETTINGS.nama_madrasah),
    npsn: String(row.npsn ?? ''),
    nsm: String(row.nsm ?? ''),
    alamat_madrasah: String(row.alamat_madrasah ?? ''),
    kota_kabupaten: String(row.kota_kabupaten ?? ''),
    telepon: String(row.telepon ?? ''),
    email_madrasah: String(row.email_madrasah ?? ''),
    website: String(row.website ?? ''),
    nama_kepala_madrasah: String(row.nama_kepala_madrasah ?? ''),
    nip_kepala_madrasah: String(row.nip_kepala_madrasah ?? ''),
    url_logo_madrasah: String(row.url_logo_madrasah ?? ''),
    url_logo_kemenag: String(row.url_logo_kemenag ?? ''),
    tahun_pelajaran_aktif: String(row.tahun_pelajaran_aktif || DEFAULT_APP_SETTINGS.tahun_pelajaran_aktif),
    semester_aktif: row.semester_aktif === 'Genap' ? 'Genap' : 'Ganjil',
    kkm_minimal: Number.isFinite(Number(row.kkm_minimal)) ? Number(row.kkm_minimal) : 75,
    kehadiran_minimal_persen: Number.isFinite(Number(row.kehadiran_minimal_persen))
      ? Number(row.kehadiran_minimal_persen)
      : 75,
  };
}

// ==================== 1. MANAJEMEN PENGGUNA (users) ====================

export async function sbListUsers(): Promise<UserRecord[]> {
  const client = getSb();
  const { data, error } = await client.from('users').select('*').order('nama_lengkap', { ascending: true });
  if (error) {
    throw new Error(`Gagal memuat data pengguna dari Supabase: ${error.message}`);
  }
  return (data || [])
    .map((row) => mapUserRow(row as Record<string, unknown>))
    .sort((a, b) => a.nama_lengkap.localeCompare(b.nama_lengkap));
}

export async function sbSaveUser(
  payload: Omit<UserRecord, 'id'> & { id?: string }
): Promise<UserRecord> {
  const client = getSb();
  const cleanNip = payload.nip.trim().slice(0, 40);
  const cleanUsername = payload.username.trim().slice(0, 60);
  const cleanNama = payload.nama_lengkap.trim().slice(0, 120);
  const normalizedEmail = normEmail(payload.email).slice(0, 150);

  if (!cleanNip || !cleanUsername || !cleanNama || !normalizedEmail) {
    throw new Error('NIP, username, nama lengkap, dan email wajib diisi.');
  }

  const role = parseRole(payload.role);
  const effectiveIsBk = role === 'guru_bk' || (role === 'guru' && Boolean(payload.is_guru_bk));
  const bkKelasIds = effectiveIsBk ? parseBkKelasIds(payload.bk_kelas_ids) : [];
  const ts = nowIso();

  const baseBody: Record<string, unknown> = {
    nip: cleanNip,
    username: cleanUsername,
    nama_lengkap: cleanNama,
    email: normalizedEmail,
    role,
    is_guru_bk: effectiveIsBk,
    bk_kelas_ids: bkKelasIds,
    status_aktif: payload.status_aktif !== false,
    updated_at: ts,
  };
  if (payload.uid) {
    baseBody.uid = payload.uid;
  }

  if (payload.id) {
    const { data, error } = await client
      .from('users')
      .update(baseBody)
      .eq('id', payload.id)
      .select('*')
      .single();
    if (error) {
      if (error.code === '23505') {
        throw new Error('NIP, username, atau email sudah digunakan pengguna lain.');
      }
      throw new Error(`Gagal memperbarui pengguna di Supabase: ${error.message}`);
    }
    return mapUserRow((data || { id: payload.id, ...baseBody }) as Record<string, unknown>);
  }

  const created = await insertRowWithIdFallback(
    client,
    'users',
    makeId('usr'),
    { ...baseBody, created_at: ts },
    'NIP, username, atau email sudah terdaftar.'
  );
  return mapUserRow(created);
}

export async function sbDeleteUser(id: string): Promise<void> {
  const client = getSb();
  const { error } = await client.from('users').delete().eq('id', id);
  if (error) {
    throw new Error(`Gagal menghapus pengguna di Supabase: ${error.message}`);
  }
}

export async function sbImportUsers(
  rows: { nip: string; nama_lengkap: string; email: string; username: string; is_guru_bk: boolean; role?: UserRole }[]
): Promise<{ inserted: number; updated: number }> {
  const existing = await sbListUsers();
  let inserted = 0;
  let updated = 0;
  for (const r of rows) {
    const nip = String(r.nip || '').trim();
    const username = String(r.username || '').trim();
    const nama_lengkap = String(r.nama_lengkap || '').trim();
    const email = normEmail(r.email);
    if (!nip || !username || !nama_lengkap || !email) continue;

    const match = existing.find(
      (u) => u.username.toLowerCase() === username.toLowerCase() || u.nip.toLowerCase() === nip.toLowerCase()
    );
    const resolvedRole: UserRole =
      r.role === 'kepala_madrasah' || r.role === 'admin' || r.role === 'guru_bk' ? r.role : 'guru';
    const effectiveBk = resolvedRole === 'guru_bk' || (resolvedRole === 'guru' && Boolean(r.is_guru_bk));

    await sbSaveUser({
      id: match?.id,
      nip,
      username,
      nama_lengkap,
      email,
      role: resolvedRole,
      is_guru_bk: effectiveBk,
      bk_kelas_ids: effectiveBk ? match?.bk_kelas_ids || [] : [],
      status_aktif: true,
    });
    if (match) updated++;
    else inserted++;
  }
  return { inserted, updated };
}

export async function sbUpdateOwnProfile(
  currentUser: UserRecord,
  payload: { nip: string; username: string; nama_lengkap: string; email: string }
): Promise<UserRecord> {
  const client = getSb();
  const cleanNip = payload.nip.trim().slice(0, 40);
  const cleanUsername = payload.username.trim().slice(0, 60);
  const cleanNama = payload.nama_lengkap.trim().slice(0, 120);
  const normalizedEmail = normEmail(payload.email).slice(0, 150);

  if (!cleanNip || !cleanUsername || !cleanNama || !normalizedEmail) {
    throw new Error('NIP/Kode Pengelola, username, nama lengkap, dan email wajib diisi.');
  }

  const { data, error } = await client
    .from('users')
    .update({
      nip: cleanNip,
      username: cleanUsername,
      nama_lengkap: cleanNama,
      email: normalizedEmail,
      updated_at: nowIso(),
    })
    .eq('id', currentUser.id)
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('NIP, username, atau email sudah digunakan pengguna lain.');
    }
    throw new Error(`Gagal memperbarui profil di Supabase: ${error.message}`);
  }

  return mapUserRow(
    (data || {
      ...currentUser,
      nip: cleanNip,
      username: cleanUsername,
      nama_lengkap: cleanNama,
      email: normalizedEmail,
    }) as Record<string, unknown>
  );
}

// ==================== 2. KELAS (kelas) ====================

export async function sbListKelas(currentUser?: UserRecord): Promise<KelasRecord[]> {
  const client = getSb();
  const { data, error } = await client.from('kelas').select('*').order('nama_kelas', { ascending: true });
  if (error) {
    throw new Error(`Gagal memuat data kelas dari Supabase: ${error.message}`);
  }

  let list = (data || []).map((row) => {
    const r = row as Record<string, unknown>;
    return {
      id: String(r.id ?? ''),
      nama_kelas: String(r.nama_kelas ?? ''),
      tahun_ajaran: String(r.tahun_ajaran ?? ''),
      wali_kelas_id: r.wali_kelas_id ? String(r.wali_kelas_id) : null,
    };
  });

  if (
    currentUser &&
    currentUser.role === 'guru_bk' &&
    Array.isArray(currentUser.bk_kelas_ids) &&
    currentUser.bk_kelas_ids.length > 0
  ) {
    // Allow Guru BK to see their assigned BK classes (or if acting as wali kelas)
    const allowedSet = new Set(currentUser.bk_kelas_ids);
    list = list.filter((k) => allowedSet.has(k.id) || k.wali_kelas_id === currentUser.id);
  }

  return list.sort((a, b) => a.nama_kelas.localeCompare(b.nama_kelas));
}

export async function sbSaveKelas(payload: {
  id?: string;
  nama_kelas: string;
  tahun_ajaran: string;
  wali_kelas_id: string | null;
}): Promise<void> {
  const client = getSb();
  const cleanNama = payload.nama_kelas.trim().slice(0, 60);
  const cleanTahun = payload.tahun_ajaran.trim().slice(0, 20);
  if (!cleanNama || !cleanTahun) {
    throw new Error('Nama kelas dan tahun ajaran wajib diisi.');
  }
  const ts = nowIso();
  const body = {
    nama_kelas: cleanNama,
    tahun_ajaran: cleanTahun,
    wali_kelas_id: payload.wali_kelas_id || null,
    updated_at: ts,
  };

  if (payload.id) {
    const { error } = await client.from('kelas').update(body).eq('id', payload.id);
    if (error) {
      if (error.code === '23505') {
        throw new Error('Nama kelas sudah terdaftar.');
      }
      throw new Error(`Gagal memperbarui kelas di Supabase: ${error.message}`);
    }
    return;
  }

  await insertRowWithIdFallback(
    client,
    'kelas',
    makeId('kls'),
    { ...body, created_at: ts },
    'Nama kelas sudah terdaftar.'
  );
}

export async function sbDeleteKelas(id: string): Promise<void> {
  const client = getSb();
  const { error } = await client.from('kelas').delete().eq('id', id);
  if (error) {
    throw new Error(`Gagal menghapus kelas di Supabase: ${error.message}`);
  }
}

// ==================== 3. SISWA (siswa) ====================

export async function sbListSiswa(currentUser: UserRecord, kelasId?: string): Promise<SiswaRecord[]> {
  const client = getSb();
  let query = client.from('siswa').select('*').order('nama_siswa', { ascending: true });
  if (kelasId) {
    query = query.eq('kelas_id', kelasId);
  }
  const { data, error } = await query;
  if (error) {
    throw new Error(`Gagal memuat data siswa dari Supabase: ${error.message}`);
  }

  let list: SiswaRecord[] = (data || []).map((row) => {
    const r = row as Record<string, unknown>;
    return {
      id: String(r.id ?? ''),
      nisn: String(r.nisn ?? ''),
      nama_siswa: String(r.nama_siswa ?? ''),
      jenis_kelamin: (r.jenis_kelamin === 'P' ? 'P' : 'L') as 'L' | 'P',
      kelas_id: String(r.kelas_id ?? ''),
    };
  });

  if (
    !kelasId &&
    currentUser.role === 'guru_bk' &&
    Array.isArray(currentUser.bk_kelas_ids) &&
    currentUser.bk_kelas_ids.length > 0
  ) {
    const allowedSet = new Set(currentUser.bk_kelas_ids);
    list = list.filter((s) => allowedSet.has(s.kelas_id));
  }

  return list.sort((a, b) => a.nama_siswa.localeCompare(b.nama_siswa));
}

export async function sbSaveSiswa(payload: {
  id?: string;
  nisn: string;
  nama_siswa: string;
  jenis_kelamin: 'L' | 'P';
  kelas_id: string;
}): Promise<void> {
  const client = getSb();
  const cleanNisn = payload.nisn.trim();
  const cleanNama = payload.nama_siswa.trim();
  if (!cleanNisn || !cleanNama || !['L', 'P'].includes(payload.jenis_kelamin) || !payload.kelas_id) {
    throw new Error('NISN, nama siswa, jenis kelamin (L/P), dan kelas wajib diisi.');
  }
  const ts = nowIso();
  const body = {
    nisn: cleanNisn,
    nama_siswa: cleanNama,
    jenis_kelamin: payload.jenis_kelamin,
    kelas_id: payload.kelas_id,
    updated_at: ts,
  };

  if (payload.id) {
    const { error } = await client.from('siswa').update(body).eq('id', payload.id);
    if (error) {
      if (error.code === '23505') {
        throw new Error('NISN sudah digunakan siswa lain.');
      }
      throw new Error(`Gagal memperbarui data siswa di Supabase: ${error.message}`);
    }
    return;
  }

  await insertRowWithIdFallback(
    client,
    'siswa',
    makeId('sis'),
    { ...body, created_at: ts },
    'NISN sudah terdaftar.'
  );
}

export async function sbDeleteSiswa(id: string): Promise<void> {
  const client = getSb();
  const { error } = await client.from('siswa').delete().eq('id', id);
  if (error) {
    throw new Error(`Gagal menghapus data siswa di Supabase: ${error.message}`);
  }
}

export async function sbImportSiswa(
  currentUser: UserRecord,
  rows: { nisn: string; nama_siswa: string; jenis_kelamin: 'L' | 'P'; nama_kelas: string }[]
): Promise<{ inserted: number; updated: number }> {
  const [kelasList, existingSiswa] = await Promise.all([sbListKelas(currentUser), sbListSiswa(currentUser)]);
  const kByName = new Map(kelasList.map((k) => [k.nama_kelas.trim().toLowerCase(), k]));
  const sByNisn = new Map(existingSiswa.map((s) => [s.nisn.trim(), s]));
  let inserted = 0;
  let updated = 0;
  for (const r of rows) {
    const k = kByName.get(String(r.nama_kelas || '').trim().toLowerCase());
    const nisn = String(r.nisn || '').trim();
    const nama = String(r.nama_siswa || '').trim();
    if (!k || !nisn || !nama || !['L', 'P'].includes(r.jenis_kelamin)) continue;

    const prev = sByNisn.get(nisn);
    await sbSaveSiswa({
      id: prev?.id,
      nisn,
      nama_siswa: nama,
      jenis_kelamin: r.jenis_kelamin,
      kelas_id: k.id,
    });
    if (prev) updated++;
    else inserted++;
  }
  return { inserted, updated };
}

export async function sbMoveSiswaKelas(siswaIds: string[], targetKelasId: string): Promise<number> {
  const client = getSb();
  const cleanIds = Array.from(new Set(siswaIds.filter((x) => typeof x === 'string' && x.trim().length > 0)));
  if (cleanIds.length === 0 || !targetKelasId) {
    throw new Error('Pilih minimal satu siswa dan kelas tujuan.');
  }

  const { data: targetKelas, error: kErr } = await client
    .from('kelas')
    .select('id')
    .eq('id', targetKelasId)
    .maybeSingle();
  if (kErr || !targetKelas) {
    throw new Error('Kelas tujuan tidak ditemukan.');
  }

  const ts = nowIso();
  let moved = 0;
  for (let i = 0; i < cleanIds.length; i += 200) {
    const chunk = cleanIds.slice(i, i + 200);
    const { data, error } = await client
      .from('siswa')
      .update({ kelas_id: targetKelasId, updated_at: ts })
      .in('id', chunk)
      .select('id');
    if (error) {
      throw new Error(`Gagal memindahkan siswa di Supabase: ${error.message}`);
    }
    moved += (data || []).length;
  }
  return moved;
}

// ==================== 4. MATA PELAJARAN (mata_pelajaran) ====================

export async function sbListMapel(currentUser: UserRecord): Promise<MataPelajaranRecord[]> {
  const client = getSb();
  let query = client.from('mata_pelajaran').select('*').order('nama_mapel', { ascending: true });
  if (currentUser.role !== 'admin' && currentUser.role !== 'kepala_madrasah') {
    query = query.eq('guru_id', currentUser.id);
  }
  const { data, error } = await query;
  if (error) {
    throw new Error(`Gagal memuat data mata pelajaran dari Supabase: ${error.message}`);
  }
  return (data || []).map((row) => {
    const r = row as Record<string, unknown>;
    return {
      id: String(r.id ?? ''),
      nama_mapel: String(r.nama_mapel ?? ''),
      kelas_id: String(r.kelas_id ?? ''),
      guru_id: String(r.guru_id ?? ''),
      hari: String(r.hari ?? ''),
      jam_mulai: String(r.jam_mulai ?? ''),
      jam_selesai: String(r.jam_selesai ?? ''),
    };
  });
}

export async function sbSaveMapel(payload: {
  id?: string;
  nama_mapel: string;
  kelas_id: string;
  guru_id: string;
  hari: string;
  jam_mulai: string;
  jam_selesai: string;
}): Promise<void> {
  const client = getSb();
  const cleanNama = payload.nama_mapel.trim().slice(0, 100);
  if (!cleanNama || !payload.kelas_id || !payload.guru_id) {
    throw new Error('Nama mata pelajaran, kelas, dan guru pengampu wajib diisi.');
  }
  const ts = nowIso();
  const body = {
    nama_mapel: cleanNama,
    kelas_id: payload.kelas_id,
    guru_id: payload.guru_id,
    hari: (payload.hari || '').trim().slice(0, 20),
    jam_mulai: (payload.jam_mulai || '').trim().slice(0, 10),
    jam_selesai: (payload.jam_selesai || '').trim().slice(0, 10),
    updated_at: ts,
  };

  if (payload.id) {
    const { error } = await client.from('mata_pelajaran').update(body).eq('id', payload.id);
    if (error) {
      if (error.code === '23505') {
        throw new Error('Kombinasi mata pelajaran dan kelas sudah ada.');
      }
      throw new Error(`Gagal memperbarui mata pelajaran di Supabase: ${error.message}`);
    }
    return;
  }

  await insertRowWithIdFallback(
    client,
    'mata_pelajaran',
    makeId('mpl'),
    { ...body, created_at: ts },
    'Mata pelajaran ini sudah terdaftar untuk kelas tersebut.'
  );
}

export async function sbSaveMapelBatch(
  payload: {
    nama_mapel: string;
    kelas_ids: string[];
    guru_id: string;
    hari: string;
    jam_mulai: string;
    jam_selesai: string;
  },
  existingMapel: MataPelajaranRecord[]
): Promise<{ inserted: number; skipped: number }> {
  const cleanNama = payload.nama_mapel.trim().slice(0, 100);
  const uniqueKelasIds = Array.from(new Set(payload.kelas_ids.filter(Boolean)));
  if (!cleanNama || uniqueKelasIds.length === 0 || !payload.guru_id) {
    throw new Error('Nama mata pelajaran, minimal satu kelas, dan guru pengampu wajib diisi.');
  }

  let inserted = 0;
  let skipped = 0;

  for (const kelasId of uniqueKelasIds) {
    const duplicate = existingMapel.some(
      (m) => m.kelas_id === kelasId && m.nama_mapel.trim().toLowerCase() === cleanNama.toLowerCase()
    );
    if (duplicate) {
      skipped++;
      continue;
    }
    await sbSaveMapel({
      nama_mapel: cleanNama,
      kelas_id: kelasId,
      guru_id: payload.guru_id,
      hari: payload.hari,
      jam_mulai: payload.jam_mulai,
      jam_selesai: payload.jam_selesai,
    });
    inserted++;
  }

  if (inserted === 0) {
    throw new Error('Mata pelajaran ini sudah terdaftar untuk semua kelas yang dipilih.');
  }

  return { inserted, skipped };
}

export async function sbDeleteMapel(id: string): Promise<void> {
  const client = getSb();
  const { error } = await client.from('mata_pelajaran').delete().eq('id', id);
  if (error) {
    throw new Error(`Gagal menghapus mata pelajaran di Supabase: ${error.message}`);
  }
}

export async function sbImportMapel(
  currentUser: UserRecord,
  rows: {
    nama_mapel: string;
    nama_kelas: string;
    nip_atau_username_guru: string;
    hari: string;
    jam_mulai: string;
    jam_selesai: string;
  }[]
): Promise<{ inserted: number; updated: number }> {
  const [kelasList, users, existing] = await Promise.all([
    sbListKelas(currentUser),
    sbListUsers(),
    sbListMapel(currentUser),
  ]);
  const kMap = new Map(kelasList.map((k) => [k.nama_kelas.trim().toLowerCase(), k]));
  const uMap = new Map<string, UserRecord>();
  for (const u of users.filter((x) => isTeacherRole(x.role))) {
    uMap.set(u.nip.trim().toLowerCase(), u);
    uMap.set(u.username.trim().toLowerCase(), u);
  }
  let inserted = 0;
  let updated = 0;
  for (const r of rows) {
    const k = kMap.get(String(r.nama_kelas || '').trim().toLowerCase());
    const g = uMap.get(String(r.nip_atau_username_guru || '').trim().toLowerCase());
    if (!k || !g) continue;

    const prev = existing.find(
      (m) => m.kelas_id === k.id && m.nama_mapel.trim().toLowerCase() === String(r.nama_mapel || '').trim().toLowerCase()
    );
    await sbSaveMapel({
      id: prev?.id,
      nama_mapel: r.nama_mapel,
      kelas_id: k.id,
      guru_id: g.id,
      hari: r.hari,
      jam_mulai: r.jam_mulai,
      jam_selesai: r.jam_selesai,
    });
    if (prev) updated++;
    else inserted++;
  }
  return { inserted, updated };
}

// ==================== 5. ALUMNI (alumni) ====================

export async function sbListAlumni(tahunLulus?: string): Promise<AlumniRecord[]> {
  const client = getSb();
  let query = client.from('alumni').select('*');
  if (tahunLulus && tahunLulus.trim()) {
    query = query.eq('tahun_lulus', tahunLulus.trim());
  }
  const { data, error } = await query;
  if (error) {
    throw new Error(`Gagal memuat data alumni dari Supabase: ${error.message}`);
  }
  return (data || [])
    .map((row) => {
      const r = row as Record<string, unknown>;
      return {
        id: String(r.id ?? ''),
        nisn: String(r.nisn ?? ''),
        nama_siswa: String(r.nama_siswa ?? ''),
        jenis_kelamin: (r.jenis_kelamin === 'P' ? 'P' : 'L') as 'L' | 'P',
        kelas_terakhir: String(r.kelas_terakhir ?? ''),
        tahun_lulus: String(r.tahun_lulus ?? ''),
        tanggal_lulus: String(r.tanggal_lulus ?? ''),
        status_kelulusan: 'Lulus' as const,
        nomor_ijazah: String(r.nomor_ijazah ?? ''),
        catatan: String(r.catatan ?? ''),
      };
    })
    .sort((a, b) => b.tahun_lulus.localeCompare(a.tahun_lulus) || a.nama_siswa.localeCompare(b.nama_siswa));
}

export async function sbSaveAlumni(
  payload: Omit<AlumniRecord, 'id' | 'status_kelulusan'> & { id?: string }
): Promise<void> {
  const client = getSb();
  const cleanNisn = payload.nisn.trim();
  const cleanNama = payload.nama_siswa.trim();
  const cleanKelas = payload.kelas_terakhir.trim();
  const cleanTahun = payload.tahun_lulus.trim();
  const cleanTanggal = payload.tanggal_lulus.trim();
  if (!cleanNisn || !cleanNama || !['L', 'P'].includes(payload.jenis_kelamin) || !cleanKelas || !cleanTahun || !cleanTanggal) {
    throw new Error('NISN, nama, jenis kelamin, kelas terakhir, tahun lulus, dan tanggal lulus wajib diisi.');
  }

  const ts = nowIso();
  const body = {
    nisn: cleanNisn,
    nama_siswa: cleanNama,
    jenis_kelamin: payload.jenis_kelamin,
    kelas_terakhir: cleanKelas,
    tahun_lulus: cleanTahun,
    tanggal_lulus: cleanTanggal,
    status_kelulusan: 'Lulus',
    nomor_ijazah: (payload.nomor_ijazah || '').trim(),
    catatan: (payload.catatan || '').trim(),
    updated_at: ts,
  };

  if (payload.id) {
    const { error } = await client.from('alumni').update(body).eq('id', payload.id);
    if (error) {
      if (error.code === '23505') {
        throw new Error('NISN sudah digunakan alumni lain.');
      }
      throw new Error(`Gagal memperbarui data alumni di Supabase: ${error.message}`);
    }
    return;
  }

  await insertRowWithIdFallback(
    client,
    'alumni',
    makeId('alm'),
    { ...body, created_at: ts },
    'NISN alumni sudah terdaftar.'
  );
}

export async function sbGraduateSiswaToAlumni(
  selectedSiswa: SiswaRecord[],
  kelasMap: Map<string, KelasRecord>,
  payload: { tahun_lulus: string; tanggal_lulus: string; catatan?: string }
): Promise<number> {
  const client = getSb();
  const cleanTahun = payload.tahun_lulus.trim();
  const cleanTanggal = payload.tanggal_lulus.trim();
  const cleanCatatan = (payload.catatan || '').trim();

  if (selectedSiswa.length === 0 || !cleanTahun || !/^\d{4}-\d{2}-\d{2}$/.test(cleanTanggal)) {
    throw new Error('Pilih siswa, tahun lulus, dan tanggal kelulusan (YYYY-MM-DD) dengan benar.');
  }

  const ts = nowIso();
  const graduatedIds: string[] = [];

  for (const s of selectedSiswa) {
    const kelasNama = s.nama_kelas || kelasMap.get(s.kelas_id)?.nama_kelas || 'XII';
    const alumniPayload = {
      nisn: s.nisn.trim(),
      nama_siswa: s.nama_siswa.trim(),
      jenis_kelamin: s.jenis_kelamin,
      kelas_terakhir: kelasNama,
      tahun_lulus: cleanTahun,
      tanggal_lulus: cleanTanggal,
      status_kelulusan: 'Lulus',
      nomor_ijazah: '',
      catatan: cleanCatatan,
      updated_at: ts,
    };

    const existing = await client
      .from('alumni')
      .select('id')
      .eq('nisn', alumniPayload.nisn)
      .maybeSingle();

    if (existing.data?.id) {
      const { error: updErr } = await client.from('alumni').update(alumniPayload).eq('id', existing.data.id);
      if (updErr) {
        throw new Error(`Gagal memperbarui data alumni ${s.nama_siswa}: ${updErr.message}`);
      }
    } else {
      await insertRowWithIdFallback(
        client,
        'alumni',
        makeId('alm'),
        { ...alumniPayload, created_at: ts },
        `NISN ${s.nisn} sudah terdaftar di alumni.`
      );
    }
    graduatedIds.push(s.id);
  }

  for (let i = 0; i < graduatedIds.length; i += 200) {
    const chunk = graduatedIds.slice(i, i + 200);
    const { error: delErr } = await client.from('siswa').delete().in('id', chunk);
    if (delErr) {
      throw new Error(`Gagal menghapus siswa lulus dari daftar aktif: ${delErr.message}`);
    }
  }

  return graduatedIds.length;
}

export async function sbDeleteAlumni(id: string): Promise<void> {
  const client = getSb();
  const { error } = await client.from('alumni').delete().eq('id', id);
  if (error) {
    throw new Error(`Gagal menghapus data alumni di Supabase: ${error.message}`);
  }
}

// ==================== 6. PENGATURAN APLIKASI (pengaturan_aplikasi) ====================

export async function sbGetSettings(): Promise<AppSettingsRecord> {
  const client = getSb();
  const { data, error } = await client.from('pengaturan_aplikasi').select('*').limit(1);
  if (error) {
    throw new Error(`Gagal memuat pengaturan aplikasi dari Supabase: ${error.message}`);
  }
  const row = data && data.length > 0 ? (data[0] as Record<string, unknown>) : null;
  return mapSettingsRow(row);
}

export async function sbSaveSettings(payload: AppSettingsRecord): Promise<AppSettingsRecord> {
  const client = getSb();
  const namaAplikasi = payload.nama_aplikasi.trim();
  const namaMadrasah = payload.nama_madrasah.trim();
  const tahunPelajaran = payload.tahun_pelajaran_aktif.trim();
  const semester = payload.semester_aktif === 'Genap' ? 'Genap' : 'Ganjil';
  const kkm = Number(payload.kkm_minimal);
  const kehadiran = Number(payload.kehadiran_minimal_persen);
  const logoMadrasah = payload.url_logo_madrasah.trim();
  const logoKemenag = payload.url_logo_kemenag.trim();

  if (!namaAplikasi || !namaMadrasah || !tahunPelajaran) {
    throw new Error('Nama aplikasi, nama madrasah, tahun pelajaran aktif, dan semester wajib diisi.');
  }
  if (!isSafeLogoUrl(logoMadrasah) || !isSafeLogoUrl(logoKemenag)) {
    throw new Error('URL logo harus diawali dengan https://, http://, atau / (atau dikosongkan).');
  }
  if (Number.isNaN(kkm) || kkm < 0 || kkm > 100 || Number.isNaN(kehadiran) || kehadiran < 0 || kehadiran > 100) {
    throw new Error('Parameter KKM Minimal dan Kehadiran Minimal harus bernilai 0 sampai 100.');
  }

  const ts = nowIso();
  const body = {
    nama_aplikasi: namaAplikasi,
    nama_madrasah: namaMadrasah,
    npsn: payload.npsn.trim(),
    nsm: payload.nsm.trim(),
    alamat_madrasah: payload.alamat_madrasah.trim(),
    kota_kabupaten: payload.kota_kabupaten.trim(),
    telepon: payload.telepon.trim(),
    email_madrasah: payload.email_madrasah.trim(),
    website: payload.website.trim(),
    nama_kepala_madrasah: payload.nama_kepala_madrasah.trim(),
    nip_kepala_madrasah: payload.nip_kepala_madrasah.trim(),
    url_logo_madrasah: logoMadrasah,
    url_logo_kemenag: logoKemenag,
    tahun_pelajaran_aktif: tahunPelajaran,
    semester_aktif: semester,
    kkm_minimal: Math.round(kkm * 100) / 100,
    kehadiran_minimal_persen: Math.round(kehadiran * 100) / 100,
    updated_at: ts,
  };

  const { data: existingRows, error: fetchErr } = await client.from('pengaturan_aplikasi').select('id').limit(1);
  if (fetchErr) {
    throw new Error(`Gagal memeriksa pengaturan aplikasi di Supabase: ${fetchErr.message}`);
  }

  if (existingRows && existingRows.length > 0 && existingRows[0].id) {
    const existingId = String(existingRows[0].id);
    const { data, error } = await client
      .from('pengaturan_aplikasi')
      .update(body)
      .eq('id', existingId)
      .select('*')
      .single();
    if (error) {
      throw new Error(`Gagal memperbarui pengaturan aplikasi di Supabase: ${error.message}`);
    }
    return mapSettingsRow((data || { id: existingId, ...body }) as Record<string, unknown>);
  }

  const created = await insertRowWithIdFallback(
    client,
    'pengaturan_aplikasi',
    'default',
    { ...body, created_at: ts },
    'Pengaturan aplikasi sudah ada.'
  );
  return mapSettingsRow(created);
}

// ==================== HELPER REKAP OPTIONS ====================

export async function sbGetRekapOptions(
  currentUser: UserRecord
): Promise<{ kelasList: KelasRecord[]; mapelList: MataPelajaranRecord[] }> {
  const [allKelas, allMapel, allUsers] = await Promise.all([
    sbListKelas(),
    sbListMapel(currentUser),
    sbListUsers(),
  ]);
  const kMap = new Map(allKelas.map((k) => [k.id, k]));
  const uMap = new Map(allUsers.map((u) => [u.id, u]));

  let scopedKelas = allKelas;
  if (currentUser.role !== 'admin' && currentUser.role !== 'kepala_madrasah') {
    if (isGuruBKUser(currentUser)) {
      const bkScope = Array.isArray(currentUser.bk_kelas_ids) ? currentUser.bk_kelas_ids : [];
      if (bkScope.length > 0) {
        const bkSet = new Set(bkScope);
        scopedKelas = allKelas.filter((k) => bkSet.has(k.id) || k.wali_kelas_id === currentUser.id);
      }
    } else {
      scopedKelas = allKelas.filter((k) => k.wali_kelas_id === currentUser.id);
    }
  }

  const enrichedMapel = allMapel.map((m) => ({
    ...m,
    nama_kelas: kMap.get(m.kelas_id)?.nama_kelas || '',
    tahun_ajaran: kMap.get(m.kelas_id)?.tahun_ajaran || '',
    guru_nama: uMap.get(m.guru_id)?.nama_lengkap || '',
  }));

  return {
    kelasList: scopedKelas,
    mapelList: enrichedMapel,
  };
}

// ==================== 7. MASTER KATEGORI BK (master_kategori_bk) ====================

function parseJenisBK(raw: unknown): JenisBK {
  if (raw === 'prestasi') return 'prestasi';
  if (raw === 'perbuatan_positif') return 'perbuatan_positif';
  return 'pelanggaran';
}

export async function sbListMasterBK(): Promise<MasterKategoriBKRecord[]> {
  const client = getSb();
  const { data, error } = await client.from('master_kategori_bk').select('*');
  if (error) {
    throw new Error(`Gagal memuat master kategori BK dari Supabase: ${error.message}`);
  }
  return (data || []).map((row) => {
    const r = row as Record<string, unknown>;
    return {
      id: String(r.id ?? ''),
      jenis: parseJenisBK(r.jenis),
      tingkatan: String(r.tingkatan ?? '') as MasterKategoriBKRecord['tingkatan'],
      nama_item: String(r.nama_item ?? ''),
    };
  });
}

export async function sbSaveMasterBK(payload: {
  id?: string;
  jenis: JenisBK;
  tingkatan: string;
  nama_item: string;
}): Promise<void> {
  const client = getSb();
  const cleanItem = payload.nama_item.trim();
  if (!cleanItem || !payload.tingkatan) {
    throw new Error('Jenis, tingkatan/kategori, dan uraian item wajib diisi.');
  }
  const ts = nowIso();
  const body = {
    jenis: payload.jenis,
    tingkatan: payload.tingkatan,
    nama_item: cleanItem,
    updated_at: ts,
  };

  if (payload.id) {
    const { error } = await client.from('master_kategori_bk').update(body).eq('id', payload.id);
    if (error) {
      throw new Error(`Gagal memperbarui kategori BK di Supabase: ${error.message}`);
    }
    return;
  }

  await insertRowWithIdFallback(
    client,
    'master_kategori_bk',
    makeId('bk'),
    { ...body, created_at: ts },
    'Kategori BK sudah ada.'
  );
}

export async function sbDeleteMasterBK(id: string): Promise<void> {
  const client = getSb();
  const { error } = await client.from('master_kategori_bk').delete().eq('id', id);
  if (error) {
    throw new Error(`Gagal menghapus kategori BK di Supabase: ${error.message}`);
  }
}

// ==================== 8. ABSENSI WALI KELAS (absensi_wali_kelas) ====================

export async function sbListAbsensiWali(
  kelasId: string,
  tanggal?: string
): Promise<AbsensiWaliKelasRecord[]> {
  const client = getSb();
  let query = client.from('absensi_wali_kelas').select('*').eq('kelas_id', kelasId);
  if (tanggal) {
    query = query.eq('tanggal', tanggal);
  }
  const { data, error } = await query;
  if (error) {
    throw new Error(`Gagal memuat absensi wali kelas dari Supabase: ${error.message}`);
  }
  return (data || []).map((row) => {
    const r = row as Record<string, unknown>;
    return {
      id: String(r.id ?? ''),
      siswa_id: String(r.siswa_id ?? ''),
      kelas_id: String(r.kelas_id ?? ''),
      tanggal: String(r.tanggal ?? ''),
      status: String(r.status ?? 'Hadir') as AbsensiWaliKelasRecord['status'],
      keterangan: String(r.keterangan ?? ''),
    };
  });
}

export async function sbSaveAbsensiWali(
  kelas: KelasRecord,
  tanggal: string,
  entries: { siswa_id: string; status: string; keterangan: string }[]
): Promise<void> {
  if (!entries || entries.length === 0) return;
  const client = getSb();
  const ts = nowIso();
  const rows = entries.map((e) => ({
    id: `${kelas.id}_${e.siswa_id}_${tanggal}`.replace(/[^a-zA-Z0-9_-]/g, '_'),
    siswa_id: e.siswa_id,
    kelas_id: kelas.id,
    tanggal,
    status: e.status,
    keterangan: (e.keterangan || '').trim().slice(0, 300),
    created_at: ts,
    updated_at: ts,
  }));

  const { error } = await client.from('absensi_wali_kelas').upsert(rows, { onConflict: 'id' });
  if (error) {
    throw new Error(`Gagal menyimpan absensi wali kelas ke Supabase: ${error.message}`);
  }
}

// ==================== 9. ABSENSI MAPEL (absensi_mapel) ====================

export async function sbListAbsensiMapel(
  mapelId: string,
  tanggal?: string,
  pertemuan_ke?: number
): Promise<AbsensiMapelRecord[]> {
  const client = getSb();
  let query = client.from('absensi_mapel').select('*').eq('mapel_id', mapelId);
  if (tanggal) {
    query = query.eq('tanggal', tanggal);
  }
  if (pertemuan_ke !== undefined) {
    query = query.eq('pertemuan_ke', pertemuan_ke);
  }
  const { data, error } = await query;
  if (error) {
    throw new Error(`Gagal memuat absensi mapel dari Supabase: ${error.message}`);
  }
  return (data || []).map((row) => {
    const r = row as Record<string, unknown>;
    return {
      id: String(r.id ?? ''),
      siswa_id: String(r.siswa_id ?? ''),
      mapel_id: String(r.mapel_id ?? ''),
      tanggal: String(r.tanggal ?? ''),
      pertemuan_ke: Number(r.pertemuan_ke || 1),
      status: String(r.status ?? 'Hadir') as AbsensiMapelRecord['status'],
      keterangan: String(r.keterangan ?? ''),
    };
  });
}

export async function sbSaveAbsensiMapel(
  mapel: MataPelajaranRecord,
  tanggal: string,
  pertemuan_ke: number,
  entries: { siswa_id: string; status: string; keterangan: string }[]
): Promise<void> {
  if (!entries || entries.length === 0) return;
  const client = getSb();
  const ts = nowIso();
  const rows = entries.map((e) => ({
    id: `${mapel.id}_${e.siswa_id}_${tanggal}_p${pertemuan_ke}`.replace(/[^a-zA-Z0-9_-]/g, '_'),
    siswa_id: e.siswa_id,
    mapel_id: mapel.id,
    tanggal,
    pertemuan_ke,
    status: e.status,
    keterangan: (e.keterangan || '').trim().slice(0, 300),
    created_at: ts,
    updated_at: ts,
  }));

  const { error } = await client.from('absensi_mapel').upsert(rows, { onConflict: 'id' });
  if (error) {
    throw new Error(`Gagal menyimpan absensi mapel ke Supabase: ${error.message}`);
  }
}

// ==================== 10. NILAI MAPEL (nilai_mapel) ====================

export async function sbListNilaiMapel(
  mapelId: string,
  semester: string
): Promise<NilaiMapelRecord[]> {
  const client = getSb();
  const { data, error } = await client
    .from('nilai_mapel')
    .select('*')
    .eq('mapel_id', mapelId)
    .eq('semester', semester);
  if (error) {
    throw new Error(`Gagal memuat nilai mapel dari Supabase: ${error.message}`);
  }
  return (data || []).map((row) => {
    const r = row as Record<string, unknown>;
    return {
      id: String(r.id ?? ''),
      siswa_id: String(r.siswa_id ?? ''),
      mapel_id: String(r.mapel_id ?? ''),
      jenis_nilai: String(r.jenis_nilai ?? 'Tugas') as NilaiMapelRecord['jenis_nilai'],
      skor: Number(r.skor ?? 0),
      semester: (r.semester === 'Genap' ? 'Genap' : 'Ganjil') as 'Ganjil' | 'Genap',
    };
  });
}

export async function sbSaveNilaiMapel(
  mapel: MataPelajaranRecord,
  semester: 'Ganjil' | 'Genap',
  entries: { siswa_id: string; jenis_nilai: string; skor: number }[]
): Promise<void> {
  if (!entries || entries.length === 0) return;
  const client = getSb();
  const ts = nowIso();
  const rows = entries.map((e) => ({
    id: `${mapel.id}_${e.siswa_id}_${e.jenis_nilai}_${semester}`.replace(/[^a-zA-Z0-9_-]/g, '_'),
    siswa_id: e.siswa_id,
    mapel_id: mapel.id,
    jenis_nilai: e.jenis_nilai,
    skor: e.skor,
    semester,
    created_at: ts,
    updated_at: ts,
  }));

  const { error } = await client.from('nilai_mapel').upsert(rows, { onConflict: 'id' });
  if (error) {
    throw new Error(`Gagal menyimpan nilai mapel ke Supabase: ${error.message}`);
  }
}

// ==================== 11. CATATAN & PENANGANAN BK (catatan_bk_siswa & penanganan_bk) ====================

async function updateRowWithOptionalColumns(
  client: SupabaseClient,
  table: string,
  id: string,
  payload: Record<string, unknown>
): Promise<void> {
  let workingPayload = { ...payload };
  for (let attempt = 0; attempt < 6; attempt++) {
    const { error } = await client.from(table).update(workingPayload).eq('id', id);
    if (!error) return;
    if (error.code === 'PGRST204' && error.message) {
      const match = error.message.match(/Could not find the '([^']+)' column/);
      if (match?.[1] && match[1] in workingPayload) {
        const { [match[1]]: _drop, ...rest } = workingPayload;
        workingPayload = rest;
        continue;
      }
    }
    throw new Error(error.message || `Gagal memperbarui data pada tabel ${table}.`);
  }
}

export async function sbListCatatanBK(
  currentUser: UserRecord,
  scope: 'bk' | 'wali',
  kelasId?: string
): Promise<CatatanBKSiswaRecord[]> {
  const client = getSb();
  const [catatanRes, historyRes, siswaRes, kelasRes, usersRes] = await Promise.all([
    client.from('catatan_bk_siswa').select('*'),
    client.from('penanganan_bk').select('*'),
    client.from('siswa').select('id, kelas_id'),
    client.from('kelas').select('id, wali_kelas_id'),
    client.from('users').select('id, nama_lengkap, nip, email'),
  ]);

  if (catatanRes.error) {
    throw new Error(`Gagal memuat catatan BK dari Supabase: ${catatanRes.error.message}`);
  }

  const siswaKelasMap = new Map(
    (siswaRes.data || []).map((s) => [String((s as Record<string, unknown>).id ?? ''), String((s as Record<string, unknown>).kelas_id ?? '')])
  );
  const kelasWaliMap = new Map(
    (kelasRes.data || []).map((k) => [
      String((k as Record<string, unknown>).id ?? ''),
      (k as Record<string, unknown>).wali_kelas_id ? String((k as Record<string, unknown>).wali_kelas_id) : null,
    ])
  );
  const userMap = new Map(
    (usersRes.data || []).map((u) => {
      const ur = u as Record<string, unknown>;
      return [
        String(ur.id ?? ''),
        {
          nama_lengkap: String(ur.nama_lengkap ?? ''),
          nip: String(ur.nip ?? ''),
          email: String(ur.email ?? ''),
        },
      ];
    })
  );

  const historyByCatatan = new Map<string, RiwayatPenangananBKRecord[]>();
  if (!historyRes.error && Array.isArray(historyRes.data)) {
    for (const rawH of historyRes.data) {
      const h = rawH as Record<string, unknown>;
      const cid = String(h.catatan_id ?? '');
      const petugasId = String(h.petugas_id ?? '');
      const petugasInfo = userMap.get(petugasId);
      const list = historyByCatatan.get(cid) || [];
      list.push({
        id: String(h.id ?? ''),
        catatan_id: cid,
        tahap: Number(h.tahap || 1) as TahapPenangananBK,
        penanganan_ke: Number(h.penanganan_ke || 1),
        petugas_id: petugasId,
        petugas_nama: String(h.petugas_nama || petugasInfo?.nama_lengkap || ''),
        petugas_nip: String(h.petugas_nip || petugasInfo?.nip || ''),
        petugas_email: String(h.petugas_email || petugasInfo?.email || ''),
        petugas_jabatan: String(h.petugas_jabatan ?? ''),
        tanggal: String(h.tanggal ?? ''),
        catatan_pembinaan: String(h.catatan_pembinaan ?? ''),
        tindak_lanjut: String(h.tindak_lanjut ?? ''),
      });
      historyByCatatan.set(cid, list);
    }
    for (const [, list] of historyByCatatan) {
      list.sort((a, b) => a.tahap - b.tahap || a.penanganan_ke - b.penanganan_ke);
    }
  }

  let rows: CatatanBKSiswaRecord[] = (catatanRes.data || []).map((raw) => {
    const data = raw as Record<string, unknown>;
    const id = String(data.id ?? '');
    const siswaId = String(data.siswa_id ?? '');
    const resolvedKelasId = String(data.kelas_id || siswaKelasMap.get(siswaId) || '');
    const guruBkId = String(data.guru_bk_id ?? '');
    const pelaporId = String(data.pelapor_id || guruBkId);
    const pelaporInfo = userMap.get(pelaporId);

    return {
      id,
      siswa_id: siswaId,
      kelas_id: resolvedKelasId,
      jenis: parseJenisBK(data.jenis),
      tingkatan: String(data.tingkatan ?? '') as CatatanBKSiswaRecord['tingkatan'],
      master_kategori_id: data.master_kategori_id ? String(data.master_kategori_id) : null,
      guru_bk_id: guruBkId,
      pelapor_id: pelaporId,
      pelapor_nama: String(data.pelapor_nama || pelaporInfo?.nama_lengkap || ''),
      tanggal: String(data.tanggal ?? ''),
      deskripsi_kejadian: String(data.deskripsi_kejadian ?? ''),
      tindak_lanjut_atau_penghargaan: String(data.tindak_lanjut_atau_penghargaan ?? ''),
      status_penanganan: (data.status_penanganan === 'Selesai' ? 'Selesai' : 'Proses') as 'Proses' | 'Selesai',
      tahap_saat_ini: Number(data.tahap_saat_ini || 1) as TahapPenangananBK,
      jumlah_penanganan_mapel: Number(data.jumlah_penanganan_mapel || 0),
      jumlah_penanganan_wali: Number(data.jumlah_penanganan_wali || 0),
      jumlah_penanganan_bk: Number(data.jumlah_penanganan_bk || 0),
      kebijakan_kepala: String(data.kebijakan_kepala ?? '') as KebijakanKepalaType,
      catatan_kepala: String(data.catatan_kepala ?? ''),
      riwayat_penanganan: historyByCatatan.get(id) || [],
    };
  });

  const isAdminOrKepala = currentUser.role === 'admin' || currentUser.role === 'kepala_madrasah';
  if (!isAdminOrKepala) {
    const waliKelasIds = new Set(
      Array.from(kelasWaliMap.entries())
        .filter(([, wId]) => wId === currentUser.id)
        .map(([kId]) => kId)
    );
    if (scope === 'wali') {
      rows = rows.filter((r) => waliKelasIds.has(r.kelas_id || ''));
    } else if (isGuruBKUser(currentUser)) {
      const bkScope = Array.isArray(currentUser.bk_kelas_ids) ? currentUser.bk_kelas_ids : [];
      if (bkScope.length > 0) {
        const bkSet = new Set(bkScope);
        rows = rows.filter(
          (r) =>
            bkSet.has(r.kelas_id || '') ||
            r.pelapor_id === currentUser.id ||
            r.guru_bk_id === currentUser.id
        );
      }
    } else {
      rows = rows.filter(
        (r) =>
          waliKelasIds.has(r.kelas_id || '') ||
          r.pelapor_id === currentUser.id ||
          r.guru_bk_id === currentUser.id
      );
    }
  }

  if (kelasId) {
    rows = rows.filter((r) => r.kelas_id === kelasId);
  }

  return rows.sort((a, b) => b.tanggal.localeCompare(a.tanggal));
}

export async function sbCreateCatatanBK(
  currentUser: UserRecord,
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
  const client = getSb();
  const { data: kelasRow } = await client
    .from('kelas')
    .select('id, wali_kelas_id')
    .eq('id', siswa.kelas_id)
    .maybeSingle();

  const isWali = Boolean(kelasRow && (kelasRow as Record<string, unknown>).wali_kelas_id === currentUser.id);
  const userIsBK = isGuruBKUser(currentUser);
  let initialStage: TahapPenangananBK = 1;
  let jmlMapel = 0;
  let jmlWali = 0;
  let jmlBk = 0;
  let jab = 'Guru Mata Pelajaran';

  if (payload.jenis === 'prestasi' || payload.jenis === 'perbuatan_positif') {
    initialStage = userIsBK ? 3 : isWali ? 2 : 1;
  } else if ((userIsBK || currentUser.role === 'admin') && payload.mulai_tahap === 3) {
    initialStage = 3;
    jmlBk = 1;
    jab = 'Guru BK';
  } else if (isWali && payload.mulai_tahap === 2) {
    initialStage = 2;
    jmlWali = 1;
    jab = 'Wali Kelas';
  } else {
    initialStage = 1;
    jmlMapel = 1;
    jab = 'Guru Mata Pelajaran';
  }

  const ts = nowIso();
  const deskripsiTrim = payload.deskripsi_kejadian.trim().slice(0, 1000);
  const tindakTrim = payload.tindak_lanjut_atau_penghargaan.trim().slice(0, 300);

  const createdCatatan = await insertRowWithIdFallback(
    client,
    'catatan_bk_siswa',
    makeId('cbk'),
    {
      siswa_id: siswa.id,
      kelas_id: siswa.kelas_id,
      jenis: payload.jenis,
      tingkatan: payload.tingkatan,
      master_kategori_id: payload.master_kategori_id || null,
      guru_bk_id: currentUser.id,
      pelapor_id: currentUser.id,
      pelapor_nama: currentUser.nama_lengkap.slice(0, 120),
      tanggal: payload.tanggal,
      deskripsi_kejadian: deskripsiTrim,
      tindak_lanjut_atau_penghargaan: tindakTrim,
      status_penanganan: payload.jenis === 'pelanggaran' ? payload.status_penanganan : 'Selesai',
      tahap_saat_ini: initialStage,
      jumlah_penanganan_mapel: jmlMapel,
      jumlah_penanganan_wali: jmlWali,
      jumlah_penanganan_bk: jmlBk,
      kebijakan_kepala: '',
      catatan_kepala: '',
      created_at: ts,
      updated_at: ts,
    },
    'Gagal menyimpan catatan BK.'
  );

  if (payload.jenis === 'pelanggaran') {
    const catatanId = String(createdCatatan.id);
    await insertRowWithIdFallback(
      client,
      'penanganan_bk',
      makeId('rwt'),
      {
        catatan_id: catatanId,
        siswa_id: siswa.id,
        kelas_id: siswa.kelas_id,
        tahap: initialStage,
        penanganan_ke: 1,
        petugas_id: currentUser.id,
        petugas_nama: currentUser.nama_lengkap.slice(0, 120),
        petugas_nip: currentUser.nip.slice(0, 40),
        petugas_email: normEmail(currentUser.email),
        petugas_jabatan: jab,
        tanggal: payload.tanggal,
        catatan_pembinaan: deskripsiTrim,
        tindak_lanjut: tindakTrim,
        created_at: ts,
        updated_at: ts,
      },
      'Gagal menyimpan riwayat penanganan BK.'
    );
  }
}

export async function sbAddPenangananBK(
  currentUser: UserRecord,
  catatan: CatatanBKSiswaRecord,
  payload: { tanggal: string; catatan_pembinaan: string; tindak_lanjut: string; selesaikan?: boolean }
): Promise<RiwayatPenangananBKRecord> {
  const client = getSb();
  const tahap = catatan.tahap_saat_ini || 1;
  let nextCount = 1;
  let jab = 'Guru Mata Pelajaran';
  let mapelCount = catatan.jumlah_penanganan_mapel || 0;
  let waliCount = catatan.jumlah_penanganan_wali || 0;
  let bkCount = catatan.jumlah_penanganan_bk || 0;

  if (tahap === 1) {
    if (mapelCount >= 3) throw new Error('Penanganan Guru Mapel sudah mencapai maksimal 3 kali.');
    mapelCount += 1;
    nextCount = mapelCount;
    jab = 'Guru Mata Pelajaran';
  } else if (tahap === 2) {
    if (waliCount >= 3) throw new Error('Penanganan Wali Kelas sudah mencapai maksimal 3 kali.');
    waliCount += 1;
    nextCount = waliCount;
    jab = 'Wali Kelas';
  } else if (tahap === 3) {
    if (bkCount >= 3) throw new Error('Penanganan Guru BK sudah mencapai maksimal 3 kali.');
    bkCount += 1;
    nextCount = bkCount;
    jab = 'Guru BK';
  } else {
    throw new Error('Tahap 4 ditangani melalui penetapan kebijakan Kepala Madrasah.');
  }

  const ts = nowIso();
  const nextStatus = payload.selesaikan ? 'Selesai' : 'Proses';
  const userEmailNorm = normEmail(currentUser.email);
  const catatanTrim = payload.catatan_pembinaan.trim().slice(0, 1000);
  const tindakTrim = payload.tindak_lanjut.trim().slice(0, 300);

  const createdRwt = await insertRowWithIdFallback(
    client,
    'penanganan_bk',
    makeId('rwt'),
    {
      catatan_id: catatan.id,
      siswa_id: catatan.siswa_id,
      kelas_id: catatan.kelas_id || '',
      tahap,
      penanganan_ke: nextCount,
      petugas_id: currentUser.id,
      petugas_nama: currentUser.nama_lengkap.slice(0, 120),
      petugas_nip: currentUser.nip.slice(0, 40),
      petugas_email: userEmailNorm,
      petugas_jabatan: jab,
      tanggal: payload.tanggal,
      catatan_pembinaan: catatanTrim,
      tindak_lanjut: tindakTrim,
      created_at: ts,
      updated_at: ts,
    },
    'Gagal menyimpan riwayat penanganan BK.'
  );

  await updateRowWithOptionalColumns(client, 'catatan_bk_siswa', catatan.id, {
    jumlah_penanganan_mapel: mapelCount,
    jumlah_penanganan_wali: waliCount,
    jumlah_penanganan_bk: bkCount,
    tindak_lanjut_atau_penghargaan: tindakTrim,
    status_penanganan: nextStatus,
    updated_at: ts,
  });

  return {
    id: String(createdRwt.id),
    catatan_id: catatan.id,
    tahap,
    penanganan_ke: nextCount,
    petugas_id: currentUser.id,
    petugas_nama: currentUser.nama_lengkap,
    petugas_nip: currentUser.nip,
    petugas_email: userEmailNorm,
    petugas_jabatan: jab,
    tanggal: payload.tanggal,
    catatan_pembinaan: catatanTrim,
    tindak_lanjut: tindakTrim,
  };
}

export async function sbEscalateCatatanBK(
  catatan: CatatanBKSiswaRecord,
  catatanPengalihan?: string
): Promise<TahapPenangananBK> {
  const client = getSb();
  const cur = catatan.tahap_saat_ini || 1;
  if (cur >= 4) throw new Error('Kasus sudah berada pada tahap puncak.');
  const next = (cur + 1) as TahapPenangananBK;
  const note =
    catatanPengalihan?.trim() ||
    (next === 2
      ? 'Dialihkan ke Wali Kelas (Tahap 2)'
      : next === 3
        ? 'Dialihkan ke Guru BK (Tahap 3)'
        : 'Dialihkan ke Kepala Sekolah/Madrasah (Tahap 4)');

  await updateRowWithOptionalColumns(client, 'catatan_bk_siswa', catatan.id, {
    tahap_saat_ini: next,
    tindak_lanjut_atau_penghargaan: note,
    updated_at: nowIso(),
  });
  return next;
}

export async function sbSetKebijakanKepalaBK(
  currentUser: UserRecord,
  catatan: CatatanBKSiswaRecord,
  payload: { kebijakan_kepala: string; catatan_kepala: string; tanggal: string }
): Promise<void> {
  const client = getSb();
  const kebijakanStr = payload.kebijakan_kepala.trim();
  const catatanStr = payload.catatan_kepala.trim();
  const tanggalStr = payload.tanggal.trim();
  if (!kebijakanStr || kebijakanStr.length > 200 || !catatanStr || !tanggalStr) {
    throw new Error('Isi kebijakan resmi (maksimal 200 karakter), catatan pembinaan, dan tanggal.');
  }

  const ts = nowIso();
  const catatanTrim = catatanStr.slice(0, 1000);
  const tindakLanjutKepala = `Kebijakan Kepala Madrasah: ${kebijakanStr}`.slice(0, 300);

  await updateRowWithOptionalColumns(client, 'catatan_bk_siswa', catatan.id, {
    kebijakan_kepala: kebijakanStr,
    catatan_kepala: catatanTrim,
    tindak_lanjut_atau_penghargaan: tindakLanjutKepala,
    status_penanganan: 'Selesai',
    updated_at: ts,
  });

  await insertRowWithIdFallback(
    client,
    'penanganan_bk',
    makeId('rwt'),
    {
      catatan_id: catatan.id,
      siswa_id: catatan.siswa_id,
      kelas_id: catatan.kelas_id || '',
      tahap: 4,
      penanganan_ke: 1,
      petugas_id: currentUser.id,
      petugas_nama: currentUser.nama_lengkap.slice(0, 120),
      petugas_nip: currentUser.nip.slice(0, 40),
      petugas_email: normEmail(currentUser.email),
      petugas_jabatan: 'Kepala Sekolah/Madrasah',
      tanggal: tanggalStr,
      catatan_pembinaan: catatanTrim,
      tindak_lanjut: kebijakanStr,
      created_at: ts,
      updated_at: ts,
    },
    'Gagal menyimpan kebijakan Kepala Madrasah.'
  );
}

export async function sbUpdateCatatanBK(
  id: string,
  payload: { status_penanganan: 'Proses' | 'Selesai'; tindak_lanjut_atau_penghargaan?: string; deskripsi_kejadian?: string }
): Promise<void> {
  const client = getSb();
  await updateRowWithOptionalColumns(client, 'catatan_bk_siswa', id, {
    status_penanganan: payload.status_penanganan,
    ...(payload.tindak_lanjut_atau_penghargaan
      ? { tindak_lanjut_atau_penghargaan: payload.tindak_lanjut_atau_penghargaan.trim() }
      : {}),
    ...(payload.deskripsi_kejadian ? { deskripsi_kejadian: payload.deskripsi_kejadian.trim() } : {}),
    updated_at: nowIso(),
  });
}

export async function sbDeleteCatatanBK(id: string): Promise<void> {
  const client = getSb();
  await client.from('penanganan_bk').delete().eq('catatan_id', id).then(() => undefined, () => undefined);
  const { error } = await client.from('catatan_bk_siswa').delete().eq('id', id);
  if (error) {
    throw new Error(`Gagal menghapus catatan BK di Supabase: ${error.message}`);
  }
}
