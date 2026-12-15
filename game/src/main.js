// main.js — boot and the frame loop. One world, one canvas, a fixed
// 60 Hz simulation step so play is identical at any frame rate. The URL
// drives two special modes: ?shot=<name>&seed=N stages a deterministic
// screenshot scene and freezes the clock, and ?selftest=1 plays the real
// rules with scripted clicks and reports PASS/FAIL into the page.
import { seedFromUrl } from './random.js';
import { createWorld } from './world.js';
import { createRenderer } from './render.js';
import { attachInput } from './input.js';
import { audio } from './audio.js';
import { stageShot } from './shots.js';
import { getDifferences, renderPanel } from './scenes.js';

const params = new URLSearchParams(location.search);
const seed = seedFromUrl(location.search);
const canvas = document.getElementById('game');
const world = createWorld(seed);
const renderer = createRenderer(world, canvas);
attachInput({ world, canvas, renderer });

// ---- frame loop -----------------------------------------------------------

let lastNow = performance.now();
let accumulator = 0;
const STEP_MS = 1000 / 60;

function frame(now) {
  const dt = Math.min(now - lastNow, 250);
  lastNow = now;
  accumulator += dt;
  while (accumulator >= STEP_MS) {
    world.update(now, STEP_MS, () => audio.tick());
    accumulator -= STEP_MS;
  }
  renderer.draw(now);
  requestAnimationFrame(frame);
}

// ---- screenshot mode ------------------------------------------------------

const shotName = params.get('shot');
if (shotName) {
  if (stageShot(world, shotName, seed)) {
    renderer.draw(1000);
    window.__shotReady = true;
    document.title = `shot:${shotName}`;
  } else {
    document.title = `shot:unknown:${shotName}`;
  }
}

// ---- self-test ------------------------------------------------------------
//
// Fourteen checks that play the real rules with scripted clicks. They
// run against fresh worlds (never the one on screen) except the paint
// check, which looks at the canvas the renderer just drew.
function runSelfTest() {
  const results = [];
  const check = (name, ok) => results.push({ name, ok: !!ok });
  const t = 1000;

  // 1. A fresh world opens on the title screen.
  const w1 = createWorld(7);
  check('boots on the title screen', w1.screen === 'title');

  // 2. Starting the game puts it in play on scene 0 with a full clock.
  w1.startGame(t);
  check(
    'start puts the game in play on scene 0',
    w1.screen === 'play' && w1.sceneIndex === 0 && w1.timeLeftSeconds === 180,
  );

  // 3. Clicking a real difference marks a find.
  const tail = w1.differences[0];
  check(
    'click on a difference finds it',
    w1.clickAt(tail.x, tail.y, t) === 'find' && w1.foundCount === 1,
  );

  // 4. Clicking the same difference again is polite, not a penalty.
  const timeBefore = w1.timeLeftMs;
  check(
    'clicking a found difference is free',
    w1.clickAt(tail.x, tail.y, t) === 'already' && w1.timeLeftMs === timeBefore,
  );

  // 5. A wrong click costs five seconds and breaks the streak.
  w1.clickAt(60, 300, t); // empty floor, far from any café difference
  check(
    'a miss costs 5 seconds and breaks the streak',
    w1.timeLeftMs === timeBefore - 5000 && w1.streak === 0,
  );

  // 6. A moved object counts at either of its two spots (right picture).
  const w2 = createWorld(7);
  w2.startGame(t);
  w2.startScene(1, t);
  const butterfly = w2.differences[1];
  check(
    'a right-picture spot finds the moved butterfly',
    w2.clickAt(butterfly.alt.x, butterfly.alt.y, t) === 'find',
  );

  // 7. A hint spends one of three and rings an unfound difference.
  const w3 = createWorld(7);
  w3.startGame(t);
  const hintsBefore = w3.hintsLeft;
  const hinted = w3.useHint(t);
  check(
    'a hint spends one and rings a difference',
    hinted !== null && w3.hintsLeft === hintsBefore - 1 && w3.hintRing !== null,
  );

  // 8. Finding every difference clears the scene with a time bonus.
  const w4 = createWorld(7);
  w4.startGame(t);
  for (const d of w4.differences) w4.clickAt(d.x, d.y, t);
  check(
    'finding all differences clears the scene with a time bonus',
    w4.screen === 'cleared' && w4.timeBonus > 0 && w4.score >= 910,
  );

  // 9. Advancing from a cleared scene starts the next one.
  w4.advance(t);
  check(
    'advance moves to scene 1',
    w4.screen === 'play' && w4.sceneIndex === 1 && w4.foundCount === 0,
  );

  // 10. All three scenes load with the right difference counts, and
  // scene 3 keeps its 2:30 clock.
  const w5 = createWorld(7);
  const counts = [0, 1, 2].map((i) => getDifferences(i).length);
  w5.startGame(t);
  w5.startScene(2, t);
  check(
    'all three scenes load (7 / 8 / 9 differences), scene 3 at 2:30',
    counts[0] === 7 && counts[1] === 8 && counts[2] === 9 &&
      w5.differences.length === 9 && w5.timeLeftSeconds === 150,
  );

  // 11. The canvas is actually painted (not a blank frame).
  renderer.draw(t);
  check('canvas pixels are painted', renderer.paintedPixelRatio() > 0.5);

  // 12. The timer counts down while playing.
  const w6 = createWorld(7);
  w6.startGame(t);
  const before = w6.timeLeftMs;
  w6.update(t + 1000, 1000, null);
  check('the timer counts down in play', w6.timeLeftMs === before - 1000);

  // 13. The clock hitting zero ends the scene.
  w6.timeLeftMs = 400;
  w6.update(t + 2000, 1000, null);
  check("time up ends the scene", w6.screen === 'timeup');

  // 14. Pre-rendering is deterministic: the same seed, same pixels.
  const a = renderPanel(0, 0, 7, 0).toDataURL();
  const b = renderPanel(0, 0, 7, 0).toDataURL();
  check('pre-rendered panels are deterministic', a === b && a.length > 1000);

  const passed = results.filter((r) => r.ok).length;
  const lines = results.map((r) => `${r.ok ? 'PASS' : 'FAIL'} ${r.name}`);
  const summary = `SELFTEST ${passed === results.length ? 'PASS' : 'FAIL'} ${passed}/${results.length}`;
  const text = [summary, ...lines].join('\n');
  const pre = document.getElementById('selftest');
  if (pre) pre.textContent = text;
  document.title = summary;
  window.__selftest = { passed, total: results.length, text };
  return passed === results.length;
}

if (params.has('selftest')) {
  // Let one frame draw first so the paint check sees a real frame.
  requestAnimationFrame(() => {
    setTimeout(() => runSelfTest(), 50);
  });
}

requestAnimationFrame(frame);

export { world, renderer };
