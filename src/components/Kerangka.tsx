import { useState, type ReactNode } from 'react';
import { useApp } from '../app/AppContext';
import { MENU } from '../app/menu';
import { peranDari } from '../chain/useScholarChain';
import { ROLE_LABEL } from '../data/initialState';
import { navigasi, Tautan, useLokasi } from '../router';
import type { RoleId } from '../types/scholarchain';
import { formatBlockNumber, shortenHash } from '../utils/crypto';
import { TAUTAN, TOMBOL_KEDUA, TOMBOL_UTAMA } from './ui';

const MENU_PUBLIK: [string, string][] = [
  ['/', 'Beranda'],
  ['/cara-kerja', 'Cara kerja'],
  ['/transaksi', 'Transaksi'],
];

function Merek() {
  return (
    <Tautan ke="/" className="font-judul text-[20px] font-bold text-navy min-h-11 inline-flex items-center">
      ScholarChain
    </Tautan>
  );
}

const gayaMenu = (aktif: boolean) =>
  `min-h-11 px-3 inline-flex items-center rounded-md text-[15px] ${
    aktif ? 'bg-navy-muda text-navy font-semibold' : 'text-redup hover:bg-navy-muda hover:text-navy'
  }`;

function AkunAktif() {
  const { sc, deployment, chain, koneksi, role } = useApp();
  if (!koneksi || !role || !chain) return null;
  return (
    <div className="flex items-center gap-2 min-w-0">
      {koneksi.mode === 'uji' ? (
        <select
          aria-label="Akun uji yang dipakai"
          value={koneksi.address}
          onChange={(e) => {
            sc.pakaiAkunUji(e.target.value);
            navigasi(`/${peranDari(chain, e.target.value)}`);
          }}
          className="min-h-11 min-w-0 w-full max-w-80 rounded-md border border-tepi bg-kertas px-2 text-[14px] font-semibold hover:border-navy"
        >
          {deployment?.akunUji.map((a) => (
            <option key={a.address} value={a.address}>
              {a.nama === ROLE_LABEL[a.peran] ? a.nama : `${a.nama} (${ROLE_LABEL[a.peran]})`}
            </option>
          ))}
        </select>
      ) : (
        <span title={koneksi.address} className="text-[14px] leading-5 text-right">
          <span className="font-semibold">{ROLE_LABEL[role]}</span>
          <span className="block font-mono text-[13px] text-redup">{shortenHash(koneksi.address)}</span>
        </span>
      )}
      <button
        type="button"
        onClick={() => {
          sc.putuskan();
          navigasi('/');
        }}
        className="min-h-11 px-3 rounded-md text-[14px] font-semibold text-navy hover:bg-navy-muda"
      >
        Keluar
      </button>
    </div>
  );
}

/** Kepala dan kaki untuk beranda, cara kerja, transaksi, dan halaman masuk. */
export function KerangkaPublik({ children }: { children: ReactNode }) {
  const { role } = useApp();
  const { path } = useLokasi();
  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-kertas border-b border-garis">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <Merek />
          <nav aria-label="Menu utama" className="order-3 sm:order-none w-full sm:w-auto flex gap-1 -mx-3 sm:mx-0">
            {MENU_PUBLIK.map(([ke, nama]) => {
              const aktif = ke === '/' ? path === '/' : path.startsWith(ke);
              return (
                <Tautan key={ke} ke={ke} aria-current={aktif ? 'page' : undefined} className={gayaMenu(aktif)}>
                  {nama}
                </Tautan>
              );
            })}
          </nav>
          <Tautan ke={role ? `/${role}` : '/masuk'} className={TOMBOL_UTAMA}>
            {role ? 'Halaman saya' : 'Masuk'}
          </Tautan>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="bg-kertas border-t border-garis">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row justify-between gap-2 text-[14px] text-redup">
          <p>Tugas besar mata kuliah Blockchain, Kelompok 5.</p>
          <p>Berjalan di blockchain lokal. Semua orang dan dokumen di sini adalah contoh.</p>
        </div>
      </footer>
    </div>
  );
}

/** Kerangka halaman setiap peran: menu di kiri, isi di kanan. */
export function KerangkaPeran({ peran, children }: { peran: RoleId; children: ReactNode }) {
  const { sc, chain, deployment, server, offchain, students, beasiswaSaya } = useApp();
  const { path } = useLokasi();
  const [terbuka, setTerbuka] = useState(false);

  // Jumlah pekerjaan yang menunggu, ditulis di samping nama menunya
  const menunggu: Record<string, number> = {
    '/kampus/mahasiswa': students.filter((s) => !s.verified).length,
    '/penyelenggara/pendaftar': offchain.applications.filter(
      (a) => (a.status ?? 'Diproses') === 'Diproses' && beasiswaSaya.some((b) => b.id === a.scholarshipId)
    ).length,
  };

  const menu = (
    <nav aria-label={`Menu ${ROLE_LABEL[peran]}`}>
      <ul className="flex flex-col gap-1">
        {MENU[peran].map(([ke, nama]) => {
          const aktif = path === ke || (ke !== `/${peran}` && path.startsWith(`${ke}/`));
          return (
            <li key={ke}>
              <Tautan
                ke={ke}
                onClick={() => setTerbuka(false)}
                aria-current={aktif ? 'page' : undefined}
                className={`${gayaMenu(aktif)} w-full justify-between gap-3`}
              >
                {nama}
                {menunggu[ke] > 0 && (
                  <span className="text-[13px] font-semibold text-navy">{menunggu[ke]} menunggu</span>
                )}
              </Tautan>
            </li>
          );
        })}
      </ul>
    </nav>
  );

  const jaringan = (
    <div className="flex flex-col gap-2 text-[14px] border-t border-garis pt-4">
      <p>
        <span className="font-semibold">Blockchain lokal</span>{' '}
        <span className={sc.gagal ? 'text-bahaya font-semibold' : 'text-sukses font-semibold'}>
          {sc.gagal ? 'terputus' : 'terhubung'}
        </span>
        <span className="block font-mono text-[13px] text-redup">
          Chain ID {deployment?.chainId ?? '-'}, blok {chain ? formatBlockNumber(chain.blockNumber) : '-'}
        </span>
      </p>
      <Tautan ke="/transaksi" className={`${TAUTAN} min-h-11 inline-flex items-center`}>
        Lihat semua transaksi
      </Tautan>
      <button
        type="button"
        onClick={() => void Promise.all([sc.muatUlang(), server.muat()])}
        className={TOMBOL_KEDUA}
      >
        Muat ulang data
      </button>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 bg-kertas border-b border-garis px-4 sm:px-6 py-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-expanded={terbuka}
            aria-controls="menu-ponsel"
            onClick={() => setTerbuka((b) => !b)}
            onKeyDown={(e) => e.key === 'Escape' && setTerbuka(false)}
            className="lg:hidden min-h-11 px-3 rounded-md border border-tepi text-[14px] font-semibold hover:border-navy"
          >
            Menu
          </button>
          <span className="hidden sm:block">
            <Merek />
          </span>
        </div>
        <AkunAktif />
      </header>
      {terbuka && (
        <div
          id="menu-ponsel"
          onKeyDown={(e) => e.key === 'Escape' && setTerbuka(false)}
          className="lg:hidden bg-kertas border-b border-garis p-4 flex flex-col gap-4"
        >
          {menu}
          {jaringan}
        </div>
      )}
      <div className="flex-1 flex">
        <aside className="hidden lg:flex w-64 shrink-0 bg-kertas border-r border-garis p-4 flex-col justify-between gap-6 sticky top-[61px] h-[calc(100vh-61px)] overflow-y-auto">
          <div className="flex flex-col gap-2">
            <p className="px-3 text-[14px] text-redup">Halaman {ROLE_LABEL[peran]}</p>
            {menu}
          </div>
          {jaringan}
        </aside>
        <main className="flex-1 min-w-0 px-4 sm:px-8 py-6 sm:py-8">
          <div className="max-w-5xl mx-auto">
            {server.terputus && server.isi && (
              <p role="alert" className="mb-4 text-[14px] font-semibold text-bahaya">
                Server data terputus. Klik Muat ulang data untuk mencoba lagi.
              </p>
            )}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
