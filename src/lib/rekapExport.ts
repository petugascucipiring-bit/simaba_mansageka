import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface ReportTable {
  title?: string;
  headers: string[];
  rows: (string | number)[][];
  alignRightCols?: number[];
}

export interface PrintableReportSection {
  title: string;
  subtitle?: string;
  metadata: { label: string; value: string }[];
  highlights?: { label: string; value: string }[];
  tables: ReportTable[];
  emptyMessage?: string;
  signatureLeftLabel?: string;
  signatureLeftName?: string;
  signatureRightTitle?: string;
  signatureRightName?: string;
  signatureRightNip?: string;
  pageBreakBefore?: boolean;
}

export interface ReportHeaderConfig {
  nama_aplikasi?: string;
  nama_madrasah?: string;
  alamat_madrasah?: string;
  kota_kabupaten?: string;
  url_logo_madrasah?: string;
  url_logo_kemenag?: string;
  nama_kepala_madrasah?: string;
  nip_kepala_madrasah?: string;
  tahun_pelajaran_aktif?: string;
  semester_aktif?: string;
}

export interface PrintableReportDoc {
  filenameBase: string;
  orientation: 'portrait' | 'landscape';
  printedBy: string;
  printedDateLabel: string;
  headerConfig?: ReportHeaderConfig;
  sections: PrintableReportSection[];
}

function isSafeLogoUrl(url?: string): boolean {
  if (!url) return false;
  const t = url.trim();
  return t.startsWith('https://') || t.startsWith('http://') || t.startsWith('/');
}

function escapeHtml(input: string | number): string {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatTanggalCetakSekarang(): string {
  return new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function buildReportDocumentHtml(docData: PrintableReportDoc, forWord = true): string {
  const isLandscape = docData.orientation === 'landscape';
  const hc = docData.headerConfig;
  const madrasahName = (hc?.nama_madrasah || 'MADRASAH ALIYAH NEGERI 1 GUNUNGKIDUL').toUpperCase();
  const appName = hc?.nama_aplikasi || 'SIMABA MANSAGEKA';
  const alamatLine = hc?.alamat_madrasah
    ? `${hc.alamat_madrasah} · ${appName}`
    : `${appName} — Sistem Informasi Manajemen Absensi, Bimbingan, dan Akademik`;
  const kotaLabel = hc?.kota_kabupaten || 'Gunungkidul';
  const hasLeftLogo = isSafeLogoUrl(hc?.url_logo_kemenag);
  const hasRightLogo = isSafeLogoUrl(hc?.url_logo_madrasah);
  const kopLogosHtml =
    hasLeftLogo || hasRightLogo
      ? `<table class="kop-table"><tr>
          <td class="kop-logo">${hasLeftLogo ? `<img src="${escapeHtml(hc!.url_logo_kemenag!.trim())}" alt="Logo Kemenag" />` : ''}</td>
          <td class="kop-center">
            <h4>KEMENTERIAN AGAMA REPUBLIK INDONESIA</h4>
            <h2>${escapeHtml(madrasahName)}</h2>
            <p>${escapeHtml(alamatLine)}</p>
          </td>
          <td class="kop-logo">${hasRightLogo ? `<img src="${escapeHtml(hc!.url_logo_madrasah!.trim())}" alt="Logo Madrasah" />` : ''}</td>
        </tr></table>`
      : `<div class="kop">
          <h4>KEMENTERIAN AGAMA REPUBLIK INDONESIA</h4>
          <h2>${escapeHtml(madrasahName)}</h2>
          <p>${escapeHtml(alamatLine)}</p>
        </div>`;

  const sectionsHtml = docData.sections
    .map((sec, sIdx) => {
      const breakClass = sec.pageBreakBefore || sIdx > 0 ? 'page-break' : '';
      const metaRows = sec.metadata
        .map(
          (m) => `
          <tr>
            <td class="meta-label">${escapeHtml(m.label)}</td>
            <td class="meta-sep">:</td>
            <td>${escapeHtml(m.value)}</td>
          </tr>`
        )
        .join('');

      const highlightsHtml =
        sec.highlights && sec.highlights.length > 0
          ? `<table class="highlights"><tr>${sec.highlights
              .map(
                (h) => `
              <td>
                <div class="hl-label">${escapeHtml(h.label)}</div>
                <div class="hl-val">${escapeHtml(h.value)}</div>
              </td>`
              )
              .join('')}</tr></table>`
          : '';

      const tablesHtml =
        sec.tables.length > 0 && sec.tables.some((t) => t.rows.length > 0)
          ? sec.tables
              .filter((t) => t.rows.length > 0)
              .map((t) => {
                const rightSet = new Set(t.alignRightCols || []);
                const headHtml = `<tr>${t.headers
                  .map(
                    (h, idx) =>
                      `<th class="${rightSet.has(idx) ? 'num' : ''}">${escapeHtml(h)}</th>`
                  )
                  .join('')}</tr>`;
                const bodyHtml = t.rows
                  .map(
                    (row) =>
                      `<tr>${row
                        .map(
                          (cell, idx) =>
                            `<td class="${rightSet.has(idx) ? 'num' : ''}">${escapeHtml(cell)}</td>`
                        )
                        .join('')}</tr>`
                  )
                  .join('');
                return `
                  ${t.title ? `<div class="table-title">${escapeHtml(t.title)}</div>` : ''}
                  <table class="data-table">
                    <thead>${headHtml}</thead>
                    <tbody>${bodyHtml}</tbody>
                  </table>
                `;
              })
              .join('')
          : `<div class="empty-box">${escapeHtml(
              sec.emptyMessage || 'Tidak ada data tercatat pada periode ini.'
            )}</div>`;

      const leftSignName =
        sec.signatureLeftName ||
        (sec.signatureLeftLabel?.includes('Kepala Madrasah') && hc?.nama_kepala_madrasah
          ? hc.nama_kepala_madrasah
          : '........................................');

      return `
        <div class="section ${breakClass}">
          ${kopLogosHtml}

          <div class="judul">
            <h3>${escapeHtml(sec.title)}</h3>
            ${sec.subtitle ? `<p>${escapeHtml(sec.subtitle)}</p>` : ''}
          </div>

          <table class="meta">${metaRows}</table>
          ${highlightsHtml}
          ${tablesHtml}

          <table class="ttd">
            <tr>
              <td>
                <div>${escapeHtml(sec.signatureLeftLabel || 'Mengetahui,')}</div>
                <div class="ttd-space"></div>
                <div class="nama-ttd">${escapeHtml(leftSignName)}</div>
                ${sec.signatureLeftLabel?.includes('Kepala Madrasah') && hc?.nip_kepala_madrasah ? `<div>NIP. ${escapeHtml(hc.nip_kepala_madrasah)}</div>` : ''}
              </td>
              <td>
                <div>${escapeHtml(kotaLabel)}, ${escapeHtml(docData.printedDateLabel)}</div>
                <div>${escapeHtml(sec.signatureRightTitle || 'Petugas / Guru Pembina')},</div>
                <div class="ttd-space" style="height:48px;"></div>
                <div class="nama-ttd">${escapeHtml(sec.signatureRightName || docData.printedBy)}</div>
                ${sec.signatureRightNip ? `<div>NIP. ${escapeHtml(sec.signatureRightNip)}</div>` : ''}
              </td>
            </tr>
          </table>
        </div>
      `;
    })
    .join('');

  const wordNs = forWord
    ? `xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"`
    : '';

  return `<!DOCTYPE html>
<html ${wordNs} lang="id">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(docData.filenameBase)}</title>
  <style>
    @page { size: A4 ${isLandscape ? 'landscape' : 'portrait'}; margin: 1.6cm 1.8cm; }
    body { font-family: 'Times New Roman', Times, serif; font-size: 10.5pt; color: #111827; line-height: 1.4; margin: 0; padding: ${forWord ? '0' : '16px'}; }
    .page-break { page-break-before: always; break-before: page; }
    .kop, .kop-table { width: 100%; border-collapse: collapse; border-bottom: 3px double #111827; padding-bottom: 8px; margin-bottom: 14px; }
    .kop { text-align: center; }
    .kop-table td { vertical-align: middle; padding-bottom: 8px; }
    .kop-table td.kop-logo { width: 70px; text-align: center; }
    .kop-table td.kop-logo img { width: 54px; height: 54px; object-fit: contain; }
    .kop-table td.kop-center { text-align: center; }
    .kop h4, .kop-center h4 { margin: 0; font-size: 10.5pt; font-weight: bold; letter-spacing: 0.4px; }
    .kop h2, .kop-center h2 { margin: 2px 0; font-size: 13.5pt; font-weight: bold; }
    .kop p, .kop-center p { margin: 2px 0 0; font-size: 9pt; color: #374151; }
    .judul { text-align: center; margin-bottom: 14px; }
    .judul h3 { margin: 0; font-size: 12pt; text-decoration: underline; font-weight: bold; }
    .judul p { margin: 3px 0 0; font-size: 10pt; color: #374151; }
    table.meta { width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 10pt; }
    table.meta td { padding: 2px 4px; vertical-align: top; }
    table.meta td.meta-label { width: 165px; font-weight: bold; }
    table.meta td.meta-sep { width: 12px; text-align: center; }
    table.highlights { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
    table.highlights td { border: 1px solid #cbd5e1; background-color: #f8fafc; padding: 6px 8px; text-align: center; }
    .hl-label { font-size: 8.5pt; color: #475569; }
    .hl-val { font-size: 11pt; font-weight: bold; color: #0f172a; margin-top: 2px; }
    .table-title { font-weight: bold; font-size: 10.5pt; margin: 12px 0 6px; }
    table.data-table { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 9.5pt; }
    table.data-table th, table.data-table td { border: 1px solid #334155; padding: 5px 6px; vertical-align: top; text-align: left; }
    table.data-table th { background-color: #e2e8f0; font-weight: bold; }
    table.data-table th.num, table.data-table td.num { text-align: right; }
    .empty-box { border: 1px solid #94a3b8; background-color: #f8fafc; padding: 10px 12px; margin-bottom: 14px; font-style: italic; }
    table.ttd { width: 100%; border-collapse: collapse; margin-top: 22px; font-size: 10pt; }
    table.ttd td { width: 50%; text-align: center; vertical-align: top; padding: 4px 10px; }
    .ttd-space { height: 60px; }
    .nama-ttd { font-weight: bold; text-decoration: underline; }
  </style>
</head>
<body>
  ${sectionsHtml}
</body>
</html>`;
}

export function downloadReportWord(docData: PrintableReportDoc): void {
  const html = buildReportDocumentHtml(docData, true);
  const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${docData.filenameBase}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadReportPdf(docData: PrintableReportDoc): void {
  const pdf = new jsPDF({
    orientation: docData.orientation,
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const marginX = 14;

  const hc = docData.headerConfig;
  const madrasahName = (hc?.nama_madrasah || 'MADRASAH ALIYAH NEGERI 1 GUNUNGKIDUL').toUpperCase();
  const appName = hc?.nama_aplikasi || 'SIMABA MANSAGEKA';
  const alamatLine = hc?.alamat_madrasah
    ? `${hc.alamat_madrasah} · ${appName}`
    : `${appName} — Sistem Informasi Manajemen Absensi, Bimbingan, dan Akademik`;
  const kotaLabel = hc?.kota_kabupaten || 'Gunungkidul';

  docData.sections.forEach((sec, sIdx) => {
    if (sIdx > 0) {
      pdf.addPage();
    }

    let y = 14;

    // Kop Surat
    pdf.setFont('times', 'bold');
    pdf.setFontSize(10);
    pdf.text('KEMENTERIAN AGAMA REPUBLIK INDONESIA', pageWidth / 2, y, { align: 'center' });
    y += 5;
    pdf.setFontSize(13);
    pdf.text(madrasahName, pageWidth / 2, y, { align: 'center' });
    y += 4.5;
    pdf.setFont('times', 'normal');
    pdf.setFontSize(8.5);
    pdf.text(alamatLine, pageWidth / 2, y, { align: 'center' });
    y += 2.5;
    pdf.setLineWidth(0.7);
    pdf.line(marginX, y, pageWidth - marginX, y);
    pdf.setLineWidth(0.2);
    pdf.line(marginX, y + 1, pageWidth - marginX, y + 1);
    y += 7;

    // Judul Laporan
    pdf.setFont('times', 'bold');
    pdf.setFontSize(11.5);
    pdf.text(sec.title, pageWidth / 2, y, { align: 'center' });
    y += 4.5;
    if (sec.subtitle) {
      pdf.setFont('times', 'normal');
      pdf.setFontSize(9.5);
      pdf.text(sec.subtitle, pageWidth / 2, y, { align: 'center' });
      y += 5;
    } else {
      y += 2;
    }

    // Metadata
    pdf.setFontSize(9.5);
    for (const m of sec.metadata) {
      pdf.setFont('times', 'bold');
      pdf.text(m.label, marginX, y);
      pdf.setFont('times', 'normal');
      pdf.text(`: ${m.value}`, marginX + 42, y);
      y += 4.5;
    }
    y += 2;

    // Highlights
    if (sec.highlights && sec.highlights.length > 0) {
      autoTable(pdf, {
        startY: y,
        margin: { left: marginX, right: marginX },
        theme: 'grid',
        head: [sec.highlights.map((h) => h.label)],
        body: [sec.highlights.map((h) => h.value)],
        styles: {
          font: 'times',
          fontSize: 8.5,
          halign: 'center',
          cellPadding: 2,
        },
        headStyles: {
          fillColor: [241, 245, 249],
          textColor: [51, 65, 85],
          fontStyle: 'normal',
        },
        bodyStyles: {
          fontStyle: 'bold',
          textColor: [15, 23, 42],
        },
      });
      const lastY = (pdf as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY;
      y = (lastY ?? y + 12) + 4;
    }

    // Tables
    const nonEmptyTables = sec.tables.filter((t) => t.rows.length > 0);
    if (nonEmptyTables.length > 0) {
      for (const t of nonEmptyTables) {
        if (t.title) {
          if (y > pageHeight - 25) {
            pdf.addPage();
            y = 16;
          }
          pdf.setFont('times', 'bold');
          pdf.setFontSize(10);
          pdf.text(t.title, marginX, y);
          y += 3;
        }

        const columnStyles: Record<number, { halign: 'right' | 'left' }> = {};
        for (const colIdx of t.alignRightCols || []) {
          columnStyles[colIdx] = { halign: 'right' };
        }

        autoTable(pdf, {
          startY: y,
          margin: { left: marginX, right: marginX },
          head: [t.headers],
          body: t.rows.map((r) => r.map((c) => String(c))),
          theme: 'grid',
          styles: {
            font: 'times',
            fontSize: 8.5,
            textColor: [17, 24, 39],
            lineColor: [100, 116, 139],
            lineWidth: 0.2,
            cellPadding: 2,
            overflow: 'linebreak',
          },
          headStyles: {
            fillColor: [226, 232, 240],
            textColor: [15, 23, 42],
            fontStyle: 'bold',
          },
          columnStyles,
        });

        const lastY = (pdf as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY;
        y = (lastY ?? y + 20) + 6;
      }
    } else {
      pdf.setFont('times', 'italic');
      pdf.setFontSize(9.5);
      pdf.text(sec.emptyMessage || 'Tidak ada data tercatat pada periode ini.', marginX, y + 3);
      y += 12;
    }

    // Signature block
    if (y > pageHeight - 38) {
      pdf.addPage();
      y = 18;
    }

    const leftX = marginX + 28;
    const rightX = pageWidth - marginX - 36;

    const leftSignName =
      sec.signatureLeftName ||
      (sec.signatureLeftLabel?.includes('Kepala Madrasah') && hc?.nama_kepala_madrasah
        ? hc.nama_kepala_madrasah
        : '....................................');

    pdf.setFont('times', 'normal');
    pdf.setFontSize(9.5);
    pdf.text(sec.signatureLeftLabel || 'Mengetahui,', leftX, y, { align: 'center' });
    pdf.text(`${kotaLabel}, ${docData.printedDateLabel}`, rightX, y, { align: 'center' });
    y += 4.5;
    pdf.text(`${sec.signatureRightTitle || 'Petugas / Guru Pembina'},`, rightX, y, { align: 'center' });

    y += 18;
    pdf.setFont('times', 'bold');
    pdf.text(leftSignName, leftX, y, { align: 'center' });
    pdf.text(sec.signatureRightName || docData.printedBy, rightX, y, { align: 'center' });
    if (sec.signatureLeftLabel?.includes('Kepala Madrasah') && hc?.nip_kepala_madrasah) {
      pdf.setFont('times', 'normal');
      pdf.text(`NIP. ${hc.nip_kepala_madrasah}`, leftX, y + 4.5, { align: 'center' });
    }
    if (sec.signatureRightNip) {
      y += 4.5;
      pdf.setFont('times', 'normal');
      pdf.text(`NIP. ${sec.signatureRightNip}`, rightX, y, { align: 'center' });
    }
  });

  pdf.save(`${docData.filenameBase}.pdf`);
}
