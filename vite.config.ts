import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    watch: { ignored: ['**/data/chain/**', '**/data/server/**'] },
    fs: {
      // Empat yang pertama bawaan Vite. Sisanya supaya kunci dan data server tidak bisa dibuka lewat browser.
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/data/chain/**', '**/data/server/**', 'akun-uji.txt'],
    },
  },
});
