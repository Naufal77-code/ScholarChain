import { useState } from 'react';
import { useApp } from '../../app/AppContext';
import { Halaman, Rincian, Saring, Status } from '../../components/dasar';
import { ChainMati, TidakDitemukan } from '../../components/Gerbang';
import { DaftarTransaksi, NAMA_FUNGSI, useBacaIsian } from '../../components/Transaksi';
import { BIDANG, INPUT, JUDUL_BAGIAN, KARTU, LABEL, TOMBOL_KEDUA } from '../../components/ui';
import { formatBlockNumber, formatWaktu } from '../../utils/crypto';

const KELOMPOK = {
  Semua: null,
  Penerbitan: ['issueCredential', 'revokeCredential'],
  Izin: ['grantAccess', 'revokeAccess'],
  Pemeriksaan: ['recordVerification'],
  'Penerbit dan identitas': ['addIssuer', 'setIssuerActive', 'addDataType', 'setDataTypeActive', 'verifyStudent', 'revokeStudentVerification', 'constructor', 'transferAdmin'],
} as const;
const PER_HALAMAN = 15;

export function SemuaTransaksi() {
  const { sc, deployment, chain, namaWallet } = useApp();
  const [kelompok, setKelompok] = useState<keyof typeof KELOMPOK>('Semua');
  const [cari, setCari] = useState('');
  const [batas, setBatas] = useState(PER_HALAMAN);

  const kata = cari.trim().toLowerCase();
  const fungsi: readonly string[] | null = KELOMPOK[kelompok];
  const daftar = sc.riwayat.filter(
    (t) =>
      (!fungsi || fungsi.includes(t.fungsi)) &&
      [t.hash, String(t.blok), t.dari, namaWallet(t.dari), ...Object.values(t.isian)].some((x) =>
        x.toLowerCase().includes(kata)
      )
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      <Halaman
        judul="Transaksi"
        deskripsi="Semua transaksi ke smart contract ScholarChain, dibaca langsung dari blockchain. Halaman ini terbuka untuk siapa saja."
      >
        {sc.gagal ? (
          <ChainMati />
        ) : (
          <>
            <section className={KARTU}>
              <Rincian
                isi={[
                  ['Alamat kontrak', deployment?.address ?? '...', true],
                  ['Jaringan', `Blockchain lokal (Ganache), Chain ID ${deployment?.chainId ?? '...'}`],
                  ['Blok terakhir', chain ? formatBlockNumber(chain.blockNumber) : '...', true],
                  ['Jumlah transaksi', chain ? sc.riwayat.length : '...', true],
                ]}
              />
            </section>
            <div className="flex flex-col gap-4">
              <label className={`${BIDANG} max-w-md`}>
                <span className={LABEL}>Cari ID data, nama penerbit, hash, atau nomor blok</span>
                <input type="search" value={cari} onChange={(e) => setCari(e.target.value)} className={INPUT} />
              </label>
              <Saring
                nama="Jenis transaksi"
                pilihan={Object.keys(KELOMPOK) as (keyof typeof KELOMPOK)[]}
                aktif={kelompok}
                onPilih={setKelompok}
              />
            </div>
            <DaftarTransaksi
              daftar={daftar.slice(0, batas)}
              kosong={chain ? 'Tidak ada transaksi yang cocok.' : 'Membaca transaksi dari blockchain...'}
            />
            {daftar.length > batas && (
              <button type="button" onClick={() => setBatas((b) => b + PER_HALAMAN)} className={`${TOMBOL_KEDUA} self-start`}>
                Tampilkan {Math.min(PER_HALAMAN, daftar.length - batas)} transaksi lagi
              </button>
            )}
          </>
        )}
      </Halaman>
    </div>
  );
}

const NAMA_ISIAN: Record<string, string> = {
  credentialId: 'ID data',
  studentWallet: 'Mahasiswa',
  viewerWallet: 'Diberikan kepada',
  dataTypeId: 'Jenis data',
  title: 'Judul',
  documentHash: 'Hash dokumen',
  candidateHash: 'Hash yang diperiksa',
  expiresAt: 'Batas waktu',
  note: 'Alasan',
  wallet: 'Wallet',
  name: 'Nama',
  category: 'Kategori',
  active: 'Status baru',
  campusOnly: 'Aturan penerbit',
  newAdmin: 'Admin baru',
};

export function RincianTransaksi({ hash }: { hash: string }) {
  const { sc, chain, deployment, namaWallet } = useApp();
  const baca = useBacaIsian();
  const t = sc.riwayat.find((x) => x.hash.toLowerCase() === hash.toLowerCase());

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      {sc.gagal ? (
        <ChainMati />
      ) : !chain ? (
        <p className={KARTU}>Membaca transaksi dari blockchain...</p>
      ) : !t ? (
        <TidakDitemukan ke="/transaksi" nama="semua transaksi" />
      ) : (
        <Halaman
          judul={NAMA_FUNGSI[t.fungsi] ?? t.fungsi}
          kembali={['/transaksi', 'semua transaksi']}
          deskripsi={`Tercatat di blok ${formatBlockNumber(t.blok)} pada ${formatWaktu(t.waktu)}.`}
        >
          <section className={KARTU}>
            <h2 className={JUDUL_BAGIAN}>Bukti transaksi</h2>
            <Rincian
              isi={[
                ['Status', <Status nada={t.berhasil ? 'baik' : 'buruk'}>{t.berhasil ? 'Berhasil' : 'Gagal'}</Status>],
                ['Hash transaksi', t.hash, true],
                ['Nomor blok', t.blok, true],
                ['Hash blok', t.hashBlok, true],
                ['Pengirim', `${namaWallet(t.dari)} (${t.dari})`, true],
                ['Kontrak', deployment?.address, true],
                ['Gas terpakai', formatBlockNumber(t.gas), true],
                ['Fungsi', t.fungsi, true],
                ['Event', t.event.join(', ') || '-', true],
              ]}
            />
          </section>
          {Object.keys(t.isian).length > 0 && (
            <section className={KARTU}>
              <h2 className={JUDUL_BAGIAN}>Isi yang dicatat</h2>
              <Rincian
                isi={Object.entries(t.isian).map(([nama, nilai]) => {
                  const arti = baca(nama, nilai);
                  const panjang = nilai.startsWith('0x');
                  return [
                    NAMA_ISIAN[nama] ?? nama,
                    panjang ? (nama.endsWith('Hash') || arti.includes('...') ? nilai : `${arti} (${nilai})`) : arti || '-',
                    panjang,
                  ];
                })}
              />
            </section>
          )}
        </Halaman>
      )}
    </div>
  );
}
