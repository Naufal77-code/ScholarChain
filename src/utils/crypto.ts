import type { ScholarChainState } from '../types/scholarchain';
import { INITIAL_STATE } from '../data/initialState';

const STORAGE_KEY = 'scholarchain_mvp_state_v1';

export function shortenHash(hash: string, prefixLen = 6, suffixLen = 4): string {
  const clean = hash.trim();
  if (clean.length <= prefixLen + suffixLen + 3) return clean;
  return `${clean.slice(0, prefixLen)}...${clean.slice(-suffixLen)}`;
}

export function formatBlockNumber(num: number): string {
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function formatTodayIndonesian(): string {
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ];
  const d = new Date();
  const day = String(d.getDate()).padStart(2, '0');
  const month = months[d.getMonth()];
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
}

export async function sha256HexFromFile(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  const bytes = Array.from(new Uint8Array(digest));
  return '0x' + bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256HexFromText(text: string): Promise<string> {
  const encoder = new TextEncoder();
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(text));
  const bytes = Array.from(new Uint8Array(digest));
  return '0x' + bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function generateCredentialId(existingIds: string[]): string {
  const used = new Set(existingIds.map((id) => id.toUpperCase()));
  let maxSeq = 919;
  for (const id of existingIds) {
    const match = /^SC-2026-(\d+)$/i.exec(id.trim());
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  let candidate = maxSeq + 1;
  while (used.has(`SC-2026-${String(candidate).padStart(4, '0')}`)) {
    candidate += 1;
  }
  return `SC-2026-${String(candidate).padStart(4, '0')}`;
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

export function loadPersistedState(): ScholarChainState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<ScholarChainState>;
    if (
      !parsed ||
      !Array.isArray(parsed.students) ||
      !Array.isArray(parsed.credentials) ||
      !Array.isArray(parsed.scholarships) ||
      !Array.isArray(parsed.applications) ||
      !Array.isArray(parsed.issuers) ||
      !Array.isArray(parsed.dataTypes)
    ) {
      return INITIAL_STATE;
    }
    return {
      blockNumber: typeof parsed.blockNumber === 'number' ? parsed.blockNumber : INITIAL_STATE.blockNumber,
      students: parsed.students,
      credentials: parsed.credentials,
      scholarships: parsed.scholarships,
      applications: parsed.applications,
      issuers: parsed.issuers,
      dataTypes: parsed.dataTypes,
    };
  } catch {
    return INITIAL_STATE;
  }
}

export function savePersistedState(state: ScholarChainState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}
