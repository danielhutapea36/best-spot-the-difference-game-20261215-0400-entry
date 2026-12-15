// render.js — draws the two panels, the markers, and the title / win /
// time-up screens onto the canvas, and keeps the DOM HUD (timer, counter,
// score, buttons) in step with the world. The panels are pre-rendered
// scene pictures; only markers, hint rings, wrong-click flashes and the
// gentle ambient animation are drawn per frame.
import { PANEL, BOTTOM_MARGIN, MARKER_COLOR, HINT_COLOR, PANEL_GAP, SIDE_MARGIN } from './config.js';
import { SCREEN_DONE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, currentScene } from './world.js';
import { renderScenePanel } from './scenes.js';

const panelCache = new Map(); // "sceneId:variant" -> offscreen canvas

function panelImage(scene, variant) {
  const key = `${scene.id}:${variant}`;
  let image = panelCache.get(key);
  if (!image) {
    image = renderScenePanel(scene, variant);
    panelCache.set(key, image);
  }
  return image;
}

/** Where the two panels sit in the canvas, and the scale scene -> screen.
 * The canvas already starts below the 56px header (see index.html), so
 * `height` here is the canvas's own height: no header is subtracted. */
export function layout(width, height) {
  const top = 0;
  const areaHeight = height - BOTTOM_MARGIN;
  const areaWidth = width - SIDE_MARGIN * 2;
  const panelWidth = (areaWidth - PANEL_GAP) / 2;
  const scale = Math.min(panelWidth / PANEL.width, areaHeight / PANEL.height);
  const drawWidth = PANEL.width * scale;
  const drawHeight = PANEL.height * scale;
  const totalWidth = drawWidth * 2 + PANEL_GAP;
  const startX = (width - totalWidth) / 2;
  const startY = top + (areaHeight - drawHeight) / 2;
  return {
    scale,
    left: { x: startX, y: startY, w: drawWidth, h: drawHeight },
    right: { x: startX + drawWidth + PANEL_GAP, y: startY, w: drawWidth, h: drawHeight },
  };
}

/** Which panel (0/1) a window point is over, and its scene coordinates. */
export function locate(width, height, clientX, clientY) {
  const lay = layout(width, height);
  for (const [panel, rect] of [[0, lay.left], [1, lay.right]]) {
    if (clientX >= rect.x && clientX <= rect.x + rect.w && clientY >= rect.y && clientY <= rect.y + rect.h) {
      return { panel, x: (clientX - rect.x) / lay.scale, y: (clientY - rect.y) / lay.scale };
    }
  }
  return null;
}

function drawMarker(ctx, x, y, r, color, pulse, now) {
  const radius = r + 4 + (pulse ? Math.sin(now / 180) * 2.5 : 0);
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, radius + 3, 0, Math.PI * 2);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.stroke();
}

function drawCheck(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x - r * 0.45, y);
  ctx.lineTo(x - r * 0.12, y + r * 0.38);
  ctx.lineTo(x + r * 0.5, y - r * 0.38);
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.strokeStyle = MARKER_COLOR;
  ctx.stroke();
}

function drawWrongX(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x - r, y - r);
  ctx.lineTo(x + r, y + r);
  ctx.moveTo(x + r, y - r);
  ctx.lineTo(x - r, y + r);
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#ff4757';
  ctx.stroke();
}

function drawPanel(ctx, scene, variant, rect, world, now, frozenT) {
  ctx.save();
  // Rounded clip so the picture sits in a card.
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 12);
  ctx.clip();
  ctx.drawImage(panelImage(scene, variant), rect.x, rect.y, rect.w, rect.h);
  // The pictures are static (pre-rendered at t = 0), so the frame is
  // deterministic; only markers, hint rings and wrong-click flashes move.
  ctx.restore();

  // Markers, in scene space.
  ctx.save();
  ctx.translate(rect.x, rect.y);
  ctx.scale(rect.w / PANEL.width, rect.h / PANEL.height);
  for (const index of world.foundOrder) {
    const diff = scene.diffs[index];
    const pos = variant === 1 && diff.alt ? diff.alt : diff;
    drawMarker(ctx, pos.x, pos.y, diff.r, MARKER_COLOR, false, now);
    drawCheck(ctx, pos.x, pos.y, diff.r);
  }
  if (world.hint && now < world.hint.until) {
    const diff = scene.diffs[world.hint.index];
    const pos = variant === 1 && diff.alt ? diff.alt : diff;
    drawMarker(ctx, pos.x, pos.y, diff.r, HINT_COLOR, true, now);
  }
  if (world.wrongFlash && world.wrongFlash.panel === variant && now < world.wrongFlash.until) {
    drawWrongX(ctx, world.wrongFlash.x, world.wrongFlash.y, 14);
  }
  ctx.restore();
}

function drawOverlay(ctx, width, height, title, lines, accent) {
  ctx.save();
  ctx.fillStyle = 'rgba(20,16,32,0.62)';
  ctx.fillRect(0, 0, width, height);
  const boxW = Math.min(560, width - 80);
  const boxH = 64 + lines.length * 30 + 92;
  const bx = (width - boxW) / 2;
  const by = (height - boxH) / 2;
  ctx.fillStyle = '#fff8ec';
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, 16);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2d2118';
  ctx.font = '700 34px Georgia, serif';
  ctx.fillText(title, width / 2, by + 52);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = '#5a4a38';
  lines.forEach((line, i) => {
    ctx.fillText(line, width / 2, by + 92 + i * 30);
  });
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = '#8a6a4a';
  ctx.fillText('Press Enter to continue — R to play again', width / 2, by + boxH - 24);
  ctx.restore();
}

/** The one frame function. `frozenT` pins animation time for screenshots. */
export function render(ctx, width, height, world, now, frozenT = null) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#241a12';
  ctx.fillRect(0, 0, width, height);

  // A little shake on a wrong click.
  let shakeX = 0;
  let shakeY = 0;
  if (world.shakeUntil && now < world.shakeUntil) {
    shakeX = (Math.random() - 0.5) * 7;
    shakeY = (Math.random() - 0.5) * 7;
  }
  ctx.save();
  ctx.translate(shakeX, shakeY);

  const lay = layout(width, height);
  const scene = currentScene(world);
  drawPanel(ctx, scene, 0, lay.left, world, now, frozenT);
  drawPanel(ctx, scene, 1, lay.right, world, now, frozenT);

  // "LEFT" / "RIGHT" tags and the difference counter strip on the panels.
  ctx.textAlign = 'left';
  ctx.font = '700 13px system-ui, sans-serif';
  for (const [rect, tag] of [[lay.left, 'A · ORIGINAL'], [lay.right, 'B · SPOT THE DIFFERENCE']]) {
    ctx.fillStyle = 'rgba(20,16,32,0.72)';
    const tw = ctx.measureText(tag).width + 18;
    ctx.beginPath();
    ctx.roundRect(rect.x + 8, rect.y + 8, tw, 24, 12);
    ctx.fill();
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText(tag, rect.x + 17, rect.y + 25);
  }
  ctx.restore();

  if (world.screen === SCREEN_TITLE) {
    drawOverlay(ctx, width, height, 'The Curious Cat Café', [
      'A spot-the-difference hunt in three scenes.',
      'Click every difference between picture A and picture B.',
      'Wrong clicks cost 5 seconds — hints cost 25 points.',
      'Scenes: Cat Café (7) · Garden Tea Party (8) · Night Market (9)',
    ], '#c98f5f');
  } else if (world.screen === SCREEN_WIN) {
    const next = world.sceneIndex + 1 < 3 ? 'Next scene: ' + ['Morning at the Cat Café', 'Garden Tea Party', 'Lantern Night Market'][world.sceneIndex + 1] : 'That was the last scene!';
    drawOverlay(ctx, width, height, 'Purr-fect!', [
      `${scene.name} — all ${scene.diffs.length} differences found.`,
      `Score: ${world.score}  ·  Best streak: ${world.bestStreak}`,
      next,
    ], '#5da24a');
  } else if (world.screen === SCREEN_OVER) {
    drawOverlay(ctx, width, height, "Time's up!", [
      `${scene.name} — you found ${world.found.size} of ${scene.diffs.length}.`,
      `Score: ${world.score}  ·  Total found: ${world.totalFound}`,
      'The differences are still hiding. Try again!',
    ], '#c0392b');
  } else if (world.screen === SCREEN_DONE) {
    drawOverlay(ctx, width, height, 'You found them all!', [
      `All three scenes cleared — ${world.totalFound} differences.`,
      `Final score: ${world.score}  ·  Best streak: ${world.bestStreak}`,
      'Thanks for playing at the Cat Café.',
    ], '#c98f5f');
  }
}

// ---- DOM HUD ----------------------------------------------------------------

export function updateHud(world, now) {
  const scene = currentScene(world);
  const setText = (id, value) => {
    const el = document.getElementById(id);
    if (el && el.textContent !== value) el.textContent = value;
  };
  setText('hud-scene', `${world.sceneIndex + 1} / 3 · ${scene.name}`);
  const total = scene.diffs.length;
  const found = world.found.size;
  setText('hud-found', `Found ${found} / ${total}`);
  const minutes = Math.floor(Math.max(0, world.timeLeft) / 60);
  const seconds = Math.floor(Math.max(0, world.timeLeft) % 60);
  setText('hud-timer', `${minutes}:${String(seconds).padStart(2, '0')}`);
  setText('hud-score', `Score ${world.score}`);
  const hintBtn = document.getElementById('btn-hint');
  if (hintBtn) {
    const label = `Hint (${world.hintsLeft})`;
    if (hintBtn.textContent !== label) hintBtn.textContent = label;
    hintBtn.disabled = world.screen !== SCREEN_PLAY || world.hintsLeft <= 0;
  }
  const timerEl = document.getElementById('hud-timer');
  if (timerEl) timerEl.classList.toggle('low', world.timeLeft <= 30 && world.screen === SCREEN_PLAY);
  const msgEl = document.getElementById('hud-message');
  if (msgEl) {
    const text = now < world.messageUntil ? world.message : '';
    if (msgEl.textContent !== text) msgEl.textContent = text;
  }
}
