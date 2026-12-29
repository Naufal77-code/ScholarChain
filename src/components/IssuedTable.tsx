import { useState } from 'react';
import { BadgeCheck, Search, XCircle } from 'lucide-react';
import type { Credential } from '../types/scholarchain';
import { formatTanggal, shortenHash } from '../utils/crypto';
import { INPUT, JUDUL_KARTU, TH, TOMBOL_BAHAYA, TOMBOL_TEKS } from './ui';

interface IssuedTableProps {
  credentials: Credential[];
  dokumen: string[];
  sibuk: boolean;
  onOpen: (credential: Credential) => void;
  onUpload: (credential: Credential, file: File) => void;
  onRevoke: (credential: Credential) => void;
}

/** Riwayat data yang diterbitkan akun ini, dipakai Portal Kampus dan Penyelenggara. */
export function IssuedTable({ credentials, dokumen, sibuk, onOpen, onUpload, onRevoke }: IssuedTableProps) {
  const [cari, setCari] = useState('');
  const kata = cari.trim().toLowerCase();
  const daftar = credentials.filter((c) =>
    [c.id, c.studentName, c.title, c.status].some((t) => t.toLowerCase().includes(kata))
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className={JUDUL_KARTU}>Riwayat Data Diterbitkan</h2>
        <div className="relative w-full sm:w-72">
          <Search
            className="w-4 h-4 text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Cari data yang diterbitkan"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari ID, nama, atau dokumen..."
            className={`${INPUT} pl-9`}
          />
        </div>
      </div>
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
            <tr>
              {['ID Data', 'Mahasiswa', 'Dokumen', 'Hash', 'Tanggal', 'Status', 'Aksi'].map((t) => (
                <th key={t} scope="col" className={TH}>
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant/70">
            {daftar.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-[14px] text-light-on-surface-variant">
                  Belum ada data yang cocok.
                </td>
              </tr>
            )}
            {daftar.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3.5 font-mono text-[12px] whitespace-nowrap">{c.id}</td>
                <td className="px-4 py-3.5 text-[14px] whitespace-nowrap">{c.studentName}</td>
                <td className="px-4 py-3.5 text-[14px]">
                  {c.title}
                  <span className="block pt-0.5">
                    {dokumen.includes(c.id) ? (
                      <button type="button" disabled={sibuk} onClick={() => onOpen(c)} className={TOMBOL_TEKS}>
                        Buka dokumen
                      </button>
                    ) : (
                      <label className={TOMBOL_TEKS}>
                        Unggah dokumen
                        <input
                          type="file"
                          className="sr-only"
                          disabled={sibuk}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (file) onUpload(c, file);
                          }}
                        />
                      </label>
                    )}
                  </span>
                </td>
                <td title={c.hashFull} className="px-4 py-3.5 font-mono text-[12px] text-light-on-surface-variant whitespace-nowrap">
                  {shortenHash(c.hashFull)}
                </td>
                <td className="px-4 py-3.5 text-[13px] text-light-on-surface-variant whitespace-nowrap">
                  {formatTanggal(c.issuedAt)}
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap">
                  {c.status === 'Berlaku' ? (
                    <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-success">
                      <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" /> Berlaku
                    </span>
                  ) : (
                    <span title={c.note} className="inline-flex items-center gap-1 text-[12px] font-semibold text-light-error">
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" /> Dicabut
                    </span>
                  )}
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap">
                  {c.status === 'Berlaku' ? (
                    <button type="button" disabled={sibuk} onClick={() => onRevoke(c)} className={TOMBOL_BAHAYA}>
                      Cabut Data
                    </button>
                  ) : (
                    <span className="text-[12px] text-light-on-surface-variant">Sudah Dicabut</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
