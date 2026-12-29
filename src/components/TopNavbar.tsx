import { GraduationCap, LogOut, User, Wallet } from 'lucide-react';
import { ROLE_LABEL } from '../data/initialState';
import type { RoleId, TestAccount, WalletConnection } from '../types/scholarchain';
import { shortenHash } from '../utils/crypto';

interface TopNavbarProps {
  role: RoleId | null;
  koneksi: WalletConnection | null;
  akunUji: TestAccount[];
  onAkunUji: (address: string) => void;
  onPutuskan: () => void;
}

export function TopNavbar({ role, koneksi, akunUji, onAkunUji, onPutuskan }: TopNavbarProps) {
  return (
    <header className="sticky top-0 z-30 h-16 bg-light-surface-container-lowest border-b border-light-outline-variant px-4 sm:px-6 flex items-center justify-between gap-4">
      {/* Brand Mark */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-9 h-9 rounded-lg bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
          <GraduationCap className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="hidden sm:flex flex-col min-w-0">
          <span className="font-title text-[16px] font-semibold text-light-on-surface leading-tight whitespace-nowrap truncate">
            ScholarChain
          </span>
          <span className="text-[12px] font-semibold text-light-on-surface-variant leading-tight whitespace-nowrap truncate">
            Dompet Data Akademik Terverifikasi
          </span>
        </div>
      </div>

      {/* Peran aktif + wallet */}
      {koneksi && (
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {role && (
            <span
              role="status"
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-primary-tint text-light-on-primary-tint border border-light-outline-variant text-[12px] font-semibold whitespace-nowrap shrink-0"
            >
              <User className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{ROLE_LABEL[role]}</span>
            </span>
          )}

          {koneksi.mode === 'uji' ? (
            <select
              aria-label="Akun uji aktif"
              value={akunUji.find((a) => a.address === koneksi.address)?.address ?? ''}
              onChange={(e) => onAkunUji(e.target.value)}
              className="max-w-[220px] rounded-lg bg-light-primary text-light-on-primary px-3 py-2 text-[12px] font-semibold min-h-[40px] cursor-pointer"
            >
              {akunUji.map((a) => (
                <option key={a.address} value={a.address}>
                  {a.nama} · {shortenHash(a.address)}
                </option>
              ))}
            </select>
          ) : (
            <span
              title={koneksi.address}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-light-primary text-light-on-primary min-h-[40px]"
            >
              <Wallet className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="font-mono text-[12px] tabular-nums">{shortenHash(koneksi.address)}</span>
            </span>
          )}

          <button
            type="button"
            onClick={onPutuskan}
            aria-label="Putuskan wallet"
            title="Putuskan wallet"
            className="p-2 rounded-lg text-light-on-surface-variant hover:text-light-primary hover:bg-light-surface-container-low cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </header>
  );
}
