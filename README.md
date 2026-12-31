# ScholarChain

**ScholarChain** adalah aplikasi web MVP dompet data akademik terverifikasi berbasis blockchain. Kampus dan penyelenggara menerbitkan data, mahasiswa mengatur siapa yang boleh memeriksanya, dan penyelenggara beasiswa memeriksa keasliannya lewat smart contract.

![Halaman depan ScholarChain: transkrip asli VALID, transkrip yang diubah TIDAK COCOK](docs/gambar/beranda.png)

| Data milik mahasiswa | Pendaftar beasiswa |
| --- | --- |
| ![Rincian transkrip di dompet data mahasiswa](docs/gambar/mahasiswa-data.png) | ![Rincian pendaftar di halaman penyelenggara](docs/gambar/penyelenggara-pendaftar.png) |

![Daftar transaksi yang dibaca dari blockchain](docs/gambar/transaksi.png)

## Fitur Utama

- **Portal Mahasiswa**: profil, dompet data resmi, izin akses dengan batas waktu, riwayat pemeriksaan, dan pendaftaran beasiswa.
- **Portal Kampus**: verifikasi identitas mahasiswa, penerbitan data (hash SHA-256 dihitung di browser), dan pencabutan data.
- **Portal Penyelenggara**: daftar pendaftar, pembuatan beasiswa, pemeriksaan dokumen (`VALID`, `TIDAK_COCOK`, `DICABUT`) yang tercatat di blockchain, keputusan terima atau tolak pendaftar, dan penerbitan sertifikat.
- **Portal Admin**: pendaftaran penerbit resmi dan jenis data, serta status aktifnya.

## Halaman

| Bagian | Alamat |
| --- | --- |
| Publik | `/`, `/cara-kerja`, `/transaksi`, `/transaksi/:hash`, `/masuk` |
| Mahasiswa | `/mahasiswa`, lalu `profil`, `data`, `data/:id`, `beasiswa`, `beasiswa/:id`, `pendaftaran`, `izin` |
| Kampus | `/kampus`, lalu `mahasiswa`, `mahasiswa/:wallet`, `terbitkan`, `data`, `data/:id` |
| Penyelenggara | `/penyelenggara`, lalu `beasiswa`, `beasiswa/baru`, `pendaftar`, `pendaftar/:id`, `periksa`, `terbitkan`, `data`, `data/:id` |
| Admin | `/admin`, lalu `penerbit`, `penerbit/baru`, `penerbit/:wallet`, `jenis-data` |

Setiap transaksi menampilkan tahapnya sampai masuk blok, lalu buktinya bisa dibuka di `/transaksi/:hash`. Arah desain ada di `DESIGN.md`.

## Menjalankan

Butuh Node.js 22 atau lebih baru.

```bash
npm install
npm start
```

Buka <http://localhost:3000>. `npm start` menjalankan blockchain lokal (Ganache, Chain ID 1337), server data, dan aplikasi web sekaligus. Kontrak dan data contoh dipasang otomatis saat pertama kali dijalankan.

Portal yang terbuka mengikuti akun yang dipakai. Ada dua cara masuk:

1. **Akun uji**: pilih akun dari daftar. Tidak perlu MetaMask.
2. **MetaMask**: impor kunci akun uji dari `data/akun-uji.txt`, lalu klik **Hubungkan MetaMask**. Jaringan lokal ditambahkan otomatis.

> Kunci akun uji diketahui umum. Jangan pernah mengirim aset asli ke akun-akun itu.

Untuk mengulang dari awal, matikan aplikasi, hapus folder `data/chain`, lalu jalankan `npm start` lagi. Jika memakai MetaMask, hapus juga riwayat akunnya lewat **Settings → Advanced → Clear activity tab data**.

## Pembagian Data

| Tempat | Isi |
| --- | --- |
| Smart contract | Penerbit, status mahasiswa, hash dan judul dokumen, izin akses, hasil pemeriksaan |
| Server (`server/`) | Profil, beasiswa, pendaftaran, dan dokumen terenkripsi AES-256-GCM |

Masuk ke server memakai tanda tangan wallet, tanpa kata sandi dan tanpa biaya. Setiap kali dokumen diminta, server mengecek izinnya ke smart contract. Data server disimpan di `data/server`, termasuk `kunci.key`. Jika kunci itu hilang, dokumen tidak bisa dibuka lagi.

## Skenario Demo

Dokumen contoh ada di `public/contoh`. Masuk sebagai **Yayasan Teknologi Indonesia**, lalu periksa `SC-2026-0875`:

| File | Hasil |
| --- | --- |
| `transkrip-rafi-asli.pdf` (IPK 2,90) | VALID |
| `transkrip-rafi-diubah.pdf` (IPK 3,90) | TIDAK COCOK |
| `transkrip-rafi-asli.pdf` setelah dicabut di Portal Kampus | DICABUT |

## Perintah Lain

| Perintah | Kegunaan |
| --- | --- |
| `npm test` | Semua uji |
| `npm run test:contract` | Uji unit smart contract |
| `npm run test:server` | Uji server data |
| `npm run lint` | Cek tipe TypeScript |
| `npm run build` | Build aplikasi web |

## Batasan Saat Ini

- Blockchain dan server hanya berjalan di satu komputer (localhost).
- Kunci enkripsi disimpan di komputer yang sama dengan dokumennya. Untuk pemakaian nyata, kuncinya perlu dipisah.
- Mencabut izin menutup akses di aplikasi, tetapi tidak menghapus dokumen yang sudah diunduh.
- Hubungan antara wallet mahasiswa dan penyelenggara terlihat publik di blockchain.

## Teknologi

React 19, TypeScript, Vite, Tailwind CSS v4, ethers.js v6, Solidity 0.8.28, Ganache, Express.
