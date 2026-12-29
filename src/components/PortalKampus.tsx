import { useState } from 'react';
import { BadgeCheck, FileUp, UserCheck } from 'lucide-react';
import type { Credential, DataTypeDef, Notify, Student } from '../types/scholarchain';
import { IssuedTable } from './IssuedTable';
import { IssueForm, type IssuePayload } from './IssueForm';
import { INPUT, JUDUL_KARTU, KARTU, LABEL, TOMBOL_UTAMA } from './ui';

interface PortalKampusProps {
  issuerName: string;
  students: Student[];
  /** Data yang diterbitkan kampus ini */
  credentials: Credential[];
  dataTypes: DataTypeDef[];
  dokumen: string[];
  sibuk: boolean;
  onOpen: (credential: Credential) => void;
  onUpload: (credential: Credential, file: File) => void;
  onVerifyStudent: (student: Student) => void;
  onIssue: (payload: IssuePayload) => Promise<boolean>;
  onRevoke: (credential: Credential) => void;
  onNotify: Notify;
}

export function PortalKampus({
  issuerName,
  students,
  credentials,
  dataTypes,
  dokumen,
  sibuk,
  onOpen,
  onUpload,
  onVerifyStudent,
  onIssue,
  onRevoke,
  onNotify,
}: PortalKampusProps) {
  const [wallet, setWallet] = useState('');
  const menunggu = students.filter((s) => !s.verified);
  const dipilih = menunggu.find((s) => s.wallet === wallet) ?? menunggu[0];

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-headline text-[24px] leading-8 font-bold tracking-[-0.25px] text-light-on-surface">
          Portal Kampus
        </h1>
        <p className="text-[14px] leading-5 text-light-on-surface-variant max-w-2xl">
          {issuerName}. Verifikasi identitas mahasiswa, terbitkan data akademik, dan cabut data yang tidak berlaku.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className={`${KARTU} lg:col-span-5`}>
          <div className="flex items-center gap-2.5">
            <UserCheck className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
            <h2 className={JUDUL_KARTU}>Verifikasi Mahasiswa</h2>
          </div>
          {dipilih ? (
            <>
              <label className="flex flex-col gap-1.5">
                <span className={LABEL}>Menunggu Verifikasi ({menunggu.length})</span>
                <select value={dipilih.wallet} onChange={(e) => setWallet(e.target.value)} className={INPUT}>
                  {menunggu.map((s) => (
                    <option key={s.wallet} value={s.wallet}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <dl className="flex flex-col gap-2 text-[14px] bg-light-surface-container-low rounded-xl p-4">
                {[
                  ['NIM', dipilih.nim],
                  ['Program studi', dipilih.program],
                  ['Kampus', dipilih.institution],
                  ['Wallet', dipilih.wallet],
                ].map(([nama, isi]) => (
                  <div key={nama}>
                    <dt className="text-[12px] font-semibold text-light-on-surface-variant">{nama}</dt>
                    <dd className={nama === 'Wallet' ? 'font-mono text-[12px] break-all' : ''}>{isi}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-[12px] leading-4 text-light-on-surface-variant">
                Cocokkan dengan data kampus dulu. Yang dicatat di blockchain hanya wallet, bukan nama atau NIM.
              </p>
              <button type="button" disabled={sibuk} onClick={() => onVerifyStudent(dipilih)} className={TOMBOL_UTAMA}>
                <BadgeCheck className="w-[18px] h-[18px]" aria-hidden="true" />
                <span>{sibuk ? 'Menunggu transaksi...' : 'Data Cocok, Verifikasi'}</span>
              </button>
            </>
          ) : (
            <p className="text-[14px] text-light-on-surface-variant">Semua mahasiswa sudah diverifikasi.</p>
          )}
        </div>

        <IssueForm
          className="lg:col-span-7"
          judul="Terbitkan Data Akademik"
          icon={<FileUp className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />}
          students={students}
          dataTypes={dataTypes}
          placeholderJudul="Contoh: Transkrip Nilai Semester 7"
          sibuk={sibuk}
          onIssue={onIssue}
          onNotify={onNotify}
        />
      </div>

      <IssuedTable
        credentials={credentials}
        dokumen={dokumen}
        sibuk={sibuk}
        onOpen={onOpen}
        onUpload={onUpload}
        onRevoke={onRevoke}
      />
    </section>
  );
}
