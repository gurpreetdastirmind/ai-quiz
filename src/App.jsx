import { useReducer, useCallback, useState, useEffect } from 'react';
import { quizReducer, initialState } from './lib/quizReducer';
import { validateQuestions } from './lib/validateQuestions';
import { fetchQuestions } from './lib/geminiQuestions';
import questionsData from './data/questions.json';

import WelcomeScreen from './components/WelcomeScreen';
import CalibrationScreen from './components/CalibrationScreen';
import QuizScreen from './components/QuizScreen';
import ResultsScreen from './components/ResultsScreen';
import logoImg from './image/logo1222.png';
import './app.css';

export default function App() {
  const [state, dispatch] = useReducer(quizReducer, initialState);
  const [keyboardOnly, setKeyboardOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState(null);

  useEffect(() => {
    const errors = validateQuestions(questionsData);
    if (errors.length) console.warn('Question bank issues:', errors);
  }, []);

  const buildAndStart = useCallback(async (category, viaKeyboard) => {
    setLoading(true);
    try {
      const { questions, source } = await fetchQuestions(category, 5);
      if (!questions || questions.length === 0) {
        console.error('No questions available for category:', category);
        return;
      }
      setSource(source);
      setKeyboardOnly(viaKeyboard);
      dispatch({ type: 'START_QUIZ', questions, now: performance.now() });
    } finally {
      setLoading(false);
    }
  }, []);

  const startKeyboard = useCallback(() => buildAndStart(state.category, true), [state.category, buildAndStart]);
  const startQuizFromCalibration = useCallback(() => buildAndStart(state.category, false), [state.category, buildAndStart]);

  useEffect(() => {
    if (state.phase === 'WELCOME') { setKeyboardOnly(false); setSource(null); }
  }, [state.phase]);

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand-wrap">
          <div className="brand-logo" aria-hidden="true">
            <img src={logoImg} alt="AstirMind Logo" />
          </div>
          <div className="brand-text">
            <span className="brand">ASTIRMIND / AI QUIZ ARENA</span>
            <span className="brand-sub">Gesture Vision • Neural Learning</span>
          </div>
        </div>

        <span className="local">
          {loading ? 'Generating…' : source === 'local' ? 'OFFLINE DEMO' : 'LIVE DEMO'}
        </span>
      </header>
      <main className="app-main">
        {state.phase === 'WELCOME' && (
          <WelcomeScreen state={state} dispatch={dispatch} onStartKeyboard={startKeyboard} loading={loading} />
        )}

        {state.phase === 'CALIBRATION' && (
          <CalibrationScreen dispatch={dispatch} onStartQuiz={startQuizFromCalibration} loading={loading} />
        )}

        {(state.phase === 'QUESTION' || state.phase === 'LOCKED_FEEDBACK') && (
          <QuizScreen state={state} dispatch={dispatch} keyboardOnly={keyboardOnly} />
        )}

        {state.phase === 'RESULTS' && (
          <ResultsScreen state={state} dispatch={dispatch} />
        )}
      </main>
    </div>
  );
}