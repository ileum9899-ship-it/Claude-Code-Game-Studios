/**
 * Points for one call. Wrong or late calls score 0 (and reset the streak upstream).
 * @param {{correct:boolean, timeLeft:number, closeness:number, streak:number}} call
 *   timeLeft seconds remaining in the decision window; closeness 0 = on the edge, 1 = obvious;
 *   streak = correct calls in a row before this one
 * @param {object} scoring tuning.scoring
 * @param {number} decisionSeconds tuning.session.decisionSeconds
 * @returns {number}
 */
export function scoreCall({ correct, timeLeft, closeness, streak }, scoring, decisionSeconds) {
  if (!correct) return 0;
  const speed = scoring.speedBonusMax * Math.max(0, Math.min(1, timeLeft / decisionSeconds));
  const close = closeness < scoring.closeCallFraction ? scoring.closeCallBonus : 0;
  const mult = Math.min(scoring.streakMaxMultiplier, 1 + streak * scoring.streakStep);
  return Math.round((scoring.basePoints + speed + close) * mult);
}

/**
 * Final grade from accuracy (0..1). Grades are checked top-down by `min`.
 * @param {number} accuracy
 * @param {object} scoring tuning.scoring
 */
export function gradeFor(accuracy, scoring) {
  return [...scoring.grades].sort((a, b) => b.min - a.min).find((g) => accuracy >= g.min);
}
