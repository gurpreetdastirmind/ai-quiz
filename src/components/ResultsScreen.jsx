import { useMemo, useEffect, useState, useRef } from 'react';

export default function ResultsScreen({ state, dispatch }) {
  const total = state.questions.length;
  const correct = state.answers.filter(a => a.correct).length;
  const accuracy = Math.round((correct / total) * 100);
  const elapsedSec = useMemo(() => {
    if (!state.startedAt || state.answers.length === 0) return 0;
    return Math.round((performance.now() - state.startedAt) / 1000);
  }, [state.startedAt, state.answers.length]);

  const [history, setHistory] = useState([]);
  const savedRef = useRef(false);

  useEffect(() => {
    if (!state.student || savedRef.current) return;
    savedRef.current = true;

    const payload = {
      studentName: state.student.name,
      studentClass: state.student.studentClass,
      rollNo: state.student.rollNo,
      gender: state.student.gender,
      category: state.category,
      score: state.score,
      accuracy,
      timeTaken: elapsedSec
    };

    fetch('/api/results', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(r => r.json())
      .then(() => {
        const { name, rollNo } = state.student;
        return fetch(`/api/results/${encodeURIComponent(name)}/${encodeURIComponent(rollNo)}`);
      })
      .then(r => r.json())
      .then(rows => setHistory(Array.isArray(rows) ? rows : []))
      .catch(err => console.error('Save/fetch failed:', err));
  }, [state.student, state.category, state.score, accuracy, elapsedSec]);

  return (
    <section className="screen results">
      <h1>04 / Results</h1>
      {state.student && (
        <p className="muted">
          {state.student.name} • Class {state.student.studentClass} • Roll No {state.student.rollNo} • {state.student.gender}
        </p>
      )}

      <div className="stat-row">
        <div className="stat-card">
          <span className="stat-label">FINAL SCORE</span>
          <span className="stat-value">{state.score} / {total * 10}</span>
        </div>
        <div className="stat-card accent">
          <span className="stat-label">ACCURACY</span>
          <span className="stat-value teal">{accuracy}%</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">TIME TAKEN</span>
          <span className="stat-value">{elapsedSec} sec</span>
        </div>
      </div>

      <h2>Past History — {state.student?.name}</h2>
      {history.length === 0 ? (
        <p className="muted">No previous attempts recorded yet.</p>
      ) : (
        <table className="history-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Date</th>
              <th>Category</th>
              <th>Score</th>
              <th>Accuracy</th>
              <th>Time</th>
            </tr>
          </thead>
          <tbody>
            {history.map((h, i) => (
              <tr key={h.id}>
                <td>{i + 1}</td>
                <td>{new Date(h.created_at).toLocaleString()}</td>
                <td>{h.category}</td>
                <td>{h.score} / 50</td>
                <td>{h.accuracy}%</td>
                <td>{h.time_taken} sec</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2>Review your answers</h2>
      <ul className="review-list">
        {state.answers.map((ans, i) => {
          const q = state.questions.find(x => x.id === ans.questionId);
          const correctOpt = q.options.find(o => o.id === q.correctOptionId);
          const selectedOpt = ans.selectedId
            ? q.options.find(o => o.id === ans.selectedId) : null;
          return (
            <li key={ans.questionId} className={ans.correct ? 'ok' : 'bad'}>
              <strong>Q{i + 1}</strong>{' '}
              {ans.correct
                ? <>Correct: {correctOpt.text}</>
                : ans.timeout
                  ? <>Timeout — correct: {correctOpt.id} {correctOpt.text}</>
                  : <>Incorrect: chose {selectedOpt?.id} — correct: {correctOpt.id} {correctOpt.text}</>}
              <div className="explanation">{q.explanation}</div>
            </li>
          );
        })}
      </ul>

      <div className="actions">
        <button className="btn primary" onClick={() => dispatch({ type: 'RESET' })}>
          New participant
        </button>
        <button className="btn outline" onClick={() => window.scrollTo(0, 0)}>
          Review answers
        </button>
      </div>
    </section>
  );
}