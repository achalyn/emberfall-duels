// Emberfall Duels — hand-in program for the make.fun "best card game" bounty.
//
// The playable game lives in game/ beside this file: plain static files a desktop
// browser loads offline (game/index.html plus its ES modules, no library, no
// network request). Running this program copies game/ and screenshots/ into the
// output directory (/output in the grader, or MAKEFUN_OUTPUT_DIR locally) and
// writes dossier.json there — the summary the judge reads — using the vendored
// make.fun library in vendor/makefun-game.ts.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Then open out/dossier.json and confirm it holds the screenshots and the
// source outline before submitting anything.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps for this bounty. Only text_max_bytes shapes the dossier
// bytes; the rest make this program refuse exactly what the scorer refuses
// (more than 4 screenshots or one over 256 KiB, an oversized game tree), so a
// local run surfaces problems the grader would otherwise keep to itself.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`Emberfall Duels: game/, screenshots/ and dossier.json written to ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
