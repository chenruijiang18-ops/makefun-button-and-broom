// Button & Broom — rendering: a TV-broadcast rink seen from above.
// Ice texture, house rings, granite stones with handles, brush trails,
// sweepers, aim line, scorebug and end-by-end table. Everything is drawn
// with canvas paths; there are no image assets to load.

import { CALLS, ICE, SHEET, SKIPS, TEAMS, VIEW } from "./config.js";
import { distToButton } from "./physics.js";

const FONT = `"Avenir Next","Segoe UI",system-ui,sans-serif`;
let iceLayer = null;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, weight = 700, align = "left", spacing = 0) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  if (spacing && "letterSpacing" in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(s, x, y);
  if (spacing && "letterSpacing" in ctx) ctx.letterSpacing = "0px";
}

// Deterministic pseudo-random for texture, so the ice is identical every
// frame and every screenshot.
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function buildIceLayer() {
  const c = document.createElement("canvas");
  c.width = VIEW.w; c.height = VIEW.h;
  const ctx = c.getContext("2d");
  const { left, right, top, bottom, centreY, houseX, houseY } = SHEET;

  // Arena darkness and crowd tiers behind the sheet.
  const arena = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  arena.addColorStop(0, "#0a1830"); arena.addColorStop(0.5, "#0d2242"); arena.addColorStop(1, "#071224");
  ctx.fillStyle = arena; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const rnd = seeded(20261229);
  for (let i = 0; i < 2600; i++) {
    const y = rnd() < 0.5 ? rnd() * 118 : 626 + rnd() * 88;
    ctx.fillStyle = `hsla(${210 + rnd() * 60},${30 + rnd() * 40}%,${34 + rnd() * 34}%,${0.25 + rnd() * 0.5})`;
    ctx.beginPath(); ctx.arc(rnd() * VIEW.w, y, 1.6 + rnd() * 2.2, 0, 7); ctx.fill();
  }
  // Floodlight cones.
  for (const fx of [240, 640, 1040]) {
    const cone = ctx.createRadialGradient(fx, 40, 10, fx, 420, 560);
    cone.addColorStop(0, "rgba(190,225,255,0.20)"); cone.addColorStop(1, "rgba(190,225,255,0)");
    ctx.fillStyle = cone; ctx.fillRect(fx - 420, 0, 840, 640);
  }

  // Boards with rink advertising.
  ctx.fillStyle = "#12325c"; rr(ctx, left - 14, top - 16, right - left + 28, bottom - top + 32, 18); ctx.fill();
  ctx.fillStyle = "#1b4a86"; rr(ctx, left - 14, top - 16, right - left + 28, 14, 7); ctx.fill();
  rr(ctx, left - 14, bottom + 2, right - left + 28, 14, 7); ctx.fill();
  text(ctx, "BUTTON & BROOM CHAMPIONSHIP", 640, top - 9, 11, "#bcd9ff", 800, "center", 3);
  text(ctx, "SWEEP HARD · CALL YOUR SHOT · BUTTON & BROOM", 640, bottom + 9, 10, "#8fb8e8", 700, "center", 2);

  // Ice sheet: blue-white gradient, pebble grain, skate scratches.
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, "#dceefb"); ice.addColorStop(0.45, "#eef7ff");
  ice.addColorStop(0.8, "#e2f0fc"); ice.addColorStop(1, "#d4e9fa");
  ctx.fillStyle = ice; rr(ctx, left, top, right - left, bottom - top, 10); ctx.fill();
  ctx.save(); rr(ctx, left, top, right - left, bottom - top, 10); ctx.clip();
  for (let i = 0; i < 5200; i++) {
    ctx.fillStyle = rnd() < 0.5 ? "rgba(255,255,255,0.5)" : "rgba(140,180,220,0.28)";
    ctx.fillRect(left + rnd() * (right - left), top + rnd() * (bottom - top), 1.6, 1.6);
  }
  ctx.strokeStyle = "rgba(150,190,230,0.20)"; ctx.lineWidth = 1;
  for (let i = 0; i < 90; i++) {
    const x = left + rnd() * (right - left), y = top + rnd() * (bottom - top);
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + 30 + rnd() * 130, y + (rnd() - 0.5) * 26); ctx.stroke();
  }
  // Painted centre-ice wordmark, ghosted under the pebble.
  ctx.save();
  ctx.translate(560, centreY); ctx.rotate(-Math.PI / 2);
  text(ctx, "BUTTON & BROOM", 0, 0, 44, "rgba(38,92,160,0.13)", 900, "center", 8);
  ctx.restore();
  // Free-guard zone tint.
  ctx.fillStyle = "rgba(64,145,255,0.07)";
  ctx.fillRect(SHEET.hogFarX, top, SHEET.teeX - SHEET.hogFarX, bottom - top);
  ctx.restore();

  // Lines: centre, tee, back, hog bands, hacks.
  ctx.strokeStyle = "rgba(30,80,150,0.55)"; ctx.lineWidth = 2;
  line(ctx, left, centreY, right, centreY);
  line(ctx, houseX, top, houseX, bottom);
  line(ctx, SHEET.backX, top, SHEET.backX, bottom);
  for (const hx of [SHEET.hogNearX, SHEET.hogFarX]) {
    ctx.fillStyle = "rgba(214,40,57,0.85)";
    ctx.fillRect(hx - 5, top, 10, bottom - top);
    text(ctx, "HOG LINE", hx, bottom - 16, 10, "#ffffff", 900, "center", 1);
  }
  text(ctx, "FREE GUARD ZONE", (SHEET.hogFarX + SHEET.teeX) / 2, top + 18, 11,
    "rgba(30,90,170,0.75)", 800, "center", 3);
  for (const dy of [-16, 16]) {
    ctx.fillStyle = "#22364f";
    rr(ctx, SHEET.hackX - 26, centreY + dy - 5, 30, 10, 4); ctx.fill();
  }
  text(ctx, "HACK", SHEET.hackX - 12, centreY - 42, 10, "rgba(30,80,150,0.8)", 800, "center", 2);

  drawHouse(ctx, houseX, houseY);
  // Far-end house ghost at the delivery end, for rink symmetry.
  ctx.save(); ctx.globalAlpha = 0.07; drawHouse(ctx, 168, centreY, 0.5); ctx.restore();
  return c;
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

function drawHouse(ctx, cx, cy, scale = 1) {
  const rings = [
    [SHEET.houseR, "#1d5fb8"], [SHEET.ring8R, "#f7fbff"],
    [SHEET.ring4R, "#d62839"], [SHEET.buttonR, "#f7fbff"],
  ];
  for (const [r, color] of rings) {
    const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r * scale);
    g.addColorStop(0, color); g.addColorStop(1, shade(color, -22));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, r * scale, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(20,50,100,0.35)"; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.fillStyle = "#d62839";
  ctx.beginPath(); ctx.arc(cx, cy, 4 * scale, 0, 7); ctx.fill();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, v + amt));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

export function drawStone(ctx, s, t, highlight = false) {
  const r = SHEET.stoneR;
  // Contact shadow and a soft reflection smear on the ice.
  ctx.fillStyle = "rgba(25,60,110,0.30)";
  ctx.beginPath(); ctx.ellipse(s.x + 3, s.y + r * 0.72, r * 1.02, r * 0.42, 0, 0, 7); ctx.fill();
  // Granite body.
  const g = ctx.createRadialGradient(s.x - r * 0.4, s.y - r * 0.45, r * 0.15, s.x, s.y, r);
  g.addColorStop(0, "#9aa4ae"); g.addColorStop(0.55, "#6d767f"); g.addColorStop(1, "#454d55");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(15,25,40,0.55)"; ctx.lineWidth = 1.4; ctx.stroke();
  // Running band sheen.
  ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(s.x, s.y, r - 2.5, Math.PI * 0.9, Math.PI * 1.55); ctx.stroke();
  // Team-coloured top and handle, rotating with the stone's turn.
  const team = TEAMS[s.team];
  const tg = ctx.createRadialGradient(s.x - 4, s.y - 5, 2, s.x, s.y, r * 0.72);
  tg.addColorStop(0, shade(team.handle, 34)); tg.addColorStop(1, team.handleDark);
  ctx.fillStyle = tg;
  ctx.beginPath(); ctx.arc(s.x, s.y, r * 0.7, 0, 7); ctx.fill();
  ctx.save();
  ctx.translate(s.x, s.y); ctx.rotate(s.angle + (s.moving ? t * s.spin * 1.4 : 0));
  ctx.fillStyle = "rgba(20,24,32,0.88)";
  rr(ctx, -r * 0.58, -3.4, r * 1.16, 6.8, 3.4); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  rr(ctx, -r * 0.58, -3.4, r * 1.16, 2.2, 1.1); ctx.fill();
  ctx.restore();
  if (highlight) {
    ctx.strokeStyle = "rgba(255,214,10,0.95)"; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(s.x, s.y, r + 5 + Math.sin(t * 5) * 1.6, 0, 7); ctx.stroke();
  }
}

// The polished path a swept stone leaves — the brush trail the brief asks
// to see. Swept stretches shine wider and brighter than the plain track.
function drawBrushTrail(ctx, s) {
  if (!s.trail || s.trail.length < 3) return;
  for (let i = 2; i < s.trail.length; i += 2) {
    const a = s.trail[i - 2], b = s.trail[i];
    ctx.strokeStyle = b.swept ? "rgba(255,255,255,0.62)" : "rgba(170,205,240,0.34)";
    ctx.lineWidth = b.swept ? 17 : 7;
    ctx.lineCap = "round";
    line(ctx, a.x, a.y, b.x, b.y);
  }
  // Broom-head scrub marks across the swept stretch.
  ctx.strokeStyle = "rgba(120,175,230,0.5)"; ctx.lineWidth = 2;
  for (let i = 6; i < s.trail.length; i += 7) {
    const p = s.trail[i];
    if (!p.swept) continue;
    line(ctx, p.x - 4, p.y - 11, p.x + 5, p.y + 11);
  }
}

// Two sweepers scrubbing ahead of the sliding stone, skip watching from the
// house with the broom down as a target.
function drawSweepers(ctx, s, t, active) {
  if (!s || s.out) return;
  const team = TEAMS[s.team];
  const speed = Math.hypot(s.vx, s.vy);
  const ux = speed > 1 ? s.vx / speed : 1, uy = speed > 1 ? s.vy / speed : 0;
  for (const side of [-1, 1]) {
    const scrub = active ? Math.sin(t * 26 + side * 2) * 7 : 0;
    const bx = s.x + ux * 34 - uy * side * 20 + scrub * -uy;
    const by = s.y + uy * 34 + ux * side * 20 + scrub * ux;
    const px = s.x + ux * 58 - uy * side * 34;
    const py = s.y + uy * 58 + ux * side * 34;
    // Broom shaft and head.
    ctx.strokeStyle = "#7a4a21"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
    line(ctx, px, py, bx, by);
    ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.atan2(uy, ux));
    ctx.fillStyle = active ? "#ffd60a" : "#c9a227";
    rr(ctx, -4, -15, 8, 30, 3); ctx.fill(); ctx.restore();
    // Sweeper: jacket, head, sliding legs.
    ctx.fillStyle = "rgba(25,60,110,0.28)";
    ctx.beginPath(); ctx.ellipse(px + 2, py + 12, 15, 6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = team.handleDark;
    rr(ctx, px - 10, py - 13, 20, 24, 8); ctx.fill();
    ctx.fillStyle = team.handle; rr(ctx, px - 10, py - 13, 20, 8, 4); ctx.fill();
    ctx.fillStyle = "#f2c9a0";
    ctx.beginPath(); ctx.arc(px, py - 17, 7.5, 0, 7); ctx.fill();
    ctx.fillStyle = "#1c2733";
    ctx.beginPath(); ctx.arc(px, py - 20, 7.5, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = "#1c2733"; ctx.lineWidth = 5;
    line(ctx, px - 4, py + 10, px - 12, py + 22);
    line(ctx, px + 5, py + 10, px + 13, py + 20);
  }
}

function drawSkipTarget(ctx, x, y, teamId, t) {
  const team = TEAMS[teamId];
  ctx.strokeStyle = team.handle; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, 13 + Math.sin(t * 4) * 1.5, 0, 7); ctx.stroke();
  ctx.fillStyle = team.handleDark;
  rr(ctx, x + 16, y - 26, 17, 30, 7); ctx.fill();
  ctx.fillStyle = "#f2c9a0";
  ctx.beginPath(); ctx.arc(x + 24, y - 31, 7, 0, 7); ctx.fill();
  ctx.strokeStyle = "#7a4a21"; ctx.lineWidth = 3;
  line(ctx, x + 18, y - 8, x + 2, y + 4);
}

function drawAimPreview(ctx, game, t) {
  const m = game.match;
  if (!m.preview) return;
  const { path, stone } = m.preview;
  const charging = m.phase === "charge";
  const shown = charging ? Math.floor(path.length * 0.55) : path.length;
  for (let i = 2; i < shown; i += 2) {
    const p = path[i];
    const fade = 1 - i / path.length;
    ctx.fillStyle = `rgba(230,57,70,${0.16 + fade * 0.6})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, 7); ctx.fill();
  }
  if (!stone.out && !charging) {
    ctx.strokeStyle = "rgba(230,57,70,0.9)"; ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(stone.x, stone.y, SHEET.stoneR + 3, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    rr(ctx, stone.x - 52, stone.y - 46, 104, 17, 8); ctx.fill();
    text(ctx, "PROJECTED REST", stone.x, stone.y - 37, 10, "#b3122e", 900, "center", 1);
  }
  // Broom target where the skip wants the line.
  const tx = SHEET.hackX + Math.cos(m.aimAngle) * 820;
  const ty = SHEET.centreY + Math.sin(m.aimAngle) * 820;
  // Skip stands beside the house, broom down on the line — not on top of it.
  drawSkipTarget(ctx, Math.min(tx, 1152), Math.max(168, Math.min(582, ty)) - 64, 0, t);
  // Turn indicator: curved arrow showing which way the stone will finish.
  const dir = m.spin;
  ctx.strokeStyle = "#123a6e"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(SHEET.hackX + 58, SHEET.centreY, 30, dir > 0 ? -1.2 : 1.2, dir > 0 ? 0.9 : -0.9, dir < 0);
  ctx.stroke();
  text(ctx, dir > 0 ? "TURN ↷ CURLS RIGHT" : "TURN ↶ CURLS LEFT",
    SHEET.hackX + 58, SHEET.centreY + 52, 11, "#123a6e", 900, "center", 1);
}

function hammerIcon(ctx, x, y, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.6);
  ctx.fillStyle = color;
  rr(ctx, -3, -2, 6, 20, 3); ctx.fill();
  rr(ctx, -11, -12, 22, 11, 3); ctx.fill();
  ctx.restore();
}

function drawScorebug(ctx, game) {
  const m = game.match;
  // Left: broadcast scorebug.
  ctx.fillStyle = "rgba(6,18,36,0.92)"; rr(ctx, 18, 16, 430, 104, 12); ctx.fill();
  ctx.strokeStyle = "rgba(147,197,253,0.4)"; ctx.lineWidth = 1.4; ctx.stroke();
  text(ctx, `END ${Math.min(m.end, m.endsTotal)} / ${m.endsTotal}${m.end > m.endsTotal ? " · EXTRA" : ""}`,
    36, 36, 15, "#ffd60a", 900, "left", 2);
  text(ctx, `${m.ice.name.toUpperCase()} — ${m.ice.note}`, 36, 58, 11.5, "#9fc6ee", 600);
  const rows = [
    { team: 0, label: "YOU", score: m.totals[0] },
    { team: 1, label: m.skip.name.toUpperCase(), score: m.totals[1] },
  ];
  rows.forEach((row, i) => {
    const y = 82 + i * 30;
    ctx.fillStyle = TEAMS[row.team].handle;
    ctx.beginPath(); ctx.arc(46, y, 9, 0, 7); ctx.fill();
    text(ctx, row.label.slice(0, 18), 64, y, 16, "#ffffff", 800);
    if (m.hammer === row.team) {
      hammerIcon(ctx, 268, y - 2, "#ffd60a");
      text(ctx, "HAMMER", 284, y, 11, "#ffd60a", 900, "left", 1);
    }
    // Stones still to throw this end.
    for (let k = 0; k < 8; k++) {
      ctx.fillStyle = k < 8 - m.thrown[row.team] ? TEAMS[row.team].handle : "rgba(255,255,255,0.16)";
      ctx.beginPath(); ctx.arc(356 + k * 11, y, 4.2, 0, 7); ctx.fill();
    }
    text(ctx, String(row.score), 430, y, 24, "#ffffff", 900, "right");
  });
  // Centre: lying count + commentary.
  const lying = m.lying;
  const centre = lying.team === -1 ? "HOUSE EMPTY"
    : `${lying.team === 0 ? "YOU LIE" : `${m.skip.name.split(" ")[0].toUpperCase()} LIES`} ${lying.points}`;
  text(ctx, centre, 640, 34, 17, "#ffffff", 900, "center", 2);
  {
    let cs = 14.5;
    ctx.font = `600 ${cs}px ${FONT}`;
    while (ctx.measureText(m.commentary || "").width > 372 && cs > 10) { cs -= 0.5; ctx.font = `600 ${cs}px ${FONT}`; }
    text(ctx, m.commentary || "", 640, 60, cs, "#cfe6ff", 600, "center");
  }
  text(ctx, `STYLE ${m.style} · CROWD ${"▰".repeat(Math.round(m.crowd * 8))}${"▱".repeat(8 - Math.round(m.crowd * 8))}`,
    640, 88, 12, "#ffd60a", 800, "center", 1);
  // Right: end-by-end table.
  const tw = 372, tx = VIEW.w - tw - 18;
  ctx.fillStyle = "rgba(6,18,36,0.92)"; rr(ctx, tx, 16, tw, 104, 12); ctx.fill();
  ctx.strokeStyle = "rgba(147,197,253,0.4)"; ctx.stroke();
  const cols = Math.max(m.endsTotal, m.scores.length);
  const cw = (tw - 132) / cols;
  text(ctx, "END", tx + 14, 34, 11, "#9fc6ee", 800);
  for (let e = 0; e < cols; e++) {
    text(ctx, String(e + 1), tx + 78 + cw * e + cw / 2, 34, 12,
      e === m.end - 1 ? "#ffd60a" : "#9fc6ee", 900, "center");
  }
  text(ctx, "TOT", tx + tw - 22, 34, 11, "#9fc6ee", 800, "center");
  rows.forEach((row, i) => {
    const y = 66 + i * 34;
    ctx.fillStyle = TEAMS[row.team].handle;
    ctx.beginPath(); ctx.arc(tx + 24, y, 8, 0, 7); ctx.fill();
    text(ctx, row.team === 0 ? "YOU" : "OPP", tx + 40, y, 13, "#ffffff", 800);
    for (let e = 0; e < cols; e++) {
      const cell = m.scores[e];
      const v = cell ? cell[row.team] : null;
      text(ctx, v === null || v === undefined ? "·" : String(v),
        tx + 78 + cw * e + cw / 2, y, 16,
        v > 0 ? "#ffffff" : "rgba(255,255,255,0.45)", 900, "center");
    }
    text(ctx, String(row.score), tx + tw - 22, y, 20, "#ffd60a", 900, "center");
  });
}

function drawControlBar(ctx, game, t) {
  const m = game.match;
  ctx.fillStyle = "rgba(6,18,36,0.94)"; rr(ctx, 18, 628, VIEW.w - 36, 78, 12); ctx.fill();
  ctx.strokeStyle = "rgba(147,197,253,0.35)"; ctx.lineWidth = 1.4; ctx.stroke();
  // Called-shot chips.
  text(ctx, "CALL YOUR SHOT", 36, 646, 11, "#9fc6ee", 900, "left", 2);
  game.buttons = game.buttons.filter((b) => !b.action.startsWith("call:"));
  CALLS.forEach((call, i) => {
    const x = 36 + i * 132, y = 658, w = 124, h = 38;
    const active = m.call === call.id;
    ctx.fillStyle = active ? "#e63946" : "rgba(255,255,255,0.08)";
    rr(ctx, x, y, w, h, 9); ctx.fill();
    if (active) { ctx.strokeStyle = "#ffd60a"; ctx.lineWidth = 2.4; ctx.stroke(); }
    text(ctx, `${call.key} · ${call.label}`, x + w / 2, y + 13, 13.5, "#ffffff", 900, "center");
    text(ctx, call.blurb, x + w / 2, y + 29, 10, active ? "#ffe3e7" : "#9fc6ee", 600, "center");
    game.buttons.push({ x, y, w, h, action: `call:${call.id}` });
  });
  // Weight meter with landing zones calibrated to the physics.
  const mx = 580, mw = 448, my = 662;
  text(ctx, m.phase === "slide" ? (m.sweeping ? "SWEEPING — FARTHER + STRAIGHTER" : "HOLD SPACE / MOUSE TO SWEEP")
    : m.phase === "charge" ? "RELEASE TO DELIVER" : "HOLD MOUSE / SPACE FOR WEIGHT",
    mx, 646, 11, m.sweeping ? "#ffd60a" : "#9fc6ee", 900, "left", 2);
  // Zones are calibrated in delivery speed, then stretched with a power
  // curve so the draw window — where precision lives — gets the room.
  const toFrac = (speed) => Math.pow(
    Math.max(0, Math.min(1, (speed - ICE.weightMin) / (ICE.weightMax - ICE.weightMin))), 0.55);
  const zones = [
    [300, 362, "#2a6db0", "GUARD"], [362, 394, "#2f9e6e", "DRAW"],
    [394, 414, "#57b25e", "BTN"], [414, 452, "#c98a2d", "BACK"],
    [452, 660, "#c0392b", "TAKE-OUT"],
  ];
  for (const [lo, hi, color, label] of zones) {
    const a = toFrac(lo), b = toFrac(hi);
    ctx.fillStyle = color;
    ctx.fillRect(mx + a * mw, my, (b - a) * mw - 2, 20);
    text(ctx, label, mx + (a + b) / 2 * mw, my + 10, 9.5, "#ffffff", 900, "center");
  }
  const frac = toFrac(m.weight);
  const needleX = mx + Math.max(0, Math.min(1, frac)) * mw;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(needleX, my - 7); ctx.lineTo(needleX - 7, my - 18); ctx.lineTo(needleX + 7, my - 18);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(needleX - 1.6, my - 4, 3.2, 28);
  text(ctx, `${Math.round(m.weight)}`, mx + mw + 10, my + 10, 14, "#ffffff", 900);
  // Turn + stone number.
  text(ctx, m.spin > 0 ? "TURN ↷" : "TURN ↶", 1186, 646, 13, "#ffffff", 900, "center");
  text(ctx, `STONE ${m.thrown[0] + m.thrown[1] + (m.phase === "aim" || m.phase === "charge" ? 1 : 0)} OF 16`,
    1186, 676, 11, "#9fc6ee", 800, "center", 1);
  if (m.phase === "aiThink") {
    text(ctx, `${m.skip.name} is reading the ice…`, 640, 600, 16, "#123a6e", 800, "center");
  }
}

function drawBanner(ctx, game) {
  const m = game.match;
  if (!m.banner) return;
  ctx.fillStyle = "rgba(4,12,26,0.55)"; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = "rgba(8,24,48,0.96)"; rr(ctx, 340, 238, 600, 210, 18); ctx.fill();
  ctx.strokeStyle = "#ffd60a"; ctx.lineWidth = 2.4; ctx.stroke();
  text(ctx, m.banner.title, 640, 292, 40, "#ffffff", 900, "center", 1);
  text(ctx, m.banner.sub, 640, 340, 18, "#cfe6ff", 600, "center");
  text(ctx, m.banner.hint, 640, 404, 14, "#ffd60a", 800, "center", 1);
}

function button(ctx, game, x, y, w, h, label, action, primary = false, sub = "") {
  ctx.fillStyle = primary ? "#e63946" : "rgba(13,38,70,0.92)";
  rr(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = primary ? "#ffd60a" : "rgba(147,197,253,0.55)";
  ctx.lineWidth = primary ? 2.4 : 1.4; ctx.stroke();
  text(ctx, label, x + w / 2, y + (sub ? h / 2 - 11 : h / 2), 19, "#ffffff", 900, "center", 1);
  if (sub) text(ctx, sub, x + w / 2, y + h / 2 + 15, 12.5, "#cfe6ff", 600, "center");
  game.buttons.push({ x, y, w, h, action });
}

function drawMenu(ctx, game, t) {
  // Live sheet behind, dimmed, with a staged house battle.
  ctx.fillStyle = "rgba(4,12,26,0.42)"; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  text(ctx, "BUTTON & BROOM", 640, 128, 74, "#ffffff", 900, "center", 2);
  text(ctx, "CALL YOUR SHOT · SWEEP THE CURL HOME", 640, 178, 19, "#ffd60a", 900, "center", 4);
  text(ctx, "12 skips · 8 ends · 128 stones a match · real curl, hammer and free guards",
    640, 208, 16, "#cfe6ff", 600, "center");
  const skip = SKIPS[game.menuSkip];
  ctx.fillStyle = "rgba(8,24,48,0.94)"; rr(ctx, 330, 238, 620, 252, 18); ctx.fill();
  ctx.strokeStyle = "rgba(147,197,253,0.5)"; ctx.lineWidth = 1.6; ctx.stroke();
  text(ctx, "QUICK MATCH — PICK YOUR RIVAL", 640, 268, 13, "#9fc6ee", 900, "center", 3);
  button(ctx, game, 366, 300, 54, 54, "‹", "skipPrev");
  button(ctx, game, 860, 300, 54, 54, "›", "skipNext");
  text(ctx, skip.name, 640, 318, 32, "#ffffff", 900, "center");
  text(ctx, `${skip.town} · skill ${"●".repeat(Math.round(skip.skill * 10))}${"○".repeat(10 - Math.round(skip.skill * 10))}`,
    640, 348, 14, "#ffd60a", 700, "center");
  text(ctx, skip.line, 640, 376, 15, "#cfe6ff", 600, "center");
  [4, 8, 10].forEach((ends, i) => {
    const x = 500 + i * 96;
    const active = game.menuEnds === ends;
    ctx.fillStyle = active ? "#ffd60a" : "rgba(255,255,255,0.1)";
    rr(ctx, x, 398, 84, 36, 9); ctx.fill();
    text(ctx, `${ends} ENDS`, x + 42, 416, 14, active ? "#14263f" : "#ffffff", 900, "center");
    game.buttons.push({ x, y: 398, w: 84, h: 36, action: `ends:${ends}` });
  });
  button(ctx, game, 470, 518, 340, 58, "▶  PLAY MATCH", "playQuick", true);
  button(ctx, game, 330, 592, 300, 56, "CHAMPIONSHIP TOUR", "tour", false,
    `12 skips · you are at #${Math.min(12, game.tourProgress + 1)}`);
  button(ctx, game, 650, 592, 300, 56, "HOW TO PLAY", "how", false, "aim · weight · sweep · call it");
  if (game.showHow) {
    ctx.fillStyle = "rgba(5,16,34,0.97)"; rr(ctx, 250, 150, 780, 430, 18); ctx.fill();
    ctx.strokeStyle = "#ffd60a"; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, "HOW TO PLAY", 640, 192, 30, "#ffffff", 900, "center", 2);
    const lines = [
      "1 · CALL IT — press 1–4: Draw, Take-out, Guard or Freeze.",
      "     Land the called shot for style points and crowd heat.",
      "2 · AIM — mouse sets the broom line. Q / E flips the turn:",
      "     clockwise curls right, counter-clockwise curls left.",
      "3 · WEIGHT — hold mouse or Space, release to deliver.",
      "     The meter is calibrated: guard, draw, button, take-out.",
      "4 · SWEEP — hold Space or mouse while it slides. Sweeping",
      "     makes the stone go farther and straighter. Never slower.",
      "Rules are real: 8 stones a side, hammer to the loser of the",
      "end, five-stone free guards, hog line, only one team scores.",
    ];
    lines.forEach((l, i) => text(ctx, l, 330, 238 + i * 30, 17, "#dbeafe", 600));
    button(ctx, game, 540, 516, 200, 46, "GOT IT", "howClose", true);
  }
}

function drawTour(ctx, game) {
  ctx.fillStyle = "rgba(4,12,26,0.66)"; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  text(ctx, "CHAMPIONSHIP TOUR", 640, 66, 42, "#ffffff", 900, "center", 2);
  text(ctx, "Beat each skip to climb. Matches lengthen as the ladder rises — the final is 8 ends.",
    640, 104, 16, "#cfe6ff", 600, "center");
  SKIPS.forEach((skip, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 64 + col * 296, y = 140 + row * 158, w = 272, h = 138;
    const unlocked = i <= game.tourProgress;
    const beaten = i < game.tourProgress;
    ctx.fillStyle = beaten ? "rgba(24,80,52,0.94)" : unlocked ? "rgba(13,42,78,0.96)" : "rgba(20,28,42,0.9)";
    rr(ctx, x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = i === game.tourProgress ? "#ffd60a" : "rgba(147,197,253,0.4)";
    ctx.lineWidth = i === game.tourProgress ? 2.6 : 1.3; ctx.stroke();
    text(ctx, `#${i + 1}`, x + 18, y + 26, 15, "#ffd60a", 900);
    text(ctx, beaten ? "BEATEN ✓" : unlocked ? `${skip.ends} ENDS` : "LOCKED 🔒".replace(" 🔒", ""),
      x + w - 18, y + 26, 12, beaten ? "#7ee2a8" : "#9fc6ee", 900, "right", 1);
    text(ctx, skip.name, x + 18, y + 58, 21, unlocked ? "#ffffff" : "#7d8ea3", 900);
    text(ctx, `${skip.town} · ${skip.style} skip`, x + 18, y + 84, 13, "#9fc6ee", 600);
    text(ctx, `skill ${"●".repeat(Math.round(skip.skill * 10))}${"○".repeat(10 - Math.round(skip.skill * 10))}`,
      x + 18, y + 110, 13, "#ffd60a", 700);
    if (unlocked) game.buttons.push({ x, y, w, h, action: `tourPlay:${i}` });
  });
  button(ctx, game, 540, 632, 200, 50, "← BACK", "menu");
}

export function render(ctx, game, t) {
  if (!iceLayer) iceLayer = buildIceLayer();
  ctx.drawImage(iceLayer, 0, 0);
  game.buttons = [];
  const m = game.match;
  if (m) {
    for (const s of m.stones) if (!s.out) drawBrushTrail(ctx, s);
    const counting = new Set((m.countingIds || []));
    for (const s of m.stones) if (!s.out) drawStone(ctx, s, t, counting.has(s.id));
    if (game.screen === "match" && (m.phase === "aim" || m.phase === "charge")) drawAimPreview(ctx, game, t);
    if (game.screen === "match" && (m.phase === "aim" || m.phase === "charge") && m.turn === 0) {
      drawStone(ctx, { x: SHEET.hackX, y: SHEET.centreY, team: 0, angle: 0.4, spin: m.spin, moving: false }, t, true);
      text(ctx, "YOUR STONE", SHEET.hackX, SHEET.centreY + 40, 10, "#123a6e", 900, "center", 1);
    }
    if (m.phase === "slide") {
      const delivered = m.stones.find((s) => s.id === m.deliveredId);
      drawSweepers(ctx, delivered, t, m.sweeping);
    }
    if (game.screen === "match") {
      drawScorebug(ctx, game);
      drawControlBar(ctx, game, t);
      drawBanner(ctx, game);
    }
  }
  if (game.screen === "menu") drawMenu(ctx, game, t);
  if (game.screen === "tour") drawTour(ctx, game);
}
