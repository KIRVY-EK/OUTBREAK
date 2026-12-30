// Main menu: live background scene, theme music and "back to login"

// ---------- Background: uses the game's own drawings ----------
const bg = $('bg'), bgx = bg.getContext('2d');
const horde = Array.from({ length: 16 }, (_, i) => ({ side: i % 2 ? 1 : -1, off: Math.random(), y: (i + Math.random()) / 16, type: Object.keys(ZOMBIES)[i % 4] }))
  .sort((a, b) => a.y - b.y)
  .map(h => ({ ...h, z: { ...ZOMBIES[h.type], type: h.type } }));

function drawScene(time) {
  const c = $('c'), s = Math.max(1, Math.min(2, W / 700)), w = W / s, h = H / s;
  const mid = { x: w / 2, y: h * .82 };
  const oldMouse = mouse;
  ctx.clearRect(0, 0, W, H);
  ctx.save(); ctx.scale(s, s);
  drawGround();
  // zombies closing in from both sides
  g = { time, p: mid, safe: 0, raging: 0, z: [] };
  for (const q of horde) {
    const t = (q.off + time * .012) % 1; // 0 = screen edge, 1 = near the survivors
    q.z.x = mid.x + q.side * (w / 2 + 30 - t * (w / 2 - 130));
    q.z.y = q.y * h;
    drawZombie(q.z);
  }
  // the four survivors, two facing each side
  Object.keys(TYPES).forEach((name, i) => {
    const side = i < 2 ? -1 : 1;
    const p = { ...TYPES[name], x: mid.x + (i - 1.5) * 45, y: mid.y + (i % 3 ? -10 : 8), cd: 0 };
    Object.assign(g, { name, p, weapon: BASE[name], swing: 0 });
    mouse = { x: p.x + side * 100, y: p.y - 30 };
    drawSurvivor(p);
    drawWeapon(p);
  });
  ctx.restore();
  g = null; mouse = oldMouse;
  bg.width = W; bg.height = H;
  bgx.drawImage(c, 0, 0);
}

function menuLoop(now) {
  if ($('play').hidden && !g) drawScene(now / 1000);
  requestAnimationFrame(menuLoop);
}
requestAnimationFrame(menuLoop);

// ---------- Theme music: original sad piano and violin, made in the browser ----------
let audio, master, step = 0, nextTime = 0, muted = false;
const hz = n => 440 * 2 ** ((n - 69) / 12);
// D minor, Bb, G minor, A
const CHORDS = [[50, 57, 62, 65], [46, 53, 58, 62], [43, 50, 55, 58], [45, 52, 57, 61]];
const VIOLIN = [[74, 77], [77, 74], [70, 74], [73, 69]];

function note(n, t, length, type, volume, attack, vibrato) {
  const o = audio.createOscillator(), v = audio.createGain(), f = audio.createBiquadFilter();
  o.type = type; o.frequency.value = hz(n);
  f.type = 'lowpass'; f.frequency.value = vibrato ? 2200 : 1600;
  v.gain.setValueAtTime(0, t);
  v.gain.linearRampToValueAtTime(volume, t + attack);
  if (vibrato) v.gain.setValueAtTime(volume, t + length * .7);
  v.gain.exponentialRampToValueAtTime(.001, t + length);
  if (vibrato) {
    const l = audio.createOscillator(), d = audio.createGain();
    l.frequency.value = 5.5; d.gain.value = hz(n) * .008;
    l.connect(d); d.connect(o.frequency); l.start(t + .4); l.stop(t + length);
  }
  o.connect(f); f.connect(v); v.connect(master);
  o.start(t); o.stop(t + length);
}

function schedule() {
  const playing = $('play').hidden;
  master.gain.setTargetAtTime(playing && !muted ? 1 : 0, audio.currentTime, .3);
  if (!playing) { nextTime = 0; return; }
  if (!nextTime || nextTime < audio.currentTime) nextTime = audio.currentTime + .1;
  while (nextTime < audio.currentTime + .3) {
    const bar = Math.floor(step / 8) % 4, beat = step % 8, chord = CHORDS[bar];
    note(chord[[0, 1, 2, 3, 2, 1, 2, 1][beat]] + 12, nextTime, 1.8, 'triangle', .14, .01);
    if (beat === 0) note(chord[0] - 12, nextTime, 3.6, 'sine', .18, .02);
    if (beat % 4 === 0) note(VIOLIN[bar][beat / 4], nextTime, 2, 'sawtooth', .045, .5, true);
    nextTime += .48; step++;
  }
}

// Browsers only allow sound after the first click or key press
function startTheme() {
  if (!audio) {
    audio = new AudioContext(); master = audio.createGain(); master.connect(audio.destination);
    setInterval(schedule, 100);
  }
  audio.resume();
}
addEventListener('pointerdown', startTheme);
addEventListener('keydown', startTheme);
$('mute').onclick = () => { muted = !muted; $('mute').textContent = muted ? 'Music: off' : 'Music: on'; };

// ---------- Back to the login page ----------
$('logout').onclick = () => {
  token = null;
  $('menu').hidden = true; $('auth').hidden = false;
  $('name').value = $('pass').value = $('msg').textContent = '';
};