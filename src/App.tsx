import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { samaWallet } from './chain/scholarChain';
import { peranDari, useScholarChain } from './chain/useScholarChain';
import type { IssuePayload } from './components/IssueForm';
import { PortalAdmin } from './components/PortalAdmin';
import { PortalKampus } from './components/PortalKampus';
import { PortalMahasiswa, type ProfileInput } from './components/PortalMahasiswa';
import { PortalPenyelenggara } from './components/PortalPenyelenggara';
import type { ScholarshipPayload } from './components/ScholarshipForm';
import { Sidebar } from './components/Sidebar';
import { ToastBanner } from './components/ToastBanner';
import { TopNavbar } from './components/TopNavbar';
import { KARTU, TOMBOL_UTAMA } from './components/ui';
import { ChainOffline, WalletPanel } from './components/WalletPanel';
import { ROLE_LABEL } from './data/initialState';
import { api } from './server/api';
import { useServer } from './server/useServer';
import type {
  Application,
  ApplicationStatus,
  Credential,
  Issuer,
  Notify,
  OffchainState,
  RoleId,
  Scholarship,
  Student,
  ToastMessage,
} from './types/scholarchain';
import {
  akhirHari,
  bukaFile,
  generateCredentialId,
  sekarangDetik,
} from './utils/crypto';

const OFFCHAIN_KOSONG: OffchainState = { profiles: [], scholarships: [], applications: [], dokumen: [] };
const SEHARI = 24 * 3600;
/** Setelah pendaftaran ditutup, penyelenggara masih punya waktu untuk memeriksa. */
const HARI_SELEKSI = 30;

export default function App() {
  const [wallets, setWallets] = useState<string[]>([]);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const notify = useCallback<Notify>((text, tone = 'info') => {
    window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), text, tone });
    toastTimer.current = window.setTimeout(() => setToast(null), 7000);
  }, []);

  const sc = useScholarChain(wallets, notify);
  const { chain, deployment, koneksi, kirim, muatUlang } = sc;
  const server = useServer(deployment && koneksi ? koneksi.address : null, sc.tandaTangani, notify);
  const offchain = server.isi ?? OFFCHAIN_KOSONG;
  const sibuk = sc.sibuk || server.proses;

  useEffect(() => {
    setWallets(offchain.profiles.map((p) => p.wallet));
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

  const role = chain && koneksi ? peranDari(chain, koneksi.address) : null;
  const issuer = koneksi && chain?.issuers.find((i) => samaWallet(i.wallet, koneksi.address));

  const handleSelectRole = (tujuan: RoleId) => {
    if (tujuan === role) return;
    const akun = deployment?.akunUji.find((a) => a.peran === tujuan);
    if (koneksi?.mode === 'metamask') {
      notify(`Untuk membuka Portal ${ROLE_LABEL[tujuan]}, ganti akun di MetaMask.`, 'info');
    } else if (akun) {
      sc.pakaiAkunUji(akun.address);
      setToast(null);
    }
  };

  // ---------- Mahasiswa ----------
  const handleSaveProfile = async (profil: ProfileInput) => {
    if (await server.jalankan((t) => api.simpanProfil(t, profil))) {
      notify('Profil tersimpan. Tunggu verifikasi dari kampus.', 'success');
    }
  };

  const handleGrant = async (cred: Credential, organizer: Issuer, hari: number) => {
    if (await kirim('grantAccess', cred.id, organizer.wallet, sekarangDetik() + hari * SEHARI)) {
      notify(`${organizer.name} mendapat izin untuk ${cred.id} selama ${hari} hari.`, 'success');
    }
  };

  const handleRevokeAccess = async (cred: Credential, wallet: string, nama: string) => {
    if (await kirim('revokeAccess', cred.id, wallet)) {
      notify(`Izin ${nama} untuk ${cred.id} sudah dicabut.`, 'success');
    }
  };

  const handleApply = async (scholarship: Scholarship, credentialIds: string[]) => {
    const sampai = akhirHari(scholarship.deadline) + HARI_SELEKSI * SEHARI;
    for (const id of credentialIds) {
      // Izin yang sudah cukup lama tidak perlu dikirim ulang
      const izin = credentials
        .find((c) => c.id === id)
        ?.grants.find((g) => samaWallet(g.wallet, scholarship.organizerWallet));
      if (izin && izin.expiresAt >= sampai) continue;
      if (!(await kirim('grantAccess', id, scholarship.organizerWallet, sampai))) return;
    }
    if (await server.jalankan((t) => api.daftar(t, { scholarshipId: scholarship.id, credentialIds }))) {
      notify(`Pendaftaran ${scholarship.title} terkirim dengan ${credentialIds.length} data.`, 'success');
    }
  };

  // ---------- Dokumen ----------
  const handleFetch = (id: string) => server.jalankan((t) => api.ambilDokumen(t, id));

  const handleOpen = async (cred: Credential) => {
    const file = await handleFetch(cred.id);
    if (file) await bukaFile(file);
  };

  const handleUpload = async (cred: Credential, file: File) => {
    if (await server.jalankan((t) => api.unggahDokumen(t, cred.id, file))) {
      notify(`Dokumen ${cred.id} tersimpan terenkripsi di server.`, 'success');
    }
  };

  // ---------- Kampus & Penyelenggara ----------
  const handleVerifyStudent = async (student: Student) => {
    if (await kirim('verifyStudent', student.wallet)) {
      notify(`Identitas ${student.name} sudah diverifikasi.`, 'success');
    }
  };

  const handleIssue = async ({ student, dataType, title, hash, file }: IssuePayload) => {
    const id = generateCredentialId(credentials.map((c) => c.id));
    if (!(await kirim('issueCredential', id, student.wallet, dataType.id, title, hash))) return false;
    if (await server.jalankan((t) => api.unggahDokumen(t, id, file))) {
      notify(`${title} diterbitkan untuk ${student.name} dengan ID ${id}.`, 'success');
    } else {
      notify(`${id} sudah terbit, tetapi dokumennya gagal disimpan. Unggah lagi dari tabel riwayat.`, 'warning');
    }
    return true;
  };

  const handleCreateScholarship = async (payload: ScholarshipPayload) => {
    const berhasil = (await server.jalankan((t) => api.buatBeasiswa(t, payload))) !== null;
    if (berhasil) notify(`Pendaftaran ${payload.title} sudah dibuka.`, 'success');
    return berhasil;
  };

  const handleRevoke = async (cred: Credential) => {
    const alasan = window.prompt(
      `Cabut ${cred.title} (${cred.id})? Pencabutan tidak bisa dibatalkan.\n\nAlasan (terlihat publik):`,
      'Data tidak berlaku lagi'
    );
    if (alasan === null) return;
    if (await kirim('revokeCredential', cred.id, alasan.trim())) {
      notify(`${cred.id} sudah dicabut.`, 'warning');
    }
  };

  const handleDecide = async (app: Application, status: ApplicationStatus) => {
    if (!(await server.jalankan((t) => api.putuskan(t, app.id, status)))) return;
    const nama = students.find((s) => samaWallet(s.wallet, app.applicantWallet))?.name ?? 'Pendaftar';
    notify(
      status === 'Diproses' ? `Keputusan untuk ${nama} dibatalkan.` : `Pendaftaran ${nama} ${status.toLowerCase()}.`,
      status === 'Diterima' ? 'success' : 'info'
    );
  };

  // ---------- Tampilan ----------
  const isi = () => {
    if (sc.gagal) return <ChainOffline onRetry={() => void sc.mulai().then(muatUlang)} />;
    if (!deployment || !chain) return <p className={KARTU}>Memuat data blockchain...</p>;
    if (!koneksi || !role) {
      return (
        <WalletPanel
          deployment={deployment}
          onMetaMask={() => void sc.hubungkanMetaMask()}
          onAkunUji={sc.pakaiAkunUji}
        />
      );
    }

    if (role === 'admin') {
      return (
        <PortalAdmin
          issuers={chain.issuers}
          dataTypes={chain.dataTypes}
          sibuk={sibuk}
          onAddIssuer={(p) => kirim('addIssuer', p.wallet, p.name, p.category === 'Kampus' ? 0 : 1)}
          onAddDataType={(p) => kirim('addDataType', p.name, p.campusOnly)}
          onSetIssuerActive={(wallet, aktif) => kirim('setIssuerActive', wallet, aktif)}
          onSetDataTypeActive={(id, aktif) => kirim('setDataTypeActive', id, aktif)}
          onNotify={notify}
        />
      );
    }

    if (server.gagal) {
      return (
        <section className={KARTU}>
          <p className="text-[14px]">Belum masuk ke server data: {server.gagal}</p>
          <button type="button" onClick={() => void server.muat()} className={`${TOMBOL_UTAMA} self-start`}>
            Coba masuk lagi
          </button>
        </section>
      );
    }
    if (!server.isi) {
      return (
        <p className={KARTU}>
          {koneksi.mode === 'metamask' ? 'Setujui tanda tangan di MetaMask untuk masuk. Tidak ada biaya.' : 'Memuat data...'}
        </p>
      );
    }

    if (issuer) {
      if (!issuer.active) {
        return <p className={KARTU}>{issuer.name} sedang dinonaktifkan oleh Admin.</p>;
      }
      const jenisAktif = chain.dataTypes.filter((d) => d.active);
      if (issuer.category === 'Kampus') {
        return (
          <PortalKampus
            key={issuer.wallet}
            issuerName={issuer.name}
            students={students}
            credentials={credentials.filter((c) => samaWallet(c.issuerWallet, issuer.wallet))}
            dataTypes={jenisAktif}
            dokumen={offchain.dokumen}
            sibuk={sibuk}
            onOpen={(c) => void handleOpen(c)}
            onUpload={(c, f) => void handleUpload(c, f)}
            onVerifyStudent={(s) => void handleVerifyStudent(s)}
            onIssue={handleIssue}
            onRevoke={(c) => void handleRevoke(c)}
            onNotify={notify}
          />
        );
      }
      return (
        <PortalPenyelenggara
          key={issuer.wallet}
          issuer={issuer}
          students={students}
          credentials={credentials}
          dataTypes={jenisAktif}
          scholarships={offchain.scholarships}
          applications={offchain.applications}
          dokumen={offchain.dokumen}
          sibuk={sibuk}
          onOpen={(c) => void handleOpen(c)}
          onUpload={(c, f) => void handleUpload(c, f)}
          onFetch={handleFetch}
          onCreateScholarship={handleCreateScholarship}
          onDecide={(a, s) => void handleDecide(a, s)}
          onVerify={sc.catatVerifikasi}
          onIssue={handleIssue}
          onRevoke={(c) => void handleRevoke(c)}
          onNotify={notify}
        />
      );
    }

    const milikSaya = (wallet: string) => samaWallet(wallet, koneksi.address);
    return (
      <PortalMahasiswa
        key={koneksi.address}
        wallet={koneksi.address}
        student={students.find((s) => milikSaya(s.wallet)) ?? null}
        credentials={credentials.filter((c) => milikSaya(c.studentWallet))}
        organizers={chain.issuers.filter((i) => i.active && i.category === 'Penyelenggara')}
        campuses={chain.issuers.filter((i) => i.active && i.category === 'Kampus')}
        scholarships={offchain.scholarships}
        applications={offchain.applications.filter((a) => milikSaya(a.applicantWallet))}
        dokumen={offchain.dokumen}
        sibuk={sibuk}
        onSaveProfile={(p) => void handleSaveProfile(p)}
        onOpen={(c) => void handleOpen(c)}
        onGrant={(c, o, h) => void handleGrant(c, o, h)}
        onRevokeAccess={(c, w, n) => void handleRevokeAccess(c, w, n)}
        onApply={(s, ids) => void handleApply(s, ids)}
        onNotify={notify}
      />
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <TopNavbar
        role={role}
        koneksi={koneksi}
        akunUji={deployment?.akunUji ?? []}
        onAkunUji={sc.pakaiAkunUji}
        onPutuskan={sc.putuskan}
      />
      <div className="flex-1 flex flex-col lg:flex-row">
        <Sidebar
          currentRole={role}
          onSelectRole={handleSelectRole}
          chainId={deployment?.chainId ?? null}
          blockNumber={chain?.blockNumber ?? null}
          terhubung={!sc.gagal && chain !== null}
          onReload={() => void Promise.all([muatUlang(), server.muat()])}
        />
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto flex flex-col gap-5 min-w-0">
          <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
          {server.isi && server.terputus && (
            <p role="alert" className="text-[13px] font-semibold text-light-error">
              Server data terputus. Klik Muat Ulang Data untuk mencoba lagi.
            </p>
          )}
          {isi()}
        </main>
      </div>
    </div>
  );
}
