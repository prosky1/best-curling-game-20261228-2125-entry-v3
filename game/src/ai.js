// The rival skip: reads the house, picks a shot (draw, guard, take-out or
// freeze), and folds once per end when a crease clearly gains points.
// Skill tightens the error on every choice; nothing here is scripted.

import { SHEET } from './data.js';
import { bestFold, distanceToTee, inHouse, scorePositions } from './fold.js';
import { powerForDistance } from './physics.js';

// Small deterministic-friendly random helpers; the caller passes Math.random
// in play and a seeded generator in tests.
export function gaussian(rand) {
  let u = 0;
  let v = 0;
  while (u === 0) u = rand();
  while (v === 0) v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function aimAt(tx, ty) {
  return (Math.atan2(tx, ty - SHEET.hackY) * 180) / Math.PI;
}

// Choose the AI's delivery. Returns {kind, angle, power, curl, target} where
// angle is degrees off the centre line and power is release speed.
export function chooseAiShot(stones, rink, skip, stonesLeftForAi, rand) {
  const live = stones.filter((s) => !s.out);
  const mine = live.filter((s) => s.team === 1 && inHouse(s.x, s.y));
  const theirs = live
    .filter((s) => s.team === 0 && inHouse(s.x, s.y))
    .sort((a, b) => distanceToTee(a.x, a.y) - distanceToTee(b.x, b.y));
  const score = scorePositions(stones);
  const err = 1.15 - skip.skill; // 0.81 for the weakest skip, 0.19 for the best
  let kind = 'draw';
  let tx = 0;
  let ty = SHEET.houseY;
  let weight = 1; // fraction of the way the stone is meant to travel

  if (theirs.length > 0 && score.team === 0 && skip.skill > 0.42) {
    // Rival is counting: take out their shot stone, harder with skill.
    kind = 'take-out';
    tx = theirs[0].x;
    ty = theirs[0].y;
    weight = 1.16 + skip.skill * 0.22;
  } else if (mine.length > 0 && score.team === 1 && stonesLeftForAi > 2) {
    // Counting already: guard the front of the house.
    kind = 'guard';
    tx = mine[0].x * 0.7;
    ty = SHEET.houseY - 2.9;
  } else if (theirs.length > 0 && mine.length === 0 && rand() < 0.35) {
    // Freeze onto their counter when a take-out looks buried.
    kind = 'freeze';
    tx = theirs[0].x;
    ty = theirs[0].y - SHEET.stoneR * 2.15;
  } else {
    // Draw to the button, offset a touch so guards matter.
    kind = 'draw';
    tx = (rand() - 0.5) * 0.7;
    ty = SHEET.houseY + (rand() - 0.5) * 0.8;
  }

  const dist = Math.hypot(tx, ty - SHEET.hackY);
  const curl = (rand() < 0.5 ? -1 : 1) * (0.6 + rand() * 0.9);
  // Aim off for the curl the stone will take on the way down.
  const curlAllowance = curl * 0.55 * rink.curl;
  const angle = aimAt(tx - curlAllowance, ty) + gaussian(rand) * err * 0.55;
  const power =
    powerForDistance(dist * weight, rink) * (1 + gaussian(rand) * err * 0.045) +
    (kind === 'take-out' ? 0.9 : 0);
  return { kind, angle, power: Math.max(3.4, Math.min(9.2, power)), curl, target: { x: tx, y: ty } };
}

// The AI folds before its delivery when a crease gains at least one point
// (two for weak skips, who need the gain to be obvious). Returns the preview
// to apply, or null to keep the fold in hand.
export function chooseAiFold(stones, creases, skip, foldsLeft) {
  if (foldsLeft <= 0) return null;
  const needed = skip.skill < 0.5 ? 2 : 1;
  return bestFold(stones, creases, 1, needed);
}
