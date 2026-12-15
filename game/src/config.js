// config.js — every number the game plays by, in one place.
//
// The Curious Cat Café: three scenes, each a pair of near-identical
// pictures. Find every difference before the clock runs out.
export const CONFIG = Object.freeze({
  // Scene picture size, in scene coordinates. Both panels draw the same
  // 600 x 400 world, scaled to fit the window.
  sceneWidth: 600,
  sceneHeight: 400,

  // How long each scene gives you, in seconds.
  sceneTime: [180, 150, 150],

  // Scoring.
  pointsPerFind: 100,
  pointsPerStreakStep: 10,
  hintCost: 25,
  hintsPerScene: 3,
  wrongClickPenaltySeconds: 5,
  timeBonusPerSecond: 2,

  // How long a hint ring stays visible, in milliseconds.
  hintRingMs: 3000,

  // A click counts as a find when it lands within this many scene pixels
  // of a difference centre (on either panel).
  findRadius: 26,

  // Layout of the two panels on the canvas.
  pageMargin: 16,
  panelGap: 16,
  headerHeight: 56,

  // Colours for markers and feedback.
  ringColor: '#e5484d',
  ringFoundColor: '#2f9e44',
  hintColor: '#f2c230',
  flashColor: 'rgba(229, 72, 77, 0.35)',

  // Scene names, shown in the header.
  sceneNames: [
    'Morning at the Cat Café',
    'Garden Tea Party',
    'Lantern Night Market',
  ],
});

// The three scenes, in play order: how many differences each hides and
// how the header names them. scenes.js holds the pictures themselves.
export const SCENES = Object.freeze([
  { id: 'cafe', name: CONFIG.sceneNames[0], differences: 7, seconds: 180 },
  { id: 'garden', name: CONFIG.sceneNames[1], differences: 8, seconds: 150 },
  { id: 'market', name: CONFIG.sceneNames[2], differences: 9, seconds: 150 },
]);
