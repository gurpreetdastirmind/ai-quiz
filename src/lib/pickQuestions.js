// Pick `count` random questions from `bank`, filtered by category.
// category === 'mixed' draws across all categories.
export function pickQuestions(bank, category, count = 5) {
  if (!Array.isArray(bank) || bank.length === 0) return [];

  const pool = category === 'mixed'
    ? [...bank]
    : bank.filter(q => q.category === category);

  // Fisher–Yates shuffle (does not mutate the source bank)
  const arr = [...pool];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }

  return arr.slice(0, Math.min(count, arr.length));
}