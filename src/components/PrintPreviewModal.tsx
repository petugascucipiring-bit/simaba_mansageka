import React, { useRef } from 'react';
import { FileDown, FileSpreadsheet, FileText, Printer, X } from 'lucide-react';
import {
  buildReportDocumentHtml,
  downloadReportPdf,
  downloadReportWord,
  type PrintableReportDoc,
} from '../lib/rekapExport';

interface Props {
  open: boolean;
  report: PrintableReportDoc | null;
  onClose: () => void;
  onExportExcel?: () => void;
}

export const PrintPreviewModal: React.FC<Props> = ({ open, report, onClose, onExportExcel }) => {
  const printFrameRef = useRef<HTMLIFrameElement>(null);

  if (!open || !report) return null;

  const handleBrowserPrint = () => {
    const iframe = printFrameRef.current;
    if (!iframe) return;
    const html = buildReportDocumentHtml(report, false);
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) return;
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    }, 150);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-2 sm:p-5">
      <div className="bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Toolbar */}
        <div className="px-4 sm:px-6 py-3.5 bg-[var(--app-accent)] text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold truncate">Pratinjau Sebelum Cetak</h3>
            <p className="text-xs text-blue-100 truncate">
              {report.sections.length} lembar dokumen · Format kertas A4 ({report.orientation === 'landscape' ? 'Lanskap' : 'Potret'})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onExportExcel && (
              <button
                type="button"
                onClick={onExportExcel}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Excel (.xlsx)
              </button>
            )}
            <button
              type="button"
              onClick={() => downloadReportWord(report)}
              className="px-3 py-1.5 text-xs font-semibold text-blue-900 bg-white hover:bg-blue-50 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              Unduh Word (.doc)
            </button>
            <button
              type="button"
              onClick={() => downloadReportPdf(report)}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              Unduh PDF (.pdf)
            </button>
            <button
              type="button"
              onClick={handleBrowserPrint}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau"
              className="p-1.5 text-blue-100 hover:text-white hover:bg-white/15 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Paper Canvas Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-8">
          {report.sections.map((sec, sIdx) => (
            <div
              key={sIdx}
              className={`bg-white border border-slate-300 shadow-sm mx-auto p-6 sm:p-10 text-slate-900 ${
                report.orientation === 'landscape' ? 'max-w-[1040px]' : 'max-w-[794px]'
              }`}
              style={{ fontFamily: "'Times New Roman', Times, serif" }}
            >
              {/* Kop Surat */}
              <div className="border-b-[3px] border-double border-slate-900 pb-3 mb-5 flex items-center justify-between gap-4">
                {report.headerConfig?.url_logo_kemenag && (
                  <img
                    src={report.headerConfig.url_logo_kemenag}
                    alt="Logo Kemenag"
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 object-contain shrink-0"
                  />
                )}
                <div className="flex-1 text-center">
                  <p className="text-xs font-bold tracking-wide">KEMENTERIAN AGAMA REPUBLIK INDONESIA</p>
                  <p className="text-lg font-bold mt-0.5 uppercase">
                    {report.headerConfig?.nama_madrasah || 'MADRASAH ALIYAH NEGERI 1 GUNUNGKIDUL'}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {report.headerConfig?.alamat_madrasah
                      ? `${report.headerConfig.alamat_madrasah} · ${report.headerConfig?.nama_aplikasi || 'SIMABA MANSAGEKA'}`
                      : `${report.headerConfig?.nama_aplikasi || 'SIMABA MANSAGEKA'} — Sistem Informasi Manajemen Absensi, Bimbingan, dan Akademik`}
                  </p>
                </div>
                {report.headerConfig?.url_logo_madrasah && (
                  <img
                    src={report.headerConfig.url_logo_madrasah}
                    alt="Logo Madrasah"
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 object-contain shrink-0"
                  />
                )}
              </div>

              {/* Judul */}
              <div className="text-center mb-5">
                <h4 className="text-sm sm:text-base font-bold underline">{sec.title}</h4>
                {sec.subtitle && <p className="text-xs sm:text-sm text-slate-700 mt-1">{sec.subtitle}</p>}
              </div>

              {/* Metadata */}
              <table className="w-full text-xs sm:text-sm mb-4">
                <tbody>
                  {sec.metadata.map((m, idx) => (
                    <tr key={idx}>
                      <td className="py-0.5 font-bold w-44 align-top">{m.label}</td>
                      <td className="py-0.5 w-3 text-center align-top">:</td>
                      <td className="py-0.5 align-top">{m.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Highlights */}
              {sec.highlights && sec.highlights.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-4">
                  {sec.highlights.map((h, i) => (
                    <div key={i} className="border border-slate-300 bg-slate-50 px-2.5 py-2 text-center">
                      <div className="text-[11px] text-slate-600">{h.label}</div>
                      <div className="text-sm font-bold text-slate-900 mt-0.5">{h.value}</div>
                    </div>
                  ))}
                </div>
              )}

              {/* Tables */}
              {sec.tables.some((t) => t.rows.length > 0) ? (
                <div className="space-y-4">
                  {sec.tables
                    .filter((t) => t.rows.length > 0)
                    .map((t, tIdx) => {
                      const rightSet = new Set(t.alignRightCols || []);
                      return (
                        <div key={tIdx} className="overflow-x-auto">
                          {t.title && <p className="text-xs sm:text-sm font-bold mb-1.5">{t.title}</p>}
                          <table className="w-full border-collapse text-xs">
                            <thead>
                              <tr className="bg-slate-200">
                                {t.headers.map((h, hIdx) => (
                                  <th
                                    key={hIdx}
                                    className={`border border-slate-700 px-2 py-1.5 font-bold ${
                                      rightSet.has(hIdx) ? 'text-right' : 'text-left'
                                    }`}
                                  >
                                    {h}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {t.rows.map((row, rIdx) => (
                                <tr key={rIdx}>
                                  {row.map((cell, cIdx) => (
                                    <td
                                      key={cIdx}
                                      className={`border border-slate-700 px-2 py-1.5 align-top ${
                                        rightSet.has(cIdx) ? 'text-right tabular-nums' : 'text-left'
                                      }`}
                                    >
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      );
                    })}
                </div>
              ) : (
                <div className="border border-slate-400 bg-slate-50 p-3 text-xs italic text-slate-700 mb-4">
                  {sec.emptyMessage || 'Tidak ada data tercatat pada periode ini.'}
                </div>
              )}

              {/* Signature Block */}
              <div className="grid grid-cols-2 gap-6 mt-8 text-xs sm:text-sm text-center">
                <div>
                  <p>{sec.signatureLeftLabel || 'Mengetahui,'}</p>
                  <div className="h-14" />
                  <p className="font-bold underline">
                    {sec.signatureLeftName ||
                      (sec.signatureLeftLabel?.includes('Kepala Madrasah') &&
                      report.headerConfig?.nama_kepala_madrasah
                        ? report.headerConfig.nama_kepala_madrasah
                        : '........................................')}
                  </p>
                  {sec.signatureLeftLabel?.includes('Kepala Madrasah') &&
                    report.headerConfig?.nip_kepala_madrasah && (
                      <p className="text-xs">NIP. {report.headerConfig.nip_kepala_madrasah}</p>
                    )}
                </div>
                <div>
                  <p>
                    {report.headerConfig?.kota_kabupaten || 'Gunungkidul'}, {report.printedDateLabel}
                  </p>
                  <p>{sec.signatureRightTitle || 'Petugas / Guru Pembina'},</p>
                  <div className="h-11" />
                  <p className="font-bold underline">{sec.signatureRightName || report.printedBy}</p>
                  {sec.signatureRightNip && <p className="text-xs">NIP. {sec.signatureRightNip}</p>}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Hidden iframe purely for clean native printing of the A4 sheet */}
        <iframe ref={printFrameRef} title="Print Output" className="hidden" />
      </div>
    </div>
  );
};
