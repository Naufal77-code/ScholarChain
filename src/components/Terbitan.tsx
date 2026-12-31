import { useRef, useState, type FormEvent } from 'react';
import { useApp } from '../app/AppContext';
import { samaWallet } from '../chain/scholarChain';
import { siapkanPindah, Tautan } from '../router';
import { BATAS_FILE } from '../server/api';
import type { DataTypeDef } from '../types/scholarchain';
import { formatTanggal, formatWaktu, sha256HexFromFile } from '../utils/crypto';
import { Daftar, Halaman, Kosong, Rincian, Saring, StatusData, StatusHasil } from './dasar';
import { TidakDitemukan } from './Gerbang';
import { SidikJari } from './SidikJari';
import { RiwayatData } from './Transaksi';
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
} from './ui';

// Halaman penerbitan yang dipakai Kampus dan Penyelenggara. `dasar` adalah awal alamatnya.

/** Data yang diterbitkan akun ini. */
export function useTerbitanSaya() {
  const { credentials, saya } = useApp();
  return credentials.filter((c) => samaWallet(c.issuerWallet, saya));
}

export function HalamanTerbitkan({
  dasar,
  judul,
  deskripsi,
  contoh,
  dataTypes,
}: {
  dasar: string;
  judul: string;
  deskripsi: string;
  contoh: string;
  dataTypes: DataTypeDef[];
}) {
  const { students, sibuk, terbitkan, notify } = useApp();
  const [wallet, setWallet] = useState('');
  const [idJenis, setIdJenis] = useState('');
  const [title, setTitle] = useState('');
  const [hash, setHash] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const terverifikasi = students.filter((s) => s.verified);
  const student = terverifikasi.find((s) => s.wallet === wallet) ?? terverifikasi[0];
  const dataType = dataTypes.find((d) => d.id === idJenis) ?? dataTypes[0];

  const pilihFile = async (file: File | undefined) => {
    setHash('');
    if (!file) return;
    if (file.size > BATAS_FILE) {
      if (fileRef.current) fileRef.current.value = '';
      notify('Ukuran file maksimal 10 MB.', 'warning');
      return;
    }
    try {
      setHash(await sha256HexFromFile(file));
    } catch {
      notify('File tidak bisa dibaca.', 'error');
    }
  };

  const kirim = async (e: FormEvent) => {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!student || !dataType || !file || !hash) return;
    const pindah = siapkanPindah();
    const id = await terbitkan({ student, dataType, title: title.trim(), hash, file });
    if (id) pindah(`${dasar}/data/${id}`);
  };

  return (
    <Halaman judul={judul} deskripsi={deskripsi}>
      {!student || !dataType ? (
        <Kosong>
          {!student ? 'Belum ada mahasiswa yang terverifikasi.' : 'Belum ada jenis data yang aktif. Minta Admin menambahkannya.'}
        </Kosong>
      ) : (
        <form onSubmit={kirim} className="grid lg:grid-cols-[1fr_18rem] gap-6 items-start">
          <div className={KARTU}>
            <label className={BIDANG}>
              <span className={LABEL}>Mahasiswa</span>
              <select value={student.wallet} onChange={(e) => setWallet(e.target.value)} className={INPUT}>
                {terverifikasi.map((s) => (
                  <option key={s.wallet} value={s.wallet}>
                    {s.nim ? `${s.name} (${s.nim})` : s.name}
                  </option>
                ))}
              </select>
              <span className="text-[14px] text-redup">Hanya mahasiswa yang sudah diverifikasi kampus.</span>
            </label>
            <label className={BIDANG}>
              <span className={LABEL}>Jenis data</span>
              <select value={dataType.id} onChange={(e) => setIdJenis(e.target.value)} className={INPUT}>
                {dataTypes.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
            <label className={BIDANG}>
              <span className={LABEL}>Judul dokumen</span>
              <input
                type="text"
                required
                pattern=".*\S.*"
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={contoh}
                className={INPUT}
              />
              <span className="text-[14px] text-redup">Judul terlihat publik. Jangan tulis nama atau NIM.</span>
            </label>
            <label className={BIDANG}>
              <span className={LABEL}>File dokumen, maksimal 10 MB</span>
              <input ref={fileRef} type="file" required onChange={(e) => void pilihFile(e.target.files?.[0])} className={INPUT_FILE} />
            </label>
            <button type="submit" disabled={sibuk || !hash} className={TOMBOL_UTAMA}>
              {sibuk ? 'Mengirim transaksi...' : 'Terbitkan ke blockchain'}
            </button>
          </div>
          <aside className="flex flex-col gap-3">
            <h2 className={JUDUL_BAGIAN}>Sidik jari file</h2>
            {hash ? (
              <>
                <SidikJari hash={hash} className="w-40" />
                <p className="font-mono text-[13px] leading-5 break-all text-redup">{hash}</p>
              </>
            ) : (
              <p className={TEKS}>Pilih file untuk melihat hash yang akan dicatat.</p>
            )}
            <p className="text-[14px] leading-5 text-redup">
              Yang masuk blockchain hanya hash, judul, dan jenisnya. File disimpan terenkripsi di server.
            </p>
          </aside>
        </form>
      )}
    </Halaman>
  );
}

export function HalamanDiterbitkan({ dasar }: { dasar: string }) {
  const { offchain } = useApp();
  const semua = useTerbitanSaya();
  const [cari, setCari] = useState('');
  const [saring, setSaring] = useState<'Semua' | 'Berlaku' | 'Dicabut'>('Semua');
  const kata = cari.trim().toLowerCase();
  const daftar = semua.filter(
    (c) =>
      (saring === 'Semua' || c.status === saring) &&
      [c.id, c.studentName, c.title, c.type].some((t) => t.toLowerCase().includes(kata))
  );

  return (
    <Halaman
      judul="Data diterbitkan"
      deskripsi="Semua data yang pernah Anda terbitkan. Buka salah satu untuk melihat rincian atau mencabutnya."
      aksi={
        <Tautan ke={`${dasar}/terbitkan`} className={TOMBOL_UTAMA}>
          Terbitkan data baru
        </Tautan>
      }
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <label className={`${BIDANG} w-full sm:w-80`}>
          <span className={LABEL}>Cari ID, nama, atau judul</span>
          <input type="search" value={cari} onChange={(e) => setCari(e.target.value)} className={INPUT} />
        </label>
        <Saring nama="Status data" pilihan={['Semua', 'Berlaku', 'Dicabut'] as const} aktif={saring} onPilih={setSaring} />
      </div>
      {daftar.length === 0 ? (
        <Kosong>{semua.length === 0 ? 'Belum ada data yang diterbitkan.' : 'Tidak ada data yang cocok.'}</Kosong>
      ) : (
        <Daftar>
          {daftar.map((c) => (
            <li key={c.id}>
              <Tautan ke={`${dasar}/data/${c.id}`} className="px-5 py-4 flex items-center gap-4 hover:bg-navy-muda -outline-offset-4!">
                <SidikJari hash={c.hashFull} className="w-12" />
                <span className="flex-1 min-w-0">
                  <span className="block text-[16px] font-semibold">{c.title}</span>
                  <span className="block text-[14px] text-redup">
                    {c.studentName}, {formatTanggal(c.issuedAt)}
                  </span>
                  <span className="block font-mono text-[13px] text-redup">{c.id}</span>
                </span>
                <span className="flex flex-col items-end gap-1 text-[13px]">
                  <StatusData status={c.status} />
                  {!offchain.dokumen.includes(c.id) && <span className="font-semibold text-awas">File belum ada</span>}
                </span>
              </Tautan>
            </li>
          ))}
        </Daftar>
      )}
    </Halaman>
  );
}

export function RincianDiterbitkan({ dasar, id }: { dasar: string; id: string }) {
  const { offchain, sibuk, bukaDokumen, unggahDokumen, cabutData } = useApp();
  const c = useTerbitanSaya().find((x) => x.id === id);
  const [alasan, setAlasan] = useState('');
  const [yakin, setYakin] = useState(false);
  if (!c) return <TidakDitemukan ke={`${dasar}/data`} nama="data diterbitkan" />;
  const adaFile = offchain.dokumen.includes(c.id);

  return (
    <Halaman
      judul={c.title}
      kembali={[`${dasar}/data`, 'data diterbitkan']}
      deskripsi={`Diterbitkan untuk ${c.studentName} pada ${formatWaktu(c.issuedAt)}.`}
      aksi={
        adaFile && (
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
              ...(c.status === 'Dicabut' ? ([['Alasan dicabut', c.note || 'Tidak ditulis']] as [string, string][]) : []),
              ['ID data', c.id, true],
              ['Jenis data', c.type],
              ['Hash SHA-256', c.hashFull, true],
              ['Wallet mahasiswa', c.studentWallet, true],
              ['File', adaFile ? 'Tersimpan terenkripsi di server' : 'Belum diunggah'],
            ]}
          />
        </div>
      </section>

      {!adaFile && (
        <section className={KARTU}>
          <h2 className={JUDUL_BAGIAN}>Unggah file</h2>
          <p className={TEKS}>Server hanya menerima file yang hash-nya sama dengan catatan di blockchain.</p>
          <label className={BIDANG}>
            <span className={LABEL}>File dokumen asli</span>
            <input
              type="file"
              disabled={sibuk}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void unggahDokumen(c, file);
              }}
              className={INPUT_FILE}
            />
          </label>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className={JUDUL_BAGIAN}>Hasil pemeriksaan</h2>
        {c.verifications.length === 0 ? (
          <Kosong>Belum pernah diperiksa penyelenggara.</Kosong>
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

      {c.status === 'Berlaku' && (
        <details className="bg-kertas border border-garis rounded-lg p-5 sm:p-6">
          <summary className={`${TAUTAN} min-h-11 content-center`}>Cabut data ini</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void cabutData(c, alasan.trim());
            }}
            className="pt-4 flex flex-col gap-4 max-w-xl"
          >
            <p className={TEKS}>
              Data yang dicabut tidak bisa diaktifkan lagi. Setiap pemeriksaan setelah ini menghasilkan DICABUT.
            </p>
            <label className={BIDANG}>
              <span className={LABEL}>Alasan, terlihat publik</span>
              <input
                type="text"
                required
                pattern=".*\S.*"
                maxLength={150}
                value={alasan}
                onChange={(e) => setAlasan(e.target.value)}
                placeholder="Contoh: Digantikan versi terbaru"
                className={INPUT}
              />
            </label>
            <label className="min-h-11 flex items-center gap-3 text-[15px]">
              <input type="checkbox" checked={yakin} onChange={(e) => setYakin(e.target.checked)} className="size-5 accent-navy" />
              Saya paham pencabutan tidak bisa dibatalkan.
            </label>
            <button type="submit" disabled={sibuk || !yakin} className={`${TOMBOL_BAHAYA} self-start`}>
              Cabut {c.id}
            </button>
          </form>
        </details>
      )}
    </Halaman>
  );
}
