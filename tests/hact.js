// 11.5: способность Дома — печать «✦ цена» на своей табличке: нажал → окно → подтвердил → сработало; второй раз — нельзя.
// Быки (11.11: «Подработка» — +3🪙 за Ремесло) и Вороны (Чёрный мор). node tests/hact.js [i15|mini|land]
const { chromium } = require('playwright');
const SP = require('path').join(__dirname, '..', '.work') + '/';
const DEV = { i15: [393, 852], mini: [744, 1133], land: [852, 393] }[process.argv[2] || 'i15'] || [393, 852];
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', m); };
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const house of ['bull', 'raven']) {
    const ctx = await b.newContext({ viewport: { width: DEV[0], height: DEV[1] }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }); const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript((house) => { try { localStorage.setItem('velikie-doma-prefs-v1', JSON.stringify({ v2: 1, v3: 1, v10: 1, house, opps: 1, speed: 'fast', mods: ['lords', 'faith', 'bad', 'sieges', 'spy'], tut: 0, coins: false, sound: false, music: false })); } catch (e) {} }, house);
    await p.goto('file://' + (process.env.FILE || SP + 'test-embed.html'));
    await p.waitForSelector('#splash', { state: 'detached', timeout: 5000 }).catch(() => {});
    await p.click('[data-act="setup"]'); await p.waitForTimeout(400); await p.click('[data-act="start"]');
    // ждём свой ход; окна-вопросы от хода соперника (шпионаж, вымогательство…) — отвечаем первым вариантом
    const myTurn = async () => { for (let i = 0; i < 600; i++) { if (await p.evaluate(() => window.__VD.isMyTurn() && !window.__VD.busy && !document.body.classList.contains('dealing') && !document.querySelector('.scrim:not(.out) .opt'))) return true; await p.evaluate(() => { const o = document.querySelector('.scrim:not(.out) .opt'); if (o) o.click(); }); await p.waitForTimeout(100); } return false; };
    ok(await myTurn(), `${house}: мой ход`);
    const st = () => p.evaluate(() => { const V = window.__VD, me = V.S.players[V.ME], o = V.S.players.find(q => q !== me); return { gold: me.gold, used: !!me.turn.houseAct, ruined: o.estates.filter(e => e.ruined).length, btn: (document.querySelector('.pbar.own .hactb') || {}).className || '', hint: !!document.querySelector('[data-act="ex"][data-k="hact"]') }; });
    await p.evaluate(() => { const V = window.__VD; V.S.players[V.ME].gold = 10; V.redraw(); }); await p.waitForTimeout(400);
    if (house === 'raven') await p.evaluate(() => { const V = window.__VD, o = V.S.players.find(q => q.i !== V.ME); o.estates.push({ uid: 9001, id: 'mine' }); V.redraw(); });
    const s0 = await st();
    ok(/ready/.test(s0.btn), `${house}: печать способности на табличке, готова (${s0.btn})`);
    ok(s0.hint, `${house}: подсказка «ещё можно: способность»`);
    await p.click('.pbar.own .hactb'); await p.waitForTimeout(500);
    const sheet = await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); return s ? s.innerText : ''; });
    const A = await p.evaluate((h) => DATA.HOUSES[h].act, house);
    ok(sheet.includes(A.name) && /Способность Дома/.test(sheet), `${house}: окно «${A.name}» открылось`);
    ok((await st()).gold === 10, `${house}: до подтверждения золото не тронуто`);
    await p.click('.scrim:not(.out) .opt[data-v="0"]'); await p.waitForTimeout(400); for (let i = 0; i < 40 && await p.evaluate(() => window.__VD.busy); i++) await p.waitForTimeout(100);
    const s1 = await st();
    ok(s1.used, `${house}: способность применена`);
    if (house === 'bull') ok(s1.gold > 10 - A.cost, `Быки: −${A.cost}🪙 и +3🪙 за каждое Ремесло (стало ${s1.gold})`);
    if (house === 'raven') ok(s1.ruined === 1 && s1.gold === 10 - A.cost, `Вороны: у соперника Земля в руинах, −${A.cost}🪙`);
    ok(/used/.test(s1.btn) && !/ready/.test(s1.btn), `${house}: печать приглушена (${s1.btn})`);
    ok(!s1.hint, `${house}: подсказки больше нет`);
    await p.click('.pbar.own .hactb'); await p.waitForTimeout(500);
    const sheet2 = await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); return s ? s.innerText : ''; });
    ok(/уже была/.test(sheet2), `${house}: второй раз — «уже была в этот ход»`);
    await p.screenshot({ path: SP + `v115/hact-${house}.png` });
    await p.click('.scrim:not(.out) .opt'); await p.waitForTimeout(300);
    ok((await st()).gold === s1.gold, `${house}: второй раз золото не тронуто`);
    await ctx.close();
  }
  ok(!errs.length, 'ошибок на странице нет' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  console.log(bad ? `ПРОВАЛОВ ${bad}` : 'всё в порядке');
  await b.close(); process.exit(bad ? 1 : 0);
})();
