import { useApp } from '../app/AppContext';
import { samaWallet } from '../chain/scholarChain';
import { Tautan } from '../router';
import type { StatusTransaksi, Transaksi } from '../types/scholarchain';
import { formatBlockNumber, formatTanggal, formatWaktu, shortenHash } from '../utils/crypto';
import { Kosong } from './dasar';
import { TAUTAN } from './ui';

export const NAMA_FUNGSI: Record<string, string> = {
  constructor: 'Kontrak dipasang',
  transferAdmin: 'Admin diganti',
  addIssuer: 'Penerbit didaftarkan',
  setIssuerActive: 'Status penerbit diubah',
  addDataType: 'Jenis data ditambahkan',
  setDataTypeActive: 'Status jenis data diubah',
  verifyStudent: 'Mahasiswa diverifikasi',
  revokeStudentVerification: 'Verifikasi mahasiswa dibatalkan',
  issueCredential: 'Data diterbitkan',
  revokeCredential: 'Data dicabut',
  grantAccess: 'Izin akses diberikan',
  revokeAccess: 'Izin akses dicabut',
  recordVerification: 'Dokumen diperiksa',
};

/** Mengubah isian fungsi menjadi tulisan yang bisa dibaca. */
export function useBacaIsian() {
  const { namaWallet, dataTypes } = useApp();
  return (nama: string, nilai: string): string => {
    if (/^0x[0-9a-fA-F]{40}$/.test(nilai)) return namaWallet(nilai);
    if (nama === 'dataTypeId') return dataTypes.find((d) => d.id === nilai)?.name ?? shortenHash(nilai);
    if (nama === 'expiresAt') return `sampai ${formatTanggal(Number(nilai))}`;
    if (nama === 'category') return nilai === '0' ? 'Kampus' : 'Penyelenggara';
    if (nama === 'active') return nilai === 'true' ? 'aktif' : 'nonaktif';
    if (nama === 'campusOnly') return nilai === 'true' ? 'khusus kampus' : 'semua penerbit';
    if (nilai.startsWith('0x')) return shortenHash(nilai);
    return nilai;
  };
}

const TIDAK_DIRINGKAS = ['documentHash', 'candidateHash'];

export function DaftarTransaksi({ daftar, kosong }: { daftar: Transaksi[]; kosong: string }) {
  const { namaWallet } = useApp();
  const baca = useBacaIsian();
  if (daftar.length === 0) return <Kosong>{kosong}</Kosong>;
  return (
    <ul className="bg-kertas border border-garis rounded-lg divide-y divide-garis overflow-hidden">
      {daftar.map((t) => (
        <li key={t.hash}>
          <Tautan
            ke={`/transaksi/${t.hash}`}
            className="px-5 py-3.5 grid sm:grid-cols-[7rem_1fr_auto] gap-x-5 gap-y-0.5 items-baseline hover:bg-navy-muda -outline-offset-4!"
          >
            <span className="font-mono text-[13px] text-redup">Blok {formatBlockNumber(t.blok)}</span>
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold">{NAMA_FUNGSI[t.fungsi] ?? t.fungsi}</span>
              <span className="block text-[14px] text-redup break-words">
                {[
                  `oleh ${namaWallet(t.dari)}`,
                  ...Object.entries(t.isian)
                    .filter(([n]) => !TIDAK_DIRINGKAS.includes(n))
                    .map(([n, v]) => baca(n, v)),
                ].join(', ')}
              </span>
            </span>
            <span className="text-[13px] text-redup sm:text-right">
              {formatWaktu(t.waktu)}
              <span className="block font-mono">{shortenHash(t.hash)}</span>
            </span>
          </Tautan>
        </li>
      ))}
    </ul>
  );
}

/** Transaksi yang menyangkut satu data akademik. */
export function RiwayatData({ id }: { id: string }) {
  const { sc } = useApp();
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-[20px] leading-7 font-semibold">Jejak di blockchain</h2>
      <DaftarTransaksi
        daftar={sc.riwayat.filter((t) => t.isian.credentialId === id)}
        kosong="Belum ada transaksi untuk data ini."
      />
    </section>
  );
}

export const useTransaksiSaya = () => {
  const { sc, saya } = useApp();
  return sc.riwayat.filter((t) => samaWallet(t.dari, saya));
};

const TAHAP = ['persetujuan', 'menunggu', 'tercatat'] as const;

function namaTahap(tahap: (typeof TAHAP)[number], mode: StatusTransaksi['mode']) {
  if (tahap === 'persetujuan') return mode === 'metamask' ? 'Setujui di MetaMask' : 'Ditandatangani akun uji';
  return tahap === 'menunggu' ? 'Dikirim ke jaringan' : 'Tercatat di blok';
}

/** Menampilkan perjalanan transaksi yang sedang dikirim sampai masuk blok. */
export function PanelTransaksi({ status, onTutup }: { status: StatusTransaksi; onTutup: () => void }) {
  const posisi = TAHAP.indexOf(status.tahap);
  return (
    <section
      aria-label="Status transaksi"
      className="bg-kertas border border-navy rounded-lg shadow-lg p-4 flex flex-col gap-3"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[16px] leading-6 font-semibold">{NAMA_FUNGSI[status.fungsi] ?? status.fungsi}</h2>
        {status.tahap === 'tercatat' && (
          <button type="button" onClick={onTutup} className={`${TAUTAN} text-[14px] min-h-11 -my-2.5 px-2`}>
            Tutup
          </button>
        )}
      </div>
      <ol className="flex flex-col gap-1.5 text-[14px]">
        {TAHAP.map((t, i) => {
          const selesai = i < posisi || status.tahap === 'tercatat';
          return (
            <li key={t} className="flex items-baseline justify-between gap-3">
              <span className={selesai || i === posisi ? '' : 'text-redup'}>
                {namaTahap(t, status.mode)}
                {t === 'tercatat' && status.tahap === 'tercatat' && ` ${formatBlockNumber(status.blok)}`}
              </span>
              <span className={`text-[13px] font-semibold ${selesai ? 'text-sukses' : 'text-redup'}`}>
                {selesai ? 'Selesai' : i === posisi ? 'Berjalan...' : 'Menunggu'}
              </span>
            </li>
          );
        })}
      </ol>
      {status.tahap === 'tercatat' && (
        <p className="text-[14px]">
          <Tautan ke={`/transaksi/${status.hash}`} className={TAUTAN}>
            Lihat bukti transaksi
          </Tautan>
          <span className="block font-mono text-[13px] text-redup">{shortenHash(status.hash, 12, 8)}</span>
        </p>
      )}
    </section>
  );
}
