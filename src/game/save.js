/**
 * Versioned local save: best score, settings and which first-time cards were
 * seen. Storage is injected (localStorage in the browser) so this is unit-testable;
 * any read/parse/write failure falls back to defaults instead of crashing.
 */
export const SAVE_KEY = 'callit.save';
export const SAVE_VERSION = 1;

/** @returns {{v:number, best:{score:number, grade:string}, settings:object, seen:Object<string,boolean>}} */
export function defaultSave() {
  return {
    v: SAVE_VERSION,
    best: { score: 0, grade: '' },
    settings: { sfx: 0.9, music: 0.6, ambience: 0.7, shake: 1, reducedMotion: false, quality: 'auto' },
    seen: {},
  };
}

/** Bring an older or partial save up to the current shape. */
export function migrate(data) {
  const d = defaultSave();
  if (!data || typeof data !== 'object') return d;
  // v0 (pre-release) stored only {best:number}.
  if (data.v === undefined && typeof data.best === 'number') return { ...d, best: { score: data.best, grade: '' } };
  return {
    v: SAVE_VERSION,
    best: { ...d.best, ...(data.best || {}) },
    settings: { ...d.settings, ...(data.settings || {}) },
    seen: { ...(data.seen || {}) },
  };
}

/** @param {Storage|null} storage */
export function createSave(storage) {
  let data = defaultSave();
  try {
    const raw = storage?.getItem(SAVE_KEY);
    if (raw) data = migrate(JSON.parse(raw));
  } catch { data = defaultSave(); }
  return {
    get data() { return data; },
    write() {
      try { storage?.setItem(SAVE_KEY, JSON.stringify(data)); return true; } catch { return false; }
    },
    /** Record a finished game; returns true for a new best. */
    submit(score, grade) {
      if (score <= data.best.score) return false;
      data.best = { score, grade };
      this.write();
      return true;
    },
  };
}
