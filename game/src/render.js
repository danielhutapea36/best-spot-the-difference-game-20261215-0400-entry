// render.js — draws the two panels, the markers, and the title / win /
// time-up screens onto the canvas, and keeps the DOM HUD (timer, counter,
// score, buttons) in step with the world.
//
// The scene pictures are pre-rendered once per panel (renderPanel in
// scenes.js) and blitted every frame; only the markers, the hint ring,
// wrong-click flashes and the gentle shake move. A found difference is
// circled in red on both panels — at its left-picture spot on the left
// panel, at its right-picture spot (its `alt`, when it moved) on the
// right one.
import { CONFIG } from './config.js';
import { renderPanel } from './scenes.js';

// Where the two panels sit on a canvas of the given size, in canvas
// pixels. The scene is 600 x 400; the panels scale together and centre.
export function layout(width, height) {
  const panelMaxW = (width - CONFIG.pageMargin * 2 - CONFIG.panelGap) / 2;
  const panelMaxH = height - CONFIG.pageMargin;
  const scale = Math.min(panelMaxW / CONFIG.sceneWidth, panelMaxH / CONFIG.sceneHeight);
  const drawWidth = CONFIG.sceneWidth * scale;
  const drawHeight = CONFIG.sceneHeight * scale;
  const totalWidth = drawWidth * 2 + CONFIG.panelGap;
  const startX = (width - totalWidth) / 2;
  const startY = (height - drawHeight) / 2;
  return {
    scale,
    drawWidth,
    drawHeight,
    left: { x: startX, y: startY },
    right: { x: startX + drawWidth + CONFIG.panelGap, y: startY },
  };
}

// Turn a point in canvas pixels into a panel + scene coordinates, or
// null when the point is outside both panels.
export function locate(width, height, px, py) {
  const lay = layout(width, height);
  for (const [panel, origin] of [[0, lay.left], [1, lay.right]]) {
    if (
      px >= origin.x && px <= origin.x + lay.drawWidth &&
      py >= origin.y && py <= origin.y + lay.drawHeight
    ) {
      return {
        panel,
        x: (px - origin.x) / lay.scale,
        y: (py - origin.y) / lay.scale,
      };
    }
  }
  return null;
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function createRenderer(world, canvas) {
  const ctx = canvas.getContext('2d');
  const hud = {
    scene: document.getElementById('hud-scene'),
    timer: document.getElementById('hud-timer'),
    found: document.getElementById('hud-found'),
    score: document.getElementById('hud-score'),
    message: document.getElementById('hud-message'),
    hint: document.getElementById('btn-hint'),
    restart: document.getElementById('btn-restart'),
    mute: document.getElementById('btn-mute'),
    status: document.getElementById('status'),
  };
  let panels = null; // { sceneIndex, left, right }
  let lastCanvasW = 0;
  let lastCanvasH = 0;

  function ensurePanels() {
    if (panels && panels.sceneIndex === world.sceneIndex) return;
    panels = {
      sceneIndex: world.sceneIndex,
      left: renderPanel(world.sceneIndex, 0, world.seed, 0),
      right: renderPanel(world.sceneIndex, 1, world.seed, 0),
    };
  }

  function drawMarker(x, y, color, pulse) {
    const r = 20 + (pulse ? Math.sin(Date.now() / 180) * 2 : 0);
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawCheck(x, y) {
    ctx.strokeStyle = CONFIG.ringFoundColor;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 8, y);
    ctx.lineTo(x - 2, y + 7);
    ctx.lineTo(x + 9, y - 7);
    ctx.stroke();
  }

  function drawOverlay(w, h, title, lines, hint) {
    ctx.fillStyle = 'rgba(20, 12, 6, 0.72)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe9b8';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText(title, w / 2, h / 2 - 66);
    ctx.font = '19px Georgia, serif';
    ctx.fillStyle = '#ffd9a0';
    lines.forEach((lineText, i) => {
      ctx.fillText(lineText, w / 2, h / 2 - 22 + i * 28);
    });
    if (hint) {
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillStyle = '#f2c230';
      ctx.fillText(hint, w / 2, h / 2 + 52 + lines.length * 4);
    }
  }

  function drawPanels(now, w, h) {
    ensurePanels();
    const lay = layout(w, h);
    // A wrong click shakes the whole frame briefly.
    let shakeX = 0;
    let shakeY = 0;
    if (now < world.shakeUntil) {
      const k = (world.shakeUntil - now) / 250;
      shakeX = Math.sin(now / 24) * 5 * k;
      shakeY = Math.cos(now / 31) * 3 * k;
    }
    ctx.save();
    ctx.translate(shakeX, shakeY);
    ctx.drawImage(panels.left, lay.left.x, lay.left.y, lay.drawWidth, lay.drawHeight);
    ctx.drawImage(panels.right, lay.right.x, lay.right.y, lay.drawWidth, lay.drawHeight);
    // Panel frames and A / B labels.
    ctx.strokeStyle = '#3a2c1e';
    ctx.lineWidth = 3;
    ctx.strokeRect(lay.left.x, lay.left.y, lay.drawWidth, lay.drawHeight);
    ctx.strokeRect(lay.right.x, lay.right.y, lay.drawWidth, lay.drawHeight);
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#fff';
    ctx.fillText('A', lay.left.x + 10, lay.left.y + 8);
    ctx.fillText('B', lay.right.x + 10, lay.right.y + 8);
    // Markers, in scene coordinates, scaled onto each panel.
    const diffs = world.differences;
    for (const [panel, origin] of [[0, lay.left], [1, lay.right]]) {
      ctx.save();
      ctx.translate(origin.x, origin.y);
      ctx.scale(lay.scale, lay.scale);
      for (const i of world.found) {
        const d = diffs[i];
        const spot = panel === 0 ? { x: d.x, y: d.y } : (d.alt || { x: d.x, y: d.y });
        drawMarker(spot.x, spot.y, CONFIG.ringColor, false);
        drawCheck(spot.x, spot.y);
      }
      if (world.hintRing) {
        const d = diffs[world.hintRing.index];
        const spot = panel === 0 ? { x: d.x, y: d.y } : (d.alt || { x: d.x, y: d.y });
        // Fixed radius on purpose: a pulsing ring would make the
        // screenshot scenes differ from run to run.
        drawMarker(spot.x, spot.y, CONFIG.hintColor, false);
      }
      if (world.flash) {
        const f = world.flash;
        ctx.strokeStyle = CONFIG.ringColor;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(f.x - 10, f.y - 10);
        ctx.lineTo(f.x + 10, f.y + 10);
        ctx.moveTo(f.x + 10, f.y - 10);
        ctx.lineTo(f.x - 10, f.y + 10);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function syncHud(now) {
    const scene = world.scene;
    if (hud.scene) hud.scene.textContent = `${world.sceneIndex + 1} / 3 · ${scene.name}`;
    if (hud.timer) {
      hud.timer.textContent = formatTime(world.timeLeftSeconds);
      hud.timer.classList.toggle('low', world.screen === 'play' && world.timeLeftSeconds <= 30);
    }
    if (hud.found) hud.found.textContent = `Found ${world.foundCount} / ${scene.differences}`;
    if (hud.score) hud.score.textContent = `Score ${world.score}`;
    const message = now < world.messageUntil ? world.message : '';
    if (hud.message) hud.message.textContent = message;
    if (hud.hint) {
      hud.hint.textContent = `Hint (${world.hintsLeft})`;
      hud.hint.disabled = world.screen !== 'play' || world.hintsLeft <= 0;
    }
    if (hud.restart) hud.restart.disabled = world.screen === 'title';
    if (hud.status) {
      hud.status.textContent =
        world.screen === 'play'
          ? `${scene.name}. ${world.foundCount} of ${scene.differences} differences found. ${world.timeLeftSeconds} seconds left. Score ${world.score}.`
          : message;
    }
  }

  return {
    draw(now) {
      // CSS size drives the layout; the backing store is scaled by the
      // device pixel ratio so the picture stays crisp on hidpi screens.
      const w = canvas.clientWidth || 1280;
      const h = canvas.clientHeight || 480;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (w !== lastCanvasW || h !== lastCanvasH) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        lastCanvasW = w;
        lastCanvasH = h;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#241a12';
      ctx.fillRect(0, 0, w, h);
      drawPanels(now, w, h);
      if (world.screen === 'title') {
        drawOverlay(
          w,
          h,
          'The Curious Cat Café',
          [
            'Spot every difference between picture A and picture B.',
            'Click a difference to circle it. Wrong clicks cost 5 seconds.',
            'Three scenes: the café, the garden tea party, the night market.',
          ],
          'Press Enter to start · H hint · R restart · M mute · 1/2/3 pick a scene',
        );
      } else if (world.screen === 'cleared') {
        drawOverlay(
          w,
          h,
          'Scene clear!',
          [
            `${world.scene.name} — all ${world.scene.differences} differences found.`,
            `Time bonus +${world.timeBonus} · Score ${world.score}`,
          ],
          world.sceneIndex + 1 < 3 ? 'Press Enter for the next scene' : 'Press Enter for the final score',
        );
      } else if (world.screen === 'timeup') {
        drawOverlay(
          w,
          h,
          "Time's up!",
          [
            `${world.scene.name} — you found ${world.foundCount} of ${world.scene.differences}.`,
            `Score ${world.score}`,
          ],
          'Press R to retry the scene · Esc for the title',
        );
      } else if (world.screen === 'win') {
        drawOverlay(
          w,
          h,
          'You found them all!',
          [
            `All three scenes clear — ${world.totalFound} differences found.`,
            `Final score ${world.score} · Best streak x${world.bestStreak}`,
          ],
          'Press Enter to play again · Esc for the title',
        );
      }
      syncHud(now);
    },
    // Exposed for the self-test: how much of the canvas is actually
    // painted (a blank canvas would fail it).
    paintedPixelRatio() {
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let painted = 0;
      for (let i = 3; i < data.length; i += 400) {
        if (data[i] > 0) painted += 1;
      }
      return painted / Math.ceil(data.length / 400);
    },
  };
}
