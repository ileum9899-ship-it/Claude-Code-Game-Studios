/**
 * Three.js world: low-poly ballpark built from primitives, actors driven by
 * kinematics state, per-call camera positions and replay evidence overlays.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { linePoint } from '../logic/scenarios.js';

const C = {
  grass: 0x3f8f3a, grassDark: 0x367d32, dirt: 0xb9875a, chalk: 0xf4f4ef,
  fence: 0x1f4d3a, pole: 0xf2c418, stands: 0x5b6470, sky: 0x8fc4ea,
  skin: 0xd9a27a, home: 0x2a4d8f, away: 0xeeeeee, catcher: 0x23262e, mitt: 0x7a4a24,
};

// Circle/Ring geometry is drawn in XY and laid flat with rotation.x = -PI/2, which maps
// +y to -z; starting at 5PI/4 makes the quarter-arc span fair territory (+z).
const FAN_START = (5 * Math.PI) / 4;

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });

/**
 * @param {HTMLCanvasElement} canvas
 * @param {object} tuning parsed tuning.json
 */
export function createWorld(canvas, tuning) {
  const field = tuning.field;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.sky);
  scene.fog = new THREE.Fog(C.sky, 140, 320);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 600);

  scene.add(new THREE.HemisphereLight(0xdfefff, 0x4a6b3a, 1.6));
  const sun = new THREE.DirectionalLight(0xfff3dc, 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 120 });
  scene.add(sun, sun.target);

  buildField(scene, field);
  const actors = buildActors(scene);
  const overlays = buildOverlays(scene, field);
  loadOptionalModels(actors);

  const trail = makeTrail(scene);

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 1 ? 68 : 50;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  return {
    renderer, scene, camera,

    /** Place the camera where the umpire for this call type stands. */
    setView(scenario) {
      const v = viewFor(scenario, field);
      camera.position.set(v.pos.x, v.pos.y, v.pos.z);
      camera.lookAt(v.look.x, v.look.y, v.look.z);
      sun.position.set(v.look.x + 30, 60, v.look.z - 20);
      sun.target.position.set(v.look.x, 0, v.look.z);
      trail.reset();
      overlays.hideAll();
      actors.puff.visible = false;
    },

    /** Copy a kinematics state onto the meshes. */
    apply(state, scenario, t) {
      applyState(actors, state);
      if (state.ball.visible) trail.push(state.ball, t);
      updatePuff(actors.puff, scenario, t, field);
    },

    /** Show the evidence for the call (zone box, landing ring, pole highlight...). */
    showEvidence(scenario) { overlays.show(scenario, field); },
    hideEvidence() { overlays.hideAll(); },

    render() { renderer.render(scene, camera); },
  };
}

// ------------------------------------------------------------------ field --
function buildField(scene, field) {
  const D = field.fenceDistance;
  // Outfield grass fan + surrounding ground.
  const ground = new THREE.Mesh(new THREE.CircleGeometry(400, 64), mat(C.grassDark));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const fan = new THREE.Mesh(new THREE.CircleGeometry(D, 64, FAN_START, Math.PI / 2), mat(C.grass));
  fan.rotation.x = -Math.PI / 2;
  fan.position.y = 0.002;
  fan.receiveShadow = true;
  scene.add(fan);
  // Mowing stripes.
  for (let r = 8; r < D; r += 8) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r, r + 4, 64, 1, FAN_START, Math.PI / 2), mat(C.grassDark));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.003;
    ring.receiveShadow = true;
    scene.add(ring);
  }

  // Infield dirt arc + diamond grass.
  const dirtArc = new THREE.Mesh(new THREE.CircleGeometry(29, 48, FAN_START, Math.PI / 2), mat(C.dirt));
  dirtArc.rotation.x = -Math.PI / 2;
  dirtArc.position.y = 0.005;
  dirtArc.receiveShadow = true;
  scene.add(dirtArc);
  const b = field.baseDistance;
  const infield = new THREE.Mesh(new THREE.PlaneGeometry(b - 2.5, b - 2.5), mat(C.grass));
  infield.rotation.x = -Math.PI / 2;
  infield.rotation.z = Math.PI / 4;
  infield.position.set(0, 0.007, b / Math.SQRT2);
  infield.receiveShadow = true;
  scene.add(infield);
  const homeCircle = new THREE.Mesh(new THREE.CircleGeometry(4, 32), mat(C.dirt));
  homeCircle.rotation.x = -Math.PI / 2;
  homeCircle.position.y = 0.008;
  homeCircle.receiveShadow = true;
  scene.add(homeCircle);
  const mound = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.8, 0.25, 32), mat(C.dirt));
  mound.position.set(0, 0.12, field.moundDistance);
  mound.receiveShadow = true;
  scene.add(mound);

  // Home plate (pentagon, back tip at the origin) and bases.
  const s = field.plateWidth / 2;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0); shape.lineTo(s, s); shape.lineTo(s, field.plateDepth);
  shape.lineTo(-s, field.plateDepth); shape.lineTo(-s, s); shape.lineTo(0, 0);
  const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false }), mat(C.chalk));
  plate.rotation.x = Math.PI / 2;
  plate.position.y = 0.03;
  plate.receiveShadow = true;
  scene.add(plate);
  // First and third base sit entirely in fair territory (outer edge on the line).
  const corner = (side) => linePoint(side, b - 0.19, -0.19);
  for (const [x, z] of [[corner(-1).x, corner(-1).z], [0, b * Math.SQRT2], [corner(1).x, corner(1).z]]) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.38), mat(C.chalk));
    base.position.set(x, 0.04, z);
    base.rotation.y = Math.PI / 4;
    base.castShadow = true;
    scene.add(base);
  }

  // Chalk: foul lines (centred on the true line, width 2*foulLineHalfWidth) and batter's boxes.
  for (const side of [1, -1]) {
    const len = D;
    const line = new THREE.Mesh(new THREE.PlaneGeometry(field.foulLineHalfWidth * 2, len), mat(C.chalk));
    line.rotation.x = -Math.PI / 2;
    line.rotation.z = side * Math.PI / 4;
    const mid = linePoint(side, len / 2, 0);
    line.position.set(mid.x, 0.012, mid.z);
    scene.add(line);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(field.foulPoleRadius, field.foulPoleRadius, field.foulPoleHeight, 16),
      mat(C.pole, { emissive: 0x332200 }));
    const pp = linePoint(side, D, 0);
    pole.position.set(pp.x, field.foulPoleHeight / 2, pp.z);
    pole.castShadow = true;
    pole.name = `pole${side}`;
    scene.add(pole);
  }
  for (const side of [1, -1]) {
    const box = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(1.22, 1.83)),
      new THREE.LineBasicMaterial({ color: C.chalk }));
    box.rotation.x = -Math.PI / 2;
    box.position.set(side * (field.batterBoxInnerX + 0.61), 0.015, 0.2);
    scene.add(box);
  }

  // Outfield fence (arc at fenceDistance so the rules' crossing radius matches).
  const fence = new THREE.Mesh(
    new THREE.CylinderGeometry(D, D, field.fenceHeight, 96, 1, true, -Math.PI / 4, Math.PI / 2),
    mat(C.fence, { side: THREE.DoubleSide }));
  fence.position.y = field.fenceHeight / 2;
  scene.add(fence);

  // Stands with an instanced crowd: outfield bleachers + behind home plate.
  const crowd = [];
  const tiers = new THREE.Group();
  const addTiers = (radius, a0, a1, rows) => {
    for (let r = 0; r < rows; r++) {
      const rad = radius + r * 1.6, h = 1.2 + r * 1.1;
      const geo = new THREE.CylinderGeometry(rad + 1.6, rad + 1.6, h, 64, 1, true, a0, a1 - a0);
      const tier = new THREE.Mesh(geo, mat(C.stands, { side: THREE.DoubleSide }));
      tier.position.y = h / 2;
      tiers.add(tier);
      const step = 0.9 / rad;
      for (let a = a0; a < a1; a += step) crowd.push({ x: Math.sin(a) * (rad + 0.8), y: h + 0.35, z: Math.cos(a) * (rad + 0.8) });
    }
  };
  addTiers(D + 4, -Math.PI / 4 - 0.25, Math.PI / 4 + 0.25, 10);
  scene.add(tiers);
  const backstop = new THREE.Group();
  for (let r = 0; r < 10; r++) {
    const rad = 16 + r * 1.6, h = 1.2 + r * 1.1;
    const tier = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, h, 48, 1, true, Math.PI - 1.25, 2.5),
      mat(C.stands, { side: THREE.DoubleSide }));
    tier.position.y = h / 2;
    backstop.add(tier);
    for (let a = Math.PI - 1.25; a < Math.PI + 1.25; a += 0.9 / rad) {
      crowd.push({ x: Math.sin(a) * (rad - 0.8), y: h + 0.35, z: Math.cos(a) * (rad - 0.8) });
    }
  }
  scene.add(backstop);
  const fans = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.7, 0.4), mat(0xffffff), crowd.length);
  const m = new THREE.Matrix4(), col = new THREE.Color();
  const palette = [0xc0392b, 0x2e5fa8, 0xf1f1f1, 0xf2c418, 0x333333, 0x7fb3e0];
  crowd.forEach((p, i) => {
    m.makeTranslation(p.x, p.y, p.z);
    fans.setMatrixAt(i, m);
    fans.setColorAt(i, col.setHex(palette[(i * 7919) % palette.length]));
  });
  scene.add(fans);

  // Backstop net wall.
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 3.5, 32, 1, true, Math.PI - 1.2, 2.4),
    mat(0x2b2f36, { side: THREE.DoubleSide }));
  wall.position.y = 1.75;
  scene.add(wall);
}

// ----------------------------------------------------------------- actors --
function person(color, capColor) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.55, 4, 12), mat(color));
  body.position.y = 1.0;
  const legs = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.5, 4, 12), mat(0xdedede));
  legs.position.y = 0.45;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), mat(C.skin));
  head.position.y = 1.55;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(capColor));
  cap.position.y = 1.57;
  for (const mesh of [body, legs, head, cap]) { mesh.castShadow = true; g.add(mesh); }
  return g;
}

function buildActors(scene) {
  const ball = new THREE.Group();
  const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.0373, 20, 14), mat(0xffffff, { roughness: 0.6, emissive: 0x222222 }));
  ballMesh.castShadow = true;
  ball.add(ballMesh);
  scene.add(ball);

  const batter = person(C.away, C.home);
  const bat = new THREE.Group();
  const batMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.014, 0.84, 10), mat(0xc49a6c));
  batMesh.position.y = 0.42; // pivot at the knob/hands
  batMesh.castShadow = true;
  bat.add(batMesh);
  scene.add(batter, bat);

  const catcher = person(C.catcher, C.catcher);
  scene.add(catcher);
  const mitt = new THREE.Group();
  const mittMesh = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), mat(C.mitt));
  mittMesh.scale.set(1, 1.1, 0.55);
  mittMesh.castShadow = true;
  mitt.add(mittMesh);
  scene.add(mitt);

  const pitcher = person(C.home, C.home);
  pitcher.position.set(0, 0.25, 18.44);
  pitcher.rotation.y = Math.PI;
  scene.add(pitcher);

  const runner = person(C.away, C.home);
  scene.add(runner);

  const puff = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }));
  puff.visible = false;
  scene.add(puff);

  return { ball, ballMesh, batter, bat, catcher, mitt, mittMesh, pitcher, runner, puff };
}

function applyState(a, st) {
  a.ball.visible = st.ball.visible;
  a.ball.position.set(st.ball.x, st.ball.y, st.ball.z);

  a.batter.visible = st.batterVisible;
  a.bat.visible = st.batterVisible;
  const bodyX = st.batterInnerX + 0.28;
  a.batter.position.set(bodyX, 0, 0.25);
  a.batter.rotation.y = -Math.PI / 2;
  // Bat: horizontal direction sweeps from the catcher (0°) across the plate (90°) to the pitcher (180°).
  const th = THREE.MathUtils.degToRad(st.batAngle);
  const elev = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(55, 5, Math.min(1, st.batAngle / 60)));
  const dir = new THREE.Vector3(-Math.sin(th) * Math.cos(elev), Math.sin(elev), -Math.cos(th) * Math.cos(elev));
  a.bat.position.set(st.batterInnerX + 0.08, 1.12, 0.05);
  a.bat.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

  const c = st.catcher;
  a.catcher.position.set(c.x, 0, c.z);
  a.catcher.scale.set(1, c.stance === 'crouch' ? 0.58 : 1, 1);
  a.catcher.rotation.y = 0;
  if (c.stance === 'tag') a.catcher.rotation.x = 0.5; else a.catcher.rotation.x = 0;
  a.mitt.position.set(st.mitt.x, st.mitt.y, st.mitt.z);

  a.pitcher.rotation.x = st.pitcherThrowing ? -0.25 : 0;

  a.runner.visible = st.runner.visible;
  if (st.runner.visible) {
    a.runner.position.set(st.runner.x, st.runner.slide ? 0.2 : 0, st.runner.z);
    a.runner.rotation.set(0, Math.PI + Math.PI / 4, 0);
    if (st.runner.slide) a.runner.rotation.x = -1.25;
  }
}

function updatePuff(puff, scenario, t, field) {
  if (scenario.type !== 'fairFoul') { puff.visible = false; return; }
  const dt = t - scenario.callableAt;
  if (dt < 0 || dt > 0.8 || scenario.params.ground) { puff.visible = false; return; }
  const onChalk = Math.abs(scenario.evidence.perpCm / 100 + field.foulLineHalfWidth + field.ballRadius) <= field.foulLineHalfWidth + field.ballRadius;
  puff.material.color.setHex(onChalk ? 0xffffff : 0x8b6b45);
  puff.visible = true;
  puff.position.set(scenario.params.point.x, 0.05, scenario.params.point.z);
  const s = 0.1 + dt * 0.9;
  puff.scale.set(s, s * 0.5, s);
  puff.material.opacity = 0.75 * (1 - dt / 0.8);
}

// -------------------------------------------------------------- overlays --
function buildOverlays(scene, field) {
  const group = new THREE.Group();
  scene.add(group);
  const zoneMat = new THREE.LineBasicMaterial({ color: 0xffe14d });
  let zoneBox = null;
  const marker = new THREE.Mesh(new THREE.SphereGeometry(0.0373, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff4d4d }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.2, 32), new THREE.MeshBasicMaterial({ color: 0xff4d4d, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  group.add(marker, ring);

  return {
    hideAll() { group.visible = false; },
    show(scenario) {
      group.visible = true;
      marker.visible = false;
      ring.visible = false;
      if (zoneBox) { group.remove(zoneBox); zoneBox = null; }
      const p = scenario.params;
      if (p.zone && scenario.type !== 'homePlay') {
        const h = p.zone.top - p.zone.bottom;
        zoneBox = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(field.plateWidth, h, field.plateDepth)), zoneMat);
        zoneBox.position.set(0, p.zone.bottom + h / 2, field.plateDepth / 2);
        group.add(zoneBox);
        marker.visible = true;
        marker.position.set(p.cross.x, p.cross.y, 0.2);
      }
      if (scenario.type === 'fairFoul') {
        ring.visible = true;
        ring.position.set(p.point.x, 0.02, p.point.z);
      }
      if (scenario.type === 'homeRunFoul') {
        marker.visible = true;
        marker.scale.setScalar(6);
        marker.position.set(p.cross.x, p.cross.y, p.cross.z);
      } else {
        marker.scale.setScalar(1);
      }
    },
  };
}

// ----------------------------------------------------------------- trail --
function makeTrail(scene) {
  const N = 40;
  const pos = new Float32Array(N * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }));
  line.frustumCulled = false;
  scene.add(line);
  let count = 0, lastT = -1;
  return {
    reset() { count = 0; lastT = -1; geo.setDrawRange(0, 0); },
    push(b, t) {
      if (t < lastT) this.reset();
      if (t - lastT < 0.02) return;
      lastT = t;
      if (count === N) { pos.copyWithin(0, 3); count--; }
      pos.set([b.x, b.y, b.z], count * 3);
      count++;
      geo.attributes.position.needsUpdate = true;
      geo.setDrawRange(0, count);
    },
  };
}

// ----------------------------------------------------------------- views --
function viewFor(sc, field) {
  const p = sc.params;
  switch (sc.type) {
    case 'pitch':
    case 'checkSwing':
    case 'interference':
      // Plate umpire in the slot between catcher and batter.
      return p.subtype === 'batter'
        ? { pos: { x: -0.5, y: 1.85, z: -2.6 }, look: { x: 0.1, y: 0.9, z: 6 } }
        : { pos: { x: -0.32, y: 1.68, z: -2.05 }, look: { x: 0.02, y: 0.62, z: 4 } };
    case 'homePlay':
      return { pos: { x: -3.4, y: 1.35, z: 2.6 }, look: { x: 0.6, y: 0.4, z: 0.3 } };
    case 'fairFoul': {
      // Line umpire straddling the line a few metres short of the judgement point.
      const back = p.ground ? 7 : 10;
      const from = linePoint(p.side, p.along - back, 0);
      const to = linePoint(p.side, p.along + 25, 0);
      return { pos: { x: from.x, y: 1.6, z: from.z }, look: { x: to.x, y: 0.2, z: to.z } };
    }
    case 'homeRunFoul': {
      const from = linePoint(p.side, field.fenceDistance - 28, 0);
      const pole = linePoint(p.side, field.fenceDistance, 0);
      return { pos: { x: from.x, y: 1.7, z: from.z }, look: { x: pole.x, y: field.fenceHeight + 5, z: pole.z } };
    }
    default:
      return { pos: { x: 0, y: 2, z: -3 }, look: { x: 0, y: 1, z: 10 } };
  }
}

// ------------------------------------------------------- optional models --
/** Swap in downloaded Poly Pizza props when present (assets/models/props/*.glb). */
function loadOptionalModels(actors) {
  const loader = new GLTFLoader();
  const fit = (url, target, radius) => loader.load(url, (gltf) => {
    const obj = gltf.scene;
    const box = new THREE.Box3().setFromObject(obj);
    const size = box.getSize(new THREE.Vector3()).length() / 2 || 1;
    obj.scale.setScalar(radius / size);
    const center = box.getCenter(new THREE.Vector3()).multiplyScalar(radius / size);
    obj.position.sub(center);
    obj.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    target.group.add(obj);
    target.mesh.visible = false;
  }, undefined, () => { /* not downloaded yet: keep the primitive */ });
  fit('models/props/baseball.glb', { group: actors.ball, mesh: actors.ballMesh }, 0.0373);
  fit('models/props/catcher_mitt.glb', { group: actors.mitt, mesh: actors.mittMesh }, 0.16);
}
