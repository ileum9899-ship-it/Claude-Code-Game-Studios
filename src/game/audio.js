/**
 * Web Audio mixer. Recorded CC0 sounds from assets/audio/game (served at
 * audio/game/<name>.mp3; sources in AUDIO.md), on separate buses
 * (sfx, ui, crowd, music, ambience) with variants, pitch jitter from a cosmetic
 * RNG, a per-sound rate limit and a global voice limit. Browsers start audio
 * suspended: unlock() must run inside a user gesture. Audio pauses while the
 * tab is hidden.
 */
import { cosmeticRng } from './scene/textures.js';

/** name -> { files, bus, vol, jitter (semitones +/-), loop } */
export const SOUNDS = {
  mitt: { files: ['mitt1', 'mitt2', 'mitt3', 'mitt4', 'mitt5'], bus: 'sfx', vol: 1, jitter: 1.2 },
  bat: { files: ['bat1', 'bat2', 'bat3', 'bat4'], bus: 'sfx', vol: 1, jitter: 0.8 },
  tick: { files: ['tick'], bus: 'sfx', vol: 0.7, jitter: 1 },
  slide: { files: ['slide1', 'slide2'], bus: 'sfx', vol: 0.9, jitter: 1 },
  run: { files: ['run'], bus: 'sfx', vol: 0.5, jitter: 0.5 },
  whoosh: { files: ['whoosh'], bus: 'sfx', vol: 0.55, jitter: 1.5 },
  cheerSmall: { files: ['cheerSmall'], bus: 'crowd', vol: 0.8, jitter: 0.4 },
  cheerMid: { files: ['cheerMid'], bus: 'crowd', vol: 0.85, jitter: 0.4 },
  cheerBig: { files: ['cheerBig'], bus: 'crowd', vol: 0.9, jitter: 0.3 },
  roar: { files: ['roar'], bus: 'crowd', vol: 0.9, jitter: 0.3 },
  ooh: { files: ['ooh'], bus: 'crowd', vol: 0.7, jitter: 0.5 },
  aah: { files: ['aah'], bus: 'crowd', vol: 0.7, jitter: 0.5 },
  gasp: { files: ['gasp'], bus: 'crowd', vol: 0.7, jitter: 0.5 },
  boo: { files: ['boo1', 'boo2', 'boo3'], bus: 'crowd', vol: 0.75, jitter: 0.4 },
  uiHover: { files: ['uiHover'], bus: 'ui', vol: 0.35, jitter: 1 },
  uiClick: { files: ['uiClick', 'uiClick2'], bus: 'ui', vol: 0.6, jitter: 0.8 },
  panelIn: { files: ['panelIn'], bus: 'ui', vol: 0.5, jitter: 0.5 },
  panelOut: { files: ['panelOut'], bus: 'ui', vol: 0.45, jitter: 0.5 },
  denied: { files: ['denied'], bus: 'ui', vol: 0.5, jitter: 0 },
  toast: { files: ['toast'], bus: 'ui', vol: 0.5, jitter: 0 },
  correct: { files: ['correct'], bus: 'ui', vol: 0.65, jitter: 0 },
  wrong: { files: ['wrong'], bus: 'ui', vol: 0.6, jitter: 0 },
  timerTick: { files: ['tick'], bus: 'ui', vol: 0.45, jitter: 0 },
  record: { files: ['record'], bus: 'ui', vol: 0.7, jitter: 0 },
  stars: { files: ['stars'], bus: 'ui', vol: 0.6, jitter: 0 },
  stageClear: { files: ['stageClear'], bus: 'music', vol: 0.8, jitter: 0 },
  sting: { files: ['sting'], bus: 'music', vol: 0.7, jitter: 0 },
  organ: { files: ['organ'], bus: 'music', vol: 0.55, jitter: 0, loop: true },
  ambience: { files: ['ambFenway'], bus: 'ambience', vol: 0.8, jitter: 0, loop: true },
  chatter: { files: ['ambTalk'], bus: 'ambience', vol: 0.35, jitter: 0, loop: true },
};

const MAX_VOICES = 20;
const MIN_REPEAT = 0.045; // seconds between two starts of the same sound

/**
 * @param {{ base?: string, settings: {sfx:number, music:number, ambience:number} }} opts
 */
export function createAudio({ base = 'audio/game/', settings }) {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master = null;
  const buses = {};
  const buffers = new Map();
  const lastStart = new Map();
  const voices = [];
  const loops = new Map();
  const rnd = cosmeticRng(4242);

  function busGain(name) {
    if (name === 'music') return settings.music;
    if (name === 'ambience') return settings.ambience;
    return settings.sfx; // sfx, ui and crowd follow the effects slider
  }

  function ensure() {
    if (ctx || !AC) return ctx;
    ctx = new AC();
    master = ctx.createDynamicsCompressor(); // soft safety limiter on the mix
    master.threshold.value = -10; master.ratio.value = 4;
    master.connect(ctx.destination);
    for (const b of ['sfx', 'ui', 'crowd', 'music', 'ambience']) {
      buses[b] = ctx.createGain();
      buses[b].gain.value = busGain(b);
      buses[b].connect(master);
    }
    for (const def of Object.values(SOUNDS)) def.files.forEach(load);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) ctx.suspend(); else ctx.resume();
    });
    return ctx;
  }

  function load(file) {
    if (buffers.has(file)) return buffers.get(file);
    const p = fetch(`${base}${file}.mp3`).then((r) => r.arrayBuffer()).then((a) => ctx.decodeAudioData(a))
      .then((buf) => { buffers.set(file, buf); return buf; })
      .catch(() => null);
    buffers.set(file, p);
    return p;
  }

  function start(name, buf, vol, rate, loop) {
    const def = SOUNDS[name];
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = !!loop;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(g).connect(buses[def.bus]);
    src.start();
    return { src, g };
  }

  return {
    /** Call from a click/tap/key handler. Resumes the context (plays a silent buffer for iOS). */
    unlock() {
      if (!ensure()) return;
      if (ctx.state !== 'running') ctx.resume();
      const s = ctx.createBufferSource();
      s.buffer = ctx.createBuffer(1, 1, 22050);
      s.connect(ctx.destination);
      s.start();
    },

    /** One-shot. `volume` scales the sound's own level; `pitch` adds semitones. */
    play(name, volume = 1, pitch = 0) {
      const def = SOUNDS[name];
      if (!ctx || !def || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      if (now - (lastStart.get(name) ?? -1) < MIN_REPEAT) return;
      lastStart.set(name, now);
      const file = def.files[Math.floor(rnd() * def.files.length)];
      const buf = buffers.get(file);
      if (!buf || buf instanceof Promise) return; // still loading: skip rather than play late
      const semis = pitch + (rnd() * 2 - 1) * def.jitter;
      while (voices.length >= MAX_VOICES) { const v = voices.shift(); try { v.src.stop(); } catch { /* already ended */ } }
      const v = start(name, buf, def.vol * volume, Math.pow(2, semis / 12), false);
      voices.push(v);
      v.src.onended = () => { const i = voices.indexOf(v); if (i >= 0) voices.splice(i, 1); };
    },

    /** Start (or keep) a looping bed, fading in over `fade` seconds. */
    async loop(name, fade = 1.5) {
      if (!ensure() || loops.has(name)) return;
      const def = SOUNDS[name];
      loops.set(name, null);
      const buf = await load(def.files[0]);
      if (!buf || !loops.has(name)) { loops.delete(name); return; }
      const v = start(name, buf, 0, 1, true);
      v.g.gain.setTargetAtTime(def.vol, ctx.currentTime, fade / 3);
      loops.set(name, v);
    },

    /** Fade out and stop a loop. */
    stopLoop(name, fade = 0.8) {
      const v = loops.get(name);
      loops.delete(name);
      if (!v) return;
      v.g.gain.setTargetAtTime(0, ctx.currentTime, fade / 3);
      v.src.stop(ctx.currentTime + fade * 1.5);
    },

    /** Temporarily lower the ambience bed (e.g. under a big crowd reaction). */
    duck(amount = 0.5, seconds = 1.5) {
      if (!ctx) return;
      const g = buses.ambience.gain, t = ctx.currentTime, full = busGain('ambience');
      g.cancelScheduledValues(t);
      g.setTargetAtTime(full * amount, t, 0.05);
      g.setTargetAtTime(full, t + seconds, 0.4);
    },

    /** Re-read the volume settings into the bus gains. */
    applySettings() {
      if (!ctx) return;
      for (const b of Object.keys(buses)) buses[b].gain.setTargetAtTime(busGain(b), ctx.currentTime, 0.05);
    },

    get running() { return !!ctx && ctx.state === 'running'; },
  };
}
