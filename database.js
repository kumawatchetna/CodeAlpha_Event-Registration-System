const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const db = new Database('events.db');

db.pragma('foreign_keys = ON');
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  event_date TEXT NOT NULL,
  location TEXT NOT NULL,
  capacity INTEGER NOT NULL CHECK(capacity > 0),
  organizer_id INTEGER NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (organizer_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS registrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  event_id INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  registered_at TEXT DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, event_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
);
`);

const organizerEmail = 'organizer@eventhub.com';
let organizer = db.prepare('SELECT id FROM users WHERE email=?').get(organizerEmail);
if (!organizer) {
  const hash = bcrypt.hashSync('Organizer@123', 10);
  const result = db.prepare("INSERT INTO users (name,email,password,role) VALUES (?,?,?,'organizer')")
    .run('Event Organizer', organizerEmail, hash);
  organizer = { id: result.lastInsertRowid };
}

const total = db.prepare('SELECT COUNT(*) AS n FROM events').get().n;
if (total === 0) {
  const insert = db.prepare(`INSERT INTO events (title,description,event_date,location,capacity,organizer_id)
    VALUES (?,?,?,?,?,?)`);
  const samples = [
    ['Tech Innovation Summit 2027','A full-day gathering for technology enthusiasts, developers and innovators. Explore emerging technologies and connect with industry professionals.','2027-02-18T10:00','Mumbai, Maharashtra',150],
    ['AI & Machine Learning Workshop','A practical workshop covering machine learning fundamentals, model building and real-world AI applications.','2027-03-08T11:00','Navi Mumbai, Maharashtra',60],
    ['Bioinformatics Research Meetup','Meet researchers and students to discuss genomics, computational biology and data-driven life sciences.','2027-04-12T09:30','Thane, Maharashtra',80]
  ];
  for (const e of samples) insert.run(...e, organizer.id);
}
module.exports = db;
