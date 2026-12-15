// world.js — the rules: scenes, found differences, timer, score, hints,
// streaks, and the win / time-up flow. Pure state; render.js draws it and
// input.js feeds it clicks. Nothing here touches the DOM or the clock except
// through the `now` the caller passes in, so the screenshot stager can drive
// it with a fixed time.
import { SCENES } from './scenes.js';
import {
  CLICK_TOLERANCE,
  FIND_POINTS,
  HINTS_PER_SCENE,
  HINT_COST,
  HINT_SECONDS,
  STREAK_BONUS,
  TIME_BONUS_PER_SECOND,
  WRONG_CLICK_TIME_PENALTY,
} from './config.js';
import { playFind, playHint, playMiss, playWin } from './audio.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';
export const SCREEN_DONE = 'done';

export function createWorld() {
  return {
    screen: SCREEN_TITLE,
    sceneIndex: 0,
    found: new Set(), // indexes into the current scene's diffs
    foundOrder: [], // indexes in the order they were found
    timeLeft: SCENES[0].timeLimit,
    score: 0,
    streak: 0,
    bestStreak: 0,
    hintsLeft: HINTS_PER_SCENE,
    hint: null, // { index, until } while a hint ring is showing
    wrongFlash: null, // { x, y, panel, until } for a wrong-click X
    shakeUntil: 0,
    scenesCleared: 0,
    totalFound: 0,
    startedAt: 0,
    endedAt: 0,
    lastTick: 0,
    message: '',
    messageUntil: 0,
  };
}

export function currentScene(world) {
  return SCENES[world.sceneIndex];
}

/** Start (or restart) the scene at `index` from a clean slate. */
export function startScene(world, index, now) {
  world.sceneIndex = index;
  world.screen = SCREEN_PLAY;
  world.found = new Set();
  world.foundOrder = [];
  world.timeLeft = SCENES[index].timeLimit;
  world.streak = 0;
  world.hintsLeft = HINTS_PER_SCENE;
  world.hint = null;
  world.wrongFlash = null;
  world.startedAt = now;
  world.lastTick = now;
  world.message = `Find ${SCENES[index].diffs.length} differences!`;
  world.messageUntil = now + 2.5;
}

export function startGame(world, now) {
  world.score = 0;
  world.scenesCleared = 0;
  world.totalFound = 0;
  world.bestStreak = 0;
  startScene(world, 0, now);
}

/** Advance the clock by dt seconds; returns true when time just ran out. */
export function tick(world, now) {
  if (world.screen !== SCREEN_PLAY) return false;
  const dt = Math.max(0, (now - world.lastTick) / 1000);
  world.lastTick = now;
  world.timeLeft -= dt;
  if (world.timeLeft <= 0) {
    world.timeLeft = 0;
    world.screen = SCREEN_OVER;
    world.endedAt = now;
    return true;
  }
  return false;
}

function distanceSq(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

/**
 * A click at scene coordinates (x, y) on the given panel (0 = left, 1 =
 * right). A difference that moved (butterfly, bird, cat) counts when the
 * click lands near its position on the panel that was clicked.
 */
export function clickAt(world, panel, x, y, now) {
  if (world.screen !== SCREEN_PLAY) return { result: 'ignored' };
  const scene = currentScene(world);
  for (let i = 0; i < scene.diffs.length; i += 1) {
    if (world.found.has(i)) continue;
    const diff = scene.diffs[i];
    const pos = panel === 1 && diff.alt ? diff.alt : diff;
    const reach = diff.r + CLICK_TOLERANCE;
    if (distanceSq(x, y, pos.x, pos.y) <= reach * reach) {
      world.found.add(i);
      world.foundOrder.push(i);
      world.totalFound += 1;
      world.streak += 1;
      world.bestStreak = Math.max(world.bestStreak, world.streak);
      const gained = FIND_POINTS + STREAK_BONUS * (world.streak - 1);
      world.score += gained;
      world.message = `Found it! ${diff.label} (+${gained})`;
      world.messageUntil = now + 2;
      playFind();
      if (world.found.size === scene.diffs.length) {
        const bonus = Math.round(world.timeLeft) * TIME_BONUS_PER_SECOND;
        world.score += bonus;
        world.scenesCleared += 1;
        world.screen = SCREEN_WIN;
        world.endedAt = now;
        world.message = `Scene clear! Time bonus +${bonus}`;
        playWin();
        return { result: 'found', index: i, sceneClear: true, bonus };
      }
      return { result: 'found', index: i };
    }
  }
  // A miss: lose time, break the streak, flash an X where the click landed.
  world.timeLeft = Math.max(0, world.timeLeft - WRONG_CLICK_TIME_PENALTY);
  world.streak = 0;
  world.wrongFlash = { x, y, panel, until: now + 0.7 };
  world.shakeUntil = now + 0.25;
  world.message = `Not a difference — ${WRONG_CLICK_TIME_PENALTY}s!`;
  world.messageUntil = now + 1.6;
  playMiss();
  if (world.timeLeft <= 0) {
    world.screen = SCREEN_OVER;
    world.endedAt = now;
  }
  return { result: 'miss' };
}

/** Spend a hint: briefly ring a random difference that is still unfound. */
export function useHint(world, now) {
  if (world.screen !== SCREEN_PLAY) return { result: 'ignored' };
  if (world.hintsLeft <= 0) {
    world.message = 'No hints left!';
    world.messageUntil = now + 1.5;
    return { result: 'none-left' };
  }
  const scene = currentScene(world);
  const remaining = scene.diffs.map((d, i) => i).filter((i) => !world.found.has(i));
  if (remaining.length === 0) return { result: 'ignored' };
  const pick = remaining[Math.floor(Math.random() * remaining.length)];
  world.hintsLeft -= 1;
  world.score = Math.max(0, world.score - HINT_COST);
  world.hint = { index: pick, until: now + HINT_SECONDS * 1000 };
  world.message = `Hint: look near ${scene.diffs[pick].label} (−${HINT_COST})`;
  world.messageUntil = now + 2;
  playHint();
  return { result: 'hint', index: pick };
}

/** Move on after a cleared scene: next scene, or the final screen. */
export function advance(world, now) {
  if (world.screen !== SCREEN_WIN) return;
  if (world.sceneIndex + 1 < SCENES.length) startScene(world, world.sceneIndex + 1, now);
  else {
    world.screen = SCREEN_DONE;
    world.endedAt = now;
  }
}

/** Back to the title screen, keeping the best score for the title line. */
export function toTitle(world) {
  world.screen = SCREEN_TITLE;
  world.sceneIndex = 0;
  world.found = new Set();
  world.foundOrder = [];
  world.timeLeft = SCENES[0].timeLimit;
  world.hint = null;
  world.wrongFlash = null;
}
