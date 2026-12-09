/**
 * Pure animation sampling: scenario + time -> positions of everything on the
 * field. The renderer only copies these numbers onto meshes, so what the player
 * sees is exactly the geometry rules.js judged.
 */
import { pitchPathAtZ, pitchArrival, PITCH_WINDUP, linePoint } from './scenarios.js';

const CATCH_Z = -0.75;
const MITT_HOME = { x: 0, y: 0.75, z: CATCH_Z };
const SECOND_BASE = { x: 0, y: 1.6, z: 38.8 };
const CATCHER_AT_PLATE = { x: 0.7, z: 0.5 };

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, s) => a + (b - a) * s;
const lerp3 = (a, b, s) => ({ x: lerp(a.x, b.x, s), y: lerp(a.y, b.y, s), z: lerp(a.z, b.z, s) });
const smooth = (s) => s * s * (3 - 2 * s);

/** Bat rotation (deg) for a swing: rise to maxAngle, hold, settle back. */
export function batAngleAt(swing, t) {
  if (!swing) return 0;
  const dt = t - swing.start;
  if (dt <= 0) return 0;
  const full = swing.maxAngle >= 120;
  const rise = full ? 0.22 : 0.14;
  if (dt < rise) return swing.maxAngle * smooth(dt / rise);
  if (full) return swing.maxAngle;
  if (dt < rise + 0.12) return swing.maxAngle;
  return lerp(swing.maxAngle, 8, smooth(clamp01((dt - rise - 0.12) / 0.35)));
}

function baseState() {
  return {
    ball: { x: 0, y: -5, z: 0, visible: false },
    batAngle: 0,
    batterInnerX: 0.55,
    batterVisible: true,
    catcher: { x: 0, z: -0.55, stance: 'crouch' },
    mitt: { ...MITT_HOME },
    runner: { x: 0, z: 0, slide: 0, visible: false },
    pitcherThrowing: false,
  };
}

function samplePitch(sc, t, st) {
  const p = sc.params;
  const path = pitchPathAtZ(p);
  const arrival = pitchArrival(p);
  const catchPoint = path(CATCH_Z);
  st.pitcherThrowing = t < PITCH_WINDUP;
  if (t < PITCH_WINDUP) {
    st.ball = { ...path(p.release.z), visible: true };
  } else if (t < arrival) {
    st.ball = { ...path(p.release.z - p.speed * (t - PITCH_WINDUP)), visible: true };
  } else {
    st.ball = { ...catchPoint, visible: true };
  }
  const reach = smooth(clamp01((t - (arrival - 0.35)) / 0.3));
  st.mitt = lerp3(MITT_HOME, { x: catchPoint.x, y: catchPoint.y, z: CATCH_Z }, reach);
  st.batAngle = batAngleAt(p.swing, t);
  return arrival;
}

function sampleInterference(sc, t, st) {
  const p = sc.params;
  const arrival = samplePitch(sc, t, st);
  if (p.subtype === 'catcher') {
    // Mitt lunges forward as the bat crosses; its front edge reaches z = -mittGap
    // relative to the bat's sweep line (z = 0). gap <= 0 means it met the bat.
    const peak = p.swing.start + 0.16;
    const lunge = Math.max(0, 1 - Math.abs(t - peak) / 0.18);
    const frontZ = lerp(CATCH_Z + 0.1, -p.mittGap, smooth(lunge));
    st.mitt = { x: st.mitt.x, y: lerp(st.mitt.y, 0.95, lunge), z: frontZ - 0.1 };
    return;
  }
  const step = smooth(clamp01((t - (arrival - 0.1)) / 0.4));
  st.batterInnerX = lerp(0.55, p.batterInnerX, step);
  if (t > arrival + 0.25) st.catcher.stance = 'stand';
  if (t > p.throwTime) {
    st.catcher.stance = 'throw';
    const s = clamp01((t - p.throwTime) / 1.1);
    const from = { x: 0, y: 1.7, z: -0.5 };
    st.ball = { ...lerp3(from, SECOND_BASE, s), visible: true };
    st.ball.y += 1.2 * s * (1 - s) * 4;
  } else if (t > arrival + 0.25) {
    st.ball = { x: 0.05, y: 1.5, z: -0.55, visible: true };
  }
}

function sampleHomePlay(sc, t, st) {
  const p = sc.params;
  const along = Math.max(-0.8, p.startDist - p.runSpeed * Math.max(0, t - 0.3));
  const runnerPos = linePoint(1, Math.max(along, -0.8), 0.55);
  st.runner = { x: runnerPos.x, z: runnerPos.z, slide: along < 2.6 ? 1 : 0, visible: true };
  st.batterVisible = false;
  st.catcher = { x: CATCHER_AT_PLATE.x, z: CATCHER_AT_PLATE.z, stance: 'stand' };
  const flight = 1.3;
  const catchPos = { x: CATCHER_AT_PLATE.x - 0.2, y: 1.1, z: CATCHER_AT_PLATE.z + 0.4 };
  if (t < p.catchTime - flight) {
    st.ball.visible = false;
    st.mitt = catchPos;
  } else if (t < p.catchTime) {
    const s = (t - (p.catchTime - flight)) / flight;
    const b = lerp3(p.throwFrom, catchPos, s);
    b.y += 4 * 3 * s * (1 - s);
    st.ball = { ...b, visible: true };
    st.mitt = catchPos;
  } else {
    // Sweep the mitt to the runner's leading foot for the tag (above it on a miss).
    const tagTarget = linePoint(1, Math.max(p.startDist - p.runSpeed * (p.tagTime - 0.3), -0.8), 0.55);
    const target = { x: tagTarget.x, y: p.tagConnects ? 0.15 : 0.6, z: tagTarget.z };
    const s = smooth(clamp01((t - p.catchTime) / Math.max(0.05, p.tagTime - p.catchTime)));
    st.mitt = lerp3(catchPos, target, s);
    st.catcher.stance = s > 0.3 ? 'tag' : 'stand';
    st.ball = { ...st.mitt, visible: true };
  }
}

function sampleFairFoul(sc, t, st) {
  const p = sc.params;
  st.batAngle = batAngleAt({ start: p.hitTime - 0.15, maxAngle: 170 }, t);
  if (t < p.hitTime) return;
  const L = Math.hypot(p.point.x, p.point.z);
  const dir = { x: p.point.x / L, z: p.point.z / L };
  const s = (t - p.hitTime) / p.flight; // 1 at the judgement point
  const u = L * s;
  let y;
  if (p.ground) {
    y = 0.0373;
  } else if (s <= 1) {
    y = 1 * (1 - s) + 4 * p.apex * s * (1 - s) + 0.0373;
  } else {
    const k = (s - 1) / 0.15;
    y = 0.0373 + (k < 1 ? 1.6 * Math.sin(Math.PI * k) : 0);
  }
  st.ball = { x: dir.x * u, y, z: dir.z * u, visible: true };
}

function sampleHomeRunFoul(sc, t, st) {
  const p = sc.params;
  st.batAngle = batAngleAt({ start: p.hitTime - 0.15, maxAngle: 170 }, t);
  if (t < p.hitTime) return;
  const u = Math.min(1.2 * p.D, (p.D * (t - p.hitTime)) / p.flight);
  const dir = { x: p.cross.x / p.D, z: p.cross.z / p.D };
  st.ball = { x: dir.x * u, y: 1 + p.a * u - p.b * u * u, z: dir.z * u, visible: true };
}

const samplers = {
  pitch: samplePitch,
  checkSwing: samplePitch,
  interference: sampleInterference,
  homePlay: sampleHomePlay,
  fairFoul: sampleFairFoul,
  homeRunFoul: sampleHomeRunFoul,
};

/**
 * Field state for a scenario at time t (seconds from play start).
 * @param {object} scenario from generateScenario
 * @param {number} t
 */
export function sampleScenario(scenario, t) {
  const st = baseState();
  samplers[scenario.type](scenario, t, st);
  return st;
}
