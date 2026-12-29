// Button & Broom — staged scenes for screenshots (?shot=cover|sweep|house|tour).
// Each scene is a real match state rendered by the same code as play, set up
// so a still frame shows the whole game: sheet, house, both teams' stones,
// a brush trail, end, hammer and score.

import { SHEET } from "./config.js";
import { makeStone } from "./physics.js";

function stone(team, dx, dy, trailFrom = null) {
  const s = makeStone(team, SHEET.houseX + dx, SHEET.centreY + dy);
  s.delivered = true;
  if (trailFrom) {
    // The polished path this stone took, swept hard through the hog lines.
    const steps = 90;
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const x = trailFrom.x + (s.x - trailFrom.x) * f;
      const curl = Math.sin(f * Math.PI * 0.62) * 46 * (trailFrom.curl || 1);
      s.trail.push({ x, y: trailFrom.y + (s.y - trailFrom.y) * f + curl * (1 - f), swept: f > 0.35 });
    }
  }
  return s;
}

export function sceneStones(name) {
  if (name === "sweep") {
    const sliding = makeStone(0, 706, SHEET.centreY + 58);
    sliding.vx = 300; sliding.vy = -26; sliding.spin = -1;
    sliding.moving = true; sliding.delivered = true;
    for (let i = 0; i <= 70; i++) {
      const f = i / 70;
      sliding.trail.push({
        x: SHEET.hackX + (sliding.x - SHEET.hackX) * f,
        y: SHEET.centreY + 6 + (sliding.y - SHEET.centreY - 6) * f + Math.sin(f * 2.4) * 20 * (1 - f),
        swept: f > 0.3,
      });
    }
    return {
      stones: [
        stone(1, -18, -24), stone(1, 54, 38), stone(0, 30, -62),
        stone(1, -150, 8), stone(0, -196, -74), sliding,
      ],
      deliveredId: sliding.id,
    };
  }
  if (name === "house") {
    return {
      stones: [
        stone(0, -12, 10, { x: SHEET.hackX, y: SHEET.centreY - 30, curl: 1 }),
        stone(0, 38, -34), stone(0, -58, 52), stone(1, 22, 44),
        stone(1, -84, -18), stone(1, 96, -8), stone(0, -170, -72),
        stone(1, -205, 66), stone(0, 70, 84),
      ],
      deliveredId: -1,
    };
  }
  // cover: mid-end battle, red lying two, guard up, trail shining.
  return {
    stones: [
      stone(0, -30, 26, { x: SHEET.hackX, y: SHEET.centreY + 44, curl: -1 }),
      stone(0, 44, -40), stone(1, 8, 62), stone(1, -72, -52),
      stone(1, 104, 18), stone(0, -188, 42), stone(1, -232, -70),
    ],
    deliveredId: -1,
  };
}
