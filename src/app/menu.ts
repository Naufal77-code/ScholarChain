import type { RoleId } from '../types/scholarchain';

/** Menu setiap peran. Urutannya mengikuti urutan pekerjaannya. */
export const MENU: Record<RoleId, [ke: string, nama: string][]> = {
  mahasiswa: [
    ['/mahasiswa', 'Ringkasan'],
    ['/mahasiswa/profil', 'Profil'],
    ['/mahasiswa/data', 'Dompet data'],
    ['/mahasiswa/beasiswa', 'Beasiswa'],
    ['/mahasiswa/pendaftaran', 'Pendaftaran saya'],
    ['/mahasiswa/izin', 'Izin akses'],
  ],
  kampus: [
    ['/kampus', 'Ringkasan'],
    ['/kampus/mahasiswa', 'Mahasiswa'],
    ['/kampus/terbitkan', 'Terbitkan data'],
    ['/kampus/data', 'Data diterbitkan'],
  ],
  penyelenggara: [
    ['/penyelenggara', 'Ringkasan'],
    ['/penyelenggara/beasiswa', 'Beasiswa'],
    ['/penyelenggara/pendaftar', 'Pendaftar'],
    ['/penyelenggara/periksa', 'Periksa dokumen'],
    ['/penyelenggara/terbitkan', 'Terbitkan sertifikat'],
    ['/penyelenggara/data', 'Data diterbitkan'],
  ],
  admin: [
    ['/admin', 'Ringkasan'],
    ['/admin/penerbit', 'Penerbit'],
    ['/admin/jenis-data', 'Jenis data'],
  ],
};

export const PERAN = Object.keys(MENU) as RoleId[];
