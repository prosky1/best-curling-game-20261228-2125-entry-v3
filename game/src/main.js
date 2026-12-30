// FOLD THE SHEET — game orchestration: screens, match flow over 10 ends,
// 16 stones an end, one fold per team per end, the 12-rink tour against
// 16 named skips, and 24 fold puzzles. Physics in physics.js, the fold in
// fold.js, the rival in ai.js, painting in render.js and hud.js.

import { MATCH, PUZZLES, RINKS, SHEET, SKIPS, TEAM, contentCounts } from './data.js';
import { CREASES, applyFold, bestFold, creasesForEnd, inHouse, previewFold, scorePositions, signedScore } from './fold.js';
import { ANGLE_RANGE, CURL_RANGE, POWER_RANGE, anyMoving, deliver, makeStone, predictRest, stepStones, stoneSpeed } from './physics.js';
import { chooseAiFold, chooseAiShot } from './ai.js';
import { loadProgress, nextTourStop, recordMatchResult, recordPuzzleSolved, saveProgress, starCount } from './campaign.js';
import { judgePuzzle, nextUnsolvedPuzzle, setupPuzzle } from './puzzles.js';
import { FoldLedger } from './ledger.js';
import { drawAimGuide, drawBrush, drawBrushTrail, drawSheet, drawStone, makeView, roundRect } from './render.js';
import { GOLD, INK, NAVY, PAPER, drawButton, drawCover, drawLadder, drawLedgerPanel, drawScoreboard, drawTopBar, font, meter, panel, text, wrapText } from './hud.js';
import { setMuted, sfx } from './audio.js';

const W = 1280;
const H = 720;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const storage = {
  getItem: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  setItem: (k, v) => { try { localStorage.setItem(k, v); } catch { /* forgetful mode */ } },
};

const G = {
  screen: 'cover',
  t: 0,
  frozen: false,
  progress: loadProgress(storage),
  buttons: [],
  hoverId: null,
  mouse: { x: 0, y: 0, down: false },
  muted: false,
  match: null,
  puzzle: null,
  message: '',
};

const SHEET_RECT = { x: 330, y: 76, w: 380, h: 628 };
const view = makeView(SHEET_RECT);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ---------------------------------------------------------------- cover
function coverState() {
  const stop = nextTourStop(G.progress);
  const rink = stop.rink;
  // Real stones, real diagonal-crease preview: the badge counts what the
  // fold engine counts, and ghosts sit where the mirror puts them.
  const world = [
    { team: 0, x: 1.9, dy: 1.7 },
    { team: 0, x: 1.55, dy: 2.05 },
    { team: 0, x: 2.1, dy: 1.45 },
    { team: 1, x: -0.5, dy: 0.6 },
    { team: 1, x: -0.9, dy: -1.9 },
    { team: 0, x: 0.8, dy: -2.2 },
    { team: 0, x: -1.05, dy: -2.75 },
  ];
  const stones = world.map((s) => makeStone(s.team, s.x, SHEET.houseY + s.dy));
  const preview = previewFold(stones, CREASES[4], 0);
  const houseX = 905;
  const houseY = 295;
  const toScreen = (x, y) => ({ x: houseX + x * 105, y: houseY - (y - SHEET.houseY) * 58 });
  const drawn = [];
  const arrows = [];
  preview.moved.forEach((m, i) => {
    const from = toScreen(m.stone.x, m.stone.y);
    const to = toScreen(m.x, m.y);
    drawn.push({ ...from, r: 33, team: m.stone.team, ghost: false, angle: -0.5 + i * 0.35 });
    if (i < 4) {
      drawn.push({ ...to, r: 33, team: m.stone.team, ghost: true, angle: -0.5 + i * 0.35 });
      if (m.stone.team === 0) {
        arrows.push({ x1: from.x - 26, y1: from.y + 18, cx: (from.x + to.x) / 2 + 30, cy: Math.min(from.y, to.y) - 46, x2: to.x + 24, y2: to.y - 22 });
      }
    }
  });
  const stars = starCount(G.progress);
  return {
    rink,
    counts: contentCounts(),
    houseX,
    houseY,
    stones: drawn,
    arrows,
    badge: `+${preview.mineIntoHouse} STONES FLIP INTO THE HOUSE`,
    badgeSub: `rival counter flips out · swing ${preview.delta > 0 ? '+' : ''}${preview.delta} · one fold per end`,
    scoreChip: `END 7/${MATCH.ends} · HAMMER YOU · YOU 5–3 ${stop.skip.name.toUpperCase()}`,
    rinkChip: `RINK ${stop.rinkIndex + 1}/${RINKS.length} · ${rink.name.toUpperCase()}, ${rink.town.toUpperCase()} · ★ ${stars.total}/${stars.max}`,
    stop,
  };
}

// ---------------------------------------------------------------- match
function startMatch(rinkIndex, skipIndex) {
  const rink = RINKS[rinkIndex];
  const skip = SKIPS[skipIndex];
  G.match = {
    rinkIndex,
    skipIndex,
    rink,
    skip,
    end: 1,
    ends: MATCH.ends,
    score: [0, 0],
    endScores: [],
    hammer: 0,
    stones: [],
    thrown: [0, 0],
    turn: 1,
    phase: 'aim',
    aim: { angle: -1.2, power: 6.1, curl: 1 },
    charging: false,
    chargeDir: 1,
    sweepHeld: false,
    foldsLeft: [MATCH.foldsPerEndPerTeam, MATCH.foldsPerEndPerTeam],
    creases: creasesForEnd(1),
    selectedCrease: 0,
    ledger: new FoldLedger(),
    banner: '',
    bannerSub: '',
    timer: 0,
    delivered: null,
    aiFoldDecided: false,
    foldAnim: null,
    finished: false,
    recorded: false,
    lastShotKind: '',
  };
  beginEnd(1);
  G.screen = 'match';
  G.message = `End 1 at ${rink.name} vs ${skip.name}. You hold the hammer: last stone of the end.`;
}

function turnSequence(hammer) {
  const first = 1 - hammer;
  return Array.from({ length: MATCH.stonesPerEnd }, (_, i) => (i % 2 === 0 ? first : hammer));
}

function beginEnd(end) {
  const m = G.match;
  m.end = end;
  m.stones = [];
  m.thrown = [0, 0];
  m.foldsLeft = [MATCH.foldsPerEndPerTeam, MATCH.foldsPerEndPerTeam];
  m.creases = creasesForEnd(end);
  m.selectedCrease = 0;
  m.delivered = null;
  m.aiFoldDecided = false;
  m.turn = turnSequence(m.hammer)[0];
  m.phase = m.turn === 0 ? 'aim' : 'aiThink';
  m.timer = 0.9;
}

function stonesThrown(m) {
  return m.thrown[0] + m.thrown[1];
}

function deliverStone(team, angle, power, curl, kind) {
  const m = G.match;
  const stone = makeStone(team, 0, SHEET.hackY);
  stone.delivered = true;
  stone.angle = 0;
  deliver(stone, angle, power, curl);
  m.stones.push(stone);
  m.thrown[team]++;
  m.delivered = stone;
  m.lastShotKind = kind;
  m.phase = 'sliding';
  m.sweepHeld = false;
  sfx.deliver();
  G.message = team === 0
    ? 'Stone away — hold SPACE or mouse to sweep: longer slide, straighter line.'
    : `${m.skip.name} plays a ${kind}.`;
}

function afterStonesStop() {
  const m = G.match;
  for (const s of m.stones) s.delivered = false;
  m.delivered = null;
  if (stonesThrown(m) >= MATCH.stonesPerEnd) {
    finishEnd();
    return;
  }
  m.turn = turnSequence(m.hammer)[stonesThrown(m)];
  m.aiFoldDecided = false;
  if (m.turn === 0) {
    m.phase = 'aim';
    const live = bestFold(m.stones, m.creases, 0, 1);
    G.message = live && m.foldsLeft[0] > 0
      ? `Fold is live: ${live.crease.label} swings ${live.delta > 0 ? '+' : ''}${live.delta}. Press F to preview.`
      : 'Your stone. Aim with mouse or A/D, curl Q/E, hold to charge, release to throw.';
  } else {
    m.phase = 'aiThink';
    m.timer = 0.85;
    G.message = `${m.skip.name} is reading the house…`;
  }
}

function finishEnd() {
  const m = G.match;
  const result = scorePositions(m.stones);
  m.endScores.push(result);
  if (result.team >= 0) {
    m.score[result.team] += result.points;
    m.hammer = 1 - result.team; // hammer passes to the team that did not score
  }
  const who = result.team === 0 ? 'You score' : result.team === 1 ? `${m.skip.name} scores` : 'Blank end';
  m.banner = result.team === -1 ? 'BLANK END' : `${who.toUpperCase()} ${result.points}`;
  m.bannerSub = `End ${m.end} of ${m.ends} · You ${m.score[0]}–${m.score[1]} ${m.skip.name} · hammer ${m.hammer === 0 ? 'yours' : 'theirs'} next`;
  if (m.end >= m.ends) {
    m.finished = true;
    m.phase = 'finished';
    const won = m.score[0] > m.score[1];
    m.banner = won ? 'MATCH WON' : m.score[0] === m.score[1] ? 'MATCH DRAWN' : 'MATCH LOST';
    m.bannerSub = `Final: You ${m.score[0]}–${m.score[1]} ${m.skip.name} at ${m.rink.name}` +
      (won ? ` · rink star earned ★` : ' · the tour stop stays open');
    if (!m.recorded && !shotMode) {
      recordMatchResult(G.progress, m.rinkIndex, m.skipIndex, won);
      saveProgress(storage, G.progress);
      m.recorded = true;
    }
    if (won) sfx.score();
  } else {
    m.phase = 'endBanner';
    m.timer = 2.6;
  }
  G.message = m.bannerSub;
}

// ---------------------------------------------------------------- folds
// One fold animation shared by match and puzzle: stones glide from their
// real positions to the mirrored preview positions while the paper flap
// lifts; the fold is only applied to the stones when the animation lands.
function startFoldAnim(owner, stones, crease, team, after) {
  const preview = previewFold(stones, crease, team);
  owner.foldAnim = {
    crease,
    team,
    preview,
    t: 0,
    after,
    from: preview.moved.map((m) => ({ x: m.stone.x, y: m.stone.y })),
    to: preview.moved.map((m) => ({ x: m.x, y: m.y })),
    stones,
  };
  sfx.fold();
}

function foldAnimPositions(anim) {
  const ease = anim.t < 0.5 ? 2 * anim.t * anim.t : 1 - Math.pow(-2 * anim.t + 2, 2) / 2;
  const lift = Math.sin(Math.min(1, anim.t) * Math.PI);
  return anim.stones.map((s, i) => ({
    stone: s,
    x: anim.from[i].x + (anim.to[i].x - anim.from[i].x) * ease,
    y: anim.from[i].y + (anim.to[i].y - anim.from[i].y) * ease,
    scale: 1 + lift * 0.35,
  }));
}

function openFoldPreview() {
  const m = G.match;
  if (!m || m.phase !== 'aim' || m.foldsLeft[0] <= 0) return false;
  if (m.stones.every((s) => s.out)) {
    G.message = 'No stones on the sheet to fold yet — throw one first.';
    return false;
  }
  m.phase = 'foldPreview';
  const live = bestFold(m.stones, m.creases, 0, 1);
  m.selectedCrease = live ? m.creases.indexOf(live.crease) : 0;
  G.message = 'Fold preview: ghosts show where every stone lands. 1/2/3 pick a crease, ENTER folds, ESC cancels.';
  sfx.ui();
  return true;
}

function confirmPlayerFold() {
  const m = G.match;
  if (!m || m.phase !== 'foldPreview') return false;
  const crease = m.creases[m.selectedCrease];
  m.phase = 'foldAnim';
  startFoldAnim(m, m.stones, crease, 0, () => {
    const preview = applyFold(m.stones, crease, 0);
    m.foldsLeft[0]--;
    G.progress.foldsPlayed++;
    if (!shotMode) saveProgress(storage, G.progress);
    const entry = m.ledger.record({ end: m.end, team: 0, preview });
    m.foldAnim = null;
    m.phase = 'aim';
    G.message = `Folded on the ${crease.label}: ${entry.moved} stones flipped, swing ${entry.delta > 0 ? '+' : ''}${entry.delta}. Your throw still to come.`;
  });
  return true;
}

function aiTakeTurn() {
  const m = G.match;
  if (!m.aiFoldDecided) {
    m.aiFoldDecided = true;
    const fold = m.stones.some((s) => !s.out)
      ? chooseAiFold(m.stones, m.creases, m.skip, m.foldsLeft[1])
      : null;
    if (fold) {
      m.phase = 'foldAnim';
      const crease = fold.crease;
      startFoldAnim(m, m.stones, crease, 1, () => {
        const preview = applyFold(m.stones, crease, 1);
        m.foldsLeft[1]--;
        const entry = m.ledger.record({ end: m.end, team: 1, preview });
        m.foldAnim = null;
        m.phase = 'aiThink';
        m.timer = 0.7;
        G.message = `${m.skip.name} folds the ${crease.label}: ${entry.moved} stones flipped, swing ${entry.delta > 0 ? '+' : ''}${entry.delta} for them.`;
      });
      G.message = `${m.skip.name} calls for the fold…`;
      return;
    }
  }
  const shot = chooseAiShot(m.stones, m.rink, m.skip, MATCH.stonesPerTeam - m.thrown[1], Math.random);
  deliverStone(1, shot.angle, shot.power, shot.curl, shot.kind);
}

// ---------------------------------------------------------------- puzzle
function startPuzzle(index) {
  const setup = setupPuzzle(index);
  G.puzzle = {
    ...setup,
    rink: RINKS[index % RINKS.length],
    selectedCrease: 0,
    phase: 'choose',
    foldAnim: null,
    result: null,
    message: setup.puzzle.brief,
  };
  G.screen = 'puzzle';
}

function confirmPuzzleFold() {
  const p = G.puzzle;
  if (!p || p.phase !== 'choose') return false;
  const crease = p.creases[p.selectedCrease];
  p.phase = 'anim';
  startFoldAnim(p, p.stones, crease, 0, () => {
    applyFold(p.stones, crease, 0);
    p.foldAnim = null;
    p.result = judgePuzzle(p.puzzle, p.stones);
    p.phase = 'done';
    if (p.result.solved) {
      if (!shotMode) {
        recordPuzzleSolved(G.progress, p.index);
        saveProgress(storage, G.progress);
      }
      p.message = `Solved: ${p.result.points} points on the ${crease.label}. Star earned ★`;
      sfx.score();
    } else {
      p.message = `${p.result.points} of ${p.result.target} points. Another crease folds this house better — retry.`;
    }
  });
  return true;
}

// ---------------------------------------------------------------- update
function updateMatch(dt) {
  const m = G.match;
  if (!m) return;
  if (m.phase === 'aim' && m.charging) {
    m.aim.power += m.chargeDir * dt * 3.4;
    if (m.aim.power >= POWER_RANGE.max) { m.aim.power = POWER_RANGE.max; m.chargeDir = -1; }
    if (m.aim.power <= POWER_RANGE.min) { m.aim.power = POWER_RANGE.min; m.chargeDir = 1; }
  }
  if (m.phase === 'aiThink') {
    m.timer -= dt;
    if (m.timer <= 0) aiTakeTurn();
  }
  if (m.phase === 'foldAnim' && m.foldAnim) {
    m.foldAnim.t += dt / 0.95;
    if (m.foldAnim.t >= 1) {
      const after = m.foldAnim.after;
      after();
    }
  }
  if (m.phase === 'sliding') {
    const delivered = m.delivered;
    const aiSweep = delivered && delivered.team === 1 && stoneSpeed(delivered) < 2.6 && delivered.y < SHEET.houseY - 1.5;
    const sweeping = (delivered && delivered.team === 0 && m.sweepHeld) || aiSweep;
    m.sweepingNow = sweeping;
    if (sweeping && Math.random() < dt * 6) sfx.sweep();
    const timeScale = delivered && delivered.team === 1 ? 2.0 : 1.35;
    let remaining = dt * timeScale;
    while (remaining > 0) {
      const step = Math.min(remaining, 1 / 240);
      const events = stepStones(m.stones, step, m.rink, sweeping);
      for (const e of events) {
        if (e.type === 'hit') sfx.click(e.force);
        if (e.type === 'out') G.message = e.stone.team === 0 ? 'Your stone slides out — it counts for nothing.' : 'Rival stone out. The house is yours to take.';
      }
      remaining -= step;
    }
    for (const s of m.stones) if (s.moving) s.angle = (s.angle ?? 0) + s.spin * dt * 2.2;
    if (!anyMoving(m.stones)) afterStonesStop();
  }
  if (m.phase === 'endBanner') {
    m.timer -= dt;
    if (m.timer <= 0) {
      beginEnd(m.end + 1);
      G.message = `End ${m.end} of ${m.ends}. Creases this end: ${m.creases.map((c) => c.short).join(' · ')}. Hammer ${m.hammer === 0 ? 'yours' : 'theirs'}.`;
    }
  }
}

function updatePuzzle(dt) {
  const p = G.puzzle;
  if (!p) return;
  if (p.phase === 'anim' && p.foldAnim) {
    p.foldAnim.t += dt / 0.95;
    if (p.foldAnim.t >= 1) p.foldAnim.after();
  }
}

// ---------------------------------------------------------------- drawing
function drawStonesOnSheet(stones, opts = {}) {
  const positions = opts.positions ?? stones.filter((s) => !s.out).map((s) => ({ stone: s, x: s.x, y: s.y, scale: 1 }));
  for (const p of positions) {
    if (p.stone.out && !opts.positions) continue;
    drawStone(ctx, view.px(p.x), view.py(p.y), view.stoneR * (p.scale ?? 1), p.stone.team, { angle: p.stone.angle ?? -0.5 });
  }
}

function drawGhostPreview(stones, crease, team) {
  const preview = previewFold(stones, crease, team);
  ctx.save();
  ctx.strokeStyle = 'rgba(214,144,0,0.65)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 6]);
  for (const m of preview.moved) {
    if (m.stone.out) continue;
    ctx.beginPath();
    ctx.moveTo(view.px(m.stone.x), view.py(m.stone.y));
    ctx.lineTo(view.px(m.x), view.py(m.y));
    ctx.stroke();
  }
  ctx.restore();
  for (const m of preview.moved) {
    if (m.stone.out || m.out) continue;
    drawStone(ctx, view.px(m.x), view.py(m.y), view.stoneR, m.stone.team, { ghost: true, angle: -0.5 });
  }
  return preview;
}

function drawHouseCam(x, y, w, h, stones, ghostPreview) {
  panel(ctx, x, y, w, h);
  const score = scorePositions(stones);
  const counting = score.team === -1 ? 'house empty' : `${score.team === 0 ? 'YOU count' : 'RIVAL counts'} ${score.points}`;
  text(ctx, 'HOUSE CAM', x + 16, y + 22, 16, GOLD, 'left', 900);
  text(ctx, counting, x + w - 16, y + 22, 16, PAPER, 'right', 900);
  const cx = x + w / 2;
  const cy = y + h / 2 + 18;
  ctx.save();
  roundRect(ctx, x + 10, y + 40, w - 20, h - 52, 12);
  ctx.clip();
  ctx.fillStyle = '#e8f3f9';
  ctx.fillRect(x + 10, y + 40, w - 20, h - 52);
  const rink = G.match ? G.match.rink : RINKS[0];
  drawHouseCamRings(cx, cy, rink);
  const sx = 96;
  const sy = 42;
  if (ghostPreview) {
    for (const m of ghostPreview.moved) {
      if (m.stone.out || m.out) continue;
      drawStone(ctx, cx + m.x * sx, cy - (m.y - SHEET.houseY) * sy, 17.5, m.stone.team, { ghost: true, angle: -0.5 });
    }
  }
  for (const s of stones) {
    if (s.out) continue;
    const px = cx + s.x * sx;
    const py = cy - (s.y - SHEET.houseY) * sy;
    if (px < x || px > x + w || py < y + 30 || py > y + h) continue;
    drawStone(ctx, px, py, 17.5, s.team, { angle: s.angle ?? -0.5 });
  }
  ctx.restore();
}

function drawHouseCamRings(cx, cy, rink) {
  const rings = [[1, rink.ringA], [0.66, '#f7fbfd'], [0.4, rink.ringB], [0.16, '#f7fbfd']];
  for (const [scale, colour] of rings) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 184 * scale, 80 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = rink.trim;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 6, 4, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawMatch() {
  const m = G.match;
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, W, H);
  const stars = starCount(G.progress);
  drawTopBar(ctx, {
    centre: `END ${Math.min(m.end, m.ends)}/${m.ends} · RINK ${m.rinkIndex + 1}/${RINKS.length} ${m.rink.name.toUpperCase()}`,
    right: `YOU ${m.score[0]}–${m.score[1]} ${m.skip.name.split(' ').slice(-1)[0].toUpperCase()} · ★ ${stars.total}/${stars.max}`,
  });

  const previewCrease = m.phase === 'foldPreview' ? m.creases[m.selectedCrease] : null;
  drawSheet(ctx, view, m.rink, {
    creases: m.phase === 'foldPreview' || m.phase === 'aim' ? m.creases : null,
    selectedCrease: previewCrease,
    foldAnim: m.foldAnim,
  });
  if (m.delivered && m.phase === 'sliding') drawBrushTrail(ctx, view, m.delivered);
  let ghostPreview = null;
  if (previewCrease) ghostPreview = drawGhostPreview(m.stones, previewCrease, 0);
  if (m.foldAnim) drawStonesOnSheet(m.stones, { positions: foldAnimPositions(m.foldAnim) });
  else drawStonesOnSheet(m.stones);
  if (m.phase === 'aim') {
    drawAimGuide(ctx, view, predictRest(m.aim.angle, m.aim.power, m.aim.curl, m.rink), 0);
    drawStone(ctx, view.px(0), view.py(SHEET.hackY), view.stoneR, 0, { angle: -0.5 });
  }
  if (m.phase === 'sliding' && m.delivered && !m.delivered.out) {
    drawBrush(ctx, view.px(m.delivered.x), view.py(m.delivered.y), view.stoneR, G.t, m.sweepingNow);
    if (m.sweepingNow) text(ctx, 'SWEEPING!', view.px(m.delivered.x), view.py(m.delivered.y) - 52, 19, '#c8372d', 'center', 900);
  }
  text(ctx, `stones ${stonesThrown(m)}/${MATCH.stonesPerEnd} · hammer ${m.hammer === 0 ? 'YOU' : 'RIVAL'}`, SHEET_RECT.x + SHEET_RECT.w / 2, SHEET_RECT.y + SHEET_RECT.h - 14, 14.5, INK, 'center', 800);

  // Left control panel.
  panel(ctx, 18, 76, 292, 628);
  const turnLabel = m.finished ? 'MATCH OVER' : m.turn === 0 ? 'YOUR SHOT' : `${m.skip.name.toUpperCase()} TO PLAY`;
  text(ctx, turnLabel, 38, 106, 21, GOLD, 'left', 900);
  text(ctx, `vs ${m.skip.name} · skill ${Math.round(m.skip.skill * 100)}`, 38, 132, 15, PAPER, 'left', 700);
  text(ctx, m.skip.style.trim(), 38, 154, 14, 'rgba(255,248,231,0.75)', 'left', 600);
  meter(ctx, 38, 188, 252, 'AIM  A/D or mouse', (m.aim.angle - ANGLE_RANGE.min) / (ANGLE_RANGE.max - ANGLE_RANGE.min), '#2e86ab', `${m.aim.angle.toFixed(1)}°`);
  meter(ctx, 38, 240, 252, 'POWER  hold + release', (m.aim.power - POWER_RANGE.min) / (POWER_RANGE.max - POWER_RANGE.min), '#c8372d', m.aim.power.toFixed(1));
  meter(ctx, 38, 292, 252, 'CURL  Q/E or wheel', (m.aim.curl - CURL_RANGE.min) / (CURL_RANGE.max - CURL_RANGE.min), GOLD, m.aim.curl > 0.05 ? `right ${m.aim.curl.toFixed(1)}` : m.aim.curl < -0.05 ? `left ${Math.abs(m.aim.curl).toFixed(1)}` : 'straight');
  panel(ctx, 38, 336, 252, 74, m.foldsLeft[0] > 0 ? 'rgba(200,55,45,0.9)' : 'rgba(90,106,120,0.9)');
  text(ctx, m.foldsLeft[0] > 0 ? 'FOLD READY — press F' : 'FOLD SPENT THIS END', 164, 358, 17, PAPER, 'center', 900);
  text(ctx, `creases: ${m.creases.map((c) => c.short).join(' · ')}`, 164, 384, 13, '#ffd98a', 'center', 800);
  text(ctx, `rival fold: ${m.foldsLeft[1] > 0 ? 'still in hand' : 'spent'}`, 164, 402, 13.5, 'rgba(255,248,231,0.85)', 'center', 700);
  wrapText(ctx, G.message, 38, 438, 252, 15.5, PAPER, 21);
  text(ctx, 'SPACE sweep', 232, 682, 13, 'rgba(255,248,231,0.65)', 'center', 700);

  drawScoreboard(ctx, 730, 76, 532, m, m.skip.name);
  drawLedgerPanel(ctx, 730, 206, 532, 196, m.ledger);
  drawHouseCam(730, 414, 532, 290, m.stones, ghostPreview);

  if (previewCrease && ghostPreview) {
    panel(ctx, 352, 512, 336, 92, 'rgba(200,55,45,0.94)');
    text(ctx, `FOLD THE ${previewCrease.label}?`, 520, 536, 20, PAPER, 'center', 900);
    text(ctx, `${ghostPreview.mineIntoHouse} of yours flip in · ${ghostPreview.theirsOutOfHouse} rival out · swing ${ghostPreview.delta > 0 ? '+' : ''}${ghostPreview.delta}`, 520, 564, 15.5, '#ffd98a', 'center', 800);
    text(ctx, `score now ${ghostPreview.before} → after fold ${ghostPreview.after}`, 520, 586, 14.5, PAPER, 'center', 700);
  }
  if (m.phase === 'endBanner' || m.phase === 'finished') {
    panel(ctx, 330, 300, 620, 128, 'rgba(13,36,64,0.96)');
    ctx.save();
    ctx.font = font(44, 900);
    ctx.fillStyle = GOLD;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(m.banner, 640, 344);
    ctx.restore();
    text(ctx, m.bannerSub, 640, 392, 17, PAPER, 'center', 800);
  }
}

function drawPuzzle() {
  const p = G.puzzle;
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, W, H);
  const stars = starCount(G.progress);
  drawTopBar(ctx, {
    centre: `FOLD PUZZLE ${p.index + 1}/${PUZZLES.length} — ${p.puzzle.name.toUpperCase()}`,
    right: `TARGET ${p.puzzle.target} · ★ ${stars.total}/${stars.max}`,
  });
  const crease = p.creases[p.selectedCrease];
  drawSheet(ctx, view, p.rink, { creases: p.creases, selectedCrease: crease, foldAnim: p.foldAnim });
  let ghostPreview = null;
  if (p.phase === 'choose') ghostPreview = drawGhostPreview(p.stones, crease, 0);
  if (p.foldAnim) drawStonesOnSheet(p.stones, { positions: foldAnimPositions(p.foldAnim) });
  else drawStonesOnSheet(p.stones);

  panel(ctx, 18, 76, 292, 628);
  text(ctx, p.puzzle.name.toUpperCase(), 38, 108, 21, GOLD, 'left', 900);
  text(ctx, `Puzzle ${p.index + 1} of ${PUZZLES.length} · target ${p.puzzle.target} points`, 38, 136, 15, PAPER, 'left', 800);
  wrapText(ctx, p.puzzle.brief, 38, 168, 252, 16, PAPER, 22);
  panel(ctx, 38, 244, 252, 84, 'rgba(200,55,45,0.9)');
  text(ctx, 'ONE FOLD. THAT’S THE PUZZLE.', 164, 268, 16, PAPER, 'center', 900);
  text(ctx, `start score ${p.startScore} · target ${p.puzzle.target}`, 164, 296, 15, '#ffd98a', 'center', 800);
  wrapText(ctx, p.message, 38, 356, 252, 15.5, PAPER, 21);
  text(ctx, '1/2/3 crease · ENTER fold · ESC back', 164, 690, 13.5, 'rgba(255,248,231,0.65)', 'center', 700);

  panel(ctx, 730, 76, 532, 300);
  text(ctx, 'CREASE PREVIEW', 746, 102, 17, GOLD, 'left', 900);
  if (ghostPreview) {
    const rows = [
      ['Crease', crease.label],
      ['Your stones flipping into the house', String(ghostPreview.mineIntoHouse)],
      ['Rival stones flipping out', String(ghostPreview.theirsOutOfHouse)],
      ['Stones mirrored in total', String(ghostPreview.stonesMoved)],
      ['Score before → after', `${ghostPreview.before} → ${ghostPreview.after}`],
      ['Target', `${p.puzzle.target} points ${ghostPreview.after >= p.puzzle.target ? '— this crease solves it' : ''}`],
    ];
    rows.forEach(([k, v], i) => {
      text(ctx, k, 746, 140 + i * 38, 16, 'rgba(255,248,231,0.85)', 'left', 650);
      text(ctx, v, 1246, 140 + i * 38, 17, PAPER, 'right', 900);
    });
  } else if (p.result) {
    text(ctx, p.result.solved ? '★ SOLVED' : 'NOT QUITE', 996, 160, 40, p.result.solved ? GOLD : PAPER, 'center', 900);
    text(ctx, `${p.result.points} points · target ${p.result.target}`, 996, 212, 20, PAPER, 'center', 800);
    wrapText(ctx, p.message, 770, 262, 452, 17, PAPER, 24, 'left');
  }
  drawHouseCam(730, 392, 532, 312, p.stones, ghostPreview);
}

// ---------------------------------------------------------------- buttons
function buildButtons() {
  const b = [];
  const add = (id, x, y, w, h, label, sub, opts = {}) => b.push({ id, x, y, w, h, label, sub, ...opts });
  if (G.screen === 'cover') {
    const stop = nextTourStop(G.progress);
    add('play', 500, 618, 252, 64, 'PLAY MATCH', `rink ${stop.rinkIndex + 1}/12 vs ${stop.skip.name}`, { accent: true, fontSize: 23 });
    add('puzzles', 766, 618, 252, 64, 'FOLD PUZZLES', `${PUZZLES.length} houses, one fold each`, { fontSize: 23 });
    add('ladder', 1032, 618, 226, 64, 'THE TOUR', `${RINKS.length} rinks · ${SKIPS.length} skips`, { fontSize: 23 });
  } else if (G.screen === 'ladder') {
    add('cover', 36, 632, 220, 60, 'COVER', null);
    add('play', 530, 632, 252, 60, 'PLAY NEXT MATCH', null, { accent: true });
    add('puzzles', 1024, 632, 220, 60, 'PUZZLES', null);
  } else if (G.screen === 'match') {
    const m = G.match;
    if (m.phase === 'aim') {
      add('throw', 38, 532, 252, 56, 'THROW STONE', 'or hold + release on the sheet', { accent: true });
      add('fold', 38, 598, 252, 56, 'FOLD THE SHEET', m.foldsLeft[0] > 0 ? 'once this end · press F' : 'spent this end', { disabled: m.foldsLeft[0] <= 0 });
    } else if (m.phase === 'foldPreview') {
      m.creases.forEach((c, i) => {
        add(`crease${i}`, 38, 520 + i * 52, 252, 44, `${i + 1} · ${c.label}`, null, { accent: i === m.selectedCrease, fontSize: 18 });
      });
      add('confirmFold', 352, 618, 250, 60, 'FOLD IT', 'every stone mirrors', { accent: true });
      add('cancelFold', 618, 618, 180, 60, 'CANCEL', null);
    } else if (m.phase === 'sliding') {
      add('sweep', 38, 560, 252, 72, m.sweepHeld ? 'SWEEPING…' : 'HOLD TO SWEEP', 'or hold SPACE', { accent: m.sweepHeld });
    } else if (m.phase === 'finished') {
      add('rematch', 400, 470, 220, 60, 'REMATCH', null, { accent: true });
      add('ladder', 640, 470, 220, 60, 'THE TOUR', null);
      add('cover', 530, 546, 220, 56, 'COVER', null);
    }
    if (m.phase !== 'finished') add('cover', 38, 668, 120, 28, 'MENU', null, { fontSize: 14 });
  } else if (G.screen === 'puzzle') {
    const p = G.puzzle;
    if (p.phase === 'choose') {
      p.creases.forEach((c, i) => {
        add(`pcrease${i}`, 38, 470 + i * 52, 252, 44, `${i + 1} · ${c.label}`, null, { accent: i === p.selectedCrease, fontSize: 18 });
      });
      add('confirmPuzzle', 352, 618, 250, 60, 'FOLD IT', `target ${p.puzzle.target} points`, { accent: true });
      add('cover', 618, 618, 180, 60, 'COVER', null);
    } else if (p.phase === 'done') {
      add('retryPuzzle', 38, 540, 252, 56, 'RETRY', null);
      add('nextPuzzle', 352, 618, 250, 60, 'NEXT PUZZLE', null, { accent: true });
      add('cover', 618, 618, 180, 60, 'COVER', null);
    }
  }
  return b.filter((x) => !x.hidden);
}

function dispatch(id) {
  const stop = nextTourStop(G.progress);
  if (id === 'play') startMatch(stop.rinkIndex, stop.skipIndex);
  else if (id === 'puzzles') startPuzzle(nextUnsolvedPuzzle(G.progress));
  else if (id === 'ladder') G.screen = 'ladder';
  else if (id === 'cover') { G.screen = 'cover'; }
  else if (id === 'throw') throwPlayerStone();
  else if (id === 'fold') openFoldPreview();
  else if (id === 'confirmFold') confirmPlayerFold();
  else if (id === 'cancelFold') { G.match.phase = 'aim'; G.message = 'Fold kept in hand. Your throw.'; }
  else if (id.startsWith('crease')) { G.match.selectedCrease = Number(id.slice(6)); sfx.ui(); }
  else if (id.startsWith('pcrease')) { G.puzzle.selectedCrease = Number(id.slice(7)); sfx.ui(); }
  else if (id === 'confirmPuzzle') confirmPuzzleFold();
  else if (id === 'retryPuzzle') startPuzzle(G.puzzle.index);
  else if (id === 'nextPuzzle') startPuzzle(nextUnsolvedPuzzle(G.progress, G.puzzle.index + 1));
  else if (id === 'rematch') startMatch(G.match.rinkIndex, G.match.skipIndex);
  else if (id === 'sweep') { /* hold handled on pointer down/up */ }
  else return;
  sfx.ui();
}

function throwPlayerStone() {
  const m = G.match;
  if (!m || m.phase !== 'aim') return false;
  m.charging = false;
  deliverStone(0, m.aim.angle, m.aim.power, m.aim.curl, 'draw');
  return true;
}

// ---------------------------------------------------------------- input
function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * W,
    y: ((event.clientY - rect.top) / rect.height) * H,
  };
}

function buttonAt(x, y) {
  return G.buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h && !b.disabled);
}

canvas.addEventListener('pointermove', (event) => {
  const p = canvasPos(event);
  G.mouse.x = p.x;
  G.mouse.y = p.y;
  const b = buttonAt(p.x, p.y);
  G.hoverId = b ? b.id : null;
  canvas.style.cursor = b ? 'pointer' : 'default';
  const m = G.match;
  if (G.screen === 'match' && m && m.phase === 'aim' && p.x >= SHEET_RECT.x && p.x <= SHEET_RECT.x + SHEET_RECT.w) {
    const wx = (p.x - (SHEET_RECT.x + SHEET_RECT.w / 2)) / view.sx;
    m.aim.angle = clamp((Math.atan2(wx, SHEET.houseY) * 180) / Math.PI, ANGLE_RANGE.min, ANGLE_RANGE.max);
  }
});

canvas.addEventListener('pointerdown', (event) => {
  const p = canvasPos(event);
  G.mouse.down = true;
  const b = buttonAt(p.x, p.y);
  if (b) {
    if (b.id === 'sweep' && G.match) G.match.sweepHeld = true;
    else dispatch(b.id);
    return;
  }
  const m = G.match;
  if (G.screen === 'match' && m) {
    if (m.phase === 'aim' && p.x >= SHEET_RECT.x && p.x <= SHEET_RECT.x + SHEET_RECT.w) {
      m.charging = true;
      m.chargeDir = 1;
    } else if (m.phase === 'sliding') {
      m.sweepHeld = true;
    }
  }
});

window.addEventListener('pointerup', () => {
  G.mouse.down = false;
  const m = G.match;
  if (G.screen === 'match' && m) {
    if (m.phase === 'aim' && m.charging) throwPlayerStone();
    m.sweepHeld = false;
  }
});

canvas.addEventListener('wheel', (event) => {
  const m = G.match;
  if (G.screen === 'match' && m && m.phase === 'aim') {
    event.preventDefault();
    m.aim.curl = clamp(m.aim.curl + (event.deltaY > 0 ? -0.2 : 0.2), CURL_RANGE.min, CURL_RANGE.max);
  }
}, { passive: false });

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') {
    G.muted = !G.muted;
    setMuted(G.muted);
    return;
  }
  const m = G.match;
  if (G.screen === 'cover') {
    if (key === 'enter' || key === ' ') dispatch('play');
    if (key === 'p') dispatch('puzzles');
    if (key === 'l') dispatch('ladder');
    return;
  }
  if (G.screen === 'ladder') {
    if (key === 'escape') G.screen = 'cover';
    if (key === 'enter') dispatch('play');
    return;
  }
  if (G.screen === 'puzzle') {
    const p = G.puzzle;
    if (key === 'escape') G.screen = 'cover';
    if (p.phase === 'choose') {
      if (['1', '2', '3'].includes(key)) p.selectedCrease = Number(key) - 1;
      if (key === 'enter' || key === 'f') confirmPuzzleFold();
    } else if (p.phase === 'done' && key === 'enter') dispatch('nextPuzzle');
    return;
  }
  if (G.screen !== 'match' || !m) return;
  if (key === 'escape') {
    if (m.phase === 'foldPreview') dispatch('cancelFold');
    else G.screen = 'cover';
    return;
  }
  if (m.phase === 'aim') {
    if (key === 'a' || key === 'arrowleft') m.aim.angle = clamp(m.aim.angle - 0.3, ANGLE_RANGE.min, ANGLE_RANGE.max);
    if (key === 'd' || key === 'arrowright') m.aim.angle = clamp(m.aim.angle + 0.3, ANGLE_RANGE.min, ANGLE_RANGE.max);
    if (key === 'w' || key === 'arrowup') m.aim.power = clamp(m.aim.power + 0.15, POWER_RANGE.min, POWER_RANGE.max);
    if (key === 's' || key === 'arrowdown') m.aim.power = clamp(m.aim.power - 0.15, POWER_RANGE.min, POWER_RANGE.max);
    if (key === 'q') m.aim.curl = clamp(m.aim.curl - 0.25, CURL_RANGE.min, CURL_RANGE.max);
    if (key === 'e') m.aim.curl = clamp(m.aim.curl + 0.25, CURL_RANGE.min, CURL_RANGE.max);
    if (key === 'f') openFoldPreview();
    if (key === 'enter') throwPlayerStone();
    if (key === ' ' && !event.repeat) { m.charging = true; m.chargeDir = 1; event.preventDefault(); }
  } else if (m.phase === 'foldPreview') {
    if (['1', '2', '3'].includes(key)) m.selectedCrease = Number(key) - 1;
    if (key === 'enter' || key === 'f') confirmPlayerFold();
  } else if (m.phase === 'sliding') {
    if (key === ' ' || key === 'shift') { m.sweepHeld = true; event.preventDefault(); }
  }
});

window.addEventListener('keyup', (event) => {
  const m = G.match;
  if (!m) return;
  if (event.key === ' ') {
    if (m.phase === 'aim' && m.charging) throwPlayerStone();
    m.sweepHeld = false;
  }
  if (event.key.toLowerCase() === 'shift') m.sweepHeld = false;
});

// ---------------------------------------------------------------- shots
// Deterministic staged states for screenshots (?shot=cover|play|fold|ladder),
// built from the same state the game itself produces in play.
function stageShot(name) {
  G.frozen = true;
  if (name === 'cover') {
    G.screen = 'cover';
  } else if (name === 'ladder') {
    G.progress.rinkStars = RINKS.map((_, i) => i < 3);
    G.progress.puzzleStars = PUZZLES.map((_, i) => i < 9);
    G.progress.skipsBeaten = SKIPS.map((_, i) => i < 4);
    G.screen = 'ladder';
  } else if (name === 'play' || name === 'fold') {
    startMatch(2, 4);
    const m = G.match;
    m.end = 7;
    m.score = [5, 3];
    m.endScores = [
      { team: 0, points: 2 }, { team: 1, points: 1 }, { team: 0, points: 1 },
      { team: 1, points: 2 }, { team: 0, points: 2 }, { team: -1, points: 0 },
    ];
    m.hammer = 0;
    m.creases = creasesForEnd(7);
    const placed = name === 'fold'
      ? [[0, 1.9, 1.7], [0, 1.55, 2.05], [0, 2.1, 1.45], [1, -0.5, 0.6], [1, -0.9, -1.9], [0, 0.8, -2.2], [1, 0.35, -0.4]]
      : [[0, 0.3, 0.5], [1, -0.45, 0.15], [0, -0.8, -0.7], [1, 0.85, -1.1], [0, -0.25, 1.15], [1, 1.25, 0.65]];
    m.stones = placed.map(([team, x, dy]) => {
      const s = makeStone(team, x, SHEET.houseY + dy);
      s.angle = -0.4;
      return s;
    });
    m.thrown = [4, 3];
    // Ledger entries from real previews, as earlier ends would have left.
    const dummy = [makeStone(0, -1.95, SHEET.houseY + 0.5), makeStone(1, 0.35, SHEET.houseY + 0.2)];
    m.ledger.record({ end: 3, team: 0, preview: previewFold(dummy, CREASES[0], 0) });
    const dummy2 = [makeStone(1, 0.2, SHEET.houseY + 2.6), makeStone(0, 0.3, SHEET.houseY + 0.2)];
    m.ledger.record({ end: 5, team: 1, preview: previewFold(dummy2, CREASES[2], 1) });
    if (name === 'fold') {
      m.turn = 0;
      m.phase = 'foldPreview';
      m.selectedCrease = 2; // diagonal
      m.foldsLeft = [1, 1];
      G.message = 'Ghosts show the mirror. Confirm and the sheet folds: +3 in, rival counter out.';
    } else {
      const stone = makeStone(0, -0.55, 13.6);
      stone.delivered = true;
      stone.moving = true;
      stone.vx = 0.22;
      stone.vy = 3.1;
      stone.spin = 1.2;
      stone.angle = 0.6;
      stone.trail = Array.from({ length: 26 }, (_, i) => ({
        x: -0.85 + i * 0.012,
        y: 6.4 + i * 0.29,
        swept: i > 12,
      }));
      m.stones.push(stone);
      m.delivered = stone;
      m.thrown = [5, 3];
      m.turn = 0;
      m.phase = 'sliding';
      m.sweepHeld = true;
      m.sweepingNow = true;
      m.foldsLeft = [1, 0];
      m.aim = { angle: -1.4, power: 6.4, curl: 1.2 };
      G.message = 'Sweeping bends the line straight and stretches the slide toward the button.';
    }
  }
}

// ---------------------------------------------------------------- loop
function draw() {
  if (G.screen === 'cover') {
    drawCover(ctx, coverState());
    drawBrush(ctx, 768, 424, 24, G.t, true);
  } else if (G.screen === 'ladder') {
    const stop = nextTourStop(G.progress);
    drawLadder(ctx, {
      rinks: RINKS,
      skips: SKIPS,
      progress: G.progress,
      stars: starCount(G.progress),
      nextRink: stop.rinkIndex,
      nextSkip: stop.skipIndex,
      puzzleCount: PUZZLES.length,
    });
  } else if (G.screen === 'match') drawMatch();
  else if (G.screen === 'puzzle') drawPuzzle();
  G.buttons = buildButtons();
  for (const b of G.buttons) drawButton(ctx, b, G.hoverId === b.id);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!G.frozen) {
    G.t += dt;
    if (G.screen === 'match') updateMatch(dt);
    if (G.screen === 'puzzle') updatePuzzle(dt);
  } else {
    G.t += dt; // brush shimmer only; staged state stays put
  }
  draw();
  requestAnimationFrame(frame);
}

if (shotMode) stageShot(shotMode);
draw();
requestAnimationFrame(frame);

// Test hooks: the headless playtest drives the real game through these.
window.__foldGame = {
  counts: contentCounts(),
  state() {
    const m = G.match;
    return {
      screen: G.screen,
      phase: m ? m.phase : G.puzzle ? G.puzzle.phase : null,
      end: m ? m.end : null,
      score: m ? [...m.score] : null,
      thrown: m ? [...m.thrown] : null,
      foldsLeft: m ? [...m.foldsLeft] : null,
      stones: m ? m.stones.map((s) => ({ team: s.team, x: s.x, y: s.y, out: s.out })) : [],
      ledger: m ? m.ledger.entries.length : 0,
      signed: m ? signedScore(m.stones, 0) : null,
      message: G.message,
      puzzle: G.puzzle ? { index: G.puzzle.index, phase: G.puzzle.phase, result: G.puzzle.result } : null,
      stars: starCount(G.progress),
    };
  },
  startMatch,
  startPuzzle,
  throwPlayerStone,
  openFoldPreview,
  confirmPlayerFold,
  confirmPuzzleFold,
  selectCrease(i) {
    if (G.match) G.match.selectedCrease = i;
    if (G.puzzle) G.puzzle.selectedCrease = i;
  },
  setAim(angle, power, curl) {
    if (G.match) G.match.aim = { angle, power, curl };
  },
  setSweep(v) {
    if (G.match) G.match.sweepHeld = v;
  },
  game: G,
};
