import {
  Building2,
  RotateCcw,
  ShieldCheck,
  UserCog,
  Wallet,
} from 'lucide-react';
import type { RoleId } from '../types/scholarchain';
import { formatBlockNumber } from '../utils/crypto';

interface SidebarProps {
  currentRole: RoleId;
  onSelectRole: (role: RoleId) => void;
  blockNumber: number;
  walletConnected: boolean;
  onResetState: () => void;
}

const NAV_ITEMS: { id: RoleId; label: string; icon: typeof Wallet }[] = [
  { id: 'mahasiswa', label: 'Portal Mahasiswa', icon: Wallet },
  { id: 'kampus', label: 'Portal Kampus', icon: Building2 },
  { id: 'penyelenggara', label: 'Portal Penyelenggara', icon: ShieldCheck },
  { id: 'admin', label: 'Portal Admin', icon: UserCog },
];

export function Sidebar({
  currentRole,
  onSelectRole,
  blockNumber,
  walletConnected,
  onResetState,
}: SidebarProps) {
  return (
    <aside className="w-full lg:w-72 shrink-0 bg-light-surface-container-lowest border-b lg:border-b-0 lg:border-r border-light-outline-variant p-4 flex flex-col justify-between gap-6 lg:min-h-[calc(100vh-4rem)] lg:sticky lg:top-16 lg:self-start">
      <div className="flex flex-col gap-3">
        <div className="px-2 pt-1 flex items-center justify-between gap-2">
          <p className="text-[12px] font-semibold text-light-on-surface-variant tracking-wide">
            Simulasi Peran MVP
          </p>
          <button
            type="button"
            onClick={onResetState}
            title="Kembalikan data simulasi awal"
            className="lg:hidden inline-flex items-center gap-1 text-[12px] font-medium text-light-on-surface-variant hover:text-light-primary transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        <nav
          aria-label="Navigasi Peran ScholarChain"
          className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1.5"
        >
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = currentRole === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectRole(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary min-h-[42px] cursor-pointer ${
                  active
                    ? 'bg-light-primary-tint text-light-on-primary-tint font-semibold'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface font-medium'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                <span className="text-[14px] leading-tight whitespace-nowrap truncate">
                  {label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Network Info & Reset Footer (Desktop) */}
      <div className="hidden lg:flex flex-col gap-3">
        <div className="flex flex-col gap-1.5 bg-light-surface-container-low border border-light-outline-variant rounded-xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-light-on-surface">
              {walletConnected ? 'Jaringan Aktif' : 'Wallet Terputus'}
            </span>
            <span
              className={`text-[12px] font-semibold ${
                walletConnected ? 'text-success' : 'text-light-error'
              }`}
            >
              {walletConnected ? 'Terhubung' : 'Offline'}
            </span>
          </div>
          <p className="font-mono text-[12px] text-light-on-surface-variant tabular-nums">
            Chain ID: 80002 · Blok #{formatBlockNumber(blockNumber)}
          </p>
        </div>

        <button
          type="button"
          onClick={onResetState}
          className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-light-outline-variant text-[12px] font-semibold text-light-on-surface-variant hover:text-light-primary hover:bg-light-surface-container-low transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset Data Simulasi</span>
        </button>
      </div>
    </aside>
  );
}
