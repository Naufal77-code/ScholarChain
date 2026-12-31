import { useEffect, useState } from 'react';
import { useApp } from '../../app/AppContext';
import { SidikJari } from '../../components/SidikJari';
import { HASIL } from '../../components/dasar';
import type { VerificationStatus } from '../../types/scholarchain';
import { sha256HexFromFile, shortenHash } from '../../utils/crypto';

const ID_CONTOH = 'SC-2026-0875';
const CONTOH = [
  { nama: 'Transkrip asli', ipk: '2,90', file: 'transkrip-rafi-asli.pdf' },
  { nama: 'Transkrip yang diubah', ipk: '3,90', file: 'transkrip-rafi-diubah.pdf' },
];

/** Dua PDF contoh dihitung hash-nya di browser, lalu ditanyakan ke smart contract. */
export function UjiDokumen() {
  const { sc } = useApp();
  const { client, chain, gagal } = sc;
  const [hash, setHash] = useState<string[]>([]);
  const [hasil, setHasil] = useState<VerificationStatus[]>([]);

  useEffect(() => {
    let batal = false;
    Promise.all(
      CONTOH.map(async ({ file }) => {
        const respons = await fetch(`/contoh/${file}`);
        return sha256HexFromFile(new File([await respons.arrayBuffer()], file));
      })
    ).then((h) => !batal && setHash(h), () => undefined);
    return () => {
      batal = true;
    };
  }, []);

  // Ditanyakan ulang setiap blok baru, karena datanya bisa saja dicabut
  const blok = chain?.blockNumber;
  useEffect(() => {
    if (!client || blok === undefined || hash.length === 0) return;
    let batal = false;
    Promise.all(hash.map((h) => client.cekHash(ID_CONTOH, h))).then(
      (h) => !batal && setHasil(h),
      () => undefined
    );
    return () => {
      batal = true;
    };
  }, [client, blok, hash]);

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {CONTOH.map((c, i) => (
          <figure key={c.file} className="bg-kertas text-tinta rounded-lg p-3 sm:p-5 flex flex-col gap-3 min-w-0">
            <figcaption className="text-[14px] sm:text-[15px] font-semibold">{c.nama}</figcaption>
            <p className="border-y border-garis py-2 text-[14px] leading-5 text-redup">
              Rafi Pratama
              <span className="block">
                IPK <strong className="font-judul text-[24px] leading-8 text-tinta">{c.ipk}</strong>
              </span>
            </p>
            {hash[i] ? (
              <SidikJari hash={hash[i]} className="w-full" />
            ) : (
              <div className="aspect-square bg-navy-muda" />
            )}
            <p className="font-mono text-[12px] sm:text-[13px] text-redup break-all">
              {hash[i] ? shortenHash(hash[i], 10, 6) : 'Menghitung...'}
            </p>
            <p
              className={`rounded-md px-2 py-2 text-center text-[14px] sm:text-[16px] font-bold ${
                !hasil[i] ? 'bg-navy-muda text-navy' : hasil[i] === 'VALID' ? 'bg-sukses-muda text-sukses' : 'bg-awas-muda text-awas'
              }`}
            >
              {hasil[i] ? HASIL[hasil[i]].label : gagal ? 'Blockchain mati' : 'Bertanya...'}
            </p>
          </figure>
        ))}
      </div>
      <p className="text-[14px] leading-5 text-white/90">
        Bukan gambar. Kedua PDF dihitung di browser Anda, lalu dicocokkan ke data {ID_CONTOH} di smart contract.
      </p>
    </div>
  );
}
