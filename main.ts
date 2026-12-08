// Kickoff Kings — hand-in program (Node 22, standard library only).
//
// The game itself is the static site in game/ beside this file: plain files a desktop
// browser opens offline. This program hands the entry in the way make.fun expects:
// it copies game/ and screenshots/ into the output directory (MAKEFUN_OUTPUT_DIR
// locally, /output in the grader) and writes dossier.json there with buildDossier
// from the vendored kit library, under the scorer's own caps. Run it with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Two runs over the same repository write the same bytes.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the sealed scorer grades with: dossier text budget, at most 4 screenshots
// of 256 KiB, at most 993 entries and 48 MiB under game/, paths of at most 1000 bytes.
const SCORER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoDir, 'screenshots'))) {
  cpSync(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outputDir, SCORER_CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier names the first file that breaks a cap; say it plainly and fail,
  // so a local run shows the refusal the grader would otherwise keep hidden.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
