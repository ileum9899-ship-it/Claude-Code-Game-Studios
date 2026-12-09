/**
 * DOM overlay: broadcast scorebug, play chip, decision dial, call buttons, call
 * banner, result card, title/summary screens, teaching cards, settings and the
 * error card. Every panel has enter motion and a sound; results carry ✓/✗ icons
 * as well as colour. `sfx(name)` is injected so the UI never owns audio.
 */
export function createUi({ doc = document, sfx = () => {} } = {}) {
  const $ = (id) => doc.getElementById(id);
  let onCall = () => {};
  let shownScore = 0, scoreTween = 0, lastSecond = -1;

  // Hover + click sounds on every button, wired once by delegation.
  doc.addEventListener('pointerover', (e) => { const b = e.target.closest?.('button'); if (b && !b.disabled && e.pointerType === 'mouse') sfx('uiHover'); });
  doc.addEventListener('click', (e) => { const b = e.target.closest?.('button'); if (b) sfx(b.disabled ? 'denied' : 'uiClick'); }, true);

  function restartAnim(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  function show(el, on, inSound, outSound) {
    const was = !el.classList.contains('hidden');
    el.classList.toggle('hidden', !on);
    if (on && !was && inSound) sfx(inSound);
    if (!on && was && outSound) sfx(outSound);
  }

  function countUp(target) {
    cancelAnimationFrame(scoreTween);
    const from = shownScore, t0 = performance.now(), dur = 600;
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      shownScore = Math.round(from + (target - from) * (1 - Math.pow(1 - k, 3)));
      $('hud-score').textContent = shownScore;
      if (k < 1) scoreTween = requestAnimationFrame(step);
    };
    scoreTween = requestAnimationFrame(step);
  }

  return {
    onCall(fn) { onCall = fn; },

    hud({ play, score, streak }) {
      show($('hud'), true);
      $('btn-settings-ingame').classList.remove('hidden');
      $('hud-play').textContent = play;
      if (score !== shownScore) { countUp(score); restartAnim($('hud-score').parentElement, 'bump'); }
      const s = $('hud-streak');
      if (s.textContent !== String(streak)) restartAnim(s.parentElement, 'bump');
      s.textContent = streak;
      $('hud-streak-cell').classList.toggle('hot', streak >= 3);
    },
    hideHud() { $('hud').classList.add('hidden'); $('btn-settings-ingame').classList.add('hidden'); },
    resetScore() { shownScore = 0; $('hud-score').textContent = '0'; },

    /** One dot per play: ✓ / ✗ / number, current play outlined. */
    dots(history, total, current) {
      const box = $('dots');
      box.replaceChildren(...Array.from({ length: total }, (_, i) => {
        const d = doc.createElement('i');
        if (history[i] === true) { d.className = 'ok'; d.textContent = '✓'; }
        else if (history[i] === false) { d.className = 'bad'; d.textContent = '✗'; }
        if (i === current) d.classList.add('now');
        return d;
      }));
    },

    chip(text) {
      const c = $('chip');
      if (!text) { c.classList.add('hidden'); return; }
      $('chip-text').textContent = text;
      c.classList.remove('hidden');
      restartAnim(c, 'x');
      sfx('whoosh');
    },
    replayTag(on) { show($('replay-tag'), on); },

    showCalls(labels, enabled) {
      const box = $('calls');
      if (!labels) { show(box, false); return; }
      box.classList.toggle('waiting', !enabled);
      const same = box.children.length === labels.length && !box.classList.contains('hidden');
      if (!same) {
        box.replaceChildren(...labels.map((label, i) => {
          const b = doc.createElement('button');
          b.innerHTML = `<span class="key">${i + 1}</span>`;
          b.append(label);
          b.addEventListener('click', () => onCall(i));
          return b;
        }));
      }
      [...box.children].forEach((b) => { b.disabled = !enabled; });
      show(box, true);
      if (enabled) box.children[0]?.focus({ preventScroll: true });
    },

    showPrompt(on) { show($('prompt'), on, 'panelIn'); lastSecond = -1; },
    /** Dial: frac remaining 0..1; ticks once per second in the last second. */
    timer(frac, secondsLeft) {
      $('dial-fill').style.strokeDashoffset = String(169.6 * (1 - frac));
      const sec = Math.ceil(secondsLeft);
      $('dial-num').textContent = sec;
      $('dial').classList.toggle('low', secondsLeft <= 1);
      if (sec !== lastSecond) { if (lastSecond !== -1 && sec <= 1) sfx('timerTick'); lastSecond = sec; }
    },

    banner(text) {
      const b = $('banner');
      if (!text) { b.classList.add('hidden'); return; }
      $('banner-text').textContent = text;
      b.classList.remove('hidden');
      restartAnim($('banner-text'), 'x');
      const el = $('banner-text');
      el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    },

    showResult(r) {
      const el = $('result');
      if (!r) { show(el, false, null, 'panelOut'); return; }
      el.className = r.ok ? 'ok' : 'bad';
      $('result-icon').textContent = r.ok ? '✓' : '✗';
      $('result-verdict').textContent = r.verdict;
      $('result-truth').textContent = r.truth;
      $('result-evidence').textContent = r.evidence;
      $('result-points').textContent = r.points;
      show(el, true, 'panelIn');
      $('btn-next').focus({ preventScroll: true });
    },

    showTitle(on, best) {
      show($('title'), on);
      if (on) {
        $('best').textContent = best?.score ? `BEST ${best.score}점 · ${best.grade} 등급` : '';
        $('btn-start').focus({ preventScroll: true });
      }
    },

    /** First-time card; resolves when dismissed. */
    teach(title, html) {
      return new Promise((resolve) => {
        $('teach-title').textContent = title;
        $('teach-body').innerHTML = html;
        show($('teach'), true, 'toast');
        const btn = $('btn-teach');
        btn.focus({ preventScroll: true });
        btn.onclick = () => { show($('teach'), false, null, 'panelOut'); resolve(); };
      });
    },
    get teaching() { return !$('teach').classList.contains('hidden'); },

    showSummary(s) {
      const el = $('summary');
      show(el, !!s);
      if (!s) return;
      $('sum-grade').textContent = s.grade;
      $('sum-title').textContent = s.title;
      $('sum-stars').replaceChildren(...[0, 1, 2].map((i) => {
        const sp = doc.createElement('span');
        sp.textContent = '★';
        if (i >= s.stars) sp.className = 'off';
        sp.style.animationDelay = `${0.5 + i * 0.25}s`;
        return sp;
      }));
      $('sum-stats').innerHTML = s.stats.map(([v, l]) => `<div><b>${v}</b><small>${l}</small></div>`).join('');
      $('sum-record').classList.toggle('hidden', !s.record);
      $('btn-again').focus({ preventScroll: true });
    },

    /** Settings dialog bound to a settings object; `onChange(key)` after each edit. */
    bindSettings(settings, onChange) {
      const panel = $('settings');
      panel.querySelectorAll('[data-key]').forEach((input) => {
        const k = input.dataset.key;
        const read = () => (input.type === 'checkbox' ? input.checked : input.type === 'range' ? Number(input.value) : input.value);
        input.addEventListener('input', () => { settings[k] = read(); onChange(k); });
      });
      const open = () => {
        panel.querySelectorAll('[data-key]').forEach((input) => {
          const v = settings[input.dataset.key];
          if (input.type === 'checkbox') input.checked = v; else input.value = v;
        });
        $('settings-note').textContent = '';
        show(panel, true, 'panelIn');
        $('btn-settings-close').focus({ preventScroll: true });
      };
      $('btn-settings').addEventListener('click', open);
      $('btn-settings-ingame').addEventListener('click', open);
      $('btn-settings-close').addEventListener('click', () => show(panel, false, null, 'panelOut'));
      return { note: (t) => { $('settings-note').textContent = t; }, get open() { return !panel.classList.contains('hidden'); },
        close: () => show(panel, false, null, 'panelOut') };
    },

    error(msg) { $('error-text').textContent = msg; $('error').classList.remove('hidden'); },
    loaded() { $('loading').classList.add('done'); },
  };
}
