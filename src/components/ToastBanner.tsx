import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import type { ToastMessage } from '../types/scholarchain';

interface ToastBannerProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

const TONE_STYLES: Record<
  ToastMessage['tone'],
  { container: string; icon: typeof Info; iconClass: string; text: string }
> = {
  info: {
    container: 'bg-light-primary-tint border-light-outline-variant',
    icon: Info,
    iconClass: 'text-light-primary',
    text: 'text-light-on-primary-tint',
  },
  success: {
    container: 'bg-success-container border-success/30',
    icon: CheckCircle2,
    iconClass: 'text-success',
    text: 'text-on-success-container',
  },
  warning: {
    container: 'bg-warning-container border-warning/30',
    icon: AlertTriangle,
    iconClass: 'text-warning',
    text: 'text-on-warning-container',
  },
  error: {
    container: 'bg-light-error-container border-light-error/30',
    icon: XCircle,
    iconClass: 'text-light-error',
    text: 'text-light-on-error-container',
  },
};

export function ToastBanner({ toast, onDismiss }: ToastBannerProps) {
  if (!toast) return null;
  const style = TONE_STYLES[toast.tone];
  const Icon = style.icon;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`sticky top-20 z-20 border rounded-xl px-4 py-3 flex items-center justify-between gap-3 transition-opacity duration-150 ${style.container}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <Icon className={`w-[18px] h-[18px] shrink-0 ${style.iconClass}`} aria-hidden="true" />
        <span className={`text-[14px] leading-snug ${style.text}`}>{toast.text}</span>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Tutup notifikasi"
        className={`p-1 rounded-md hover:bg-black/5 transition-colors shrink-0 cursor-pointer ${style.text}`}
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}
