import { useState } from 'react';
import { BadgeCheck, Check, Copy, XCircle } from 'lucide-react';
import type { Credential, Issuer, Notify } from '../types/scholarchain';
import { copyToClipboard, formatTanggal, sekarangDetik, shortenHash } from '../utils/crypto';
import { INPUT, TOMBOL_BAHAYA, TOMBOL_TEKS, TOMBOL_UTAMA } from './ui';

interface CredentialCardProps {
  credential: Credential;
  organizers: Issuer[];
  adaDokumen: boolean;
  sibuk: boolean;
  onOpen: (credential: Credential) => void;
  onGrant: (credential: Credential, organizer: Issuer, hari: number) => void;
  onRevokeAccess: (credential: Credential, wallet: string, nama: string) => void;
  onNotify: Notify;
}

/** Satu data di dompet mahasiswa beserta izin dan riwayat pemeriksaannya. */
export function CredentialCard({
  credential: cred,
  organizers,
  adaDokumen,
  sibuk,
  onOpen,
  onGrant,
  onRevokeAccess,
  onNotify,
}: CredentialCardProps) {
  const [wallet, setWallet] = useState('');
  const [hari, setHari] = useState(30);
  const [disalin, setDisalin] = useState(false);

  const berlaku = cred.status === 'Berlaku';
  const izinAktif = cred.grants.filter((g) => g.expiresAt >= sekarangDetik());
  const tujuan = organizers.find((o) => o.wallet === wallet) ?? organizers[0];

  const salin = async () => {
    if (await copyToClipboard(cred.hashFull)) {
      setDisalin(true);
      window.setTimeout(() => setDisalin(false), 1800);
    } else {
      onNotify('Hash gagal disalin.', 'error');
    }
  };

  return (
    <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col gap-3">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-title text-[16px] leading-6 font-semibold text-light-on-surface">{cred.title}</h3>
          <p className="text-[13px] leading-5 text-light-on-surface-variant">
            {cred.issuer} · {formatTanggal(cred.issuedAt)}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1 text-[12px] font-semibold shrink-0 ${berlaku ? 'text-success' : 'text-light-error'}`}
        >
          {berlaku ? <BadgeCheck className="w-4 h-4" aria-hidden="true" /> : <XCircle className="w-4 h-4" aria-hidden="true" />}
          {cred.status}
        </span>
      </header>

      <dl className="border-t border-light-outline-variant/70 pt-3 flex flex-col gap-2 text-[12px]">
        <div className="flex items-center justify-between gap-2">
          <dt className="font-semibold text-light-on-surface-variant">ID Data</dt>
          <dd className="font-mono">{cred.id}</dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="font-semibold text-light-on-surface-variant">Hash</dt>
          <dd className="flex items-center gap-1.5">
            <span title={cred.hashFull} className="font-mono">
              {shortenHash(cred.hashFull)}
            </span>
            <button
              type="button"
              onClick={() => void salin()}
              aria-label={`Salin hash ${cred.id}`}
              className="p-1 rounded text-light-on-surface-variant hover:text-light-primary cursor-pointer"
            >
              {disalin ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </dd>
        </div>
        {!berlaku && (
          <div className="flex items-center justify-between gap-2">
            <dt className="font-semibold text-light-on-surface-variant">Alasan dicabut</dt>
            <dd className="text-light-error font-semibold text-right">{cred.note || 'Dicabut penerbit'}</dd>
          </div>
        )}
      </dl>

      {adaDokumen ? (
        <button type="button" disabled={sibuk} onClick={() => onOpen(cred)} className={`${TOMBOL_TEKS} self-start`}>
          Buka dokumen
        </button>
      ) : (
        <p className="text-[12px] text-light-on-surface-variant">Dokumen belum diunggah penerbit.</p>
      )}

      <div className="flex flex-col gap-2 text-[12px]">
        <p className="font-semibold text-light-on-surface-variant">Izin akses aktif</p>
        {izinAktif.length === 0 && <p>Tidak ada. Data ini privat.</p>}
        {izinAktif.map((g) => (
          <div key={g.wallet} className="flex items-center justify-between gap-2">
            <span>
              {g.name}
              <span className="block text-light-on-surface-variant">sampai {formatTanggal(g.expiresAt)}</span>
            </span>
            <button
              type="button"
              disabled={sibuk}
              onClick={() => onRevokeAccess(cred, g.wallet, g.name)}
              className={TOMBOL_BAHAYA}
            >
              Cabut Izin
            </button>
          </div>
        ))}
      </div>

      {cred.verifications.length > 0 && (
        <details className="text-[12px]">
          <summary className="font-semibold text-light-on-surface-variant cursor-pointer">
            Riwayat pemeriksaan ({cred.verifications.length})
          </summary>
          <ul className="pt-2 flex flex-col gap-1">
            {cred.verifications.map((v, i) => (
              <li key={i}>
                {formatTanggal(v.verifiedAt)} · {v.verifierName}:{' '}
                <strong>{v.result.replace('_', ' ')}</strong>
              </li>
            ))}
          </ul>
        </details>
      )}

      {berlaku && tujuan && (
        <div className="mt-auto pt-3 border-t border-light-outline-variant/70 flex flex-col gap-2">
          <select aria-label="Penyelenggara tujuan" value={tujuan.wallet} onChange={(e) => setWallet(e.target.value)} className={INPUT}>
            {organizers.map((o) => (
              <option key={o.wallet} value={o.wallet}>
                {o.name}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <select aria-label="Lama izin" value={hari} onChange={(e) => setHari(Number(e.target.value))} className={INPUT}>
              {[7, 30, 90].map((h) => (
                <option key={h} value={h}>
                  {h} hari
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={sibuk}
              onClick={() => onGrant(cred, tujuan, hari)}
              className={`${TOMBOL_UTAMA} whitespace-nowrap`}
            >
              Beri Izin
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
