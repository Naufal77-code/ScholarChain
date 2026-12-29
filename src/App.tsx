import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PortalAdmin } from './components/PortalAdmin';
import { PortalKampus } from './components/PortalKampus';
import { PortalMahasiswa } from './components/PortalMahasiswa';
import { PortalPenyelenggara } from './components/PortalPenyelenggara';
import { Sidebar } from './components/Sidebar';
import { ToastBanner } from './components/ToastBanner';
import { TopNavbar } from './components/TopNavbar';
import { INITIAL_STATE, ROLE_CONFIG } from './data/initialState';
import type {
  RoleId,
  ScholarChainState,
  Scholarship,
  ToastMessage,
} from './types/scholarchain';
import {
  formatTodayIndonesian,
  generateCredentialId,
  loadPersistedState,
  savePersistedState,
} from './utils/crypto';

export default function App() {
  const [state, setState] = useState<ScholarChainState>(() => loadPersistedState());
  const [currentRole, setCurrentRole] = useState<RoleId>('mahasiswa');
  const [walletConnected, setWalletConnected] = useState(true);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    savePersistedState(state);
  }, [state]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), text, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 6000);
  }, []);

  const ensureConnected = useCallback(() => {
    if (!walletConnected) {
      notify('Hubungkan wallet terlebih dahulu untuk menandatangani transaksi.', 'warning');
      return false;
    }
    return true;
  }, [walletConnected, notify]);

  const handleSelectRole = (role: RoleId) => {
    setCurrentRole(role);
    setToast(null);
  };

  const handleToggleWallet = () => {
    setWalletConnected((prev) => {
      const next = !prev;
      if (next) {
        notify(`Wallet terhubung: ${ROLE_CONFIG[currentRole].wallet}`, 'success');
      } else {
        notify('Koneksi wallet diputus.', 'info');
      }
      return next;
    });
  };

  const handleResetState = () => {
    setState(INITIAL_STATE);
    setWalletConnected(true);
    notify('Data simulasi berhasil dikembalikan ke kondisi awal.', 'info');
  };

  // Active student for Portal Mahasiswa (Nadia Kusuma as in Stitch design)
  const activeStudent = state.students[0];
  const studentCredentials = useMemo(
    () => state.credentials.filter((c) => c.studentId === activeStudent.id),
    [state.credentials, activeStudent.id]
  );

  // Portal Mahasiswa actions
  const handleSetAccess = (credentialId: string, granted: boolean) => {
    if (!ensureConnected()) return;
    setState((prev) => ({
      ...prev,
      blockNumber: prev.blockNumber + 1,
      credentials: prev.credentials.map((c) =>
        c.id === credentialId
          ? {
              ...c,
              accessGranted: granted,
              grantedCount: granted ? Math.max(1, c.grantedCount || 1) : 0,
            }
          : c
      ),
    }));
    notify(
      granted
        ? `Izin akses berhasil diberikan untuk data ${credentialId}.`
        : `Izin akses berhasil dicabut untuk data ${credentialId}.`,
      granted ? 'success' : 'info'
    );
  };

  const handleApplyScholarship = (scholarship: Scholarship) => {
    if (!ensureConnected()) return;
    const alreadyApplied = state.applications.some(
      (a) =>
        a.scholarshipId === scholarship.id &&
        a.applicantName.toLowerCase() === activeStudent.name.toLowerCase()
    );
    if (alreadyApplied) {
      notify(`Anda sudah melamar pada ${scholarship.title}.`, 'info');
      return;
    }

    const attachedCred =
      state.credentials.find(
        (c) => c.id === scholarship.preferredCredentialId && c.status === 'Berlaku'
      ) ??
      state.credentials.find(
        (c) => c.studentId === activeStudent.id && c.status === 'Berlaku'
      );

    if (!attachedCred) {
      notify('Tidak ada dokumen aktif yang dapat dilampirkan.', 'warning');
      return;
    }

    setState((prev) => ({
      ...prev,
      blockNumber: prev.blockNumber + 1,
      scholarships: prev.scholarships.map((s) =>
        s.id === scholarship.id ? { ...s, applied: true } : s
      ),
      applications: [
        {
          id: `app-${Date.now()}`,
          applicantName: activeStudent.name,
          scholarshipId: scholarship.id,
          scholarshipTitle: scholarship.title,
          credentialId: attachedCred.id,
          submittedDate: formatTodayIndonesian(),
        },
        ...prev.applications,
      ],
    }));
    notify(
      `Lamaran ${scholarship.title} dikirim dengan lampiran ${attachedCred.id}.`,
      'success'
    );
  };

  // Portal Kampus actions
  const handleVerifyStudent = (wallet: string, nimAndProgram: string) => {
    if (!ensureConnected()) return;
    const today = formatTodayIndonesian();
    const matched = state.students.find(
      (s) => s.wallet.toLowerCase() === wallet.toLowerCase()
    );

    if (matched) {
      const [nimPart, progPart] = nimAndProgram.split(/[—-]/).map((p) => p.trim());
      setState((prev) => ({
        ...prev,
        blockNumber: prev.blockNumber + 1,
        students: prev.students.map((s) =>
          s.id === matched.id
            ? {
                ...s,
                verified: true,
                verifiedDate: today,
                nim: nimPart || s.nim,
                program: progPart || s.program,
              }
            : s
        ),
      }));
      notify(
        `Identitas ${matched.name} (${wallet}) berhasil diverifikasi oleh Kampus di smart contract.`,
        'success'
      );
    } else {
      notify(
        `Wallet ${wallet} berhasil dicatat dan diverifikasi oleh Kampus di smart contract.`,
        'success'
      );
      setState((prev) => ({ ...prev, blockNumber: prev.blockNumber + 1 }));
    }
  };

  const handleIssueCredential = (payload: {
    studentId: string;
    type: string;
    title: string;
    hashFull: string;
    fileName?: string;
    issuer: string;
    issuerCategory: 'Kampus' | 'Penyelenggara';
  }) => {
    if (!ensureConnected()) return;
    const issuerRecord = state.issuers.find(
      (i) => i.name.toLowerCase() === payload.issuer.toLowerCase()
    );
    if (issuerRecord && !issuerRecord.active) {
      notify(
        `Penerbit "${payload.issuer}" sedang dinonaktifkan oleh Admin. Aktifkan kembali di Portal Admin untuk menerbitkan dokumen.`,
        'warning'
      );
      return;
    }

    const student = state.students.find((s) => s.id === payload.studentId);
    if (!student) return;

    const newId = generateCredentialId(state.credentials.map((c) => c.id));
    setState((prev) => ({
      ...prev,
      blockNumber: prev.blockNumber + 1,
      credentials: [
        {
          id: newId,
          studentId: student.id,
          studentName: student.name,
          title: payload.title,
          type: payload.type,
          issuer: payload.issuer,
          issuerCategory: payload.issuerCategory,
          hashFull: payload.hashFull,
          fileName: payload.fileName,
          issuedDate: formatTodayIndonesian(),
          status: 'Berlaku',
          accessGranted: false,
          grantedCount: 0,
        },
        ...prev.credentials,
      ],
    }));

    notify(
      payload.issuerCategory === 'Kampus'
        ? `Data akademik ${newId} telah di-hash (SHA-256) dan diterbitkan ke dompet ${student.name}.`
        : `Sertifikat lomba ${newId} berhasil di-hash dan diterbitkan ke dompet ${student.name}.`,
      'success'
    );
  };

  const handleRevokeCredential = (credentialId: string) => {
    if (!ensureConnected()) return;
    setState((prev) => ({
      ...prev,
      blockNumber: prev.blockNumber + 1,
      credentials: prev.credentials.map((c) =>
        c.id === credentialId
          ? {
              ...c,
              status: 'Dicabut',
              note: 'Dicabut oleh penerbit resmi',
              accessGranted: false,
              grantedCount: 0,
            }
          : c
      ),
    }));
    notify(
      `Status data akademik ${credentialId} berhasil diubah menjadi Dicabut.`,
      'warning'
    );
  };

  // Portal Admin actions
  const handleAddIssuer = (payload: {
    name: string;
    wallet: string;
    category: 'Kampus' | 'Penyelenggara';
  }) => {
    if (!ensureConnected()) return;
    const duplicate = state.issuers.some(
      (i) =>
        i.wallet.toLowerCase() === payload.wallet.toLowerCase() ||
        i.name.toLowerCase() === payload.name.toLowerCase()
    );
    if (duplicate) {
      notify('Penerbit dengan nama atau alamat wallet tersebut sudah terdaftar.', 'warning');
      return;
    }
    setState((prev) => ({
      ...prev,
      blockNumber: prev.blockNumber + 1,
      issuers: [
        {
          id: `iss-${Date.now()}`,
          name: payload.name,
          wallet: payload.wallet,
          category: payload.category,
          active: true,
        },
        ...prev.issuers,
      ],
    }));
    notify(
      `Penerbit resmi "${payload.name}" ditambahkan ke registri smart contract.`,
      'success'
    );
  };

  const handleAddDataType = (payload: { name: string; campusOnly: boolean }) => {
    if (!ensureConnected()) return;
    const duplicate = state.dataTypes.some(
      (dt) => dt.name.toLowerCase() === payload.name.toLowerCase()
    );
    if (duplicate) {
      notify(`Jenis data "${payload.name}" sudah terdaftar.`, 'warning');
      return;
    }
    setState((prev) => ({
      ...prev,
      blockNumber: prev.blockNumber + 1,
      dataTypes: [
        {
          id: `dt-${Date.now()}`,
          name: payload.name,
          campusOnly: payload.campusOnly,
          active: true,
        },
        ...prev.dataTypes,
      ],
    }));
    notify(
      `Jenis data "${payload.name}" berhasil disimpan dan tersedia di Portal Kampus.`,
      'success'
    );
  };

  const handleToggleIssuerActive = (id: string) => {
    if (!ensureConnected()) return;
    const target = state.issuers.find((i) => i.id === id);
    if (!target) return;
    setState((prev) => ({
      ...prev,
      blockNumber: prev.blockNumber + 1,
      issuers: prev.issuers.map((i) =>
        i.id === id ? { ...i, active: !i.active } : i
      ),
    }));
    notify(
      `Status penerbit "${target.name}" diubah menjadi ${target.active ? 'Nonaktif' : 'Aktif'}.`,
      'info'
    );
  };

  const handleToggleDataTypeActive = (id: string) => {
    if (!ensureConnected()) return;
    const target = state.dataTypes.find((dt) => dt.id === id);
    if (!target) return;
    setState((prev) => ({
      ...prev,
      blockNumber: prev.blockNumber + 1,
      dataTypes: prev.dataTypes.map((dt) =>
        dt.id === id ? { ...dt, active: !dt.active } : dt
      ),
    }));
    notify(
      `Status jenis data "${target.name}" diubah menjadi ${target.active ? 'Nonaktif' : 'Aktif'}.`,
      'info'
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <TopNavbar
        currentRole={currentRole}
        walletConnected={walletConnected}
        onToggleWallet={handleToggleWallet}
      />

      <div className="flex-1 flex flex-col lg:flex-row">
        <Sidebar
          currentRole={currentRole}
          onSelectRole={handleSelectRole}
          blockNumber={state.blockNumber}
          walletConnected={walletConnected}
          onResetState={handleResetState}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto flex flex-col gap-5 min-w-0">
          <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

          {currentRole === 'mahasiswa' && (
            <PortalMahasiswa
              student={activeStudent}
              credentials={studentCredentials}
              scholarships={state.scholarships}
              applications={state.applications}
              onSetAccess={handleSetAccess}
              onApplyScholarship={handleApplyScholarship}
              onNotify={notify}
            />
          )}

          {currentRole === 'kampus' && (
            <PortalKampus
              students={state.students}
              credentials={state.credentials}
              dataTypes={state.dataTypes}
              onVerifyStudent={handleVerifyStudent}
              onIssueCredential={handleIssueCredential}
              onRevokeCredential={handleRevokeCredential}
              onNotify={notify}
            />
          )}

          {currentRole === 'penyelenggara' && (
            <PortalPenyelenggara
              students={state.students}
              credentials={state.credentials}
              applications={state.applications}
              onIssueCertificate={handleIssueCredential}
              onNotify={notify}
            />
          )}

          {currentRole === 'admin' && (
            <PortalAdmin
              issuers={state.issuers}
              dataTypes={state.dataTypes}
              onAddIssuer={handleAddIssuer}
              onAddDataType={handleAddDataType}
              onToggleIssuerActive={handleToggleIssuerActive}
              onToggleDataTypeActive={handleToggleDataTypeActive}
              onNotify={notify}
            />
          )}
        </main>
      </div>
    </div>
  );
}
