import { describe, it, expect } from 'vitest';
import tuning from '../../../src/data/tuning.json';
import { createRng } from '../../../src/game/logic/rng.js';
import { generateScenario, OPTIONS, pitchPathAtZ, pitchZoneMargin } from '../../../src/game/logic/scenarios.js';
import { sampleScenario } from '../../../src/game/logic/kinematics.js';
import * as rules from '../../../src/game/logic/rules.js';

const TYPES = Object.keys(OPTIONS);
const N = 300;

describe('scenario generation', () => {
  it('is deterministic for a seed', () => {
    for (const type of TYPES) {
      const a = generateScenario(type, createRng(42), tuning);
      const b = generateScenario(type, createRng(42), tuning);
      expect(a).toEqual(b);
    }
  });

  it('truth is always one of the offered calls, and both outcomes occur', () => {
    for (const type of TYPES) {
      const rng = createRng(7);
      const seen = new Set();
      for (let i = 0; i < N; i++) {
        const sc = generateScenario(type, rng, tuning);
        expect(sc.options).toContain(sc.truth);
        expect(sc.closeness).toBeGreaterThanOrEqual(0);
        expect(sc.closeness).toBeLessThanOrEqual(1);
        expect(sc.callableAt).toBeLessThan(sc.duration);
        seen.add(sc.truth);
      }
      expect(seen.size).toBeGreaterThanOrEqual(2);
    }
  });

  it('pitch truth matches the zone margin of the rendered path', () => {
    const rng = createRng(11);
    for (let i = 0; i < N; i++) {
      const sc = generateScenario('pitch', rng, tuning);
      const margin = pitchZoneMargin(sc.params, tuning.field);
      expect(sc.truth === 'strike').toBe(margin <= 0);
      expect(sc.truth === 'strike').toBe(rules.isStrike(pitchPathAtZ(sc.params), sc.params.zone, tuning.field));
    }
  });

  it('check-swing pitches are always outside the zone, so the swing decides', () => {
    const rng = createRng(3);
    for (let i = 0; i < N; i++) {
      const sc = generateScenario('checkSwing', rng, tuning);
      expect(pitchZoneMargin(sc.params, tuning.field)).toBeGreaterThan(0);
    }
  });

  it('fair/foul truth matches where the animated ball is at the judgement time', () => {
    const rng = createRng(5);
    for (let i = 0; i < N; i++) {
      const sc = generateScenario('fairFoul', rng, tuning);
      const b = sampleScenario(sc, sc.callableAt);
      expect(sc.truth === 'fair').toBe(rules.isFair(b.ball.x, b.ball.z, tuning.field));
    }
  });

  it('home-run ball actually clears the fence where it is judged', () => {
    const rng = createRng(9);
    for (let i = 0; i < N; i++) {
      const sc = generateScenario('homeRunFoul', rng, tuning);
      const b = sampleScenario(sc, sc.callableAt).ball;
      expect(Math.hypot(b.x, b.z)).toBeCloseTo(tuning.field.fenceDistance, 3);
      expect(b.y).toBeGreaterThan(tuning.field.fenceHeight);
      expect(sc.truth === 'homeRun').toBe(rules.isHomeRunNotFoul(b.x, b.z, tuning.field));
    }
  });

  it('rejects unknown types', () => {
    expect(() => generateScenario('balk', createRng(1), tuning)).toThrow();
  });
});
