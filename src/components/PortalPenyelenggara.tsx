import { useRef, useState } from 'react';
import { AlertTriangle, BadgeCheck, FileSearch, HelpCircle, SearchCheck, Trophy, XCircle } from 'lucide-react';
import { samaWallet } from '../chain/scholarChain';
import type {
  Application,
  ApplicationStatus,
  Credential,
  DataTypeDef,
  Issuer,
  Notify,
  Scholarship,
  Student,
  VerificationStatus,
} from '../types/scholarchain';
import { formatTanggal, sekarangDetik, sha256HexFromFile, shortenHash } from '../utils/crypto';
import { ApplicationBadge } from './ApplicationBadge';
import { IssuedTable } from './IssuedTable';
import { IssueForm, type IssuePayload } from './IssueForm';
import { ScholarshipForm, type ScholarshipPayload } from './ScholarshipForm';
import { INPUT, INPUT_FILE, JUDUL_KARTU, KARTU, LABEL, TH, TOMBOL_BAHAYA, TOMBOL_TEKS, TOMBOL_UTAMA } from './ui';

interface PortalPenyelenggaraProps {
  issuer: Issuer;
  students: Student[];
  credentials: Credential[];
  /** Semua jenis data yang aktif */
  dataTypes: DataTypeDef[];
  scholarships: Scholarship[];
  applications: Application[];
  dokumen: string[];
  sibuk: boolean;
  onOpen: (credential: Credential) => void;
  onUpload: (credential: Credential, file: File) => void;
  /** Mengambil dokumen dari server, null jika gagal */
  onFetch: (credentialId: string) => Promise<File | null>;
  onCreateScholarship: (payload: ScholarshipPayload) => Promise<boolean>;
  onDecide: (application: Application, status: ApplicationStatus) => void;
  onVerify: (credentialId: string, hash: string) => Promise<VerificationStatus | null>;
  onIssue: (payload: IssuePayload) => Promise<boolean>;
  onRevoke: (credential: Credential) => void;
  onNotify: Notify;
}

const HASIL: Record<
  VerificationStatus,
  { box: string; teks: string; icon: typeof BadgeCheck; label: string; arti: string }
> = {
  VALID: {
    box: 'border-success/30 bg-success-container',
    teks: 'text-on-success-container',
    icon: BadgeCheck,
    label: 'VALID',
    arti: 'File sama persis dengan yang diterbitkan, dan datanya masih berlaku.',
  },
  TIDAK_COCOK: {
    box: 'border-warning/30 bg-warning-container',
    teks: 'text-on-warning-container',
    icon: AlertTriangle,
    label: 'TIDAK COCOK',
    arti: 'File berbeda dari yang diterbitkan. Isinya mungkin diubah, atau filenya salah.',
  },
  DICABUT: {
    box: 'border-light-error/30 bg-light-error-container',
    teks: 'text-light-on-error-container',
    icon: XCircle,
    label: 'DICABUT',
    arti: 'File asli, tetapi sudah dicabut oleh penerbitnya.',
  },
  TIDAK_DITEMUKAN: {
    box: 'border-light-outline-variant bg-light-surface-container',
    teks: 'text-light-on-surface',
    icon: HelpCircle,
    label: 'TIDAK DITEMUKAN',
    arti: 'ID data tidak tercatat di blockchain.',
  },
};

export function PortalPenyelenggara({
  issuer,
  students,
  credentials,
  dataTypes,
  scholarships,
  applications,
  dokumen,
  sibuk,
  onOpen,
  onUpload,
  onFetch,
  onCreateScholarship,
  onDecide,
  onVerify,
  onIssue,
  onRevoke,
  onNotify,
}: PortalPenyelenggaraProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [verifyId, setVerifyId] = useState('');
  const [hash, setHash] = useState('');
  const [hasil, setHasil] = useState<{ id: string; status: VerificationStatus; hash: string } | null>(null);

  const kosongkanFile = () => {
    setHash('');
    setHasil(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleFile = async (file: File | undefined) => {
    setHash('');
    setHasil(null);
    if (!file) return;
    try {
      setHash(await sha256HexFromFile(file));
    } catch {
      onNotify('File tidak bisa dibaca.', 'error');
    }
  };

  const ambilDariServer = async () => {
    const id = verifyId.trim().toUpperCase();
    if (!id) {
      onNotify('Isi ID data terlebih dahulu.', 'warning');
      return;
    }
    kosongkanFile();
    const file = await onFetch(id);
    if (file) await handleFile(file);
  };

  const handleVerify = async () => {
    const id = verifyId.trim().toUpperCase();
    if (!id || !hash) {
      onNotify('Isi ID data dan pilih dokumennya terlebih dahulu.', 'warning');
      return;
    }
    setHasil(null);
    const status = await onVerify(id, hash);
    if (status) setHasil({ id, status, hash });
  };

  const pilihData = (id: string) => {
    setVerifyId(id);
    kosongkanFile();
    panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const punyaIzin = (c: Credential) =>
    c.grants.some((g) => samaWallet(g.wallet, issuer.wallet) && g.expiresAt >= sekarangDetik());
  const pemeriksaanTerakhir = (c: Credential) =>
    c.verifications.filter((v) => samaWallet(v.verifier, issuer.wallet)).at(-1);

  const dataTerbuka = credentials.filter(punyaIzin);
  const beasiswaSaya = scholarships.filter((s) => samaWallet(s.organizerWallet, issuer.wallet));
  const baris = applications.flatMap((app) => {
    const beasiswa = beasiswaSaya.find((s) => s.id === app.scholarshipId);
    if (!beasiswa) return [];
    const lampiran = credentials.filter((c) => app.credentialIds.includes(c.id));
    const siapDiterima =
      lampiran.length === app.credentialIds.length &&
      lampiran.every((c) => c.status === 'Berlaku' && pemeriksaanTerakhir(c)?.result === 'VALID');
    return lampiran.map((data, i) => ({
      app,
      beasiswa,
      data,
      siapDiterima,
      // Keputusan berlaku untuk satu pendaftaran, jadi selnya digabung untuk semua lampirannya
      barisKeputusan: i === 0 ? lampiran.length : 0,
    }));
  });
  const tampilan = hasil && HASIL[hasil.status];

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-headline text-[24px] leading-8 font-bold tracking-[-0.25px] text-light-on-surface">
          Portal Penyelenggara
        </h1>
        <p className="text-[14px] leading-5 text-light-on-surface-variant max-w-2xl">
          {issuer.name}. Tinjau pendaftar beasiswa, periksa keaslian dokumen, dan terbitkan sertifikat.
        </p>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div ref={panelRef} className={`${KARTU} xl:col-span-7 scroll-mt-20`}>
          <div className="flex items-center gap-2.5">
            <FileSearch className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
            <h2 className={JUDUL_KARTU}>Verifikasi Keaslian Data</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className={LABEL}>ID Data Pendaftar</span>
              <input
                type="text"
                value={verifyId}
                onChange={(e) => {
                  setVerifyId(e.target.value);
                  setHasil(null);
                }}
                placeholder="SC-2026-0891"
                list="data-berizin"
                className={`${INPUT} font-mono`}
              />
              <datalist id="data-berizin">
                {dataTerbuka.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.studentName})
                  </option>
                ))}
              </datalist>
            </label>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="file-pendaftar" className={LABEL}>
                Dokumen yang Diperiksa (wajib)
              </label>
              <input
                id="file-pendaftar"
                ref={fileRef}
                type="file"
                onChange={(e) => void handleFile(e.target.files?.[0])}
                className={INPUT_FILE}
              />
              <button
                type="button"
                disabled={sibuk}
                onClick={() => void ambilDariServer()}
                className={`${TOMBOL_TEKS} self-start`}
              >
                Atau pakai dokumen dari server
              </button>
              {hash && (
                <span title={hash} className="font-mono text-[12px] text-light-on-surface-variant">
                  Hash file: {shortenHash(hash, 8, 6)}
                </span>
              )}
            </div>
          </div>
          <button type="button" disabled={sibuk} onClick={() => void handleVerify()} className={TOMBOL_UTAMA}>
            <SearchCheck className="w-[18px] h-[18px]" aria-hidden="true" />
            <span>{sibuk ? 'Menunggu transaksi...' : 'Periksa dan Catat di Blockchain'}</span>
          </button>

          <div aria-live="polite">
            {hasil && tampilan ? (
              <div
                data-hasil={hasil.status}
                className={`rounded-xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${tampilan.box} ${tampilan.teks}`}
              >
                <div className="flex items-center gap-4">
                  <tampilan.icon className="w-9 h-9 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-[12px] font-semibold">Hasil untuk {hasil.id}</p>
                    <p className="font-display text-[28px] leading-tight font-bold">{tampilan.label}</p>
                  </div>
                </div>
                <div className="sm:text-right text-[13px] leading-5 max-w-sm">
                  <p>{tampilan.arti}</p>
                  <p className="font-mono text-[12px]">File: {shortenHash(hasil.hash)}</p>
                </div>
              </div>
            ) : (
              <p className="text-[13px] leading-5 text-light-on-surface-variant">
                Hasil dihitung oleh smart contract dan hanya bisa diperiksa selama izin dari mahasiswa masih berlaku.
              </p>
            )}
          </div>
        </div>

        <IssueForm
          className="xl:col-span-5"
          judul="Terbitkan Sertifikat"
          icon={<Trophy className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />}
          students={students}
          dataTypes={dataTypes.filter((d) => !d.campusOnly)}
          placeholderJudul="Contoh: Juara 1 Hackathon Nasional"
          sibuk={sibuk}
          onIssue={onIssue}
          onNotify={onNotify}
        />
      </div>

      <div className="flex flex-col gap-3">
        <h2 className={JUDUL_KARTU}>Pendaftar Beasiswa</h2>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                {['Pendaftar', 'Beasiswa', 'Data Lampiran', 'Izin', 'Pemeriksaan Terakhir', 'Aksi', 'Keputusan'].map((t) => (
                  <th key={t} scope="col" className={TH}>
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/70">
              {baris.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[14px] text-light-on-surface-variant">
                    Belum ada pendaftar untuk beasiswa Anda.
                  </td>
                </tr>
              )}
              {baris.map(({ app, beasiswa, data, siapDiterima, barisKeputusan }) => {
                const izin = punyaIzin(data);
                const terakhir = pemeriksaanTerakhir(data);
                return (
                  <tr key={`${app.id}-${data.id}`}>
                    <td className="px-4 py-3.5 text-[14px] whitespace-nowrap">
                      {data.studentName}
                      <span className="block text-[12px] text-light-on-surface-variant">
                        {formatTanggal(app.submittedAt)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-[14px]">{beasiswa.title}</td>
                    <td className="px-4 py-3.5 text-[14px]">
                      {data.title}
                      <span className="block font-mono text-[12px] text-light-on-surface-variant whitespace-nowrap">
                        {data.id}
                      </span>
                    </td>
                    <td className={`px-4 py-3.5 text-[12px] font-semibold whitespace-nowrap ${izin ? 'text-success' : 'text-light-error'}`}>
                      {izin ? 'Aktif' : 'Tidak ada'}
                    </td>
                    <td className="px-4 py-3.5 text-[12px] whitespace-nowrap">
                      {terakhir ? (
                        <>
                          <span className="font-semibold">{HASIL[terakhir.result].label}</span>
                          <span className="block text-light-on-surface-variant">{formatTanggal(terakhir.verifiedAt)}</span>
                        </>
                      ) : (
                        <span className="text-light-on-surface-variant">Belum diperiksa</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                      <button
                        type="button"
                        disabled={!izin || sibuk || !dokumen.includes(data.id)}
                        onClick={() => onOpen(data)}
                        className={TOMBOL_TEKS}
                      >
                        Buka
                      </button>
                      <button
                        type="button"
                        disabled={!izin}
                        onClick={() => pilihData(data.id)}
                        className="inline-flex items-center px-3 py-1.5 rounded-lg bg-light-primary-tint text-light-on-primary-tint hover:bg-light-secondary-container disabled:opacity-50 disabled:cursor-not-allowed text-[12px] font-semibold whitespace-nowrap cursor-pointer"
                      >
                        Periksa
                      </button>
                      </div>
                    </td>
                    {barisKeputusan > 0 && (
                      <td
                        rowSpan={barisKeputusan}
                        data-keputusan={app.id}
                        className="px-4 py-3.5 border-l border-light-outline-variant/70"
                      >
                        {app.status && app.status !== 'Diproses' ? (
                          <div className="flex items-center gap-3">
                            <ApplicationBadge status={app.status} />
                            <button
                              type="button"
                              disabled={sibuk}
                              onClick={() => onDecide(app, 'Diproses')}
                              className={TOMBOL_TEKS}
                            >
                              Batalkan
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={sibuk || !siapDiterima}
                                onClick={() => onDecide(app, 'Diterima')}
                                className="inline-flex items-center px-3 py-1.5 rounded-lg bg-success-container text-on-success-container hover:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed text-[12px] font-semibold cursor-pointer"
                              >
                                Terima
                              </button>
                              <button
                                type="button"
                                disabled={sibuk}
                                onClick={() => onDecide(app, 'Ditolak')}
                                className={TOMBOL_BAHAYA}
                              >
                                Tolak
                              </button>
                            </div>
                            {!siapDiterima && (
                              <span className="text-[12px] text-light-on-surface-variant">
                                Semua data harus VALID dulu
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <ScholarshipForm
        dataTypes={dataTypes}
        scholarships={beasiswaSaya}
        jumlahPendaftar={(id) => applications.filter((a) => a.scholarshipId === id).length}
        sibuk={sibuk}
        onCreate={onCreateScholarship}
        onNotify={onNotify}
      />

      <IssuedTable
        credentials={credentials.filter((c) => samaWallet(c.issuerWallet, issuer.wallet))}
        dokumen={dokumen}
        sibuk={sibuk}
        onOpen={onOpen}
        onUpload={onUpload}
        onRevoke={onRevoke}
      />
    </section>
  );
}
