// 11.3: грехи на экране партии. Грехи лежат открыто (ряд «Грехи» на рынке); взять грех из ряда двора можно только при выполненном
// условии — 0🪙, без действия; «Сейчас», потом грех — в колоду взявшего; на «Дворе» — раздел «Грехи»; Отец Климент убирает грех из руки.
// node sins.js [file]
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
  await p.addInitScript((opp) => { try { localStorage.setItem('velikie-doma-prefs-v1', JSON.stringify({ v2: 1, v3: 1, v10: 1, house: 'deer', seats: [{ type: 'bot', house: opp }], opps: 1, speed: 'turbo', mods: ['lords', 'faith', 'plots', 'seats', 'sieges', 'spy'], tut: 0, coins: false, sound: false, music: false })); } catch (e) {} }, OPP);
  await p.goto('file://' + FILE); await p.waitForSelector('#splash', { state: 'detached', timeout: 6000 }).catch(() => {});
  await p.click('[data-act="setup"]'); await p.waitForTimeout(300); await p.click('[data-act="start"]');
  const myTurn = async () => { for (let i = 0; i < 300; i++) { if (await p.evaluate(() => window.__VD.isMyTurn() && !window.__VD.busy && !document.body.classList.contains('dealing'))) return true; await p.waitForTimeout(100); } return false; };
  const sheet = () => p.evaluate(() => { const s = document.querySelector('.scrim:not(.out)'); return s ? s.innerText.replace(/\s+/g, ' ') : ''; });
  const waitSheet = async (re) => { for (let i = 0; i < 60; i++) { const t = await sheet(); if (re.test(t)) return t; await p.waitForTimeout(100); } return await sheet(); };
  const closeAll = async () => { await p.evaluate(() => { for (const s of document.querySelectorAll('.page, .scrim')) if (s.close) s.close(); }); await p.keyboard.press('Escape').catch(() => {}); await p.waitForTimeout(350); };
  const buySin = async (id) => {
    await p.click('.abar [data-act="drawer"][data-d="market"]'); await p.waitForTimeout(450);
    await p.evaluate((id) => { const c = document.querySelector(`.drawer .mcard[data-id="${id}"]`); if (c) c.click(); }, id); await p.waitForTimeout(450);
    const bar = await p.evaluate(() => { const x = document.querySelector('.scrim:not(.out) .buybar [data-buyproxy]'); return x ? { text: x.innerText.replace(/\s+/g, ' '), off: x.disabled } : null; });
    if (bar && !bar.off) await p.click('.scrim:not(.out) .buybar [data-buyproxy]');
    return bar;
  };
  ok('мой ход', await myTurn());
  await p.waitForTimeout(400);
  await p.evaluate(() => { const r = [...document.querySelectorAll('.abar [data-act="roll"]')].pop(); if (r) r.click(); }); await p.waitForTimeout(2600);
  await closeAll();
  // 1. ряд «Грехи» на рынке — все 7 открыто
  await p.click('.abar [data-act="drawer"][data-d="market"]'); await p.waitForTimeout(450);
  const pool1 = await p.evaluate(() => window.__VD.S.sinPool.length);
  const row1 = await p.evaluate(() => { const r = [...document.querySelectorAll('.drawer .drow')].find(x => /^Грехи/.test((x.querySelector('.dlab b') || {}).innerText || '')); return r ? r.querySelectorAll('.mcard').length : -1; });
  ok('рынок: ряд «Грехи» — все открытые грехи', row1 > 0 && row1 === pool1, `${row1} из ${pool1}`); // часть могла уже уйти в колоду двора по условию
  await closeAll();
  // 2. Алчность без условия — «нет условия»; за ход +10🪙 — взять за 0, без действия; золото удвоено, грех — в колоду
  await p.evaluate(() => { const V = window.__VD, S = V.S, me = S.players[V.ME]; me.gold = 10; me.turn.gLast = 10; me.turn.gain = 0; S.sinPool = S.sinPool.filter(x => x !== 'sin_greed'); S.courtRow[0] = 'sin_greed'; V.redraw(); });
  const bar0 = await buySin('sin_greed'); await p.waitForTimeout(400);
  ok('грех без условия: кнопка выключена, «нет условия»', bar0 && bar0.off && /условия/i.test(bar0.text), JSON.stringify(bar0));
  await closeAll();
  await p.evaluate(() => { const V = window.__VD, me = V.S.players[V.ME]; me.turn.gain = 15; me.turn.gLast = me.gold; V.redraw(); });
  const g0 = await p.evaluate(() => window.__VD.S.players[window.__VD.ME].gold), a0 = await p.evaluate(() => Engine.buysLeft(window.__VD.S, window.__VD.S.players[window.__VD.ME]));
  const bar = await buySin('sin_greed'); await p.waitForTimeout(900);
  const st1 = await p.evaluate(() => { const V = window.__VD, me = V.S.players[V.ME]; return { deck: me.deck.includes('sin_greed'), gold: me.gold, left: Engine.buysLeft(V.S, me), pool: V.S.sinPool.includes('sin_greed') }; });
  ok('грех с условием: кнопка включена, за 0', bar && !bar.off, JSON.stringify(bar));
  ok('Алчность: золото удвоено, грех в колоде, действие не потрачено', st1.deck && !st1.pool && st1.gold === g0 * 2 && st1.left === a0, `${g0} → ${JSON.stringify(st1)}`);
  // 3. «Двор»: раздел «Грехи», на кнопке — 😈1
  await closeAll(); await p.click('.myb[data-act="my"]'); await p.waitForTimeout(600);
  const my1 = await p.evaluate(() => { const h = [...document.querySelectorAll('.sec-h h3')].map(e => e.innerText).join('|'); const b = document.querySelector('.myb'), im = b && b.querySelector('img.ic-sins'), nx = im && im.nextSibling; return { h, badge: (b || {}).innerText || '', sin: im ? (nx && nx.nodeValue) || im.parentNode.textContent : null }; }); // 11.25: 😈 — рисованный значок (img.ic-sins), число — сразу за ним
  ok('«Двор»: раздел «Грехи»', /Грехи/.test(my1.h), my1.h);
  ok('на кнопке «Двор» — значок грехов и 1', my1.sin != null && /^\s*1/.test(my1.sin), JSON.stringify(my1));
  await closeAll();
  // 4. Гордыня: у соперника на 3 знамени больше — окно «кого нанять», бесплатно
  await p.evaluate(() => { const V = window.__VD, S = V.S, me = S.players[V.ME], op = S.players[1 - V.ME]; const vs = Object.keys(DATA.BAN).filter(id => DATA.BAN[id].tier === 'v' && !DATA.BAN[id].heir && ![...me.vassals, ...op.vassals, ...S.vRow].includes(id));
    while (Engine.regCount(op) - Engine.regCount(me) < 3) op.vassals.push(vs.shift()); S.sinPool = S.sinPool.filter(x => x !== 'sin_pride'); S.courtRow[0] = 'sin_pride'; V.redraw(); });
  await p.waitForTimeout(300);
  const v0 = await p.evaluate(() => Engine.regCount(window.__VD.S.players[window.__VD.ME])), gp = await p.evaluate(() => window.__VD.S.players[window.__VD.ME].gold);
  await buySin('sin_pride');
  const ask = await waitSheet(/Гордыня: кого нанять/);
  ok('Гордыня: окно «кого нанять»', /Гордыня: кого нанять/.test(ask) && /бесплатно/.test(ask), ask.slice(0, 120));
  await p.evaluate(() => { const os = [...document.querySelectorAll('.scrim:not(.out) .optlist [data-v]')]; const o = os.find(x => !/Тобиас/.test(x.innerText)) || os[0]; if (o) o.click(); }); await p.waitForTimeout(900);
  const st4 = await p.evaluate(() => { const V = window.__VD, me = V.S.players[V.ME]; return { v: Engine.regCount(me), gold: me.gold, sins: Engine.sinsOf(me).length }; });
  ok('Гордыня: знамя нанято бесплатно, грехов два', st4.v === v0 + 1 && st4.sins === 2, JSON.stringify(st4) + ' было ' + v0 + '/' + gp);
  await closeAll();
  // 5. лист греха: «Взять», «Сейчас», «Пока ваш»
  const sheetOf = (d) => p.evaluate((d) => { const x = document.createElement('div'); x.innerHTML = window.__VD.infoParts(d).body; return x.innerText.replace(/\s+/g, ' '); }, d);
  const ls = await sheetOf({ act: 'info-court', id: 'sin_sloth' });
  ok('лист Лени: условие, «Сейчас», наказание', /без покупок/.test(ls) && /Сейчас/.test(ls) && /один кубик/.test(ls) && !/покаян/i.test(ls), ls.slice(0, 160));
  // 6. Похоть: в сбросе соперника 12 карт (11.32; было 6) — окно «что забрать», до 4, козни не берутся
  await p.evaluate(() => { const V = window.__VD, S = V.S, me = S.players[V.ME], op = S.players[1 - V.ME]; op.discard = ['spicer', 'collector', 'tax', 'tax', 'scribe', 'tax', 'tax', 'tax', 'tax', 'tax', 'tax', 'arson']; S.sinPool = S.sinPool.filter(x => x !== 'sin_lust'); S.courtRow[0] = 'sin_lust'; V.redraw(); });
  await p.waitForTimeout(300);
  const h6 = await p.evaluate(() => window.__VD.S.players[window.__VD.ME].hand.length);
  await buySin('sin_lust');
  const ls6 = await waitSheet(/Похоть: что забрать/);
  const nOpt = await p.evaluate(() => document.querySelectorAll('.scrim:not(.out) .optlist [data-i]').length);
  ok('Похоть: окно «что забрать» (до 4), козней в списке нет', /Похоть: что забрать/.test(ls6) && /до 4/.test(ls6) && nOpt === 11, `${nOpt} · ${ls6.slice(0, 90)}`);
  for (let k = 0; k < 3; k++) { await p.evaluate((k) => { const bs = document.querySelectorAll('.scrim:not(.out) .optlist [data-i]'); if (bs[k]) bs[k].click(); }, k); await p.waitForTimeout(150); }
  await p.evaluate(() => { const okb = document.querySelector('.scrim:not(.out) [data-ok]'); if (okb) okb.click(); }); await p.waitForTimeout(900);
  const st6 = await p.evaluate(() => { const V = window.__VD, me = V.S.players[V.ME], op = V.S.players[1 - V.ME]; return { hand: me.hand.length, lust: Engine.sinned(me, 'lust'), op: op.discard }; });
  ok('Похоть: 3 карты соперника — в руке, Поджог остался у него', st6.hand === h6 + 3 && st6.lust && st6.op.length === 9 && st6.op.includes('arson'), JSON.stringify(st6));
  await closeAll();
  await p.evaluate(() => { const V = window.__VD, me = V.S.players[V.ME]; me.turn.rolled = false; V.redraw(); }); await p.waitForTimeout(400);
  const hint6 = await p.evaluate(() => (document.querySelector('.turnrow .hint') || {}).innerText || '');
  ok('до броска: «Похоть: итог 1–2»', /Похоть: итог 1–2/.test(hint6), hint6);
  // 7. Похоть: итог 1–2 — окно «откуда возьмут карту»; выбрали сброс — карта ушла сопернику в колоду
  await p.evaluate(() => { const V = window.__VD, S = V.S, me = S.players[V.ME]; me.discard = ['tax', 'tax']; me.inPlay = []; me.turn.rolled = false; me.turn.setUsed = true; V.redraw();
    const step = (x) => { x = (x + 0x6D2B79F5) | 0; let t = x; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return [x, ((t ^ (t >>> 14)) >>> 0) / 4294967296]; };
    for (let k = 1; k < 300000; k++) { const s0 = (S.seed + k * 7919) | 0; if (1 + Math.floor(step(s0)[1] * 6) === 2) { S.seed = s0; break; } } });
  await p.waitForTimeout(400);
  const b7 = await p.evaluate(() => { const V = window.__VD, me = V.S.players[V.ME], op = V.S.players[1 - V.ME]; return { hand: me.hand.length, disc: me.discard.length, op: op.deck.length + op.hand.length }; }); // соперник мог взять карту своим владением на 2
  await p.evaluate(() => { const r = document.querySelector('.abar [data-act="roll"][data-n="1"]'); if (r) r.click(); });
  let ls7 = '';
  for (let k = 0; k < 60; k++) { ls7 = await sheet(); if (/откуда/.test(ls7)) break; await p.evaluate(() => { const o = document.querySelector('[data-act="adj-ok"]'); if (o) o.click(); }); await p.waitForTimeout(150); }
  ok('Похоть: итог 2 — окно «откуда возьмут карту»: из руки или из сброса', /Похоть: итог 2 — откуда/.test(ls7) && /Из руки/.test(ls7) && /Из сброса/.test(ls7), ls7.slice(0, 110));
  await p.evaluate(() => { const o = [...document.querySelectorAll('.scrim:not(.out) .optlist [data-v]')].find(x => /Из сброса/.test(x.innerText)); if (o) o.click(); }); await p.waitForTimeout(1000);
  const a7 = await p.evaluate(() => { const V = window.__VD, me = V.S.players[V.ME], op = V.S.players[1 - V.ME]; return { hand: me.hand.length, disc: me.discard.length, op: op.deck.length + op.hand.length }; }); // соперник мог взять карту своим владением на 2
  ok('выбрали «из сброса» — карта из сброса ушла сопернику в колоду, рука цела', a7.hand === b7.hand && a7.disc === b7.disc - 1 && a7.op === b7.op + 1, JSON.stringify(b7) + ' → ' + JSON.stringify(a7));
  await closeAll();
  // 8. Отец Климент: на «Дворе» грех в руке — кнопка «убрать»; убрали — грех снова открыт
  await p.evaluate(() => { const V = window.__VD, S = V.S, me = S.players[V.ME]; me.lords.push('clement'); me.deck = me.deck.filter(x => x !== 'sin_greed'); me.hand.push('sin_greed'); me.turn.sinPurged = false; V.redraw(); });
  await p.waitForTimeout(300); await p.click('.myb[data-act="my"]'); await p.waitForTimeout(600);
  const pb = await p.evaluate(() => { const x = document.querySelector('[data-act="sinpurge"]'); return x ? { text: x.innerText.replace(/\s+/g, ' '), off: x.disabled } : null; });
  ok('Климент: на «Дворе» — кнопка убрать грех из руки', pb && !pb.off, JSON.stringify(pb));
  if (pb && !pb.off) await p.click('[data-act="sinpurge"]');
  await p.waitForTimeout(900);
  const st8 = await p.evaluate(() => { const V = window.__VD, me = V.S.players[V.ME]; return { hand: me.hand.includes('sin_greed'), pool: V.S.sinPool.includes('sin_greed') || V.S.courtDeck.includes('sin_greed'), used: !!me.turn.sinPurged }; });
  ok('Климент: грех убран из игры — снова открыт (условие Алчности ещё выполнено — сразу в колоде двора)', !st8.hand && st8.pool && st8.used, JSON.stringify(st8));
  await closeAll();
  const lw = await sheetOf({ act: 'info-court', id: 'sin_wrath' });
  ok('лист Гнева: «чужие Набеги срабатывают на вас ещё раз», условие и «до 8🪙»', /Набеги срабатывают на вас ещё раз/.test(lw) && /в руины/.test(lw) && /8/.test(lw), lw.slice(0, 160));
  console.log(res.join('\n')); console.log('ошибки', errs.slice(0, 5));
  await b.close();
})();
