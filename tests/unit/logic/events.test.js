import { describe, it, expect } from 'vitest';
import tuning from '../../../src/data/tuning.json';
import { createRng } from '../../../src/game/logic/rng.js';
import { generateScenario, OPTIONS, pitchArrival } from '../../../src/game/logic/scenarios.js';
import { eventsFor } from '../../../src/game/game.js';

const TYPES = Object.keys(OPTIONS);

describe('presentation events', () => {
  it('are sorted in time and lie inside the play', () => {
    for (const type of TYPES) {
      const rng = createRng(11);
      for (let i = 0; i < 50; i++) {
        const sc = generateScenario(type, rng, tuning);
        const ev = eventsFor(sc, tuning);
        for (let k = 1; k < ev.length; k++) expect(ev[k].t).toBeGreaterThanOrEqual(ev[k - 1].t);
        for (const e of ev) { expect(e.t).toBeGreaterThanOrEqual(0); expect(e.t).toBeLessThanOrEqual(sc.duration); }
      }
    }
  });

  it('pop the mitt exactly when the pitch arrives', () => {
    const sc = generateScenario('pitch', createRng(3), tuning);
    const mitt = eventsFor(sc, tuning).filter((e) => e.sound === 'mitt');
    expect(mitt).toHaveLength(1);
    expect(mitt[0].t).toBe(pitchArrival(sc.params));
  });

  it('never give the answer away before the call (crowd stays neutral)', () => {
    for (const type of TYPES) {
      const rng = createRng(5);
      for (let i = 0; i < 100; i++) {
        const sc = generateScenario(type, rng, tuning);
        for (const e of eventsFor(sc, tuning)) {
          if (e.crowd) expect(e.crowd).toBe('ooh');
          expect(['cheerSmall', 'cheerMid', 'cheerBig', 'roar', 'boo', 'aah', 'sting']).not.toContain(e.sound);
        }
      }
    }
  });
});
