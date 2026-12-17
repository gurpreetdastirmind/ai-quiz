import { useState, useEffect } from 'react';

const CATEGORIES = [
  { id: 'technology',  label: 'AI & Technology',   icon: '🤖' },
  { id: 'science',     label: 'Science & Maths',   icon: '🔬' },
  { id: 'commerce',    label: 'Commerce',          icon: '📈' },
  { id: 'humanities',  label: 'Humanities',        icon: '📚' },
  { id: 'logic',       label: 'Logical reasoning', icon: '🧩' },
  { id: 'mixed',       label: 'Mixed challenge',   icon: '✨' }
];

export default function WelcomeScreen({ state, dispatch, onStartKeyboard, loading = false }) {
  const [selected, setSelected] = useState(state.category ?? null);
  const [name, setName] = useState(state.student?.name ?? '');
  const [studentClass, setStudentClass] = useState(state.student?.studentClass ?? '');
  const [rollNo, setRollNo] = useState(state.student?.rollNo ?? '');
  const [gender, setGender] = useState(state.student?.gender ?? '');
  const [recent, setRecent] = useState([]);

  useEffect(() => {
    fetch('/api/results')
      .then(r => r.json())
      .then(rows => setRecent(Array.isArray(rows) ? rows : []))
      .catch(() => {});
  }, []);

  const isStudentValid =
    name.trim() && studentClass.trim() && rollNo.trim() && gender;

  const saveStudent = () => {
    dispatch({
      type: 'SET_STUDENT',
      student: { name: name.trim(), studentClass: studentClass.trim(), rollNo: rollNo.trim(), gender }
    });
  };

  const startGesture = () => {
    if (!selected || !isStudentValid) return;
    saveStudent();
    dispatch({ type: 'SELECT_CATEGORY', category: selected });
    dispatch({ type: 'START_CALIBRATION' });
  };

  const startKeyboard = () => {
    if (!selected || !isStudentValid) return;
    saveStudent();
    dispatch({ type: 'SELECT_CATEGORY', category: selected });
    onStartKeyboard();
  };

  return (
    <section className="screen welcome">
      <h1>01 / Welcome</h1>

      <h2 className="subtitle">Student Details</h2>
      <div className="student-form">
        <input
          type="text"
          placeholder="Full Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={loading}
        />
        <input
          type="text"
          placeholder="Class (e.g., XII-A)"
          value={studentClass}
          onChange={(e) => setStudentClass(e.target.value)}
          disabled={loading}
        />
        <input
          type="text"
          placeholder="Roll No"
          value={rollNo}
          onChange={(e) => setRollNo(e.target.value)}
          disabled={loading}
        />
        <select value={gender} onChange={(e) => setGender(e.target.value)} disabled={loading}>
          <option value="">Select Gender</option>
          <option value="Male">Male</option>
          <option value="Female">Female</option>
          <option value="Other">Other</option>
        </select>
      </div>

      <h2 className="subtitle">Choose your challenge</h2>

      <div className="category-grid" role="radiogroup" aria-label="Quiz category">
        {CATEGORIES.map(cat => (
          <button
            key={cat.id}
            role="radio"
            aria-checked={selected === cat.id}
            className={`category-card ${selected === cat.id ? 'selected' : ''}`}
            onClick={() => setSelected(cat.id)}
            disabled={loading}
          >
            <span style={{ marginRight: 8 }}>{cat.icon}</span>
            {cat.label}
          </button>
        ))}
      </div>

      <p className="meta">5 questions&nbsp;|&nbsp;15 seconds each&nbsp;|&nbsp;Show 1–4 fingers</p>

      <div className="actions">
        <button className="btn primary" disabled={!selected || !isStudentValid || loading} onClick={startGesture}>
          {loading ? 'Generating…' : '🚀 Start challenge'}
        </button>
        <button className="btn outline" disabled={!selected || !isStudentValid || loading} onClick={startKeyboard}>
          ⌨️ Keyboard mode
        </button>
        <span className="notice">🔒 Camera processed locally</span>
      </div>

      {recent.length > 0 && (
        <div style={{ marginTop: 32 }}>
          <h2>Recent Participants</h2>
          <table className="history-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Class</th>
                <th>Roll</th>
                <th>Gender</th>
                <th>Category</th>
                <th>Score</th>
                <th>Accuracy</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {recent.slice(0, 10).map(r => (
                <tr key={r.id}>
                  <td>{r.student_name}</td>
                  <td>{r.student_class}</td>
                  <td>{r.roll_no}</td>
                  <td>{r.gender}</td>
                  <td>{r.category}</td>
                  <td>{r.score} / 50</td>
                  <td>{r.accuracy}%</td>
                  <td>{new Date(r.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}