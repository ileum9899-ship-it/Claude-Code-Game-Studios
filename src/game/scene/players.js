/**
 * Jointed low-poly humans (rigid parts with pivots at the joints), posed per
 * state, with two-bone arm IK so hands reach the bat and the mitt.
 * Poses ease toward their targets (cross-fade) by 1 - exp(-k*dt).
 */
import * as THREE from 'three';
import { jerseyTexture, radialTexture } from './textures.js';

const UPPER_ARM = 0.29, FOREARM = 0.27, THIGH = 0.44, SHIN = 0.44;
const std = (p) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...p });
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const DOWN = new THREE.Vector3(0, -1, 0);

function limb(len, r0, r1, mat) {
  const g = new THREE.CylinderGeometry(r1, r0, len, 8);
  g.translate(0, -len / 2, 0);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true;
  return m;
}

/**
 * A humanoid. Root origin at the feet, facing local +z.
 * @param {THREE.WebGLRenderer} renderer
 * @param {{jersey:string, trim:string, number:number, pants:number, skin:number, hat:'helmet'|'cap'|'mask', gear?:boolean}} look
 */
export class Humanoid {
  constructor(renderer, look) {
    const skin = std({ color: look.skin ?? 0xc98d6a });
    const jersey = std({ map: jerseyTexture(renderer, { base: look.jersey, trim: look.trim, number: look.number }) });
    const pants = std({ color: look.pants ?? 0xe9e9e4 });
    const dark = std({ color: 0x1b1d22, roughness: 0.6 });
    const hatMat = std({ color: look.hatColor ?? 0x1f3f7a, roughness: 0.45, metalness: 0.1 });

    this.root = new THREE.Group();
    this.hips = new THREE.Group();
    this.hips.position.y = 0.95;
    this.root.add(this.hips);
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.22), pants);
    pelvis.castShadow = true;
    this.hips.add(pelvis);

    this.spine = new THREE.Group();
    this.spine.position.y = 0.08;
    this.hips.add(this.spine);
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.5, 10), jersey);
    chest.position.y = 0.26;
    chest.scale.z = 0.7;
    chest.castShadow = true;
    this.spine.add(chest);
    if (look.gear) {
      const protector = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.46, 0.08), dark);
      protector.position.set(0, 0.27, 0.13);
      this.spine.add(protector);
    }

    this.neck = new THREE.Group();
    this.neck.position.y = 0.55;
    this.spine.add(this.neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 10), skin);
    head.position.y = 0.1;
    head.castShadow = true;
    this.neck.add(head);
    if (look.hat === 'helmet' || look.hat === 'mask') {
      const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), hatMat);
      helmet.position.y = 0.12;
      this.neck.add(helmet);
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.12), hatMat);
      flap.position.set(look.hat === 'helmet' ? 0.11 : 0, 0.07, 0);
      if (look.hat === 'helmet') this.neck.add(flap);
      if (look.hat === 'mask') {
        const mask = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 16), dark);
        mask.position.set(0, 0.09, 0.12);
        this.neck.add(mask);
        const bars = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.13, 0.02), new THREE.MeshStandardMaterial({ color: 0x111111, transparent: true, opacity: 0.6 }));
        bars.position.set(0, 0.09, 0.13);
        this.neck.add(bars);
      }
    } else {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.122, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), hatMat);
      cap.position.y = 0.13;
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.012, 14, 1, false, -Math.PI / 2, Math.PI), hatMat);
      brim.position.set(0, 0.13, 0.09);
      this.neck.add(cap, brim);
    }

    this.arms = {};
    for (const side of ['L', 'R']) {
      const sx = side === 'L' ? 1 : -1;
      const shoulder = new THREE.Group();
      shoulder.position.set(0.21 * sx, 0.46, 0);
      this.spine.add(shoulder);
      shoulder.add(limb(UPPER_ARM, 0.055, 0.05, jersey));
      const elbow = new THREE.Group();
      elbow.position.y = -UPPER_ARM;
      shoulder.add(elbow);
      elbow.add(limb(FOREARM, 0.045, 0.04, skin));
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), look.gloves ? dark : skin);
      hand.position.y = -FOREARM;
      elbow.add(hand);
      this.arms[side] = { shoulder, elbow, hand };
    }
    this.legs = {};
    for (const side of ['L', 'R']) {
      const sx = side === 'L' ? 1 : -1;
      const hip = new THREE.Group();
      hip.position.set(0.1 * sx, -0.06, 0);
      this.hips.add(hip);
      hip.add(limb(THIGH, 0.085, 0.07, pants));
      const knee = new THREE.Group();
      knee.position.y = -THIGH;
      hip.add(knee);
      knee.add(limb(SHIN, 0.065, 0.05, look.gear ? dark : pants));
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.24), dark);
      foot.position.set(0, -SHIN - 0.01, 0.06);
      foot.castShadow = true;
      knee.add(foot);
      this.legs[side] = { hip, knee, foot };
    }

    // Contact shadow so nobody floats.
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: radialTexture('rgba(0,0,0,0.5)'), transparent: true, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2;
    this.blob.scale.set(0.9, 0.9, 1);
    this.blob.renderOrder = 1;

    this.pose = {};
  }

  addTo(scene) { scene.add(this.root, this.blob); return this; }

  set visible(v) { this.root.visible = v; this.blob.visible = v; }

  /**
   * Ease joints toward a target pose. Keys: hipsY, hipsX, hipsZ, hipH (hips height),
   * spineX, spineY, spineZ, neckX, neckY, [LR]hipX/Z, [LR]knee, [LR]shX/Z, [LR]elbow.
   */
  applyPose(target, dt, k = 14) {
    const a = dt <= 0 ? 1 : 1 - Math.exp(-k * dt);
    for (const key in target) {
      const cur = this.pose[key] ?? target[key];
      this.pose[key] = cur + (target[key] - cur) * a;
    }
    const p = (k2, d = 0) => this.pose[k2] ?? d;
    this.hips.position.y = p('hipH', 0.95);
    this.hips.rotation.set(p('hipsX'), p('hipsY'), p('hipsZ'));
    this.spine.rotation.set(p('spineX'), p('spineY'), p('spineZ'));
    this.neck.rotation.set(p('neckX'), p('neckY'), 0);
    for (const s of ['L', 'R']) {
      this.legs[s].hip.rotation.set(p(s + 'hipX'), 0, p(s + 'hipZ'));
      this.legs[s].knee.rotation.x = p(s + 'knee');
      this.arms[s].shoulder.rotation.set(p(s + 'shX'), 0, p(s + 'shZ', s === 'L' ? 0.12 : -0.12));
      this.arms[s].elbow.rotation.x = p(s + 'elbow', -0.2);
    }
    this.root.updateMatrixWorld(true);
    this.blob.position.set(this.root.position.x, 0.02, this.root.position.z);
  }

  /** Two-bone IK: put the hand of `side` at world point `target`, elbow bent toward `pole`. */
  reach(side, target, pole) {
    const { shoulder, elbow } = this.arms[side];
    shoulder.updateMatrixWorld(true);
    const S = shoulder.getWorldPosition(_v1);
    const toT = _v2.copy(target).sub(S);
    const dist = Math.min(Math.max(toT.length(), 0.05), UPPER_ARM + FOREARM - 0.002);
    const dir = toT.normalize();
    const cosA = (UPPER_ARM * UPPER_ARM + dist * dist - FOREARM * FOREARM) / (2 * UPPER_ARM * dist);
    const ang = Math.acos(Math.min(1, Math.max(-1, cosA)));
    const n = _v3.copy(dir).cross(new THREE.Vector3().copy(pole).sub(S)).normalize();
    const toPole = new THREE.Vector3().crossVectors(n, dir);
    const e = new THREE.Vector3().copy(dir).multiplyScalar(Math.cos(ang)).addScaledVector(toPole, Math.sin(ang)).normalize();
    // Shoulder: local -Y along e.
    shoulder.parent.getWorldQuaternion(_q).invert();
    _q2.setFromUnitVectors(DOWN, e);
    shoulder.quaternion.copy(_q).multiply(_q2);
    shoulder.updateMatrixWorld(true);
    const E = elbow.getWorldPosition(new THREE.Vector3());
    const f = new THREE.Vector3().copy(S).addScaledVector(dir, dist).sub(E).normalize();
    shoulder.getWorldQuaternion(_q).invert();
    _q2.setFromUnitVectors(DOWN, f);
    elbow.quaternion.copy(_q).multiply(_q2);
    elbow.updateMatrixWorld(true);
  }
}

// ----------------------------------------------------------------- poses --
export const POSES = {
  stand: { hipH: 0.95, spineX: 0.02, Lknee: 0.05, Rknee: 0.05, LhipX: 0, RhipX: 0, Lelbow: -0.25, Relbow: -0.25 },
  batStance: { hipH: 0.86, hipsX: 0, spineX: 0.28, LhipX: -0.35, RhipX: 0.05, LhipZ: 0.18, RhipZ: -0.18, Lknee: 0.45, Rknee: 0.35, neckX: -0.2 },
  catcherCrouch: { hipH: 0.42, spineX: 0.5, LhipX: -1.55, RhipX: -1.55, LhipZ: 0.32, RhipZ: -0.32, Lknee: 2.35, Rknee: 2.35, neckX: -0.3 },
  catcherStand: { hipH: 0.9, spineX: 0.15, LhipX: -0.25, RhipX: 0.1, Lknee: 0.3, Rknee: 0.2 },
  catcherTag: { hipH: 0.62, spineX: 0.85, LhipX: -1.0, RhipX: 0.2, Lknee: 1.5, Rknee: 0.6, neckX: -0.4 },
  pitcherSet: { hipH: 0.95, spineX: 0.05, Lknee: 0.1, Rknee: 0.1 },
};

/** Pitcher windup by phase u in [0,1] (0 = set, 1 = release), then follow-through. */
export function pitcherPose(u) {
  if (u <= 0) return { ...POSES.pitcherSet, RshX: 0, LshX: 0 };
  if (u < 0.45) {
    const k = u / 0.45; // leg lift
    return { hipH: 0.95, spineX: -0.1 * k, LhipX: -1.4 * k, Lknee: 1.6 * k, Rknee: 0.15, RhipX: 0, hipsY: -0.6 * k, LshX: -0.6 * k, RshX: -0.6 * k, Relbow: -1.4 * k, Lelbow: -1.2 * k };
  }
  if (u < 1) {
    const k = (u - 0.45) / 0.55; // stride and arm back
    return { hipH: 0.95 - 0.2 * k, spineX: 0.1 + 0.3 * k, LhipX: -1.4 + 0.6 * k, Lknee: 1.6 - 1.2 * k, RhipX: 0.5 * k, Rknee: 0.4 * k, hipsY: -0.6 + 0.9 * k, LshX: -1.2 * k, RshX: 1.8 * (1 - k) - 2.6 * k, Relbow: -1.4 + k, Lelbow: -1.2 };
  }
  const k = Math.min(1, (u - 1) * 3); // follow-through
  return { hipH: 0.72, spineX: 0.85 * (1 - k * 0.4), LhipX: -0.8, Lknee: 0.6, RhipX: 0.9 * (1 - k * 0.5), Rknee: 0.9, hipsY: 0.3, LshX: -0.4, RshX: 0.6, Relbow: -0.6, Lelbow: -0.8 };
}

/** Running cycle by stride phase (radians). */
export function runPose(phase) {
  const s = Math.sin(phase), c = Math.cos(phase);
  return {
    hipH: 0.9 + Math.abs(c) * 0.05, spineX: 0.32, hipsY: 0,
    LhipX: -0.9 * s, RhipX: 0.9 * s, Lknee: 0.6 + 0.7 * Math.max(0, s), Rknee: 0.6 + 0.7 * Math.max(0, -s),
    LshX: 0.9 * s, RshX: -0.9 * s, Lelbow: -1.4, Relbow: -1.4, neckX: -0.25,
  };
}

/** Feet-first slide: torso back, lead leg straight, trail leg tucked. */
export const SLIDE_POSE = { hipH: 0.26, hipsX: -1.2, spineX: 0.55, LhipX: 0.1, Lknee: 0.05, RhipX: 0.35, Rknee: 1.5, LshX: -2.2, RshX: -0.4, Lelbow: -0.3, Relbow: -0.6, neckX: 0.4 };
