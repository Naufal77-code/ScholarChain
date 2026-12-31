export type RoleId = 'mahasiswa' | 'kampus' | 'penyelenggara' | 'admin';

export type CredentialStatus = 'Berlaku' | 'Dicabut';

export type VerificationStatus = 'TIDAK_DITEMUKAN' | 'VALID' | 'TIDAK_COCOK' | 'DICABUT';

export type IssuerCategory = 'Kampus' | 'Penyelenggara';

// ---------- Data dari blockchain ----------

export interface AccessGrant {
  wallet: string;
  name: string;
  /** Batas waktu izin dalam detik Unix */
  expiresAt: number;
}

export interface VerificationRecord {
  verifier: string;
  verifierName: string;
  checkedHash: string;
  result: VerificationStatus;
  verifiedAt: number;
}

export interface Credential {
  id: string;
  studentWallet: string;
  studentName: string;
  title: string;
  type: string;
  issuer: string;
  issuerWallet: string;
  issuerCategory: IssuerCategory;
  hashFull: string;
  issuedAt: number;
  status: CredentialStatus;
  note: string;
  grants: AccessGrant[];
  verifications: VerificationRecord[];
}

export interface Issuer {
  wallet: string;
  name: string;
  category: IssuerCategory;
  active: boolean;
}

export interface DataTypeDef {
  id: string;
  name: string;
  campusOnly: boolean;
  active: boolean;
}

export interface ChainState {
  admin: string;
  blockNumber: number;
  issuers: Issuer[];
  dataTypes: DataTypeDef[];
  credentials: Credential[];
  /** Wallet mahasiswa (huruf kecil) => waktu diverifikasi. Hanya berisi yang terverifikasi. */
  verifiedAt: Record<string, number>;
}

/** Satu transaksi ke smart contract yang sudah masuk blok. */
export interface Transaksi {
  hash: string;
  blok: number;
  hashBlok: string;
  waktu: number;
  dari: string;
  gas: number;
  berhasil: boolean;
  fungsi: string;
  isian: Record<string, string>;
  event: string[];
}

/** Perjalanan transaksi yang sedang dikirim. */
export type StatusTransaksi = { fungsi: string; mode: 'metamask' | 'uji' } & (
  | { tahap: 'persetujuan' }
  | { tahap: 'menunggu'; hash: string }
  | { tahap: 'tercatat'; hash: string; blok: number; gas: number }
);

// ---------- Data di luar blockchain ----------

export interface StudentProfile {
  wallet: string;
  name: string;
  institution: string;
  program: string;
  nim: string;
}

export interface Student extends StudentProfile {
  verified: boolean;
  verifiedAt?: number;
}

export interface Scholarship {
  id: string;
  title: string;
  level: string;
  organizerWallet: string;
  requiredTypes: string[];
  /** Hari terakhir pendaftaran, format YYYY-MM-DD */
  deadline: string;
}

export type ApplicationStatus = 'Diproses' | 'Diterima' | 'Ditolak';

export interface Application {
  id: string;
  applicantWallet: string;
  scholarshipId: string;
  credentialIds: string[];
  submittedAt: number;
  /** Kosong berarti masih diproses */
  status?: ApplicationStatus;
}

export interface OffchainState {
  profiles: StudentProfile[];
  scholarships: Scholarship[];
  applications: Application[];
  /** ID data yang dokumennya sudah tersimpan di server */
  dokumen: string[];
}

// ---------- Koneksi & tampilan ----------

export interface TestAccount {
  nama: string;
  peran: RoleId;
  address: string;
}

export interface Deployment {
  id: string;
  chainId: number;
  rpcUrl: string;
  address: string;
  akunUji: TestAccount[];
}

export interface WalletConnection {
  mode: 'metamask' | 'uji';
  address: string;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

export type Notify = (text: string, tone?: ToastMessage['tone']) => void;
