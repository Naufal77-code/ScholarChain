# Panduan Smart Contract ScholarChain (`ScholarChain.sol`)

Kontrak `contracts/ScholarChain.sol` mengimplementasikan seluruh logika on-chain untuk 4 portal aplikasi **ScholarChain** di jaringan EVM (direkomendasikan **Polygon Amoy Testnet**, Chain ID `80002`).

## Ringkasan Peran & Fungsi

| Portal | Fungsi Utama di Smart Contract |
| --- | --- |
| **Admin** | `addIssuer`, `setIssuerActive`, `addDataType`, `setDataTypeActive`, `transferAdmin` |
| **Kampus** | `verifyStudent`, `revokeStudentVerification`, `issueCredential`, `revokeCredential` |
| **Penyelenggara** | `issueCredential` dan `revokeCredential` (khusus jenis data non-`campusOnly`), `recordVerification`, `hasAccess` |
| **Mahasiswa** | `grantAccess`, `revokeAccess`, `getStudentCredentials` |
| **Publik** | `verifyCredential` (cek cepat, tidak dicatat), `getVerifications` |

## Aturan Penting

- Nama, NIM, dan prodi tidak disimpan di blockchain. Jangan menulis data pribadi pada judul dokumen atau catatan pencabutan.
- Data hanya bisa diterbitkan untuk mahasiswa yang sudah diverifikasi kampus.
- Satu hash dokumen hanya bisa didaftarkan sekali.
- Hanya penerbit asal yang bisa mencabut data. Admin tidak bisa.
- Izin akses hanya untuk penyelenggara aktif dan selalu punya batas waktu.
- `recordVerification` wajib punya izin yang masih berlaku. Hasilnya dihitung dan dicatat oleh kontrak.
- Status `DICABUT` hanya muncul jika hash-nya cocok. Jika hash berbeda, hasilnya `TIDAK_COCOK`.

## Menjalankan Uji Unit

```bash
npm install
npm run test:contract
```

Uji berjalan di blockchain lokal (Ganache), tanpa internet dan tanpa saldo. Nomor `[LKxx]` pada nama uji merujuk ke tabel pengujian LK05.

## 1. Deploy Cepat via Remix IDE (Tanpa Setup Lokal)

1. Buka [Remix IDE](https://remix.ethereum.org).
2. Buat file baru `ScholarChain.sol` lalu tempel isi dari `contracts/ScholarChain.sol`.
3. Pilih compiler **Solidity `0.8.28`** dan aktifkan **Optimization (200 runs)**.
4. Pada tab **Deploy & Run Transactions**:
   - Environment: **Injected Provider - MetaMask** (pastikan jaringan MetaMask di **Polygon Amoy Testnet / Chain ID 80002** dan memiliki POL testnet dari faucet).
   - Isi parameter constructor `initialAdmin` dengan alamat wallet admin Anda (atau `0x0000000000000000000000000000000000000000` agar otomatis memakai wallet deployer).
   - Klik **Deploy** dan catat **Contract Address** yang dihasilkan.

## 2. Inisialisasi Data Awal Setelah Deploy

Panggil fungsi berikut menggunakan wallet **Admin**:

1. Tambah jenis data:
   - `addDataType("Transkrip Nilai", true)`
   - `addDataType("Ijazah Sarjana", true)`
   - `addDataType("Surat Keterangan Aktif Kuliah", true)`
   - `addDataType("Sertifikat Lomba", false)`
2. Tambah penerbit resmi:
   - `addIssuer(<wallet_kampus>, "Institut Teknologi Bandung", 0)` (`0` = Kampus)
   - `addIssuer(<wallet_penyelenggara>, "Puspresnas Kemendikbudristek", 1)` (`1` = Penyelenggara)
3. Dengan wallet **Kampus**:
   - `verifyStudent(<wallet_mahasiswa>)`
   - `issueCredential("SC-2026-0891", <wallet_mahasiswa>, <dataTypeId>, "Transkrip Nilai Semester 6", <hash_sha256_bytes32>)`

> Gunakan `computeDataTypeId("Transkrip Nilai")` untuk mendapatkan nilai `bytes32` dari jenis data.

## 3. Integrasi ke Frontend React (ethers.js v6)

| File | Isi |
| --- | --- |
| `src/contracts/scholarChainAbi.ts` | ABI kontrak, diuji sama dengan hasil compile |
| `src/chain/scholarChain.ts` | Membaca kontrak, mengirim transaksi, MetaMask, dan pesan error |
| `src/chain/useScholarChain.ts` | Hook React untuk wallet dan data blockchain |
| `scripts/chain.mjs` | Blockchain lokal, pemasangan kontrak, dan data contoh |

Alamat kontrak dibaca dari `public/deployment.json`, yang dibuat otomatis oleh `npm start`.
