// заставка при запуске (11.28; 11.29 — шесть сцен): на весь экран до низа, держится заданное время, потом уходит;
// при «уменьшении движения» — без анимаций; под тестами (webdriver) без ?splash сразу убирается
const { chromium } = require('playwright');
const path = require('path');
const URL0 = 'file://' + path.join(__dirname, '..', 'index.html');
// 11.29: страница только с заставкой (без игры) — для замера плавности самих сцен
const ONLY = path.join(__dirname, '..', '.work', 'splash-only.html');
require('fs').mkdirSync(path.dirname(ONLY), { recursive: true });
require('fs').writeFileSync(ONLY, '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body style="margin:0">' + require('../src/splash.js').html + '</body></html>');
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
      const r = el.getBoundingClientRect(), t = (() => { const rg = document.createRange(); rg.selectNodeContents(el.querySelector('.spl-title')); return rg.getBoundingClientRect(); })(), f = el.querySelector('.spl-stage').getBoundingClientRect(), l = el.querySelector('.spl-load').getBoundingClientRect();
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
  // касание: до конца подготовки ничего не делает; потом внизу «Коснитесь, чтобы начать» — касание открывает игру сразу
  for (const [name, w, h, rm] of [['i15', 393, 852, false], ['i15 (меньше движения)', 393, 852, true], ['ipad', 1194, 834, false]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, reducedMotion: rm ? 'reduce' : 'no-preference' });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL0 + '?splash=20000');
    const early = await p.evaluate(() => { const el = document.getElementById('splash'); const r = el.classList.contains('tap'); if (!r) el.click(); return r; });
    if (!early) ok(await p.evaluate(() => !!document.getElementById('splash') && !document.getElementById('splash').classList.contains('out')), `${name}: касание до конца загрузки ничего не делает`);
    // 12: всё загружено — касание открывает игру сразу, семи секунд не ждём
    { const c2 = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, reducedMotion: rm ? 'reduce' : 'no-preference' }), q = await c2.newPage();
      await q.goto(URL0 + '?splash=20000'); await q.waitForSelector('#splash.tap', { timeout: 15000 }).catch(() => {});
      const was = await q.evaluate(() => performance.now()); await q.touchscreen.tap(w / 2, h / 2); await q.waitForSelector('#splash', { state: 'detached', timeout: 3000 }).catch(() => {});
      const z = await q.evaluate(() => ({ gone: !document.getElementById('splash'), home: !!document.querySelector('[data-act="setup"]'), at: performance.now() }));
      ok(z.gone && z.home && was < 6500, `${name}: касание сразу после загрузки (${Math.round(was)} мс) открывает игру`); await c2.close(); }
    await p.waitForSelector('#splash.ready', { timeout: 15000 }).catch(() => {});
    const at = await p.evaluate(() => performance.now());
    ok(at >= 6900, `${name}: надпись не раньше названия (появилась на ${Math.round(at)} мс)`);
    await p.waitForTimeout(rm ? 100 : 1000);
    const t = await p.evaluate(() => { const e = document.querySelector('#splash .spl-tap'); if (!e) return null; const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      return { txt: e.textContent, vis: cs.visibility, op: +cs.opacity, top: r.top, bottom: r.bottom, left: r.left, right: r.right, load: document.querySelector('.spl-load').getBoundingClientRect().bottom }; });
    ok(t && t.txt === 'Коснитесь, чтобы начать' && t.vis === 'visible' && t.op > 0.5, `${name}: после загрузки видна надпись «Коснитесь, чтобы начать»`);
    ok(t && t.top > t.load && t.bottom <= h && t.left >= 0 && t.right <= w, `${name}: надпись внизу, под полосой, в экране`);
    const t0 = Date.now();
    await p.touchscreen.tap(w / 2, h / 2);
    await p.waitForSelector('#splash', { state: 'detached', timeout: 3000 }).catch(() => {});
    const st = await p.evaluate(() => ({ gone: !document.getElementById('splash'), home: !!document.querySelector('[data-act="setup"]') }));
    ok(st.gone && st.home && Date.now() - t0 < 3000, `${name}: касание сразу открывает игру, главный экран на месте (касание не нажало кнопку под заставкой)`);
    ok(!errs.length, `${name}: без ошибок ${errs.join('; ')}`);
    await ctx.close();
  }
  // после автообновления (адрес …?v=сборка) длинной заставки нет
  { const ctx = await b.newContext({ viewport: { width: 393, height: 852 } }); const p = await ctx.newPage();
    await p.goto(URL0 + '?v=test-build'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !document.getElementById('splash') && window.__SPLASH && window.__SPLASH.upd === true && !document.documentElement.classList.contains('spl-on')), 'после автообновления заставки нет');
    await ctx.close(); }
  // 11.29: шесть сцен — каждая на всех экранах: видна только она, в экране, над названием, без ошибок;
  // анимируются только transform и opacity (их ведёт видеокарта — плавно и при занятом процессоре)
  const NS = 6, PROPS = new Set(['transform', 'opacity', 'offset', 'easing', 'composite', 'computedOffset']);
  for (const [name, w, h, mob] of [['i15', 393, 852, true], ['mini', 744, 1133, true], ['ipad', 1194, 834, true], ['mac', 1512, 900, false], ['se', 375, 667, true]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob }); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    for (let k = 1; k <= NS; k++) {
      await p.goto(URL0 + '?splash=20000&scene=' + k);
      await p.waitForTimeout(k === 1 ? 7000 : 6500);
      const s = await p.evaluate((k) => {
        const el = document.getElementById('splash'); if (!el) return null;
        const vis = [...el.querySelectorAll('.spl-sc')].filter(x => getComputedStyle(x).display !== 'none').map(x => +x.dataset.sc);
        const stepsVis = [...el.querySelectorAll('.spl-steps')].filter(x => getComputedStyle(x).display !== 'none').map(x => +x.dataset.sc);
        const sc = el.querySelector(`.spl-sc[data-sc="${k}"]`); let t = 1e9, bo = -1e9, l = 1e9, r = -1e9;
        for (const x of sc.querySelectorAll('*')) { if (x.ownerSVGElement) continue; const q = x.getBoundingClientRect(); if (!q.width || !q.height || getComputedStyle(x).opacity === '0') continue; if (/halo|glow|before/.test(x.className)) continue;
          t = Math.min(t, q.top); bo = Math.max(bo, q.bottom); l = Math.min(l, q.left); r = Math.max(r, q.right); }
        const rg = document.createRange(); rg.selectNodeContents(el.querySelector('.spl-title')); const tt = rg.getBoundingClientRect();
        const bad = new Set(); for (const a of el.getAnimations({ subtree: true })) for (const kf of a.effect.getKeyframes()) for (const key of Object.keys(kf)) if (!['transform', 'opacity', 'offset', 'easing', 'composite', 'computedOffset'].includes(key)) bad.add((a.animationName || a.transitionProperty) + ':' + key);
        return { vis, stepsVis, t, bo, l, r, title: tt.top, scene: window.__SPLASH && window.__SPLASH.scene, bad: [...bad] };
      }, k);
      const tag = `${name}: сцена ${k}`;
      ok(s && s.vis.join() === String(k) && s.stepsVis.join() === String(k) && s.scene === k, `${tag} — видна только она и её подписи`);
      if (s) {
        ok(s.t >= 0 && s.l >= 0 && s.r <= w && s.bo <= s.title + 4, `${tag} — в экране и над названием (${Math.round(s.t)}…${Math.round(s.bo)}, название ${Math.round(s.title)})`);
        ok(!s.bad.length, `${tag} — анимируются только transform и opacity ${s.bad.join(' ')}`);
      }
    }
    ok(!errs.length, `${name}: сцены без ошибок ${errs.join('; ')}`);
    await ctx.close();
  }
  // порядок: каждый запуск — случайная сцена, но не та, что в прошлый раз; за 40 запусков встречаются все
  { const ctx = await b.newContext({ viewport: { width: 393, height: 852 } }); const p = await ctx.newPage(); const seen = []; let rep = 0;
    for (let i = 0; i < 40; i++) { await p.goto(URL0 + '?splash=1'); const sc = await p.evaluate(() => window.__SPLASH && window.__SPLASH.scene); if (seen.length && seen[seen.length - 1] === sc) rep++; seen.push(sc); }
    ok(rep === 0, `сцена не повторяется подряд (${seen.join('')})`);
    ok(new Set(seen).size === NS, `за 40 запусков показаны все ${NS} сцен`);
    await ctx.close(); }
  // плавность: процессор замедлен в 4 раза — кадры сцены не рвутся (анимации на видеокарте, основной поток свободен)
  { const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, isMobile: true }); const p = await ctx.newPage();
    const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    for (let k = 1; k <= NS; k++) {
      await p.goto('file://' + ONLY + '?splash=20000&scene=' + k);
      const fr = await p.evaluate(() => new Promise(res => { const t = []; let last = performance.now(); const f = (n) => { t.push(n - last); last = n; if (t.length < 240) requestAnimationFrame(f); else res(t); }; requestAnimationFrame(f); }));
      fr.sort((a, b) => a - b); const p95 = fr[Math.floor(fr.length * 0.95)], long = fr.filter(x => x > 50).length;
      ok(p95 < 25 && long <= 2, `сцена ${k}: плавно при процессоре ×4 (95% кадров ≤ ${p95.toFixed(1)} мс, длинных ${long})`);
    }
    await ctx.close(); }
  // под тестами без параметра — заставки нет сразу
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 } }); const p = await ctx.newPage();
  await p.goto(URL0); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !document.getElementById('splash') && window.__SPLASH && window.__SPLASH.skip), 'под тестами заставка пропускается');
  await b.close();
  console.log(fails.length ? `\nНЕ ПРОШЛИ: ${fails.length}` : '\nвсё прошло');
  process.exit(fails.length ? 1 : 0);
})();
