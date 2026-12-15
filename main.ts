// THE CURIOUS CAT CAFÉ — the hand-in program (Node 22, standard library only).
// The game is plain static files under game/ (game/index.html and its ES
// modules, no library, no network request) and 4 screenshots under
// screenshots/. This program copies both into /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library (vendor/makefun-game.ts, the kit's copy, unchanged).
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   MAKEFUN_OUTPUT_DIR=out node main.ts

import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readdirSync, readSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DossierError,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Pre-flight: fail fast with a plain sentence when the entry is
// incomplete, instead of cpSync throwing a bare ENOENT halfway through.
for (const needed of ['game', 'game/index.html', 'screenshots']) {
  if (!existsSync(join(here, needed))) {
    console.error(`main.ts: ${needed} is missing beside main.ts — build the game and take its screenshots first.`);
    process.exit(1);
  }
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in
// all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots'))
    .filter((name) => !name.startsWith('.'))
    .sort();
  const gameFiles = readdirSync(join(out, 'game'), { recursive: true }).length;
  console.log(
    `main.ts: wrote ${out} — game/ (${gameFiles} entries), ${shots.length} screenshot(s) (${shots.join(', ')}), dossier.json ${dossier.length.toLocaleString('en-US')} bytes.`,
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; list every visible problem
  // so one local run shows all of them at once.
  const found = listRefusals(out, caps);
  if (found.length === 0) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
  } else {
    console.error(
      [
        `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length} ${found.length === 1 ? 'reason' : 'reasons'}):`,
        ...found.map((line) => `  ${line}`),
        `(buildDossier stopped at the first it met: ${err.message})`,
      ].join('\n'),
    );
  }
  process.exitCode = 1;
}

// ---- refusal report: every checkable problem, at a glance -------------
//
// Reads only directory listings and each screenshot's first 8 bytes, so
// it stays fast and never parses game code.

function listRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');

  const gameDir = join(dir, 'game');
  let gameEntries: string[] = [];
  try {
    gameEntries = readdirSync(gameDir, { recursive: true }).map(String);
  } catch {
    found.push('dossier: game/ is missing or cannot be read');
  }
  if (gameEntries.length > 0) {
    if (!gameEntries.includes('index.html')) {
      found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
    }
    const maxFiles = caps.game_max_files ?? Infinity;
    if (gameEntries.length > maxFiles) {
      found.push(`dossier cap: game/ has ${n(gameEntries.length)} entries (max ${n(maxFiles)})`);
    }
    const total = gameEntries.reduce((sum, rel) => {
      try {
        return sum + lstatSync(join(gameDir, rel)).size;
      } catch {
        return sum;
      }
    }, 0);
    const maxBytes = caps.game_max_bytes ?? Infinity;
    if (total > maxBytes) {
      found.push(`dossier cap: game/'s files come to ${n(total)} bytes (max ${n(maxBytes)})`);
    }
  }

  const shotsDir = join(dir, 'screenshots');
  let shots: string[] = [];
  try {
    shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
  } catch {
    found.push('dossier: screenshots/ is missing or cannot be read');
  }
  const maxShots = caps.screenshots?.max ?? 8;
  const maxShotBytes = caps.screenshots?.max_bytes ?? 4 * 1024 * 1024;
  if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > maxShots) {
    found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(maxShots)}): ${shots.join(', ')}`);
  }
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    let size = 0;
    try {
      size = lstatSync(path).size;
    } catch {
      found.push(`dossier: screenshots/${name} cannot be read`);
      continue;
    }
    if (size > maxShotBytes) {
      found.push(`dossier cap: screenshots/${name} is ${n(size)} bytes (max ${n(maxShotBytes)})`);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
    }
  }
  return found;
}
