import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ChainState,
  Deployment,
  Notify,
  RoleId,
  StatusTransaksi,
  Transaksi,
  VerificationStatus,
  WalletConnection,
} from '../types/scholarchain';
import { getMetaMask, loadDeployment, pesanError, samaWallet, ScholarChainClient } from './scholarChain';

const KUNCI_KONEKSI = 'scholarchain_koneksi';

function koneksiTersimpan(): WalletConnection | null {
  try {
    return JSON.parse(window.localStorage.getItem(KUNCI_KONEKSI) ?? 'null') as WalletConnection | null;
  } catch {
    return null;
  }
}

export function peranDari(chain: ChainState, address: string): RoleId {
  if (samaWallet(chain.admin, address)) return 'admin';
  const penerbit = chain.issuers.find((i) => samaWallet(i.wallet, address));
  if (!penerbit) return 'mahasiswa';
  return penerbit.category === 'Kampus' ? 'kampus' : 'penyelenggara';
}

/** Koneksi ke kontrak, isi blockchain, dan wallet yang sedang dipakai. */
export function useScholarChain(wallets: string[], notify: Notify) {
  const [deployment, setDeployment] = useState<Deployment | null>(null);
  const [chain, setChain] = useState<ChainState | null>(null);
  const [gagal, setGagal] = useState(false);
  const [koneksi, setKoneksi] = useState<WalletConnection | null>(koneksiTersimpan);
  const [sibuk, setSibuk] = useState(false);
  const [riwayat, setRiwayat] = useState<Transaksi[]>([]);
  const [transaksi, setTransaksi] = useState<StatusTransaksi | null>(null);

  const walletsRef = useRef(wallets);
  walletsRef.current = wallets;
  const blokRef = useRef(-1);

  const client = useMemo(() => (deployment ? new ScholarChainClient(deployment) : null), [deployment]);

  const muatUlang = useCallback(async () => {
    if (!client) return;
    try {
      const [data, daftar] = await Promise.all([client.load(walletsRef.current), client.riwayat()]);
      blokRef.current = data.blockNumber;
      setChain(data);
      setRiwayat(daftar);
      setGagal(false);
    } catch {
      setGagal(true);
    }
  }, [client]);

  const mulai = useCallback(async () => {
    const d = await loadDeployment();
    setGagal(!d);
    setDeployment(d);
  }, []);

  useEffect(() => {
    void mulai();
  }, [mulai]);

  // Memuat data pertama kali, lalu setiap ada blok baru (termasuk dari tab atau browser lain)
  useEffect(() => {
    if (!client) return;
    void muatUlang();
    const timer = window.setInterval(async () => {
      try {
        if ((await client.blockNumber()) !== blokRef.current) await muatUlang();
      } catch {
        setGagal(true);
        blokRef.current = -1;
      }
    }, 4000);
    return () => {
      window.clearInterval(timer);
      client.provider.destroy();
    };
  }, [client, muatUlang]);

  useEffect(() => {
    window.localStorage.setItem(KUNCI_KONEKSI, JSON.stringify(koneksi));
  }, [koneksi]);

  // Ikuti pergantian akun di MetaMask
  const modeMetaMask = koneksi?.mode === 'metamask';
  useEffect(() => {
    const metamask = getMetaMask();
    if (!modeMetaMask) return;
    if (!metamask) {
      setKoneksi(null);
      return;
    }
    const gantiAkun = (akun: unknown) => {
      const [address] = akun as string[];
      setKoneksi(address ? { mode: 'metamask', address } : null);
    };
    metamask.request({ method: 'eth_accounts' }).then(gantiAkun, () => setKoneksi(null));
    metamask.on('accountsChanged', gantiAkun);
    return () => metamask.removeListener('accountsChanged', gantiAkun);
  }, [modeMetaMask]);

  const hubungkanMetaMask = useCallback(async () => {
    if (!client) return;
    try {
      setKoneksi({ mode: 'metamask', address: await client.hubungkanMetaMask() });
    } catch (error) {
      notify(pesanError(error), 'error');
    }
  }, [client, notify]);

  /** Menjalankan aksi blockchain. Hasilnya null jika gagal, dan alasannya sudah ditampilkan. */
  const jalankan = useCallback(
    async <T,>(aksi: (c: ScholarChainClient, k: WalletConnection) => Promise<T>): Promise<T | null> => {
      if (!client || !koneksi) {
        notify('Hubungkan wallet terlebih dahulu.', 'warning');
        return null;
      }
      setSibuk(true);
      try {
        return await aksi(client, koneksi);
      } catch (error) {
        setTransaksi(null);
        notify(pesanError(error), 'error');
        return null;
      } finally {
        await muatUlang();
        setSibuk(false);
      }
    },
    [client, koneksi, muatUlang, notify]
  );

  const kirim = useCallback(
    async (fungsi: string, ...args: unknown[]) =>
      (await jalankan((c, k) => c.kirim(k, fungsi, args, setTransaksi))) !== null,
    [jalankan]
  );

  const tandaTangani = async (pesan: string): Promise<string> => {
    if (!client || !koneksi) throw new Error('Hubungkan wallet terlebih dahulu.');
    return client.tandaTangani(koneksi, pesan);
  };

  const catatVerifikasi = useCallback(
    (credentialId: string, hash: string): Promise<VerificationStatus | null> =>
      jalankan((c, k) => c.catatVerifikasi(k, credentialId, hash, setTransaksi)),
    [jalankan]
  );

  const tutupTransaksi = useCallback(() => setTransaksi(null), []);

  return {
    client,
    riwayat,
    transaksi,
    tutupTransaksi,
    deployment,
    chain,
    gagal,
    koneksi,
    sibuk,
    mulai,
    muatUlang,
    hubungkanMetaMask,
    pakaiAkunUji: (address: string) => setKoneksi({ mode: 'uji', address }),
    putuskan: () => setKoneksi(null),
    kirim,
    tandaTangani,
    catatVerifikasi,
  };
}
