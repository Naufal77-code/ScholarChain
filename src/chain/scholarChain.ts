import {
  BrowserProvider,
  Contract,
  JsonRpcProvider,
  type ContractTransactionReceipt,
  type Eip1193Provider,
  type Signer,
} from 'ethers';
import { ON_CHAIN_VERIFICATION_STATUS, SCHOLARCHAIN_ABI } from '../contracts/scholarChainAbi';
import type {
  ChainState,
  Credential,
  DataTypeDef,
  Deployment,
  Issuer,
  VerificationStatus,
  WalletConnection,
} from '../types/scholarchain';
import { shortenHash } from '../utils/crypto';

type MetaMask = Eip1193Provider & {
  on(event: string, listener: (...args: unknown[]) => void): void;
  removeListener(event: string, listener: (...args: unknown[]) => void): void;
};

export const samaWallet = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function getMetaMask(): MetaMask | null {
  return (window as unknown as { ethereum?: MetaMask }).ethereum ?? null;
}

/** Alamat kontrak ditulis oleh scripts/chain.mjs saat `npm start`. */
export async function loadDeployment(): Promise<Deployment | null> {
  try {
    const respons = await fetch('/deployment.json', { cache: 'no-store' });
    return respons.ok ? ((await respons.json()) as Deployment) : null;
  } catch {
    return null;
  }
}

export function statusVerifikasi(nilai: bigint | number): VerificationStatus {
  return ON_CHAIN_VERIFICATION_STATUS[Number(nilai) as keyof typeof ON_CHAIN_VERIFICATION_STATUS];
}

export class ScholarChainClient {
  readonly provider: JsonRpcProvider;
  private readonly kontrak: Contract;

  constructor(readonly deployment: Deployment) {
    this.provider = new JsonRpcProvider(deployment.rpcUrl, deployment.chainId, {
      staticNetwork: true,
      cacheTimeout: -1,
    });
    this.kontrak = new Contract(deployment.address, SCHOLARCHAIN_ABI, this.provider);
  }

  blockNumber(): Promise<number> {
    return this.provider.getBlockNumber();
  }

  /** Membaca seluruh data kontrak. `wallets` adalah wallet mahasiswa yang dikenal aplikasi. */
  async load(wallets: string[]): Promise<ChainState> {
    const k = this.kontrak;
    const [blockNumber, admin, alamatPenerbit, idJenis] = await Promise.all([
      this.blockNumber(),
      k.admin() as Promise<string>,
      k.getAllIssuers() as Promise<string[]>,
      k.getAllDataTypeIds() as Promise<string[]>,
    ]);

    const issuers: Issuer[] = await Promise.all(
      [...alamatPenerbit].map(async (wallet) => {
        const i = await k.getIssuer(wallet);
        return {
          wallet,
          name: i.name,
          category: Number(i.category) === 0 ? 'Kampus' : 'Penyelenggara',
          active: i.active,
        } as Issuer;
      })
    );
    const dataTypes: DataTypeDef[] = await Promise.all(
      [...idJenis].map(async (id) => {
        const d = await k.getDataType(id);
        return { id, name: d.name, campusOnly: d.campusOnly, active: d.active };
      })
    );

    const penyelenggara = issuers.filter((i) => i.category === 'Penyelenggara');
    const namaPenerbit = (wallet: string) =>
      issuers.find((i) => samaWallet(i.wallet, wallet))?.name ?? shortenHash(wallet);
    const idData = (await Promise.all(issuers.map((i) => k.getIssuerCredentials(i.wallet)))).flatMap(
      (daftar) => [...daftar] as string[]
    );

    const credentials: Credential[] = await Promise.all(
      idData.map(async (id) => {
        const [c, riwayat, batas] = await Promise.all([
          k.getCredential(id),
          k.getVerifications(id),
          Promise.all(penyelenggara.map((p) => k.getAccessExpiry(id, p.wallet))),
        ]);
        const penerbit = issuers.find((i) => samaWallet(i.wallet, c.issuer))!;
        return {
          id,
          studentWallet: c.student,
          studentName: shortenHash(c.student),
          title: c.title,
          type: dataTypes.find((d) => d.id === c.dataTypeId)?.name ?? '-',
          issuer: penerbit.name,
          issuerWallet: c.issuer,
          issuerCategory: penerbit.category,
          hashFull: c.documentHash,
          issuedAt: Number(c.issuedAt),
          status: Number(c.status) === 0 ? 'Berlaku' : 'Dicabut',
          note: c.revocationNote,
          grants: penyelenggara
            .map((p, i) => ({ wallet: p.wallet, name: p.name, expiresAt: Number(batas[i]) }))
            .filter((g) => g.expiresAt > 0),
          verifications: [...riwayat].map((v) => ({
            verifier: v.verifier,
            verifierName: namaPenerbit(v.verifier),
            checkedHash: v.checkedHash,
            result: statusVerifikasi(v.result),
            verifiedAt: Number(v.verifiedAt),
          })),
        } as Credential;
      })
    );
    credentials.sort((a, b) => b.issuedAt - a.issuedAt || b.id.localeCompare(a.id));

    const semuaWallet = [
      ...new Set([...wallets, ...credentials.map((c) => c.studentWallet)].map((w) => w.toLowerCase())),
    ];
    const verifiedAt: Record<string, number> = {};
    await Promise.all(
      semuaWallet.map(async (wallet) => {
        const s = await k.getStudent(wallet);
        if (s.verified) verifiedAt[wallet] = Number(s.verifiedAt);
      })
    );

    return { admin, blockNumber, issuers, dataTypes, credentials, verifiedAt };
  }

  private async signer(koneksi: WalletConnection): Promise<Signer> {
    if (koneksi.mode === 'uji') return this.provider.getSigner(koneksi.address);
    const metamask = getMetaMask();
    if (!metamask) throw new Error('MetaMask belum terpasang di browser ini.');
    await this.pastikanJaringan(metamask);
    return new BrowserProvider(metamask).getSigner(koneksi.address);
  }

  /** Tanda tangan untuk masuk ke server data. Tidak ada transaksi. */
  async tandaTangani(koneksi: WalletConnection, pesan: string): Promise<string> {
    // Ganache hanya punya eth_sign, bukan personal_sign
    if (koneksi.mode === 'uji') {
      return (await this.provider.getSigner(koneksi.address))._legacySignMessage(pesan);
    }
    const tandaTangan = async () => (await this.signer(koneksi)).signMessage(pesan);
    try {
      return await tandaTangan();
    } catch (error) {
      // 4100: MetaMask menganggap izin akun untuk web ini belum ada, jadi izinnya diminta ulang sekali
      const e = error as { error?: { code?: number }; info?: { error?: { code?: number } } };
      if ((e.error?.code ?? e.info?.error?.code) !== 4100) throw error;
      await getMetaMask()?.request({ method: 'wallet_requestPermissions', params: [{ eth_accounts: {} }] });
      return tandaTangan();
    }
  }

  /** Mengirim transaksi dan menunggu sampai tercatat di blok. */
  async kirim(
    koneksi: WalletConnection,
    fungsi: string,
    ...args: unknown[]
  ): Promise<ContractTransactionReceipt> {
    // Dicoba dulu tanpa transaksi supaya alasan penolakan kontrak terbaca jelas
    await this.kontrak[fungsi].staticCall(...args, { from: koneksi.address });
    const signer = await this.signer(koneksi);
    const tx = await (this.kontrak.connect(signer) as Contract)[fungsi](...args);
    return tx.wait();
  }

  /** Mencatat pemeriksaan dan mengembalikan hasil yang dihitung kontrak. */
  async catatVerifikasi(
    koneksi: WalletConnection,
    credentialId: string,
    hash: string
  ): Promise<VerificationStatus> {
    const struk = await this.kirim(koneksi, 'recordVerification', credentialId, hash);
    for (const log of struk.logs) {
      const event = this.kontrak.interface.parseLog(log);
      if (event?.name === 'VerificationRecorded') return statusVerifikasi(event.args.result);
    }
    throw new Error('Hasil pemeriksaan tidak ditemukan pada transaksi.');
  }

  async hubungkanMetaMask(): Promise<string> {
    const metamask = getMetaMask();
    if (!metamask) throw new Error('MetaMask belum terpasang di browser ini.');
    const [alamat] = (await metamask.request({ method: 'eth_requestAccounts' })) as string[];
    if (!alamat) throw new Error('Tidak ada akun MetaMask yang dipilih.');
    await this.pastikanJaringan(metamask);
    return alamat;
  }

  private async pastikanJaringan(metamask: MetaMask): Promise<void> {
    const chainId = `0x${this.deployment.chainId.toString(16)}`;
    if ((await metamask.request({ method: 'eth_chainId' })) === chainId) return;
    try {
      await metamask.request({ method: 'wallet_switchEthereumChain', params: [{ chainId }] });
    } catch (error) {
      const kode =
        (error as { code?: number }).code ??
        (error as { data?: { originalError?: { code?: number } } }).data?.originalError?.code;
      if (kode === 4001) throw error;
      await metamask.request({
        method: 'wallet_addEthereumChain',
        params: [
          {
            chainId,
            chainName: 'ScholarChain Lokal',
            rpcUrls: [this.deployment.rpcUrl],
            nativeCurrency: { name: 'Ether Uji', symbol: 'ETH', decimals: 18 },
          },
        ],
      });
    }
  }
}

const PESAN_ERROR: Record<string, string> = {
  OnlyAdmin: 'Hanya Admin yang boleh melakukan ini.',
  OnlyActiveIssuer: 'Akun ini bukan penerbit aktif. Minta Admin mendaftarkan atau mengaktifkannya.',
  OnlyActiveCampus: 'Hanya kampus aktif yang boleh melakukan ini.',
  OnlyActiveOrganizer: 'Hanya untuk penyelenggara yang terdaftar dan aktif.',
  OnlyCredentialIssuer: 'Hanya penerbit asal yang bisa mencabut data ini.',
  OnlyCredentialOwner: 'Hanya pemilik data yang bisa mengatur izinnya.',
  InvalidAddress: 'Alamat wallet tidak valid.',
  EmptyInput: 'Masih ada isian yang kosong.',
  AlreadyExists: 'Data tersebut sudah terdaftar di blockchain.',
  NotFound: 'Data tidak ditemukan di blockchain.',
  DataTypeInactive: 'Jenis data ini sedang dinonaktifkan Admin.',
  CampusOnlyDataType: 'Jenis data ini hanya boleh diterbitkan kampus.',
  CredentialAlreadyRevoked: 'Data ini sudah dicabut.',
  StudentNotVerified: 'Mahasiswa belum diverifikasi kampus.',
  StudentAlreadyVerified: 'Mahasiswa ini sudah diverifikasi.',
  HashAlreadyRegistered: 'File yang sama persis sudah pernah diterbitkan.',
  InvalidExpiry: 'Batas waktu izin sudah lewat.',
  AccessNotActive: 'Izin ini memang tidak aktif.',
  AccessDenied: 'Belum ada izin dari mahasiswa, atau izinnya sudah habis atau dicabut.',
};

export function pesanError(error: unknown): string {
  const e = error as {
    code?: string | number;
    revert?: { name?: string };
    shortMessage?: string;
    message?: string;
    error?: { code?: number; message?: string };
    info?: { error?: { code?: number; message?: string } };
  };
  if (e.revert?.name) return PESAN_ERROR[e.revert.name] ?? `Ditolak kontrak: ${e.revert.name}`;
  if (e.code === 'ACTION_REJECTED' || e.code === 4001 || e.info?.error?.code === 4001) {
    return 'Permintaan dibatalkan di MetaMask.';
  }
  if (e.code === -32002) return 'MetaMask sedang menunggu jawaban Anda. Buka ikon MetaMask.';
  // ethers membungkus error MetaMask yang tidak dikenalnya, jadi alasan aslinya diambil dari dalam
  const asli = e.error?.message ?? e.info?.error?.message;
  if (asli) return `MetaMask: ${asli}`;
  return e.shortMessage ?? e.message ?? 'Terjadi kesalahan yang tidak dikenal.';
}
