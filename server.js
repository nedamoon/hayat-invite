const express = require('express'), crypto = require('crypto'), fs = require('fs'), path = require('path'), sharp = require('sharp');
const { DatabaseSync } = require('node:sqlite');
const { render, esc } = require('./invite');
const DEFAULTS = require('./defaults');

const PORT = +process.env.PORT || 3000;
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
const PROD = process.env.NODE_ENV === 'production';
const CC = process.env.DEFAULT_COUNTRY_CODE || '98';
for (const d of ['uploads', 'backups']) fs.mkdirSync(path.join(DATA, d), { recursive: true });

// ---------- database ----------
const db = new DatabaseSync(path.join(DATA, 'hayat.db'));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA synchronous=NORMAL;
CREATE TABLE IF NOT EXISTS admins(id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(sid TEXT PRIMARY KEY, admin_id INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY, name TEXT NOT NULL, date_text TEXT DEFAULT '', time_text TEXT DEFAULT '', location TEXT DEFAULT '',
  music_url TEXT DEFAULT '', cover_url TEXT DEFAULT '', logo_url TEXT DEFAULT '', theme TEXT DEFAULT '{}', content TEXT DEFAULT '{}',
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS guests(id INTEGER PRIMARY KEY, event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name TEXT NOT NULL, title TEXT DEFAULT '', phone TEXT DEFAULT '', token TEXT UNIQUE NOT NULL,
  rsvp TEXT NOT NULL DEFAULT 'pending', rsvp_at INTEGER, opened_at INTEGER, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS g_event ON guests(event_id, rsvp); CREATE INDEX IF NOT EXISTS g_name ON guests(event_id, name);`);
try { db.exec("ALTER TABLE events ADD COLUMN code TEXT DEFAULT ''"); } catch (e) {}
const tx = fn => { db.exec('BEGIN'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
const now = () => Date.now();
const token = () => crypto.randomBytes(16).toString('base64url'); // 128-bit, unguessable

const TS = process.env.TOKEN_SECRET || '';
if (!TS) console.log('NOTE: TOKEN_SECRET not set - invitation links are random and cannot be recreated if the database is lost.');
const norm = x => String(x).toLowerCase().replace(/\s+/g, ' ').trim();
function guestToken(code, name, ph) { // deterministic: same secret + event code + name + phone => same link
  if (!TS || !code) return token();
  const chk = db.prepare('SELECT 1 FROM guests WHERE token=?');
  for (let n = 0; n < 50; n++) { const t = crypto.createHmac('sha256', TS).update([code, norm(name), ph, n].join('|')).digest('base64url').slice(0, 22); if (!chk.get(t)) return t; }
  return token();
}
// ---------- auth ----------
const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 64).toString('hex');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
function setAdmin(u, pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  db.prepare('INSERT INTO admins(username,salt,hash) VALUES(?,?,?) ON CONFLICT(username) DO UPDATE SET salt=excluded.salt,hash=excluded.hash').run(u, salt, hashPw(pw, salt));
}
if (!db.prepare('SELECT 1 FROM admins').get()) {
  const u = process.env.ADMIN_USER || 'admin', pw = process.env.ADMIN_PASSWORD || crypto.randomBytes(9).toString('base64url');
  setAdmin(u, pw);
  console.log(`\n=== Admin account created ===\n user: ${u}\n pass: ${process.env.ADMIN_PASSWORD ? '(from ADMIN_PASSWORD)' : pw}\n=============================\n`);
}
const cookie = req => Object.fromEntries((req.headers.cookie || '').split(';').map(c => c.trim().split('=')).filter(c => c[0]));
function auth(req, res, next) {
  const sid = cookie(req).hsid;
  const s = sid && db.prepare('SELECT * FROM sessions WHERE sid=? AND expires>?').get(sha(sid), now());
  if (!s) return res.status(401).json({ error: 'auth' });
  req.admin = s.admin_id; next();
}
const tries = new Map();
function limit(map, key, max, ms) {
  const t = map.get(key) || { n: 0, r: now() + ms };
  if (t.r < now()) { t.n = 0; t.r = now() + ms; }
  t.n++; map.set(key, t); return t.n <= max;
}
setInterval(() => { for (const [k, v] of tries) if (v.r < now()) tries.delete(k); db.prepare('DELETE FROM sessions WHERE expires<?').run(now()); }, 600000).unref();

// ---------- helpers ----------
const clean = (s, n) => String(s ?? '').trim().slice(0, n);
const fa = s => String(s).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
function phone(p) {
  let s = fa(clean(p, 30)).replace(/[^\d+]/g, ''); if (!s) return '';
  if (s.startsWith('+')) return s.slice(1); if (s.startsWith('00')) return s.slice(2);
  if (s.startsWith('0')) return CC + s.slice(1); if (s.length <= 10) return CC + s; return s;
}
const ev = r => r && ({ ...r, theme: JSON.parse(r.theme || '{}'), content: { ...DEFAULTS, ...JSON.parse(r.content || '{}') } });
const baseUrl = req => (process.env.BASE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
const evBody = b => [clean(b.name, 120) || 'Untitled event', clean(b.code, 60).replace(/[^\w-]/g, '') || 'ev-' + crypto.randomBytes(3).toString('hex'), clean(b.date_text, 200), clean(b.time_text, 200), clean(b.location, 500), clean(b.music_url, 300), clean(b.cover_url, 300), clean(b.logo_url, 300),
  JSON.stringify(b.theme && typeof b.theme === 'object' ? { accent: clean(b.theme.accent, 9), bg: clean(b.theme.bg, 9) } : {}),
  JSON.stringify(Object.fromEntries(Object.keys(DEFAULTS).filter(k => b.content && typeof b.content[k] === 'string').map(k => [k, b.content[k].slice(0, 6000)])))];

// ---------- app ----------
const app = express();
app.set('trust proxy', 1); app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' });
  if (req.secure) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});
app.use(express.json({ limit: '6mb' }));
app.get('/health', (q, r) => r.json({ ok: true }));
app.use('/assets', express.static(path.join(__dirname, 'public/assets'), { maxAge: '7d' }));
app.use('/uploads', express.static(path.join(DATA, 'uploads'), { maxAge: '7d', index: false }));
app.get('/admin', (q, r) => r.sendFile(path.join(__dirname, 'public/admin.html')));
app.get('/', (q, r) => r.redirect('/admin'));

app.post('/api/login', (req, res) => {
  if (!limit(tries, req.ip, 10, 900000)) return res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' });
  const a = db.prepare('SELECT * FROM admins WHERE username=?').get(clean(req.body.username, 80));
  const ok = a && crypto.timingSafeEqual(Buffer.from(hashPw(String(req.body.password || ''), a.salt)), Buffer.from(a.hash));
  if (!ok) return res.status(401).json({ error: 'Wrong username or password.' });
  const sid = crypto.randomBytes(32).toString('base64url');
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(sha(sid), a.id, now() + 7 * 864e5);
  res.set('Set-Cookie', `hsid=${sid}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800${req.secure || PROD ? '; Secure' : ''}`);
  res.json({ ok: true });
});
app.post('/api/logout', auth, (req, res) => { db.prepare('DELETE FROM sessions WHERE sid=?').run(sha(cookie(req).hsid)); res.set('Set-Cookie', 'hsid=; Max-Age=0; Path=/'); res.json({ ok: true }); });
app.get('/api/me', auth, (req, res) => res.json({ base: baseUrl(req), defaults: DEFAULTS }));
app.post('/api/password', auth, (req, res) => {
  const a = db.prepare('SELECT * FROM admins WHERE id=?').get(req.admin), p = String(req.body.new || '');
  if (hashPw(String(req.body.old || ''), a.salt) !== a.hash) return res.status(403).json({ error: 'Current password is wrong.' });
  if (p.length < 10) return res.status(400).json({ error: 'Use at least 10 characters.' });
  setAdmin(a.username, p); db.prepare('DELETE FROM sessions WHERE admin_id=? AND sid<>?').run(a.id, sha(cookie(req).hsid)); res.json({ ok: true });
});

// events
app.get('/api/events', auth, (q, r) => r.json(db.prepare('SELECT * FROM events ORDER BY id DESC').all().map(ev)));
app.post('/api/events', auth, (req, res) => {
  const t = now(), x = db.prepare('INSERT INTO events(name,code,date_text,time_text,location,music_url,cover_url,logo_url,theme,content,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(...evBody(req.body), t, t);
  res.json(ev(db.prepare('SELECT * FROM events WHERE id=?').get(x.lastInsertRowid)));
});
app.put('/api/events/:id', auth, (req, res) => {
  const x = db.prepare('UPDATE events SET name=?,code=?,date_text=?,time_text=?,location=?,music_url=?,cover_url=?,logo_url=?,theme=?,content=?,updated_at=? WHERE id=?').run(...evBody(req.body), now(), +req.params.id);
  if (!x.changes) return res.sendStatus(404); res.json(ev(db.prepare('SELECT * FROM events WHERE id=?').get(+req.params.id)));
});
app.delete('/api/events/:id', auth, (req, res) => { db.prepare('DELETE FROM events WHERE id=?').run(+req.params.id); res.json({ ok: true }); });
app.post('/api/events/:id/duplicate', auth, (req, res) => {
  const t = now(), e = db.prepare('SELECT * FROM events WHERE id=?').get(+req.params.id); if (!e) return res.sendStatus(404);
  const x = db.prepare('INSERT INTO events(name,code,date_text,time_text,location,music_url,cover_url,logo_url,theme,content,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(e.name + ' (copy)', 'ev-' + crypto.randomBytes(3).toString('hex'), e.date_text, e.time_text, e.location, e.music_url, e.cover_url, e.logo_url, e.theme, e.content, t, t);
  res.json(ev(db.prepare('SELECT * FROM events WHERE id=?').get(x.lastInsertRowid)));
});
app.post('/api/upload', auth, express.raw({ type: '*/*', limit: '30mb' }), (req, res) => {
  const ext = path.extname(String(req.query.name || '')).toLowerCase();
  if (!['.jpg', '.jpeg', '.png', '.webp', '.mp3', '.m4a', '.ogg'].includes(ext) || !req.body?.length) return res.status(400).json({ error: 'Allowed: jpg, png, webp, mp3, m4a, ogg.' });
  const f = crypto.randomBytes(10).toString('hex') + ext; fs.writeFileSync(path.join(DATA, 'uploads', f), req.body); res.json({ url: '/uploads/' + f });
});

// guests
const G = 'id,name,title,phone,token,rsvp,rsvp_at,opened_at,created_at';
app.get('/api/events/:id/guests', auth, (req, res) => {
  const id = +req.params.id, { q = '', status = '' } = req.query, page = Math.max(1, +req.query.page || 1), lim = Math.min(200, +req.query.limit || 50);
  let w = 'event_id=?'; const p = [id];
  if (q) { w += ' AND (name LIKE ? OR phone LIKE ?)'; p.push(`%${q}%`, `%${fa(q)}%`); }
  if (['pending', 'confirmed', 'declined'].includes(status)) { w += ' AND rsvp=?'; p.push(status); }
  const total = db.prepare(`SELECT COUNT(*) c FROM guests WHERE ${w}`).get(...p).c;
  const rows = db.prepare(`SELECT ${G} FROM guests WHERE ${w} ORDER BY id DESC LIMIT ? OFFSET ?`).all(...p, lim, (page - 1) * lim);
  res.json({ total, page, rows });
});
app.get('/api/events/:id/stats', auth, (req, res) => {
  const s = { total: 0, confirmed: 0, declined: 0, pending: 0, opened: 0 };
  for (const r of db.prepare('SELECT rsvp,COUNT(*) c FROM guests WHERE event_id=? GROUP BY rsvp').all(+req.params.id)) { s[r.rsvp] = r.c; s.total += r.c; }
  s.opened = db.prepare('SELECT COUNT(*) c FROM guests WHERE event_id=? AND opened_at IS NOT NULL').get(+req.params.id).c; res.json(s);
});
const gv = g => [clean(g.name, 120), clean(g.title, 60), phone(g.phone)];
app.post('/api/events/:id/guests', auth, (req, res) => {
  const list = Array.isArray(req.body.guests) ? req.body.guests : [req.body];
  if (list.length > 5000) return res.status(413).json({ error: 'Max 5000 guests per request.' });
  const ins = db.prepare('INSERT INTO guests(event_id,name,title,phone,token,created_at) VALUES(?,?,?,?,?,?)'), id = +req.params.id; let n = 0, skipped = 0;
  const evr = db.prepare('SELECT code FROM events WHERE id=?').get(id); if (!evr) return res.sendStatus(404);
  tx(() => { for (const g of list) { const [a, b, c] = gv(g); if (!a) { skipped++; continue; } ins.run(id, a, b, c, guestToken(evr.code, a, c), now()); n++; } });
  res.json({ added: n, skipped });
});
app.put('/api/guests/:id', auth, (req, res) => {
  const [a, b, c] = gv(req.body); if (!a) return res.status(400).json({ error: 'Name is required.' });
  const x = db.prepare('UPDATE guests SET name=?,title=?,phone=? WHERE id=?').run(a, b, c, +req.params.id); res.sendStatus(x.changes ? 200 : 404);
});
app.post('/api/guests/:id/regenerate', auth, (req, res) => { const t = token(); db.prepare("UPDATE guests SET token=?,rsvp='pending',rsvp_at=NULL,opened_at=NULL WHERE id=?").run(t, +req.params.id); res.json({ token: t }); });
app.delete('/api/guests/:id', auth, (req, res) => { db.prepare('DELETE FROM guests WHERE id=?').run(+req.params.id); res.json({ ok: true }); });
app.post('/api/events/:id/guests/delete', auth, (req, res) => { // delete all (optionally by status)
  const s = req.body.status; const x = ['pending', 'confirmed', 'declined'].includes(s) ? db.prepare('DELETE FROM guests WHERE event_id=? AND rsvp=?').run(+req.params.id, s) : db.prepare('DELETE FROM guests WHERE event_id=?').run(+req.params.id); res.json({ deleted: x.changes });
});
app.get('/api/events/:id/export.csv', auth, (req, res) => {
  const base = baseUrl(req), q = c => '"' + String(c ?? '').replace(/"/g, '""').replace(/^([=+\-@])/, "'$1") + '"';
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="event-${+req.params.id}-guests.csv"` });
  res.write('\ufeffname,title,phone,status,responded_at,link\r\n');
  for (const g of db.prepare(`SELECT ${G} FROM guests WHERE event_id=? ORDER BY id`).iterate(+req.params.id))
    res.write([g.name, g.title, g.phone, g.rsvp, g.rsvp_at ? new Date(g.rsvp_at).toISOString() : '', `${base}/i/${g.token}`].map(q).join(',') + '\r\n');
  res.end();
});

// backups
function backup() { const f = path.join(DATA, 'backups', `hayat-${new Date().toISOString().replace(/[:.]/g, '-')}.db`); db.exec(`VACUUM INTO '${f.replace(/'/g, "''")}'`);
  const all = fs.readdirSync(path.join(DATA, 'backups')).filter(x => x.endsWith('.db')).sort(); all.slice(0, -(+process.env.BACKUP_KEEP || 14)).forEach(x => fs.unlinkSync(path.join(DATA, 'backups', x))); return path.basename(f); }
app.post('/api/backup', auth, (q, r) => r.json({ file: backup() }));
app.get('/api/backup/latest', auth, (q, r) => { const l = fs.readdirSync(path.join(DATA, 'backups')).filter(x => x.endsWith('.db')).sort().pop(); l ? r.download(path.join(DATA, 'backups', l)) : r.sendStatus(404); });
setInterval(backup, (+process.env.BACKUP_HOURS || 24) * 36e5).unref();

// public invitation + preview image + RSVP
const NF = '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><meta name=robots content=noindex><body style="background:#06162b;color:#e6b873;font:16px Tahoma;display:grid;place-items:center;height:100vh;margin:0">Invitation not found';
const pageHeaders = res => res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' });
app.get('/i/:token', (req, res) => {
  const g = db.prepare('SELECT * FROM guests WHERE token=?').get(String(req.params.token).slice(0, 40));
  pageHeaders(res); if (!g) return res.status(404).send(NF);
  const bot = /bot|facebookexternalhit|whatsapp|telegram|preview|crawler|slurp|embed/i.test(req.get('user-agent') || '');
  if (!g.opened_at && !bot) db.prepare('UPDATE guests SET opened_at=? WHERE id=?').run(now(), g.id);
  res.type('html').send(render({ guest: g, event: ev(db.prepare('SELECT * FROM events WHERE id=?').get(g.event_id)), base: baseUrl(req) }));
});
app.get('/admin/preview/:id', auth, (req, res) => {
  const e = ev(db.prepare('SELECT * FROM events WHERE id=?').get(+req.params.id)); if (!e) return res.sendStatus(404); pageHeaders(res);
  res.type('html').send(render({ guest: { name: 'نام و نام خانوادگی مهمان', title: '', token: 'preview', rsvp: 'pending' }, event: e, base: baseUrl(req), preview: true }));
});
const rs = new Map();
app.post('/api/rsvp/:token', (req, res) => {
  if (!limit(rs, req.ip, 60, 600000)) return res.sendStatus(429);
  const s = req.body.status; if (!['confirmed', 'declined'].includes(s)) return res.sendStatus(400);
  const x = db.prepare('UPDATE guests SET rsvp=?,rsvp_at=? WHERE token=?').run(s, now(), String(req.params.token).slice(0, 40)); res.sendStatus(x.changes ? 200 : 404);
});
const ogCache = new Map();
app.get('/og/:id.jpg', async (req, res) => {
  const e = ev(db.prepare('SELECT * FROM events WHERE id=?').get(+req.params.id)); if (!e) return res.sendStatus(404);
  const key = e.id + ':' + e.updated_at; let buf = ogCache.get(key);
  if (!buf) {
    const loc = u => u.startsWith('/uploads/') ? path.join(DATA, u) : path.join(__dirname, 'public', u);
    const bg = [e.cover_url, '/assets/cafe3.jpg'].filter(Boolean).map(loc).find(fs.existsSync);
    const logo = await sharp(loc(e.logo_url || '/assets/logo.png')).resize({ width: 560 }).toBuffer(), lm = await sharp(logo).metadata();
    const c = e.content, ac = e.theme.accent || '#e6b873';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#06162b" opacity=".74"/>
<rect x="28" y="28" width="1144" height="574" fill="none" stroke="${esc(ac)}" stroke-opacity=".55"/><rect x="38" y="38" width="1124" height="554" fill="none" stroke="${esc(ac)}" stroke-opacity=".25"/>
<text x="600" y="430" text-anchor="middle" font-family="Georgia,DejaVu Serif,serif" font-size="34" letter-spacing="9" fill="#f1ebdf">${esc(c.brand)} | ${esc(c.kicker)}</text>
<text x="600" y="490" text-anchor="middle" font-family="Georgia,DejaVu Serif,serif" font-size="24" letter-spacing="10" fill="${esc(ac)}">${esc(c.tagline)}</text></svg>`;
    const base = bg ? sharp(bg).resize(1200, 630, { fit: 'cover' }).modulate({ brightness: .7 }) : sharp({ create: { width: 1200, height: 630, channels: 3, background: '#06162b' } });
    buf = await base.composite([{ input: Buffer.from(svg) }, { input: logo, left: Math.round((1200 - lm.width) / 2), top: Math.round(120 + (250 - lm.height) / 2) }]).jpeg({ quality: 82 }).toBuffer();
    if (ogCache.size > 100) ogCache.clear(); ogCache.set(key, buf);
  }
  res.set('Cache-Control', 'public, max-age=3600').type('jpeg').send(buf);
});

app.use((err, req, res, next) => { console.error(err); res.status(err.status || 500).json({ error: 'Server error' }); });
if (require.main === module) app.listen(PORT, () => console.log(`HAYAT Invitation Manager on :${PORT}`));
module.exports = app;
