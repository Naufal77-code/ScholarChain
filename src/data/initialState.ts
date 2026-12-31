import type { RoleId } from '../types/scholarchain';

export const ROLE_LABEL: Record<RoleId, string> = {
  mahasiswa: 'Mahasiswa',
  kampus: 'Kampus',
  penyelenggara: 'Penyelenggara',
  admin: 'Admin',
};

export const ROLE_TUGAS: Record<RoleId, string> = {
  mahasiswa: 'Menyimpan data akademik, mengatur siapa yang boleh memeriksanya, dan mendaftar beasiswa.',
  kampus: 'Memastikan identitas mahasiswa, lalu menerbitkan transkrip, ijazah, dan surat keterangan.',
  penyelenggara: 'Membuka beasiswa, memeriksa dokumen pendaftar, dan menerbitkan sertifikat lomba.',
  admin: 'Mendaftarkan kampus dan penyelenggara resmi, serta menentukan jenis data.',
};
