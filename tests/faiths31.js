// v10.31: новые веры в интерфейсе — Алая Чаша, Белый Орден, Чёрный Ковен, Обережники. Окна вопросов («Искушение»: чей грех
// и какой отдать; «Обличение»: заплатить или замешать грех; «Порча» и «Очищение»: какое проклятие из ряда; «Знахарка»),
// пометки «оберег» и «вернётся к вам» в окне «Кому подбросить», «Против бед» в листе соперника, обряды с карты веры. iPhone 15.
// node faiths31.js [file]
const { chromium } = require('playwright');
const SP = require('path').join(__dirname, '..', '.work') + '/';
const FILE = process.argv[2] || (SP + 'test-embed.html');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  const p = await ctx.newPage(); p.setDefaultTimeout(5000);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const res = []; const ok = (name, cond, info) => res.push(`${cond ? 'OK ' : 'FAIL'} ${name}${info ? ' — ' + info : ''}`);
  // соперник — любой Дом, кроме Розы: её Тайная канцелярия шпионит в начале её хода, и окно откупа открылось бы ещё до вашего хода
  const OPP = ['owl', 'wolf', 'serpent', 'bear', 'lion', 'sun'][Math.floor(Math.random() * 6)];
  await p.addInitScript((opp) => { try { localStorage.setItem('velikie-doma-prefs-v1', JSON.stringify({ v2: 1, v3: 1, v10: 1, house: 'deer', seats: [{ type: 'bot', house: opp }], opps: 1, speed: 'turbo', mods: ['lords', 'faith', 'sieges', 'spy', 'bad'], tut: 0, coins: false, sound: false, music: false })); } catch (e) {} }, OPP);
  await p.goto('file://' + FILE); await p.waitForSelector('#splash', { state: 'detached', timeout: 6000 }).catch(() => {});
  await p.click('[data-act="setup"]'); await p.waitForTimeout(300); await p.click('[data-act="start"]');
  const myTurn = async () => { for (let i = 0; i < 300; i++) { if (await p.evaluate(() => window.__VD.isMyTurn() && !window.__VD.busy && !document.body.classList.contains('dealing'))) return true; await p.waitForTimeout(100); } return false; };
  const closeAll = async () => { await p.evaluate(() => { for (const s of document.querySelectorAll('.page, .scrim')) if (s.close) s.close(); }); await p.waitForTimeout(350); };
  const sheet = () => p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); return s ? s.innerText.replace(/\s+/g, ' ') : ''; });
  const pick = (re) => p.evaluate((src) => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); const b = s && [...s.querySelectorAll('.optlist [data-v]')].find(x => new RegExp(src).test(x.innerText)); if (b) b.click(); return !!b; }, re.source);
  const me = (fn, arg) => p.evaluate(fn, arg);
  const ans = async (name) => { for (let i = 0; i < 20; i++) { const v = await p.evaluate((n) => window[n], name); if (v !== undefined) return v; await p.waitForTimeout(100); } return undefined; };
  ok('мой ход', await myTurn());
  await p.waitForTimeout(400);
  // в партии — Алая Чаша и Чёрный Ковен (ряд вер правим прямо в партии), у меня чистый стол
  await me(() => { const V = window.__VD, S = V.S, a = S.players[V.ME];
    const put = (f) => { if (!S.faithRow.includes(f)) S.faithRow[Math.max(0, S.faithRow.findIndex(x => DATA.FAITHS[x].dir === DATA.FAITHS[f].dir))] = f; };
    put('chalice'); put('coven'); a.estates = a.estates.filter(e => !DATA.ESTATES[e.id].bad); a.gold = 20; a.sins = []; V.redraw(); });

  // 1. окна вопросов: показываем их прямо (как бы спросил движок) и отвечаем
  const OPI = await me(() => 1 - window.__VD.ME);
  await me((o) => { window.__a1 = undefined; window.__VD.ask({ type: 'giveSin', to: o, options: ['sin_greed', 'sin_gluttony'] }).then(v => { window.__a1 = v; }); }, OPI); await p.waitForTimeout(500);
  const t1 = await sheet();
  ok('«Искушение»: окно «какой грех отдать» — оба греха с наказаниями', /Искушение: какой грех отдать/.test(t1) && /Алчность/.test(t1) && /Чревоугодие/.test(t1) && /наказание/.test(t1), t1.slice(0, 160));
  await pick(/Чревоугодие/); ok('«Искушение»: ответ — выбранный грех', (await ans('__a1')) === 'sin_gluttony');

  await me((o) => { window.__a2 = undefined; window.__VD.ask({ type: 'exposeSin', from: o, cost: 2, canPay: true, options: ['sin_greed', 'sin_lust'] }).then(v => { window.__a2 = v; }); }, OPI); await p.waitForTimeout(500);
  const t2 = await sheet();
  ok('«Обличение»: «Отдать 2🪙» и «Замешать» каждый грех', /Обличение/.test(t2) && /Отдать 2/.test(t2) && /Замешать «Алчность»/.test(t2) && /Замешать «Похоть»/.test(t2), t2.slice(0, 200));
  await pick(/Отдать 2/); ok('«Обличение»: ответ «pay»', (await ans('__a2')) === 'pay');

  await me((o) => { window.__a3 = undefined; window.__VD.ask({ type: 'exposeSin', from: o, cost: 2, canPay: false, options: ['sin_greed'] }).then(v => { window.__a3 = v; }); }, OPI); await p.waitForTimeout(500);
  const t3 = await sheet();
  ok('«Обличение» без 2🪙: только «Замешать», объяснение', !/Отдать 2/.test(t3) && /У вас нет 2/.test(t3) && /Замешать «Алчность»/.test(t3), t3.slice(0, 200));
  await pick(/Замешать/); ok('«Обличение» без золота: ответ — грех', (await ans('__a3')) === 'sin_greed');

  await me(() => { window.__a4 = undefined; window.__VD.ask({ type: 'pickCurse', kind: 'plant', options: ['blight', 'evileye'] }).then(v => { window.__a4 = v; }); }); await p.waitForTimeout(500);
  const t4 = await sheet();
  ok('«Порча»: какое проклятие подбросить — с описанием', /Порча: какое проклятие подбросить/.test(t4) && /Неурожай/.test(t4) && /Сглаз/.test(t4), t4.slice(0, 160));
  await pick(/Сглаз/); ok('«Порча»: ответ — проклятие', (await ans('__a4')) === 'evileye');
  await me(() => { window.__a5 = undefined; window.__VD.ask({ type: 'pickCurse', kind: 'purge', options: ['blight', 'evileye'] }).then(v => { window.__a5 = v; }); }); await p.waitForTimeout(500);
  ok('«Очищение»: окно своё', /Очищение: какое проклятие убрать из игры/.test(await sheet()));
  await pick(/Неурожай/); ok('«Очищение»: ответ', (await ans('__a5')) === 'blight');

  const uids = await me(() => { const V = window.__VD, S = V.S, a = S.players[V.ME]; const u = [S.uid++, S.uid++]; a.estates.push({ uid: u[0], id: 'blight', by: 1 - V.ME }, { uid: u[1], id: 'evileye', by: 1 - V.ME }); return u; });
  await me((u) => { window.__a6 = undefined; window.__VD.ask({ type: 'purgePick', options: u }).then(v => { window.__a6 = v; }); }, uids); await p.waitForTimeout(500);
  ok('«Знахарка»: какое проклятие снять', /Знахарка: какое проклятие снять/.test(await sheet()));
  await pick(/Сглаз/); ok('«Знахарка»: ответ — uid проклятия', (await ans('__a6')) === uids[1]);
  await me(() => { const V = window.__VD, a = V.S.players[V.ME]; a.estates = a.estates.filter(e => !DATA.ESTATES[e.id].bad); });

  await me((o) => { window.__a7 = undefined; window.__VD.ask({ type: 'target', kind: 'stealSin', options: [{ i: o, sins: ['sin_greed', 'sin_wrath'] }] }).then(v => { window.__a7 = v; }); }, OPI); await p.waitForTimeout(500);
  const t7 = await sheet();
  ok('«Искушение»: чей грех забрать — грехи соперника', /Искушение: чей грех забрать/.test(t7) && /Алчность/.test(t7) && /Гнев/.test(t7), t7.slice(0, 160));
  await pick(new RegExp('.')); ok('«Искушение»: ответ — соперник', (await ans('__a7')) === OPI);

  await me((o) => { window.__a8 = undefined; window.__VD.ask({ type: 'target', kind: 'plantEstate', bonus: 3, estate: 'blight', options: [{ i: o, A: 7, G: 4, p: 0, immune: true, gold: 5 }] }).then(v => { window.__a8 = v; }); }, OPI); await p.waitForTimeout(500);
  const t8 = await sheet();
  ok('«Кому подбросить»: у цели оберег — пометка', /у них оберег — проклятие не пройдёт/.test(t8), t8.slice(0, 200));
  await pick(new RegExp('.')); await ans('__a8');
  await me((o) => { window.__a9 = undefined; window.__VD.ask({ type: 'target', kind: 'plantEstate', bonus: 3, estate: 'blight', options: [{ i: o, A: 7, G: 4, p: 0.7, reflect: true, gold: 5 }] }).then(v => { window.__a9 = v; }); }, OPI); await p.waitForTimeout(500);
  ok('«Кому подбросить»: у цели Обережники III — «вернётся к вам»', /проклятие вернётся к вам/.test(await sheet()));
  await pick(new RegExp('.')); await ans('__a9');
  await closeAll();

  // 2. «Искушение» с карты веры: соперник-бот отдаёт грех, «Сейчас» не срабатывает, Алая Чаша I: +2🪙
  await me(() => { const V = window.__VD, S = V.S, a = S.players[V.ME], o = S.players[1 - V.ME]; a.faiths = ['chalice']; o.sins = ['sin_greed', 'sin_gluttony']; o.penance = null; V.redraw(); });
  await p.waitForTimeout(400);
  const g0 = await me(() => { const V = window.__VD, a = V.S.players[V.ME]; return { gold: a.gold, hand: a.hand.length }; });
  await p.click('.tiles.own .tile.t-faith'); await p.waitForTimeout(700);
  const r1 = await sheet();
  ok('лист Алой Чаши: «Провести обряд «Искушение»»', /Провести обряд «Искушение»/.test(r1), r1.slice(0, 120));
  await p.click('.scrim:not(.out) [data-act="rite-go"]'); await p.waitForTimeout(1200); await myTurn();
  const s2 = await me(() => { const V = window.__VD, S = V.S, a = S.players[V.ME], o = S.players[1 - V.ME]; return { mine: (a.sins || []).join(), theirs: o.sins.join(), gold: a.gold, hand: a.hand.length }; });
  ok('«Искушение»: грех перешёл ко мне, у соперника один', s2.mine && s2.theirs.split(',').length === 1 && !s2.theirs.includes(s2.mine), JSON.stringify(s2));
  ok('«Искушение»: +2🪙 (Чаша I), «Сейчас» не сработало', s2.gold === g0.gold + 2 && (s2.mine !== 'sin_gluttony' || s2.hand === g0.hand) && (s2.mine !== 'sin_greed' || s2.gold < 2 * g0.gold), JSON.stringify([g0, s2]));
  await closeAll();

  // 3. «Порча» с карты веры: проклятие из ряда — к сопернику без действия
  await me(() => { const V = window.__VD, S = V.S, a = S.players[V.ME], o = S.players[1 - V.ME];
    a.faiths = ['coven']; a.sins = []; a.temp.int = 60; o.darkShield = false; o.faiths = []; o.estates = o.estates.filter(e => !DATA.ESTATES[e.id].bad);
    S.estateRow = S.estateRow.filter(id => !DATA.ESTATES[id].bad); S.estateRow[0] = 'blight'; V.redraw(); });
  await p.waitForTimeout(400);
  const b3 = await me(() => { const V = window.__VD; return { gold: V.S.players[V.ME].gold, used: V.S.players[V.ME].turn.buysUsed }; });
  await p.click('.tiles.own .tile.t-faith'); await p.waitForTimeout(700);
  ok('лист Чёрного Ковена: «Провести обряд «Порча»»', /Провести обряд «Порча»/.test(await sheet()));
  await p.click('.scrim:not(.out) [data-act="rite-go"]'); await p.waitForTimeout(900);
  const t9 = await sheet();
  ok('«Порча»: окно «Кому подбросить «Неурожай»»', /Кому подбросить «Неурожай»/.test(t9), t9.slice(0, 120));
  await pick(new RegExp('.')); await p.waitForTimeout(1500); await myTurn();
  const s3 = await me(() => { const V = window.__VD, S = V.S, a = S.players[V.ME], o = S.players[1 - V.ME]; return { theirs: o.estates.filter(e => DATA.ESTATES[e.id].bad).map(e => e.id).join(), gold: a.gold, used: a.turn.buysUsed, row: S.estateRow.includes('blight') }; });
  ok('«Порча»: Неурожай у соперника, −1🪙, действие не потрачено', s3.theirs === 'blight' && s3.gold === b3.gold - 1 && s3.used === b3.used, JSON.stringify([b3, s3]));
  await closeAll();

  // 4. лист соперника: «Оборона — против бед» с Оберегом у порога
  await me(() => { const V = window.__VD, o = V.S.players[1 - V.ME]; o.darkShield = true; V.redraw(); });
  await p.waitForTimeout(300); await p.click('.pbar.foe [data-act="opp"]'); await p.waitForTimeout(700);
  const t10 = await sheet();
  ok('лист соперника: строка «Оберег у порога»', /Оберег/.test(t10) && /Оберег у порога: до их хода/.test(t10), t10.slice(0, 260));
  await closeAll();
  // 5. мой «Двор»: «Оборона — против бед»
  await me(() => { const V = window.__VD, a = V.S.players[V.ME]; a.darkShield = true; V.redraw(); });
  await p.waitForTimeout(300); await p.click('.myb[data-act="my"]'); await p.waitForTimeout(700);
  const t11 = await sheet();
  ok('мой «Двор»: «Оборона — против бед: Оберег у порога»', /Против бед/.test(t11) && /Оберег у порога: до своего хода/.test(t11), t11.slice(Math.max(0, t11.indexOf('Оборона')), t11.indexOf('Оборона') + 220));
  await closeAll();
  console.log(res.join('\n')); console.log('ошибки', errs.slice(0, 5));
  await b.close();
})();
