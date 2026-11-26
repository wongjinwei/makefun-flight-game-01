// main.ts — Canyon Courier hand-in for the make.fun best flight game
// bounty. Copies game/ and screenshots/ from this repository to the
// output directory and writes dossier.json with buildDossier from
// vendor/makefun-game.ts. Node 22, standard library only, no network.
//
// Run it:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The output directory defaults to /output when the variable is unset.
import { copyFileSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// The gate's caps, from the bounty rules: the dossier text is capped at
// 163,840 UTF-8 bytes, at most 4 screenshots of 256 KiB each, game/ at
// most 993 entries and 48 MiB, paths at most 1,000 bytes.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(srcDir, destDir) {
  mkdirSync(destDir, { recursive: true });
  const entries = readdirSync(srcDir, { withFileTypes: true });
  entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const src = join(srcDir, entry.name);
    const dest = join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyTree(src, dest);
    } else if (entry.isFile()) {
      copyFileSync(src, dest);
    }
  }
}

function countFiles(dir) {
  let n = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) n += countFiles(p);
    else if (entry.isFile()) n += 1;
  }
  return n;
}

const gameSrc = join(repoRoot, 'game');
const shotsSrc = join(repoRoot, 'screenshots');
for (const [label, dir] of [['game/', gameSrc], ['screenshots/', shotsSrc]]) {
  if (!statSync(dir, { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error(`main.ts: ${label} is missing from the repository`);
  }
}

mkdirSync(outDir, { recursive: true });
copyTree(gameSrc, join(outDir, 'game'));
copyTree(shotsSrc, join(outDir, 'screenshots'));

// The dossier is built from the repository's own game/ and screenshots/;
// the copies in the output directory are byte-identical, so the gate's
// rebuild of the dossier from /output matches this file exactly.
const dossier = buildDossier(repoRoot, CAPS);
writeFileSync(join(outDir, 'dossier.json'), dossier);

const gameFiles = countFiles(join(outDir, 'game'));
const shotFiles = countFiles(join(outDir, 'screenshots'));
console.log(`Canyon Courier: ${gameFiles} game files, ${shotFiles} screenshots, dossier.json ${dossier.length} bytes -> ${outDir}`);
