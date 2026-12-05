import * as XLSX from 'xlsx';

export function downloadExcelTemplate(
  filename: string,
  sheetName: string,
  headers: string[],
  sampleRows: (string | number | boolean)[][]
): void {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleRows]);
  ws['!cols'] = headers.map((h) => ({ wch: Math.max(h.length + 6, 18) }));
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, filename);
}

export function exportRowsToExcel(
  filename: string,
  sheetName: string,
  rows: Record<string, string | number | boolean | null | undefined>[]
): void {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  if (rows.length > 0) {
    const keys = Object.keys(rows[0]);
    ws['!cols'] = keys.map((k) => {
      const maxCell = rows.reduce((max, r) => Math.max(max, String(r[k] ?? '').length), k.length);
      return { wch: Math.min(Math.max(maxCell + 4, 12), 45) };
    });
  }
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, filename);
}

export async function parseExcelFile(file: File): Promise<Record<string, unknown>[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return [];
  const ws = wb.Sheets[firstSheet];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
  return rawRows.map((row) => {
    const normalized: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row)) {
      normalized[k.trim().toLowerCase()] = typeof v === 'string' ? v.trim() : v;
    }
    return normalized;
  });
}

export function downloadTemplateGuru(): void {
  downloadExcelTemplate(
    'Template_Import_Guru.xlsx',
    'Data Guru',
    ['nip', 'nama_lengkap', 'email', 'username', 'is_guru_bk', 'role'],
    [
      ['198501122010011005', 'Budi Santoso, S.Pd.', 'budi.santoso@mansageka.sch.id', 'budi.santoso', 'FALSE', 'guru'],
      ['199004202015022003', 'Siti Aminah, S.Pd., M.Psi.', 'siti.aminah@mansageka.sch.id', 'siti.aminah', 'TRUE', 'guru_bk'],
      ['197608172002121001', 'Drs. H. Ahmad Munawar, M.Pd.', 'kepala@mansageka.sch.id', 'kepala.madrasah', 'FALSE', 'kepala_madrasah'],
    ]
  );
}

export function downloadTemplateSiswa(): void {
  downloadExcelTemplate(
    'Template_Import_Siswa.xlsx',
    'Data Siswa',
    ['nisn', 'nama_siswa', 'jenis_kelamin', 'nama_kelas'],
    [
      ['0071234501', 'Ahmad Fauzi', 'L', 'X A'],
      ['0071234502', 'Nadia Putri', 'P', 'X A'],
    ]
  );
}

export function downloadTemplateJadwalMapel(): void {
  downloadExcelTemplate(
    'Template_Import_Jadwal_Mapel.xlsx',
    'Jadwal Mapel',
    ['nama_mapel', 'nama_kelas', 'nip_atau_username_guru', 'hari', 'jam_mulai', 'jam_selesai'],
    [
      ['Matematika Wajib', 'X A', 'budi.santoso', 'Senin', '07:30', '09:00'],
      ['Bahasa Indonesia', 'X B', '198501122010011005', '', '', ''],
    ]
  );
}
