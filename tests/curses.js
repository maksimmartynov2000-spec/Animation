// 11.3: беды на экране партии. Проклятия и козни не покупаются: открылась в ряду рынка — бьёт один раз (с 11.24 — того, у кого меньше
// на кубике) и уходит из игры; на её место — следующая карта. Окно «Беда … бьёт вас», листы карт без кнопки покупки.
// node curses.js [file]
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
  await p.addInitScript((opp) => { try { localStorage.setItem('velikie-doma-prefs-v1', JSON.stringify({ v2: 1, v3: 1, v10: 1, house: 'deer', seats: [{ type: 'bot', house: opp }], opps: 1, speed: 'turbo', mods: ['lords', 'faith', 'plots', 'seats', 'sieges', 'spy', 'bad'], tut: 0, coins: false, sound: false, music: false })); } catch (e) {} }, OPP);
  await p.goto('file://' + FILE); await p.waitForSelector('#splash', { state: 'detached', timeout: 6000 }).catch(() => {});
  await p.click('[data-act="setup"]'); await p.waitForTimeout(300); await p.click('[data-act="start"]');
  const myTurn = async () => { for (let i = 0; i < 300; i++) { if (await p.evaluate(() => window.__VD.isMyTurn() && !window.__VD.busy && !document.body.classList.contains('dealing'))) return true; await p.waitForTimeout(100); } return false; };
  const sheet = () => p.evaluate(() => { const s = document.querySelector('.scrim:not(.out)'); return s ? s.innerText.replace(/\s+/g, ' ') : ''; });
  const waitSheet = async (re) => { for (let i = 0; i < 60; i++) { const t = await sheet(); if (re.test(t)) return t; await p.waitForTimeout(100); } return await sheet(); };
  const idle = async () => { for (let i = 0; i < 80; i++) { if (await p.evaluate(() => !window.__VD.busy && !document.querySelector('.cpop.duel'))) return; await p.waitForTimeout(100); } };
  ok('мой ход', await myTurn());
  await p.waitForTimeout(400);
  await p.evaluate(() => { window.__pops = []; new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.classList && n.classList.contains('cpop')) window.__pops.push(n.innerText.replace(/[\u2060\u00ad]/g, '').replace(/\s+/g, ' ')); }).observe(document.body, { childList: true, subtree: true }); });
  await p.evaluate(() => { const r = [...document.querySelectorAll('.abar [data-act="roll"]')].pop(); if (r) r.click(); }); await p.waitForTimeout(2500); await idle();
  for (let k = 0; k < 20; k++) { await p.evaluate(() => { const o = document.querySelector('[data-act="adj-ok"]'); if (o) o.click(); }); await p.waitForTimeout(100); }
  await p.evaluate(() => { for (const s of document.querySelectorAll('.page, .scrim')) if (s.close) s.close(); }); await p.waitForTimeout(300);
  // 1. купили владение — из колоды открылся «Разбойничий стан»: бьёт покупателя (по 2🪙 сопернику), уходит из игры, ряд пополнен
  // 11.25: с 11.24 беду решает кубик (меньший бросок получает) — бросок задан: у вас 1, у соперника 6, иначе тест проходил через раз
  await p.evaluate(() => { const V = window.__VD, S = V.S, me = S.players[V.ME]; me.gold = 20; me.turn.buysUsed = 0; S.estateRow[0] = 'field'; S.estateDeck.push('bakery', 'banditpost'); S._bedaDice = V.ME === 0 ? [1, 6] : [6, 1]; const op = S.players[1 - V.ME]; op.plots = []; op.vassals = []; op.lords = []; op.greats = []; op.wand = []; V.redraw(); }); // отложенные карты и знамёна соперника («соперник купил — возьмите 🪙») сбивали счёт
  await p.waitForTimeout(300);
  const g0 = await p.evaluate(() => { const V = window.__VD; return [V.S.players[V.ME].gold, V.S.players[1 - V.ME].gold]; });
  await p.click('.abar [data-act="drawer"][data-d="market"]'); await p.waitForTimeout(450);
  await p.evaluate(() => { const c = document.querySelector('.drawer .mcard[data-id="field"]'); if (c) c.click(); }); await p.waitForTimeout(450);
  const bar = await p.evaluate(() => { const x = document.querySelector('.scrim:not(.out) .buybar [data-buyproxy]'); return x ? { text: x.innerText.replace(/\s+/g, ' '), off: x.disabled } : null; });
  if (bar && !bar.off) await p.click('.scrim:not(.out) .buybar [data-buyproxy]');
  await p.waitForTimeout(2200); await idle();
  const st1 = await p.evaluate(() => { const V = window.__VD, S = V.S; return { me: S.players[V.ME].gold, op: S.players[1 - V.ME].gold, gone: (S.bedaGone || []).includes('banditpost'), row: S.estateRow.includes('banditpost'), pops: window.__pops.slice(-4) }; });
  ok('беда от вашей покупки: −2🪙 вам, +2🪙 сопернику, ушла из игры', st1.me === g0[0] - 1 - 2 && st1.op === g0[1] + 2 && st1.gone && !st1.row, JSON.stringify(st1) + ' было ' + g0);
  ok('окно «Беда «Разбойничий стан» бьёт вас»', st1.pops.some(t => /Беда «Разбойничий стан» бьёт вас/.test(t)), st1.pops.join(' | '));
  // 1б (11.25). беда бьёт соперника — в окне написано, что стало с ним («Вы забираете у Волков 2🪙»), а не текст карты «…у вас»
  await p.evaluate(() => { const V = window.__VD, S = V.S, op = S.players[1 - V.ME]; window.__pops.length = 0; op.gold = 9; S._bedaDice = V.ME === 0 ? [6, 1, 6, 1] : [1, 6, 1, 6]; S.bedaQ = [{ id: 'banditpost', kind: 'estate', by: null }, { id: 'evileye', kind: 'estate', by: null }]; return Engine._t.resolveBedas(S).then(() => 1); });
  await p.waitForTimeout(700); await idle();
  const st1b = await p.evaluate(() => window.__pops.slice());
  ok('беда бьёт соперника: в окне — что стало с ним, без «у вас»', st1b.some(t => /Беда «Разбойничий стан» бьёт (?!вас)/.test(t) && /Вы забираете у \S+ 2/.test(t) && !/у вас|ваш/i.test(t)), st1b.join(' | '));
  ok('«Сглаз» по сопернику: «В следующий ход … бросают только один кубик»', st1b.some(t => /Беда «Сглаз» бьёт (?!вас)/.test(t) && /В следующий ход \S+ бросают только один кубик/.test(t)), st1b.join(' | '));
  // 2. листы: проклятие и козни — «Беда», что делает, не покупается
  const sheetOf = (d) => p.evaluate((d) => { const x = document.createElement('div'); const parts = window.__VD.infoParts(d); x.innerHTML = parts.body; return x.innerText.replace(/\s+/g, ' '); }, d);
  const ic = await sheetOf({ act: 'info-estate', id: 'falsetax' }), ik = await sheetOf({ act: 'info-court', id: 'denounce' });
  ok('лист проклятия: «Беда», Ремёсла, не покупается', /Беда/.test(ic) && /Ремесл/.test(ic) && /не покупа/.test(ic) && !/Снять/.test(ic), ic.slice(0, 160));
  ok('лист козней: «Беда», самое дорогое знамя', /Беда/.test(ik) && /знамен/.test(ik) && !/шпионаж/i.test(ik), ik.slice(0, 160));
  // 3. «Сглаз» по вам: в следующий ход — один кубик
  await p.evaluate(() => { const V = window.__VD, S = V.S, me = S.players[V.ME]; Engine.bedaHit(S, me, { id: 'evileye', kind: 'estate' }); });
  const nx = await p.evaluate(() => { const me = window.__VD.S.players[window.__VD.ME]; return me.bedaNext; });
  ok('Сглаз: отмечен на ваш следующий ход', nx && nx.evileye === 1, JSON.stringify(nx));
  await p.screenshot({ path: SP + 'v10/curses-end.png' });
  console.log(res.join('\n')); console.log('ошибки', errs.slice(0, 5));
  await b.close();
})();
