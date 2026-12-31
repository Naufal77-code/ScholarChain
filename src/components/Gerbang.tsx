import type { ReactNode } from 'react';
import { useApp } from '../app/AppContext';
import { ROLE_LABEL } from '../data/initialState';
import { navigasi, Tautan } from '../router';
import type { RoleId } from '../types/scholarchain';
import { useJudul } from './dasar';
import { JUDUL_BAGIAN, KARTU, TEKS, TOMBOL_KEDUA, TOMBOL_UTAMA } from './ui';

function Pesan({ judul, children }: { judul: string; children: ReactNode }) {
  useJudul(judul);
  return (
    <section className={`${KARTU} items-start max-w-xl`}>
      <h1 className={JUDUL_BAGIAN}>{judul}</h1>
      {children}
    </section>
  );
}

export function ChainMati() {
  useJudul('Blockchain belum berjalan');
  const { sc } = useApp();
  return (
    <section className={`${KARTU} items-start max-w-xl`}>
      <h2 className={JUDUL_BAGIAN}>Blockchain lokal belum berjalan</h2>
      <p className={TEKS}>
        Jalankan <code className="font-mono text-tinta">npm start</code> di folder project, lalu coba lagi.
      </p>
      <button type="button" onClick={() => void sc.mulai().then(sc.muatUlang)} className={TOMBOL_UTAMA}>
        Coba hubungkan lagi
      </button>
    </section>
  );
}

export function TidakDitemukan({ ke, nama }: { ke: string; nama: string }) {
  return (
    <Pesan judul="Halaman tidak ditemukan">
      <p className={TEKS}>Alamatnya salah, atau datanya bukan milik akun ini.</p>
      <Tautan ke={ke} className={TOMBOL_UTAMA}>
        Buka {nama}
      </Tautan>
    </Pesan>
  );
}

/** Memastikan blockchain, wallet, peran, dan data server sudah siap sebelum halaman peran dibuka. */
export function Gerbang({ peran, children }: { peran: RoleId; children: () => ReactNode }) {
  const { sc, chain, deployment, koneksi, role, issuer, server } = useApp();

  if (sc.gagal) return <ChainMati />;
  if (!deployment || !chain) return <Pesan judul="Memuat data">Membaca smart contract...</Pesan>;
  if (!koneksi || !role) {
    return (
      <Pesan judul="Masuk dulu">
        <p className={TEKS}>Halaman ini hanya untuk {ROLE_LABEL[peran]}.</p>
        <Tautan ke="/masuk" className={TOMBOL_UTAMA}>
          Pilih akun
        </Tautan>
      </Pesan>
    );
  }
  if (role !== peran) {
    const akun = deployment.akunUji.find((a) => a.peran === peran);
    return (
      <Pesan judul={`Halaman ini untuk ${ROLE_LABEL[peran]}`}>
        <p className={TEKS}>
          Akun Anda sekarang {ROLE_LABEL[role]}.{' '}
          {koneksi.mode === 'metamask' && `Ganti akun di MetaMask untuk membuka halaman ${ROLE_LABEL[peran]}.`}
        </p>
        <div className="flex flex-wrap gap-3">
          {koneksi.mode === 'uji' && akun && (
            <button type="button" onClick={() => sc.pakaiAkunUji(akun.address)} className={TOMBOL_UTAMA}>
              Ganti ke {akun.nama}
            </button>
          )}
          <button type="button" onClick={() => navigasi(`/${role}`)} className={TOMBOL_KEDUA}>
            Buka halaman {ROLE_LABEL[role]}
          </button>
        </div>
      </Pesan>
    );
  }
  if (role === 'admin') return children();
  if (server.gagal) {
    return (
      <Pesan judul="Belum masuk ke server data">
        <p className={TEKS}>{server.gagal}</p>
        <button type="button" onClick={() => void server.muat()} className={TOMBOL_UTAMA}>
          Coba masuk lagi
        </button>
      </Pesan>
    );
  }
  if (!server.isi) {
    return (
      <Pesan judul="Memuat data">
        <p className={TEKS}>
          {koneksi.mode === 'metamask'
            ? 'Setujui tanda tangan di MetaMask untuk masuk. Tidak ada biaya.'
            : 'Mengambil data akun dari server...'}
        </p>
      </Pesan>
    );
  }
  if (issuer && !issuer.active) {
    return (
      <Pesan judul="Akun sedang dinonaktifkan">
        <p className={TEKS}>{issuer.name} tidak bisa menerbitkan atau memeriksa data sampai Admin mengaktifkannya lagi.</p>
      </Pesan>
    );
  }
  return children();
}
