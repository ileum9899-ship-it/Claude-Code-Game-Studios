/**
 * Three.js world: renderer + post chain, the ballpark, players driven by the
 * kinematics state, game-driven camera, particles and replay evidence.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { linePoint, PITCH_WINDUP } from '../logic/scenarios.js';
import { buildStadium } from './stadium.js';
import { buildCrowd } from './crowd.js';
import { Humanoid, POSES, pitcherPose, runPose, SLIDE_POSE } from './players.js';
import { createFx, createTrail } from './fx.js';
import { createCameraRig } from './camera-rig.js';
import { radialTexture } from './textures.js';

/** Quality presets: phones get fewer pixels, no bloom, smaller shadows and a lighter crowd. */
export const QUALITY = {
  high: { pixelRatio: 2, bloom: true, shadowMap: 2048, crowdSpacing: 0.62, upperDeck: true, particles: 700 },
  low: { pixelRatio: 1.25, bloom: false, shadowMap: 1024, crowdSpacing: 1.3, upperDeck: false, particles: 350 },
};

/** Colour grade after tone mapping: gentle contrast/saturation and a vignette. */
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, vignette: { value: 0.32 }, saturation: { value: 1.12 }, contrast: { value: 1.06 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float vignette; uniform float saturation; uniform float contrast; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      c.rgb = mix(vec3(l), c.rgb, saturation);
      c.rgb = (c.rgb - 0.5) * contrast + 0.5;
      vec2 d = vUv - 0.5; c.rgb *= 1.0 - vignette * dot(d, d) * 2.2;
      gl_FragColor = c; }`,
};

/**
 * Vertical FOV for an aspect ratio. Views are authored at 50° for 16:9. Narrow and
 * portrait screens keep a fixed horizontal angle (so the batter, plate and catcher
 * stay in frame) up to a cap where distortion would get ugly.
 */
export function baseFovFor(aspect) {
  if (aspect >= 1.5) return 50;
  // Horizontal half-angle: 35° at 3:2 (matches 50° vertical), easing to 25° on a tall phone.
  const k = THREE.MathUtils.clamp((aspect - 0.46) / (1.5 - 0.46), 0, 1);
  const hHalf = THREE.MathUtils.degToRad(25 + 10 * k);
  return Math.min(92, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(hHalf) / aspect)));
}

const BROADCAST_VIEW = { pos: { x: 0, y: 14, z: -32 }, look: { x: 0, y: 2, z: 30 }, fov: 50 };
const _v = new THREE.Vector3();

/**
 * @param {HTMLCanvasElement} canvas
 * @param {object} tuning
 * @param {'high'|'low'} qualityName
 */
export function createWorld(canvas, tuning, qualityName) {
  const quality = QUALITY[qualityName] || QUALITY.high;
  const field = tuning.field;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality.pixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.info.autoReset = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x3a3d55, 170, 560);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 1200);

  // Light rig: one shadowed key (the stadium banks combined), soft hemisphere fill, one shadowless rim.
  scene.add(new THREE.HemisphereLight(0xb8c8ff, 0x2c4a2a, 1.15));
  const key = new THREE.DirectionalLight(0xfff2de, 3.1);
  key.castShadow = true;
  key.shadow.mapSize.set(quality.shadowMap, quality.shadowMap);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 5, far: 200 });
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xc9d8ff, 1.1);
  rim.position.set(-60, 70, 120);
  scene.add(rim);

  const stadium = buildStadium(scene, renderer, field, quality);
  const crowd = buildCrowd(scene, stadium.crowdSeats);
  const fx = createFx(scene, { maxParticles: quality.particles });
  const trail = createTrail(scene);
  const rig = createCameraRig(camera);

  // Post chain: render -> bloom (HDR) -> tone map + sRGB -> grade/vignette -> FXAA.
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  if (quality.bloom) composer.addPass(new UnrealBloomPass(new THREE.Vector2(512, 512), 0.55, 0.55, 1.05));
  composer.addPass(new OutputPass());
  composer.addPass(new ShaderPass(GradeShader));
  composer.addPass(new FXAAPass());

  // ------------------------------------------------------------- actors --
  const batter = new Humanoid(renderer, { jersey: '#f2f2f2', trim: '#1f3f7a', number: 27, hat: 'helmet', hatColor: 0x1f3f7a, gloves: true }).addTo(scene);
  const catcher = new Humanoid(renderer, { jersey: '#c8102e', trim: '#ffffff', number: 8, hat: 'mask', hatColor: 0x1b1d22, pants: 0xdedcd5, gear: true }).addTo(scene);
  const pitcher = new Humanoid(renderer, { jersey: '#c8102e', trim: '#ffffff', number: 45, hat: 'cap', hatColor: 0xc8102e, pants: 0xdedcd5 }).addTo(scene);
  const runner = new Humanoid(renderer, { jersey: '#f2f2f2', trim: '#1f3f7a', number: 3, hat: 'helmet', hatColor: 0x1f3f7a }).addTo(scene);
  pitcher.root.position.set(0, 0.25, field.moundDistance);
  pitcher.root.rotation.y = Math.PI;

  const bat = new THREE.Group();
  const batGeo = new THREE.CylinderGeometry(0.033, 0.013, 0.84, 12);
  batGeo.translate(0, 0.42, 0);
  const batMat = new THREE.MeshStandardMaterial({ color: 0xd9b382, roughness: 0.35 });
  const batMesh = new THREE.Mesh(batGeo, batMat);
  batMesh.castShadow = true;
  bat.add(batMesh, new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), batMat));
  scene.add(bat);

  const ball = new THREE.Group();
  const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(field.ballRadius, 20, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, emissive: 0x333333 }));
  ballMesh.castShadow = true;
  const ballGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTexture('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.35 }));
  ball.add(ballMesh, ballGlow);
  scene.add(ball);
  const ballShadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: radialTexture('rgba(0,0,0,0.6)'), transparent: true, depthWrite: false }));
  ballShadow.rotation.x = -Math.PI / 2;
  scene.add(ballShadow);

  const mitt = new THREE.Group();
  const leather = new THREE.MeshStandardMaterial({ color: 0x8a4f22, roughness: 0.55 });
  const pocket = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), leather);
  pocket.scale.set(1, 1.05, 0.5);
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.12, 4, 8), leather);
  thumb.position.set(0.12, -0.02, 0.02);
  thumb.rotation.z = 0.5;
  const lace = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.012, 6, 24), new THREE.MeshStandardMaterial({ color: 0x3b2412 }));
  lace.scale.set(1, 1.05, 1);
  mitt.add(pocket, thumb, lace);
  mitt.scale.setScalar(0.85);
  mitt.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  scene.add(mitt);

  const overlays = buildOverlays(scene, field);

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
    camera.aspect = w / h;
    // Portrait / narrow screens get their own, wider framing.
    const base = baseFovFor(camera.aspect);
    rig.setBaseFov(base);
    fx.setScale((h * renderer.getPixelRatio()) / 2 / Math.tan(THREE.MathUtils.degToRad(base) / 2));
  }
  window.addEventListener('resize', resize);
  resize();
  rig.snap(BROADCAST_VIEW);

  let sc = null, titleMode = true, clock = 0;
  const fired = new Set();
  const tmpPole = new THREE.Vector3(), tmpHand = new THREE.Vector3();

  return {
    renderer, scene, camera, rig, crowd, fx, stadium,

    /** New play: ease the camera from where it is into the judging position. */
    setPlay(scenario, { snap = false } = {}) {
      sc = scenario;
      titleMode = false;
      const v = viewFor(scenario, field);
      if (snap) rig.snap(v); else rig.goTo(v, 4.2);
      key.position.set(v.look.x * 0.5 - 30, 70, v.look.z * 0.5 - 45);
      key.target.position.set(v.look.x * 0.5, 0, v.look.z * 0.5);
      trail.reset();
      overlays.hide();
      fired.clear();
    },

    /** Replay: a closer evidence angle and the overlay. */
    startReplay(scenario) {
      rig.goTo(replayViewFor(scenario, field), 3.2);
      overlays.show(scenario);
      trail.reset();
      fired.clear();
    },

    showTitle() { sc = null; titleMode = true; rig.goTo(BROADCAST_VIEW, 1.2); overlays.hide(); ball.visible = false; runner.visible = false; },

    /** Copy a kinematics state onto the actors. */
    apply(state, t, dt) {
      if (!sc) return;
      ball.visible = state.ball.visible;
      ball.position.set(state.ball.x, state.ball.y, state.ball.z);
      // The glow only helps a far, fast ball read at night; up close it would look like a second light.
      const camDist = camera.position.distanceTo(ball.position);
      ballGlow.scale.setScalar(Math.min(0.5, 0.05 + camDist * 0.006));
      ballGlow.material.opacity = THREE.MathUtils.clamp((camDist - 3) / 10, 0, 0.35);
      ballShadow.visible = state.ball.visible && state.ball.y < 40;
      const sh = 0.12 + state.ball.y * 0.03;
      ballShadow.scale.set(sh, sh, 1);
      ballShadow.position.set(state.ball.x, 0.025, state.ball.z);
      ballShadow.material.opacity = Math.max(0.15, 1 - state.ball.y / 30);
      if (state.ball.visible) trail.push(state.ball, t);

      // Batter (right-handed, third-base side, facing the plate).
      batter.visible = state.batterVisible;
      bat.visible = state.batterVisible;
      if (state.batterVisible) {
        const bodyX = state.batterInnerX + 0.36;
        batter.root.position.set(bodyX, 0, 0.22);
        batter.root.rotation.y = -Math.PI / 2;
        const sw = Math.min(1, state.batAngle / 150);
        batter.applyPose({ ...POSES.batStance, hipsY: -sw * 1.0, spineY: -sw * 0.6, LhipX: -0.35 - sw * 0.2, Rknee: 0.35 + sw * 0.4 }, dt, 30);
        const hands = placeBat(bat, state.batAngle, state.batterInnerX);
        tmpPole.set(bodyX + 0.3, 0.6, -0.4);
        batter.reach('L', hands.knob, tmpPole);
        batter.reach('R', hands.grip, tmpPole);
      }

      // Catcher.
      const cs = state.catcher;
      catcher.root.position.set(cs.x, 0, cs.z);
      catcher.root.rotation.y = sc.type === 'homePlay' ? Math.PI * 0.75 : 0;
      const cPose = cs.stance === 'crouch' ? POSES.catcherCrouch : cs.stance === 'tag' ? POSES.catcherTag
        : cs.stance === 'throw' ? { ...POSES.catcherStand, RshX: -2.6, Relbow: -0.4, spineX: 0.3, hipsY: -0.3 } : POSES.catcherStand;
      catcher.applyPose(cPose, dt, 16);
      mitt.position.set(state.mitt.x, state.mitt.y, state.mitt.z);
      mitt.lookAt(camera.position.x, state.mitt.y, camera.position.z);
      tmpHand.set(state.mitt.x + 0.04, state.mitt.y - 0.06, state.mitt.z + 0.02);
      tmpPole.set(cs.x + 0.6, 0.2, cs.z - 0.3);
      catcher.reach('L', tmpHand, tmpPole);

      // Pitcher windup on pitch plays.
      const pitchPlay = sc.type === 'pitch' || sc.type === 'checkSwing' || sc.type === 'interference';
      pitcher.applyPose(pitchPlay ? pitcherPose(t / PITCH_WINDUP) : { ...POSES.pitcherSet, spineX: 0.2, neckX: -0.2 }, dt, 18);

      // Runner.
      runner.visible = state.runner.visible;
      if (state.runner.visible) {
        const back = state.runner.slide ? 0.9 : 0;
        runner.root.position.set(state.runner.x + 0.7071 * back, 0, state.runner.z + 0.7071 * back);
        runner.root.rotation.y = Math.atan2(-1, -1);
        const along = Math.hypot(state.runner.x, state.runner.z);
        runner.applyPose(state.runner.slide ? SLIDE_POSE : runPose((along / 1.1) * Math.PI), dt, state.runner.slide ? 12 : 40);
      }
    },

    /** A gameplay event at a point, scaled by its weight 0..1 (visuals + camera; the game plays sound). */
    event(kind, at, w = 0.5) {
      switch (kind) {
        case 'mitt': fx.emit('mitt', at, w); rig.shake(0.18 + 0.25 * w); rig.zoomPunch(-0.6 - w); break;
        case 'bat': fx.emit('bat', at, w); rig.shake(0.3 + 0.3 * w); break;
        case 'land': fx.emit('land', at, w.onChalk, w.onDirt); break;
        case 'slide': fx.emit('slide', at, _v.set(-0.7, 0, -0.7)); rig.shake(0.25); break;
        case 'step': fx.emit('step', at); break;
        case 'homeRun':
          for (let i = 0; i < 6; i++) setTimeout(() => fx.emit('firework', { x: ((i % 3) - 1) * 25, y: 55 + (i % 2) * 15, z: field.fenceDistance + 30 }), i * 320);
          crowd.excite(1);
          break;
        case 'correctBig': crowd.excite(0.9); fx.emit('confetti', { x: 0, y: 8, z: -14 }); rig.zoomPunch(-3); break;
        case 'correct': crowd.excite(0.45); rig.zoomPunch(-1.5); break;
        case 'wrong': crowd.excite(0.15); rig.shake(0.35); break;
        default: break;
      }
    },

    /** True the first time `id` is seen since the last setPlay/startReplay. */
    once(id) { if (fired.has(id)) return false; fired.add(id); return true; },

    update(dt) {
      clock += dt;
      // Title: a slow broadcast drift across the park so the menu world is never frozen.
      if (titleMode) {
        const a = Math.sin(clock * 0.06) * 0.35;
        rig.goTo({ pos: { x: Math.sin(a) * 34, y: 14 + Math.sin(clock * 0.11) * 2, z: -Math.cos(a) * 34 + 2 }, look: BROADCAST_VIEW.look, fov: 50 }, 0.6);
      }
      rig.update(dt);
      crowd.update(dt);
      stadium.update(dt);
      fx.update(dt);
    },

    /** Render through the post chain; renderer.info then holds the whole frame's counts. */
    render() { renderer.info.reset(); composer.render(); },
  };
}

/** Pose the bat from the kinematics angle; returns world points for the two hands. */
function placeBat(bat, batAngle, innerX) {
  const th = THREE.MathUtils.degToRad(batAngle);
  const elev = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(55, 5, Math.min(1, batAngle / 60)));
  const dir = new THREE.Vector3(-Math.sin(th) * Math.cos(elev), Math.sin(elev), -Math.cos(th) * Math.cos(elev));
  const knob = new THREE.Vector3(innerX + 0.1, 1.08, 0.08);
  bat.position.copy(knob);
  bat.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  return { knob, grip: knob.clone().addScaledVector(dir, 0.09) };
}

function buildOverlays(scene, field) {
  const group = new THREE.Group();
  scene.add(group);
  const zoneMat = new THREE.LineBasicMaterial({ color: 0xffd23f, depthTest: false, toneMapped: false });
  const zoneFill = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.12, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false });
  const marker = new THREE.Mesh(new THREE.SphereGeometry(field.ballRadius, 20, 14), new THREE.MeshBasicMaterial({ color: 0xff3b5c, depthTest: false, toneMapped: false }));
  marker.renderOrder = 10;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.16, 40), new THREE.MeshBasicMaterial({ color: 0xff3b5c, side: THREE.DoubleSide, toneMapped: false }));
  ring.rotation.x = -Math.PI / 2;
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(field.throwLaneHalfWidth * 2, 6), new THREE.MeshBasicMaterial({ color: 0xff3b5c, transparent: true, opacity: 0.25, depthWrite: false, toneMapped: false }));
  lane.rotation.x = -Math.PI / 2;
  lane.position.set(0, 0.03, 2);
  group.add(marker, ring, lane);
  group.visible = false;
  let dyn = [];
  return {
    hide() { group.visible = false; },
    show(sc) {
      group.visible = true;
      dyn.forEach((d) => group.remove(d));
      dyn = [];
      marker.visible = ring.visible = lane.visible = false;
      marker.scale.setScalar(1);
      const p = sc.params;
      if (p.zone && sc.type !== 'homePlay') {
        const h = p.zone.top - p.zone.bottom;
        const box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(field.plateWidth, h, field.plateDepth)), zoneMat);
        box.position.set(0, p.zone.bottom + h / 2, field.plateDepth / 2);
        box.renderOrder = 9;
        const face = new THREE.Mesh(new THREE.PlaneGeometry(field.plateWidth, h), zoneFill);
        face.position.set(0, p.zone.bottom + h / 2, field.plateDepth);
        face.renderOrder = 8;
        dyn.push(box, face);
        marker.visible = true;
        marker.position.set(p.cross.x, p.cross.y, field.plateDepth / 2);
      }
      if (sc.type === 'interference' && p.subtype === 'batter') lane.visible = true;
      if (sc.type === 'fairFoul') {
        ring.visible = true;
        ring.position.set(p.point.x, 0.03, p.point.z);
        marker.visible = true;
        marker.position.set(p.point.x, field.ballRadius, p.point.z);
        marker.scale.setScalar(2);
      }
      if (sc.type === 'homeRunFoul') {
        marker.visible = true;
        marker.scale.setScalar(5);
        marker.position.set(p.cross.x, p.cross.y, p.cross.z);
        const pp = linePoint(p.side, field.fenceDistance, 0);
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(field.foulPoleRadius + 0.05, field.foulPoleRadius + 0.05, 30, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
        beam.position.set(pp.x, 15, pp.z);
        dyn.push(beam);
      }
      dyn.forEach((d) => group.add(d));
    },
  };
}

function viewFor(sc, field) {
  const p = sc.params;
  switch (sc.type) {
    case 'pitch':
    case 'checkSwing':
    case 'interference':
      // Plate umpire in the slot between catcher and batter.
      return p.subtype === 'batter'
        ? { pos: { x: -0.5, y: 1.85, z: -2.6 }, look: { x: 0.1, y: 0.9, z: 6 } }
        // Umpire's slot: behind the catcher, over the inside corner (batter side), eyes above the catcher's head.
        : { pos: { x: 0.38, y: 1.78, z: -2.45 }, look: { x: -0.05, y: 0.55, z: 3.2 }, fov: 46 };
    case 'homePlay':
      return { pos: { x: -3.6, y: 1.4, z: 2.9 }, look: { x: 0.7, y: 0.35, z: 0.4 } };
    case 'fairFoul': {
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
      return BROADCAST_VIEW;
  }
}

/** Evidence angles: straight behind the zone, low beside the plate, above the landing spot, beside the pole. */
function replayViewFor(sc, field) {
  const p = sc.params;
  switch (sc.type) {
    case 'pitch':
    case 'checkSwing':
      // From behind and to the first-base side, so the catcher and mitt are not between the camera and the zone.
      return { pos: { x: -2.7, y: 1.75, z: -2.3 }, look: { x: 0, y: (p.zone.bottom + p.zone.top) / 2, z: 0.2 }, fov: 30 };
    case 'interference':
      return p.subtype === 'batter'
        ? { pos: { x: -2.2, y: 3.4, z: -2.6 }, look: { x: 0.3, y: 0.6, z: 1.5 }, fov: 50 }
        : { pos: { x: -1.6, y: 1.3, z: -0.4 }, look: { x: 0.2, y: 0.9, z: -0.2 }, fov: 45 };
    case 'homePlay':
      return { pos: { x: -2.2, y: 0.7, z: 1.4 }, look: { x: 0.5, y: 0.2, z: 0.2 }, fov: 45 };
    case 'fairFoul': {
      const back = linePoint(p.side, p.along - 3, -1.2);
      return { pos: { x: back.x, y: 3.2, z: back.z }, look: { x: p.point.x, y: 0, z: p.point.z }, fov: 40 };
    }
    case 'homeRunFoul': {
      const pole = linePoint(p.side, field.fenceDistance - 14, -2);
      return { pos: { x: pole.x, y: p.cross.y + 1, z: pole.z }, look: { x: p.cross.x, y: p.cross.y, z: p.cross.z }, fov: 40 };
    }
    default:
      return BROADCAST_VIEW;
  }
}
