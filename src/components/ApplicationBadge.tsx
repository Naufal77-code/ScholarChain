import type { ApplicationStatus } from '../types/scholarchain';

const GAYA: Record<ApplicationStatus, string> = {
  Diproses: 'bg-light-surface-container text-light-on-surface',
  Diterima: 'bg-success-container text-on-success-container',
  Ditolak: 'bg-light-error-container text-light-on-error-container',
};

/** Status pendaftaran beasiswa, dipakai Portal Mahasiswa dan Penyelenggara. */
export function ApplicationBadge({ status }: { status: ApplicationStatus }) {
  return (
    <span
      className={`inline-flex items-center px-3 py-1.5 rounded-lg text-[12px] font-semibold whitespace-nowrap ${GAYA[status]}`}
    >
      {status === 'Diproses' ? 'Sedang Diproses' : status}
    </span>
  );
}
