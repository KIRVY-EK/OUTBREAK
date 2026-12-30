const $ = id => document.getElementById(id), ctx = $('c').getContext('2d'), keys = {};
let token, frame, g, mouse = { x: 0, y: 0 }, W = innerWidth, H = innerHeight;
function resize() {
  const dx = (innerWidth - W) / 2, dy = (innerHeight - H) / 2;
  W = $('c').width = innerWidth; H = $('c').height = innerHeight;
  if (g) for (const o of [g.p, g.base, ...g.towers, ...g.z, ...g.orbs]) { o.x += dx; o.y += dy; } // keep the action centred
}
onresize = resize; resize();
const TYPES = {
  Butcher: { info: 'Melee. Aim with the mouse. Pick a weapon at level 3.', hp: 150, speed: 170, dmg: 24, rate: .35, range: 65, color: '#e08a4a' },
  Ranger:  { info: 'Ranged. Shoots toward the mouse.', hp: 110, speed: 190, dmg: 20, rate: .3, range: 450, color: '#6cc4e0' },
  Builder: { info: 'Holds a base. Towers do the fighting.', hp: 120, speed: 140, dmg: 10, rate: .7, range: 260, color: '#e6d35a' },
  Mutant:  { info: 'Infected. Kills fill a rage meter. Health drains slowly.', hp: 140, speed: 180, dmg: 18, rate: .4, range: 60, color: '#b77ae0' }
};
// Each path has 3 stages: levels 3, 6 and 10. arc is in degrees.
const stage = (name, arc, dmg, rate, range, extra) => ({ name, arc, dmg, rate, range, ...extra });
const BASE = {
  Butcher: stage('Knife', 90, 24, .35, 65),
  Ranger: stage('Pistol', 0, 20, .3, 450),
  Builder: stage('Hammer and nails', 0, 10, .7, 260, { tower: 'gun' }),
  Mutant: stage('Claws', 140, 18, .4, 60)
};
const PATHS = {
  Butcher: {
    'Sword: half circle, high damage': [stage('Sword', 180, 40, .5, 85), stage('Bone cleaver', 180, 52, .48, 100), stage('Plague greatsword', 220, 66, .45, 120, { leech: 1 })],
    'Axe: full circle, lower damage': [stage('Axe', 360, 25, .6, 75), stage('War axe', 360, 32, .58, 90, { knock: 25 }), stage('Mutant splitter', 360, 42, .55, 110, { knock: 45 })],
    'Spear: narrow thrust, long reach': [stage('Spear', 30, 38, .45, 140), stage('Barbed spear', 40, 50, .42, 170), stage('Spine lance', 50, 66, .35, 200)]
  },
  Ranger: {
    'Shotgun: wide spread': [stage('Shotgun', 0, 14, .7, 450, { pellets: 5 }), stage('Combat shotgun', 0, 17, .6, 450, { pellets: 7 }), stage('Flesh shredder', 0, 21, .5, 450, { pellets: 9 })],
    'Rifle: shots go through zombies': [stage('Rifle', 0, 50, .65, 450, { pierce: 3 }), stage('Marksman rifle', 0, 75, .6, 450, { pierce: 5 }), stage('Railgun', 0, 120, .55, 450, { pierce: 99 })],
    'SMG: very fast fire': [stage('SMG', 0, 13, .12, 450), stage('Assault rifle', 0, 19, .11, 450), stage('Twin SMGs', 0, 19, .1, 450, { pellets: 2 })]
  },
  Builder: {
    'Gun turrets: fast fire': [stage('Gun turrets', 0, 12, .6, 260, { tower: 'gun' }), stage('Twin turrets', 0, 14, .55, 260, { tower: 'gun', tdmg: 1.6 }), stage('Minigun turrets', 0, 16, .5, 260, { tower: 'gun', tdmg: 2.6 })],
    'Tesla coils: shock all nearby': [stage('Tesla coils', 0, 12, .6, 260, { tower: 'tesla' }), stage('Arc coils', 0, 14, .55, 260, { tower: 'tesla', tdmg: 1.5 }), stage('Storm coils', 0, 16, .5, 260, { tower: 'tesla', tdmg: 2.2 })],
    'Mortars: explosive blasts': [stage('Mortars', 0, 12, .6, 260, { tower: 'mortar' }), stage('Heavy mortars', 0, 14, .55, 260, { tower: 'mortar', tdmg: 1.5 }), stage('Siege mortars', 0, 16, .5, 260, { tower: 'mortar', tdmg: 2.3 })]
  },
  Mutant: {
    'Tentacles: long full-circle lash': [stage('Tentacles', 360, 18, .45, 110), stage('Barbed tentacles', 360, 26, .42, 135, { knock: 20 }), stage('Hive mass', 360, 36, .38, 165, { knock: 30 })],
    'Bone blades: heavy hits that heal': [stage('Bone blades', 160, 40, .42, 80, { leech: 1 }), stage('Reaper arms', 180, 56, .4, 95, { leech: 2 }), stage('Apex blades', 220, 80, .36, 110, { leech: 3 })],
    'Plague cloud: constant damage': [stage('Plague cloud', 360, 7, .15, 90, { cloud: true }), stage('Thick plague', 360, 10, .14, 120, { cloud: true }), stage('Outbreak cloud', 360, 15, .13, 150, { cloud: true })]
  }
};
// Scaling keeps the upgrades you already picked
function equip(w) {
  const p = g.p;
  for (const k of ['dmg', 'rate', 'range']) p[k] *= w[k] / g.weapon[k];
  g.weapon = w;
}
const aim = p => Math.atan2(mouse.y - p.y, mouse.x - p.x);
function inArc(p, z) {
  const off = Math.atan2(z.y - p.y, z.x - p.x) - aim(p);
  return dist(p, z) < p.range + z.size && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) <= g.weapon.arc * Math.PI / 360;
}
function damageZombie(z, amount, sourceX, sourceY) {
  let reduction = z.armor || 0;
  if (z.type === 'shellback' && Number.isFinite(z.facing)) {
    const incoming = Math.atan2(sourceY - z.y, sourceX - z.x);
    const diff = Math.atan2(Math.sin(incoming - z.facing), Math.cos(incoming - z.facing));
    // The shell protects the rear. Circle around it to hit the exposed front/side.
    if (Math.abs(diff) > Math.PI * .62) reduction = .88;
    else reduction = .12;
  }
  z.hp -= amount * (1 - reduction);
}
function cut(p, boost) {
  const hits = g.z.filter(z => inArc(p, z));
  if (!hits.length) return;
  for (const z of hits) {
    damageZombie(z, p.dmg * boost, p.x, p.y);
    if (g.weapon.knock) { const d = dist(p, z) || 1; const push = g.weapon.knock * (z.type === 'tank' ? .3 : 1); z.x += (z.x - p.x) / d * push; z.y += (z.y - p.y) / d * push; }
    if (g.weapon.leech) p.hp = Math.min(p.max, p.hp + g.weapon.leech);
  }
  p.cd = p.rate; g.swing = .1;
  if (g.weapon.cloud) fx('ring', p.x, p.y, .3, { r: p.range, color: '#9ef06a' }); else slashFx(p);
  hits.forEach(z => burst(z.x, z.y, '#b02a30', 3, 130, 2.5, .25));
}

const ZOMBIES = {
  walker:  { hp: 40, speed: 60, size: 14, bite: 15, color: '#8fbf5a' },
  runner:  { hp: 24, speed: 135, size: 10, bite: 12, color: '#d9604c' },
  spitter: { hp: 45, speed: 55, size: 15, bite: 8, color: '#c8e63c' },
  tank:    { hp: 260, speed: 38, size: 28, bite: 35, color: '#46663a' },
  rock:    { hp: 330, speed: 34, size: 25, bite: 27, color: '#85877e', armor: .62 },
  nest:    { hp: 145, speed: 43, size: 19, bite: 12, color: '#a66a4d', eggCd: 4.8 },
  shellback:{ hp: 185, speed: 48, size: 20, bite: 19, color: '#63834b', armor: .35 },
  cyborg:  { hp: 125, speed: 42, size: 18, bite: 10, color: '#788b92', laserCd: 2.8 },
  dog:     { hp: 55, speed: 175, size: 12, bite: 23, color: '#9c5846' },
  rat:     { hp: 13, speed: 155, size: 7, bite: 5, color: '#77736a' },
  bird:    { hp: 32, speed: 120, size: 9, bite: 11, color: '#514b55' },
  hatchling:{ hp: 16, speed: 115, size: 7, bite: 7, color: '#c48a55' }
};

// Background music: put a file named music.mp3 in the public folder
const music = typeof Audio === 'function' ? new Audio('music.mp3') : null;
if (music) { music.loop = true; music.volume = .4; }
let sfxContext = null;
function creatureSound(kind) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!sfxContext) sfxContext = new AudioCtx();
    if (sfxContext.state === 'suspended') sfxContext.resume();
    const now = sfxContext.currentTime, osc = sfxContext.createOscillator(), gain = sfxContext.createGain();
    osc.type = kind === 'bark' ? 'sawtooth' : 'triangle';
    const startHz = kind === 'bark' ? 145 : 720, endHz = kind === 'bark' ? 62 : 390;
    osc.frequency.setValueAtTime(startHz, now); osc.frequency.exponentialRampToValueAtTime(endHz, now + (kind === 'bark' ? .16 : .22));
    gain.gain.setValueAtTime(.0001, now); gain.gain.exponentialRampToValueAtTime(kind === 'bark' ? .12 : .045, now + .025);
    gain.gain.exponentialRampToValueAtTime(.0001, now + (kind === 'bark' ? .2 : .27));
    osc.connect(gain); gain.connect(sfxContext.destination); osc.start(now); osc.stop(now + .29);
  } catch (_) { /* Sound is optional; gameplay must continue if audio is unavailable. */ }
}

const UPGRADES = [
  ['More damage (+25%)', p => p.dmg *= 1.25], ['Attack faster', p => p.rate *= .85],
  ['More health', p => { p.max += 30; p.hp += 30; }], ['Move faster', p => p.speed *= 1.1],
  ['Longer reach', p => p.range *= 1.15], ['Heal fully', p => p.hp = p.max],
  ['Bigger XP pickup range (+30%)', p => p.magnet *= 1.3]
];
async function api(url, body) {
  const r = await fetch(url, body && { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-token': token || '' }, body: JSON.stringify(body) });
  const d = await r.json(); if (!r.ok) throw Error(d.error); return d;
}
for (const way of ['login', 'register']) $(way).onclick = async () => {
  try { token = (await api('/api/' + way, { name: $('name').value, password: $('pass').value })).token; menu(); }
  catch (e) { $('msg').textContent = e.message; }
};
async function menu() {
  $('auth').hidden = $('play').hidden = true; $('menu').hidden = false;
  const rows = await api('/api/leaderboard');
  $('board').innerHTML = '<tr><th>Name<th>Survivor<th>Seconds<th>Kills<th>Wave</tr>' +
    rows.map(r => `<tr><td>${r.name}<td>${r.survivor}<td>${r.seconds}<td>${r.kills}<td>${r.wave}`).join('');
}
for (const [name, t] of Object.entries(TYPES)) {
  const b = document.createElement('button'); b.textContent = name + ': ' + t.info;
  b.onclick = () => start(name); $('picks').append(b);
}
function start(name) {
  const t = TYPES[name];
  for (const k in keys) keys[k] = false;
  g = { name, base: { x: W / 2, y: H / 2 }, p: { ...t, x: W / 2, y: H / 2, max: t.hp, cd: 0, magnet: 90 }, orbs: [], z: [], fx: [], gas: [], shake: 0, spits: [], pools: [], shots: [], towers: [], time: 0, spawn: 0, kills: 0, dash: 0, dashCd: 0, safe: 0, dx: 1, dy: 0, weapon: BASE[name], path: null, xp: 0, level: 1, scrap: 60, rage: 0, raging: 0, paused: false, pauseByUser: false, last: performance.now() };
  $('menu').hidden = true; $('play').hidden = false; $('choices').innerHTML = ''; showPause(false);
  cancelAnimationFrame(frame); frame = requestAnimationFrame(loop);
  if (music) { music.currentTime = 0; music.play().catch(() => {}); }
  document.documentElement.requestFullscreen?.().catch(() => {});
}
function showPause(show) {
  const panel = $('pauseMenu');
  if (panel) panel.hidden = !show;
}
function pauseGame() {
  if (!g || g.paused) return;
  g.paused = true; g.pauseByUser = true; music?.pause();
  for (const k in keys) keys[k] = false;
  showPause(true);
}
function resumeGame() {
  if (!g || !g.pauseByUser) return;
  g.paused = false; g.pauseByUser = false; g.last = performance.now();
  music?.play().catch(() => {}); showPause(false);
}
function restartGame() {
  if (!g) return;
  const survivor = g.name;
  if (!confirm('Restart this run? Your current run progress will be lost.')) return;
  showPause(false); $('choices').innerHTML = '';
  start(survivor);
}
async function returnToMenu() {
  if (!confirm('Return to the main menu? Your current run will end.')) return;
  showPause(false); $('choices').innerHTML = '';
  g = null; cancelAnimationFrame(frame); music?.pause();
  $('play').hidden = true;
  await menu();
}
$('resumeGame')?.addEventListener('click', resumeGame);
$('restartGame')?.addEventListener('click', restartGame);
$('exitGame')?.addEventListener('click', returnToMenu);
$('pauseButton')?.addEventListener('click', () => g?.paused ? resumeGame() : pauseGame());
onkeydown = e => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && g) {
    e.preventDefault();
    if (g.pauseByUser) resumeGame(); else if (!g.paused) pauseGame();
    return;
  }
  keys[e.code] = true;
  if (e.code === 'KeyE') build();
  if (g && music && e.code === 'KeyM') music.muted = !music.muted;
  if (g && e.code === 'Space') { e.preventDefault(); dodge(); }
};
onkeyup = e => { keys[e.code] = false; if (g && e.code === 'Space') e.preventDefault(); };
// Dash in the direction you move, or toward the mouse if standing still
function dodge() {
  if (g.paused || g.dashCd > 0) return;
  let dx = !!keys.KeyD - !!keys.KeyA, dy = !!keys.KeyS - !!keys.KeyW;
  if (!dx && !dy) { dx = mouse.x - g.p.x; dy = mouse.y - g.p.y; }
  const len = Math.hypot(dx, dy) || 1;
  g.dx = dx / len; g.dy = dy / len;
  g.dash = .18; g.safe = .4; g.dashCd = 2;
}
$('c').onmousemove = e => { const r = $('c').getBoundingClientRect(); mouse = { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const inBase = o => Math.abs(o.x - g.base.x) < 130 && Math.abs(o.y - g.base.y) < 130;
const wave = () => 1 + Math.floor(g.time / 30);
const towerCost = () => 50 + g.towers.length * 25;
function build() {
  if (!g || g.paused || g.name !== 'Builder' || g.towers.length >= 6 || g.scrap < towerCost() || !inBase(g.p) || g.towers.some(t => dist(t, g.p) < 35)) return;
  g.scrap -= towerCost(); g.towers.push({ x: g.p.x, y: g.p.y, cd: 0 });
}
function spawn(forceType = null, at = null) {
  const w = wave(), side = Math.random() * 4 | 0, r = Math.random();
  const x = at ? at.x : side < 2 ? Math.random() * W : side === 2 ? -20 : W + 20;
  const y = at ? at.y : side > 1 ? Math.random() * H : side ? H + 20 : -20;
  let type = forceType;
  if (!type) {
    // Regular enemies remain common; special mutations become more likely after wave 3.
    const specialChance = Math.min(.32, .06 + Math.max(0, w - 1) * .022);
    if (r < specialChance) {
      const roll = Math.random();
      type = roll < .18 ? 'rock' : roll < .34 ? 'nest' : roll < .50 ? 'shellback' : roll < .65 ? 'cyborg' : roll < .78 ? 'dog' : roll < .89 ? 'rat' : 'bird';
    } else {
      const normalRoll = Math.random();
      type = w >= 4 && normalRoll < .12 ? 'tank' : w >= 3 && normalRoll < .28 ? 'spitter' : w >= 2 && normalRoll < .52 ? 'runner' : 'walker';
    }
  }
  const m = ZOMBIES[type] || ZOMBIES.walker;
  const z = { x, y, ...m, type, cd: 1, hp: m.hp * (1 + w * .075), maxHp: m.hp * (1 + w * .075), facing: Math.atan2(g.p.y - y, g.p.x - x), orbit: Math.random() * Math.PI * 2, dive: 0, laser: null, eggCd: m.eggCd || 0, laserCd: m.laserCd || 0, barkCd: 1 + Math.random() * 2, screechCd: 2 + Math.random() * 3 };
  g.z.push(z);
  return z;
}

function shoot(from, to, dmg, pierce = 1, spread = 0) {
  const a = Math.atan2(to.y - from.y, to.x - from.x) + spread;
  g.shots.push({ x: from.x, y: from.y, vx: Math.cos(a) * 650, vy: Math.sin(a) * 650, dmg, pierce, hit: new Set(), life: .8 });
}
const nearest = (o, range) => g.z.filter(z => dist(o, z) < range).sort((a, b) => dist(o, a) - dist(o, b))[0];
function update(dt) {
  const p = g.p; g.time += dt; g.spawn -= dt;
  if (g.spawn <= 0) {
    // More zombies each wave, with limits so it stays beatable
    const count = 1 + Math.floor((wave() - 1) / 5);
    for (let i = 0; i < count && g.z.length < 70; i++) spawn();
    g.spawn = Math.max(.6, 1.5 - wave() * .08);
  }
  g.dashCd -= dt; g.safe -= dt;
  let dx = !!keys.KeyD - !!keys.KeyA, dy = !!keys.KeyS - !!keys.KeyW, len = Math.hypot(dx, dy) || 1;
  p.x = Math.max(14, Math.min(W - 14, p.x + dx / len * p.speed * dt));
  p.y = Math.max(14, Math.min(H - 14, p.y + dy / len * p.speed * dt));
  if (g.dash > 0) {
    g.dash -= dt;
    p.x = Math.max(14, Math.min(W - 14, p.x + g.dx * 650 * dt));
    p.y = Math.max(14, Math.min(H - 14, p.y + g.dy * 650 * dt));
  }
  const boost = g.raging > 0 ? 2 : 1; g.raging -= dt; p.cd -= dt * boost;
  if (g.name === 'Mutant') p.hp -= dt * (g.raging > 0 ? 0 : 1.1);
  if (p.cd <= 0) {
    if (g.name === 'Ranger') {
      const n = g.weapon.pellets || 1;
      for (let i = 0; i < n; i++) shoot(p, mouse, p.dmg, g.weapon.pierce, (i - (n - 1) / 2) * .09);
      p.cd = p.rate; g.swing = .1;
      const a = aim(p); fx('flash', p.x + Math.cos(a) * 36, p.y + Math.sin(a) * 36, .08, { r: 9, color: '#ffd35a' });
      fx('bit', p.x, p.y, .5, { vx: Math.cos(a + 2) * 130, vy: Math.sin(a + 2) * 130, color: '#d9a441', size: 3 });
    }
    else if (g.name === 'Builder') { const z = nearest(p, p.range); if (z) { shoot(p, z, p.dmg); p.cd = p.rate; g.swing = .1; burst(p.x, p.y, '#cfd6da', 4, 110, 2, .2); } }
    else cut(p, boost);
  }
  if (g.name === 'Builder') {
    g.scrap += dt * 4;
    if (inBase(p)) g.xp += dt; // levels up by holding the base
    for (const t of g.towers) {
      t.cd -= dt; t.flash -= dt;
      const kind = g.weapon.tower, z = nearest(t, kind === 'mortar' ? 280 : kind === 'tesla' ? 120 : 190);
      if (!z || t.cd > 0) continue;
      const dmg = (10 + g.level * 2) * (g.weapon.tdmg || 1);
      if (kind === 'gun') { shoot(t, z, dmg); t.cd = .5; const a = Math.atan2(z.y - t.y, z.x - t.x); fx('flash', t.x + Math.cos(a) * 34, t.y + Math.sin(a) * 34, .1, { r: 10, color: '#ffb347' }); burst(t.x, t.y, '#d9a441', 2, 90, 2); }
      else if (kind === 'tesla') { g.z.forEach(o => { if (dist(t, o) < 120) o.hp -= dmg; }); t.cd = .9; t.flash = .15; fx('ring', t.x, t.y, .3, { r: 120, color: '#8fe3ff' }); g.z.filter(o => dist(t, o) < 120).forEach(o => burst(o.x, o.y, '#bdefff', 6, 160, 2, .25)); }
      else { g.z.forEach(o => { if (dist(z, o) < 70) o.hp -= dmg * 2; }); t.cd = 1.6; t.flash = .15; t.tx = z.x; t.ty = z.y; fx('shell', t.x, t.y, .15, { tx: z.x, ty: z.y }); fx('flash', z.x, z.y, .3, { r: 55, color: '#ff8c3a' }); fx('ring', z.x, z.y, .4, { r: 85, color: '#ffd35a' }); burst(z.x, z.y, '#ff8c3a', 18, 260, 4); burst(z.x, z.y, '#555', 10, 100, 7, .7); g.shake = .15; }
    }
  }
  for (const s of g.shots) {
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    const hit = g.z.find(z => z.hp > 0 && !s.hit.has(z) && dist(s, z) < z.size + 4);
    if (hit) { damageZombie(hit, s.dmg, s.x - s.vx * dt, s.y - s.vy * dt); s.hit.add(hit); burst(s.x, s.y, '#b02a30', 4, 140, 2.5, .25); fx('flash', s.x, s.y, .08, { r: 6, color: '#ffe9a0' }); if (--s.pierce <= 0) s.life = 0; }
  }
  for (const z of g.z) {
    const d = dist(z, p) || 1;
    const toward = Math.atan2(p.y - z.y, p.x - z.x);
    if (z.type !== 'shellback' || !Number.isFinite(z.facing)) z.facing = toward;
    else {
      const turn = Math.atan2(Math.sin(toward - z.facing), Math.cos(toward - z.facing));
      z.facing += Math.max(-1.8 * dt, Math.min(1.8 * dt, turn));
    }
    if (z.type === 'nest') {
      z.eggCd -= dt;
      if (z.eggCd <= 0 && g.z.length < 66) {
        for (let i = 0; i < 2; i++) spawn('hatchling', { x: z.x + (Math.random() - .5) * 30, y: z.y + (Math.random() - .5) * 30 });
        z.eggCd = 5.2; fx('ring', z.x, z.y, .35, { r: 34, color: '#d9a15b' });
      }
    }
    if (z.type === 'cyborg') {
      z.laserCd -= dt;
      if (d > 210) { z.x += Math.cos(toward) * z.speed * dt; z.y += Math.sin(toward) * z.speed * dt; }
      if (z.laserCd <= 0 && !z.laser) z.laser = { angle: toward, t: .72 };
      if (z.laser) {
        z.laser.t -= dt;
        if (z.laser.t <= 0) {
          const a = z.laser.angle, vx = Math.cos(a), vy = Math.sin(a), px = p.x - z.x, py = p.y - z.y;
          const along = px * vx + py * vy, across = Math.abs(px * vy - py * vx);
          if (g.safe <= 0 && along > 0 && along < 520 && across < 18) p.hp -= 28;
          fx('flash', z.x + vx * 100, z.y + vy * 100, .2, { r: 18, color: '#ff4d62' });
          z.laser = null; z.laserCd = 3.1;
        }
      }
      continue;
    }
    if (z.type === 'bird') {
      z.screechCd -= dt; if (z.screechCd <= 0) { creatureSound('screech'); z.screechCd = 4 + Math.random() * 4; }
      z.orbit += dt * 2.1;
      z.dive = Math.max(0, z.dive - dt);
      if (!z.dive && Math.random() < dt * .45) z.dive = .55;
      const radius = z.dive ? 22 : 82;
      const tx = p.x + Math.cos(z.orbit) * radius, ty = p.y + Math.sin(z.orbit) * radius;
      const vx = tx - z.x, vy = ty - z.y, vl = Math.hypot(vx, vy) || 1;
      z.x += vx / vl * z.speed * (z.dive ? 2.2 : 1) * dt;
      z.y += vy / vl * z.speed * (z.dive ? 2.2 : 1) * dt;
      if (z.dive && d < 24 && g.safe <= 0) { p.hp -= z.bite; z.dive = 0; }
      continue;
    }
    if (z.type === 'dog') { z.barkCd -= dt; if (z.barkCd <= 0) { creatureSound('bark'); z.barkCd = 3 + Math.random() * 3; } }
    if (z.type === 'spitter' && d < 260) {
      if ((z.cd -= dt) <= 0) { g.spits.push({ sx: z.x, sy: z.y, x: p.x, y: p.y, t: 0 }); z.cd = 2.8; }
    } else if (d > z.size + 12) {
      z.x += Math.cos(toward) * z.speed * dt; z.y += Math.sin(toward) * z.speed * dt;
    } else if (g.safe <= 0) p.hp -= z.bite * dt;
  }
  for (const s of g.spits) if ((s.t += dt / .9) >= 1) g.pools.push({ x: s.x, y: s.y, life: 3 });
  g.spits = g.spits.filter(s => s.t < 1);
  for (const a of g.pools) { a.life -= dt; if (g.safe <= 0 && dist(a, p) < 38) p.hp -= 14 * dt; }
  g.pools = g.pools.filter(a => a.life > 0);
  for (const z of g.z) if (z.hp <= 0) {
    g.kills++; deathFx(z); dropOrb(z); g.scrap += 6;
    if (g.name === 'Mutant') { p.hp = Math.min(p.max, p.hp + 3); if (g.raging <= 0 && ++g.rage >= 12) { g.rage = 0; g.raging = 6; } }
  }
  collectOrbs(dt);
  g.z = g.z.filter(z => z.hp > 0); g.shots = g.shots.filter(s => s.life > 0);
  if (g.god) p.hp = p.max;
  updateFx(dt);
  if (p.hp <= 0) return end();
  if (g.xp >= g.level * 20) levelUp();
}
// XP orbs: zombies drop them, and they fly to the player when close
function dropOrb(z) {
  // kept on screen so every orb can be reached
  g.orbs.push({ x: Math.max(14, Math.min(W - 14, z.x)), y: Math.max(14, Math.min(H - 14, z.y)), xp: 3, pulled: false });
}
function collectOrbs(dt) {
  const p = g.p;
  g.orbs = g.orbs.filter(o => {
    const d = dist(o, p);
    if (d < p.magnet) o.pulled = true;
    if (!o.pulled) return true;
    const step = 500 * dt;
    if (d <= step + 14) { g.xp += o.xp; return false; }
    o.x += (p.x - o.x) / d * step; o.y += (p.y - o.y) / d * step;
    return true;
  });
}
function bar(y, fill, color, text) {
  ctx.fillStyle = '#000b'; ctx.fillRect(12, y, 240, 16);
  ctx.fillStyle = color; ctx.fillRect(14, y + 2, 236 * Math.max(0, Math.min(1, fill)), 12);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.fillText(text, 18, y + 12);
}
function drawBars() {
  const p = g.p, need = g.level * 20;
  bar(34, p.hp / p.max, '#c0392b', `HP ${Math.max(0, Math.ceil(p.hp))}/${Math.round(p.max)}`);
  bar(54, g.xp / need, '#2e86c1', `Level ${g.level}   XP ${Math.floor(g.xp)}/${need}`);
}
function levelUp() {
  g.xp -= g.level * 20; g.level++; g.paused = true;
  fx('ring', g.p.x, g.p.y, .6, { r: 90, color: '#c6e04a' }); burst(g.p.x, g.p.y, '#c6e04a', 20, 200);
  if (g.level === 3) {
    for (const [label, stages] of Object.entries(PATHS[g.name])) {
      const b = document.createElement('button'); b.textContent = label;
      b.onclick = () => { g.path = stages; equip(stages[0]); $('choices').innerHTML = ''; g.paused = false; };
      $('choices').append(b);
    }
    return;
  }
  if (g.path && g.level === 6) equip(g.path[1]);
  if (g.path && g.level === 10) equip(g.path[2]);
  [...UPGRADES].sort(() => Math.random() - .5).slice(0, 3).forEach(([label, apply]) => {
    const b = document.createElement('button'); b.textContent = label;
    b.onclick = () => { apply(g.p); $('choices').innerHTML = ''; g.paused = false; };
    $('choices').append(b);
  });
}
async function end() {
  const run = { survivor: g.name, seconds: Math.floor(g.time), kills: g.kills, wave: wave() };
  const dev = g.dev;
  showPause(false); g = null;
  music?.pause();
  try { if (!dev) await api('/api/runs', run); } catch (e) { $('choices').textContent = 'Run not saved: ' + e.message; }
  const b = document.createElement('button'); b.textContent = `You died after ${run.seconds}s. Back to menu`;
  b.onclick = menu; $('choices').append(b);
}
function circle(x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
// Weapon shapes are drawn pointing right, then rotated toward the target
function box(x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#fff3'; ctx.fillRect(x, y, w, h * .3); ctx.strokeStyle = '#0008'; ctx.strokeRect(x, y, w, h); }
function poly(color, ...pts) { ctx.fillStyle = color; ctx.beginPath(); pts.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#0008'; ctx.stroke(); }
function curve(color, width, x1, y1, cx, cy, x2, y2) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(cx, cy, x2, y2); ctx.stroke(); ctx.lineWidth = 1;
}
function drawWeapon(p) {
  const near = g.name === 'Builder' && nearest(p, p.range);
  let a = near ? Math.atan2(near.y - p.y, near.x - p.x) : aim(p);
  const melee = g.name === 'Butcher' || g.name === 'Mutant';
  if (melee && g.swing > 0) a += (g.swing / .1 - .5) * 1.4; // swing animation
  const tier = g.path ? g.path.indexOf(g.weapon) : 0;
  const path = g.path ? Object.keys(PATHS[g.name]).find(k => PATHS[g.name][k] === g.path).split(/[: ]/)[0] : 'Base';
  const steel = ['#d8dde0', '#f2e6c0', '#9ef06a'][tier], wood = '#8a5a32', dark = '#40464a';
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a);
  if (!melee && g.swing > 0) ctx.translate(-g.swing * 40, 0); // recoil, visual only
  ctx.scale(1 + tier * .15, 1 + tier * .15);
  if (g.name === 'Butcher') {
    if (path === 'Sword') { box(12, -2, 8, 4, wood); box(19, -8, 3, 16, dark); poly(steel, [22, -4], [46, -3], [54, 0], [46, 3], [22, 4]); }
    else if (path === 'Axe') { box(10, -2, 32, 4, wood); poly(steel, [30, -2], [28, -16], [46, -12], [42, -2]); poly(steel, [30, 2], [28, 16], [46, 12], [42, 2]); }
    else if (path === 'Spear') { box(4, -2, 50, 4, wood); poly(steel, [52, -7], [70, 0], [52, 7]); }
    else { box(11, -2, 8, 4, wood); poly(steel, [19, -3], [34, -2], [38, 0], [19, 4]); }
  } else if (g.name === 'Ranger') {
    const len = { Base: 14, Shotgun: 26, Rifle: 36, SMG: 18 }[path];
    box(10, -3, len, 6, dark); box(13, 2, 5, 8, wood);
    if (path === 'Shotgun') box(10 + len - 8, -5, 8, 10, steel);
    if (path === 'Rifle') box(18, -7, 12, 3, steel);
    if (path === 'SMG') { box(20, 2, 4, 11, dark); if (tier === 2) box(10, -12, 18, 5, dark); }
  } else if (g.name === 'Builder') {
    box(10, -2, 22, 4, wood); box(28, -10, 10, 20, path === 'Tesla' ? '#6cc4e0' : path === 'Mortars' ? '#c0754a' : steel);
  } else {
    const flesh = ['#d49af0', '#c25ad8', '#ff5ad0'][tier], wiggle = Math.sin(g.time * 8) * 8;
    for (const side of [-1, 1]) {
      const y = side * 10;
      if (path === 'Tentacles') curve(flesh, 5, 6, y, 28, y * 3 + wiggle * side, 46, y + wiggle);
      else if (path === 'Bone') poly('#efe8d2', [6, y], [28, y + side * 10], [48, y - side * 4], [26, y + side * 2]);
      else if (path === 'Plague') circle(18 + wiggle / 2, y * 1.8, 6, '#9ef06acc');
      else for (const off of [-4, 0, 4]) curve('#efe8d2', 2, 8, y + off, 18, y + off, 26, y + off * 1.5);
    }
  }
  // Extra parts added at level 6 (tier 1) and level 10 (tier 2)
  const glow = '#9ef06a', spike = (x, y, dx, dy) => poly(steel, [x - 3, y], [x + dx, y + dy], [x + 3, y]);
  const extras = {
    Sword: [() => [26, 33, 40].forEach(x => spike(x, -4, 3, -6)), () => { box(24, -1, 24, 2, glow); circle(21, 0, 4, glow); }],
    Axe: [() => poly(steel, [42, -3], [54, 0], [42, 3]), () => { spike(37, -15, 0, -8); spike(37, 15, 0, 8); circle(36, 0, 4, glow); }],
    Spear: [() => { spike(52, -5, -10, -8); spike(52, 5, -10, 8); }, () => { curve(steel, 3, 46, -3, 50, -16, 66, -12); curve(steel, 3, 46, 3, 50, 16, 66, 12); circle(48, 0, 4, glow); }],
    Shotgun: [() => box(18, -7, 20, 3, steel), () => [22, 28, 34].forEach(x => spike(x, 3, 3, 7))],
    Rifle: [() => { box(46, -2, 10, 4, dark); box(36, 3, 2, 9, steel); }, () => [28, 36, 44].forEach(x => box(x, -5, 3, 10, glow))],
    SMG: [() => box(0, -2, 10, 4, wood), () => { circle(29, 0, 3, glow); circle(29, -10, 3, glow); }],
    Gun: [() => box(30, -12, 6, 24, dark), () => { spike(33, -12, 0, -8); spike(33, 12, 0, 8); }],
    Tesla: [() => box(26, -12, 3, 24, dark), () => [-14, 14].forEach(y => circle(33, y, 4, '#dff6ff'))],
    Mortars: [() => box(38, -7, 4, 14, dark), () => circle(33, 0, 5, '#ffb347')],
    // spikes sit at the midpoint of each tentacle's curve, so they sway with it
    Tentacles: [() => [-1, 1].forEach(d => spike(27, d * 20 + wig() * (.25 + .5 * d), 4, d * 9)),
      () => { curve(flesh(), 4, 8, 0, 34, -wig(), 58, wig() * .6); circle(58, wig() * .6, 4, glow); }],
    Bone: [() => [-1, 1].forEach(d => spike(24, d * 16, -4, d * 8)), () => [-1, 1].forEach(d => poly('#efe8d2', [2, d * 12], [18, d * 30], [34, d * 22]))],
    Plague: [() => circle(32, wig(), 5, '#9ef06acc'), () => [-30, 30].forEach(y => circle(4 + wig() / 2, y, 7, '#c8e63caa'))]
  };
  for (let i = 0; i < tier; i++) extras[path]?.[i]();
  if (['Base', 'Sword', 'Axe', 'Spear'].includes(path) && g.name === 'Butcher') { // edge shine, blood, grip wrap
    const tip = { Base: 32, Sword: 46, Axe: 40, Spear: 64 }[path];
    curve('#fff9', 1.5, tip - 14, -2, tip - 7, -3, tip, -1); circle(tip - 3, 2, 2.5, '#9c1f24'); circle(tip - 10, 1, 1.5, '#9c1f24');
    for (const x of [12, 15, 18]) curve('#3a2416', 2, x, -3, x + 1, 0, x + 2, 3);
  }
  if (g.name === 'Ranger') { box(12, -1, 8, 2, '#8d979e'); circle(16, 4, 2, '#111'); if (g.swing > 0) poly('#ffd35a', [48, -5], [62, 0], [48, 5]); }
  const skin = g.name === 'Mutant' ? '#cbb0dc' : '#e8b48c';
  // [hand x, hand y, shoulder side]: each arm starts at its own shoulder
  let hands = [[13, 3, 1], [6, -15, -1]];
  if (g.name === 'Mutant') hands = [[13, -11, -1], [13, 11, 1]];
  else if (path === 'Base' && g.name === 'Ranger') hands = [[13, 4, 1], [14, -2, -1]];
  else if (path === 'SMG' && tier === 2) hands = [[13, 4, 1], [13, -9, -1]];
  else if (g.name === 'Ranger') hands = [[13, 5, 1], [21, -1, -1]];
  else if (['Axe', 'Spear'].includes(path)) hands = [[13, 2, 1], [23, -1, -1]];
  const k = 1 + tier * .15; // shoulders stay on the body when the weapon is scaled up
  for (const [x, y, side] of hands) {
    curve(p.color, 6 / k, 0, side * 12 / k, x * .4, side * 13 / k, x, y);
    circle(x, y, 4.5, skin);
  }
  ctx.restore();
}
const wig = () => Math.sin(g.time * 8) * 8;
const flesh = () => '#ff5ad0';

function ring(x, y, r, color, width) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.lineWidth = 1;
}
function drawTower(t) {
  const kind = g.weapon.tower, tier = g.path ? g.path.indexOf(g.weapon) : 0;
  const z = nearest(t, kind === 'mortar' ? 280 : 190);
  if (z) t.a = Math.atan2(z.y - t.y, z.x - t.x);
  const a = t.a || 0, fired = t.flash > 0;
  circle(t.x + 3, t.y + 5, 21, '#0006'); // shadow
  for (let i = 0; i < 9; i++) { // sandbag ring
    const x = t.x + Math.cos(i * .7) * 17, y = t.y + Math.sin(i * .7) * 17;
    circle(x, y, 7, '#5f5338'); circle(x - 1, y - 1, 5, '#a8936a');
  }
  circle(t.x, t.y, 15, '#2d3236'); ring(t.x, t.y, 15, '#70797f', 2);
  for (let i = 0; i < 4; i++) circle(t.x + Math.cos(i * 1.57 + .78) * 11, t.y + Math.sin(i * 1.57 + .78) * 11, 2, '#c4cbd0'); // bolts
  if (kind === 'tesla') {
    [12, 9, 6].forEach((r, i) => ring(t.x, t.y - i * 4, r, i % 2 ? '#e09a55' : '#b8692f', 3)); // copper coil
    const pulse = Math.sin(g.time * 7 + t.x) * 1.5;
    circle(t.x, t.y - 13, 10 + pulse, '#6cc4e055'); circle(t.x, t.y - 13, 6, fired ? '#fff' : '#8fe3ff');
    for (let i = 0; i < tier * 2; i++) { const o = g.time * 3 + i * 6.28 / (tier * 2); circle(t.x + Math.cos(o) * 17, t.y - 8 + Math.sin(o) * 9, 3, '#dff6ff'); }
    if (fired) for (const e of g.z.filter(e => dist(t, e) < 120)) { // lightning
      ctx.strokeStyle = '#bdefff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(t.x, t.y - 13);
      for (let i = 1; i < 4; i++) ctx.lineTo(t.x + (e.x - t.x) * i / 4 + Math.random() * 14 - 7, t.y - 13 + (e.y - t.y + 13) * i / 4 + Math.random() * 14 - 7);
      ctx.lineTo(e.x, e.y); ctx.stroke(); ctx.lineWidth = 1;
    }
    return;
  }
  ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(a);
  if (kind === 'mortar') {
    const kick = t.cd > 1.4 ? -4 : 0, w = 14 + tier * 3;
    box(-12, -14, 8, 28, '#4a3426');
    box(-8 + kick, -w / 2, 30, w, '#56604a'); box(-8 + kick, -w / 2, 30, 4, '#7b876a');
    for (let i = 0; i <= tier; i++) box(2 + i * 7 + kick, -w / 2 - 2, 4, w + 4, '#c0754a'); // bands show the tier
    circle(22 + kick, 0, w / 2 + 1, '#3a4033'); circle(22 + kick, 0, w / 3, '#111');
  } else {
    const barrels = [[0], [-5, 5], [-7, 0, 7]][tier], kick = t.cd > .4 ? -3 : 0;
    for (const y of barrels) {
      box(6 + kick, y - 2.5, 24, 5, '#20252a'); box(27 + kick, y - 3.5, 5, 7, '#8d979e');
      if (kick) poly('#ffd35a', [32, y - 4], [45, y], [32, y + 4]); // muzzle flash
    }
    box(-12, 9, 14, 8, '#6b7a3a'); // ammo box
    poly('#b7a94a', [-13, -10], [6, -10], [13, 0], [6, 10], [-13, 10]);
    box(-9, -10, 4, 20, '#8a7d31'); circle(1, 0, 5, '#2d3236'); circle(1, 0, 2, '#ff5a4a');
  }
  ctx.restore();
  if (kind === 'mortar' && fired) { // explosion where the shell lands
    circle(t.tx, t.ty, 70, '#ff8c3a44'); circle(t.tx, t.ty, 40, '#ffb34788'); circle(t.tx, t.ty, 18, '#fff1b0');
    ring(t.tx, t.ty, 70, '#ff8c3a', 3);
  }
}

function draw(dt) {
  const p = g.p; ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (g.shake > 0) ctx.translate(Math.random() * 8 - 4, Math.random() * 8 - 4);
  drawGround(); drawFloorFx();
  if (g.name === 'Builder') { ctx.strokeStyle = '#e6d35a'; ctx.strokeRect(g.base.x - 130, g.base.y - 130, 260, 260); }
  for (const o of g.orbs) { circle(o.x, o.y, 8, '#4fc3f755'); circle(o.x, o.y, 4.5, '#4fc3f7'); circle(o.x - 1, o.y - 1, 1.5, '#fff'); }
  g.towers.forEach(drawTower);
  drawEffects();
  g.z.forEach(drawZombie);
  for (const z of g.z) if (z.type === 'cyborg' && z.laser) {
    const a = z.laser.angle, pulse = .35 + .35 * Math.sin(g.time * 28);
    ctx.strokeStyle = `rgba(255,65,85,${pulse})`; ctx.lineWidth = 3; ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.moveTo(z.x, z.y); ctx.lineTo(z.x + Math.cos(a) * 520, z.y + Math.sin(a) * 520); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
  }
  for (const s of g.spits) {
    ctx.strokeStyle = '#c8e63c'; ctx.beginPath(); ctx.arc(s.x, s.y, 38, 0, 7); ctx.stroke(); // landing warning
    circle(s.sx + (s.x - s.sx) * s.t, s.sy + (s.y - s.sy) * s.t - Math.sin(s.t * Math.PI) * 60, 7, '#c8e63c');
  }
  
  if (g.name === 'Butcher' || g.name === 'Mutant') {
    const half = g.weapon.arc * Math.PI / 360, a = aim(p);
    ctx.fillStyle = g.swing > 0 ? '#ffffff66' : '#ffffff14';
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.arc(p.x, p.y, p.range, a - half, a + half); ctx.fill();
  }
  drawSurvivor(p);
  drawWeapon(p);
  g.swing -= dt;
  drawTopFx();
  ctx.restore();
  ctx.fillStyle = '#e8ecdf'; ctx.font = '16px sans-serif';
  ctx.fillText(`Wave ${wave()}   Kills ${g.kills}   Dash ${g.dashCd > 0 ? g.dashCd.toFixed(1) + 's' : 'ready'}` +
    `   ${g.weapon.name}   ESC/P: Pause` +
    (g.name === 'Builder' ? `   Scrap ${g.scrap | 0} (${g.towers.length}/6 towers, next ${towerCost()})` : '') + (g.name === 'Mutant' ? `   Rage ${g.rage}/12` : ''), 12, 24);
}
function loop(now) {
  if (!g) return;
  const dt = Math.min(.05, (now - g.last) / 1000); g.last = now;
  if (!g.paused) update(dt);
  if (g) { draw(g.paused ? 0 : dt); drawBars(); frame = requestAnimationFrame(loop); }
}
