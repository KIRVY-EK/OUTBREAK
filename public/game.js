const $ = id => document.getElementById(id), ctx = $('c').getContext('2d'), keys = {};
let token, g, mouse = { x: 0, y: 0 };
const TYPES = {
  Butcher: { info: 'Melee. Aim with the mouse. Pick a weapon at level 3.', hp: 180, speed: 170, dmg: 24, rate: .35, range: 65, color: '#e08a4a' },
  Ranger:  { info: 'Ranged. Shoots toward the mouse.', hp: 90, speed: 190, dmg: 20, rate: .3, range: 450, color: '#6cc4e0' },
  Builder: { info: 'Holds a base. Towers do the fighting.', hp: 120, speed: 140, dmg: 10, rate: .7, range: 260, color: '#e6d35a' },
  Mutant:  { info: 'Infected. Kills fill a rage meter. Health drains slowly.', hp: 130, speed: 180, dmg: 18, rate: .4, range: 60, color: '#b77ae0' }
};
// Each weapon has 3 stages: levels 3, 6 and 10. arc is in degrees.
const stage = (name, arc, dmg, rate, range, extra) => ({ name, arc, dmg, rate, range, ...extra });
const KNIFE = stage('Knife', 90, 24, .35, 65);
const WEAPONS = {
  'Sword: half circle, high damage': [stage('Sword', 180, 48, .5, 85), stage('Bone cleaver', 180, 65, .48, 100), stage('Plague greatsword (heals on hit)', 220, 85, .45, 120, { leech: 2 })],
  'Axe: full circle, lower damage': [stage('Axe', 360, 30, .6, 75), stage('War axe (knockback)', 360, 40, .58, 90, { knock: 25 }), stage('Mutant splitter', 360, 52, .55, 110, { knock: 45 })],
  'Spear: narrow thrust, long reach': [stage('Spear', 30, 42, .45, 140), stage('Barbed spear', 40, 56, .42, 170), stage('Spine lance', 50, 75, .35, 200)]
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
function cut(p, boost) {
  const hits = g.z.filter(z => inArc(p, z));
  if (!hits.length) return;
  for (const z of hits) {
    z.hp -= p.dmg * boost;
    if (g.weapon.knock) { const d = dist(p, z) || 1; const push = g.weapon.knock * (z.type === 'tank' ? .3 : 1); z.x += (z.x - p.x) / d * push; z.y += (z.y - p.y) / d * push; }
    if (g.weapon.leech) p.hp = Math.min(p.max, p.hp + g.weapon.leech);
  }
  p.cd = p.rate; g.swing = .1;
}

const ZOMBIES = {
  walker:  { hp: 40, speed: 60, size: 14, bite: 15, color: '#8fbf5a' },
  runner:  { hp: 24, speed: 135, size: 10, bite: 12, color: '#d9604c' },
  spitter: { hp: 45, speed: 55, size: 15, bite: 8, color: '#c8e63c' },
  tank:    { hp: 260, speed: 38, size: 28, bite: 35, color: '#46663a' }
};

const UPGRADES = [
  ['More damage (+25%)', p => p.dmg *= 1.25], ['Attack faster', p => p.rate *= .85],
  ['More health', p => { p.max += 30; p.hp += 30; }], ['Move faster', p => p.speed *= 1.1],
  ['Longer reach', p => p.range *= 1.15], ['Heal fully', p => p.hp = p.max]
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
  g = { name, p: { ...t, x: 450, y: 280, max: t.hp, cd: 0 }, z: [], spits: [], pools: [], shots: [], towers: [], time: 0, spawn: 0, kills: 0, dash: 0, dashCd: 0, safe: 0, dx: 1, dy: 0, weapon: KNIFE, path: null, xp: 0, level: 1, scrap: 60, rage: 0, raging: 0, paused: false, last: performance.now() };
  $('menu').hidden = true; $('play').hidden = false; $('choices').innerHTML = '';
  requestAnimationFrame(loop);
}
onkeydown = e => {
  keys[e.code] = true;
  if (e.code === 'KeyE') build();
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
$('c').onmousemove = e => { const r = $('c').getBoundingClientRect(); mouse = { x: (e.clientX - r.left) * 900 / r.width, y: (e.clientY - r.top) * 560 / r.height }; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const inBase = o => Math.abs(o.x - 450) < 130 && Math.abs(o.y - 280) < 130;
const wave = () => 1 + Math.floor(g.time / 30);
function build() {
  if (!g || g.paused || g.name !== 'Builder' || g.scrap < 50 || !inBase(g.p) || g.towers.some(t => dist(t, g.p) < 35)) return;
  g.scrap -= 50; g.towers.push({ x: g.p.x, y: g.p.y, cd: 0 });
}
function spawn() {
  const w = wave(), side = Math.random() * 4 | 0, r = Math.random();
  const x = side < 2 ? Math.random() * 900 : side === 2 ? -20 : 920;
  const y = side > 1 ? Math.random() * 560 : side ? 580 : -20;
  // Mutations unlock as waves go up
  const type = w >= 4 && r < .12 ? 'tank' : w >= 3 && r < .27 ? 'spitter' : w >= 2 && r < .5 ? 'runner' : 'walker';
  const m = ZOMBIES[type];
  g.z.push({ x, y, ...m, type, cd: 1, hp: m.hp * (1 + w * .1) });
}
function shoot(from, to, dmg) {
  const a = Math.atan2(to.y - from.y, to.x - from.x);
  g.shots.push({ x: from.x, y: from.y, vx: Math.cos(a) * 550, vy: Math.sin(a) * 550, dmg, life: .8 });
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
  p.x = Math.max(14, Math.min(886, p.x + dx / len * p.speed * dt));
  p.y = Math.max(14, Math.min(546, p.y + dy / len * p.speed * dt));
  if (g.dash > 0) {
    g.dash -= dt;
    p.x = Math.max(14, Math.min(886, p.x + g.dx * 650 * dt));
    p.y = Math.max(14, Math.min(546, p.y + g.dy * 650 * dt));
  }
  const boost = g.raging > 0 ? 2 : 1; g.raging -= dt; p.cd -= dt * boost;
  if (g.name === 'Mutant') p.hp -= dt * (g.raging > 0 ? 0 : 1.5);
  if (p.cd <= 0) {
    if (g.name === 'Ranger') { shoot(p, mouse, p.dmg); p.cd = p.rate; }
    else if (g.name === 'Builder') { const z = nearest(p, p.range); if (z) { shoot(p, z, p.dmg); p.cd = p.rate; } }
    else if (g.name === 'Butcher') cut(p, 1);
    else if (nearest(p, p.range)) { g.z.forEach(z => { if (dist(p, z) < p.range) z.hp -= p.dmg * boost; }); p.cd = p.rate; g.swing = .1; }
  }
  if (g.name === 'Builder') {
    g.scrap += dt * 4;
    if (inBase(p)) g.xp += dt; // levels up by holding the base
    for (const t of g.towers) { t.cd -= dt; const z = nearest(t, 170); if (z && t.cd <= 0) { shoot(t, z, 12 + g.level * 3); t.cd = .6; } }
  }
  for (const s of g.shots) {
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    const hit = g.z.find(z => z.hp > 0 && dist(s, z) < z.size);
    if (hit) { hit.hp -= s.dmg; s.life = 0; }
  }
  for (const z of g.z) {
    const d = dist(z, p) || 1;
    // Spitters stop at a distance and lob acid where you are standing
    if (z.type === 'spitter' && d < 260) {
      if ((z.cd -= dt) <= 0) { g.spits.push({ sx: z.x, sy: z.y, x: p.x, y: p.y, t: 0 }); z.cd = 2.8; }
    } else if (d > z.size + 12) { z.x += (p.x - z.x) / d * z.speed * dt; z.y += (p.y - z.y) / d * z.speed * dt; }
    else if (g.safe <= 0) p.hp -= z.bite * dt;
  }
  for (const s of g.spits) if ((s.t += dt / .9) >= 1) g.pools.push({ x: s.x, y: s.y, life: 3 });
  g.spits = g.spits.filter(s => s.t < 1);
  for (const a of g.pools) { a.life -= dt; if (g.safe <= 0 && dist(a, p) < 38) p.hp -= 14 * dt; }
  g.pools = g.pools.filter(a => a.life > 0);
  for (const z of g.z) if (z.hp <= 0) {
    g.kills++; g.xp += 3; g.scrap += 6;
    if (g.name === 'Mutant') { p.hp = Math.min(p.max, p.hp + 3); if (g.raging <= 0 && ++g.rage >= 12) { g.rage = 0; g.raging = 6; } }
  }
  g.z = g.z.filter(z => z.hp > 0); g.shots = g.shots.filter(s => s.life > 0);
  if (p.hp <= 0) return end();
  if (g.xp >= g.level * 20) levelUp();
}
function levelUp() {
  g.xp -= g.level * 20; g.level++; g.paused = true;
  if (g.name === 'Butcher' && g.level === 3) {
    for (const [label, stages] of Object.entries(WEAPONS)) {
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
  g = null;
  try { await api('/api/runs', run); } catch (e) { $('choices').textContent = 'Run not saved: ' + e.message; }
  const b = document.createElement('button'); b.textContent = `You died after ${run.seconds}s. Back to menu`;
  b.onclick = menu; $('choices').append(b);
}
function circle(x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
function draw(dt) {
  const p = g.p; ctx.clearRect(0, 0, 900, 560);
  if (g.name === 'Builder') { ctx.strokeStyle = '#e6d35a'; ctx.strokeRect(320, 150, 260, 260); }
  g.towers.forEach(t => { ctx.fillStyle = '#b7a94a'; ctx.fillRect(t.x - 12, t.y - 12, 24, 24); });
  g.pools.forEach(a => circle(a.x, a.y, 38, '#c8e63c55'));
  for (const z of g.z) {
    circle(z.x, z.y, z.size, z.color);
    if (z.type === 'spitter') circle(z.x, z.y, 6, '#f4ff9a');
    if (z.type === 'tank') { ctx.strokeStyle = '#1b2a16'; ctx.lineWidth = 5; ctx.stroke(); ctx.lineWidth = 1; }
  }
  for (const s of g.spits) {
    ctx.strokeStyle = '#c8e63c'; ctx.beginPath(); ctx.arc(s.x, s.y, 38, 0, 7); ctx.stroke(); // landing warning
    circle(s.sx + (s.x - s.sx) * s.t, s.sy + (s.y - s.sy) * s.t - Math.sin(s.t * Math.PI) * 60, 7, '#c8e63c');
  }
  g.shots.forEach(s => circle(s.x, s.y, 4, '#fff'));
  if (g.name === 'Butcher') {
    const half = g.weapon.arc * Math.PI / 360, a = aim(p);
    ctx.fillStyle = (g.swing -= dt) > 0 ? '#ffffff66' : '#ffffff14';
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.arc(p.x, p.y, p.range, a - half, a + half); ctx.fill();
  } else if ((g.swing -= dt) > 0) circle(p.x, p.y, p.range, '#ffffff33');
  circle(p.x, p.y, 14, g.safe > 0 ? '#ffffff' : g.raging > 0 ? '#ff5ad0' : p.color);
  ctx.fillStyle = '#e8ecdf'; ctx.font = '16px sans-serif';
  ctx.fillText(`Health ${Math.ceil(p.hp)}/${p.max}   Level ${g.level}   Wave ${wave()}   Kills ${g.kills}   Dash ${g.dashCd > 0 ? g.dashCd.toFixed(1) + 's' : 'ready'}` +
    (g.name === 'Butcher' ? `   ${g.weapon.name}` : '') +
    (g.name === 'Builder' ? `   Scrap ${g.scrap | 0} (tower 50)` : '') + (g.name === 'Mutant' ? `   Rage ${g.rage}/12` : ''), 12, 24);
}
function loop(now) {
  if (!g) return;
  const dt = Math.min(.05, (now - g.last) / 1000); g.last = now;
  if (!g.paused) update(dt);
  if (g) { draw(dt); requestAnimationFrame(loop); }
}
