import { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Check,
  Copy,
  IdCard,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type {
  Application,
  Credential,
  Scholarship,
  Student,
  ToastMessage,
} from '../types/scholarchain';
import { copyToClipboard, shortenHash } from '../utils/crypto';

interface PortalMahasiswaProps {
  student: Student;
  credentials: Credential[];
  scholarships: Scholarship[];
  applications: Application[];
  onSetAccess: (credentialId: string, granted: boolean) => void;
  onApplyScholarship: (scholarship: Scholarship) => void;
  onNotify: (text: string, tone?: ToastMessage['tone']) => void;
}

type StatusFilter = 'semua' | 'Berlaku' | 'Dicabut';

export function PortalMahasiswa({
  student,
  credentials,
  scholarships,
  applications,
  onSetAccess,
  onApplyScholarship,
  onNotify,
}: PortalMahasiswaProps) {
  const [filter, setFilter] = useState<StatusFilter>('semua');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeCount = useMemo(
    () => credentials.filter((c) => c.status === 'Berlaku').length,
    [credentials]
  );
  const revokedCount = useMemo(
    () => credentials.filter((c) => c.status === 'Dicabut').length,
    [credentials]
  );

  const filteredCredentials = useMemo(() => {
    if (filter === 'semua') return credentials;
    return credentials.filter((c) => c.status === filter);
  }, [credentials, filter]);

  const openScholarshipCount = useMemo(
    () => scholarships.length,
    [scholarships]
  );

  const handleCopy = async (cred: Credential) => {
    const ok = await copyToClipboard(cred.hashFull);
    if (ok) {
      setCopiedId(cred.id);
      setTimeout(() => setCopiedId((prev) => (prev === cred.id ? null : prev)), 1800);
      onNotify(`Hash ${shortenHash(cred.hashFull)} disalin ke papan klip`, 'info');
    } else {
      onNotify('Gagal menyalin hash ke papan klip', 'error');
    }
  };

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-headline text-[24px] leading-8 font-bold tracking-[-0.25px] text-light-on-surface">
          Portal Mahasiswa
        </h1>
        <p className="text-[14px] leading-5 text-light-on-surface-variant max-w-2xl">
          Kelola dompet data akademik terverifikasi, izin akses pihak ketiga, dan peluang beasiswa.
        </p>
      </header>

      {/* Kartu Ringkasan Status Verifikasi Identitas oleh Kampus */}
      <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        <div className="md:col-span-8 flex items-start gap-4 min-w-0">
          <div className="w-12 h-12 rounded-full bg-light-primary-tint text-light-on-primary-tint flex items-center justify-center shrink-0">
            <IdCard className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-headline text-[20px] leading-7 font-semibold text-light-on-surface">
                {student.name}
              </h2>
              {student.verified ? (
                <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-on-success-container bg-success-container px-2.5 py-0.5 rounded-full">
                  <BadgeCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Identitas Terverifikasi oleh Kampus</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-on-warning-container bg-warning-container px-2.5 py-0.5 rounded-full">
                  <span>Menunggu Verifikasi Kampus</span>
                </span>
              )}
            </div>
            <p className="text-[14px] leading-5 text-light-on-surface-variant">
              {student.institution} · {student.program} · NIM{' '}
              <span className="font-mono text-[13px] tabular-nums">{student.nim}</span>
            </p>
            <p className="font-mono text-[12px] leading-4 text-light-on-surface-variant tabular-nums">
              Wallet: {student.wallet}
              {student.verifiedDate ? ` · Diverifikasi pada ${student.verifiedDate}` : ''}
            </p>
          </div>
        </div>

        <div className="md:col-span-4 grid grid-cols-2 gap-4 bg-light-surface-container-low rounded-xl p-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-[12px] font-semibold text-light-on-surface-variant">
              Data Berlaku
            </span>
            <span className="font-headline text-[24px] leading-8 font-bold text-success tabular-nums">
              {activeCount}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[12px] font-semibold text-light-on-surface-variant">
              Data Dicabut
            </span>
            <span className="font-headline text-[24px] leading-8 font-bold text-light-error tabular-nums">
              {revokedCount}
            </span>
          </div>
        </div>
      </article>

      {/* Grid: Dompet Data Resmi (8 cols) + Lowongan Beasiswa (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Daftar Dompet Data Resmi */}
        <div className="xl:col-span-8 flex flex-col gap-4 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-baseline gap-2.5">
              <h2 className="font-headline text-[20px] leading-7 font-semibold text-light-on-surface">
                Dompet Data Resmi
              </h2>
              <span className="text-[12px] font-semibold text-light-on-surface-variant tabular-nums">
                {credentials.length} Dokumen Tercatat
              </span>
            </div>

            {/* Interactive filter tabs */}
            <div
              role="group"
              aria-label="Filter status dokumen"
              className="inline-flex items-center gap-1 p-1 bg-light-surface-container rounded-lg self-start sm:self-auto"
            >
              {(
                [
                  { id: 'semua', label: 'Semua' },
                  { id: 'Berlaku', label: 'Berlaku' },
                  { id: 'Dicabut', label: 'Dicabut' },
                ] as { id: StatusFilter; label: string }[]
              ).map((item) => {
                const active = filter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFilter(item.id)}
                    className={`px-3 py-1 text-[12px] font-semibold rounded-md transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-light-surface-container-lowest text-light-on-surface'
                        : 'text-light-on-surface-variant hover:text-light-on-surface'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredCredentials.length === 0 ? (
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-8 text-center flex flex-col items-center gap-2">
              <ShieldCheck className="w-8 h-8 text-light-on-surface-variant" aria-hidden="true" />
              <p className="text-[14px] font-semibold text-light-on-surface">
                Tidak ada dokumen pada filter ini
              </p>
              <p className="text-[13px] text-light-on-surface-variant">
                Dokumen akademik yang diterbitkan melalui Portal Kampus atau Penyelenggara akan muncul otomatis di sini.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
              {filteredCredentials.map((cred) => {
                const isActive = cred.status === 'Berlaku';
                const isCopied = copiedId === cred.id;

                return (
                  <article
                    key={cred.id}
                    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col justify-between gap-4 h-full"
                  >
                    <div className="flex flex-col gap-3">
                      <header className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="font-title text-[16px] leading-6 font-semibold text-light-on-surface">
                            {cred.title}
                          </h3>
                          <p className="text-[13px] leading-5 text-light-on-surface-variant">
                            {cred.issuer} · {cred.issuedDate}
                          </p>
                        </div>
                        {isActive ? (
                          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-success shrink-0">
                            <BadgeCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Berlaku</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-light-error shrink-0">
                            <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Dicabut</span>
                          </span>
                        )}
                      </header>

                      <dl className="border-t border-light-outline-variant/70 pt-3 flex flex-col gap-2 text-[13px]">
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-[12px] font-semibold text-light-on-surface-variant">
                            ID Data
                          </dt>
                          <dd className="font-mono text-[12px] font-medium text-light-on-surface tabular-nums">
                            {cred.id}
                          </dd>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-[12px] font-semibold text-light-on-surface-variant">
                            Hash
                          </dt>
                          <dd className="flex items-center gap-1.5 min-w-0">
                            <span
                              title={cred.hashFull}
                              className="font-mono text-[12px] text-light-on-surface tabular-nums"
                            >
                              {shortenHash(cred.hashFull, 6, 4)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(cred)}
                              aria-label={`Salin hash ${cred.id}`}
                              className="p-1 rounded text-light-on-surface-variant hover:text-light-primary hover:bg-light-primary-tint transition-colors cursor-pointer"
                            >
                              {isCopied ? (
                                <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>
                          </dd>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-[12px] font-semibold text-light-on-surface-variant">
                            {isActive ? 'Izin Akses' : 'Keterangan'}
                          </dt>
                          <dd
                            className={`text-[12px] font-semibold text-right ${
                              !isActive
                                ? 'text-light-error'
                                : cred.accessGranted
                                  ? 'text-success'
                                  : 'text-light-on-surface-variant'
                            }`}
                          >
                            {!isActive
                              ? cred.note || 'Dicabut oleh penerbit'
                              : cred.accessGranted
                                ? `Diberikan (${Math.max(1, cred.grantedCount)} Penyelenggara)`
                                : 'Privat'}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <footer className="flex flex-wrap items-center gap-2 pt-1">
                      {isActive ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onSetAccess(cred.id, true)}
                            className="flex-1 inline-flex items-center justify-center px-3 py-2 rounded-lg bg-light-primary text-light-on-primary hover:bg-light-primary-container text-[12px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary min-h-[40px] whitespace-nowrap cursor-pointer"
                          >
                            Beri Izin Akses
                          </button>
                          <button
                            type="button"
                            onClick={() => onSetAccess(cred.id, false)}
                            className="flex-1 inline-flex items-center justify-center px-3 py-2 rounded-lg bg-light-error-container text-light-on-error-container hover:bg-light-error hover:text-light-on-error text-[12px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-error min-h-[40px] whitespace-nowrap cursor-pointer"
                          >
                            Cabut Izin
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="flex-1 inline-flex items-center justify-center px-3 py-2 rounded-lg bg-light-surface-container text-light-on-surface-variant text-[12px] font-semibold opacity-70 cursor-not-allowed min-h-[40px]"
                        >
                          Tidak Berlaku
                        </button>
                      )}
                    </footer>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Daftar Lowongan Beasiswa */}
        <div className="xl:col-span-4 flex flex-col gap-4 min-w-0">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-headline text-[20px] leading-7 font-semibold text-light-on-surface">
              Lowongan Beasiswa
            </h2>
            <span className="text-[12px] font-semibold text-light-primary tabular-nums">
              {openScholarshipCount} Dibuka
            </span>
          </div>

          <div className="flex flex-col gap-4">
            {scholarships.map((sch) => {
              const isApplied =
                sch.applied ||
                applications.some(
                  (a) =>
                    a.scholarshipId === sch.id &&
                    a.applicantName.toLowerCase() === student.name.toLowerCase()
                );
              return (
              <article
                key={sch.id}
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col gap-3"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-title text-[16px] leading-6 font-semibold text-light-on-surface">
                      {sch.title}
                    </h3>
                    <span className="text-[12px] font-semibold text-light-primary whitespace-nowrap shrink-0">
                      {sch.level}
                    </span>
                  </div>
                  <p className="text-[13px] leading-5 text-light-on-surface-variant">
                    {sch.organizer} · Syarat: {sch.requirement}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-light-outline-variant/60">
                  <span className="text-[12px] font-semibold text-light-on-surface-variant tabular-nums">
                    Tutup: {sch.deadline}
                  </span>
                  {isApplied ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-success-container text-on-success-container text-[12px] font-semibold whitespace-nowrap">
                      <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Sudah Dilamar</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onApplyScholarship(sch)}
                      className="inline-flex items-center justify-center px-4 py-1.5 rounded-lg bg-light-primary text-light-on-primary hover:bg-light-primary-container text-[12px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary min-h-[36px] whitespace-nowrap cursor-pointer"
                    >
                      Lamar
                    </button>
                  )}
                </div>
              </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
