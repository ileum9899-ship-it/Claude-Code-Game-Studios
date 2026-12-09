const { chromium } = require('playwright');
const out = process.argv[2];
const types = (process.argv[3] || 'pitch,checkSwing,homePlay,fairFoul,homeRunFoul,interference').split(',');
const seed = process.argv[4] || '7';
const vp = (process.argv[5] || '1280x720').split('x').map(Number);
const tag = process.argv[6] || 'desk';
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: vp[0], height: vp[1] }, deviceScaleFactor: 1, hasTouch: tag === 'phone', isMobile: tag === 'phone' });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  let first = true;
  for (const type of types) {
    await page.goto(`http://localhost:4173/?type=${type}&seed=${seed}${first ? '&fresh=1' : '&fresh=1'}`);
    await page.waitForTimeout(1500);
    if (first) await page.screenshot({ path: `${out}/${tag}-title.png` });
    await page.click('#btn-start');
    await page.waitForTimeout(700);
    if (await page.isVisible('#teach')) {
      if (first) await page.screenshot({ path: `${out}/${tag}-teach.png` });
      await page.click('#btn-teach');
    }
    first = false;
    await page.waitForFunction(() => window.__game.mode === 'decide', null, { timeout: 60000 });
    await page.waitForTimeout(250);
    const sc = await page.evaluate(() => { const s = window.__game.scenario; return { truth: s.truth, options: s.options, ev: s.evidence }; });
    await page.screenshot({ path: `${out}/${tag}-${type}-decide.png` });
    const idx = sc.options.indexOf(sc.truth);
    await page.evaluate((i) => window.__game.makeCall(i), idx);
    await page.waitForFunction(() => getComputedStyle(document.getElementById('banner-text')).opacity === '1', null, { timeout: 20000 });
    await page.evaluate(() => document.getAnimations().forEach((a) => a.pause()));
    await page.screenshot({ path: `${out}/${tag}-${type}-banner.png` });
    await page.evaluate(() => document.getAnimations().forEach((a) => a.play()));
    await page.waitForFunction(() => window.__game.replaying && window.__game.time >= window.__game.scenario.callableAt - 0.05, null, { timeout: 120000 });
    await page.screenshot({ path: `${out}/${tag}-${type}-replay.png` });
    console.log(type, JSON.stringify({ truth: sc.truth }));
  }
  console.log('errors:', errors.length ? errors.join('\n') : 'none');
  await browser.close();
})();
