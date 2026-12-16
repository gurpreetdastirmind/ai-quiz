import { useCallback, useEffect, useRef, useState } from 'react';

export function useCamera(videoRef) {
  const [status, setStatus] = useState('idle'); // idle | requesting | ready | error
  const [error, setError] = useState(null);
  const streamRef = useRef(null);
  const startingRef = useRef(false);

  const stop = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    startingRef.current = false;
    setStatus('idle');
  }, [videoRef]);

  const start = useCallback(async () => {
    if (startingRef.current || streamRef.current) return;
    startingRef.current = true;
    setStatus('requesting');
    setError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
        audio: false
      });

      // Component may have unmounted while awaiting permission.
      if (!videoRef.current) {
        stream.getTracks().forEach(t => t.stop());
        return;
      }

      streamRef.current = stream;
      videoRef.current.srcObject = stream;

      try {
        await videoRef.current.play();
      } catch (e) {
        // AbortError here = StrictMode remount or a fast srcObject swap.
        // It is not a real failure if the stream is still live.
        if (e.name !== 'AbortError') throw e;
      }

      if (streamRef.current === stream) {
        setStatus('ready');
      }
    } catch (e) {
      if (e.name === 'AbortError') {
        // Benign — a new load replaced the pending play().
        return;
      }
      console.error('Camera start failed:', e);
      setError(
        e.name === 'NotAllowedError'
          ? 'Camera permission denied. Allow camera access in the address bar and reload.'
          : e.name === 'NotFoundError'
            ? 'No camera found on this laptop.'
            : e.name === 'NotReadableError'
              ? 'Camera is in use by another app (close Teams/Zoom/RPS) and reload.'
              : `Camera error: ${e.message}`
      );
      setStatus('error');
    } finally {
      startingRef.current = false;
    }
  }, [videoRef]);

  useEffect(() => {
    return () => stop();
  }, [stop]);

  return { status, error, start, stop };
}