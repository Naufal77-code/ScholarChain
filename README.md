# ScholarChain

**ScholarChain** adalah aplikasi web MVP dompet data akademik terverifikasi berbasis blockchain yang memudahkan mahasiswa, kampus, penyelenggara beasiswa/lomba, dan admin mengelola serta memverifikasi keaslian dokumen akademik.

## Fitur Utama

- **Portal Mahasiswa** — Ringkasan status verifikasi identitas, dompet dokumen resmi dengan filter status (`Berlaku`/`Dicabut`), salin hash, kontrol izin akses pihak ketiga, serta pengajuan lamaran beasiswa.
- **Portal Kampus** — Verifikasi identitas mahasiswa, penerbitan data akademik dengan perhitungan hash **SHA-256** nyata di browser (Web Crypto API), riwayat penerbitan yang dapat dicari, dan pencabutan dokumen.
- **Portal Penyelenggara** — Verifikasi keaslian dokumen pendaftar (`VALID`, `TIDAK_COCOK`, `DICABUT`, `TIDAK_DITEMUKAN`), penerbitan sertifikat lomba, dan peninjauan daftar pendaftar beasiswa.
- **Portal Admin** — Pendaftaran penerbit resmi (Kampus/Penyelenggara), pengelolaan jenis data akademik, dan pengaturan status aktif/nonaktif entitas.

## Teknologi

- React 19 + TypeScript + Vite
- Tailwind CSS v4
- Web Crypto API (SHA-256)
- Lucide Icons
- Persistensi state lintas portal dengan `localStorage`
