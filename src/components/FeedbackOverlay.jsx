import { useEffect } from 'react';

export default function FeedbackOverlay({ feedback, onDone, advanceMs = 2000 }) {
  useEffect(() => {
    const id = setTimeout(onDone, advanceMs);
    return () => clearTimeout(id);
  }, [onDone, advanceMs]);

  const { correct, timeout, question, optionId } = feedback;
  const correctOption = question.options.find(o => o.id === question.correctOptionId);
  const selectedOption = optionId ? question.options.find(o => o.id === optionId) : null;

  return (
    <div className="feedback-overlay" role="alertdialog" aria-live="assertive">
      <div className={`feedback-card ${correct ? 'ok' : 'bad'}`}>
        <h3>
          {correct ? 'Correct ✓' : timeout ? 'Time up' : 'Incorrect'}
        </h3>
        {!correct && (
          <p>
            Correct answer: <strong>{correctOption.id} — {correctOption.text}</strong>
            {selectedOption && <> • You chose {selectedOption.id}</>}
            {timeout && <> • No answer given</>}
          </p>
        )}
        <p className="explanation">{question.explanation}</p>
      </div>
    </div>
  );
}