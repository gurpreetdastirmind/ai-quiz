import questionsData from '../data/questions.json';
import { pickQuestions } from './pickQuestions';
import { validateQuestions } from './validateQuestions';

const GEMINI_URL = '/api/gemini'; // proxy from vite.config.js

const CATEGORY_PROMPTS = {
  technology:  'AI, computer science, programming, and modern technology',
  science:     'physics, chemistry, biology, and mathematics for Class 12',
  commerce:    'accounting, economics, business studies, and finance',
  humanities:  'history, geography, civics, literature, and culture',
  logic:       'logical reasoning, number series, riddles, and puzzles',
  mixed:       'a mix of technology, science, commerce, humanities, and logic'
};

function buildPrompt(category) {
  const topic = CATEGORY_PROMPTS[category] || CATEGORY_PROMPTS.mixed;
  return `Generate exactly 5 multiple-choice questions for Class 12 students on the topic: ${topic}.
Return ONLY valid JSON (no markdown, no explanations) as an array of 5 objects with this exact shape:
{
  "id": "string, unique",
  "category": "${category === 'mixed' ? 'technology|science|commerce|humanities|logic' : category}",
  "difficulty": "easy|medium|hard",
  "prompt": "question text",
  "options": [
    {"id": "A", "text": "..."},
    {"id": "B", "text": "..."},
    {"id": "C", "text": "..."},
    {"id": "D", "text": "..."}
  ],
  "correctOptionId": "A|B|C|D",
  "explanation": "one-sentence explanation"
}
Rules: options must be exactly 4 with unique ids A-D, correctOptionId must be one of them, ids must be unique, explanations must be short and accurate.`;
}

async function callGemini(category) {
  const body = {
    contents: [{ parts: [{ text: buildPrompt(category) }] }],
    generationConfig: {
      temperature: 0.9,
      responseMimeType: 'application/json',
      maxOutputTokens: 2048
    }
  };

  const res = await fetch(GEMINI_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    throw new Error(`Gemini HTTP ${res.status}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Gemini returned no text');

  // Gemini may wrap JSON in ``` fences despite responseMimeType
  const cleaned = text.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  const parsed = JSON.parse(cleaned);
  if (!Array.isArray(parsed)) throw new Error('Gemini did not return an array');

  // Fill any missing ids
  const withIds = parsed.map((q, i) => ({
    ...q,
    id: q.id || `${q.category || category}-${Date.now()}-${i}`,
    category: category === 'mixed' ? q.category || 'technology' : category
  }));

  const errors = validateQuestions(withIds);
  if (errors.length) {
    console.warn('Gemini returned invalid questions, errors:', errors);
    throw new Error('Gemini questions failed validation');
  }

  return withIds;
}

/**
 * Try Gemini first; fall back to the local bank if it fails.
 * Returns { questions, source: 'gemini' | 'local' }.
 */
export async function fetchQuestions(category, count = 5) {
  try {
    const qs = await callGemini(category);
    return { questions: qs.slice(0, count), source: 'gemini' };
  } catch (e) {
    console.warn('Gemini fetch failed, using local bank:', e.message);
    const qs = pickQuestions(questionsData, category, count);
    return { questions: qs, source: 'local' };
  }
}