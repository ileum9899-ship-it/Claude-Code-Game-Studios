import { describe, it, expect } from 'vitest';
import tuning from '../../../src/data/tuning.json';
import { scoreCall, gradeFor } from '../../../src/game/logic/scoring.js';

const s = tuning.scoring;
const D = tuning.session.decisionSeconds;

describe('scoreCall', () => {
  it('wrong call scores zero', () => {
    expect(scoreCall({ correct: false, timeLeft: D, closeness: 0, streak: 5 }, s, D)).toBe(0);
  });
  it('slow obvious call with no streak = base points', () => {
    expect(scoreCall({ correct: true, timeLeft: 0, closeness: 1, streak: 0 }, s, D)).toBe(s.basePoints);
  });
  it('instant close call adds both bonuses', () => {
    expect(scoreCall({ correct: true, timeLeft: D, closeness: 0, streak: 0 }, s, D))
      .toBe(s.basePoints + s.speedBonusMax + s.closeCallBonus);
  });
  it('streak multiplier is capped', () => {
    expect(scoreCall({ correct: true, timeLeft: 0, closeness: 1, streak: 1000 }, s, D))
      .toBe(Math.round(s.basePoints * s.streakMaxMultiplier));
  });
});

describe('gradeFor', () => {
  it('maps accuracy to the highest grade reached', () => {
    expect(gradeFor(1, s).label).toBe('S');
    expect(gradeFor(0.8, s).label).toBe('A');
    expect(gradeFor(0, s).label).toBe('C');
  });
});
