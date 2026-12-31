import { useEffect } from 'react';
import { useApp } from '../app/AppContext';
import type { ToastMessage } from '../types/scholarchain';
import { PanelTransaksi } from './Transaksi';

const GAYA: Record<ToastMessage['tone'], string> = {
  info: 'bg-navy-muda text-navy border-navy/40',
  success: 'bg-sukses-muda text-sukses border-sukses/40',
  warning: 'bg-awas-muda text-awas border-awas/40',
  error: 'bg-bahaya-muda text-bahaya border-bahaya/40',
};

export function Pemberitahuan() {
  const { toast, tutupToast, sc } = useApp();
  const { transaksi, tutupTransaksi } = sc;

  useEffect(() => {
    if (transaksi?.tahap !== 'tercatat') return;
    const timer = window.setTimeout(tutupTransaksi, 15_000);
    return () => window.clearTimeout(timer);
  }, [transaksi, tutupTransaksi]);

  return (
    <div
      role="status"
      className="fixed z-40 bottom-4 right-4 w-[min(24rem,calc(100vw-2rem))] flex flex-col gap-2"
    >
      {toast && (
        <div className={`border rounded-lg shadow-lg pl-4 pr-1 py-1 flex items-center justify-between gap-2 ${GAYA[toast.tone]}`}>
          <p className="text-[14px] leading-5 py-2">{toast.text}</p>
          <button type="button" onClick={tutupToast} className="min-h-11 px-3 text-[14px] font-semibold underline underline-offset-4">
            Tutup
          </button>
        </div>
      )}
      {transaksi && <PanelTransaksi status={transaksi} onTutup={tutupTransaksi} />}
    </div>
  );
}
