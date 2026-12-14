require('dotenv').config();
const express = require('express');
const session = require('express-session');
const SqliteStore = require('better-sqlite3-session-store')(session);
const bcrypt = require('bcryptjs');
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');

const app = express();
if (process.env.NODE_ENV === 'production' || process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'script-src': ["'self'", "'unsafe-inline'"],
      'style-src': ["'self'", "'unsafe-inline'"],
      'img-src': ["'self'", 'data:'],
      'object-src': ["'self'"],
      'frame-src': ["'self'"],
      'upgrade-insecure-requests': null
    }
  }
}));
const PORT = 3000;

if (!process.env.SESSION_SECRET) {
  console.error('SESSION_SECRET is missing. Add it to the .env file.');
  process.exit(1);
}

// Database: a file at data/users.db, created automatically
fs.mkdirSync(path.join(__dirname, 'data'), { recursive: true });
const db = new Database(path.join(__dirname, 'data', 'users.db'));
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS checklists (
    user_id INTEGER PRIMARY KEY,
    items TEXT NOT NULL DEFAULT '[]',
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  )
`);

app.use(express.json());
app.use(session({
    store: new SqliteStore({
    client: db,
    expired: { clear: true, intervalMs: 15 * 60 * 1000 }
  }),
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
    cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000
  }
}));

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Only failed logins count, so normal users are never blocked
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many failed attempts. Please try again in 15 minutes.' }
});

const signupLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many sign-ups from this address. Please try again later.' }
});

// Create an account
app.post('/api/signup', signupLimiter, async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (name.length < 2) return res.status(400).json({ error: 'Enter your name.', field: 'name' });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Enter a valid email address.', field: 'email' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.', field: 'password' });

  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (exists) return res.status(409).json({ error: 'An account with this email already exists.', field: 'email' });

  const hash = await bcrypt.hash(password, 10);
  db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)').run(name, email, hash);
  res.status(201).json({ ok: true });
});

// Log in
app.post('/api/login', loginLimiter, async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  const ok = user && await bcrypt.compare(password, user.password_hash);
  if (!ok) return res.status(401).json({ error: 'Wrong email or password.' });

  req.session.regenerate((err) => {
    if (err) return res.status(500).json({ error: 'Something went wrong. Try again.' });
    req.session.userId = user.id;
    res.json({ ok: true });
  });
});

// Who is logged in?
app.get('/api/me', (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Not logged in.' });
  const user = db.prepare('SELECT name, email FROM users WHERE id = ?').get(req.session.userId);
  if (!user) return res.status(401).json({ error: 'Not logged in.' });
  res.json(user);
});

// Log out
app.post('/api/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

// Results data: only for logged-in users
app.get('/api/results', (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Not logged in.' });
  res.sendFile(path.join(__dirname, 'private', 'results.json'));
});

// Read my saved checklist
app.get('/api/checklist', (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Not logged in.' });
  const row = db.prepare('SELECT items FROM checklists WHERE user_id = ?').get(req.session.userId);
  res.json({ items: row ? JSON.parse(row.items) : [] });
});

// Save my checklist
app.put('/api/checklist', (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Not logged in.' });
  const items = req.body.items;
  const valid = Array.isArray(items) && items.length <= 20 && items.every(i => /^c\d{1,2}$/.test(i));
  if (!valid) return res.status(400).json({ error: 'Invalid checklist.' });

  db.prepare(`
    INSERT INTO checklists (user_id, items, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(user_id) DO UPDATE SET items = excluded.items, updated_at = CURRENT_TIMESTAMP
  `).run(req.session.userId, JSON.stringify([...new Set(items)]));
  res.json({ ok: true });
});

// Protected page
app.get('/dashboard', (req, res) => {
  if (!req.session.userId) return res.redirect('/login.html');
  res.sendFile(path.join(__dirname, 'private', 'dashboard.html'));
});

app.get('/profile', (req, res) => {
  if (!req.session.userId) return res.redirect('/login.html');
  res.sendFile(path.join(__dirname, 'private', 'profile.html'));
});

app.use(express.static(path.join(__dirname, 'public')));

app.listen(PORT, () => console.log(`Running at http://localhost:${PORT}`));