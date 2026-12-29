# Panduan Smart Contract ScholarChain (`ScholarChain.sol`)

Kontrak `contracts/ScholarChain.sol` mengimplementasikan seluruh logika on-chain untuk 4 portal aplikasi **ScholarChain** di jaringan EVM (direkomendasikan **Polygon Amoy Testnet**, Chain ID `80002`).

## Ringkasan Peran & Fungsi

| Portal | Fungsi Utama di Smart Contract |
| --- | --- |
| **Admin** | `addIssuer`, `setIssuerActive`, `addDataType`, `setDataTypeActive`, `transferAdmin` |
| **Kampus** | `verifyStudent`, `revokeStudentVerification`, `issueCredential`, `revokeCredential` |
| **Penyelenggara** | `issueCredential` (khusus jenis data non-`campusOnly`), `verifyCredential`, `hasAccess` |
| **Mahasiswa** | `setCredentialAccess`, `getStudentCredentials` |

## 1. Deploy Cepat via Remix IDE (Tanpa Setup Lokal)

1. Buka [Remix IDE](https://remix.ethereum.org).
2. Buat file baru `ScholarChain.sol` lalu tempel isi dari `contracts/ScholarChain.sol`.
3. Pilih compiler **Solidity `0.8.24`** dan aktifkan **Optimization (200 runs)**.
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
   - `verifyStudent(<wallet_mahasiswa>, "13522048", "S1 Teknik Informatika")`
   - `issueCredential("SC-2026-0891", <wallet_mahasiswa>, <dataTypeId>, "Transkrip Nilai Semester 6", <hash_sha256_bytes32>)`

> Gunakan `computeDataTypeId("Transkrip Nilai")` untuk mendapatkan nilai `bytes32` dari jenis data.

## 3. Integrasi ke Frontend React (ethers.js v6)

Pasang library:

```bash
npm install ethers
```

Gunakan ABI yang sudah disiapkan di `src/contracts/scholarChainAbi.ts`:

```ts
import { BrowserProvider, Contract, keccak256, toUtf8Bytes } from 'ethers';
import { SCHOLARCHAIN_ABI, POLYGON_AMOY_NETWORK } from './contracts/scholarChainAbi';

const CONTRACT_ADDRESS = import.meta.env.VITE_SCHOLARCHAIN_ADDRESS;

export async function getScholarChainContract(signerRequired = false) {
  const ethereum = (window as unknown as { ethereum?: unknown }).ethereum;
  if (!ethereum) throw new Error('MetaMask belum terpasang.');

  const provider = new BrowserProvider(ethereum as never);
  const network = await provider.getNetwork();
  if (Number(network.chainId) !== POLYGON_AMOY_NETWORK.chainId) {
    throw new Error(`Ganti jaringan MetaMask ke ${POLYGON_AMOY_NETWORK.name}.`);
  }

  const runner = signerRequired ? await provider.getSigner() : provider;
  return new Contract(CONTRACT_ADDRESS, SCHOLARCHAIN_ABI, runner);
}

// Contoh verifikasi hash dokumen (dari sha256HexFromFile di src/utils/crypto.ts)
export async function verifyOnChain(credentialId: string, sha256Hex: string) {
  const contract = await getScholarChainContract(false);
  const [status, onChainHash, issuer, issuedAt] = await contract.verifyCredential(
    credentialId,
    sha256Hex
  );
  return { status: Number(status), onChainHash, issuer, issuedAt: Number(issuedAt) };
}

// Contoh menghitung dataTypeId untuk issueCredential
export function getDataTypeId(name: string): string {
  return keccak256(toUtf8Bytes(name));
}
```

Tambahkan variabel berikut di `.env.local` (jangan commit ke Git jika bersifat sensitif):

```env
VITE_SCHOLARCHAIN_ADDRESS="0xAlamatKontrakAnda"
```
