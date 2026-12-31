import { shortenHash } from '../utils/crypto';

/**
 * Hash SHA-256 digambar sebagai kotak 8x8. Satu kotak mewakili satu digit hash,
 * jadi dua file yang berbeda sedikit saja punya pola yang jauh berbeda.
 */
export function SidikJari({ hash, className = 'w-16' }: { hash: string; className?: string }) {
  const digit = hash.replace(/^0x/, '').padEnd(64, '0').slice(0, 64);
  return (
    <svg
      viewBox="0 0 80 80"
      role="img"
      aria-label={`Pola sidik jari dari hash ${shortenHash(hash)}`}
      className={`aspect-square shrink-0 ${className}`}
    >
      <rect width="80" height="80" className="fill-navy-muda" />
      {[...digit].map((d, i) => (
        <rect
          key={i}
          x={(i % 8) * 10}
          y={Math.floor(i / 8) * 10}
          width="10"
          height="10"
          className="fill-navy"
          opacity={[0, 0.3, 0.65, 1][parseInt(d, 16) >> 2]}
        />
      ))}
    </svg>
  );
}
