import { describe, it, expect } from 'vitest';
import { createSave, migrate, defaultSave, SAVE_KEY, SAVE_VERSION } from '../../../src/game/save.js';

function memoryStorage(initial = {}) {
  const m = new Map(Object.entries(initial));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), map: m };
}

describe('save', () => {
  it('starts from defaults with no storage', () => {
    expect(createSave(null).data).toEqual(defaultSave());
  });

  it('falls back to defaults on corrupt JSON', () => {
    const s = createSave(memoryStorage({ [SAVE_KEY]: '{not json' }));
    expect(s.data.best.score).toBe(0);
  });

  it('migrates a v0 save that only had a number', () => {
    const d = migrate({ best: 1234 });
    expect(d.v).toBe(SAVE_VERSION);
    expect(d.best.score).toBe(1234);
    expect(d.settings.sfx).toBe(defaultSave().settings.sfx);
  });

  it('fills settings added after the save was written', () => {
    const d = migrate({ v: 1, settings: { sfx: 0.2 } });
    expect(d.settings.sfx).toBe(0.2);
    expect(d.settings.reducedMotion).toBe(false);
  });

  it('records only a higher score and persists it', () => {
    const st = memoryStorage();
    const s = createSave(st);
    expect(s.submit(500, 'A')).toBe(true);
    expect(s.submit(400, 'B')).toBe(false);
    expect(JSON.parse(st.map.get(SAVE_KEY)).best).toEqual({ score: 500, grade: 'A' });
  });

  it('survives a storage that throws on write', () => {
    const s = createSave({ getItem: () => null, setItem: () => { throw new Error('quota'); } });
    expect(s.write()).toBe(false);
  });
});
