import { GraduationCap, User, Wallet } from 'lucide-react';
import { ROLE_CONFIG } from '../data/initialState';
import type { RoleId } from '../types/scholarchain';

interface TopNavbarProps {
  currentRole: RoleId;
  walletConnected: boolean;
  onToggleWallet: () => void;
}

export function TopNavbar({
  currentRole,
  walletConnected,
  onToggleWallet,
}: TopNavbarProps) {
  const role = ROLE_CONFIG[currentRole];

  return (
    <header className="sticky top-0 z-30 h-16 bg-light-surface-container-lowest border-b border-light-outline-variant px-4 sm:px-6 flex items-center justify-between gap-4">
      {/* Brand Mark */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-9 h-9 rounded-lg bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
          <GraduationCap className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="flex flex-col min-w-0">
          <span className="font-title text-[16px] font-semibold text-light-on-surface leading-tight whitespace-nowrap truncate">
            ScholarChain
          </span>
          <span className="hidden sm:block text-[12px] font-semibold text-light-on-surface-variant leading-tight whitespace-nowrap truncate">
            Dompet Data Akademik Terverifikasi
          </span>
        </div>
      </div>

      {/* Right Actions: Active Role + Connect Wallet */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <span
          role="status"
          className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-primary-tint text-light-on-primary-tint border border-light-outline-variant text-[12px] font-semibold whitespace-nowrap shrink-0"
        >
          <User className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{role.label}</span>
        </span>

        <button
          type="button"
          onClick={onToggleWallet}
          className="inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2 rounded-lg bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
        >
          <span
            className={`inline-block w-2 h-2 rounded-full shrink-0 ${
              walletConnected ? 'bg-[#4ADE80]' : 'bg-[#FCA5A5]'
            }`}
            aria-hidden="true"
          />
          <Wallet className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="font-mono text-[12px] tabular-nums">
            {walletConnected ? role.wallet : 'Connect Wallet'}
          </span>
        </button>
      </div>
    </header>
  );
}
