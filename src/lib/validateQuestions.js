// Returns an array of human-readable error strings.
// Empty array = question bank is valid.
export function validateQuestions(data) {
  const errors = [];

  if (!Array.isArray(data)) {
    return ['questions.json must be an array of question objects'];
  }

  const seenIds = new Set();

  data.forEach((q, i) => {
    const tag = q?.id ?? `#${i}`;

    if (!q || typeof q !== 'object') {
      errors.push(`${tag}: not an object`);
      return;
    }

    if (!q.id) {
      errors.push(`${tag}: missing id`);
    } else if (seenIds.has(q.id)) {
      errors.push(`${tag}: duplicate id`);
    } else {
      seenIds.add(q.id);
    }

    if (!q.category) errors.push(`${tag}: missing category`);
    if (!q.prompt) errors.push(`${tag}: missing prompt`);

    if (!Array.isArray(q.options) || q.options.length !== 4) {
      errors.push(`${tag}: must have exactly 4 options`);
    } else {
      const optionIds = new Set(q.options.map(o => o?.id));
      if (optionIds.size !== 4) {
        errors.push(`${tag}: option ids must be unique`);
      }
      if (q.options.some(o => !o || !o.id || !o.text)) {
        errors.push(`${tag}: every option needs id and text`);
      }
      if (!optionIds.has(q.correctOptionId)) {
        errors.push(`${tag}: correctOptionId "${q.correctOptionId}" not found in options`);
      }
    }

    if (!q.explanation) errors.push(`${tag}: missing explanation`);
  });

  return errors;
}