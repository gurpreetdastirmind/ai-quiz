// server.js — Express + Neon Postgres backend
import express from 'express';
import pkg from 'pg';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

const { Pool } = pkg;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Neon requires SSL; the connection string already includes ?sslmode=require
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

// Create table on startup
async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS results (
      id SERIAL PRIMARY KEY,
      student_name TEXT NOT NULL,
      student_class TEXT NOT NULL,
      roll_no TEXT NOT NULL,
      gender TEXT NOT NULL,
      category TEXT NOT NULL,
      score INTEGER NOT NULL,
      accuracy INTEGER NOT NULL,
      time_taken INTEGER NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  console.log('Database ready (results table ensured)');
}

initDb().catch(err => console.error('DB init failed:', err));

// Save a result
app.post('/api/results', async (req, res) => {
  try {
    const { studentName, studentClass, rollNo, gender, category, score, accuracy, timeTaken } = req.body;
    if (!studentName || !studentClass || !rollNo || !gender) {
      return res.status(400).json({ error: 'Missing student fields' });
    }
    const result = await pool.query(
      `INSERT INTO results (student_name, student_class, roll_no, gender, category, score, accuracy, time_taken)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [studentName, studentClass, rollNo, gender, category, score, accuracy, timeTaken]
    );
    res.status(201).json({ id: result.rows[0].id });
  } catch (err) {
    console.error('Insert error:', err);
    res.status(500).json({ error: err.message });
  }
});

// All results (newest first)
app.get('/api/results', async (req, res) => {
  try {
    const result = await pool.query(`SELECT * FROM results ORDER BY id DESC`);
    res.json(result.rows);
  } catch (err) {
    console.error('Select error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Results for one student (name + roll no)
app.get('/api/results/:name/:roll', async (req, res) => {
  try {
    const { name, roll } = req.params;
    const result = await pool.query(
      `SELECT * FROM results WHERE LOWER(student_name) = LOWER($1) AND roll_no = $2 ORDER BY id DESC`,
      [name, roll]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Select student error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Proxy to Gemini so the API key stays server-side
app.post('/api/gemini', async (req, res) => {
  try {
    const key = process.env.GEMINI_API_KEY;
    if (!key) return res.status(500).json({ error: 'GEMINI_API_KEY not set' });

    const upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${key}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req.body)
      }
    );
    const data = await upstream.json();
    res.status(upstream.status).json(data);
  } catch (err) {
    console.error('Gemini proxy error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Serve the built React app (dist/) in production
const distPath = path.join(__dirname, 'dist');
app.use(express.static(distPath));

// SPA fallback — any non-API route returns index.html
// SPA fallback — any non-API route returns index.html
app.get('/*splat', (req, res) => {
  if (req.path.startsWith('/api')) return res.status(404).json({ error: 'Not found' });
  res.sendFile(path.join(distPath, 'index.html'));
});

app.listen(PORT, () => console.log(`Backend running on port ${PORT}`));