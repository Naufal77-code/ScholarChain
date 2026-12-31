import { useApp } from '../../app/AppContext';
import { MENU, PERAN } from '../../app/menu';
import { useJudul } from '../../components/dasar';
import { DaftarTransaksi } from '../../components/Transaksi';
import { TAUTAN, TEKS, TOMBOL_AKSEN } from '../../components/ui';
import { ROLE_LABEL, ROLE_TUGAS } from '../../data/initialState';
import { Tautan } from '../../router';
import { UjiDokumen } from './UjiDokumen';

const PERJALANAN: [siapa: string, apa: string, tercatat: string][] = [
  ['Admin', 'Mendaftarkan kampus dan penyelenggara yang resmi.', 'Wallet dan nama penerbit'],
  ['Kampus', 'Mencocokkan identitas mahasiswa, lalu menerbitkan transkripnya.', 'Wallet mahasiswa dan hash file'],
  ['Mahasiswa', 'Memilih beasiswa dan memberi izin periksa sampai tanggal tertentu.', 'Siapa yang diizinkan dan batas waktunya'],
  ['Penyelenggara', 'Memeriksa file pendaftar. Kontrak yang menentukan hasilnya.', 'Hasil pemeriksaan, permanen'],
  ['Penyelenggara', 'Menerima pendaftar yang semua dokumennya VALID.', 'Tidak ada, keputusan disimpan di server'],
];

export function Beranda() {
  useJudul('Beranda');
  const { sc, role } = useApp();

  return (
    <>
      <section className="di-atas-navy bg-navy text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-16 grid lg:grid-cols-[1fr_30rem] gap-10 lg:gap-16 items-center">
          <div className="flex flex-col items-start gap-6">
            <h1 className="text-[38px] leading-[1.1] sm:text-[56px] font-bold">Satu angka diubah, langsung ketahuan.</h1>
            <p className="text-[17px] leading-7 text-white/90 max-w-lg">
              ScholarChain mencatat sidik jari transkrip, ijazah, dan sertifikat di blockchain. Penyelenggara beasiswa
              bisa memastikan dokumen pendaftar asli tanpa menghubungi kampusnya.
            </p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <Tautan ke={role ? `/${role}` : '/masuk'} className={TOMBOL_AKSEN}>
                {role ? `Buka halaman ${ROLE_LABEL[role]}` : 'Masuk dan coba sendiri'}
              </Tautan>
              <Tautan
                ke="/cara-kerja"
                className="min-h-11 inline-flex items-center font-semibold underline underline-offset-4 hover:text-aksen"
              >
                Baca cara kerjanya
              </Tautan>
            </div>
          </div>
          <UjiDokumen />
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 flex flex-col gap-6">
        <h2 className="text-[30px] leading-9 font-bold">Perjalanan satu transkrip</h2>
        <ol className="border-t border-tinta">
          {PERJALANAN.map(([siapa, apa, tercatat], i) => (
            <li
              key={i}
              className="border-b border-garis py-4 grid sm:grid-cols-[2rem_9rem_1fr_16rem] gap-x-5 gap-y-1 items-baseline"
            >
              <span className="hidden sm:block font-mono text-[14px] text-redup">{i + 1}</span>
              <span className="font-judul text-[18px] font-semibold">{siapa}</span>
              <span className="text-[16px] leading-6">{apa}</span>
              <span className="text-[14px] leading-5 text-redup">
                <span className="font-semibold">Di blockchain:</span> {tercatat}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-kertas border-y border-garis">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 grid lg:grid-cols-[1fr_1.4fr] gap-8 lg:gap-16">
          <div className="flex flex-col gap-3">
            <h2 className="text-[30px] leading-9 font-bold">Isi dokumen tidak pernah masuk blockchain</h2>
            <p className={TEKS}>
              Blockchain bisa dibaca siapa saja, jadi yang dicatat di sana hanya bukti. File dan identitas tetap di
              server dan baru terbuka setelah mahasiswa memberi izin.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-8">
            {(
              [
                ['Di blockchain', ['Hash file', 'Judul dan jenis data', 'Wallet pemilik dan penerbit', 'Izin dan batas waktunya', 'Hasil setiap pemeriksaan']],
                ['Di server', ['File dokumen, terenkripsi', 'Nama, NIM, dan program studi', 'Info beasiswa', 'Pendaftaran dan keputusannya']],
              ] as [string, string[]][]
            ).map(([judul, isi]) => (
              <div key={judul}>
                <h3 className="text-[18px] font-semibold pb-2 border-b border-tinta">{judul}</h3>
                <ul className="divide-y divide-garis">
                  {isi.map((x) => (
                    <li key={x} className="py-2.5 text-[15px]">
                      {x}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 flex flex-col gap-6">
        <h2 className="text-[30px] leading-9 font-bold">Empat peran, empat halaman kerja</h2>
        <dl className="grid md:grid-cols-2 gap-x-12">
          {PERAN.map((p) => (
            <div key={p} className="border-t border-garis py-5 flex flex-col gap-1.5">
              <dt className="font-judul text-[20px] font-semibold">{ROLE_LABEL[p]}</dt>
              <dd className={TEKS}>{ROLE_TUGAS[p]}</dd>
              <dd className="text-[14px] text-redup">
                Halaman: {MENU[p].slice(1).map(([, nama]) => nama.toLowerCase()).join(', ')}.
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16 flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-[30px] leading-9 font-bold">Transaksi terakhir</h2>
          <Tautan ke="/transaksi" className={`${TAUTAN} min-h-11 inline-flex items-center`}>
            Lihat semua {sc.riwayat.length > 0 && `(${sc.riwayat.length})`}
          </Tautan>
        </div>
        <DaftarTransaksi
          daftar={sc.riwayat.slice(0, 4)}
          kosong={
            sc.gagal
              ? 'Blockchain lokal belum berjalan. Jalankan npm start di folder project.'
              : 'Membaca transaksi dari blockchain...'
          }
        />
      </section>
    </>
  );
}
