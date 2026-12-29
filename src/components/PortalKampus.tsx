import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  BadgeCheck,
  Check,
  Copy,
  FileUp,
  Search,
  Send,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type {
  Credential,
  DataTypeDef,
  Student,
  ToastMessage,
} from '../types/scholarchain';
import {
  copyToClipboard,
  sha256HexFromFile,
  sha256HexFromText,
  shortenHash,
} from '../utils/crypto';

interface PortalKampusProps {
  students: Student[];
  credentials: Credential[];
  dataTypes: DataTypeDef[];
  onVerifyStudent: (wallet: string, nimAndProgram: string) => void;
  onIssueCredential: (payload: {
    studentId: string;
    type: string;
    title: string;
    hashFull: string;
    fileName?: string;
    issuer: string;
    issuerCategory: 'Kampus' | 'Penyelenggara';
  }) => void;
  onRevokeCredential: (credentialId: string) => void;
  onNotify: (text: string, tone?: ToastMessage['tone']) => void;
}

export function PortalKampus({
  students,
  credentials,
  dataTypes,
  onVerifyStudent,
  onIssueCredential,
  onRevokeCredential,
  onNotify,
}: PortalKampusProps) {
  // Form 1: Verifikasi Mahasiswa
  const [selectedVerifyStudentId, setSelectedVerifyStudentId] = useState(
    students[0]?.id ?? ''
  );
  const [verifyWallet, setVerifyWallet] = useState(students[0]?.wallet ?? '');
  const [verifyNimProgram, setVerifyNimProgram] = useState(
    students[0] ? `${students[0].nim} — ${students[0].program}` : ''
  );

  // Form 2: Terbitkan Data Akademik
  const availableDataTypes = useMemo(() => {
    const active = dataTypes.filter((dt) => dt.active);
    return active.length > 0 ? active : dataTypes;
  }, [dataTypes]);

  const [issueStudentId, setIssueStudentId] = useState(students[0]?.id ?? '');
  const [issueType, setIssueType] = useState(availableDataTypes[0]?.name ?? 'Transkrip Nilai');
  const [issueTitle, setIssueTitle] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [hashPreview, setHashPreview] = useState<string>(
    '0x9f8a7c2d6e51b390a4d12f88c340b712e9a45c61d2f0e8a1b7c39d52e41b4c21'
  );
  const [isHashing, setIsHashing] = useState(false);

  // Search table
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!availableDataTypes.some((dt) => dt.name === issueType)) {
      setIssueType(availableDataTypes[0]?.name ?? 'Transkrip Nilai');
    }
  }, [availableDataTypes, issueType]);

  // Compute live preview hash when metadata changes (without uploaded file)
  useEffect(() => {
    if (selectedFile) return;
    let cancelled = false;
    const stu = students.find((s) => s.id === issueStudentId);
    const seed = `${stu?.wallet ?? ''}|${issueType}|${issueTitle.trim() || issueType}`;
    sha256HexFromText(seed).then((hex) => {
      if (!cancelled) setHashPreview(hex);
    });
    return () => {
      cancelled = true;
    };
  }, [issueStudentId, issueType, issueTitle, selectedFile, students]);

  const handleSelectVerifyStudent = (studentId: string) => {
    setSelectedVerifyStudentId(studentId);
    const found = students.find((s) => s.id === studentId);
    if (found) {
      setVerifyWallet(found.wallet);
      setVerifyNimProgram(`${found.nim} — ${found.program}`);
    }
  };

  const handleVerifySubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!verifyWallet.trim()) {
      onNotify('Masukkan alamat wallet mahasiswa terlebih dahulu.', 'warning');
      return;
    }
    onVerifyStudent(verifyWallet.trim(), verifyNimProgram.trim());
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setSelectedFile(file);
    if (!file) return;
    setIsHashing(true);
    try {
      const hex = await sha256HexFromFile(file);
      setHashPreview(hex);
    } catch {
      onNotify('Gagal menghitung hash SHA-256 dari file.', 'error');
    } finally {
      setIsHashing(false);
    }
  };

  const handleIssueSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!issueStudentId) {
      onNotify('Pilih mahasiswa penerima terlebih dahulu.', 'warning');
      return;
    }
    const finalTitle =
      issueTitle.trim() ||
      (selectedFile ? `${issueType} — ${selectedFile.name.replace(/\.[^/.]+$/, '')}` : issueType);

    onIssueCredential({
      studentId: issueStudentId,
      type: issueType,
      title: finalTitle,
      hashFull: hashPreview,
      fileName: selectedFile?.name,
      issuer: 'Institut Teknologi Bandung',
      issuerCategory: 'Kampus',
    });

    setIssueTitle('');
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const campusHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = credentials.filter((c) => c.issuerCategory === 'Kampus');
    if (!q) return list;
    return list.filter(
      (c) =>
        c.id.toLowerCase().includes(q) ||
        c.studentName.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.status.toLowerCase().includes(q)
    );
  }, [credentials, searchQuery]);

  const handleCopy = async (cred: Credential) => {
    const ok = await copyToClipboard(cred.hashFull);
    if (ok) {
      setCopiedId(cred.id);
      setTimeout(() => setCopiedId((prev) => (prev === cred.id ? null : prev)), 1800);
      onNotify(`Hash ${shortenHash(cred.hashFull)} disalin ke papan klip`, 'info');
    }
  };

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-headline text-[24px] leading-8 font-bold tracking-[-0.25px] text-light-on-surface">
          Portal Kampus
        </h1>
        <p className="text-[14px] leading-5 text-light-on-surface-variant max-w-2xl">
          Verifikasi identitas mahasiswa, terbitkan data akademik ter-hash SHA-256 ke blockchain, dan kelola pencabutan data.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form Verifikasi Mahasiswa */}
        <form
          onSubmit={handleVerifySubmit}
          className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 sm:p-6 flex flex-col gap-4"
        >
          <div className="flex items-center gap-2.5">
            <UserCheck className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
            <h2 className="font-headline text-[20px] leading-7 font-semibold text-light-on-surface">
              Verifikasi Mahasiswa
            </h2>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-light-on-surface">
              Pilih Mahasiswa Terdaftar
            </span>
            <select
              value={selectedVerifyStudentId}
              onChange={(e) => handleSelectVerifyStudent(e.target.value)}
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 text-[14px] text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            >
              {students.map((stu) => (
                <option key={stu.id} value={stu.id}>
                  {stu.name} ({stu.verified ? 'Terverifikasi' : 'Belum Diverifikasi'})
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-light-on-surface">
              Alamat Wallet Mahasiswa
            </span>
            <input
              type="text"
              value={verifyWallet}
              onChange={(e) => setVerifyWallet(e.target.value)}
              placeholder="0x..."
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-mono text-[13px] text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-light-on-surface">
              NIM &amp; Program Studi
            </span>
            <input
              type="text"
              value={verifyNimProgram}
              onChange={(e) => setVerifyNimProgram(e.target.value)}
              placeholder="13522048 — S1 Teknik Informatika"
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 text-[14px] text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </label>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-light-primary text-light-on-primary hover:bg-light-primary-container text-[14px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary min-h-[42px] cursor-pointer"
          >
            <BadgeCheck className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
            <span>Verifikasi Identitas</span>
          </button>
        </form>

        {/* Form Terbitkan Data Akademik */}
        <form
          onSubmit={handleIssueSubmit}
          className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 sm:p-6 flex flex-col gap-4"
        >
          <div className="flex items-center gap-2.5">
            <FileUp className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
            <h2 className="font-headline text-[20px] leading-7 font-semibold text-light-on-surface">
              Terbitkan Data Akademik
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-light-on-surface">
                Pilih Mahasiswa
              </span>
              <select
                value={issueStudentId}
                onChange={(e) => setIssueStudentId(e.target.value)}
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 text-[14px] text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                {students.map((stu) => (
                  <option key={stu.id} value={stu.id}>
                    {stu.name} ({stu.wallet})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-light-on-surface">
                Jenis Data Akademik
              </span>
              <select
                value={issueType}
                onChange={(e) => setIssueType(e.target.value)}
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 text-[14px] text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                {availableDataTypes.map((dt) => (
                  <option key={dt.id} value={dt.name}>
                    {dt.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-light-on-surface">
              Judul Dokumen (Opsional)
            </span>
            <input
              type="text"
              value={issueTitle}
              onChange={(e) => setIssueTitle(e.target.value)}
              placeholder="Contoh: Transkrip Nilai Semester 7"
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 text-[14px] text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-light-on-surface">
              Upload File untuk Di-Hash (SHA-256 Nyata)
            </span>
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileChange}
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-[13px] text-light-on-surface file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-[12px] file:font-semibold file:bg-light-primary-tint file:text-light-on-primary-tint hover:file:bg-light-secondary-container cursor-pointer"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <span className="font-mono text-[12px] text-light-on-surface-variant tabular-nums truncate">
                {isHashing
                  ? 'Menghitung SHA-256...'
                  : `Pratinjau SHA-256: ${shortenHash(hashPreview, 12, 8)}`}
              </span>
              {selectedFile && (
                <span className="text-[12px] font-medium text-light-primary truncate">
                  {selectedFile.name}
                </span>
              )}
            </div>
          </label>

          <button
            type="submit"
            disabled={isHashing}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 text-[14px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary min-h-[42px] cursor-pointer"
          >
            <Send className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
            <span>Terbitkan Data ke Blockchain</span>
          </button>
        </form>
      </div>

      {/* Tabel Riwayat Data Diterbitkan */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-headline text-[20px] leading-7 font-semibold text-light-on-surface">
            Riwayat Data Diterbitkan
          </h2>
          <div className="relative w-full sm:w-72">
            <Search
              className="w-4 h-4 text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari ID, nama, atau dokumen..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-[13px] text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </div>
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
                    ID Data
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-[12px] font-semibold text-light-on-surface-variant whitespace-nowrap"
                  >
                    Mahasiswa
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-[12px] font-semibold text-light-on-surface-variant whitespace-nowrap"
                  >
                    Jenis Data
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-[12px] font-semibold text-light-on-surface-variant whitespace-nowrap"
                  >
                    Hash
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-[12px] font-semibold text-light-on-surface-variant whitespace-nowrap"
                  >
                    Status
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
                {campusHistory.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-[14px] text-light-on-surface-variant"
                    >
                      Tidak ditemukan data akademik yang cocok dengan pencarian.
                    </td>
                  </tr>
                ) : (
                  campusHistory.map((cred) => {
                    const isActive = cred.status === 'Berlaku';
                    const isCopied = copiedId === cred.id;
                    return (
                      <tr
                        key={cred.id}
                        className="hover:bg-light-surface-container-low/60 transition-colors"
                      >
                        <td className="px-4 py-3.5 font-mono text-[12px] text-light-on-surface tabular-nums whitespace-nowrap">
                          {cred.id}
                        </td>
                        <td className="px-4 py-3.5 text-[14px] text-light-on-surface whitespace-nowrap">
                          {cred.studentName}
                        </td>
                        <td className="px-4 py-3.5 text-[14px] text-light-on-surface">
                          {cred.title}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-[12px] text-light-on-surface-variant tabular-nums whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <span title={cred.hashFull}>
                              {shortenHash(cred.hashFull, 6, 4)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(cred)}
                              aria-label={`Salin hash ${cred.id}`}
                              className="p-1 rounded hover:bg-light-primary-tint hover:text-light-primary transition-colors cursor-pointer"
                            >
                              {isCopied ? (
                                <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          {isActive ? (
                            <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-success">
                              <BadgeCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Berlaku</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-light-error">
                              <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Dicabut</span>
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          {isActive ? (
                            <button
                              type="button"
                              onClick={() => onRevokeCredential(cred.id)}
                              className="inline-flex items-center px-3 py-1.5 rounded-lg bg-light-error-container text-light-on-error-container hover:bg-light-error hover:text-light-on-error text-[12px] font-semibold transition-colors duration-150 cursor-pointer"
                            >
                              Cabut Data
                            </button>
                          ) : (
                            <span className="text-[12px] font-medium text-light-on-surface-variant">
                              Sudah Dicabut
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
