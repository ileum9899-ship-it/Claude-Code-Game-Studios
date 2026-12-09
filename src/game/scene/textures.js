/**
 * Procedural canvas textures (grass mowing pattern, infield dirt, seats, ad boards).
 * Drawn once at load, never per frame.
 */
import * as THREE from 'three';

/** Small seeded RNG for cosmetic noise (kept apart from the gameplay RNG). */
export function cosmeticRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function finish(c, renderer, { repeat = [1, 1], srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function speckle(ctx, w, h, rnd, count, colors, size) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[Math.floor(rnd() * colors.length)];
    const s = size * (0.4 + rnd());
    ctx.fillRect(rnd() * w, rnd() * h, s, s);
  }
}

/** Grass with a checkerboard mowing pattern; one tile = `tileMetres` square in the world. */
export function grassTexture(renderer) {
  const N = 1024;
  const [c, ctx] = canvas(N, N);
  const rnd = cosmeticRng(11);
  const bands = 8;
  for (let i = 0; i < bands; i++) {
    for (let j = 0; j < bands; j++) {
      ctx.fillStyle = (i + j) % 2 ? '#3e8a35' : '#4c9c3f';
      ctx.fillRect((i * N) / bands, (j * N) / bands, N / bands, N / bands);
    }
  }
  speckle(ctx, N, N, rnd, 60000, ['rgba(20,60,20,.25)', 'rgba(120,170,80,.18)', 'rgba(30,80,30,.2)'], 2);
  return finish(c, renderer);
}

/** Infield clay: warm base, raked streaks, pebbles. */
export function dirtTexture(renderer) {
  const N = 512;
  const [c, ctx] = canvas(N, N);
  const rnd = cosmeticRng(23);
  ctx.fillStyle = '#b07a4f';
  ctx.fillRect(0, 0, N, N);
  for (let y = 0; y < N; y += 3) {
    ctx.fillStyle = `rgba(${rnd() > 0.5 ? '90,55,30' : '200,150,105'},${0.05 + rnd() * 0.08})`;
    ctx.fillRect(0, y, N, 1 + rnd() * 2);
  }
  speckle(ctx, N, N, rnd, 9000, ['rgba(80,48,26,.35)', 'rgba(220,180,140,.3)', 'rgba(120,80,50,.3)'], 1.6);
  return finish(c, renderer, { repeat: [6, 6] });
}

/** Seat rows for the bowl (stripes along u). */
export function seatTexture(renderer) {
  const [c, ctx] = canvas(64, 256);
  ctx.fillStyle = '#1d2733';
  ctx.fillRect(0, 0, 64, 256);
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = '#2c4a7a';
    ctx.fillRect(0, y + 3, 64, 9);
    ctx.fillStyle = '#16202b';
    ctx.fillRect(0, y + 12, 64, 2);
  }
  return finish(c, renderer, { repeat: [80, 1] });
}

/** Outfield wall padding with fictional sponsor boards and a distance marker. */
export function wallTexture(renderer, text) {
  const [c, ctx] = canvas(1024, 128);
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#1d5a3e'); g.addColorStop(1, '#123d2a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 128);
  ctx.fillStyle = '#f2c418';
  ctx.fillRect(0, 0, 1024, 8);
  ctx.font = '900 56px "Black Han Sans", "Oswald", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  ctx.fillText(text, 512, 72);
  return finish(c, renderer);
}

/** Fictional ad panel (no real brands). */
export function adTexture(renderer, { bg, fg, text, sub }) {
  const [c, ctx] = canvas(512, 128);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = 'rgba(255,255,255,.12)';
  ctx.fillRect(0, 0, 512, 64);
  ctx.fillStyle = fg;
  ctx.font = '900 54px "Oswald", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, sub ? 54 : 66);
  if (sub) {
    ctx.font = '600 24px "Oswald", sans-serif';
    ctx.fillText(sub, 256, 100);
  }
  return finish(c, renderer);
}

/** Soft round blob for contact shadows and glows. */
export function radialTexture(inner = 'rgba(0,0,0,0.55)', outer = 'rgba(0,0,0,0)') {
  const [c, ctx] = canvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Jersey with a number, for the players. */
export function jerseyTexture(renderer, { base, trim, number }) {
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = trim;
  ctx.fillRect(0, 0, 256, 10);
  for (let x = 6; x < 256; x += 22) { ctx.fillStyle = 'rgba(0,0,0,.06)'; ctx.fillRect(x, 0, 2, 256); }
  ctx.fillStyle = trim;
  ctx.font = '900 110px "Oswald", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // CylinderGeometry: u=0.5 is the back (-z); u increases to the viewer's right seen from behind.
  ctx.fillText(String(number), 128, 140);
  ctx.font = '700 40px "Oswald", sans-serif';
  ctx.fillText(String(number), 22, 70);
  return finish(c, renderer);
}
