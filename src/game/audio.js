/**
 * Small sound manager over HTMLAudioElement. Files come from assets/audio
 * (served at /audio/...). Browsers block audio until a user gesture: call
 * unlock() from the start button handler.
 */
export const SOUND_FILES = {
  mitt: ['audio/sfx/mitt/mitt_pop_01.ogg', 'audio/sfx/mitt/mitt_pop_02.ogg'],
  tick: ['audio/sfx/mitt/mitt_pop_03.ogg'],
  bat: ['audio/sfx/bat/bat_crack_01.ogg', 'audio/sfx/bat/bat_crack_02.ogg', 'audio/sfx/bat/bat_crack_03.ogg'],
  cheerSoft: ['audio/crowd/crowd_cheer_soft.ogg'],
  cheerStrong: ['audio/crowd/crowd_cheer_strong.ogg'],
  ambience: ['audio/crowd/crowd_ambience_loop.ogg'],
};

/** @param {{ambienceVolume:number}} presentation tuning.presentation */
export function createAudio(presentation, files = SOUND_FILES) {
  const cache = new Map();
  let ambience = null;
  let enabled = false;
  let n = 0;
  const get = (src) => {
    if (!cache.has(src)) { const a = new Audio(src); a.preload = 'auto'; cache.set(src, a); }
    return cache.get(src);
  };
  Object.values(files).flat().forEach(get);

  return {
    unlock() {
      enabled = true;
      if (!ambience) {
        ambience = get(files.ambience[0]);
        ambience.loop = true;
        ambience.volume = presentation.ambienceVolume;
      }
      ambience.play().catch(() => {});
    },
    /** Play one variant of a named sound. */
    play(name, volume = 1) {
      if (!enabled || !files[name]) return;
      const list = files[name];
      const node = get(list[n++ % list.length]).cloneNode();
      node.volume = Math.max(0, Math.min(1, volume));
      node.play().catch(() => {});
    },
  };
}
