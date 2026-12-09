import { describe, it, expect } from 'vitest';
import tuning from '../../../src/data/tuning.json';
import * as rules from '../../../src/game/logic/rules.js';
import { pitchPathAtZ } from '../../../src/game/logic/scenarios.js';

const field = tuning.field;
const zone = { bottom: 0.5, top: 1.05 };
const straight = (x, y) => pitchPathAtZ({ release: { x, y, z: 17 }, cross: { x, y }, arc: 0 });

describe('strike zone', () => {
  const edgeX = field.plateWidth / 2 + field.ballRadius;
  it('ball grazing the outside edge is a strike (any part of the ball)', () => {
    expect(rules.isStrike(straight(edgeX - 0.001, 0.8), zone, field)).toBe(true);
  });
  it('ball fully outside the edge is a ball', () => {
    expect(rules.isStrike(straight(edgeX + 0.001, 0.8), zone, field)).toBe(false);
  });
  it('ball touching the bottom of the zone is a strike, just under is a ball', () => {
    expect(rules.isStrike(straight(0, zone.bottom - field.ballRadius + 0.001), zone, field)).toBe(true);
    expect(rules.isStrike(straight(0, zone.bottom - field.ballRadius - 0.001), zone, field)).toBe(false);
  });
  it('ball that clips the front of the plate only is still a strike', () => {
    // Crosses the zone edge at the front of the plate, outside by the back tip.
    const path = (z) => ({ x: edgeX - 0.01 + (field.plateDepth - z) * 0.2, y: 0.8, z });
    expect(rules.isStrike(path, zone, field)).toBe(true);
  });
});

describe('check swing', () => {
  it('uses the threshold inclusively', () => {
    expect(rules.isSwing(45, 45)).toBe(true);
    expect(rules.isSwing(44.9, 45)).toBe(false);
  });
});

describe('play at home', () => {
  it('tag before touch is out', () => {
    expect(rules.isOutAtHome({ tagTime: 1.0, touchTime: 1.02, tagConnects: true })).toBe(true);
  });
  it('touch before tag is safe', () => {
    expect(rules.isOutAtHome({ tagTime: 1.02, touchTime: 1.0, tagConnects: true })).toBe(false);
  });
  it('missed tag is safe even if early', () => {
    expect(rules.isOutAtHome({ tagTime: 0.5, touchTime: 1.0, tagConnects: false })).toBe(false);
  });
});

describe('fair / foul', () => {
  const t = field.foulLineHalfWidth + field.ballRadius;
  const at = (side, along, perp) => ({ x: (side * (along + perp)) / Math.SQRT2, z: (along - perp) / Math.SQRT2 });
  it('ball on the chalk line is fair on both lines', () => {
    for (const side of [1, -1]) {
      const p = at(side, 50, t - 0.001);
      expect(rules.isFair(p.x, p.z, field)).toBe(true);
    }
  });
  it('ball clear of the line is foul', () => {
    const p = at(-1, 50, t + 0.001);
    expect(rules.isFair(p.x, p.z, field)).toBe(false);
  });
  it('foulLineDistance is signed (negative inside fair territory)', () => {
    expect(rules.foulLineDistance(0, 10)).toBeLessThan(0);
    expect(rules.foulLineDistance(10, 0)).toBeGreaterThan(0);
  });
});

describe('home run / foul', () => {
  const t = field.foulPoleRadius + field.ballRadius;
  it('ball touching the foul pole is a home run', () => {
    const along = 100, perp = t - 0.001;
    expect(rules.isHomeRunNotFoul((along + perp) / Math.SQRT2, (along - perp) / Math.SQRT2, field)).toBe(true);
  });
  it('ball outside the pole is foul', () => {
    const along = 100, perp = t + 0.01;
    expect(rules.isHomeRunNotFoul((along + perp) / Math.SQRT2, (along - perp) / Math.SQRT2, field)).toBe(false);
  });
});

describe('interference', () => {
  it('catcher interference only on contact', () => {
    expect(rules.isCatcherInterference(0)).toBe(true);
    expect(rules.isCatcherInterference(0.005)).toBe(false);
  });
  it('batter interference when the body enters the throwing lane', () => {
    expect(rules.isBatterInterference(field.throwLaneHalfWidth - 0.01, field)).toBe(true);
    expect(rules.isBatterInterference(field.throwLaneHalfWidth + 0.01, field)).toBe(false);
  });
});
