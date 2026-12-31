import { useState, type FormEvent } from 'react';
import { useApp } from '../../app/AppContext';
import { samaWallet } from '../../chain/scholarChain';
import {
  Angka,
  Daftar,
  Halaman,
  Kosong,
  LangkahBerikut,
  Rincian,
  Saring,
  Status,
  StatusData,
  StatusHasil,
  StatusPendaftaran,
} from '../../components/dasar';
import { TidakDitemukan } from '../../components/Gerbang';
import { SidikJari } from '../../components/SidikJari';
import { DaftarTransaksi, RiwayatData, useTransaksiSaya } from '../../components/Transaksi';
import {
  BIDANG,
  INPUT,
  JUDUL_BAGIAN,
  KARTU,
  LABEL,
  TAUTAN,
  TEKS,
  TOMBOL_BAHAYA,
  TOMBOL_KEDUA,
  TOMBOL_UTAMA,
} from '../../components/ui';
import { siapkanPindah, Tautan } from '../../router';
import type { Credential, Scholarship } from '../../types/scholarchain';
import { akhirHari, formatTanggal, formatWaktu, sekarangDetik } from '../../utils/crypto';

/** Semua yang dimiliki mahasiswa yang sedang masuk. */
function useMilikSaya() {
  const { students, credentials, offchain, saya } = useApp();
  const data = credentials.filter((c) => samaWallet(c.studentWallet, saya));
  return {
    student: students.find((s) => samaWallet(s.wallet, saya)) ?? null,
    data,
    pendaftaran: offchain.applications.filter((a) => samaWallet(a.applicantWallet, saya)),
    izin: data.flatMap((c) => izinAktif(c).map((g) => ({ data: c, ...g }))),
  };
}

const izinAktif = (c: Credential) => c.grants.filter((g) => g.expiresAt >= sekarangDetik());
const masihBuka = (b: Scholarship) => akhirHari(b.deadline) >= sekarangDetik();

/** Syarat beasiswa beserta data berlaku yang cocok. */
const cekSyarat = (b: Scholarship, data: Credential[]) =>
  b.requiredTypes.map((jenis) => ({ jenis, cocok: data.filter((c) => c.type === jenis && c.status === 'Berlaku') }));

export function RingkasanMahasiswa() {
  const { offchain } = useApp();
  const { student, data, pendaftaran, izin } = useMilikSaya();
  const transaksi = useTransaksiSaya();
  const bisaDaftar = offchain.scholarships.filter(
    (b) =>
      masihBuka(b) &&
      !pendaftaran.some((p) => p.scholarshipId === b.id) &&
      cekSyarat(b, data).every((s) => s.cocok.length > 0)
  );

  const langkah = !student
    ? { judul: 'Lengkapi profil Anda', isi: 'Kampus perlu nama dan NIM Anda sebelum bisa menerbitkan data.', ke: '/mahasiswa/profil', tombol: 'Isi profil' }
    : !student.verified
      ? { judul: 'Tunggu verifikasi kampus', isi: `${student.institution} sedang mencocokkan identitas Anda. Belum ada yang perlu dikerjakan.` }
      : data.length === 0
        ? { judul: 'Tunggu data dari kampus', isi: 'Identitas Anda sudah terverifikasi. Transkrip atau ijazah akan muncul di dompet data setelah diterbitkan.' }
        : bisaDaftar.length > 0
          ? { judul: `Daftar ${bisaDaftar[0].title}`, isi: `Semua syaratnya sudah Anda punya. Pendaftaran tutup ${formatTanggal(akhirHari(bisaDaftar[0].deadline))}.`, ke: `/mahasiswa/beasiswa/${bisaDaftar[0].id}`, tombol: 'Buka beasiswa' }
          : pendaftaran.some((p) => (p.status ?? 'Diproses') === 'Diproses')
            ? { judul: 'Pendaftaran sedang diperiksa', isi: 'Penyelenggara sedang memeriksa dokumen Anda.', ke: '/mahasiswa/pendaftaran', tombol: 'Lihat status' }
            : { judul: 'Cek beasiswa yang terbuka', isi: 'Lihat syarat yang belum Anda punya.', ke: '/mahasiswa/beasiswa', tombol: 'Lihat beasiswa' };

  return (
    <Halaman
      judul={student ? student.name : 'Selamat datang'}
      deskripsi={student ? `${student.program}, ${student.institution}` : 'Akun ini belum punya profil.'}
    >
      <LangkahBerikut {...langkah} />
      <Angka
        isi={[
          ['Data berlaku', data.filter((c) => c.status === 'Berlaku').length, '/mahasiswa/data'],
          ['Izin akses aktif', izin.length, '/mahasiswa/izin'],
          ['Pendaftaran', pendaftaran.length, '/mahasiswa/pendaftaran'],
          ['Beasiswa terbuka', offchain.scholarships.filter(masihBuka).length, '/mahasiswa/beasiswa'],
        ]}
      />
      <section className="flex flex-col gap-3">
        <h2 className={JUDUL_BAGIAN}>Transaksi Anda</h2>
        <DaftarTransaksi daftar={transaksi.slice(0, 5)} kosong="Belum ada. Transaksi pertama terjadi saat Anda memberi izin akses." />
      </section>
    </Halaman>
  );
}

export function ProfilMahasiswa() {
  const { campuses, sibuk, simpanProfil, saya } = useApp();
  const { student } = useMilikSaya();

  const kirim = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const isi = new FormData(e.currentTarget);
    const ambil = (nama: string) => String(isi.get(nama) ?? '').trim();
    void simpanProfil({
      name: ambil('name'),
      nim: ambil('nim'),
      program: ambil('program'),
      institution: ambil('institution'),
    });
  };

  if (student) {
    return (
      <Halaman judul="Profil" deskripsi="Identitas ini yang dicocokkan kampus. Disimpan di server, tidak di blockchain.">
        <section className={KARTU}>
          <Rincian
            isi={[
              ['Nama lengkap', student.name],
              ['NIM', student.nim],
              ['Program studi', student.program],
              ['Kampus', student.institution],
              ['Wallet', student.wallet, true],
              [
                'Status identitas',
                student.verified ? (
                  <Status nada="baik">Terverifikasi oleh kampus</Status>
                ) : (
                  <Status nada="awas">Menunggu verifikasi kampus</Status>
                ),
              ],
              ...(student.verifiedAt
                ? ([['Waktu verifikasi', formatWaktu(student.verifiedAt)]] as [string, string][])
                : []),
            ]}
          />
        </section>
        <p className={`${TEKS} max-w-2xl`}>
          Profil tidak bisa diubah setelah dikirim, supaya identitas yang sudah diperiksa kampus tidak ditukar.
        </p>
      </Halaman>
    );
  }

  return (
    <Halaman judul="Lengkapi profil" deskripsi="Kampus akan mencocokkan data ini. Periksa lagi sebelum mengirim, karena tidak bisa diubah.">
      <form onSubmit={kirim} className={`${KARTU} max-w-xl`}>
        {[
          ['name', 'Nama lengkap'],
          ['nim', 'NIM'],
          ['program', 'Program studi'],
        ].map(([nama, label]) => (
          <label key={nama} className={BIDANG}>
            <span className={LABEL}>{label}</span>
            <input name={nama} type="text" required pattern=".*\S.*" maxLength={nama === 'nim' ? 30 : 100} className={INPUT} />
          </label>
        ))}
        <label className={BIDANG}>
          <span className={LABEL}>Kampus</span>
          <select name="institution" required className={INPUT}>
            {campuses.map((c) => (
              <option key={c.wallet}>{c.name}</option>
            ))}
          </select>
        </label>
        <p className="text-[14px] text-redup">
          Wallet yang didaftarkan: <span className="font-mono text-[13px] break-all">{saya}</span>
        </p>
        <button type="submit" disabled={sibuk} className={TOMBOL_UTAMA}>
          Kirim profil ke kampus
        </button>
      </form>
    </Halaman>
  );
}

export function DompetData() {
  const { data } = useMilikSaya();
  const [saring, setSaring] = useState<'Semua' | 'Berlaku' | 'Dicabut'>('Semua');
  const tampil = data.filter((c) => saring === 'Semua' || c.status === saring);
  return (
    <Halaman judul="Dompet data" deskripsi="Transkrip, surat, dan sertifikat resmi yang diterbitkan untuk Anda. Pola kotaknya dibuat dari hash setiap file.">
      <Saring nama="Status data" pilihan={['Semua', 'Berlaku', 'Dicabut'] as const} aktif={saring} onPilih={setSaring} />
      {tampil.length === 0 ? (
        <Kosong>
          {data.length === 0
            ? 'Dompet masih kosong. Data muncul di sini setelah kampus atau penyelenggara menerbitkannya.'
            : `Tidak ada data yang ${saring.toLowerCase()}.`}
        </Kosong>
      ) : (
        <Daftar>
          {tampil.map((c) => (
            <li key={c.id}>
              <Tautan ke={`/mahasiswa/data/${c.id}`} className="p-5 flex items-center gap-4 sm:gap-5 hover:bg-navy-muda -outline-offset-4!">
                <SidikJari hash={c.hashFull} className="w-14 sm:w-16" />
                <span className="flex-1 min-w-0">
                  <span className="block text-[17px] font-semibold">{c.title}</span>
                  <span className="block text-[14px] text-redup">
                    {c.issuer}, {formatTanggal(c.issuedAt)}
                  </span>
                  <span className="block font-mono text-[13px] text-redup">{c.id}</span>
                </span>
                <span className="flex flex-col items-end gap-1.5 text-[13px] text-redup text-right">
                  <StatusData status={c.status} />
                  {izinAktif(c).length > 0 ? `${izinAktif(c).length} izin aktif` : 'Tanpa izin'}
                </span>
              </Tautan>
            </li>
          ))}
        </Daftar>
      )}
    </Halaman>
  );
}

export function RincianDataMahasiswa({ id }: { id: string }) {
  const { organizers, offchain, sibuk, bukaDokumen, beriIzin, cabutIzin } = useApp();
  const { data } = useMilikSaya();
  const [wallet, setWallet] = useState('');
  const [hari, setHari] = useState(30);
  const c = data.find((x) => x.id === id);
  if (!c) return <TidakDitemukan ke="/mahasiswa/data" nama="dompet data" />;

  const tujuan = organizers.find((o) => o.wallet === wallet) ?? organizers[0];
  const izin = izinAktif(c);

  return (
    <Halaman
      judul={c.title}
      kembali={['/mahasiswa/data', 'dompet data']}
      deskripsi={`Diterbitkan ${c.issuer} pada ${formatTanggal(c.issuedAt)}.`}
      aksi={
        offchain.dokumen.includes(c.id) && (
          <button type="button" disabled={sibuk} onClick={() => void bukaDokumen(c)} className={TOMBOL_KEDUA}>
            Buka dokumen
          </button>
        )
      }
    >
      <section className={`${KARTU} sm:flex-row! sm:gap-8!`}>
        <SidikJari hash={c.hashFull} className="w-32 sm:w-40" />
        <div className="flex-1 min-w-0">
          <Rincian
            isi={[
              ['Status', <StatusData status={c.status} />],
              ...(c.status === 'Dicabut'
                ? ([['Alasan dicabut', c.note || 'Tidak ditulis penerbit']] as [string, string][])
                : []),
              ['ID data', c.id, true],
              ['Jenis data', c.type],
              ['Hash SHA-256', c.hashFull, true],
              ['Wallet penerbit', c.issuerWallet, true],
              ['File', offchain.dokumen.includes(c.id) ? 'Tersimpan terenkripsi di server' : 'Belum diunggah penerbit'],
            ]}
          />
        </div>
      </section>

      <section className="grid md:grid-cols-2 gap-6 items-start">
        <div className={KARTU}>
          <h2 className={JUDUL_BAGIAN}>Yang boleh memeriksa</h2>
          {izin.length === 0 ? (
            <p className={TEKS}>Belum ada. Data ini hanya bisa dibuka oleh Anda dan penerbitnya.</p>
          ) : (
            <ul className="divide-y divide-garis">
              {izin.map((g) => (
                <li key={g.wallet} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <span className="text-[15px]">
                    {g.name}
                    <span className="block text-[14px] text-redup">sampai {formatTanggal(g.expiresAt)}</span>
                  </span>
                  <button type="button" disabled={sibuk} onClick={() => void cabutIzin(c, g.wallet)} className={TOMBOL_BAHAYA}>
                    Cabut izin
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {c.status === 'Berlaku' && tujuan && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void beriIzin(c, tujuan, hari);
            }}
            className={KARTU}
          >
            <h2 className={JUDUL_BAGIAN}>Beri izin baru</h2>
            <label className={BIDANG}>
              <span className={LABEL}>Penyelenggara</span>
              <select value={tujuan.wallet} onChange={(e) => setWallet(e.target.value)} className={INPUT}>
                {organizers.map((o) => (
                  <option key={o.wallet} value={o.wallet}>
                    {o.name}
                  </option>
                ))}
              </select>
            </label>
            <label className={BIDANG}>
              <span className={LABEL}>Lama izin</span>
              <select value={hari} onChange={(e) => setHari(Number(e.target.value))} className={INPUT}>
                {[7, 30, 90].map((h) => (
                  <option key={h} value={h}>
                    {h} hari
                  </option>
                ))}
              </select>
            </label>
            <p className="text-[14px] text-redup">Jika penyelenggara ini sudah punya izin, batas waktunya diganti.</p>
            <button type="submit" disabled={sibuk} className={TOMBOL_UTAMA}>
              Beri izin periksa
            </button>
          </form>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className={JUDUL_BAGIAN}>Hasil pemeriksaan</h2>
        {c.verifications.length === 0 ? (
          <Kosong>Belum pernah diperiksa.</Kosong>
        ) : (
          <Daftar>
            {c.verifications.map((v, i) => (
              <li key={i} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-[15px]">
                <span>
                  {v.verifierName}
                  <span className="block text-[14px] text-redup">{formatWaktu(v.verifiedAt)}</span>
                </span>
                <StatusHasil hasil={v.result} />
              </li>
            ))}
          </Daftar>
        )}
      </section>
      <RiwayatData id={c.id} />
    </Halaman>
  );
}

export function IzinAkses() {
  const { sibuk, cabutIzin } = useApp();
  const { izin, data } = useMilikSaya();
  return (
    <Halaman judul="Izin akses" deskripsi="Penyelenggara di daftar ini bisa membuka dan memeriksa data Anda sampai batas waktunya. Izin bisa dicabut kapan saja.">
      {izin.length === 0 ? (
        <Kosong
          aksi={
            data.length > 0 && (
              <Tautan ke="/mahasiswa/data" className={TAUTAN}>
                Pilih data yang ingin dibagikan
              </Tautan>
            )
          }
        >
          Tidak ada izin yang aktif. Semua data Anda tertutup.
        </Kosong>
      ) : (
        <Daftar>
          {izin.map((g) => (
            <li key={`${g.data.id}-${g.wallet}`} className="p-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
              <span className="min-w-0">
                <span className="block text-[16px] font-semibold">{g.name}</span>
                <span className="block text-[14px] text-redup">
                  boleh memeriksa{' '}
                  <Tautan ke={`/mahasiswa/data/${g.data.id}`} className={TAUTAN}>
                    {g.data.title}
                  </Tautan>{' '}
                  sampai {formatTanggal(g.expiresAt)}
                </span>
              </span>
              <button type="button" disabled={sibuk} onClick={() => void cabutIzin(g.data, g.wallet)} className={TOMBOL_BAHAYA}>
                Cabut izin
              </button>
            </li>
          ))}
        </Daftar>
      )}
      <p className={`${TEKS} max-w-2xl`}>
        Mencabut izin tidak menghapus pendaftaran, tetapi penyelenggara tidak bisa lagi membuka atau memeriksa dokumennya.
      </p>
    </Halaman>
  );
}

export function BeasiswaMahasiswa() {
  const { offchain, namaWallet } = useApp();
  const { data, pendaftaran } = useMilikSaya();
  return (
    <Halaman judul="Beasiswa" deskripsi="Bandingkan syaratnya dengan data yang sudah Anda punya.">
      {offchain.scholarships.length === 0 ? (
        <Kosong>Belum ada beasiswa yang dibuka.</Kosong>
      ) : (
        <Daftar>
          {offchain.scholarships.map((b) => {
            const syarat = cekSyarat(b, data);
            const punya = syarat.filter((s) => s.cocok.length > 0).length;
            const daftar = pendaftaran.find((p) => p.scholarshipId === b.id);
            return (
              <li key={b.id}>
                <Tautan ke={`/mahasiswa/beasiswa/${b.id}`} className="p-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 hover:bg-navy-muda -outline-offset-4!">
                  <span className="min-w-0">
                    <span className="block text-[17px] font-semibold">{b.title}</span>
                    <span className="block text-[14px] text-redup">
                      {namaWallet(b.organizerWallet)}, jenjang {b.level}
                    </span>
                    <span className="block text-[14px] text-redup">Syarat: {b.requiredTypes.join(', ')}</span>
                  </span>
                  <span className="flex flex-col sm:items-end gap-1.5 text-[14px] text-redup">
                    {daftar ? (
                      <StatusPendaftaran status={daftar.status} />
                    ) : (
                      <Status nada={punya === syarat.length ? 'baik' : 'awas'}>
                        {punya} dari {syarat.length} syarat terpenuhi
                      </Status>
                    )}
                    {masihBuka(b) ? `Tutup ${formatTanggal(akhirHari(b.deadline))}` : 'Sudah ditutup'}
                  </span>
                </Tautan>
              </li>
            );
          })}
        </Daftar>
      )}
    </Halaman>
  );
}

export function RincianBeasiswa({ id }: { id: string }) {
  const { offchain, namaWallet, sibuk, daftarBeasiswa } = useApp();
  const { student, data, pendaftaran } = useMilikSaya();
  const [pilihan, setPilihan] = useState<Record<string, string>>({});
  const b = offchain.scholarships.find((x) => x.id === id);
  if (!b) return <TidakDitemukan ke="/mahasiswa/beasiswa" nama="daftar beasiswa" />;

  const daftar = pendaftaran.find((p) => p.scholarshipId === b.id);
  const syarat = cekSyarat(b, data).map((s) => ({
    ...s,
    dipilih: s.cocok.find((c) => c.id === pilihan[s.jenis]) ?? s.cocok[0],
  }));
  const kurang = syarat.filter((s) => !s.dipilih).map((s) => s.jenis);
  const halangan = !student?.verified
    ? 'Identitas Anda belum diverifikasi kampus.'
    : !masihBuka(b)
      ? 'Pendaftaran sudah ditutup.'
      : kurang.length > 0
        ? `Anda belum punya: ${kurang.join(', ')}. Minta kampus atau penyelenggara menerbitkannya.`
        : null;

  const kirim = async () => {
    const pindah = siapkanPindah();
    if (await daftarBeasiswa(b, syarat.map((s) => s.dipilih!.id))) pindah('/mahasiswa/pendaftaran');
  };

  return (
    <Halaman judul={b.title} kembali={['/mahasiswa/beasiswa', 'daftar beasiswa']} deskripsi={`Dibuka oleh ${namaWallet(b.organizerWallet)}.`}>
      <section className={KARTU}>
        <Rincian
          isi={[
            ['Jenjang', b.level],
            ['Hari terakhir', formatTanggal(akhirHari(b.deadline))],
            ['Data yang disyaratkan', b.requiredTypes.join(', ')],
            ['Wallet penyelenggara', b.organizerWallet, true],
          ]}
        />
      </section>

      {daftar ? (
        <section className={`${KARTU} items-start`}>
          <h2 className={JUDUL_BAGIAN}>Anda sudah mendaftar</h2>
          <StatusPendaftaran status={daftar.status} />
          <Tautan ke="/mahasiswa/pendaftaran" className={TAUTAN}>
            Lihat rincian pendaftaran
          </Tautan>
        </section>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void kirim();
          }}
          className={KARTU}
        >
          <h2 className={JUDUL_BAGIAN}>Pilih data yang dilampirkan</h2>
          {syarat.map((s) =>
            s.dipilih ? (
              <label key={s.jenis} className={BIDANG}>
                <span className={LABEL}>{s.jenis}</span>
                <select
                  value={s.dipilih.id}
                  onChange={(e) => setPilihan((p) => ({ ...p, [s.jenis]: e.target.value }))}
                  className={INPUT}
                >
                  {s.cocok.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.id})
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p key={s.jenis} className="flex flex-wrap items-center gap-2 text-[15px]">
                <span className={LABEL}>{s.jenis}</span>
                <Status nada="awas">Belum punya</Status>
              </p>
            )
          )}
          <p className={TEKS}>
            Saat mendaftar, {namaWallet(b.organizerWallet)} mendapat izin memeriksa data di atas sampai 30 hari setelah
            pendaftaran tutup. Setiap izin baru adalah satu transaksi.
          </p>
          {halangan && <p className="text-[15px] font-semibold text-bahaya">{halangan}</p>}
          <button type="submit" disabled={sibuk || halangan !== null} className={`${TOMBOL_UTAMA} sm:self-start`}>
            {sibuk ? 'Mengirim...' : 'Beri izin dan daftar'}
          </button>
        </form>
      )}
    </Halaman>
  );
}

export function PendaftaranSaya() {
  const { offchain, namaWallet } = useApp();
  const { data, pendaftaran } = useMilikSaya();
  return (
    <Halaman judul="Pendaftaran saya" deskripsi="Status setiap pendaftaran, dan hasil pemeriksaan dokumen yang Anda lampirkan.">
      {pendaftaran.length === 0 && (
        <Kosong
          aksi={
            <Tautan ke="/mahasiswa/beasiswa" className={TAUTAN}>
              Lihat beasiswa yang terbuka
            </Tautan>
          }
        >
          Anda belum mendaftar beasiswa.
        </Kosong>
      )}
      {pendaftaran.map((p) => {
        const b = offchain.scholarships.find((x) => x.id === p.scholarshipId);
        if (!b) return null;
        return (
          <section key={p.id} className={KARTU}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className={JUDUL_BAGIAN}>{b.title}</h2>
                <p className="text-[14px] text-redup">
                  {namaWallet(b.organizerWallet)}, dikirim {formatTanggal(p.submittedAt)}
                </p>
              </div>
              <StatusPendaftaran status={p.status} />
            </div>
            <ul className="divide-y divide-garis border-t border-garis">
              {data
                .filter((c) => p.credentialIds.includes(c.id))
                .map((c) => {
                  const periksa = c.verifications.filter((v) => samaWallet(v.verifier, b.organizerWallet)).at(-1);
                  return (
                    <li key={c.id} className="py-3 last:pb-0 flex flex-wrap items-center justify-between gap-2">
                      <Tautan ke={`/mahasiswa/data/${c.id}`} className={`${TAUTAN} text-[15px] min-h-11 inline-flex items-center`}>
                        {c.title}
                      </Tautan>
                      {periksa ? <StatusHasil hasil={periksa.result} /> : <Status nada="netral">Belum diperiksa</Status>}
                    </li>
                  );
                })}
            </ul>
          </section>
        );
      })}
    </Halaman>
  );
}
