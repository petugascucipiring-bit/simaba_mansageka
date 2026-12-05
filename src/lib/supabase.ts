import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  isTeacherRole,
  type KelasRecord,
  type MataPelajaranRecord,
  type SessionContext,
  type UserRecord,
  type UserRole,
} from '../types';

const rawSupabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const rawSupabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

export const isSupabaseConfigured = Boolean(
  rawSupabaseUrl &&
    rawSupabaseAnonKey &&
    /^https?:\/\//i.test(rawSupabaseUrl) &&
    !rawSupabaseUrl.includes('MY_SUPABASE') &&
    !rawSupabaseAnonKey.includes('MY_SUPABASE')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(rawSupabaseUrl, rawSupabaseAnonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : null;

const ADMIN_EMAIL = 'petugascucipiring@gmail.com';
const OAUTH_CALLBACK_MESSAGE_TYPE = 'SUPABASE_OAUTH_CALLBACK';

function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Konfigurasi Supabase belum lengkap. Pastikan VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY sudah diatur.'
    );
  }
  return supabase;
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

function mapSupabaseUserRow(row: Record<string, unknown>, fallbackUid?: string): UserRecord {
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
    uid: row.uid ? String(row.uid) : fallbackUid,
  };
}

export async function testConnection(): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) {
    return {
      ok: false,
      error: 'Konfigurasi Supabase belum diatur (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY kosong).',
    };
  }
  try {
    const { error } = await supabase.from('users').select('id').limit(1);
    if (error) {
      // RLS denial for anon before login still confirms Supabase API & tabel users reachable
      if (error.code === '42501') {
        return { ok: true };
      }
      const detail =
        error.message ||
        error.details ||
        error.hint ||
        (error.code ? `Kode ${error.code}` : 'Tabel users belum tersedia atau akses ditolak');
      console.warn('Supabase connection check:', detail);
      return { ok: false, error: detail };
    }
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn('Supabase connection check failed:', message);
    return { ok: false, error: message };
  }
}

export async function completeSupabaseOAuthPopupIfNeeded(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.opener || window.opener === window) {
    return false;
  }

  const searchParams = new URLSearchParams(window.location.search);
  const hashRaw = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : window.location.hash;
  const hashParams = new URLSearchParams(hashRaw);

  const hasOAuthParams =
    searchParams.has('code') ||
    searchParams.has('error') ||
    searchParams.has('error_description') ||
    hashParams.has('access_token') ||
    hashParams.has('error') ||
    hashParams.has('error_description');

  if (!hasOAuthParams) {
    return false;
  }

  const oauthError =
    searchParams.get('error_description') ||
    searchParams.get('error') ||
    hashParams.get('error_description') ||
    hashParams.get('error');

  if (oauthError) {
    window.opener.postMessage(
      { type: OAUTH_CALLBACK_MESSAGE_TYPE, error: oauthError },
      window.location.origin
    );
    window.close();
    return true;
  }

  let callbackError: string | undefined;
  try {
    const client = requireSupabase();
    const { data, error } = await client.auth.getSession();
    if (error) {
      callbackError = error.message;
    } else if (!data.session) {
      const code = searchParams.get('code');
      if (code) {
        const exchange = await client.auth.exchangeCodeForSession(code);
        if (exchange.error) {
          callbackError = exchange.error.message;
        }
      }
    }
  } catch (err) {
    callbackError = err instanceof Error ? err.message : 'Gagal menyelesaikan autentikasi Google.';
  }

  window.opener.postMessage(
    { type: OAUTH_CALLBACK_MESSAGE_TYPE, error: callbackError },
    window.location.origin
  );
  window.close();
  return true;
}

export async function signInWithGoogleSupabase(): Promise<void> {
  const client = requireSupabase();
  const redirectTo = window.location.origin;

  const { data, error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      skipBrowserRedirect: true,
      queryParams: {
        access_type: 'offline',
        prompt: 'select_account',
      },
    },
  });

  if (error || !data?.url) {
    throw new Error(error?.message || 'Gagal membuat tautan autentikasi Google Supabase.');
  }

  const width = 520;
  const height = 640;
  const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
  const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
  const popup = window.open(
    data.url,
    'simaba_supabase_google_oauth',
    `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
  );

  if (!popup) {
    throw new Error('Popup login Google diblokir oleh browser. Mohon izinkan popup lalu coba kembali.');
  }

  await new Promise<void>((resolve, reject) => {
    let settled = false;

    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      window.clearInterval(pollTimer);
      window.clearTimeout(timeoutTimer);
      subscription.unsubscribe();
    };

    const finishSuccess = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };

    const finishError = (message: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(message));
    };

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type !== OAUTH_CALLBACK_MESSAGE_TYPE) return;
      if (event.data.error) {
        finishError(String(event.data.error));
      } else {
        finishSuccess();
      }
    };

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && session) {
        finishSuccess();
      }
    });

    const pollTimer = window.setInterval(() => {
      if (popup.closed) {
        window.setTimeout(async () => {
          if (settled) return;
          const { data: sessionData } = await client.auth.getSession();
          if (sessionData.session) {
            finishSuccess();
          } else {
            finishError('Login Google dibatalkan atau jendela ditutup sebelum selesai.');
          }
        }, 450);
      }
    }, 500);

    const timeoutTimer = window.setTimeout(() => {
      if (!popup.closed) {
        popup.close();
      }
      finishError('Waktu login Google habis. Silakan coba lagi.');
    }, 180_000);

    window.addEventListener('message', onMessage);
  });
}

async function fetchWaliKelasForUser(
  client: SupabaseClient,
  userId: string,
  userName: string
): Promise<KelasRecord[]> {
  try {
    const { data, error } = await client
      .from('kelas')
      .select('*')
      .eq('wali_kelas_id', userId)
      .order('nama_kelas', { ascending: true });
    if (error || !Array.isArray(data)) return [];
    return data.map((row) => ({
      id: String(row.id ?? ''),
      nama_kelas: String(row.nama_kelas ?? ''),
      tahun_ajaran: String(row.tahun_ajaran ?? ''),
      wali_kelas_id: row.wali_kelas_id ? String(row.wali_kelas_id) : null,
      wali_kelas_nama: userName,
    }));
  } catch {
    return [];
  }
}

async function fetchMapelForUser(
  client: SupabaseClient,
  userId: string,
  userName: string
): Promise<MataPelajaranRecord[]> {
  try {
    const [{ data, error }, { data: kelasRows }] = await Promise.all([
      client.from('mata_pelajaran').select('*').eq('guru_id', userId).order('nama_mapel', { ascending: true }),
      client.from('kelas').select('id, nama_kelas, tahun_ajaran'),
    ]);
    if (error || !Array.isArray(data)) return [];
    const kelasMap = new Map(
      (kelasRows || []).map((k) => [
        String(k.id ?? ''),
        { nama_kelas: String(k.nama_kelas ?? ''), tahun_ajaran: String(k.tahun_ajaran ?? '') },
      ])
    );
    return data.map((row) => {
      const kelasInfo = kelasMap.get(String(row.kelas_id ?? ''));
      return {
        id: String(row.id ?? ''),
        nama_mapel: String(row.nama_mapel ?? ''),
        guru_id: String(row.guru_id ?? ''),
        guru_nama: userName,
        kelas_id: String(row.kelas_id ?? ''),
        nama_kelas: kelasInfo?.nama_kelas || '',
        tahun_ajaran: kelasInfo?.tahun_ajaran || '',
        hari: String(row.hari ?? ''),
        jam_mulai: String(row.jam_mulai ?? ''),
        jam_selesai: String(row.jam_selesai ?? ''),
      };
    });
  } catch {
    return [];
  }
}

export async function bootstrapSupabaseSession(): Promise<SessionContext> {
  const client = requireSupabase();

  const { data: userResult, error: userErr } = await client.auth.getUser();
  let authUser = userResult?.user ?? null;

  if (!authUser) {
    const { data: sessionResult } = await client.auth.getSession();
    authUser = sessionResult.session?.user ?? null;
  }

  if (userErr && !authUser) {
    throw new Error(userErr.message || 'Gagal membaca sesi pengguna Google di Supabase.');
  }

  if (!authUser || !authUser.email) {
    throw new Error('Akun Google belum terhubung ke Supabase.');
  }

  const email = normEmail(authUser.email);
  const isBootAdmin = email === ADMIN_EMAIL;

  const { data: userRows, error: queryError } = await client
    .from('users')
    .select('*')
    .ilike('email', email)
    .limit(1);

  if (queryError) {
    throw new Error(`Gagal memeriksa profil pengguna di tabel users Supabase: ${queryError.message}`);
  }

  let matchedUser: UserRecord | null = null;
  if (userRows && userRows.length > 0) {
    const row = userRows[0] as Record<string, unknown>;
    matchedUser = mapSupabaseUserRow(row, authUser.id);
    if (!row.uid && row.id) {
      await client
        .from('users')
        .update({ uid: authUser.id, updated_at: new Date().toISOString() })
        .eq('id', String(row.id))
        .then(() => undefined, () => undefined);
    }
  }

  if (!matchedUser && isBootAdmin) {
    const displayName =
      (typeof authUser.user_metadata?.full_name === 'string' && authUser.user_metadata.full_name) ||
      (typeof authUser.user_metadata?.name === 'string' && authUser.user_metadata.name) ||
      'Administrator Madrasah';

    const now = new Date().toISOString();
    const baseAdminPayload = {
      nip: 'ADMIN001',
      username: 'admin',
      nama_lengkap: displayName,
      email,
      role: 'admin',
      is_guru_bk: false,
      bk_kelas_ids: [] as string[],
      status_aktif: true,
      uid: authUser.id,
      created_at: now,
      updated_at: now,
    };

    const textAdminId = `admin_${authUser.id.replace(/-/g, '').slice(0, 20)}`;
    let insertedRow: Record<string, unknown> | null = null;

    const firstAttempt = await client
      .from('users')
      .insert({ id: textAdminId, ...baseAdminPayload })
      .select('*')
      .single();

    if (!firstAttempt.error && firstAttempt.data) {
      insertedRow = firstAttempt.data as Record<string, unknown>;
    } else if (firstAttempt.error?.code === '22P02') {
      // Table uses UUID primary key with default gen_random_uuid()
      const uuidAttempt = await client
        .from('users')
        .insert(baseAdminPayload)
        .select('*')
        .single();
      if (uuidAttempt.error || !uuidAttempt.data) {
        throw new Error(
          `Gagal membuat profil Administrator utama di Supabase: ${uuidAttempt.error?.message || 'Insert ditolak'}`
        );
      }
      insertedRow = uuidAttempt.data as Record<string, unknown>;
    } else {
      throw new Error(
        `Gagal membuat profil Administrator utama di Supabase: ${firstAttempt.error?.message || 'Insert ditolak'}`
      );
    }

    matchedUser = mapSupabaseUserRow(insertedRow, authUser.id);
  }

  if (!matchedUser) {
    await client.auth.signOut().catch(() => {});
    throw new Error(
      `Email ${email} belum terdaftar sebagai Guru/Admin di tabel users Supabase. Hubungi Administrator (${ADMIN_EMAIL}) untuk mendaftarkan email Anda.`
    );
  }

  if (!matchedUser.status_aktif) {
    await client.auth.signOut().catch(() => {});
    throw new Error('Akun Anda berstatus nonaktif. Hubungi Administrator madrasah.');
  }

  const waliKelasList = isTeacherRole(matchedUser.role)
    ? await fetchWaliKelasForUser(client, matchedUser.id, matchedUser.nama_lengkap)
    : [];
  const mapelList = isTeacherRole(matchedUser.role)
    ? await fetchMapelForUser(client, matchedUser.id, matchedUser.nama_lengkap)
    : [];

  return {
    authMode: 'supabase',
    user: matchedUser,
    waliKelasList,
    mapelList,
  };
}

async function resolveEmailForLogin(client: SupabaseClient, identifier: string): Promise<string> {
  const clean = identifier.trim();
  if (!clean) {
    throw new Error('Masukkan Email, Username, atau NIP yang terdaftar.');
  }
  if (clean.includes('@')) {
    return normEmail(clean);
  }

  // 1. Optional Postgres RPC helper if configured in Supabase
  try {
    const { data: rpcEmail, error: rpcError } = await client.rpc('resolve_login_email', {
      p_identifier: clean,
    });
    if (!rpcError && typeof rpcEmail === 'string' && rpcEmail.includes('@')) {
      return normEmail(rpcEmail);
    }
  } catch {
    // ignore if RPC does not exist
  }

  // 2. Try parameterized lookup by username or nip in public.users
  const byUsername = await client.from('users').select('email').ilike('username', clean).limit(1);
  if (!byUsername.error && byUsername.data && byUsername.data.length > 0 && byUsername.data[0]?.email) {
    return normEmail(String(byUsername.data[0].email));
  }

  if (byUsername.error?.code === '42501') {
    throw new Error(
      'Login kata sandi di Supabase membutuhkan alamat Email terdaftar (tabel users membatasi pencarian Username/NIP sebelum login). Silakan masukkan Email Anda atau gunakan tombol Masuk dengan Google.'
    );
  }

  const byNip = await client.from('users').select('email').ilike('nip', clean).limit(1);
  if (!byNip.error && byNip.data && byNip.data.length > 0 && byNip.data[0]?.email) {
    return normEmail(String(byNip.data[0].email));
  }

  if (byNip.error?.code === '42501') {
    throw new Error(
      'Login kata sandi di Supabase membutuhkan alamat Email terdaftar. Silakan masukkan Email Anda atau gunakan tombol Masuk dengan Google.'
    );
  }

  throw new Error('Username atau NIP tidak ditemukan di database Supabase. Coba masukkan Email terdaftar Anda.');
}

export async function signInWithPasswordSupabase(identifier: string, password: string): Promise<SessionContext> {
  const client = requireSupabase();
  if (!identifier.trim() || !password) {
    throw new Error('Masukkan Email/Username/NIP beserta kata sandi Anda.');
  }

  const email = await resolveEmailForLogin(client, identifier);
  const { error } = await client.auth.signInWithPassword({ email, password });

  if (error) {
    const msg = error.message || '';
    if (/invalid login credentials/i.test(msg)) {
      throw new Error(
        'Email atau kata sandi tidak sesuai. Jika Anda biasa masuk dengan Google dan belum pernah membuat kata sandi, silakan masuk dengan Google lalu buat kata sandi di menu Ganti Sandi.'
      );
    }
    if (/email not confirmed/i.test(msg)) {
      throw new Error('Email akun Anda belum dikonfirmasi. Silakan buka tautan verifikasi di kotak masuk email Anda.');
    }
    throw new Error(`Gagal masuk ke Supabase: ${msg}`);
  }

  return bootstrapSupabaseSession();
}

export async function updateOwnPasswordSupabase(newPassword: string, currentPassword?: string): Promise<void> {
  const client = requireSupabase();
  if (!newPassword || newPassword.length < 6) {
    throw new Error('Kata sandi baru minimal 6 karakter.');
  }

  const { data: userData, error: userErr } = await client.auth.getUser();
  const authUser = userData?.user;
  if (userErr || !authUser) {
    throw new Error('Sesi Supabase tidak ditemukan. Silakan masuk ulang terlebih dahulu.');
  }

  if (currentPassword && currentPassword.trim().length > 0 && authUser.email) {
    const verify = await client.auth.signInWithPassword({
      email: normEmail(authUser.email),
      password: currentPassword,
    });
    if (verify.error) {
      throw new Error('Kata sandi saat ini tidak sesuai.');
    }
  }

  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) {
    throw new Error(`Gagal memperbarui kata sandi di Supabase: ${error.message}`);
  }
}

export async function sendPasswordResetSupabase(identifierOrEmail: string): Promise<string> {
  const client = requireSupabase();
  const email = await resolveEmailForLogin(client, identifierOrEmail);
  const { error } = await client.auth.resetPasswordForEmail(email, {
    redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
  });
  if (error) {
    throw new Error(`Gagal mengirim tautan atur ulang kata sandi: ${error.message}`);
  }
  return email;
}

export async function provisionSupabaseAuthUser(
  email: string,
  password: string,
  fullName: string
): Promise<{ status: 'created' | 'skipped'; message?: string }> {
  if (!isSupabaseConfigured || !password || password.length < 6) {
    return { status: 'skipped' };
  }
  try {
    const ephemeralClient = createClient(rawSupabaseUrl, rawSupabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    const { error } = await ephemeralClient.auth.signUp({
      email: normEmail(email),
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
      },
    });
    if (error) {
      if (/already registered|already exists/i.test(error.message)) {
        return { status: 'skipped', message: 'Email sudah terdaftar di Supabase Auth.' };
      }
      return { status: 'skipped', message: error.message };
    }
    return { status: 'created' };
  } catch (err) {
    return { status: 'skipped', message: err instanceof Error ? err.message : String(err) };
  }
}

export async function signOutSupabase(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}
