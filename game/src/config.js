// Button & Broom — sheet geometry, teams, the 12-skip championship ladder,
// ice conditions and the called-shot catalogue. One clear job: the numbers
// and names every other module reads.

export const VIEW = { w: 1280, h: 720 };

// The sheet, seen from above. x runs hack -> house, y across the sheet.
export const SHEET = {
  left: 56, right: 1224, top: 138, bottom: 612,
  hackX: 168, centreY: 375,
  hogNearX: 300, hogFarX: 812,
  houseX: 1046, houseY: 375,
  houseR: 148,          // 12-foot ring
  ring8R: 99, ring4R: 50, buttonR: 15,
  teeX: 1046, backX: 1194,
  stoneR: 15,
};

export const TEAMS = [
  { id: 0, name: "YOU", handle: "#e63946", handleDark: "#8f1d2c", cloth: "#f4f6f8" },
  { id: 1, name: "RIVAL", handle: "#ffd60a", handleDark: "#9a7b00", cloth: "#20242c" },
];

// Physics feel, in pixels and seconds. A draw to the button leaves the hack
// near 405 px/s; a firm take-out is 620+. Sweeping cuts friction and curl.
export const ICE = {
  friction: 92,          // px/s^2 of slide deceleration on fresh pebble
  sweptFriction: 74,     // while the brooms are down
  curl: 15.5,            // lateral px/s^2 at full turn, late in the slide
  sweptCurlShare: 0.52,  // sweeping straightens the line to this share
  restitution: 0.94,     // stone-on-stone, granite on granite
  stopSpeed: 4,
  weightMin: 300, weightMax: 660,
};

// Ice is re-pebbled between ends: speed and curl drift, and the skip reads
// it on the scorebug. The preview line assumes nominal ice, so the read
// matters — that gap is where sweeping earns its keep.
export const ICE_READS = [
  { name: "Keen ice", note: "fast, curls late", speed: 0.94, curl: 1.12 },
  { name: "Honest ice", note: "true to the broom", speed: 1.0, curl: 1.0 },
  { name: "Heavy ice", note: "slow, needs weight", speed: 1.08, curl: 0.92 },
  { name: "Swingy ice", note: "big finish, aim wide", speed: 0.98, curl: 1.3 },
  { name: "Straight ice", note: "little finish", speed: 1.02, curl: 0.74 },
];

// The called shot: declare it before delivery, land it for style points and
// crowd heat. It turns every stone into a small promise.
export const CALLS = [
  { id: "draw", key: "1", label: "DRAW", blurb: "rest in the house" },
  { id: "takeout", key: "2", label: "TAKE-OUT", blurb: "remove a rival stone" },
  { id: "guard", key: "3", label: "GUARD", blurb: "park in front of the house" },
  { id: "freeze", key: "4", label: "FREEZE", blurb: "stop touching a rival stone" },
];

// Twelve skips up the ladder. skill drives aim/weight error and how deep the
// AI searches; style biases which shots it loves.
export const SKIPS = [
  { name: "Pippa Vale", town: "Duluth", skill: 0.18, style: "draw", ends: 4, line: "First tour stop. She draws, you learn." },
  { name: "Marcus Finn", town: "Winnipeg", skill: 0.26, style: "guard", ends: 4, line: "Loves a centre guard and a long end." },
  { name: "Sofia Lind", town: "Uppsala", skill: 0.34, style: "draw", ends: 4, line: "Feather weight, ice-cold draw game." },
  { name: "Tomas Rey", town: "Inverness", skill: 0.42, style: "hit", ends: 4, line: "If it sits in the house, he hits it." },
  { name: "Aiko Mori", town: "Kitami", skill: 0.5, style: "freeze", ends: 6, line: "Freezes onto your shot stone. Rude." },
  { name: "Jonas Beck", town: "Bern", skill: 0.57, style: "guard", ends: 6, line: "Builds a wall, then hides behind it." },
  { name: "Freya Nilsen", town: "Trondheim", skill: 0.64, style: "draw", ends: 6, line: "Come-around artist. Guards don't scare her." },
  { name: "Callum Ross", town: "Perth", skill: 0.71, style: "hit", ends: 6, line: "Double take-outs are his party trick." },
  { name: "Ingrid Haug", town: "Oslo", skill: 0.78, style: "freeze", ends: 8, line: "Reads ice like a newspaper." },
  { name: "Silas Crowe", town: "Halifax", skill: 0.85, style: "guard", ends: 8, line: "Steals ends for a living." },
  { name: "Yuki Tanaka", town: "Sapporo", skill: 0.92, style: "draw", ends: 8, line: "Last-stone draws to the button. Every time." },
  { name: "The Button Baron", town: "—", skill: 0.98, style: "hit", ends: 8, line: "Champion. Hammer or not, he plans three stones deep." },
];

export const COMMENTARY = {
  drawMade: ["Right on the broom — that's a called draw, landed.", "Weight perfect. The crowd felt that one."],
  takeoutMade: ["Cleaned out! Called it, hit it, gone.", "Granite on granite — rival stone removed."],
  guardMade: ["Parked in front. The house has a doorman now.", "Guard set. Come and get it."],
  freezeMade: ["Frozen on. That stone is going nowhere.", "Touching! A freeze you could frame."],
  callMissed: ["The call goes begging this time.", "Not the shot that was called — still, play on."],
  hogged: ["Hogged! It never crossed the far hog line.", "Too light — the hog line claims another."],
  blank: ["Blank end. Hammer stays where it is.", "No score. The hammer is kept, the tension too."],
  steal: ["A steal! Scoring without the hammer.", "Stolen end — that's a skip's delight."],
  force: ["Forced to one. Textbook defence.", "Just the single. The hammer did its job, barely."],
};
