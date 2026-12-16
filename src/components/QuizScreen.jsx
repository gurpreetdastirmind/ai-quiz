import { useEffect, useRef, useState, useCallback } from 'react';
import { useCamera } from '../hooks/useCamera';
import { useHandLandmarker } from '../hooks/useHandLandmarker';
import { classifyGesture } from '../lib/gestureClassifier';
import { GestureController } from '../lib/gestureController';
import FeedbackOverlay from './FeedbackOverlay';

const OPTION_IDS = ['A', 'B', 'C', 'D'];

export default function QuizScreen({ state, dispatch, keyboardOnly }) {
  const videoRef = useRef(null);
  const { status, start } = useCamera(videoRef);

  const [detected, setDetected] = useState(null);
  const [holdProgress, setHoldProgress] = useState(0);
  const [remainingMs, setRemainingMs] = useState(15000);

  const q = state.questions[state.index];
  const questionId = q?.id;

  // One controller per question
  const controllerRef = useRef(null);
  if (!controllerRef.current) {
    controllerRef.current = new GestureController({
      onAnswer: (count, qid) => {
        const optionId = OPTION_IDS[count - 1];
        dispatch({ type: 'SUBMIT_ANSWER', optionId, questionId: qid, now: performance.now() });
      }
    });
  }

  // Start camera only in gesture mode
  useEffect(() => {
    if (!keyboardOnly) start();
  }, [keyboardOnly, start]);

  // Reset controller + timer display whenever question changes
  useEffect(() => {
    if (state.phase === 'QUESTION' && questionId) {
      controllerRef.current.startQuestion(questionId);
      setDetected(null);
      setHoldProgress(0);
    }
  }, [state.phase, questionId]);

  // Timer tick — single source of truth is state.deadline
  useEffect(() => {
    if (state.phase !== 'QUESTION') return;
    const id = setInterval(() => {
      const now = performance.now();
      const left = Math.max(0, state.deadline - now);
      setRemainingMs(left);
      if (left <= 0) dispatch({ type: 'TIMEOUT', now });
    }, 100);
    return () => clearInterval(id);
  }, [state.phase, state.deadline, dispatch]);

  // Keyboard 1–4 / Esc
  useEffect(() => {
    const onKey = (e) => {
      if (state.phase !== 'QUESTION') return;
      if (e.key >= '1' && e.key <= '4') {
        const optionId = OPTION_IDS[Number(e.key) - 1];
        dispatch({ type: 'SUBMIT_ANSWER', optionId, questionId, now: performance.now() });
      } else if (e.key === 'Escape') {
        dispatch({ type: 'RESET' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.phase, questionId, dispatch]);

    const onLandmarks = useCallback((landmarks, ts) => {
    if (state.phase !== 'QUESTION' || !questionId) return;
    const cls = classifyGesture(landmarks);
    console.log('CLS:', cls, 'STATE:', controllerRef.current.state, 'CAND:', controllerRef.current.candidate, 'HOLD:', controllerRef.current.holdProgress(ts).toFixed(2));
    controllerRef.current.feed(cls, ts, questionId);
    if (cls.type === 'FINGERS') setDetected(cls.count);
    else if (cls.type === 'NEUTRAL' || cls.type === 'NONE') setDetected(null);
    setHoldProgress(controllerRef.current.holdProgress(ts));
  }, [state.phase, questionId]);

  useHandLandmarker(videoRef, onLandmarks, !keyboardOnly && status === 'ready');

  if (!q) return null;
  const timeSec = Math.ceil(remainingMs / 1000);
  const selectedOptionId = state.feedback?.optionId ?? null;

  return (
    <section className="screen quiz">
      <header className="quiz-top">
        <h1>03 / Live challenge</h1>
        <div className="quiz-status">
          <span>Q {state.index + 1} / {state.questions.length}</span>
          <span>Score {state.score}</span>
          <span>Time {timeSec}s</span>
        </div>
        <div className="timer-bar"><div className="timer-fill" style={{ width: `${(remainingMs / 15000) * 100}%` }} /></div>
      </header>

      <div className="quiz-layout">
        <div className="question-panel">
          <h2>{q.prompt}</h2>
          <div className="option-grid">
            {q.options.map(opt => (
              <button
                key={opt.id}
                className={`option ${selectedOptionId === opt.id ? 'selected' : ''}`}
                onClick={() => state.phase === 'QUESTION' &&
                  dispatch({ type: 'SUBMIT_ANSWER', optionId: opt.id, questionId, now: performance.now() })}
                disabled={state.phase !== 'QUESTION'}
              >
                {opt.id} {opt.text}
              </button>
            ))}
          </div>
          <p className="footer-hint">Keyboard: 1–4 &nbsp;|&nbsp; Esc: end session</p>
        </div>

        <div className="camera-panel small">
          {keyboardOnly
            ? <div className="camera-state">Keyboard mode</div>
            : <>
                <video ref={videoRef} playsInline muted className="camera-video" />
                <div className="camera-label">LIVE CAMERA</div>
              </>}
        </div>
      </div>

            {!keyboardOnly && (
        <div className="gesture-status">
          <p className="detected">
            {detected
              ? `Detected: ${detected} finger${detected > 1 ? 's' : ''}`
              : 'Detected: —'}
          </p>
          <div className="hold-bar">
            <div className="hold-fill" style={{ width: `${holdProgress * 100}%` }} />
          </div>
          <p className="muted">
            {controllerRef.current?.state === 'WAIT_NEUTRAL'
              ? 'Reset: remove hand or make a fist'
              : controllerRef.current?.state === 'HOLDING'
                ? 'Keep holding steady…'
                : 'Show 1–4 fingers (thumb tucked in)'}
          </p>
        </div>
      )}

      {state.phase === 'LOCKED_FEEDBACK' && state.feedback && (
        <FeedbackOverlay
          feedback={state.feedback}
          onDone={() => dispatch({ type: 'NEXT_QUESTION', now: performance.now() })}
        />
      )}
    </section>
  );
}