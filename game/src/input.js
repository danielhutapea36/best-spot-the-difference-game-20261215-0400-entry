// input.js — mouse and keyboard. A click on a panel is translated to scene
// coordinates and handed to the world; keys are H hint, M mute, R restart,
// P pause is not needed (the timer is the pressure), Enter to start or move
// on, 1/2/3 to pick a scene from the title screen.
import { locate } from './render.js';
import { SCREEN_DONE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, advance, clickAt, startGame, startScene, toTitle, useHint } from './world.js';
import { isMuted, playClick, setMuted, unlockAudio } from './audio.js';

export function bindInput(canvas, world, getNow) {
  canvas.addEventListener('pointerdown', (event) => {
    unlockAudio();
    const rect = canvas.getBoundingClientRect();
    const hit = locate(rect.width, rect.height, event.clientX - rect.left, event.clientY - rect.top);
    if (!hit) return;
    const now = getNow();
    clickAt(world, hit.panel, hit.x, hit.y, now);
  });

  window.addEventListener('keydown', (event) => {
    const now = getNow();
    const key = event.key.toLowerCase();
    if (key === 'm') {
      setMuted(!isMuted());
      const muteBtn = document.getElementById('btn-mute');
      if (muteBtn) muteBtn.textContent = isMuted() ? 'Sound: off' : 'Sound: on';
      return;
    }
    if (world.screen === SCREEN_TITLE) {
      if (key === 'enter' || key === ' ') {
        event.preventDefault();
        unlockAudio();
        playClick();
        startGame(world, now);
      } else if (key === '1' || key === '2' || key === '3') {
        unlockAudio();
        startGame(world, now);
        // Jump straight to the picked scene (1-based key).
        startScene(world, Number.parseInt(key, 10) - 1, now);
      }
      return;
    }
    if (world.screen === SCREEN_PLAY) {
      if (key === 'h') useHint(world, now);
      else if (key === 'r') startScene(world, world.sceneIndex, now);
      else if (key === 'escape') toTitle(world);
      return;
    }
    if (world.screen === SCREEN_WIN || world.screen === SCREEN_OVER || world.screen === SCREEN_DONE) {
      if (key === 'enter' || key === ' ') {
        event.preventDefault();
        unlockAudio();
        playClick();
        if (world.screen === SCREEN_WIN) advance(world, now);
        else if (world.screen === SCREEN_OVER) startScene(world, world.sceneIndex, now);
        else startGame(world, now);
      } else if (key === 'r') {
        if (world.screen === SCREEN_OVER) startScene(world, world.sceneIndex, now);
        else startGame(world, now);
      } else if (key === 'escape') toTitle(world);
    }
  });

  const hintBtn = document.getElementById('btn-hint');
  if (hintBtn) {
    hintBtn.addEventListener('click', () => {
      unlockAudio();
      useHint(world, getNow());
    });
  }
  const muteBtn = document.getElementById('btn-mute');
  if (muteBtn) {
    muteBtn.addEventListener('click', () => {
      unlockAudio();
      setMuted(!isMuted());
      muteBtn.textContent = isMuted() ? 'Sound: off' : 'Sound: on';
    });
  }
  const restartBtn = document.getElementById('btn-restart');
  if (restartBtn) {
    restartBtn.addEventListener('click', () => {
      unlockAudio();
      playClick();
      if (world.screen === SCREEN_PLAY) startScene(world, world.sceneIndex, getNow());
      else startGame(world, getNow());
    });
  }
}
