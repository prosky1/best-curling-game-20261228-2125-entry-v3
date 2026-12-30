// All canvas drawing of the sheet itself: ice, house, stones, ghosts, the
// paper flap of a fold in progress, brush trails and the poster cover scene.
// HUD panels and text live in hud.js; this file only paints the rink.

import { SHEET, TEAM } from './data.js';

// Deterministic speckle so the ice texture is identical every frame.
function speckle(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// World (metres, hack at y=0, house tee at y=21) to screen for the match
// sheet. The sheet is drawn tilted, so y is compressed: the house reads as
// an ellipse and stones stay round, like a rink seen from the stands.
export function makeView(rect) {
  const sx = rect.w / 5.4;
  const sy = rect.h / 27.4;
  return {
    rect,
    sx,
    sy,
    px: (x) => rect.x + rect.w / 2 + x * sx,
    py: (y) => rect.y + rect.h - (y + 1.6) * sy,
    stoneR: SHEET.stoneR * sx,
  };
}

export function drawSheet(ctx, view, rink, opts = {}) {
  const { rect } = view;
  const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  grad.addColorStop(0, rink.ice);
  grad.addColorStop(0.55, '#f4fafd');
  grad.addColorStop(1, rink.iceDeep);
  ctx.fillStyle = grad;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 18);
  ctx.fill();
  ctx.save();
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 18);
  ctx.clip();

  // Pebbled ice + skate scratches.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 260; i++) {
    const x = rect.x + speckle(i) * rect.w;
    const y = rect.y + speckle(i + 900) * rect.h;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.strokeStyle = 'rgba(120,160,190,0.18)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 26; i++) {
    const x = rect.x + speckle(i + 40) * rect.w;
    ctx.beginPath();
    ctx.moveTo(x, rect.y + speckle(i + 80) * rect.h);
    ctx.lineTo(x + (speckle(i + 120) - 0.5) * 60, rect.y + speckle(i + 160) * rect.h);
    ctx.stroke();
  }

  // Dark side boards so the sheet edge reads at thumbnail size.
  ctx.fillStyle = 'rgba(13,36,64,0.16)';
  ctx.fillRect(rect.x, rect.y, 14, rect.h);
  ctx.fillRect(rect.x + rect.w - 14, rect.y, 14, rect.h);
  ctx.save();
  ctx.translate(rect.x + rect.w / 2, rect.y + rect.h * 0.62);
  ctx.rotate(-Math.PI / 2);
  ctx.font = '900 64px "Arial Black", Arial, sans-serif';
  ctx.fillStyle = 'rgba(18,58,92,0.08)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FOLD THE SHEET', 0, 0);
  ctx.restore();

  // Side lines and centre line.
  ctx.strokeStyle = 'rgba(18,58,92,0.55)';
  ctx.lineWidth = 3;
  for (const side of [-SHEET.halfWidth, SHEET.halfWidth]) {
    ctx.beginPath();
    ctx.moveTo(view.px(side), view.py(-1.2));
    ctx.lineTo(view.px(side), view.py(SHEET.endY));
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(18,58,92,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(view.px(0), view.py(-1.2));
  ctx.lineTo(view.px(0), view.py(SHEET.endY));
  ctx.stroke();

  // Hog lines and tee line.
  ctx.lineWidth = 4;
  for (const [y, colour] of [
    [SHEET.nearHogY, 'rgba(200,55,45,0.65)'],
    [SHEET.farHogY, 'rgba(200,55,45,0.65)'],
    [SHEET.houseY, 'rgba(18,58,92,0.4)'],
    [SHEET.backY, 'rgba(18,58,92,0.4)'],
  ]) {
    ctx.strokeStyle = colour;
    ctx.beginPath();
    ctx.moveTo(view.px(-SHEET.halfWidth), view.py(y));
    ctx.lineTo(view.px(SHEET.halfWidth), view.py(y));
    ctx.stroke();
  }

  drawHouse(ctx, view.px(0), view.py(SHEET.houseY), SHEET.houseR * view.sx, SHEET.houseR * view.sy, rink);

  // Hack at the delivery end.
  ctx.fillStyle = '#22303c';
  roundRect(ctx, view.px(0) - 16, view.py(SHEET.hackY) - 4, 32, 8, 3);
  ctx.fill();

  if (opts.creases) {
    for (const crease of opts.creases) {
      drawCrease(ctx, view, crease, crease === opts.selectedCrease);
    }
  }
  if (opts.foldAnim) drawFoldFlap(ctx, view, opts.foldAnim.crease, opts.foldAnim.t);
  ctx.restore();

  ctx.strokeStyle = rink.trim;
  ctx.lineWidth = 4;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 18);
  ctx.stroke();
}

export function drawHouse(ctx, cx, cy, rx, ry, rink) {
  const rings = [
    [1, rink.ringA],
    [0.66, '#f7fbfd'],
    [0.4, rink.ringB],
    [0.16, '#f7fbfd'],
  ];
  for (const [scale, colour] of rings) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * scale, ry * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(18,58,92,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = rink.trim;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 5, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
}

// A crease line across the sheet: gold dashes, brighter when selected, with
// scissor ticks so it reads as a fold line, not a marking.
export function drawCrease(ctx, view, crease, selected) {
  const span = 16;
  const x1 = view.px(crease.px - crease.dx * span);
  const y1 = view.py(crease.py - crease.dy * span);
  const x2 = view.px(crease.px + crease.dx * span);
  const y2 = view.py(crease.py + crease.dy * span);
  ctx.save();
  ctx.strokeStyle = selected ? '#ffb400' : 'rgba(214,144,0,0.85)';
  ctx.lineWidth = selected ? 5 : 3.5;
  ctx.setLineDash([12, 7]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

// The paper flap: the half of the sheet beyond the crease lifts and folds
// over during the fold animation (t 0..1), shaded like a page turning.
export function drawFoldFlap(ctx, view, crease, t) {
  const { rect } = view;
  const lift = Math.sin(Math.min(1, t) * Math.PI);
  ctx.save();
  ctx.fillStyle = `rgba(255,252,240,${0.16 + lift * 0.3})`;
  ctx.beginPath();
  const corners = [
    [rect.x, rect.y],
    [rect.x + rect.w, rect.y],
    [rect.x + rect.w, rect.y + rect.h],
    [rect.x, rect.y + rect.h],
  ];
  // Keep the corners on the far side of the crease from the button.
  const nx = -crease.dy;
  const ny = crease.dx;
  const sign = Math.sign((0 - crease.px) * nx + (SHEET.houseY - crease.py) * ny) || 1;
  const kept = corners.filter(([cx, cy]) => {
    const wx = (cx - (rect.x + rect.w / 2)) / view.sx;
    const wy = (rect.y + rect.h - cy) / view.sy - 1.6;
    return Math.sign((wx - crease.px) * nx + (wy - crease.py) * ny) !== sign;
  });
  const a = { x: view.px(crease.px - crease.dx * 16), y: view.py(crease.py - crease.dy * 16) };
  const b = { x: view.px(crease.px + crease.dx * 16), y: view.py(crease.py + crease.dy * 16) };
  const shift = lift * 26;
  const points = [a, b, ...kept.map(([x, y]) => ({ x: x - sign * nx * shift, y: y + sign * ny * shift }))];
  ctx.moveTo(points[0].x, points[0].y);
  for (const p of points.slice(1)) ctx.lineTo(p.x, p.y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = `rgba(255,180,0,${0.35 + lift * 0.5})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.restore();
}

// One granite stone: speckled body, coloured handle band, soft shadow.
// Ghost stones are the fold preview — dashed outline, translucent fill.
export function drawStone(ctx, x, y, r, team, opts = {}) {
  ctx.save();
  if (opts.ghost) ctx.globalAlpha = 0.8;
  ctx.fillStyle = 'rgba(10,30,50,0.28)';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.16, y + r * 0.34, r * 0.96, r * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
  body.addColorStop(0, '#f2f4f6');
  body.addColorStop(0.55, '#c8ced4');
  body.addColorStop(1, '#7d868f');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(60,70,80,0.35)';
  const seed = Math.round(x * 3 + y * 7);
  for (let i = 0; i < 14; i++) {
    const a = speckle(seed + i) * Math.PI * 2;
    const d = speckle(seed + i + 50) * r * 0.82;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.9, Math.max(1, r * 0.045), 0, Math.PI * 2);
    ctx.fill();
  }
  // Handle: coloured cap with a grip bar, rotated by the stone's spin phase.
  const angle = opts.angle ?? -0.5;
  ctx.fillStyle = TEAM[team].colour;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.58, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = TEAM[team].dark;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.58, Math.PI * 0.15, Math.PI * 0.85);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = '#f7fbfd';
  roundRect(ctx, -r * 0.34, -r * 0.12, r * 0.68, r * 0.24, r * 0.11);
  ctx.fill();
  ctx.fillStyle = TEAM[team].dark;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (opts.ghost) {
    ctx.strokeStyle = '#ffb400';
    ctx.lineWidth = Math.max(2, r * 0.12);
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(x, y, r * 1.08, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    ctx.strokeStyle = 'rgba(20,35,50,0.45)';
    ctx.lineWidth = Math.max(1.2, r * 0.06);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// Brush trail behind a delivered stone: pale swept streaks, brighter where
// the player actually swept.
export function drawBrushTrail(ctx, view, stone) {
  if (!stone.trail || stone.trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 1; i < stone.trail.length; i++) {
    const a = stone.trail[i - 1];
    const b = stone.trail[i];
    ctx.strokeStyle = b.swept ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.32)';
    ctx.lineWidth = b.swept ? 13 : 8;
    ctx.beginPath();
    ctx.moveTo(view.px(a.x), view.py(a.y));
    ctx.lineTo(view.px(b.x), view.py(b.y));
    ctx.stroke();
  }
  ctx.restore();
}

// The sweeping brush in front of a moving stone, scrubbing side to side.
export function drawBrush(ctx, x, y, r, t, active) {
  ctx.save();
  ctx.translate(x + Math.sin(t * 22) * r * 0.7, y - r * 1.5);
  ctx.rotate(Math.sin(t * 22) * 0.22);
  ctx.fillStyle = active ? '#ffb400' : '#8a97a3';
  roundRect(ctx, -r * 1.15, -r * 0.3, r * 2.3, r * 0.6, r * 0.18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(i * r * 0.24, r * 0.3);
    ctx.lineTo(i * r * 0.24 + Math.sin(t * 22) * 3, r * 0.62);
    ctx.stroke();
  }
  ctx.strokeStyle = '#5a4632';
  ctx.lineWidth = Math.max(3, r * 0.22);
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.3);
  ctx.lineTo(r * 0.9, -r * 2.1);
  ctx.stroke();
  ctx.restore();
}

// Aim guide: the predicted path of the delivery, ending in a rest ring.
export function drawAimGuide(ctx, view, prediction, team) {
  ctx.save();
  ctx.strokeStyle = TEAM[team].colour;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 3;
  ctx.setLineDash([9, 8]);
  ctx.beginPath();
  prediction.path.forEach((p, i) => {
    const x = view.px(p.x);
    const y = view.py(p.y);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 0.95;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(view.px(prediction.x), view.py(prediction.y), view.stoneR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
