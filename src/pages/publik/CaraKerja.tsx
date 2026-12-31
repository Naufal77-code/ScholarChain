import { useApp } from '../../app/AppContext';
import { HASIL, Halaman, Rincian, StatusHasil } from '../../components/dasar';
import { JUDUL_BAGIAN, KARTU, TAUTAN, TEKS } from '../../components/ui';
import { ROLE_LABEL } from '../../data/initialState';
import { Tautan } from '../../router';
import type { RoleId, VerificationStatus } from '../../types/scholarchain';

const TAHAP: { peran: RoleId; judul: string; langkah: [isi: string, ke: string, halaman: string][]; fungsi: string[] }[] = [
  {
    peran: 'admin',
    judul: 'Admin menentukan siapa yang boleh menerbitkan',
    langkah: [
      ['Daftarkan wallet kampus dan penyelenggara.', '/admin/penerbit', 'Penerbit'],
      ['Tentukan jenis data, dan mana yang khusus kampus.', '/admin/jenis-data', 'Jenis data'],
    ],
    fungsi: ['addIssuer', 'addDataType'],
  },
  {
    peran: 'mahasiswa',
    judul: 'Mahasiswa mengisi profil',
    langkah: [['Isi nama, NIM, program studi, dan kampus. Cukup sekali.', '/mahasiswa/profil', 'Profil']],
    fungsi: [],
  },
  {
    peran: 'kampus',
    judul: 'Kampus memverifikasi dan menerbitkan',
    langkah: [
      ['Cocokkan profil mahasiswa dengan data kampus, lalu verifikasi.', '/kampus/mahasiswa', 'Mahasiswa'],
      ['Unggah transkrip atau ijazah. Hash-nya dicatat, filenya dienkripsi.', '/kampus/terbitkan', 'Terbitkan data'],
    ],
    fungsi: ['verifyStudent', 'issueCredential'],
  },
  {
    peran: 'penyelenggara',
    judul: 'Penyelenggara membuka beasiswa',
    langkah: [['Tulis nama, jenjang, tanggal tutup, dan data yang disyaratkan.', '/penyelenggara/beasiswa', 'Beasiswa']],
    fungsi: [],
  },
  {
    peran: 'mahasiswa',
    judul: 'Mahasiswa mendaftar',
    langkah: [
      ['Pilih beasiswa dan data yang dilampirkan. Izin periksa ikut dikirim.', '/mahasiswa/beasiswa', 'Beasiswa'],
      ['Izin bisa dicabut kapan saja.', '/mahasiswa/izin', 'Izin akses'],
    ],
    fungsi: ['grantAccess', 'revokeAccess'],
  },
  {
    peran: 'penyelenggara',
    judul: 'Penyelenggara memeriksa dan memutuskan',
    langkah: [
      ['Periksa setiap dokumen pendaftar.', '/penyelenggara/periksa', 'Periksa dokumen'],
      ['Terima pendaftar jika semua dokumennya VALID, atau tolak.', '/penyelenggara/pendaftar', 'Pendaftar'],
    ],
    fungsi: ['recordVerification'],
  },
];

export function CaraKerja() {
  const { deployment } = useApp();
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      <Halaman
        judul="Cara kerja"
        deskripsi="Ikuti urutan ini dari atas ke bawah untuk mencoba aplikasi dari awal sampai pendaftar diterima."
      >
        <ol className="flex flex-col">
          {TAHAP.map((t, i) => (
            <li key={i} className="border-t border-garis py-6 grid md:grid-cols-[3rem_1fr_15rem] gap-x-6 gap-y-3">
              <span className="font-judul text-[32px] leading-8 font-bold text-navy">{i + 1}</span>
              <div className="flex flex-col gap-2">
                <h2 className={JUDUL_BAGIAN}>{t.judul}</h2>
                <ul className="flex flex-col gap-2">
                  {t.langkah.map(([isi, ke, halaman]) => (
                    <li key={ke} className={TEKS}>
                      {isi}{' '}
                      <span className="whitespace-nowrap">
                        Halaman:{' '}
                        <Tautan ke={ke} className={TAUTAN}>
                          {halaman}
                        </Tautan>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <p className="text-[14px] leading-6 text-redup">
                Masuk sebagai {ROLE_LABEL[t.peran]}.
                <span className="block">
                  {t.fungsi.length > 0 ? 'Fungsi smart contract: ' : 'Tidak ada transaksi, disimpan di server.'}
                  {t.fungsi.map((f) => (
                    <code key={f} className="block font-mono text-[13px] text-tinta">
                      {f}()
                    </code>
                  ))}
                </span>
              </p>
            </li>
          ))}
        </ol>

        <section className={KARTU}>
          <h2 className={JUDUL_BAGIAN}>Arti hasil pemeriksaan</h2>
          <ul className="divide-y divide-garis">
            {(Object.keys(HASIL) as VerificationStatus[]).map((h) => (
              <li key={h} className="py-3 first:pt-0 last:pb-0 grid sm:grid-cols-[11rem_1fr] gap-2 items-baseline">
                <span>
                  <StatusHasil hasil={h} />
                </span>
                <span className="text-[15px]">{HASIL[h].arti}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className={KARTU}>
          <h2 className={JUDUL_BAGIAN}>Memakai MetaMask</h2>
          <p className={TEKS}>
            Jaringan ini ditambahkan otomatis saat Anda menekan Hubungkan MetaMask. Impor salah satu akun uji dari file
            data/akun-uji.txt di folder project. Jangan memakai wallet yang berisi aset asli.
          </p>
          <Rincian
            isi={[
              ['Nama jaringan', 'ScholarChain Lokal'],
              ['Alamat RPC', deployment?.rpcUrl ?? 'http://127.0.0.1:8545', true],
              ['Chain ID', deployment?.chainId ?? 1337, true],
              ['Alamat kontrak', deployment?.address ?? 'Blockchain belum berjalan', true],
            ]}
          />
        </section>
      </Halaman>
    </div>
  );
}
