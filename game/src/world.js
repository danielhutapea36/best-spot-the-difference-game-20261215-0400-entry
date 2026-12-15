// world.js — the rules: scenes, found differences, timer, score, hints,
// streaks, and the win / time-up flow. Pure state: nothing here touches
// the DOM, and the clock only moves when the caller passes a new `now`,
// so screenshot staging can drive it with a frozen clock and the
// self-test with scripted clicks.
//
// Screens: 'title' -> 'play' -> 'cleared' -> next scene -> 'win',
// or 'play' -> 'timeup' when the clock hits zero.
import { CONFIG, SCENES } from './config.js';
import { getDifferences } from './scenes.js';

export function createWorld(seed) {
  const world = {
    seed,
    screen: 'title',
    sceneIndex: 0,
    found: new Set(),
    score: 0,
    streak: 0,
    bestStreak: 0,
    hintsLeft: CONFIG.hintsPerScene,
    timeLeftMs: SCENES[0].seconds * 1000,
    lastTimeLeftMs: SCENES[0].seconds * 1000,
    timeBonus: 0,
    message: '',
    messageUntil: 0,
    hintRing: null, // { index, until }
    flash: null, // { x, y, until } — the red X of a wrong click
    shakeUntil: 0,
    frozen: false,
    totalFound: 0,

    get scene() {
      return SCENES[this.sceneIndex];
    },
    get differences() {
      return getDifferences(this.sceneIndex);
    },
    get foundCount() {
      return this.found.size;
    },
    get timeLeftSeconds() {
      return Math.max(0, Math.ceil(this.timeLeftMs / 1000));
    },

    say(text, now, ms = 2600) {
      this.message = text;
      this.messageUntil = now + ms;
    },

    startGame(now) {
      this.score = 0;
      this.totalFound = 0;
      this.startScene(0, now);
    },

    startScene(index, now) {
      this.sceneIndex = index;
      this.found = new Set();
      this.streak = 0;
      this.hintsLeft = CONFIG.hintsPerScene;
      this.timeLeftMs = SCENES[index].seconds * 1000;
      this.lastTimeLeftMs = this.timeLeftMs;
      this.timeBonus = 0;
      this.hintRing = null;
      this.flash = null;
      this.screen = 'play';
      this.say(`${SCENES[index].name} — find ${SCENES[index].differences} differences!`, now, 3200);
    },

    toTitle(now) {
      this.screen = 'title';
      this.say('', now, 0);
    },

    restartScene(now) {
      this.startScene(this.sceneIndex, now);
    },

    // Move on from a cleared scene: next scene, or the win screen when
    // the last scene is done.
    advance(now) {
      if (this.sceneIndex + 1 < SCENES.length) {
        this.startScene(this.sceneIndex + 1, now);
      } else {
        this.screen = 'win';
      }
    },

    // A click in scene coordinates (either panel — the pictures match).
    // Returns 'find' | 'miss' | 'already' | 'ignored'.
    clickAt(x, y, now) {
      if (this.screen !== 'play') return 'ignored';
      const diffs = this.differences;
      let best = -1;
      let bestDist = Infinity;
      for (let i = 0; i < diffs.length; i += 1) {
        if (this.found.has(i)) continue;
        const dx = x - diffs[i].x;
        const dy = y - diffs[i].y;
        const d = Math.hypot(dx, dy);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
        // A moved object counts at either of its two spots.
        if (diffs[i].alt) {
          const dAlt = Math.hypot(x - diffs[i].alt.x, y - diffs[i].alt.y);
          if (dAlt < bestDist) {
            bestDist = dAlt;
            best = i;
          }
        }
      }
      if (best >= 0 && bestDist <= CONFIG.findRadius) {
        this.found.add(best);
        this.totalFound += 1;
        this.streak += 1;
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const gained = CONFIG.pointsPerFind + (this.streak - 1) * CONFIG.pointsPerStreakStep;
        this.score += gained;
        const label = diffs[best].label;
        if (this.found.size === diffs.length) {
          this.clearScene(now);
        } else {
          this.say(
            `Found: ${label}! +${gained}${this.streak > 1 ? ` (streak x${this.streak})` : ''}`,
            now,
          );
        }
        return 'find';
      }
      if (best >= 0 && bestDist <= CONFIG.findRadius + 14 && this.found.has(best)) {
        return 'already';
      }
      // A click on an already-found difference: polite, no penalty.
      for (let i = 0; i < diffs.length; i += 1) {
        if (!this.found.has(i)) continue;
        if (Math.hypot(x - diffs[i].x, y - diffs[i].y) <= CONFIG.findRadius) return 'already';
        if (diffs[i].alt && Math.hypot(x - diffs[i].alt.x, y - diffs[i].alt.y) <= CONFIG.findRadius) {
          return 'already';
        }
      }
      // Wrong click: five seconds off the clock, streak gone, red X.
      this.timeLeftMs = Math.max(0, this.timeLeftMs - CONFIG.wrongClickPenaltySeconds * 1000);
      this.streak = 0;
      this.flash = { x, y, until: now + 700 };
      this.shakeUntil = now + 250;
      this.say(`Not there — minus ${CONFIG.wrongClickPenaltySeconds} seconds!`, now);
      if (this.timeLeftMs <= 0) this.timeUp(now);
      return 'miss';
    },

    clearScene(now) {
      const secondsLeft = Math.ceil(this.timeLeftMs / 1000);
      this.timeBonus = secondsLeft * CONFIG.timeBonusPerSecond;
      this.score += this.timeBonus;
      this.screen = 'cleared';
      this.say(
        `Scene clear! Time bonus +${this.timeBonus} (${secondsLeft}s left)`,
        now,
        4000,
      );
    },

    timeUp(now) {
      this.screen = 'timeup';
      this.timeLeftMs = 0;
      this.say('Time is up!', now, 4000);
    },

    useHint(now) {
      if (this.screen !== 'play') return null;
      if (this.hintsLeft <= 0) {
        this.say('No hints left in this scene.', now);
        return null;
      }
      const remaining = this.differences
        .map((d, i) => i)
        .filter((i) => !this.found.has(i));
      if (remaining.length === 0) return null;
      // Deterministic pick: the first unfound difference, so the same
      // game state always shows the same hint ring (screenshot scenes
      // must render identically from the same seed).
      const pick = remaining[0];
      this.hintsLeft -= 1;
      this.score = Math.max(0, this.score - CONFIG.hintCost);
      this.hintRing = { index: pick, until: now + CONFIG.hintRingMs };
      this.say(`Hint: look near ${this.differences[pick].label} (−${CONFIG.hintCost} points)`, now, 3200);
      return pick;
    },

    // Advance the clock by dt milliseconds of real time. The tick sound
    // fires once per second while ten or fewer seconds remain.
    update(now, dt, onTick) {
      if (this.screen !== 'play' || this.frozen) return;
      this.timeLeftMs -= dt;
      const whole = Math.ceil(this.timeLeftMs / 1000);
      if (whole <= 10 && whole > 0 && whole !== Math.ceil(this.lastTimeLeftMs / 1000)) {
        if (onTick) onTick();
      }
      this.lastTimeLeftMs = this.timeLeftMs;
      if (this.timeLeftMs <= 0) {
        this.timeLeftMs = 0;
        this.timeUp(now);
      }
      if (this.hintRing && now > this.hintRing.until) this.hintRing = null;
      if (this.flash && now > this.flash.until) this.flash = null;
    },
  };
  return world;
}
