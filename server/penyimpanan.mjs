// Penyimpanan data di luar blockchain: satu file JSON dan dokumen terenkripsi AES-256-GCM.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const tulisAman = (file, isi) => {
  writeFileSync(`${file}.tmp`, isi);
  renameSync(`${file}.tmp`, file);
};

/** Kunci enkripsi dibuat sekali. Tanpa file ini, dokumen tidak bisa dibuka lagi. */
export function muatKunci(folder) {
  mkdirSync(folder, { recursive: true });
  const file = join(folder, 'kunci.key');
  if (!existsSync(file)) writeFileSync(file, randomBytes(32).toString('hex'), { mode: 0o600 });
  const kunci = Buffer.from(readFileSync(file, 'utf8').trim(), 'hex');
  if (kunci.length !== 32) throw new Error(`Kunci enkripsi rusak: ${file}`);
  return kunci;
}

export function bukaPenyimpanan(folder, kunci, dataAwal) {
  const folderDokumen = join(folder, 'dokumen');
  mkdirSync(folderDokumen, { recursive: true });
  const fileDb = join(folder, 'db.json');
  const db = existsSync(fileDb)
    ? JSON.parse(readFileSync(fileDb, 'utf8'))
    : { ...dataAwal, dokumen: {} };
  const simpan = () => tulisAman(fileDb, JSON.stringify(db, null, 2));

  // Nama file memakai hash dari ID supaya ID apa pun aman dijadikan nama file
  const fileDokumen = (id) =>
    join(folderDokumen, `${createHash('sha256').update(id).digest('hex')}.enc`);

  return {
    db,
    simpan,
    simpanDokumen(id, isi, nama) {
      const iv = randomBytes(12);
      const sandi = createCipheriv('aes-256-gcm', kunci, iv).setAAD(Buffer.from(id));
      const terenkripsi = Buffer.concat([sandi.update(isi), sandi.final()]);
      tulisAman(fileDokumen(id), Buffer.concat([iv, sandi.getAuthTag(), terenkripsi]));
      db.dokumen[id] = { nama };
      simpan();
    },
    bacaDokumen(id) {
      const data = readFileSync(fileDokumen(id));
      const sandi = createDecipheriv('aes-256-gcm', kunci, data.subarray(0, 12), { authTagLength: 16 })
        .setAAD(Buffer.from(id))
        .setAuthTag(data.subarray(12, 28));
      return Buffer.concat([sandi.update(data.subarray(28)), sandi.final()]);
    },
  };
}
