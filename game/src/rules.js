// Button & Broom — end scoring, hammer, hog line and free-guard rulings,
// plus judging whether a called shot was actually landed.

import { SHEET } from "./config.js";
import { distToButton, inFreeGuardZone, inHouse } from "./physics.js";

// Only the team with the closest stone scores: one point per stone in the
// house nearer the button than the rival's best. No stone in, blank end.
export function scoreEnd(stones) {
  const live = stones.filter((s) => !s.out && inHouse(s))
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (!live.length) return { team: -1, points: 0, counting: [] };
  const team = live[0].team;
  const counting = [];
  for (const s of live) {
    if (s.team !== team) break;
    counting.push(s);
  }
  return { team, points: counting.length, counting };
}

// Who is counting right now, for the live scorebug ("lying 2").
export function lyingCount(stones) {
  const r = scoreEnd(stones);
  return r.team === -1 ? { team: -1, points: 0 } : r;
}

// After a delivery rests: hog-line removal and the five-stone free-guard
// ruling. `before` is a snapshot of positions before the shot.
export function ruleOnDelivery(stones, delivered, before, stoneNumberInEnd) {
  const notes = [];
  if (!delivered.out && delivered.x < SHEET.hogFarX && !delivered.touched) {
    delivered.out = true;
    notes.push("hogged");
    return notes;
  }
  if (stoneNumberInEnd <= 5) {
    for (const s of stones) {
      if (s.id === delivered.id || s.team === delivered.team) continue;
      const was = before.get(s.id);
      if (!was || !inFreeGuardZone({ ...s, x: was.x, y: was.y })) continue;
      if (s.out) {
        // Protected guard removed early: it goes back, the delivered stone
        // is taken out of play. Exactly as the rulebook says.
        s.out = false; s.x = was.x; s.y = was.y; s.vx = 0; s.vy = 0; s.moving = false;
        delivered.out = true;
        notes.push("freeGuardRestored");
        break;
      }
    }
  }
  return notes;
}

export function snapshotPositions(stones) {
  return new Map(stones.map((s) => [s.id, { x: s.x, y: s.y, out: s.out }]));
}

// Did the player land the shot they called? Judged on the resting sheet.
export function judgeCalledShot(callId, stones, delivered, before) {
  const rivalsBefore = [...before.entries()]
    .filter(([id, p]) => !p.out && stones.find((s) => s.id === id)?.team !== delivered.team)
    .map(([id]) => id);
  const rivalRemoved = rivalsBefore.some((id) => stones.find((s) => s.id === id)?.out);
  switch (callId) {
    case "draw":
      return !delivered.out && inHouse(delivered);
    case "takeout":
      return rivalRemoved;
    case "guard":
      return !delivered.out && inFreeGuardZone(delivered)
        && Math.abs(delivered.y - SHEET.centreY) < SHEET.houseR;
    case "freeze": {
      if (delivered.out) return false;
      return stones.some((s) => s.id !== delivered.id && !s.out
        && s.team !== delivered.team
        && Math.hypot(s.x - delivered.x, s.y - delivered.y) < SHEET.stoneR * 2 + 7);
    }
    default:
      return false;
  }
}

// Style points for a landed call, scaled by how hard the call was.
export function stylePoints(callId) {
  return { draw: 100, guard: 120, takeout: 150, freeze: 250 }[callId] ?? 0;
}
