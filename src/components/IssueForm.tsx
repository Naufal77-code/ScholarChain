import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Send } from 'lucide-react';
import type { DataTypeDef, Notify, Student } from '../types/scholarchain';
import { BATAS_FILE } from '../server/api';
import { sha256HexFromFile, shortenHash } from '../utils/crypto';
import { INPUT, INPUT_FILE, JUDUL_KARTU, KARTU, LABEL, TOMBOL_UTAMA } from './ui';

export interface IssuePayload {
  student: Student;
  dataType: DataTypeDef;
  title: string;
  hash: string;
  file: File;
}

interface IssueFormProps {
  judul: string;
  icon: ReactNode;
  students: Student[];
  dataTypes: DataTypeDef[];
  placeholderJudul: string;
  sibuk: boolean;
  className?: string;
  onIssue: (payload: IssuePayload) => Promise<boolean>;
  onNotify: Notify;
}

/** Form penerbitan data, dipakai Portal Kampus dan Penyelenggara. */
export function IssueForm({
  judul,
  icon,
  students,
  dataTypes,
  placeholderJudul,
  sibuk,
  className = '',
  onIssue,
  onNotify,
}: IssueFormProps) {
  const [wallet, setWallet] = useState('');
  const [idJenis, setIdJenis] = useState('');
  const [title, setTitle] = useState('');
  const [hash, setHash] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const terverifikasi = students.filter((s) => s.verified);
  const student = terverifikasi.find((s) => s.wallet === wallet) ?? terverifikasi[0];
  const dataType = dataTypes.find((d) => d.id === idJenis) ?? dataTypes[0];

  const handleFile = async (file: File | undefined) => {
    setHash('');
    if (!file) return;
    if (file.size > BATAS_FILE) {
      onNotify('Ukuran file maksimal 10 MB.', 'warning');
      return;
    }
    try {
      setHash(await sha256HexFromFile(file));
    } catch {
      onNotify('File tidak bisa dibaca.', 'error');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!student || !dataType) {
      onNotify('Belum ada mahasiswa terverifikasi atau jenis data yang aktif.', 'warning');
      return;
    }
    const file = fileRef.current?.files?.[0];
    if (!hash || !file) {
      onNotify('Pilih file dokumennya terlebih dahulu.', 'warning');
      return;
    }
    const berhasil = await onIssue({ student, dataType, title: title.trim() || dataType.name, hash, file });
    if (berhasil) {
      setTitle('');
      setHash('');
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <form onSubmit={handleSubmit} className={`${KARTU} ${className}`}>
      <div className="flex items-center gap-2.5">
        {icon}
        <h2 className={JUDUL_KARTU}>{judul}</h2>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="flex flex-col gap-1.5">
          <span className={LABEL}>Mahasiswa Terverifikasi</span>
          <select value={student?.wallet ?? ''} onChange={(e) => setWallet(e.target.value)} className={INPUT}>
            {terverifikasi.map((s) => (
              <option key={s.wallet} value={s.wallet}>
                {s.name} ({shortenHash(s.wallet)})
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={LABEL}>Jenis Data</span>
          <select value={dataType?.id ?? ''} onChange={(e) => setIdJenis(e.target.value)} className={INPUT}>
            {dataTypes.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="flex flex-col gap-1.5">
        <span className={LABEL}>Judul Dokumen (terlihat publik, jangan tulis data pribadi)</span>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={placeholderJudul}
          className={INPUT}
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className={LABEL}>File Dokumen</span>
        <input
          ref={fileRef}
          type="file"
          onChange={(e) => void handleFile(e.target.files?.[0])}
          className={INPUT_FILE}
        />
        <span className="font-mono text-[12px] text-light-on-surface-variant">
          {hash ? `SHA-256: ${shortenHash(hash, 12, 8)}` : 'Hash dicatat di blockchain. Filenya disimpan terenkripsi di server.'}
        </span>
      </label>
      <button type="submit" disabled={sibuk} className={TOMBOL_UTAMA}>
        <Send className="w-[18px] h-[18px]" aria-hidden="true" />
        <span>{sibuk ? 'Menunggu transaksi...' : 'Terbitkan ke Blockchain'}</span>
      </button>
    </form>
  );
}
