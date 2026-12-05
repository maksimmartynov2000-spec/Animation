// 11.4.3: отложенные карты (замыслы и подготовки) лежат на столе рядом с владениями рубашкой вверх.
// Свои — со значком и условием, нажали — карта; у соперника — только рубашка, название карты не видно. node plots.js [i15|mini]
const { chromium } = require('playwright');
const SP = require('path').join(__dirname, '..', '.work') + '/';
const DEV = { i15: [393, 852], mini: [744, 1133] };
const dev = process.argv[2] || 'i15';
(async () => {
  const [w, h] = DEV[dev];
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }); const p = await ctx.newPage(); p.setDefaultTimeout(5000);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const res = []; const ok = (n, v, x) => res.push((v ? 'OK  ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
  const OPP = ['owl', 'wolf', 'serpent', 'bear', 'lion', 'sun'][Math.floor(Math.random() * 6)];
  await p.addInitScript((opp) => { try { localStorage.setItem('velikie-doma-prefs-v1', JSON.stringify({ v2: 1, v3: 1, v10: 1, house: 'deer', seats: [{ type: 'bot', house: opp }], opps: 1, speed: 'turbo', mods: ['lords', 'great', 'plots'], tut: 0, coins: false, sound: false, music: false, hints: {} })); } catch (e) {} }, OPP);
  await p.goto('file://' + (process.env.FILE || SP + 'test-embed.html')); await p.waitForSelector('#splash', { state: 'detached', timeout: 6000 }).catch(() => {});
  await p.click('[data-act="setup"]'); await p.waitForTimeout(300); await p.click('[data-act="start"]');
  let my = false; for (let i = 0; i < 300 && !my; i++) { my = await p.evaluate(() => window.__VD.isMyTurn() && !window.__VD.busy && !document.body.classList.contains('dealing')); if (!my) await p.waitForTimeout(100); }
  ok('мой ход', my);
  const names = await p.evaluate(() => { const V = window.__VD, S = V.S, me = S.players[V.ME], op = S.players[1 - V.ME];
    const pc = (k) => Object.keys(DATA.COURT).find(id => { const c = DATA.COURT[id]; return k === 'timed' ? c.plot === 'timed' : c.plot === 'on' && c.pon && c.pon.dice === 'dbl'; });
    const a = pc('timed'), d = pc('dbl'), c = DATA.COURT;
    me.plots = [{ id: d, kind: 'on', on: c[d].pon }, { id: a, kind: 'timed' }]; op.plots = [{ id: a, kind: 'timed' }, { id: d, kind: 'on', on: c[d].pon }, { id: a, kind: 'timed' }];
    V.redraw(); return { a: c[a].name, d: c[d].name }; });
  await p.waitForTimeout(500);
  const own = await p.evaluate(() => [...document.querySelectorAll('.tiles.own .t-plot')].map(t => t.innerText.replace(/\s+/g, ' ').trim()));
  ok('у себя — 2 отложенные карты: «дубль» и «след. ход»', own.length === 2 && own.some(t => /дубль/.test(t)) && own.some(t => /след\. ход/.test(t)), JSON.stringify(own));
  const foe = await p.evaluate(() => [...document.querySelectorAll('.tiles.foe .t-plot')].map(t => ({ t: t.innerText.replace(/\s+/g, ' ').trim(), a: t.getAttribute('aria-label') || '' })));
  ok('у соперника — 3 рубашки «замысел»', foe.length === 3 && foe.every(x => /замысел/.test(x.t)), JSON.stringify(foe.map(x => x.t)));
  ok('у соперника название карты не видно ни в тексте, ни в подписи', foe.every(x => !x.t.includes(names.a) && !x.a.includes(names.a) && !x.t.includes(names.d) && !x.a.includes(names.d)));
  const back = await p.evaluate(() => { const i = document.querySelector('.tiles.own .t-plot img'); return !!i && i.complete && i.naturalWidth > 0; });
  ok('рубашка нарисована', back);
  const sw = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  ok('нет горизонтальной прокрутки', sw);
  await p.screenshot({ path: SP + `v11/plots-test-${dev}.png` });
  // нажали свою — открылась карта
  await p.evaluate(() => document.querySelector('.tiles.own .t-plot').click()); await p.waitForTimeout(700);
  const sheet = await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); return s ? s.innerText.replace(/\s+/g, ' ').slice(0, 160) : ''; });
  ok('своя отложенная — нажали, видна карта', sheet.includes(names.d), sheet.slice(0, 80));
  await p.evaluate(() => { for (const s of document.querySelectorAll('.scrim')) if (s.close) s.close(); }); await p.keyboard.press('Escape').catch(() => {}); await p.waitForTimeout(400);
  // нажали чужую — подсказка, карта не открывается
  await p.evaluate(() => document.querySelector('.tiles.foe .t-plot').click()); await p.waitForTimeout(400);
  const tt = await p.evaluate(() => ({ t: [...document.querySelectorAll('.toast')].map(x => x.innerText).join(' | '), sheet: document.querySelectorAll('.scrim:not(.out)').length }));
  ok('чужая — подсказка «рубашкой вверх», окно карты не открылось', /рубашкой вверх/.test(tt.t) && !tt.sheet && !tt.t.includes(names.a) && !tt.t.includes(names.d), tt.t);
  // замысел сработал/ушёл — плитка пропала
  await p.evaluate(() => { const V = window.__VD; V.S.players[V.ME].plots = []; V.redraw(); }); await p.waitForTimeout(300);
  const gone = await p.evaluate(() => document.querySelectorAll('.tiles.own .t-plot').length);
  ok('нет отложенных — плиток нет', gone === 0, String(gone));
  ok('ошибок нет', !errs.length, errs.slice(0, 3).join(' | '));
  console.log(`[${dev}]\n` + res.join('\n'));
  await b.close();
})().catch(e => { console.log('FAIL тест оборвался — ' + String(e.message || e).split('\n')[0]); process.exit(1); });
