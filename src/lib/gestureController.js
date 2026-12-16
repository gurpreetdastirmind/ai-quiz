// Dwell / neutral gate.
// States: WAIT_NEUTRAL → ARMED → HOLDING → LOCKED

export class GestureController {
  constructor({ dwellMs = 1200, neutralMs = 300, maxGapMs = 200, invalidMs = 250, onAnswer } = {}) {
    this.dwellMs = dwellMs;
    this.neutralMs = neutralMs;
    this.maxGapMs = maxGapMs;
    this.invalidMs = invalidMs;
    this.onAnswer = onAnswer;
    this.reset();
  }

  reset() {
    this.state = 'WAIT_NEUTRAL';
    this.neutralSince = 0;
    this.candidate = null;
    this.holdStart = 0;
    this.lastValidTs = 0;
    this.lockedQuestionId = null;
    this.invalidSince = 0;
  }

  startQuestion(questionId) {
    this.reset();
    this.lockedQuestionId = questionId;
  }

  feed(classification, ts, questionId) {
    if (this.state === 'LOCKED') return;
    if (questionId !== this.lockedQuestionId) return;

    if (this.lastValidTs && ts - this.lastValidTs > this.maxGapMs) {
      this.holdStart = 0;
      if (this.state === 'HOLDING') this.state = 'ARMED';
    }
    this.lastValidTs = ts;

    const { type } = classification;

    if (type === 'NEUTRAL' || type === 'NONE') {
      if (!this.neutralSince) this.neutralSince = ts;
      if (this.state === 'WAIT_NEUTRAL' && ts - this.neutralSince >= this.neutralMs) {
        this.state = 'ARMED';
      }
      if (this.state === 'HOLDING') {
        this.state = 'ARMED';
        this.holdStart = 0;
        this.invalidSince = 0;
      }
      return;
    }
    this.neutralSince = 0;

    if (type !== 'FINGERS') {
      // Tolerate a brief INVALID burst (e.g. one open_palm flicker)
      if (this.state === 'HOLDING') {
        if (!this.invalidSince) this.invalidSince = ts;
        if (ts - this.invalidSince > this.invalidMs) {
          this.state = 'ARMED';
          this.holdStart = 0;
          this.invalidSince = 0;
        }
      }
      return;
    }
    this.invalidSince = 0;

    if (this.state === 'WAIT_NEUTRAL') return;

    const count = classification.count;

    if (this.candidate !== count) {
      this.candidate = count;
      this.holdStart = ts;
      this.state = 'HOLDING';
      return;
    }

    if (this.state === 'HOLDING' && ts - this.holdStart >= this.dwellMs) {
      this.state = 'LOCKED';
      this.onAnswer?.(count, questionId);
    }
  }

  holdProgress(ts) {
    if (this.state !== 'HOLDING' || !this.holdStart) return 0;
    return Math.min(1, (ts - this.holdStart) / this.dwellMs);
  }
}