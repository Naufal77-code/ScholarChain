export type RoleId = 'mahasiswa' | 'kampus' | 'penyelenggara' | 'admin';

export type CredentialStatus = 'Berlaku' | 'Dicabut';

export type VerificationStatus = 'VALID' | 'TIDAK_COCOK' | 'DICABUT' | 'TIDAK_DITEMUKAN';

export interface RoleConfig {
  id: RoleId;
  label: string;
  navLabel: string;
  wallet: string;
}

export interface Student {
  id: string;
  name: string;
  institution: string;
  program: string;
  nim: string;
  wallet: string;
  verified: boolean;
  verifiedDate?: string;
}

export interface Credential {
  id: string;
  studentId: string;
  studentName: string;
  title: string;
  type: string;
  issuer: string;
  issuerCategory: 'Kampus' | 'Penyelenggara';
  hashFull: string;
  fileName?: string;
  issuedDate: string;
  status: CredentialStatus;
  note?: string;
  accessGranted: boolean;
  grantedCount: number;
}

export interface Scholarship {
  id: string;
  title: string;
  level: string;
  organizer: string;
  requirement: string;
  deadline: string;
  preferredCredentialId: string;
  applied: boolean;
}

export interface Application {
  id: string;
  applicantName: string;
  scholarshipId: string;
  scholarshipTitle: string;
  credentialId: string;
  submittedDate: string;
}

export interface Issuer {
  id: string;
  name: string;
  category: 'Kampus' | 'Penyelenggara';
  wallet: string;
  active: boolean;
}

export interface DataTypeDef {
  id: string;
  name: string;
  campusOnly: boolean;
  active: boolean;
}

export interface VerificationResult {
  status: VerificationStatus;
  credentialId: string;
  onChainHash: string;
  checkedHash?: string;
  description: string;
  issuer?: string;
  title?: string;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

export interface ScholarChainState {
  blockNumber: number;
  students: Student[];
  credentials: Credential[];
  scholarships: Scholarship[];
  applications: Application[];
  issuers: Issuer[];
  dataTypes: DataTypeDef[];
}
