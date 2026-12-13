// Lantern Keeper — hand-in program for the make.fun maze game bounty.
//
// Copies the playable game (game/) and its screenshots (screenshots/)
// from beside this file into the output directory, then writes
// dossier.json with the kit's buildDossier so the judge's view of the
// entry is exactly what the gate rebuilds and compares.
//
// In the grader the output directory is /output; locally, point
// MAKEFUN_OUTPUT_DIR at a scratch folder:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the sealed gate applies: the dossier text budget shapes the
// bytes, and the rest refuse an entry the gate itself would refuse
// (more than 4 screenshots, one over 256 KiB, an oversized game tree).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryFiles(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  const shotsDir = join(repoRoot, 'screenshots');
  if (existsSync(shotsDir)) {
    cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });
  }
}

function writeDossier(): void {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`main.ts: wrote dossier.json (${dossier.length} bytes) to ${outputDir}`);
}

try {
  copyEntryFiles();
  writeDossier();
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: the gate would refuse this entry: ${err.message}`);
  } else {
    console.error('main.ts: hand-in failed:', err);
  }
  process.exitCode = 1;
}
