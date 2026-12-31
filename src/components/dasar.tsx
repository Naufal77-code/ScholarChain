import { useEffect, type ReactNode } from 'react';
import type { ApplicationStatus, VerificationStatus } from '../types/scholarchain';
import { Tautan } from '../router';
import { TAUTAN, TEKS, TOMBOL_UTAMA } from './ui';

export function useJudul(judul: string) {
  useEffect(() => {
    document.title = judul === 'Beranda' ? 'ScholarChain: cek keaslian dokumen akademik' : `${judul} | ScholarChain`;
  }, [judul]);
}

interface HalamanProps {
  judul: string;
  deskripsi?: ReactNode;
  /** Alamat dan nama halaman di atasnya */
  kembali?: [ke: string, nama: string];
  aksi?: ReactNode;
  children: ReactNode;
}

/** Kerangka setiap halaman: judul, penjelasan, lalu isi. */
export function Halaman({ judul, deskripsi, kembali, aksi, children }: HalamanProps) {
  useJudul(judul);
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        {kembali && (
          <p className="text-[14px]">
            <Tautan ke={kembali[0]} className={`${TAUTAN} inline-flex items-center min-h-11 sm:min-h-0`}>
              Kembali ke {kembali[1]}
            </Tautan>
          </p>
        )}
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="flex flex-col gap-1.5 min-w-0 max-w-2xl">
            <h1 className="text-[28px] leading-9 font-bold break-words">{judul}</h1>
            {deskripsi && <p className={TEKS}>{deskripsi}</p>}
          </div>
          {aksi}
        </div>
      </header>
      {children}
    </div>
  );
}

/** Satu-satunya tempat warna kuning di dalam aplikasi: apa yang perlu dikerjakan sekarang. */
export function LangkahBerikut({ judul, isi, ke, tombol }: { judul: string; isi: string; ke?: string; tombol?: string }) {
  return (
    <section
      aria-label="Langkah berikutnya"
      className="bg-aksen rounded-lg p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4"
    >
      <div className="flex flex-col gap-1 max-w-xl">
        <h2 className="text-[20px] leading-7 font-bold">{judul}</h2>
        <p className="text-[15px] leading-6">{isi}</p>
      </div>
      {ke && (
        <Tautan ke={ke} className={TOMBOL_UTAMA}>
          {tombol}
        </Tautan>
      )}
    </section>
  );
}

export function Kosong({ children, aksi }: { children: ReactNode; aksi?: ReactNode }) {
  return (
    <div className="border border-dashed border-tepi rounded-lg px-5 py-8 flex flex-col items-start gap-3">
      <p className={TEKS}>{children}</p>
      {aksi}
    </div>
  );
}

/** Pasangan nama dan isi. Teks mono untuk ID, hash, dan wallet. */
export function Rincian({ isi }: { isi: [nama: string, nilai: ReactNode, mono?: boolean][] }) {
  return (
    <dl className="flex flex-col divide-y divide-garis/70">
      {isi.map(([nama, nilai, mono]) => (
        <div key={nama} className="py-2.5 first:pt-0 last:pb-0 grid sm:grid-cols-[11rem_1fr] gap-x-4 gap-y-0.5">
          <dt className="text-[14px] text-redup">{nama}</dt>
          <dd className={`min-w-0 ${mono ? 'font-mono text-[13px] leading-6 break-all' : 'text-[15px] break-words'}`}>
            {nilai}
          </dd>
        </div>
      ))}
    </dl>
  );
}

type Nada = 'baik' | 'buruk' | 'awas' | 'netral';
const NADA: Record<Nada, string> = {
  baik: 'bg-sukses-muda text-sukses',
  buruk: 'bg-bahaya-muda text-bahaya',
  awas: 'bg-awas-muda text-awas',
  netral: 'bg-navy-muda text-navy',
};

export function Status({ nada, children }: { nada: Nada; children: ReactNode }) {
  return (
    <span className={`inline-block rounded-md px-2.5 py-1 text-[13px] leading-5 font-semibold ${NADA[nada]}`}>
      {children}
    </span>
  );
}

export const StatusData = ({ status }: { status: 'Berlaku' | 'Dicabut' }) => (
  <Status nada={status === 'Berlaku' ? 'baik' : 'buruk'}>{status}</Status>
);

export function StatusPendaftaran({ status = 'Diproses' }: { status?: ApplicationStatus }) {
  const nada = { Diproses: 'netral', Diterima: 'baik', Ditolak: 'buruk' } as const;
  return <Status nada={nada[status]}>{status === 'Diproses' ? 'Sedang diproses' : status}</Status>;
}

export const HASIL: Record<VerificationStatus, { label: string; arti: string; nada: Nada }> = {
  VALID: { label: 'VALID', nada: 'baik', arti: 'File sama persis dengan yang diterbitkan, dan datanya masih berlaku.' },
  TIDAK_COCOK: {
    label: 'TIDAK COCOK',
    nada: 'awas',
    arti: 'File berbeda dari yang diterbitkan. Isinya mungkin diubah, atau filenya salah.',
  },
  DICABUT: { label: 'DICABUT', nada: 'buruk', arti: 'File asli, tetapi sudah dicabut oleh penerbitnya.' },
  TIDAK_DITEMUKAN: { label: 'TIDAK DITEMUKAN', nada: 'netral', arti: 'ID data tidak tercatat di blockchain.' },
};

export const StatusHasil = ({ hasil }: { hasil: VerificationStatus }) => (
  <Status nada={HASIL[hasil].nada}>{HASIL[hasil].label}</Status>
);

/** Ringkasan angka. Setiap angka menuju halaman yang menjelaskannya. */
export function Angka({ isi }: { isi: [nama: string, nilai: number, ke: string][] }) {
  return (
    <ul className="bg-kertas border border-garis rounded-lg grid grid-cols-2 lg:grid-cols-4 gap-px overflow-hidden">
      {isi.map(([nama, nilai, ke]) => (
        <li key={nama} className="outline outline-garis/70">
          <Tautan ke={ke} className="h-full p-5 flex flex-col gap-1 hover:bg-navy-muda -outline-offset-4!">
            <span className="font-judul text-[32px] leading-9 font-bold text-navy tabular-nums">{nilai}</span>
            <span className="text-[14px] text-redup">{nama}</span>
          </Tautan>
        </li>
      ))}
    </ul>
  );
}

/** Pilihan saringan daftar. */
export function Saring<T extends string>({
  nama,
  pilihan,
  aktif,
  onPilih,
}: {
  nama: string;
  pilihan: readonly T[];
  aktif: T;
  onPilih: (nilai: T) => void;
}) {
  return (
    <div role="group" aria-label={nama} className="flex flex-wrap gap-2">
      {pilihan.map((p) => (
        <button
          key={p}
          type="button"
          aria-pressed={p === aktif}
          onClick={() => onPilih(p)}
          className={`min-h-11 px-4 rounded-md border text-[14px] font-semibold ${
            p === aktif ? 'bg-navy border-navy text-white' : 'bg-kertas border-tepi text-redup hover:border-navy hover:text-navy'
          }`}
        >
          {p}
        </button>
      ))}
    </div>
  );
}

/** Daftar berbentuk baris yang isinya mudah dibandingkan dari atas ke bawah. */
export const Daftar = ({ children }: { children: ReactNode }) => (
  <ul className="bg-kertas border border-garis rounded-lg divide-y divide-garis overflow-hidden">{children}</ul>
);
