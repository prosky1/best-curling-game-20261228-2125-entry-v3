// The fold: the one rule this game adds to curling. Once per end, each team
// may fold the sheet along one of three creases shown for that end. Every
// stone on the sheet mirrors across the crease line — x' = 2*crease - x for
// a vertical crease, and the same reflection for horizontal and diagonal
// creases — then the end is scored again from the new positions.
//
// Creases are offset from the tee. A crease through the button would keep
// every stone's distance to the button identical and change no score; an
// offset crease turns wide stones into counters and counters into removals.

import { SHEET } from './data.js';

const TEE = SHEET.houseY;

// Each crease: a point on the line and a unit direction along it.
// `label` is what the HUD and the fold ledger call it.
export const CREASES = [
  { id: 0, key: 'west', label: 'WEST CREASE', short: 'WEST', px: -1.1, py: TEE, dx: 0, dy: 1 },
  { id: 1, key: 'east', label: 'EAST CREASE', short: 'EAST', px: 1.1, py: TEE, dx: 0, dy: 1 },
  { id: 2, key: 'back', label: 'BACK CREASE', short: 'BACK', px: 0, py: TEE + 1.35, dx: 1, dy: 0 },
  { id: 3, key: 'front', label: 'FRONT CREASE', short: 'FRONT', px: 0, py: TEE - 1.35, dx: 1, dy: 0 },
  { id: 4, key: 'diag-ne', label: 'DIAGONAL CREASE', short: 'DIAGONAL', px: 0.95, py: TEE + 0.95, dx: Math.SQRT1_2, dy: -Math.SQRT1_2 },
  { id: 5, key: 'diag-sw', label: 'DIAGONAL CREASE', short: 'DIAGONAL', px: -0.95, py: TEE - 0.95, dx: Math.SQRT1_2, dy: -Math.SQRT1_2 },
];

// Three creases are shown each end, alternating sets so a match plans around
// different geometry end to end: odd ends west/back/diagonal-NE, even ends
// east/front/diagonal-SW.
export function creasesForEnd(endNumber) {
  return endNumber % 2 === 1 ? [CREASES[0], CREASES[2], CREASES[4]] : [CREASES[1], CREASES[3], CREASES[5]];
}

// The three creases a puzzle offers: the set that contains its solution.
export function creasesForPuzzle(puzzle) {
  return puzzle.solution % 2 === 0
    ? [CREASES[0], CREASES[2], CREASES[4]]
    : [CREASES[1], CREASES[3], CREASES[5]];
}

// Reflect one point across a crease line: p' = p - 2 * ((p - P) . N) * N,
// where N is the line's unit normal. For the west crease this is exactly
// x' = 2*(-1.1) - x, y' = y.
export function mirrorPoint(x, y, crease) {
  const nx = -crease.dy;
  const ny = crease.dx;
  const d = (x - crease.px) * nx + (y - crease.py) * ny;
  return { x: x - 2 * d * nx, y: y - 2 * d * ny };
}

export function distanceToTee(x, y) {
  return Math.hypot(x, y - TEE);
}

export function inHouse(x, y) {
  return distanceToTee(x, y) <= SHEET.houseR + SHEET.stoneR;
}

export function onSheet(x, y) {
  return Math.abs(x) <= SHEET.halfWidth + 0.05 && y >= SHEET.hackY - 1.2 && y <= SHEET.endY;
}

// Score an end from stone positions alone: the team with the closest stone
// in the house scores one per stone closer than the rival's best. This is
// the single scoring function for throws, folds, puzzles and the AI, so a
// fold preview can never disagree with the scoreboard.
export function scorePositions(stones) {
  const live = stones
    .filter((s) => !s.out && inHouse(s.x, s.y))
    .map((s) => ({ team: s.team, d: distanceToTee(s.x, s.y) }))
    .sort((a, b) => a.d - b.d);
  if (live.length === 0) return { team: -1, points: 0, counting: 0 };
  const winner = live[0].team;
  let points = 0;
  for (const s of live) {
    if (s.team !== winner) break;
    points++;
  }
  return { team: winner, points, counting: points };
}

// Signed score from one team's point of view: +points if they count,
// -points if the rival does, 0 for a blank.
export function signedScore(stones, team) {
  const s = scorePositions(stones);
  if (s.team === -1) return 0;
  return s.team === team ? s.points : -s.points;
}

// Preview a fold without touching the stones: where every stone would land,
// which would enter or leave the house, which would leave the sheet, and
// the score before and after. The ghost preview and the AI both read this.
export function previewFold(stones, crease, forTeam) {
  const before = signedScore(stones, forTeam);
  const moved = stones.map((s) => {
    if (s.out) return { stone: s, x: s.x, y: s.y, out: true, wasIn: false, nowIn: false };
    const m = mirrorPoint(s.x, s.y, crease);
    const out = !onSheet(m.x, m.y);
    return {
      stone: s,
      x: m.x,
      y: m.y,
      out,
      wasIn: inHouse(s.x, s.y),
      nowIn: !out && inHouse(m.x, m.y),
    };
  });
  const afterStones = moved.map((m) => ({ team: m.stone.team, x: m.x, y: m.y, out: m.out }));
  const after = signedScore(afterStones, forTeam);
  const tally = (team, pred) => moved.filter((m) => m.stone.team === team && pred(m)).length;
  return {
    crease,
    moved,
    before,
    after,
    delta: after - before,
    mineIntoHouse: tally(forTeam, (m) => !m.wasIn && m.nowIn),
    mineOutOfHouse: tally(forTeam, (m) => m.wasIn && !m.nowIn),
    theirsIntoHouse: tally(1 - forTeam, (m) => !m.wasIn && m.nowIn),
    theirsOutOfHouse: tally(1 - forTeam, (m) => m.wasIn && !m.nowIn),
    stonesMoved: moved.filter((m) => !m.stone.out).length,
    stonesLost: moved.filter((m) => m.out && !m.stone.out).length,
  };
}

// Apply a fold for real. Stones mirror, stones mirrored off the sheet are
// out, and any stones that land overlapping are eased apart along the line
// between them (the paper settles). Returns the preview that was applied,
// so the ledger records exactly what the preview promised.
export function applyFold(stones, crease, forTeam) {
  const preview = previewFold(stones, crease, forTeam);
  for (const m of preview.moved) {
    m.stone.x = m.x;
    m.stone.y = m.y;
    m.stone.vx = 0;
    m.stone.vy = 0;
    m.stone.out = m.out;
  }
  settleOverlaps(stones);
  return preview;
}

export function settleOverlaps(stones) {
  const live = stones.filter((s) => !s.out);
  const minDist = SHEET.stoneR * 2;
  for (let pass = 0; pass < 24; pass++) {
    let shifted = false;
    for (let i = 0; i < live.length; i++) {
      for (let j = i + 1; j < live.length; j++) {
        const a = live[i];
        const b = live[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d >= minDist) continue;
        if (d < 1e-6) {
          dx = 1;
          dy = 0;
          d = 1;
        }
        const push = (minDist - d) / 2 + 0.001;
        const ux = dx / d;
        const uy = dy / d;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
        shifted = true;
      }
    }
    if (!shifted) break;
  }
  for (const s of live) {
    if (!onSheet(s.x, s.y)) s.out = true;
  }
}

// The best fold available to a team right now, or null when no crease gains
// at least `minDelta`. The AI folds only on a clear gain; the HUD uses the
// same call to hint that a fold is live.
export function bestFold(stones, creases, forTeam, minDelta = 1) {
  let best = null;
  for (const crease of creases) {
    const p = previewFold(stones, crease, forTeam);
    if (p.delta >= minDelta && (best === null || p.delta > best.delta)) best = p;
  }
  return best;
}
