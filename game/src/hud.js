// HUD and screens' furniture: top bar, scoreboard, fold ledger panel,
// control meters, buttons, the poster cover, and the campaign ladder.
// The sheet itself is painted by render.js.

import { TEAM } from './data.js';
import { drawHouse, drawStone, roundRect } from './render.js';
import { formatLedgerEntry } from './ledger.js';

export const INK = '#10283f';
export const PAPER = '#fff8e7';
export const GOLD = '#ffb400';
export const NAVY = '#0d2440';

export function font(size, weight = 700) {
  return `${weight} ${size}px "Arial Narrow", Arial, sans-serif`;
}

export function displayFont(size) {
  return `900 ${size}px "Arial Black", Arial, sans-serif`;
}

export function panel(ctx, x, y, w, h, fill = 'rgba(13,36,64,0.92)') {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  roundRect(ctx, x + 4, y + 5, w, h, 14);
  ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,0,0.55)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  ctx.restore();
}

export function text(ctx, str, x, y, size, colour = PAPER, align = 'left', weight = 700) {
  ctx.save();
  ctx.font = font(size, weight);
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
  ctx.restore();
}

export function wrapText(ctx, str, x, y, maxWidth, size, colour, lineHeight, align = 'left') {
  ctx.save();
  ctx.font = font(size, 600);
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  ctx.restore();
  lines.forEach((l, i) => text(ctx, l, x, y + i * lineHeight, size, colour, align, 600));
  return lines.length;
}

export function drawButton(ctx, b, hover) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, b.x + 3, b.y + 4, b.w, b.h, 12);
  ctx.fill();
  ctx.fillStyle = b.disabled ? '#5a6a78' : b.accent ? '#c8372d' : hover ? '#1d5fa8' : NAVY;
  roundRect(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.fill();
  ctx.strokeStyle = b.disabled ? 'rgba(255,255,255,0.25)' : GOLD;
  ctx.lineWidth = hover && !b.disabled ? 3.5 : 2;
  roundRect(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.stroke();
  text(ctx, b.label, b.x + b.w / 2, b.y + (b.sub ? b.h / 2 - 11 : b.h / 2), b.fontSize ?? 21, PAPER, 'center', 900);
  if (b.sub) text(ctx, b.sub, b.x + b.w / 2, b.y + b.h / 2 + 15, 14.5, '#ffd98a', 'center', 700);
  ctx.restore();
}

export function drawTopBar(ctx, info) {
  ctx.save();
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, 1280, 56);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 56, 1280, 4);
  ctx.font = displayFont(26);
  ctx.fillStyle = PAPER;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('FOLD THE SHEET', 22, 29);
  text(ctx, info.centre, 640, 29, 22, GOLD, 'center', 900);
  text(ctx, info.right, 1258, 29, 19, PAPER, 'right', 800);
  ctx.restore();
}

// Traditional curling scoreboard: one column per end, totals at the right,
// a hammer marker under the team throwing last this end.
export function drawScoreboard(ctx, x, y, w, match, skipName) {
  panel(ctx, x, y, w, 118);
  text(ctx, 'SCOREBOARD', x + 16, y + 20, 16, GOLD, 'left', 900);
  text(ctx, `END ${Math.min(match.end, match.ends)}/${match.ends}`, x + w - 16, y + 20, 16, PAPER, 'right', 900);
  const labelW = 92;
  const cellW = (w - labelW - 58) / match.ends;
  const rows = [
    { label: 'YOU', colour: TEAM[0].colour, scores: match.endScores.map((e) => (e.team === 0 ? e.points : 0)), total: match.score[0] },
    { label: skipName.split(' ').slice(-1)[0].toUpperCase(), colour: TEAM[1].colour, scores: match.endScores.map((e) => (e.team === 1 ? e.points : 0)), total: match.score[1] },
  ];
  rows.forEach((row, r) => {
    const ry = y + 48 + r * 34;
    ctx.fillStyle = row.colour;
    roundRect(ctx, x + 12, ry - 13, 14, 26, 4);
    ctx.fill();
    text(ctx, row.label, x + 32, ry, 16, PAPER, 'left', 900);
    for (let e = 0; e < match.ends; e++) {
      const cx = x + labelW + e * cellW + cellW / 2;
      const played = e < match.endScores.length;
      const current = e === match.end - 1 && !match.finished;
      ctx.fillStyle = current ? 'rgba(255,180,0,0.28)' : 'rgba(255,255,255,0.07)';
      roundRect(ctx, cx - cellW / 2 + 2, ry - 14, cellW - 4, 28, 5);
      ctx.fill();
      text(ctx, played ? String(row.scores[e]) : '·', cx, ry, 17, played ? PAPER : 'rgba(255,248,231,0.4)', 'center', 900);
      if (current && match.hammer === r) {
        ctx.fillStyle = GOLD;
        ctx.beginPath();
        ctx.arc(cx + cellW / 2 - 7, ry - 9, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    text(ctx, String(row.total), x + w - 30, ry, 26, GOLD, 'center', 900);
  });
  text(ctx, match.hammer === 0 ? 'HAMMER: YOU — last stone' : `HAMMER: ${skipName.toUpperCase()} — last stone`, x + 16, y + 104, 14.5, '#ffd98a', 'left', 800);
}

export function drawLedgerPanel(ctx, x, y, w, h, ledger) {
  panel(ctx, x, y, w, h);
  text(ctx, 'FOLD LEDGER', x + 16, y + 20, 16, GOLD, 'left', 900);
  const sum = ledger.summary();
  text(ctx, `${sum.folds} folds · ${sum.stonesFlippedIntoHouse} flipped in`, x + w - 16, y + 20, 14.5, PAPER, 'right', 700);
  if (ledger.entries.length === 0) {
    wrapText(ctx, 'No folds yet. Press F on your turn: every stone mirrors across a crease, then the end re-scores.', x + 16, y + 52, w - 32, 15.5, 'rgba(255,248,231,0.85)', 21);
    return;
  }
  const recent = ledger.entries.slice(-5).reverse();
  recent.forEach((entry, i) => {
    const label = entry.team === 0 ? 'YOU' : 'RIVAL';
    const line = formatLedgerEntry(entry, label);
    ctx.fillStyle = entry.team === 0 ? TEAM[0].colour : TEAM[1].colour;
    roundRect(ctx, x + 14, y + 40 + i * 30, 8, 20, 3);
    ctx.fill();
    text(ctx, line, x + 30, y + 50 + i * 30, 14.5, PAPER, 'left', 650);
  });
}

export function meter(ctx, x, y, w, label, value01, colour, valueText) {
  text(ctx, label, x, y, 15, GOLD, 'left', 900);
  text(ctx, valueText, x + w, y, 15, PAPER, 'right', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x, y + 10, w, 14, 7);
  ctx.fill();
  ctx.fillStyle = colour;
  const fillW = Math.max(10, Math.min(1, Math.max(0, value01)) * w);
  roundRect(ctx, x, y + 10, fillW, 14, 7);
  ctx.fill();
}

// The poster cover. `cover` carries real game state: the diagonal-crease
// preview computed from the stones drawn here, so the badge number is the
// fold engine's own count, and the score chip is a live match state.
export function drawCover(ctx, cover) {
  const { rink, counts } = cover;
  const bg = ctx.createLinearGradient(0, 0, 1280, 720);
  bg.addColorStop(0, '#123a5c');
  bg.addColorStop(0.55, NAVY);
  bg.addColorStop(1, '#071a30');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1280, 720);
  // Paper-grain dots and a gold diagonal slash behind the sheet.
  ctx.fillStyle = 'rgba(255,248,231,0.13)';
  for (let i = 0; i < 220; i++) {
    const x = ((i * 173) % 1280) + ((i * 37) % 23);
    const y = ((i * 269) % 720) + ((i * 53) % 19);
    ctx.fillRect(x, y, 2.4, 2.4);
  }
  ctx.save();
  ctx.translate(980, 330);
  ctx.rotate(-0.62);
  ctx.fillStyle = 'rgba(255,180,0,0.16)';
  ctx.fillRect(-560, -26, 1120, 52);
  ctx.restore();

  // The sheet, tilted like a page already lifting at the corner.
  const sheet = [[500, 110], [1205, 42], [1258, 548], [628, 678]];
  ctx.save();
  ctx.beginPath();
  sheet.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  const ice = ctx.createLinearGradient(500, 60, 1250, 660);
  ice.addColorStop(0, rink.ice);
  ice.addColorStop(0.6, '#f4fafd');
  ice.addColorStop(1, rink.iceDeep);
  ctx.fillStyle = ice;
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = 'rgba(18,58,92,0.3)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(880, 690);
  ctx.lineTo(905, 40);
  ctx.stroke();
  // Folded-over flap east of the diagonal crease.
  ctx.fillStyle = 'rgba(255,252,238,0.55)';
  ctx.beginPath();
  ctx.moveTo(640, 38);
  ctx.lineTo(1205, 42);
  ctx.lineTo(1258, 548);
  ctx.lineTo(1280, 392);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(13,36,64,0.14)';
  ctx.beginPath();
  ctx.moveTo(640, 38);
  ctx.lineTo(1280, 392);
  ctx.lineTo(1258, 430);
  ctx.lineTo(672, 84);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.translate(980, 520);
  ctx.rotate(-0.32);
  ctx.font = displayFont(58);
  ctx.fillStyle = 'rgba(18,58,92,0.09)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FOLD HERE', 0, 0);
  ctx.restore();
  ctx.strokeStyle = 'rgba(214,144,0,0.4)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 9]);
  ctx.beginPath();
  ctx.moveTo(560, 430);
  ctx.lineTo(1240, 470);
  ctx.moveTo(760, 690);
  ctx.lineTo(1080, 60);
  ctx.stroke();
  ctx.setLineDash([]);
  drawHouse(ctx, cover.houseX, cover.houseY, 248, 114, rink);
  // Brush trail sweeping a delivered stone toward the house.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    ctx.lineWidth = 11 - i;
    ctx.beginPath();
    ctx.moveTo(742 + i * 7, 560 - i * 4);
    ctx.quadraticCurveTo(800 + i * 6, 500 - i * 5, 812 + i * 5, 452 - i * 4);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = rink.trim;
  ctx.lineWidth = 5;
  ctx.beginPath();
  sheet.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.stroke();

  // Diagonal crease, gold and dashed, running corner to corner.
  ctx.save();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 6;
  ctx.setLineDash([18, 11]);
  ctx.beginPath();
  ctx.moveTo(640, 38);
  ctx.lineTo(1280, 392);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Stones and their ghosts, positioned by the real fold preview.
  // Flip arrows from the stranded reds to their ghost landings.
  ctx.save();
  ctx.strokeStyle = '#c8372d';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const a of cover.arrows) {
    ctx.beginPath();
    ctx.moveTo(a.x1, a.y1);
    ctx.quadraticCurveTo(a.cx, a.cy, a.x2, a.y2);
    ctx.stroke();
    const ang = Math.atan2(a.y2 - a.cy, a.x2 - a.cx);
    ctx.beginPath();
    ctx.moveTo(a.x2, a.y2);
    ctx.lineTo(a.x2 - Math.cos(ang - 0.45) * 20, a.y2 - Math.sin(ang - 0.45) * 20);
    ctx.lineTo(a.x2 - Math.cos(ang + 0.45) * 20, a.y2 - Math.sin(ang + 0.45) * 20);
    ctx.closePath();
    ctx.fillStyle = '#c8372d';
    ctx.fill();
  }
  ctx.restore();
  for (const s of cover.stones) {
    if (!s.ghost) drawStone(ctx, s.x, s.y, s.r, s.team, { angle: s.angle });
  }
  for (const s of cover.stones) {
    if (s.ghost) drawStone(ctx, s.x, s.y, s.r, s.team, { ghost: true, angle: s.angle });
  }

  // Fold badge, quantified by the preview.
  ctx.save();
  ctx.translate(762, 128);
  ctx.rotate(-0.045);
  ctx.fillStyle = '#c8372d';
  roundRect(ctx, -238, -30, 476, 60, 14);
  ctx.fill();
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 3;
  roundRect(ctx, -238, -30, 476, 60, 14);
  ctx.stroke();
  text(ctx, cover.badge, 0, -8, 23, PAPER, 'center', 900);
  text(ctx, cover.badgeSub, 0, 17, 15.5, '#ffd98a', 'center', 800);
  ctx.restore();

  // Title block.
  text(ctx, 'CURLING · ONE FOLD PER END', 46, 58, 19, GOLD, 'left', 900);
  ctx.save();
  ctx.font = displayFont(86);
  ctx.fillStyle = PAPER;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('FOLD', 42, 122);
  ctx.fillStyle = GOLD;
  ctx.fillText('THE SHEET', 42, 206);
  ctx.restore();
  wrapText(ctx, 'Fold the rink in half and every stone flips across the crease. Wide stones become counters. Counters vanish.', 46, 262, 420, 19, 'rgba(255,248,231,0.94)', 25);

  // Content numbers, counted from the data tables.
  const stats = [
    [counts.rinks, 'RINKS'],
    [counts.skips, 'SKIPS'],
    [counts.puzzles, 'PUZZLES'],
    [counts.stars, 'STARS'],
  ];
  stats.forEach(([n, label], i) => {
    const x = 46 + i * 108;
    panel(ctx, x, 336, 98, 76, 'rgba(255,248,231,0.96)');
    ctx.save();
    ctx.font = displayFont(40);
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(n), x + 49, 366);
    ctx.restore();
    text(ctx, label, x + 49, 396, 15, '#c8372d', 'center', 900);
  });

  panel(ctx, 46, 428, 424, 58);
  text(ctx, cover.scoreChip, 258, 447, 16.5, PAPER, 'center', 900);
  text(ctx, cover.rinkChip, 258, 471, 14, '#ffd98a', 'center', 800);

  // Giant foreground stone.
  drawStone(ctx, 182, 598, 128, 0, { angle: -0.42 });
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(296, 496, 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, '★', 296, 497, 30, INK, 'center', 900);
}

// Campaign ladder: 12 rink cards, 16 skips, puzzle star strip.
export function drawLadder(ctx, data) {
  const bg = ctx.createLinearGradient(0, 0, 0, 720);
  bg.addColorStop(0, '#123a5c');
  bg.addColorStop(1, '#071a30');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1280, 720);
  drawTopBar(ctx, {
    centre: 'THE TOUR — 12 RINKS · 16 SKIPS',
    right: `★ ${data.stars.total}/${data.stars.max}`,
  });
  text(ctx, 'RINKS — win a match on each for its star', 36, 92, 19, GOLD, 'left', 900);
  data.rinks.forEach((rink, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 36 + col * 216;
    const y = 112 + row * 104;
    panel(ctx, x, y, 204, 92, i === data.nextRink ? 'rgba(200,55,45,0.92)' : 'rgba(13,36,64,0.92)');
    drawHouse(ctx, x + 34, y + 46, 26, 17, rink);
    text(ctx, `${i + 1}. ${rink.name}`, x + 66, y + 24, rink.name.length > 17 ? 12.5 : 14.5, PAPER, 'left', 900);
    text(ctx, rink.town, x + 68, y + 46, 14, '#ffd98a', 'left', 700);
    text(ctx, data.progress.rinkStars[i] ? '★ WON' : i === data.nextRink ? 'NEXT MATCH' : 'locked in tour order', x + 68, y + 68, 13.5, data.progress.rinkStars[i] ? GOLD : 'rgba(255,248,231,0.75)', 'left', 800);
  });
  text(ctx, 'SKIP LADDER — weakest to The Creasekeeper', 716, 92, 19, GOLD, 'left', 900);
  data.skips.forEach((skip, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 716 + col * 268;
    const y = 112 + row * 52;
    panel(ctx, x, y, 256, 44, i === data.nextSkip ? 'rgba(200,55,45,0.92)' : 'rgba(13,36,64,0.85)');
    ctx.fillStyle = skip.colour;
    ctx.beginPath();
    ctx.arc(x + 24, y + 22, 13, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, `${i + 1}`, x + 24, y + 22, 14, PAPER, 'center', 900);
    text(ctx, skip.name, x + 46, y + 15, 16, PAPER, 'left', 900);
    text(ctx, data.progress.skipsBeaten[i] ? 'BEATEN' : `skill ${Math.round(skip.skill * 100)}`, x + 46, y + 33, 13, data.progress.skipsBeaten[i] ? GOLD : 'rgba(255,248,231,0.7)', 'left', 800);
  });
  panel(ctx, 36, 540, 1208, 74);
  text(ctx, `FOLD PUZZLES — ${data.stars.puzzle}/${data.puzzleCount} stars`, 56, 564, 18, GOLD, 'left', 900);
  for (let i = 0; i < data.puzzleCount; i++) {
    const x = 56 + i * 49;
    ctx.fillStyle = data.progress.puzzleStars[i] ? GOLD : 'rgba(255,248,231,0.22)';
    ctx.beginPath();
    ctx.arc(x + 16, 592, 15, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, String(i + 1), x + 16, 592, 13, data.progress.puzzleStars[i] ? INK : PAPER, 'center', 900);
  }
  text(ctx, `★ ${data.stars.total} of ${data.stars.max} — 24 puzzle stars + 12 rink stars`, 1224, 564, 16, PAPER, 'right', 800);
}
