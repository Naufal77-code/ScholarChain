import { useState } from 'react';
import { useApp } from '../../app/AppContext';
import { samaWallet } from '../../chain/scholarChain';
import { Angka, Daftar, Halaman, Kosong, LangkahBerikut, Rincian, Saring, Status, StatusData } from '../../components/dasar';
import { TidakDitemukan } from '../../components/Gerbang';
import { HalamanTerbitkan, useTerbitanSaya } from '../../components/Terbitan';
import { DaftarTransaksi, useTransaksiSaya } from '../../components/Transaksi';
import { BIDANG, INPUT, JUDUL_BAGIAN, KARTU, LABEL, TAUTAN, TEKS, TOMBOL_BAHAYA, TOMBOL_UTAMA } from '../../components/ui';
import { Tautan } from '../../router';
import type { Student } from '../../types/scholarchain';
import { formatTanggal, formatWaktu } from '../../utils/crypto';

const StatusIdentitas = ({ student }: { student: Student }) => (
  <Status nada={student.verified ? 'baik' : 'awas'}>{student.verified ? 'Terverifikasi' : 'Menunggu'}</Status>
);

export function RingkasanKampus() {
  const { issuer, students } = useApp();
  const terbitan = useTerbitanSaya();
  const transaksi = useTransaksiSaya();
  const menunggu = students.filter((s) => !s.verified);
  const tanpaData = students.find((s) => s.verified && !terbitan.some((c) => samaWallet(c.studentWallet, s.wallet)));

  return (
    <Halaman judul={issuer?.name ?? 'Kampus'} deskripsi="Pastikan identitas mahasiswa, lalu terbitkan data akademiknya.">
      {menunggu.length > 0 ? (
        <LangkahBerikut
          judul={`${menunggu.length} mahasiswa menunggu verifikasi`}
          isi={`Mulai dari ${menunggu[0].name}. Cocokkan nama dan NIM dengan data kampus.`}
          ke={`/kampus/mahasiswa/${menunggu[0].wallet}`}
          tombol="Periksa identitas"
        />
      ) : tanpaData ? (
        <LangkahBerikut
          judul={`${tanpaData.name} belum punya data`}
          isi="Identitasnya sudah terverifikasi. Terbitkan transkrip atau surat keterangannya."
          ke="/kampus/terbitkan"
          tombol="Terbitkan data"
        />
      ) : (
        <LangkahBerikut
          judul="Semua mahasiswa sudah terverifikasi"
          isi="Terbitkan data baru jika ada transkrip atau surat yang perlu dicatat."
          ke="/kampus/terbitkan"
          tombol="Terbitkan data"
        />
      )}
      <Angka
        isi={[
          ['Menunggu verifikasi', menunggu.length, '/kampus/mahasiswa'],
          ['Mahasiswa terverifikasi', students.length - menunggu.length, '/kampus/mahasiswa'],
          ['Data berlaku', terbitan.filter((c) => c.status === 'Berlaku').length, '/kampus/data'],
          ['Data dicabut', terbitan.filter((c) => c.status === 'Dicabut').length, '/kampus/data'],
        ]}
      />
      <section className="flex flex-col gap-3">
        <h2 className={JUDUL_BAGIAN}>Transaksi kampus ini</h2>
        <DaftarTransaksi daftar={transaksi.slice(0, 5)} kosong="Belum ada transaksi." />
      </section>
    </Halaman>
  );
}

export function DaftarMahasiswa() {
  const { students } = useApp();
  const [saring, setSaring] = useState<'Semua' | 'Menunggu' | 'Terverifikasi'>('Semua');
  const [cari, setCari] = useState('');
  const kata = cari.trim().toLowerCase();
  const tampil = students
    .filter((s) => saring === 'Semua' || s.verified === (saring === 'Terverifikasi'))
    .filter((s) => [s.name, s.nim, s.program].some((t) => t.toLowerCase().includes(kata)))
    .sort((a, b) => Number(a.verified) - Number(b.verified));

  return (
    <Halaman judul="Mahasiswa" deskripsi="Mahasiswa yang memilih kampus ini di profilnya. Yang menunggu ada di urutan atas.">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <label className={`${BIDANG} w-full sm:w-80`}>
          <span className={LABEL}>Cari nama, NIM, atau program studi</span>
          <input type="search" value={cari} onChange={(e) => setCari(e.target.value)} className={INPUT} />
        </label>
        <Saring nama="Status identitas" pilihan={['Semua', 'Menunggu', 'Terverifikasi'] as const} aktif={saring} onPilih={setSaring} />
      </div>
      {tampil.length === 0 ? (
        <Kosong>{students.length === 0 ? 'Belum ada mahasiswa yang mengisi profil.' : 'Tidak ada mahasiswa yang cocok.'}</Kosong>
      ) : (
        <Daftar>
          {tampil.map((s) => (
            <li key={s.wallet}>
              <Tautan ke={`/kampus/mahasiswa/${s.wallet}`} className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-navy-muda -outline-offset-4!">
                <span className="min-w-0">
                  <span className="block text-[16px] font-semibold">{s.name}</span>
                  <span className="block text-[14px] text-redup">
                    NIM {s.nim}, {s.program}
                  </span>
                </span>
                <StatusIdentitas student={s} />
              </Tautan>
            </li>
          ))}
        </Daftar>
      )}
    </Halaman>
  );
}

export function RincianMahasiswa({ wallet }: { wallet: string }) {
  const { sc, students, sibuk, verifikasiMahasiswa, batalkanVerifikasi } = useApp();
  const terbitan = useTerbitanSaya();
  const s = students.find((x) => samaWallet(x.wallet, wallet));
  if (!s) return <TidakDitemukan ke="/kampus/mahasiswa" nama="daftar mahasiswa" />;
  const data = terbitan.filter((c) => samaWallet(c.studentWallet, s.wallet));

  return (
    <Halaman judul={s.name} kembali={['/kampus/mahasiswa', 'daftar mahasiswa']}>
      <section className={KARTU}>
        <Rincian
          isi={[
            ['Status identitas', <StatusIdentitas student={s} />],
            ...(s.verifiedAt ? ([['Waktu verifikasi', formatWaktu(s.verifiedAt)]] as [string, string][]) : []),
            ['NIM', s.nim],
            ['Program studi', s.program],
            ['Kampus', s.institution],
            ['Wallet', s.wallet, true],
          ]}
        />
      </section>

      {!s.verified ? (
        <section className={`${KARTU} items-start`}>
          <h2 className={JUDUL_BAGIAN}>Apakah datanya cocok?</h2>
          <p className={TEKS}>
            Cocokkan nama, NIM, dan program studi dengan data kampus. Yang dicatat di blockchain hanya wallet-nya, bukan
            nama atau NIM.
          </p>
          <button type="button" disabled={sibuk} onClick={() => void verifikasiMahasiswa(s)} className={TOMBOL_UTAMA}>
            {sibuk ? 'Mengirim transaksi...' : 'Data cocok, verifikasi'}
          </button>
        </section>
      ) : (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className={JUDUL_BAGIAN}>Data dari kampus ini</h2>
            <Tautan ke="/kampus/terbitkan" className={`${TAUTAN} min-h-11 inline-flex items-center`}>
              Terbitkan data
            </Tautan>
          </div>
          {data.length === 0 ? (
            <Kosong>Belum ada data yang diterbitkan untuk {s.name}.</Kosong>
          ) : (
            <Daftar>
              {data.map((c) => (
                <li key={c.id}>
                  <Tautan ke={`/kampus/data/${c.id}`} className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-navy-muda -outline-offset-4!">
                    <span>
                      <span className="block text-[15px] font-semibold">{c.title}</span>
                      <span className="block text-[14px] text-redup">
                        <span className="font-mono text-[13px]">{c.id}</span>, {formatTanggal(c.issuedAt)}
                      </span>
                    </span>
                    <StatusData status={c.status} />
                  </Tautan>
                </li>
              ))}
            </Daftar>
          )}
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className={JUDUL_BAGIAN}>Jejak identitas di blockchain</h2>
        <DaftarTransaksi
          daftar={sc.riwayat.filter(
            (t) =>
              ['verifyStudent', 'revokeStudentVerification'].includes(t.fungsi) &&
              samaWallet(t.isian.studentWallet, s.wallet)
          )}
          kosong="Belum ada. Transaksi pertama terjadi saat identitasnya diverifikasi."
        />
      </section>

      {s.verified && (
        <details className="bg-kertas border border-garis rounded-lg p-5 sm:p-6">
          <summary className={`${TAUTAN} min-h-11 content-center`}>Batalkan verifikasi</summary>
          <div className="pt-4 flex flex-col items-start gap-4 max-w-xl">
            <p className={TEKS}>
              Pakai ini jika identitasnya ternyata salah. {s.name} tidak bisa menerima data baru atau mendaftar beasiswa
              sampai diverifikasi lagi. Data yang sudah terbit tidak berubah.
            </p>
            <button type="button" disabled={sibuk} onClick={() => void batalkanVerifikasi(s)} className={TOMBOL_BAHAYA}>
              Batalkan verifikasi {s.name}
            </button>
          </div>
        </details>
      )}
    </Halaman>
  );
}

export function TerbitkanKampus() {
  const { dataTypes } = useApp();
  return (
    <HalamanTerbitkan
      dasar="/kampus"
      judul="Terbitkan data"
      deskripsi="Catat transkrip, ijazah, atau surat keterangan atas nama kampus."
      contoh="Contoh: Transkrip Nilai Semester 7"
      dataTypes={dataTypes.filter((d) => d.active)}
    />
  );
}
