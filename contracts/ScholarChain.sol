// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title ScholarChain
 * @notice Registri kredensial akademik terverifikasi berbasis blockchain.
 *         Mendukung 4 peran utama: Admin, Kampus, Penyelenggara, dan Mahasiswa.
 * @dev    Dirancang untuk jaringan EVM (mis. Polygon Amoy Testnet, Chain ID 80002).
 *         Hanya hash dokumen (bytes32 SHA-256) dan metadata ringkas yang disimpan on-chain
 *         untuk menjaga privasi data pribadi serta efisiensi biaya gas.
 */
contract ScholarChain {
    // -------------------------------------------------------------------------
    // Enum & Struct
    // -------------------------------------------------------------------------

    enum IssuerCategory {
        Kampus,
        Penyelenggara
    }

    enum CredentialStatus {
        Berlaku,
        Dicabut
    }

    enum VerificationStatus {
        TIDAK_DITEMUKAN,
        VALID,
        TIDAK_COCOK,
        DICABUT
    }

    struct Issuer {
        string name;
        IssuerCategory category;
        bool active;
        bool exists;
    }

    struct DataType {
        string name;
        bool campusOnly;
        bool active;
        bool exists;
    }

    struct StudentIdentity {
        string nim;
        string program;
        address verifiedBy;
        uint256 verifiedAt;
        bool verified;
    }

    struct Credential {
        string id;              // Contoh: "SC-2026-0891"
        address student;        // Wallet mahasiswa pemilik kredensial
        address issuer;         // Wallet penerbit resmi (Kampus/Penyelenggara)
        bytes32 dataTypeId;     // keccak256 dari nama/kode jenis data
        string title;           // Judul ringkas dokumen
        bytes32 documentHash;   // SHA-256 hash file asli (32 byte)
        uint256 issuedAt;
        CredentialStatus status;
        string revocationNote;
        bool exists;
    }

    // -------------------------------------------------------------------------
    // Custom Errors
    // -------------------------------------------------------------------------

    error OnlyAdmin();
    error OnlyActiveIssuer();
    error OnlyActiveCampus();
    error OnlyCredentialIssuerOrAdmin();
    error OnlyCredentialOwner();
    error InvalidAddress();
    error EmptyInput();
    error AlreadyExists();
    error NotFound();
    error DataTypeInactive();
    error CampusOnlyDataType();
    error CredentialAlreadyRevoked();
    error StudentNotVerified();

    // -------------------------------------------------------------------------
    // State Variables
    // -------------------------------------------------------------------------

    address public admin;

    mapping(address => Issuer) private issuers;
    address[] private issuerAddresses;

    mapping(bytes32 => DataType) private dataTypes;
    bytes32[] private dataTypeIds;

    mapping(address => StudentIdentity) private students;

    mapping(string => Credential) private credentials;
    mapping(address => string[]) private studentCredentialIds;
    mapping(address => string[]) private issuerCredentialIds;

    /// @dev credentialId => viewerWallet => granted
    mapping(string => mapping(address => bool)) private accessPermissions;

    // -------------------------------------------------------------------------
    // Events
    // -------------------------------------------------------------------------

    event AdminTransferred(address indexed previousAdmin, address indexed newAdmin);
    event IssuerAdded(address indexed wallet, string name, IssuerCategory category);
    event IssuerStatusUpdated(address indexed wallet, bool active);
    event DataTypeAdded(bytes32 indexed dataTypeId, string name, bool campusOnly);
    event DataTypeStatusUpdated(bytes32 indexed dataTypeId, bool active);
    event StudentVerified(address indexed student, address indexed campus, string nim, string program);
    event StudentVerificationRevoked(address indexed student, address indexed revokedBy);
    event CredentialIssued(
        string indexed credentialId,
        address indexed student,
        address indexed issuer,
        bytes32 dataTypeId,
        bytes32 documentHash
    );
    event CredentialRevoked(string indexed credentialId, address indexed revokedBy, string note);
    event AccessUpdated(string indexed credentialId, address indexed student, address indexed viewer, bool granted);

    // -------------------------------------------------------------------------
    // Modifiers
    // -------------------------------------------------------------------------

    modifier onlyAdmin() {
        if (msg.sender != admin) revert OnlyAdmin();
        _;
    }

    modifier onlyActiveIssuer() {
        Issuer storage iss = issuers[msg.sender];
        if (!iss.exists || !iss.active) revert OnlyActiveIssuer();
        _;
    }

    modifier onlyActiveCampus() {
        Issuer storage iss = issuers[msg.sender];
        if (!iss.exists || !iss.active || iss.category != IssuerCategory.Kampus) {
            revert OnlyActiveCampus();
        }
        _;
    }

    // -------------------------------------------------------------------------
    // Constructor
    // -------------------------------------------------------------------------

    constructor(address initialAdmin) {
        admin = initialAdmin == address(0) ? msg.sender : initialAdmin;
        emit AdminTransferred(address(0), admin);
    }

    // -------------------------------------------------------------------------
    // Portal Admin
    // -------------------------------------------------------------------------

    function transferAdmin(address newAdmin) external onlyAdmin {
        if (newAdmin == address(0)) revert InvalidAddress();
        address prev = admin;
        admin = newAdmin;
        emit AdminTransferred(prev, newAdmin);
    }

    function addIssuer(
        address wallet,
        string calldata name,
        IssuerCategory category
    ) external onlyAdmin {
        if (wallet == address(0)) revert InvalidAddress();
        if (bytes(name).length == 0) revert EmptyInput();
        if (issuers[wallet].exists) revert AlreadyExists();

        issuers[wallet] = Issuer({
            name: name,
            category: category,
            active: true,
            exists: true
        });
        issuerAddresses.push(wallet);

        emit IssuerAdded(wallet, name, category);
    }

    function setIssuerActive(address wallet, bool active) external onlyAdmin {
        if (!issuers[wallet].exists) revert NotFound();
        issuers[wallet].active = active;
        emit IssuerStatusUpdated(wallet, active);
    }

    function addDataType(
        string calldata name,
        bool campusOnly
    ) external onlyAdmin returns (bytes32 dataTypeId) {
        if (bytes(name).length == 0) revert EmptyInput();
        dataTypeId = keccak256(abi.encodePacked(name));
        if (dataTypes[dataTypeId].exists) revert AlreadyExists();

        dataTypes[dataTypeId] = DataType({
            name: name,
            campusOnly: campusOnly,
            active: true,
            exists: true
        });
        dataTypeIds.push(dataTypeId);

        emit DataTypeAdded(dataTypeId, name, campusOnly);
    }

    function setDataTypeActive(bytes32 dataTypeId, bool active) external onlyAdmin {
        if (!dataTypes[dataTypeId].exists) revert NotFound();
        dataTypes[dataTypeId].active = active;
        emit DataTypeStatusUpdated(dataTypeId, active);
    }

    // -------------------------------------------------------------------------
    // Portal Kampus — Verifikasi Identitas Mahasiswa
    // -------------------------------------------------------------------------

    function verifyStudent(
        address studentWallet,
        string calldata nim,
        string calldata program
    ) external onlyActiveCampus {
        if (studentWallet == address(0)) revert InvalidAddress();
        if (bytes(nim).length == 0 || bytes(program).length == 0) revert EmptyInput();

        students[studentWallet] = StudentIdentity({
            nim: nim,
            program: program,
            verifiedBy: msg.sender,
            verifiedAt: block.timestamp,
            verified: true
        });

        emit StudentVerified(studentWallet, msg.sender, nim, program);
    }

    function revokeStudentVerification(address studentWallet) external {
        if (msg.sender != admin && msg.sender != students[studentWallet].verifiedBy) {
            revert OnlyActiveCampus();
        }
        if (!students[studentWallet].verified) revert NotFound();

        students[studentWallet].verified = false;
        emit StudentVerificationRevoked(studentWallet, msg.sender);
    }

    // -------------------------------------------------------------------------
    // Portal Kampus & Penyelenggara — Penerbitan & Pencabutan Data
    // -------------------------------------------------------------------------

    function issueCredential(
        string calldata credentialId,
        address studentWallet,
        bytes32 dataTypeId,
        string calldata title,
        bytes32 documentHash
    ) external onlyActiveIssuer {
        if (bytes(credentialId).length == 0 || bytes(title).length == 0) revert EmptyInput();
        if (studentWallet == address(0)) revert InvalidAddress();
        if (documentHash == bytes32(0)) revert EmptyInput();
        if (credentials[credentialId].exists) revert AlreadyExists();

        DataType storage dt = dataTypes[dataTypeId];
        if (!dt.exists) revert NotFound();
        if (!dt.active) revert DataTypeInactive();

        Issuer storage iss = issuers[msg.sender];
        if (dt.campusOnly && iss.category != IssuerCategory.Kampus) {
            revert CampusOnlyDataType();
        }

        // Data khusus kampus mewajibkan identitas mahasiswa sudah diverifikasi kampus
        if (dt.campusOnly && !students[studentWallet].verified) {
            revert StudentNotVerified();
        }

        credentials[credentialId] = Credential({
            id: credentialId,
            student: studentWallet,
            issuer: msg.sender,
            dataTypeId: dataTypeId,
            title: title,
            documentHash: documentHash,
            issuedAt: block.timestamp,
            status: CredentialStatus.Berlaku,
            revocationNote: "",
            exists: true
        });

        studentCredentialIds[studentWallet].push(credentialId);
        issuerCredentialIds[msg.sender].push(credentialId);

        emit CredentialIssued(credentialId, studentWallet, msg.sender, dataTypeId, documentHash);
    }

    function revokeCredential(
        string calldata credentialId,
        string calldata note
    ) external {
        Credential storage cred = credentials[credentialId];
        if (!cred.exists) revert NotFound();
        if (msg.sender != cred.issuer && msg.sender != admin) {
            revert OnlyCredentialIssuerOrAdmin();
        }
        if (cred.status == CredentialStatus.Dicabut) revert CredentialAlreadyRevoked();

        cred.status = CredentialStatus.Dicabut;
        cred.revocationNote = note;

        emit CredentialRevoked(credentialId, msg.sender, note);
    }

    // -------------------------------------------------------------------------
    // Portal Mahasiswa — Kontrol Izin Akses
    // -------------------------------------------------------------------------

    function setCredentialAccess(
        string calldata credentialId,
        address viewerWallet,
        bool granted
    ) external {
        Credential storage cred = credentials[credentialId];
        if (!cred.exists) revert NotFound();
        if (cred.student != msg.sender) revert OnlyCredentialOwner();
        if (viewerWallet == address(0)) revert InvalidAddress();
        if (cred.status == CredentialStatus.Dicabut && granted) {
            revert CredentialAlreadyRevoked();
        }

        accessPermissions[credentialId][viewerWallet] = granted;
        emit AccessUpdated(credentialId, msg.sender, viewerWallet, granted);
    }

    // -------------------------------------------------------------------------
    // Portal Penyelenggara & View Functions — Verifikasi Keaslian Hash
    // -------------------------------------------------------------------------

    /**
     * @notice Memverifikasi keaslian dokumen dengan mencocokkan ID data dan hash SHA-256.
     * @param credentialId ID dokumen (mis. "SC-2026-0891")
     * @param candidateHash Hash SHA-256 file pendaftar (bytes32)
     * @return status Status hasil verifikasi (TIDAK_DITEMUKAN, VALID, TIDAK_COCOK, DICABUT)
     * @return onChainHash Hash asli yang tercatat di blockchain
     * @return issuer Wallet penerbit resmi
     * @return issuedAt Timestamp penerbitan
     */
    function verifyCredential(
        string calldata credentialId,
        bytes32 candidateHash
    )
        external
        view
        returns (
            VerificationStatus status,
            bytes32 onChainHash,
            address issuer,
            uint256 issuedAt
        )
    {
        Credential storage cred = credentials[credentialId];
        if (!cred.exists) {
            return (VerificationStatus.TIDAK_DITEMUKAN, bytes32(0), address(0), 0);
        }

        if (cred.status == CredentialStatus.Dicabut) {
            return (VerificationStatus.DICABUT, cred.documentHash, cred.issuer, cred.issuedAt);
        }

        if (candidateHash != cred.documentHash) {
            return (VerificationStatus.TIDAK_COCOK, cred.documentHash, cred.issuer, cred.issuedAt);
        }

        return (VerificationStatus.VALID, cred.documentHash, cred.issuer, cred.issuedAt);
    }

    function hasAccess(
        string calldata credentialId,
        address viewerWallet
    ) external view returns (bool) {
        Credential storage cred = credentials[credentialId];
        if (!cred.exists || cred.status == CredentialStatus.Dicabut) return false;
        return (
            viewerWallet == cred.student ||
            viewerWallet == cred.issuer ||
            accessPermissions[credentialId][viewerWallet]
        );
    }

    function getCredential(string calldata credentialId) external view returns (Credential memory) {
        if (!credentials[credentialId].exists) revert NotFound();
        return credentials[credentialId];
    }

    function getStudent(address studentWallet) external view returns (StudentIdentity memory) {
        return students[studentWallet];
    }

    function getStudentCredentials(address studentWallet) external view returns (string[] memory) {
        return studentCredentialIds[studentWallet];
    }

    function getIssuerCredentials(address issuerWallet) external view returns (string[] memory) {
        return issuerCredentialIds[issuerWallet];
    }

    function getIssuer(address wallet) external view returns (Issuer memory) {
        return issuers[wallet];
    }

    function getAllIssuers() external view returns (address[] memory) {
        return issuerAddresses;
    }

    function getDataType(bytes32 dataTypeId) external view returns (DataType memory) {
        return dataTypes[dataTypeId];
    }

    function getAllDataTypeIds() external view returns (bytes32[] memory) {
        return dataTypeIds;
    }

    function computeDataTypeId(string calldata name) external pure returns (bytes32) {
        return keccak256(abi.encodePacked(name));
    }
}
