// Visual effects. Each effect has a type, a position and a remaining life.
function fx(type, x, y, life, extra) {
  if (g && g.fx.length < 500) g.fx.push({ type, x, y, life, max: life, ...extra });
}
function burst(x, y, color, n, speed, size = 3, life = .4) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 7, v = speed * (.3 + Math.random() * .7);
    fx('bit', x, y, life * (.6 + Math.random() * .6), { vx: Math.cos(a) * v, vy: Math.sin(a) * v, color, size: size * (.5 + Math.random()) });
  }
}
function deathFx(z) {
  fx('splat', z.x, z.y, 6, { size: z.size, spin: Math.random() * 7 });
  burst(z.x, z.y, '#8e1f24', 10, 170); burst(z.x, z.y, z.color, 5, 120, 4);
  if (z.type === 'tank') { g.shake = .25; burst(z.x, z.y, '#efe8d2', 8, 220); }
  if (g.name === 'Mutant' && g.path && g.weapon.cloud && g.gas.length < 40) g.gas.push({ x: z.x, y: z.y, life: 4 });
}
function slashFx(p) {
  const color = g.name === 'Mutant' ? '#e06aff' : ['#ffffff', '#ffe9a0', '#9ef06a'][g.path ? g.path.indexOf(g.weapon) : 0];
  fx('slash', p.x, p.y, .18, { a: aim(p), arc: g.weapon.arc * Math.PI / 180, r: p.range, color });
}
function updateFx(dt) {
  for (const e of g.fx) { e.life -= dt; if (e.vx !== undefined) { e.x += e.vx * dt; e.y += e.vy * dt; e.vx *= .9; e.vy *= .9; } }
  g.fx = g.fx.filter(e => e.life > 0);
  g.shake -= dt;
  // Plague clouds left by kills hurt zombies standing in them
  for (const c of g.gas) { c.life -= dt; for (const z of g.z) if (dist(c, z) < 45 + z.size) z.hp -= (10 + g.level * 3) * dt; }
  g.gas = g.gas.filter(c => c.life > 0);
}
// Drawn under the characters
function drawFloorFx() {
  for (const e of g.fx) if (e.type === 'splat') {
    ctx.globalAlpha = Math.min(1, e.life / 2) * .7;
    oval(e.x, e.y, e.size * 1.3, e.size * .8, '#5a1216', e.spin);
    for (let i = 0; i < 5; i++) circle(e.x + Math.cos(e.spin + i * 1.3) * e.size * 1.7, e.y + Math.sin(e.spin + i * 1.3) * e.size * 1.4, 2 + i % 3, '#5a1216');
    ctx.globalAlpha = 1;
  }
}
// Drawn over the characters
function drawTopFx() {
  for (const c of g.gas) {
    ctx.globalAlpha = Math.min(1, c.life) * .45;
    for (let i = 0; i < 6; i++) {
      const a = g.time * (i % 2 ? 1 : -1) + i;
      circle(c.x + Math.cos(a) * 22, c.y + Math.sin(a * 1.3) * 18, 18 + Math.sin(g.time * 3 + i) * 4, i % 2 ? '#9ef06a' : '#6aa83c');
    }
    ctx.globalAlpha = 1;
  }
  for (const e of g.fx) {
    const t = e.life / e.max; // 1 at the start, 0 at the end
    ctx.globalAlpha = Math.max(0, t);
    if (e.type === 'bit') circle(e.x, e.y, e.size * t + .5, e.color);
    if (e.type === 'ring') ring(e.x, e.y, e.r * (1.1 - t), e.color, 2 + 6 * t);
    if (e.type === 'flash') { circle(e.x, e.y, e.r * (1.4 - t), e.color); circle(e.x, e.y, e.r * .5 * t, '#fff'); }
    if (e.type === 'slash') {
      const from = e.a - e.arc / 2, to = from + e.arc * Math.min(1, (1 - t) * 1.8);
      for (const [r, w, color] of [[.95, 9, e.color], [.75, 5, e.color], [.98, 2, '#fff']]) {
        ctx.strokeStyle = color; ctx.lineWidth = w * t + 1; ctx.beginPath(); ctx.arc(e.x, e.y, e.r * r, from, to); ctx.stroke();
      }
      ctx.lineWidth = 1;
    }
    if (e.type === 'shell') { const k = 1 - t, x = e.x + (e.tx - e.x) * k, y = e.y + (e.ty - e.y) * k - Math.sin(k * Math.PI) * 70; ctx.globalAlpha = 1; circle(x, y, 6, '#222'); circle(x, y, 2.5, '#ffb347'); }
    ctx.globalAlpha = 1;
  }
}
