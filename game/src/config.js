// config.js — every number the game plays by, in one place.
// Panel space is a fixed 600 x 400 logical scene; the renderer scales it to
// whatever the window is. All difference coordinates live in scene space.
export const PANEL = { width: 600, height: 400 };
export const HEADER_HEIGHT = 56;
export const PANEL_GAP = 16;
export const SIDE_MARGIN = 16;
export const BOTTOM_MARGIN = 14;

export const WRONG_CLICK_TIME_PENALTY = 5; // seconds lost on a wrong click
export const HINTS_PER_SCENE = 3;
export const HINT_COST = 25; // points
export const HINT_SECONDS = 3; // how long the hint ring pulses
export const FIND_POINTS = 100;
export const STREAK_BONUS = 10; // per find in a row without a miss
export const TIME_BONUS_PER_SECOND = 2; // left on the clock when a scene clears

// How close a click must land to a difference centre to count (scene px),
// on top of the difference's own radius.
export const CLICK_TOLERANCE = 16;

// Marker ring drawn around a found difference (scene px).
export const MARKER_RING = 4;
export const MARKER_COLOR = '#ff4757';
export const HINT_COLOR = '#ffd32a';

export const STEP = 1 / 60;
