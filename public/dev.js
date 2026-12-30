// Testing panel. Open http://localhost:3000/?dev
if (new URLSearchParams(location.search).has('dev')) {
  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;top:36px;right:8px;z-index:20;background:#000c;padding:8px;width:200px';
  const add = (tag, props = {}) => { const el = Object.assign(document.createElement(tag), props); el.style.cssText = 'width:100%;margin:2px 0'; panel.append(el); return el; };
  const select = options => { const el = add('select'); options.forEach(([v, t]) => el.add(new Option(t, v))); return el; };
  const button = (text, run) => add('button', { textContent: text, onclick: e => { e.target.blur(); run(); } });

  const who = select(Object.keys(TYPES).map(n => [n, n]));
  const path = select([]);
  const level = select([[1, 'Level 1'], [3, 'Level 3'], [6, 'Level 6'], [10, 'Level 10']]);
  const fill = () => { path.length = 0; Object.keys(PATHS[who.value]).forEach(k => path.add(new Option(k.split(':')[0], k))); };
  who.onchange = fill; fill();
  // Paths only exist from level 3, so choosing one raises the level
  path.onchange = () => { if (level.value === '1') level.value = '3'; };
  level.value = '3';

  button('Start test', () => {
    if (!token) return alert('Log in first.');
    start(who.value);
    g.dev = true; g.god = true; g.level = Number(level.value); g.scrap = 999;
    const stages = PATHS[who.value][path.value];
    if (g.level >= 3) { g.path = stages; equip(stages[0]); }
    if (g.level >= 6) equip(stages[1]);
    if (g.level >= 10) equip(stages[2]);
    if (who.value === 'Builder') for (const x of [-60, 60]) g.towers.push({ x: g.base.x + x, y: g.base.y, cd: 0 });
  });
  button('Level up', () => { if (g && !g.paused) { g.dev = true; g.xp = g.level * 20; } });
  button('Next wave', () => { if (g) { g.dev = true; g.time += 30; } });
  button('God mode on/off', () => { if (g) { g.dev = true; g.god = !g.god; } });
  for (const type of Object.keys(ZOMBIES)) button('Spawn ' + type, () => {
    if (g) { g.dev = true; g.z.push({ x: g.p.x + 300, y: g.p.y, ...ZOMBIES[type], type, cd: 1 }); }
  });
  add('small', { textContent: 'Test runs are not saved.' });
  document.body.append(panel);
}
