import { useEffect } from 'react';
import { useApp } from '../../app/AppContext';
import { PERAN } from '../../app/menu';
import { peranDari } from '../../chain/useScholarChain';
import { Halaman } from '../../components/dasar';
import { ChainMati } from '../../components/Gerbang';
import { JUDUL_BAGIAN, KARTU, TEKS, TOMBOL_KEDUA } from '../../components/ui';
import { ROLE_LABEL, ROLE_TUGAS } from '../../data/initialState';
import { navigasi } from '../../router';
import { shortenHash } from '../../utils/crypto';

export function Masuk() {
  const { sc, deployment, chain, role } = useApp();

  useEffect(() => {
    if (role) navigasi(`/${role}`, true);
  }, [role]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      <Halaman judul="Masuk" deskripsi="Tidak ada kata sandi. Wallet yang dipakai menentukan peran dan halaman yang terbuka.">
        {sc.gagal ? (
          <ChainMati />
        ) : !deployment || !chain ? (
          <p className={KARTU}>Menghubungkan ke blockchain...</p>
        ) : (
          <div className="grid lg:grid-cols-[1fr_20rem] gap-8 items-start">
            <section className="flex flex-col gap-4">
              <h2 className={JUDUL_BAGIAN}>Pilih akun uji</h2>
              {PERAN.map((p) => (
                <div key={p} className="border-t border-garis pt-4 grid sm:grid-cols-[1fr_1.2fr] gap-4">
                  <div>
                    <h3 className="text-[17px] font-semibold">{ROLE_LABEL[p]}</h3>
                    <p className="text-[14px] leading-5 text-redup">{ROLE_TUGAS[p]}</p>
                  </div>
                  <ul className="flex flex-col gap-2">
                    {deployment.akunUji
                      .filter((a) => peranDari(chain, a.address) === p)
                      .map((a) => (
                        <li key={a.address}>
                          <button
                            type="button"
                            onClick={() => sc.pakaiAkunUji(a.address)}
                            className="w-full min-h-12 px-4 py-2 rounded-md border border-tepi bg-kertas flex flex-wrap items-baseline justify-between gap-x-3 text-left hover:border-navy hover:bg-navy-muda active:bg-garis"
                          >
                            <span className="text-[15px] font-semibold">{a.nama}</span>
                            <span className="font-mono text-[13px] text-redup">{shortenHash(a.address)}</span>
                          </button>
                        </li>
                      ))}
                  </ul>
                </div>
              ))}
            </section>
            <section className={KARTU}>
              <h2 className={JUDUL_BAGIAN}>Atau pakai MetaMask</h2>
              <p className={TEKS}>
                Setiap transaksi akan meminta persetujuan Anda di MetaMask. Pakai akun uji yang sudah diimpor, bukan
                wallet berisi aset asli.
              </p>
              <button type="button" onClick={() => void sc.hubungkanMetaMask()} className={TOMBOL_KEDUA}>
                Hubungkan MetaMask
              </button>
            </section>
          </div>
        )}
      </Halaman>
    </div>
  );
}
