import { useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react';

const pendengar = new Set<() => void>();
const beritahu = () => pendengar.forEach((f) => f());
window.addEventListener('popstate', beritahu);

/** Pindah halaman tanpa memuat ulang aplikasi. */
export function navigasi(ke: string, ganti = false) {
  if (ke === window.location.pathname + window.location.search) return;
  window.history[ganti ? 'replaceState' : 'pushState'](null, '', ke);
  beritahu();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

/**
 * Untuk pindah halaman setelah proses yang lama selesai.
 * Tidak berbuat apa-apa jika pengguna sudah pindah sendiri.
 */
export function siapkanPindah() {
  const asal = window.location.pathname;
  return (ke: string) => {
    if (window.location.pathname === asal) navigasi(ke);
  };
}

/** Alamat halaman sekarang, dipecah per bagian. */
export function useLokasi() {
  const url = useSyncExternalStore(
    (f) => {
      pendengar.add(f);
      return () => pendengar.delete(f);
    },
    () => window.location.pathname + window.location.search
  );
  const [path, cari = ''] = url.split('?');
  const bagian = path.split('/').filter(Boolean).map(decodeURIComponent);
  return { path: `/${bagian.join('/')}`, bagian, query: new URLSearchParams(cari) };
}

interface TautanProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  ke: string;
}

export function Tautan({ ke, onClick, ...sisa }: TautanProps) {
  const klik = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigasi(ke);
  };
  return <a href={ke} onClick={klik} {...sisa} />;
}
