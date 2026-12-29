// Menjalankan blockchain lokal dan server data, dan aplikasi web sekaligus: npm start
import { fileURLToPath } from 'node:url';
import { ethers } from 'ethers';
import { createServer } from 'vite';
import { siapkanServer } from '../server/index.mjs';
import { jalankanChain } from './chain.mjs';

const { server: chain, deployment, abi } = await jalankanChain();
const provider = new ethers.JsonRpcProvider(deployment.rpcUrl, deployment.chainId, {
  staticNetwork: true,
  cacheTimeout: -1,
});
const api = siapkanServer({
  folder: fileURLToPath(new URL('../data/server', import.meta.url)),
  deployment,
  abi,
  provider,
});
const web = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { port: 3000, strictPort: true, host: 'localhost' },
  plugins: [{ name: 'scholarchain-api', configureServer: (vite) => void vite.middlewares.use(api) }],
});
await web.listen();
console.log('[web] Buka http://localhost:3000');

let berhenti = false;
for (const sinyal of ['SIGINT', 'SIGTERM']) {
  process.on(sinyal, async () => {
    if (berhenti) return;
    berhenti = true;
    await web.close();
    provider.destroy();
    await chain.close();
    process.exit(0);
  });
}
