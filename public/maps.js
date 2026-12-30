// Five maps, picked at random each game. Test one with ?map=ruin|hawaii|road|mall|subway
const TAU = Math.PI * 2;
// Positions are fractions of the screen measured from the centre, so they survive resizing
const at = o => ({ x: g.base.x + o.fx * W, y: g.base.y + o.fy * H });
const R = (fx, fy, w, h, kind, color) => ({ fx, fy, w, h, kind, color }); // solid block
const C = (fx, fy, r, kind) => ({ fx, fy, r, kind });                      // round object

const MAPS = {
  ruin: { name: 'Ruin', ground: '#34352c',
    solids: [R(-.3,-.25,150,34,'wall'), R(-.36,-.13,34,100,'wall'), R(.27,-.27,120,90,'rubble'), R(.31,.23,170,34,'wall'), R(-.27,.27,110,80,'rubble'), R(.02,-.36,190,30,'wall')],
    toxic: [C(-.17,-.06,55), C(.19,.07,62), C(-.03,.33,48), C(.4,-.05,45)],
    fire: [C(-.42,.14,26), C(.12,-.22,22), C(.42,.36,24)] },
  hawaii: { name: 'Hawaii', ground: '#3f6b35',
    solids: [C(-.3,-.24,95,'volcano'), C(.12,-.33,18,'palm'), C(-.14,.28,18,'palm'), C(.28,.2,18,'palm'), C(-.4,.2,18,'palm'), C(-.08,-.3,18,'palm')],
    jungle: [C(-.33,.24,110), C(.08,.33,85), C(.02,-.28,80)] },
  road: { name: 'The Road', ground: '#242a2c', night: true,
    solids: [R(-.28,-.14,110,54,'car','#8a3b32'), R(.22,-.16,110,54,'car','#3d5f7a'), R(-.14,.2,110,54,'car','#7b7b72'), R(.33,.14,54,110,'car','#8a7a32'), R(-.4,.13,150,62,'car','#4f6650'), R(.08,-.34,54,110,'car','#5c3f66')] },
  mall: { name: 'The Mall', ground: '#8f8a7e',
    solids: [R(-.33,-.3,210,80,'store','PHARMACY'), R(0,-.34,190,70,'store','TOYS'), R(.33,-.3,210,80,'store','FASHION'), R(-.3,.34,200,70,'store','FOOD'), R(.3,.34,200,70,'store','SPORTS'),
      C(-.25,-.08,14,'mannequin'), C(-.2,.14,14,'mannequin'), C(.18,-.13,14,'mannequin'), C(.26,.1,14,'mannequin'), C(.05,.24,14,'mannequin'), C(0,-.2,42,'fountain')],
    lifts: [C(-.44,0,34), C(.44,0,34)] },
  subway: { name: 'Subway', ground: '#3a3a40',
    solids: [-.3,-.15,.15,.3].flatMap(x => [C(x,-.13,20,'pillar'), C(x,.13,20,'pillar')]),
    tracks: [-.3, .3] }
};

let lastMap;
const begin = start;
start = name => {
  begin(name);
  const forced = new URLSearchParams(location.search).get('map');
  const keys = Object.keys(MAPS).filter(k => k !== lastMap);
  g.mapId = lastMap = MAPS[forced] ? forced : keys[Math.random() * keys.length | 0];
  g.map = MAPS[g.mapId];
  g.lava = []; g.erupt = 4; g.lift = 0;
};

// ---------- Rules ----------
const touching = (s, o, r) => {
  const c = at(s);
  return s.w ? Math.abs(o.x - c.x) < s.w / 2 + r && Math.abs(o.y - c.y) < s.h / 2 + r : dist(o, c) < s.r + r;
};
function pushOut(o, r) {
  for (const s of g.map.solids) {
    if (!touching(s, o, r)) continue;
    const c = at(s), dx = o.x - c.x, dy = o.y - c.y;
    if (s.w) {
      const px = s.w / 2 + r - Math.abs(dx), py = s.h / 2 + r - Math.abs(dy);
      if (px < py) o.x += Math.sign(dx || 1) * px; else o.y += Math.sign(dy || 1) * py;
    } else {
      const d = Math.hypot(dx, dy) || 1;
      o.x = c.x + dx / d * (s.r + r); o.y = c.y + dy / d * (s.r + r);
    }
  }
}
// How far along the train is: negative = warning, 0 to 1 = crossing, null = no train
const train = i => { const t = (g.time + i * 6) % 12; return t > 10 ? (t - 12) / 2 : g.time > 6 && t < 1.6 ? t / 1.6 : null; };
const onTrain = (o, i) => {
  const t = train(i);
  if (t === null || t < 0) return false;
  const head = (i ? 1 - t : t) * (W + 700) - 350 + (g.base.x - W / 2);
  return Math.abs(o.x - head) < 210 && Math.abs(o.y - at({ fx: 0, fy: g.map.tracks[i] }).y) < 38;
};

const baseUpdate = update;
update = dt => {
  if (!g.map) return baseUpdate(dt);
  const before = new Map(g.z.map(z => [z, { x: z.x, y: z.y }]));
  baseUpdate(dt);
  if (!g) return; // player died
  const m = g.map, p = g.p, open = g.safe <= 0; // dodging protects from hazards
  for (const z of g.z) {
    const was = before.get(z);
    if (!was) continue;
    if (m.jungle?.some(s => touching(s, z, 0)) || (m.name === 'Hawaii' && z.x > g.base.x + W * .3)) { z.x = was.x + (z.x - was.x) * .45; z.y = was.y + (z.y - was.y) * .45; }
    const wanted = Math.atan2(p.y - z.y, p.x - z.x), x = z.x, y = z.y;
    pushOut(z, z.size);
    // walk around a block instead of getting stuck on it
    if (x !== z.x || y !== z.y) { const s = z.turn ||= Math.random() < .5 ? 1 : -1; z.x += Math.cos(wanted + s * 1.57) * z.speed * dt; z.y += Math.sin(wanted + s * 1.57) * z.speed * dt; pushOut(z, z.size); }
    if (m.toxic?.some(s => touching(s, z, -8))) z.hp -= 25 * dt;
    if (m.fire?.some(s => touching(s, z, 0))) z.hp -= 20 * dt;
    if (m.tracks?.some((_, i) => onTrain(z, i))) z.hp = 0;
  }
  pushOut(p, 14);
  if (open && m.toxic?.some(s => touching(s, p, -8))) p.hp -= 16 * dt;
  if (open && m.fire?.some(s => touching(s, p, 0))) p.hp -= 14 * dt;
  if (open && m.tracks?.some((_, i) => onTrain(p, i))) { p.hp -= 40; g.safe = 1.5; g.shake = .3; }
  if (g.mapId === 'hawaii') {
    if ((g.erupt -= dt) <= 0) {
      g.erupt = 6;
      for (let i = 0; i < 4; i++) g.lava.push({ fx: -.3 + (Math.random() - .5) * .5, fy: -.24 + Math.random() * .5, r: 34, wait: 1.2, life: 4 });
    }
    for (const a of g.lava) {
      if ((a.wait -= dt) > 0) continue;
      a.life -= dt;
      if (open && touching(a, p, 0)) p.hp -= 18 * dt;
      for (const z of g.z) if (touching(a, z, 0)) z.hp -= 30 * dt;
    }
    g.lava = g.lava.filter(a => a.life > 0);
  }
  if (m.lifts && (g.lift -= dt) <= 0) {
    const i = m.lifts.findIndex(s => touching(s, p, -10));
    if (i >= 0) { const to = at(m.lifts[1 - i]); p.x = to.x; p.y = to.y; g.lift = 3; g.safe = 1; }
  }
};

// ---------- Drawing ----------
const disc = (x, y, r, color) => circle(x, y, r, color);
const rect = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
const label = (text, x, y, size, color = '#fff') => { ctx.fillStyle = color; ctx.font = `bold ${size}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText(text, x, y); ctx.textAlign = 'left'; };

const DRAW = {
  wall(x, y, s) { box(x - s.w / 2, y - s.h / 2, s.w, s.h, '#77736a'); for (let i = 20; i < Math.max(s.w, s.h); i += 34) line('#0007', 2, x - s.w / 2 + (s.w > s.h ? i : 4), y - s.h / 2 + (s.w > s.h ? 4 : i), x - s.w / 2 + (s.w > s.h ? i - 8 : s.w - 4), y - s.h / 2 + (s.w > s.h ? s.h - 4 : i - 8)); },
  rubble(x, y, s) { rect(x - s.w / 2, y - s.h / 2, s.w, s.h, '#4a463e'); for (let i = 0; i < 9; i++) box(x - s.w / 2 + (i % 3) * s.w / 3 + 4, y - s.h / 2 + (i / 3 | 0) * s.h / 3 + (i % 2) * 6, s.w / 3 - 8, s.h / 3 - 8, i % 2 ? '#807a6c' : '#8c5a45'); },
  car(x, y, s) {
    const wide = s.w > s.h, L = Math.max(s.w, s.h), T = Math.min(s.w, s.h);
    ctx.save(); ctx.translate(x, y); if (!wide) ctx.rotate(Math.PI / 2);
    for (const a of [-1, 1]) for (const b of [-1, 1]) rect(a * L * .3 - 10, b * T / 2 - 4, 20, 8, '#111');
    box(-L / 2, -T / 2 + 2, L, T - 4, s.color);
    rect(-L * .22, -T / 2 + 8, L * .46, T - 16, '#1c2830'); box(-L * .12, -T / 2 + 8, L * .24, T - 16, s.color);
    line('#cfe8ff99', 1.5, L * .16, -8, L * .22, 9);
    ctx.restore();
  },
  store(x, y, s) {
    box(x - s.w / 2, y - s.h / 2, s.w, s.h, '#5b4c5e');
    for (let i = 0; i < 4; i++) rect(x - s.w / 2 + 10 + i * (s.w - 20) / 4, y - 2, (s.w - 20) / 4 - 6, s.h / 2 - 6, '#9fd0dd88');
    label(s.color, x, y - s.h / 4 + 2, 17, '#ffe27a');
  },
  mannequin(x, y) { disc(x + 3, y + 4, 14, '#0005'); oval(x, y, 8, 14, '#e8d9c6'); disc(x, y, 7, '#f4e9da'); line('#e8d9c6', 4, x - 6, y - 8, x - 16, y - 18); line('#e8d9c6', 4, x + 6, y + 8, x + 17, y + 12); },
  fountain(x, y, s) { disc(x, y, s.r, '#c9c4b8'); disc(x, y, s.r - 8, '#4a93b5'); disc(x, y, 9, '#c9c4b8'); disc(x, y, 4 + Math.sin(g.time * 6) * 2, '#dff6ff'); },
  pillar(x, y, s) { disc(x + 4, y + 5, s.r, '#0006'); disc(x, y, s.r, '#8d8f96'); disc(x, y, s.r - 7, '#a9abb2'); },
  volcano(x, y, s) { [['#4a3529', 1], ['#5f4433', .75], ['#73533c', .5], ['#2a1a14', .3]].forEach(([c, k]) => disc(x, y, s.r * k, c)); disc(x, y, s.r * (.2 + Math.sin(g.time * 4) * .03), '#ff6a1f'); for (const a of [.4, 2.3, 4.4]) curve('#ff8c2a', 5, x, y, x + Math.cos(a + .5) * 40, y + Math.sin(a + .5) * 40, x + Math.cos(a) * s.r * .9, y + Math.sin(a) * s.r * .9); },
  palm(x, y) { disc(x + 8, y + 10, 30, '#0004'); for (let i = 0; i < 6; i++) oval(x + Math.cos(i * 1.05) * 22, y + Math.sin(i * 1.05) * 22, 24, 9, i % 2 ? '#2f8a3a' : '#48a84a', i * 1.05); disc(x, y, 9, '#7a5530'); disc(x - 4, y - 3, 4, '#4b3018'); }
};

const plainGround = drawGround;
drawGround = () => {
  const m = g?.map;
  if (!m) return plainGround(); // main menu
  const cx = g.base.x, cy = g.base.y;
  rect(-10, -10, W + 20, H + 20, m.ground);
  if (g.mapId === 'ruin') plainGround();
  if (g.mapId === 'hawaii') {
    const shore = cx + W * .3;
    rect(shore - 40, -10, 50, H + 20, '#d9c38a'); rect(shore, -10, W, H + 20, '#2479a8');
    for (let y = 20; y < H; y += 60) for (let x = shore + 30; x < W; x += 90) curve('#bfe9ff66', 2, x, y, x + 15, y - 8 + Math.sin(g.time * 3 + y) * 4, x + 30, y);
    for (const s of m.jungle) { const c = at(s); disc(c.x, c.y, s.r, '#28512a'); for (let i = 0; i < 14; i++) oval(c.x + Math.cos(i * 2.4) * s.r * (i / 15), c.y + Math.sin(i * 2.4) * s.r * (i / 15), 18, 7, '#3f8040', i); }
  }
  if (g.mapId === 'road') {
    rect(-10, cy - H * .25, W + 20, H * .5, '#3b3e42'); rect(cx - 110, -10, 220, H + 20, '#3b3e42');
    for (let x = 0; x < W; x += 80) if (Math.abs(x + 20 - cx) > 140) rect(x, cy - 3, 42, 6, '#d8b93c');
    for (let y = 0; y < H; y += 80) if (Math.abs(y + 20 - cy) > H * .27) rect(cx - 3, y, 6, 42, '#d8d8d0');
  }
  if (g.mapId === 'mall') for (let x = 0; x < W; x += 70) for (let y = 0; y < H; y += 70) if ((x + y) / 70 % 2) rect(x, y, 70, 70, '#a39d90');
  if (m.tracks) for (const fy of m.tracks) {
    const y = cy + fy * H;
    rect(-10, y - 45, W + 20, 90, '#1d1d21');
    for (let x = 0; x < W; x += 34) rect(x, y - 36, 12, 72, '#5a432f');
    for (const d of [-22, 22]) rect(-10, y + d - 3, W + 20, 6, '#b9bcc4');
    for (const d of [-52, 46]) rect(-10, y + d, W + 20, 6, '#e6c62f');
  }
  for (const s of m.toxic || []) { const c = at(s); disc(c.x, c.y, s.r + 7, '#20261a'); disc(c.x, c.y, s.r, '#5f9e1c'); disc(c.x, c.y, s.r * .7, '#9be22a'); for (let i = 0; i < 4; i++) disc(c.x + Math.cos(i * 1.9) * s.r * .45, c.y + Math.sin(i * 2.7) * s.r * .45, 3 + (g.time * 5 + i * 2) % 5, '#e6ff8acc'); }
  for (const s of m.fire || []) { const c = at(s); disc(c.x, c.y, s.r + 5, '#1c1410'); for (let i = 0; i < 5; i++) { const x = c.x + (i - 2) * s.r / 3; poly(i % 2 ? '#ffcf3a' : '#ff6a1f', [x - 7, c.y + 8], [x, c.y - 14 - Math.sin(g.time * 9 + i * 2) * 8], [x + 7, c.y + 8]); } }
  for (const a of g.lava) { const c = at(a); if (a.wait > 0) { ctx.strokeStyle = '#ffb02a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(c.x, c.y, a.r, 0, TAU); ctx.stroke(); ctx.lineWidth = 1; } else { disc(c.x, c.y, a.r, '#c9360fdd'); disc(c.x, c.y, a.r * .6, '#ffa024'); } }
  for (const s of m.lifts || []) { const c = at(s); box(c.x - 34, c.y - 34, 68, 68, g.lift > 0 ? '#6b6f76' : '#c5cbd3'); line('#333', 2, c.x, c.y - 30, c.x, c.y + 30); label('LIFT', c.x, c.y - 40, 13, '#222'); }
  for (const s of m.solids) { const c = at(s); DRAW[s.kind](c.x, c.y, s); }
};

const paint = draw;
draw = dt => {
  paint(dt);
  if (!g?.map) return;
  g.map.tracks?.forEach((fy, i) => {
    const t = train(i), y = g.base.y + fy * H;
    if (t === null) return;
    if (t < 0) { if (g.time * 6 % 2 < 1) label('! TRAIN !', g.base.x, y + 8, 28, '#ff4a3c'); return; }
    const head = (i ? 1 - t : t) * (W + 700) - 350 + (g.base.x - W / 2);
    for (const k of [-1, 0, 1]) { box(head + k * 140 - 66, y - 36, 132, 72, '#b9c1c9'); rect(head + k * 140 - 66, y - 6, 132, 12, '#c0392b'); for (let w = 0; w < 4; w++) rect(head + k * 140 - 55 + w * 30, y - 27, 18, 14, '#263642'); }
  });
  if (g.map.night) {
    const dark = ctx.createRadialGradient(g.p.x, g.p.y, 90, g.p.x, g.p.y, 420);
    dark.addColorStop(0, '#02061800'); dark.addColorStop(1, '#020618e6');
    ctx.fillStyle = dark; ctx.fillRect(0, 34, W, H - 34);
  }
  label(g.map.name, W / 2, H - 16, 18, '#e8ecdf');
};