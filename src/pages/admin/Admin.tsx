import { useState, type FormEvent } from 'react';
import { useApp } from '../../app/AppContext';
import { samaWallet } from '../../chain/scholarChain';
import { Angka, Daftar, Halaman, LangkahBerikut, Rincian, Saring, Status } from '../../components/dasar';
import { TidakDitemukan } from '../../components/Gerbang';
import { DaftarTransaksi, useTransaksiSaya } from '../../components/Transaksi';
import { BIDANG, INPUT, JUDUL_BAGIAN, KARTU, LABEL, TEKS, TOMBOL_BAHAYA, TOMBOL_KEDUA, TOMBOL_UTAMA } from '../../components/ui';
import { siapkanPindah, Tautan } from '../../router';
import type { IssuerCategory } from '../../types/scholarchain';
import { formatTanggal, shortenHash } from '../../utils/crypto';

const StatusAktif = ({ aktif }: { aktif: boolean }) => (
  <Status nada={aktif ? 'baik' : 'buruk'}>{aktif ? 'Aktif' : 'Nonaktif'}</Status>
);

export function RingkasanAdmin() {
  const { chain, dataTypes, credentials } = useApp();
  const transaksi = useTransaksiSaya();
  const issuers = chain?.issuers ?? [];
  const kampus = issuers.filter((i) => i.category === 'Kampus');
  return (
    <Halaman judul="Admin" deskripsi="Menentukan siapa yang boleh menerbitkan, dan data apa saja yang diakui.">
      {kampus.length === 0 ? (
        <LangkahBerikut judul="Daftarkan kampus pertama" isi="Mahasiswa baru bisa diverifikasi setelah ada kampus." ke="/admin/penerbit/baru" tombol="Tambah penerbit" />
      ) : dataTypes.length === 0 ? (
        <LangkahBerikut judul="Tambahkan jenis data" isi="Kampus belum bisa menerbitkan apa pun tanpa jenis data." ke="/admin/jenis-data" tombol="Tambah jenis data" />
      ) : (
        <LangkahBerikut judul="Jaringan siap dipakai" isi="Tambahkan penerbit jika ada kampus atau penyelenggara baru yang bergabung." ke="/admin/penerbit/baru" tombol="Tambah penerbit" />
      )}
      <Angka
        isi={[
          ['Kampus', kampus.length, '/admin/penerbit'],
          ['Penyelenggara', issuers.length - kampus.length, '/admin/penerbit'],
          ['Jenis data', dataTypes.length, '/admin/jenis-data'],
          ['Data di jaringan', credentials.length, '/transaksi'],
        ]}
      />
      <section className="flex flex-col gap-3">
        <h2 className={JUDUL_BAGIAN}>Transaksi admin</h2>
        <DaftarTransaksi daftar={transaksi.slice(0, 5)} kosong="Belum ada transaksi." />
      </section>
    </Halaman>
  );
}

export function DaftarPenerbit() {
  const { chain, credentials } = useApp();
  const [saring, setSaring] = useState<'Semua' | IssuerCategory>('Semua');
  const daftar = (chain?.issuers ?? []).filter((i) => saring === 'Semua' || i.category === saring);
  return (
    <Halaman
      judul="Penerbit"
      deskripsi="Kampus dan penyelenggara yang diakui smart contract."
      aksi={
        <Tautan ke="/admin/penerbit/baru" className={TOMBOL_UTAMA}>
          Tambah penerbit
        </Tautan>
      }
    >
      <Saring nama="Kategori penerbit" pilihan={['Semua', 'Kampus', 'Penyelenggara'] as const} aktif={saring} onPilih={setSaring} />
      <Daftar>
        {daftar.map((i) => (
          <li key={i.wallet}>
            <Tautan ke={`/admin/penerbit/${i.wallet}`} className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-navy-muda -outline-offset-4!">
              <span className="min-w-0">
                <span className="block text-[16px] font-semibold">{i.name}</span>
                <span className="block text-[14px] text-redup">
                  {i.category}, {credentials.filter((c) => samaWallet(c.issuerWallet, i.wallet)).length} data diterbitkan
                </span>
                <span className="block font-mono text-[13px] text-redup">{shortenHash(i.wallet)}</span>
              </span>
              <StatusAktif aktif={i.active} />
            </Tautan>
          </li>
        ))}
        {daftar.length === 0 && <li className={`p-5 ${TEKS}`}>Belum ada penerbit.</li>}
      </Daftar>
    </Halaman>
  );
}

export function TambahPenerbit() {
  const { sibuk, tambahPenerbit, notify } = useApp();
  const [nama, setNama] = useState('');
  const [wallet, setWallet] = useState('');
  const [kategori, setKategori] = useState<IssuerCategory>('Kampus');

  const kirim = async (e: FormEvent) => {
    e.preventDefault();
    const pindah = siapkanPindah();
    if (!(await tambahPenerbit(nama.trim(), wallet.trim(), kategori))) return;
    notify(`${nama.trim()} terdaftar sebagai penerbit resmi.`, 'success');
    pindah(`/admin/penerbit/${wallet.trim()}`);
  };

  return (
    <Halaman judul="Tambah penerbit" kembali={['/admin/penerbit', 'penerbit']} deskripsi="Pastikan alamat wallet benar. Nama dan kategori tidak bisa diubah setelah tercatat.">
      <form onSubmit={kirim} className={`${KARTU} max-w-xl`}>
        <label className={BIDANG}>
          <span className={LABEL}>Nama kampus atau penyelenggara</span>
          <input type="text" required pattern=".*\S.*" maxLength={100} value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Contoh: Universitas Gadjah Mada" className={INPUT} />
        </label>
        <label className={BIDANG}>
          <span className={LABEL}>Alamat wallet</span>
          <input
            type="text"
            required
            pattern="\s*0x[0-9a-fA-F]{40}\s*"
            title="Diawali 0x, lalu 40 angka atau huruf a sampai f"
            value={wallet}
            onChange={(e) => setWallet(e.target.value)}
            placeholder="0x..."
            spellCheck={false}
            className={`${INPUT} font-mono text-[14px]!`}
          />
          <span className="text-[14px] text-redup">Diawali 0x, lalu 40 angka atau huruf a sampai f.</span>
        </label>
        <label className={BIDANG}>
          <span className={LABEL}>Kategori</span>
          <select value={kategori} onChange={(e) => setKategori(e.target.value as IssuerCategory)} className={INPUT}>
            <option value="Kampus">Kampus</option>
            <option value="Penyelenggara">Penyelenggara</option>
          </select>
          <span className="text-[14px] text-redup">
            {kategori === 'Kampus'
              ? 'Bisa memverifikasi mahasiswa dan menerbitkan semua jenis data.'
              : 'Bisa membuka beasiswa, memeriksa dokumen, dan menerbitkan data yang tidak khusus kampus.'}
          </span>
        </label>
        <button type="submit" disabled={sibuk} className={TOMBOL_UTAMA}>
          {sibuk ? 'Mengirim transaksi...' : 'Daftarkan di blockchain'}
        </button>
      </form>
    </Halaman>
  );
}

export function RincianPenerbit({ wallet }: { wallet: string }) {
  const { sc, chain, credentials, sibuk, aturPenerbit } = useApp();
  const i = chain?.issuers.find((x) => samaWallet(x.wallet, wallet));
  if (!i) return <TidakDitemukan ke="/admin/penerbit" nama="daftar penerbit" />;
  const data = credentials.filter((c) => samaWallet(c.issuerWallet, i.wallet));
  return (
    <Halaman judul={i.name} kembali={['/admin/penerbit', 'penerbit']}>
      <section className={KARTU}>
        <Rincian
          isi={[
            ['Status', <StatusAktif aktif={i.active} />],
            ['Kategori', i.category],
            ['Wallet', i.wallet, true],
            ['Data diterbitkan', data.length],
            ['Data dicabut', data.filter((c) => c.status === 'Dicabut').length],
            ...(data[0] ? ([['Terbit terakhir', formatTanggal(data[0].issuedAt)]] as [string, string][]) : []),
          ]}
        />
      </section>
      <section className={`${KARTU} items-start`}>
        <h2 className={JUDUL_BAGIAN}>{i.active ? 'Nonaktifkan penerbit' : 'Aktifkan lagi'}</h2>
        <p className={TEKS}>
          {i.active
            ? 'Akun ini tidak akan bisa menerbitkan atau memeriksa data. Data yang sudah terbit tetap berlaku.'
            : 'Akun ini akan bisa bekerja lagi seperti sebelumnya.'}
        </p>
        <button type="button" disabled={sibuk} onClick={() => void aturPenerbit(i.wallet, !i.active)} className={i.active ? TOMBOL_BAHAYA : TOMBOL_UTAMA}>
          {i.active ? `Nonaktifkan ${i.name}` : `Aktifkan ${i.name}`}
        </button>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className={JUDUL_BAGIAN}>Transaksi penerbit ini</h2>
        <DaftarTransaksi
          daftar={sc.riwayat
            .filter((t) => samaWallet(t.dari, i.wallet) || samaWallet(t.isian.wallet ?? '', i.wallet))
            .slice(0, 10)}
          kosong="Belum ada transaksi."
        />
      </section>
    </Halaman>
  );
}

export function JenisData() {
  const { dataTypes, credentials, sibuk, tambahJenis, aturJenis, notify } = useApp();
  const [nama, setNama] = useState('');
  const [khusus, setKhusus] = useState(true);

  const kirim = async (e: FormEvent) => {
    e.preventDefault();
    if (!(await tambahJenis(nama.trim(), khusus))) return;
    notify(`Jenis data ${nama.trim()} tersimpan.`, 'success');
    setNama('');
  };

  return (
    <Halaman judul="Jenis data" deskripsi="Penerbit hanya bisa menerbitkan jenis data yang aktif di daftar ini.">
      <Daftar>
        {dataTypes.map((d) => (
          <li key={d.id} className="px-5 py-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <span className="min-w-0">
              <span className="block text-[16px] font-semibold">{d.name}</span>
              <span className="block text-[14px] text-redup">
                {d.campusOnly ? 'Khusus kampus' : 'Kampus dan penyelenggara'}, dipakai {credentials.filter((c) => c.type === d.name).length} data
              </span>
            </span>
            <span className="flex items-center gap-3">
              <StatusAktif aktif={d.active} />
              <button
                type="button"
                disabled={sibuk}
                aria-label={`${d.active ? 'Nonaktifkan' : 'Aktifkan'} ${d.name}`}
                onClick={() => void aturJenis(d.id, !d.active)}
                className={d.active ? TOMBOL_BAHAYA : TOMBOL_KEDUA}
              >
                {d.active ? 'Nonaktifkan' : 'Aktifkan'}
              </button>
            </span>
          </li>
        ))}
        {dataTypes.length === 0 && <li className={`p-5 ${TEKS}`}>Belum ada jenis data.</li>}
      </Daftar>
      <form onSubmit={kirim} className={`${KARTU} max-w-xl`}>
        <h2 className={JUDUL_BAGIAN}>Tambah jenis data</h2>
        <label className={BIDANG}>
          <span className={LABEL}>Nama jenis data</span>
          <input type="text" required pattern=".*\S.*" maxLength={60} value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Contoh: Sertifikat Kompetensi" className={INPUT} />
        </label>
        <label className="min-h-11 flex items-center gap-3 text-[15px]">
          <input type="checkbox" checked={khusus} onChange={(e) => setKhusus(e.target.checked)} className="size-5 accent-navy" />
          Hanya boleh diterbitkan kampus
        </label>
        <button type="submit" disabled={sibuk} className={TOMBOL_UTAMA}>
          {sibuk ? 'Mengirim transaksi...' : 'Simpan di blockchain'}
        </button>
      </form>
    </Halaman>
  );
}
