// Button & Broom — game flow: menu, championship tour, match loop.
// Aim with the mouse, set the turn with Q/E, hold for weight, sweep the
// slide, and call every shot before you throw it.

import { CALLS, COMMENTARY, ICE, ICE_READS, SHEET, SKIPS, VIEW } from "./config.js";
import {
  anyMoving, makeStone, simulateShot, stepStones, stoneSpeed,
} from "./physics.js";
import { judgeCalledShot, lyingCount, ruleOnDelivery, scoreEnd, snapshotPositions, stylePoints } from "./rules.js";
import { chooseAiShot } from "./ai.js";
import { render } from "./render.js";
import { sceneStones } from "./shots.js";
import * as sfx from "./audio.js";

const canvas = document.getElementById("rink");
const ctx = canvas.getContext("2d");

const game = {
  screen: "menu",
  buttons: [],
  menuSkip: 4,
  menuEnds: 8,
  showHow: false,
  tourProgress: loadProgress(),
  match: null,
};

function loadProgress() {
  try { return Math.min(11, Math.max(0, Number(localStorage.getItem("bb-tour")) || 0)); }
  catch { return 0; }
}
function saveProgress() {
  try { localStorage.setItem("bb-tour", String(game.tourProgress)); } catch { /* private mode */ }
}

function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

function newMatch(skipIndex, endsTotal, mode) {
  const skip = SKIPS[skipIndex];
  game.match = {
    skip, skipIndex, mode, endsTotal,
    end: 1, scores: [], totals: [0, 0],
    hammer: Math.random() < 0.5 ? 0 : 1,
    stones: [], thrown: [0, 0], turn: 0,
    phase: "aim", aimAngle: 0, spin: 1, call: "draw",
    weight: 405, chargeDir: 1, deliveredId: -1, sweeping: false,
    ice: pick(ICE_READS), style: 0, crowd: 0.35,
    commentary: "", banner: null, preview: null, countingIds: [],
    lying: { team: -1, points: 0 }, before: null, aiTimer: 0,
    aiShot: null, endTimer: 0, calledBy: 0,
  };
  startEnd(true);
  game.screen = "match";
}

function startEnd(first = false) {
  const m = game.match;
  m.stones = []; m.thrown = [0, 0];
  m.ice = pick(ICE_READS);
  m.turn = 1 - m.hammer; // hammer throws last, so the other side leads off
  m.phase = "aim"; m.banner = null; m.preview = null;
  m.commentary = first
    ? `${m.skip.name} vs you — ${m.hammer === 0 ? "you hold" : "they hold"} the hammer. Call your first shot.`
    : `End ${m.end}. ${m.hammer === 0 ? "Hammer is yours — build a two." : "No hammer — steal or force one."}`;
  refreshLying();
  maybeAiTurn();
}

function refreshLying() {
  const m = game.match;
  m.lying = lyingCount(m.stones);
  m.countingIds = scoreEnd(m.stones).counting.map((s) => s.id);
}

function stoneNumber() {
  const m = game.match;
  return m.thrown[0] + m.thrown[1] + 1;
}

function deliver(team, angle, speed, spin, callId) {
  const m = game.match;
  m.before = snapshotPositions(m.stones);
  const stone = makeStone(team, SHEET.hackX, SHEET.centreY);
  // Pebble variance: no two stones run exactly alike, which is why the
  // preview is a projection and sweeping is a skill.
  const variance = 1 + (Math.random() - 0.5) * 0.012;
  stone.vx = Math.cos(angle) * speed * variance;
  stone.vy = Math.sin(angle) * speed * variance;
  stone.spin = spin; stone.moving = true; stone.delivered = true;
  m.stones.push(stone);
  m.thrown[team]++;
  m.deliveredId = stone.id;
  m.calledBy = team;
  m.phase = "slide";
  m.preview = null;
  sfx.startRumble();
  if (team === 0) m.commentary = `Called ${callId.toUpperCase()} — away it goes. Sweep to bend it home.`;
}

function maybeAiTurn() {
  const m = game.match;
  if (m.turn === 1 && m.thrown[0] + m.thrown[1] < 16 && m.phase === "aim") {
    m.phase = "aiThink";
    m.aiTimer = 0.9;
  }
}

function aiDeliver() {
  const m = game.match;
  const shot = chooseAiShot(m.stones, 1, m.skip, m.ice, {
    stoneNumber: stoneNumber(),
    hasHammer: m.hammer === 1,
    lastStoneOfEnd: stoneNumber() === 16,
  });
  m.aiShot = shot;
  m.commentary = `${m.skip.name} plays the ${shot.kind}.`;
  deliver(1, shot.angle, shot.speed, shot.spin, shot.kind);
}

function settleDelivery() {
  const m = game.match;
  sfx.stopRumble();
  const delivered = m.stones.find((s) => s.id === m.deliveredId);
  const notes = ruleOnDelivery(m.stones, delivered, m.before, stoneNumber() - 1);
  refreshLying();
  if (notes.includes("hogged")) {
    m.commentary = pick(COMMENTARY.hogged);
    sfx.playWhistle();
  } else if (notes.includes("freeGuardRestored")) {
    m.commentary = "Free guard! Protected stone restored, delivered stone removed.";
    sfx.playWhistle();
  } else if (m.calledBy === 0) {
    const landed = judgeCalledShot(m.call, m.stones, delivered, m.before);
    if (landed) {
      const pts = stylePoints(m.call);
      m.style += pts;
      m.crowd = Math.min(1, m.crowd + 0.16);
      m.commentary = `${pick(COMMENTARY[`${m.call}Made`])} +${pts} style.`;
      sfx.playCheer(m.call === "freeze" || m.call === "takeout");
    } else {
      m.crowd = Math.max(0.08, m.crowd - 0.05);
      m.commentary = pick(COMMENTARY.callMissed);
    }
  }
  m.sweeping = false;
  if (m.thrown[0] + m.thrown[1] >= 16) { finishEnd(); return; }
  m.turn = 1 - m.turn;
  m.phase = "aim";
  maybeAiTurn();
}

function finishEnd() {
  const m = game.match;
  const result = scoreEnd(m.stones);
  const row = [0, 0];
  if (result.team !== -1) row[result.team] = result.points;
  m.scores.push(row);
  m.totals[0] += row[0]; m.totals[1] += row[1];
  m.countingIds = result.counting.map((s) => s.id);
  let title, sub;
  if (result.team === -1) {
    title = "BLANK END";
    sub = pick(COMMENTARY.blank);
    // Hammer stays.
  } else {
    const scorer = result.team === 0 ? "YOU SCORE" : `${m.skip.name.toUpperCase()} SCORES`;
    title = `${scorer} ${result.points}`;
    if (result.team !== m.hammer) sub = pick(COMMENTARY.steal);
    else if (result.points === 1) sub = pick(COMMENTARY.force);
    else sub = result.points >= 3 ? "A crooked number — that end may decide the match." : "Two with the hammer. Job done.";
    m.hammer = 1 - result.team;
    if (result.team === 0) { m.crowd = Math.min(1, m.crowd + 0.2); sfx.playCheer(result.points >= 2); }
  }
  const matchOver = m.end >= m.endsTotal && m.totals[0] !== m.totals[1];
  m.banner = {
    title,
    sub: `${sub}  ·  ${m.totals[0]}–${m.totals[1]} after ${m.end} end${m.end > 1 ? "s" : ""}.`,
    hint: matchOver ? "CLICK FOR THE RESULT" : "CLICK FOR THE NEXT END",
  };
  m.phase = "endDone";
  m.matchOver = matchOver;
}

function finishMatch() {
  const m = game.match;
  const won = m.totals[0] > m.totals[1];
  let sub = `Final ${m.totals[0]}–${m.totals[1]} · style ${m.style}.`;
  if (won && m.mode === "tour" && m.skipIndex === game.tourProgress) {
    game.tourProgress = Math.min(11, game.tourProgress + 1);
    saveProgress();
    sub += game.tourProgress >= 11 && m.skipIndex === 11
      ? " You are the Button & Broom champion!"
      : ` Next on the ladder: ${SKIPS[game.tourProgress].name}.`;
  }
  m.banner = {
    title: won ? "🏆 YOU WIN THE MATCH".replace("🏆 ", "") : `${m.skip.name.toUpperCase()} TAKES IT`,
    sub,
    hint: "CLICK TO RETURN TO THE MENU",
  };
  m.phase = "matchDone";
  if (won) sfx.playCheer(true);
}

// ---- input ---------------------------------------------------------------

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) * VIEW.w / r.width,
    y: (e.clientY - r.top) * VIEW.h / r.height,
  };
}

let holding = false;

canvas.addEventListener("pointermove", (e) => {
  const m = game.match;
  if (!m || game.screen !== "match" || m.phase !== "aim" || m.turn !== 0) return;
  const p = canvasPos(e);
  const dx = Math.max(60, p.x - SHEET.hackX);
  m.aimAngle = Math.atan2(p.y - SHEET.centreY, dx);
  m.aimAngle = Math.max(-0.16, Math.min(0.16, m.aimAngle));
});

canvas.addEventListener("pointerdown", (e) => {
  const p = canvasPos(e);
  sfx.playClick();
  for (const b of [...game.buttons].reverse()) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      handleAction(b.action);
      return;
    }
  }
  const m = game.match;
  if (!m || game.screen !== "match") return;
  if (m.phase === "endDone") { advanceAfterEnd(); return; }
  if (m.phase === "matchDone") { game.screen = "menu"; game.match = null; return; }
  holding = true;
  if (m.phase === "aim" && m.turn === 0) startCharge();
});

window.addEventListener("pointerup", () => {
  const m = game.match;
  if (holding && m && m.phase === "charge") releaseDelivery();
  holding = false;
});

window.addEventListener("keydown", (e) => {
  const m = game.match;
  if (e.key === "m" || e.key === "M") { sfx.toggleMute(); return; }
  if (!m || game.screen !== "match") return;
  if (e.key === "q" || e.key === "Q" || e.key === "ArrowLeft") m.spin = -1;
  if (e.key === "e" || e.key === "E" || e.key === "ArrowRight") m.spin = 1;
  const call = CALLS.find((c) => c.key === e.key);
  if (call && m.phase === "aim") m.call = call.id;
  if (e.code === "Space") {
    e.preventDefault();
    if (!holding) {
      holding = true;
      if (m.phase === "aim" && m.turn === 0) startCharge();
      else if (m.phase === "endDone") advanceAfterEnd();
      else if (m.phase === "matchDone") { game.screen = "menu"; game.match = null; }
    }
  }
});

window.addEventListener("keyup", (e) => {
  if (e.code !== "Space") return;
  const m = game.match;
  if (holding && m && m.phase === "charge") releaseDelivery();
  holding = false;
});

function startCharge() {
  const m = game.match;
  m.phase = "charge";
  m.weight = ICE.weightMin;
  m.chargeDir = 1;
}

function releaseDelivery() {
  const m = game.match;
  deliver(0, m.aimAngle, m.weight, m.spin, m.call);
}

function advanceAfterEnd() {
  const m = game.match;
  if (m.matchOver) { finishMatch(); return; }
  m.end++;
  startEnd();
}

function handleAction(action) {
  if (action === "skipPrev") game.menuSkip = (game.menuSkip + SKIPS.length - 1) % SKIPS.length;
  else if (action === "skipNext") game.menuSkip = (game.menuSkip + 1) % SKIPS.length;
  else if (action.startsWith("ends:")) game.menuEnds = Number(action.slice(5));
  else if (action === "playQuick") newMatch(game.menuSkip, game.menuEnds, "quick");
  else if (action === "tour") { game.screen = "tour"; stageBackdrop(); }
  else if (action === "menu") { game.screen = "menu"; stageBackdrop(); }
  else if (action === "how") game.showHow = true;
  else if (action === "howClose") game.showHow = false;
  else if (action.startsWith("tourPlay:")) {
    const i = Number(action.slice(9));
    newMatch(i, SKIPS[i].ends, "tour");
  } else if (action.startsWith("call:")) {
    if (game.match && game.match.phase === "aim") game.match.call = action.slice(5);
  }
}

// A staged house battle behind the menu, so the first frame is already a
// curling rink and not an empty sheet.
function stageBackdrop() {
  const { stones } = sceneStones("cover");
  game.match = {
    skip: SKIPS[game.menuSkip], skipIndex: game.menuSkip, mode: "quick",
    endsTotal: 8, end: 5, scores: [[2, 0], [0, 1], [1, 0], [0, 2]],
    totals: [4, 3], hammer: 0, stones, thrown: [4, 3], turn: 0,
    phase: "aim", aimAngle: -0.048, spin: 1, call: "draw", weight: 408,
    chargeDir: 1, deliveredId: -1, sweeping: false,
    ice: ICE_READS[1], style: 350, crowd: 0.62,
    commentary: "You lie two. Draw around the guard?",
    banner: null, preview: null, countingIds: [], lying: { team: 0, points: 2 },
    before: null, aiTimer: 0, aiShot: null, endTimer: 0, calledBy: 0,
  };
  refreshLying();
  updatePreview();
}

function updatePreview() {
  const m = game.match;
  if (!m || (m.phase !== "aim" && m.phase !== "charge") || m.turn !== 0) { if (m) m.preview = null; return; }
  // Nominal ice: the read on the scorebug tells you how truthful this is.
  m.preview = simulateShot(m.stones, {
    team: 0, angle: m.aimAngle, speed: m.weight, spin: m.spin,
  }, { speed: 1, curl: 1 });
}

// ---- main loop -------------------------------------------------------------

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const m = game.match;
  if (m && game.screen === "match" && !game.frozen) {
    if (m.phase === "charge") {
      m.weight += m.chargeDir * dt * 185;
      if (m.weight >= ICE.weightMax) { m.weight = ICE.weightMax; m.chargeDir = -1; }
      if (m.weight <= ICE.weightMin) { m.weight = ICE.weightMin; m.chargeDir = 1; }
    }
    if (m.phase === "aiThink") {
      m.aiTimer -= dt;
      if (m.aiTimer <= 0) aiDeliver();
    }
    if (m.phase === "slide") {
      const delivered = m.stones.find((s) => s.id === m.deliveredId);
      // Player sweeps their own stone; the rival sweeps theirs by judgement.
      if (m.calledBy === 0) {
        m.sweeping = holding && delivered && !delivered.out;
      } else if (m.aiShot) {
        const speed = delivered ? stoneSpeed(delivered) : 0;
        // Rival sweepers only go to work on a dying stone past the hog
        // line — sweeping a stone with weight just runs it through.
        m.sweeping = m.aiShot.willSweep && delivered && delivered.x > SHEET.hogFarX
          && speed > 55 && speed < 175
          && Math.random() < 0.4 + m.aiShot.sweepSkill * 0.6;
      }
      const steps = 4;
      for (let i = 0; i < steps; i++) {
        const events = stepStones(m.stones, dt / steps, m.ice, m.sweeping ? m.deliveredId : -1);
        for (const ev of events) if (ev.type === "hit") sfx.playClack(ev.force);
      }
      if (delivered) sfx.setRumble(stoneSpeed(delivered), m.sweeping);
      if (!anyMoving(m.stones)) settleDelivery();
    }
    if (m.phase === "aim" || m.phase === "charge") updatePreview();
  }
  render(ctx, game, now / 1000);
  requestAnimationFrame(frame);
}

// ---- screenshot scenes -----------------------------------------------------

function applyShotScene(name) {
  game.frozen = true; // a still scene: render it, do not simulate it away
  stageBackdrop();
  const m = game.match;
  if (name === "tour") {
    game.tourProgress = 5;
    game.screen = "tour";
    return;
  }
  game.screen = "match";
  const { stones, deliveredId } = sceneStones(name);
  m.stones = stones;
  if (name === "sweep") {
    m.end = 6; m.scores = [[2, 0], [0, 1], [1, 0], [0, 2], [2, 0]];
    m.totals = [5, 3]; m.thrown = [5, 5]; m.phase = "slide";
    m.deliveredId = deliveredId; m.sweeping = true; m.calledBy = 0;
    m.call = "draw"; m.weight = 398;
    m.commentary = "Called DRAW — sweep it behind the guard!";
    m.style = 620; m.crowd = 0.78;
  } else if (name === "house") {
    m.end = 8; m.scores = [[2, 0], [0, 1], [1, 0], [0, 2], [2, 0], [0, 1], [1, 0]];
    m.totals = [6, 4]; m.thrown = [7, 8]; m.hammer = 0; m.phase = "aim";
    m.call = "freeze"; m.weight = 402; m.aimAngle = 0.008; m.spin = -1;
    m.commentary = "Last stone, hammer in hand. Freeze on theirs.";
    m.style = 940; m.crowd = 0.92;
  } else {
    m.commentary = "You lie two, hammer yours. Call it.";
  }
  refreshLying();
  updatePreview();
}

const shot = new URLSearchParams(location.search).get("shot");
if (shot) applyShotScene(shot);
else stageBackdrop();
requestAnimationFrame(frame);
