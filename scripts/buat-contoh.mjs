// Membuat dokumen PDF contoh di public/contoh. Semua isinya data simulasi.
// Jalankan ulang hanya jika isi contoh ingin diubah: node scripts/buat-contoh.mjs
import { writeFileSync } from 'node:fs';

function pdf(baris) {
  const aman = (t) => t.replace(/[\\()]/g, '\\$&');
  const isi = baris
    .map(([teks, ukuran], i) => `BT /F1 ${ukuran} Tf 60 ${770 - i * 34} Td (${aman(teks)}) Tj ET`)
    .join('\n');
  const objek = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${isi.length} >>\nstream\n${isi}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let hasil = '%PDF-1.4\n';
  const posisi = objek.map((o, i) => {
    const p = hasil.length;
    hasil += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return p;
  });
  const xref = hasil.length;
  hasil += `xref\n0 ${objek.length + 1}\n0000000000 65535 f \n`;
  hasil += posisi.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('');
  hasil += `trailer\n<< /Size ${objek.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(hasil, 'latin1');
}

function simpan(nama, judul, baris) {
  const semua = [
    ['CONTOH - DATA SIMULASI SCHOLARCHAIN', 11],
    [judul, 20],
    ...baris.map((b) => [b, 13]),
    ['Dokumen ini hanya untuk demo tugas dan tidak sah sebagai dokumen resmi.', 10],
  ];
  writeFileSync(new URL(`../public/contoh/${nama}`, import.meta.url), pdf(semua));
}

const nadia = ['Nama: Nadia Kusuma', 'NIM: 13522048', 'Program studi: S1 Teknik Informatika'];
const rafi = ['Nama: Rafi Pratama', 'NIM: 18222019', 'Program studi: S1 Sistem dan Teknologi Informasi'];

simpan('transkrip-nadia-semester-6.pdf', 'Transkrip Nilai Semester 6', [...nadia, 'IPK: 3,72']);
simpan('transkrip-nadia-semester-5.pdf', 'Transkrip Nilai Semester 5', [...nadia, 'IPK: 3,68']);
simpan('surat-aktif-nadia.pdf', 'Surat Keterangan Aktif Kuliah', [...nadia, 'Status: Aktif']);
simpan('sertifikat-nadia.pdf', 'Sertifikat Lomba', [nadia[0], 'Prestasi: Juara 1 Lomba Pemrograman']);
simpan('transkrip-rafi-asli.pdf', 'Transkrip Nilai Semester 6', [...rafi, 'IPK: 2,90']);
simpan('transkrip-rafi-diubah.pdf', 'Transkrip Nilai Semester 6', [...rafi, 'IPK: 3,90']);
