// Single source of truth for phases, timer, answers and scoring.

export const initialState = {
  phase: 'WELCOME',         // WELCOME | CALIBRATION | QUESTION | LOCKED_FEEDBACK | RESULTS
   student: null,  
  category: null,
  questions: [],
  index: 0,
  answers: [],              // { questionId, selectedId|null, correct, timeout }
  score: 0,
  startedAt: null,
  deadline: null,
  lockedQuestionId: null,
  feedback: null
};

const QUESTION_TIME_MS = 15000;
const POINTS_PER_CORRECT = 10;

export function quizReducer(state, action) {
  switch (action.type) {
    case 'SELECT_CATEGORY':
      return { ...state, category: action.category };

    case 'SET_STUDENT':
      return { ...state, student: action.student };
    case 'START_CALIBRATION':
      return { ...state, phase: 'CALIBRATION' };

    case 'START_QUIZ': {
      const { questions, now } = action;
      if (!questions || questions.length === 0) {
        console.warn('START_QUIZ called with no questions');
        return state;
      }
      return {
        ...state,
        phase: 'QUESTION',
        questions,
        index: 0,
        answers: [],
        score: 0,
        startedAt: now,
        deadline: now + QUESTION_TIME_MS,
        lockedQuestionId: questions[0].id,
        feedback: null
      };
    }

    case 'SUBMIT_ANSWER': {
      if (state.phase !== 'QUESTION') return state;

      const q = state.questions[state.index];
      if (!q || action.questionId !== q.id) return state; // stale question id

      // Race guard: a submission arriving at/after the deadline becomes a timeout.
      if (action.now >= state.deadline) {
        return quizReducer(state, { type: 'TIMEOUT', now: action.now });
      }

      const correct = action.optionId === q.correctOptionId;
      return {
        ...state,
        phase: 'LOCKED_FEEDBACK',
        score: state.score + (correct ? POINTS_PER_CORRECT : 0),
        answers: [
          ...state.answers,
          {
            questionId: q.id,
            selectedId: action.optionId,
            correct,
            timeout: false
          }
        ],
        feedback: {
          correct,
          timeout: false,
          optionId: action.optionId,
          question: q
        }
      };
    }

    case 'TIMEOUT': {
      if (state.phase !== 'QUESTION') return state;
      const q = state.questions[state.index];
      if (!q) return state;

      return {
        ...state,
        phase: 'LOCKED_FEEDBACK',
        answers: [
          ...state.answers,
          {
            questionId: q.id,
            selectedId: null,
            correct: false,
            timeout: true
          }
        ],
        feedback: {
          correct: false,
          timeout: true,
          optionId: null,
          question: q
        }
      };
    }

    case 'NEXT_QUESTION': {
      const next = state.index + 1;
      if (next >= state.questions.length) {
        return {
          ...state,
          phase: 'RESULTS',
          deadline: null,
          lockedQuestionId: null
        };
      }
      return {
        ...state,
        phase: 'QUESTION',
        index: next,
        feedback: null,
        deadline: action.now + QUESTION_TIME_MS,
        lockedQuestionId: state.questions[next].id
      };
    }

    case 'RESET':
      return { ...initialState };

    default:
      return state;
  }
}