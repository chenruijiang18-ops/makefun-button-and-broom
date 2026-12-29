// Button & Broom — stone physics: slide, curl, sweep and collide.
// Pure functions over plain stone objects, so the AI can simulate candidate
// shots with exactly the physics the player feels.

import { ICE, SHEET } from "./config.js";

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y, vx: 0, vy: 0,
    spin: 0, angle: Math.random() * Math.PI * 2,
    moving: false, out: false, delivered: false,
    trail: [],
  };
}

export function stoneSpeed(s) { return Math.hypot(s.vx, s.vy); }

export function distToButton(s) {
  return Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY);
}

export function inHouse(s) { return distToButton(s) <= SHEET.houseR + SHEET.stoneR; }

// Free guard zone: between the far hog line and the tee line, outside the
// house. In the first five stones of an end a guard there is protected.
export function inFreeGuardZone(s) {
  return s.x > SHEET.hogFarX && s.x < SHEET.teeX && !inHouse(s)
    && Math.abs(s.y - SHEET.centreY) < SHEET.houseR + 40;
}

export function outOfPlay(s) {
  return s.x - SHEET.stoneR > SHEET.backX + 6
    || s.y - SHEET.stoneR < SHEET.top + 4
    || s.y + SHEET.stoneR > SHEET.bottom - 4
    || s.x < SHEET.left - 30;
}

// One physics step. `sweeping` is true while brooms work the delivered
// stone: friction drops and the curl straightens — sweeping can only make
// a stone go farther and straighter, never slower or curlier.
export function stepStones(stones, dt, ice, sweepingId = -1) {
  const events = [];
  for (const s of stones) {
    if (s.out || !s.moving) continue;
    const speed = stoneSpeed(s);
    if (speed <= ICE.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
    const swept = s.id === sweepingId;
    const friction = (swept ? ICE.sweptFriction : ICE.friction) * ice.speed;
    // Curl grows as the stone slows: near-straight at take-out weight,
    // finishing hard on a draw. Clockwise turn curls right (down-sheet
    // here, +y), counter-clockwise curls left.
    const finish = Math.max(0, Math.min(1, 1.25 - speed / 460));
    const curlAccel = s.spin * ICE.curl * ice.curl * finish
      * (swept ? ICE.sweptCurlShare : 1);
    const ux = s.vx / speed, uy = s.vy / speed;
    // Lateral direction, perpendicular to travel, signed by the turn.
    s.vx += (-uy * curlAccel) * dt;
    s.vy += (ux * curlAccel) * dt;
    const drag = Math.max(0, speed - friction * dt) / speed;
    s.vx *= drag; s.vy *= drag;
    s.x += s.vx * dt; s.y += s.vy * dt;
    s.angle += s.spin * dt * 0.9;
    if (s.delivered && s.trail.length < 900) s.trail.push({ x: s.x, y: s.y, swept });
    if (outOfPlay(s)) { s.out = true; s.moving = false; events.push({ type: "out", stone: s }); }
  }
  // Stone-on-stone: equal masses, near-elastic, momentum along the line of
  // centres. The struck stone takes the normal component; the striker keeps
  // the tangent — hit-and-roll falls out of this for free.
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.out || b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy), min = SHEET.stoneR * 2;
      if (d === 0 || d >= min) continue;
      const nx = dx / d, ny = dy / d, push = (min - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = rel * ICE.restitution;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = stoneSpeed(a) > ICE.stopSpeed;
      b.moving = stoneSpeed(b) > ICE.stopSpeed;
      a.touched = true; b.touched = true;
      events.push({ type: "hit", a, b, force: rel });
    }
  }
  return events;
}

export function anyMoving(stones) {
  return stones.some((s) => s.moving && !s.out);
}

// Simulate a delivery to rest on a cloned sheet. Used for the aim preview
// (nominal ice) and by the AI to grade candidate shots (true ice).
export function simulateShot(stones, shot, ice) {
  const sim = stones.filter((s) => !s.out).map((s) => ({ ...s, trail: [], moving: false, vx: 0, vy: 0 }));
  const stone = makeStone(shot.team, SHEET.hackX, SHEET.centreY);
  stone.vx = Math.cos(shot.angle) * shot.speed;
  stone.vy = Math.sin(shot.angle) * shot.speed;
  stone.spin = shot.spin; stone.moving = true; stone.delivered = true;
  sim.push(stone);
  const path = [{ x: stone.x, y: stone.y }];
  let t = 0;
  while (anyMoving(sim) && t < 14) {
    stepStones(sim, 1 / 120, ice, shot.sweep ? stone.id : -1);
    t += 1 / 120;
    if (path.length < 400 && t * 120 % 4 < 1) path.push({ x: stone.x, y: stone.y });
  }
  for (const s of sim) if (!s.out && s.x < SHEET.hogFarX && !s.touched) { /* hog handled by rules */ }
  return { stones: sim, stone, path, seconds: t };
}

// Weight that stops a straight, unswept stone at x on nominal ice.
export function speedToReach(x, ice = { speed: 1, curl: 1 }) {
  const d = Math.max(10, x - SHEET.hackX);
  return Math.sqrt(2 * ICE.friction * ice.speed * d);
}
