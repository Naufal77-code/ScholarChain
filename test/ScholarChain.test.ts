// Uji unit smart contract ScholarChain.
// Nomor [LKxx] merujuk ke baris tabel pengujian di LK05.
// Cara jalan: npm run test:contract
import { expect } from 'chai';
import { ethers } from 'ethers';
import ganache from 'ganache';
import { describe, it } from 'mocha';
import { compileScholarChain } from '../scripts/compile.mjs';
import { SCHOLARCHAIN_ABI } from '../src/contracts/scholarChainAbi';

const provider = new ethers.BrowserProvider(
  ganache.provider({ logging: { quiet: true }, chain: { hardfork: 'shanghai' } }) as ethers.Eip1193Provider,
  undefined,
  { cacheTimeout: -1 },
);
const { abi, bytecode } = compileScholarChain();

// Waktu blok terbaru, dalam detik
const sekarang = async () => (await provider.getBlock('latest'))!.timestamp;
const majukanWaktu = async (detik: number) => {
  await provider.send('evm_increaseTime', [detik]);
  await provider.send('evm_mine', []);
};

// Transaksi harus gagal dengan custom error tertentu
async function ditolak(transaksi: Promise<unknown>, namaError: string) {
  let error: any;
  try {
    await transaksi;
  } catch (e) {
    error = e;
  }
  expect(error, `seharusnya ditolak dengan ${namaError}`).to.not.equal(undefined);
  // Ganache tidak menyertakan data error saat estimasi gas, jadi panggilannya diulang dengan eth_call
  if (!error.revert && error.code === 'CALL_EXCEPTION' && error.transaction) {
    error = await provider.send('eth_call', [error.transaction, 'latest']).then(
      () => error,
      (e) => e,
    );
    const data = error.data ?? error.error?.data ?? error.info?.error?.data;
    const hex = typeof data === 'string' ? data : data?.result;
    if (hex) error.revert = new ethers.Interface(abi).parseError(hex);
  }
  expect(error.revert?.name ?? error.message).to.equal(namaError);
}

// Isi event yang dimunculkan sebuah transaksi
async function isiEvent(c: any, transaksi: Promise<any>, namaEvent: string) {
  const struk = await (await transaksi).wait();
  const event = struk.logs.map((l: any) => c.interface.parseLog(l)).find((l: any) => l?.name === namaEvent);
  expect(event, `event ${namaEvent} tidak muncul`).to.not.equal(undefined);
  return [...event.args];
}

const KAMPUS = 0;
const PENYELENGGARA = 1;
const TIDAK_DITEMUKAN = 0n;
const VALID = 1n;
const TIDAK_COCOK = 2n;
const DICABUT = 3n;

const TRANSKRIP = ethers.id('Transkrip');
const SERTIFIKAT = ethers.id('Sertifikat');
const ID_TRANSKRIP = 'SC-2026-0001';
const ID_SERTIFIKAT = 'SC-2026-0002';

const h = (teks: string) => ethers.sha256(ethers.toUtf8Bytes(teks));
const HASH_ASLI = h('transkrip-IPK-2.9');
const HASH_PALSU = h('transkrip-IPK-3.9');
const HASH_SERTIFIKAT = h('sertifikat-juara');

describe('ScholarChain', () => {
  it('ABI untuk frontend sama dengan ABI hasil compile', () => {
    const daftar = (sumber: ethers.InterfaceAbi) =>
      new ethers.Interface(sumber).fragments
        .filter((f) => f.type !== 'constructor')
        .map((f) => f.format('full'))
        .sort();
    expect(daftar(SCHOLARCHAIN_ABI)).to.deep.equal(daftar(abi));
  });

  async function kontrakBaru() {
    const [admin, kampus, lomba, beasiswa, mhs, mhs2, asing, kampus2] = await provider.listAccounts();
    const c: any = await new ethers.ContractFactory(abi, bytecode, admin).deploy(ethers.ZeroAddress);
    await c.waitForDeployment();
    return { c, admin, kampus, lomba, beasiswa, mhs, mhs2, asing, kampus2 };
  }

  // Penerbit dan jenis data sudah terdaftar
  async function terdaftar() {
    const s = await kontrakBaru();
    await s.c.addIssuer(s.kampus, 'UII', KAMPUS);
    await s.c.addIssuer(s.kampus2, 'Kampus Lain', KAMPUS);
    await s.c.addIssuer(s.lomba, 'Panitia Lomba', PENYELENGGARA);
    await s.c.addIssuer(s.beasiswa, 'Yayasan Beasiswa', PENYELENGGARA);
    await s.c.addDataType('Transkrip', true);
    await s.c.addDataType('Sertifikat', false);
    return s;
  }

  // Mahasiswa terverifikasi dan sudah punya transkrip
  async function terbit() {
    const s = await terdaftar();
    await s.c.connect(s.kampus).verifyStudent(s.mhs);
    await s.c.connect(s.kampus).issueCredential(ID_TRANSKRIP, s.mhs, TRANSKRIP, 'Transkrip', HASH_ASLI);
    return s;
  }

  // Yayasan beasiswa sudah diberi izin selama 1 jam
  async function berizin() {
    const s = await terbit();
    const sampai = (await sekarang()) + 3600;
    await s.c.connect(s.mhs).grantAccess(ID_TRANSKRIP, s.beasiswa, sampai);
    return { ...s, sampai };
  }

  // Tiap uji memakai kontrak baru supaya tidak saling memengaruhi
  const muat = <T,>(siapkan: () => Promise<T>) => siapkan();

  describe('Admin', () => {
    it('[LK01] constructor: pembuat jadi admin', async () => {
      const { c, admin } = await muat(kontrakBaru);
      expect(await c.admin()).to.equal(admin.address);
    });

    it('[LK02] addIssuer: selain admin ditolak', async () => {
      const { c, asing } = await muat(kontrakBaru);
      await ditolak(c.connect(asing).addIssuer(asing, 'X', KAMPUS), 'OnlyAdmin');
    });

    it('[LK03] addIssuer: admin mendaftarkan kampus dan penyelenggara', async () => {
      const { c, kampus, lomba } = await muat(kontrakBaru);
      expect(await isiEvent(c, c.addIssuer(kampus, 'UII', KAMPUS), 'IssuerAdded')).to.deep.equal([kampus.address, 'UII', BigInt(KAMPUS)]);
      await c.addIssuer(lomba, 'Panitia Lomba', PENYELENGGARA);
      expect((await c.getIssuer(kampus)).name).to.equal('UII');
      expect(await c.getAllIssuers()).to.deep.equal([kampus.address, lomba.address]);
    });

    it('[LK04] addIssuer: tidak bisa didaftarkan dua kali', async () => {
      const { c, kampus } = await muat(terdaftar);
      await ditolak(c.addIssuer(kampus, 'UII', KAMPUS), 'AlreadyExists');
    });

    it('[LK05] addDataType: admin menambah jenis data', async () => {
      const { c } = await muat(terdaftar);
      const jenis = await c.getDataType(TRANSKRIP);
      expect(jenis.name).to.equal('Transkrip');
      expect(jenis.campusOnly).to.equal(true);
      expect(await c.getAllDataTypeIds()).to.have.lengthOf(2);
    });

    it('[LK06] addDataType: selain admin ditolak', async () => {
      const { c, kampus } = await muat(terdaftar);
      await ditolak(c.connect(kampus).addDataType('X', false), 'OnlyAdmin');
    });
  });

  describe('Verifikasi mahasiswa', () => {
    it('[LK08] verifyStudent: hanya kampus', async () => {
      const { c, lomba, mhs } = await muat(terdaftar);
      await ditolak(c.connect(lomba).verifyStudent(mhs), 'OnlyActiveCampus');
    });

    it('[LK09] verifyStudent: berhasil, sekali saja', async () => {
      const { c, kampus, kampus2, mhs } = await muat(terdaftar);
      expect(await isiEvent(c, c.connect(kampus).verifyStudent(mhs), 'StudentVerified')).to.deep.equal([mhs.address, kampus.address]);
      expect((await c.getStudent(mhs)).verified).to.equal(true);
      await ditolak(c.connect(kampus).verifyStudent(mhs), 'StudentAlreadyVerified');
      await ditolak(c.connect(kampus2).verifyStudent(mhs), 'StudentAlreadyVerified');
    });

    it('privasi: NIM dan prodi tidak ada di kontrak', async () => {
      const { c } = await muat(kontrakBaru);
      const abi = c.interface.formatJson();
      expect(abi).to.not.match(/"name":"(nim|program)"/);
    });

    it('revokeStudentVerification: kampus lain ditolak, kampus asal bisa', async () => {
      const { c, kampus, kampus2, mhs } = await muat(terbit);
      await ditolak(c.connect(kampus2).revokeStudentVerification(mhs), 'OnlyActiveCampus');
      await c.connect(kampus).revokeStudentVerification(mhs);
      expect((await c.getStudent(mhs)).verified).to.equal(false);
    });
  });

  describe('Penerbitan data', () => {
    it('[LK07] mahasiswa belum diverifikasi ditolak, untuk semua jenis data', async () => {
      const { c, kampus, lomba, mhs } = await muat(terdaftar);
      await ditolak(c.connect(kampus).issueCredential(ID_TRANSKRIP, mhs, TRANSKRIP, 'Transkrip', HASH_ASLI), 'StudentNotVerified');
      await ditolak(c.connect(lomba).issueCredential(ID_SERTIFIKAT, mhs, SERTIFIKAT, 'Juara 1', HASH_SERTIFIKAT), 'StudentNotVerified');
    });

    it('[LK10] kampus menerbitkan transkrip', async () => {
      const { c, kampus, mhs } = await muat(terbit);
      const data = await c.getCredential(ID_TRANSKRIP);
      expect(data.student).to.equal(mhs.address);
      expect(data.issuer).to.equal(kampus.address);
      expect(data.documentHash).to.equal(HASH_ASLI);
    });

    it('[LK11] penyelenggara menerbitkan sertifikat', async () => {
      const { c, lomba, mhs } = await muat(terbit);
      await isiEvent(c, c.connect(lomba).issueCredential(ID_SERTIFIKAT, mhs, SERTIFIKAT, 'Juara 1', HASH_SERTIFIKAT), 'CredentialIssued');
      expect(await c.getStudentCredentials(mhs)).to.deep.equal([ID_TRANSKRIP, ID_SERTIFIKAT]);
    });

    it('[LK12] penyelenggara tidak boleh memakai jenis khusus kampus', async () => {
      const { c, lomba, mhs } = await muat(terbit);
      await ditolak(c.connect(lomba).issueCredential(ID_SERTIFIKAT, mhs, TRANSKRIP, 'X', h('b')), 'CampusOnlyDataType');
    });

    it('[LK13] hash yang sama ditolak walaupun ID berbeda', async () => {
      const { c, kampus, mhs } = await muat(terbit);
      await ditolak(c.connect(kampus).issueCredential('SC-2026-0099', mhs, TRANSKRIP, 'Transkrip', HASH_ASLI), 'HashAlreadyRegistered');
    });

    it('ID yang sama ditolak', async () => {
      const { c, kampus, mhs } = await muat(terbit);
      await ditolak(c.connect(kampus).issueCredential(ID_TRANSKRIP, mhs, TRANSKRIP, 'Transkrip', h('lain')), 'AlreadyExists');
    });

    it('[LK14] akun yang bukan penerbit ditolak', async () => {
      const { c, asing, mhs } = await muat(terbit);
      await ditolak(c.connect(asing).issueCredential(ID_SERTIFIKAT, mhs, SERTIFIKAT, 'X', h('c')), 'OnlyActiveIssuer');
    });

    it('[LK15] jenis data nonaktif tidak bisa dipakai', async () => {
      const { c, lomba, mhs } = await muat(terbit);
      await c.setDataTypeActive(SERTIFIKAT, false);
      await ditolak(c.connect(lomba).issueCredential(ID_SERTIFIKAT, mhs, SERTIFIKAT, 'X', h('d')), 'DataTypeInactive');
      await ditolak(c.setDataTypeActive(ethers.id('tidak ada'), true), 'NotFound');
    });

    it('[LK28] penerbit nonaktif tidak bisa menerbitkan', async () => {
      const { c, lomba, asing, mhs } = await muat(terbit);
      await c.setIssuerActive(lomba, false);
      await ditolak(c.connect(lomba).issueCredential(ID_SERTIFIKAT, mhs, SERTIFIKAT, 'X', h('e')), 'OnlyActiveIssuer');
      await ditolak(c.setIssuerActive(asing, true), 'NotFound');
    });
  });

  describe('Izin akses', () => {
    it('[LK17] hanya pemilik data yang bisa memberi izin', async () => {
      const { c, mhs2, beasiswa } = await muat(terbit);
      const sampai = (await sekarang()) + 3600;
      await ditolak(c.connect(mhs2).grantAccess(ID_TRANSKRIP, beasiswa, sampai), 'OnlyCredentialOwner');
    });

    it('[LK18] izin hanya untuk penyelenggara', async () => {
      const { c, mhs, kampus2, asing } = await muat(terbit);
      const sampai = (await sekarang()) + 3600;
      await ditolak(c.connect(mhs).grantAccess(ID_TRANSKRIP, kampus2, sampai), 'OnlyActiveOrganizer');
      await ditolak(c.connect(mhs).grantAccess(ID_TRANSKRIP, asing, sampai), 'OnlyActiveOrganizer');
    });

    it('[LK19] batas waktu yang sudah lewat ditolak', async () => {
      const { c, mhs, beasiswa } = await muat(terbit);
      await ditolak(c.connect(mhs).grantAccess(ID_TRANSKRIP, beasiswa, 1), 'InvalidExpiry');
    });

    it('[LK20] izin berhasil diberikan sampai batas waktu', async () => {
      const { c, mhs, lomba, beasiswa } = await muat(terbit);
      const sampai = (await sekarang()) + 3600;
      await isiEvent(c, c.connect(mhs).grantAccess(ID_TRANSKRIP, beasiswa, sampai), 'AccessGranted');
      expect(await c.getAccessExpiry(ID_TRANSKRIP, beasiswa)).to.equal(BigInt(sampai));
      expect(await c.hasAccess(ID_TRANSKRIP, beasiswa)).to.equal(true);
      expect(await c.hasAccess(ID_TRANSKRIP, lomba)).to.equal(false);
    });

    it('[LK26] izin yang dicabut menutup akses', async () => {
      const { c, mhs, beasiswa } = await muat(berizin);
      await isiEvent(c, c.connect(mhs).revokeAccess(ID_TRANSKRIP, beasiswa), 'AccessRevoked');
      expect(await c.hasAccess(ID_TRANSKRIP, beasiswa)).to.equal(false);
      await ditolak(c.connect(beasiswa).recordVerification(ID_TRANSKRIP, HASH_ASLI), 'AccessDenied');
      await ditolak(c.connect(mhs).revokeAccess(ID_TRANSKRIP, beasiswa), 'AccessNotActive');
    });

    it('hanya pemilik data yang bisa mencabut izin', async () => {
      const { c, mhs2, beasiswa } = await muat(berizin);
      await ditolak(c.connect(mhs2).revokeAccess(ID_TRANSKRIP, beasiswa), 'OnlyCredentialOwner');
    });

    it('[LK27] izin kedaluwarsa menutup akses', async () => {
      const { c, beasiswa, sampai } = await muat(berizin);
      await majukanWaktu(3601);
      expect(await c.hasAccess(ID_TRANSKRIP, beasiswa)).to.equal(false);
      await ditolak(c.connect(beasiswa).recordVerification(ID_TRANSKRIP, HASH_ASLI), 'AccessDenied');
    });

    it('penyelenggara yang dinonaktifkan kehilangan akses', async () => {
      const { c, beasiswa } = await muat(berizin);
      await c.setIssuerActive(beasiswa, false);
      expect(await c.hasAccess(ID_TRANSKRIP, beasiswa)).to.equal(false);
    });
  });

  describe('Pemeriksaan dan pencabutan data', () => {
    it('[LK16] pemeriksaan tanpa izin ditolak', async () => {
      const { c, beasiswa } = await muat(terbit);
      await ditolak(c.connect(beasiswa).recordVerification(ID_TRANSKRIP, HASH_ASLI), 'AccessDenied');
    });

    it('hanya penyelenggara yang bisa mencatat pemeriksaan', async () => {
      const { c, kampus, mhs } = await muat(berizin);
      await ditolak(c.connect(kampus).recordVerification(ID_TRANSKRIP, HASH_ASLI), 'OnlyActiveOrganizer');
      await ditolak(c.connect(mhs).recordVerification(ID_TRANSKRIP, HASH_ASLI), 'OnlyActiveOrganizer');
    });

    it('[LK21] dokumen asli = VALID dan hasilnya tercatat', async () => {
      const { c, beasiswa } = await muat(berizin);
      expect(await isiEvent(c, c.connect(beasiswa).recordVerification(ID_TRANSKRIP, HASH_ASLI), 'VerificationRecorded')).to.deep.equal([ID_TRANSKRIP, beasiswa.address, 0n, VALID]);
      const [catatan] = await c.getVerifications(ID_TRANSKRIP);
      expect(catatan.verifier).to.equal(beasiswa.address);
      expect(catatan.checkedHash).to.equal(HASH_ASLI);
      expect(catatan.result).to.equal(VALID);
      expect(catatan.verifiedAt).to.equal(BigInt(await sekarang()));
    });

    it('[LK22] IPK diubah dari 2,9 ke 3,9 = TIDAK_COCOK', async () => {
      const { c, beasiswa } = await muat(berizin);
      await c.connect(beasiswa).recordVerification(ID_TRANSKRIP, HASH_PALSU);
      expect((await c.getVerifications(ID_TRANSKRIP))[0].result).to.equal(TIDAK_COCOK);
    });

    it('[LK23] hanya penerbit asal yang bisa mencabut data, admin pun ditolak', async () => {
      const { c, admin, lomba, kampus2 } = await muat(terbit);
      for (const akun of [admin, lomba, kampus2]) {
        await ditolak(c.connect(akun).revokeCredential(ID_TRANSKRIP, 'x'), 'OnlyCredentialIssuer');
      }
    });

    it('[LK24] data dicabut = DICABUT, dan tidak bisa dicabut dua kali', async () => {
      const { c, kampus, beasiswa } = await muat(berizin);
      await c.connect(kampus).revokeCredential(ID_TRANSKRIP, 'Digantikan versi baru');
      await c.connect(beasiswa).recordVerification(ID_TRANSKRIP, HASH_ASLI);
      await c.connect(beasiswa).recordVerification(ID_TRANSKRIP, HASH_PALSU);
      const catatan = await c.getVerifications(ID_TRANSKRIP);
      expect(catatan.map((v: any) => v.result)).to.deep.equal([DICABUT, TIDAK_COCOK]);
      await ditolak(c.connect(kampus).revokeCredential(ID_TRANSKRIP, 'lagi'), 'CredentialAlreadyRevoked');
    });

    it('[LK25] ID yang tidak ada ditolak', async () => {
      const { c, kampus, beasiswa } = await muat(berizin);
      await ditolak(c.connect(kampus).revokeCredential('SC-0', 'x'), 'NotFound');
      await ditolak(c.connect(beasiswa).recordVerification('SC-0', HASH_ASLI), 'NotFound');
    });

    it('verifyCredential: cek cepat tanpa mencatat', async () => {
      const { c, kampus } = await muat(terbit);
      const cek = async (id: string, hash: string) => (await c.verifyCredential(id, hash)).status;
      expect(await cek('SC-0', HASH_ASLI)).to.equal(TIDAK_DITEMUKAN);
      expect(await cek(ID_TRANSKRIP, HASH_ASLI)).to.equal(VALID);
      expect(await cek(ID_TRANSKRIP, HASH_PALSU)).to.equal(TIDAK_COCOK);
      await c.connect(kampus).revokeCredential(ID_TRANSKRIP, 'x');
      expect(await cek(ID_TRANSKRIP, HASH_ASLI)).to.equal(DICABUT);
      expect(await c.getVerifications(ID_TRANSKRIP)).to.have.lengthOf(0);
    });
  });
});
