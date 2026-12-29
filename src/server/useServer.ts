import { useCallback, useEffect, useRef, useState } from 'react';
import { pesanError } from '../chain/scholarChain';
import type { Notify, OffchainState } from '../types/scholarchain';
import { api, ApiError, masuk } from './api';

const kunciToken = (address: string) => `scholarchain_sesi_${address.toLowerCase()}`;

interface DataAkun {
  address: string;
  isi: OffchainState;
}

/** Data di luar blockchain untuk wallet yang sedang dipakai. */
export function useServer(
  address: string | null,
  tandaTangani: (pesan: string) => Promise<string>,
  notify: Notify
) {
  const [data, setData] = useState<DataAkun | null>(null);
  const [gagal, setGagal] = useState<string | null>(null);
  const [proses, setProses] = useState(false);

  const tandaRef = useRef(tandaTangani);
  tandaRef.current = tandaTangani;
  const addressRef = useRef(address);
  addressRef.current = address;
  // Satu permintaan tanda tangan per wallet, walaupun beberapa data diminta bersamaan
  const sedangMasuk = useRef(new Map<string, Promise<string>>());

  const token = useCallback((alamat: string): Promise<string> => {
    const tersimpan = window.sessionStorage.getItem(kunciToken(alamat));
    if (tersimpan) return Promise.resolve(tersimpan);
    const berjalan = sedangMasuk.current.get(alamat);
    if (berjalan) return berjalan;
    const janji = masuk(alamat, (pesan) => tandaRef.current(pesan))
      .then((t) => {
        window.sessionStorage.setItem(kunciToken(alamat), t);
        return t;
      })
      .finally(() => sedangMasuk.current.delete(alamat));
    sedangMasuk.current.set(alamat, janji);
    return janji;
  }, []);

  /** Menjalankan permintaan, dan masuk ulang sekali jika sesinya habis. */
  const denganSesi = useCallback(
    async <T,>(alamat: string, aksi: (t: string) => Promise<T>): Promise<T> => {
      try {
        return await aksi(await token(alamat));
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 401) throw error;
        window.sessionStorage.removeItem(kunciToken(alamat));
        return aksi(await token(alamat));
      }
    },
    [token]
  );

  const muat = useCallback(async () => {
    if (!address) return;
    try {
      const isi = await denganSesi(address, api.data);
      if (addressRef.current !== address) return;
      setData((lama) =>
        lama?.address === address && JSON.stringify(lama.isi) === JSON.stringify(isi) ? lama : { address, isi }
      );
      setGagal(null);
    } catch (error) {
      if (addressRef.current === address) setGagal(pesanError(error));
    }
  }, [address, denganSesi]);

  useEffect(() => {
    setGagal(null);
    void muat();
  }, [muat]);

  // Data dari akun atau browser lain ikut masuk. Berhenti saat gagal supaya MetaMask tidak terus bertanya.
  useEffect(() => {
    if (gagal) return;
    const timer = window.setInterval(() => void muat(), 5000);
    return () => window.clearInterval(timer);
  }, [muat, gagal]);

  /** Hasilnya null jika gagal, dan alasannya sudah ditampilkan. */
  const jalankan = useCallback(
    async <T,>(aksi: (t: string) => Promise<T>): Promise<T | null> => {
      if (!address) return null;
      setProses(true);
      try {
        const hasil = await denganSesi(address, aksi);
        await muat();
        return hasil;
      } catch (error) {
        notify(pesanError(error), 'error');
        return null;
      } finally {
        setProses(false);
      }
    },
    [address, denganSesi, muat, notify]
  );

  const isi = data && data.address === address ? data.isi : null;
  return { isi, gagal: isi ? null : gagal, terputus: gagal !== null, proses, muat, jalankan };
}
