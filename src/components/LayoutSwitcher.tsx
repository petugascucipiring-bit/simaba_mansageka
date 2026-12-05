import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  LayoutTemplate,
  Monitor,
  Moon,
  Palette,
  Sun,
  X,
} from 'lucide-react';
import {
  COLOR_MODE_OPTIONS,
  DYNAMIC_PALETTE_PRESETS,
  type ColorMode,
  type DynamicPaletteId,
} from '../lib/theme';

export type LayoutMode = 'sidebar_klasik' | 'topnav_modern' | 'rail_kompak' | 'split_kartu';

export const LAYOUT_STORAGE_KEY = 'simaba_layout_mode';

export interface LayoutOption {
  id: LayoutMode;
  name: string;
  shortLabel: string;
  description: string;
}

export const LAYOUT_OPTIONS: LayoutOption[] = [
  {
    id: 'sidebar_klasik',
    name: 'Sidebar Klasik',
    shortLabel: 'Klasik',
    description: 'Panel navigasi di sisi kiri dengan pengelompokan menu lengkap.',
  },
  {
    id: 'topnav_modern',
    name: 'Navigasi Atas',
    shortLabel: 'Topbar',
    description: 'Menu horizontal di atas tanpa sidebar, area tabel lebih lebar.',
  },
  {
    id: 'rail_kompak',
    name: 'Rail Fokus',
    shortLabel: 'Kompak',
    description: 'Rel ikon ramping di kiri dengan kepadatan tampilan ringkas.',
  },
  {
    id: 'split_kartu',
    name: 'Portal Eksekutif',
    shortLabel: 'Eksekutif',
    description: 'Sidebar gelap berketajaman tinggi dengan kanvas lembar berbingkai.',
  },
];

export function readSavedLayoutMode(): LayoutMode {
  try {
    const val = window.localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (
      val === 'sidebar_klasik' ||
      val === 'topnav_modern' ||
      val === 'rail_kompak' ||
      val === 'split_kartu'
    ) {
      return val;
    }
  } catch {
    // ignore storage access issues
  }
  return 'sidebar_klasik';
}

export function saveLayoutMode(mode: LayoutMode): void {
  try {
    window.localStorage.setItem(LAYOUT_STORAGE_KEY, mode);
  } catch {
    // ignore storage access issues
  }
}

const LayoutWireframe: React.FC<{ mode: LayoutMode; active: boolean }> = ({ mode, active }) => {
  const accent = active ? 'var(--app-accent, #0052FF)' : '#3B82F6';
  if (mode === 'sidebar_klasik') {
    return (
      <svg
        viewBox="0 0 120 72"
        className="w-20 h-12 shrink-0 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
      >
        <rect x="0" y="0" width="28" height="72" fill="#FFFFFF" className="dark:fill-slate-900" />
        <rect x="0" y="0" width="28" height="12" fill={accent} />
        <rect x="28" y="0" width="92" height="12" fill={accent} />
        <rect x="4" y="18" width="20" height="5" rx="1.5" fill="#DBEAFE" />
        <rect x="4" y="27" width="18" height="4" rx="1.5" fill="#CBD5E1" />
        <rect x="4" y="34" width="20" height="4" rx="1.5" fill="#CBD5E1" />
        <rect x="4" y="41" width="16" height="4" rx="1.5" fill="#CBD5E1" />
        <rect x="35" y="18" width="38" height="18" rx="3" fill="#FFFFFF" stroke="#E2E8F0" className="dark:fill-slate-900 dark:stroke-slate-700" />
        <rect x="77" y="18" width="36" height="18" rx="3" fill="#FFFFFF" stroke="#E2E8F0" className="dark:fill-slate-900 dark:stroke-slate-700" />
        <rect x="35" y="40" width="78" height="20" rx="3" fill="#FFFFFF" stroke="#E2E8F0" className="dark:fill-slate-900 dark:stroke-slate-700" />
        <rect x="28" y="64" width="92" height="8" fill={accent} />
      </svg>
    );
  }
  if (mode === 'topnav_modern') {
    return (
      <svg
        viewBox="0 0 120 72"
        className="w-20 h-12 shrink-0 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
      >
        <rect x="0" y="0" width="120" height="12" fill={accent} />
        <rect x="0" y="12" width="120" height="10" fill="#FFFFFF" className="dark:fill-slate-900" />
        <line x1="0" y1="22" x2="120" y2="22" stroke="#E2E8F0" strokeWidth="1" />
        <rect x="6" y="15" width="18" height="4" rx="1.5" fill="#DBEAFE" />
        <rect x="28" y="15" width="18" height="4" rx="1.5" fill="#CBD5E1" />
        <rect x="50" y="15" width="18" height="4" rx="1.5" fill="#CBD5E1" />
        <rect x="72" y="15" width="18" height="4" rx="1.5" fill="#CBD5E1" />
        <rect x="8" y="28" width="32" height="15" rx="3" fill="#FFFFFF" stroke="#E2E8F0" className="dark:fill-slate-900 dark:stroke-slate-700" />
        <rect x="44" y="28" width="32" height="15" rx="3" fill="#FFFFFF" stroke="#E2E8F0" className="dark:fill-slate-900 dark:stroke-slate-700" />
        <rect x="80" y="28" width="32" height="15" rx="3" fill="#FFFFFF" stroke="#E2E8F0" className="dark:fill-slate-900 dark:stroke-slate-700" />
        <rect x="8" y="47" width="104" height="14" rx="3" fill="#FFFFFF" stroke="#E2E8F0" className="dark:fill-slate-900 dark:stroke-slate-700" />
        <rect x="0" y="64" width="120" height="8" fill={accent} />
      </svg>
    );
  }
  if (mode === 'rail_kompak') {
    return (
      <svg
        viewBox="0 0 120 72"
        className="w-20 h-12 shrink-0 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
      >
        <rect x="0" y="0" width="14" height="72" fill="#FFFFFF" className="dark:fill-slate-900" />
        <rect x="0" y="0" width="14" height="12" fill={accent} />
        <rect x="14" y="0" width="106" height="12" fill={accent} />
        <rect x="3.5" y="17" width="7" height="7" rx="2" fill="#DBEAFE" />
        <rect x="3.5" y="27" width="7" height="7" rx="2" fill="#E2E8F0" />
        <rect x="3.5" y="37" width="7" height="7" rx="2" fill="#E2E8F0" />
        <rect x="3.5" y="47" width="7" height="7" rx="2" fill="#E2E8F0" />
        <rect x="20" y="17" width="94" height="43" rx="3" fill="#FFFFFF" stroke="#E2E8F0" className="dark:fill-slate-900 dark:stroke-slate-700" />
        <line x1="25" y1="25" x2="108" y2="25" stroke="#E2E8F0" strokeWidth="1.5" />
        <line x1="25" y1="33" x2="108" y2="33" stroke="#94A3B8" strokeOpacity="0.3" strokeWidth="1.5" />
        <line x1="25" y1="41" x2="108" y2="41" stroke="#94A3B8" strokeOpacity="0.3" strokeWidth="1.5" />
        <line x1="25" y1="49" x2="108" y2="49" stroke="#94A3B8" strokeOpacity="0.3" strokeWidth="1.5" />
        <rect x="14" y="64" width="106" height="8" fill={accent} />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 120 72"
      className="w-20 h-12 shrink-0 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800"
    >
      <rect x="0" y="0" width="28" height="72" fill="#0F172A" />
      <rect x="0" y="0" width="28" height="12" fill="#0F172A" />
      <rect x="28" y="0" width="92" height="12" fill={accent} />
      <rect x="4" y="18" width="20" height="5" rx="1.5" fill="#1D4ED8" />
      <rect x="4" y="27" width="18" height="4" rx="1.5" fill="#334155" />
      <rect x="4" y="34" width="20" height="4" rx="1.5" fill="#334155" />
      <rect x="34" y="17" width="80" height="43" rx="4" fill="#FFFFFF" stroke="#CBD5E1" className="dark:fill-slate-900 dark:stroke-slate-700" />
      <rect x="40" y="23" width="44" height="14" rx="2" fill="#F8FAFC" stroke="#E2E8F0" className="dark:fill-slate-800 dark:stroke-slate-700" />
      <rect x="88" y="23" width="20" height="14" rx="2" fill="#EFF6FF" stroke="#BFDBFE" className="dark:fill-slate-800 dark:stroke-slate-700" />
      <rect x="40" y="41" width="68" height="14" rx="2" fill="#F8FAFC" stroke="#E2E8F0" className="dark:fill-slate-800 dark:stroke-slate-700" />
      <rect x="28" y="64" width="92" height="8" fill={accent} />
    </svg>
  );
};

const ColorModeIcon: React.FC<{ mode: ColorMode; className?: string }> = ({ mode, className = 'w-4 h-4' }) => {
  if (mode === 'light') return <Sun className={className} />;
  if (mode === 'dark') return <Moon className={className} />;
  if (mode === 'dynamic') return <Palette className={className} />;
  return <Monitor className={className} />;
};

export const LayoutHeaderMenu: React.FC<{
  mode: LayoutMode;
  onSelect: (mode: LayoutMode) => void;
}> = ({ mode, onSelect }) => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const currentOpt = LAYOUT_OPTIONS.find((o) => o.id === mode) || LAYOUT_OPTIONS[0];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        title={`Layout aktif: ${currentOpt.name}`}
        className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-white border rounded-lg whitespace-nowrap shrink-0 transition-colors ${
          open ? 'bg-white/25 border-white/40' : 'bg-white/15 hover:bg-white/25 border-white/25'
        }`}
      >
        <LayoutTemplate className="w-3.5 h-3.5 shrink-0" />
        <span>Layout</span>
        <ChevronDown className={`w-3.5 h-3.5 opacity-80 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/15 dark:bg-black/30 sm:bg-transparent sm:dark:bg-transparent"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div
            role="menu"
            aria-label="Pilihan tampilan layout"
            className="fixed left-3 right-3 top-16 mt-1 sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[370px] z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden text-slate-900 dark:text-slate-100"
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100">Layout Tampilan</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Pilih tata letak navigasi aplikasi
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup menu Layout"
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-2.5 space-y-1.5 max-h-[calc(100vh-8rem)] overflow-y-auto">
              {LAYOUT_OPTIONS.map((opt) => {
                const active = mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={active}
                    onClick={() => {
                      onSelect(opt.id);
                      setOpen(false);
                    }}
                    className={`w-full text-left p-2.5 rounded-lg border transition-colors flex items-center gap-3 ${
                      active
                        ? 'border-[var(--app-accent)] bg-blue-50/70 dark:bg-blue-950/40'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <LayoutWireframe mode={opt.id} active={active} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-bold ${
                            active ? 'text-[var(--app-accent-soft-text)]' : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {opt.name}
                        </span>
                        {active && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--app-accent-soft-text)] shrink-0">
                            <Check className="w-3.5 h-3.5" />
                            Aktif
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                        {opt.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export const ModeHeaderMenu: React.FC<{
  colorMode: ColorMode;
  dynamicPalette: DynamicPaletteId;
  onChangeColorMode: (mode: ColorMode) => void;
  onChangeDynamicPalette: (palette: DynamicPaletteId) => void;
}> = ({ colorMode, dynamicPalette, onChangeColorMode, onChangeDynamicPalette }) => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const currentOpt = COLOR_MODE_OPTIONS.find((c) => c.id === colorMode) || COLOR_MODE_OPTIONS[0];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        title={`Mode kecerahan aktif: ${currentOpt.name}`}
        className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-white border rounded-lg whitespace-nowrap shrink-0 transition-colors ${
          open ? 'bg-white/25 border-white/40' : 'bg-white/15 hover:bg-white/25 border-white/25'
        }`}
      >
        <ColorModeIcon mode={colorMode} className="w-3.5 h-3.5 shrink-0" />
        <span>Mode</span>
        <ChevronDown className={`w-3.5 h-3.5 opacity-80 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/15 dark:bg-black/30 sm:bg-transparent sm:dark:bg-transparent"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div
            role="menu"
            aria-label="Pilihan mode kecerahan dan warna"
            className="fixed left-3 right-3 top-16 mt-1 sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[360px] z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden text-slate-900 dark:text-slate-100"
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100">Mode Kecerahan &amp; Warna</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Pilih Light, Dark, Dynamic Color, atau Auto
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup menu Mode"
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-2.5 space-y-2 max-h-[calc(100vh-8rem)] overflow-y-auto">
              <div className="space-y-1.5">
                {COLOR_MODE_OPTIONS.map((opt) => {
                  const active = colorMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => {
                        onChangeColorMode(opt.id);
                        if (opt.id !== 'dynamic') setOpen(false);
                      }}
                      className={`w-full text-left p-2.5 rounded-lg border transition-colors flex items-start gap-3 ${
                        active
                          ? 'border-[var(--app-accent)] bg-blue-50/70 dark:bg-blue-950/40'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <span
                        className={`w-8 h-8 rounded-md flex items-center justify-center border shrink-0 mt-0.5 ${
                          opt.id === 'dark'
                            ? 'bg-slate-900 text-amber-300 border-slate-700'
                            : opt.id === 'dynamic'
                              ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent-border)]'
                              : opt.id === 'auto'
                                ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600'
                                : 'bg-amber-50 text-amber-600 border-amber-200'
                        }`}
                      >
                        <ColorModeIcon mode={opt.id} className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-xs font-bold ${
                              active ? 'text-[var(--app-accent-soft-text)]' : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {opt.name}
                          </span>
                          {active && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--app-accent-soft-text)] shrink-0">
                              <Check className="w-3.5 h-3.5" />
                              Aktif
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                          {opt.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {colorMode === 'dynamic' && (
                <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-800/70 space-y-2">
                  <div>
                    <p className="text-[11px] font-bold text-slate-900 dark:text-slate-100">Palet Dynamic Color</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Pilih nuansa atau biarkan otomatis mengikuti waktu.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {DYNAMIC_PALETTE_PRESETS.map((preset) => {
                      const selected = dynamicPalette === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => onChangeDynamicPalette(preset.id)}
                          aria-pressed={selected}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap ${
                            selected
                              ? 'border-[var(--app-accent)] bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                              : 'border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                            style={{ backgroundColor: preset.swatch }}
                          />
                          <span className="truncate">{preset.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

