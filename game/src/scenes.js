// scenes.js — the three original scenes, each drawn entirely in code on
// a canvas. A scene's draw(ctx, variant, rng, t) paints one panel:
// variant 0 is the left picture, variant 1 the right picture, and the
// differences are the small conditional branches inside each draw — the
// right picture is the same scene with a few things changed, never a
// pasted-on overlay.
//
// A difference entry is { x, y, r, label } in scene coordinates. A
// difference that moves an object (butterfly, cat) also carries
// alt: { x, y } — the object's position in the right picture — and the
// click test accepts either spot.
import { CONFIG } from './config.js';
import { makeRng } from './random.js';

// ---- small drawing helpers ------------------------------------------------

function circle(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function rr(ctx, x, y, w, h, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function poly(ctx, points, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fill();
}

function line(ctx, x1, y1, x2, y2, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function star(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const a = (-Math.PI / 2) + (i * 2 * Math.PI) / 5;
    const a2 = a + Math.PI / 5;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    ctx.lineTo(x + Math.cos(a2) * (r * 0.45), y + Math.sin(a2) * (r * 0.45));
  }
  ctx.closePath();
  ctx.fill();
}

// A sitting cat, drawn from circles and curves. tailUp flips the tail
// between pointing up (left picture) and drooping down (right picture).
function drawCat(ctx, x, y, scale, tailUp, coat, belly) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // Tail.
  ctx.strokeStyle = coat;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (tailUp) {
    ctx.moveTo(-26, 8);
    ctx.quadraticCurveTo(-52, 2, -48, -30);
  } else {
    ctx.moveTo(-26, 8);
    ctx.quadraticCurveTo(-50, 14, -44, 34);
  }
  ctx.stroke();
  // Body and head.
  ellipse(ctx, 0, 0, 34, 28, coat);
  ellipse(ctx, 0, 10, 24, 16, belly);
  circle(ctx, 24, -26, 20, coat);
  // Ears.
  poly(ctx, [[10, -38], [16, -58], [26, -40]], coat);
  poly(ctx, [[28, -40], [36, -58], [42, -38]], coat);
  poly(ctx, [[14, -40], [17, -52], [23, -41]], '#f2a0a8');
  poly(ctx, [[31, -41], [35, -52], [39, -40]], '#f2a0a8');
  // Face: closed happy eyes, nose, whiskers.
  ctx.strokeStyle = '#2d2118';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(16, -28, 4, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(32, -28, 4, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  poly(ctx, [[22, -20], [26, -20], [24, -16]], '#d96a7b');
  line(ctx, 8, -18, -6, -22, '#2d2118', 1.5);
  line(ctx, 8, -15, -6, -14, '#2d2118', 1.5);
  line(ctx, 40, -18, 54, -22, '#2d2118', 1.5);
  line(ctx, 40, -15, 54, -14, '#2d2118', 1.5);
  ctx.restore();
}

// A paper lantern: round body, ribs, tassel.
function drawLantern(ctx, x, y, r, body, glow) {
  if (glow) {
    const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 1.7);
    g.addColorStop(0, 'rgba(255, 210, 90, 0.35)');
    g.addColorStop(1, 'rgba(255, 210, 90, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
  circle(ctx, x, y, r, body);
  ctx.strokeStyle = 'rgba(90, 20, 20, 0.55)';
  ctx.lineWidth = 2;
  for (const dx of [-r * 0.55, 0, r * 0.55]) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.abs(dx) + 3, r, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  rr(ctx, x - 8, y - r - 6, 16, 7, 2, '#8e2f24');
  line(ctx, x, y + r, x, y + r + 14, '#f2c230', 3);
  circle(ctx, x, y + r + 18, 4, '#f2c230');
}

// A butterfly with two wing pairs, flapping gently with time t.
function drawButterfly(ctx, x, y, flap, wing, body) {
  const open = 0.55 + 0.45 * Math.sin(flap);
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.ellipse(-7, -6, 11 * open + 3, 9, -0.5, 0, Math.PI * 2);
  ctx.ellipse(-7, 7, 8 * open + 2, 6, 0.5, 0, Math.PI * 2);
  ctx.ellipse(7, -6, 11 * open + 3, 9, 0.5, 0, Math.PI * 2);
  ctx.ellipse(7, 7, 8 * open + 2, 6, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ellipse(ctx, 0, 0, 2.5, 8, body);
  ctx.restore();
}

// ---- Scene 1: Morning at the Cat Café (7 differences) --------------------

const CAFE_DIFFS = [
  { x: 545, y: 232, r: 26, label: "the cat's tail" },
  { x: 120, y: 70, r: 24, label: 'the clock hands' },
  { x: 300, y: 150, r: 22, label: 'the jam jar' },
  { x: 480, y: 60, r: 24, label: 'the hanging plant' },
  { x: 205, y: 300, r: 22, label: 'the coffee cup' },
  { x: 90, y: 120, r: 24, label: 'the window cloud' },
  { x: 300, y: 372, r: 24, label: 'the rug stripe' },
];

function drawCafe(ctx, variant, rng) {
  const W = CONFIG.sceneWidth;
  const H = CONFIG.sceneHeight;
  // Wall and floor.
  ctx.fillStyle = '#f7e3c2';
  ctx.fillRect(0, 0, W, 280);
  ctx.fillStyle = '#c98f5f';
  ctx.fillRect(0, 280, W, 8);
  ctx.fillStyle = '#8a5a34';
  ctx.fillRect(0, 288, W, H - 288);
  // Wallpaper dots (seeded).
  ctx.fillStyle = 'rgba(201, 143, 95, 0.35)';
  for (let i = 0; i < 40; i += 1) {
    circle(ctx, rng.range(10, W - 10), rng.range(10, 260), 3, 'rgba(201, 143, 95, 0.35)');
  }
  // Window with sky, sun and clouds.
  rr(ctx, 40, 40, 180, 150, 10, '#7ec8e3');
  ctx.fillStyle = '#fff3c4';
  ctx.fillRect(48, 48, 164, 134);
  ctx.fillStyle = '#7ec8e3';
  ctx.fillRect(48, 48, 164, 134);
  circle(ctx, 180, 80, 22, '#ffd23f');
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    line(ctx, 180, 80, 180 + Math.cos(a) * 32, 80 + Math.sin(a) * 32, '#ffd23f', 3);
  }
  // Clouds: the small one vanishes in the right picture.
  ellipse(ctx, 90, 120, 30, 12, '#ffffff');
  ellipse(ctx, 105, 112, 22, 11, '#ffffff');
  if (variant === 0) {
    ellipse(ctx, 165, 150, 26, 10, '#ffffff');
    ellipse(ctx, 178, 143, 18, 9, '#ffffff');
  }
  // Window frame.
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 6;
  ctx.strokeRect(40, 40, 180, 150);
  line(ctx, 130, 40, 130, 190, '#5a3a22', 5);
  line(ctx, 40, 115, 220, 115, '#5a3a22', 5);
  // Wall clock: 3 o'clock on the left, half past 3 on the right.
  circle(ctx, 330, 70, 34, '#fff8e7');
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(330, 70, 34, 0, Math.PI * 2);
  ctx.stroke();
  circle(ctx, 330, 70, 3, '#2d2118');
  line(ctx, 330, 70, 330 + 18, 70, '#2d2118', 3); // hour hand -> 3
  if (variant === 0) line(ctx, 330, 70, 330, 70 - 24, '#2d2118', 2); // minute -> 12
  else line(ctx, 330, 70, 330, 70 + 24, '#2d2118', 2); // minute -> 6
  // Shelf with jam jars; the middle jar is strawberry red on the left,
  // gooseberry green on the right.
  rr(ctx, 250, 132, 170, 10, 4, '#5a3a22');
  const jarColors = ['#d96a7b', variant === 0 ? '#c0392b' : '#7a9e3f', '#f2a541'];
  for (let i = 0; i < 3; i += 1) {
    const jx = 268 + i * 52;
    rr(ctx, jx, 96, 36, 36, 6, jarColors[i]);
    rr(ctx, jx + 4, 88, 28, 10, 3, '#8e6a3f');
    circle(ctx, jx + 18, 114, 7, 'rgba(255,255,255,0.5)');
  }
  // Hanging plant: three leaves on the left, two on the right.
  line(ctx, 480, 20, 480, 44, '#5a3a22', 3);
  circle(ctx, 480, 52, 16, '#b5651d');
  ellipse(ctx, 468, 44, 10, 16, '#3d8b4f');
  ellipse(ctx, 492, 44, 10, 16, '#3d8b4f');
  if (variant === 0) ellipse(ctx, 480, 34, 9, 15, '#4da85f');
  // Counter.
  rr(ctx, 30, 300, 540, 20, 6, '#6b4423');
  rr(ctx, 30, 320, 540, 60, 4, '#8a5a34');
  // The cat sits on the counter; its tail points up on the left picture.
  drawCat(ctx, 520, 272, 1, variant === 0, '#e8a54b', '#fdf0d5');
  // Coffee cup: cream on the left, teal on the right, steam curls.
  rr(ctx, 188, 276, 34, 26, 5, variant === 0 ? '#fdf0d5' : '#3fa7a0');
  ctx.strokeStyle = variant === 0 ? '#fdf0d5' : '#3fa7a0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(224, 288, 8, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120, 120, 120, 0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(198, 272);
  ctx.quadraticCurveTo(194, 262, 198, 254);
  ctx.moveTo(210, 272);
  ctx.quadraticCurveTo(206, 262, 210, 254);
  ctx.stroke();
  // Rug: the middle stripe is crimson on the left, navy on the right.
  rr(ctx, 180, 352, 240, 36, 8, '#a34a3a');
  rr(ctx, 190, 360, 220, 8, 4, variant === 0 ? '#e5484d' : '#2f4d8f');
  rr(ctx, 190, 372, 220, 8, 4, '#f2c230');
}

// ---- Scene 2: Garden Tea Party (8 differences) ---------------------------

const GARDEN_DIFFS = [
  { x: 470, y: 62, r: 26, label: "the sun's sunglasses" },
  { x: 170, y: 250, r: 26, label: 'the butterfly', alt: { x: 340, y: 275 } },
  { x: 300, y: 45, r: 24, label: 'the bunting flag' },
  { x: 345, y: 262, r: 22, label: 'the teapot steam' },
  { x: 480, y: 320, r: 24, label: 'the basket apples' },
  { x: 230, y: 330, r: 22, label: 'the pink flower' },
  { x: 110, y: 120, r: 24, label: 'the bird on the tree' },
  { x: 300, y: 352, r: 24, label: 'the blanket stripe' },
];

function drawGarden(ctx, variant, rng, t) {
  const W = CONFIG.sceneWidth;
  const H = CONFIG.sceneHeight;
  // Sky and grass.
  const sky = ctx.createLinearGradient(0, 0, 0, 240);
  sky.addColorStop(0, '#8fd0f0');
  sky.addColorStop(1, '#dff3e3');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, 240);
  ctx.fillStyle = '#7cc46a';
  ctx.fillRect(0, 240, W, H - 240);
  ctx.fillStyle = '#6ab45c';
  for (let i = 0; i < 26; i += 1) {
    line(ctx, rng.range(0, W), 250, rng.range(0, W), 396, '#6ab45c', 2);
  }
  // Sun: sunglasses on the left picture, bare on the right.
  circle(ctx, 470, 62, 34, '#ffd23f');
  circle(ctx, 458, 56, 5, '#2d2118');
  circle(ctx, 482, 56, 5, '#2d2118');
  ctx.strokeStyle = '#2d2118';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(470, 72, 10, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  if (variant === 0) {
    rr(ctx, 446, 48, 22, 14, 6, '#2d2118');
    rr(ctx, 472, 48, 22, 14, 6, '#2d2118');
    line(ctx, 468, 54, 472, 54, '#2d2118', 3);
  }
  // Tree on the left.
  rr(ctx, 88, 150, 22, 100, 6, '#7a4a21');
  circle(ctx, 100, 120, 52, '#4da85f');
  circle(ctx, 62, 145, 34, '#3d8b4f');
  circle(ctx, 140, 145, 34, '#5cbf6e');
  // A little bird perches on the branch on the left picture only.
  if (variant === 0) {
    ellipse(ctx, 110, 118, 12, 8, '#5b8dd9');
    circle(ctx, 120, 112, 6, '#5b8dd9');
    poly(ctx, [[125, 112], [132, 114], [125, 116]], '#f2a541');
  }
  // Bunting across the top: the middle flag is coral on the left, teal
  // on the right.
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 18);
  ctx.quadraticCurveTo(300, 70, 580, 18);
  ctx.stroke();
  const flagColors = ['#e5484d', '#f2a541', variant === 0 ? '#e76f51' : '#2a9d8f', '#5b8dd9', '#9b5de5'];
  for (let i = 0; i < 5; i += 1) {
    const fx = 90 + i * 105;
    const fy = 28 + Math.sin((fx / 580) * Math.PI) * 22;
    poly(ctx, [[fx - 14, fy], [fx + 14, fy], [fx, fy + 26]], flagColors[i]);
  }
  // Picnic blanket.
  rr(ctx, 170, 300, 280, 76, 10, '#fdf0d5');
  for (let i = 0; i < 4; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#e76f51' : '#fdf0d5';
    ctx.fillRect(170 + i * 70, 300, 70, 76);
  }
  // The blanket's middle stripe is gold on the left, sky blue on the right.
  ctx.fillStyle = variant === 0 ? '#f2c230' : '#7ec8e3';
  ctx.fillRect(170, 344, 280, 10);
  // Teapot on the blanket; steam curls only on the left picture.
  ellipse(ctx, 340, 300, 34, 22, '#7fb3d5');
  circle(ctx, 340, 272, 14, '#7fb3d5');
  rr(ctx, 334, 252, 12, 10, 3, '#5b8dd9');
  line(ctx, 306, 292, 288, 272, '#5b8dd9', 5);
  if (variant === 0) {
    ctx.strokeStyle = 'rgba(150, 150, 150, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(338, 248);
    ctx.quadraticCurveTo(332, 236, 338, 226);
    ctx.moveTo(348, 248);
    ctx.quadraticCurveTo(342, 236, 348, 226);
    ctx.stroke();
  }
  // Cup beside the teapot.
  rr(ctx, 268, 292, 26, 18, 4, '#fff');
  ctx.strokeStyle = '#5b8dd9';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(296, 300, 6, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  // Basket with apples: three on the left, two on the right.
  rr(ctx, 452, 318, 62, 34, 6, '#b5651d');
  for (let i = 0; i < 3; i += 1) line(ctx, 456 + i * 20, 320, 456 + i * 20, 350, '#8a4a12', 2);
  circle(ctx, 470, 312, 9, '#e5484d');
  circle(ctx, 492, 312, 9, '#e5484d');
  if (variant === 0) circle(ctx, 481, 302, 9, '#e5484d');
  // Flowers: the one at (230, 330) is pink on the left, yellow on the right.
  const flowers = [
    [140, 330, '#e76f51'], [230, 330, variant === 0 ? '#f27bb1' : '#ffd23f'],
    [420, 350, '#9b5de5'], [520, 350, '#f27bb1'], [90, 360, '#ffd23f'],
  ];
  for (const [fx, fy, fc] of flowers) {
    for (let p = 0; p < 5; p += 1) {
      const a = (p / 5) * Math.PI * 2;
      circle(ctx, fx + Math.cos(a) * 8, fy + Math.sin(a) * 8, 5, fc);
    }
    circle(ctx, fx, fy, 5, '#fff3c4');
  }
  // Butterfly: on the pink flower on the left, on the teapot on the right.
  if (variant === 0) drawButterfly(ctx, 170, 250, t, '#9b5de5', '#2d2118');
  else drawButterfly(ctx, 340, 275, t, '#9b5de5', '#2d2118');
}

// ---- Scene 3: Lantern Night Market (9 differences) ------------------------

const MARKET_DIFFS = [
  { x: 500, y: 70, r: 26, label: "the moon's phase" },
  { x: 150, y: 120, r: 24, label: 'the red lantern' },
  { x: 200, y: 300, r: 26, label: 'the market cat', alt: { x: 420, y: 180 } },
  { x: 300, y: 140, r: 24, label: 'the shop sign' },
  { x: 90, y: 50, r: 20, label: 'the little star' },
  { x: 400, y: 200, r: 24, label: 'the awning stripes' },
  { x: 250, y: 90, r: 20, label: 'the string light' },
  { x: 300, y: 372, r: 22, label: 'the cobblestone' },
  { x: 520, y: 240, r: 24, label: "the vendor's hat" },
];

function drawMarket(ctx, variant, rng, t) {
  const W = CONFIG.sceneWidth;
  const H = CONFIG.sceneHeight;
  // Night sky and cobbled street.
  const sky = ctx.createLinearGradient(0, 0, 0, 260);
  sky.addColorStop(0, '#141b3d');
  sky.addColorStop(1, '#2c3a6e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, 260);
  ctx.fillStyle = '#5d5a6e';
  ctx.fillRect(0, 260, W, H - 260);
  // Cobbles (seeded).
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < 60; i += 1) {
    ellipse(ctx, rng.range(10, W - 10), rng.range(270, 392), rng.range(8, 16), rng.range(5, 8), 'rgba(255,255,255,0.10)');
  }
  // One cobble near the bottom is a heart on the left, plain on the right.
  if (variant === 0) {
    ctx.fillStyle = '#e76f51';
    circle(ctx, 292, 368, 7, '#e76f51');
    circle(ctx, 308, 368, 7, '#e76f51');
    poly(ctx, [[285, 372], [315, 372], [300, 386]], '#e76f51');
  }
  // Stars: the little one at top left shines only on the left picture.
  const stars = [[60, 40], [200, 30], [330, 46], [440, 30], [560, 44], [150, 70], [380, 80]];
  for (const [sx, sy] of stars) star(ctx, sx, sy, 5, '#fff8d6');
  if (variant === 0) star(ctx, 90, 50, 6, '#fff8d6');
  // Moon: full on the left, crescent on the right.
  circle(ctx, 500, 70, 30, '#fdf6d8');
  if (variant === 1) circle(ctx, 512, 64, 26, '#2c3a6e');
  circle(ctx, 492, 62, 4, 'rgba(180,170,140,0.5)');
  circle(ctx, 506, 78, 5, 'rgba(180,170,140,0.5)');
  // String lights across the top; one bulb is dark on the right picture.
  ctx.strokeStyle = '#0d0d0d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 60);
  ctx.quadraticCurveTo(300, 110, 580, 60);
  ctx.stroke();
  for (let i = 0; i < 9; i += 1) {
    const bx = 60 + i * 60;
    const by = 66 + Math.sin((bx / 580) * Math.PI) * 26;
    const lit = !(variant === 1 && i === 3);
    circle(ctx, bx, by + 8, 6, lit ? '#ffd23f' : '#3a3a4a');
    if (lit) circle(ctx, bx, by + 8, 11, 'rgba(255, 210, 63, 0.25)');
  }
  // Stall on the left with an awning; the awning stripes swap colour.
  rr(ctx, 60, 170, 180, 120, 6, '#6b4423');
  for (let i = 0; i < 6; i += 1) {
    ctx.fillStyle = i % 2 === 0
      ? (variant === 0 ? '#e5484d' : '#2f9e44')
      : '#fdf0d5';
    ctx.fillRect(60 + i * 30, 150, 30, 22);
  }
  // Jars on the stall counter.
  for (let i = 0; i < 3; i += 1) {
    rr(ctx, 78 + i * 52, 240, 30, 30, 5, ['#d96a7b', '#f2a541', '#7fb3d5'][i]);
  }
  // Shop sign: TEA on the left, CAKE on the right.
  rr(ctx, 250, 118, 100, 44, 8, '#fdf0d5');
  ctx.strokeStyle = '#8e2f24';
  ctx.lineWidth = 3;
  ctx.strokeRect(250, 118, 100, 44);
  ctx.fillStyle = '#8e2f24';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(variant === 0 ? 'TEA' : 'CAKE', 300, 141);
  // Stall on the right.
  rr(ctx, 380, 170, 180, 120, 6, '#4a3b63');
  for (let i = 0; i < 6; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#f2c230' : '#4a3b63';
    ctx.fillRect(380 + i * 30, 150, 30, 22);
  }
  drawLantern(ctx, 150, 120, 26, variant === 0 ? '#e5484d' : '#f2a541', true);
  drawLantern(ctx, 450, 120, 22, '#e5484d', true);
  // The vendor behind the right stall; his hat is straw on the left,
  // crimson on the right.
  circle(ctx, 520, 215, 18, '#f2c89b');
  ellipse(ctx, 520, 196, 26, 8, variant === 0 ? '#f2c230' : '#c0392b');
  circle(ctx, 520, 192, 12, variant === 0 ? '#f2c230' : '#c0392b');
  rr(ctx, 496, 236, 48, 54, 8, '#3fa7a0');
  // The market cat: hiding behind the left stall on the left picture,
  // perched on the right stall's roof on the right picture.
  if (variant === 0) drawCat(ctx, 200, 300, 0.8, true, '#3a3a4a', '#cfcfdd');
  else drawCat(ctx, 420, 180, 0.8, false, '#3a3a4a', '#cfcfdd');
  // A gentle sway for the lanterns, driven by time t.
  void t;
}

// ---- Scene table ----------------------------------------------------------

const SCENE_DEFS = [
  { draw: drawCafe, diffs: CAFE_DIFFS },
  { draw: drawGarden, diffs: GARDEN_DIFFS },
  { draw: drawMarket, diffs: MARKET_DIFFS },
];

export function getDifferences(sceneIndex) {
  return SCENE_DEFS[sceneIndex].diffs;
}

export function drawScene(ctx, sceneIndex, variant, rng, t) {
  SCENE_DEFS[sceneIndex].draw(ctx, variant, rng, t);
}

// Pre-render one panel into an offscreen canvas, once, so the frame loop
// only blits. The rng is seeded per scene + variant, so both pictures are
// stable for a given seed.
export function renderPanel(sceneIndex, variant, seed, t = 0) {
  const canvas = document.createElement('canvas');
  canvas.width = CONFIG.sceneWidth;
  canvas.height = CONFIG.sceneHeight;
  const ctx = canvas.getContext('2d');
  const rng = makeRng((seed ^ (sceneIndex * 7919) ^ (variant * 104729)) >>> 0);
  SCENE_DEFS[sceneIndex].draw(ctx, variant, rng, t);
  return canvas;
}
