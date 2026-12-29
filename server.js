const express = require('express');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('game.db');
db.exec(`CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT UNIQUE, salt TEXT, hash TEXT);
CREATE TABLE IF NOT EXISTS runs(id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id), survivor TEXT, seconds INTEGER, kills INTEGER, wave INTEGER, played TEXT DEFAULT CURRENT_TIMESTAMP);`);
const app = express();
app.use(express.json());
app.use(express.static('public'));
const sessions = new Map();
const hash = (p, s) => crypto.scryptSync(p, s, 32).toString('hex');
const login = (id, name) => { const token = crypto.randomUUID(); sessions.set(token, id); return { token, name }; };
function creds(req, res) {
  const { name, password } = req.body || {};
  if (typeof name !== 'string' || typeof password !== 'string' || !/^\w{3,16}$/.test(name) || password.length < 6) {
    res.status(400).json({ error: 'Name: 3-16 letters or numbers. Password: 6 or more characters.' }); return null;
  }
  return { name, password };
}
app.post('/api/register', (req, res) => {
  const c = creds(req, res); if (!c) return;
  const salt = crypto.randomBytes(16).toString('hex');
  try {
    const r = db.prepare('INSERT INTO users(name,salt,hash) VALUES(?,?,?)').run(c.name, salt, hash(c.password, salt));
    res.json(login(Number(r.lastInsertRowid), c.name));
  } catch { res.status(409).json({ error: 'That name is taken.' }); }
});
app.post('/api/login', (req, res) => {
  const c = creds(req, res); if (!c) return;
  const u = db.prepare('SELECT * FROM users WHERE name=?').get(c.name);
  if (!u || hash(c.password, u.salt) !== u.hash) return res.status(401).json({ error: 'Wrong name or password.' });
  res.json(login(u.id, u.name));
});
app.post('/api/runs', (req, res) => {
  const id = sessions.get(req.get('x-token'));
  if (!id) return res.status(401).json({ error: 'Log in again.' });
  const { survivor, seconds, kills, wave } = req.body;
  if (!['Butcher','Ranger','Builder','Mutant'].includes(survivor) || ![seconds,kills,wave].every(n => Number.isInteger(n) && n >= 0))
    return res.status(400).json({ error: 'Invalid run.' });
  db.prepare('INSERT INTO runs(user_id,survivor,seconds,kills,wave) VALUES(?,?,?,?,?)').run(id, survivor, seconds, kills, wave);
  res.json({ ok: true });
});
app.get('/api/leaderboard', (req, res) => res.json(db.prepare(
  'SELECT name,survivor,seconds,kills,wave FROM runs JOIN users ON users.id=user_id ORDER BY seconds DESC, kills DESC LIMIT 10').all()));
app.listen(3000, () => console.log('http://localhost:3000'));
