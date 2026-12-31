export function shortenHash(hash: string, prefixLen = 6, suffixLen = 4): string {
  const clean = hash.trim();
  if (clean.length <= prefixLen + suffixLen + 3) return clean;
  return `${clean.slice(0, prefixLen)}...${clean.slice(-suffixLen)}`;
}

export function formatBlockNumber(num: number): string {
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Contoh: 29 Des 2026 */
export function formatTanggal(detikUnix: number): string {
  return new Date(detikUnix * 1000).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/** Contoh: 29 Des 2026, 14.05 */
export function formatWaktu(detikUnix: number): string {
  return new Date(detikUnix * 1000).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Akhir hari (waktu lokal) dari tanggal YYYY-MM-DD, dalam detik Unix */
export function akhirHari(tanggal: string): number {
  return Math.floor(new Date(`${tanggal}T23:59:59`).getTime() / 1000);
}

/** Tanggal hari ini (waktu lokal), format YYYY-MM-DD */
export function tanggalHariIni(): string {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/** Membuka PDF di tab baru. File jenis lain diunduh, supaya isinya tidak dijalankan browser. */
export async function bukaFile(file: File): Promise<void> {
  const pdf = (await file.slice(0, 5).text()) === '%PDF-';
  const url = URL.createObjectURL(new Blob([file], { type: pdf ? 'application/pdf' : 'application/octet-stream' }));
  if (!pdf || !window.open(url, '_blank')) {
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
  }
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export const sekarangDetik = () => Math.floor(Date.now() / 1000);

export async function sha256HexFromFile(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  const bytes = Array.from(new Uint8Array(digest));
  return '0x' + bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function generateCredentialId(existingIds: string[]): string {
  const prefix = `SC-${new Date().getFullYear()}-`;
  const nomor = existingIds
    .filter((id) => id.startsWith(prefix))
    .map((id) => Number.parseInt(id.slice(prefix.length), 10))
    .filter(Number.isFinite);
  return prefix + String(Math.max(0, ...nomor) + 1).padStart(4, '0');
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}
