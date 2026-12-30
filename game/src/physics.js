// Stone physics: sliding friction, curl that grows as a stone slows,
// sweeping that stretches the slide and straightens the line, and elastic
// stone-on-stone collisions for take-outs, freezes and raises.

import { SHEET } from './data.js';
import { onSheet } from './fold.js';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    spin: 0, // -2..2, sign picks the curl direction
    out: false,
    moving: false,
    trail: [],
  };
}

export function stoneSpeed(s) {
  return Math.hypot(s.vx, s.vy);
}

// Deliver a stone from the hack. angleDeg is measured from the centre line,
// power is release speed in m/s, curl is -2..2 (negative bends left).
export function deliver(stone, angleDeg, power, curl) {
  const a = (angleDeg * Math.PI) / 180;
  stone.x = 0;
  stone.y = SHEET.hackY;
  stone.vx = Math.sin(a) * power;
  stone.vy = Math.cos(a) * power;
  stone.spin = curl;
  stone.out = false;
  stone.moving = true;
  stone.trail = [];
  return stone;
}

const BASE_FRICTION = 0.86; // m/s^2 on a neutral rink
const STOP_SPEED = 0.045;

// Advance every moving stone by dt seconds. `sweeping` is true while the
// player holds the brush down on the delivered stone; `rink` scales friction
// and curl. Returns events: {type:'hit', a, b, force} and {type:'out', stone}.
export function stepStones(stones, dt, rink, sweeping) {
  const events = [];
  const friction = BASE_FRICTION * rink.friction;
  for (const s of stones) {
    if (s.out || !s.moving) continue;
    const speed = stoneSpeed(s);
    if (speed <= STOP_SPEED) {
      s.vx = 0;
      s.vy = 0;
      s.moving = false;
      continue;
    }
    const swept = sweeping && s.delivered;
    const decel = friction * (swept ? 0.62 : 1);
    // Curl: lateral acceleration perpendicular to travel, stronger as the
    // stone slows (that late bend is the whole sport). Sweeping straightens.
    const curlAccel = s.spin * 0.16 * rink.curl * (swept ? 0.45 : 1) * (1.6 / (0.7 + speed));
    const px = s.vy / speed; // right-hand perpendicular: +curl bends right
    const py = -s.vx / speed;
    s.vx += px * curlAccel * dt;
    s.vy += py * curlAccel * dt;
    const newSpeed = Math.max(0, stoneSpeed(s) - decel * dt);
    const scale = stoneSpeed(s) > 0 ? newSpeed / stoneSpeed(s) : 0;
    s.vx *= scale;
    s.vy *= scale;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.delivered) {
      s.trail.push({ x: s.x, y: s.y, swept });
      if (s.trail.length > 220) s.trail.shift();
    }
    if (!onSheet(s.x, s.y)) {
      s.out = true;
      s.moving = false;
      s.vx = 0;
      s.vy = 0;
      events.push({ type: 'out', stone: s });
    }
  }
  resolveCollisions(stones, events);
  return events;
}

function resolveCollisions(stones, events) {
  const live = stones.filter((s) => !s.out);
  const minDist = SHEET.stoneR * 2;
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i];
      const b = live[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d >= minDist || d === 0) continue;
      const ux = dx / d;
      const uy = dy / d;
      const overlap = minDist - d;
      a.x -= (ux * overlap) / 2;
      a.y -= (uy * overlap) / 2;
      b.x += (ux * overlap) / 2;
      b.y += (uy * overlap) / 2;
      // Equal masses, near-elastic: exchange the velocity components along
      // the line of centres, keeping 94% (granite clicks, it does not bounce).
      const avn = a.vx * ux + a.vy * uy;
      const bvn = b.vx * ux + b.vy * uy;
      if (avn - bvn <= 0) continue;
      const restitution = 0.94;
      const impulse = ((avn - bvn) * (1 + restitution)) / 2;
      a.vx -= impulse * ux;
      a.vy -= impulse * uy;
      b.vx += impulse * ux;
      b.vy += impulse * uy;
      a.moving = stoneSpeed(a) > STOP_SPEED;
      b.moving = stoneSpeed(b) > STOP_SPEED;
      if (b.moving && b.spin === 0) b.spin = a.spin * 0.4;
      events.push({ type: 'hit', a, b, force: Math.abs(avn - bvn) });
    }
  }
}

export function anyMoving(stones) {
  return stones.some((s) => s.moving && !s.out);
}

// Where a delivered stone would come to rest with no traffic: simulate the
// same step function on a lone stone. The aim guide draws this line, so the
// guide and the physics can never disagree.
export function predictRest(angleDeg, power, curl, rink) {
  const ghost = makeStone(0, 0, SHEET.hackY);
  ghost.delivered = true;
  deliver(ghost, angleDeg, power, curl);
  const path = [{ x: ghost.x, y: ghost.y }];
  let guard = 0;
  while (ghost.moving && !ghost.out && guard++ < 4000) {
    stepStones([ghost], 1 / 60, rink, false);
    if (guard % 6 === 0) path.push({ x: ghost.x, y: ghost.y });
  }
  path.push({ x: ghost.x, y: ghost.y });
  return { x: ghost.x, y: ghost.y, out: ghost.out, path };
}

// Release speed that stops a straight stone at distance `dist` on this rink.
export function powerForDistance(dist, rink) {
  return Math.sqrt(2 * BASE_FRICTION * rink.friction * Math.max(0, dist));
}

export const POWER_RANGE = { min: 3.4, max: 9.2 };
export const ANGLE_RANGE = { min: -7, max: 7 };
export const CURL_RANGE = { min: -2, max: 2 };
