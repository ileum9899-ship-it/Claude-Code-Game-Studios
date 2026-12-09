/**
 * Instanced crowd: one draw call. Idle bob, and a cheer (jumps) driven by an
 * excitement uniform that decays. Motion lives in the vertex shader.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cosmeticRng } from './textures.js';

const SHIRTS = [0x1f4e9c, 0x1f4e9c, 0xf2f2f2, 0xc8102e, 0x1f4e9c, 0xf2c418, 0x2b2b2b, 0x6fa8dc, 0xf2f2f2, 0x8e44ad];

/**
 * @param {THREE.Scene} scene
 * @param {{x:number,y:number,z:number,rot:number}[]} seats
 * @param {number} fill fraction of seats occupied (0..1)
 */
export function buildCrowd(scene, seats, fill = 0.86) {
  const torso = new THREE.BoxGeometry(0.42, 0.55, 0.26);
  torso.translate(0, 0.55, 0);
  const head = new THREE.IcosahedronGeometry(0.12, 0);
  head.translate(0, 0.98, 0.02);
  const arms = new THREE.BoxGeometry(0.62, 0.1, 0.1);
  arms.translate(0, 0.72, 0.08);
  const tag = (g, v) => g.setAttribute('aHead', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill(v), 1));
  tag(torso, 0); tag(head, 1); tag(arms, 0.5);
  const geo = mergeGeometries([torso, head, arms].map((g) => (g.index ? g.toNonIndexed() : g)));

  const rnd = cosmeticRng(5);
  const used = seats.filter(() => rnd() < fill);
  const uniforms = { uTime: { value: 0 }, uExcite: { value: 0 } };
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aHead;\nvarying float vHead;\nuniform float uTime;\nuniform float uExcite;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vHead = aHead;
        float ph = fract(sin(float(gl_InstanceID) * 12.9898) * 43758.5453);
        float bob = sin(uTime * (1.6 + ph * 2.0) + ph * 40.0) * 0.025;
        float jumper = step(0.3, fract(ph * 7.31));
        float jump = max(0.0, sin(uTime * (8.0 + ph * 3.0) + ph * 20.0)) * 0.32 * uExcite * jumper;
        transformed.y += bob + jump;
        // Arms go up when excited.
        if (aHead > 0.25 && aHead < 0.75) transformed.y += uExcite * jumper * 0.45 * (0.6 + 0.4 * sin(uTime * 9.0 + ph * 10.0));`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vHead;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nif (vHead > 0.75) diffuseColor.rgb = vec3(0.78, 0.55, 0.42);');
  };
  const mesh = new THREE.InstancedMesh(geo, mat, used.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color();
  used.forEach((s, i) => {
    q.setFromAxisAngle(up, s.rot);
    p.set(s.x, s.y, s.z);
    sc.setScalar(0.9 + rnd() * 0.25);
    m.compose(p, q, sc);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, col.setHex(SHIRTS[Math.floor(rnd() * SHIRTS.length)]));
  });
  mesh.frustumCulled = false;
  scene.add(mesh);

  return {
    count: used.length,
    /** Raise excitement (0..1); the biggest event wins. */
    excite(level) { uniforms.uExcite.value = Math.max(uniforms.uExcite.value, level); },
    update(dt) {
      uniforms.uTime.value += dt;
      uniforms.uExcite.value = Math.max(0, uniforms.uExcite.value - dt * 0.35);
    },
  };
}
