// scenes.js — the three original scenes, each drawn entirely in code on a
// canvas. A scene's draw(ctx, variant, rng, t) paints one panel; variant 0
// is the left picture, variant 1 the right picture, and the differences are
// the small conditional branches inside each draw. A difference that moves
// an object (butterfly, bird, cat) carries an `alt` position: where the
// object sits in the right picture.
//
// All coordinates are scene space (600 x 400, see config.js). Decoration
// that uses rng is re-seeded on every frame from the scene seed, so it never
// shimmers; only `t` (seconds) animates anything.
import { mulberry32 } from './random.js';

// ---- small drawing helpers -------------------------------------------------

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

function poly(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
}

function fill(ctx, color) {
  ctx.fillStyle = color;
  ctx.fill();
}

function stroke(ctx, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

// A sitting cat, facing left, drawn at (x, y) = centre of the body.
// tailUp: true curls the tail up beside the body, false lets it lie flat.
function drawCat(ctx, x, y, color, tailUp, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // Tail.
  ctx.beginPath();
  ctx.moveTo(20, 8);
  if (tailUp) {
    ctx.quadraticCurveTo(44, 4, 42, -26);
    ctx.quadraticCurveTo(41, -38, 32, -36);
  } else {
    ctx.quadraticCurveTo(46, 16, 52, 26);
    ctx.quadraticCurveTo(56, 32, 48, 34);
  }
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  stroke(ctx, color, 9);
  // Body.
  ellipse(ctx, 0, 0, 24, 30);
  fill(ctx, color);
  // Chest patch.
  ellipse(ctx, -8, 8, 13, 18);
  fill(ctx, '#fff7ec');
  // Head.
  circle(ctx, -6, -32, 19);
  fill(ctx, color);
  // Ears.
  poly(ctx, [[-20, -44], [-24, -62], [-10, -48]]);
  fill(ctx, color);
  poly(ctx, [[6, -46], [10, -63], [18, -44]]);
  fill(ctx, color);
  poly(ctx, [[-18, -46], [-20, -56], [-12, -47]]);
  fill(ctx, '#f3b8c6');
  poly(ctx, [[8, -47], [10, -57], [15, -46]]);
  fill(ctx, '#f3b8c6');
  // Stripes on the back.
  ctx.lineWidth = 3;
  stroke(ctx, 'rgba(0,0,0,0.18)', 3);
  ctx.beginPath();
  ctx.moveTo(-14, -22);
  ctx.lineTo(-4, -22);
  ctx.moveTo(-12, -12);
  ctx.lineTo(-2, -12);
  ctx.moveTo(-10, -2);
  ctx.lineTo(0, -2);
  ctx.stroke();
  // Face.
  circle(ctx, -13, -34, 2.4);
  fill(ctx, '#22201c');
  circle(ctx, 1, -34, 2.4);
  fill(ctx, '#22201c');
  poly(ctx, [[-8, -27], [-4, -27], [-6, -24]]);
  fill(ctx, '#e58a9b');
  // Whiskers.
  ctx.lineWidth = 1.2;
  stroke(ctx, 'rgba(60,45,30,0.55)', 1.2);
  ctx.beginPath();
  ctx.moveTo(-18, -28);
  ctx.lineTo(-32, -31);
  ctx.moveTo(-18, -25);
  ctx.lineTo(-32, -23);
  ctx.moveTo(4, -28);
  ctx.lineTo(16, -31);
  ctx.moveTo(4, -25);
  ctx.lineTo(16, -23);
  ctx.stroke();
  ctx.restore();
}

// A little teapot at (x, y) = centre of the body.
function drawTeapot(ctx, x, y, bodyColor, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // Spout.
  ctx.beginPath();
  ctx.moveTo(-26, -4);
  ctx.quadraticCurveTo(-44, -10, -46, -26);
  ctx.quadraticCurveTo(-38, -22, -30, -12);
  ctx.closePath();
  fill(ctx, bodyColor);
  // Handle.
  ctx.beginPath();
  ctx.arc(26, -2, 13, -Math.PI * 0.55, Math.PI * 0.55);
  ctx.lineWidth = 7;
  stroke(ctx, bodyColor, 7);
  // Body.
  ellipse(ctx, 0, 0, 32, 23);
  fill(ctx, bodyColor);
  ellipse(ctx, -6, -6, 22, 13);
  fill(ctx, 'rgba(255,255,255,0.25)');
  // Lid + knob.
  ellipse(ctx, 0, -20, 16, 6);
  fill(ctx, bodyColor);
  circle(ctx, 0, -26, 4.5);
  fill(ctx, '#d9a441');
  ctx.restore();
}

// Steam: `count` soft puffs rising above (x, y), bobbing with time t.
function drawSteam(ctx, x, y, count, t) {
  ctx.save();
  for (let i = 0; i < count; i += 1) {
    const bob = Math.sin(t * 1.6 + i * 1.9) * 3;
    const alpha = 0.5 - i * 0.1;
    circle(ctx, x - 8 + i * 9, y - i * 13 + bob, 7 - i * 1.2);
    ctx.fillStyle = `rgba(255,255,255,${Math.max(alpha, 0.12)})`;
    ctx.fill();
  }
  ctx.restore();
}

// ---- Scene 1: Morning at the Cat Café --------------------------------------
// 7 differences: cat tail, clock hands, wall picture, teapot steam,
// middle jam jar, book stack, blue cup.
function drawCafe(ctx, variant, rng, t) {
  const v = variant === 1;
  // Wall and floor.
  ctx.fillStyle = '#f6e7ce';
  ctx.fillRect(0, 0, 600, 320);
  ctx.fillStyle = '#c98f5f';
  ctx.fillRect(0, 320, 600, 80);
  ctx.strokeStyle = 'rgba(120,70,30,0.35)';
  ctx.lineWidth = 2;
  for (let x = 40; x < 600; x += 90) {
    ctx.beginPath();
    ctx.moveTo(x, 320);
    ctx.lineTo(x - 14, 400);
    ctx.stroke();
  }
  ctx.fillStyle = '#a9764a';
  ctx.fillRect(0, 312, 600, 8);
  // Rug.
  ellipse(ctx, 300, 372, 185, 20);
  fill(ctx, '#b65c4d');
  ellipse(ctx, 300, 372, 150, 14);
  fill(ctx, '#e8b4a0');
  ellipse(ctx, 300, 372, 105, 9);
  fill(ctx, '#b65c4d');

  // Window with sky, sun and clouds.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(30, 22, 226, 184);
  const sky = ctx.createLinearGradient(0, 30, 0, 198);
  sky.addColorStop(0, '#a8d8f0');
  sky.addColorStop(1, '#e8f6ff');
  ctx.fillStyle = sky;
  ctx.fillRect(40, 32, 206, 164);
  // Sun.
  circle(ctx, 200, 72, 26);
  fill(ctx, '#ffd23f');
  ctx.strokeStyle = '#f2b705';
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(200 + Math.cos(a) * 32, 72 + Math.sin(a) * 32);
    ctx.lineTo(200 + Math.cos(a) * 42, 72 + Math.sin(a) * 42);
    ctx.stroke();
  }
  // Clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ellipse(ctx, 95, 80, 34, 13);
  ellipse(ctx, 112, 72, 26, 12);
  ellipse(ctx, 150, 150, 30, 11);
  ellipse(ctx, 166, 143, 22, 10);
  // Window cross bars and sill.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(140, 32, 8, 164);
  ctx.fillRect(40, 108, 206, 8);
  ctx.fillStyle = '#e8dcc8';
  ctx.fillRect(24, 200, 238, 12);

  // Shelf with jam jars.
  ctx.fillStyle = '#8a5a34';
  ctx.fillRect(296, 62, 268, 10);
  const jarColors = ['#c0392b', v ? '#7fb069' : '#c0392b', '#e67e22'];
  for (let i = 0; i < 3; i += 1) {
    const jx = 322 + i * 82;
    rr(ctx, jx, 18, 46, 44, 8);
    fill(ctx, jarColors[i]);
    rr(ctx, jx + 4, 26, 38, 26, 6);
    fill(ctx, 'rgba(255,255,255,0.28)');
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(jx + 2, 12, 42, 9);
    circle(ctx, jx + 23, 40, 5);
    fill(ctx, 'rgba(255,255,255,0.5)');
  }
  // Hanging plant, top right.
  ctx.strokeStyle = '#6d8f4e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(548, 0);
  ctx.lineTo(548, 26);
  ctx.stroke();
  ctx.fillStyle = '#b65c4d';
  poly(ctx, [[530, 26], [566, 26], [560, 44], [536, 44]]);
  ctx.fill();
  for (let i = 0; i < 4; i += 1) {
    const px = 536 + i * 7;
    ctx.beginPath();
    ctx.moveTo(548, 44);
    ctx.quadraticCurveTo(px - 8, 62 + i * 4, px - 14, 76 + i * 5);
    ctx.lineWidth = 2;
    stroke(ctx, '#6d8f4e', 2);
    ellipse(ctx, px - 14, 76 + i * 5, 7, 4);
    fill(ctx, '#7fae5a');
  }

  // Framed picture: a cat portrait, or a fish in the right picture.
  ctx.fillStyle = '#7a4a26';
  ctx.fillRect(318, 98, 104, 74);
  ctx.fillStyle = '#fdf3dd';
  ctx.fillRect(326, 106, 88, 58);
  if (!v) {
    circle(ctx, 370, 138, 20);
    fill(ctx, '#e8963c');
    poly(ctx, [[354, 122], [350, 108], [362, 118]]);
    fill(ctx, '#e8963c');
    poly(ctx, [[384, 120], [390, 107], [394, 121]]);
    fill(ctx, '#e8963c');
    circle(ctx, 362, 134, 2.6);
    fill(ctx, '#22201c');
    circle(ctx, 378, 134, 2.6);
    fill(ctx, '#22201c');
    poly(ctx, [[368, 142], [372, 142], [370, 146]]);
    fill(ctx, '#e58a9b');
  } else {
    ellipse(ctx, 370, 136, 26, 13);
    fill(ctx, '#4a90d9');
    poly(ctx, [[394, 136], [408, 124], [408, 148]]);
    fill(ctx, '#4a90d9');
    circle(ctx, 352, 133, 3);
    fill(ctx, '#22201c');
    ctx.beginPath();
    ctx.arc(370, 136, 13, -Math.PI * 0.4, Math.PI * 0.4);
    ctx.lineWidth = 2;
    stroke(ctx, '#2c6aa8', 2);
  }

  // Wall clock: 9:00 on the left, 4:30 on the right.
  circle(ctx, 505, 128, 27);
  fill(ctx, '#fffdf6');
  ctx.lineWidth = 4;
  stroke(ctx, '#5a3a22', 4);
  ctx.fillStyle = '#3a2c1e';
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(505 + Math.cos(a) * 21, 128 + Math.sin(a) * 21, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  stroke(ctx, '#3a2c1e', 3);
  ctx.beginPath();
  ctx.moveTo(505, 128);
  if (!v) {
    ctx.lineTo(489, 128); // hour hand to 9
    ctx.moveTo(505, 128);
    ctx.lineTo(505, 109); // minute hand to 12
  } else {
    ctx.lineTo(516, 141); // hour hand between 4 and 5
    ctx.moveTo(505, 128);
    ctx.lineTo(505, 147); // minute hand to 6
  }
  ctx.stroke();
  circle(ctx, 505, 128, 3);
  fill(ctx, '#c0392b');

  // Table.
  ctx.fillStyle = '#a06a3b';
  ctx.fillRect(36, 252, 528, 16);
  ctx.fillStyle = '#8a5a34';
  ctx.fillRect(60, 268, 14, 52);
  ctx.fillRect(526, 268, 14, 52);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(36, 252, 528, 4);

  // Teapot with steam (3 puffs left, 1 puff right).
  drawTeapot(ctx, 150, 232, '#5b8c5a');
  drawSteam(ctx, 132, 196, v ? 1 : 3, t);
  // Cups: the left cup is blue, or yellow on the right.
  ellipse(ctx, 265, 268, 26, 5);
  fill(ctx, '#e8dcc8');
  rr(ctx, 248, 238, 34, 28, 6);
  fill(ctx, v ? '#f2c230' : '#3b82f6');
  ctx.beginPath();
  ctx.arc(284, 252, 9, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.lineWidth = 5;
  stroke(ctx, v ? '#f2c230' : '#3b82f6', 5);
  ellipse(ctx, 330, 268, 26, 5);
  fill(ctx, '#e8dcc8');
  rr(ctx, 313, 240, 34, 26, 6);
  fill(ctx, '#e58a9b');
  ctx.beginPath();
  ctx.arc(349, 253, 8, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.lineWidth = 5;
  stroke(ctx, '#e58a9b', 5);
  // Cake slice on a plate.
  ellipse(ctx, 425, 266, 28, 6);
  fill(ctx, '#e8dcc8');
  poly(ctx, [[408, 262], [442, 262], [436, 238], [414, 238]]);
  fill(ctx, '#f3d9a4');
  poly(ctx, [[408, 262], [442, 262], [439, 250], [411, 250]]);
  fill(ctx, '#d94f6a');
  circle(ctx, 425, 234, 4);
  fill(ctx, '#c0392b');

  // The cat, sitting on the table's right end.
  drawCat(ctx, 500, 232, '#e8963c', !v, 0.92);

  // Stack of books on the floor: 3 on the left, 2 on the right.
  const bookColors = ['#c0392b', '#3b82f6', '#7fb069'];
  const bookCount = v ? 2 : 3;
  for (let i = 0; i < bookCount; i += 1) {
    const by = 384 - i * 15;
    ctx.fillStyle = bookColors[i];
    ctx.fillRect(66, by - 13, 82, 13);
    ctx.fillStyle = '#fdf3dd';
    ctx.fillRect(66, by - 10, 6, 7);
  }
  // A pencil leaning on the books.
  ctx.save();
  ctx.translate(158, 350);
  ctx.rotate(0.5);
  ctx.fillStyle = '#f2c230';
  ctx.fillRect(-4, -22, 8, 44);
  ctx.restore();

  // A tiny mouse peeking from behind the table leg (same in both pictures).
  ellipse(ctx, 52, 316, 10, 7);
  fill(ctx, '#9a8f80');
  circle(ctx, 62, 310, 6);
  fill(ctx, '#9a8f80');
  circle(ctx, 58, 304, 2.6);
  fill(ctx, '#9a8f80');
}

const CAFE_DIFFS = [
  { x: 545, y: 232, r: 30, label: "the cat's tail" },
  { x: 505, y: 128, r: 30, label: 'the clock hands' },
  { x: 370, y: 135, r: 34, label: 'the picture on the wall' },
  { x: 140, y: 182, r: 26, label: 'the teapot steam' },
  { x: 410, y: 40, r: 24, label: 'the middle jam jar' },
  { x: 107, y: 356, r: 32, label: 'the stack of books' },
  { x: 265, y: 252, r: 24, label: 'the blue cup' },
];

// ---- Scene 2: Garden Tea Party ---------------------------------------------
// 8 differences: butterfly perch, bunting flag, bird perch, apples,
// flowers, sun sunglasses, teapot steam, bee.
function drawGarden(ctx, variant, rng, t) {
  const v = variant === 1;
  // Sky and sun.
  const sky = ctx.createLinearGradient(0, 0, 0, 310);
  sky.addColorStop(0, '#a8d8f0');
  sky.addColorStop(1, '#eaf7ff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 600, 310);
  circle(ctx, 520, 62, 30);
  fill(ctx, '#ffd23f');
  ctx.strokeStyle = '#f2b705';
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    ctx.beginPath();
    ctx.moveTo(520 + Math.cos(a) * 36, 62 + Math.sin(a) * 36);
    ctx.lineTo(520 + Math.cos(a) * 46, 62 + Math.sin(a) * 46);
    ctx.stroke();
  }
  if (!v) {
    // Sunglasses on the sun.
    rr(ctx, 498, 52, 18, 11, 4);
    fill(ctx, '#22201c');
    rr(ctx, 524, 52, 18, 11, 4);
    fill(ctx, '#22201c');
    ctx.beginPath();
    ctx.moveTo(516, 57);
    ctx.lineTo(524, 57);
    ctx.lineWidth = 2.5;
    stroke(ctx, '#22201c', 2.5);
  }
  // Clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ellipse(ctx, 120, 60, 36, 13);
  ellipse(ctx, 140, 52, 26, 11);
  ellipse(ctx, 300, 110, 30, 11);
  ellipse(ctx, 318, 103, 22, 9);

  // Bunting across the top: one flag is red, or yellow on the right.
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.quadraticCurveTo(300, 78, 600, 12);
  ctx.lineWidth = 2;
  stroke(ctx, '#8a5a34', 2);
  const flagColors = ['#e74c3c', '#f2c230', '#3b82f6', '#7fb069', '#e58a9b', '#e74c3c', '#3b82f6', '#f2c230'];
  for (let i = 0; i < 8; i += 1) {
    const fx = 40 + i * 74;
    const fy = 12 + Math.sin((fx / 600) * Math.PI) * 52;
    const color = i === 3 ? (v ? '#f2c230' : '#e74c3c') : flagColors[i];
    poly(ctx, [[fx - 13, fy], [fx + 13, fy], [fx, fy + 24]]);
    fill(ctx, color);
  }

  // Tree on the left.
  ctx.fillStyle = '#7a4a26';
  ctx.fillRect(66, 150, 26, 160);
  ctx.beginPath();
  ctx.moveTo(66, 200);
  ctx.quadraticCurveTo(40, 170, 52, 140);
  ctx.lineWidth = 12;
  stroke(ctx, '#7a4a26', 12);
  circle(ctx, 78, 96, 46);
  fill(ctx, '#5da24a');
  circle(ctx, 34, 122, 34);
  fill(ctx, '#6db35a');
  circle(ctx, 122, 118, 36);
  fill(ctx, '#6db35a');
  circle(ctx, 66, 76, 22);
  fill(ctx, '#7fbf6a');
  circle(ctx, 104, 88, 18);
  fill(ctx, '#7fbf6a');

  // White picket fence on the right.
  ctx.fillStyle = '#fdfdf6';
  for (let x = 462; x <= 586; x += 18) {
    poly(ctx, [[x, 216], [x + 7, 206], [x + 14, 216], [x + 14, 300], [x, 300]]);
    ctx.fill();
  }
  ctx.fillRect(458, 240, 134, 7);
  ctx.fillRect(458, 272, 134, 7);

  // Grass.
  ctx.fillStyle = '#7fbf6a';
  ctx.fillRect(0, 300, 600, 100);
  ctx.fillStyle = '#6db35a';
  ctx.fillRect(0, 300, 600, 10);
  ctx.strokeStyle = 'rgba(60,120,40,0.5)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 26; i += 1) {
    const gx = rng() * 600;
    const gy = 312 + rng() * 78;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + 3, gy - 8);
    ctx.stroke();
  }

  // Flower patch: 5 flowers, or 4 on the right.
  const flowers = [
    [52, 356, '#e58a9b'],
    [96, 368, '#f2c230'],
    [140, 352, '#e74c3c'],
    [182, 366, '#b678d8'],
    [222, 354, '#e58a9b'],
  ];
  const flowerCount = v ? 4 : 5;
  for (let i = 0; i < flowerCount; i += 1) {
    const [fx, fy, color] = flowers[i];
    ctx.strokeStyle = '#3f7d33';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(fx, fy + 6);
    ctx.lineTo(fx, fy + 26);
    ctx.stroke();
    for (let p = 0; p < 5; p += 1) {
      const a = (p / 5) * Math.PI * 2 - Math.PI / 2;
      circle(ctx, fx + Math.cos(a) * 7, fy + Math.sin(a) * 7, 5);
      fill(ctx, color);
    }
    circle(ctx, fx, fy, 5);
    fill(ctx, '#ffd23f');
  }

  // Picnic blanket.
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(196, 302, 224, 58);
  ctx.fillStyle = '#fdf3dd';
  for (let y = 302; y < 360; y += 16) {
    for (let x = 196; x < 420; x += 16) {
      if (((x - 196) / 16 + (y - 302) / 16) % 2 === 0) ctx.fillRect(x, y, 16, 16);
    }
  }
  ctx.strokeStyle = '#8e2f24';
  ctx.lineWidth = 3;
  ctx.strokeRect(196, 302, 224, 58);

  // Teapot and cups on the blanket; steam on the left only.
  drawTeapot(ctx, 300, 292, '#4a90d9', 0.8);
  if (!v) drawSteam(ctx, 284, 258, 2, t);
  ellipse(ctx, 352, 316, 20, 4);
  fill(ctx, '#e8dcc8');
  rr(ctx, 338, 296, 26, 20, 5);
  fill(ctx, '#e58a9b');
  ellipse(ctx, 246, 318, 20, 4);
  fill(ctx, '#e8dcc8');
  rr(ctx, 232, 298, 26, 20, 5);
  fill(ctx, '#f2c230');

  // Basket with apples: 3, or 2 on the right.
  ctx.fillStyle = '#a9764a';
  poly(ctx, [[428, 322], [478, 322], [470, 352], [436, 352]]);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(453, 322, 20, Math.PI, 0);
  ctx.lineWidth = 5;
  stroke(ctx, '#8a5a34', 5);
  const appleCount = v ? 2 : 3;
  const apples = [[440, 312], [458, 306], [470, 314]];
  for (let i = 0; i < appleCount; i += 1) {
    circle(ctx, apples[i][0], apples[i][1], 9);
    fill(ctx, '#d9382b');
    ctx.beginPath();
    ctx.moveTo(apples[i][0], apples[i][1] - 9);
    ctx.lineTo(apples[i][0] + 3, apples[i][1] - 14);
    ctx.lineWidth = 2;
    stroke(ctx, '#3f7d33', 2);
  }

  // Butterfly: on a flower on the left, on the teapot on the right.
  const bx = v ? 300 : 118;
  const by = v ? 268 : 348;
  const flap = Math.sin(t * 9) * 0.35 + 0.65;
  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(flap, 1);
  ellipse(ctx, -7, -4, 9, 6);
  fill(ctx, '#b678d8');
  ellipse(ctx, 7, -4, 9, 6);
  fill(ctx, '#b678d8');
  ellipse(ctx, -6, 5, 7, 5);
  fill(ctx, '#9a5cc0');
  ellipse(ctx, 6, 5, 7, 5);
  fill(ctx, '#9a5cc0');
  ctx.restore();
  ctx.fillStyle = '#3a2c1e';
  ctx.fillRect(bx - 1.5, by - 8, 3, 16);

  // Bird: on the tree branch on the left, on the fence on the right.
  const birdX = v ? 520 : 118;
  const birdY = v ? 204 : 148;
  ellipse(ctx, birdX, birdY, 13, 9);
  fill(ctx, '#4a90d9');
  circle(ctx, birdX + 11, birdY - 7, 7);
  fill(ctx, '#4a90d9');
  poly(ctx, [[birdX + 17, birdY - 8], [birdX + 25, birdY - 5], [birdX + 17, birdY - 4]]);
  fill(ctx, '#f2a541');
  poly(ctx, [[birdX - 12, birdY + 2], [birdX - 22, birdY - 4], [birdX - 20, birdY + 6]]);
  fill(ctx, '#2c6aa8');
  circle(ctx, birdX + 13, birdY - 9, 1.8);
  fill(ctx, '#22201c');

  // Bee, buzzing near the flowers — only on the left.
  if (!v) {
    const beeX = 185 + Math.sin(t * 2.2) * 6;
    const beeY = 326 + Math.cos(t * 3.1) * 4;
    ellipse(ctx, beeX, beeY, 9, 6.5);
    fill(ctx, '#f2c230');
    ctx.strokeStyle = '#22201c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(beeX - 2, beeY - 6);
    ctx.lineTo(beeX - 2, beeY + 6);
    ctx.moveTo(beeX + 3, beeY - 6);
    ctx.lineTo(beeX + 3, beeY + 6);
    ctx.stroke();
    ellipse(ctx, beeX - 2, beeY - 9, 6, 3.5);
    fill(ctx, 'rgba(255,255,255,0.75)');
  }
}

const GARDEN_DIFFS = [
  { x: 118, y: 348, r: 24, alt: { x: 300, y: 268 }, label: 'the butterfly' },
  { x: 262, y: 46, r: 20, label: 'the bunting flag' },
  { x: 118, y: 148, r: 24, alt: { x: 520, y: 204 }, label: 'the little bird' },
  { x: 453, y: 312, r: 24, label: 'the apples in the basket' },
  { x: 140, y: 360, r: 30, label: 'the flowers' },
  { x: 520, y: 62, r: 34, label: "the sun's sunglasses" },
  { x: 288, y: 258, r: 24, label: 'the teapot steam' },
  { x: 185, y: 326, r: 20, label: 'the bee' },
];

// ---- Scene 3: Lantern Night Market -----------------------------------------
// 9 differences: moon, lantern, bright star, awning stripe, cat perch,
// firefly, sign, jars, string-light bulb.
function drawMarket(ctx, variant, rng, t) {
  const v = variant === 1;
  // Night sky and ground.
  const sky = ctx.createLinearGradient(0, 0, 0, 330);
  sky.addColorStop(0, '#141c38');
  sky.addColorStop(1, '#2c3a6b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 600, 330);
  // Stars, twinkling with t (seeded positions, stable per frame).
  for (let i = 0; i < 42; i += 1) {
    const sx = 20 + rng() * 560;
    const sy = 12 + rng() * 200;
    const tw = 0.45 + 0.4 * Math.sin(t * 1.8 + i * 1.7);
    ctx.fillStyle = `rgba(255,255,220,${tw.toFixed(2)})`;
    ctx.fillRect(sx, sy, 2.2, 2.2);
  }
  // One bright star with sparkle — left picture only.
  if (!v) {
    ctx.strokeStyle = '#fff8c9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(120, 56);
    ctx.lineTo(120, 84);
    ctx.moveTo(106, 70);
    ctx.lineTo(134, 70);
    ctx.stroke();
    circle(ctx, 120, 70, 4);
    fill(ctx, '#fff8c9');
  }
  // Moon: crescent on the left, full on the right.
  circle(ctx, 480, 70, 30);
  fill(ctx, '#fdf6d8');
  if (!v) {
    circle(ctx, 492, 62, 26);
    fill(ctx, '#2c3a6b');
  } else {
    circle(ctx, 470, 62, 4);
    fill(ctx, '#e8dcb0');
    circle(ctx, 488, 78, 3);
    fill(ctx, '#e8dcb0');
    circle(ctx, 476, 84, 2.4);
    fill(ctx, '#e8dcb0');
  }

  // String of paper lanterns across the top; the middle one changes colour.
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.quadraticCurveTo(300, 44, 600, 18);
  ctx.lineWidth = 2;
  stroke(ctx, '#0e1428', 2);
  const lanternX = [70, 175, 300, 425, 530];
  for (let i = 0; i < lanternX.length; i += 1) {
    const lx = lanternX[i];
    const ly = 18 + Math.sin((lx / 600) * Math.PI) * 20;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx, ly + 12);
    ctx.lineWidth = 1.5;
    stroke(ctx, '#0e1428', 1.5);
    const color = i === 2 ? (v ? '#3fae6a' : '#e74c3c') : '#e74c3c';
    ellipse(ctx, lx, ly + 30, 17, 20);
    fill(ctx, color);
    ctx.fillStyle = '#f2c230';
    ctx.fillRect(lx - 8, ly + 8, 16, 4);
    ctx.fillRect(lx - 8, ly + 48, 16, 4);
    ctx.fillStyle = 'rgba(255,240,180,0.85)';
    ctx.fillRect(lx - 2, ly + 20, 4, 20);
  }

  // String lights: one bulb is lit on the left, dark on the right.
  ctx.beginPath();
  ctx.moveTo(50, 118);
  ctx.quadraticCurveTo(300, 138, 550, 118);
  ctx.lineWidth = 1.5;
  stroke(ctx, '#0e1428', 1.5);
  for (let i = 0; i < 11; i += 1) {
    const bx = 60 + i * 48;
    const by = 118 + Math.sin((bx / 600) * Math.PI) * 12 + 8;
    const lit = !(v && i === 3);
    if (lit) {
      const glow = ctx.createRadialGradient(bx, by, 1, bx, by, 14);
      glow.addColorStop(0, 'rgba(255,220,120,0.9)');
      glow.addColorStop(1, 'rgba(255,220,120,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(bx - 14, by - 14, 28, 28);
    }
    circle(ctx, bx, by, 4.5);
    fill(ctx, lit ? '#ffd23f' : '#3a4668');
  }

  // Market stall: posts, striped awning, counter.
  ctx.fillStyle = '#5a3a22';
  ctx.fillRect(186, 150, 12, 160);
  ctx.fillRect(402, 150, 12, 160);
  // Awning stripes; one stripe is pink, or teal on the right.
  for (let i = 0; i < 8; i += 1) {
    const ax = 172 + i * 33;
    let color = i % 2 === 0 ? '#fdf3dd' : '#c0392b';
    if (i === 4) color = v ? '#2a9d8f' : '#e58a9b';
    ctx.fillStyle = color;
    ctx.fillRect(ax, 148, 33, 38);
  }
  // Scalloped awning edge.
  for (let i = 0; i < 8; i += 1) {
    const ax = 172 + i * 33;
    let color = i % 2 === 0 ? '#fdf3dd' : '#c0392b';
    if (i === 4) color = v ? '#2a9d8f' : '#e58a9b';
    circle(ctx, ax + 16, 186, 16);
    ctx.fillStyle = color;
    ctx.fill();
  }
  // Counter.
  ctx.fillStyle = '#8a5a34';
  ctx.fillRect(178, 252, 244, 58);
  ctx.fillStyle = '#a9764a';
  ctx.fillRect(178, 252, 244, 8);
  ctx.strokeStyle = 'rgba(60,35,15,0.4)';
  ctx.lineWidth = 1.5;
  for (let x = 210; x < 420; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 260);
    ctx.lineTo(x, 310);
    ctx.stroke();
  }
  // Jars on the counter: 3, or 2 on the right.
  const jarCount = v ? 2 : 3;
  const jarX = [222, 282, 342];
  for (let i = 0; i < jarCount; i += 1) {
    rr(ctx, jarX[i], 214, 34, 38, 7);
    fill(ctx, ['#e8b4a0', '#a8d8a0', '#f2d38a'][i]);
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(jarX[i] + 2, 208, 30, 8);
    circle(ctx, jarX[i] + 17, 232, 5);
    fill(ctx, 'rgba(255,255,255,0.5)');
  }

  // Hanging sign: a fish on the left, a star on the right.
  ctx.beginPath();
  ctx.moveTo(452, 148);
  ctx.lineTo(452, 168);
  ctx.moveTo(498, 148);
  ctx.lineTo(498, 168);
  ctx.lineWidth = 2;
  stroke(ctx, '#d9c9a8', 2);
  rr(ctx, 440, 166, 70, 46, 6);
  fill(ctx, '#d9c9a8');
  ctx.lineWidth = 3;
  stroke(ctx, '#5a3a22', 3);
  if (!v) {
    ellipse(ctx, 475, 190, 16, 9);
    fill(ctx, '#e07840');
    poly(ctx, [[490, 190], [500, 182], [500, 198]]);
    fill(ctx, '#e07840');
    circle(ctx, 462, 188, 2);
    fill(ctx, '#22201c');
  } else {
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      const r = i % 2 === 0 ? 13 : 5.5;
      const px = 475 + Math.cos(a) * r;
      const py = 190 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    fill(ctx, '#f2a541');
  }

  // The cat: on the counter on the left, under it on the right.
  if (!v) drawCat(ctx, 388, 224, '#3a3f4a', true, 0.85);
  else drawCat(ctx, 388, 322, '#3a3f4a', false, 0.85);

  // Firefly near the stall — left picture only, pulsing with t.
  if (!v) {
    const glow = 0.5 + 0.4 * Math.sin(t * 3);
    const g = ctx.createRadialGradient(250, 322, 1, 250, 322, 16);
    g.addColorStop(0, `rgba(190,255,120,${glow.toFixed(2)})`);
    g.addColorStop(1, 'rgba(190,255,120,0)');
    ctx.fillStyle = g;
    ctx.fillRect(234, 306, 32, 32);
    circle(ctx, 250, 322, 3);
    fill(ctx, '#d8ff9a');
  }

  // Cobble ground.
  ctx.fillStyle = '#232c4a';
  ctx.fillRect(0, 330, 600, 70);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 18; i += 1) {
    const cx = rng() * 600;
    const cy = 336 + rng() * 58;
    ellipse(ctx, cx, cy, 16 + rng() * 14, 6 + rng() * 4);
    ctx.fill();
  }
}

const MARKET_DIFFS = [
  { x: 480, y: 70, r: 32, label: 'the moon' },
  { x: 300, y: 50, r: 22, label: 'the middle lantern' },
  { x: 120, y: 70, r: 18, label: 'the bright star' },
  { x: 304, y: 170, r: 22, label: 'the awning stripe' },
  { x: 388, y: 224, r: 28, alt: { x: 388, y: 322 }, label: 'the market cat' },
  { x: 250, y: 322, r: 16, label: 'the firefly' },
  { x: 475, y: 189, r: 26, label: 'the hanging sign' },
  { x: 282, y: 232, r: 26, label: 'the jars on the counter' },
  { x: 204, y: 126, r: 16, label: 'the string-light bulb' },
];

// ---- The set ----------------------------------------------------------------
export const SCENES = [
  {
    id: 'cafe',
    name: 'Morning at the Cat Café',
    timeLimit: 180,
    seed: 101,
    draw: drawCafe,
    diffs: CAFE_DIFFS,
  },
  {
    id: 'garden',
    name: 'Garden Tea Party',
    timeLimit: 150,
    seed: 202,
    draw: drawGarden,
    diffs: GARDEN_DIFFS,
  },
  {
    id: 'market',
    name: 'Lantern Night Market',
    timeLimit: 150,
    seed: 303,
    draw: drawMarket,
    diffs: MARKET_DIFFS,
  },
];

/**
 * Pre-render one panel of a scene into an offscreen canvas at scene
 * resolution (600 x 400). The pictures are static, so the game blits these
 * instead of redrawing every frame; only markers and animation sit on top.
 */
export function renderScenePanel(scene, variant) {
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 400;
  const ctx = canvas.getContext('2d');
  scene.draw(ctx, variant, mulberry32(scene.seed + variant * 7), 0);
  return canvas;
}
