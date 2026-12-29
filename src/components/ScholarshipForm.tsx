import { useState, type FormEvent } from 'react';
import { GraduationCap } from 'lucide-react';
import type { DataTypeDef, Notify, Scholarship } from '../types/scholarchain';
import { akhirHari, formatTanggal, tanggalHariIni } from '../utils/crypto';
import { INPUT, JUDUL_KARTU, KARTU, LABEL, TOMBOL_UTAMA } from './ui';

export type ScholarshipPayload = Pick<Scholarship, 'title' | 'level' | 'requiredTypes' | 'deadline'>;

interface ScholarshipFormProps {
  dataTypes: DataTypeDef[];
  /** Beasiswa milik penyelenggara ini */
  scholarships: Scholarship[];
  jumlahPendaftar: (scholarshipId: string) => number;
  sibuk: boolean;
  onCreate: (payload: ScholarshipPayload) => Promise<boolean>;
  onNotify: Notify;
}

export function ScholarshipForm({
  dataTypes,
  scholarships,
  jumlahPendaftar,
  sibuk,
  onCreate,
  onNotify,
}: ScholarshipFormProps) {
  const [title, setTitle] = useState('');
  const [level, setLevel] = useState('S1');
  const [deadline, setDeadline] = useState('');
  const [syarat, setSyarat] = useState<string[]>([]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (syarat.length === 0) {
      onNotify('Pilih minimal satu data yang disyaratkan.', 'warning');
      return;
    }
    if (await onCreate({ title: title.trim(), level, deadline, requiredTypes: syarat })) {
      setTitle('');
      setDeadline('');
      setSyarat([]);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <form onSubmit={handleSubmit} data-form="beasiswa" className={`${KARTU} xl:col-span-7`}>
        <div className="flex items-center gap-2.5">
          <GraduationCap className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
          <h2 className={JUDUL_KARTU}>Buat Beasiswa</h2>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className={LABEL}>Nama Beasiswa</span>
          <input
            type="text"
            required
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Beasiswa Prestasi 2027"
            className={INPUT}
          />
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className={LABEL}>Jenjang</span>
            <select value={level} onChange={(e) => setLevel(e.target.value)} className={INPUT}>
              {['D3', 'S1', 'S2', 'S3', 'S1 / S2', 'Riset'].map((j) => (
                <option key={j}>{j}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={LABEL}>Hari Terakhir Pendaftaran</span>
            <input
              type="date"
              required
              min={tanggalHariIni()}
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className={INPUT}
            />
          </label>
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className={`${LABEL} mb-1.5`}>Data yang Disyaratkan</legend>
          {dataTypes.map((d) => (
            <label key={d.id} className="flex items-center gap-2.5 text-[14px] cursor-pointer">
              <input
                type="checkbox"
                checked={syarat.includes(d.name)}
                onChange={(e) =>
                  setSyarat((s) => (e.target.checked ? [...s, d.name] : s.filter((x) => x !== d.name)))
                }
                className="w-4 h-4 accent-light-primary"
              />
              {d.name}
            </label>
          ))}
        </fieldset>
        <button type="submit" disabled={sibuk} className={TOMBOL_UTAMA}>
          Buka Pendaftaran
        </button>
      </form>

      <div className={`${KARTU} xl:col-span-5`}>
        <h2 className={JUDUL_KARTU}>Beasiswa Anda</h2>
        {scholarships.length === 0 && (
          <p className="text-[14px] text-light-on-surface-variant">Belum ada beasiswa.</p>
        )}
        <ul className="flex flex-col divide-y divide-light-outline-variant/70">
          {scholarships.map((s) => (
            <li key={s.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[14px] font-semibold break-words">{s.title}</p>
                <p className="text-[12px] text-light-on-surface-variant">
                  {s.level} · Tutup {formatTanggal(akhirHari(s.deadline))}
                </p>
              </div>
              <span className="text-[12px] font-semibold whitespace-nowrap">{jumlahPendaftar(s.id)} pendaftar</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
