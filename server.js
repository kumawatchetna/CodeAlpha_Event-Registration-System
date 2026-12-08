const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'development_secret_change_me';

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Authentication middleware
function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Please log in first.' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token. Please log in again.' });
  }
}
function organizerOnly(req, res, next) {
  if (req.user.role !== 'organizer') return res.status(403).json({ error: 'Organizer access required.' });
  next();
}

// Auth APIs
app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password are required.' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  try {
    const hash = bcrypt.hashSync(password, 10);
    const result = db.prepare('INSERT INTO users (name, email, password) VALUES (?, ?, ?)').run(name.trim(), email.toLowerCase().trim(), hash);
    const user = { id: result.lastInsertRowid, name: name.trim(), email: email.toLowerCase().trim(), role: 'user' };
    const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ message: 'Account created successfully.', token, user });
  } catch (err) {
    if (String(err).includes('UNIQUE')) return res.status(409).json({ error: 'This email is already registered.' });
    res.status(500).json({ error: 'Could not create account.' });
  }
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get((email || '').toLowerCase().trim());
  if (!user || !bcrypt.compareSync(password || '', user.password)) return res.status(401).json({ error: 'Incorrect email or password.' });
  const safeUser = { id: user.id, name: user.name, email: user.email, role: user.role };
  const token = jwt.sign(safeUser, JWT_SECRET, { expiresIn: '7d' });
  res.json({ message: 'Login successful.', token, user: safeUser });
});

app.get('/api/auth/me', authenticate, (req, res) => res.json({ user: req.user }));

// Event APIs
app.get('/api/events', (req, res) => {
  const events = db.prepare(`
    SELECT e.*, u.name AS organizer_name,
    (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id AND r.status = 'active') AS registered_count
    FROM events e JOIN users u ON u.id = e.organizer_id
    ORDER BY e.event_date ASC
  `).all();
  res.json(events);
});

app.get('/api/events/:id', (req, res) => {
  const event = db.prepare(`
    SELECT e.*, u.name AS organizer_name,
    (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id AND r.status = 'active') AS registered_count
    FROM events e JOIN users u ON u.id = e.organizer_id WHERE e.id = ?
  `).get(req.params.id);
  if (!event) return res.status(404).json({ error: 'Event not found.' });
  res.json(event);
});

app.post('/api/events', authenticate, organizerOnly, (req, res) => {
  const { title, description, event_date, location, capacity } = req.body;
  if (!title || !description || !event_date || !location || !capacity) return res.status(400).json({ error: 'All event fields are required.' });
  if (Number(capacity) < 1) return res.status(400).json({ error: 'Capacity must be at least 1.' });
  const result = db.prepare(`INSERT INTO events (title, description, event_date, location, capacity, organizer_id)
    VALUES (?, ?, ?, ?, ?, ?)`).run(title, description, event_date, location, Number(capacity), req.user.id);
  res.status(201).json({ message: 'Event created.', id: result.lastInsertRowid });
});

app.put('/api/events/:id', authenticate, organizerOnly, (req, res) => {
  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id);
  if (!event) return res.status(404).json({ error: 'Event not found.' });
  if (event.organizer_id !== req.user.id) return res.status(403).json({ error: 'You can only edit your own events.' });
  const { title, description, event_date, location, capacity } = req.body;
  db.prepare(`UPDATE events SET title=?, description=?, event_date=?, location=?, capacity=? WHERE id=?`)
    .run(title || event.title, description || event.description, event_date || event.event_date, location || event.location, Number(capacity) || event.capacity, event.id);
  res.json({ message: 'Event updated.' });
});

app.delete('/api/events/:id', authenticate, organizerOnly, (req, res) => {
  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id);
  if (!event) return res.status(404).json({ error: 'Event not found.' });
  if (event.organizer_id !== req.user.id) return res.status(403).json({ error: 'You can only delete your own events.' });
  db.prepare('DELETE FROM events WHERE id = ?').run(event.id);
  res.json({ message: 'Event deleted.' });
});

// Registration APIs
app.post('/api/registrations', authenticate, (req, res) => {
  const { event_id } = req.body;
  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(event_id);
  if (!event) return res.status(404).json({ error: 'Event not found.' });
  if (new Date(event.event_date) < new Date()) return res.status(400).json({ error: 'Registration is closed for past events.' });
  const count = db.prepare("SELECT COUNT(*) AS total FROM registrations WHERE event_id = ? AND status = 'active'").get(event_id).total;
  if (count >= event.capacity) return res.status(409).json({ error: 'Sorry, this event is full.' });
  const existing = db.prepare('SELECT * FROM registrations WHERE user_id = ? AND event_id = ?').get(req.user.id, event_id);
  if (existing && existing.status === 'active') return res.status(409).json({ error: 'You are already registered for this event.' });
  if (existing) {
    db.prepare("UPDATE registrations SET status='active', registered_at=CURRENT_TIMESTAMP WHERE id=?").run(existing.id);
    return res.status(200).json({ message: 'Registration reactivated successfully.' });
  }
  db.prepare('INSERT INTO registrations (user_id, event_id) VALUES (?, ?)').run(req.user.id, event_id);
  res.status(201).json({ message: 'You are successfully registered for this event.' });
});

app.get('/api/registrations/my', authenticate, (req, res) => {
  const rows = db.prepare(`
    SELECT r.id AS registration_id, r.status, r.registered_at,
    e.id AS event_id, e.title, e.description, e.event_date, e.location
    FROM registrations r JOIN events e ON e.id = r.event_id
    WHERE r.user_id = ? ORDER BY r.registered_at DESC
  `).all(req.user.id);
  res.json(rows);
});

app.delete('/api/registrations/:id', authenticate, (req, res) => {
  const registration = db.prepare('SELECT * FROM registrations WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!registration) return res.status(404).json({ error: 'Registration not found.' });
  if (registration.status === 'cancelled') return res.status(400).json({ error: 'Registration is already cancelled.' });
  db.prepare("UPDATE registrations SET status='cancelled' WHERE id=?").run(registration.id);
  res.json({ message: 'Registration cancelled successfully.' });
});

// Organizer attendee list
app.get('/api/organizer/events/:id/registrations', authenticate, organizerOnly, (req, res) => {
  const event = db.prepare('SELECT * FROM events WHERE id=? AND organizer_id=?').get(req.params.id, req.user.id);
  if (!event) return res.status(404).json({ error: 'Event not found or access denied.' });
  const attendees = db.prepare(`SELECT u.name, u.email, r.registered_at, r.status
    FROM registrations r JOIN users u ON u.id=r.user_id WHERE r.event_id=? ORDER BY r.registered_at DESC`).all(event.id);
  res.json(attendees);
});

app.get('/api/health', (req, res) => res.json({ status: 'OK', message: 'Event Registration API is running.' }));

app.listen(PORT, () => console.log(`Event Registration System running at http://localhost:${PORT}`));
