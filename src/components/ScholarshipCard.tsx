import { useState } from 'react';
import type { ApplicationStatus, Credential, Scholarship } from '../types/scholarchain';
import { akhirHari, formatTanggal, sekarangDetik } from '../utils/crypto';
import { ApplicationBadge } from './ApplicationBadge';
import { INPUT, LABEL, TOMBOL_UTAMA } from './ui';

interface ScholarshipCardProps {
  scholarship: Scholarship;
  organizer: string;
  credentials: Credential[];
  /** null jika belum mendaftar */
  statusDaftar: ApplicationStatus | null;
  terverifikasi: boolean;
  sibuk: boolean;
  onApply: (scholarship: Scholarship, credentialIds: string[]) => void;
}

/** Menampilkan syarat beasiswa, lalu mahasiswa memilih data yang dibagikan. */
export function ScholarshipCard({
  scholarship,
  organizer,
  credentials,
  statusDaftar,
  terverifikasi,
  sibuk,
  onApply,
}: ScholarshipCardProps) {
  const [pilihan, setPilihan] = useState<Record<string, string>>({});
  const tutup = akhirHari(scholarship.deadline);
  const lewat = tutup < sekarangDetik();

  const syarat = scholarship.requiredTypes.map((jenis) => {
    const cocok = credentials.filter((c) => c.type === jenis && c.status === 'Berlaku');
    return { jenis, cocok, dipilih: cocok.find((c) => c.id === pilihan[jenis]) ?? cocok[0] };
  });
  const lengkap = syarat.every((s) => s.dipilih);

  return (
    <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-title text-[16px] leading-6 font-semibold text-light-on-surface">{scholarship.title}</h3>
          <span className="text-[12px] font-semibold text-light-primary whitespace-nowrap">{scholarship.level}</span>
        </div>
        <p className="text-[13px] leading-5 text-light-on-surface-variant">
          {organizer} · Syarat: {scholarship.requiredTypes.join(' & ')}
        </p>
      </div>

      {!statusDaftar &&
        syarat.map((s) =>
          s.dipilih ? (
            <label key={s.jenis} className="flex flex-col gap-1.5">
              <span className={LABEL}>{s.jenis} yang dibagikan</span>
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
            <p key={s.jenis} className="text-[12px] font-semibold text-light-error">
              Belum punya: {s.jenis}
            </p>
          )
        )}

      <div className="flex items-center justify-between gap-3 pt-2 border-t border-light-outline-variant/60">
        <span className="text-[12px] font-semibold text-light-on-surface-variant">Tutup: {formatTanggal(tutup)}</span>
        {statusDaftar ? (
          <ApplicationBadge status={statusDaftar} />
        ) : (
          <button
            type="button"
            disabled={sibuk || !lengkap || lewat || !terverifikasi}
            onClick={() => onApply(scholarship, syarat.map((s) => s.dipilih!.id))}
            className={TOMBOL_UTAMA}
          >
            {lewat ? 'Ditutup' : 'Beri Izin & Daftar'}
          </button>
        )}
      </div>
    </article>
  );
}
