// Character and effect drawings. Everything faces right, then is rotated.
const oval = (x, y, rx, ry, color, rot = 0) => { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, 7); ctx.fill(); ctx.strokeStyle = '#0007'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.lineWidth = 1; };
const line = (color, w, x1, y1, x2, y2) => curve(color, w, x1, y1, (x1 + x2) / 2, (y1 + y2) / 2, x2, y2);

// Each wound takes the zombie radius
const WOUNDS = {
  skull: r => { poly('#6e171c', [r*.05,-r*.15], [r*.25,-r*.55], [-r*.15,-r*.62], [-r*.45,-r*.35], [-r*.2,-r*.05]); oval(-r*.12,-r*.34, r*.2, r*.17, '#d4636a'); line('#8e2a35', 1.5, -r*.28,-r*.4, r*.04,-r*.28); line('#efe8d2', 2, r*.08,-r*.52, r*.2,-r*.2); },
  brain: r => { oval(-r*.2, r*.05, r*.38, r*.33, '#6e171c'); for (const [x,y] of [[-.3,-.05],[-.1,-.05],[-.3,.16],[-.08,.16]]) oval(x*r, y*r, r*.13, r*.12, '#e58b93'); },
  jaw: r => { oval(r*.45, 0, r*.18, r*.34, '#5a0f14'); for (let i = -2; i <= 2; i++) box(r*.5, i*r*.11 - 1, r*.14, 2, '#efe8d2'); },
  ribs: r => { oval(-r*.35, r*.55, r*.35, r*.28, '#6e171c'); for (let i = 0; i < 3; i++) curve('#efe8d2', 2, -r*.6+i*r*.2, r*.38, -r*.5+i*r*.2, r*.6, -r*.6+i*r*.2, r*.76); },
  shoulder: r => { oval(-r*.1,-r*.82, r*.3, r*.22, '#8e1f24'); for (let i = 0; i < 4; i++) circle(-r*.3+i*r*.13, -r*.98, r*.06, '#8fbf5a'); line('#efe8d2', 2, -r*.2,-r*.85, r*.05,-r*.78); },
  stitches: r => { line('#2a1a1a', 1.5, -r*.55, r*.1, r*.1, r*.5); for (let i = 0; i < 4; i++) line('#2a1a1a', 1.5, -r*.45+i*r*.16, r*.3+i*r*.09, -r*.55+i*r*.16, r*.05+i*r*.1); },
  blood: r => { for (const [x,y,s] of [[.1,.3,.14],[-.4,-.2,.1],[.3,-.45,.08],[-.6,.35,.07]]) circle(x*r, y*r, s*r, '#8e1f24cc'); }
};
const SHIRTS = ['#4d5b73', '#6b4a4a', '#5d5a48', '#3f5f5a', '#6a5670'];

function drawZombie(z) {
  const p = g.p, r = z.size, names = Object.keys(WOUNDS);
  if (!z.look) z.look = { wounds: names.sort(() => Math.random() - .5).slice(0, 3), shirt: SHIRTS[Math.random() * SHIRTS.length | 0], lost: Math.random() < .18 ? (Math.random() < .5 ? -1 : 1) : 0, phase: Math.random() * 7 };
  const L = z.look, step = Math.sin(g.time * (z.type === 'runner' ? 14 : 6) + L.phase);
  oval(z.x + 3, z.y + 5, r, r * .9, '#0005');
  ctx.save(); ctx.translate(z.x, z.y); ctx.rotate(Number.isFinite(z.facing) ? z.facing : Math.atan2(p.y - z.y, p.x - z.x));
  for (const s of [-1, 1]) oval(s * step * r * .45, s * r * .45, r * .36, r * .22, '#2c2a26'); // feet
  for (const s of [-1, 1]) {
    if (s === L.lost) { oval(0, s * r * .9, r * .2, r * .2, '#8e1f24'); circle(r * .06, s * r, r * .08, '#efe8d2'); continue; }
    const hy = s * r * .6 + step * s * 2;
    curve(z.color, r * .32, 0, s * r * .8, r * .8, s * r, r * 1.4, hy);
    for (const f of [-1, 0, 1]) line('#c9d3a8', 2, r * 1.4, hy, r * 1.72, hy + f * r * .16); // claws
  }
  oval(-r * .2, 0, r * .68, r * (z.type === 'runner' ? .82 : 1), z.type === 'spitter' ? '#70803a' : L.shirt); // torso
  line('#0006', 2, -r * .55, -r * .5, -r * .2, -r * .7); line('#0006', 2, -r * .6, r * .2, -r * .3, r * .45); // tears
  if (z.type === 'tank') for (const s of [-1, 1]) { oval(-r * .15, s * r * .8, r * .42, r * .34, z.color); for (const i of [0, 1]) poly('#e8dfc4', [-r*.4+i*r*.3, s*r*.95], [-r*.35+i*r*.3, s*r*1.4], [-r*.2+i*r*.3, s*r*1]); }
  if (z.type === 'rock') {
    for (const [x,y,sz] of [[-.55,-.55,.38],[-.1,-.72,.42],[.35,-.48,.35],[-.5,.18,.4],[.05,.3,.46],[.5,.12,.32]]) {
      poly('#777c78', [[(x-.22)*r,(y-.2)*r],[x*r,(y-.48)*r],[(x+.27)*r,(y-.12)*r],[(x+.18)*r,(y+.25)*r],[(x-.2)*r,(y+.18)*r]]);
      oval(x*r,y*r,r*sz*.45,r*sz*.35,'#a5a69a');
    }
  }
  if (z.type === 'nest') {
    oval(-r*.25, r*.1, r*.75, r*.8, '#784334');
    for (const [x,y] of [[-.55,-.45],[-.1,-.68],[.35,-.48],[-.45,.48],[.28,.5]]) {
      oval(x*r,y*r,r*.22,r*.28,'#d6b46b'); oval(x*r,y*r,r*.11,r*.17,'#76512f');
    }
  }
  if (z.type === 'shellback') {
    oval(-r*.48, 0, r*.72, r*1.02, '#283d2d');
    oval(-r*.5, 0, r*.59, r*.87, '#78945a');
    for (const y of [-.55,-.18,.2,.55]) line('#31472d',2,-r*.95,y*r,-r*.12,y*r);
    for (const x of [-.75,-.4,-.05]) line('#31472d',2,x*r,-r*.65,x*r,r*.65);
  }
  if (z.type === 'cyborg') {
    oval(-r*.4, r*.58, r*.34, r*.28, '#3c464b');
    box(-r*.72, r*.42, r*.62, r*.28, '#a5b2b8');
    circle(-r*.35, r*.56, r*.09, '#ff5267');
    line('#d7e0e3',2,-r*.65,r*.25,-r*.2,r*.25);
  }
  if (z.type === 'dog') {
    oval(-r*.25, r*.12, r*.72, r*.54, '#754638');
    poly('#56352e',[-r*.25,-r*.4],[-r*.7,-r*1.15],[-r*.02,-r*.72]);
    poly('#56352e',[r*.22,-r*.42],[r*.62,-r*1.05],[r*.48,-r*.25]);
    oval(r*.5,r*.12,r*.38,r*.25,'#b9785b');
    line('#efe8d2',2,r*.6,r*.18,r*.85,r*.3);
  }
  if (z.type === 'rat' || z.type === 'hatchling') {
    curve('#b8a6a0',2,-r*.55,r*.25,-r*1.15,r*.8,-r*1.45,r*.25);
    oval(-r*.15,r*.15,r*.75,r*.48,z.type === 'rat' ? '#68636a' : '#a66d4c');
    circle(r*.25,-r*.25,r*.15,'#d68c92'); circle(r*.58,-r*.05,r*.07,'#ff5b68');
  }
  if (z.type === 'bird') {
    oval(-r*.1,0,r*.7,r*.42,'#292a33');
    const flap = Math.sin(g.time*17+(z.orbit||0))*r*.5;
    curve('#88808b',3,-r*.1,0,-r*.7,-r*.7-flap,-r*1.1,-r*.35);
    curve('#88808b',3,-r*.1,0,-r*.65,r*.65+flap,-r*1.05,r*.35);
    poly('#d0a04c',[r*.35,-r*.08],[r*.95,0],[r*.35,r*.12]);
  }
  if (z.type === 'spitter') for (const [x, y, s] of [[-.55,-.45,.3],[-.65,.3,.36],[.05,.7,.22]]) { oval(x*r, y*r, r*s*(1+step*.08), r*s, '#c8e63c'); circle(x*r-2, y*r-2, r*s*.3, '#f4ff9a'); }
  oval(r * .12, 0, r * .66, r * .64, z.color); // head
  for (const s of [-1, 1]) { circle(r * .5, s * r * .24, r * .15, '#141710'); circle(r * .55, s * r * .24, r * .06, z.type === 'runner' || z.type === 'cyborg' ? '#ff4a3c' : '#ffe27a'); }
  L.wounds.forEach(w => WOUNDS[w](r));
  if (z.type === 'cyborg') { oval(r*.12,-r*.42,r*.38,r*.16,'#303a40'); circle(r*.4,-r*.42,r*.1,'#ff304f'); }
  if (z.type === 'rock') { poly('#c2c2b4',[-r*.3,-r*.85],[r*.05,-r*1.25],[r*.28,-r*.78]); }
  if (z.type === 'bird') { oval(r*.3,-r*.12,r*.12,r*.1,'#ffdc66'); }
  if (z.type === 'spitter') { oval(r * .7, 0, r * .16, r * .22, '#d8f04a'); circle(r * .95, step * 2, r * .08, '#c8e63c'); }
  ctx.restore();
}

function drawSurvivor(p) {
  oval(p.x + 3, p.y + 6, 16, 14, '#0006');
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(aim(p));
  const step = keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD ? Math.sin(g.time * 12) * 7 : 0;
  for (const s of [-1, 1]) oval(s * step, s * 7, 7, 4.5, '#2a2320'); // boots
  const body = g.safe > 0 ? '#ffffff' : g.raging > 0 ? '#ff5ad0' : p.color;
  if (g.name === 'Ranger') { oval(-12, 0, 7, 11, '#4b5d3a'); box(-16, -4, 6, 8, '#34422a'); }
  oval(-2, 0, 11, 16, body);
  if (g.name === 'Butcher') { poly('#e9e2d0', [-4,-10], [9,-8], [9,8], [-4,10]); for (const [x,y,s] of [[5,-4,3],[2,5,2],[7,3,1.5]]) circle(x, y, s, '#9c1f24'); }
  if (g.name === 'Builder') { for (const y of [-12, 9]) box(-7, y, 14, 3, '#ff8a2a'); box(-10, -6, 5, 12, '#6b4a2a'); }
  if (g.name === 'Mutant') { for (const y of [-10, -3, 5]) poly('#efe8d2', [-9, y], [-22, y + 2], [-9, y + 6]); oval(2, 13, 8, 7, '#c25ad8'); curve('#7a2a9a', 2, -8, 6, 0, 2, 6, 11); }
  oval(2, 0, 9, 9, g.name === 'Mutant' ? '#cbb0dc' : '#e8b48c'); // head
  if (g.name === 'Butcher') { oval(0, 0, 7, 8, '#7a2f22'); line('#e9e2d0', 2, 3, -7, 3, 7); }
  if (g.name === 'Ranger') { oval(1, 0, 8, 8.5, '#2f5d6e'); oval(9, 0, 4, 6, '#244652'); }
  if (g.name === 'Builder') { oval(2, 0, 10, 10, '#ffd21f'); line('#fff3a8', 3, -6, 0, 10, 0); circle(11, 0, 2.5, '#fff'); }
  if (g.name === 'Mutant') { circle(7, -3, 2.5, '#ff2a6a'); circle(7, 3, 1.5, '#222'); oval(-3, -4, 4, 3, '#d4636a'); }
  ctx.restore();
}

// Cracks and old blood, fixed to the floor so movement is visible
function drawGround() {
  for (let x = 90; x < W; x += 230) for (let y = 80; y < H; y += 190) {
    const k = (x * 7 + y * 13) % 97;
    if (k % 3) line('#0004', 2, x + k, y, x + k + 26, y + k % 29 - 14);
    else { oval(x + k, y + k % 40, 16 + k % 9, 9, '#4a1c1c55', k); circle(x + k + 24, y + k % 40 + 8, 3, '#4a1c1c77'); }
    for (const i of [0, 1, 2]) line('#56704a77', 1.5, x - 40 + i * 4, y + 60, x - 44 + i * 7, y + 50);
  }
}
function drawEffects() {
  for (const a of g.pools) {
    oval(a.x, a.y, 40, 32, '#9ab82a66'); oval(a.x - 8, a.y + 4, 22, 17, '#c8e63c77');
    for (let i = 0; i < 4; i++) circle(a.x + Math.cos(i * 2.1) * 20, a.y + Math.sin(i * 3.3) * 14, 2 + Math.sin(g.time * 6 + i) * 1.5 + 1.5, '#f4ff9aaa');
  }
  for (const s of g.shots) { line('#ffb34788', 4, s.x - s.vx * .025, s.y - s.vy * .025, s.x, s.y); circle(s.x, s.y, 3, '#fff6c8'); }
}
