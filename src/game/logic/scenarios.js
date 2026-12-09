/**
 * Play generation. Each scenario is plain data: geometry/timing params, the
 * calls offered, and the correct call. The correct call is always computed by
 * rules.js from the same geometry the renderer animates — never set directly.
 */
import * as rules from './rules.js';

/** Call ids offered per scenario type. Labels live in src/data/calls.js. */
export const OPTIONS = {
  pitch: ['strike', 'ball'],
  checkSwing: ['swing', 'noSwing'],
  homePlay: ['out', 'safe'],
  fairFoul: ['fair', 'foul'],
  homeRunFoul: ['homeRun', 'foul'],
  interference: ['batterInt', 'catcherInt', 'noInt'],
};

export const PITCH_WINDUP = 0.9;
const CATCH_Z = -0.75;

/**
 * Ball position for a pitch as a function of z (shared by rules and renderer).
 * @param {{release:{x:number,y:number,z:number}, cross:{x:number,y:number}, arc:number}} p
 */
export function pitchPathAtZ(p) {
  return (z) => {
    const s = (p.release.z - z) / p.release.z;
    return {
      x: p.release.x + (p.cross.x - p.release.x) * s,
      y: p.release.y + (p.cross.y - p.release.y) * s + p.arc * s * (1 - s),
      z,
    };
  };
}

/**
 * Signed distance (m) from the ball to the zone at its closest point over the
 * plate: <= 0 means it touched the zone (strike).
 */
export function pitchZoneMargin(p, field, samples = 9) {
  const path = pitchPathAtZ(p);
  const r = field.ballRadius;
  let best = Infinity;
  for (let i = 0; i < samples; i++) {
    const b = path((field.plateDepth * i) / (samples - 1));
    const dx = Math.abs(b.x) - (field.plateWidth / 2 + r);
    const dy = Math.max(p.zone.bottom - r - b.y, b.y - (p.zone.top + r));
    best = Math.min(best, Math.max(dx, dy));
  }
  return best;
}

function makePitch(rng, t, wantStrike, closeOnly = true) {
  const { pitch, field } = t;
  const zone = {
    bottom: rng.range(pitch.zoneBottomMin, pitch.zoneBottomMax),
    top: rng.range(pitch.zoneTopMin, pitch.zoneTopMax),
  };
  const r = field.ballRadius;
  const halfW = field.plateWidth / 2 + r;
  const offset = (wantStrike ? -1 : 1) * rng.range(0.005, pitch.edgeMargin) * (closeOnly ? 1 : 2.5);
  let cross;
  const edge = rng.pick(['in', 'out', 'high', 'low']);
  const midY = (zone.bottom + zone.top) / 2;
  if (edge === 'in' || edge === 'out') {
    const sign = edge === 'in' ? 1 : -1; // + = third-base side
    cross = { x: sign * (halfW + offset), y: midY + rng.range(-0.15, 0.15) };
  } else if (edge === 'high') {
    cross = { x: rng.range(-0.12, 0.12), y: zone.top + r + offset };
  } else {
    cross = { x: rng.range(-0.12, 0.12), y: zone.bottom - r - offset };
  }
  const p = {
    release: { x: rng.range(-0.6, -0.35), y: pitch.releaseY, z: pitch.releaseZ },
    cross,
    zone,
    arc: pitch.arc,
    speed: rng.range(pitch.speedMin, pitch.speedMax),
    edge,
  };
  // The arc term shifts y slightly between plate planes; nudge until the computed
  // margin has the intended sign so plays stay close but well-defined.
  for (let i = 0; i < 6 && (pitchZoneMargin(p, field) <= 0) !== wantStrike; i++) {
    if (edge === 'high') p.cross.y += wantStrike ? -0.01 : 0.01;
    else if (edge === 'low') p.cross.y += wantStrike ? 0.01 : -0.01;
    else p.cross.x += (wantStrike ? -0.01 : 0.01) * Math.sign(p.cross.x);
  }
  return p;
}

/** Arrival time (s from play start) of a pitch at the catcher's mitt. */
export function pitchArrival(p) {
  return PITCH_WINDUP + (p.release.z - CATCH_Z) / p.speed;
}

const generators = {
  pitch(rng, t) {
    const p = makePitch(rng, t, rng.chance(0.5));
    const margin = pitchZoneMargin(p, t.field);
    const strike = rules.isStrike(pitchPathAtZ(p), p.zone, t.field);
    return {
      params: p,
      truth: strike ? 'strike' : 'ball',
      closeness: Math.min(1, Math.abs(margin) / t.pitch.edgeMargin),
      callableAt: pitchArrival(p),
      duration: pitchArrival(p) + 0.8,
      evidence: { kind: 'zone', marginCm: margin * 100, edge: p.edge },
    };
  },

  checkSwing(rng, t) {
    const p = makePitch(rng, t, false, false);
    const swing = rng.chance(0.5);
    const delta = rng.range(3, t.checkSwing.angleMarginDeg);
    p.swing = {
      start: pitchArrival(p) - 0.32,
      maxAngle: t.checkSwing.thresholdDeg + (swing ? delta : -delta),
    };
    const offered = rules.isSwing(p.swing.maxAngle, t.checkSwing.thresholdDeg);
    return {
      params: p,
      truth: offered ? 'swing' : 'noSwing',
      closeness: Math.min(1, delta / t.checkSwing.angleMarginDeg),
      callableAt: pitchArrival(p) + 0.35,
      duration: pitchArrival(p) + 1.0,
      evidence: { kind: 'swing', angle: p.swing.maxAngle, threshold: t.checkSwing.thresholdDeg },
    };
  },

  homePlay(rng, t) {
    const h = t.homePlay;
    const startDist = h.runSpeed * rng.range(2.0, 2.4);
    const touchTime = 0.3 + startDist / h.runSpeed;
    const wantOut = rng.chance(0.5);
    const delta = rng.range(h.timingMarginMin, h.timingMarginMax);
    const p = {
      startDist,
      runSpeed: h.runSpeed,
      touchTime,
      tagTime: touchTime + (wantOut ? -delta : delta),
      tagConnects: !rng.chance(h.missedTagChance),
      throwFrom: { x: rng.range(-25, 5), y: 1.8, z: rng.range(45, 60) },
    };
    p.catchTime = p.tagTime - rng.range(0.18, 0.3);
    const out = rules.isOutAtHome(p);
    return {
      params: p,
      truth: out ? 'out' : 'safe',
      closeness: p.tagConnects ? Math.min(1, delta / h.timingMarginMax) : 1,
      callableAt: Math.max(touchTime, p.tagTime) + 0.1,
      duration: Math.max(touchTime, p.tagTime) + 0.9,
      slowMo: h.slowMo,
      evidence: { kind: 'timing', diffMs: (p.tagTime - touchTime) * 1000, tagConnects: p.tagConnects },
    };
  },

  fairFoul(rng, t) {
    const f = t.fairFoul;
    const side = rng.pick([1, -1]); // +1 third-base line, -1 first-base line
    const ground = rng.chance(f.groundBallChance);
    const along = ground ? t.field.baseDistance : rng.range(f.landingDistMin, f.landingDistMax);
    const threshold = t.field.foulLineHalfWidth + t.field.ballRadius;
    const wantFair = rng.chance(0.5);
    const u = rng.range(0.02, f.lineMargin);
    const perp = threshold + (wantFair ? -u : u); // + = foul side
    const point = linePoint(side, along, perp);
    const fair = rules.isFair(point.x, point.z, t.field);
    const flight = ground ? along / rng.range(28, 34) : rng.range(2.4, 3.4);
    return {
      params: { side, ground, point, along, flight, hitTime: 0.7, apex: ground ? 0 : rng.range(9, 20) },
      truth: fair ? 'fair' : 'foul',
      closeness: Math.min(1, u / f.lineMargin),
      callableAt: 0.7 + flight,
      duration: 0.7 + flight * (ground ? 1.6 : 1.35),
      evidence: { kind: 'line', perpCm: (perp - threshold) * 100, ground },
    };
  },

  homeRunFoul(rng, t) {
    const h = t.homeRunFoul;
    const side = rng.pick([1, -1]);
    const threshold = t.field.foulPoleRadius + t.field.ballRadius;
    const wantHr = rng.chance(0.5);
    const u = rng.range(0.03, h.poleMargin);
    const perp = threshold + (wantHr ? -u : u);
    const D = t.field.fenceDistance;
    const cross = linePoint(side, Math.sqrt(D * D - perp * perp), perp);
    cross.y = t.field.fenceHeight + rng.range(h.clearHeightMin, h.clearHeightMax);
    // Parabola y(u) = 1 + a·u − b·u² through (D, cross.y) and (1.2D, landingHeight).
    const L = 1.2 * D;
    const b = ((cross.y - 1) * L - (h.landingHeight - 1) * D) / (D * D * L - L * L * D);
    const a = (cross.y - 1 + b * D * D) / D;
    const flight = rng.range(3.4, 4.2);
    const hr = rules.isHomeRunNotFoul(cross.x, cross.z, t.field);
    return {
      params: { side, cross, a, b, D, flight, hitTime: 0.7 },
      truth: hr ? 'homeRun' : 'foul',
      closeness: Math.min(1, u / h.poleMargin),
      callableAt: 0.7 + flight,
      duration: 0.7 + flight * 1.25,
      evidence: { kind: 'pole', perpCm: (perp - threshold) * 100 },
    };
  },

  interference(rng, t) {
    const i = t.interference;
    const catcherSide = rng.chance(i.catcherChance);
    const p = makePitch(rng, t, catcherSide, false);
    const arrival = pitchArrival(p);
    if (catcherSide) {
      const contact = rng.chance(0.5);
      const gap = (contact ? -1 : 1) * rng.range(0.008, i.mittMarginMax);
      p.subtype = 'catcher';
      p.mittGap = gap;
      p.swing = { start: arrival - 0.3, maxAngle: 170 };
      const hit = rules.isCatcherInterference(gap);
      return {
        params: p,
        truth: hit ? 'catcherInt' : 'noInt',
        closeness: Math.min(1, Math.abs(gap) / i.mittMarginMax),
        callableAt: arrival + 0.3,
        duration: arrival + 1.0,
        evidence: { kind: 'mitt', gapCm: gap * 100 },
      };
    }
    const lane = t.field.throwLaneHalfWidth;
    const into = rng.chance(0.5);
    const u = rng.range(0.03, i.batterStepMargin);
    p.subtype = 'batter';
    p.batterInnerX = lane + (into ? -u : u);
    p.throwTime = arrival + 0.65;
    const blocked = rules.isBatterInterference(p.batterInnerX, t.field);
    return {
      params: p,
      truth: blocked ? 'batterInt' : 'noInt',
      closeness: Math.min(1, u / i.batterStepMargin),
      callableAt: p.throwTime + 0.4,
      duration: p.throwTime + 1.3,
      evidence: { kind: 'lane', overlapCm: (lane - p.batterInnerX) * 100 },
    };
  },
};

/**
 * Ground point at `along` metres down a foul line, offset `perp` metres
 * perpendicular to it (+ = foul side).
 * @param {1|-1} side +1 third-base line (+x), -1 first-base line (-x)
 */
export function linePoint(side, along, perp) {
  return { x: (side * (along + perp)) / Math.SQRT2, z: (along - perp) / Math.SQRT2 };
}

/**
 * Create one play.
 * @param {string} type key of OPTIONS
 * @param {ReturnType<import('./rng.js').createRng>} rng
 * @param {object} tuning parsed src/data/tuning.json
 */
export function generateScenario(type, rng, tuning) {
  const gen = generators[type];
  if (!gen) throw new Error(`unknown scenario type: ${type}`);
  return { type, options: OPTIONS[type], slowMo: 1, ...gen(rng, tuning) };
}

/** Pick the next play type by tuning.session.typeWeights and generate it. */
export function nextScenario(rng, tuning) {
  return generateScenario(rng.weighted(tuning.session.typeWeights), rng, tuning);
}
