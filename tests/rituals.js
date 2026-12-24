// 11.4: ритуалы на экране партии. У веры один ритуал — всё за один ход, без действия: 5 карт ролей веры (колода, рука, сброс)
// и 5 владений — из игры, самому бедному сопернику 20🪙 → чудо до конца игры. «Двор» → раздел «✨ Ритуал»: строки «есть из нужно»,
// кнопка «Провести ритуал», окна выбора карт и владений; грех не даёт провести; ритуалы в каталоге и на листе веры.
// 11.11: «Вера» спрятана — партия как старая, с «Верой» (oldFaith): такие партии доигрываются; в каталоге ритуалов больше нет.
// node rituals.js [file]
const { chromium } = require('playwright');
const SP = require('path').join(__dirname, '..', '.work') + '/';
const FILE = process.argv[2] || (SP + 'test-embed.html');
const res = [], errs = []; const ok = (name, cond, info) => res.push(`${cond ? 'OK ' : 'FAIL'} ${name}${info ? ' — ' + info : ''}`);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  const p = await ctx.newPage(); p.setDefaultTimeout(5000);
  p.on('pageerror', e => errs.push(e.message));
  // соперник — любой Дом, кроме Розы: её Тайная канцелярия шпионит в начале её хода, и окно откупа открылось бы ещё до вашего хода
  const OPP = ['owl', 'wolf', 'serpent', 'bear', 'lion', 'sun'][Math.floor(Math.random() * 6)];
  await p.addInitScript((opp) => { try { localStorage.setItem('velikie-doma-prefs-v1', JSON.stringify({ v2: 1, v3: 1, v10: 1, house: 'deer', seats: [{ type: 'bot', house: opp }], opps: 1, speed: 'turbo', mods: ['lords', 'faith', 'sins', 'plots', 'seats'], oldFaith: 1, tut: 0, coins: false, sound: false, music: false, hints: {} })); } catch (e) {} }, OPP);
  await p.goto('file://' + FILE); await p.waitForSelector('#splash', { state: 'detached', timeout: 6000 }).catch(() => {});
  // каталог: «Вера» спрятана (11.11) — ритуалов в нём нет
  await p.click('[data-act="catalog"]'); await p.waitForTimeout(600);
  await p.click('[data-seg="table"]'); await p.waitForTimeout(400); await p.waitForFunction(() => !document.querySelector('.catbody .lz'), null, { timeout: 15000 });
  const cat = await p.evaluate(() => document.querySelectorAll('.catbody [data-kind="ritual"]').length);
  ok('каталог «Стол»: ритуалов нет — «Вера» спрятана (11.11)', cat === 0, `${cat}`);
  await p.evaluate(() => { for (const s of document.querySelectorAll('.page, .scrim')) if (s.close) s.close(); }); await p.keyboard.press('Escape').catch(() => {}); await p.waitForTimeout(400);
  await p.click('[data-act="setup"]'); await p.waitForTimeout(300); await p.click('[data-act="start"]');
  const myTurn = async () => { for (let i = 0; i < 300; i++) { if (await p.evaluate(() => window.__VD.isMyTurn() && !window.__VD.busy && !document.body.classList.contains('dealing'))) return true; await p.waitForTimeout(100); } return false; };
  const closeAll = async () => { await p.evaluate(() => { for (const s of document.querySelectorAll('.page, .scrim')) if (s.close) s.close(); }); await p.keyboard.press('Escape').catch(() => {}); await p.waitForTimeout(350); };
  const openMy = async () => { await closeAll(); await p.evaluate(() => { const b = [...document.querySelectorAll('[data-act="my"]')].find(x => x.offsetParent); if (b) b.click(); }); await p.waitForTimeout(600); };
  ok('мой ход', await myTurn());
  await p.waitForTimeout(400);
  // 1. Мать-Земля: 3 карты Купцов и Жрецов в руке, 2 в сбросе, 5 владений, 30🪙 — всё для ритуала есть
  const prep = await p.evaluate(() => {
    const V = window.__VD, S = V.S, me = S.players[V.ME], op = S.players[1 - V.ME];
    if (!S.faithRow.includes('grain')) S.faithRow[0] = 'grain';
    me.faiths = ['grain'];
    const ids = Object.keys(DATA.COURT).filter(id => { const c = DATA.COURT[id]; return ['merchant', 'priest'].includes(c.role) && !c.sin && !c.faith && !c.start && !c.sig; }).slice(0, 5);
    me.hand = ids.slice(0, 3); me.discard = ids.slice(3);
    me.deck = me.deck.filter(id => !['merchant', 'priest'].includes((DATA.COURT[id] || {}).role) && !(DATA.COURT[id] || {}).sin);
    const land = Object.keys(DATA.ESTATES).filter(id => DATA.ESTATES[id].t === 'land').slice(0, 5);
    me.estates = me.estates.filter(e => DATA.ESTATES[e.id].t !== 'bad');
    while (me.estates.length < 6) me.estates.push({ uid: S.uid++, id: land[me.estates.length % land.length] });
    me.gold = 30; op.gold = 7;
    V.redraw();
    return { ids, est: me.estates.length, op: op.gold };
  });
  await openMy();
  const s1 = await p.evaluate(() => { const h = [...document.querySelectorAll('.scrim:not(.out) .sec-h h3')].map(e => e.innerText).join('|'); const bt = [...document.querySelectorAll('.scrim:not(.out) [data-act="ritstart"]')].map(x => ({ id: x.dataset.id, off: x.disabled, t: x.innerText.trim() })); return { h, bt, done: document.querySelectorAll('.scrim:not(.out) .ritl li.done').length, rows: document.querySelectorAll('.scrim:not(.out) .ritl li').length }; });
  ok('«Двор»: раздел «✨ Ритуал», три строки выполнены, кнопка «Провести ритуал»', /Ритуал/.test(s1.h) && s1.rows === 3 && s1.done === 3 && s1.bt.length === 1 && !s1.bt[0].off && /Провести ритуал/.test(s1.bt[0].t), JSON.stringify(s1));
  await p.screenshot({ path: SP + 'v10/rit114-1.png' });
  // 2. грех в колоде — кнопка погасла и объясняет почему
  await p.evaluate(() => { const V = window.__VD, me = V.S.players[V.ME]; me.deck.push('sin_greed'); V.redraw(); });
  await openMy();
  const s2 = await p.evaluate(() => [...document.querySelectorAll('.scrim:not(.out) [data-act="ritstart"]')].map(x => ({ off: x.disabled, t: x.innerText.trim() })));
  ok('с грехом ритуал не провести', s2.length === 1 && s2[0].off && /грех/i.test(s2[0].t), JSON.stringify(s2));
  await p.evaluate(() => { const V = window.__VD, me = V.S.players[V.ME]; me.deck = me.deck.filter(id => id !== 'sin_greed'); V.redraw(); });
  // 3. провести: окно выбора 5 карт, затем 5 владений
  await openMy();
  const dbg = await p.evaluate(() => { const V = window.__VD, me = V.S.players[V.ME]; return { why: window.DATA && V.S && (V.E || {}).ritualBlock ? V.E.ritualBlock(V.S, me, 'grain') : null, html: [...document.querySelectorAll('.scrim:not(.out) [data-act="ritstart"]')].map(x => x.outerHTML.slice(0, 160)), scr: document.querySelectorAll('.scrim:not(.out)').length }; });
  if (!dbg.html.length) console.log('DBG', JSON.stringify(dbg));
  await p.click('.scrim:not(.out) [data-act="ritstart"][data-id="grain"]'); await p.waitForTimeout(700);
  const sh1 = await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); return s ? { t: s.innerText.replace(/\s+/g, ' '), n: s.querySelectorAll('.optlist [data-i]').length, ok: (s.querySelector('[data-ok]') || {}).disabled } : null; });
  ok('окно выбора карт: 5 карт, «Выберите ещё 5»', sh1 && /Великая жатва/.test(sh1.t) && sh1.n === 5 && sh1.ok === true && /Выберите ещё 5/.test(sh1.t), JSON.stringify(sh1 && { n: sh1.n, t: sh1.t.slice(0, 100) }));
  for (let i = 0; i < 5; i++) { await p.evaluate((i) => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); s.querySelectorAll('.optlist [data-i]')[i].click(); }, i); await p.waitForTimeout(120); }
  await p.screenshot({ path: SP + 'v10/rit114-2.png' });
  await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); s.querySelector('[data-ok]').click(); }); await p.waitForTimeout(700);
  const sh2 = await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); return s ? { t: s.innerText.replace(/\s+/g, ' '), n: s.querySelectorAll('.optlist [data-i]').length } : null; });
  ok('окно выбора владений', sh2 && /владени/.test(sh2.t) && sh2.n >= 5, JSON.stringify(sh2 && { n: sh2.n, t: sh2.t.slice(0, 100) }));
  for (let i = 0; i < 5; i++) { await p.evaluate((i) => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); s.querySelectorAll('.optlist [data-i]')[i].click(); }, i); await p.waitForTimeout(120); }
  await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); s.querySelector('[data-ok]').click(); }); await p.waitForTimeout(1200);
  const s3 = await p.evaluate((ids) => { const V = window.__VD, me = V.S.players[V.ME], op = V.S.players[1 - V.ME]; const all = [...me.deck, ...me.hand, ...me.discard]; return { mir: me.miracles || [], gold: me.gold, op: op.gold, est: me.estates.length, left: ids.filter(id => all.includes(id)).length, trashed: (me.trashed || []).length }; }, prep.ids);
  ok('ритуал проведён: чудо, −20🪙 себе, +20🪙 сопернику, 5 владений и 5 карт из игры', s3.mir.includes('grain') && s3.gold === 10 && s3.op === prep.op + 20 && s3.est === prep.est - 5 && s3.left === 0, JSON.stringify(s3));
  await openMy();
  const s4 = await p.evaluate(() => ({ h: [...document.querySelectorAll('.scrim:not(.out) .sec-h h3')].map(e => e.innerText).join('|'), bt: document.querySelectorAll('.scrim:not(.out) [data-act="ritstart"]').length }));
  ok('«Двор»: раздел «🌟 Чудеса», кнопки ритуала больше нет', /Чудеса/.test(s4.h) && !/✨ Ритуал/.test(s4.h) && s4.bt === 0, JSON.stringify(s4));
  await p.screenshot({ path: SP + 'v10/rit114-3.png' });
  await closeAll();
  // 4. листы ритуала и веры
  const ls = await p.evaluate(() => { const x = document.createElement('div'); x.innerHTML = window.__VD.infoParts({ act: 'zoom', kind: 'ritual', id: 'flame' }).body; return x.innerText.replace(/\s+/g, ' '); });
  ok('лист ритуала: что отдать, награда, грех', /Шедевр/.test(ls) && /Что отдать/.test(ls) && /Награда/.test(ls) && /Грех/.test(ls), ls.slice(0, 140));
  const lf = await p.evaluate(() => { const x = document.createElement('div'); x.innerHTML = window.__VD.infoParts({ act: 'zoom', kind: 'faith', id: 'grain' }).body; return x.innerText.replace(/\s+/g, ' '); });
  ok('лист веры: её ритуал и «чудо ваше»', /Ритуал/.test(lf) && /Великая жатва/.test(lf) && /чудо ваше/.test(lf), lf.slice(-160));
  const sw = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  ok('нет горизонтальной прокрутки', sw);
  console.log(res.join('\n')); console.log('ошибки', errs.slice(0, 5));
  await b.close();
})().catch(e => { console.log(res.join('\n')); console.log('FAIL тест оборвался — ' + String(e.message || e).split('\n')[0]); console.log('ошибки', errs.slice(0, 5)); process.exit(1); });
