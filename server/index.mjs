// Merakit API dengan penyimpanan dan smart contract yang sedang berjalan.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ethers } from 'ethers';
import { buatApi } from './api.mjs';
import { buatDataAwal, DOKUMEN_CONTOH } from './dataAwal.mjs';
import { bukaPenyimpanan, muatKunci } from './penyimpanan.mjs';

const CONTOH = fileURLToPath(new URL('../public/contoh/', import.meta.url));

export function siapkanServer({ folder, deployment, abi, provider }) {
  // Dipisah per pemasangan kontrak supaya data lama tidak tercampur
  const tujuan = join(folder, deployment.id);
  const baru = !existsSync(join(tujuan, 'db.json'));
  const penyimpanan = bukaPenyimpanan(tujuan, muatKunci(folder), buatDataAwal(deployment.akunUji));
  if (baru) {
    for (const [id, file] of Object.entries(DOKUMEN_CONTOH)) {
      penyimpanan.simpanDokumen(id, readFileSync(join(CONTOH, file)), file);
    }
  }
  const kontrak = new ethers.Contract(deployment.address, abi, provider);
  return buatApi({ kontrak, penyimpanan });
}
