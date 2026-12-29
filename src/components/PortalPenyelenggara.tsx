import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  Award,
  BadgeCheck,
  FileSearch,
  HelpCircle,
  SearchCheck,
  Trophy,
  XCircle,
} from 'lucide-react';
import type {
  Application,
  Credential,
  Student,
  ToastMessage,
  VerificationResult,
  VerificationStatus,
} from '../types/scholarchain';
import {
  sha256HexFromFile,
  sha256HexFromText,
  shortenHash,
} from '../utils/crypto';

interface PortalPenyelenggaraProps {
  students: Student[];
  credentials: Credential[];
  applications: Application[];
  onIssueCertificate: (payload: {
    studentId: string;
    type: string;
    title: string;
    hashFull: string;
    fileName?: string;
    issuer: string;
    issuerCategory: 'Kampus' | 'Penyelenggara';
  }) => void;
  onNotify: (text: string, tone?: ToastMessage['tone']) => void;
}

const DEFAULT_RESULT: VerificationResult = {
  status: 'VALID',
  credentialId: 'SC-2026-0891',
  onChainHash: '0x9f8a7c2d6e51b390a4d12f88c340b712e9a45c61d2f0e8a1b7c39d52e41b4c21',
  description: 'Hash dokumen cocok 100% dengan catatan on-chain.',
  issuer: 'Institut Teknologi Bandung',
  title: 'Transkrip Nilai Semester 6',
};

const RESULT_STYLES: Record<
  VerificationStatus,
  {
    box: string;
    icon: typeof BadgeCheck;
    iconColor: string;
    textColor: string;
    label: string;
  }
> = {
  VALID: {
    box: 'border-success/30 bg-success-container',
    icon: BadgeCheck,
    iconColor: 'text-on-success-container',
    textColor: 'text-on-success-container',
    label: 'VALID',
  },
  TIDAK_COCOK: {
    box: 'border-warning/30 bg-warning-container',
    icon: AlertTriangle,
    iconColor: 'text-on-warning-container',
    textColor: 'text-on-warning-container',
    label: 'TIDAK_COCOK',
  },
  DICABUT: {
    box: 'border-light-error/30 bg-light-error-container',
    icon: XCircle,
    iconColor: 'text-light-on-error-container',
    textColor: 'text-light-on-error-container',
    label: 'DICABUT',
  },
  TIDAK_DITEMUKAN: {
    box: 'border-light-outline-variant bg-light-surface-container',
    icon: HelpCircle,
    iconColor: 'text-light-on-surface-variant',
    textColor: 'text-light-on-surface',
    label: 'TIDAK_DITEMUKAN',
  },
};

export function PortalPenyelenggara({
  students,
  credentials,
  applications,
  onIssueCertificate,
  onNotify,
}: PortalPenyelenggaraProps) {
  const verifierRef = useRef<HTMLDivElement>(null);
  const verifyFileInputRef = useRef<HTMLInputElement>(null);
  const certFileInputRef = useRef<HTMLInputElement>(null);

  // Verifier state
  const [verifyId, setVerifyId] = useState('SC-2026-0891');
  const [verifyFile, setVerifyFile] = useState<File | null>(null);
  const [verifyFileHash, setVerifyFileHash] = useState<string | null>(null);
  const [isHashingVerify, setIsHashingVerify] = useState(false);
  const [result, setResult] = useState<VerificationResult>(() => {
    const initial = credentials.find((c) => c.id === 'SC-2026-0891');
    if (!initial) return DEFAULT_RESULT;
    if (initial.status === 'Dicabut') {
      return {
        status: 'DICABUT',
        credentialId: initial.id,
        onChainHash: initial.hashFull,
        description: 'Data akademik ini telah dicabut oleh penerbit resmi.',
        issuer: initial.issuer,
        title: initial.title,
      };
    }
    return {
      status: 'VALID',
      credentialId: initial.id,
      onChainHash: initial.hashFull,
      description: 'Hash dokumen cocok 100% dengan catatan on-chain.',
      issuer: initial.issuer,
      title: initial.title,
    };
  });

  // Issue certificate state
  const [certWallet, setCertWallet] = useState(students[0]?.wallet ?? '');
  const [certTitle, setCertTitle] = useState('');
  const [certFile, setCertFile] = useState<File | null>(null);
  const [certHash, setCertHash] = useState<string | null>(null);
  const [isHashingCert, setIsHashingCert] = useState(false);

  const runLiveVerification = (targetId: string, uploadedHash: string | null) => {
    const cleanId = targetId.trim().toUpperCase();
    const cred = credentials.find((c) => c.id.toUpperCase() === cleanId);

    if (!cred) {
      setResult({
        status: 'TIDAK_DITEMUKAN',
        credentialId: cleanId || '-',
        onChainHash: 'Tidak tercatat',
        checkedHash: uploadedHash ?? undefined,
        description: `ID data ${cleanId || '(kosong)'} tidak ditemukan pada registri blockchain.`,
      });
      return;
    }

    if (cred.status === 'Dicabut') {
      setResult({
        status: 'DICABUT',
        credentialId: cred.id,
        onChainHash: cred.hashFull,
        description: 'Data akademik ini telah dicabut oleh penerbit resmi.',
        issuer: cred.issuer,
        title: cred.title,
      });
      return;
    }

    if (uploadedHash && uploadedHash.toLowerCase() !== cred.hashFull.toLowerCase()) {
      setResult({
        status: 'TIDAK_COCOK',
        credentialId: cred.id,
        onChainHash: cred.hashFull,
        checkedHash: uploadedHash,
        description: 'Hash file pendaftar berbeda dengan hash asli di blockchain.',
        issuer: cred.issuer,
        title: cred.title,
      });
      return;
    }

    setResult({
      status: 'VALID',
      credentialId: cred.id,
      onChainHash: cred.hashFull,
      checkedHash: uploadedHash ?? undefined,
      description: 'Hash dokumen cocok 100% dengan catatan on-chain.',
      issuer: cred.issuer,
      title: cred.title,
    });
  };

  const applyTestPreset = (preset: 'VALID' | 'TIDAK_COCOK' | 'DICABUT') => {
    setVerifyFile(null);
    setVerifyFileHash(null);
    if (verifyFileInputRef.current) verifyFileInputRef.current.value = '';

    if (preset === 'VALID') {
      const target = credentials.find((c) => c.status === 'Berlaku') ?? credentials[0];
      setVerifyId(target?.id ?? 'SC-2026-0891');
      setResult({
        status: 'VALID',
        credentialId: target?.id ?? 'SC-2026-0891',
        onChainHash: target?.hashFull ?? DEFAULT_RESULT.onChainHash,
        description: 'Hash dokumen cocok 100% dengan catatan on-chain.',
        issuer: target?.issuer,
        title: target?.title,
      });
    } else if (preset === 'TIDAK_COCOK') {
      const target = credentials.find((c) => c.id === verifyId.trim()) ?? credentials[0];
      if (target) setVerifyId(target.id);
      setResult({
        status: 'TIDAK_COCOK',
        credentialId: target?.id ?? 'SC-2026-0875',
        onChainHash: target?.hashFull ?? DEFAULT_RESULT.onChainHash,
        checkedHash: '0xa1b2c3d400009999888877776666555544443333222211110000fedcba987654',
        description: 'Hash file pendaftar berbeda dengan hash asli di blockchain.',
        issuer: target?.issuer,
        title: target?.title,
      });
    } else {
      const revoked = credentials.find((c) => c.status === 'Dicabut');
      setVerifyId(revoked?.id ?? 'SC-2026-0412');
      setResult({
        status: 'DICABUT',
        credentialId: revoked?.id ?? 'SC-2026-0412',
        onChainHash:
          revoked?.hashFull ??
          '0x5d01b6c9e42a78f3d1904b6e8c25a7f1d9340e6b2a85c1f7d4092b63e58a9e33',
        description: 'Data akademik ini telah dicabut oleh penerbit resmi.',
        issuer: revoked?.issuer,
        title: revoked?.title,
      });
    }
  };

  const handleVerifyFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setVerifyFile(file);
    if (!file) {
      setVerifyFileHash(null);
      return;
    }
    setIsHashingVerify(true);
    try {
      const hex = await sha256HexFromFile(file);
      setVerifyFileHash(hex);
    } catch {
      onNotify('Gagal menghitung hash SHA-256 dari file pendaftar.', 'error');
    } finally {
      setIsHashingVerify(false);
    }
  };

  const handleCertFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setCertFile(file);
    if (!file) {
      setCertHash(null);
      return;
    }
    setIsHashingCert(true);
    try {
      const hex = await sha256HexFromFile(file);
      setCertHash(hex);
    } catch {
      onNotify('Gagal menghitung hash SHA-256 dari file sertifikat.', 'error');
    } finally {
      setIsHashingCert(false);
    }
  };

  const handleIssueCertSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!certWallet.trim() || !certTitle.trim()) {
      onNotify('Lengkapi wallet peserta dan nama lomba terlebih dahulu.', 'warning');
      return;
    }

    const matchedStudent = students.find(
      (s) => s.wallet.toLowerCase() === certWallet.trim().toLowerCase()
    );
    if (!matchedStudent) {
      onNotify(
        'Alamat wallet peserta tidak ditemukan dalam daftar mahasiswa simulasi. Pilih dari saran yang tersedia.',
        'warning'
      );
      return;
    }

    const finalHash =
      certHash ??
      (await sha256HexFromText(`${certWallet.trim()}|${certTitle.trim()}|${Date.now()}`));

    onIssueCertificate({
      studentId: matchedStudent.id,
      type: 'Sertifikat Lomba',
      title: certTitle.trim(),
      hashFull: finalHash,
      fileName: certFile?.name,
      issuer: 'Puspresnas Kemendikbudristek',
      issuerCategory: 'Penyelenggara',
    });

    setCertTitle('');
    setCertFile(null);
    setCertHash(null);
    if (certFileInputRef.current) certFileInputRef.current.value = '';
  };

  const handleInspectApplicant = (app: Application) => {
    setVerifyId(app.credentialId);
    setVerifyFile(null);
    setVerifyFileHash(null);
    if (verifyFileInputRef.current) verifyFileInputRef.current.value = '';
    runLiveVerification(app.credentialId, null);
    verifierRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    onNotify(`Memeriksa keaslian dokumen ${app.credentialId} milik ${app.applicantName}.`, 'info');
  };

  const style = RESULT_STYLES[result.status];
  const ResultIcon = style.icon;

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-headline text-[24px] leading-8 font-bold tracking-[-0.25px] text-light-on-surface">
          Portal Penyelenggara
        </h1>
        <p className="text-[14px] leading-5 text-light-on-surface-variant max-w-2xl">
          Terbitkan sertifikat lomba, tinjau pendaftar beasiswa, dan verifikasi keaslian hash dokumen pendaftar.
        </p>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Panel Verifikasi Keaslian Data (7 cols) */}
        <div
          ref={verifierRef}
          className="xl:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 sm:p-6 flex flex-col gap-4 scroll-mt-20"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <FileSearch className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
              <h2 className="font-headline text-[20px] leading-7 font-semibold text-light-on-surface">
                Verifikasi Keaslian Data
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => applyTestPreset('VALID')}
                className="px-2.5 py-1 rounded-md bg-success-container text-on-success-container hover:opacity-90 text-[12px] font-semibold transition-opacity cursor-pointer whitespace-nowrap"
              >
                Uji VALID
              </button>
              <button
                type="button"
                onClick={() => applyTestPreset('TIDAK_COCOK')}
                className="px-2.5 py-1 rounded-md bg-warning-container text-on-warning-container hover:opacity-90 text-[12px] font-semibold transition-opacity cursor-pointer whitespace-nowrap"
              >
                Uji TIDAK_COCOK
              </button>
              <button
                type="button"
                onClick={() => applyTestPreset('DICABUT')}
                className="px-2.5 py-1 rounded-md bg-light-error-container text-light-on-error-container hover:opacity-90 text-[12px] font-semibold transition-opacity cursor-pointer whitespace-nowrap"
              >
                Uji DICABUT
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-light-on-surface">
                ID Data Pendaftar
              </span>
              <input
                type="text"
                value={verifyId}
                onChange={(e) => setVerifyId(e.target.value)}
                placeholder="SC-2026-0891"
                list="credential-ids"
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-mono text-[13px] text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
              <datalist id="credential-ids">
                {credentials.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.studentName})
                  </option>
                ))}
              </datalist>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-light-on-surface">
                Upload File Pendaftar (Opsional)
              </span>
              <input
                ref={verifyFileInputRef}
                type="file"
                onChange={handleVerifyFileChange}
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-2.5 py-2 text-[13px] text-light-on-surface file:mr-2.5 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-[12px] file:font-semibold file:bg-light-primary-tint file:text-light-on-primary-tint cursor-pointer"
              />
              {verifyFile && (
                <span className="font-mono text-[12px] text-light-on-surface-variant truncate">
                  {isHashingVerify
                    ? 'Menghitung SHA-256...'
                    : `Hash file: ${shortenHash(verifyFileHash ?? '', 8, 6)}`}
                </span>
              )}
            </label>
          </div>

          <button
            type="button"
            disabled={isHashingVerify}
            onClick={() => runLiveVerification(verifyId, verifyFileHash)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 text-[14px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary min-h-[42px] cursor-pointer"
          >
            <SearchCheck className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
            <span>Cek Kecocokan Hash</span>
          </button>

          {/* Hasil Badge Besar */}
          <div
            role="status"
            aria-live="polite"
            className={`rounded-xl border p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${style.box}`}
          >
            <div className="flex items-center gap-4 min-w-0">
              <ResultIcon
                className={`w-9 h-9 shrink-0 ${style.iconColor}`}
                aria-hidden="true"
              />
              <div className="flex flex-col min-w-0">
                <span className={`text-[12px] font-semibold ${style.textColor}`}>
                  Hasil Verifikasi Blockchain
                </span>
                <span
                  className={`font-display text-[28px] sm:text-[36px] leading-tight font-bold tracking-[-0.5px] ${style.textColor}`}
                >
                  {style.label}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:items-end gap-1 min-w-0 max-w-sm">
              <span className={`text-[13px] leading-5 sm:text-right ${style.textColor}`}>
                {result.description}
              </span>
              <span
                title={result.onChainHash}
                className={`font-mono text-[12px] tabular-nums ${style.textColor}`}
              >
                On-chain:{' '}
                {result.onChainHash.startsWith('0x')
                  ? shortenHash(result.onChainHash, 6, 4)
                  : result.onChainHash}
              </span>
              {result.checkedHash && (
                <span
                  title={result.checkedHash}
                  className={`font-mono text-[12px] tabular-nums opacity-85 ${style.textColor}`}
                >
                  File uji: {shortenHash(result.checkedHash, 6, 4)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Form Terbitkan Sertifikat Lomba (5 cols) */}
        <form
          onSubmit={handleIssueCertSubmit}
          className="xl:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 sm:p-6 flex flex-col gap-4"
        >
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
            <h2 className="font-headline text-[20px] leading-7 font-semibold text-light-on-surface">
              Terbitkan Sertifikat Lomba
            </h2>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-light-on-surface">
              Wallet Address Peserta
            </span>
            <input
              type="text"
              value={certWallet}
              onChange={(e) => setCertWallet(e.target.value)}
              placeholder="0x1234...5678"
              list="student-wallets"
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-mono text-[13px] text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
            <datalist id="student-wallets">
              {students.map((s) => (
                <option key={s.id} value={s.wallet}>
                  {s.name}
                </option>
              ))}
            </datalist>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-light-on-surface">
              Nama Lomba &amp; Predikat
            </span>
            <input
              type="text"
              value={certTitle}
              onChange={(e) => setCertTitle(e.target.value)}
              placeholder="Juara 1 Hackathon Nasional 2026"
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 text-[14px] text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-light-on-surface">
              File Sertifikat (PDF)
            </span>
            <input
              ref={certFileInputRef}
              type="file"
              onChange={handleCertFileChange}
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-2.5 py-2 text-[13px] text-light-on-surface file:mr-2.5 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-[12px] file:font-semibold file:bg-light-primary-tint file:text-light-on-primary-tint cursor-pointer"
            />
            {certFile && (
              <span className="font-mono text-[12px] text-light-on-surface-variant truncate">
                {isHashingCert
                  ? 'Menghitung SHA-256...'
                  : `Hash: ${shortenHash(certHash ?? '', 8, 6)}`}
              </span>
            )}
          </label>

          <button
            type="submit"
            disabled={isHashingCert}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 text-[14px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary min-h-[42px] cursor-pointer"
          >
            <Award className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
            <span>Terbitkan Sertifikat</span>
          </button>
        </form>
      </div>

      {/* Daftar Pendaftar Beasiswa */}
      <div className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-headline text-[20px] leading-7 font-semibold text-light-on-surface">
            Daftar Pendaftar Beasiswa
          </h2>
          <span className="text-[12px] font-semibold text-light-on-surface-variant tabular-nums">
            {applications.length} Pendaftar
          </span>
        </div>

        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th
                    scope="col"
                    className="px-4 py-3 text-[12px] font-semibold text-light-on-surface-variant whitespace-nowrap"
                  >
                    Pendaftar
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-[12px] font-semibold text-light-on-surface-variant whitespace-nowrap"
                  >
                    Program Beasiswa
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-[12px] font-semibold text-light-on-surface-variant whitespace-nowrap"
                  >
                    ID Data Lampiran
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-[12px] font-semibold text-light-on-surface-variant whitespace-nowrap"
                  >
                    Tanggal
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-right text-[12px] font-semibold text-light-on-surface-variant whitespace-nowrap"
                  >
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant/70">
                {applications.map((app) => (
                  <tr
                    key={app.id}
                    className="hover:bg-light-surface-container-low/60 transition-colors"
                  >
                    <td className="px-4 py-3.5 text-[14px] text-light-on-surface whitespace-nowrap">
                      {app.applicantName}
                    </td>
                    <td className="px-4 py-3.5 text-[14px] text-light-on-surface">
                      {app.scholarshipTitle}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[12px] text-light-on-surface tabular-nums whitespace-nowrap">
                      {app.credentialId}
                    </td>
                    <td className="px-4 py-3.5 text-[13px] text-light-on-surface-variant tabular-nums whitespace-nowrap">
                      {app.submittedDate}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleInspectApplicant(app)}
                        className="inline-flex items-center px-3 py-1.5 rounded-lg bg-light-primary-tint text-light-on-primary-tint hover:bg-light-secondary-container text-[12px] font-semibold transition-colors duration-150 cursor-pointer"
                      >
                        Periksa Keaslian
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
