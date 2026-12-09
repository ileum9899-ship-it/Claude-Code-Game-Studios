/** DOM overlay: HUD, call buttons, prompt/timer, result card, title/summary panels. */
export function createUi(doc = document) {
  const $ = (id) => doc.getElementById(id);
  let onCall = () => {};
  return {
    onCall(fn) { onCall = fn; },
    hud({ play, title, score, streak }) {
      $('hud').classList.remove('hidden');
      $('hud-play').textContent = `플레이 ${play}`;
      $('hud-title').textContent = title;
      $('hud-score').textContent = `${score}점${streak > 1 ? ` · 🔥${streak}` : ''}`;
    },
    showCalls(labels, enabled) {
      const box = $('calls');
      if (!labels) { box.classList.add('hidden'); return; }
      box.classList.remove('hidden');
      box.replaceChildren(...labels.map((label, i) => {
        const b = doc.createElement('button');
        b.innerHTML = `<span class="key">${i + 1}</span>`;
        b.append(label);
        b.disabled = !enabled;
        b.addEventListener('click', () => onCall(i));
        return b;
      }));
    },
    showPrompt(on) { $('prompt').classList.toggle('hidden', !on); },
    timer(frac) { $('timer-fill').style.transform = `scaleX(${frac})`; },
    showResult(r) {
      $('result').classList.toggle('hidden', !r);
      if (!r) return;
      const v = $('result-verdict');
      v.textContent = r.verdict;
      v.className = r.ok ? 'ok' : 'bad';
      $('result-truth').textContent = r.truth;
      $('result-evidence').textContent = r.evidence;
      $('result-points').textContent = r.points;
    },
    showTitle(on) { $('title').classList.toggle('hidden', !on); },
    showSummary(s) {
      $('summary').classList.toggle('hidden', !s);
      if (!s) return;
      $('sum-grade').textContent = s.grade;
      $('sum-title').textContent = s.title;
      $('sum-stats').textContent = s.stats;
    },
  };
}
