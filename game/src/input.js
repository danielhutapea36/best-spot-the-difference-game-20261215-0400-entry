// input.js — mouse and keyboard. A click on a panel is translated to
// scene coordinates and handed to the world; keys are H hint, M mute,
// R restart, Enter to start or move on, 1/2/3 to pick a scene from the
// title screen, Esc back to the title.
//
// Clicks are positioned from the canvas bounding box, so they stay right
// whatever the window size or device pixel ratio is.
import { locate } from './render.js';
import { audio } from './audio.js';

export function attachInput({ world, canvas, renderer, onAdvance }) {
  const now = () => performance.now();

  function handleClick(clientX, clientY) {
    if (world.screen !== 'play') return;
    const rect = canvas.getBoundingClientRect();
    const hit = locate(
      rect.width,
      rect.height,
      clientX - rect.left,
      clientY - rect.top,
    );
    if (!hit) return;
    audio.unlock();
    const result = world.clickAt(hit.x, hit.y, now());
    if (result === 'find') audio.find(world.streak);
    else if (result === 'miss') audio.miss();
  }

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    handleClick(event.clientX, event.clientY);
  });

  function handleKey(event) {
    const key = event.key.toLowerCase();
    const t = now();
    if (key === 'enter') {
      audio.unlock();
      if (world.screen === 'title') world.startGame(t);
      else if (world.screen === 'cleared') world.advance(t);
      else if (world.screen === 'win') world.startGame(t);
      else if (world.screen === 'timeup') world.restartScene(t);
      if (onAdvance) onAdvance();
    } else if (key === 'h') {
      if (world.useHint(t) !== null) audio.hint();
    } else if (key === 'm') {
      const muted = audio.toggleMute();
      const btn = document.getElementById('btn-mute');
      if (btn) btn.textContent = muted ? 'Sound: off' : 'Sound: on';
    } else if (key === 'r') {
      if (world.screen === 'play' || world.screen === 'timeup') world.restartScene(t);
    } else if (key === 'escape') {
      if (world.screen !== 'title') world.toTitle(t);
    } else if (['1', '2', '3'].includes(key) && world.screen === 'title') {
      world.startGame(t);
      world.startScene(Number(key) - 1, t);
    }
  }
  window.addEventListener('keydown', handleKey);

  // The HUD buttons do the same things as the keys.
  const hintBtn = document.getElementById('btn-hint');
  if (hintBtn) {
    hintBtn.addEventListener('click', () => {
      audio.unlock();
      if (world.useHint(now()) !== null) audio.hint();
    });
  }
  const restartBtn = document.getElementById('btn-restart');
  if (restartBtn) {
    restartBtn.addEventListener('click', () => {
      if (world.screen === 'play' || world.screen === 'timeup') world.restartScene(now());
    });
  }
  const muteBtn = document.getElementById('btn-mute');
  if (muteBtn) {
    muteBtn.addEventListener('click', () => {
      const muted = audio.toggleMute();
      muteBtn.textContent = muted ? 'Sound: off' : 'Sound: on';
    });
  }

  return { handleClick, handleKey };
}
