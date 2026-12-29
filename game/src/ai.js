// Button & Broom — the rival skip. It generates candidate shots (draws,
// guards, take-outs, freezes, peels), simulates each on the real physics,
// grades the resting sheet, and plays the best it can find. Skill sets the
// search depth and the execution error — never a physics cheat.

import { SHEET } from "./config.js";
import { distToButton, inFreeGuardZone, inHouse, simulateShot, speedToReach } from "./physics.js";
import { scoreEnd } from "./rules.js";

function gauss() {
  let u = 0, v = 0;
  while (!u) u = Math.random();
  while (!v) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// Grade a resting sheet for `team`: score if the end stopped now, shot
// stone value, guard cover, and how exposed the counting stones are.
export function evaluatePosition(stones, team) {
  const live = stones.filter((s) => !s.out);
  const result = scoreEnd(live);
  let value = 0;
  if (result.team === team) value += 3.2 * result.points;
  else if (result.team !== -1) value -= 3.2 * result.points;
  for (const s of live) {
    const d = distToButton(s);
    if (inHouse(s)) {
      const closeness = 1 - d / (SHEET.houseR + SHEET.stoneR);
      value += (s.team === team ? 1 : -1) * (0.35 + closeness * 0.9);
    } else if (inFreeGuardZone(s)) {
      // A guard is worth more when it covers a counting stone behind it.
      const covers = live.some((t) => t.team === s.team && inHouse(t)
        && Math.abs(t.y - s.y) < 46 && t.x > s.x);
      value += (s.team === team ? 1 : -1) * (covers ? 0.85 : 0.4);
    }
  }
  return value;
}

function aimAt(tx, ty, speed, spin) {
  // Aim wide of the target by the expected curl, then let physics decide;
  // the simulation grading forgives the approximation.
  const curlAllowance = spin * Math.min(64, speed * 0.11);
  return Math.atan2(ty - curlAllowance - SHEET.centreY, tx - SHEET.hackX);
}

export function candidateShots(stones, team, style, ice = { speed: 1, curl: 1 }) {
  const live = stones.filter((s) => !s.out);
  const mine = live.filter((s) => s.team === team);
  const theirs = live.filter((s) => s.team !== team)
    .sort((a, b) => distToButton(a) - distToButton(b));
  const shots = [];
  const add = (kind, tx, ty, speed, spin) =>
    shots.push({ kind, team, angle: aimAt(tx, ty, speed, spin), speed, spin });

  // Draws: button, and buried spots behind any guard of ours.
  for (const spin of [1, -1]) {
    add("draw", SHEET.houseX, SHEET.houseY, speedToReach(SHEET.houseX) * 1.005, spin);
    add("draw", SHEET.houseX - 34, SHEET.houseY + spin * 30, speedToReach(SHEET.houseX - 30), spin);
    add("draw", SHEET.houseX + 42, SHEET.houseY - spin * 44, speedToReach(SHEET.houseX + 46), spin);
  }
  for (const g of mine.filter(inFreeGuardZone)) {
    add("come-around", g.x + 92, g.y, speedToReach(g.x + 96), g.y < SHEET.centreY ? 1 : -1);
  }
  // Guards: centre and both corners.
  add("guard", SHEET.hogFarX + 78, SHEET.centreY, speedToReach(SHEET.hogFarX + 82), 1);
  add("guard", SHEET.hogFarX + 96, SHEET.centreY - 86, speedToReach(SHEET.hogFarX + 100), -1);
  add("guard", SHEET.hogFarX + 96, SHEET.centreY + 86, speedToReach(SHEET.hogFarX + 100), 1);
  // Take-outs and freezes on their best stones; peel their guards.
  for (const target of theirs.slice(0, 3)) {
    if (inHouse(target)) {
      add("takeout", target.x, target.y, speedToReach(target.x) * 1.42, target.y < SHEET.centreY ? -1 : 1);
      add("hit-and-roll", target.x - 6, target.y + 12, speedToReach(target.x) * 1.24, 1);
      add("freeze", target.x - SHEET.stoneR * 2 - 2, target.y,
        speedToReach(target.x - SHEET.stoneR * 2), target.y < SHEET.centreY ? 1 : -1);
    } else if (inFreeGuardZone(target)) {
      add("peel", target.x, target.y, speedToReach(target.x) * 1.5, 1);
    }
  }
  // Style bias: a draw skip considers extra draws, a hitter extra hits.
  if (style === "draw") add("draw", SHEET.houseX - 8, SHEET.houseY + 58, speedToReach(SHEET.houseX), -1);
  if (style === "hit" && theirs[0]) add("takeout", theirs[0].x, theirs[0].y, speedToReach(theirs[0].x) * 1.55, -1);
  // Candidate speeds are worked out on nominal ice; scale them to the
  // sheet as read this end, so keen ice doesn't run every draw through.
  for (const s of shots) s.speed *= Math.sqrt(ice.speed);
  return shots;
}

// Pick and execute a shot. Returns the delivery plus what it was trying to
// do, for commentary. Error shrinks with skill; a rare big miss keeps it
// human at every level.
export function chooseAiShot(stones, team, skip, ice, context) {
  const candidates = candidateShots(stones, team, skip.style, ice);
  const samples = skip.skill > 0.8 ? 5 : skip.skill > 0.5 ? 3 : 2;
  const angleSigma = 0.011 * (1.15 - skip.skill);
  const speedSigma = 0.055 * (1.15 - skip.skill);
  let best = null;
  for (const cand of candidates) {
    // Respect the five-stone rule in planning: no early guard removal.
    if (context.stoneNumber <= 5 && (cand.kind === "peel")) continue;
    let total = 0;
    for (let i = 0; i < samples; i++) {
      const trial = {
        ...cand,
        angle: cand.angle + gauss() * angleSigma,
        speed: cand.speed * (1 + gauss() * speedSigma),
      };
      const { stones: rested } = simulateShot(stones, trial, ice);
      total += evaluatePosition(rested, team);
    }
    let value = total / samples;
    // Hammer tactics: with last stone, build; without it, protect a steal.
    if (context.hasHammer && (cand.kind === "guard" || cand.kind === "draw")) value += 0.12;
    if (!context.hasHammer && cand.kind === "guard") value += 0.18;
    if (context.lastStoneOfEnd) value += 0.001; // pure position, no future
    if (!best || value > best.value) best = { ...cand, value };
  }
  const blunder = Math.random() < 0.02 ? 3.2 : 1;
  return {
    kind: best.kind,
    team,
    angle: best.angle + gauss() * angleSigma * blunder,
    speed: best.speed * (1 + gauss() * speedSigma * blunder),
    spin: best.spin,
    // The rival sweeps a draw that is dying short; judgement improves
    // with skill, low skips sweep hopefully and late.
    willSweep: best.kind === "draw" || best.kind === "guard" || best.kind === "freeze",
    sweepSkill: skip.skill,
  };
}
