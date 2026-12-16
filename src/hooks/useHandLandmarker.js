import { useEffect, useRef, useState } from 'react';
import { HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

export function useHandLandmarker(videoRef, onLandmarks, enabled = true) {
  const landmarkerRef = useRef(null);
  const rafRef = useRef(null);
  const lastRunRef = useRef(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const fileset = await FilesetResolver.forVisionTasks('/models/wasm');
      const lm = await HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: '/models/hand_landmarker.task', delegate: 'GPU' },
        runningMode: 'VIDEO',
        numHands: 2
      });
      if (!cancelled) { landmarkerRef.current = lm; setReady(true); }
    })().catch(e => console.error('Landmarker init failed', e));
    return () => { cancelled = true; landmarkerRef.current?.close?.(); };
  }, []);

  useEffect(() => {
    if (!ready || !enabled) return;
    const loop = () => {
      const now = performance.now();
      if (now - lastRunRef.current >= 50 && videoRef.current?.readyState >= 2) { // ~20 FPS
        lastRunRef.current = now;
        const res = landmarkerRef.current.detectForVideo(videoRef.current, now);
        onLandmarks(res.landmarks ?? [], now);
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [ready, enabled, onLandmarks]);

  return { ready };
}