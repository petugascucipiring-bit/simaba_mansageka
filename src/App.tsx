/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  BookOpen,
  CalendarCheck,
  ClipboardList,
  FileSpreadsheet,
  GraduationCap,
  Info,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  School,
  Settings,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { createDataClient } from './lib/dataClient';
import {
  bootstrapSupabaseSession,
  completeSupabaseOAuthPopupIfNeeded,
  isSupabaseConfigured,
  signOutSupabase,
  supabase,
  testConnection,
} from './lib/supabase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { AboutMeModal, PanduanModal } from './components/InfoModals';
import {
  LayoutHeaderMenu,
  ModeHeaderMenu,
  readSavedLayoutMode,
  saveLayoutMode,
  type LayoutMode,
} from './components/LayoutSwitcher';
import {
  applyThemeToDocument,
  readSavedColorMode,
  readSavedDynamicPalette,
  saveColorMode,
  saveDynamicPalette,
  type ColorMode,
  type DynamicPaletteId,
} from './lib/theme';
import {
  AdminGuruPanel,
  AdminKelasPanel,
  AdminMapelPanel,
  AdminMasterBKPanel,
  AdminSiswaPanel,
} from './components/AdminModules';
import {
  AdminAlumniPanel,
  AdminKenaikanKelasPanel,
  AdminPengaturanPanel,
  AdminProfilPanel,
} from './components/AdminExtraModules';
import {
  GuruMapelAbsensiPanel,
  GuruMapelNilaiPanel,
  WaliKelasAbsensiPanel,
} from './components/GuruModules';
import {
  GuruBKPanel,
  KepalaMadrasahPanel,
  PelanggaranGuruPanel,
  WaliKelasBKRiwayatPanel,
} from './components/PembinaanModules';
import { RekapPanel } from './components/RekapModules';
import {
  DEFAULT_APP_SETTINGS,
  getUserRoleLabel,
  isGuruBKUser,
  isTeacherRole,
  type AppSettingsRecord,
  type SessionContext,
} from './types';

type MenuKey =
  | 'dashboard'
  | 'admin_guru'
  | 'admin_kelas'
  | 'admin_siswa'
  | 'admin_kenaikan_kelas'
  | 'admin_alumni'
  | 'admin_mapel'
  | 'admin_master_bk'
  | 'admin_pengaturan'
  | 'admin_profil'
  | 'wali_absensi'
  | 'wali_bk_riwayat'
  | 'mapel_absensi'
  | 'mapel_nilai'
  | 'guru_pelanggaran'
  | 'guru_bk'
  | 'kepala_pembinaan'
  | 'rekap';

interface NavItem {
  key: MenuKey;
  label: string;
  section: string;
  icon: React.ComponentType<{ className?: string }>;
}

function normalizeSession(s: SessionContext): SessionContext {
  return {
    ...s,
    user: {
      ...s.user,
      bk_kelas_ids: Array.isArray(s.user?.bk_kelas_ids) ? s.user.bk_kelas_ids : [],
    },
    waliKelasList: Array.isArray(s.waliKelasList) ? s.waliKelasList : [],
    mapelList: Array.isArray(s.mapelList) ? s.mapelList : [],
  };
}

const DashboardHome: React.FC<{
  session: SessionContext;
  onNavigate: (key: MenuKey) => void;
  layoutMode: LayoutMode;
}> = ({ session, onNavigate, layoutMode }) => {
  const { user } = session;
  const waliKelasList = Array.isArray(session.waliKelasList) ? session.waliKelasList : [];
  const mapelList = Array.isArray(session.mapelList) ? session.mapelList : [];
  const isAdmin = user.role === 'admin';
  const isKepala = user.role === 'kepala_madrasah';

  const roleLabels = useMemo(() => {
    if (isAdmin) return ['Administrator'];
    if (isKepala) return ['Kepala Sekolah/Madrasah'];
    const labels: string[] = [];
    if (waliKelasList.length > 0) labels.push(`Wali Kelas (${waliKelasList.map((k) => k.nama_kelas).join(', ')})`);
    if (mapelList.length > 0) labels.push(`Guru Mapel (${mapelList.length} kelas/mapel)`);
    if (isGuruBKUser(user)) labels.push('Guru BK (Bimbingan Konseling)');
    if (labels.length === 0) labels.push(getUserRoleLabel(user.role));
    return labels;
  }, [isAdmin, isKepala, waliKelasList, mapelList, user]);

  const adminGridClass =
    layoutMode === 'topnav_modern'
      ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4'
      : layoutMode === 'rail_kompak'
        ? 'grid grid-cols-1 md:grid-cols-2 gap-3'
        : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4';

  const teacherGridClass =
    layoutMode === 'topnav_modern'
      ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4'
      : layoutMode === 'rail_kompak'
        ? 'grid grid-cols-1 md:grid-cols-2 gap-3'
        : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4';

  return (
    <div className={layoutMode === 'rail_kompak' ? 'space-y-5' : 'space-y-7'}>
      {layoutMode === 'split_kartu' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch pb-6 border-b border-slate-200 dark:border-slate-800">
          <div className="lg:col-span-8">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Selamat datang di SIMABA MANSAGEKA · <span className="font-mono text-xs tabular-nums">{user.nip}</span>
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">{user.nama_lengkap}</h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Peran aktif: <span className="font-medium text-slate-900 dark:text-slate-100">{roleLabels.join(' · ')}</span>
            </p>
          </div>
          <div className="lg:col-span-4 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl p-4 flex flex-col justify-center">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Ringkasan Akses Modul</div>
            <div className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {isAdmin
                ? '10 Panel Administrasi'
                : isKepala
                  ? 'Pembinaan & Laporan'
                  : `${waliKelasList.length} Kelas Wali · ${mapelList.length} Mapel`}
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Mode Portal Eksekutif aktif
            </div>
          </div>
        </div>
      ) : (
        <div
          className={
            layoutMode === 'topnav_modern'
              ? 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4'
              : ''
          }
        >
          <div>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Selamat datang di SIMABA MANSAGEKA · <span className="font-mono text-xs tabular-nums">{user.nip}</span>
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">{user.nama_lengkap}</h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Peran aktif: <span className="font-medium text-slate-900 dark:text-slate-100">{roleLabels.join(' · ')}</span>
            </p>
          </div>
          {layoutMode === 'topnav_modern' && (
            <div className="text-left md:text-right shrink-0">
              <div className="text-xs text-slate-500 dark:text-slate-400">Tata Letak Aktif</div>
              <div className="text-sm font-semibold text-[var(--app-accent-soft-text)]">Navigasi Atas (Layar Penuh)</div>
            </div>
          )}
        </div>
      )}

      {isAdmin ? (
        <div className={adminGridClass}>
          {[
            {
              key: 'admin_guru' as MenuKey,
              title: 'Data Guru, BK & Kepala',
              desc: 'Kelola akun guru, Guru BK, Kepala Sekolah/Madrasah, reset password, dan impor Excel.',
            },
            {
              key: 'admin_kelas' as MenuKey,
              title: 'Data Kelas & Wali Kelas',
              desc: 'Atur daftar rombongan belajar, tahun ajaran, dan penugasan wali kelas.',
            },
            {
              key: 'admin_siswa' as MenuKey,
              title: 'Data Siswa',
              desc: 'Kelola peserta didik per kelas serta impor Excel dengan validasi kelas otomatis.',
            },
            {
              key: 'admin_kenaikan_kelas' as MenuKey,
              title: 'Kenaikan & Pindah Kelas',
              desc: 'Naikkan siswa Kelas X ke Kelas XI dan Kelas XI ke Kelas XII, atau pindahkan siswa antar rombel.',
            },
            {
              key: 'admin_alumni' as MenuKey,
              title: 'Kelulusan & Daftar Alumni',
              desc: 'Pindahkan siswa Kelas XII yang telah lulus ke arsip Daftar Alumni serta kelola data alumni.',
            },
            {
              key: 'admin_mapel' as MenuKey,
              title: 'Mata Pelajaran & Jadwal',
              desc: 'Penugasan guru mapel per kelas dan jadwal tatap muka mingguan.',
            },
            {
              key: 'admin_master_bk' as MenuKey,
              title: 'Katalog Master BK',
              desc: 'Atur katalog pelanggaran (Ringan, Sedang, Berat) dan prestasi siswa tanpa poin.',
            },
            {
              key: 'admin_pengaturan' as MenuKey,
              title: 'Pengaturan Aplikasi',
              desc: 'Atur identitas madrasah, URL logo madrasah & Kemenag, tahun pelajaran, semester, KKM, dan kehadiran.',
            },
            {
              key: 'admin_profil' as MenuKey,
              title: 'Profil Administrator',
              desc: 'Perbarui data diri Administrator, username login, serta kata sandi akun pengelola sistem.',
            },
            {
              key: 'rekap' as MenuKey,
              title: 'Rekapitulasi & Cetak Laporan',
              desc: 'Unduh laporan rekap absensi, daftar nilai, dan catatan BK dalam format Excel, Word, dan PDF.',
            },
          ].map((card) => (
            <button
              key={card.key}
              type="button"
              onClick={() => onNavigate(card.key)}
              className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[var(--app-accent)] rounded-xl p-5 transition-colors"
            >
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{card.title}</h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{card.desc}</p>
            </button>
          ))}
        </div>
      ) : isKepala ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-red-700 dark:text-red-400">Tahap 4 · Penanganan Puncak</p>
              <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
                Pembinaan &amp; Kebijakan Kepala Madrasah
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Laksanakan pembinaan terhadap siswa dari laporan BK/Wali Kelas dan tetapkan kebijakan resmi (Skorsing, Menyerahkan Sementara kepada Orang Tua, Mutasi, atau Kebijakan Manual).
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => onNavigate('kepala_pembinaan')}
                className="px-4 py-2 text-xs font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] rounded-lg whitespace-nowrap"
              >
                Buka Pembinaan Tahap 4
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[var(--app-accent-soft-text)]">Laporan Madrasah</p>
              <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">Rekapitulasi &amp; Ekspor Excel</h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Pantau rekap absensi, daftar nilai mata pelajaran, dan catatan pembinaan karakter seluruh kelas.
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => onNavigate('rekap')}
                className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg whitespace-nowrap"
              >
                Lihat Rekapitulasi
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className={teacherGridClass}>
            {waliKelasList.length > 0 && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[var(--app-accent-soft-text)]">Tugas Perwalian (Tahap 2)</p>
                  <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
                    Wali Kelas {waliKelasList.map((k) => k.nama_kelas).join(', ')}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                    Input absensi harian, catat prestasi siswa kelas perwalian, dan tangani laporan pelanggaran Tahap 2.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('wali_absensi')}
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] rounded-lg whitespace-nowrap"
                  >
                    Absensi Harian
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('wali_bk_riwayat')}
                    className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg whitespace-nowrap"
                  >
                    Pembinaan &amp; Prestasi
                  </button>
                </div>
              </div>
            )}

            {mapelList.length > 0 && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[var(--app-accent-soft-text)]">Pengampu Mata Pelajaran</p>
                  <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
                    {mapelList.length} Mata Pelajaran Diampu
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                    Catat absensi pertemuan dan kelola nilai Tugas, UH, UTS, serta UAS siswa.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('mapel_absensi')}
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] rounded-lg whitespace-nowrap"
                  >
                    Absensi Mapel
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('mapel_nilai')}
                    className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg whitespace-nowrap"
                  >
                    Daftar Nilai
                  </button>
                </div>
              </div>
            )}

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-amber-700 dark:text-amber-400">Pembinaan Karakter · Tahap 1</p>
                <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">Input Pelanggaran &amp; Perbuatan Positif</h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                  Catat pelanggaran maupun perbuatan positif siswa, lakukan pembinaan hingga 3 kali, unduh Berita Acara, atau alihkan ke Wali Kelas.
                </p>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => onNavigate('guru_pelanggaran')}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] rounded-lg whitespace-nowrap"
                >
                  Buka Pembinaan Siswa
                </button>
              </div>
            </div>

            {isGuruBKUser(user) && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">Penugasan Khusus · Tahap 3</p>
                  <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">Guru Bimbingan Konseling</h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                    Tangani kasus eskalasi Tahap 3, input prestasi/perbuatan positif siswa kelas binaan, unduh Berita Acara, dan pantau kesiswaan.
                  </p>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => onNavigate('guru_bk')}
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] rounded-lg whitespace-nowrap"
                  >
                    Buka Modul BK
                  </button>
                </div>
              </div>
            )}
          </div>

          {mapelList.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Jadwal Mata Pelajaran yang Diampu</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-3 px-4 font-medium">Mata Pelajaran</th>
                      <th className="py-3 px-4 font-medium">Kelas</th>
                      <th className="py-3 px-4 font-medium">Hari</th>
                      <th className="py-3 px-4 font-medium">Jam</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {mapelList.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{m.nama_mapel}</td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{m.nama_kelas}</td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{m.hari || '-'}</td>
                        <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                          {m.jam_mulai && m.jam_selesai ? `${m.jam_mulai} - ${m.jam_selesai}` : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

function MainShell() {
  const [session, setSession] = useState<SessionContext | null>(null);
  const [booting, setBooting] = useState(true);
  const [activeMenu, setActiveMenu] = useState<MenuKey>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [panduanOpen, setPanduanOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(() => readSavedLayoutMode());
  const [colorMode, setColorMode] = useState<ColorMode>(() => readSavedColorMode());
  const [dynamicPalette, setDynamicPalette] = useState<DynamicPaletteId>(() => readSavedDynamicPalette());
  const [appSettings, setAppSettings] = useState<AppSettingsRecord>(DEFAULT_APP_SETTINGS);

  const handleChangeLayout = (mode: LayoutMode) => {
    setLayoutMode(mode);
    saveLayoutMode(mode);
  };

  const handleChangeColorMode = (mode: ColorMode) => {
    setColorMode(mode);
    saveColorMode(mode);
  };

  const handleChangeDynamicPalette = (palette: DynamicPaletteId) => {
    setDynamicPalette(palette);
    saveDynamicPalette(palette);
  };

  useEffect(() => {
    applyThemeToDocument(colorMode, dynamicPalette);

    if (colorMode === 'auto' && typeof window !== 'undefined' && window.matchMedia) {
      const mql = window.matchMedia('(prefers-color-scheme: dark)');
      const onMediaChange = () => applyThemeToDocument('auto', dynamicPalette);
      mql.addEventListener('change', onMediaChange);
      return () => mql.removeEventListener('change', onMediaChange);
    }

    if (colorMode === 'dynamic' && dynamicPalette === 'auto_waktu') {
      const timer = window.setInterval(() => {
        applyThemeToDocument('dynamic', 'auto_waktu');
      }, 60000);
      return () => window.clearInterval(timer);
    }
    return undefined;
  }, [colorMode, dynamicPalette]);

  useEffect(() => {
    let active = true;
    let unsubscribeAuth: (() => void) | undefined;

    const init = async () => {
      try {
        const handledOAuthPopup = await completeSupabaseOAuthPopupIfNeeded();
        if (handledOAuthPopup) return;

        if (isSupabaseConfigured) {
          void testConnection();
        }

        if (supabase) {
          const { data: authListener } = supabase.auth.onAuthStateChange((event) => {
            if (event === 'PASSWORD_RECOVERY' && active) {
              setPasswordModalOpen(true);
            }
          });
          unsubscribeAuth = () => authListener.subscription.unsubscribe();

          const { data } = await supabase.auth.getSession();
          if (data.session?.user) {
            const sbSession = await bootstrapSupabaseSession();
            if (active) setSession(normalizeSession(sbSession));
          }
        }
      } catch {
        // Belum ada sesi aktif atau profil belum terdaftar; tampilkan halaman login
      } finally {
        if (active) setBooting(false);
      }
    };
    void init();
    return () => {
      active = false;
      if (unsubscribeAuth) unsubscribeAuth();
    };
  }, []);

  const client = useMemo(() => (session ? createDataClient(session) : null), [session]);

  useEffect(() => {
    if (!client) return;
    let active = true;
    client
      .getSettings()
      .then((s) => {
        if (active) setAppSettings(s);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [client]);

  const navItems: NavItem[] = useMemo(() => {
    if (!session) return [];
    const items: NavItem[] = [
      { key: 'dashboard', label: 'Beranda', section: 'Umum', icon: LayoutDashboard },
    ];

    if (session.user.role === 'admin') {
      items.push(
        { key: 'admin_guru', label: 'Data Guru, BK & Kepala', section: 'Administrasi', icon: Users },
        { key: 'admin_kelas', label: 'Data Kelas', section: 'Administrasi', icon: School },
        { key: 'admin_siswa', label: 'Data Siswa', section: 'Administrasi', icon: GraduationCap },
        { key: 'admin_kenaikan_kelas', label: 'Kenaikan & Pindah Kelas', section: 'Kesiswaan & Alumni', icon: ArrowUpRight },
        { key: 'admin_alumni', label: 'Kelulusan & Alumni', section: 'Kesiswaan & Alumni', icon: UserCheck },
        { key: 'admin_mapel', label: 'Mapel & Jadwal', section: 'Administrasi', icon: BookOpen },
        { key: 'admin_master_bk', label: 'Katalog Master BK', section: 'Administrasi', icon: ShieldCheck },
        { key: 'admin_pengaturan', label: 'Pengaturan Aplikasi', section: 'Sistem & Akun', icon: Settings },
        { key: 'admin_profil', label: 'Profil Administrator', section: 'Sistem & Akun', icon: UserCog }
      );
    } else if (session.user.role === 'kepala_madrasah') {
      items.push({
        key: 'kepala_pembinaan',
        label: 'Pembinaan Puncak (Tahap 4)',
        section: 'Kepala Madrasah',
        icon: ShieldAlert,
      });
    } else {
      if (session.waliKelasList.length > 0) {
        items.push(
          { key: 'wali_absensi', label: 'Absensi Wali Kelas', section: 'Wali Kelas', icon: CalendarCheck },
          { key: 'wali_bk_riwayat', label: 'Pembinaan & Prestasi Kelas', section: 'Wali Kelas', icon: Award }
        );
      }
      if (session.mapelList.length > 0) {
        items.push(
          { key: 'mapel_absensi', label: 'Absensi Mapel', section: 'Mata Pelajaran', icon: ClipboardList },
          { key: 'mapel_nilai', label: 'Input Daftar Nilai', section: 'Mata Pelajaran', icon: BookOpen }
        );
      }
      items.push({
        key: 'guru_pelanggaran',
        label: 'Input Pelanggaran & Bimbingan',
        section: 'Pembinaan Karakter',
        icon: AlertTriangle,
      });
      if (isGuruBKUser(session.user)) {
        items.push({ key: 'guru_bk', label: 'Bimbingan Konseling (BK)', section: 'Konseling BK', icon: ShieldCheck });
      }
    }

    items.push({ key: 'rekap', label: 'Rekap & Ekspor Excel', section: 'Laporan', icon: FileSpreadsheet });
    return items;
  }, [session]);

  const handleLogout = async () => {
    await signOutSupabase();
    setSession(null);
    setActiveMenu('dashboard');
  };

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--app-bg)]">
        <p className="text-sm text-slate-600 dark:text-slate-400">Memuat SIMABA MANSAGEKA...</p>
      </div>
    );
  }

  if (!session || !client) {
    return (
      <LoginView
        onSuccess={(s) => {
          setSession(normalizeSession(s));
          setActiveMenu('dashboard');
        }}
        colorMode={colorMode}
        dynamicPalette={dynamicPalette}
        onChangeColorMode={handleChangeColorMode}
        onChangeDynamicPalette={handleChangeDynamicPalette}
      />
    );
  }

  const currentNav = navItems.find((n) => n.key === activeMenu) || navItems[0];
  const roleDisplay =
    session.user.role === 'guru' && session.user.is_guru_bk
      ? 'Guru Mapel · Guru BK'
      : getUserRoleLabel(session.user.role);

  const isDarkSidebar = layoutMode === 'split_kartu';

  const renderSidebarContent = (darkTheme = false) => (
    <div className="flex flex-col h-full">
      <div
        className={`h-16 px-4 flex items-center gap-3 shrink-0 border-b ${
          darkTheme
            ? 'bg-slate-950 text-white border-slate-800'
            : 'bg-[var(--app-accent)] text-white border-[var(--app-accent-border)]'
        }`}
      >
        <div className="w-8 h-8 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center overflow-hidden shrink-0">
          {appSettings.url_logo_madrasah ? (
            <img
              src={appSettings.url_logo_madrasah}
              alt={appSettings.nama_madrasah}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain bg-white p-0.5"
            />
          ) : (
            <School className="w-4 h-4 text-white" />
          )}
        </div>
        <div className="min-w-0">
          <span className="font-bold text-sm tracking-tight whitespace-nowrap block">
            {appSettings.nama_aplikasi}
          </span>
          <span className={`text-[11px] block truncate ${darkTheme ? 'text-slate-400' : 'text-blue-100'}`}>
            {appSettings.nama_madrasah}
          </span>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {navItems.map((item, idx) => {
          const prevSection = idx > 0 ? navItems[idx - 1].section : null;
          const showSection = item.section !== prevSection;
          const Icon = item.icon;
          const active = activeMenu === item.key;
          return (
            <React.Fragment key={item.key}>
              {showSection && (
                <div
                  className={`px-3 pt-4 pb-1.5 text-xs font-semibold ${
                    darkTheme ? 'text-slate-500' : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {item.section}
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setActiveMenu(item.key);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap min-h-[42px] ${
                  darkTheme
                    ? active
                      ? 'bg-[var(--app-accent)] text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    : active
                      ? 'bg-[var(--app-accent-soft)] text-[var(--app-accent-soft-text)]'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    darkTheme
                      ? active
                        ? 'text-white'
                        : 'text-slate-400'
                      : active
                        ? 'text-[var(--app-accent-soft-text)]'
                        : 'text-slate-500 dark:text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            </React.Fragment>
          );
        })}
      </nav>

      <div
        className={`p-4 border-t space-y-2 shrink-0 ${
          darkTheme ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 dark:border-slate-800'
        }`}
      >
        <div className="px-2">
          <p className={`text-sm font-semibold truncate ${darkTheme ? 'text-white' : 'text-slate-900 dark:text-slate-100'}`}>
            {session.user.nama_lengkap}
          </p>
          <p className={`text-xs truncate ${darkTheme ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'}`}>
            {roleDisplay} · {session.user.username}
          </p>
        </div>
        <div className="flex items-center gap-2 pt-1">
          {session.user.role === 'admin' ? (
            <button
              type="button"
              onClick={() => {
                setActiveMenu('admin_profil');
                setMobileMenuOpen(false);
              }}
              className={`flex-1 px-2.5 py-2 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 whitespace-nowrap border ${
                darkTheme
                  ? 'text-slate-200 bg-slate-800 border-slate-700 hover:bg-slate-700'
                  : 'text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <UserCog className="w-3.5 h-3.5" />
              Profil Admin
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setPasswordModalOpen(true)}
              className={`flex-1 px-2.5 py-2 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 whitespace-nowrap border ${
                darkTheme
                  ? 'text-slate-200 bg-slate-800 border-slate-700 hover:bg-slate-700'
                  : 'text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              Ganti Sandi
            </button>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className={`px-3 py-2 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 whitespace-nowrap border ${
              darkTheme
                ? 'text-red-200 bg-red-950/60 border-red-900 hover:bg-red-900/70'
                : 'text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900 hover:bg-red-100 dark:hover:bg-red-900/60'
            }`}
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>
      </div>
    </div>
  );

  const renderCompactRail = () => (
    <div className="flex flex-col h-full items-center bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      <div className="w-full h-14 flex items-center justify-center bg-[var(--app-accent)] text-white border-b border-[var(--app-accent-border)] shrink-0">
        <button
          type="button"
          onClick={() => setActiveMenu('dashboard')}
          title={appSettings.nama_aplikasi}
          className="w-9 h-9 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center overflow-hidden"
        >
          {appSettings.url_logo_madrasah ? (
            <img
              src={appSettings.url_logo_madrasah}
              alt={appSettings.nama_madrasah}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain bg-white p-0.5"
            />
          ) : (
            <School className="w-4 h-4 text-white" />
          )}
        </button>
      </div>

      <nav className="flex-1 w-full overflow-y-auto py-3 px-2 flex flex-col items-center gap-1.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeMenu === item.key;
          return (
            <button
              key={item.key}
              type="button"
              title={`${item.section}: ${item.label}`}
              aria-label={item.label}
              onClick={() => setActiveMenu(item.key)}
              className={`w-12 h-11 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                active
                  ? 'bg-[var(--app-accent)] text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-5 h-5" />
            </button>
          );
        })}
      </nav>

      <div className="w-full py-3 px-2 border-t border-slate-200 dark:border-slate-800 flex flex-col items-center gap-2 shrink-0">
        <button
          type="button"
          title={session.user.role === 'admin' ? 'Profil Admin' : 'Ganti Sandi'}
          aria-label={session.user.role === 'admin' ? 'Profil Admin' : 'Ganti Sandi'}
          onClick={() =>
            session.user.role === 'admin' ? setActiveMenu('admin_profil') : setPasswordModalOpen(true)
          }
          className="w-11 h-10 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center"
        >
          {session.user.role === 'admin' ? <UserCog className="w-4 h-4" /> : <KeyRound className="w-4 h-4" />}
        </button>
        <button
          type="button"
          title="Keluar"
          aria-label="Keluar"
          onClick={handleLogout}
          className="w-11 h-10 rounded-lg text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-900/60 border border-red-200 dark:border-red-900 flex items-center justify-center"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  const renderMainContent = () => (
    <>
      {activeMenu === 'dashboard' && (
        <DashboardHome
          session={session}
          onNavigate={setActiveMenu}
          layoutMode={layoutMode}
        />
      )}
      {activeMenu === 'admin_guru' && session.user.role === 'admin' && <AdminGuruPanel client={client} />}
      {activeMenu === 'admin_kelas' && session.user.role === 'admin' && <AdminKelasPanel client={client} />}
      {activeMenu === 'admin_siswa' && session.user.role === 'admin' && <AdminSiswaPanel client={client} />}
      {activeMenu === 'admin_kenaikan_kelas' && session.user.role === 'admin' && (
        <AdminKenaikanKelasPanel client={client} />
      )}
      {activeMenu === 'admin_alumni' && session.user.role === 'admin' && (
        <AdminAlumniPanel client={client} settings={appSettings} />
      )}
      {activeMenu === 'admin_mapel' && session.user.role === 'admin' && <AdminMapelPanel client={client} />}
      {activeMenu === 'admin_master_bk' && session.user.role === 'admin' && <AdminMasterBKPanel client={client} />}
      {activeMenu === 'admin_pengaturan' && session.user.role === 'admin' && (
        <AdminPengaturanPanel client={client} settings={appSettings} onSettingsSaved={setAppSettings} />
      )}
      {activeMenu === 'admin_profil' && session.user.role === 'admin' && (
        <AdminProfilPanel
          client={client}
          user={session.user}
          onUserUpdated={(updatedUser) =>
            setSession((prev) =>
              prev
                ? {
                    ...prev,
                    user: updatedUser,
                  }
                : null
            )
          }
        />
      )}
      {activeMenu === 'wali_absensi' && (
        <WaliKelasAbsensiPanel client={client} waliKelasList={session.waliKelasList} />
      )}
      {activeMenu === 'wali_bk_riwayat' && (
        <WaliKelasBKRiwayatPanel client={client} user={session.user} waliKelasList={session.waliKelasList} />
      )}
      {activeMenu === 'mapel_absensi' && (
        <GuruMapelAbsensiPanel client={client} mapelList={session.mapelList} />
      )}
      {activeMenu === 'mapel_nilai' && (
        <GuruMapelNilaiPanel client={client} mapelList={session.mapelList} />
      )}
      {activeMenu === 'guru_pelanggaran' && isTeacherRole(session.user.role) && (
        <PelanggaranGuruPanel client={client} user={session.user} waliKelasList={session.waliKelasList} />
      )}
      {activeMenu === 'guru_bk' && (isGuruBKUser(session.user) || session.user.role === 'admin') && (
        <GuruBKPanel client={client} user={session.user} />
      )}
      {activeMenu === 'kepala_pembinaan' &&
        (session.user.role === 'kepala_madrasah' || session.user.role === 'admin') && (
          <KepalaMadrasahPanel client={client} user={session.user} />
        )}
      {activeMenu === 'rekap' && <RekapPanel client={client} user={session.user} settings={appSettings} />}
    </>
  );

  return (
    <div
      className={`min-h-screen flex ${
        layoutMode === 'split_kartu' || layoutMode === 'topnav_modern'
          ? 'bg-[var(--app-bg-alt)]'
          : 'bg-[var(--app-bg)]'
      }`}
    >
      {/* Desktop Sidebar: Klasik or Portal Eksekutif */}
      {(layoutMode === 'sidebar_klasik' || layoutMode === 'split_kartu') && (
        <aside
          className={`hidden lg:block w-64 shrink-0 sticky top-0 h-screen border-r ${
            isDarkSidebar
              ? 'bg-slate-900 border-slate-800'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
          }`}
        >
          {renderSidebarContent(isDarkSidebar)}
        </aside>
      )}

      {/* Desktop Slim Icon Rail: Rail Fokus */}
      {layoutMode === 'rail_kompak' && (
        <aside className="hidden lg:block w-[76px] shrink-0 sticky top-0 h-screen">
          {renderCompactRail()}
        </aside>
      )}

      {/* Mobile Drawer (all modes) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setMobileMenuOpen(false)} />
          <aside
            className={`relative w-72 max-w-[85vw] h-full border-r z-10 ${
              isDarkSidebar
                ? 'bg-slate-900 border-slate-800'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
            }`}
          >
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Tutup menu"
              className="absolute right-3 top-4 p-2 text-white hover:text-blue-100 rounded-lg z-20"
            >
              <X className="w-5 h-5" />
            </button>
            {renderSidebarContent(isDarkSidebar)}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Accent Header */}
        <header
          className={`${
            layoutMode === 'rail_kompak' ? 'h-14' : 'h-16'
          } bg-[var(--app-accent)] text-white border-b border-[var(--app-accent-border)] px-4 sm:px-8 flex items-center justify-between gap-3 sticky top-0 z-30 shrink-0`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-2 text-white hover:bg-white/15 rounded-lg min-h-[44px] min-w-[44px] flex items-center justify-center"
            >
              <Menu className="w-5 h-5" />
            </button>

            {layoutMode === 'topnav_modern' ? (
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center overflow-hidden shrink-0">
                  {appSettings.url_logo_madrasah ? (
                    <img
                      src={appSettings.url_logo_madrasah}
                      alt={appSettings.nama_madrasah}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain bg-white p-0.5"
                    />
                  ) : (
                    <School className="w-4 h-4 text-white" />
                  )}
                </div>
                <span className="font-bold text-sm sm:text-base tracking-tight whitespace-nowrap truncate">
                  {appSettings.nama_aplikasi}
                </span>
              </div>
            ) : (
              <div className="text-sm text-blue-100 truncate">
                <span>{currentNav?.section}</span>
                <span className="mx-2">/</span>
                <span className="font-semibold text-white">{currentNav?.label}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <LayoutHeaderMenu mode={layoutMode} onSelect={handleChangeLayout} />
            <ModeHeaderMenu
              colorMode={colorMode}
              dynamicPalette={dynamicPalette}
              onChangeColorMode={handleChangeColorMode}
              onChangeDynamicPalette={handleChangeDynamicPalette}
            />
            <button
              type="button"
              onClick={() => setPanduanOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded-lg whitespace-nowrap shrink-0 transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Panduan</span>
            </button>
            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded-lg whitespace-nowrap shrink-0 transition-colors"
            >
              <Info className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">About Me</span>
            </button>
            <button
              type="button"
              onClick={() => setPasswordModalOpen(true)}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded-lg whitespace-nowrap shrink-0 transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Ganti Password
            </button>
            {layoutMode === 'topnav_modern' && (
              <button
                type="button"
                onClick={handleLogout}
                className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-red-600/90 hover:bg-red-700 border border-red-400/50 rounded-lg whitespace-nowrap shrink-0 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar
              </button>
            )}
          </div>
        </header>

        {/* Horizontal Navigation Bar for Topnav Modern mode */}
        {layoutMode === 'topnav_modern' && (
          <nav
            aria-label="Navigasi utama"
            className="hidden lg:block bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-16 z-20 shrink-0"
          >
            <div className="max-w-[1440px] mx-auto px-8 flex items-center justify-between gap-4">
              <div className="flex items-center gap-1 overflow-x-auto py-1.5">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeMenu === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setActiveMenu(item.key)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'bg-[var(--app-accent-soft)] text-[var(--app-accent-soft-text)]'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 pl-3 border-l border-slate-200 dark:border-slate-800">
                <span className="font-semibold text-slate-800 dark:text-slate-200">{session.user.nama_lengkap}</span> · {roleDisplay}
              </div>
            </div>
          </nav>
        )}

        <main
          className={`flex-1 w-full mx-auto ${
            layoutMode === 'topnav_modern'
              ? 'p-4 sm:p-6 lg:px-8 max-w-[1440px]'
              : layoutMode === 'rail_kompak'
                ? 'p-4 sm:p-6 max-w-[1440px]'
                : layoutMode === 'split_kartu'
                  ? 'p-4 sm:p-6 lg:p-8 max-w-7xl'
                  : 'p-4 sm:p-8 max-w-7xl'
          }`}
        >
          {layoutMode === 'split_kartu' ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-5 sm:p-7">
              {renderMainContent()}
            </div>
          ) : (
            renderMainContent()
          )}
        </main>

        {/* Accent Footer */}
        <footer className="bg-[var(--app-accent)] text-white border-t border-[var(--app-accent-border)] px-4 sm:px-8 py-3.5 text-xs flex flex-col sm:flex-row items-center justify-between gap-2 shrink-0">
          <span className="font-semibold">
            {appSettings.nama_aplikasi} — Sistem Informasi Manajemen Absensi, Bimbingan, dan Akademik {appSettings.nama_madrasah}
          </span>
          <span className="text-blue-100">
            TA {appSettings.tahun_pelajaran_aktif} ({appSettings.semester_aktif}) · Dikembangkan oleh Andi Hidayat, S.Pd.
          </span>
        </footer>
      </div>

      <ChangePasswordModal
        open={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
      />
      <PanduanModal
        open={panduanOpen}
        onClose={() => setPanduanOpen(false)}
        userRole={session.user.role}
        appSettings={appSettings}
      />
      <AboutMeModal open={aboutOpen} onClose={() => setAboutOpen(false)} appSettings={appSettings} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainShell />
    </ErrorBoundary>
  );
}
