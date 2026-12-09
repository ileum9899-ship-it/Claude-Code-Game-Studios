/**
 * Game flow: title -> play -> call -> result (+replay) -> ... -> summary.
 * Owns time; the world only renders what kinematics says for the current t.
 */
import { createRng } from './logic/rng.js';
import { nextScenario, generateScenario, pitchArrival } from './logic/scenarios.js';
import { sampleScenario } from './logic/kinematics.js';
import { scoreCall, gradeFor } from './logic/scoring.js';
import { CALL_LABELS, SCENARIO_TITLES } from '../data/calls.js';
import { evidenceText } from './evidence.js';

/** Timed sound cues for a scenario: [{t, name, volume}] */
function cuesFor(sc) {
  const p = sc.params;
  switch (sc.type) {
    case 'pitch':
    case 'checkSwing':
      return [{ t: pitchArrival(p), name: 'mitt', volume: 1 }];
    case 'interference':
      return p.subtype === 'catcher'
        ? [...(p.mittGap <= 0 ? [{ t: p.swing.start + 0.16, name: 'tick', volume: 0.8 }] : []), { t: pitchArrival(p), name: 'mitt', volume: 0.9 }]
        : [{ t: pitchArrival(p), name: 'mitt', volume: 1 }];
    case 'homePlay':
      return [{ t: p.catchTime, name: 'mitt', volume: 0.9 }];
    case 'fairFoul':
    case 'homeRunFoul':
      return [{ t: p.hitTime, name: 'bat', volume: 1 }];
    default:
      return [];
  }
}

/**
 * @param {{world:object, audio:object, ui:object, tuning:object, seed:number, forcedType?:string}} deps
 */
export function createGame({ world, audio, ui, tuning, seed, forcedType }) {
  const S = tuning.session, P = tuning.presentation;
  let rng = createRng(seed);
  let mode = 'title';
  let sc = null, t = 0, prevT = 0, speed = 1;
  let decisionStart = 0, now = 0;
  let replaying = false;
  const stats = { plays: 0, correct: 0, score: 0, streak: 0, best: 0 };

  function startGame() {
    rng = createRng(seed);
    Object.assign(stats, { plays: 0, correct: 0, score: 0, streak: 0, best: 0 });
    audio.unlock();
    ui.showTitle(false);
    ui.showSummary(null);
    nextPlay();
  }

  function nextPlay() {
    if (stats.plays >= S.playsPerGame) return finish();
    sc = forcedType ? generateScenario(forcedType, rng, tuning) : nextScenario(rng, tuning);
    stats.plays++;
    t = 0; prevT = 0; replaying = false; mode = 'play';
    world.setView(sc);
    ui.hud({ play: `${stats.plays}/${S.playsPerGame}`, title: SCENARIO_TITLES[sc.type], score: stats.score, streak: stats.streak });
    ui.showCalls(sc.options.map((id) => CALL_LABELS[id]), false);
    ui.showPrompt(false);
    ui.showResult(null);
  }

  function makeCall(index) {
    if (mode !== 'decide') return;
    const id = sc.options[index];
    if (!id) return;
    judge(id);
  }

  function judge(id) {
    const timeLeft = Math.max(0, S.decisionSeconds - (now - decisionStart));
    const correct = id === sc.truth;
    const points = scoreCall({ correct, timeLeft, closeness: sc.closeness, streak: stats.streak }, tuning.scoring, S.decisionSeconds);
    stats.score += points;
    stats.correct += correct ? 1 : 0;
    stats.streak = correct ? stats.streak + 1 : 0;
    stats.best = Math.max(stats.best, stats.streak);
    if (correct) audio.play(sc.closeness < tuning.scoring.closeCallFraction || sc.truth === 'homeRun' ? 'cheerStrong' : 'cheerSoft', 0.8);
    mode = 'result';
    ui.showPrompt(false);
    ui.showCalls(null);
    ui.hud({ play: `${stats.plays}/${S.playsPerGame}`, title: SCENARIO_TITLES[sc.type], score: stats.score, streak: stats.streak });
    ui.showResult({
      ok: correct,
      verdict: id === null ? '시간 초과!' : correct ? '정확한 판정!' : '오심!',
      truth: `정답: ${CALL_LABELS[sc.truth]}${id && !correct ? ` (내 판정: ${CALL_LABELS[id]})` : ''}`,
      evidence: evidenceText(sc),
      points: correct ? `+${points}점${stats.streak > 1 ? ` · ${stats.streak}연속` : ''}` : '연속 기록 초기화',
    });
    replay();
  }

  function replay() {
    if (mode !== 'result') return;
    replaying = true;
    t = Math.max(0, sc.callableAt - P.replayLeadSeconds);
    prevT = t;
    world.setView(sc);
    world.showEvidence(sc);
  }

  function finish() {
    mode = 'summary';
    ui.showCalls(null); ui.showPrompt(false); ui.showResult(null);
    const acc = stats.correct / S.playsPerGame;
    const g = gradeFor(acc, tuning.scoring);
    ui.showSummary({ grade: `${g.label} 등급`, title: g.title,
      stats: `정확도 ${(acc * 100).toFixed(0)}% · ${stats.score}점 · 최다 연속 ${stats.best}` });
  }

  /** Advance one frame. @param {number} dt real seconds */
  function update(dt) {
    now += dt;
    if (!sc) { world.render(); return; }
    if (mode === 'play' || mode === 'decide' || mode === 'result') {
      const inSlowWindow = sc.slowMo < 1 && t > sc.callableAt - P.slowMoWindowSeconds && t < sc.callableAt + 0.3;
      speed = replaying ? P.replaySlowMo : inSlowWindow ? sc.slowMo : 1;
      t = Math.min(sc.duration, t + dt * speed);
      if (!replaying) for (const c of cuesFor(sc)) if (prevT < c.t && t >= c.t) audio.play(c.name, c.volume);
      prevT = t;
      if (mode === 'play' && t >= sc.callableAt) {
        mode = 'decide';
        decisionStart = now;
        ui.showCalls(sc.options.map((id) => CALL_LABELS[id]), true);
        ui.showPrompt(true);
      }
      if (mode === 'decide') {
        const left = S.decisionSeconds - (now - decisionStart);
        ui.timer(Math.max(0, left / S.decisionSeconds));
        if (left <= 0) judge(null);
      }
    }
    world.apply(sampleScenario(sc, t), sc, t);
    world.render();
  }

  return {
    startGame, makeCall, replay, update, nextPlay,
    get mode() { return mode; },
    get scenario() { return sc; },
    get stats() { return { ...stats }; },
    /** QA hook: jump the play clock (used by the screenshot script). */
    seek(time) { t = time; prevT = time; },
  };
}
