// Data contoh di luar blockchain. Pasangannya di blockchain dibuat oleh scripts/chain.mjs.
export const DOKUMEN_CONTOH = {
  'SC-2026-0412': 'transkrip-nadia-semester-5.pdf',
  'SC-2026-0740': 'surat-aktif-nadia.pdf',
  'SC-2026-0875': 'transkrip-rafi-asli.pdf',
  'SC-2026-0891': 'transkrip-nadia-semester-6.pdf',
  'SC-2026-0914': 'sertifikat-nadia.pdf',
};

export function buatDataAwal(akunUji) {
  const wallet = (nama) => akunUji.find((a) => a.nama === nama).address;
  const institution = 'Institut Teknologi Bandung';
  const organizerWallet = wallet('Yayasan Teknologi Indonesia');
  const nadia = wallet('Nadia Kusuma');
  const rafi = wallet('Rafi Pratama');
  const kemarin = Math.floor(Date.now() / 1000) - 24 * 3600;

  return {
    profiles: [
      { wallet: nadia, name: 'Nadia Kusuma', institution, program: 'S1 Teknik Informatika', nim: '13522048' },
      { wallet: rafi, name: 'Rafi Pratama', institution, program: 'S1 Sistem dan Teknologi Informasi', nim: '18222019' },
      { wallet: wallet('Siti Rahmawati'), name: 'Siti Rahmawati', institution, program: 'S1 Teknik Elektro', nim: '13222063' },
    ],
    scholarships: [
      { id: 'sch-ai-nusantara', title: 'Beasiswa Riset AI Nusantara', level: 'S1 / S2', organizerWallet, requiredTypes: ['Transkrip Nilai', 'Surat Keterangan Aktif Kuliah'], deadline: '2027-01-31' },
      { id: 'sch-talenta-digital', title: 'Fellowship Talenta Digital 2027', level: 'S1', organizerWallet, requiredTypes: ['Sertifikat Lomba'], deadline: '2027-02-15' },
      { id: 'sch-energi-bersih', title: 'Beasiswa Inovasi Energi Bersih', level: 'Riset', organizerWallet, requiredTypes: ['Transkrip Nilai'], deadline: '2027-02-28' },
    ],
    applications: [
      { id: 'app-1', applicantWallet: nadia, scholarshipId: 'sch-ai-nusantara', credentialIds: ['SC-2026-0891', 'SC-2026-0740'], submittedAt: kemarin },
      { id: 'app-2', applicantWallet: rafi, scholarshipId: 'sch-energi-bersih', credentialIds: ['SC-2026-0875'], submittedAt: kemarin },
    ],
  };
}
