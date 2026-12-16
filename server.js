// server.js — Express + SQLite3 backend (ES module)
import express from 'express';
import sqlite3 from 'sqlite3';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

const dbPath = path.join(__dirname, 'quiz_records.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) console.error('DB open error:', err.message);
  else console.log('SQLite connected:', dbPath);
});

db.run(`
  CREATE TABLE IF NOT EXISTS results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_name TEXT NOT NULL,
    student_class TEXT NOT NULL,
    roll_no TEXT NOT NULL,
    gender TEXT NOT NULL,
    category TEXT NOT NULL,
    score INTEGER NOT NULL,
    accuracy INTEGER NOT NULL,
    time_taken INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// Save a result
app.post('/api/results', (req, res) => {
  const { studentName, studentClass, rollNo, gender, category, score, accuracy, timeTaken } = req.body;
  if (!studentName || !studentClass || !rollNo || !gender) {
    return res.status(400).json({ error: 'Missing student fields' });
  }
  const sql = `
    INSERT INTO results (student_name, student_class, roll_no, gender, category, score, accuracy, time_taken)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `;
  db.run(sql, [studentName, studentClass, rollNo, gender, category, score, accuracy, timeTaken], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.status(201).json({ id: this.lastID });
  });
});

// All results (newest first)
app.get('/api/results', (req, res) => {
  db.all(`SELECT * FROM results ORDER BY id DESC`, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Results for one student (name + roll no), newest first
app.get('/api/results/:name/:roll', (req, res) => {
  const { name, roll } = req.params;
  db.all(
    `SELECT * FROM results WHERE LOWER(student_name) = LOWER(?) AND roll_no = ? ORDER BY id DESC`,
    [name, roll],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    }
  );
});

app.listen(PORT, () => console.log(`Backend running at http://localhost:${PORT}`));