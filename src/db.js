import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  pass_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS salons (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  phone TEXT,
  city TEXT,
  address TEXT,
  country TEXT NOT NULL DEFAULT 'TN',
  tz TEXT NOT NULL DEFAULT 'Africa/Tunis',
  lang TEXT NOT NULL DEFAULT 'fr',
  slot_step INTEGER NOT NULL DEFAULT 15,
  min_notice INTEGER NOT NULL DEFAULT 60,
  max_days INTEGER NOT NULL DEFAULT 30,
  wa_confirm TEXT,
  wa_remind TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY,
  salon_id INTEGER NOT NULL REFERENCES salons(id),
  name TEXT NOT NULL,
  duration INTEGER NOT NULL,
  price REAL,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS staff (
  id INTEGER PRIMARY KEY,
  salon_id INTEGER NOT NULL REFERENCES salons(id),
  name TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS hours (
  salon_id INTEGER NOT NULL REFERENCES salons(id),
  weekday INTEGER NOT NULL,
  open INTEGER,
  close INTEGER,
  break_start INTEGER,
  break_end INTEGER,
  PRIMARY KEY (salon_id, weekday)
);

CREATE TABLE IF NOT EXISTS blocks (
  id INTEGER PRIMARY KEY,
  salon_id INTEGER NOT NULL REFERENCES salons(id),
  staff_id INTEGER REFERENCES staff(id),
  date TEXT NOT NULL,
  start_min INTEGER NOT NULL,
  end_min INTEGER NOT NULL,
  reason TEXT
);
CREATE INDEX IF NOT EXISTS blocks_day ON blocks (salon_id, date);

CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY,
  salon_id INTEGER NOT NULL REFERENCES salons(id),
  staff_id INTEGER NOT NULL REFERENCES staff(id),
  service_id INTEGER NOT NULL REFERENCES services(id),
  service_name TEXT NOT NULL,
  service_price REAL,
  date TEXT NOT NULL,
  start_min INTEGER NOT NULL,
  end_min INTEGER NOT NULL,
  client_name TEXT NOT NULL,
  client_phone TEXT NOT NULL,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'confirmed',
  source TEXT NOT NULL DEFAULT 'online',
  token TEXT NOT NULL UNIQUE,
  reminded_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS bookings_day ON bookings (salon_id, date);
CREATE INDEX IF NOT EXISTS bookings_staff_day ON bookings (staff_id, date);
CREATE INDEX IF NOT EXISTS bookings_phone ON bookings (salon_id, client_phone);
`;

export function openDb(dataDir) {
  const inMemory = dataDir === ':memory:';
  if (!inMemory) fs.mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(inMemory ? ':memory:' : path.join(dataDir, 'dourek.db'));
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  db.exec(SCHEMA);
  return db;
}

/** Run fn inside an immediate transaction; roll back if it throws. */
export function tx(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export const nowIso = () => new Date().toISOString();
