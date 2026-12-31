import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { samaWallet } from '../chain/scholarChain';
import { peranDari, useScholarChain } from '../chain/useScholarChain';
import { api } from '../server/api';
import { useServer } from '../server/useServer';
import type {
  Application,
  ApplicationStatus,
  Credential,
  DataTypeDef,
  Issuer,
  IssuerCategory,
  Notify,
  OffchainState,
  Scholarship,
  Student,
  StudentProfile,
  ToastMessage,
} from '../types/scholarchain';
import { akhirHari, bukaFile, generateCredentialId, sekarangDetik, shortenHash } from '../utils/crypto';

const OFFCHAIN_KOSONG: OffchainState = { profiles: [], scholarships: [], applications: [], dokumen: [] };
const SEHARI = 24 * 3600;
/** Setelah pendaftaran ditutup, penyelenggara masih punya waktu untuk memeriksa. */
const HARI_SELEKSI = 30;

export interface IsiTerbit {
  student: Student;
  dataType: DataTypeDef;
  title: string;
  hash: string;
  file: File;
}

/** @param perluServer false di halaman publik, supaya MetaMask tidak meminta tanda tangan di sana */
function useAplikasi(perluServer: boolean) {
  const [wallets, setWallets] = useState<string[]>([]);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const notify = useCallback<Notify>((text, tone = 'info') => {
    window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), text, tone });
    toastTimer.current = window.setTimeout(() => setToast(null), 8000);
  }, []);

  const sc = useScholarChain(wallets, notify);
  const { chain, deployment, koneksi, kirim, muatUlang } = sc;
  const role = chain && koneksi ? peranDari(chain, koneksi.address) : null;
  const server = useServer(
    perluServer && role && role !== 'admin' && koneksi ? koneksi.address : null,
    sc.tandaTangani,
    notify
  );
  const offchain = server.isi ?? OFFCHAIN_KOSONG;
  const sibuk = sc.sibuk || server.proses;

  useEffect(() => {
    if (offchain.profiles.length > 0) setWallets(offchain.profiles.map((p) => p.wallet));
  }, [offchain.profiles]);

  // Profil baru bisa berarti ada wallet baru yang status verifikasinya perlu dibaca
  useEffect(() => {
    void muatUlang();
  }, [wallets, muatUlang]);

  const students: Student[] = useMemo(
    () =>
      offchain.profiles.map((p) => {
        const verifiedAt = chain?.verifiedAt[p.wallet.toLowerCase()];
        return { ...p, verified: verifiedAt !== undefined, verifiedAt };
      }),
    [offchain.profiles, chain]
  );
  const credentials: Credential[] = useMemo(
    () =>
      (chain?.credentials ?? []).map((c) => ({
        ...c,
        studentName: students.find((s) => samaWallet(s.wallet, c.studentWallet))?.name ?? c.studentName,
      })),
    [chain, students]
  );

  const saya = koneksi?.address ?? '';
  const issuer = chain?.issuers.find((i) => samaWallet(i.wallet, saya)) ?? null;
  const dataTypes = chain?.dataTypes ?? [];
  const organizers = (chain?.issuers ?? []).filter((i) => i.active && i.category === 'Penyelenggara');
  const campuses = (chain?.issuers ?? []).filter((i) => i.active && i.category === 'Kampus');
  const beasiswaSaya = offchain.scholarships.filter((s) => samaWallet(s.organizerWallet, saya));

  /** Nama yang dikenal untuk sebuah wallet, atau alamat pendeknya. */
  const namaWallet = (wallet: string) => {
    if (chain && samaWallet(chain.admin, wallet)) return 'Admin';
    return (
      chain?.issuers.find((i) => samaWallet(i.wallet, wallet))?.name ??
      students.find((s) => samaWallet(s.wallet, wallet))?.name ??
      shortenHash(wallet)
    );
  };

  // ---------- Dokumen ----------
  const ambilDokumen = (id: string) => server.jalankan((t) => api.ambilDokumen(t, id));

  const bukaDokumen = async (cred: Credential) => {
    const file = await ambilDokumen(cred.id);
    if (file) await bukaFile(file);
  };

  const unggahDokumen = async (cred: Credential, file: File) => {
    if (await server.jalankan((t) => api.unggahDokumen(t, cred.id, file))) {
      notify(`Dokumen ${cred.id} tersimpan terenkripsi di server.`, 'success');
    }
  };

  // ---------- Mahasiswa ----------
  const simpanProfil = async (profil: Omit<StudentProfile, 'wallet'>) => {
    if (await server.jalankan((t) => api.simpanProfil(t, profil))) {
      notify('Profil tersimpan. Tunggu verifikasi dari kampus.', 'success');
    }
  };

  const beriIzin = async (cred: Credential, tujuan: Issuer, hari: number) => {
    if (await kirim('grantAccess', cred.id, tujuan.wallet, sekarangDetik() + hari * SEHARI)) {
      notify(`${tujuan.name} mendapat izin untuk ${cred.id} selama ${hari} hari.`, 'success');
    }
  };

  const cabutIzin = async (cred: Credential, wallet: string) => {
    if (await kirim('revokeAccess', cred.id, wallet)) {
      notify(`Izin ${namaWallet(wallet)} untuk ${cred.id} sudah dicabut.`, 'success');
    }
  };

  const daftarBeasiswa = async (beasiswa: Scholarship, credentialIds: string[]) => {
    const sampai = akhirHari(beasiswa.deadline) + HARI_SELEKSI * SEHARI;
    for (const id of credentialIds) {
      // Izin yang sudah cukup lama tidak perlu dikirim ulang
      const izin = credentials
        .find((c) => c.id === id)
        ?.grants.find((g) => samaWallet(g.wallet, beasiswa.organizerWallet));
      if (izin && izin.expiresAt >= sampai) continue;
      if (!(await kirim('grantAccess', id, beasiswa.organizerWallet, sampai))) return false;
    }
    const berhasil =
      (await server.jalankan((t) => api.daftar(t, { scholarshipId: beasiswa.id, credentialIds }))) !== null;
    if (berhasil) notify(`Pendaftaran ${beasiswa.title} terkirim dengan ${credentialIds.length} data.`, 'success');
    return berhasil;
  };

  // ---------- Kampus dan penyelenggara ----------
  const verifikasiMahasiswa = async (student: Student) => {
    if (await kirim('verifyStudent', student.wallet)) {
      notify(`Identitas ${student.name} sudah diverifikasi.`, 'success');
    }
  };

  const batalkanVerifikasi = async (student: Student) => {
    if (await kirim('revokeStudentVerification', student.wallet)) {
      notify(`Verifikasi ${student.name} dibatalkan.`, 'warning');
    }
  };

  /** Hasilnya ID data yang terbit, atau null jika gagal. */
  const terbitkan = async ({ student, dataType, title, hash, file }: IsiTerbit): Promise<string | null> => {
    const id = generateCredentialId(credentials.map((c) => c.id));
    if (!(await kirim('issueCredential', id, student.wallet, dataType.id, title, hash))) return null;
    if (await server.jalankan((t) => api.unggahDokumen(t, id, file))) {
      notify(`${title} diterbitkan untuk ${student.name} dengan ID ${id}.`, 'success');
    } else {
      notify(`${id} sudah terbit, tetapi filenya gagal disimpan. Unggah lagi di halaman ini.`, 'warning');
    }
    return id;
  };

  const cabutData = async (cred: Credential, alasan: string) => {
    if (await kirim('revokeCredential', cred.id, alasan)) notify(`${cred.id} sudah dicabut.`, 'warning');
  };

  const buatBeasiswa = async (isi: Pick<Scholarship, 'title' | 'level' | 'requiredTypes' | 'deadline'>) => {
    const berhasil = (await server.jalankan((t) => api.buatBeasiswa(t, isi))) !== null;
    if (berhasil) notify(`Pendaftaran ${isi.title} sudah dibuka.`, 'success');
    return berhasil;
  };

  const putuskan = async (app: Application, status: ApplicationStatus) => {
    if (!(await server.jalankan((t) => api.putuskan(t, app.id, status)))) return;
    const nama = namaWallet(app.applicantWallet);
    notify(
      status === 'Diproses' ? `Keputusan untuk ${nama} dibatalkan.` : `Pendaftaran ${nama} ${status.toLowerCase()}.`,
      status === 'Diterima' ? 'success' : 'info'
    );
  };

  // ---------- Admin ----------
  const tambahPenerbit = (nama: string, wallet: string, kategori: IssuerCategory) =>
    kirim('addIssuer', wallet, nama, kategori === 'Kampus' ? 0 : 1);

  return {
    sc,
    chain,
    deployment,
    koneksi,
    role,
    saya,
    issuer,
    server,
    offchain,
    students,
    credentials,
    dataTypes,
    organizers,
    campuses,
    beasiswaSaya,
    sibuk,
    toast,
    tutupToast: () => setToast(null),
    notify,
    namaWallet,
    ambilDokumen,
    bukaDokumen,
    unggahDokumen,
    simpanProfil,
    beriIzin,
    cabutIzin,
    daftarBeasiswa,
    verifikasiMahasiswa,
    batalkanVerifikasi,
    terbitkan,
    cabutData,
    buatBeasiswa,
    putuskan,
    tambahPenerbit,
    tambahJenis: (nama: string, khususKampus: boolean) => kirim('addDataType', nama, khususKampus),
    aturPenerbit: (wallet: string, aktif: boolean) => kirim('setIssuerActive', wallet, aktif),
    aturJenis: (id: string, aktif: boolean) => kirim('setDataTypeActive', id, aktif),
  };
}

const Konteks = createContext<ReturnType<typeof useAplikasi> | null>(null);

export function AppProvider({ perluServer, children }: { perluServer: boolean; children: ReactNode }) {
  return <Konteks.Provider value={useAplikasi(perluServer)}>{children}</Konteks.Provider>;
}

export function useApp() {
  const isi = useContext(Konteks);
  if (!isi) throw new Error('useApp harus dipakai di dalam AppProvider.');
  return isi;
}
