export const POLYGON_AMOY_NETWORK = {
  chainId: 80002,
  chainIdHex: '0x13882',
  name: 'Polygon Amoy Testnet',
  rpcUrl: 'https://rpc-amoy.polygon.technology',
  explorerUrl: 'https://amoy.polygonscan.com',
  currencySymbol: 'POL',
} as const;

/**
 * Human-readable ABI untuk contracts/ScholarChain.sol (kompatibel dengan ethers.js v6).
 */
export const SCHOLARCHAIN_ABI = [
  'function admin() view returns (address)',
  'function transferAdmin(address newAdmin)',

  // Admin
  'function addIssuer(address wallet, string name, uint8 category)',
  'function setIssuerActive(address wallet, bool active)',
  'function addDataType(string name, bool campusOnly) returns (bytes32)',
  'function setDataTypeActive(bytes32 dataTypeId, bool active)',

  // Kampus
  'function verifyStudent(address studentWallet, string nim, string program)',
  'function revokeStudentVerification(address studentWallet)',

  // Kampus & Penyelenggara
  'function issueCredential(string credentialId, address studentWallet, bytes32 dataTypeId, string title, bytes32 documentHash)',
  'function revokeCredential(string credentialId, string note)',

  // Mahasiswa
  'function setCredentialAccess(string credentialId, address viewerWallet, bool granted)',

  // Verifikasi & Query
  'function verifyCredential(string credentialId, bytes32 candidateHash) view returns (uint8 status, bytes32 onChainHash, address issuer, uint256 issuedAt)',
  'function hasAccess(string credentialId, address viewerWallet) view returns (bool)',
  'function getCredential(string credentialId) view returns (tuple(string id, address student, address issuer, bytes32 dataTypeId, string title, bytes32 documentHash, uint256 issuedAt, uint8 status, string revocationNote, bool exists))',
  'function getStudent(address studentWallet) view returns (tuple(string nim, string program, address verifiedBy, uint256 verifiedAt, bool verified))',
  'function getStudentCredentials(address studentWallet) view returns (string[])',
  'function getIssuerCredentials(address issuerWallet) view returns (string[])',
  'function getIssuer(address wallet) view returns (tuple(string name, uint8 category, bool active, bool exists))',
  'function getAllIssuers() view returns (address[])',
  'function getDataType(bytes32 dataTypeId) view returns (tuple(string name, bool campusOnly, bool active, bool exists))',
  'function getAllDataTypeIds() view returns (bytes32[])',
  'function computeDataTypeId(string name) pure returns (bytes32)',

  // Events
  'event AdminTransferred(address indexed previousAdmin, address indexed newAdmin)',
  'event IssuerAdded(address indexed wallet, string name, uint8 category)',
  'event IssuerStatusUpdated(address indexed wallet, bool active)',
  'event DataTypeAdded(bytes32 indexed dataTypeId, string name, bool campusOnly)',
  'event DataTypeStatusUpdated(bytes32 indexed dataTypeId, bool active)',
  'event StudentVerified(address indexed student, address indexed campus, string nim, string program)',
  'event StudentVerificationRevoked(address indexed student, address indexed revokedBy)',
  'event CredentialIssued(string indexed credentialId, address indexed student, address indexed issuer, bytes32 dataTypeId, bytes32 documentHash)',
  'event CredentialRevoked(string indexed credentialId, address indexed revokedBy, string note)',
  'event AccessUpdated(string indexed credentialId, address indexed student, address indexed viewer, bool granted)',
] as const;

export const ON_CHAIN_VERIFICATION_STATUS = {
  0: 'TIDAK_DITEMUKAN',
  1: 'VALID',
  2: 'TIDAK_COCOK',
  3: 'DICABUT',
} as const;
