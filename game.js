'use strict';
// ===== Valhalla Rising: openings and finishers =====
const HW = 32, HH = 16;
const N = 24, MIN = 1.6, MAX = N - 1.6;
const OUT = '#1b1030';
const cvs = document.getElementById('c'), ctx = cvs.getContext('2d');
let W = 0, H = 0;
function resize() { W = cvs.width = innerWidth; H = cvs.height = innerHeight; }
addEventListener('resize', resize); resize();

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;
function adiff(a, b) { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return Math.abs(d); }
function iso(x, y, z = 0) { return [(x - y) * HW, (x + y) * HH - z * 32]; }
function s2w(sx, sy) { const a = sx / HW, b = sy / HH; return [(a + b) / 2, (b - a) / 2]; }
function sAng(a) { const c = Math.cos(a), s = Math.sin(a); return Math.atan2((c + s) * HH, (c - s) * HW); }
let seed = 1337; function srand() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

// ---------- feel helpers ----------
let hitstop = 0, shake = 0, timeScale = 1, flash = 0, camZ = 1, camZTo = 1, muted = false;
function punch(z, hs, sh, ts) {
  if (z) camZTo = Math.max(camZTo, z);
  if (hs) hitstop = Math.max(hitstop, hs);
  if (sh) shake = Math.max(shake, sh);
  if (ts != null) timeScale = Math.min(timeScale, ts);
}
function bumpFlash(a = .12) { flash = Math.max(flash, a); }

// ---------- audio (synthesized) ----------
let AC;
function audio() {
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return null;
  if (!AC) AC = new C();
  if (AC.state === 'suspended') AC.resume();
  return AC;
}
function envGain(ac, t, gain, atk, dur) {
  const g = ac.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + atk);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  g.connect(ac.destination);
  return g;
}
function sfx(id) {
  if (muted) return;
  const ac = audio(); if (!ac) return;
  const t = ac.currentTime;
  const osc = (freq, typ, gain, atk, dur, slide) => {
    const o = ac.createOscillator(); o.type = typ;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, slide), t + dur);
    o.connect(envGain(ac, t, gain, atk, dur)); o.start(t); o.stop(t + dur + .05);
  };
  const noise = (gain, dur, freq) => {
    const n = ac.createBufferSource(), len = Math.ceil(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    n.buffer = buf;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 1800;
    n.connect(f); f.connect(envGain(ac, t, gain, .005, dur)); n.start(t); n.stop(t + dur);
  };
  switch (id) {
    case 'slash': osc(420, 'sawtooth', .07, .005, .09, 180); noise(.05, .07, 4000); break;
    case 'whoosh': noise(.08, .16, 900); osc(180, 'sine', .04, .01, .14, 80); break;
    case 'impact': osc(90, 'sine', .18, .003, .16, 45); noise(.1, .08, 700); break;
    case 'thud': osc(70, 'sine', .22, .004, .22, 35); noise(.12, .12, 500); break;
    case 'open': osc(520, 'triangle', .09, .008, .2, 880); osc(780, 'sine', .05, .01, .25, 1200); break;
    case 'finisher': osc(140, 'sine', .2, .004, .28, 50); osc(660, 'sawtooth', .06, .01, .2, 220); noise(.12, .14, 1200); break;
    case 'thunder': noise(.22, .35, 800); osc(55, 'sine', .25, .01, .5, 30); noise(.1, .5, 300); break;
    case 'parry': osc(880, 'square', .08, .002, .08, 1400); osc(1320, 'triangle', .06, .002, .12, 2000); noise(.06, .06, 6000); break;
    case 'ult': osc(60, 'sine', .28, .02, .8, 30); noise(.18, .6, 600); osc(400, 'sawtooth', .05, .02, .4, 100); break;
    case 'ready': osc(660, 'sine', .06, .01, .3, 990); osc(990, 'triangle', .04, .02, .35, 1320); break;
    case 'aspect': osc(220, 'sine', .1, .02, .6, 440); osc(440, 'triangle', .07, .03, .7, 880); break;
    case 'hurt': osc(160, 'sawtooth', .1, .003, .15, 70); noise(.08, .1, 600); break;
    case 'step': noise(.03, .05, 1400); break;
    case 'ui': osc(880, 'sine', .03, .005, .06, 1200); break;
  }
}

// ---------- input ----------
const keys = {};
const mouse = { x: 0, y: 0, moved: -10, down: false, rdown: false };
let buffer = null;
const KEYMAP = {
  Digit1: 's1', Digit2: 's2', Digit3: 's3', Digit4: 's4',
  KeyF: 'sig', KeyR: 'ult', Space: 'dodge', ShiftLeft: 'dodge', ShiftRight: 'dodge'
};
addEventListener('keydown', e => {
  if (['Space', 'Tab', 'ShiftLeft', 'ShiftRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  audio();
  if (e.code === 'KeyM') { muted = !muted; return; }
  if (G.over) { if (e.code === 'Enter') restart(); return; }
  if (KEYMAP[e.code]) request(KEYMAP[e.code]);
});
addEventListener('keyup', e => { keys[e.code] = false; });
cvs.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.moved = G.now; });
cvs.addEventListener('mousedown', e => {
  if (G.over) return;
  audio();
  const s = slotAt(e.clientX, e.clientY);
  if (s) { request(s.id); return; }
  if (e.button === 0) { mouse.down = true; request('basic'); }
  if (e.button === 2) request('parry');
});
addEventListener('mouseup', e => { if (e.button === 0) mouse.down = false; });
cvs.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.down = false; });
function request(id) { buffer = { id, t: G.now }; }

// ---------- skills ----------
const SK = {
  basic1: { name: 'Rune Slash', grp: 'basic', role: 'pressure', dur: .28, chain: .16, col: '#ffffff', swing: [-2.0, .8],
    hits: [{ t: .08, r: 1.7, arc: 120, off: .3, dmg: 11, kb: 1.4 }], move: [[0, .1, 5, 'fwd']] },
  basic2: { name: 'Rune Slash', grp: 'basic', role: 'pressure', dur: .28, chain: .16, col: '#ffffff', swing: [.8, -1.8],
    hits: [{ t: .08, r: 1.7, arc: 120, off: .3, dmg: 13, kb: 1.4 }], move: [[0, .1, 5, 'fwd']] },
  basic3: { name: 'Rune Slash', grp: 'basic', role: 'pressure', dur: .4, chain: .28, col: '#bff4ff', swing: [-2.6, 1.2],
    hits: [{ t: .14, r: 2.0, arc: 150, off: .3, dmg: 18, kb: 2.4, hs: .06, sh: 4 }], move: [[.04, .16, 6, 'fwd']] },
  dodge: { name: 'Valhalla Step', grp: 'dodge', role: 'defense', dur: .26, ifr: [0, .2], col: '#8be9ff', swing: [.6, .6],
    hits: [], move: [[0, .2, 15, 'dash']], ghost: 1 },
  parry: { name: 'Aegis Guard', grp: 'parry', role: 'setup', dur: .55, parry: [0, .34], sa: [0, .34], col: '#ffcc33', swing: [-.4, -.4], hits: [] },
  charge: { name: 'Berserker Charge', grp: 'setup', role: 'setup', dur: .55, sa: [0, .48], col: '#ff5a4a', swing: [0, 0], cc: 'knockdown',
    hits: [{ t: .08, sweep: .34, r: 1.55, arc: 360, off: .5, dmg: 20, cc: 'knockdown', kb: 7, hs: .06, sh: 6, breakG: 1 }], move: [[.02, .4, 22, 'fwd']], ghost: 1 },
  whirl: { name: 'Fenrir Whirlwind', grp: 'setup', role: 'setup', dur: .92, sa: [0, .92], col: '#e8fbff', spin: 1, cc: 'stun',
    hits: [.08, .26, .44, .62].map(t => ({ t, r: 2.35, arc: 360, off: 0, dmg: 9, kb: 1.1, hs: .025, sh: 2 })).concat([{ t: .78, r: 2.55, arc: 360, off: 0, dmg: 16, cc: 'stun', kb: 3, hs: .07, sh: 6 }]), move: [[0, .92, 3.6, 'free']] },
  launcher: { name: 'Valkyrie Rise', grp: 'setup', role: 'setup', dur: .42, col: '#5ce1ff', swing: [1.3, -2.4], cc: 'float',
    hits: [{ t: .11, r: 2.35, arc: 220, off: .35, dmg: 16, cc: 'float', kb: 1, hs: .07, sh: 5 }], move: [[0, .12, 5, 'fwd']] },
  crush: { name: 'Crush', grp: 'finisher', role: 'finisher', want: 'crush', dur: .62, col: '#ffd166', swing: [-2.8, 1.6], hop: .32,
    hits: [{ t: .32, r: 2.6, arc: 160, off: .7, dmg: 28, cc: 'bound', kb: 3, hs: .08, sh: 8, quake: 1 }] },
  sky: { name: 'Skyrend', grp: 'finisher', role: 'finisher', want: 'skyrend', dur: .7, col: '#5ce1ff', swing: [1.6, -2.5],
    hits: [
      { t: .16, r: 2.4, arc: 200, off: .2, dmg: 18, kb: .4, hs: .05, sh: 4 },
      { t: .32, r: 2.5, arc: 200, off: .2, dmg: 18, kb: .4, hs: .05, sh: 4 },
      { t: .5, r: 2.7, arc: 220, off: .3, dmg: 24, cc: 'bound', kb: 3, hs: .1, sh: 10, quake: 1 }
    ] },
  pierce: { name: 'Pierce', grp: 'finisher', role: 'finisher', want: 'pierce', dur: .5, col: '#fff36b', swing: [-.2, -.2],
    hits: [{ t: .18, r: 2.8, arc: 50, off: 1.1, dmg: 32, kb: 5, hs: .1, sh: 8, bolt: 1 }], move: [[.1, .22, 8, 'fwd']] },
  cleave: { name: 'Rune Cleave', grp: 'finisher', role: 'finisher', want: 'none', dur: .5, col: '#c8c8e0', swing: [-2.4, 1.2],
    hits: [{ t: .22, r: 2.1, arc: 140, off: .4, dmg: 22, kb: 3, hs: .05, sh: 4 }] },
  sig: { name: 'Thunderfall', grp: 'sig', role: 'finisher', dur: .78, ifr: [.04, .5], col: '#fff36b', swing: [-2.6, 1.4], leap: .46, soul: 50,
    hits: [{ t: .48, r: 2.9, arc: 360, off: 0, dmg: 42, cc: 'stun', kb: 4, hs: .1, sh: 12, bolt: 1, quake: 1 }] },
  ult: { name: "Valhalla's Wrath", grp: 'ult', role: 'finisher', dur: 1.5, ifr: [0, 1.5], col: '#ffd700', spin: 1, soul: 100,
    hits: [.18, .36, .54, .72].map(t => ({ t, r: 4.0, arc: 360, off: 0, dmg: 32, kb: .4, hs: .05, sh: 7, bolt: 1 })).concat([{ t: 1.18, r: 5.2, arc: 360, off: 0, dmg: 160, cc: 'bound', kb: 6, hs: .22, sh: 22, bolt: 1, quake: 1 }]) },
};
for (const k in SK) SK[k].id = k;

const BAR = [
  { id: 's1', key: '1', sk: 'charge', icon: 'charge', role: 'SETUP', desc: ['Rush through a foe and knock them down.', 'Breaks a guarded elite. Cancel into 4 or F.'] },
  { id: 's2', key: '2', sk: 'whirl', icon: 'whirl', role: 'SETUP', desc: ['Spin through a group (steer with WASD).', 'The last hit stuns. Cancel into 4 or F.'] },
  { id: 's3', key: '3', sk: 'launcher', icon: 'launcher', role: 'SETUP', desc: ['Launch a foe into the air.', 'Juggle with LMB, then cash in with 4 or F.'] },
  { id: 's4', key: '4', sk: 'crush', icon: 'fin', role: 'FINISHER', fin: 1, desc: ['Cash in an opening. Changes with their state:', 'DOWN / BOUND → Crush   LAUNCHED → Skyrend', 'STUNNED → Pierce. Weak if they are ready.'] },
  { id: 'sig', key: 'F', sk: 'sig', icon: 'sig', sig: 1, role: 'SIGNATURE', desc: ['Leap to the cursor and bring down lightning.', 'Costs 50 Soul. Devastating on an opening,', 'and a correct hit awakens Valkyrie Aspect.'] },
  { id: 'ult', key: 'R', sk: 'ult', icon: 'ult', ultS: 1, role: 'ULTIMATE', desc: ['Call down Valhalla. Costs 100 Soul, built by', 'openings and finishers landed on them.', 'Invulnerable, slow-motion, huge bound blast.'] },
];

const STINFO = {
  stun: { col: '#fff36b', label: 'STUNNED', fin: 'PIERCE', want: 'pierce' },
  knockdown: { col: '#ff8a5c', label: 'DOWN', fin: 'CRUSH', want: 'crush' },
  float: { col: '#5ce1ff', label: 'LAUNCHED', fin: 'SKYREND', want: 'skyrend' },
  bound: { col: '#ffd166', label: 'BOUND', fin: 'CRUSH', want: 'crush' },
};

// ---------- game state ----------
const G = { now: 0, over: false, taught: false };
let P, enemies, parts, teles, decor, banner, waveIdx, waveTimer, combo, comboT, maxCombo, soul, aspect, boss, cam, stats, route, danger;

function restart() {
  P = { x: N / 2, y: N / 2 + 2, z: 0, hp: 240, maxHp: 240, face: -Math.PI * .75, skill: null, flinch: 0, lastSkill: '', lastEnd: -9, moving: false, mdx: 0, mdy: -1, hurtFlash: 0, dead: false, dodgeN: 0, dodgeT: 0, parryOk: false, kbx: 0, kby: 0 };
  enemies = []; parts = []; teles = []; banner = null; waveIdx = -1; waveTimer = 1.2;
  hitstop = 0; shake = 0; timeScale = 1; flash = 0; camZ = 1; camZTo = 1;
  combo = 0; comboT = 0; maxCombo = 0; soul = 0; aspect = 0; boss = null; route = ''; danger = 0;
  stats = { dmg: 0, finish: 0, parries: 0, aspects: 0, t0: G.now };
  cam = { x: iso(P.x, P.y)[0], y: iso(P.x, P.y)[1] };
  G.over = false; G.result = null; G.taught = false;
  document.getElementById('over').style.display = 'none';
  buffer = null; mouse.down = false;
  bannerSet('CREATE AN OPENING', '1 Charge    2 Whirl    3 Launch    RMB Parry', '#ffcc33');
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
function addNum(x, y, z, txt, col, size = 22) { parts.push({ k: 'num', x, y, z: z + 1.6, txt, col, size, t: 0, life: .9, dx: rnd(-14, 14) }); }
function addText(x, y, txt, col, size = 18) { parts.push({ k: 'num', x, y, z: 2.6, txt, col, size, t: 0, life: 1.05, dx: 0 }); }
function sparks(x, y, z, col, n = 8, sp = 6) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(sp * .4, sp); parts.push({ k: 'spark', x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rnd(1, 6), t: 0, life: rnd(.25, .5), col }); } }
function ring(x, y, r, col, life = .4, w = 6) { parts.push({ k: 'ring', x, y, r, col, t: 0, life, w }); }
function debris(x, y, n, cols) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(1, 4); parts.push({ k: 'rock', x, y, z: .1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rnd(4, 9), t: 0, life: rnd(.5, .9), col: cols[i % cols.length], s: rnd(3, 6) }); } }
function bolt(x, y) { parts.push({ k: 'bolt', x, y, t: 0, life: .28, seed: Math.random() * 1000 }); sfx('thunder'); }
function bannerSet(txt, sub, col = '#ffcc33', life, pri) {
  if (banner && banner.pri && !pri) return;
  banner = { txt, sub, col, t: 0, life: life || 2.4, pri: !!pri };
}

// ---------- enemies ----------
let EID = 0;
function spawnDraugr(x, y, elite) {
  enemies.push({ id: ++EID, type: 'draugr', x, y, z: 0, vz: 0, hp: elite ? 150 : 72, maxHp: elite ? 150 : 72, r: .45, ai: 'spawn', aiT: .7, cc: null, ccT: 0, ccHits: [], lastCC: '', lastCCT: -9, resistUntil: -1, face: 0, flash: 0, kbx: 0, kby: 0, dead: false, deadT: 0, elite, spd: elite ? 2.6 : 2.3, dmg: elite ? 16 : 12, bounced: false, wob: Math.random() * 9, guard: !!elite, guardCD: 0 });
}
function spawnBoss() {
  boss = { id: ++EID, type: 'boss', name: 'HRIMGAR, FROST JOTUN', x: N / 2, y: 5, z: 0, vz: 0, hp: 2800, maxHp: 2800, r: 1.3, ai: 'spawn', aiT: 1.6, cc: null, ccT: 0, ccHits: [], lastCC: '', lastCCT: -9, resistUntil: -1, face: Math.PI / 2, flash: 0, kbx: 0, kby: 0, dead: false, deadT: 0, atkI: 0, phase: 1, spd: 1.4, wob: 0, cracks: new Set(), armor: true };
  enemies.push(boss);
  bannerSet('HRIMGAR AWAKENS', 'Crack his ice armor with different setups, then finish', '#7fd4ff');
  punch(1.06, .1, 14, .45); bumpFlash(.15); sfx('thunder');
}
function spawnWave(n, elites) {
  for (let i = 0; i < n; i++) {
    let x, y, tries = 0;
    do { x = rnd(MIN, MAX); y = rnd(MIN, MAX); tries++; } while (Math.hypot(x - P.x, y - P.y) < 6 && tries < 50);
    spawnDraugr(x, y, i < elites);
  }
}
const WAVES = [[4, 0], [6, 1], [8, 2], 'boss'];

function stateOf(e) {
  if (!e || e.dead) return null;
  if (e.z > .45) return 'float';
  return e.cc;
}
function aimedEnemy() {
  let best = null, bd = 5.5, a = P.face;
  for (const e of enemies) {
    if (e.dead || e.ai === 'spawn') continue;
    const dx = e.x - P.x, dy = e.y - P.y, d = Math.hypot(dx, dy);
    if (d - e.r > 4.8) continue;
    const ang = adiff(Math.atan2(dy, dx), a);
    const score = d + ang * 1.2;
    if (score < bd) { bd = score; best = e; }
  }
  return best;
}
function anyOpen() {
  for (const e of enemies) if (!e.dead && stateOf(e) && G.now >= (e.resistUntil || 0)) return stateOf(e);
  return null;
}
function pickFinisher() {
  const st = stateOf(aimedEnemy()) || anyOpen();
  if (st === 'float') return 'sky';
  if (st === 'knockdown' || st === 'bound') return 'crush';
  if (st === 'stun') return 'pierce';
  return 'cleave';
}
function addSoul(n, why) {
  const prev = soul;
  const m = aspect > 0 ? 1.35 : 1;
  soul = Math.min(100, soul + n * m);
  if (prev < 50 && soul >= 50) sfx('ready');
  if (prev < 100 && soul >= 100) sfx('ready');
}

function openEnemy(e, type) {
  const info = STINFO[type];
  if (!info) return;
  e.prompt = info.fin;
  e.promptT = 1.6;
  if (!G.taught) { G.taught = true; bannerSet(info.label + '!', 'Press  4  ' + info.fin + '   or   F  Thunderfall', info.col, 1.9, 1); }
  sfx('open');
  punch(1.04, .08, 5, .55);
  ring(e.x, e.y, e.type === 'boss' ? 2.2 : 1.15, info.col, .45, 6);
}

function crackBoss(e, type) {
  if (e.type !== 'boss' || !e.armor || e.ai === 'stag') return;
  if (type === 'bound') type = 'knockdown';
  const before = e.cracks.size;
  e.cracks.add(type);
  if (e.cracks.size > before) {
    addText(e.x, e.y, 'ARMOR CRACKS', '#7fd4ff', 18);
    punch(1.04, .08, 8);
    sfx('thud');
  }
  const need = e.phase === 2 ? 2 : 3;
  if (e.cracks.size >= need) {
    e.armor = false; e.cracks = new Set();
    e.cc = 'stun'; e.ccT = e.phase === 2 ? 1.6 : 2.3; e.ai = 'stag';
    e.resistUntil = -1;
    addText(e.x, e.y, 'ARMOR SHATTERED', '#ffe14a', 26);
    bannerSet('NOW!', 'Finish him — 4 or F', '#ffe14a', 1.5, 1);
    punch(1.1, .16, 14, .4); bumpFlash(.18); debris(e.x, e.y, 16, ['#bfe9ff', '#ffffff', '#8fd8ff']);
    openEnemy(e, 'stun');
    sfx('finisher');
  }
}

function applyCC(e, type) {
  if (!type) return false;
  const isBoss = e.type === 'boss';
  if (G.now < e.resistUntil) { addText(e.x, e.y, 'RESIST', '#c8c8e0', 15); return false; }
  if (isBoss) {
    crackBoss(e, type);
    return !e.armor;
  }
  // same-type spam: they adapt
  if (e.lastCC === type && G.now - e.lastCCT < 2.6) {
    addText(e.x, e.y, 'ADAPTED', '#c8c8e0', 16);
    return false;
  }
  e.ccHits = e.ccHits.filter(t => G.now - t < 7); e.ccHits.push(G.now);
  const air = e.z > .05;
  if (type === 'float') { e.cc = 'float'; e.vz = air ? 7.2 : 9.8; e.ccT = 9; addText(e.x, e.y, 'LAUNCHED', '#5ce1ff', 22); }
  else if (type === 'bound') { e.cc = 'bound'; e.vz = air ? -24 : 5; e.bounced = !air; e.ccT = 1.15; addText(e.x, e.y, 'BOUND', '#ffd166', 22); }
  else if (type === 'knockdown') { e.vz = air ? -11 : 3.6; e.cc = 'knockdown'; e.ccT = 1.45; addText(e.x, e.y, 'DOWN', '#ff8a5c', 22); }
  else if (type === 'stun') { if (air) { e.vz = Math.max(e.vz, 3); e.cc = 'float'; e.ccT = 9; type = 'float'; addText(e.x, e.y, 'LAUNCHED', '#5ce1ff', 22); } else { e.cc = 'stun'; e.ccT = 1.85; addText(e.x, e.y, 'STUNNED', '#fff36b', 22); } }
  e.lastCC = type; e.lastCCT = G.now; e.ai = 'cc'; e.guard = false;
  openEnemy(e, e.cc);
  if (e.ccHits.length >= 3) { e.resistUntil = G.now + 4.5; e.ccHits = []; setTimeout(() => { if (!e.dead) addText(e.x, e.y, 'RECOVERING', '#b0b0d0', 14); }, 200); }
  return true;
}

function damageEnemy(e, h, dir, col, def) {
  if (e.dead || e.ai === 'spawn') return false;
  const st = stateOf(e) || (P.skill && P.skill.locked) || null;
  const isFin = def && (def.grp === 'finisher' || def.grp === 'sig' || def.grp === 'ult');
  const want = def && def.want;
  const correct = isFin && (
    def.grp === 'ult' ? !!st :
    def.grp === 'sig' ? !!st :
    (want === 'crush' && (st === 'knockdown' || st === 'bound')) ||
    (want === 'skyrend' && st === 'float') ||
    (want === 'pierce' && st === 'stun')
  );
  const whiff = isFin && def.grp === 'finisher' && !correct;
  let dmg = h.dmg * rnd(.94, 1.08) * (1 + Math.min(combo, 40) * .008);
  if (aspect > 0) dmg *= 1.25;
  if (e.guard && !h.breakG && e.type !== 'boss') { dmg *= .28; addText(e.x, e.y, 'GUARD', '#c8d4ff', 14); sfx('impact'); }
  if (e.type === 'boss' && e.armor && !isFin) dmg *= .7;
  if (correct) dmg *= def.grp === 'ult' ? 1.55 : def.grp === 'sig' ? 2.35 : 2.45;
  else if (whiff) dmg *= .55;
  if (e.guard && h.breakG) { e.guard = false; e.guardCD = 4; addText(e.x, e.y, 'GUARD BREAK', '#ffcc33', 20); punch(1.05, .08, 7); sfx('thud'); }
  const crit = Math.random() < (correct ? .28 : .1); if (crit) dmg *= 1.5;
  dmg = Math.max(1, Math.round(dmg));
  e.hp -= dmg; stats.dmg += dmg; e.flash = e.type === 'boss' ? .05 : .1;
  const colN = correct ? (crit ? '#ffe14a' : (STINFO[st] ? STINFO[st].col : '#ffe14a')) : whiff ? '#c8c8e0' : crit ? '#ffe14a' : '#ffffff';
  addNum(e.x, e.y, e.z + (e.type === 'boss' ? 2.4 : 0), (correct ? dmg + '!' : (whiff ? dmg : (crit ? dmg + '!' : '' + dmg))), colN, correct ? 34 : crit ? 28 : 20);
  const kbm = e.type === 'boss' ? .1 : 1;
  e.kbx += Math.cos(dir) * h.kb * kbm * 2.2; e.kby += Math.sin(dir) * h.kb * kbm * 2.2;
  if (e.z > .05 && h.cc !== 'bound' && h.cc !== 'knockdown') e.vz = Math.max(e.vz, 4.4);
  let opened = false;
  if (h.cc) opened = applyCC(e, h.cc);
  else if (e.type !== 'boss' && e.ai !== 'cc' && e.z <= .05 && !e.guard) { e.ai = 'flinch'; e.aiT = .18; }
  sparks(e.x, e.y, e.z + .6, correct ? colN : col, correct ? 18 : 8, correct ? 9 : 6);
  combo++; comboT = 2.6; maxCombo = Math.max(maxCombo, combo);
  if (def && def.grp === 'setup') addSoul(opened ? 8 : 4);
  else if (def && def.grp === 'basic') addSoul(st === 'float' ? 3 : 2);
  else if (correct) addSoul(def.grp === 'ult' ? 0 : def.grp === 'sig' ? 12 : 16);
  else if (isFin) addSoul(2);
  if (correct) {
    stats.finish++;
    route = (STINFO[st] ? STINFO[st].label : 'OPEN') + ' → ' + def.name;
    punch(def.grp === 'ult' ? 1.16 : 1.1, h.hs ? h.hs + .08 : .16, (h.sh || 8) + 6, def.grp === 'ult' ? .22 : def.grp === 'sig' ? .32 : .42);
    bumpFlash(def.grp === 'ult' ? .22 : .12);
    sfx('finisher');
    if (def.grp === 'sig' && aspect <= 0) startAspect();
  }
  if (e.hp <= 0) killEnemy(e);
  return true;
}
function startAspect() {
  aspect = 10; stats.aspects++;
  soul = Math.min(100, soul + 25);
  bannerSet('VALKYRIE ASPECT', 'Finishers flow  ·  Signature is free  ·  R when Soul is full', '#ffd700');
  punch(1.12, .12, 10, .35); bumpFlash(.2); sfx('aspect');
  ring(P.x, P.y, 3, '#ffd700', .6, 8);
}
function killEnemy(e) {
  e.dead = true; e.deadT = 0; e.vz = 6; addSoul(8);
  sparks(e.x, e.y, .6, '#b48cff', 18, 8); ring(e.x, e.y, 1.4, '#b48cff', .45);
  if (e.type === 'boss') {
    timeScale = .22; shake = 26; hitstop = .35; bumpFlash(.3); camZTo = 1.2; sfx('ult');
    for (let i = 0; i < 6; i++) setTimeout(() => { bolt(e.x + rnd(-1.5, 1.5), e.y + rnd(-1.5, 1.5)); sparks(e.x, e.y, 2, '#7fd4ff', 30, 12); }, i * 140);
    setTimeout(() => endGame(true), 2300);
  }
}

// ---------- telegraphs ----------
function tilesWhere(fn) { const out = []; for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) if (fn(i + .5, j + .5, i, j)) out.push([i, j]); return out; }
function addTele(tiles, dur, dmg, delay = 0, kind = 'ice', name) { teles.push({ tiles, set: new Set(tiles.map(t => t[0] + ',' + t[1])), t: -delay, dur, dmg, kind, done: false, name }); }
function bossAttack(b) {
  const ph2 = b.phase === 2, dur = ph2 ? 1.05 : 1.45;
  const dx = P.x - b.x, dy = P.y - b.y, a = Math.atan2(dy, dx);
  const pick = b.atkI++ % 5;
  const lineTiles = (ang, w) => { const c = Math.cos(ang), s = Math.sin(ang); return tilesWhere((x, y) => { const rx = x - b.x, ry = y - b.y; const along = rx * c + ry * s, perp = Math.abs(-rx * s + ry * c); return along > -.5 && along < 13 && perp < w; }); };
  if (pick === 0) {
    addTele(lineTiles(a, 1.3), dur, 36, 0, 'ice', 'GLACIER CLEAVE');
    if (ph2) { addTele(lineTiles(a + .5, 1.0), dur, 30, .35); addTele(lineTiles(a - .5, 1.0), dur, 30, .35); }
    b.cast = 'cleave'; b.aiT = dur + .5; bannerSet('GLACIER CLEAVE', 'Dodge the glowing path', '#7fd4ff'); banner.life = 1.1;
  } else if (pick === 1) {
    addTele(tilesWhere((x, y) => Math.hypot(x - b.x, y - b.y) < 3.8), dur, 34, 0, 'ice', 'FROST NOVA');
    addTele(tilesWhere((x, y) => { const d = Math.hypot(x - b.x, y - b.y); return d > 4.5 && d < 7.5; }), dur, 28, ph2 ? .85 : 1.15);
    b.cast = 'nova'; b.aiT = dur + 1.4; bannerSet('FROST NOVA', 'Out, then in', '#7fd4ff'); banner.life = 1.1;
  } else if (pick === 2) {
    const n = ph2 ? 12 : 8;
    const pts = [[Math.floor(P.x), Math.floor(P.y)]];
    for (let k = 0; k < n; k++) pts.push([Math.floor(P.x + rnd(-6, 6)), Math.floor(P.y + rnd(-6, 6))]);
    const tl = [];
    pts.forEach(([i, j], k) => { for (let u = -1; u <= (k === 0 ? 1 : 0); u++) for (let v = -1; v <= (k === 0 ? 1 : 0); v++) { const ti = i + u, tj = j + v; if (ti > 0 && tj > 0 && ti < N - 1 && tj < N - 1) tl.push([ti, tj]); } });
    addTele(tl, dur + .15, 26, 0, 'icicle', 'ICICLE RAIN');
    b.cast = 'rain'; b.aiT = dur + .6; bannerSet('ICICLE RAIN', 'Keep moving', '#7fd4ff'); banner.life = 1.1;
  } else if (pick === 3) {
    const bi = Math.floor(b.x), bj = Math.floor(b.y);
    addTele(tilesWhere((x, y, i, j) => Math.abs(i - bi) <= 1 || Math.abs(j - bj) <= 1), dur + .1, 38, 0, 'ice', 'JOTUN CROSS');
    if (ph2) addTele(tilesWhere((x, y) => Math.abs((x - b.x) - (y - b.y)) < 1.3 || Math.abs((x - b.x) + (y - b.y)) < 1.3), dur, 30, .7);
    b.cast = 'cross'; b.aiT = dur + 1.0; bannerSet('JOTUN CROSS', 'Stand off the lines', '#7fd4ff'); banner.life = 1.1;
  } else {
    for (let k = 0; k < 3; k++) setTimeout(() => { if (!b.dead && !G.over) { const pi = P.x, pj = P.y; addTele(tilesWhere((x, y) => Math.hypot(x - pi, y - pj) < 2.0), ph2 ? .75 : .95, 26, 0, 'ice', 'STOMP'); } }, k * (ph2 ? 480 : 620));
    b.cast = 'stomp'; b.aiT = ph2 ? 2.3 : 2.9; bannerSet('FROST STOMP', 'He chases your feet', '#7fd4ff'); banner.life = 1.1;
  }
  b.ai = 'cast';
}
function updateTeles(dt) {
  danger = 0;
  for (const T of teles) {
    T.t += dt;
    if (T.t >= 0 && !T.done) {
      const key = Math.floor(P.x) + ',' + Math.floor(P.y);
      if (T.set.has(key)) danger = Math.max(danger, clamp(T.t / T.dur, 0, 1));
    }
    if (!T.done && T.t >= T.dur) {
      T.done = true; T.boomT = 0;
      shake = Math.max(shake, 9); sfx('thud');
      T.tiles.forEach(([i, j], n) => { if (n % 2 === 0) { const x = i + .5, y = j + .5; debris(x, y, 1, T.kind === 'icicle' ? ['#dff6ff', '#8fd8ff'] : ['#bfe9ff', '#6fa8dc', '#ffffff']); } });
      const key = Math.floor(P.x) + ',' + Math.floor(P.y);
      if (T.set.has(key)) hurtPlayer(T.dmg, boss ? boss.x : P.x, boss ? boss.y : P.y, true);
    }
  }
  teles = teles.filter(T => !T.done || T.boomT < .35);
  teles.forEach(T => { if (T.done) T.boomT += dt; });
}

// ---------- player ----------
function tryParry(src) {
  const sk = P.skill;
  if (sk && sk.def.parry && sk.t >= sk.def.parry[0] && sk.t <= sk.def.parry[1]) {
    P.parryOk = true;
    addText(P.x, P.y, 'PARRY', '#ffcc33', 26);
    punch(1.08, .18, 8, .4); bumpFlash(.16); sfx('parry');
    stats.parries++; addSoul(14);
    P.hp = Math.min(P.maxHp, P.hp + Math.round(P.maxHp * .04));
    if (src && src.x != null) {
      const a = Math.atan2(src.y - P.y, src.x - P.x);
      parts.push({ k: 'slash', x: P.x, y: P.y, a, arc: 80, r: 1.8, col: '#ffcc33', t: 0, life: .16, z: .55 });
      if (!src.dead) {
        damageEnemy(src, { dmg: 24, kb: 4, hs: .12, sh: 8, cc: 'stun' }, a, '#ffcc33', { grp: 'setup', name: 'Aegis Guard', id: 'parry' });
      }
    }
    return true;
  }
  return false;
}
function hurtPlayer(dmg, fx, fy, aoe, src) {
  if (P.dead || G.over) return;
  const sk = P.skill;
  if (sk && sk.def.ifr && sk.t >= sk.def.ifr[0] && sk.t <= sk.def.ifr[1]) { addText(P.x, P.y, 'EVADE', '#8be9ff', 18); addSoul(2); return; }
  if (tryParry(src || { x: fx, y: fy })) return;
  dmg = Math.round(dmg * rnd(.9, 1.1));
  const sa = sk && sk.def.sa && sk.t >= sk.def.sa[0] && sk.t <= sk.def.sa[1];
  if (sa) dmg = Math.round(dmg * .6);
  P.hp -= dmg; P.hurtFlash = .2; addSoul(Math.min(6, dmg / 8));
  addNum(P.x, P.y, .3, '-' + dmg, '#ff4a5a', 24);
  punch(1.03, 0, 7); sfx('hurt');
  if (sa) addText(P.x, P.y, 'SUPER ARMOR', '#ffcc33', 15);
  else {
    P.skill = null; P.flinch = aoe ? .4 : .26; P.parryOk = false;
    const a = Math.atan2(P.y - fy, P.x - fx); P.kbx = Math.cos(a) * 6; P.kby = Math.sin(a) * 6;
    combo = 0;
  }
  if (P.hp <= 0) { P.hp = 0; P.dead = true; P.skill = null; setTimeout(() => endGame(false), 1200); }
}
function screenFromWorld(sx, sy) { return [(sx - W / 2) * camZ + W / 2, (sy - H / 2) * camZ + H / 2]; }
function mouseWorld() { const x = (mouse.x - W / 2) / camZ + W / 2, y = (mouse.y - H / 2) / camZ + H / 2; return s2w(x - G.ox, y - G.oy + 16); }
function aimAngle() {
  if (G.now - mouse.moved < 3) { const [wx, wy] = mouseWorld(); return Math.atan2(wy - P.y, wx - P.x); }
  return Math.atan2(P.mdy, P.mdx);
}
function skillFor(id) {
  if (id === 'basic') {
    const cur = P.skill ? P.skill.def.id : (G.now - P.lastEnd < .28 ? P.lastSkill : '');
    return cur === 'basic1' ? 'basic2' : cur === 'basic2' ? 'basic3' : 'basic1';
  }
  if (id === 's4') return pickFinisher();
  return { s1: 'charge', s2: 'whirl', s3: 'launcher', dodge: 'dodge', parry: 'parry', sig: 'sig', ult: 'ult' }[id];
}
function recoveryStart(def) { let t = 0; for (const h of def.hits) t = Math.max(t, h.t + (h.sweep || 0)); return t || def.dur * .55; }
function soulCost(def) {
  if (!def.soul) return 0;
  if (def.grp === 'sig' && aspect > 0) return 0;
  return def.soul;
}
function unavailable(def) {
  const c = soulCost(def);
  if (c && soul < c) return def.grp === 'ult' ? 'SOUL NOT FULL' : 'NOT ENOUGH SOUL';
  return '';
}
function canCancel(cur, next) {
  if (!cur) return true;
  const d = cur.def, t = cur.t;
  if (next.grp === 'ult') return d.grp !== 'ult' && t >= Math.max(.1, (d.hits[0] && d.hits[0].t) || 0);
  if (next.grp === 'dodge') return d.grp !== 'ult' && (d.grp === 'basic' || d.grp === 'parry' || t >= recoveryStart(d));
  if (next.grp === 'parry') return d.grp === 'basic' || t >= recoveryStart(d);
  if (next.grp === 'finisher' || next.grp === 'sig') {
    if (d.grp === 'basic') return t >= d.chain * .45;
    if (d.grp === 'setup' || d.grp === 'parry') return t >= recoveryStart(d);
    return false;
  }
  if (next.grp === 'setup') {
    if (d.grp === 'basic') return t >= d.chain * .45;
    return false;
  }
  if (next.grp === 'basic') return d.grp === 'basic' && t >= d.chain;
  return false;
}
function tryBuffer() {
  if (!buffer && mouse.down && !slotAt(mouse.x, mouse.y)) buffer = { id: 'basic', t: G.now, held: 1 };
  if (!buffer) return;
  if (G.now - buffer.t > .4 || P.dead) { buffer = null; return; }
  if (P.flinch > 0) return;
  const def = SK[skillFor(buffer.id)];
  if (!def) { buffer = null; return; }
  if (P.skill && !canCancel(P.skill, def)) return;
  const why = unavailable(def);
  if (why) { if (!buffer.held) addText(P.x, P.y, why, '#c8c8e0', 14); buffer = null; return; }
  buffer = null; startSkill(def.id);
}
function startSkill(id) {
  const def = SK[id];
  P.face = aimAngle();
  if (def.grp === 'setup' || def.grp === 'finisher' || def.grp === 'sig') {
    const e = aimedEnemy();
    if (e) P.face = Math.atan2(e.y - P.y, e.x - P.x);
  }
  if (id === 'dodge') {
    if (P.moving) P.face = Math.atan2(P.mdy, P.mdx);
    if (G.now - P.dodgeT < .4) P.dodgeN++; else P.dodgeN = 0;
    P.dodgeT = G.now;
  }
  P.skill = { def, t: 0, done: new Set(), sx: P.x, sy: P.y };
  if (id === 'dodge' && P.dodgeN >= 2) P.skill.extra = .1;
  if (def.grp === 'finisher' || def.grp === 'sig') P.skill.locked = stateOf(aimedEnemy()) || anyOpen();
  if (def.grp === 'finisher') {
    const e = aimedEnemy();
    if (e) {
      const d = Math.hypot(e.x - P.x, e.y - P.y);
      if (d > .7 && d < 4.2) {
        const pull = Math.min(1.6, d - .55);
        P.skill.lx = P.x + Math.cos(P.face) * pull; P.skill.ly = P.y + Math.sin(P.face) * pull; P.skill.lunge = .12;
      }
    }
  }
  if (def.leap) {
    const [wx, wy] = G.now - mouse.moved < 3 ? mouseWorld() : [P.x + Math.cos(P.face) * 5, P.y + Math.sin(P.face) * 5];
    let dx = wx - P.x, dy = wy - P.y; const d = Math.hypot(dx, dy), m = Math.min(d, 7.2);
    if (d > .01) { dx = dx / d * m; dy = dy / d * m; } else { dx = dy = 0; }
    P.skill.tx = clamp(P.x + dx, MIN, MAX); P.skill.ty = clamp(P.y + dy, MIN, MAX);
  }
  const cost = soulCost(def);
  if (cost) soul = Math.max(0, soul - cost);
  if (id === 'ult') { stats.ults = (stats.ults || 0) + 1; punch(1.08, .08, 10, .35); bannerSet("VALHALLA'S WRATH", '', '#ffd700'); banner.life = 1.4; sfx('ult'); }
  if (id === 'sig') { sfx('whoosh'); if (anyOpen()) { /* juiced on impact */ } }
  if (id === 'dodge') sfx('whoosh');
  else if (id === 'parry') sfx('ui');
  else if (def.grp === 'setup' || def.grp === 'basic') sfx('slash');
  else if (def.grp === 'finisher') { sfx('whoosh'); if (def.want !== 'none' && (stateOf(aimedEnemy()) || anyOpen())) { /* name later on hit */ } }
  if (def.sa) ring(P.x, P.y, 1.1, '#ffcc33', .28, 4);
  P.parryOk = false;
}
function updatePlayer(dt) {
  let sx = 0, sy = 0;
  if (keys.KeyW) sy -= 1; if (keys.KeyS) sy += 1; if (keys.KeyA) sx -= 1; if (keys.KeyD) sx += 1;
  let mx = sx + 2 * sy, my = 2 * sy - sx; const ml = Math.hypot(mx, my);
  P.moving = ml > 0 && !P.dead; if (P.moving) { P.mdx = mx / ml; P.mdy = my / ml; }
  P.hurtFlash = Math.max(0, P.hurtFlash - dt);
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
    if ((def.ghost || (aspect > 0 && def.grp !== 'basic')) && Math.random() < (aspect > 0 ? .5 : .4)) parts.push({ k: 'ghost', x: P.x, y: P.y, z: P.z, face: P.face, t: 0, life: .16 });
    if (sk.lunge) {
      const k = clamp(t1 / sk.lunge, 0, 1);
      P.x = lerp(sk.sx, sk.lx, k); P.y = lerp(sk.sy, sk.ly, k);
    }
    if (def.leap) {
      const k = clamp(t1 / def.leap, 0, 1);
      P.x = lerp(sk.sx, sk.tx, k); P.y = lerp(sk.sy, sk.ty, k); P.z = Math.sin(Math.PI * k) * 2.5;
      if (k < 1 && Math.random() < .35) parts.push({ k: 'ghost', x: P.x, y: P.y, z: P.z, face: P.face, t: 0, life: .14 });
    } else if (def.hop) { const k = clamp(t1 / def.hop, 0, 1); P.z = Math.sin(Math.PI * k) * 1.15; }
    else P.z = 0;
    def.hits.forEach((h, hi) => {
      const active = h.sweep ? (t1 >= h.t && t0 < h.t + h.sweep) : (t0 < h.t && t1 >= h.t);
      if (!active) return;
      const firstFrame = t0 < h.t && t1 >= h.t;
      const cx = P.x + Math.cos(P.face) * h.off, cy = P.y + Math.sin(P.face) * h.off;
      if (firstFrame) {
        parts.push({ k: 'slash', x: P.x, y: P.y, a: P.face, arc: h.arc, r: h.r, col: def.col, t: 0, life: h.arc >= 360 ? .22 : .16, z: def.leap ? .2 : .55, flip: hi % 2 });
        if (h.quake) { ring(cx, cy, h.r, def.col, .45, 8); debris(cx, cy, 10, ['#9a6436', '#6d6f8c', '#79d951']); shake = Math.max(shake, h.sh || 6); sfx('thud'); }
        if (h.bolt) { bolt(cx + rnd(-1, 1), cy + rnd(-1, 1)); if (def.grp !== 'ult') bolt(cx, cy); }
        if (def.grp !== 'ult') sfx('slash');
      }
      let any = false;
      for (const e of enemies) {
        if (e.dead) continue;
        const key = hi + ':' + e.id;
        if (sk.done.has(key)) continue;
        const dx = e.x - cx, dy = e.y - cy, d = Math.hypot(dx, dy);
        if (d - e.r > h.r) continue;
        if (h.arc < 360 && d > .3 && adiff(Math.atan2(e.y - P.y, e.x - P.x), P.face) > h.arc / 2 * Math.PI / 180) continue;
        if (e.z > 1.8 && !def.leap && def.id !== 'launcher' && def.id !== 'sky' && !def.spin && e.type !== 'boss') continue;
        sk.done.add(key);
        if (damageEnemy(e, h, Math.atan2(e.y - P.y, e.x - P.x), def.col, def)) any = true;
      }
      if (any) { punch(0, h.hs || .05, h.sh || 3); sfx('impact'); }
    });
    const end = def.dur + (sk.extra || 0);
    if (sk.t >= end) { P.lastSkill = def.id; P.lastEnd = G.now; P.skill = null; P.z = 0; }
  } else {
    P.z = 0;
    if (P.moving) { const sp = 5.6 * (aspect > 0 ? 1.12 : 1); P.x += P.mdx * sp * dt; P.y += P.mdy * sp * dt; }
    P.face = aimAngle();
  }
  P.x = clamp(P.x, MIN, MAX); P.y = clamp(P.y, MIN, MAX);
  if (boss && !boss.dead) { const dx = P.x - boss.x, dy = P.y - boss.y, d = Math.hypot(dx, dy), m = boss.r + .4; if (d < m && d > .001 && P.z < 1) { P.x = boss.x + dx / d * m; P.y = boss.y + dy / d * m; } }
  tryBuffer();
}

// ---------- enemy AI ----------
function updateEnemy(e, dt) {
  e.flash = Math.max(0, e.flash - dt);
  if (e.promptT) e.promptT = Math.max(0, e.promptT - dt);
  if (e.dead) { e.deadT += dt; e.z = Math.max(0, e.z + e.vz * dt); e.vz -= 20 * dt; return; }
  e.x += e.kbx * dt; e.y += e.kby * dt; e.kbx *= Math.exp(-7 * dt); e.kby *= Math.exp(-7 * dt);
  if (e.z > 0 || e.vz > 0) {
    e.z += e.vz * dt; e.vz -= (e.cc === 'float' ? 16.5 : 26) * dt;
    if (e.z <= 0) {
      e.z = 0;
      if (e.cc === 'bound' && !e.bounced) { e.bounced = true; e.vz = 4.5; shake = Math.max(shake, 8); debris(e.x, e.y, 6, ['#9a6436', '#6d6f8c']); ring(e.x, e.y, 1, '#ffd166', .3); sfx('thud'); }
      else { e.vz = 0; if (e.cc === 'float') { e.cc = 'knockdown'; e.ccT = .85; openEnemy(e, 'knockdown'); } }
    }
  }
  const dx = P.x - e.x, dy = P.y - e.y, d = Math.hypot(dx, dy);
  if (e.type === 'boss') return updateBoss(e, dt, dx, dy, d);
  for (const o of enemies) { if (o === e || o.dead || o.type === 'boss') continue; const ox = e.x - o.x, oy = e.y - o.y, od = Math.hypot(ox, oy); if (od < .9 && od > .001) { e.x += ox / od * (.9 - od) * .5; e.y += oy / od * (.9 - od) * .5; } }
  if (boss && !boss.dead) { const ox = e.x - boss.x, oy = e.y - boss.y, od = Math.hypot(ox, oy); if (od < boss.r + .5 && od > .001) { e.x = boss.x + ox / od * (boss.r + .5); e.y = boss.y + oy / od * (boss.r + .5); } }
  e.x = clamp(e.x, MIN, MAX); e.y = clamp(e.y, MIN, MAX);
  e.aiT -= dt;
  if (e.elite) {
    if (e.guardCD > 0) e.guardCD -= dt;
    if (!e.guard && e.guardCD <= 0 && e.ai === 'chase' && d > 1.6) e.guard = true;
  }
  if (e.ai === 'spawn') { if (e.aiT <= 0) e.ai = 'chase'; return; }
  if (e.ai === 'cc') { e.ccT -= dt; if (e.z <= 0 && e.ccT <= 0) { e.cc = null; e.ai = 'recover'; e.aiT = .28; e.prompt = null; } return; }
  if (e.ai === 'flinch') { if (e.aiT <= 0) e.ai = 'chase'; return; }
  if (P.dead) return;
  if (e.ai === 'chase') {
    e.face = Math.atan2(dy, dx);
    if (d > 1.25) { e.x += dx / d * e.spd * dt; e.y += dy / d * e.spd * dt; }
    else { e.ai = 'windup'; e.aiT = e.elite ? .5 : .58; e.guard = false; }
  } else if (e.ai === 'windup') {
    if (e.aiT <= 0) {
      e.ai = 'recover'; e.aiT = .62;
      parts.push({ k: 'slash', x: e.x, y: e.y, a: e.face, arc: 100, r: 1.4, col: '#ff6b6b', t: 0, life: .14, z: .45 });
      if (d < 1.7 && adiff(Math.atan2(dy, dx), e.face) < 1.0) hurtPlayer(e.dmg, e.x, e.y, false, e);
    }
  } else if (e.ai === 'recover') { if (e.aiT <= 0) e.ai = 'chase'; }
}
function updateBoss(b, dt, dx, dy, d) {
  b.aiT -= dt; b.wob += dt;
  if (b.phase === 1 && b.hp < b.maxHp * .5) {
    b.phase = 2; b.spd = 1.9; b.armor = true; b.cracks = new Set();
    bannerSet('HRIMGAR ENRAGES!', 'Armor returns  ·  Faster attacks', '#ff6b6b');
    spawnWave(3, 1); punch(1.08, .1, 16); ring(b.x, b.y, 4, '#ff6b6b', .6, 10); sfx('thunder');
  }
  if (b.ai === 'spawn') { if (b.aiT <= 0) { b.ai = 'idle'; b.aiT = 1; } return; }
  if (b.ai === 'stag') {
    b.ccT -= dt;
    if (b.ccT <= 0) { b.cc = null; b.ai = 'idle'; b.aiT = .7; b.resistUntil = G.now + 6; b.armor = true; b.prompt = null; addText(b.x, b.y, 'ARMOR RETURNS', '#7fd4ff', 16); }
    return;
  }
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
function updateFlow(dt) {
  const alive = enemies.filter(e => !e.dead).length;
  if (waveIdx < WAVES.length - 1 && alive === 0) {
    waveTimer -= dt;
    if (waveTimer <= 0) {
      waveIdx++; waveTimer = 2.2;
      const w = WAVES[waveIdx];
      if (w === 'boss') spawnBoss();
      else { spawnWave(w[0], w[1]); bannerSet('WAVE ' + (waveIdx + 1), w[1] ? w[1] + ' guarded elites  ·  Charge breaks their guard' : 'Set them up, then finish them'); }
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
  document.getElementById('ovs').innerHTML = `<p>${win ? 'Hrimgar is shattered. Valhalla cheers.' : 'The Valkyries will carry you back…'}</p><p>Time ${secs}s · Max combo <b>${maxCombo}</b> · Finishers ${stats.finish} · Parries ${stats.parries} · Aspects ${stats.aspects}</p>`;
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
      chibi(sx + ox, sy + oy, heroOpts(p.face, { alpha: .22 * (1 - life), outline: aspect > 0 ? '#ffd700' : '#8be9ff', flash: 0, aura: null, body: '#ffffff', cape: '#ffffff' }));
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

function heroOpts(face, extra = {}) {
  const sa = sAng(face), flip = Math.cos(sa) < 0, back = Math.sin(sa) < -.55;
  const sk = P.skill; let wa = -1.1;
  if (sk) {
    const def = sk.def;
    if (def.spin) wa = sk.t * 26;
    else if (def.parry) wa = -.2;
    else if (def.swing) { const ht = def.hits.length ? def.hits[0].t + .05 : def.dur; const k = clamp(sk.t / ht, 0, 1); wa = lerp(def.swing[0], def.swing[1], 1 - Math.pow(1 - k, 3)); }
  }
  const saOn = sk && sk.def.sa && sk.t >= sk.def.sa[0] && sk.t <= sk.def.sa[1];
  const parrying = sk && sk.def.parry && sk.t <= sk.def.parry[1];
  const gold = aspect > 0 || saOn || parrying;
  return Object.assign({ s: 1.3, flip: sk && sk.def.spin ? Math.sin(sk.t * 26) > 0 : flip, back: sk && sk.def.spin ? false : back, skin: '#ffd9b0', hair: '#ff7a2f', body: '#e8453c', belt: '#6b3f1f', cape: aspect > 0 ? '#ffd700' : '#3a7bd5', helm: '#cfd8e6', helmBand: '#d9a441', horns: '#fff4d6', weapon: 'sword', wa, boots: '#5a3a24',
    outline: gold ? '#ffb300' : OUT, lw: gold ? 4 : 3, aura: aspect > 0 ? '#ffe56b' : saOn ? '#ffcc33' : parrying ? '#ffe9a0' : null, flash: P.hurtFlash > .1 ? 1 : 0, bob: P.moving && !sk ? Math.sin(G.now * 16) * 1.5 : 0, step: P.moving && !sk ? Math.sin(G.now * 16) * 2 : 0 }, extra);
}
function drawPlayer(ox, oy) {
  const [sx, sy] = iso(P.x, P.y); const [, zy] = iso(P.x, P.y, P.z);
  shadow(sx + ox, sy + oy, 22, P.z);
  const sk = P.skill, ifr = sk && sk.def.ifr && sk.t >= sk.def.ifr[0] && sk.t <= sk.def.ifr[1];
  const o = heroOpts(P.face, { alpha: ifr ? .55 : 1, lying: P.dead ? 1 : 0 });
  if (P.flinch > 0) o.wa = .8;
  if (sk && sk.def.parry) {
    ctx.save(); ctx.translate(sx + ox, sy + oy); ctx.scale(1, .5);
    const ok = sk.t <= sk.def.parry[1];
    ctx.strokeStyle = ok ? 'rgba(255,204,51,.95)' : 'rgba(180,160,80,.4)';
    ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, 36, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  if (aspect > 0) {
    ctx.save(); ctx.translate(sx + ox, sy + oy); ctx.scale(1, .5);
    ctx.strokeStyle = 'rgba(255,215,0,' + (.45 + .25 * Math.sin(G.now * 8)) + ')';
    ctx.lineWidth = 4; ctx.setLineDash([10, 6]); ctx.lineDashOffset = -G.now * 80;
    ctx.beginPath(); ctx.arc(0, 0, 48, 0, TAU); ctx.stroke(); ctx.restore();
  }
  chibi(sx + ox, zy + oy, o);
  if (!P.dead) {
    ctx.save(); ctx.translate(sx + ox, sy + oy); const sa = sAng(P.face);
    ctx.scale(1, .5); ctx.rotate(Math.atan2(Math.sin(sa) * 2, Math.cos(sa)));
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.strokeStyle = OUT; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(30, -8); ctx.lineTo(44, 0); ctx.lineTo(30, 8); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  if (danger > 0 && !P.dead) {
    const pulse = .6 + .4 * Math.sin(G.now * 20);
    txt('DODGE!', sx + ox, zy + oy - 92, 22, `rgba(255,80,60,${pulse})`, 'center', 6);
  }
}
function drawEnemy(e, ox, oy) {
  const [sx, sy] = iso(e.x, e.y); const zy = sy - e.z * 32;
  const isB = e.type === 'boss';
  const sa = sAng(e.face), flip = Math.cos(sa) < 0, back = Math.sin(sa) < -.6;
  let alpha = 1;
  if (e.ai === 'spawn') { const k = 1 - clamp(e.aiT / (isB ? 1.6 : .8), 0, 1); alpha = k; ctx.save(); ctx.strokeStyle = '#b48cff'; ctx.lineWidth = 4; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.ellipse(sx + ox, sy + oy, 26 * (isB ? 3 : 1), 13 * (isB ? 3 : 1), 0, 0, TAU); ctx.stroke(); ctx.restore(); }
  if (e.dead) alpha = clamp(1 - e.deadT / .9, 0, 1);
  shadow(sx + ox, sy + oy, isB ? 52 : 16, e.z);
  const st = stateOf(e);
  const info = st && STINFO[st];
  if (info && !e.dead) {
    ctx.save(); ctx.translate(sx + ox, sy + oy); ctx.scale(1, .5);
    ctx.strokeStyle = info.col; ctx.globalAlpha = .7; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, isB ? 70 : 28, 0, TAU); ctx.stroke();
    ctx.restore(); ctx.globalAlpha = 1;
  }
  if (e.guard && !e.dead) {
    ctx.save(); ctx.translate(sx + ox, sy + oy); ctx.scale(1, .5);
    ctx.strokeStyle = 'rgba(180,210,255,.85)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 30, 0, TAU); ctx.stroke(); ctx.restore();
  }
  const lying = (e.cc === 'knockdown' || e.cc === 'bound') && e.z < .4 || (e.dead && !isB) ? (flip ? -1 : 1) : 0;
  const wind = e.ai === 'windup';
  let wa = wind ? -2.4 : e.ai === 'recover' && e.aiT > .45 ? 1.2 : -.9;
  if (isB && e.ai === 'cast') wa = -2.6 + Math.sin(G.now * 6) * .2;
  const o = isB
    ? { s: 3.0, flip, back: false, skin: e.phase === 2 ? '#a7b8ff' : '#8cc8f0', body: e.phase === 2 ? '#5a3aa8' : '#3b5ba8', belt: '#2a2050', boots: '#2a3a6a', beard: 1, crown: 1, eye: e.phase === 2 ? '#ff4a5a' : '#6ff7ff', glow: 1, weapon: 'club', wa, flash: e.flash, bob: Math.sin(e.wob * 3) * 1.5, alpha, dazed: e.ai === 'stag', lying: e.dead ? (flip ? -1 : 1) : 0, cape: '#2a4a8a' }
    : { s: e.elite ? 1.3 : 1.08, flip, back, skin: e.elite ? '#c0a6e8' : '#9fd6a8', body: e.elite ? '#a03a5a' : '#6b4a8a', belt: '#3a2a1a', boots: '#3a2a3a', hair: '#e6f0e6', helm: e.elite ? '#4a4a5a' : '#8a6a4a', helmBand: '#5a4a3a', horns: e.elite ? '#e8e0d0' : null, eye: '#ffe14a', glow: 1, weapon: 'axe', wa, flash: e.flash, alpha, lying, dazed: e.cc === 'stun', outline: wind ? '#e0102a' : (e.guard ? '#9ad0ff' : OUT), lw: wind || e.guard ? 4 : 3, bob: Math.sin(G.now * 10 + e.wob) * 1 };
  chibi(sx + ox, zy + oy, o);
  const headY = zy + oy - (isB ? 165 : (e.elite ? 86 : 74));
  if (wind) {
    // ground slash telegraph
    ctx.save(); ctx.translate(sx + ox, sy + oy); ctx.scale(1, .5);
    const k = 1 - clamp(e.aiT / (e.elite ? .5 : .58), 0, 1);
    ctx.fillStyle = `rgba(224,16,42,${.25 + k * .35})`;
    ctx.beginPath(); ctx.ellipse(Math.cos(sAng(e.face)) * 28, Math.sin(sAng(e.face)) * 28, 26, 14, sAng(e.face), 0, TAU); ctx.fill();
    ctx.restore();
    txt('!', sx + ox, zy + oy - 84, 24, '#ff3045', 'center', 5);
  }
  if (e.cc === 'stun' || e.ai === 'stag') for (let k = 0; k < 3; k++) { const a = G.now * 5 + k * TAU / 3; star(sx + ox + Math.cos(a) * (isB ? 34 : 16), headY + 6 + Math.sin(a) * 5, 5); }
  if (!isB && !e.dead && e.hp < e.maxHp && e.ai !== 'spawn') { const bw = 36; ctx.fillStyle = OUT; ctx.fillRect(sx + ox - bw / 2 - 2, headY - 8, bw + 4, 8); ctx.fillStyle = '#ff4a5a'; ctx.fillRect(sx + ox - bw / 2, headY - 6, bw * Math.max(0, e.hp / e.maxHp), 4); }
  if (!isB && !e.dead && G.now < e.resistUntil) txt('RECOVERING', sx + ox, headY - 12, 11, '#d0d0f0', 'center', 3);
  if (e.guard && !e.dead) txt('GUARD', sx + ox, headY - 12, 12, '#c8e0ff', 'center', 3);
  if (info && !e.dead && e.promptT > 0) {
    // state timer
    const maxT = st === 'stun' ? 1.85 : st === 'knockdown' ? 1.45 : st === 'bound' ? 1.15 : 1.2;
    const k = st === 'float' ? clamp(e.z / 2.2, 0, 1) : clamp(e.ccT / maxT, 0, 1);
    const bw = isB ? 90 : 52;
    ctx.fillStyle = OUT; ctx.fillRect(sx + ox - bw / 2 - 2, headY - 22, bw + 4, 8);
    ctx.fillStyle = info.col; ctx.fillRect(sx + ox - bw / 2, headY - 20, bw * k, 4);
    txt(info.label, sx + ox, headY - 28, isB ? 16 : 13, info.col, 'center', 4);
    if (!(banner && banner.pri)) {
      const pulse = .7 + .3 * Math.sin(G.now * 10);
      txt('4  ' + info.fin, sx + ox, headY - 44, isB ? 18 : 15, `rgba(255,255,255,${pulse})`, 'center', 5);
    }
  }
}

// ---------- HUD ----------
function txt(s, x, y, size, col, align = 'left', lw = 5) { ctx.font = `900 ${size}px Trebuchet MS`; ctx.textAlign = align; ctx.lineJoin = 'round'; ctx.lineWidth = lw; ctx.strokeStyle = OUT; ctx.strokeText(s, x, y); ctx.fillStyle = col; ctx.fillText(s, x, y); }
function bar(x, y, w, h, k, col, bg = '#3a2a50') { ctx.fillStyle = OUT; ctx.beginPath(); ctx.roundRect(x - 3, y - 3, w + 6, h + 6, 6); ctx.fill(); ctx.fillStyle = bg; ctx.fillRect(x, y, w, h); ctx.fillStyle = col; ctx.fillRect(x, y, w * clamp(k, 0, 1), h); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(x, y, w * clamp(k, 0, 1), h * .35); }
function barLayout() {
  const S = Math.round(clamp(W / 18, 50, 64)), g = 10, extra = 14;
  const total = 6 * S + 5 * g + 2 * extra;
  let x = W / 2 - total / 2; const y = H - S - 28;
  return BAR.map((b, i) => { if (i === 4 || i === 5) x += extra; const r = { b, x, y, s: S }; x += S + g; return r; });
}
function slotAt(mx, my) { if (!W) return null; for (const r of barLayout()) if (mx >= r.x && mx <= r.x + r.s && my >= r.y && my <= r.y + r.s) return r.b; return null; }
const ICONBG = { charge: ['#ff8a6b', '#a3202a'], whirl: ['#c8f4ff', '#3a7bd5'], launcher: ['#8ff0ff', '#1f7f9f'], fin: ['#ffe58a', '#b07a10'], sig: ['#e2c4ff', '#5a2aa8'], ult: ['#fff0a0', '#d0501a'], basic: ['#ffffff', '#6a7a9a'], dodge: ['#c8f7ff', '#2a8aa8'], parry: ['#ffe58a', '#8a5a10'] };
function drawIcon(kind, cx, cy, s) {
  const want = pickFinisher();
  const k = kind === 'fin' ? (want === 'sky' ? 'launcher' : want === 'pierce' ? 'sig' : 'fin') : kind;
  const [c1, c2] = ICONBG[k] || ICONBG.fin;
  const gr = ctx.createRadialGradient(cx - s * .15, cy - s * .2, s * .05, cx, cy, s * .7); gr.addColorStop(0, c1); gr.addColorStop(1, c2);
  ctx.fillStyle = gr; ctx.fillRect(cx - s / 2, cy - s / 2, s, s);
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s / 48, s / 48);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
  const poly = (pts, fill) => { ctx.fillStyle = fill; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); ctx.stroke(); };
  if (kind === 'charge') {
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; for (const y of [-10, 0, 10]) { ctx.beginPath(); ctx.moveTo(-18, y); ctx.lineTo(-6 - Math.abs(y) * .4, y); ctx.stroke(); }
    ctx.strokeStyle = OUT; ctx.lineWidth = 3; poly([[-4, -8], [8, -8], [8, -16], [20, 0], [8, 16], [8, 8], [-4, 8]], '#ffe14a');
  } else if (kind === 'fin' && (want === 'none' || want === 'cleave')) {
    ctx.save(); ctx.rotate(-.7);
    poly([[-5, -20], [5, -20], [5, 6], [-5, 6]], '#fff4c8');
    ctx.fillStyle = '#d9a441'; ctx.beginPath(); ctx.roundRect(-11, 6, 22, 5, 2); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(10, 12, 7, 0, TAU); ctx.fill(); ctx.stroke();
  } else if (kind === 'whirl') {
    for (let n = 0; n < 3; n++) { ctx.save(); ctx.rotate(n * TAU / 3); ctx.strokeStyle = OUT; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, 13, 0, 1.6); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5; ctx.stroke(); poly([[13, -2], [19, 6], [9, 6]], '#e9f6ff'); ctx.restore(); }
    ctx.fillStyle = '#ffe14a'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, TAU); ctx.fill(); ctx.stroke();
  } else if (kind === 'launcher' || (kind === 'fin' && want === 'sky')) {
    poly([[-16, 2], [-8, -6], [-12, 10]], '#ffffff'); poly([[16, 2], [8, -6], [12, 10]], '#ffffff');
    poly([[0, -20], [12, -4], [5, -4], [5, 16], [-5, 16], [-5, -4], [-12, -4]], '#5ce1ff');
  } else if (kind === 'fin' && want === 'crush') {
    poly([[-16, 4], [0, 16], [16, 4], [8, 4], [8, -16], [-8, -16], [-8, 4]], '#ffd166');
  } else if (kind === 'sig' || (kind === 'fin' && want === 'pierce')) {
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
  } else if (kind === 'parry') {
    ctx.fillStyle = '#c87a2a'; ctx.beginPath(); ctx.arc(0, 0, 17, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#cfd8e6'; ctx.beginPath(); ctx.arc(0, 0, 11, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#2a8aff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(0, 7); ctx.moveTo(-5, -4); ctx.lineTo(0, 1); ctx.lineTo(5, -4); ctx.stroke();
  }
  ctx.restore();
}
function drawSlot(x, y, s, kind, o) {
  ctx.save();
  ctx.fillStyle = OUT; ctx.beginPath(); ctx.roundRect(x - 4, y - 4, s + 8, s + 8, 10); ctx.fill();
  ctx.beginPath(); ctx.roundRect(x, y, s, s, 7); ctx.clip();
  drawIcon(kind, x + s / 2, y + s / 2, s);
  if (o.charge != null && o.charge < 1) { ctx.fillStyle = 'rgba(15,8,30,.7)'; ctx.fillRect(x, y, s, s * (1 - o.charge)); ctx.fillStyle = '#ffd700'; ctx.fillRect(x, y + s * (1 - o.charge) - 2, s, 3); }
  if (o.dim) { ctx.fillStyle = 'rgba(40,30,60,.5)'; ctx.fillRect(x, y, s, s); }
  ctx.restore();
  const bc = o.active ? '#ffffff' : o.glow ? `hsl(45,100%,${55 + 20 * Math.sin(G.now * 8)}%)` : o.border || '#8a7aa8';
  ctx.strokeStyle = bc; ctx.lineWidth = o.active || o.glow ? 4 : 2.5; ctx.beginPath(); ctx.roundRect(x, y, s, s, 7); ctx.stroke();
  if (o.center) txt(o.center, x + s / 2, y + s / 2 + 6, Math.round(s * .24), '#ffe14a', 'center', 3);
  if (o.key) { ctx.fillStyle = OUT; ctx.beginPath(); ctx.roundRect(x - 6, y - 8, Math.max(20, o.key.length * 8 + 10), 18, 5); ctx.fill(); txt(o.key, x - 6 + Math.max(20, o.key.length * 8 + 10) / 2, y + 6, 12, '#ffe14a', 'center', 2); }
  if (o.tag) txt(o.tag, x + s / 2, y + s + 12, 9, o.tagCol || '#a8e6ff', 'center', 3);
}
function drawHotbar() {
  const L = barLayout(), S = L[0].s;
  const ms = Math.round(S * .68), mx = L[0].x - 3 * ms - 44, my = L[0].y + S - ms;
  drawSlot(mx, my, ms, 'basic', { key: 'LMB', active: P.skill && P.skill.def.grp === 'basic' });
  drawSlot(mx + ms + 12, my, ms, 'dodge', { key: 'SPACE', active: P.skill && P.skill.def.grp === 'dodge' });
  drawSlot(mx + 2 * (ms + 12), my, ms, 'parry', { key: 'RMB', active: P.skill && P.skill.def.grp === 'parry' });
  const open = anyOpen();
  let hover = null;
  for (const r of L) {
    const b = r.b, def = SK[b.fin ? pickFinisher() : b.sk];
    const why = unavailable(def);
    const active = P.skill && (P.skill.def.id === def.id || (b.fin && P.skill.def.grp === 'finisher') || (b.sig && P.skill.def.grp === 'sig'));
    const o = { key: b.key, active, dim: !!why && !b.ultS, tag: b.role, tagCol: b.fin || b.sig || b.ultS ? '#ffd166' : '#8fd8ff' };
    if (b.sig) { o.border = '#c79bff'; o.glow = soul >= 50 || aspect > 0; if (open && (soul >= 50 || aspect > 0)) o.glow = 1; }
    if (b.ultS) { o.border = '#ff8a3c'; o.charge = soul / 100; if (soul >= 100) o.glow = 1; else o.center = Math.floor(soul) + '%'; }
    if (b.fin && open) { o.glow = 1; o.border = STINFO[open].col; }
    drawSlot(r.x, r.y, r.s, b.icon, o);
    if (mouse.x >= r.x && mouse.x <= r.x + r.s && mouse.y >= r.y && mouse.y <= r.y + r.s) hover = r;
  }
  // soul bar above hotbar
  const bx = mx, bw = L[5].x + S - mx, by = L[0].y - 22;
  bar(bx, by, bw, 11, soul / 100, aspect > 0 ? '#ffd700' : soul >= 100 ? '#ff8a3c' : soul >= 50 ? '#c79bff' : '#7fd4ff');
  txt(aspect > 0 ? 'ASPECT ' + aspect.toFixed(1) + 's' : 'SOUL ' + Math.floor(soul), bx, by - 6, 12, aspect > 0 ? '#ffd700' : '#e2d6ff', 'left', 3);
  if (soul >= 100) txt('R READY', bx + bw, by - 6, 12, '#ffd700', 'right', 3);
  else if (soul >= 50 || aspect > 0) txt('F READY', bx + bw, by - 6, 12, '#e2c4ff', 'right', 3);
  txt('SIGNATURE', L[4].x + S / 2, L[4].y + S + 17, 10, '#e2c4ff', 'center', 3);
  txt('ULTIMATE', L[5].x + S / 2, L[5].y + S + 17, 10, '#ffb36b', 'center', 3);
  if (hover) drawTooltip(hover);
}
function drawTooltip(r) {
  const b = r.b, def = SK[b.fin ? pickFinisher() : b.sk];
  const lines = b.desc, w = 310, h = 62 + lines.length * 16;
  const x = clamp(r.x + r.s / 2 - w / 2, 8, W - w - 8), y = r.y - h - 28;
  ctx.fillStyle = 'rgba(27,16,48,.93)'; ctx.strokeStyle = b.sig ? '#c79bff' : b.ultS ? '#ff8a3c' : (b.fin ? '#ffd166' : '#7fd4ff'); ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.stroke();
  txt(def.name, x + 12, y + 22, 16, '#ffcc33', 'left', 3);
  const meta = b.ultS ? `[${b.key}]  ·  Needs 100 Soul (${Math.floor(soul)})` : b.sig ? `[${b.key}]  ·  ${aspect > 0 ? 'Free during Aspect' : 'Costs 50 Soul'}` : `[${b.key}]  ·  ${b.role}  ·  Free`;
  txt(meta, x + 12, y + 40, 11, '#a8e6ff', 'left', 3);
  lines.forEach((l, i) => txt(l, x + 12, y + 60 + i * 16, 12, '#ffffff', 'left', 3));
}
function drawHUD() {
  txt('BRYNJA', 22, 34, 20, '#ffcc33');
  txt(aspect > 0 ? 'Valkyrie Aspect' : 'Rune Valkyrie', 120, 34, 14, aspect > 0 ? '#ffd700' : '#ffffff', 'left', 4);
  bar(22, 44, 260, 18, P.hp / P.maxHp, '#ff4a5a'); txt(Math.ceil(P.hp) + ' / ' + P.maxHp, 152, 59, 13, '#fff', 'center', 3);
  const wtxt = waveIdx < 0 ? 'Get ready…' : WAVES[waveIdx] === 'boss' ? 'BOSS' : `Wave ${waveIdx + 1} / 3`;
  txt(wtxt, W / 2, 34, 20, '#ffffff', 'center');
  if (boss && !boss.dead) {
    const bw = Math.min(560, W * .5);
    txt(boss.name + (boss.phase === 2 ? '  ·  ENRAGED' : ''), W / 2, 62, 16, boss.phase === 2 ? '#ff6b6b' : '#7fd4ff', 'center', 4);
    bar(W / 2 - bw / 2, 70, bw, 16, boss.hp / boss.maxHp, boss.phase === 2 ? '#ff4a8a' : '#7fd4ff');
    // ice armor pips
    const need = boss.phase === 2 ? 2 : 3;
    const pipY = 98, pipX = W / 2 - (need - 1) * 14;
    for (let i = 0; i < need; i++) {
      const on = i < (boss.armor ? boss.cracks.size : need);
      ctx.fillStyle = on ? '#e6fbff' : '#3a4a70'; ctx.strokeStyle = OUT; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(pipX + i * 28, pipY - 8); ctx.lineTo(pipX + i * 28 + 7, pipY); ctx.lineTo(pipX + i * 28, pipY + 8); ctx.lineTo(pipX + i * 28 - 7, pipY); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    txt(boss.armor ? 'ICE ARMOR' : 'ARMOR SHATTERED', W / 2, 118, 11, boss.armor ? '#bfe9ff' : '#ffe14a', 'center', 3);
  }
  const rx = W - 30;
  if (combo > 1) { const pop = 1 + Math.max(0, comboT - 2.35) * 2; txt(combo + '', rx, 70, Math.round(56 * pop), '#ffffff', 'right', 7); txt('HIT COMBO', rx, 92, 16, '#ffcc33', 'right', 4); bar(rx - 120, 100, 120, 5, comboT / 2.6, '#ffcc33'); }
  if (route) txt(route, rx, combo > 1 ? 122 : 48, 14, '#ffe14a', 'right', 4);
  txt((muted ? 'M: sound off' : 'M: mute') + '  ·  hover skills for info', W - 16, H - 12, 11, '#ffffff', 'right', 3);
  drawHotbar();
  if (banner) {
    const k = banner.t / banner.life, a = k < .12 ? k / .12 : k > .78 ? (1 - k) / .22 : 1, sc = k < .12 ? 1.5 - k * 3 : 1;
    ctx.globalAlpha = a; txt(banner.txt, W / 2, H * .28, Math.round(52 * sc), banner.col, 'center', 8); if (banner.sub) txt(banner.sub, W / 2, H * .28 + 36, 18, '#ffffff', 'center', 4); ctx.globalAlpha = 1;
  }
}

function render() {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#7cc8ff'); g.addColorStop(.6, '#bfe6ff'); g.addColorStop(1, '#f2faff');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const shx = (Math.random() - .5) * shake * 2, shy = (Math.random() - .5) * shake * 2;
  ctx.save();
  ctx.translate(W / 2 + shx, H / 2 + shy); ctx.scale(camZ, camZ); ctx.translate(-W / 2, -H / 2);
  const ox = Math.round(W / 2 - cam.x), oy = Math.round(H / 2 - cam.y + 40);
  G.ox = ox; G.oy = oy;
  ctx.strokeStyle = OUT; ctx.lineWidth = 3;
  for (const c of clouds) {
    const x = ((c.x * W * 1.2 - cam.x * c.d + G.now * 8 * c.d) % (W * 1.4) + W * 1.4) % (W * 1.4) - W * .2, y = ((c.y * H - cam.y * c.d) % (H * 1.2) + H * 1.2) % (H * 1.2) - H * .1;
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); for (const [dx, dy, r] of [[-40, 0, 26], [0, -14, 34], [40, 0, 26], [10, 8, 28]]) { ctx.moveTo(x + dx * c.s + r * c.s, y + dy * c.s); ctx.arc(x + dx * c.s, y + dy * c.s, r * c.s, 0, TAU); } ctx.stroke(); ctx.fill();
  }
  ctx.drawImage(arena, ox - AOX, oy - AOY);
  drawTeles(ox, oy);
  drawParts(ox, oy, 0);
  const list = [];
  for (const d of decor) list.push([d.x + d.y, () => drawDecor(d, ox, oy)]);
  for (const e of enemies) list.push([e.x + e.y, () => drawEnemy(e, ox, oy)]);
  list.push([P.x + P.y, () => drawPlayer(ox, oy)]);
  list.sort((a, b) => a[0] - b[0]);
  for (const [, f] of list) f();
  drawIcicles(ox, oy);
  drawParts(ox, oy, 1);
  ctx.restore();
  if (P.hurtFlash > 0) { ctx.fillStyle = `rgba(255,40,60,${P.hurtFlash})`; ctx.fillRect(0, 0, W, H); }
  if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash})`; ctx.fillRect(0, 0, W, H); }
  if (hitstop > .08) { ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.fillRect(0, 0, W, H); }
  if (aspect > 0) { ctx.fillStyle = 'rgba(255,200,40,.05)'; ctx.fillRect(0, 0, W, H); }
  if (danger > .35) { ctx.fillStyle = `rgba(255,40,40,${(danger - .35) * .18})`; ctx.fillRect(0, 0, W, 10); ctx.fillRect(0, H - 10, W, 10); ctx.fillRect(0, 0, 10, H); ctx.fillRect(W - 10, 0, 10, H); }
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
  flash = Math.max(0, flash - rdt * 2.2);
  camZTo = lerp(camZTo, 1, 1 - Math.exp(-5 * rdt));
  camZ = lerp(camZ, camZTo, 1 - Math.exp(-8 * rdt));
  if (banner) { banner.t += rdt; if (banner.t > banner.life) banner = null; }
  if (aspect > 0) { aspect = Math.max(0, aspect - rdt); if (aspect === 0) addText(P.x, P.y, 'ASPECT ENDS', '#c8c8e0', 16); }
  timeScale = Math.min(1, timeScale + rdt * (timeScale < .3 ? .35 : .7));
  if (hitstop > 0) { hitstop -= rdt; updateParts(rdt * .15); return; }
  const dt = rdt * timeScale;
  G.now += dt;
  if (!G.over) { updatePlayer(dt); for (const e of enemies) updateEnemy(e, dt); updateTeles(dt); updateFlow(dt); }
  updateParts(dt);
  comboT -= dt; if (comboT <= 0) { combo = 0; route = ''; }
  const [tx, ty] = iso(P.x, P.y); cam.x = lerp(cam.x, tx, 1 - Math.exp(-7 * rdt)); cam.y = lerp(cam.y, ty, 1 - Math.exp(-7 * rdt));
}
window.G = G;
G.debug = {
  state: () => ({ hp: P.hp, x: P.x, y: P.y, enemies: enemies.filter(e => !e.dead).length, wave: waveIdx, combo, maxCombo, soul: Math.round(soul), aspect: +aspect.toFixed(2), skill: P.skill && P.skill.def.id, open: anyOpen(), parries: stats.parries, finish: stats.finish, aspects: stats.aspects, boss: boss ? boss.hp : null, armor: boss ? !!boss.armor : null, cracks: boss ? boss.cracks.size : 0, teles: teles.length, over: G.over, result: G.result, danger: +danger.toFixed(2) }),
  skipToBoss: () => { enemies = []; waveIdx = 2; waveTimer = .1; },
  fullSoul: () => { soul = 100; },
  startAspect: () => startAspect(),
  openNear: typ => { const e = aimedEnemy() || enemies.find(q => !q.dead); if (e) applyCC(e, typ || 'stun'); },
  nearScreen: () => { let best = null, bd = 1e9; for (const e of enemies) { if (e.dead) continue; const d = Math.hypot(e.x - P.x, e.y - P.y); if (d < bd) { bd = d; best = e; } } if (!best) return null; const [sx, sy] = iso(best.x, best.y); return screenFromWorld(sx + G.ox, sy + G.oy - 16); },
  teleK: () => teles.reduce((m, T) => T.done || T.t < 0 ? m : Math.max(m, T.t / T.dur), 0),
  slots: () => barLayout().map(r => ({ id: r.b.id, x: r.x + r.s / 2, y: r.y + r.s / 2 })),
  bossHp: n => { if (boss) boss.hp = n; },
  godmode: () => { P.maxHp = P.hp = 99999; },
};
restart();
requestAnimationFrame(frame);
