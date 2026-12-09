/**
 * Game flow: title -> (teach card) -> play -> decide -> call banner -> result +
 * replay -> ... -> summary. Owns play time; the world only renders what
 * kinematics says for the current t, so replays and frame rate never change
 * what happened. Presentation (sound, particles, crowd, camera) hangs off the
 * timed events below, scaled by how big the moment is.
 */
import { createRng } from './logic/rng.js';
import { nextScenario, generateScenario, pitchArrival, PITCH_WINDUP } from './logic/scenarios.js';
import { sampleScenario } from './logic/kinematics.js';
import { scoreCall, gradeFor } from './logic/scoring.js';
import { CALL_LABELS, SCENARIO_TITLES, CALL_SHOUTS, TEACH } from '../data/calls.js';
import { evidenceText } from './evidence.js';

/**
 * Timed presentation events for a play. Positions come from the same kinematics
 * the player sees. Crowd sounds before the call stay neutral (never give the
 * answer away): only "ooh" on close plays.
 * @returns {{t:number, sound?:string, vol?:number, fx?:string, at?:object, w?:any}[]}
 */
export function eventsFor(sc, tuning) {
  const p = sc.params, ev = [];
  const at = (t, pick) => pick(sampleScenario(sc, t));
  const close = sc.closeness < tuning.scoring.closeCallFraction;
  switch (sc.type) {
    case 'pitch':
    case 'checkSwing':
    case 'interference': {
      const arr = pitchArrival(p);
      const w = Math.min(1, (p.speed - tuning.pitch.speedMin) / (tuning.pitch.speedMax - tuning.pitch.speedMin));
      ev.push({ t: PITCH_WINDUP, sound: 'whoosh', vol: 0.35 });
      if (p.swing) ev.push({ t: p.swing.start, sound: 'whoosh', vol: 0.8 });
      if (sc.type === 'interference' && p.subtype === 'catcher' && p.mittGap <= 0) ev.push({ t: p.swing.start + 0.16, sound: 'tick', vol: 0.9 });
      ev.push({ t: arr, sound: 'mitt', vol: 0.75 + 0.25 * w, fx: 'mitt', at: at(arr, (s) => s.mitt), w });
      if (sc.type === 'interference' && p.subtype === 'batter') ev.push({ t: p.throwTime, sound: 'whoosh', vol: 0.9 });
      break;
    }
    case 'homePlay': {
      const slideT = p.touchTime - 2.6 / p.runSpeed;
      for (let t = 0.35; t < slideT; t += 0.33) ev.push({ t, fx: 'step', at: at(t, (s) => ({ x: s.runner.x, y: 0.05, z: s.runner.z })), sound: t < slideT - 1.2 ? undefined : 'run', vol: 0.4 });
      ev.push({ t: slideT, sound: 'slide', vol: 1, fx: 'slide', at: at(slideT, (s) => ({ x: s.runner.x, y: 0.1, z: s.runner.z })) });
      ev.push({ t: p.catchTime, sound: 'mitt', vol: 0.9, fx: 'mitt', at: at(p.catchTime, (s) => s.mitt), w: 0.6 });
      ev.push({ t: p.touchTime, fx: 'slide', at: { x: 0.2, y: 0.05, z: 0.3 } });
      break;
    }
    case 'fairFoul':
    case 'homeRunFoul': {
      ev.push({ t: p.hitTime, sound: 'bat', vol: 1, fx: 'bat', at: at(p.hitTime + 0.01, (s) => s.ball), w: 1, excite: 0.35 });
      if (sc.type === 'fairFoul') {
        const onChalk = sc.truth === 'fair' && sc.closeness < 0.25;
        ev.push({ t: sc.callableAt, fx: 'land', at: { x: p.point.x, y: 0.05, z: p.point.z }, w: { onChalk, onDirt: !!p.ground } });
      }
      break;
    }
    default: break;
  }
  if (close) ev.push({ t: sc.callableAt, crowd: 'ooh', vol: 0.8, excite: 0.3 });
  return ev.sort((a, b) => a.t - b.t);
}

/**
 * @param {{world:object, audio:object, ui:object, tuning:object, save:object, seed:number, forcedType?:string}} deps
 */
export function createGame({ world, audio, ui, tuning, save, seed, forcedType }) {
  const S = tuning.session, P = tuning.presentation;
  let rng = createRng(seed);
  let mode = 'title';
  let sc = null, events = [], t = 0, prevT = 0, speed = 1;
  let decisionStart = 0, now = 0, resultAt = 0;
  let replaying = false, paused = false, pendingResult = null;
  const stats = { plays: 0, correct: 0, score: 0, streak: 0, best: 0, history: [] };

  function hud() {
    ui.hud({ play: `${stats.plays}/${S.playsPerGame}`, score: stats.score, streak: stats.streak });
    ui.dots(stats.history, S.playsPerGame, stats.plays - 1);
    world.stadium.scoreboard.draw({ title: 'CALL IT!', line1: sc ? SCENARIO_TITLES[sc.type] : '', score: stats.score,
      play: `${stats.plays}/${S.playsPerGame}`, calls: stats.history });
  }

  function toTitle() {
    mode = 'title'; sc = null;
    ui.hideHud(); ui.showSummary(null); ui.showResult(null); ui.showCalls(null); ui.chip(null); ui.replayTag(false);
    ui.showTitle(true, save.data.best);
    world.showTitle();
    audio.loop('organ');
  }

  function startGame() {
    audio.unlock();
    audio.loop('ambience'); audio.loop('chatter');
    audio.stopLoop('organ');
    rng = createRng(seed);
    Object.assign(stats, { plays: 0, correct: 0, score: 0, streak: 0, best: 0, history: [] });
    ui.resetScore();
    ui.showTitle(false);
    ui.showSummary(null);
    nextPlay();
  }

  async function nextPlay() {
    if (mode === 'teach') return;
    if (stats.plays >= S.playsPerGame) return finish();
    const snap = !sc;
    sc = forcedType ? generateScenario(forcedType, rng, tuning) : nextScenario(rng, tuning);
    events = eventsFor(sc, tuning);
    stats.plays++;
    t = 0; prevT = 0; replaying = false;
    world.setPlay(sc, { snap });
    hud();
    ui.showResult(null); ui.showPrompt(false); ui.replayTag(false); ui.banner(null);
    ui.showCalls(sc.options.map((id) => CALL_LABELS[id]), false);
    if (!save.data.seen[sc.type] && TEACH[sc.type]) {
      mode = 'teach';
      ui.chip(null);
      await ui.teach(SCENARIO_TITLES[sc.type], TEACH[sc.type]);
      save.data.seen[sc.type] = true;
      save.write();
    }
    mode = 'play';
    ui.chip(SCENARIO_TITLES[sc.type]);
  }

  function makeCall(index) {
    if (mode !== 'decide') return;
    const id = sc.options[index];
    if (id) judge(id);
  }

  function judge(id) {
    const timeLeft = Math.max(0, S.decisionSeconds - (now - decisionStart));
    const correct = id === sc.truth;
    const points = scoreCall({ correct, timeLeft, closeness: sc.closeness, streak: stats.streak }, tuning.scoring, S.decisionSeconds);
    const close = sc.closeness < tuning.scoring.closeCallFraction;
    pendingResult = null;
    stats.score += points;
    stats.correct += correct ? 1 : 0;
    stats.streak = correct ? stats.streak + 1 : 0;
    stats.best = Math.max(stats.best, stats.streak);
    stats.history.push(correct);
    mode = 'result';
    resultAt = now;

    ui.banner(id ? CALL_SHOUTS[id] : '시간 초과');
    ui.showPrompt(false);
    ui.showCalls(null);
    ui.chip(null);
    hud();
    // Reaction scaled by the moment: a close call or a home run gets the big one.
    if (correct) {
      audio.play('correct');
      if (sc.truth === 'homeRun') { audio.play('roar'); audio.play('sting'); world.event('homeRun'); world.event('correctBig'); audio.duck(0.4, 3); }
      else if (close) { audio.play('cheerBig'); world.event('correctBig'); audio.duck(0.5, 2.5); }
      else { audio.play(stats.streak >= 3 ? 'cheerMid' : 'cheerSmall'); world.event('correct'); }
    } else {
      audio.play('wrong');
      audio.play(close ? 'aah' : 'boo');
      world.event('wrong');
    }
    // One headline at a time: the result card follows once the banner has had its moment.
    pendingResult = {
      ok: correct,
      verdict: id === null ? '시간 초과!' : correct ? '정확한 판정!' : '오심!',
      truth: `정답: ${CALL_LABELS[sc.truth]}${id && !correct ? ` · 내 판정: ${CALL_LABELS[id]}` : ''}`,
      evidence: evidenceText(sc),
      points: correct ? `+${points}점${stats.streak > 1 ? ` · ${stats.streak}연속` : ''}${close ? ' · 접전 보너스' : ''}` : '연속 기록 초기화',
    };
  }

  function replay() {
    if (mode !== 'result') return;
    replaying = true;
    t = Math.max(0, sc.callableAt - P.replayLeadSeconds);
    prevT = t;
    world.startReplay(sc);
    ui.replayTag(true);
    audio.play('whoosh', 0.7, -3);
  }

  function finish() {
    mode = 'summary';
    ui.showCalls(null); ui.showPrompt(false); ui.showResult(null); ui.chip(null); ui.replayTag(false); ui.hideHud();
    const acc = stats.correct / S.playsPerGame;
    const g = gradeFor(acc, tuning.scoring);
    const stars = { S: 3, A: 2, B: 1 }[g.label] ?? 0;
    const record = save.submit(stats.score, g.label);
    world.showTitle();
    ui.showSummary({ grade: g.label, title: g.title, stars, record,
      stats: [[`${Math.round(acc * 100)}%`, '정확도'], [stats.score, '점수'], [stats.best, '최다 연속']] });
    audio.play('stageClear');
    if (stars) setTimeout(() => audio.play('stars'), 500);
    if (record) setTimeout(() => { audio.play('record'); audio.play('cheerBig'); world.event('correctBig'); }, 1100);
    if (stars === 3) world.event('homeRun');
  }

  function fire(e) {
    const vol = replaying ? 0.6 : 1;
    const pitch = replaying ? -4 : 0; // replays sound slowed down
    if (e.sound) audio.play(e.sound, (e.vol ?? 1) * vol, pitch);
    if (e.fx) world.event(e.fx, e.at, e.w ?? 0.5);
    if (!replaying && e.crowd) audio.play(e.crowd, e.vol ?? 1);
    if (!replaying && e.excite) world.crowd.excite(e.excite);
  }

  /** Advance one frame. @param {number} dt real seconds */
  function update(dt) {
    if (paused) { world.render(); return; }
    now += dt;
    if (sc && (mode === 'play' || mode === 'decide' || mode === 'result')) {
      const inSlowWindow = sc.slowMo < 1 && t > sc.callableAt - P.slowMoWindowSeconds && t < sc.callableAt + 0.3;
      speed = replaying ? P.replaySlowMo : inSlowWindow ? sc.slowMo : 1;
      t = Math.min(sc.duration, t + dt * speed);
      for (const e of events) if (prevT < e.t && t >= e.t) fire(e);
      prevT = t;
      if (mode === 'play' && t >= sc.callableAt) {
        mode = 'decide';
        decisionStart = now;
        ui.showCalls(sc.options.map((id) => CALL_LABELS[id]), true);
        ui.showPrompt(true);
      }
      if (mode === 'decide') {
        const left = S.decisionSeconds - (now - decisionStart);
        ui.timer(Math.max(0, left / S.decisionSeconds), Math.max(0, left));
        if (left <= 0) judge(null);
      }
      // Auto replay shortly after the call (the banner has its moment first).
      if (mode === 'result' && pendingResult && now - resultAt > 0.95) { ui.showResult(pendingResult); pendingResult = null; }
      if (mode === 'result' && !replaying && now - resultAt > 1.1) replay();
    }
    if (sc) world.apply(sampleScenario(sc, t), t, dt);
    world.update(dt);
    world.render();
  }

  return {
    toTitle, startGame, makeCall, replay, update, nextPlay,
    /** Freeze play time (settings open / tab hidden). */
    setPaused(v) { paused = v; },
    get mode() { return mode; },
    get scenario() { return sc; },
    get stats() { return { ...stats }; },
    get time() { return t; },
    get replaying() { return replaying; },
    /** QA hook: jump the play clock (used by the screenshot script). */
    seek(time) { t = time; prevT = time; },
  };
}
