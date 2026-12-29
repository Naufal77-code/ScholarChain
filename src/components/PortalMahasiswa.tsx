import { useState, type FormEvent } from 'react';
import { BadgeCheck, IdCard } from 'lucide-react';
import type {
  Application,
  Credential,
  Issuer,
  Notify,
  Scholarship,
  Student,
  StudentProfile,
} from '../types/scholarchain';
import { formatTanggal, shortenHash } from '../utils/crypto';
import { CredentialCard } from './CredentialCard';
import { ScholarshipCard } from './ScholarshipCard';
import { INPUT, JUDUL_KARTU, KARTU, LABEL, TOMBOL_UTAMA } from './ui';

interface PortalMahasiswaProps {
  wallet: string;
  /** null jika mahasiswa belum mengisi profil */
  student: Student | null;
  credentials: Credential[];
  organizers: Issuer[];
  campuses: Issuer[];
  scholarships: Scholarship[];
  /** Pendaftaran milik mahasiswa ini */
  applications: Application[];
  dokumen: string[];
  sibuk: boolean;
  onSaveProfile: (profile: ProfileInput) => void;
  onOpen: (credential: Credential) => void;
  onGrant: (credential: Credential, organizer: Issuer, hari: number) => void;
  onRevokeAccess: (credential: Credential, wallet: string, nama: string) => void;
  onApply: (scholarship: Scholarship, credentialIds: string[]) => void;
  onNotify: Notify;
}

export type ProfileInput = Omit<StudentProfile, 'wallet'>;
type StatusFilter = 'Semua' | 'Berlaku' | 'Dicabut';

function ProfileForm({
  wallet,
  campuses,
  sibuk,
  onSave,
}: {
  wallet: string;
  campuses: Issuer[];
  sibuk: boolean;
  onSave: (profile: ProfileInput) => void;
}) {
  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const isi = new FormData(e.currentTarget);
    const ambil = (nama: string) => String(isi.get(nama) ?? '').trim();
    onSave({
      name: ambil('name'),
      nim: ambil('nim'),
      program: ambil('program'),
      institution: ambil('institution'),
    });
  };

  return (
    <form onSubmit={handleSubmit} className={`${KARTU} max-w-xl`}>
      <h2 className={JUDUL_KARTU}>Lengkapi Profil</h2>
      <p className="text-[14px] leading-5 text-light-on-surface-variant">
        Kampus akan mencocokkan data ini sebelum memverifikasi wallet {shortenHash(wallet)}. Profil disimpan di server, bukan di blockchain, dan tidak bisa diubah setelah dikirim.
      </p>
      {[
        ['name', 'Nama Lengkap'],
        ['nim', 'NIM'],
        ['program', 'Program Studi'],
      ].map(([nama, label]) => (
        <label key={nama} className="flex flex-col gap-1.5">
          <span className={LABEL}>{label}</span>
          <input name={nama} type="text" required pattern=".*\S.*" className={INPUT} />
        </label>
      ))}
      <label className="flex flex-col gap-1.5">
        <span className={LABEL}>Kampus</span>
        <select name="institution" required className={INPUT}>
          {campuses.map((c) => (
            <option key={c.wallet}>{c.name}</option>
          ))}
        </select>
      </label>
      <button type="submit" disabled={sibuk} className={TOMBOL_UTAMA}>
        Simpan Profil
      </button>
    </form>
  );
}

export function PortalMahasiswa({
  wallet,
  student,
  credentials,
  organizers,
  campuses,
  scholarships,
  applications,
  dokumen,
  sibuk,
  onSaveProfile,
  onOpen,
  onGrant,
  onRevokeAccess,
  onApply,
  onNotify,
}: PortalMahasiswaProps) {
  const [filter, setFilter] = useState<StatusFilter>('Semua');
  const berlaku = credentials.filter((c) => c.status === 'Berlaku').length;
  const tampil = credentials.filter((c) => filter === 'Semua' || c.status === filter);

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

      {!student ? (
        <ProfileForm wallet={wallet} campuses={campuses} sibuk={sibuk} onSave={onSaveProfile} />
      ) : (
        <>
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            <div className="md:col-span-8 flex items-start gap-4 min-w-0">
              <div className="w-12 h-12 rounded-full bg-light-primary-tint text-light-on-primary-tint flex items-center justify-center shrink-0">
                <IdCard className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className={JUDUL_KARTU}>{student.name}</h2>
                  {student.verified ? (
                    <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-on-success-container bg-success-container px-2.5 py-0.5 rounded-full">
                      <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" /> Identitas Terverifikasi oleh Kampus
                    </span>
                  ) : (
                    <span className="text-[12px] font-semibold text-on-warning-container bg-warning-container px-2.5 py-0.5 rounded-full">
                      Menunggu Verifikasi Kampus
                    </span>
                  )}
                </div>
                <p className="text-[14px] leading-5 text-light-on-surface-variant">
                  {student.institution} · {student.program} · NIM {student.nim}
                </p>
                <p title={student.wallet} className="font-mono text-[12px] leading-4 text-light-on-surface-variant">
                  Wallet: {shortenHash(student.wallet)}
                  {student.verifiedAt ? ` · Diverifikasi ${formatTanggal(student.verifiedAt)}` : ''}
                </p>
              </div>
            </div>
            <div className="md:col-span-4 grid grid-cols-2 gap-4 bg-light-surface-container-low rounded-xl p-4">
              <div>
                <p className="text-[12px] font-semibold text-light-on-surface-variant">Data Berlaku</p>
                <p className="font-headline text-[24px] leading-8 font-bold text-success">{berlaku}</p>
              </div>
              <div>
                <p className="text-[12px] font-semibold text-light-on-surface-variant">Data Dicabut</p>
                <p className="font-headline text-[24px] leading-8 font-bold text-light-error">{credentials.length - berlaku}</p>
              </div>
            </div>
          </article>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-8 flex flex-col gap-4 min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className={JUDUL_KARTU}>Dompet Data Resmi</h2>
                <div role="group" aria-label="Filter status dokumen" className="inline-flex gap-1 p-1 bg-light-surface-container rounded-lg self-start">
                  {(['Semua', 'Berlaku', 'Dicabut'] as StatusFilter[]).map((f) => (
                    <button
                      key={f}
                      type="button"
                      aria-pressed={filter === f}
                      onClick={() => setFilter(f)}
                      className={`px-3 py-1 text-[12px] font-semibold rounded-md cursor-pointer ${
                        filter === f
                          ? 'bg-light-surface-container-lowest text-light-on-surface'
                          : 'text-light-on-surface-variant hover:text-light-on-surface'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
              {tampil.length === 0 ? (
                <p className={`${KARTU} text-center text-[14px] text-light-on-surface-variant`}>
                  Belum ada data di sini. Data yang diterbitkan kampus atau penyelenggara akan muncul otomatis.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {tampil.map((c) => (
                    <CredentialCard
                      key={c.id}
                      credential={c}
                      organizers={organizers}
                      adaDokumen={dokumen.includes(c.id)}
                      sibuk={sibuk}
                      onOpen={onOpen}
                      onGrant={onGrant}
                      onRevokeAccess={onRevokeAccess}
                      onNotify={onNotify}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="xl:col-span-4 flex flex-col gap-4 min-w-0">
              <h2 className={JUDUL_KARTU}>Lowongan Beasiswa</h2>
              {scholarships.map((s) => {
                const pendaftaran = applications.find((a) => a.scholarshipId === s.id);
                return (
                <ScholarshipCard
                  key={s.id}
                  scholarship={s}
                  organizer={organizers.find((o) => o.wallet === s.organizerWallet)?.name ?? 'Penyelenggara nonaktif'}
                  credentials={credentials}
                  statusDaftar={pendaftaran ? (pendaftaran.status ?? 'Diproses') : null}
                  terverifikasi={student.verified}
                  sibuk={sibuk}
                  onApply={onApply}
                />
                );
              })}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
