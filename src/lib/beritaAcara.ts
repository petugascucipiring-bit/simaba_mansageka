import type { CatatanBKSiswaRecord, RiwayatPenangananBKRecord, TahapPenangananBK } from '../types';

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getTahapLabel(tahap: TahapPenangananBK | number): string {
  switch (Number(tahap)) {
    case 1:
      return 'Tahap I — Guru Mata Pelajaran';
    case 2:
      return 'Tahap II — Wali Kelas';
    case 3:
      return 'Tahap III — Guru Bimbingan Konseling (BK)';
    case 4:
      return 'Tahap IV — Kepala Sekolah/Madrasah';
    default:
      return 'Tahap I — Guru Mata Pelajaran';
  }
}

function formatTanggalIndonesia(dateStr: string): string {
  if (!dateStr) return '-';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function buildBeritaAcaraHtml(
  catatan: CatatanBKSiswaRecord,
  riwayat: RiwayatPenangananBKRecord
): string {
  const tahapLabel = getTahapLabel(riwayat.tahap);
  const tanggalBimbingan = formatTanggalIndonesia(riwayat.tanggal);
  const tanggalKejadian = formatTanggalIndonesia(catatan.tanggal);

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40"
      lang="id">
<head>
  <meta charset="utf-8" />
  <title>Berita Acara Bimbingan - ${escapeHtml(catatan.nama_siswa || 'Siswa')}</title>
  <style>
    @page { size: A4; margin: 2cm 2.2cm; }
    body { font-family: 'Times New Roman', Times, serif; font-size: 11.5pt; color: #111827; line-height: 1.5; }
    .kop { text-align: center; border-bottom: 3px double #111827; padding-bottom: 10px; margin-bottom: 18px; }
    .kop h4 { margin: 0; font-size: 11pt; font-weight: bold; letter-spacing: 0.4px; }
    .kop h2 { margin: 2px 0; font-size: 14pt; font-weight: bold; }
    .kop p { margin: 2px 0 0; font-size: 9.5pt; color: #374151; }
    .judul { text-align: center; margin-bottom: 18px; }
    .judul h3 { margin: 0; font-size: 12.5pt; text-decoration: underline; font-weight: bold; }
    .judul p { margin: 4px 0 0; font-size: 10.5pt; color: #374151; }
    table.meta { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    table.meta td { padding: 4px 6px; vertical-align: top; }
    table.meta td.label { width: 185px; font-weight: bold; }
    table.meta td.sep { width: 14px; text-align: center; }
    .box { border: 1px solid #4b5563; padding: 10px 12px; margin-bottom: 14px; background-color: #f9fafb; }
    .box-title { font-weight: bold; margin-bottom: 4px; font-size: 11pt; }
    table.ttd { width: 100%; border-collapse: collapse; margin-top: 28px; }
    table.ttd td { width: 50%; text-align: center; vertical-align: top; padding: 6px 10px; }
    .ttd-space { height: 68px; }
    .nama-ttd { font-weight: bold; text-decoration: underline; }
  </style>
</head>
<body>
  <div class="kop">
    <h4>KEMENTERIAN AGAMA REPUBLIK INDONESIA</h4>
    <h2>MADRASAH ALIYAH NEGERI 1 GUNUNGKIDUL</h2>
    <p>SIMABA MANSAGEKA — Sistem Informasi Manajemen Absensi, Bimbingan, dan Akademik</p>
  </div>

  <div class="judul">
    <h3>BERITA ACARA BIMBINGAN DAN PENANGANAN SISWA</h3>
    <p>${escapeHtml(tahapLabel)} · Penanganan Ke-${riwayat.penanganan_ke}</p>
  </div>

  <p>Pada hari ini, tanggal <strong>${escapeHtml(tanggalBimbingan)}</strong>, telah dilaksanakan kegiatan bimbingan dan pembinaan peserta didik MAN 1 Gunungkidul dengan rincian sebagai berikut:</p>

  <table class="meta">
    <tr>
      <td class="label">Nama Peserta Didik</td>
      <td class="sep">:</td>
      <td>${escapeHtml(catatan.nama_siswa || '-')}</td>
    </tr>
    <tr>
      <td class="label">NISN / Kelas</td>
      <td class="sep">:</td>
      <td>${escapeHtml(catatan.nisn || '-')} / ${escapeHtml(catatan.nama_kelas || '-')}</td>
    </tr>
    <tr>
      <td class="label">Tanggal Kejadian</td>
      <td class="sep">:</td>
      <td>${escapeHtml(tanggalKejadian)}</td>
    </tr>
    <tr>
      <td class="label">Tingkatan Pelanggaran</td>
      <td class="sep">:</td>
      <td>${escapeHtml(catatan.tingkatan)}</td>
    </tr>
    <tr>
      <td class="label">Petugas Pembina</td>
      <td class="sep">:</td>
      <td>${escapeHtml(riwayat.petugas_nama || '-')} (${escapeHtml(riwayat.petugas_jabatan)})</td>
    </tr>
  </table>

  <div class="box">
    <div class="box-title">Uraian Permasalahan / Kejadian Awal:</div>
    <div>${escapeHtml(catatan.deskripsi_kejadian || '-')}</div>
  </div>

  <div class="box">
    <div class="box-title">Catatan Pembinaan &amp; Bimbingan (${escapeHtml(tahapLabel)}, Ke-${riwayat.penanganan_ke}):</div>
    <div>${escapeHtml(riwayat.catatan_pembinaan || '-')}</div>
  </div>

  <div class="box">
    <div class="box-title">Tindak Lanjut / Kesepakatan / Kebijakan:</div>
    <div>${escapeHtml(riwayat.tindak_lanjut || '-')}</div>
  </div>

  <p>Demikian Berita Acara Bimbingan ini dibuat dengan sebenar-benarnya untuk dipergunakan sebagaimana mestinya serta sebagai komitmen perbaikan perilaku peserta didik yang bersangkutan.</p>

  <table class="ttd">
    <tr>
      <td>
        <div>Mengetahui / Siswa Yang Bersangkutan,</div>
        <div class="ttd-space"></div>
        <div class="nama-ttd">${escapeHtml(catatan.nama_siswa || '.........................')}</div>
        <div>NISN. ${escapeHtml(catatan.nisn || '-')}</div>
      </td>
      <td>
        <div>Gunungkidul, ${escapeHtml(tanggalBimbingan)}</div>
        <div>${escapeHtml(riwayat.petugas_jabatan)},</div>
        <div class="ttd-space" style="height:50px;"></div>
        <div class="nama-ttd">${escapeHtml(riwayat.petugas_nama || '.........................')}</div>
        <div>NIP. ${escapeHtml(riwayat.petugas_nip || '-')}</div>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function downloadBeritaAcaraDoc(
  catatan: CatatanBKSiswaRecord,
  riwayat: RiwayatPenangananBKRecord
): void {
  const html = buildBeritaAcaraHtml(catatan, riwayat);
  const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const safeName = (catatan.nama_siswa || 'Siswa').replace(/[^a-zA-Z0-9]+/g, '_');
  const a = document.createElement('a');
  a.href = url;
  a.download = `Berita_Acara_Tahap${riwayat.tahap}_Ke${riwayat.penanganan_ke}_${safeName}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
