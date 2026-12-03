// Neon Ridge GP — hand-in program.
//
// I wrote this entrypoint to package the finished game for judging.
// The game itself is plain static material in game/ (open game/index.html
// in a browser and it runs, no build step and no network). My job here
// is the delivery step only:
//
//   1. copy game/ and screenshots/ into the output folder,
//   2. sanity-check the screenshots I am about to hand over,
//   3. ask the vendored library to build dossier.json from that folder,
//   4. if the library refuses, explain every problem I can find myself
//      instead of just repeating its first complaint.
//
// Run it the way the grader does, or locally with an override folder:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// (MAKEFUN_OUTPUT_DIR stands in for /output outside the grader.)

import {
  closeSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

// --- where things live ---------------------------------------------------

const sourceDir = fileURLToPath(new URL('.', import.meta.url));
const targetDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// --- the limits I hold this entry to -------------------------------------
// These mirror the scorer's gate. Only text_max_bytes changes the dossier
// bytes themselves; the rest are me refusing early anything the scorer
// would refuse anyway (too many or too large screenshots, an oversized
// game tree, or an over-long path inside game/).

const entryLimits: DossierCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1_000,
};

// --- small helpers ---------------------------------------------------------

const grouped = (value: number): string => value.toLocaleString('en-US');

function isFolder(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function readEntries(path: string, label: string, problems: string[]): string[] {
  try {
    return readdirSync(path);
  } catch {
    problems.push(`dossier: ${label} cannot be read`);
    return [];
  }
}

// --- screenshot pre-check --------------------------------------------------
// Before anything is handed in I want proof, from my own code and not just
// the library's say-so, that every screenshot I ship is really there and
// really has content. Returns the names found, in the order they will be
// read (name order, first one is the cover).

function verifyScreenshots(folder: string): string[] {
  const names = readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort();

  if (names.length === 0) {
    throw new Error('screenshots/ holds no image files to hand in');
  }
  for (const name of names) {
    const fullPath = join(folder, name);
    if (!existsSync(fullPath)) {
      throw new Error(`screenshot ${name} vanished before it could be copied`);
    }
    const size = statSync(fullPath).size;
    if (size === 0) {
      throw new Error(`screenshot ${name} is empty`);
    }
    console.log(`screenshot ok: ${name} (${grouped(size)} bytes)`);
  }
  return names;
}

// --- copying the payload ---------------------------------------------------

function stagePayload(): void {
  mkdirSync(targetDir, { recursive: true });
  cpSync(join(sourceDir, 'game'), join(targetDir, 'game'), { recursive: true });

  const shotsTarget = join(targetDir, 'screenshots');
  mkdirSync(shotsTarget, { recursive: true });
  const shotsSource = join(sourceDir, 'screenshots');
  if (existsSync(shotsSource)) {
    cpSync(shotsSource, shotsTarget, { recursive: true });
  }
}

// --- my own refusal scan ---------------------------------------------------
// buildDossier stops at the first problem it meets. When that happens I
// walk the same ground myself and collect all of the problems, so one
// local run tells me everything to fix instead of one thing per run.

function scanGameTree(problems: string[]): void {
  const rootName = 'game';
  const rootPath = join(targetDir, rootName);
  const fileCap = entryLimits.game_max_files ?? Infinity;
  const byteCap = entryLimits.game_max_bytes ?? Infinity;
  const pathCap = entryLimits.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;

  if (!isFolder(rootPath)) {
    problems.push(
      `dossier: ${rootName}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`,
    );
    return;
  }

  type SeenFile = { rel: string; bytes: number };
  const seenFiles: SeenFile[] = [];
  const seenDirs: string[] = [];
  const overLongPaths: string[] = [];
  const perTopFolder = new Map<string, number>();
  let entryCount = 0;

  // Recursive walk, deepest entries handled as the recursion unwinds.
  const walk = (relDir: string): void => {
    const absDir = relDir === '' ? rootPath : join(rootPath, relDir);
    const label = relDir === '' ? `${rootName}/` : `${rootName}/${relDir}/`;
    for (const name of readEntries(absDir, label, problems)) {
      const rel = relDir === '' ? name : `${relDir}/${name}`;
      entryCount += 1;

      const relBytes = Buffer.byteLength(rel);
      if (relBytes > pathCap) {
        overLongPaths.push(
          `dossier cap: ${rootName}/${rel} is a path of ${grouped(relBytes)} bytes (max ${grouped(pathCap)})`,
        );
      }
      if (relDir !== '') {
        const top = rel.split('/')[0]!;
        perTopFolder.set(top, (perTopFolder.get(top) ?? 0) + 1);
      }

      const info = lstatSync(join(rootPath, rel));
      if (info.isDirectory()) {
        seenDirs.push(rel);
        walk(rel);
      } else if (info.isFile()) {
        seenFiles.push({ rel, bytes: info.size });
      } else {
        problems.push(
          `dossier: ${rootName}/${rel} is a symbolic link or special file (${rootName}/ holds plain files and directories only)`,
        );
      }
    }
  };
  walk('');

  problems.push(...overLongPaths.slice(0, 5));
  if (overLongPaths.length > 5) {
    problems.push(
      `dossier cap: ... and ${grouped(overLongPaths.length - 5)} more paths under ${rootName}/ over ${grouped(pathCap)} bytes`,
    );
  }

  if (entryCount > fileCap) {
    const busiest = [...perTopFolder.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([top, count]) => `${rootName}/${top}/ (${grouped(count)})`);
    problems.push(
      `dossier cap: ${rootName}/ has ${grouped(entryCount)} files and directories (max ${grouped(fileCap)})` +
        (busiest.length > 0 ? `; the most in ${busiest.join(', ')}` : ''),
    );
  }

  const treeBytes = seenFiles.reduce((sum, file) => sum + file.bytes, 0);
  if (treeBytes > byteCap) {
    const biggest = [...seenFiles]
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 3)
      .map((file) => `${rootName}/${file.rel} (${grouped(file.bytes)} bytes)`);
    problems.push(
      `dossier cap: ${rootName}/'s files come to ${grouped(treeBytes)} bytes (max ${grouped(byteCap)}); the largest: ${biggest.join(', ')}`,
    );
  }

  const indexFile = seenFiles.find((file) => file.rel === 'index.html');
  if (seenDirs.includes('index.html')) {
    problems.push(`dossier: ${rootName}/index.html is a directory, not the page`);
  } else if (indexFile === undefined) {
    problems.push(`dossier: ${rootName}/index.html is missing (the page a browser opens, at ${rootName}/'s root)`);
  } else if (indexFile.bytes > INDEX_HTML_MAX_BYTES) {
    problems.push(
      `dossier cap: ${rootName}/index.html is ${grouped(indexFile.bytes)} bytes (max ${grouped(INDEX_HTML_MAX_BYTES)})`,
    );
  }
}

function scanScreenshots(problems: string[]): void {
  const shotsPath = join(targetDir, 'screenshots');
  const countCap = Math.min(entryLimits.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const sizeCap = Math.min(entryLimits.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);

  if (!isFolder(shotsPath)) {
    problems.push(
      'dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)',
    );
    return;
  }

  const names = readdirSync(shotsPath, { withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort();

  if (names.length === 0) {
    problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  }
  if (names.length > countCap) {
    problems.push(
      `dossier cap: screenshots/ has ${grouped(names.length)} files (max ${grouped(countCap)}): ${names.join(', ')}`,
    );
  }

  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of names) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(
        `dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`,
      );
    }
    const fullPath = join(shotsPath, name);
    const size = lstatSync(fullPath).size;
    if (size > sizeCap) {
      problems.push(`dossier cap: screenshots/${name} is ${grouped(size)} bytes (max ${grouped(sizeCap)})`);
    }
    const header = Buffer.alloc(8);
    const fd = openSync(fullPath, 'r');
    try {
      readSync(fd, header, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    const looksPng = header.equals(pngMagic);
    const looksJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    if (!looksPng && !looksJpeg) {
      problems.push(
        `dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`,
      );
    }
  }
}

function explainRefusal(originalError: Error): string {
  const problems: string[] = [];
  try {
    scanGameTree(problems);
    scanScreenshots(problems);
  } catch {
    // Something disappeared mid-scan; the library's own message below
    // still names the refusal, so fall through with what I have.
  }
  if (problems.length === 0) {
    return `main.ts: no dossier.json written: ${originalError.message}`;
  }
  const headline =
    `main.ts: no dossier.json written: buildDossier refuses this entry ` +
    `(${problems.length === 1 ? '1 reason' : `${problems.length} reasons`}):`;
  return [
    headline,
    ...problems.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${originalError.message})`,
  ].join('\n');
}

// --- the hand-in itself ------------------------------------------------------

function handIn(): void {
  verifyScreenshots(join(sourceDir, 'screenshots'));
  stagePayload();

  try {
    const dossierBytes = buildDossier(targetDir, entryLimits);
    writeFileSync(join(targetDir, 'dossier.json'), dossierBytes);
    console.log(`dossier written: ${grouped(dossierBytes.length)} bytes to ${join(targetDir, 'dossier.json')}`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(explainRefusal(err));
    process.exitCode = 1;
  }
}

handIn();
