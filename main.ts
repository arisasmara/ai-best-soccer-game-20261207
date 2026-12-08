// main.ts — hands this entry in: copies game/ and screenshots/ from beside
// this file to the output directory and writes dossier.json there with
// buildDossier from vendor/makefun-game.ts. Node 22 standard library only.
// Run: MAKEFUN_OUTPUT_DIR=out node main.ts   (outside the grader, /output
// stands in for MAKEFUN_OUTPUT_DIR). On a DossierError it prints the error
// and exits 1.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const REPO_DIR = fileURLToPath(new URL('.', import.meta.url));
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(REPO_DIR, name);
  const to = join(OUT_DIR, name);
  if (!existsSync(from)) throw new Error(`${name}/: no such directory beside main.ts`);
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
}

function main(): void {
  mkdirSync(OUT_DIR, { recursive: true });
  copyTree('game');
  copyTree('screenshots');
  let dossier: Uint8Array;
  try {
    dossier = buildDossier(OUT_DIR, CAPS);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`dossier error: ${err.message}`);
      process.exit(1);
    }
    throw err;
  }
  writeFileSync(join(OUT_DIR, 'dossier.json'), dossier);
  console.log(`wrote ${join(OUT_DIR, 'dossier.json')} (${dossier.length} bytes)`);
}

main();
