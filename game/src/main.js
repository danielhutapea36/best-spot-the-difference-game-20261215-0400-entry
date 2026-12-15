// main.js — boot and the frame loop. One world, one canvas, fixed 60 Hz
// simulation steps so play is identical at any frame rate. The URL drives
// two special modes: ?shot=<name>&seed=N stages a deterministic screenshot
// scene and freezes the clock, and ?selftest=1 plays the real rules with
// scripted clicks and reports PASS/FAIL into the page.
import { bindInput } from './input.js';
import { render, updateHud } from './render.js';
import { stageShot } from './shots.js';
import { SCREEN_PLAY, clickAt, createWorld, currentScene, startGame, startScene, tick } from './world.js';

const canvas = document.getElementById('game');
// The canvas's own CSS size (under the 56px header); the window size is the
// fallback before first layout.
const viewWidth = () => canvas.clientWidth || window.innerWidth;
const viewHeight = () => canvas.clientHeight || window.innerHeight - 56;
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const world = createWorld();

let frozenNow = null;
let shotScreen = null;

if (params.get('shot')) {
  const staged = stageShot(params.get('shot'), world);
  frozenNow = staged.now;
  shotScreen = staged.screen;
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  // The canvas sits under the 56px header (see index.html), so size the
  // backing store from the canvas itself, not the window.
  const width = canvas.clientWidth || window.innerWidth;
  const height = canvas.clientHeight || window.innerHeight - 56;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener('resize', resize);
resize();
bindInput(canvas, world, () => (frozenNow !== null ? frozenNow : performance.now()));

// The frame loop: fixed-step simulation, render every frame.
let accumulator = 0;
let lastFrame = performance.now();
const STEP_MS = 1000 / 60;

function frame(now) {
  const elapsed = Math.min(now - lastFrame, 250);
  lastFrame = now;
  if (frozenNow === null) {
    accumulator += elapsed;
    while (accumulator >= STEP_MS) {
      accumulator -= STEP_MS;
      if (world.screen === SCREEN_PLAY) tick(world, performance.now());
    }
  }
  const renderNow = frozenNow !== null ? frozenNow : performance.now();
  render(ctx, viewWidth(), viewHeight(), world, renderNow, frozenNow);
  updateHud(world, renderNow);
  if (params.get('selftest') !== '1') requestAnimationFrame(frame);
}

// Headless self-test: plays the real rules with scripted clicks and writes
// the verdict into #selftest and the console, then stops the loop.
function selftest() {
  const lines = [];
  const check = (name, ok) => lines.push(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  try {
    const now = 1_700_000_000_000;
    startGame(world, now);
    const scene = currentScene(world);
    check('starts in play', world.screen === SCREEN_PLAY);
    check('scene has 7 differences', scene.diffs.length === 7);
    const first = clickAt(world, 0, scene.diffs[0].x, scene.diffs[0].y, now);
    check('click on a difference finds it', first.result === 'found' && world.found.size === 1);
    check('score rises on a find', world.score === 100);
    const miss = clickAt(world, 1, 300, 60, now);
    check('click on empty space misses', miss.result === 'miss');
    check('a miss costs 5 seconds', Math.abs(world.timeLeft - (scene.timeLimit - 5)) < 0.001);
    check('a miss breaks the streak', world.streak === 0);
    const second = clickAt(world, 1, scene.diffs[1].x, scene.diffs[1].y, now);
    check('right panel finds work too', second.result === 'found' && world.found.size === 2);
    // Finish the scene through the real rules.
    scene.diffs.forEach((d, i) => {
      if (!world.found.has(i)) clickAt(world, 0, d.x, d.y, now);
    });
    check('finding all differences clears the scene', world.screen === 'win');
    check('scene clear adds a time bonus', world.score > 700);
    // Canvas actually painted.
    render(ctx, viewWidth(), viewHeight(), world, now, now);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let painted = 0;
    for (let i = 0; i < pixels.length; i += 401) if (pixels[i + 3] > 0) painted += 1;
    check('canvas pixels are painted', painted > 100);
    // The second scene loads its own pictures and differences.
    startScene(world, 1, now);
    check('second scene has 8 differences', currentScene(world).diffs.length === 8);
    startScene(world, 2, now);
    check('third scene has 9 differences', currentScene(world).diffs.length === 9);
  } catch (err) {
    lines.push(`FAIL exception: ${err.message}`);
  }
  const verdict = lines.every((line) => line.startsWith('PASS')) ? 'SELFTEST PASS' : 'SELFTEST FAIL';
  const el = document.getElementById('selftest');
  if (el) el.textContent = `${verdict}\n${lines.join('\n')}`;
  console.log(verdict);
  lines.forEach((line) => console.log(line));
  document.title = verdict;
}

if (params.get('selftest') === '1') {
  // One frame first so the canvas exists at full size, then test.
  render(ctx, viewWidth(), viewHeight(), world, performance.now(), null);
  selftest();
} else {
  requestAnimationFrame(frame);
}
