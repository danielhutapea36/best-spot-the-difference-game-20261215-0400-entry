// shots.js — deterministic screenshot scenes behind ?shot=<name>&seed=N.
// Each one plays the real rules forward from a fresh world (real clicks
// through clickAt, never a hand-drawn frame), then freezes the clock, so
// the frame is what a short game really looks like and the same seed
// always gives the same frame.
//
//   cover  — café, 3 of 7 found (two rings visible, several unfound)
//   garden — garden tea party, 5 of 8 found
//   market — night market, 2 of 9 found with a hint ring showing
//   win    — café, all 7 found, scene-clear overlay up
//
// The staged world is returned so main.js can hand it to the renderer;
// the caller freezes the clock by never calling world.update.
export function stageShot(world, name, seed) {
  const t = 1000; // a fixed clock: every shot is time-independent
  const clickAll = (indices) => {
    for (const i of indices) {
      const d = world.differences[i];
      world.clickAt(d.x, d.y, t);
    }
  };

  if (name === 'cover') {
    world.startGame(t);
    clickAll([0, 1, 4]); // tail, clock, coffee cup
  } else if (name === 'garden') {
    world.startGame(t);
    world.startScene(1, t);
    clickAll([0, 2, 4, 5, 7]); // sunglasses, bunting, apples, flower, blanket
  } else if (name === 'market') {
    world.startGame(t);
    world.startScene(2, t);
    clickAll([0, 3]); // moon, shop sign
    world.useHint(t); // a gold ring on one more, still unfound
  } else if (name === 'win') {
    world.startGame(t);
    for (let i = 0; i < world.differences.length; i += 1) {
      const d = world.differences[i];
      world.clickAt(d.x, d.y, t);
    }
  } else {
    return false;
  }
  world.frozen = true;
  return true;
}
