'use strict';
// ===== Valhalla Rising: isometric combo-combat sandbox =====
const HW = 32, HH = 16;            // half tile width/height (px)
const N = 24, MIN = 1.6, MAX = N - 1.6;
const OUT = '#1b1030';
const cvs = document.getElementById('c'), ctx = cvs.getContext('2d');
let W = 0, H = 0;
function resize() { W = cvs.width = innerWidth; H = cvs.height = innerHeight; }
addEventListener('resize', resize); resize();

// ---------- math ----------
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;
function adiff(a, b) { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return Math.abs(d); }
function iso(x, y, z = 0) { return [(x - y) * HW, (x + y) * HH - z * 32]; }
function s2w(sx, sy) { const a = sx / HW, b = sy / HH; return [(a + b) / 2, (b - a) / 2]; }
function sAng(a) { const c = Math.cos(a), s = Math.sin(a); return Math.atan2((c + s) * HH, (c - s) * HW); }
let seed = 1337; function srand() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

// ---------- input ----------
const keys = {};
const mouse = { x: 0, y: 0, moved: -10, down: false };
let buffer = null;
const KEYMAP = { Digit1: 's1', Digit2: 's2', Digit3: 's3', Digit4: 's4', KeyF: 'sig', KeyR: 'ult', Space: 'dodge', ShiftLeft: 'dodge', ShiftRight: 'dodge' };
addEventListener('keydown', e => {
  if (['Space', 'Tab', 'ShiftLeft', 'ShiftRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  if (G.over) { if (e.code === 'Enter') restart(); return; }
  if (KEYMAP[e.code]) request(KEYMAP[e.code]);
});
addEventListener('keyup', e => { keys[e.code] = false; });
cvs.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.moved = G.now; });
cvs.addEventListener('mousedown', e => {
  if (G.over || e.button !== 0) return;
  const s = slotAt(e.clientX, e.clientY);
  if (s) { request(s.id); return; }
  mouse.down = true; request('basic');
});
addEventListener('mouseup', e => { if (e.button === 0) mouse.down = false; });
cvs.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.down = false; });
function request(id) { buffer = { id, t: G.now }; }

// ---------- skills ----------
// times in seconds. hits: t, r (reach), arc (deg), off (forward offset), dmg, cc, kb, hs (hitstop), sh (shake)
const SK = {
  basic1: { name: 'Rune Slash', grp: 'basic', st: 3, dur: .36, chain: .28, col: '#ffffff', swing: [-2.1, .9],
    hits: [{ t: .11, r: 1.7, arc: 120, off: .3, dmg: 14, kb: 1.6, rune: 1 }], move: [[0, .12, 4, 'fwd']] },
  basic2: { name: 'Rune Slash', grp: 'basic', st: 3, dur: .36, chain: .28, col: '#ffffff', swing: [.9, -1.9],
    hits: [{ t: .11, r: 1.7, arc: 120, off: .3, dmg: 16, kb: 1.6, rune: 1 }], move: [[0, .12, 4, 'fwd']] },
  basic3: { name: 'Rune Slash', grp: 'basic', st: 5, dur: .5, chain: .42, col: '#bff4ff', swing: [-2.7, 1.3],
    hits: [{ t: .2, r: 2.0, arc: 150, off: .3, dmg: 26, cc: 'knockdown', kb: 4, hs: .08, sh: 6, rune: 1 }], move: [[.05, .2, 6, 'fwd']] },
  dodge: { name: 'Valhalla Step', grp: 'dodge', dur: .36, st: 18, ifr: [0, .26], col: '#8be9ff', swing: [.6, .6],
    hits: [], move: [[0, .26, 13, 'dash']], ghost: 1 },
  charge: { name: 'Berserker Charge', grp: 'skill', dur: .78, st: 24, sa: [0, .5], col: '#ff5a4a', swing: [0, 0],
    hits: [{ t: .06, sweep: .34, r: 1.4, arc: 360, off: .4, dmg: 32, cc: 'knockdown', kb: 7, hs: .06, sh: 7 }], move: [[.04, .38, 15, 'fwd']] },
  whirl: { name: 'Fenrir Whirlwind', grp: 'skill', dur: 1.15, st: 36, sa: [0, 1.0], col: '#e8fbff', spin: 1,
    hits: [.12, .3, .48, .66].map(t => ({ t, r: 2.4, arc: 360, off: 0, dmg: 14, kb: 1.2, hs: .03, sh: 3 })).concat([{ t: .84, r: 2.6, arc: 360, off: 0, dmg: 24, cc: 'stun', kb: 3, hs: .07, sh: 6 }]), move: [[0, 1, 3.4, 'free']] },
  launcher: { name: 'Valkyrie Rise', grp: 'skill', dur: .62, st: 18, col: '#5ce1ff', swing: [1.4, -2.3],
    hits: [{ t: .16, r: 2.2, arc: 200, off: .3, dmg: 30, cc: 'float', kb: 1, hs: .08, sh: 5 }], move: [[0, .14, 3, 'fwd']] },
  aegis: { name: 'Aegis of Odin', grp: 'skill', dur: .65, st: 28, sa: [0, .45], col: '#ffcc33', hop: .3,
    hits: [{ t: .22, r: 2.6, arc: 360, off: 0, dmg: 16, cc: 'stun', kb: 6, hs: .06, sh: 8, quake: 1 }] },
  sig: { name: 'Thunderfall', grp: 'sig', dur: .95, st: 40, ifr: [.05, .48], col: '#fff36b', swing: [-2.6, 1.4], leap: .46,
    hits: [{ t: .48, r: 2.7, arc: 360, off: 0, dmg: 55, cc: 'stun', kb: 4, hs: .12, sh: 13, bolt: 1, quake: 1 }] },
  sigE: { name: 'Thunderfall (Empowered)', grp: 'sig', dur: 1.15, st: 40, ifr: [.05, .55], col: '#c79bff', swing: [-2.6, 1.4], leap: .46,
    hits: [{ t: .48, r: 3.6, arc: 360, off: 0, dmg: 95, cc: 'bound', kb: 5, hs: .16, sh: 18, bolt: 1, quake: 1 },
      { t: .66, r: 3.2, arc: 360, off: 0, dmg: 28, kb: 2, hs: .04, sh: 7, bolt: 1, quake: 1 },
      { t: .84, r: 3.2, arc: 360, off: 0, dmg: 28, kb: 2, hs: .04, sh: 7, bolt: 1, quake: 1 }] },
  ult: { name: "Valhalla's Wrath", grp: 'ult', dur: 1.45, ifr: [0, 1.45], col: '#ffd700', spin: 1,
    hits: [.2, .38, .56, .74].map(t => ({ t, r: 3.8, arc: 360, off: 0, dmg: 40, kb: .5, hs: .04, sh: 6, bolt: 1 })).concat([{ t: 1.15, r: 5, arc: 360, off: 0, dmg: 140, cc: 'bound', kb: 6, hs: .25, sh: 22, bolt: 1, quake: 1 }]) },
};
for (const k in SK) SK[k].id = k;
// action bar: 6 MMO slots
const BAR = [
  { id: 's1', key: '1', sk: 'charge', icon: 'charge', desc: ['Gap closer. Rush forward through enemies,', 'knocking them down. Super armor.'] },
  { id: 's2', key: '2', sk: 'whirl', icon: 'whirl', desc: ['AoE. Spin for 5 hits around you (steer', 'with WASD), final hit stuns. Super armor.'] },
  { id: 's3', key: '3', sk: 'launcher', icon: 'launcher', desc: ['Launch enemies in front into the air', '(FLOAT). Juggle them with basic attacks.'] },
  { id: 's4', key: '4', sk: 'aegis', icon: 'aegis', desc: ['Defensive. Stun shockwave + a rune ward', 'for 6s: absorbs 15 dmg +12 per Rune spent,', 'heals 4% HP per Rune. Consumes all Runes.'] },
  { id: 'sig', key: 'F', sk: 'sig', icon: 'sig', sig: 1, desc: ['SIGNATURE. Leap to the cursor and call', 'lightning (STUN). Basic hits build Runes:', 'at 5 Runes it is EMPOWERED: bigger,', 'BOUND slam + 2 aftershocks (uses Runes).'] },
  { id: 'ult', key: 'R', sk: 'ult', icon: 'ult', ultS: 1, desc: ['ULTIMATE. Charges from damage dealt', '(and taken). 5 lightning strikes, then a', 'huge BOUND blast. Invulnerable. No stamina.'] },
];

// ---------- game state ----------
const G = { now: 0, over: false };
let P, enemies, parts, teles, decor, banner, waveIdx, waveTimer, hitstop, shake, timeScale, combo, comboT, maxCombo, ult, boss, cam, stats;

function restart() {
  P = { x: N / 2, y: N / 2 + 2, z: 0, hp: 220, maxHp: 220, st: 100, face: -Math.PI * .75, skill: null, flinch: 0, regenDelay: 0, lastAct: -9, winded: 0, exhausted: false, ward: 0, lastSkill: '', lastEnd: -9, moving: false, mdx: 0, mdy: -1, hurtFlash: 0, dead: false, runes: 0, aegis: 0 };
  enemies = []; parts = []; teles = []; banner = null; waveIdx = -1; waveTimer = 1.2;
  hitstop = 0; shake = 0; timeScale = 1; combo = 0; comboT = 0; maxCombo = 0; ult = 0; boss = null;
  stats = { dmg: 0, ults: 0, t0: G.now };
  cam = { x: iso(P.x, P.y)[0], y: iso(P.x, P.y)[1] };
  G.over = false; G.result = null; document.getElementById('over').style.display = 'none';
  buffer = null; mouse.down = false;
}
document.getElementById('restart').onclick = restart;

// ---------- arena prerender ----------
const TILE = []; // 0 grass, 1 stone, 2 outer
const arena = document.createElement('canvas');
const AOX = N * HW + 20, AOY = 20;
(function buildArena() {
  arena.width = N * HW * 2 + 40; arena.height = N * HH * 2 + 140;
  const a = arena.getContext('2d'); a.lineJoin = 'round';
  const c = N / 2;
  for (let i = 0; i < N; i++) { TILE[i] = []; for (let j = 0; j < N; j++) {
    const d = Math.hypot(i + .5 - c, j + .5 - c);
    let t = 0;
    if (d < 3.3 || (d > 6.6 && d < 7.6) || srand() < .05) t = 1;
    if (i === 0 || j === 0 || i === N - 1 || j === N - 1) t = 2;
    TILE[i][j] = t;
  } }
  const P2 = (x, y) => { const [sx, sy] = iso(x, y); return [sx + AOX, sy + AOY]; };
  const DEPTH = 46;
  // side faces
  for (let k = 0; k < N; k++) {
    // left-bottom edge (j = N-1)
    let [x1, y1] = P2(k, N), [x2, y2] = P2(k + 1, N);
    a.fillStyle = k % 2 ? '#9a6436' : '#8c5a30';
    a.beginPath(); a.moveTo(x1, y1); a.lineTo(x2, y2); a.lineTo(x2, y2 + DEPTH); a.lineTo(x1, y1 + DEPTH); a.fill();
    a.fillStyle = '#6d6f8c'; a.beginPath(); a.moveTo(x1, y1 + 18); a.lineTo(x2, y2 + 18); a.lineTo(x2, y2 + DEPTH); a.lineTo(x1, y1 + DEPTH); a.fill();
    a.strokeStyle = 'rgba(27,16,48,.5)'; a.lineWidth = 2; a.beginPath(); a.moveTo(x1, y1); a.lineTo(x1, y1 + DEPTH); a.stroke();
    // right-bottom edge (i = N-1)
    [x1, y1] = P2(N, k); [x2, y2] = P2(N, k + 1);
    a.fillStyle = k % 2 ? '#7a4c28' : '#6f4423';
    a.beginPath(); a.moveTo(x1, y1); a.lineTo(x2, y2); a.lineTo(x2, y2 + DEPTH); a.lineTo(x1, y1 + DEPTH); a.fill();
    a.fillStyle = '#585a76'; a.beginPath(); a.moveTo(x1, y1 + 18); a.lineTo(x2, y2 + 18); a.lineTo(x2, y2 + DEPTH); a.lineTo(x1, y1 + DEPTH); a.fill();
    a.beginPath(); a.moveTo(x1, y1); a.lineTo(x1, y1 + DEPTH); a.stroke();
  }
  // grass lip overhang
  for (let k = 0; k < N; k++) {
    let [x1, y1] = P2(k, N), [x2, y2] = P2(k + 1, N);
    a.fillStyle = '#4fae36'; a.beginPath(); a.moveTo(x1, y1); a.lineTo(x2, y2); a.lineTo(x2, y2 + 7); a.lineTo((x1 + x2) / 2, y2 + 10 + (k % 3) * 2); a.lineTo(x1, y1 + 7); a.fill();
    [x1, y1] = P2(N, k); [x2, y2] = P2(N, k + 1);
    a.fillStyle = '#3f9a2c'; a.beginPath(); a.moveTo(x1, y1); a.lineTo(x2, y2); a.lineTo(x2, y2 + 7); a.lineTo((x1 + x2) / 2, y1 + 10 + (k % 2) * 3); a.lineTo(x1, y1 + 7); a.fill();
  }
  // tops
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const t = TILE[i][j], chk = (i + j) % 2;
    const pts = [P2(i, j), P2(i + 1, j), P2(i + 1, j + 1), P2(i, j + 1)];
    a.fillStyle = t === 1 ? (chk ? '#c3c9d8' : '#b1b8ca') : t === 2 ? (chk ? '#5cbf41' : '#53b23a') : (chk ? '#79d951' : '#6ccb46');
    a.beginPath(); pts.forEach((p, n) => n ? a.lineTo(p[0], p[1]) : a.moveTo(p[0], p[1])); a.closePath(); a.fill();
    a.strokeStyle = t === 1 ? 'rgba(60,50,90,.45)' : 'rgba(30,80,20,.28)'; a.lineWidth = 1.5; a.stroke();
    const [cx, cy] = P2(i + .5, j + .5);
    if (t === 1) { // stone crack/highlight
      a.strokeStyle = 'rgba(255,255,255,.5)'; a.lineWidth = 2; a.beginPath(); a.moveTo(pts[3][0] + 8, pts[3][1]); a.lineTo(pts[0][0], pts[0][1] + 4); a.stroke();
    } else { // grass tufts
      a.strokeStyle = 'rgba(40,110,30,.55)'; a.lineWidth = 2;
      for (let n = 0; n < 2; n++) { const gx = cx + (srand() - .5) * 30, gy = cy + (srand() - .5) * 12; a.beginPath(); a.moveTo(gx - 3, gy); a.lineTo(gx - 1, gy - 5); a.moveTo(gx + 2, gy); a.lineTo(gx + 3, gy - 6); a.stroke(); }
      if (srand() < .08) { a.fillStyle = ['#ffe45c', '#ff8fc8', '#ffffff'][Math.floor(srand() * 3)]; a.beginPath(); a.arc(cx + (srand() - .5) * 20, cy, 3, 0, TAU); a.fill(); a.strokeStyle = OUT; a.lineWidth = 1; a.stroke(); }
    }
  }
  // rune circle
  const [ccx, ccy] = P2(c, c);
  a.save(); a.translate(ccx, ccy); a.scale(1, .5);
  a.strokeStyle = 'rgba(70,170,255,.85)'; a.lineWidth = 5; a.beginPath(); a.arc(0, 0, 3.0 * HW * 1.414, 0, TAU); a.stroke();
  a.lineWidth = 3; a.beginPath(); a.arc(0, 0, 2.3 * HW * 1.414, 0, TAU); a.stroke();
  for (let n = 0; n < 16; n++) { const an = n / 16 * TAU; a.save(); a.rotate(an); a.translate(2.65 * HW * 1.414, 0); a.beginPath(); a.moveTo(-6, -8); a.lineTo(0, 8); a.lineTo(6, -8); a.moveTo(0, -8); a.lineTo(0, 8); a.stroke(); a.restore(); }
  a.restore();
  // thick island outline
  a.strokeStyle = OUT; a.lineWidth = 4;
  const T = P2(0, 0), R = P2(N, 0), B = P2(N, N), L = P2(0, N);
  a.beginPath(); a.moveTo(T[0], T[1]); a.lineTo(R[0], R[1]); a.lineTo(R[0], R[1] + DEPTH); a.lineTo(B[0], B[1] + DEPTH); a.lineTo(L[0], L[1] + DEPTH); a.lineTo(L[0], L[1]); a.closePath(); a.stroke();
  a.lineWidth = 3; a.beginPath(); a.moveTo(L[0], L[1]); a.lineTo(B[0], B[1]); a.lineTo(R[0], R[1]); a.moveTo(B[0], B[1]); a.lineTo(B[0], B[1] + DEPTH); a.stroke();
})();
// decor (trees & runestones on the outer ring)
decor = [];
(function () {
  for (let k = 1; k < N - 1; k += 2) {
    const opts = [[k + .5, .5], [.5, k + .5], [k + .5, N - .5], [N - .5, k + .5]];
    for (const [x, y] of opts) if (srand() < .55) decor.push({ x: x + (srand() - .5) * .3, y: y + (srand() - .5) * .3, kind: srand() < .78 ? 'tree' : 'stone', s: .85 + srand() * .4 });
  }
})();
const clouds = Array.from({ length: 14 }, () => ({ x: rnd(-1, 1), y: rnd(-1, 1), s: rnd(.6, 1.6), d: rnd(.15, .45) }));

// ---------- particles ----------
function addNum(x, y, z, txt, col, size = 22) { parts.push({ k: 'num', x, y, z: z + 1.6, txt, col, size, t: 0, life: .85, dx: rnd(-14, 14) }); }
function addText(x, y, txt, col, size = 18) { parts.push({ k: 'num', x, y, z: 2.4, txt, col, size, t: 0, life: 1.0, dx: 0 }); }
function sparks(x, y, z, col, n = 8, sp = 6) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(sp * .4, sp); parts.push({ k: 'spark', x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rnd(1, 6), t: 0, life: rnd(.25, .5), col }); } }
function ring(x, y, r, col, life = .4, w = 6) { parts.push({ k: 'ring', x, y, r, col, t: 0, life, w }); }
function debris(x, y, n, cols) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(1, 4); parts.push({ k: 'rock', x, y, z: .1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rnd(4, 9), t: 0, life: rnd(.5, .9), col: cols[i % cols.length], s: rnd(3, 6) }); } }
function bolt(x, y) { parts.push({ k: 'bolt', x, y, t: 0, life: .25, seed: Math.random() * 1000 }); }
function bannerSet(txt, sub, col = '#ffcc33') { banner = { txt, sub, col, t: 0, life: 2.2 }; }

// ---------- enemies ----------
let EID = 0;
function spawnDraugr(x, y, elite) {
  enemies.push({ id: ++EID, type: 'draugr', x, y, z: 0, vz: 0, hp: elite ? 160 : 90, maxHp: elite ? 160 : 90, r: .45, ai: 'spawn', aiT: .8, cc: null, ccT: 0, ccHits: [], resistUntil: -1, face: 0, flash: 0, kbx: 0, kby: 0, dead: false, deadT: 0, elite, spd: elite ? 2.7 : 2.3, dmg: elite ? 16 : 11, bounced: false, wob: Math.random() * 9 });
}
function spawnBoss() {
  boss = { id: ++EID, type: 'boss', name: 'HRIMGAR, FROST JOTUN', x: N / 2, y: 5, z: 0, vz: 0, hp: 3000, maxHp: 3000, r: 1.3, ai: 'spawn', aiT: 1.6, cc: null, ccT: 0, ccHits: [], resistUntil: -1, face: Math.PI / 2, flash: 0, kbx: 0, kby: 0, dead: false, deadT: 0, atkI: 0, phase: 1, spd: 1.4, wob: 0 };
  enemies.push(boss);
  bannerSet('HRIMGAR AWAKENS', 'Watch the glowing tiles!', '#7fd4ff');
  shake = 14;
}
function spawnWave(n, elites) {
  for (let i = 0; i < n; i++) {
    let x, y, tries = 0;
    do { x = rnd(MIN, MAX); y = rnd(MIN, MAX); tries++; } while (Math.hypot(x - P.x, y - P.y) < 6 && tries < 50);
    spawnDraugr(x, y, i < elites);
  }
}
const WAVES = [[4, 0], [6, 1], [8, 2], 'boss'];

function applyCC(e, type, h) {
  if (!type) return;
  const isBoss = e.type === 'boss';
  if (G.now < e.resistUntil) { if (Math.random() < .5) addText(e.x, e.y, 'RESIST', '#c8c8e0', 16); return; }
  if (isBoss) {
    if (type === 'float' || type === 'bound') type = 'knockdown';
    e.cc = 'stun'; e.ccT = type === 'knockdown' ? 1.1 : .8; e.ai = 'stag';
    addText(e.x, e.y, 'STAGGER!', '#ffcc33', 22);
    e.resistUntil = G.now + 7; e.ccHits = [];
    return;
  }
  e.ccHits = e.ccHits.filter(t => G.now - t < 6); e.ccHits.push(G.now);
  const air = e.z > .05;
  if (type === 'float') { e.cc = 'float'; e.vz = air ? 7 : 9.5; e.ccT = 9; addText(e.x, e.y, 'FLOAT', '#5ce1ff'); }
  else if (type === 'bound') { e.cc = 'bound'; e.vz = air ? -22 : 5; e.bounced = !air; e.ccT = 1.3; addText(e.x, e.y, 'BOUND', '#ffd166'); }
  else if (type === 'knockdown') { if (air) { e.vz = -10; } else e.vz = 3.5; e.cc = 'knockdown'; e.ccT = 1.3; addText(e.x, e.y, 'KNOCKDOWN', '#ff8a5c'); }
  else if (type === 'stun') { if (air) { e.vz = Math.max(e.vz, 3); e.cc = 'float'; e.ccT = 9; } else { e.cc = 'stun'; e.ccT = 1.6; } addText(e.x, e.y, 'STUN', '#fff36b'); }
  e.ai = 'cc';
  if (e.ccHits.length >= 3) { e.resistUntil = G.now + 5; e.ccHits = []; setTimeout(() => addText(e.x, e.y, 'CC RESIST', '#b0b0d0', 15), 250); }
}

function damageEnemy(e, h, dir, col) {
  if (e.dead || e.ai === 'spawn') return false;
  const downed = e.z > .05 || e.cc === 'knockdown' || e.cc === 'bound';
  let dmg = h.dmg * rnd(.9, 1.1) * (1 + Math.min(combo, 60) * .006);
  if (downed && e.type !== 'boss') dmg *= 1.25;
  const crit = Math.random() < .16; if (crit) dmg *= 1.6;
  dmg = Math.round(dmg);
  e.hp -= dmg; stats.dmg += dmg; e.flash = e.type === 'boss' ? .05 : .1;
  addNum(e.x, e.y, e.z + (e.type === 'boss' ? 2.4 : 0), crit ? dmg + '!' : '' + dmg, crit ? '#ffe14a' : downed ? '#ff9a5c' : '#ffffff', crit ? 30 : 22);
  const kbm = e.type === 'boss' ? .12 : 1;
  e.kbx += Math.cos(dir) * h.kb * kbm * 2.2; e.kby += Math.sin(dir) * h.kb * kbm * 2.2;
  if (e.z > .05 && h.cc !== 'bound' && h.cc !== 'knockdown') e.vz = Math.max(e.vz, 4.2); // juggle
  if (h.cc) applyCC(e, h.cc, h);
  else if (e.type !== 'boss' && e.ai !== 'cc' && e.z <= .05) { e.ai = 'flinch'; e.aiT = .25; }
  sparks(e.x, e.y, e.z + .6, col, crit ? 14 : 8, 7);
  combo++; comboT = 2.2; maxCombo = Math.max(maxCombo, combo);
  ult = Math.min(100, ult + dmg / 11);
  if (h.rune) P.runes = Math.min(5, P.runes + 1);
  if (e.hp <= 0) killEnemy(e);
  return true;
}
function killEnemy(e) {
  e.dead = true; e.deadT = 0; e.vz = 6;
  sparks(e.x, e.y, .6, '#b48cff', 18, 8); ring(e.x, e.y, 1.4, '#b48cff', .45);
  if (e.type === 'boss') {
    timeScale = .25; shake = 25; hitstop = .3;
    for (let i = 0; i < 6; i++) setTimeout(() => { bolt(e.x + rnd(-1.5, 1.5), e.y + rnd(-1.5, 1.5)); sparks(e.x, e.y, 2, '#7fd4ff', 30, 12); }, i * 140);
    setTimeout(() => endGame(true), 2200);
  }
}

// ---------- telegraphs (boss tile attacks) ----------
function tilesWhere(fn) { const out = []; for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) if (fn(i + .5, j + .5, i, j)) out.push([i, j]); return out; }
function addTele(tiles, dur, dmg, delay = 0, kind = 'ice') { teles.push({ tiles, set: new Set(tiles.map(t => t[0] + ',' + t[1])), t: -delay, dur, dmg, kind, done: false }); }
function bossAttack(b) {
  const ph2 = b.phase === 2, dur = ph2 ? .95 : 1.25;
  const dx = P.x - b.x, dy = P.y - b.y, a = Math.atan2(dy, dx);
  const pick = b.atkI++ % 5;
  const lineTiles = (ang, w) => { const c = Math.cos(ang), s = Math.sin(ang); return tilesWhere((x, y) => { const rx = x - b.x, ry = y - b.y; const along = rx * c + ry * s, perp = Math.abs(-rx * s + ry * c); return along > -.5 && along < 13 && perp < w; }); };
  if (pick === 0) { // Glacier Cleave: line(s) toward player
    addTele(lineTiles(a, 1.3), dur, 34);
    if (ph2) { addTele(lineTiles(a + .5, 1.0), dur, 30, .35); addTele(lineTiles(a - .5, 1.0), dur, 30, .35); }
    b.cast = 'cleave'; b.aiT = dur + .5;
  } else if (pick === 1) { // Frost Nova: close ring, then outer donut
    addTele(tilesWhere((x, y) => Math.hypot(x - b.x, y - b.y) < 3.8), dur, 32);
    addTele(tilesWhere((x, y) => { const d = Math.hypot(x - b.x, y - b.y); return d > 4.5 && d < 7.5; }), dur, 28, ph2 ? .8 : 1.1);
    b.cast = 'nova'; b.aiT = dur + 1.4;
  } else if (pick === 2) { // Icicle Rain around the player
    const n = ph2 ? 12 : 8;
    const pts = [[Math.floor(P.x), Math.floor(P.y)]];
    for (let k = 0; k < n; k++) pts.push([Math.floor(P.x + rnd(-6, 6)), Math.floor(P.y + rnd(-6, 6))]);
    const tl = [];
    pts.forEach(([i, j], k) => { for (let u = -1; u <= (k === 0 ? 1 : 0); u++) for (let v = -1; v <= (k === 0 ? 1 : 0); v++) { const ti = i + u, tj = j + v; if (ti > 0 && tj > 0 && ti < N - 1 && tj < N - 1) tl.push([ti, tj]); } });
    addTele(tl, dur + .15, 26, 0, 'icicle');
    b.cast = 'rain'; b.aiT = dur + .6;
  } else if (pick === 3) { // Jotun Cross: world-axis cross through the boss
    const bi = Math.floor(b.x), bj = Math.floor(b.y);
    addTele(tilesWhere((x, y, i, j) => Math.abs(i - bi) <= 1 || Math.abs(j - bj) <= 1), dur + .1, 36);
    if (ph2) addTele(tilesWhere((x, y) => Math.abs((x - b.x) - (y - b.y)) < 1.3 || Math.abs((x - b.x) + (y - b.y)) < 1.3), dur, 30, .7);
    b.cast = 'cross'; b.aiT = dur + 1.0;
  } else { // Stomp chase: three stomps that follow the player
    for (let k = 0; k < 3; k++) setTimeout(() => { if (!b.dead && !G.over) { const pi = P.x, pj = P.y; addTele(tilesWhere((x, y) => Math.hypot(x - pi, y - pj) < 2.0), ph2 ? .7 : .85, 24); } }, k * (ph2 ? 450 : 600));
    b.cast = 'stomp'; b.aiT = ph2 ? 2.3 : 2.8;
  }
  b.ai = 'cast';
}
function updateTeles(dt) {
  for (const T of teles) {
    T.t += dt;
    if (!T.done && T.t >= T.dur) {
      T.done = true; T.boomT = 0;
      shake = Math.max(shake, 9);
      T.tiles.forEach(([i, j], n) => { if (n % 2 === 0) { const x = i + .5, y = j + .5; debris(x, y, 1, T.kind === 'icicle' ? ['#dff6ff', '#8fd8ff'] : ['#bfe9ff', '#6fa8dc', '#ffffff']); } });
      const key = Math.floor(P.x) + ',' + Math.floor(P.y);
      if (T.set.has(key)) hurtPlayer(T.dmg, boss ? boss.x : P.x, boss ? boss.y : P.y, true);
    }
  }
  teles = teles.filter(T => !T.done || T.boomT < .35);
  teles.forEach(T => { if (T.done) T.boomT += dt; });
}

// ---------- player ----------
function hurtPlayer(dmg, fx, fy, aoe) {
  if (P.dead || G.over) return;
  const sk = P.skill;
  if (sk && sk.def.ifr && sk.t >= sk.def.ifr[0] && sk.t <= sk.def.ifr[1]) { addText(P.x, P.y, 'EVADE', '#8be9ff', 18); return; }
  dmg = Math.round(dmg * rnd(.9, 1.1) * (P.winded > 0 ? 1.3 : 1));
  if (P.ward > 0) {
    const ab = Math.min(P.ward, dmg); P.ward -= ab; dmg -= ab;
    addNum(P.x, P.y, .3, 'WARD -' + ab, '#ffcc33', 18);
    if (P.ward <= 0) { P.aegis = 0; ring(P.x, P.y, 1.2, '#ffcc33', .3, 4); }
    if (dmg <= 0) return;
  }
  const sa = sk && sk.def.sa && sk.t >= sk.def.sa[0] && sk.t <= sk.def.sa[1] && P.winded <= 0;
  if (sa) dmg = Math.round(dmg * .6);
  P.hp -= dmg; P.hurtFlash = .2; ult = Math.min(100, ult + dmg / 4);
  addNum(P.x, P.y, .3, '-' + dmg, '#ff4a5a', 24);
  shake = Math.max(shake, 7);
  if (sa) addText(P.x, P.y, 'SUPER ARMOR', '#ffcc33', 15);
  else {
    P.skill = null; P.flinch = aoe ? .45 : .3;
    const a = Math.atan2(P.y - fy, P.x - fx); P.kbx = Math.cos(a) * 6; P.kby = Math.sin(a) * 6;
    combo = 0;
  }
  if (P.hp <= 0) { P.hp = 0; P.dead = true; P.skill = null; setTimeout(() => endGame(false), 1200); }
}
function mouseWorld() { return s2w(mouse.x - G.ox, mouse.y - G.oy + 16); }
function aimAngle() {
  if (G.now - mouse.moved < 3) { const [wx, wy] = mouseWorld(); return Math.atan2(wy - P.y, wx - P.x); }
  return Math.atan2(P.mdy, P.mdx);
}
function skillFor(id) {
  if (id === 'basic') {
    const cur = P.skill ? P.skill.def.id : (G.now - P.lastEnd < .3 ? P.lastSkill : '');
    return cur === 'basic1' ? 'basic2' : cur === 'basic2' ? 'basic3' : 'basic1';
  }
  if (id === 'sig') return P.runes >= 5 ? 'sigE' : 'sig';
  return { s1: 'charge', s2: 'whirl', s3: 'launcher', s4: 'aegis', dodge: 'dodge', ult: 'ult' }[id];
}
function recoveryStart(def) { let t = 0; for (const h of def.hits) t = Math.max(t, h.t + (h.sweep || 0)); return t; }
function unavailable(def) {
  if (P.winded > 0) return 'WINDED';
  if (def.st && P.st < def.st) return 'NO STAMINA';
  if (def.grp === 'ult' && ult < 100) return 'ULTIMATE NOT READY';
  return '';
}
function tryBuffer() {
  if (!buffer && mouse.down && !slotAt(mouse.x, mouse.y)) buffer = { id: 'basic', t: G.now, held: 1 };
  if (!buffer) return;
  if (G.now - buffer.t > .4 || P.dead) { buffer = null; return; }
  if (P.flinch > 0) return;
  if (P.winded > 0) { if (!buffer.held) addText(P.x, P.y, 'WINDED', '#9ad0ff', 14); buffer = null; return; }
  const def = SK[skillFor(buffer.id)];
  if (!def) { buffer = null; return; }
  if (P.skill) {
    const cur = P.skill.def;
    // dodge can cut a move's recovery frames, never its wind-up or active frames
    const can = (def.grp === 'dodge' && cur.grp !== 'ult' && cur.grp !== 'dodge' && (cur.grp === 'basic' || P.skill.t >= recoveryStart(cur))) ||
      (cur.grp === 'basic' && def.grp !== 'basic' && def.grp !== 'dodge') ||
      (cur.grp === 'basic' && def.grp === 'basic' && P.skill.t >= cur.chain);
    if (!can) return; // stays buffered until the current action ends
  }
  const why = unavailable(def);
  if (why) { if (!buffer.held) addText(P.x, P.y, why, '#c8c8e0', 14); buffer = null; return; }
  buffer = null; startSkill(def.id);
}
function startSkill(id) {
  const def = SK[id];
  P.face = aimAngle();
  if (id === 'dodge' && P.moving) P.face = Math.atan2(P.mdy, P.mdx);
  P.skill = { def, t: 0, done: new Set(), sx: P.x, sy: P.y };
  if (def.leap) {
    const [wx, wy] = G.now - mouse.moved < 3 ? mouseWorld() : [P.x + Math.cos(P.face) * 5, P.y + Math.sin(P.face) * 5];
    let dx = wx - P.x, dy = wy - P.y; const d = Math.hypot(dx, dy), m = Math.min(d, 7);
    if (d > .01) { dx = dx / d * m; dy = dy / d * m; } else { dx = dy = 0; }
    P.skill.tx = clamp(P.x + dx, MIN, MAX); P.skill.ty = clamp(P.y + dy, MIN, MAX);
  }
  if (def.st) { P.st -= def.st; if (def.st >= 15) P.regenDelay = .6; if (P.st < 10) { P.st = Math.max(0, P.st); P.exhausted = true; } }
  P.lastAct = G.now;
  if (id === 'ult') { ult = 0; stats.ults++; shake = 10; bannerSet("VALHALLA'S WRATH", '', '#ffd700'); banner.life = 1.3; }
  if (id === 'sigE') { P.runes = 0; addText(P.x, P.y, 'EMPOWERED!', '#c79bff', 18); }
  if (id === 'aegis') {
    const r = P.runes; P.runes = 0; P.aegis = 6; P.ward = 15 + 12 * r;
    const heal = Math.round(P.maxHp * .04 * r);
    if (heal) { P.hp = Math.min(P.maxHp, P.hp + heal); addNum(P.x, P.y, .3, '+' + heal, '#79d951', 24); }
    addText(P.x, P.y, 'WARD ' + P.ward, '#ffcc33', 16); ring(P.x, P.y, 1.6, '#ffcc33', .5, 6);
  }
  if (def.sa) ring(P.x, P.y, 1.1, '#ffcc33', .3, 4);
}
function updatePlayer(dt) {
  // input direction (screen-relative WASD -> world)
  let sx = 0, sy = 0;
  if (keys.KeyW) sy -= 1; if (keys.KeyS) sy += 1; if (keys.KeyA) sx -= 1; if (keys.KeyD) sx += 1;
  let mx = sx + 2 * sy, my = 2 * sy - sx; const ml = Math.hypot(mx, my);
  P.moving = ml > 0 && !P.dead; if (P.moving) { P.mdx = mx / ml; P.mdy = my / ml; }
  if (P.winded > 0) { P.winded -= dt; P.st = Math.min(100, P.st + 22 * dt); if (P.winded <= 0) addText(P.x, P.y, 'RECOVERED', '#79d951', 14); if (Math.random() < .2) sparks(P.x, P.y, 1.6, '#7fd4ff', 1, 1.5); }
  else if (P.regenDelay > 0) P.regenDelay -= dt;
  else { const busy = (P.skill && P.skill.def.grp !== 'dodge') || G.now - P.lastAct < 1.2; P.st = Math.min(100, P.st + (busy ? 8 : 34) * dt); }
  P.hurtFlash = Math.max(0, P.hurtFlash - dt);
  if (P.aegis > 0) { P.aegis = Math.max(0, P.aegis - dt); if (P.aegis <= 0) P.ward = 0; if (Math.random() < .25) sparks(P.x + rnd(-.4, .4), P.y + rnd(-.4, .4), rnd(.2, 1.4), '#ffcc33', 1, 1.5); }
  if (P.kbx) { P.x += P.kbx * dt; P.y += P.kby * dt; P.kbx *= Math.exp(-9 * dt); P.kby *= Math.exp(-9 * dt); if (Math.abs(P.kbx) < .05) P.kbx = P.kby = 0; }
  if (P.dead) { P.x = clamp(P.x, MIN, MAX); P.y = clamp(P.y, MIN, MAX); return; }
  if (P.flinch > 0) { P.flinch -= dt; }
  else if (P.skill) {
    const sk = P.skill, def = sk.def, t0 = sk.t; sk.t += dt; const t1 = sk.t;
    if (def.spin && P.moving) P.face = Math.atan2(P.mdy, P.mdx);
    for (const m of def.move || []) {
      if (t1 > m[0] && t0 < m[1]) {
        const span = Math.min(t1, m[1]) - Math.max(t0, m[0]);
        let a = P.face; if (m[3] === 'back') a += Math.PI;
        if (m[3] === 'free') { if (!P.moving) continue; a = Math.atan2(P.mdy, P.mdx); }
        P.x += Math.cos(a) * m[2] * span; P.y += Math.sin(a) * m[2] * span;
      }
    }
    if (def.ghost && Math.random() < .7) parts.push({ k: 'ghost', x: P.x, y: P.y, z: P.z, face: P.face, t: 0, life: .22 });
    if (def.leap) {
      const k = clamp(t1 / def.leap, 0, 1);
      P.x = lerp(sk.sx, sk.tx, k); P.y = lerp(sk.sy, sk.ty, k); P.z = Math.sin(Math.PI * k) * 2.4;
      if (k < 1 && Math.random() < .5) parts.push({ k: 'ghost', x: P.x, y: P.y, z: P.z, face: P.face, t: 0, life: .2 });
    } else if (def.hop) { const k = clamp(t1 / def.hop, 0, 1); P.z = Math.sin(Math.PI * k) * (def.id === 'slam' ? 1.2 : .9); }
    else P.z = 0;
    def.hits.forEach((h, hi) => {
      const active = h.sweep ? (t1 >= h.t && t0 < h.t + h.sweep) : (t0 < h.t && t1 >= h.t);
      if (!active) return;
      const firstFrame = t0 < h.t && t1 >= h.t;
      const cx = P.x + Math.cos(P.face) * h.off, cy = P.y + Math.sin(P.face) * h.off;
      if (firstFrame) {
        parts.push({ k: 'slash', x: P.x, y: P.y, a: P.face, arc: h.arc, r: h.r, col: def.col, t: 0, life: h.arc >= 360 ? .22 : .16, z: def.leap ? .2 : .55, flip: hi % 2 });
        if (h.quake) { ring(cx, cy, h.r, def.col, .45, 8); debris(cx, cy, 10, ['#9a6436', '#6d6f8c', '#79d951']); shake = Math.max(shake, h.sh || 6); }
        if (h.bolt) { bolt(cx + rnd(-1, 1), cy + rnd(-1, 1)); if (def.grp !== 'ult') bolt(cx, cy); }
      }
      let any = false;
      for (const e of enemies) {
        if (e.dead) continue;
        const key = hi + ':' + e.id;
        if (sk.done.has(key)) continue;
        const dx = e.x - cx, dy = e.y - cy, d = Math.hypot(dx, dy);
        if (d - e.r > h.r) continue;
        if (h.arc < 360 && d > .3 && adiff(Math.atan2(e.y - P.y, e.x - P.x), P.face) > h.arc / 2 * Math.PI / 180) continue;
        if (e.z > 1.8 && !def.leap && def.id !== 'launcher' && !def.spin && e.type !== 'boss') continue;
        sk.done.add(key);
        if (damageEnemy(e, h, Math.atan2(e.y - P.y, e.x - P.x), def.col)) any = true;
      }
      if (any) { hitstop = Math.max(hitstop, h.hs || .05); shake = Math.max(shake, h.sh || 3); }
    });
    if (sk.t >= def.dur) { P.lastSkill = def.id; P.lastEnd = G.now; P.skill = null; P.z = 0; }
    if (!P.skill && P.exhausted) { P.exhausted = false; P.winded = 1.4; buffer = null; addText(P.x, P.y, 'WINDED!', '#9ad0ff', 20); }
  } else {
    P.z = 0;
    if (P.moving) { const sp = P.winded > 0 ? 2.6 : 5.4; P.x += P.mdx * sp * dt; P.y += P.mdy * sp * dt; }
    P.face = aimAngle();
  }
  P.x = clamp(P.x, MIN, MAX); P.y = clamp(P.y, MIN, MAX);
  // don't stand inside the boss
  if (boss && !boss.dead) { const dx = P.x - boss.x, dy = P.y - boss.y, d = Math.hypot(dx, dy), m = boss.r + .4; if (d < m && d > .001 && P.z < 1) { P.x = boss.x + dx / d * m; P.y = boss.y + dy / d * m; } }
  tryBuffer();
}

// ---------- enemy AI ----------
function updateEnemy(e, dt) {
  e.flash = Math.max(0, e.flash - dt);
  if (e.dead) { e.deadT += dt; e.z = Math.max(0, e.z + e.vz * dt); e.vz -= 20 * dt; return; }
  e.x += e.kbx * dt; e.y += e.kby * dt; e.kbx *= Math.exp(-7 * dt); e.kby *= Math.exp(-7 * dt);
  // vertical physics
  if (e.z > 0 || e.vz > 0) {
    e.z += e.vz * dt; e.vz -= (e.cc === 'float' ? 17 : 26) * dt;
    if (e.z <= 0) {
      e.z = 0;
      if (e.cc === 'bound' && !e.bounced) { e.bounced = true; e.vz = 4.5; shake = Math.max(shake, 8); debris(e.x, e.y, 6, ['#9a6436', '#6d6f8c']); ring(e.x, e.y, 1, '#ffd166', .3); }
      else { e.vz = 0; if (e.cc === 'float') { e.cc = 'knockdown'; e.ccT = .7; } }
    }
  }
  const dx = P.x - e.x, dy = P.y - e.y, d = Math.hypot(dx, dy);
  if (e.type === 'boss') return updateBoss(e, dt, dx, dy, d);
  // separation
  for (const o of enemies) { if (o === e || o.dead || o.type === 'boss') continue; const ox = e.x - o.x, oy = e.y - o.y, od = Math.hypot(ox, oy); if (od < .9 && od > .001) { e.x += ox / od * (.9 - od) * .5; e.y += oy / od * (.9 - od) * .5; } }
  if (boss && !boss.dead) { const ox = e.x - boss.x, oy = e.y - boss.y, od = Math.hypot(ox, oy); if (od < boss.r + .5 && od > .001) { e.x = boss.x + ox / od * (boss.r + .5); e.y = boss.y + oy / od * (boss.r + .5); } }
  e.x = clamp(e.x, MIN, MAX); e.y = clamp(e.y, MIN, MAX);
  e.aiT -= dt;
  if (e.ai === 'spawn') { if (e.aiT <= 0) e.ai = 'chase'; return; }
  if (e.ai === 'cc') { e.ccT -= dt; if (e.z <= 0 && e.ccT <= 0) { e.cc = null; e.ai = 'recover'; e.aiT = .35; } return; }
  if (e.ai === 'flinch') { if (e.aiT <= 0) e.ai = 'chase'; return; }
  if (P.dead) return;
  if (e.ai === 'chase') {
    e.face = Math.atan2(dy, dx);
    if (d > 1.25) { e.x += dx / d * e.spd * dt; e.y += dy / d * e.spd * dt; }
    else { e.ai = 'windup'; e.aiT = e.elite ? .45 : .55; }
  } else if (e.ai === 'windup') {
    if (e.aiT <= 0) {
      e.ai = 'recover'; e.aiT = .7;
      parts.push({ k: 'slash', x: e.x, y: e.y, a: e.face, arc: 100, r: 1.4, col: '#ff6b6b', t: 0, life: .14, z: .45 });
      if (d < 1.7 && adiff(Math.atan2(dy, dx), e.face) < 1.0) hurtPlayer(e.dmg, e.x, e.y);
    }
  } else if (e.ai === 'recover') { if (e.aiT <= 0) e.ai = 'chase'; }
}
function updateBoss(b, dt, dx, dy, d) {
  b.aiT -= dt; b.wob += dt;
  if (b.phase === 1 && b.hp < b.maxHp * .5) {
    b.phase = 2; b.spd = 1.9; bannerSet('HRIMGAR ENRAGES!', 'Faster attacks · Draugr reinforcements', '#ff6b6b');
    spawnWave(3, 1); shake = 16; ring(b.x, b.y, 4, '#ff6b6b', .6, 10);
  }
  if (b.ai === 'spawn') { if (b.aiT <= 0) { b.ai = 'idle'; b.aiT = 1; } return; }
  if (b.ai === 'stag') { b.ccT -= dt; if (b.ccT <= 0) { b.cc = null; b.ai = 'idle'; b.aiT = .6; } return; }
  if (P.dead) return;
  b.face = Math.atan2(dy, dx);
  if (b.ai === 'idle') {
    if (d > 2.6) { b.x += dx / d * b.spd * dt; b.y += dy / d * b.spd * dt; }
    if (b.aiT <= 0) bossAttack(b);
  } else if (b.ai === 'cast') {
    if (b.cast === 'stomp' && d > 1.5) { b.x += dx / d * b.spd * .9 * dt; b.y += dy / d * b.spd * .9 * dt; }
    if (b.aiT <= 0) { b.ai = 'idle'; b.aiT = b.phase === 2 ? .7 : 1.2; b.cast = null; }
  }
  b.x = clamp(b.x, MIN + .5, MAX - .5); b.y = clamp(b.y, MIN + .5, MAX - .5);
}

// ---------- waves / flow ----------
function updateFlow(dt) {
  const alive = enemies.filter(e => !e.dead).length;
  if (waveIdx < WAVES.length - 1 && alive === 0) {
    waveTimer -= dt;
    if (waveTimer <= 0) {
      waveIdx++; waveTimer = 2.2;
      const w = WAVES[waveIdx];
      if (w === 'boss') spawnBoss();
      else { spawnWave(w[0], w[1]); bannerSet('WAVE ' + (waveIdx + 1), w[1] ? w[1] + ' elite draugr' : 'Draugr rise from the earth'); }
    }
  }
  enemies = enemies.filter(e => !e.dead || e.deadT < .9 || e === boss);
}
function endGame(win) {
  if (G.over) return;
  G.over = true; G.result = win;
  const o = document.getElementById('over'); o.style.display = 'flex';
  document.getElementById('ovt').textContent = win ? 'VICTORY!' : 'YOU FELL IN BATTLE';
  document.getElementById('ovt').style.color = win ? '#ffcc33' : '#ff6b6b';
  const secs = Math.round(G.now - stats.t0);
  document.getElementById('ovs').innerHTML = `<p>${win ? 'Hrimgar is shattered. Valhalla cheers.' : 'The Valkyries will carry you back…'}</p><p>Time ${secs}s · Max combo <b>${maxCombo}</b> · Damage ${stats.dmg} · Ultimates ${stats.ults}</p>`;
}

// ---------- drawing: chibis ----------
function chibi(x, y, o) {
  const s = o.s || 1, fl = o.flash > 0;
  const F = c => fl ? '#ffffff' : c;
  ctx.save(); ctx.translate(x, y);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (o.lying) { ctx.translate(0, -6 * s); ctx.rotate(o.lying * 1.35); }
  ctx.scale(s * (o.flip ? -1 : 1), s);
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  const oc = o.outline || OUT; ctx.strokeStyle = oc; ctx.lineWidth = o.lw || 3;
  const bob = o.bob || 0;
  if (o.aura) { ctx.save(); ctx.globalAlpha = .35 + .2 * Math.sin(G.now * 30); ctx.fillStyle = o.aura; ctx.beginPath(); ctx.ellipse(0, -26, 26, 36, 0, 0, TAU); ctx.fill(); ctx.restore(); }
  const back = o.back; // facing away from camera
  // cape (behind)
  if (o.cape && !back) { ctx.fillStyle = F(o.cape); ctx.beginPath(); ctx.moveTo(-8, -26 + bob); ctx.quadraticCurveTo(-18, -8, -14, 0); ctx.lineTo(-2, -4); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  // legs
  const st = o.step || 0;
  ctx.fillStyle = F(o.boots || '#5a3a24');
  rr(-8, -11 + st, 7, 11 - st, 3); rr(1, -11 - st, 7, 11 + st, 3);
  // body
  ctx.fillStyle = F(o.body); rr(-10, -27 + bob, 20, 18, 6);
  ctx.fillStyle = F(o.belt || '#6b3f1f'); ctx.fillRect(-10, -14 + bob, 20, 4); ctx.strokeRect(-10, -14 + bob, 20, 4);
  if (o.beard) { ctx.fillStyle = F('#f4fbff'); ctx.beginPath(); ctx.moveTo(-9, -30 + bob); ctx.quadraticCurveTo(0, -6 + bob, 9, -30 + bob); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  if (o.cape && back) { ctx.fillStyle = F(o.cape); ctx.beginPath(); ctx.moveTo(-10, -27 + bob); ctx.lineTo(10, -27 + bob); ctx.lineTo(12, -2); ctx.lineTo(-12, -2); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  // head
  const hy = -40 + bob;
  ctx.fillStyle = F(o.skin); ctx.beginPath(); ctx.arc(0, hy, 14, 0, TAU); ctx.fill(); ctx.stroke();
  if (o.hair) { ctx.fillStyle = F(o.hair); ctx.beginPath(); if (back) ctx.arc(0, hy, 14, 0, TAU); else { ctx.moveTo(-14, hy); ctx.quadraticCurveTo(-15, hy + 12, -9, hy + 10); ctx.lineTo(-11, hy - 2); ctx.closePath(); } ctx.fill(); ctx.stroke(); }
  if (!back) {
    if (o.dazed) { ctx.lineWidth = 2; for (const ex of [-1, 6]) { ctx.beginPath(); ctx.moveTo(ex - 2.5, hy - 1); ctx.lineTo(ex + 2.5, hy + 4); ctx.moveTo(ex + 2.5, hy - 1); ctx.lineTo(ex - 2.5, hy + 4); ctx.stroke(); } ctx.lineWidth = o.lw || 3; }
    else {
      for (const ex of [-1, 7]) { ctx.fillStyle = F(o.eye || '#1b1030'); ctx.beginPath(); ctx.ellipse(ex, hy + 2, 2.6, 4, 0, 0, TAU); ctx.fill(); if (o.glow) { ctx.save(); ctx.shadowColor = o.eye; ctx.shadowBlur = 10; ctx.fill(); ctx.restore(); } else { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + .8, hy, 1.1, 0, TAU); ctx.fill(); } }
      ctx.fillStyle = 'rgba(255,110,140,.45)'; ctx.beginPath(); ctx.ellipse(-6, hy + 7, 3, 2, 0, 0, TAU); ctx.ellipse(11, hy + 7, 3, 2, 0, 0, TAU); ctx.fill();
    }
  }
  // helmet / crown
  if (o.helm) {
    ctx.fillStyle = F(o.helm); ctx.beginPath(); ctx.arc(0, hy - 1, 15, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = F(o.helmBand || '#d9a441'); rr(-15, hy - 4, 30, 5, 2);
    if (o.horns) { ctx.fillStyle = F(o.horns); for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 11, hy - 8); ctx.quadraticCurveTo(sx * 24, hy - 12, sx * 22, hy - 26); ctx.quadraticCurveTo(sx * 17, hy - 16, sx * 6, hy - 13); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
  }
  if (o.crown) { ctx.fillStyle = F('#bff0ff'); ctx.beginPath(); ctx.moveTo(-12, hy - 9); for (let k = 0; k < 5; k++) { ctx.lineTo(-12 + k * 6 + 3, hy - 22 - (k % 2) * 6); ctx.lineTo(-12 + (k + 1) * 6, hy - 10); } ctx.closePath(); ctx.fill(); ctx.stroke(); }
  // weapon arm
  ctx.save(); ctx.translate(7, -20 + bob); ctx.rotate(o.wa || -1);
  if (o.weapon === 'sword') {
    ctx.fillStyle = F('#e9f6ff'); ctx.beginPath(); ctx.moveTo(6, -4); ctx.lineTo(36, -3); ctx.lineTo(42, 0); ctx.lineTo(36, 3); ctx.lineTo(6, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = fl ? '#fff' : '#7fd4ff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(34, 0); ctx.stroke(); ctx.strokeStyle = oc; ctx.lineWidth = o.lw || 3;
    ctx.fillStyle = F('#d9a441'); rr(3, -8, 5, 16, 2); ctx.fillStyle = F('#6b3f1f'); rr(-5, -2.5, 9, 5, 2);
  } else if (o.weapon === 'axe') {
    ctx.fillStyle = F('#7a5230'); rr(-2, -2, 26, 4, 2);
    ctx.fillStyle = F('#b8c2cc'); ctx.beginPath(); ctx.moveTo(18, -2); ctx.quadraticCurveTo(22, -14, 30, -12); ctx.lineTo(28, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (o.weapon === 'club') {
    ctx.fillStyle = F('#8fd8ff'); ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(26, -8); ctx.lineTo(34, -2); ctx.lineTo(30, 6); ctx.lineTo(0, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = F('#e6fbff'); ctx.beginPath(); ctx.moveTo(22, -7); ctx.lineTo(26, -15); ctx.lineTo(29, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = F(o.skin); ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
}
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke(); }
function shadow(sx, sy, w, z) { ctx.fillStyle = 'rgba(27,16,48,' + (.32 / (1 + z * .5)) + ')'; ctx.beginPath(); ctx.ellipse(sx, sy, w / (1 + z * .25), w * .45 / (1 + z * .25), 0, 0, TAU); ctx.fill(); }

function heroOpts(face, extra = {}) {
  const sa = sAng(face), flip = Math.cos(sa) < 0, back = Math.sin(sa) < -.55;
  const sk = P.skill; let wa = -1.1;
  if (sk) {
    const def = sk.def;
    if (def.spin) wa = sk.t * 26;
    else if (def.swing) { const ht = def.hits.length ? def.hits[0].t + .05 : def.dur; const k = clamp(sk.t / ht, 0, 1); wa = lerp(def.swing[0], def.swing[1], 1 - Math.pow(1 - k, 3)); }
  }
  const saOn = sk && sk.def.sa && sk.t >= sk.def.sa[0] && sk.t <= sk.def.sa[1];
  return Object.assign({ s: 1.3, flip: sk && sk.def.spin ? Math.sin(sk.t * 26) > 0 : flip, back: sk && sk.def.spin ? false : back, skin: '#ffd9b0', hair: '#ff7a2f', body: '#e8453c', belt: '#6b3f1f', cape: '#3a7bd5', helm: '#cfd8e6', helmBand: '#d9a441', horns: '#fff4d6', weapon: 'sword', wa, boots: '#5a3a24',
    outline: saOn || P.aegis > 0 ? '#ffb300' : OUT, lw: saOn || P.aegis > 0 ? 4 : 3, aura: saOn ? '#ffcc33' : P.aegis > 0 ? '#ffe9a0' : null, flash: P.hurtFlash > .1 ? 1 : 0, bob: P.moving && !sk ? Math.sin(G.now * 16) * 1.5 : 0, step: P.moving && !sk ? Math.sin(G.now * 16) * 2 : 0 }, extra);
}
function drawPlayer(ox, oy) {
  const [sx, sy] = iso(P.x, P.y); const [, zy] = iso(P.x, P.y, P.z);
  shadow(sx + ox, sy + oy, 22, P.z);
  const sk = P.skill, ifr = sk && sk.def.ifr && sk.t >= sk.def.ifr[0] && sk.t <= sk.def.ifr[1];
  const o = heroOpts(P.face, { alpha: ifr ? .6 : 1, lying: P.dead ? 1 : 0 });
  if (P.flinch > 0) o.wa = .8;
  if (P.winded > 0 && !P.dead) { o.wa = 1.2; o.dazed = 1; o.bob = Math.sin(G.now * 6) * 2; }
  if (P.aegis > 0) { ctx.save(); ctx.translate(sx + ox, sy + oy); ctx.scale(1, .5); ctx.strokeStyle = 'rgba(255,204,51,.85)'; ctx.lineWidth = 4; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -G.now * 60; ctx.beginPath(); ctx.arc(0, 0, 40, 0, TAU); ctx.stroke(); ctx.restore(); }
  chibi(sx + ox, zy + oy, o);
  // aim indicator
  if (!P.dead) { ctx.save(); ctx.translate(sx + ox, sy + oy); const sa = sAng(P.face); ctx.scale(1, .5); ctx.rotate(Math.atan2(Math.sin(sa) * 2, Math.cos(sa))); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(30, -8); ctx.lineTo(44, 0); ctx.lineTo(30, 8); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
}
function drawEnemy(e, ox, oy) {
  const [sx, sy] = iso(e.x, e.y); const zy = sy - e.z * 32;
  const isB = e.type === 'boss';
  const sa = sAng(e.face), flip = Math.cos(sa) < 0, back = Math.sin(sa) < -.6;
  let alpha = 1;
  if (e.ai === 'spawn') { const k = 1 - clamp(e.aiT / (isB ? 1.6 : .8), 0, 1); alpha = k; ctx.save(); ctx.strokeStyle = '#b48cff'; ctx.lineWidth = 4; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.ellipse(sx + ox, sy + oy, 26 * (isB ? 3 : 1), 13 * (isB ? 3 : 1), 0, 0, TAU); ctx.stroke(); ctx.restore(); }
  if (e.dead) alpha = clamp(1 - e.deadT / .9, 0, 1);
  shadow(sx + ox, sy + oy, isB ? 52 : 16, e.z);
  const lying = (e.cc === 'knockdown' || e.cc === 'bound') && e.z < .4 || (e.dead && !isB) ? (flip ? -1 : 1) : 0;
  const wind = e.ai === 'windup';
  let wa = wind ? -2.4 : e.ai === 'recover' && e.aiT > .45 ? 1.2 : -.9;
  if (isB && e.ai === 'cast') wa = -2.6 + Math.sin(G.now * 6) * .2;
  const o = isB
    ? { s: 3.0, flip, back: false, skin: e.phase === 2 ? '#a7b8ff' : '#8cc8f0', body: e.phase === 2 ? '#5a3aa8' : '#3b5ba8', belt: '#2a2050', boots: '#2a3a6a', beard: 1, crown: 1, eye: e.phase === 2 ? '#ff4a5a' : '#6ff7ff', glow: 1, weapon: 'club', wa, flash: e.flash, bob: Math.sin(e.wob * 3) * 1.5, alpha, dazed: e.ai === 'stag', lying: e.dead ? (flip ? -1 : 1) : 0, cape: '#2a4a8a' }
    : { s: e.elite ? 1.3 : 1.08, flip, back, skin: e.elite ? '#c0a6e8' : '#9fd6a8', body: e.elite ? '#a03a5a' : '#6b4a8a', belt: '#3a2a1a', boots: '#3a2a3a', hair: '#e6f0e6', helm: e.elite ? '#4a4a5a' : '#8a6a4a', helmBand: '#5a4a3a', horns: e.elite ? '#e8e0d0' : null, eye: '#ffe14a', glow: 1, weapon: 'axe', wa, flash: e.flash, alpha, lying, dazed: e.cc === 'stun', outline: wind ? '#e0102a' : OUT, lw: wind ? 4 : 3, bob: Math.sin(G.now * 10 + e.wob) * 1 };
  chibi(sx + ox, zy + oy, o);
  if (wind) { ctx.fillStyle = '#ff3045'; ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.font = 'bold 22px Trebuchet MS'; ctx.textAlign = 'center'; ctx.strokeText('!', sx + ox, zy + oy - 84); ctx.fillText('!', sx + ox, zy + oy - 84); }
  const headY = zy + oy - (isB ? 165 : (e.elite ? 86 : 74));
  if (e.cc === 'stun' || e.ai === 'stag') for (let k = 0; k < 3; k++) { const a = G.now * 5 + k * TAU / 3; star(sx + ox + Math.cos(a) * (isB ? 34 : 16), headY + 6 + Math.sin(a) * 5, 5); }
  if (!isB && !e.dead && e.hp < e.maxHp && e.ai !== 'spawn') { const bw = 36; ctx.fillStyle = OUT; ctx.fillRect(sx + ox - bw / 2 - 2, headY - 8, bw + 4, 8); ctx.fillStyle = '#ff4a5a'; ctx.fillRect(sx + ox - bw / 2, headY - 6, bw * Math.max(0, e.hp / e.maxHp), 4); }
  if (!isB && !e.dead && G.now < e.resistUntil) { ctx.font = 'bold 11px Trebuchet MS'; ctx.textAlign = 'center'; ctx.fillStyle = '#d0d0f0'; ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.strokeText('CC IMMUNE', sx + ox, headY - 12); ctx.fillText('CC IMMUNE', sx + ox, headY - 12); }
}
function star(x, y, r) { ctx.fillStyle = '#ffe14a'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr2 = i % 2 ? r * .45 : r; ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } ctx.closePath(); ctx.fill(); ctx.stroke(); }
function drawDecor(d, ox, oy) {
  const [sx, sy] = iso(d.x, d.y); const x = sx + ox, y = sy + oy, s = d.s;
  ctx.lineJoin = 'round'; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
  shadow(x, y, 20 * s, 0);
  if (d.kind === 'tree') {
    ctx.fillStyle = '#7a4c28'; ctx.beginPath(); ctx.roundRect(x - 5 * s, y - 18 * s, 10 * s, 18 * s, 3); ctx.fill(); ctx.stroke();
    const cols = ['#2f8f4a', '#3aa85a', '#4cc26a'];
    for (let k = 0; k < 3; k++) { const w = (28 - k * 6) * s, ty = y - (16 + k * 18) * s; ctx.fillStyle = cols[k]; ctx.beginPath(); ctx.moveTo(x - w, ty); ctx.lineTo(x, ty - 30 * s); ctx.lineTo(x + w, ty); ctx.quadraticCurveTo(x, ty + 8 * s, x - w, ty); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x - 7 * s, y - 80 * s); ctx.lineTo(x, y - 86 * s); ctx.lineTo(x + 7 * s, y - 80 * s); ctx.lineTo(x, y - 77 * s); ctx.fill();
  } else {
    ctx.fillStyle = '#9aa3b8'; ctx.beginPath(); ctx.moveTo(x - 12 * s, y); ctx.lineTo(x - 14 * s, y - 34 * s); ctx.quadraticCurveTo(x, y - 48 * s, x + 13 * s, y - 36 * s); ctx.lineTo(x + 12 * s, y); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#46b4ff'; ctx.lineWidth = 2.5; ctx.save(); ctx.shadowColor = '#46b4ff'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.moveTo(x - 4 * s, y - 30 * s); ctx.lineTo(x + 4 * s, y - 20 * s); ctx.lineTo(x - 4 * s, y - 10 * s); ctx.moveTo(x + 4 * s, y - 30 * s); ctx.lineTo(x + 4 * s, y - 8 * s); ctx.stroke(); ctx.restore();
  }
}
function tilePath(i, j, ox, oy, inset = 0) {
  const c = [iso(i + inset, j + inset), iso(i + 1 - inset, j + inset), iso(i + 1 - inset, j + 1 - inset), iso(i + inset, j + 1 - inset)];
  ctx.beginPath(); c.forEach((p, n) => n ? ctx.lineTo(p[0] + ox, p[1] + oy) : ctx.moveTo(p[0] + ox, p[1] + oy)); ctx.closePath();
}
function drawTeles(ox, oy) {
  for (const T of teles) {
    if (T.t < 0) continue;
    const k = clamp(T.t / T.dur, 0, 1);
    if (!T.done) {
      const pulse = .5 + .5 * Math.sin(G.now * (10 + k * 25));
      const r = 255, g = Math.round(lerp(200, 40, k)), b = Math.round(lerp(40, 40, k));
      ctx.fillStyle = `rgba(${r},${g},${b},${.22 + .35 * k + .15 * pulse})`;
      ctx.strokeStyle = `rgba(160,0,20,${.5 + .4 * k})`; ctx.lineWidth = 2;
      for (const [i, j] of T.tiles) { tilePath(i, j, ox, oy, .06); ctx.fill(); ctx.stroke(); }
      // shrinking inner fill shows timing
      ctx.fillStyle = `rgba(255,${g},40,.55)`;
      for (const [i, j] of T.tiles) { tilePath(i, j, ox, oy, .5 - k * .44); ctx.fill(); }
    } else {
      const a = 1 - T.boomT / .35;
      ctx.fillStyle = T.kind === 'icicle' ? `rgba(220,246,255,${a})` : `rgba(160,225,255,${a * .9})`;
      for (const [i, j] of T.tiles) { tilePath(i, j, ox, oy, 0); ctx.fill(); }
    }
  }
}
function drawIcicles(ox, oy) { // falling icicles above icicle telegraphs, in world pass
  for (const T of teles) {
    if (T.kind !== 'icicle' || T.done || T.t < 0) continue;
    const k = clamp(T.t / T.dur, 0, 1); if (k < .55) continue;
    const fall = (k - .55) / .45;
    T.tiles.forEach(([i, j], n) => { if (n % 3) return; const [sx, sy] = iso(i + .5, j + .5); const y = sy + oy - (1 - fall) * 380; ctx.fillStyle = '#e6fbff'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(sx + ox - 8, y - 34); ctx.lineTo(sx + ox + 8, y - 34); ctx.lineTo(sx + ox, y); ctx.closePath(); ctx.fill(); ctx.stroke(); });
  }
}
function drawParts(ox, oy, layer) {
  for (const p of parts) {
    const life = p.t / p.life;
    if (layer === 0 && p.k === 'ring') {
      const [sx, sy] = iso(p.x, p.y); const r = p.r * (.3 + .9 * life) * HW * 1.414;
      ctx.strokeStyle = p.col; ctx.globalAlpha = 1 - life; ctx.lineWidth = p.w; ctx.beginPath(); ctx.ellipse(sx + ox, sy + oy, r, r / 2, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (layer !== 1) continue;
    if (p.k === 'spark') {
      const [sx, sy] = iso(p.x, p.y, p.z), [ex, ey] = iso(p.x - p.vx * .03, p.y - p.vy * .03, p.z - p.vz * .03);
      ctx.strokeStyle = p.col; ctx.lineWidth = 3 * (1 - life) + 1; ctx.beginPath(); ctx.moveTo(sx + ox, sy + oy); ctx.lineTo(ex + ox, ey + oy); ctx.stroke();
    } else if (p.k === 'rock') {
      const [sx, sy] = iso(p.x, p.y, p.z); ctx.fillStyle = p.col; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5; ctx.globalAlpha = 1 - life * life; ctx.fillRect(sx + ox - p.s / 2, sy + oy - p.s / 2, p.s, p.s); ctx.strokeRect(sx + ox - p.s / 2, sy + oy - p.s / 2, p.s, p.s); ctx.globalAlpha = 1;
    } else if (p.k === 'slash') {
      const half = (p.arc >= 360 ? Math.PI : p.arc / 2 * Math.PI / 180), n = 18;
      const pts = []; for (let i = 0; i <= n; i++) { const a = p.a - half + (2 * half) * i / n; const rr2 = p.r * (.75 + .25 * life); pts.push(iso(p.x + Math.cos(a) * rr2, p.y + Math.sin(a) * rr2, p.z)); }
      const draw = (w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q[0] + ox, q[1] + oy) : ctx.moveTo(q[0] + ox, q[1] + oy)); ctx.stroke(); };
      ctx.globalAlpha = 1 - life; ctx.lineCap = 'round';
      draw(16 * (1 - life) + 4, OUT); draw(12 * (1 - life) + 2, p.col); draw(4, '#ffffff'); ctx.globalAlpha = 1;
    } else if (p.k === 'ghost') {
      const [sx, sy] = iso(p.x, p.y, p.z);
      chibi(sx + ox, sy + oy, heroOpts(p.face, { alpha: .35 * (1 - life), outline: '#5ce1ff', flash: 0, aura: null }));
    } else if (p.k === 'bolt') {
      const [sx, sy] = iso(p.x, p.y); let x = sx + ox, y = sy + oy - 600; const rs = p.seed;
      ctx.globalAlpha = 1 - life;
      const path = [[x, y]]; for (let i = 1; i <= 10; i++) path.push([sx + ox + Math.sin(rs + i * 7.3) * 22, y + i * 60]);
      for (const [w, c] of [[12, OUT], [8, '#fff36b'], [3, '#ffffff']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); path.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); }
      ctx.globalAlpha = 1;
    } else if (p.k === 'num') {
      const [sx, sy] = iso(p.x, p.y, p.z); const up = life * 48, sc = life < .15 ? 1 + (.15 - life) * 4 : 1;
      ctx.globalAlpha = life > .7 ? (1 - life) / .3 : 1;
      ctx.font = `900 ${Math.round(p.size * sc)}px Trebuchet MS`; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = OUT; ctx.fillStyle = p.col;
      ctx.strokeText(p.txt, sx + ox + p.dx * life, sy + oy - up); ctx.fillText(p.txt, sx + ox + p.dx * life, sy + oy - up); ctx.globalAlpha = 1;
    }
  }
}
function updateParts(dt) {
  for (const p of parts) {
    p.t += dt;
    if (p.k === 'spark' || p.k === 'rock') { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= 18 * dt; if (p.z < 0) { p.z = 0; p.vz *= -.3; p.vx *= .6; p.vy *= .6; } }
  }
  parts = parts.filter(p => p.t < p.life);
}

// ---------- HUD ----------
function txt(s, x, y, size, col, align = 'left', lw = 5) { ctx.font = `900 ${size}px Trebuchet MS`; ctx.textAlign = align; ctx.lineJoin = 'round'; ctx.lineWidth = lw; ctx.strokeStyle = OUT; ctx.strokeText(s, x, y); ctx.fillStyle = col; ctx.fillText(s, x, y); }
function bar(x, y, w, h, k, col, bg = '#3a2a50') { ctx.fillStyle = OUT; ctx.beginPath(); ctx.roundRect(x - 3, y - 3, w + 6, h + 6, 6); ctx.fill(); ctx.fillStyle = bg; ctx.fillRect(x, y, w, h); ctx.fillStyle = col; ctx.fillRect(x, y, w * clamp(k, 0, 1), h); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(x, y, w * clamp(k, 0, 1), h * .35); }
// hotbar layout + hit test
function barLayout() {
  const S = Math.round(clamp(W / 18, 50, 64)), g = 10, extra = 14;
  const total = 6 * S + 5 * g + 2 * extra;
  let x = W / 2 - total / 2; const y = H - S - 24;
  return BAR.map((b, i) => { if (i === 4 || i === 5) x += extra; const r = { b, x, y, s: S }; x += S + g; return r; });
}
function slotAt(mx, my) { if (!W) return null; for (const r of barLayout()) if (mx >= r.x && mx <= r.x + r.s && my >= r.y && my <= r.y + r.s) return r.b; return null; }
const ICONBG = { charge: ['#ff8a6b', '#a3202a'], whirl: ['#c8f4ff', '#3a7bd5'], launcher: ['#8ff0ff', '#1f7f9f'], aegis: ['#ffe58a', '#b07a10'], sig: ['#e2c4ff', '#5a2aa8'], ult: ['#fff0a0', '#d0501a'], basic: ['#ffffff', '#6a7a9a'], dodge: ['#c8f7ff', '#2a8aa8'] };
function drawIcon(kind, cx, cy, s) {
  const [c1, c2] = ICONBG[kind];
  const gr = ctx.createRadialGradient(cx - s * .15, cy - s * .2, s * .05, cx, cy, s * .7); gr.addColorStop(0, c1); gr.addColorStop(1, c2);
  ctx.fillStyle = gr; ctx.fillRect(cx - s / 2, cy - s / 2, s, s);
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s / 48, s / 48);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
  const poly = (pts, fill) => { ctx.fillStyle = fill; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); ctx.stroke(); };
  if (kind === 'charge') {
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; for (const y of [-10, 0, 10]) { ctx.beginPath(); ctx.moveTo(-18, y); ctx.lineTo(-6 - Math.abs(y) * .4, y); ctx.stroke(); }
    ctx.strokeStyle = OUT; ctx.lineWidth = 3; poly([[-4, -8], [8, -8], [8, -16], [20, 0], [8, 16], [8, 8], [-4, 8]], '#ffe14a');
  } else if (kind === 'whirl') {
    for (let k = 0; k < 3; k++) { ctx.save(); ctx.rotate(k * TAU / 3); ctx.strokeStyle = OUT; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, 13, 0, 1.6); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5; ctx.stroke(); poly([[13, -2], [19, 6], [9, 6]], '#e9f6ff'); ctx.restore(); }
    ctx.fillStyle = '#ffe14a'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, TAU); ctx.fill(); ctx.stroke();
  } else if (kind === 'launcher') {
    poly([[-16, 2], [-8, -6], [-12, 10]], '#ffffff'); poly([[16, 2], [8, -6], [12, 10]], '#ffffff');
    poly([[0, -20], [12, -4], [5, -4], [5, 16], [-5, 16], [-5, -4], [-12, -4]], '#5ce1ff');
  } else if (kind === 'aegis') {
    ctx.fillStyle = '#c87a2a'; ctx.beginPath(); ctx.arc(0, 0, 17, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#cfd8e6'; ctx.beginPath(); ctx.arc(0, 0, 11, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#2a8aff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(0, 7); ctx.moveTo(-5, -4); ctx.lineTo(0, 1); ctx.lineTo(5, -4); ctx.stroke();
    ctx.strokeStyle = OUT; ctx.fillStyle = '#ffe14a'; for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; ctx.beginPath(); ctx.arc(Math.cos(a) * 14, Math.sin(a) * 14, 1.8, 0, TAU); ctx.fill(); }
  } else if (kind === 'sig') {
    ctx.save(); ctx.rotate(-.5); ctx.fillStyle = '#7a4c28'; ctx.beginPath(); ctx.roundRect(-3, -2, 6, 22, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#cfd8e6'; ctx.beginPath(); ctx.roundRect(-14, -16, 28, 15, 3); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#d9a441'; ctx.fillRect(-14, -10, 28, 3); ctx.strokeRect(-14, -10, 28, 3); ctx.restore();
    poly([[10, -20], [3, -6], [9, -6], [2, 8], [17, -10], [11, -10], [16, -20]], '#fff36b');
  } else if (kind === 'ult') {
    ctx.fillStyle = '#ffe14a'; ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 9 : 21; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e9f6ff'; ctx.beginPath(); ctx.moveTo(-3, 12); ctx.lineTo(-3, -14); ctx.lineTo(0, -19); ctx.lineTo(3, -14); ctx.lineTo(3, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d9a441'; ctx.beginPath(); ctx.roundRect(-9, 8, 18, 4, 2); ctx.fill(); ctx.stroke();
  } else if (kind === 'basic') {
    ctx.save(); ctx.rotate(-.8); poly([[-4, -18], [4, -18], [4, 8], [-4, 8]], '#e9f6ff'); ctx.fillStyle = '#d9a441'; ctx.beginPath(); ctx.roundRect(-10, 8, 20, 4, 2); ctx.fill(); ctx.stroke(); ctx.restore();
  } else if (kind === 'dodge') {
    for (const [dx, a] of [[-10, .35], [-3, .65], [5, 1]]) { ctx.globalAlpha = a; poly([[dx - 6, -12], [dx + 8, 0], [dx - 6, 12], [dx - 2, 0]], '#ffffff'); } ctx.globalAlpha = 1;
  }
  ctx.restore();
}
function drawSlot(x, y, s, kind, o) {
  ctx.save();
  ctx.fillStyle = OUT; ctx.beginPath(); ctx.roundRect(x - 4, y - 4, s + 8, s + 8, 10); ctx.fill();
  ctx.beginPath(); ctx.roundRect(x, y, s, s, 7); ctx.clip();
  drawIcon(kind, x + s / 2, y + s / 2, s);
  if (o.charge != null && o.charge < 1) { ctx.fillStyle = 'rgba(15,8,30,.7)'; ctx.fillRect(x, y, s, s * (1 - o.charge)); ctx.fillStyle = '#ffd700'; ctx.fillRect(x, y + s * (1 - o.charge) - 2, s, 3); }
  if (o.dim) { ctx.fillStyle = 'rgba(40,30,60,.45)'; ctx.fillRect(x, y, s, s); }
  ctx.restore();
  const bc = o.active ? '#ffffff' : o.glow ? `hsl(45,100%,${55 + 20 * Math.sin(G.now * 8)}%)` : o.border || '#8a7aa8';
  ctx.strokeStyle = bc; ctx.lineWidth = o.active || o.glow ? 4 : 2.5; ctx.beginPath(); ctx.roundRect(x, y, s, s, 7); ctx.stroke();
  if (o.cost != null) { const cw = String(o.cost).length * 7 + 12, cx0 = x + s - cw + 6, cy0 = y + s - 12; ctx.fillStyle = o.dim ? '#5a2a3a' : '#2f7a2a'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(cx0, cy0, cw, 17, 6); ctx.fill(); ctx.stroke(); txt(String(o.cost), cx0 + cw / 2, cy0 + 13, 12, o.dim ? '#ff9a9a' : '#d8ffd0', 'center', 2); }
  if (o.center) txt(o.center, x + s / 2, y + s / 2 + 6, Math.round(s * .26), '#ffe14a', 'center', 4);
  if (o.key) { ctx.fillStyle = OUT; ctx.beginPath(); ctx.roundRect(x - 6, y - 8, Math.max(20, o.key.length * 8 + 10), 18, 5); ctx.fill(); txt(o.key, x - 6 + Math.max(20, o.key.length * 8 + 10) / 2, y + 6, 12, '#ffe14a', 'center', 2); }
}
function drawHotbar() {
  const L = barLayout(), S = L[0].s;
  // basic + dodge mini slots on the left
  const ms = Math.round(S * .72), mx = L[0].x - 2 * ms - 34, my = L[0].y + S - ms;
  const basicAct = P.skill && P.skill.def.grp === 'basic';
  drawSlot(mx, my, ms, 'basic', { key: 'LMB', active: basicAct, cost: '3-5', dim: !!unavailable(SK.basic3) });
  drawSlot(mx + ms + 14, my, ms, 'dodge', { key: 'SPACE', dim: !!unavailable(SK.dodge), active: P.skill && P.skill.def.grp === 'dodge', cost: SK.dodge.st });
  // stamina bar above the hotbar
  const bx = mx, bw = L[5].x + S - mx, by = L[0].y - 34;
  bar(bx, by, bw, 10, P.st / 100, P.winded > 0 ? '#7fa8ff' : P.st < 25 ? '#ffb13b' : '#79d951');
  txt(P.winded > 0 ? 'WINDED ' + P.winded.toFixed(1) + 's' : 'STAMINA ' + Math.floor(P.st), bx, by - 6, 11, P.winded > 0 ? '#9ad0ff' : '#d8ffd0', 'left', 3);
  if (P.ward > 0) txt('WARD ' + Math.ceil(P.ward) + ' · ' + P.aegis.toFixed(1) + 's', bx + bw, by - 6, 11, '#ffcc33', 'right', 3);
  let hover = null;
  for (const r of L) {
    const b = r.b, def = SK[b.id === 'sig' ? skillFor('sig') : b.sk];
    const why = unavailable(def);
    const active = P.skill && (P.skill.def.id === def.id || (b.sig && P.skill.def.grp === 'sig'));
    const o = { key: b.key, active, dim: !!why && !b.ultS, cost: def.st };
    if (b.sig) { o.border = '#c79bff'; if (P.runes >= 5 && !why) o.glow = 1; }
    if (b.ultS) { o.border = '#ff8a3c'; o.charge = ult / 100; if (ult >= 100) o.glow = 1; else o.center = Math.floor(ult) + '%'; }
    drawSlot(r.x, r.y, r.s, b.icon, o);
    if (b.sig) { // rune pips
      for (let k = 0; k < 5; k++) { const px = r.x + r.s / 2 + (k - 2) * 11, py = r.y - 13, on = k < P.runes; ctx.fillStyle = on ? (P.runes >= 5 ? '#e2c4ff' : '#9a6bff') : '#3a2a50'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, py - 5); ctx.lineTo(px + 4, py); ctx.lineTo(px, py + 5); ctx.lineTo(px - 4, py); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    }
    if (mouse.x >= r.x && mouse.x <= r.x + r.s && mouse.y >= r.y && mouse.y <= r.y + r.s) hover = r;
  }
  // labels
  txt('SIGNATURE', L[4].x + S / 2, L[4].y + S + 17, 10, '#e2c4ff', 'center', 3);
  txt('ULTIMATE', L[5].x + S / 2, L[5].y + S + 17, 10, '#ffb36b', 'center', 3);
  if (hover) drawTooltip(hover);
}
function drawTooltip(r) {
  const b = r.b, def = SK[b.id === 'sig' ? skillFor('sig') : b.sk];
  const lines = b.desc, w = 290, h = 58 + lines.length * 16;
  const x = clamp(r.x + r.s / 2 - w / 2, 8, W - w - 8), y = r.y - h - 26;
  ctx.fillStyle = 'rgba(27,16,48,.92)'; ctx.strokeStyle = b.sig ? '#c79bff' : b.ultS ? '#ff8a3c' : '#ffcc33'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.stroke();
  txt(def.name, x + 12, y + 22, 15, '#ffcc33', 'left', 3);
  const meta = b.ultS ? `[${b.key}]  ·  Divine charge ${Math.floor(ult)}% / 100` : `[${b.key}]  ·  Stamina ${def.st}  ·  ${def.dur.toFixed(2)}s commit` + (def.sa ? '  ·  Super armor' : def.ifr ? '  ·  I-frames' : '');
  txt(meta, x + 12, y + 40, 11, '#a8e6ff', 'left', 3);
  lines.forEach((l, i) => txt(l, x + 12, y + 60 + i * 16, 12, '#ffffff', 'left', 3));
}
function drawHUD() {
  // player
  txt('BRYNJA', 22, 34, 20, '#ffcc33');
  txt('Rune Valkyrie', 120, 34, 14, '#ffffff', 'left', 4);
  bar(22, 44, 260, 18, P.hp / P.maxHp, '#ff4a5a'); txt(Math.ceil(P.hp) + ' / ' + P.maxHp, 152, 59, 13, '#fff', 'center', 3);
  bar(22, 72, 200, 9, P.st / 100, P.winded > 0 ? '#7fa8ff' : '#79d951');
  // wave
  const wtxt = waveIdx < 0 ? 'Get ready…' : WAVES[waveIdx] === 'boss' ? 'BOSS' : `Wave ${waveIdx + 1} / 3`;
  txt(wtxt, W / 2, 34, 20, '#ffffff', 'center');
  if (boss && !boss.dead) { const bw = Math.min(560, W * .5); txt(boss.name + (boss.phase === 2 ? '  ·  ENRAGED' : ''), W / 2, 62, 16, boss.phase === 2 ? '#ff6b6b' : '#7fd4ff', 'center', 4); bar(W / 2 - bw / 2, 70, bw, 16, boss.hp / boss.maxHp, boss.phase === 2 ? '#ff4a8a' : '#7fd4ff'); if (G.now < boss.resistUntil) txt('stagger immune', W / 2, 104, 12, '#c8c8e0', 'center', 3); }
  // combo (right)
  const rx = W - 30;
  if (combo > 1) { const pop = 1 + Math.max(0, comboT - 2.0) * 2; txt(combo + '', rx, 70, Math.round(56 * pop), '#ffffff', 'right', 7); txt('HIT COMBO', rx, 92, 16, '#ffcc33', 'right', 4); bar(rx - 120, 100, 120, 5, comboT / 2.2, '#ffcc33'); }
  txt('WASD move · mouse aim · hover skills for info', W - 16, H - 12, 11, '#ffffff', 'right', 3);
  drawHotbar();
  // banner
  if (banner) {
    const k = banner.t / banner.life, a = k < .15 ? k / .15 : k > .8 ? (1 - k) / .2 : 1, sc = k < .15 ? 1.6 - k * 4 : 1;
    ctx.globalAlpha = a; txt(banner.txt, W / 2, H * .3, Math.round(54 * sc), banner.col, 'center', 8); if (banner.sub) txt(banner.sub, W / 2, H * .3 + 36, 18, '#ffffff', 'center', 4); ctx.globalAlpha = 1;
  }
}

// ---------- main loop ----------
function render() {
  // sky
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#7cc8ff'); g.addColorStop(.6, '#bfe6ff'); g.addColorStop(1, '#f2faff');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const shx = (Math.random() - .5) * shake * 2, shy = (Math.random() - .5) * shake * 2;
  const ox = Math.round(W / 2 - cam.x + shx), oy = Math.round(H / 2 - cam.y + shy + 40);
  G.ox = ox; G.oy = oy;
  // parallax clouds
  ctx.strokeStyle = OUT; ctx.lineWidth = 3;
  for (const c of clouds) {
    const x = ((c.x * W * 1.2 - cam.x * c.d + G.now * 8 * c.d) % (W * 1.4) + W * 1.4) % (W * 1.4) - W * .2, y = ((c.y * H - cam.y * c.d) % (H * 1.2) + H * 1.2) % (H * 1.2) - H * .1;
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); for (const [dx, dy, r] of [[-40, 0, 26], [0, -14, 34], [40, 0, 26], [10, 8, 28]]) { ctx.moveTo(x + dx * c.s + r * c.s, y + dy * c.s); ctx.arc(x + dx * c.s, y + dy * c.s, r * c.s, 0, TAU); } ctx.stroke(); ctx.fill();
  }
  ctx.drawImage(arena, ox - AOX, oy - AOY);
  drawTeles(ox, oy);
  drawParts(ox, oy, 0);
  // depth-sorted world
  const list = [];
  for (const d of decor) list.push([d.x + d.y, () => drawDecor(d, ox, oy)]);
  for (const e of enemies) list.push([e.x + e.y, () => drawEnemy(e, ox, oy)]);
  list.push([P.x + P.y, () => drawPlayer(ox, oy)]);
  list.sort((a, b) => a[0] - b[0]);
  for (const [, f] of list) f();
  drawIcicles(ox, oy);
  drawParts(ox, oy, 1);
  if (P.hurtFlash > 0) { ctx.fillStyle = `rgba(255,40,60,${P.hurtFlash})`; ctx.fillRect(0, 0, W, H); }
  if (hitstop > .08) { ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(0, 0, W, H); }
  drawHUD();
}
let last = performance.now();
function frame(t) {
  let rdt = Math.min(.05, (t - last) / 1000); last = t;
  step(rdt);
  render();
  requestAnimationFrame(frame);
}
function step(rdt) {
  shake = Math.max(0, shake - rdt * 45);
  if (banner) { banner.t += rdt; if (banner.t > banner.life) banner = null; }
  timeScale = Math.min(1, timeScale + rdt * .6);
  if (hitstop > 0) { hitstop -= rdt; updateParts(rdt * .15); return; }
  const dt = rdt * timeScale;
  G.now += dt;
  if (!G.over) { updatePlayer(dt); for (const e of enemies) updateEnemy(e, dt); updateTeles(dt); updateFlow(dt); }
  updateParts(dt);
  comboT -= dt; if (comboT <= 0) combo = 0;
  const [tx, ty] = iso(P.x, P.y); cam.x = lerp(cam.x, tx, 1 - Math.exp(-7 * rdt)); cam.y = lerp(cam.y, ty, 1 - Math.exp(-7 * rdt));
}
// debug / test hooks
window.G = G;
G.debug = {
  state: () => ({ hp: P.hp, x: P.x, y: P.y, enemies: enemies.filter(e => !e.dead).length, wave: waveIdx, combo, maxCombo, ult: Math.round(ult), runes: P.runes, st: Math.round(P.st), winded: +P.winded.toFixed(2), ward: P.ward, boss: boss ? boss.hp : null, skill: P.skill && P.skill.def.id, teles: teles.length, over: G.over, result: G.result }),
  skipToBoss: () => { enemies = []; waveIdx = 2; waveTimer = .1; },
  fullUlt: () => { ult = 100; },
  slots: () => barLayout().map(r => ({ id: r.b.id, x: r.x + r.s / 2, y: r.y + r.s / 2 })),
  nearScreen: () => { let best = null, bd = 1e9; for (const e of enemies) { if (e.dead) continue; const d = Math.hypot(e.x - P.x, e.y - P.y); if (d < bd) { bd = d; best = e; } } if (!best) return null; const [sx, sy] = iso(best.x, best.y); return [sx + G.ox, sy + G.oy - 16]; },
  teleK: () => teles.reduce((m, T) => T.done ? m : Math.max(m, T.t / T.dur), 0),
  bossHp: n => { if (boss) boss.hp = n; },
  godmode: () => { P.maxHp = P.hp = 99999; },
};
restart();
requestAnimationFrame(frame);
