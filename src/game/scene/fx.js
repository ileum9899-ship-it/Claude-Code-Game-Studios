/**
 * Pooled particles (two pools: soft alpha dust and additive sparks) that obey
 * the world: gravity, drag, and the ground (they land and stop, then fade).
 * Cosmetic randomness only (separate seeded generator).
 */
import * as THREE from 'three';
import { cosmeticRng, radialTexture } from './textures.js';

const VERT = `uniform float uScale; attribute float aSize; attribute float aAlpha; attribute vec3 aColor;
varying float vAlpha; varying vec3 vColor;
void main(){ vAlpha = aAlpha; vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * (uScale / -mv.z);
  gl_Position = projectionMatrix * mv; }`;
const FRAG = `uniform sampler2D map; varying float vAlpha; varying vec3 vColor;
void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vColor, t.a * vAlpha); if (gl_FragColor.a < 0.01) discard; }`;

function makePool(scene, size, additive) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(size * 3), col = new Float32Array(size * 3), alpha = new Float32Array(size), sz = new Float32Array(size);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sz, 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: radialTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)') }, uScale: { value: 700 } },
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);
  const parts = Array.from({ length: size }, () => ({ life: 0 }));
  let next = 0;
  return {
    material: mat,
    spawn(p) { // oldest is dropped when the pool is full
      const slot = parts[next];
      Object.assign(slot, p);
      next = (next + 1) % size;
    },
    update(dt) {
      for (let i = 0; i < size; i++) {
        const p = parts[i];
        if (p.life <= 0) { alpha[i] = 0; continue; }
        p.life -= dt;
        p.vy -= p.gravity * dt;
        const drag = Math.exp(-p.drag * dt);
        p.vx *= drag; p.vy *= drag; p.vz *= drag;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < p.ground) { // land: bounce a little, then rest
          p.y = p.ground;
          p.vy = -p.vy * p.bounce;
          p.vx *= 0.5; p.vz *= 0.5;
        }
        p.size += p.grow * dt;
        const f = Math.max(0, p.life / p.maxLife);
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
        col[i * 3] = p.r; col[i * 3 + 1] = p.g; col[i * 3 + 2] = p.b;
        alpha[i] = p.alpha * Math.min(1, f * 2.5);
        sz[i] = p.size;
      }
      for (const a of Object.values(geo.attributes)) a.needsUpdate = true;
    },
  };
}

/** @param {THREE.Scene} scene */
export function createFx(scene, { maxParticles = 700 } = {}) {
  const soft = makePool(scene, maxParticles, false);
  const glow = makePool(scene, Math.round(maxParticles * 0.6), true);
  const rnd = cosmeticRng(77);
  const c = new THREE.Color();
  const r = (a, b) => a + (b - a) * rnd();

  function burst(pool, n, at, o) {
    for (let i = 0; i < n; i++) {
      const ang = rnd() * Math.PI * 2, el = r(o.elMin ?? 0.2, o.elMax ?? 1.2), sp = r(o.speedMin, o.speedMax);
      c.set(o.colors[Math.floor(rnd() * o.colors.length)]);
      const life = r(o.lifeMin, o.lifeMax);
      pool.spawn({
        x: at.x + r(-o.spread, o.spread), y: at.y + r(0, o.spread * 0.5), z: at.z + r(-o.spread, o.spread),
        vx: Math.cos(ang) * Math.cos(el) * sp + (o.dir?.x ?? 0), vy: Math.sin(el) * sp + (o.dir?.y ?? 0), vz: Math.sin(ang) * Math.cos(el) * sp + (o.dir?.z ?? 0),
        gravity: o.gravity, drag: o.drag, bounce: o.bounce ?? 0.2, ground: o.ground ?? 0.02,
        life, maxLife: life, size: r(o.sizeMin, o.sizeMax), grow: o.grow ?? 0, alpha: o.alpha ?? 1,
        r: c.r, g: c.g, b: c.b,
      });
    }
  }

  const KINDS = {
    /** Leather dust off the mitt; weight 0..1 scales count. */
    mitt: (at, w) => burst(soft, Math.round(6 + 10 * w), at, { colors: ['#c9a27a', '#e2c7a5'], speedMin: 0.2, speedMax: 0.8, spread: 0.05, gravity: 0.3, drag: 3, lifeMin: 0.4, lifeMax: 0.8, sizeMin: 0.03, sizeMax: 0.07, grow: 0.12, alpha: 0.5 }),
    /** Splinters and a puff at bat contact. */
    bat: (at, w) => burst(glow, Math.round(10 + 14 * w), at, { colors: ['#fff3c4', '#ffd27a'], speedMin: 2, speedMax: 6, spread: 0.03, gravity: 6, drag: 2, lifeMin: 0.15, lifeMax: 0.35, sizeMin: 0.02, sizeMax: 0.04 }),
    /** Ball landing: chalk if it hit the line, else dirt or grass; bits fall and rest. */
    land: (at, onChalk, onDirt) => {
      const colors = onChalk ? ['#ffffff', '#f2f2f2'] : onDirt ? ['#a87650', '#c9976b'] : ['#4c9c3f', '#3e8a35', '#6b8f3a'];
      burst(soft, 26, at, { colors, speedMin: 0.6, speedMax: 2.2, spread: 0.08, gravity: 3.5, drag: 2.2, lifeMin: 0.7, lifeMax: 1.4, sizeMin: onChalk ? 0.12 : 0.08, sizeMax: onChalk ? 0.25 : 0.16, grow: onChalk ? 0.5 : 0.2, alpha: 0.85 });
      burst(soft, 12, at, { colors, speedMin: 1.5, speedMax: 3.5, elMin: 0.8, elMax: 1.4, spread: 0.04, gravity: 9.8, drag: 0.5, bounce: 0.25, lifeMin: 0.8, lifeMax: 1.3, sizeMin: 0.025, sizeMax: 0.045 });
    },
    /** Slide: a long dirt plume trailing the runner plus clods that bounce and stop. */
    slide: (at, dir) => {
      burst(soft, 34, at, { colors: ['#a87650', '#c9976b', '#8a6040'], speedMin: 0.3, speedMax: 1.6, elMin: 0.1, elMax: 0.9, spread: 0.3, gravity: 0.6, drag: 1.8, lifeMin: 0.9, lifeMax: 1.8, sizeMin: 0.25, sizeMax: 0.5, grow: 0.9, alpha: 0.55, dir: { x: dir.x * 1.2, y: 0.2, z: dir.z * 1.2 } });
      burst(soft, 16, at, { colors: ['#7a5236', '#a87650'], speedMin: 1, speedMax: 3, spread: 0.2, gravity: 9.8, drag: 0.6, bounce: 0.3, lifeMin: 0.8, lifeMax: 1.2, sizeMin: 0.03, sizeMax: 0.06, dir: { x: dir.x * 2, y: 0, z: dir.z * 2 } });
    },
    /** Running footstep puff. */
    step: (at) => burst(soft, 3, at, { colors: ['#b58560'], speedMin: 0.1, speedMax: 0.5, spread: 0.05, gravity: 0.2, drag: 3, lifeMin: 0.4, lifeMax: 0.7, sizeMin: 0.08, sizeMax: 0.15, grow: 0.3, alpha: 0.4 }),
    /** Fireworks shell over centre field. */
    firework: (at) => {
      const palette = [['#ffcc33', '#fff1b0'], ['#ff4d6d', '#ffd1dc'], ['#4dd2ff', '#d6f6ff'], ['#7dff7a', '#e0ffd8']][Math.floor(rnd() * 4)];
      burst(glow, 90, at, { colors: palette, speedMin: 14, speedMax: 22, elMin: -1.4, elMax: 1.4, spread: 0.5, gravity: 4, drag: 1.4, lifeMin: 1.2, lifeMax: 2.0, sizeMin: 0.6, sizeMax: 1.1, ground: -100 });
    },
    /** Confetti from the stands on a big correct call. */
    confetti: (at) => burst(soft, 60, at, { colors: ['#ffcc33', '#ff4d6d', '#4dd2ff', '#ffffff', '#7dff7a'], speedMin: 3, speedMax: 7, elMin: 0.6, elMax: 1.4, spread: 2, gravity: 2.2, drag: 1.2, bounce: 0, lifeMin: 2, lifeMax: 3.5, sizeMin: 0.12, sizeMax: 0.2 }),
  };

  return {
    emit(kind, ...args) { KINDS[kind](...args); },
    update(dt) { soft.update(dt); glow.update(dt); },
    /** Pixels per metre at 1 m: (viewport height / 2) / tan(fov / 2). */
    setScale(px) { soft.material.uniforms.uScale.value = px; glow.material.uniforms.uScale.value = px; },
  };
}

/** A fading ribbon of the ball's recent path (additive), so a 7 cm ball can be followed at night. */
export function createTrail(scene, N = 48) {
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  line.frustumCulled = false;
  scene.add(line);
  let count = 0, lastT = -1;
  const refresh = () => {
    for (let i = 0; i < count; i++) {
      const f = (i + 1) / count;
      col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0.9 * f * f;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    geo.setDrawRange(0, count);
  };
  return {
    reset() { count = 0; lastT = -1; geo.setDrawRange(0, 0); },
    push(b, t) {
      if (t < lastT) this.reset();
      if (t - lastT < 0.016) return;
      lastT = t;
      if (count === N) { pos.copyWithin(0, 3); count--; }
      pos.set([b.x, b.y, b.z], count * 3);
      count++;
      refresh();
    },
  };
}
