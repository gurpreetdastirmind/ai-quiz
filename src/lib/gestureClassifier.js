// Landmark indices per MediaPipe Hand Landmarker (21 points per hand):
// thumb 1-4, index 5-8, middle 9-12, ring 13-16, pinky 17-20.

const FINGERS = {
  index:  { mcp: 5,  pip: 6,  dip: 7,  tip: 8  },
  middle: { mcp: 9,  pip: 10, dip: 11, tip: 12 },
  ring:   { mcp: 13, pip: 14, dip: 15, tip: 16 },
  pinky:  { mcp: 17, pip: 18, dip: 19, tip: 20 }
};

function angleDeg(a, b, c) {
  const v1 = [a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0)];
  const v2 = [c.x - b.x, c.y - b.y, (c.z ?? 0) - (b.z ?? 0)];
  const dot = v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2];
  const m1 = Math.hypot(v1[0], v1[1], v1[2]);
  const m2 = Math.hypot(v2[0], v2[1], v2[2]);
  const denom = m1 * m2 || 1e-6;
  const cos = Math.max(-1, Math.min(1, dot / denom));
  return (Math.acos(cos) * 180) / Math.PI;
}

// Returns true (extended), false (curled), or null (ambiguous → reject frame).
function fingerExtended(lm, f) {
  const pipAngle = angleDeg(lm[f.mcp], lm[f.pip], lm[f.dip]);
  const dipAngle = angleDeg(lm[f.pip], lm[f.dip], lm[f.tip]);

  if (pipAngle > 150 && dipAngle > 150) return true;  // straight
  if (pipAngle < 130) return false;                   // curled
  return null;                                        // borderline
}

/**
 * @param {Array<Array<{x:number,y:number,z?:number}>>} landmarksArray
 *        Result of HandLandmarker.detectForVideo().landmarks
 * @returns {{ type:'NONE'|'NEUTRAL'|'FINGERS'|'INVALID', count?:number, reason?:string }}
 */
export function classifyGesture(landmarksArray) {
  if (!Array.isArray(landmarksArray) || landmarksArray.length === 0) {
    return { type: 'NONE' };
  }

  if (landmarksArray.length > 1) {
    return { type: 'INVALID', reason: 'two_hands' };
  }

  const lm = landmarksArray[0];
  if (!lm || lm.length < 21) {
    return { type: 'INVALID', reason: 'bad_landmarks' };
  }

  const results = Object.values(FINGERS).map(f => fingerExtended(lm, f));
  if (results.some(r => r === null)) {
    return { type: 'INVALID', reason: 'ambiguous' };
  }

  const count = results.filter(Boolean).length;

  // Thumb extended alongside 4 fingers → open palm, not a valid answer.
  const thumbAngle = angleDeg(lm[2], lm[3], lm[4]);
   const thumbStraight = thumbAngle > 165; 
   
  if (count === 4 && thumbStraight) {
    return { type: 'INVALID', reason: 'open_palm' };
  }

  if (count === 0) return { type: 'NEUTRAL' };
  if (count >= 1 && count <= 4) return { type: 'FINGERS', count };

  return { type: 'INVALID', reason: 'too_many' };
}