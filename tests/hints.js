// v10.17 (11.4 — новые веры и ритуал за один ход): подсказки хода. Карта веры на столе (светится, нажатие — лист веры с кнопкой обряда), строка «Ещё можно» и пузырь «Не сделано» у «Завершить?»,
// окно броска: доход всех и «Свернуть» (рука видна, вернуть — «Изменить»), «Начать ритуал» с карты ритуала, лёжа — кнопки в строке хода.
// 11.11: «Вера» спрятана — партия как старая, с «Верой» (oldFaith): такие партии доигрываются.
// node hints.js [file]
const { chromium } = require('playwright');
const SP = require('path').join(__dirname, '..', '.work') + '/';
const FILE = process.argv[2] || (SP + 'test-embed.html');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  const p = await ctx.newPage(); p.setDefaultTimeout(5000);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const res = []; const ok = (name, cond, info) => res.push(`${cond ? 'OK ' : 'FAIL'} ${name}${info ? ' — ' + info : ''}`);
  // v10.22: соперник — любой Дом, кроме Розы: её Тайная канцелярия шпионит в начале её хода, и окно откупа открылось бы ещё до вашего хода
  const OPP = ['deer', 'owl', 'wolf', 'serpent', 'bear', 'lion', 'sun'].filter(h => h !== 'deer')[Math.floor(Math.random() * 6)];
  await p.addInitScript((opp) => { try { localStorage.setItem('velikie-doma-prefs-v1', JSON.stringify({ v2: 1, v3: 1, v10: 1, house: 'deer', seats: [{ type: 'bot', house: opp }], opps: 1, speed: 'turbo', mods: ['lords', 'faith', 'sins', 'plots', 'seats', 'sieges', 'spy'], oldFaith: 1, tut: 0, coins: false, sound: false, music: false })); } catch (e) {} }, OPP);
  await p.goto('file://' + FILE); await p.waitForSelector('#splash', { state: 'detached', timeout: 6000 }).catch(() => {});
  await p.click('[data-act="setup"]'); await p.waitForTimeout(300); await p.click('[data-act="start"]');
  const myTurn = async () => { for (let i = 0; i < 300; i++) { if (await p.evaluate(() => window.__VD.isMyTurn() && !window.__VD.busy && !document.body.classList.contains('dealing'))) return true; await p.waitForTimeout(100); } return false; };
  const closeAll = async () => { await p.evaluate(() => { for (const s of document.querySelectorAll('.page, .scrim')) if (s.close) s.close(); }); await p.keyboard.press('Escape').catch(() => {}); await p.waitForTimeout(350); };
  const sheet = () => p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); return s ? s.innerText.replace(/\s+/g, ' ') : ''; });
  ok('мой ход', await myTurn());
  await p.waitForTimeout(400);
  // 11.4: вера «Свет Разума» (обряд «Диспут» — карта и переброс), всё для ритуала есть: 5 карт Учёных и Жрецов, 5 владений, 20🪙; +1 переброс — окно броска
  await p.evaluate(() => { const V = window.__VD, S = V.S, me = S.players[V.ME], op = S.players[1 - V.ME];
    if (!S.faithRow.includes('star')) S.faithRow[0] = 'star';
    me.faiths = ['star']; me.miracles = []; me.gold = 25; me.forceDice = null; me.turn.rerolls = 1;
    const ids = Object.keys(DATA.COURT).filter(id => { const c = DATA.COURT[id]; return ['scholar', 'priest'].includes(c.role) && !c.sin && !c.faith && !c.start && !c.sig && !(c.fx || []).some(f => /draw|fetch|spy/.test(f[0])); }).slice(0, 5);
    me.discard = ids.slice();
    me.estates = me.estates.filter(e => !DATA.ESTATES[e.id].bad); // проклятие от соперника в первый ход (Проклятая реликвия глушит веру, Сглаз — второй кубик) сбило бы проверку
    const land = ['field', 'pasture', 'meadery', 'orchard', 'mine'];
    while (me.estates.length < 6) me.estates.push({ uid: S.uid++, id: land[me.estates.length % land.length] });
    for (const id of ['field', 'pasture', 'meadery', 'runestone', 'shrine', 'mine', 'orchard', 'barracks']) op.estates.push({ uid: S.uid++, id });
    V.redraw(); });
  await p.waitForTimeout(400);
  // 1. стол: карта веры светится, строка «Ещё можно», «Двор» светится
  const s1 = await p.evaluate(() => { const t = document.querySelector('.tiles.own .tile.t-faith'); return { tile: t ? t.className : null, lab: t ? t.innerText.replace(/\s+/g, ' ') : '', ex: [...document.querySelectorAll('.exline [data-act="ex"]')].map(x => x.dataset.k).join(','), myb: (document.querySelector('.myb') || {}).className || '' }; });
  ok('карта веры на столе светится: обряд доступен', /glow/.test(s1.tile || '') && /обряд/.test(s1.lab), JSON.stringify(s1));
  ok('«Ещё можно»: обряд, ритуал и способность Дома (11.5); «Двор» светится', s1.ex === 'rite,ritstart,hact' && /glow/.test(s1.myb), JSON.stringify(s1));
  // 2. кнопка «ритуал готов» в строке — открывает «Двор» на ритуале
  if (!(await p.$('.exline [data-act="ex"][data-k="ritstart"]'))) { ok('кнопка «ритуал готов» в строке', false, await p.evaluate(() => { const V = window.__VD, me = V.S.players[V.ME]; return JSON.stringify({ est: me.estates.map(e => e.id), sins: Engine.sinsOf(me), faiths: me.faiths, why: Engine.ritualBlock(V.S, me, 'star') }); })); console.log(res.join('\n')); await b.close(); return; }
  await p.click('.exline [data-act="ex"][data-k="ritstart"]'); await p.waitForTimeout(700);
  const s2 = await p.evaluate(() => ({ starts: document.querySelectorAll('.scrim:not(.out) [data-act="ritstart"]').length, h: [...document.querySelectorAll('.scrim:not(.out) .sec-h h3')].some(x => /Ритуал/.test(x.innerText)) }));
  ok('«ритуал готов» в строке → «Двор», раздел ритуала', s2.h && s2.starts >= 1, JSON.stringify(s2));
  await closeAll();
  // 3. окно броска: «Свернуть» — рука видна, «Изменить» внизу возвращает окно
  await p.evaluate(() => { const r = document.querySelector('.abar [data-act="roll"][data-n="2"]'); if (r) r.click(); }); await p.waitForTimeout(2600);
  const s3 = await p.evaluate(() => ({ adj: !!document.querySelector('.handz .adjp'), min: !!document.querySelector('.adjp [data-act="adj-min"]') }));
  ok('окно броска: переброс и «Свернуть»', s3.adj && s3.min, JSON.stringify(s3));
  if (s3.adj) {
    await p.click('[data-act="adj-min"]'); await p.waitForTimeout(500);
    const s4 = await p.evaluate(() => ({ adj: !!document.querySelector('.handz .adjp'), cards: document.querySelectorAll('.handz .hcard').length, back: [...document.querySelectorAll('.abar button')].map(x => x.dataset.act).join(',') }));
    ok('свёрнуто: рука видна, внизу «Изменить» и «Оставить»', !s4.adj && s4.cards > 0 && /adj-max,adj-ok/.test(s4.back), JSON.stringify(s4));
    await p.click('.abar [data-act="adj-max"]'); await p.waitForTimeout(500);
    ok('«Изменить» вернуло окно броска', await p.evaluate(() => !!document.querySelector('.handz .adjp')));
    await p.click('.abar [data-act="adj-ok"]'); await p.waitForTimeout(1500);
  }
  ok('бросок завершён', await myTurn());
  // 4. «Завершить ход»: первое нажатие — «Завершить?» и пузырь «Не сделано: … ещё можно: обряд»
  await p.evaluate(() => { const e = document.querySelector('.abar [data-act="end"]'); if (e) e.click(); }); await p.waitForTimeout(400);
  const s6 = await p.evaluate(() => { const w = document.querySelector('.abar .primary.warn'); const n = w && w.querySelector('.armnote'); const sp = w && w.querySelector('span'); return { w: !!w, note: n ? n.innerText : '', fits: sp ? sp.scrollWidth <= sp.clientWidth + 1 : false, turn: window.__VD.isMyTurn() }; });
  ok('«Завершить?»: ход не кончился, пузырь «Не сделано … ещё можно: обряд»', s6.w && s6.turn && /Не сделано/.test(s6.note) && /ещё можно: обряд/.test(s6.note), JSON.stringify(s6));
  ok('«Завершить?» влезает в кнопку на iPhone', s6.fits, JSON.stringify(s6));
  await p.waitForTimeout(4300);
  // 5. нажатие на карту веры — лист веры с кнопкой «Провести обряд» (ответ владельца 2.3); кнопка — обряд без подтверждения, бесплатно (11.4)
  const g0 = await p.evaluate(() => { const me = window.__VD.S.players[window.__VD.ME]; return { gold: me.gold, hand: me.hand.length }; });
  await p.click('.tiles.own .tile.t-faith'); await p.waitForTimeout(700);
  const s6b = await p.evaluate(() => { const V = window.__VD, me = V.S.players[V.ME], s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); const b = s && s.querySelector('[data-act="rite-go"]'); return { open: !!s, btn: b ? b.innerText + ':' + b.disabled : null, rite: !!(me.turn.rites && me.turn.rites.star) }; });
  ok('карта веры: нажатие — лист веры с кнопкой «Провести обряд», обряда ещё нет', s6b.open && /Провести обряд/.test(s6b.btn || '') && /false$/.test(s6b.btn || '') && !s6b.rite, JSON.stringify(s6b));
  await p.click('.scrim:not(.out) [data-act="rite-go"]'); await p.waitForTimeout(1200); await myTurn();
  const s7 = await p.evaluate(() => { const V = window.__VD, me = V.S.players[V.ME], t = document.querySelector('.tiles.own .tile.t-faith'); return { rite: !!(me.turn.rites && me.turn.rites.star), gold: me.gold, hand: me.hand.length, open: document.querySelectorAll('.scrim:not(.out)').length, tile: t ? t.className : '', lab: t ? t.innerText.replace(/\s+/g, ' ') : '', ex: [...document.querySelectorAll('.exline [data-act="ex"]')].map(x => x.dataset.k).join(',') }; });
  ok('«Провести обряд»: бесплатно, +1 карта, лист закрыт, подсветка погасла', s7.rite && s7.gold === g0.gold && s7.hand === g0.hand + 1 && !s7.open && !/glow/.test(s7.tile) && /обряд ✓/.test(s7.lab) && s7.ex === 'ritstart,hact', JSON.stringify(s7));
  await p.click('.tiles.own .tile.t-faith'); await p.waitForTimeout(700);
  const s8 = await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); const rg = s && s.querySelector('[data-act="rite-go"]'); return s ? { t: /Свет Разума/.test(s.innerText), btn: [...s.querySelectorAll('[data-act="ritstart"]')].map(x => x.dataset.id + ':' + x.disabled).join(','), rite: rg ? rg.innerText + ':' + rg.disabled : null } : null; });
  ok('обряд уже был — в листе веры кнопка обряда выключена, «Провести ритуал» под ритуалом', s8 && s8.t && s8.btn === 'star:false' && /уже был/.test(s8.rite || '') && /true$/.test(s8.rite || ''), JSON.stringify(s8));
  // 6. карта ритуала крупно — там тоже «Провести ритуал»; проводим: окна выбора карт и владений
  await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); const c = s && s.querySelector('[data-act="zoom"][data-kind="ritual"][data-id="star"]'); if (c) c.click(); }); await p.waitForTimeout(700);
  const s9 = await sheet();
  ok('лист ритуала: кнопка «Провести ритуал»', /Великая библиотека/.test(s9) && /Провести ритуал/.test(s9), s9.slice(0, 100));
  await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); const b2 = s && s.querySelector('[data-act="ritstart"][data-id="star"]'); if (b2) b2.click(); }); await p.waitForTimeout(900);
  const pick = async () => { for (let i = 0; i < 5; i++) { await p.evaluate((i) => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); const o = s && s.querySelectorAll('.optlist [data-i]')[i]; if (o) o.click(); }, i); await p.waitForTimeout(100); } await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); const k = s && s.querySelector('[data-ok]'); if (k) k.click(); }); await p.waitForTimeout(700); };
  const s10a = await sheet();
  ok('с карты ритуала — листы закрыты, окно выбора карт', /Великая библиотека/.test(s10a) && /Выберите ещё 5/.test(s10a), s10a.slice(0, 100));
  await pick(); await pick(); await p.waitForTimeout(500);
  const s10 = await p.evaluate(() => { const V = window.__VD, me = V.S.players[V.ME]; return { mir: me.miracles || [], open: document.querySelectorAll('.scrim:not(.out)').length, badge: (document.querySelector('.myb') || {}).innerText || '' }; });
  ok('ритуал проведён — чудо «Всеведение», на «Дворе» 🌟1', s10.mir.includes('star') && !s10.open && /🌟1/.test(s10.badge), JSON.stringify(s10));
  const s11 = await p.evaluate(() => { const x = document.createElement('div'); x.innerHTML = window.__VD.infoParts({ act: 'zoom', kind: 'ritual', id: 'star' }).body; return x.innerText.replace(/\s+/g, ' '); });
  ok('лист пройденного ритуала: «чудо ваше»', /чудо ваше/.test(s11), s11.slice(-100));
  // 7. «взять из сброса» (Летописец при дворе): сброс светится, кнопка в строке открывает сброс с «В руку»
  await p.evaluate(() => { const V = window.__VD, me = V.S.players[V.ME]; me.seats = ['chronicler']; if (!me.discard.length) me.discard.push('tax'); V.redraw(); });
  await p.waitForTimeout(500);
  const s13 = await p.evaluate(() => ({ ex: [...document.querySelectorAll('.exline [data-act="ex"]')].map(x => x.dataset.k).join(','), disc: (document.querySelector('.handz .pile.disc') || {}).className || '' }));
  const noSeats = await p.evaluate(() => (DATA.RULES.off11 || []).includes('seats')); // 11.0: «Придворных» нет — места при дворе не работают
  if (!noSeats) ok('Летописец: «взять из сброса» в строке, сброс светится', /fetch/.test(s13.ex) && /glow/.test(s13.disc), JSON.stringify(s13));
  if (/fetch/.test(s13.ex)) {
    await p.click('.exline [data-act="ex"][data-k="fetch"]'); await p.waitForTimeout(700);
    const s14 = await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); return s ? { t: /Сброс двора/.test(s.innerText), take: s.querySelectorAll('[data-act="fetch"]').length } : null; });
    ok('«взять из сброса» → лист сброса с кнопками «В руку»', !!s14 && s14.t && s14.take > 0, JSON.stringify(s14));
    await closeAll();
  }
  // 8. колода и сброс соперника (v10.18): лист соперника → «Сброс» (открыт) и «Колода и рука» (рука не выдаётся)
  await closeAll();
  const oc = await p.evaluate(() => { const V = window.__VD, op = V.S.players[1 - V.ME]; op.discard = ['spicer', 'collector', 'tax']; op.inPlay = []; V.redraw(); return { dh: op.deck.length + op.hand.length }; });
  await p.waitForTimeout(300); await p.click('.pbar.foe [data-act="opp"]'); await p.waitForTimeout(700);
  const ob = await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); return s ? [...s.querySelectorAll('[data-act="pile"]')].map(x => x.dataset.w).join(',') : ''; });
  ok('лист соперника: стопки «Сброс» и «Колода и рука»', /discard/.test(ob) && /deckhand/.test(ob), ob);
  await p.click('.scrim:not(.out) [data-act="pile"][data-w="discard"]'); await p.waitForTimeout(600);
  const od = await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); return s ? s.innerText.replace(/\s+/g, ' ') : ''; });
  ok('сброс соперника: его карты', /Сброс двора/.test(od) && /Торговец пряностями/.test(od) && /Сборщик податей/.test(od), od.slice(0, 80));
  await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); if (s && s.close) s.close(); }); await p.waitForTimeout(500);
  await p.click('.scrim:not(.out) [data-act="pile"][data-w="deckhand"]'); await p.waitForTimeout(600);
  const odh = await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); return s ? { t: s.innerText.replace(/\s+/g, ' ').slice(0, 120), n: [...s.querySelectorAll('.pmeta')].reduce((t, x) => t + (+(x.innerText.match(/×(\d+)/) || [0, 0])[1]), 0) } : null; });
  ok('«Колода и рука» соперника: колода и рука вместе, рука не выдаётся', !!odh && /Колода и рука/.test(odh.t) && /не видно/.test(odh.t) && odh.n === oc.dh, JSON.stringify(odh) + ' ждали ' + oc.dh);
  await closeAll();
  // 9. лёжа: «Ещё можно» — в строке хода, внизу центра места не держим (снова всё для ритуала: чудо сняли, карты и владения вернули)
  await p.evaluate(() => { const V = window.__VD, S = V.S, me = S.players[V.ME]; me.miracles = []; me.gold = Math.max(me.gold, 25);
    const ids = Object.keys(DATA.COURT).filter(id => { const c = DATA.COURT[id]; return ['scholar', 'priest'].includes(c.role) && !c.sin && !c.faith && !c.start && !c.sig; }).slice(0, 5);
    me.discard.push(...ids); while (me.estates.length < 6) me.estates.push({ uid: S.uid++, id: 'field' }); V.redraw(); });
  await p.setViewportSize({ width: 852, height: 393 }); await p.waitForTimeout(900);
  const s12 = await p.evaluate(() => { const r = document.querySelector('.turnrow .exr'); return { row: r ? [...r.querySelectorAll('[data-act="ex"]')].map(x => x.innerText.trim()).join('|') : null, foot: !!document.querySelector('.cfoot .exline'), clip: r ? r.scrollWidth > r.clientWidth + 1 : null }; });
  ok('лёжа: кнопки в строке хода, коротко и без обрезки', s12.row && /ритуал/.test(s12.row) && !s12.foot && s12.clip === false, JSON.stringify(s12));
  console.log(res.join('\n')); console.log('ошибки', errs.slice(0, 5));
  await b.close();
})();
