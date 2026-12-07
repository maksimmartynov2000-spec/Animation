// 11.2: модуль «Странники» в интерфейсе — блок в «Знамёнах», наём, панель игрока, всплывашка соперника. node wand.js [i15|mini]
const { chromium } = require('playwright');
const SP = require('path').join(__dirname, '..', '.work') + '/';
const DEV = { i15: [393, 852, 59, 34], mini: [744, 1133, 24, 20] };
const dev = process.argv[2] || 'i15';
(async () => {
  const [w, h, st, sb] = DEV[dev];
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await p.addInitScript(() => { try { localStorage.setItem('velikie-doma-prefs-v1', JSON.stringify({ v2: 1, v3: 1, v10: 1, house: 'deer', seats: [{ type: 'bot', house: 'owl' }], opps: 1, speed: 'turbo', mods: ['lords', 'great', 'wand'], tut: 0, coins: false, sound: false, music: false })); } catch (e) {} });
  await p.goto('file://' + (process.env.FILE || SP + 'test-embed.html'));
  await p.addStyleTag({ content: `:root{--sat:${st}px!important;--sab:${sb}px!important}` });
  await p.waitForSelector('#splash', { state: 'detached', timeout: 6000 }).catch(() => {});
  const res = []; const ok = (n, v, x) => res.push((v ? 'OK  ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
  const shot = async (k) => { await p.waitForTimeout(300); await p.screenshot({ path: SP + `v11/wand-${dev}-${k}.png` }); };
  const waitMy = async () => { for (let i = 0; i < 400; i++) { if (await p.evaluate(() => window.__VD.isMyTurn() && !window.__VD.busy && !document.body.classList.contains('dealing'))) return true; await p.waitForTimeout(100); } return false; };
  await p.click('[data-act="setup"]'); await p.waitForTimeout(400); await p.click('[data-act="start"]');
  ok('мой ход', await waitMy()); await p.waitForTimeout(500);
  const big = await p.evaluate(() => window.__VD.layout.big);
  const st0 = await p.evaluate(() => { const V = window.__VD, S = V.S, a = S.players[V.ME]; a.gold = 200; /* 11.16: цены ×3 */ a.turn.rolled = true; a.turn.buys = 3; V.redraw(); return { on: !!S.mod.wand, row: (S.wRow || []).slice(), deck: (S.wDeck || []).length }; });
  ok('модуль включён: ряд из 3 и колода', st0.on && st0.row.length === 3 && st0.deck > 0, JSON.stringify(st0));
  await p.waitForTimeout(300);
  if (!big) { await p.click('.abar [data-act="drawer"][data-d="regalia"]'); await p.waitForTimeout(500); }
  const scope = big ? '.shopcol > .shop.rg' : '.drawer';
  const blk = await p.evaluate((sc) => { const root = document.querySelector(sc); const hs = [...root.querySelectorAll('h3, .sec-h, .dsub, .blk-h')]; const hW = hs.find(x => /Странники/.test(x.innerText)); return { found: !!hW, text: root.innerText.replace(/\s+/g, ' ').match(/Странники[^]{0,120}/)?.[0] || '', btns: [...root.querySelectorAll('[data-act="hire"]')].filter(b => /^w_/.test(b.dataset.id)).map(b => b.dataset.id + ':' + b.disabled) }; }, scope);
  ok('в «Знамёнах» есть блок «Странники» с подписью', /для победы не считаются/.test(blk.text), blk.text);
  ok('у странников — кнопки найма', blk.btns.length === 3 && blk.btns.every(x => /false$/.test(x)), blk.btns.join(','));
  await p.evaluate(() => { const bt = [...document.querySelectorAll('[data-act="hire"]')].find(x => /^w_/.test(x.dataset.id)); if (bt) bt.scrollIntoView({ block: 'end' }); });
  const icons = await p.evaluate(() => [...document.querySelectorAll('.mcard[data-key^="w_"] .idx img')].map(i => i.complete && i.naturalWidth > 0).join());
  ok('у странников в углу — значок', /true/.test(icons) && !/false/.test(icons), icons);
  await shot('1-row');
  const id = st0.row[0], cost = await p.evaluate((i) => DATA.BAN[i].cost, id);
  await p.click(`[data-act="hire"][data-id="${id}"]`); await p.waitForTimeout(900);
  for (let g = 0; g < 3; g++) { const any = await p.evaluate(() => { const sc = [...document.querySelectorAll('.scrim:not(.out)')].pop(); const bt = sc && sc.querySelector('[data-ok], .optlist [data-v]'); if (bt) { bt.click(); return true; } return false; }); if (!any) break; await p.waitForTimeout(400); }
  const st1 = await p.evaluate(() => { const V = window.__VD, a = V.S.players[V.ME]; return { wand: (a.wand || []).slice(), gold: a.gold, reg: 0 }; });
  ok('наняли странника: у меня, цена по карте', st1.wand.includes(id) && st1.gold === 200 - cost, JSON.stringify(st1) + ' цена ' + cost);
  await shot('2-hired');
  // панель игрока: раздел «Странники»
  await p.evaluate(() => { for (const s of document.querySelectorAll('.scrim')) if (s.close) s.close(); const c = document.querySelector('.drawer [data-act="drawer-close"]'); if (c) c.click(); }); await p.waitForTimeout(400);
  await p.evaluate(() => window.__VD.S.players[window.__VD.ME].wand.length && null);
  const myb = await p.$('.myb'); if (myb) { await myb.click(); await p.waitForTimeout(700); }
  const pan = await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); return s ? s.innerText.replace(/\s+/g, ' ') : ''; });
  ok('панель игрока: раздел «Странники 1/4»', /Странники 1\/4/.test(pan), pan.slice(0, 200));
  await shot('3-panel');
  // соперник нанял странника — всплывашка «Наняли странника · 🥾»
  await p.evaluate(() => { for (const s of document.querySelectorAll('.scrim')) if (s.close) s.close(); }); await p.waitForTimeout(300);
  // 11.9: в «турбо» всплывашка на столе ~0,1 с — ловим её появление (MutationObserver), а не опрашиваем стол раз в 0,1 с:
  // под нагрузкой опрос её пропускал
  const pop = await p.evaluate(async () => { const V = window.__VD, S = V.S, o = S.players.find(q => q.i !== V.ME); const id = S.wRow[0]; const seen = []; const mo = new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && n.classList.contains('cpop')) seen.push(n.textContent); }); mo.observe(document.body, { childList: true, subtree: true }); o.wand = o.wand || []; o.wand.push(id); S.wRow.splice(0, 1); V.ev('regalia', { p: o.i, id, tier: 'w', cost: 10 }); let t = ''; for (let k = 0; k < 50 && !/Наняли странника/.test(t); k++) { await new Promise(r => setTimeout(r, 100)); t = seen.concat([...document.querySelectorAll('.cpop')].map(e => e.textContent)).join(' ').replace(/\s+/g, ' '); } mo.disconnect(); return (t.match(/Наняли странника.{0,60}?\d\/\d/) || [''])[0] || ('нет всплывашки: ' + t.slice(0, 120)); });
  ok('соперник нанял странника — подпись без счёта знамён', /Наняли странника.*1\/4$/.test(pop), pop);
  await shot('4-opp');
  // 11.4.1: новый круг — из ряда странников ничего не взяли, первая карта уходит в колоду. Подсказка и карта посреди стола
  // принимали странника за владение — ошибка обрывала ход, и партия вставала (замечание владельца)
  await p.evaluate(() => { for (const s of document.querySelectorAll('.scrim')) if (s.close) s.close(); }); await p.waitForTimeout(300);
  const rf0 = await p.evaluate(() => { const V = window.__VD, S = V.S; window.__rfDone = false; const out = S.wRow[0]; S.refreshDue = ['w']; Engine._t.refreshRows(S).then(() => { window.__rfDone = true; }, (e) => { window.__rfDone = 'err: ' + e.message; }); return out; });
  await p.waitForTimeout(700);
  const rfMid = await p.evaluate(() => { const c = document.querySelector('.rf-out'); const w = document.querySelector('.cmid.rf .why, .cfoot .why'); return { card: !!c, why: w ? w.innerText.replace(/\s+/g, ' ') : '' }; });
  for (let i = 0; i < 40 && !(await p.evaluate(() => window.__rfDone)); i++) { await p.evaluate(() => { const c = document.querySelector('[data-act="refresh-tap"]'); if (c) c.click(); }); await p.waitForTimeout(200); }
  const rf1 = await p.evaluate((out) => ({ done: window.__rfDone, gone: !window.__VD.S.wRow.includes(out), row: window.__VD.S.wRow.length }), rf0);
  ok('новый круг: странник ушёл из ряда без ошибки, ряд добран', rf1.done === true && rf1.gone && rf1.row === 3, JSON.stringify(rf1) + ' ' + JSON.stringify(rfMid));
  ok('посреди стола — уходящий странник с подписью «ряд странников»', !rfMid.card || /странников/.test(rfMid.why), JSON.stringify(rfMid));
  await p.waitForTimeout(400);
  // 11.4.1: Беглый монах — подсказка, кнопка и окно говорят «убрать из игры», а не «сбросить» (замечание владельца)
  await p.evaluate(() => { for (const s of document.querySelectorAll('.scrim')) if (s.close) s.close(); const c = document.querySelector('.drawer [data-act="drawer-close"]'); if (c) c.click(); }); await p.waitForTimeout(300);
  await p.evaluate(() => { const V = window.__VD, a = V.S.players[V.ME]; a.wand = ['w_monk']; a.turn.cycled = false; a.turn.cycledN = 0; a.hand = ['tax', 'scribe', 'spicer']; a.deck = ['herald', 'herald', 'herald']; V.redraw(); });
  await p.waitForTimeout(500);
  const mk1 = await p.evaluate(() => [...document.querySelectorAll('.exline [data-act="ex"], .turnrow [data-act="ex"]')].filter(x => x.dataset.k === 'cycle').map(x => x.innerText.replace(/\s+/g, ' ')).join('|'));
  ok('монах: «Ещё можно» — «убрать», не «сбросить»', /убрать/i.test(mk1) && !/сбросить/i.test(mk1), mk1);
  const myb2 = await p.$('.myb'); if (myb2) { await myb2.click(); await p.waitForTimeout(700); }
  const mk2 = await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); const b = s && s.querySelector('[data-act="cycle"]'); return b ? b.innerText.replace(/\s+/g, ' ') : ''; });
  ok('монах: кнопка в «Дворе» — «Убрать карту из игры, взять новую»', /Убрать карту из игры/.test(mk2), mk2);
  await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); const b = s && s.querySelector('[data-act="cycle"]'); if (b) b.click(); }); await p.waitForTimeout(700);
  const mk3 = await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); return s ? s.innerText.replace(/\s+/g, ' ').slice(0, 200) : ''; });
  ok('монах: окно — «Беглый монах: какую карту убрать из игры?»', /Беглый монах: какую карту убрать из игры/.test(mk3) && /уйдёт из игры/.test(mk3), mk3);
  await shot('5-monk');
  await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); const o = s && s.querySelector('.optlist [data-i], .optlist [data-v]'); if (o) o.click(); const k = s && s.querySelector('[data-ok]'); if (k && !k.disabled) k.click(); }); await p.waitForTimeout(800);
  const mk4 = await p.evaluate(() => { const V = window.__VD, a = V.S.players[V.ME]; return { tr: (a.trashed || []).slice(), hand: a.hand.length }; });
  ok('монах: выбранная карта — в «Убраны из игры», рука та же', mk4.tr.length >= 1 && mk4.hand === 3, JSON.stringify(mk4));
  ok('ошибок нет', !errs.length, errs.slice(0, 3).join(' | '));
  console.log(`[${dev}${big ? ', большой экран' : ''}]\n` + res.join('\n'));
  console.log(res.some(r => r.startsWith('FAIL')) ? 'ЕСТЬ ОШИБКИ' : 'ВСЁ ПРОШЛО');
  await b.close();
})();
