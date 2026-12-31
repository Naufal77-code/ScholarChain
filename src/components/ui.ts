// Gaya yang dipakai berulang di semua halaman
export const KARTU = 'bg-kertas border border-garis rounded-lg p-5 sm:p-6 flex flex-col gap-4 min-w-0';
export const JUDUL_BAGIAN = 'text-[20px] leading-7 font-semibold';
export const LABEL = 'text-[14px] font-semibold';
export const TEKS = 'text-[15px] leading-6 text-redup';
export const BIDANG = 'flex flex-col gap-1.5 min-w-0';
export const INPUT =
  'w-full min-h-11 rounded-md border border-tepi bg-kertas px-3 py-2 text-[15px] hover:border-navy';
export const INPUT_FILE =
  'w-full min-h-11 rounded-md border border-tepi bg-kertas px-2 py-1.5 text-[14px] hover:border-navy file:mr-3 file:min-h-8 file:px-3 file:rounded-md file:border-0 file:font-semibold file:bg-navy-muda file:text-navy';

const TOMBOL =
  'inline-flex items-center justify-center gap-2 min-h-11 px-4 py-2 rounded-md text-[15px] font-semibold text-center transition-colors duration-150 disabled:opacity-55';
export const TOMBOL_UTAMA = `${TOMBOL} bg-navy text-white enabled:hover:bg-navy-terang [a&]:hover:bg-navy-terang active:bg-tinta`;
export const TOMBOL_AKSEN = `${TOMBOL} bg-aksen text-tinta hover:bg-white active:bg-navy-muda`;
export const TOMBOL_KEDUA = `${TOMBOL} border border-navy text-navy bg-kertas enabled:hover:bg-navy-muda [a&]:hover:bg-navy-muda active:bg-garis`;
export const TOMBOL_BAHAYA = `${TOMBOL} border border-bahaya text-bahaya bg-kertas enabled:hover:bg-bahaya enabled:hover:text-white active:bg-tinta`;
export const TAUTAN = 'font-semibold text-navy underline underline-offset-4 decoration-navy/40 hover:decoration-navy';
