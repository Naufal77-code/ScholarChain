// Blockchain lokal untuk pengembangan dan demo.
// Data disimpan di data/chain, jadi tetap ada setelah dimatikan.
// Untuk mengulang dari awal: matikan, hapus folder data/chain, lalu jalankan lagi.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ethers } from 'ethers';
import ganache from 'ganache';
import { compileScholarChain } from './compile.mjs';

const HOST = '127.0.0.1';
const PORT = 8545;
const CHAIN_ID = 1337;
// Mnemonic uji yang diketahui umum. Jangan pernah mengirim aset asli ke akun-akun ini.
const MNEMONIC = 'test test test test test test test test test test test junk';

const lokasi = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const FILE_DEPLOYMENT = lokasi('public/deployment.json');

const PERAN = [
  ['Admin', 'admin'],
  ['Institut Teknologi Bandung', 'kampus'],
  ['Puspresnas Kemendikbudristek', 'penyelenggara'],
  ['Yayasan Teknologi Indonesia', 'penyelenggara'],
  ['Nadia Kusuma', 'mahasiswa'],
  ['Rafi Pratama', 'mahasiswa'],
  ['Siti Rahmawati', 'mahasiswa'],
  ['Mahasiswa Baru', 'mahasiswa'],
];

const hashContoh = (nama) =>
  `0x${createHash('sha256').update(readFileSync(lokasi(`public/contoh/${nama}`))).digest('hex')}`;

async function isiDataAwal(kontrak, akun) {
  const [, kampus, lomba, yayasan, nadia, rafi] = akun;
  const kirim = async (pengirim, fungsi, ...args) =>
    (await kontrak.connect(pengirim)[fungsi](...args)).wait();
  const [admin] = akun;

  await kirim(admin, 'addIssuer', kampus.address, PERAN[1][0], 0);
  await kirim(admin, 'addIssuer', lomba.address, PERAN[2][0], 1);
  await kirim(admin, 'addIssuer', yayasan.address, PERAN[3][0], 1);
  await kirim(admin, 'addDataType', 'Transkrip Nilai', true);
  await kirim(admin, 'addDataType', 'Ijazah Sarjana', true);
  await kirim(admin, 'addDataType', 'Surat Keterangan Aktif Kuliah', true);
  await kirim(admin, 'addDataType', 'Surat Keterangan Lulus', true);
  await kirim(admin, 'addDataType', 'Sertifikat Lomba', false);

  await kirim(kampus, 'verifyStudent', nadia.address);
  await kirim(kampus, 'verifyStudent', rafi.address);

  const terbitkan = (penerbit, id, mhs, jenis, judul, file) =>
    kirim(penerbit, 'issueCredential', id, mhs.address, ethers.id(jenis), judul, hashContoh(file));
  await terbitkan(kampus, 'SC-2026-0412', nadia, 'Transkrip Nilai', 'Transkrip Nilai Semester 5', 'transkrip-nadia-semester-5.pdf');
  await terbitkan(kampus, 'SC-2026-0740', nadia, 'Surat Keterangan Aktif Kuliah', 'Surat Keterangan Aktif Kuliah', 'surat-aktif-nadia.pdf');
  await terbitkan(kampus, 'SC-2026-0875', rafi, 'Transkrip Nilai', 'Transkrip Nilai Semester 6', 'transkrip-rafi-asli.pdf');
  await terbitkan(kampus, 'SC-2026-0891', nadia, 'Transkrip Nilai', 'Transkrip Nilai Semester 6', 'transkrip-nadia-semester-6.pdf');
  await terbitkan(lomba, 'SC-2026-0914', nadia, 'Sertifikat Lomba', 'Juara 1 Lomba Pemrograman', 'sertifikat-nadia.pdf');

  // Pendaftaran contoh: Nadia dan Rafi sudah memberi izin ke yayasan selama 90 hari
  const sampai = Math.floor(Date.now() / 1000) + 90 * 24 * 3600;
  await kirim(nadia, 'grantAccess', 'SC-2026-0891', yayasan.address, sampai);
  await kirim(nadia, 'grantAccess', 'SC-2026-0740', yayasan.address, sampai);
  await kirim(rafi, 'grantAccess', 'SC-2026-0875', yayasan.address, sampai);
  await kirim(kampus, 'revokeCredential', 'SC-2026-0412', 'Digantikan versi Semester 6');
}

export async function jalankanChain() {
  mkdirSync(lokasi('data/chain'), { recursive: true });
  const server = ganache.server({
    logging: { quiet: true },
    chain: { chainId: CHAIN_ID, networkId: CHAIN_ID, hardfork: 'shanghai' },
    wallet: { mnemonic: MNEMONIC, totalAccounts: PERAN.length },
    database: { dbPath: lokasi('data/chain') },
  });
  await server.listen(PORT, HOST);

  const provider = new ethers.BrowserProvider(server.provider, undefined, { cacheTimeout: -1 });
  const akun = await provider.listAccounts();
  const { abi, bytecode } = compileScholarChain();
  const versi = createHash('sha256').update(bytecode).digest('hex').slice(0, 12);

  let deployment = existsSync(FILE_DEPLOYMENT) ? JSON.parse(readFileSync(FILE_DEPLOYMENT, 'utf8')) : null;
  const masihAda = deployment && (await provider.getCode(deployment.address)) !== '0x';
  if (!masihAda || deployment.versi !== versi) {
    console.log('[chain] Memasang kontrak dan data contoh...');
    const kontrak = await new ethers.ContractFactory(abi, bytecode, akun[0]).deploy(akun[0].address);
    await kontrak.waitForDeployment();
    await isiDataAwal(kontrak, akun);
    deployment = {
      id: `${versi}-${Date.now()}`,
      versi,
      chainId: CHAIN_ID,
      rpcUrl: `http://${HOST}:${PORT}`,
      address: await kontrak.getAddress(),
      akunUji: akun.map((a, i) => ({ nama: PERAN[i][0], peran: PERAN[i][1], address: a.address })),
    };
    writeFileSync(FILE_DEPLOYMENT, JSON.stringify(deployment, null, 2));

    const kunci = server.provider.getInitialAccounts();
    writeFileSync(
      lokasi('data/akun-uji.txt'),
      [
        'AKUN UJI SCHOLARCHAIN, HANYA UNTUK BLOCKCHAIN LOKAL',
        'Kunci di bawah ini diketahui umum. Jangan pernah mengirim aset asli ke akun ini.',
        '',
        ...akun.map((a, i) => `${PERAN[i][0]} (${PERAN[i][1]})\n  alamat : ${a.address}\n  kunci  : ${kunci[a.address.toLowerCase()].secretKey}\n`),
      ].join('\n'),
    );
  }
  console.log(`[chain] Siap di http://${HOST}:${PORT} (Chain ID ${CHAIN_ID}), kontrak ${deployment.address}`);
  return { server, deployment, abi };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await jalankanChain();
}
