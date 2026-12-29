import type { Application, ApplicationStatus, OffchainState, Scholarship, StudentProfile } from '../types/scholarchain';

export const BATAS_FILE = 10 * 1024 * 1024;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    pesan: string
  ) {
    super(pesan);
  }
}

async function minta(path: string, opsi: RequestInit = {}, token?: string): Promise<Response> {
  let respons: Response;
  try {
    respons = await fetch(`/api${path}`, {
      ...opsi,
      headers: { ...opsi.headers, ...(token ? { authorization: `Bearer ${token}` } : {}) },
    });
  } catch {
    throw new ApiError(0, 'Server data tidak bisa dihubungi. Pastikan npm start masih berjalan.');
  }
  if (!respons.ok) {
    const isi = (await respons.json().catch(() => null)) as { pesan?: string } | null;
    throw new ApiError(respons.status, isi?.pesan ?? 'Server data belum berjalan. Jalankan npm start.');
  }
  return respons;
}

const kirimJson = (path: string, isi: unknown, token?: string) =>
  minta(
    path,
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(isi) },
    token
  );

/** Masuk dengan membuktikan kepemilikan wallet. Hasilnya token sesi. */
export async function masuk(
  address: string,
  tandaTangani: (pesan: string) => Promise<string>
): Promise<string> {
  const { kode, pesan } = await (await kirimJson('/tantangan', { address })).json();
  const tandaTangan = await tandaTangani(pesan);
  return (await (await kirimJson('/masuk', { kode, tandaTangan })).json()).token;
}

export const api = {
  data: async (token: string): Promise<OffchainState> => (await minta('/data', {}, token)).json(),
  simpanProfil: (token: string, profil: Omit<StudentProfile, 'wallet'>) => kirimJson('/profil', profil, token),
  buatBeasiswa: (
    token: string,
    beasiswa: Pick<Scholarship, 'title' | 'level' | 'requiredTypes' | 'deadline'>
  ) => kirimJson('/beasiswa', beasiswa, token),
  daftar: (token: string, isi: Pick<Application, 'scholarshipId' | 'credentialIds'>) =>
    kirimJson('/pendaftaran', isi, token),
  putuskan: (token: string, id: string, status: ApplicationStatus) =>
    kirimJson(`/pendaftaran/${encodeURIComponent(id)}/status`, { status }, token),
  unggahDokumen: (token: string, id: string, file: File) =>
    minta(
      `/dokumen/${encodeURIComponent(id)}?nama=${encodeURIComponent(file.name)}`,
      { method: 'PUT', headers: { 'content-type': 'application/octet-stream' }, body: file },
      token
    ),
  ambilDokumen: async (token: string, id: string): Promise<File> => {
    const respons = await minta(`/dokumen/${encodeURIComponent(id)}`, {}, token);
    const nama = /filename="([^"]+)"/.exec(respons.headers.get('content-disposition') ?? '')?.[1];
    return new File([await respons.arrayBuffer()], nama ?? id);
  },
};
