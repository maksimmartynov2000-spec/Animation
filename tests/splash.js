// заставка при запуске (11.28): на весь экран до низа, держится заданное время, потом уходит;
// при «уменьшении движения» — без анимаций; под тестами (webdriver) без ?splash сразу убирается
const { chromium } = require('playwright');
const path = require('path');
const URL0 = 'file://' + path.join(__dirname, '..', 'index.html');
const fails = [];
const ok = (c, m) => { console.log((c ? 'ок   ' : 'НЕТ  ') + m); if (!c) fails.push(m); };
(async () => {
  const b = await chromium.launch();
  const sizes = [['i15', 393, 852, true], ['mini', 744, 1133, true], ['ipad', 1194, 834, true], ['mac', 1512, 900, false]];
  for (const [name, w, h, mob] of sizes) for (const rm of [false, true]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, reducedMotion: rm ? 'reduce' : 'no-preference' });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL0 + '?splash=3000');
    await p.waitForTimeout(600);
    const s = await p.evaluate(() => {
      const el = document.getElementById('splash'); if (!el) return null;
      const r = el.getBoundingClientRect(), t = (() => { const rg = document.createRange(); rg.selectNodeContents(el.querySelector('.spl-title')); return rg.getBoundingClientRect(); })(), f = el.querySelector('.spl-fan').getBoundingClientRect(), l = el.querySelector('.spl-load').getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, bg: getComputedStyle(el).backgroundImage !== 'none', anim: el.getAnimations({ subtree: true }).length,
        title: [t.top, t.bottom, t.left, t.right], fan: [f.top, f.bottom], load: [l.top, l.bottom], htmlBg: getComputedStyle(document.documentElement).backgroundColor, on: document.documentElement.classList.contains('spl-on') };
    });
    const tag = `${name}${rm ? ' (меньше движения)' : ''}`;
    ok(!!s, `${tag}: заставка на экране`);
    if (s) {
      ok(s.top <= 0 && s.bottom >= h && s.left <= 0 && s.right >= w, `${tag}: на весь экран до низа`);
      ok(s.bg && s.on && s.htmlBg === 'rgb(15, 34, 25)', `${tag}: фон сукна и под заставкой`);
      ok(s.fan[1] <= s.title[0] + 2 && s.title[1] <= s.load[0] && s.title[2] >= 0 && s.title[3] <= w && s.load[1] <= h, `${tag}: веер, название и полоса не наезжают и в экране`);
      ok(rm ? s.anim === 0 : s.anim > 10, `${tag}: анимаций ${s.anim}`);
    }
    await p.waitForSelector('#splash', { state: 'detached', timeout: 8000 }).catch(() => {});
    const gone = await p.evaluate(() => !document.getElementById('splash') && !document.documentElement.classList.contains('spl-on') && !!document.querySelector('[data-act="setup"]'));
    ok(gone, `${tag}: после 3 с заставка ушла, главный экран на месте`);
    ok(!errs.length, `${tag}: без ошибок ${errs.join('; ')}`);
    await ctx.close();
  }
  // под тестами без параметра — заставки нет сразу
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 } }); const p = await ctx.newPage();
  await p.goto(URL0); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !document.getElementById('splash') && window.__SPLASH && window.__SPLASH.skip), 'под тестами заставка пропускается');
  await b.close();
  console.log(fails.length ? `\nНЕ ПРОШЛИ: ${fails.length}` : '\nвсё прошло');
  process.exit(fails.length ? 1 : 0);
})();
