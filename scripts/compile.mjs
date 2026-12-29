// Compile contracts/ScholarChain.sol memakai compiler dari paket npm "solc".
import { readFileSync } from 'node:fs';
import solc from 'solc';

export function compileScholarChain() {
  const file = 'ScholarChain.sol';
  const content = readFileSync(new URL(`../contracts/${file}`, import.meta.url), 'utf8');
  const output = JSON.parse(
    solc.compile(
      JSON.stringify({
        language: 'Solidity',
        sources: { [file]: { content } },
        settings: {
          evmVersion: 'shanghai',
          optimizer: { enabled: true, runs: 200 },
          outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } },
        },
      }),
    ),
  );
  const masalah = output.errors ?? [];
  if (masalah.length > 0) {
    throw new Error(masalah.map((m) => m.formattedMessage).join('\n'));
  }
  const kontrak = output.contracts[file].ScholarChain;
  return { abi: kontrak.abi, bytecode: `0x${kontrak.evm.bytecode.object}` };
}
