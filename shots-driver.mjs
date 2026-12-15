// shots-driver.mjs — dev tool (not part of the shipped game): serves game/,
// play-tests it in headless Chromium with REAL mouse clicks, runs the
// in-page self-test, and takes the 4 screenshots from shots.json at
// 1280x480. Usage: node shots-driver.mjs [--port 8901] [--twice]
//
// It also records every request the page makes, so the no-network rule can
// be checked: only localhost (the dev server) and data: URIs may appear.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('/usr/lib/node_modules/playwright');

const here = fileURLToPath(new URL('.', import.meta.url));
const args = process.argv.slice(2);
const portIndex = args.indexOf('--port');
const port = portIndex === -1 ? 8901 : Number(args[portIndex + 1]);
const twice = args.includes('--twice');
const shots = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));
const shotsDir = join(here, 'screenshots');
mkdirSync(shotsDir, { recursive: true });

const server = spawn('node', ['serve.ts', '--port', String(port)], { cwd: here, stdio: 'pipe' });
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('server did not start')), 15000);
  server.stdout.on('data', () => {
    clearTimeout(timer);
    resolve();
  });
  server.stderr.on('data', (chunk) => process.stderr.write(chunk));
});

const externalRequests = [];
const consoleErrors = [];
let failures = 0;
const fail = (message) => {
  failures += 1;
  console.error(`FAIL ${message}`);
};
const pass = (message) => console.log(`PASS ${message}`);

try {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 480 } });
  page.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith(`http://localhost:${port}`) && !url.startsWith('data:')) {
      externalRequests.push(url);
    }
  });
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(String(error)));

  // 1. In-page self-test (scripted clicks through the real rules).
  await page.goto(`http://localhost:${port}/?selftest=1&seed=7`, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const selftestText = (await page.locator('#selftest').textContent()) || '';
  console.log(selftestText);
  if (!selftestText.startsWith('SELFTEST PASS')) fail('in-page self-test did not pass');

  // 2. Real-click play test: start with Enter, click a real difference on
  // the RIGHT panel, click empty space, press H for a hint.
  await page.goto(`http://localhost:${port}/?seed=7`, { waitUntil: 'load' });
  await page.waitForTimeout(800);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  // Scene coords -> screen coords, same layout as render.js layout():
  // header 56, side margin 16, gap 16, panel 600x400.
  const toScreen = (sx, sy) => {
    const panelWidth = (1280 - 32 - 16) / 2;
    const scale = Math.min(panelWidth / 600, (480 - 56 - 14) / 400);
    const drawWidth = 600 * scale;
    const drawHeight = 400 * scale;
    const startX = (1280 - (drawWidth * 2 + 16)) / 2;
    const startY = 56 + (480 - 56 - 14 - drawHeight) / 2;
    const rightX = startX + drawWidth + 16;
    return { x: rightX + sx * scale, y: startY + sy * scale };
  };
  // Cat tail (diff 0) on the right panel: scene (545, 232).
  const tail = toScreen(545, 232);
  await page.mouse.click(tail.x, tail.y);
  await page.waitForTimeout(300);
  const foundAfterClick = await page.locator('#hud-found').textContent();
  if (foundAfterClick !== 'Found 1 / 7') fail(`real click did not mark a find (HUD: ${foundAfterClick})`);
  else pass(`real click marks a find (${foundAfterClick})`);
  // Wrong click on empty sky, left panel (300, 60) is empty in the café.
  const sky = toScreen(300, 60);
  // toScreen maps to the RIGHT panel; redo for the left panel:
  const leftSky = { x: 17 + 300 * 1.025, y: 56 + 60 * 1.025 };
  void sky;
  const timerBefore = await page.locator('#hud-timer').textContent();
  await page.mouse.click(leftSky.x, leftSky.y);
  await page.waitForTimeout(300);
  const foundAfterMiss = await page.locator('#hud-found').textContent();
  if (foundAfterMiss !== 'Found 1 / 7') fail(`wrong click changed the counter (${foundAfterMiss})`);
  else pass('wrong click leaves the counter alone');
  const timerAfter = await page.locator('#hud-timer').textContent();
  console.log(`timer before miss ${timerBefore}, after ${timerAfter}`);
  await page.keyboard.press('h');
  await page.waitForTimeout(300);
  const hintText = await page.locator('#btn-hint').textContent();
  if (!hintText.includes('(2)')) fail(`hint did not spend (button: ${hintText})`);
  else pass('hint spends and shows 2 left');
  const message = await page.locator('#hud-message').textContent();
  console.log(`HUD message: ${message}`);

  // 3. Screenshots from shots.json, twice when --twice (determinism).
  const runs = twice ? 2 : 1;
  const hashes = [];
  for (let run = 0; run < runs; run += 1) {
    const runHashes = {};
    for (const shot of shots) {
      await page.goto(`http://localhost:${port}/${shot.query}`, { waitUntil: 'load' });
      await page.waitForTimeout(700);
      const target = join(shotsDir, shot.name);
      await page.screenshot({ path: target, type: 'jpeg', quality: 82 });
      const bytes = readFileSync(target);
      const hash = createHash('sha256').update(bytes).digest('hex');
      runHashes[shot.name] = hash;
      const size = statSync(target).size;
      console.log(`${shot.name}: ${size} bytes, sha256 ${hash.slice(0, 16)}…`);
      if (size > 262144) fail(`${shot.name} is over 256 KiB (${size})`);
    }
    hashes.push(runHashes);
  }
  if (twice) {
    for (const shot of shots) {
      if (hashes[0][shot.name] === hashes[1][shot.name]) pass(`${shot.name} is byte-identical across two runs`);
      else fail(`${shot.name} differs between runs`);
    }
  }
  await browser.close();
} finally {
  server.kill();
}

if (externalRequests.length > 0) {
  fail(`page made ${externalRequests.length} non-local request(s): ${externalRequests.join(', ')}`);
} else {
  pass('no non-local requests (only localhost + data:)');
}
if (consoleErrors.length > 0) {
  fail(`console/page errors: ${consoleErrors.join(' | ')}`);
} else {
  pass('no console or page errors');
}
if (!existsSync(join(shotsDir, '1-cover.jpg'))) fail('cover screenshot missing');
console.log(failures === 0 ? 'DRIVER PASS' : `DRIVER FAIL (${failures} failure(s))`);
process.exitCode = failures === 0 ? 0 : 1;
