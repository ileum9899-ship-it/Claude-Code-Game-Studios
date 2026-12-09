/**
 * The ballpark: playing field, chalk, fence, foul poles, seating bowl, light
 * towers, scoreboard, night sky. Everything static is built once.
 * Geometry that the rules judge (foul lines, poles, fence radius, plate) comes
 * from tuning.field so what the player sees matches what is judged.
 */
import * as THREE from 'three';
import { linePoint } from '../logic/scenarios.js';
import * as T from './textures.js';

const FAN_START = (5 * Math.PI) / 4; // Circle/Ring geometry laid flat: quarter arc over fair territory

/** Inner radius of the stands at angle phi from straight-away centre field (0..PI). */
function standsInnerRadius(phi, D) {
  if (phi <= 0.85) return D + 3;
  const s = Math.min(1, (phi - 0.85) / (Math.PI - 0.85));
  return 19 + (D + 3 - 19) * Math.pow(1 - s, 2.2);
}

const std = (params) => new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, ...params });

/**
 * @param {THREE.Scene} scene
 * @param {THREE.WebGLRenderer} renderer
 * @param {object} field tuning.field
 * @param {{crowdSpacing:number, upperDeck:boolean}} quality
 * @returns {{crowdSeats: {x:number,y:number,z:number,rot:number}[], scoreboard: {draw:(s:object)=>void}, update:(t:number)=>void}}
 */
export function buildStadium(scene, renderer, field, quality) {
  const D = field.fenceDistance;
  const flat = (mesh, y) => { mesh.rotation.x = -Math.PI / 2; mesh.position.y = y; mesh.receiveShadow = true; scene.add(mesh); return mesh; };

  // ---------------------------------------------------------------- ground --
  const grassTex = T.grassTexture(renderer);
  grassTex.center.set(0.5, 0.5);
  grassTex.rotation = Math.PI / 4;
  grassTex.repeat.set(5, 5);
  flat(new THREE.Mesh(new THREE.PlaneGeometry(320, 320), std({ map: grassTex })), 0).position.z = 80;
  const dirtTex = T.dirtTexture(renderer);
  const dirt = std({ map: dirtTex, roughness: 1 });

  // Warning track along the fence, infield clay arc, home circle, mound.
  flat(new THREE.Mesh(new THREE.RingGeometry(D - 4.6, D + 0.2, 96, 1, FAN_START, Math.PI / 2), dirt), 0.004);
  flat(new THREE.Mesh(new THREE.CircleGeometry(29, 64, FAN_START, Math.PI / 2), dirt), 0.005);
  const b = field.baseDistance;
  const infGrassTex = grassTex.clone();
  infGrassTex.repeat.set(1, 1);
  const inf = flat(new THREE.Mesh(new THREE.PlaneGeometry(b - 2.8, b - 2.8), std({ map: infGrassTex })), 0.007);
  inf.rotation.z = Math.PI / 4;
  inf.position.z = b / Math.SQRT2;
  flat(new THREE.Mesh(new THREE.CircleGeometry(4.2, 48), dirt), 0.008);
  for (const side of [1, -1]) {
    // Clay cut-outs around first and third base, and the base paths.
    const p = linePoint(side, b, 0);
    flat(new THREE.Mesh(new THREE.CircleGeometry(3, 32), dirt), 0.009).position.set(p.x, 0.009, p.z);
  }
  const mound = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.9, 0.25, 40), dirt);
  mound.position.set(0, 0.125, field.moundDistance);
  mound.receiveShadow = true;
  scene.add(mound);
  const rubber = new THREE.Mesh(new THREE.BoxGeometry(0.61, 0.03, 0.15), std({ color: 0xf4f4ef }));
  rubber.position.set(0, 0.26, field.moundDistance);
  scene.add(rubber);

  // --------------------------------------------------------------- chalk --
  const chalk = std({ color: 0xe4e4dc, roughness: 0.85 }); // below the bloom threshold under the key light
  for (const side of [1, -1]) {
    const line = flat(new THREE.Mesh(new THREE.PlaneGeometry(field.foulLineHalfWidth * 2, D), chalk), 0.013);
    line.rotation.z = side * Math.PI / 4;
    const mid = linePoint(side, D / 2, 0);
    line.position.set(mid.x, 0.013, mid.z);
  }
  const s = field.plateWidth / 2;
  const plateShape = new THREE.Shape();
  plateShape.moveTo(0, 0); plateShape.lineTo(s, s); plateShape.lineTo(s, field.plateDepth);
  plateShape.lineTo(-s, field.plateDepth); plateShape.lineTo(-s, s); plateShape.lineTo(0, 0);
  const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(plateShape, { depth: 0.025, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.005, bevelSegments: 1 }), chalk);
  plate.rotation.x = Math.PI / 2;
  plate.position.y = 0.035;
  plate.receiveShadow = true;
  scene.add(plate);
  const lineMat = new THREE.LineBasicMaterial({ color: 0xf6f6f0 });
  const rectLine = (w, h, x, z) => {
    const l = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(w, h)), lineMat);
    l.rotation.x = -Math.PI / 2;
    l.position.set(x, 0.016, z);
    scene.add(l);
  };
  for (const side of [1, -1]) rectLine(1.22, 1.83, side * (field.batterBoxInnerX + 0.61), 0.2);
  rectLine(1.09, 2.44, 0, -1.6); // catcher's box
  for (const side of [1, -1]) {
    const ring = flat(new THREE.Mesh(new THREE.RingGeometry(0.75, 0.82, 40), chalk), 0.015);
    ring.position.set(side * 11, 0.015, -4);
  }
  const corner = (side) => linePoint(side, b - 0.19, -0.19);
  for (const [x, z] of [[corner(-1).x, corner(-1).z], [0, b * Math.SQRT2], [corner(1).x, corner(1).z]]) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.38), chalk);
    base.position.set(x, 0.04, z);
    base.rotation.y = Math.PI / 4;
    base.castShadow = true;
    scene.add(base);
  }

  // ---------------------------------------------------------- fence + ads --
  const panels = 30;
  const span = Math.PI / 2;
  const ads = [
    { bg: '#c8102e', fg: '#fff', text: 'HOMEPLATE COLA', sub: 'ICE COLD SINCE 1921' },
    { bg: '#0b3d91', fg: '#ffcc33', text: 'CALL IT!', sub: 'THE UMPIRE GAME' },
    { bg: '#f2c418', fg: '#1b1b1b', text: 'DIAMOND DOGS', sub: 'HOT DOGS · 7TH INNING' },
    { bg: '#111', fg: '#7df9ff', text: 'NIGHTLINE TV', sub: 'EVERY PITCH LIVE' },
  ].map((a) => T.adTexture(renderer, a));
  const padTex = T.wallTexture(renderer, '');
  for (let i = 0; i < panels; i++) {
    const a = -span / 2 + ((i + 0.5) * span) / panels;
    const w = (D * span) / panels + 0.05;
    const isAd = i % 5 === 2;
    const ad = ads[Math.floor(i / 5) % ads.length];
    const mat = isAd
      ? std({ map: ad, emissiveMap: ad, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.7 })
      : std({ map: padTex, roughness: 0.85 });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, field.fenceHeight), mat);
    panel.position.set(Math.sin(a) * D, field.fenceHeight / 2, Math.cos(a) * D);
    panel.rotation.y = a + Math.PI;
    panel.receiveShadow = true;
    scene.add(panel);
  }
  // Foul poles with screens.
  const poleMat = std({ color: 0xf2c418, emissive: 0xf2c418, emissiveIntensity: 0.35, roughness: 0.5 });
  for (const side of [1, -1]) {
    const pp = linePoint(side, D, 0);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(field.foulPoleRadius, field.foulPoleRadius, field.foulPoleHeight, 20), poleMat);
    pole.position.set(pp.x, field.foulPoleHeight / 2, pp.z);
    pole.castShadow = true;
    scene.add(pole);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.9, field.foulPoleHeight - 6), std({ color: 0xf2c418, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    screen.position.set(pp.x - side * 0.45 / Math.SQRT2, 6 + (field.foulPoleHeight - 6) / 2, pp.z + 0.45 / Math.SQRT2);
    screen.rotation.y = side * Math.PI / 4;
    scene.add(screen);
  }

  // ------------------------------------------------------- seating bowl --
  const seatTex = T.seatTexture(renderer);
  const seatMat = std({ map: seatTex, roughness: 1 });
  const crowdSeats = [];
  const ribbon = makeRibbonTexture(renderer);
  const ribbonMat = new THREE.MeshBasicMaterial({ map: ribbon, toneMapped: false });
  const deck = (r0of, depth, h0, h1, phiMin, gapNearFoulPoles) => {
    const N = 220;
    const pos = [], uv = [], idx = [], fpos = [], fuv = [], fidx = [];
    let v = 0;
    for (let i = 0; i <= N; i++) {
      const th = -Math.PI + (2 * Math.PI * i) / N;
      const phi = Math.abs(th);
      const r0 = r0of(phi);
      const sx = Math.sin(th), sz = Math.cos(th);
      pos.push(sx * r0, h0, sz * r0, sx * (r0 + depth), h1, sz * (r0 + depth));
      uv.push(i / N, 0, i / N, 1);
      fpos.push(sx * r0, h0 - 1.3, sz * r0, sx * r0, h0, sz * r0);
      fuv.push((1 - i / N) * 20, 0, (1 - i / N) * 20, 1); // u runs right-to-left as seen from the field
      if (i < N) {
        const skip = phi < phiMin || (gapNearFoulPoles && Math.abs(phi - Math.PI / 4) < 0.06);
        if (!skip) {
          idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
          fidx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
          // Seats for the crowd: rows across the slope.
          const rows = Math.round(depth / 1.0);
          const arc = ((2 * Math.PI) / N) * (r0 + depth / 2);
          const perRow = Math.max(1, Math.round(arc / quality.crowdSpacing));
          for (let k = 0; k < rows; k++) {
            const f = (k + 0.5) / rows;
            for (let m = 0; m < perRow; m++) {
              const t2 = th + ((m + 0.5) / perRow) * ((2 * Math.PI) / N);
              const r = r0 + depth * f;
              crowdSeats.push({ x: Math.sin(t2) * r, y: h0 + (h1 - h0) * f, z: Math.cos(t2) * r, rot: t2 + Math.PI });
            }
          }
        }
      }
      v += 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, seatMat);
    m.material.side = THREE.DoubleSide;
    m.receiveShadow = true;
    scene.add(m);
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3));
    fg.setAttribute('uv', new THREE.Float32BufferAttribute(fuv, 2));
    fg.setIndex(fidx);
    const fascia = new THREE.Mesh(fg, ribbonMat);
    fascia.material.side = THREE.DoubleSide;
    scene.add(fascia);
    return m;
  };
  deck((phi) => standsInnerRadius(phi, D), 26, 1.6, 15, 0, true);
  if (quality.upperDeck) deck((phi) => standsInnerRadius(phi, D) + 30, 18, 21, 33, 1.3, false);
  // Concourse roof band behind the lower deck.
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(150, 150, 6, 96, 1, true), std({ color: 0x2a313b, side: THREE.BackSide }));
  roof.position.set(0, 37, 30);
  scene.add(roof);

  // -------------------------------------------------------- light towers --
  const glowTex = T.radialTexture('rgba(255,250,235,1)', 'rgba(255,240,200,0)');
  const towerAngles = [-1.15, -0.55, 0.55, 1.15, -2.2, 2.2];
  const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff6e0).multiplyScalar(6) }); // HDR so bloom catches it
  const steel = std({ color: 0x8a919c, roughness: 0.6, metalness: 0.4 });
  for (const a of towerAngles) {
    const phi = Math.abs(a);
    const r = standsInnerRadius(phi, D) + 30;
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 48, 10), steel);
    pole.position.set(x, 24, z);
    scene.add(pole);
    const bank = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(9, 5, 0.6), steel);
    bank.add(frame);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.62, 16), lampMat);
      lamp.position.set(-3.3 + i * 2.2, -1.5 + j * 1.5, -0.32);
      lamp.rotation.y = Math.PI;
      bank.add(lamp);
    }
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff1d0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 }));
    glow.scale.set(26, 18, 1);
    glow.position.z = -1;
    bank.add(glow);
    bank.position.set(x, 50, z);
    bank.lookAt(0, 0, 30);
    bank.rotateY(Math.PI);
    scene.add(bank);
  }

  // ---------------------------------------------------------- scoreboard --
  const sbCanvas = document.createElement('canvas');
  sbCanvas.width = 1024; sbCanvas.height = 512;
  const sbTex = new THREE.CanvasTexture(sbCanvas);
  sbTex.colorSpace = THREE.SRGBColorSpace;
  sbTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const board = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.MeshBasicMaterial({ map: sbTex, toneMapped: false }));
  board.position.set(0, 30, D + 34);
  board.rotation.y = Math.PI;
  scene.add(board);
  const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(42, 22, 1), std({ color: 0x1b2028 }));
  boardFrame.position.set(0, 30, D + 34.6);
  scene.add(boardFrame);
  const legs = new THREE.Mesh(new THREE.BoxGeometry(2, 20, 2), steel);
  legs.position.set(0, 10, D + 35);
  scene.add(legs);
  const scoreboard = { draw: (st) => drawScoreboard(sbCanvas, sbTex, st) };
  scoreboard.draw({ title: 'CALL IT!', line1: 'TONIGHT: YOU ARE THE UMPIRE', score: 0, play: '-', calls: [] });

  // ------------------------------------------------------------- night sky --
  const sky = new THREE.Mesh(new THREE.SphereGeometry(450, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x050b1c) }, mid: { value: new THREE.Color(0x14254a) }, horizon: { value: new THREE.Color(0x4a4560) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; varying vec3 vP;
      void main(){ float h = clamp(vP.y, 0.0, 1.0);
        vec3 c = mix(horizon, mid, smoothstep(0.0, 0.18, h)); c = mix(c, top, smoothstep(0.18, 0.7, h));
        gl_FragColor = vec4(c, 1.0); }`,
  }));
  sky.renderOrder = -1;
  scene.add(sky);
  const starGeo = new THREE.BufferGeometry();
  const starPos = [];
  const starRnd = T.cosmeticRng(99);
  for (let i = 0; i < 900; i++) {
    const u = starRnd() * Math.PI * 2, v = 0.25 + starRnd() * 1.2;
    starPos.push(Math.cos(u) * Math.cos(v) * 420, Math.sin(v) * 420, Math.sin(u) * Math.cos(v) * 420);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xcfd8ff, size: 1.4, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8 })));

  let ribbonT = 0;
  return {
    crowdSeats,
    scoreboard,
    update(dt) {
      ribbonT += dt;
      ribbon.offset.x = (-ribbonT * 0.02) % 1;
    },
  };
}

function makeRibbonTexture(renderer) {
  const c = document.createElement('canvas');
  const items = ['CALL IT!', '★', 'EVERY PITCH MATTERS', '★', 'HOMEPLATE COLA', '★', 'NIGHT GAME', '★'];
  const font = '700 40px "Oswald", sans-serif';
  let ctx = c.getContext('2d');
  ctx.font = font;
  // Size the canvas to the text so the loop never cuts a word.
  c.width = Math.ceil(10 + items.reduce((w, t) => w + ctx.measureText(t).width + 30, 0));
  c.height = 64;
  ctx = c.getContext('2d');
  ctx.fillStyle = '#04070c';
  ctx.fillRect(0, 0, c.width, 64);
  ctx.font = font;
  ctx.textBaseline = 'middle';
  let x = 10;
  items.forEach((t, i) => {
    ctx.fillStyle = i % 2 ? '#ffcc33' : '#7df9ff';
    ctx.fillText(t, x, 34);
    x += ctx.measureText(t).width + 30;
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

/** Diegetic scoreboard: game name, score, play counter and the last calls as ✓/✗. */
function drawScoreboard(c, tex, st) {
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#05080f';
  ctx.fillRect(0, 0, 1024, 512);
  ctx.strokeStyle = '#ffcc33';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 1004, 492);
  ctx.fillStyle = '#ffcc33';
  ctx.font = '900 96px "Black Han Sans", "Oswald", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(st.title, 512, 120);
  ctx.fillStyle = '#7df9ff';
  ctx.font = '700 40px "Noto Sans KR", "Oswald", sans-serif';
  ctx.fillText(st.line1, 512, 190);
  ctx.fillStyle = '#fff';
  ctx.font = '700 46px "Oswald", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`SCORE ${st.score}`, 60, 300);
  ctx.textAlign = 'right';
  ctx.fillText(`PLAY ${st.play}`, 964, 300);
  ctx.textAlign = 'center';
  const n = st.calls.length;
  for (let i = 0; i < n; i++) {
    const x = 512 + (i - (n - 1) / 2) * 70;
    ctx.fillStyle = st.calls[i] ? '#3fe06b' : '#ff5a5a';
    ctx.beginPath();
    ctx.arc(x, 400, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#05080f';
    ctx.font = '900 34px "Oswald", sans-serif';
    ctx.fillText(st.calls[i] ? '✓' : '✗', x, 412);
  }
  tex.needsUpdate = true;
}
