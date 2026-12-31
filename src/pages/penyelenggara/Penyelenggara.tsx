import { useRef, useState, type FormEvent } from 'react';
import { useApp } from '../../app/AppContext';
import { samaWallet } from '../../chain/scholarChain';
import {
  Angka,
  Daftar,
  Halaman,
  HASIL,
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
import { HalamanTerbitkan, useTerbitanSaya } from '../../components/Terbitan';
import { DaftarTransaksi, useTransaksiSaya } from '../../components/Transaksi';
import {
  BIDANG,
  INPUT,
  INPUT_FILE,
  JUDUL_BAGIAN,
  KARTU,
  LABEL,
  TAUTAN,
  TEKS,
  TOMBOL_BAHAYA,
  TOMBOL_KEDUA,
  TOMBOL_UTAMA,
} from '../../components/ui';
import { siapkanPindah, Tautan, useLokasi } from '../../router';
import type { Credential, VerificationStatus } from '../../types/scholarchain';
import { akhirHari, formatTanggal, sekarangDetik, sha256HexFromFile, tanggalHariIni } from '../../utils/crypto';

/** Pendaftaran ke beasiswa milik penyelenggara ini, beserta keadaan lampirannya. */
function useSeleksi() {
  const { offchain, credentials, beasiswaSaya, saya } = useApp();
  const punyaIzin = (c: Credential) =>
    c.grants.some((g) => samaWallet(g.wallet, saya) && g.expiresAt >= sekarangDetik());
  const periksaTerakhir = (c: Credential) => c.verifications.filter((v) => samaWallet(v.verifier, saya)).at(-1);

  const pendaftar = offchain.applications.flatMap((app) => {
    const beasiswa = beasiswaSaya.find((b) => b.id === app.scholarshipId);
    if (!beasiswa) return [];
    const lampiran = credentials.filter((c) => app.credentialIds.includes(c.id));
    const valid = lampiran.filter((c) => c.status === 'Berlaku' && periksaTerakhir(c)?.result === 'VALID').length;
    return [
      {
        app,
        beasiswa,
        lampiran,
        valid,
        status: app.status ?? ('Diproses' as const),
        siapDiterima: valid === app.credentialIds.length,
        belumDiperiksa: lampiran.filter((c) => !periksaTerakhir(c)).length,
      },
    ];
  });
  return { pendaftar, punyaIzin, periksaTerakhir };
}

export function RingkasanPenyelenggara() {
  const { issuer, beasiswaSaya, namaWallet } = useApp();
  const { pendaftar } = useSeleksi();
  const terbitan = useTerbitanSaya();
  const transaksi = useTransaksiSaya();
  const diproses = pendaftar.filter((p) => p.status === 'Diproses');
  const perlu = diproses.find((p) => p.belumDiperiksa > 0) ?? diproses[0];

  return (
    <Halaman judul={issuer?.name ?? 'Penyelenggara'} deskripsi="Buka beasiswa, periksa dokumen pendaftar, lalu putuskan.">
      {perlu ? (
        <LangkahBerikut
          judul={perlu.belumDiperiksa > 0 ? `Periksa dokumen ${namaWallet(perlu.app.applicantWallet)}` : `Putuskan pendaftaran ${namaWallet(perlu.app.applicantWallet)}`}
          isi={
            perlu.belumDiperiksa > 0
              ? `${perlu.belumDiperiksa} dokumen belum diperiksa untuk ${perlu.beasiswa.title}.`
              : `Semua dokumennya sudah diperiksa untuk ${perlu.beasiswa.title}.`
          }
          ke={`/penyelenggara/pendaftar/${perlu.app.id}`}
          tombol="Buka pendaftar"
        />
      ) : beasiswaSaya.length === 0 ? (
        <LangkahBerikut judul="Buka beasiswa pertama" isi="Tentukan syarat datanya, lalu mahasiswa bisa mulai mendaftar." ke="/penyelenggara/beasiswa/baru" tombol="Buat beasiswa" />
      ) : (
        <LangkahBerikut judul="Tidak ada pendaftar yang menunggu" isi="Pendaftar baru akan muncul di sini secara otomatis." />
      )}
      <Angka
        isi={[
          ['Beasiswa', beasiswaSaya.length, '/penyelenggara/beasiswa'],
          ['Pendaftar menunggu', diproses.length, '/penyelenggara/pendaftar'],
          ['Pendaftar diterima', pendaftar.filter((p) => p.status === 'Diterima').length, '/penyelenggara/pendaftar'],
          ['Data diterbitkan', terbitan.length, '/penyelenggara/data'],
        ]}
      />
      <section className="flex flex-col gap-3">
        <h2 className={JUDUL_BAGIAN}>Transaksi penyelenggara ini</h2>
        <DaftarTransaksi daftar={transaksi.slice(0, 5)} kosong="Belum ada. Transaksi pertama terjadi saat Anda memeriksa dokumen atau menerbitkan sertifikat." />
      </section>
    </Halaman>
  );
}

export function BeasiswaPenyelenggara() {
  const { beasiswaSaya } = useApp();
  const { pendaftar } = useSeleksi();
  return (
    <Halaman
      judul="Beasiswa"
      deskripsi="Beasiswa yang dibuka akun ini."
      aksi={
        <Tautan ke="/penyelenggara/beasiswa/baru" className={TOMBOL_UTAMA}>
          Buat beasiswa
        </Tautan>
      }
    >
      {beasiswaSaya.length === 0 ? (
        <Kosong>Belum ada beasiswa. Mahasiswa bisa mendaftar setelah Anda membuatnya.</Kosong>
      ) : (
        <Daftar>
          {beasiswaSaya.map((b) => {
            const tutup = akhirHari(b.deadline);
            const jumlah = pendaftar.filter((p) => p.beasiswa.id === b.id);
            return (
              <li key={b.id} className="p-5 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                <div className="min-w-0">
                  <h2 className="text-[17px] font-semibold">{b.title}</h2>
                  <p className="text-[14px] text-redup">
                    Jenjang {b.level}, {tutup >= sekarangDetik() ? 'tutup' : 'sudah ditutup'} {formatTanggal(tutup)}
                  </p>
                  <p className="text-[14px] text-redup">Syarat: {b.requiredTypes.join(', ')}</p>
                </div>
                <p className="text-[14px] sm:text-right">
                  <span className="font-semibold">{jumlah.length} pendaftar</span>
                  <span className="block text-redup">{jumlah.filter((p) => p.status === 'Diterima').length} diterima</span>
                  {jumlah.length > 0 && (
                    <Tautan ke={`/penyelenggara/pendaftar?beasiswa=${b.id}`} className={`${TAUTAN} min-h-11 inline-flex items-center`}>
                      Lihat pendaftar
                    </Tautan>
                  )}
                </p>
              </li>
            );
          })}
        </Daftar>
      )}
    </Halaman>
  );
}

export function BuatBeasiswa() {
  const { dataTypes, sibuk, buatBeasiswa, notify } = useApp();
  const [title, setTitle] = useState('');
  const [level, setLevel] = useState('S1');
  const [deadline, setDeadline] = useState('');
  const [syarat, setSyarat] = useState<string[]>([]);

  const kirim = async (e: FormEvent) => {
    e.preventDefault();
    if (syarat.length === 0) {
      notify('Pilih minimal satu data yang disyaratkan.', 'warning');
      return;
    }
    const pindah = siapkanPindah();
    if (await buatBeasiswa({ title: title.trim(), level, deadline, requiredTypes: syarat })) {
      pindah('/penyelenggara/beasiswa');
    }
  };

  return (
    <Halaman
      judul="Buat beasiswa"
      kembali={['/penyelenggara/beasiswa', 'beasiswa']}
      deskripsi="Info beasiswa disimpan di server, jadi tidak ada transaksi. Beasiswa langsung terlihat oleh mahasiswa."
    >
      <form onSubmit={kirim} className={`${KARTU} max-w-xl`}>
        <label className={BIDANG}>
          <span className={LABEL}>Nama beasiswa</span>
          <input type="text" required pattern=".*\S.*" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Contoh: Beasiswa Prestasi 2027" className={INPUT} />
        </label>
        <div className="grid sm:grid-cols-2 gap-4">
          <label className={BIDANG}>
            <span className={LABEL}>Jenjang</span>
            <select value={level} onChange={(e) => setLevel(e.target.value)} className={INPUT}>
              {['D3', 'S1', 'S2', 'S3', 'S1 / S2', 'Riset'].map((j) => (
                <option key={j}>{j}</option>
              ))}
            </select>
          </label>
          <label className={BIDANG}>
            <span className={LABEL}>Hari terakhir pendaftaran</span>
            <input type="date" required min={tanggalHariIni()} value={deadline} onChange={(e) => setDeadline(e.target.value)} className={INPUT} />
          </label>
        </div>
        <fieldset>
          <legend className={LABEL}>Data yang disyaratkan</legend>
          {dataTypes
            .filter((d) => d.active)
            .map((d) => (
              <label key={d.id} className="min-h-11 flex items-center gap-3 text-[15px]">
                <input
                  type="checkbox"
                  checked={syarat.includes(d.name)}
                  onChange={(e) => setSyarat((s) => (e.target.checked ? [...s, d.name] : s.filter((x) => x !== d.name)))}
                  className="size-5 accent-navy"
                />
                {d.name}
              </label>
            ))}
        </fieldset>
        <button type="submit" disabled={sibuk} className={TOMBOL_UTAMA}>
          Buka pendaftaran
        </button>
      </form>
    </Halaman>
  );
}

export function DaftarPendaftar() {
  const { namaWallet } = useApp();
  const { pendaftar } = useSeleksi();
  const { query } = useLokasi();
  const [saring, setSaring] = useState<'Semua' | 'Diproses' | 'Diterima' | 'Ditolak'>('Semua');
  const idBeasiswa = query.get('beasiswa');
  const milik = pendaftar.filter((p) => !idBeasiswa || p.beasiswa.id === idBeasiswa);
  const tampil = milik.filter((p) => saring === 'Semua' || p.status === saring);

  return (
    <Halaman
      judul="Pendaftar"
      deskripsi={idBeasiswa && milik[0] ? `Hanya untuk ${milik[0].beasiswa.title}.` : 'Semua pendaftar ke beasiswa Anda.'}
      aksi={
        idBeasiswa && (
          <Tautan ke="/penyelenggara/pendaftar" className={TOMBOL_KEDUA}>
            Tampilkan semua beasiswa
          </Tautan>
        )
      }
    >
      <Saring nama="Status pendaftaran" pilihan={['Semua', 'Diproses', 'Diterima', 'Ditolak'] as const} aktif={saring} onPilih={setSaring} />
      {tampil.length === 0 ? (
        <Kosong>{milik.length === 0 ? 'Belum ada pendaftar.' : 'Tidak ada pendaftar dengan status ini.'}</Kosong>
      ) : (
        <Daftar>
          {tampil.map((p) => (
            <li key={p.app.id}>
              <Tautan ke={`/penyelenggara/pendaftar/${p.app.id}`} className="px-5 py-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 hover:bg-navy-muda -outline-offset-4!">
                <span className="min-w-0">
                  <span className="block text-[16px] font-semibold">{namaWallet(p.app.applicantWallet)}</span>
                  <span className="block text-[14px] text-redup">
                    {p.beasiswa.title}, {formatTanggal(p.app.submittedAt)}
                  </span>
                </span>
                <span className="flex flex-col sm:items-end gap-1 text-[14px] text-redup">
                  <StatusPendaftaran status={p.status} />
                  {p.valid} dari {p.app.credentialIds.length} dokumen VALID
                </span>
              </Tautan>
            </li>
          ))}
        </Daftar>
      )}
    </Halaman>
  );
}

export function RincianPendaftar({ id }: { id: string }) {
  const { students, offchain, sibuk, bukaDokumen, putuskan, namaWallet } = useApp();
  const { pendaftar, punyaIzin, periksaTerakhir } = useSeleksi();
  const p = pendaftar.find((x) => x.app.id === id);
  if (!p) return <TidakDitemukan ke="/penyelenggara/pendaftar" nama="daftar pendaftar" />;
  const s = students.find((x) => samaWallet(x.wallet, p.app.applicantWallet));

  return (
    <Halaman
      judul={namaWallet(p.app.applicantWallet)}
      kembali={['/penyelenggara/pendaftar', 'daftar pendaftar']}
      deskripsi={`Mendaftar ${p.beasiswa.title} pada ${formatTanggal(p.app.submittedAt)}.`}
      aksi={<StatusPendaftaran status={p.status} />}
    >
      <section className={KARTU}>
        <h2 className={JUDUL_BAGIAN}>Identitas</h2>
        <Rincian
          isi={[
            ['NIM', s?.nim || '-'],
            ['Program studi', s?.program || '-'],
            ['Kampus', s?.institution || '-'],
            ['Verifikasi kampus', <Status nada={s?.verified ? 'baik' : 'buruk'}>{s?.verified ? 'Terverifikasi' : 'Tidak terverifikasi'}</Status>],
            ['Wallet', p.app.applicantWallet, true],
          ]}
        />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className={JUDUL_BAGIAN}>Dokumen yang dilampirkan</h2>
        <Daftar>
          {p.lampiran.map((c) => {
            const izin = c.grants.find((g) => samaWallet(g.wallet, p.beasiswa.organizerWallet));
            const terakhir = periksaTerakhir(c);
            const boleh = punyaIzin(c);
            return (
              <li key={c.id} className="p-5 flex flex-wrap items-center gap-x-5 gap-y-4">
                <SidikJari hash={c.hashFull} className="w-14" />
                <div className="flex-1 min-w-52">
                  <h3 className="text-[16px] font-semibold">{c.title}</h3>
                  <p className="text-[14px] text-redup">
                    {c.issuer}, <span className="font-mono text-[13px]">{c.id}</span>
                  </p>
                  <p className={`text-[14px] ${boleh ? 'text-redup' : 'font-semibold text-bahaya'}`}>
                    {boleh && izin ? `Izin sampai ${formatTanggal(izin.expiresAt)}` : 'Izin sudah habis atau dicabut mahasiswa'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {c.status === 'Dicabut' && <StatusData status={c.status} />}
                  {terakhir ? <StatusHasil hasil={terakhir.result} /> : <Status nada="netral">Belum diperiksa</Status>}
                </div>
                <div className="w-full sm:w-auto flex gap-2">
                  <button
                    type="button"
                    disabled={!boleh || sibuk || !offchain.dokumen.includes(c.id)}
                    onClick={() => void bukaDokumen(c)}
                    className={TOMBOL_KEDUA}
                  >
                    Buka
                  </button>
                  {boleh && (
                    <Tautan ke={`/penyelenggara/periksa?id=${c.id}&pendaftar=${p.app.id}`} className={terakhir ? TOMBOL_KEDUA : TOMBOL_UTAMA}>
                      {terakhir ? 'Periksa lagi' : 'Periksa'}
                    </Tautan>
                  )}
                </div>
              </li>
            );
          })}
        </Daftar>
      </section>

      <section className={`${KARTU} items-start`}>
        <h2 className={JUDUL_BAGIAN}>Keputusan</h2>
        {p.status !== 'Diproses' ? (
          <>
            <p className={TEKS}>Pendaftaran ini sudah {p.status.toLowerCase()}. Mahasiswa bisa melihat hasilnya.</p>
            <button type="button" disabled={sibuk} onClick={() => void putuskan(p.app, 'Diproses')} className={TOMBOL_KEDUA}>
              Batalkan keputusan
            </button>
          </>
        ) : (
          <>
            <p className={TEKS}>
              {p.siapDiterima
                ? 'Semua dokumen VALID. Pendaftar bisa diterima.'
                : `Baru ${p.valid} dari ${p.app.credentialIds.length} dokumen yang VALID. Pendaftar baru bisa diterima setelah semuanya VALID.`}
            </p>
            <div className="flex flex-wrap gap-3">
              <button type="button" disabled={sibuk || !p.siapDiterima} onClick={() => void putuskan(p.app, 'Diterima')} className={TOMBOL_UTAMA}>
                Terima pendaftar
              </button>
              <button type="button" disabled={sibuk} onClick={() => void putuskan(p.app, 'Ditolak')} className={TOMBOL_BAHAYA}>
                Tolak pendaftar
              </button>
            </div>
          </>
        )}
      </section>
    </Halaman>
  );
}

const KOTAK_HASIL = { baik: 'bg-sukses-muda text-sukses', buruk: 'bg-bahaya-muda text-bahaya', awas: 'bg-awas-muda text-awas', netral: 'bg-navy-muda text-navy' };

export function PeriksaDokumen() {
  const { sc, credentials, sibuk, ambilDokumen, notify } = useApp();
  const { punyaIzin } = useSeleksi();
  const { query } = useLokasi();
  const terbuka = credentials.filter(punyaIzin);
  const [pilihan, setPilihan] = useState(query.get('id') ?? '');
  const [dipilih, setDipilih] = useState<{ nama: string; hash: string } | null>(null);
  const [hasil, setHasil] = useState<{ status: VerificationStatus; hash: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const data = terbuka.find((c) => c.id === pilihan) ?? terbuka[0];
  const idPendaftar = query.get('pendaftar');

  const kosongkan = () => {
    setDipilih(null);
    setHasil(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const pakaiFile = async (file: File | undefined) => {
    setDipilih(null);
    setHasil(null);
    if (!file) return;
    try {
      setDipilih({ nama: file.name, hash: await sha256HexFromFile(file) });
    } catch {
      notify('File tidak bisa dibaca.', 'error');
    }
  };

  const dariServer = async () => {
    kosongkan();
    const file = await ambilDokumen(data.id);
    if (file) await pakaiFile(file);
  };

  const periksa = async () => {
    if (!dipilih) return;
    setHasil(null);
    const status = await sc.catatVerifikasi(data.id, dipilih.hash);
    if (status) setHasil({ status, hash: dipilih.hash });
  };

  return (
    <Halaman
      judul="Periksa dokumen"
      kembali={idPendaftar ? [`/penyelenggara/pendaftar/${idPendaftar}`, 'pendaftar'] : undefined}
      deskripsi="Hash file dibandingkan oleh smart contract, dan hasilnya dicatat permanen."
    >
      {!data ? (
        <Kosong>Belum ada data yang bisa diperiksa. Mahasiswa harus memberi izin dulu.</Kosong>
      ) : (
        <>
          <section className={KARTU}>
            <label className={BIDANG}>
              <span className={LABEL}>1. Data yang diizinkan mahasiswa</span>
              <select
                value={data.id}
                onChange={(e) => {
                  setPilihan(e.target.value);
                  kosongkan();
                }}
                className={INPUT}
              >
                {terbuka.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.studentName}: {c.title} ({c.id})
                  </option>
                ))}
              </select>
            </label>
            <div className="grid sm:grid-cols-2 gap-4 items-end">
              <label className={BIDANG}>
                <span className={LABEL}>2. File yang dikirim pendaftar</span>
                <input ref={fileRef} type="file" onChange={(e) => void pakaiFile(e.target.files?.[0])} className={INPUT_FILE} />
              </label>
              <button type="button" disabled={sibuk} onClick={() => void dariServer()} className={TOMBOL_KEDUA}>
                Atau ambil file dari server
              </button>
            </div>
          </section>

          <section className="grid sm:grid-cols-2 gap-4">
            {(
              [
                ['Tercatat di blockchain', data.hashFull, data.title],
                ['File yang diperiksa', dipilih?.hash, dipilih?.nama],
              ] as const
            ).map(([judul, hash, nama]) => (
              <div key={judul} className={KARTU}>
                <h2 className="text-[16px] font-semibold">{judul}</h2>
                {hash ? (
                  <div className="flex gap-4">
                    <SidikJari hash={hash} className="w-24" />
                    <p className="min-w-0 text-[14px] break-words">
                      {nama}
                      <span className="block pt-1 font-mono text-[12px] leading-5 text-redup break-all">{hash}</span>
                    </p>
                  </div>
                ) : (
                  <p className={TEKS}>Belum ada file yang dipilih.</p>
                )}
              </div>
            ))}
          </section>

          <button type="button" disabled={sibuk || !dipilih} onClick={() => void periksa()} className={`${TOMBOL_UTAMA} sm:self-start`}>
            {sibuk ? 'Menunggu...' : '3. Periksa dan catat di blockchain'}
          </button>

          <div aria-live="polite">
            {hasil && (
              <section
                ref={(el) => el?.scrollIntoView({ block: 'center' })}
                data-hasil={hasil.status}
                className={`rounded-lg p-6 flex flex-col items-start gap-2 ${KOTAK_HASIL[HASIL[hasil.status].nada]}`}
              >
                <h2 className="text-[36px] leading-10 font-bold">{HASIL[hasil.status].label}</h2>
                <p className="text-[16px] leading-6">{HASIL[hasil.status].arti}</p>
                {idPendaftar && (
                  <Tautan ke={`/penyelenggara/pendaftar/${idPendaftar}`} className={TOMBOL_UTAMA}>
                    Kembali ke pendaftar
                  </Tautan>
                )}
              </section>
            )}
          </div>
        </>
      )}
    </Halaman>
  );
}

export function TerbitkanSertifikat() {
  const { dataTypes } = useApp();
  return (
    <HalamanTerbitkan
      dasar="/penyelenggara"
      judul="Terbitkan sertifikat"
      deskripsi="Catat sertifikat lomba atau kegiatan. Transkrip dan ijazah hanya bisa diterbitkan kampus."
      contoh="Contoh: Juara 1 Hackathon Nasional"
      dataTypes={dataTypes.filter((d) => d.active && !d.campusOnly)}
    />
  );
}
