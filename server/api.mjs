// API untuk data di luar blockchain: profil, beasiswa, pendaftaran, dan dokumen terenkripsi.
// Identitas dibuktikan dengan tanda tangan wallet. Hak akses selalu dibaca dari smart contract.
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { ethers } from 'ethers';
import express from 'express';

export const BATAS_FILE = 10 * 1024 * 1024;
const STATUS_VALID = 1; // VerificationStatus.VALID di smart contract
const UMUR_TANTANGAN = 5 * 60 * 1000;
const UMUR_SESI = 8 * 3600 * 1000;

class Tolak extends Error {
  constructor(status, pesan) {
    super(pesan);
    this.status = status;
  }
}
const wajib = (syarat, status, pesan) => {
  if (!syarat) throw new Tolak(status, pesan);
};
const sama = (a, b) => a.toLowerCase() === b.toLowerCase();
const buangKedaluwarsa = (peta) => {
  for (const [k, v] of peta) if (v.sampai < Date.now()) peta.delete(k);
};

function teks(nilai, nama, maks = 100) {
  const hasil = typeof nilai === 'string' ? nilai.trim() : '';
  wajib(hasil && hasil.length <= maks, 400, `${nama} wajib diisi, maksimal ${maks} karakter.`);
  return hasil;
}

/** Akhir hari (waktu server) dari tanggal YYYY-MM-DD, atau NaN jika tanggalnya tidak ada */
function akhirHari(tanggal) {
  if (typeof tanggal !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return NaN;
  const cek = new Date(`${tanggal}T00:00:00Z`);
  if (Number.isNaN(cek.getTime()) || cek.toISOString().slice(0, 10) !== tanggal) return NaN;
  return new Date(`${tanggal}T23:59:59`).getTime();
}

export function buatApi({ kontrak, penyimpanan }) {
  const { db, simpan } = penyimpanan;
  const tantangan = new Map();
  const sesi = new Map();

  // ---------- Membaca smart contract ----------
  const penerbit = async (wallet) => {
    const i = await kontrak.getIssuer(wallet);
    if (!i.name) return null;
    return { name: i.name, active: i.active, kampus: Number(i.category) === 0 };
  };
  const mahasiswaTerverifikasi = async (wallet) => (await kontrak.getStudent(wallet)).verified;
  const dataAkademik = async (id) => {
    try {
      return await kontrak.getCredential(id);
    } catch (error) {
      if (error.code === 'CALL_EXCEPTION') throw new Tolak(404, 'Data tidak ditemukan di blockchain.');
      throw error;
    }
  };

  const api = express.Router();
  const rute = (metode, path, ...sisa) => {
    const aksi = sisa.pop();
    api[metode](path, ...sisa, (req, res, next) => Promise.resolve(aksi(req, res)).catch(next));
  };
  api.use((_req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    next();
  });
  const json = express.json({ limit: '50kb' });

  // ---------- Masuk dengan wallet ----------
  rute('post', '/tantangan', json, (req, res) => {
    wajib(ethers.isAddress(req.body?.address), 400, 'Alamat wallet tidak valid.');
    const address = ethers.getAddress(req.body.address);
    buangKedaluwarsa(tantangan);
    wajib(tantangan.size < 10_000, 429, 'Server sedang sibuk. Coba lagi nanti.');
    const kode = randomBytes(16).toString('hex');
    const pesan = [
      'Masuk ke ScholarChain',
      '',
      'Tanda tangan ini hanya membuktikan wallet milik Anda. Tidak ada transaksi dan tidak ada biaya.',
      '',
      `Wallet: ${address}`,
      `Kode: ${kode}`,
    ].join('\n');
    tantangan.set(kode, { address, pesan, sampai: Date.now() + UMUR_TANTANGAN });
    res.json({ kode, pesan });
  });

  rute('post', '/masuk', json, (req, res) => {
    const { kode, tandaTangan } = req.body ?? {};
    const t = tantangan.get(kode);
    tantangan.delete(kode); // Sekali pakai, berhasil atau tidak
    wajib(t && t.sampai >= Date.now(), 401, 'Permintaan masuk sudah habis. Coba lagi.');
    let penanda = null;
    try {
      penanda = ethers.verifyMessage(t.pesan, tandaTangan);
    } catch {
      // Ditolak di bawah
    }
    wajib(penanda === t.address, 401, 'Tanda tangan tidak cocok dengan wallet.');
    buangKedaluwarsa(sesi);
    const token = randomBytes(32).toString('hex');
    sesi.set(token, { address: t.address, sampai: Date.now() + UMUR_SESI });
    res.json({ token });
  });

  api.use((req, _res, next) => {
    const s = sesi.get((req.get('authorization') ?? '').replace(/^Bearer /, ''));
    if (!s || s.sampai < Date.now()) return next(new Tolak(401, 'Sesi habis. Silakan masuk lagi.'));
    req.wallet = s.address;
    next();
  });

  // ---------- Data sesuai peran ----------
  rute('get', '/data', async (req, res) => {
    const saya = req.wallet;
    const p = await penerbit(saya);
    let profiles = [];
    let applications = [];

    if (!p) {
      profiles = db.profiles.filter((x) => sama(x.wallet, saya));
      applications = db.applications.filter((a) => sama(a.applicantWallet, saya));
    } else if (p.active && p.kampus) {
      profiles = db.profiles.filter((x) => x.institution === p.name);
    } else if (p.active) {
      const milikSaya = new Set(
        db.scholarships.filter((s) => sama(s.organizerWallet, saya)).map((s) => s.id)
      );
      applications = db.applications.filter((a) => milikSaya.has(a.scholarshipId));
      const pendaftar = new Set(applications.map((a) => a.applicantWallet.toLowerCase()));
      const status = await Promise.all(db.profiles.map((x) => mahasiswaTerverifikasi(x.wallet)));
      // NIM dan program studi hanya dibuka untuk pendaftar beasiswa miliknya
      profiles = db.profiles
        .filter((_, i) => status[i])
        .map((x) => (pendaftar.has(x.wallet.toLowerCase()) ? x : { ...x, nim: '', program: '' }));
    }
    res.json({ profiles, applications, scholarships: db.scholarships, dokumen: Object.keys(db.dokumen) });
  });

  // ---------- Profil mahasiswa ----------
  rute('post', '/profil', json, async (req, res) => {
    const b = req.body ?? {};
    const profil = {
      wallet: req.wallet,
      name: teks(b.name, 'Nama'),
      nim: teks(b.nim, 'NIM', 30),
      program: teks(b.program, 'Program studi'),
      institution: teks(b.institution, 'Kampus'),
    };
    const [p, admin, alamat] = await Promise.all([
      penerbit(req.wallet),
      kontrak.admin(),
      kontrak.getAllIssuers(),
    ]);
    wajib(!p && !sama(admin, req.wallet), 403, 'Akun ini bukan akun mahasiswa.');
    const daftar = await Promise.all([...alamat].map(penerbit));
    wajib(
      daftar.some((x) => x.kampus && x.active && x.name === profil.institution),
      400,
      'Kampus tidak terdaftar.'
    );
    // Profil tidak bisa diubah supaya identitas yang diperiksa kampus tidak ditukar
    wajib(!db.profiles.some((x) => sama(x.wallet, req.wallet)), 409, 'Profil sudah pernah diisi.');
    db.profiles.push(profil);
    simpan();
    res.status(201).json(profil);
  });

  // ---------- Beasiswa ----------
  rute('post', '/beasiswa', json, async (req, res) => {
    const p = await penerbit(req.wallet);
    wajib(p?.active && !p.kampus, 403, 'Hanya penyelenggara aktif yang bisa membuat beasiswa.');
    const b = req.body ?? {};
    const title = teks(b.title, 'Nama beasiswa');
    const level = teks(b.level, 'Jenjang', 30);
    wajib(akhirHari(b.deadline) >= Date.now(), 400, 'Tanggal tutup tidak valid atau sudah lewat.');
    const syarat = Array.isArray(b.requiredTypes) ? [...new Set(b.requiredTypes)] : [];
    wajib(
      syarat.length > 0 && syarat.length <= 10 && syarat.every((s) => typeof s === 'string'),
      400,
      'Pilih minimal satu data yang disyaratkan.'
    );
    const jenis = await Promise.all(syarat.map((s) => kontrak.getDataType(ethers.id(s))));
    wajib(jenis.every((j) => j.active), 400, 'Ada jenis data yang tidak terdaftar atau tidak aktif.');
    const beasiswa = {
      id: `sch-${randomUUID()}`,
      title,
      level,
      organizerWallet: req.wallet,
      requiredTypes: syarat,
      deadline: b.deadline,
    };
    db.scholarships.unshift(beasiswa);
    simpan();
    res.status(201).json(beasiswa);
  });

  // ---------- Pendaftaran ----------
  rute('post', '/pendaftaran', json, async (req, res) => {
    const { scholarshipId, credentialIds } = req.body ?? {};
    const beasiswa = db.scholarships.find((s) => s.id === scholarshipId);
    wajib(beasiswa, 404, 'Beasiswa tidak ditemukan.');
    wajib(akhirHari(beasiswa.deadline) >= Date.now(), 400, 'Pendaftaran beasiswa ini sudah ditutup.');
    wajib(
      Array.isArray(credentialIds) &&
        credentialIds.length === beasiswa.requiredTypes.length &&
        credentialIds.every((id) => typeof id === 'string'),
      400,
      'Data yang dilampirkan belum sesuai syarat.'
    );
    wajib(await mahasiswaTerverifikasi(req.wallet), 403, 'Identitas Anda belum diverifikasi kampus.');
    await Promise.all(
      credentialIds.map(async (id, i) => {
        const c = await dataAkademik(id);
        wajib(sama(c.student, req.wallet), 403, `${id} bukan milik Anda.`);
        wajib(Number(c.status) === 0, 400, `${id} sudah dicabut.`);
        wajib(
          c.dataTypeId === ethers.id(beasiswa.requiredTypes[i]),
          400,
          `${id} bukan ${beasiswa.requiredTypes[i]}.`
        );
        wajib(
          await kontrak.hasAccess(id, beasiswa.organizerWallet),
          400,
          `Penyelenggara belum diberi izin untuk ${id}.`
        );
      })
    );
    wajib(
      !db.applications.some((a) => a.scholarshipId === beasiswa.id && sama(a.applicantWallet, req.wallet)),
      409,
      'Anda sudah mendaftar beasiswa ini.'
    );
    const pendaftaran = {
      id: `app-${randomUUID()}`,
      applicantWallet: req.wallet,
      scholarshipId: beasiswa.id,
      credentialIds,
      submittedAt: Math.floor(Date.now() / 1000),
      status: 'Diproses',
    };
    db.applications.unshift(pendaftaran);
    simpan();
    res.status(201).json(pendaftaran);
  });

  rute('post', '/pendaftaran/:id/status', json, async (req, res) => {
    const status = req.body?.status;
    wajib(['Diproses', 'Diterima', 'Ditolak'].includes(status), 400, 'Keputusan tidak valid.');
    const pendaftaran = db.applications.find((a) => a.id === req.params.id);
    const beasiswa = pendaftaran && db.scholarships.find((s) => s.id === pendaftaran.scholarshipId);
    wajib(beasiswa && sama(beasiswa.organizerWallet, req.wallet), 404, 'Pendaftaran tidak ditemukan.');
    const p = await penerbit(req.wallet);
    wajib(p?.active && !p.kampus, 403, 'Hanya penyelenggara aktif yang bisa memutuskan pendaftaran.');
    if (status === 'Diterima') {
      // Bukti pemeriksaannya diambil dari smart contract, bukan dari pengakuan pengirim
      await Promise.all(
        pendaftaran.credentialIds.map(async (id) => {
          const [c, riwayat] = await Promise.all([dataAkademik(id), kontrak.getVerifications(id)]);
          const terakhir = [...riwayat].filter((v) => sama(v.verifier, req.wallet)).at(-1);
          wajib(Number(c.status) === 0, 400, `${id} sudah dicabut penerbitnya.`);
          wajib(Number(terakhir?.result) === STATUS_VALID, 400, `Periksa ${id} dulu sampai hasilnya VALID.`);
        })
      );
    }
    pendaftaran.status = status;
    simpan();
    res.json(pendaftaran);
  });

  // ---------- Dokumen terenkripsi ----------
  rute(
    'put',
    '/dokumen/:id',
    // Hak akses dicek sebelum isi file diterima
    (req, _res, next) => {
      dataAkademik(req.params.id)
        .then((c) => {
          wajib(sama(c.issuer, req.wallet), 403, 'Hanya penerbit data ini yang bisa mengunggah dokumennya.');
          req.hashResmi = c.documentHash;
          next();
        })
        .catch(next);
    },
    express.raw({ type: () => true, limit: BATAS_FILE }),
    (req, res) => {
      const isi = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const hash = `0x${createHash('sha256').update(isi).digest('hex')}`;
      wajib(hash === req.hashResmi, 400, 'File berbeda dari yang tercatat di blockchain.');
      const nama = teks(req.query.nama, 'Nama file', 200);
      penyimpanan.simpanDokumen(req.params.id, isi, nama);
      res.status(201).json({ id: req.params.id });
    }
  );

  rute('get', '/dokumen/:id', async (req, res) => {
    const { id } = req.params;
    const c = await dataAkademik(id);
    const pemilik = sama(c.student, req.wallet) || sama(c.issuer, req.wallet);
    const [izin, batas] = await Promise.all([
      kontrak.hasAccess(id, req.wallet),
      kontrak.getAccessExpiry(id, req.wallet),
    ]);
    // Batas waktu dicek juga dengan jam server, karena waktu blok bisa tertinggal saat sepi transaksi
    wajib(pemilik || (izin && Number(batas) * 1000 >= Date.now()), 403, 'Belum ada izin dari mahasiswa, atau izinnya sudah habis atau dicabut.');
    wajib(Object.hasOwn(db.dokumen, id), 404, 'Dokumen ini belum diunggah penerbitnya.');
    const isi = penyimpanan.bacaDokumen(id);
    res.attachment(db.dokumen[id].nama).type('application/octet-stream').send(isi);
  });

  api.use((_req, _res, next) => next(new Tolak(404, 'Alamat API tidak ditemukan.')));

  const app = express();
  app.disable('x-powered-by');
  app.use('/api', api);
  app.use('/api', (error, _req, res, _next) => {
    let status = error.status ?? 500;
    let pesan = error instanceof Tolak ? error.message : 'Permintaan tidak valid.';
    if (status === 413) pesan = 'Ukuran file maksimal 10 MB.';
    if (status >= 500) {
      console.error('[server]', error);
      status = 500;
      pesan = 'Server sedang bermasalah. Coba lagi.';
    }
    res.status(status).json({ pesan });
  });
  return app;
}
