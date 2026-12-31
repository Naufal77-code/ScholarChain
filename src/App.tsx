import type { ReactNode } from 'react';
import { AppProvider, useApp } from './app/AppContext';
import { PERAN } from './app/menu';
import { Gerbang, TidakDitemukan } from './components/Gerbang';
import { KerangkaPeran, KerangkaPublik } from './components/Kerangka';
import { Pemberitahuan } from './components/Pemberitahuan';
import { HalamanDiterbitkan, RincianDiterbitkan } from './components/Terbitan';
import { DaftarPenerbit, JenisData, RincianPenerbit, RingkasanAdmin, TambahPenerbit } from './pages/admin/Admin';
import { DaftarMahasiswa, RincianMahasiswa, RingkasanKampus, TerbitkanKampus } from './pages/kampus/Kampus';
import {
  BeasiswaMahasiswa,
  DompetData,
  IzinAkses,
  PendaftaranSaya,
  ProfilMahasiswa,
  RincianBeasiswa,
  RincianDataMahasiswa,
  RingkasanMahasiswa,
} from './pages/mahasiswa/Mahasiswa';
import {
  BeasiswaPenyelenggara,
  BuatBeasiswa,
  DaftarPendaftar,
  PeriksaDokumen,
  RincianPendaftar,
  RingkasanPenyelenggara,
  TerbitkanSertifikat,
} from './pages/penyelenggara/Penyelenggara';
import { Beranda } from './pages/publik/Beranda';
import { CaraKerja } from './pages/publik/CaraKerja';
import { Masuk } from './pages/publik/Masuk';
import { RincianTransaksi, SemuaTransaksi } from './pages/publik/TransaksiPublik';
import { useLokasi } from './router';
import type { RoleId } from './types/scholarchain';

/** Halaman yang alamatnya berakhiran isi tertentu, misalnya /kampus/data/SC-2026-0891. */
type Rute = Record<string, (id: string) => ReactNode>;

const PUBLIK: Rute = {
  '': () => <Beranda />,
  'cara-kerja': () => <CaraKerja />,
  masuk: () => <Masuk />,
  transaksi: () => <SemuaTransaksi />,
  'transaksi/:': (id) => <RincianTransaksi hash={id} />,
};

const HALAMAN: Record<RoleId, Rute> = {
  mahasiswa: {
    '': () => <RingkasanMahasiswa />,
    profil: () => <ProfilMahasiswa />,
    data: () => <DompetData />,
    'data/:': (id) => <RincianDataMahasiswa key={id} id={id} />,
    izin: () => <IzinAkses />,
    beasiswa: () => <BeasiswaMahasiswa />,
    'beasiswa/:': (id) => <RincianBeasiswa key={id} id={id} />,
    pendaftaran: () => <PendaftaranSaya />,
  },
  kampus: {
    '': () => <RingkasanKampus />,
    mahasiswa: () => <DaftarMahasiswa />,
    'mahasiswa/:': (wallet) => <RincianMahasiswa key={wallet} wallet={wallet} />,
    terbitkan: () => <TerbitkanKampus />,
    data: () => <HalamanDiterbitkan dasar="/kampus" />,
    'data/:': (id) => <RincianDiterbitkan key={id} dasar="/kampus" id={id} />,
  },
  penyelenggara: {
    '': () => <RingkasanPenyelenggara />,
    beasiswa: () => <BeasiswaPenyelenggara />,
    'beasiswa/baru': () => <BuatBeasiswa />,
    pendaftar: () => <DaftarPendaftar />,
    'pendaftar/:': (id) => <RincianPendaftar key={id} id={id} />,
    periksa: () => <PeriksaDokumen />,
    terbitkan: () => <TerbitkanSertifikat />,
    data: () => <HalamanDiterbitkan dasar="/penyelenggara" />,
    'data/:': (id) => <RincianDiterbitkan key={id} dasar="/penyelenggara" id={id} />,
  },
  admin: {
    '': () => <RingkasanAdmin />,
    penerbit: () => <DaftarPenerbit />,
    'penerbit/baru': () => <TambahPenerbit />,
    'penerbit/:': (wallet) => <RincianPenerbit key={wallet} wallet={wallet} />,
    'jenis-data': () => <JenisData />,
  },
};

function cariHalaman(rute: Rute, bagian: string[]): ReactNode {
  const tepat = rute[bagian.join('/')];
  if (tepat) return tepat('');
  return bagian.length === 2 ? rute[`${bagian[0]}/:`]?.(bagian[1]) : undefined;
}

function Isi() {
  const { bagian } = useLokasi();
  const { saya } = useApp();
  const peran = PERAN.find((p) => p === bagian[0]);

  if (!peran) {
    return (
      <KerangkaPublik>
        {cariHalaman(PUBLIK, bagian) ?? (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
            <TidakDitemukan ke="/" nama="beranda" />
          </div>
        )}
      </KerangkaPublik>
    );
  }
  return (
    <KerangkaPeran peran={peran}>
      {/* key: isian formulir dikosongkan saat ganti akun */}
      <Gerbang key={saya} peran={peran}>
        {() => cariHalaman(HALAMAN[peran], bagian.slice(1)) ?? <TidakDitemukan ke={`/${peran}`} nama="ringkasan" />}
      </Gerbang>
    </KerangkaPeran>
  );
}

export default function App() {
  const { bagian } = useLokasi();
  return (
    <AppProvider perluServer={PERAN.some((p) => p === bagian[0])}>
      <Isi />
      <Pemberitahuan />
    </AppProvider>
  );
}
