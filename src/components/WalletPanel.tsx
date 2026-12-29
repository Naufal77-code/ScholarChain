import { PlugZap, Wallet } from 'lucide-react';
import { ROLE_LABEL } from '../data/initialState';
import type { Deployment } from '../types/scholarchain';
import { INPUT, JUDUL_KARTU, KARTU, LABEL, TOMBOL_UTAMA } from './ui';

interface WalletPanelProps {
  deployment: Deployment;
  onMetaMask: () => void;
  onAkunUji: (address: string) => void;
}

/** Ditampilkan selama belum ada wallet yang terhubung. */
export function WalletPanel({ deployment, onMetaMask, onAkunUji }: WalletPanelProps) {
  return (
    <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div className={KARTU}>
        <h1 className={JUDUL_KARTU}>Masuk dengan MetaMask</h1>
        <p className="text-[14px] leading-5 text-light-on-surface-variant">
          Portal yang terbuka mengikuti akun yang dipilih di MetaMask. Gunakan akun uji, bukan wallet berisi aset asli.
        </p>
        <button type="button" onClick={onMetaMask} className={TOMBOL_UTAMA}>
          <Wallet className="w-[18px] h-[18px]" aria-hidden="true" />
          <span>Hubungkan MetaMask</span>
        </button>
      </div>
      <div className={KARTU}>
        <h2 className={JUDUL_KARTU}>Masuk dengan akun uji</h2>
        <p className="text-[14px] leading-5 text-light-on-surface-variant">
          Untuk mencoba tanpa MetaMask. Transaksinya tetap tercatat di blockchain lokal.
        </p>
        <label className="flex flex-col gap-1.5">
          <span className={LABEL}>Pilih akun</span>
          <select className={INPUT} value="" onChange={(e) => onAkunUji(e.target.value)}>
            <option value="" disabled>
              Pilih salah satu
            </option>
            {deployment.akunUji.map((a) => (
              <option key={a.address} value={a.address}>
                {a.nama} ({ROLE_LABEL[a.peran]})
              </option>
            ))}
          </select>
        </label>
      </div>
    </section>
  );
}

export function ChainOffline({ onRetry }: { onRetry: () => void }) {
  return (
    <section className={KARTU}>
      <div className="flex items-center gap-2.5">
        <PlugZap className="w-5 h-5 text-light-error" aria-hidden="true" />
        <h1 className={JUDUL_KARTU}>Blockchain lokal belum berjalan</h1>
      </div>
      <p className="text-[14px] leading-5 text-light-on-surface-variant">
        Jalankan <code className="font-mono">npm start</code> di folder project, lalu coba lagi.
      </p>
      <button type="button" onClick={onRetry} className={`${TOMBOL_UTAMA} self-start`}>
        Coba lagi
      </button>
    </section>
  );
}
