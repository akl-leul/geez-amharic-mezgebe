/** SM-2 spaced repetition (Wozniak 1990). grade: 0 again, 3 hard, 4 good, 5 easy. Interval in days. */
export interface CardState { ease: number; interval: number; reps: number }

export function sm2(card: CardState, grade: 0 | 3 | 4 | 5): CardState {
  if (grade < 3) return { ease: Math.max(1.3, card.ease - 0.2), interval: 0, reps: 0 };
  const reps = card.reps + 1;
  const interval = reps === 1 ? 1 : reps === 2 ? 6 : Math.round(card.interval * card.ease);
  const ease = Math.max(1.3, card.ease + (0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02)));
  return { ease, interval, reps };
}
