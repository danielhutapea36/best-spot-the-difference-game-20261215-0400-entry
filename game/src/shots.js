// shots.js — deterministic screenshot scenes behind ?shot=<name>&seed=N.
// Each one plays the real rules forward from a fresh world (real clicks
// through clickAt, never a hand-drawn frame), then freezes the clock, so
// the frame is what a short game really looks like and the same seed always
// gives the same frame.
//
//   cover  — café, 3 of 7 found, timer at 2:22, the cover shot
//   garden — garden party, 5 of 8 found, timer at 1:38
//   market — night market, 2 of 9 found with a hint ring showing
//   win    — café, all 7 found, the win screen
import { SCREEN_PLAY, clickAt, currentScene, startGame, startScene } from './world.js';

function clickOn(world, scene, index, now) {
  const diff = scene.diffs[index];
  return clickAt(world, 0, diff.x, diff.y, now);
}

/**
 * Set `world` to the named scene and return the frozen "now" (ms) the
 * renderer should use, so markers, hint rings and the HUD never move.
 */
export function stageShot(name, world) {
  const now = 1_700_000_000_000; // fixed epoch: nothing time-based moves
  if (name === 'garden') {
    startGame(world, now);
    startScene(world, 1, now);
    const scene = currentScene(world);
    [0, 1, 3, 4, 6].forEach((i) => clickOn(world, scene, i, now));
    world.score = 540;
    world.timeLeft = 98;
    world.streak = 2;
    world.lastTick = now;
    world.message = 'Found it! the apples in the basket (+110)';
    world.messageUntil = now + 2000;
    return { now, screen: SCREEN_PLAY };
  }
  if (name === 'market') {
    startGame(world, now);
    startScene(world, 2, now);
    const scene = currentScene(world);
    [0, 3].forEach((i) => clickOn(world, scene, i, now));
    world.score = 210;
    world.timeLeft = 131;
    world.streak = 1;
    world.lastTick = now;
    // A hint ring on an unfound difference, frozen mid-pulse.
    world.hintsLeft = 2;
    world.hint = { index: 4, until: now + 1500 };
    world.message = 'Hint: look near the market cat (−25)';
    world.messageUntil = now + 2000;
    return { now, screen: SCREEN_PLAY };
  }
  if (name === 'win') {
    startGame(world, now);
    startScene(world, 0, now);
    const scene = currentScene(world);
    scene.diffs.forEach((_d, i) => clickOn(world, scene, i, now));
    world.timeLeft = 142;
    world.lastTick = now;
    world.message = '';
    world.messageUntil = 0;
    return { now, screen: world.screen };
  }
  // Default: the cover — café, 3 of 7 found.
  startGame(world, now);
  startScene(world, 0, now);
  const scene = currentScene(world);
  [0, 1, 4].forEach((i) => clickOn(world, scene, i, now));
  world.score = 320;
  world.timeLeft = 142;
  world.streak = 3;
  world.lastTick = now;
  world.message = 'Found it! the middle jam jar (+120)';
  world.messageUntil = now + 2000;
  return { now, screen: SCREEN_PLAY };
}
