// SENJA CUP — hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ into the output
// directory (MAKEFUN_OUTPUT_DIR, or /output in the grader) and writes
// /output/dossier.json with buildDossier from the vendored make.fun
// library. No network, no build step, no generated files: the game is
// plain static files under game/ and the screenshots are real renders
// of its own code in a browser.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync, lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps for a program/v1 game entry.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message) {
  console.error(`main.ts: ${message}`);
  process.exitCode = 1;
}

function countTree(dir) {
  // Small pre-flight so a refusal names the tree, not just the first file.
  let entries = 0;
  let bytes = 0;
  const stack = [dir];
  while (stack.length > 0) {
    const d = stack.pop();
    for (const e of readdirSync(d, { withFileTypes: true })) {
      entries++;
      const p = join(d, e.name);
      if (e.isDirectory()) stack.push(p);
      else if (e.isFile()) bytes += lstatSync(p).size;
      else return { ok: false, reason: `${p} is not a plain file or directory` };
    }
  }
  return { ok: true, entries, bytes };
}

const gameDir = join(here, 'game');
if (!existsSync(gameDir)) {
  fail('game/ is missing beside main.ts');
} else {
  const tree = countTree(gameDir);
  if (!tree.ok) fail(tree.reason);
  else if (tree.entries > 993) fail(`game/ has ${tree.entries} entries (max 993)`);
  else if (tree.bytes > 50331648) fail(`game/ is ${tree.bytes} bytes (max 48 MiB)`);
  else {
    mkdirSync(out, { recursive: true });
    cpSync(gameDir, join(out, 'game'), { recursive: true });
    mkdirSync(join(out, 'screenshots'), { recursive: true });
    if (existsSync(join(here, 'screenshots'))) {
      cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
    }
    try {
      const dossier = buildDossier(out, caps);
      writeFileSync(join(out, 'dossier.json'), dossier);
      console.log(`main.ts: wrote ${join(out, 'dossier.json')} (${dossier.length} bytes)`);
    } catch (err) {
      if (err instanceof DossierError) fail(`no dossier.json written: ${err.message}`);
      else throw err;
    }
  }
}
