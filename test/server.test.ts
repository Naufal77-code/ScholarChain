// Uji server data ScholarChain: login wallet, hak akses, dan enkripsi dokumen.
// Cara jalan: npm run test:server
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { expect } from 'chai';
import { ethers } from 'ethers';
import ganache from 'ganache';
import { after, before, describe, it } from 'mocha';
import { compileScholarChain } from '../scripts/compile.mjs';
import { buatApi } from '../server/api.mjs';
import { bukaPenyimpanan, muatKunci } from '../server/penyimpanan.mjs';

const hashFile = (isi: Buffer) => `0x${createHash('sha256').update(isi).digest('hex')}`;
const TRANSKRIP = Buffer.from('%PDF-1.4 transkrip rahasia Ani, IPK 3,50');
const DEPAN = '2099-12-31';

describe('Server data', function () {
  this.timeout(60_000);
  const { abi, bytecode } = compileScholarChain();
  const provider = new ethers.BrowserProvider(
    ganache.provider({ logging: { quiet: true }, chain: { hardfork: 'shanghai' } }) as ethers.Eip1193Provider,
    undefined,
    { cacheTimeout: -1 },
  );
  const folder = mkdtempSync(join(tmpdir(), 'scholarchain-'));
  let server: Server;
  let alamat = '';
  let kontrak: any;
  let akun: ethers.JsonRpcSigner[];
  let penyimpanan: ReturnType<typeof bukaPenyimpanan>;
  let token: Record<string, string>;

  const panggil = async (siapa: string | null, metode: string, path: string, isi?: unknown) => {
    const mentah = Buffer.isBuffer(isi);
    const respons = await fetch(alamat + path, {
      method: metode,
      headers: {
        ...(siapa ? { authorization: `Bearer ${token[siapa]}` } : {}),
        ...(isi === undefined ? {} : { 'content-type': mentah ? 'application/octet-stream' : 'application/json' }),
      },
      body: isi === undefined ? undefined : mentah ? new Uint8Array(isi) : JSON.stringify(isi),
    });
    const data = Buffer.from(await respons.arrayBuffer());
    const json = respons.headers.get('content-type')?.includes('json') ? JSON.parse(data.toString()) : null;
    return { status: respons.status, data, json };
  };
  const masuk = async (signer: ethers.JsonRpcSigner, penanda = signer) => {
    const { json } = await panggil(null, 'POST', '/tantangan', { address: await signer.getAddress() });
    // Ganache hanya punya eth_sign, bukan personal_sign
    const tandaTangan = await penanda._legacySignMessage(json.pesan);
    const hasil = await panggil(null, 'POST', '/masuk', { kode: json.kode, tandaTangan });
    return { hasil, kode: json.kode, tandaTangan };
  };
  const kirim = async (i: number, fungsi: string, ...args: unknown[]) =>
    (await kontrak.connect(akun[i])[fungsi](...args)).wait();

  before(async () => {
    akun = await provider.listAccounts();
    kontrak = await new ethers.ContractFactory(abi, bytecode, akun[0]).deploy(akun[0].address);
    await kontrak.waitForDeployment();
    // 0 admin, 1 kampus, 2 yayasan, 3 Ani, 4 Budi, 5 yayasan lain
    await kirim(0, 'addIssuer', akun[1].address, 'Kampus Uji', 0);
    await kirim(0, 'addIssuer', akun[2].address, 'Yayasan Uji', 1);
    await kirim(0, 'addIssuer', akun[5].address, 'Yayasan Lain', 1);
    await kirim(0, 'addDataType', 'Transkrip Nilai', true);
    await kirim(0, 'addDataType', 'Sertifikat Lomba', false);

    penyimpanan = bukaPenyimpanan(folder, muatKunci(folder), { profiles: [], scholarships: [], applications: [] });
    server = buatApi({ kontrak, penyimpanan }).listen(0, '127.0.0.1');
    await new Promise((selesai) => server.once('listening', selesai));
    alamat = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;

    token = {};
    for (const [nama, i] of Object.entries({ admin: 0, kampus: 1, yayasan: 2, ani: 3, budi: 4, lain: 5 })) {
      token[nama] = (await masuk(akun[i])).hasil.json.token;
    }
  });
  after(() => new Promise((selesai) => server.close(selesai)));

  it('menolak yang belum masuk, tanda tangan wallet lain, dan kode yang dipakai ulang', async () => {
    expect((await panggil(null, 'GET', '/data')).status).to.equal(401);
    expect((await masuk(akun[3], akun[4])).hasil.status).to.equal(401);
    const { kode, tandaTangan, hasil } = await masuk(akun[3]);
    expect(hasil.status).to.equal(200);
    expect((await panggil(null, 'POST', '/masuk', { kode, tandaTangan })).status).to.equal(401);
  });

  it('menyimpan profil sekali dan hanya untuk mahasiswa', async () => {
    const profil = { name: 'Ani', nim: '111', program: 'Informatika', institution: 'Kampus Uji' };
    expect((await panggil('ani', 'POST', '/profil', { ...profil, institution: 'Kampus Palsu' })).status).to.equal(400);
    expect((await panggil('ani', 'POST', '/profil', { ...profil, name: ' ' })).status).to.equal(400);
    expect((await panggil('ani', 'POST', '/profil', { ...profil, wallet: akun[4].address })).json.wallet).to.equal(akun[3].address);
    expect((await panggil('ani', 'POST', '/profil', { ...profil, name: 'Orang Lain' })).status).to.equal(409);
    expect((await panggil('kampus', 'POST', '/profil', profil)).status).to.equal(403);
    expect((await panggil('admin', 'POST', '/profil', profil)).status).to.equal(403);
  });

  it('membuka profil hanya kepada pihak yang perlu', async () => {
    const profil = async (siapa: string) => (await panggil(siapa, 'GET', '/data')).json.profiles;
    expect(await profil('kampus')).to.have.length(1);
    expect(await profil('budi')).to.have.length(0);
    expect(await profil('admin')).to.have.length(0);
    expect(await profil('yayasan')).to.have.length(0); // belum terverifikasi
    await kirim(1, 'verifyStudent', akun[3].address);
    expect(await profil('yayasan')).to.deep.include({
      wallet: akun[3].address, name: 'Ani', institution: 'Kampus Uji', nim: '', program: '',
    });
  });

  it('menerima dokumen hanya dari penerbitnya dan hanya jika hash cocok', async () => {
    await kirim(1, 'issueCredential', 'SC-1', akun[3].address, ethers.id('Transkrip Nilai'), 'Transkrip', hashFile(TRANSKRIP));
    const url = '/dokumen/SC-1?nama=transkrip.pdf';
    expect((await panggil('yayasan', 'PUT', url, TRANSKRIP)).status).to.equal(403);
    expect((await panggil('kampus', 'PUT', url, Buffer.from('IPK 4,00'))).status).to.equal(400);
    expect((await panggil('kampus', 'PUT', '/dokumen/SC-0?nama=a', TRANSKRIP)).status).to.equal(404);
    expect((await panggil('ani', 'GET', '/dokumen/SC-1')).status).to.equal(404); // belum diunggah
    expect((await panggil('kampus', 'PUT', url, TRANSKRIP)).status).to.equal(201);
    expect((await panggil('kampus', 'PUT', url, Buffer.alloc(10 * 1024 * 1024 + 1))).status).to.equal(413);
  });

  it('membuat beasiswa hanya oleh penyelenggara dengan isian yang benar', async () => {
    const b = { title: 'Beasiswa Uji', level: 'S1', requiredTypes: ['Transkrip Nilai'], deadline: DEPAN };
    expect((await panggil('kampus', 'POST', '/beasiswa', b)).status).to.equal(403);
    expect((await panggil('ani', 'POST', '/beasiswa', b)).status).to.equal(403);
    for (const salah of [{ deadline: '2020-01-01' }, { deadline: '2099-02-31' }, { requiredTypes: [] }, { requiredTypes: ['Tidak Ada'] }, { title: '' }]) {
      expect((await panggil('yayasan', 'POST', '/beasiswa', { ...b, ...salah })).status, JSON.stringify(salah)).to.equal(400);
    }
    expect((await panggil('yayasan', 'POST', '/beasiswa', b)).status).to.equal(201);
    expect((await panggil('budi', 'GET', '/data')).json.scholarships).to.have.length(1);
  });

  it('menerima pendaftaran hanya jika syarat dan izinnya lengkap', async () => {
    const scholarshipId = penyimpanan.db.scholarships[0].id;
    const daftar = (siapa: string, credentialIds: string[]) =>
      panggil(siapa, 'POST', '/pendaftaran', { scholarshipId, credentialIds });
    expect((await daftar('ani', [])).status).to.equal(400);
    expect((await daftar('budi', ['SC-1'])).status).to.equal(403); // belum terverifikasi
    await kirim(1, 'verifyStudent', akun[4].address);
    expect((await daftar('budi', ['SC-1'])).status).to.equal(403); // milik Ani
    expect((await daftar('ani', ['SC-1'])).status).to.equal(400); // belum memberi izin
    await kirim(3, 'grantAccess', 'SC-1', akun[2].address, Math.floor(Date.now() / 1000) + 3600);
    const bersamaan = await Promise.all([daftar('ani', ['SC-1']), daftar('ani', ['SC-1'])]);
    expect(bersamaan.map((r) => r.status).sort()).to.deep.equal([201, 409]);
    expect((await panggil('yayasan', 'GET', '/data')).json.profiles[0].nim).to.equal('111');
    expect((await panggil('lain', 'GET', '/data')).json.applications).to.have.length(0);
  });

  it('menerima pendaftar hanya jika hasil pemeriksaan di blockchain VALID', async () => {
    const { id } = penyimpanan.db.applications[0];
    const putuskan = async (siapa: string, status: unknown) =>
      (await panggil(siapa, 'POST', `/pendaftaran/${id}/status`, { status })).status;
    expect([await putuskan('ani', 'Diterima'), await putuskan('lain', 'Ditolak')]).to.deep.equal([404, 404]);
    expect(await putuskan('yayasan', 'Juara')).to.equal(400);
    expect(await putuskan('yayasan', 'Diterima'), 'belum diperiksa').to.equal(400);
    await kirim(2, 'recordVerification', 'SC-1', hashFile(Buffer.from('IPK 4,00')));
    expect(await putuskan('yayasan', 'Diterima'), 'tidak cocok').to.equal(400);
    await kirim(2, 'recordVerification', 'SC-1', hashFile(TRANSKRIP));
    expect(await putuskan('yayasan', 'Diterima')).to.equal(200);
    expect((await panggil('ani', 'GET', '/data')).json.applications[0].status).to.equal('Diterima');
    expect([await putuskan('yayasan', 'Diproses'), await putuskan('yayasan', 'Ditolak')]).to.deep.equal([200, 200]);
    // Data yang dicabut setelah diperiksa tetap tidak bisa diterima
    const lama = Buffer.from('dokumen kedua');
    await kirim(1, 'issueCredential', 'SC-2', akun[3].address, ethers.id('Transkrip Nilai'), 'Lama', hashFile(lama));
    await kirim(3, 'grantAccess', 'SC-2', akun[2].address, Math.floor(Date.now() / 1000) + 3600);
    await kirim(2, 'recordVerification', 'SC-2', hashFile(lama));
    await kirim(1, 'revokeCredential', 'SC-2', 'Salah');
    penyimpanan.db.applications[0].credentialIds = ['SC-2'];
    expect(await putuskan('yayasan', 'Diterima'), 'sudah dicabut').to.equal(400);
    penyimpanan.db.applications[0].credentialIds = ['SC-1'];
  });

  it('membuka dokumen sesuai izin di smart contract', async () => {
    const buka = async (siapa: string) => (await panggil(siapa, 'GET', '/dokumen/SC-1')).status;
    expect((await panggil('yayasan', 'GET', '/dokumen/SC-1')).data.equals(TRANSKRIP)).to.equal(true);
    expect([await buka('ani'), await buka('kampus')]).to.deep.equal([200, 200]);
    expect([await buka('budi'), await buka('lain'), await buka('admin')]).to.deep.equal([403, 403, 403]);
    await kirim(3, 'revokeAccess', 'SC-1', akun[2].address);
    expect(await buka('yayasan')).to.equal(403);
    await kirim(3, 'grantAccess', 'SC-1', akun[2].address, Math.floor(Date.now() / 1000) + 3);
    expect(await buka('yayasan')).to.equal(200);
    await new Promise((r) => setTimeout(r, 4500));
    expect(await buka('yayasan'), 'izin sudah habis').to.equal(403);
  });

  it('menyimpan dokumen terenkripsi dan mendeteksi file yang diubah', () => {
    const file = join(folder, 'dokumen', readdirSync(join(folder, 'dokumen'))[0]);
    const isi = readFileSync(file);
    expect(isi.includes('rahasia')).to.equal(false);
    // Data tetap terbaca setelah server dinyalakan ulang
    const ulang = bukaPenyimpanan(folder, muatKunci(folder), {} as never);
    expect(ulang.bacaDokumen('SC-1').equals(TRANSKRIP)).to.equal(true);
    expect(ulang.db.applications).to.have.length(1);
    isi[isi.length - 1] ^= 1;
    writeFileSync(file, isi);
    expect(() => ulang.bacaDokumen('SC-1')).to.throw();
  });
});
