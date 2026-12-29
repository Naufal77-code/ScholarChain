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

    /// @dev Nama, NIM, dan prodi sengaja tidak disimpan karena blockchain terbuka untuk publik.
    struct StudentIdentity {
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

    struct Verification {
        address verifier;       // Penyelenggara yang memeriksa
        bytes32 checkedHash;    // Hash dokumen yang diperiksa
        VerificationStatus result;
        uint256 verifiedAt;
    }

    // -------------------------------------------------------------------------
    // Custom Errors
    // -------------------------------------------------------------------------

    error OnlyAdmin();
    error OnlyActiveIssuer();
    error OnlyActiveCampus();
    error OnlyActiveOrganizer();
    error OnlyCredentialIssuer();
    error OnlyCredentialOwner();
    error InvalidAddress();
    error EmptyInput();
    error AlreadyExists();
    error NotFound();
    error DataTypeInactive();
    error CampusOnlyDataType();
    error CredentialAlreadyRevoked();
    error StudentNotVerified();
    error StudentAlreadyVerified();
    error HashAlreadyRegistered();
    error InvalidExpiry();
    error AccessNotActive();
    error AccessDenied();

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

    /// @dev Satu hash dokumen hanya boleh didaftarkan sekali
    mapping(bytes32 => bool) public hashRegistered;

    /// @dev credentialId => viewerWallet => batas waktu izin (0 = tidak ada izin)
    mapping(string => mapping(address => uint256)) private accessExpiry;

    mapping(string => Verification[]) private verifications;

    // -------------------------------------------------------------------------
    // Events
    // -------------------------------------------------------------------------

    event AdminTransferred(address indexed previousAdmin, address indexed newAdmin);
    event IssuerAdded(address indexed wallet, string name, IssuerCategory category);
    event IssuerStatusUpdated(address indexed wallet, bool active);
    event DataTypeAdded(bytes32 indexed dataTypeId, string name, bool campusOnly);
    event DataTypeStatusUpdated(bytes32 indexed dataTypeId, bool active);
    event StudentVerified(address indexed student, address indexed campus);
    event StudentVerificationRevoked(address indexed student, address indexed revokedBy);
    event CredentialIssued(
        string indexed credentialId,
        address indexed student,
        address indexed issuer,
        bytes32 dataTypeId,
        bytes32 documentHash
    );
    event CredentialRevoked(string indexed credentialId, address indexed revokedBy, string note);
    event AccessGranted(string credentialId, address indexed student, address indexed viewer, uint256 expiresAt);
    event AccessRevoked(string credentialId, address indexed student, address indexed viewer);
    event VerificationRecorded(
        string credentialId,
        address indexed verifier,
        uint256 index,
        VerificationStatus result
    );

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

    modifier onlyActiveOrganizer() {
        if (!_isActiveOrganizer(msg.sender)) revert OnlyActiveOrganizer();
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

    function verifyStudent(address studentWallet) external onlyActiveCampus {
        if (studentWallet == address(0)) revert InvalidAddress();
        if (students[studentWallet].verified) revert StudentAlreadyVerified();

        students[studentWallet] = StudentIdentity({
            verifiedBy: msg.sender,
            verifiedAt: block.timestamp,
            verified: true
        });

        emit StudentVerified(studentWallet, msg.sender);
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
        if (hashRegistered[documentHash]) revert HashAlreadyRegistered();

        DataType storage dt = dataTypes[dataTypeId];
        if (!dt.exists) revert NotFound();
        if (!dt.active) revert DataTypeInactive();

        Issuer storage iss = issuers[msg.sender];
        if (dt.campusOnly && iss.category != IssuerCategory.Kampus) {
            revert CampusOnlyDataType();
        }

        // Semua data hanya boleh diterbitkan untuk mahasiswa yang sudah diverifikasi kampus
        if (!students[studentWallet].verified) revert StudentNotVerified();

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

        hashRegistered[documentHash] = true;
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
        if (msg.sender != cred.issuer) revert OnlyCredentialIssuer();
        if (cred.status == CredentialStatus.Dicabut) revert CredentialAlreadyRevoked();

        cred.status = CredentialStatus.Dicabut;
        cred.revocationNote = note;

        emit CredentialRevoked(credentialId, msg.sender, note);
    }

    // -------------------------------------------------------------------------
    // Portal Mahasiswa — Kontrol Izin Akses
    // -------------------------------------------------------------------------

    /// @notice Mahasiswa memberi izin ke penyelenggara sampai waktu tertentu (detik Unix).
    ///         Memanggil ulang untuk penyelenggara yang sama akan mengganti batas waktunya.
    function grantAccess(
        string calldata credentialId,
        address viewerWallet,
        uint256 expiresAt
    ) external {
        Credential storage cred = credentials[credentialId];
        if (!cred.exists) revert NotFound();
        if (cred.student != msg.sender) revert OnlyCredentialOwner();
        if (cred.status == CredentialStatus.Dicabut) revert CredentialAlreadyRevoked();
        if (!_isActiveOrganizer(viewerWallet)) revert OnlyActiveOrganizer();
        if (expiresAt <= block.timestamp) revert InvalidExpiry();

        accessExpiry[credentialId][viewerWallet] = expiresAt;
        emit AccessGranted(credentialId, msg.sender, viewerWallet, expiresAt);
    }

    /// @notice Mahasiswa mencabut izin sebelum batas waktunya habis
    function revokeAccess(string calldata credentialId, address viewerWallet) external {
        Credential storage cred = credentials[credentialId];
        if (!cred.exists) revert NotFound();
        if (cred.student != msg.sender) revert OnlyCredentialOwner();
        if (accessExpiry[credentialId][viewerWallet] == 0) revert AccessNotActive();

        accessExpiry[credentialId][viewerWallet] = 0;
        emit AccessRevoked(credentialId, msg.sender, viewerWallet);
    }

    // -------------------------------------------------------------------------
    // Portal Penyelenggara & View Functions — Verifikasi Keaslian Hash
    // -------------------------------------------------------------------------

    /**
     * @notice Penyelenggara memeriksa dokumen dan hasilnya dicatat permanen.
     *         Wajib punya izin mahasiswa yang masih berlaku. Hasil dihitung oleh kontrak.
     */
    function recordVerification(
        string calldata credentialId,
        bytes32 candidateHash
    ) external onlyActiveOrganizer returns (VerificationStatus result) {
        if (!credentials[credentialId].exists) revert NotFound();
        if (!hasAccess(credentialId, msg.sender)) revert AccessDenied();

        result = _checkHash(credentialId, candidateHash);
        verifications[credentialId].push(
            Verification({
                verifier: msg.sender,
                checkedHash: candidateHash,
                result: result,
                verifiedAt: block.timestamp
            })
        );

        emit VerificationRecorded(
            credentialId,
            msg.sender,
            verifications[credentialId].length - 1,
            result
        );
    }

    /**
     * @notice Cek cepat ID data dan hash SHA-256 tanpa mencatat hasilnya.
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
        return (
            _checkHash(credentialId, candidateHash),
            cred.documentHash,
            cred.issuer,
            cred.issuedAt
        );
    }

    /// @notice Pemilik, penerbit, dan penyelenggara dengan izin yang masih berlaku
    function hasAccess(
        string calldata credentialId,
        address viewerWallet
    ) public view returns (bool) {
        Credential storage cred = credentials[credentialId];
        if (!cred.exists) return false;
        if (viewerWallet == cred.student || viewerWallet == cred.issuer) return true;
        return
            _isActiveOrganizer(viewerWallet) &&
            block.timestamp <= accessExpiry[credentialId][viewerWallet];
    }

    /// @notice Batas waktu izin penyelenggara (0 = tidak ada izin)
    function getAccessExpiry(
        string calldata credentialId,
        address viewerWallet
    ) external view returns (uint256) {
        return accessExpiry[credentialId][viewerWallet];
    }

    /// @notice Riwayat pemeriksaan sebuah data
    function getVerifications(
        string calldata credentialId
    ) external view returns (Verification[] memory) {
        return verifications[credentialId];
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

    // -------------------------------------------------------------------------
    // Fungsi Internal
    // -------------------------------------------------------------------------

    function _isActiveOrganizer(address wallet) private view returns (bool) {
        Issuer storage iss = issuers[wallet];
        return iss.exists && iss.active && iss.category == IssuerCategory.Penyelenggara;
    }

    /// @dev Hash dicek lebih dulu: DICABUT hanya untuk dokumen yang memang asli
    function _checkHash(
        string calldata credentialId,
        bytes32 candidateHash
    ) private view returns (VerificationStatus) {
        Credential storage cred = credentials[credentialId];
        if (!cred.exists) return VerificationStatus.TIDAK_DITEMUKAN;
        if (candidateHash != cred.documentHash) return VerificationStatus.TIDAK_COCOK;
        if (cred.status == CredentialStatus.Dicabut) return VerificationStatus.DICABUT;
        return VerificationStatus.VALID;
    }
}
