import { useEffect, useRef, useState, useCallback } from 'react';
import { useCamera } from '../hooks/useCamera';
import { useHandLandmarker } from '../hooks/useHandLandmarker';
import { classifyGesture } from '../lib/gestureClassifier';
import { GestureController } from '../lib/gestureController';

export default function CalibrationScreen({ dispatch, onStartQuiz , loading = false  }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const { status, error, start } = useCamera(videoRef);

  const [detected, setDetected] = useState(null);
  const [holdProgress, setHoldProgress] = useState(0);
  const [practiceOk, setPracticeOk] = useState(false);

  const controllerRef = useRef(null);
  if (!controllerRef.current) {
    controllerRef.current = new GestureController({
      onAnswer: (count) => {
        setPracticeOk(true);
        setDetected(count);
      }
    });
  }

  useEffect(() => {
    start();
    controllerRef.current.startQuestion('CALIB');
  }, [start]);

  const onLandmarks = useCallback((landmarks, ts) => {
    drawOverlay(canvasRef.current, videoRef.current, landmarks);

    const cls = classifyGesture(landmarks);
    controllerRef.current.feed(cls, ts, 'CALIB');

    if (cls.type === 'FINGERS') setDetected(cls.count);
    else if (cls.type === 'NEUTRAL' || cls.type === 'NONE') setDetected(null);

    setHoldProgress(controllerRef.current.holdProgress(ts));
  }, []);

  const { ready } = useHandLandmarker(videoRef, onLandmarks, status === 'ready');

  return (
    <section className="screen calibration">
      <h1>02 / Gesture practice</h1>

      <div className="calibration-layout">
        <div className="camera-panel">
          <video ref={videoRef} playsInline muted autoPlay className="camera-video" />
          <canvas ref={canvasRef} className="camera-overlay" />
          {status === 'requesting' && <div className="camera-state">Requesting camera…</div>}
          {status === 'error' && (
            <div className="camera-state error">
              {error} — <button className="link" onClick={start}>Retry</button>
            </div>
          )}
          {status === 'ready' && !ready && <div className="camera-state">Loading hand model…</div>}
        </div>

        <div className="practice-panel">
          <h2>Practice a gesture</h2>
          <p className="legend">
            <span>1 = A</span><span>2 = B</span>
            <span>3 = C</span><span>4 = D</span>
          </p>
          <p className="muted">Remove hand / fist = reset</p>
          <p className="muted">Hold steadily for 1.2 sec</p>

          <div className="hold-bar" aria-label="Hold progress">
            <div className="hold-fill" style={{ width: `${holdProgress * 100}%` }} />
          </div>

          <p className="detected">
            {detected ? `Detected: ${detected} finger${detected > 1 ? 's' : ''}${practiceOk ? ' ✓' : ''}` : 'No valid gesture yet'}
          </p>

          <div className="actions">
            <button className="btn primary" disabled={!practiceOk || loading} onClick={onStartQuiz}>
              {loading ? 'Generating…' : 'Start quiz'}
            </button>
            <button className="btn outline" disabled={loading} onClick={onStartQuiz}>
              Use keyboard
            </button>
          </div>
          <p className="notice">Camera frames stay on this laptop.</p>
        </div>
      </div>
    </section>
  );
}

function drawOverlay(canvas, video, landmarks) {
  if (!canvas || !video) return;
  const w = video.videoWidth || 640, h = video.videoHeight || 480;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w, 0); ctx.scale(-1, 1);
  landmarks.forEach(lm => {
    lm.forEach((p, i) => {
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, i === 0 ? 5 : 3, 0, Math.PI * 2);
      ctx.fillStyle = '#0d9488';
      ctx.fill();
    });
  });
  ctx.restore();
}