// 13: прогресс в облаке — два устройства на подставном сервере (cloud-mock.js, взят из Sandbox). Настоящий сервер не трогает, коды вымышленные.
// node tests/cloud.js [only=2,5] [-v]     SHOTS=папка — снимки
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'), zlib = require('zlib');
const { mock } = require('./cloud-mock.js');
let URL0 = ''; const A = 'TEST-2222', B = 'TEST-3333', OFF = 'TEST-4444';
const SAVE = 'velikie-doma-save-v1', PREF = 'velikie-doma-prefs-v1', CS = 'pretendenty-csets-v1';
let fails = 0, oks = 0; const V = process.argv.includes('-v'), ONLY = (process.argv.find(a => a.startsWith('only=')) || '').slice(5).split(',').filter(Boolean);
const ok = (c, t, x) => { if (c) { oks++; if (V) console.log('OK   ' + t); } else { fails++; console.log('FAIL ' + t + (x !== undefined ? ' — ' + JSON.stringify(x).slice(0, 300) : '')); } };
const DEV = { i15: [393, 852], land: [852, 393], mini: [744, 1133], mac: [1512, 900] };
(async () => {
  // страница — по http, как на сайте: у файла память браузера между перезапусками ненадёжна
  const page = fs.readFileSync(path.join(__dirname, '..', 'index.html')), web = require('http').createServer((q, r) => { const main = /^\/(\?|$)/.test(q.url); r.writeHead(main ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' }); r.end(main ? page : ''); });
  await new Promise(r => web.listen(0, '127.0.0.1', r)); URL0 = `http://127.0.0.1:${web.address().port}/`;
  const br = await chromium.launch(), srv = (o) => mock(Object.assign({ codes: [A, B], off: [OFF], apps: ['prt'] }, o));
  const dev = async (S, o = {}) => {
    const [w, h] = DEV[o.dev || 'i15'], ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: true, reducedMotion: 'reduce', locale: 'ru-RU', deviceScaleFactor: o.dpr || 1 }); await S.route(ctx);
    await ctx.addInitScript(([pref, P, seed]) => { if (!localStorage.getItem('t-seed')) { localStorage.setItem('t-seed', '1'); localStorage.setItem(pref, JSON.stringify(P)); for (const k in seed) localStorage.setItem(k, seed[k]); }
      let hid = false; Object.defineProperty(document, 'hidden', { get: () => hid }); Object.defineProperty(document, 'visibilityState', { get: () => (hid ? 'hidden' : 'visible') });
      window.__hide = (v) => { hid = v; document.dispatchEvent(new Event('visibilitychange')); }; let add = +sessionStorage.getItem('skip') || 0; const n = Date.now; Date.now = () => n() + add; window.__skip = (ms) => { add += ms; sessionStorage.setItem('skip', add); };
    }, [PREF, { v2: 1, v3: 1, v10: 1, v25: 1, house: o.house || 'deer', opps: 1, seats: [{ type: 'bot', house: 'serpent' }], speed: 'turbo', mods: ['lords'], coins: false, rowTap: false, sound: false, music: false }, o.seed || {}]);
    const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); await p.goto(URL0); await p.waitForTimeout(250); return p;
  };
  const close = async (...ps) => { for (const p of ps) { ok(!p.errs.length, 'без ошибок страницы', p.errs); await p.context().close(); } };
  const nap = (p, ms) => p.waitForTimeout(ms);
  const login = (p, c, sure) => p.evaluate(([c, s]) => __VD.cloud.login(c, s), [c, sure]);
  const sync = (p) => p.evaluate(async () => { window.__skip(61000); await __VD.cloud.sync({ read: 1 }); await __VD.cloud.sync({}); });
  const myTurn = async (p) => { for (let k = 0; k < 300; k++) { if (await p.evaluate(() => { const e = [...document.querySelectorAll('[data-act="coin-all"],[data-act="step-ok"],[data-act="next"],[data-act="adj-ok"],.scrim:not(.out) [data-v],.scrim:not(.out) .sheet .opt:not([data-m])')].find(x => x.offsetParent); if (e) { e.click(); return false; } return __VD.isMyTurn() || (__VD.S && __VD.S.winner !== null); })) return; await nap(p, 60); } throw new Error('ход не настал'); };
  const start = async (p) => { await p.click('[data-act="setup"]'); await nap(p, 100); await p.click('[data-act="start"]'); await myTurn(p); };
  const turn = async (p) => { const r = await p.evaluate(() => __VD.S.round); for (let k = 0; k < 400; k++) { if (await p.evaluate((r) => { const S = __VD.S; if (!S || S.round > r && __VD.isMyTurn()) return true; const e = [...document.querySelectorAll('[data-act="coin-all"],[data-act="step-ok"],[data-act="next"],[data-act="adj-ok"],.scrim:not(.out) [data-v],.scrim:not(.out) .sheet .opt:not([data-m]),.abar [data-act="roll"],.abar [data-act="end"]')].find(x => x.offsetParent); if (e) e.click(); return false; }, r)) return; await nap(p, 60); } throw new Error('ход не закончился'); };
  const home = async (p) => { await p.click('[data-act="menu"]'); await nap(p, 80); await p.click('[data-m="quit"]'); await nap(p, 250); };
  const save = (p) => p.evaluate((k) => { const g = JSON.parse(localStorage.getItem(k) || 'null'); if (!g) return null; const S = JSON.parse(g.S); return { id: S.gid, r: S.round, t: g.t, me: g.ME, names: S.players.map(q => q.name) }; }, SAVE);
  const cont = async (p) => { await p.click('[data-act="continue"]'); await myTurn(p); };
  const rec = (S, c) => { const d = S.db[(c || A) + '/prt']; return d ? JSON.parse(zlib.inflateSync(Buffer.from(d.data, 'base64url')).toString()) : null; };
  // конец партии: ход доигран кнопками, на «Конец хода» назначен победитель — дальше игра сама заканчивает партию
  const win = async (p) => {
    for (let k = 0; k < 400; k++) { if (await p.evaluate((key) => { const S = __VD.S; if (!localStorage.getItem(key)) return true; const e = [...document.querySelectorAll('[data-act="coin-all"],[data-act="step-ok"],[data-act="next"],[data-act="adj-ok"],.scrim:not(.out) [data-v],.scrim:not(.out) .sheet .opt:not([data-m]),.abar [data-act="roll"],.abar [data-act="end"]')].find(x => x.offsetParent); if (e) { const was = __VD.isMyTurn(); e.click(); if (e.dataset.act === 'end' && was && !__VD.isMyTurn()) S.winner = __VD.ME; } return false; }, SAVE)) { await nap(p, 500); return; } await nap(p, 60); }
    await p.screenshot({ path: path.join(__dirname, '../.work/cl-win.png') }); throw new Error('партия не закончилась');
  };
  const addSet = (p, id, name, at) => p.evaluate(([id, name, at]) => { const c = __VD.csets(); c.sets.push({ v: 1, id, name, at, court: { scribe: { cost: 5 } }, estate: {}, ban: {} }); __VD.csSave(); }, [id, name, at || 1000]);
  const sets = (p) => p.evaluate(() => __VD.csets().sets.map(s => s.id + ':' + s.name).sort().join());
  const part = async (name, fn) => { if (ONLY.length && !ONLY.includes(name.split('.')[0])) return; const t = Date.now(); try { await fn(); } catch (e) { ok(false, `${name}: ${String(e.stack || e).split('\n').slice(0, 3).join(' ')}`); } console.log(`     ${name} · ${((Date.now() - t) / 1000).toFixed(0)} с`); };

  const PARTS = [
  ['1. Без кода — как раньше', async () => {
    const S = srv(), p = await dev(S); await start(p); await turn(p); await home(p); await p.evaluate(() => { __hide(true); __hide(false); window.dispatchEvent(new Event('online')); }); await nap(p, 400);
    ok(!S.log.length, 'без кода в сеть ничего не уходит'); ok(await p.evaluate(() => !Object.keys(localStorage).some(k => /cloud/.test(k))), 'без кода на устройстве ничего лишнего');
    await p.reload(); await nap(p, 300); ok(await p.isVisible('[data-act="continue"]'), 'партия продолжается'); await close(p);
  }],
  ['2. Продолжили на другом устройстве, доиграли — не воскресла', async () => {
    const S = srv(), p = await dev(S), q = await dev(S, { dev: 'mini' });
    ok(await login(p, 'test 2222') === '', 'код без тире и строчными подходит'); await login(q, A); await start(p); await turn(p); const a = await save(p); await p.evaluate(() => __hide(true)); await nap(p, 300);
    ok(rec(S).g && rec(S).g.t === a.t, 'свернули игру — партия ушла сразу');
    await q.evaluate(() => { __skip(10000); __hide(true); __hide(false); }); await nap(q, 500); let b = await save(q); ok(b && b.id === a.id && b.r === a.r && b.t === a.t, 'вернулись на другом устройстве — та же партия', [a, b]);
    await cont(q); ok((await save(q)).t === a.t, 'просто открыли — время хода прежнее'); ok(/\(вы\)/.test((await q.evaluate(() => __VD.S.players[__VD.ME].name))), 'имена подставлены на месте');
    await turn(q); b = await save(q); ok(b.t > a.t && b.r > a.r, 'ход — время новое'); await home(q); await sync(q);
    await p.evaluate(() => __hide(false)); await sync(p); ok((await save(p)).t === a.t && await p.evaluate(() => !!__VD.S), 'партия на столе под руками не меняется'); await p.click('[data-cla="there"]'); await myTurn(p); ok((await save(p)).r === b.r, 'спросили — и взяли более позднюю');
 await win(p); ok(await save(p) === null, 'доиграли: сохранения нет'); await sync(p); let d = rec(S); ok(d.g === null && d.x[a.id] > 0, 'в облаке партии нет, есть отметка', d.x);
    await sync(q); ok(await save(q) === null && !(await q.isVisible('[data-act="continue"]')), 'на другом устройстве не воскресла'); await sync(q); await sync(p); ok(rec(S).g === null && await save(p) === null, 'и в облако не вернулась');
    await close(p, q);
  }],
  ['3. Начали новую — прежняя не возвращается; отставшие часы', async () => {
    const S = srv(), p = await dev(S), q = await dev(S); await login(p, A); await login(q, A); await start(p); await home(p); await sync(p); await sync(q); const a = await save(p); ok((await save(q)).id === a.id, 'партия на обоих');
    await q.evaluate(() => __skip(-3600000)); await start(q); await turn(q); await home(q); const b = await save(q); ok(b.id !== a.id && b.t > a.t, 'часы отстали на час, но новая партия всё равно позже', [a.t, b.t]); await sync(q); await sync(p);
    ok((await save(p)).id === b.id, 'новая пришла на первое'); await win0(p, q, S, b, a); await close(p, q);
    async function win0(p, q, S, b, a) { await cont(p); await win(p); await sync(p); await sync(q); ok(await save(p) === null && await save(q) === null && rec(S).g === null && rec(S).x[a.id] && rec(S).x[b.id], 'после конца новой прежняя не вернулась'); }
  }],
  ['4. Первый вход: партия и здесь, и в облаке', async () => {
    for (const there of [true, false]) {
      const S = srv(), p = await dev(S), q = await dev(S, { house: 'owl' }); await login(p, A); await start(p); await home(p); await sync(p); await start(q); await home(q); const a = await save(p), b = await save(q);
      await q.click('[data-act="cloud"]'); await nap(q, 100); await q.fill('.cl-in', A); ok(/добавится/.test(await q.textContent('.cl-msg')), 'сказано, что прогресс добавится'); await q.click('.cl-f button'); await q.waitForSelector('[data-cla]'); await nap(q, 100);
      ok((await save(q)).id === b.id && rec(S).g.s.gid === a.id, 'пока не выбрали — обе целы'); if (process.env.SHOTS && there) await q.screenshot({ path: process.env.SHOTS + '/ask.png' });
      await q.evaluate(() => document.querySelector('.scrim [data-close]').click()); await nap(q, 300); ok(/выберите/.test(await q.textContent('.cl-row')), 'закрыли вопрос — строка напоминает'); await q.click('[data-act="continue"]'); await q.waitForSelector('[data-cla]'); await q.reload(); await q.waitForSelector('[data-cla]'); ok((await save(q)).id === b.id && rec(S).g.s.gid === a.id, 'перезапуск — обе целы, вопрос снова'); await q.click(`[data-cla="${there ? 'there' : 'here'}"]`); await nap(q, 300); await sync(q); await sync(p); const w = there ? a : b;
      ok((await save(q)).id === w.id && (await save(p)).id === w.id && rec(S).g.s.gid === w.id, `выбрали ${there ? 'из облака' : 'здешнюю'} — она на обоих`); await close(p, q);
    }
  }],
  ['5. Обрыв связи, ответ не дошёл, запись одновременно', async () => {
    const S = srv(), p = await dev(S), q = await dev(S); await login(p, A); await login(q, A); S.fail = 'net'; await start(p); await turn(p); await home(p); await sync(p); const a = await save(p);
    ok(/интернет|связи/i.test(await p.textContent('.cl-row small')), 'нет связи — так и написано', await p.textContent('.cl-row small')); ok(a && await p.isVisible('[data-act="continue"]'), 'партия на устройстве цела');
    S.fail = 'lost'; await sync(p); S.fail = null; const rev = S.db[A + '/prt'].rev; await p.evaluate(() => __VD.cloud.sync({ read: 1 })); await sync(p); ok(rec(S).g.t === a.t && S.db[A + '/prt'].rev === rev, 'ответ не дошёл — повтор ничего не удвоил', [rev, S.db[A + '/prt'].rev]);
    await sync(q); await cont(q); await turn(q); await home(q); await addSet(p, 'sa', 'С первого'); const b = await save(q);
    S.delay = 250; await Promise.all([sync(p), sync(q)]); S.delay = 0; await sync(p); await sync(q); await sync(p); const d = rec(S); ok(d.g.t === b.t && d.c.sa && (await save(p)).t === b.t && await sets(q) === 'sa:С первого', 'одновременная запись — ничего не потеряно', S.log.filter(x => x.out === 'rev').length);
    const n = S.writes().length; await sync(p); await sync(q); await sync(p); ok(S.writes().length === n, 'ничего не поменялось — не пишем по кругу'); ok(await p.evaluate(() => __VD.cloud.state.join()) === 'ok,ok', 'состояние — сохранено'); await close(p, q);
  }],
  ['6. Отключили и вошли снова; чужой и неверный код', async () => {
    const S = srv(), p = await dev(S); ok(await login(p, 'abc') === 'form' && await login(p, 'ZZZZ-9999') === 'code' && await login(p, OFF) === 'off', 'неверные коды объяснены'); await login(p, A); await start(p); await home(p); await sync(p); const a = await save(p);
    await p.click('[data-act="cloud"]'); await nap(p, 100); await p.click('[data-cl="code"]'); ok((await p.textContent('.cl-c')) === A, 'показать код'); await p.click('[data-cl="out"]'); await p.click('[data-cl="yes"]'); await nap(p, 300);
    ok((await save(p)).id === a.id && rec(S).g, 'отключили: партия и здесь, и в облаке'); const n = S.log.length; await cont(p); await win(p); await nap(p, 200); ok(S.log.length === n, 'без кода в сеть не ходим');
    await p.reload(); await nap(p, 300); ok(await login(p, A) === '', 'вошли снова'); await sync(p); ok(await save(p) === null && rec(S).g === null, 'доигранная без кода не воскресла');
    await start(p); await home(p); await sync(p); const t = (await save(p)).t; await p.evaluate(() => __VD.cloud.out()); await cont(p); await turn(p); await home(p); await login(p, A); await sync(p); ok(rec(S).g.t > t && !(await p.evaluate(() => __VD.cloud.ask)), 'та же партия, сыграли без кода — ушла поздняя, без вопросов');
    await p.evaluate(() => __VD.cloud.out()); ok(await login(p, B) === 'other', 'другой код — сначала переспросим');
    const boot = () => p.evaluate(() => { document.getElementById('app').innerHTML = ''; window.dispatchEvent(new ErrorEvent('error', { message: 'проверка' })); return document.getElementById('app').innerText; }); ok(!/облак/.test(await boot()), 'сброс без кода — про облако ни слова'); await p.reload(); await nap(p, 300); await login(p, A, true); await sync(p); ok(/но не в облаке/.test(await boot()), 'сброс с кодом говорит правду');
    const g = rec(S).g; await p.click('#boot-reset'); await nap(p, 900); ok(g && rec(S).g && rec(S).g.t === g.t, 'сброс облако не стёр'); await close(p);
  }],
  ['7. Чего в облаке быть не должно', async () => {
    const S = srv(), p = await dev(S); await login(p, A); await start(p); await home(p); await sync(p); const g0 = rec(S).g.s.gid;
    const raw = await p.evaluate((k) => localStorage.getItem(k), SAVE);
    const put = (f) => p.evaluate(([k, raw, f]) => { const g = JSON.parse(raw), S = JSON.parse(g.S); new Function('S', f)(S); S.gid = 'secret1'; g.S = JSON.stringify(S); g.t = Date.now() + 1000; localStorage.setItem(k, JSON.stringify(g)); }, [SAVE, raw, f]);
    for (const [n, f] of [['сетевая партия', "S.net={code:'КОМНАТА'};S.players[1].nick='Анна';S.players[1].cid='dev1'"], ['имя игрока', "S.players[1].nick='Анна'"], ['обучение', 'S.tut={turns:0,seen:[],q:[]}']]) { await put(f); await p.evaluate(() => __VD.cloud.touch()); await sync(p); ok(rec(S).g && rec(S).g.s.gid === g0, `${n} не ушла`); if (n !== 'обучение') ok((await save(p)).id === 'secret1', `${n}: на устройстве не затёрта`); }
    await p.evaluate(([k, raw]) => localStorage.setItem(k, raw), [SAVE, raw]); await p.evaluate(() => { for (const k of ['pretendenty-pair-v1', 'pretendenty-table-v1', 'velikie-doma-net-v1']) localStorage.setItem(k, JSON.stringify({ code: 'ROOM', name: 'Анна', peer: 'Анна' })); }); await addSet(p, 'sz', 'Мой набор'); await sync(p);
    const t = JSON.stringify(rec(S)); ok(!/Анна|ROOM|КОМНАТА|"nick"|"cid"|"net"|musVol|sfxVol|"speed"/.test(t), 'имён, комнат и настроек в отправленном нет'); ok(rec(S).g.s.players.every(x => !('name' in x)), 'полей с именами нет'); ok(Object.keys(rec(S)).sort().join() === 'c,g,v,x,y', 'в записи только партия, наборы и отметки', Object.keys(rec(S)));
    ok(S.log.every(x => /^[a-z0-9]{8,32}$/.test(x.device)), 'номер устройства случайный'); await close(p);
  }],
  ['13. На столе отставшая партия — вопрос, а не потеря', async () => {
    for (const there of [true, false]) {
      const S = srv(), p = await dev(S), q = await dev(S, { dev: 'mini' }); await login(p, A); await start(p); await home(p); await sync(p); await login(q, A); await cont(q); const a = await save(q);
      await cont(p); for (let k = 0; k < 3; k++) await turn(p); await home(p); await sync(p); const b = await save(p); ok(b.r === a.r + 3, 'на айфоне сыграли три хода');
      await q.evaluate(() => { __skip(10000); __hide(true); __hide(false); }); await q.waitForSelector('[data-cla]'); await nap(q, 100); const txt = await q.textContent('.scrim:not(.out) .sheet');
      ok(txt.includes('круг ' + a.r) && txt.includes('круг ' + b.r), 'в окне оба круга', txt); ok(await q.evaluate(() => { const s = document.querySelector('.scrim:not(.out)'); s.click(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return s.isConnected && !s.classList.contains('out') && !s.querySelector('[data-min],[data-close]'); }), 'без ответа окно не закрыть');
      await sync(q); ok(rec(S).g.t === b.t && (await save(q)).t === a.t, 'до ответа ничего не меняется'); if (process.env.SHOTS && there) await q.screenshot({ path: process.env.SHOTS + '/table.png' });
      await q.click(`[data-cla="${there ? 'there' : 'here'}"]`); await myTurn(q); await sync(q); const r = there ? b.r : a.r; ok(await q.evaluate(() => __VD.S.round) === r && rec(S).g.s.round === r, `выбрали ${there ? 'с другого устройства' : 'здешнюю'} — она на столе и в облаке`);
      await turn(q); await home(q); await sync(q); await sync(p); ok((await save(p)).r === r + 1 && (await save(p)).t === (await save(q)).t && !(await p.$('[data-cla]')) && !(await q.$('[data-cla]')), 'на первом — она же, без второго вопроса'); await close(p, q);
    }
    // один играет вечер, второй лежит на главном экране: сколько бы раз ни сохранялось — без вопросов
    { const S = srv(), p = await dev(S), q = await dev(S); await login(p, A); await start(p); await home(p); await sync(p); await login(q, A); let n = 0; await p.click('[data-act="continue"]'); await myTurn(p);
      for (let k = 0; k < 20; k++) { await p.evaluate(() => __VD.saveSafe()); await sync(p); n = S.writes().length; } await sync(q); ok(n > 15 && (await save(q)).t === (await save(p)).t && !(await q.$('[data-cla]')), 'двадцать записей подряд — второе устройство догнало без вопроса', n); await close(p, q); }
    // ход успели сделать до вопроса
    const S = srv(), p = await dev(S), q = await dev(S); await login(p, A); await start(p); await home(p); await sync(p); await login(q, A); await cont(q); await cont(p); await turn(p); await turn(p); await home(p); await sync(p); const b = await save(p);
    await turn(q); await sync(q); await q.waitForSelector('[data-cla]'); ok(rec(S).g.t === b.t, 'ход сделали раньше вопроса — чужие ходы в облаке целы'); await close(p, q);
  }],
  ['14. На столе, а на другом закончили или начали новую', async () => {
    for (const next of [false, true]) {
      const S = srv(), p = await dev(S), q = await dev(S); await login(p, A); await start(p); await home(p); await sync(p); await login(q, A); await cont(q); const a = await save(q);
      if (next) { await start(p); await turn(p); await home(p); } else { await cont(p); await win(p); } await sync(p); const b = await save(p); if (next) S.fail = 'net'; await turn(q); S.fail = null; await sync(q); await q.waitForSelector('[data-clo]');
      ok(/уже закончена/.test(await q.textContent('.scrim:not(.out) h2')) && !!(await q.$('[data-clo="next"]')) === next, next ? 'начали новую — окно с «Продолжить новую»' : 'доиграли — окно с «В меню»'); if (process.env.SHOTS && next) await q.screenshot({ path: process.env.SHOTS + '/over.png' });
      ok(rec(S).x[a.id] && (!rec(S).g || rec(S).g.s.gid !== a.id), 'законченная в облаке не ожила, хотя здесь ходили позже'); await q.click(`[data-clo="${next ? 'next' : 'menu'}"]`); await nap(q, 400);
      if (next) { await myTurn(q); ok(await q.evaluate(() => __VD.S.gid) === b.id && (await save(q)).r === b.r, 'новая на столе'); } else { ok(await q.isVisible('.home') && await save(q) === null, 'вышли в меню, партии нет'); await sync(q); await sync(p); ok(await save(p) === null && rec(S).g === null, 'и нигде не вернулась'); }
      await close(p, q);
    }
  }],
  ['15. Без связи играли на обоих; на одном устройстве — без вопросов', async () => {
    const S = srv(), p = await dev(S), q = await dev(S); await login(p, A); await start(p); await home(p); await sync(p); await login(q, A); S.fail = 'net'; await cont(p); await turn(p); await turn(p); await home(p); await cont(q); await turn(q); await home(q); S.fail = null;
    const a = await save(p), b = await save(q); await sync(p); await sync(q); await q.waitForSelector('[data-cla]'); ok(rec(S).g.t === a.t && (await save(q)).t === b.t, 'разошлись без связи — вопрос на главном экране, обе целы'); await q.click('[data-cla="here"]'); await nap(q, 400); await sync(q); await sync(p); ok((await save(p)).r === b.r && !(await p.$('[data-cla]')), 'выбрали — на другом та же, без вопроса'); await close(q);
    // одно устройство: потерянные ответы, обрывы, перезапуски, новая партия поверх, выход и вход, сетевая партия на том же месте
    let asked = false; const look = async () => { await nap(p, 400); if (await p.evaluate(() => !!(__VD.cloud.ask || __VD.cloud.over || document.querySelector('[data-cla],[data-clo]')))) asked = true; };
    for (const f of ['lost', 'net', null, 'lost']) { S.fail = f; await cont(p); await turn(p); await sync(p); await look(); S.fail = null; await sync(p); await look(); await home(p); await p.reload(); await look(); }
    S.fail = 'lost'; await start(p); await turn(p); await home(p); await sync(p); S.fail = null; await sync(p); await look(); await p.evaluate(() => __VD.cloud.out()); await cont(p); await turn(p); await home(p); await start(p); await home(p); await login(p, A); await look(); await sync(p); await look();
    await p.evaluate((k) => { const g = JSON.parse(localStorage.getItem(k)), S = JSON.parse(g.S); S.net = { code: 'X' }; S.gid = 'netgame'; g.S = JSON.stringify(S); localStorage.setItem(k, JSON.stringify(g)); }, SAVE); await p.reload(); await look(); await start(p); await turn(p); await sync(p); await look(); await home(p); await sync(p); await look();
    ok(!asked, 'на одном устройстве вопроса не было ни разу'); ok(rec(S).g.t === (await save(p)).t, 'в облаке последняя'); await close(p);
  }],
  ['12. Обучение, сетевая партия и фоновое обновление', async () => {
    const S = srv(), p = await dev(S), q = await dev(S); await login(p, A); await start(p); await home(p); await sync(p); const a = await save(p);
    await login(q, A); await q.click('[data-act="tutorial"]'); await nap(q, 600); for (let k = 0; k < 80 && !(await q.$('[data-act="menu"]')); k++) { await q.evaluate(() => { const e = document.querySelector('[data-act="tut-ok"]'); if (e) e.click(); }); await nap(q, 80); } await q.evaluate(() => document.querySelector('[data-act="menu"]').click()); await nap(q, 80); await q.click('[data-m="quit"]'); await nap(q, 250); await sync(q); ok((await save(q)).id !== a.id, 'начатое обучение облако не затирает'); ok(rec(S).g.s.gid === a.id, 'и в облако оно не ушло');
    await cont(p); await turn(p); await home(p); await sync(p); await sync(q); ok((await save(q)).id === a.id, 'в партию играли позже обучения — пришла партия');
    // обновление сборки — это перезапуск страницы с главного экрана: не отправленное уходит при запуске, вопросов и потерь нет
    S.fail = 'net'; await cont(p); await turn(p); await home(p); const b = await save(p); await nap(p, 300); S.fail = null; await p.goto(URL0 + '?v=next'); await nap(p, 700);
    ok(rec(S).g.t === b.t && (await save(p)).t === b.t && await p.isVisible('[data-act="continue"]'), 'обновились с неотправленным — ушло при запуске'); ok(await p.evaluate(() => __VD.cloud.code) === A, 'код после обновления на месте');
    await q.reload(); await nap(q, 700); ok((await save(q)).t === b.t, 'запустили на другом — партия уже там'); await close(p, q);
  }],
  ['8. Прежние сохранения и другая версия правил', async () => {
    const S0 = srv(), z = await dev(S0); await start(z); await turn(z); await home(z); const raw = JSON.parse(await z.evaluate((k) => localStorage.getItem(k), SAVE)); delete raw.t; await close(z); const old = JSON.stringify(raw), id = JSON.parse(raw.S).gid;
    { const S = srv(), p = await dev(S, { seed: { [SAVE]: old } }); ok(await p.isVisible('[data-act="continue"]'), 'сохранение версии 12 читается'); await login(p, A); await sync(p); ok(rec(S).g.s.gid === id && rec(S).g.t === 0, 'ушло как самое старое'); await cont(p); await turn(p); await home(p); await sync(p); ok(rec(S).g.t > 0, 'ход — и время появилось'); await close(p); }
    { const S = srv(), p = await dev(S); await login(p, A); await start(p); await home(p); await sync(p); const d = rec(S); d.g.s.rv = 12; d.g.t += 1e6; d.zz = { a: 1 }; const pack = (d) => zlib.deflateSync(JSON.stringify(d)).toString('base64url'); S.db[A + '/prt'] = { rev: 50, data: pack(d) }; const a = await save(p);
      await sync(p); ok((await save(p)).id === a.id && (await save(p)).t === a.t, 'партию других правил не взяли'); ok(rec(S).g.s.rv === 12, 'и свою на неё не записали'); await addSet(p, 'sq', 'Х'); await sync(p); ok(rec(S).zz && rec(S).zz.a === 1 && rec(S).g.s.rv === 12 && rec(S).c.sq, 'незнакомое сохранилось');
      const q = await dev(S); await login(q, A); ok(await save(q) === null, 'на новом устройстве её тоже нет'); const rd = () => p.evaluate(() => __VD.cloud.sync({ read: 1 })); S.db[A + '/prt'] = { rev: 60, data: pack({ v: 2 }) }; await rd(); ok(await p.evaluate(() => __VD.cloud.state[0]) === 'new' && S.db[A + '/prt'].rev === 60, 'запись новой версии не трогаем', [await p.evaluate(() => __VD.cloud.state), S.db[A + '/prt'].rev, S.log.slice(-4)]); S.db[A + '/prt'] = { rev: 61, data: 'AAAA' }; await rd(); ok(await p.evaluate(() => __VD.cloud.state[0]) === 'bad' && S.db[A + '/prt'].rev === 61, 'нечитаемую — тоже'); ok(await p.isVisible('[data-act="continue"]'), 'партия на месте'); await close(p, q); }
  }],
  ['9. Наборы карт', async () => {
    const S = srv(), p = await dev(S), q = await dev(S); await addSet(p, 's1', 'Один'); await addSet(q, 's2', 'Два'); await login(p, A); await login(q, A); await sync(p); await sync(q); ok(await sets(p) === 's1:Один,s2:Два' && await sets(q) === 's1:Один,s2:Два', 'наборы двух устройств сложились');
    await p.evaluate(() => { __VD.csets().sets.find(s => s.id === 's2').name = 'Два+'; __VD.csSave(); }); await sync(p); await sync(q); ok(/s2:Два\+/.test(await sets(q)), 'правка дошла');
    await q.evaluate(() => { const c = __VD.csets(); c.sets = c.sets.filter(s => s.id !== 's1'); __VD.csSave(); }); await sync(q); await sync(p); await sync(q); ok(await sets(p) === 's2:Два+' && await sets(q) === 's2:Два+' && rec(S).y.s1, 'удалённый не вернулся', [await sets(p), await sets(q)]);
    ok(await p.evaluate(() => __VD.csets().sets[0].court.scribe.cost) === 5, 'содержимое набора целое');
    await p.click('[data-act="cset"]'); await nap(p, 200); await p.click('[data-cs="open"]'); await nap(p, 200); await q.evaluate(() => { __VD.csets().sets[0].name = 'Три'; __VD.csSave(); }); await sync(q); await sync(p); ok(await sets(p) === 's2:Два+', 'открытый набор под руками не меняется');
    await p.evaluate(() => { for (const x of [...document.querySelectorAll('.page')].reverse()) x.close && x.close(); }); await nap(p, 1200); await sync(p); ok(await sets(p) === 's2:Три', 'закрыли — обновился', await sets(p)); await close(p, q);
  }],
  ['10. Размер, запись частями', async () => {
    const S = srv({ part: 900 }), p = await dev(S); await login(p, A); await start(p); await p.evaluate(() => { const S = __VD.S, L = S.log.slice(); let k = 0; while (S.log.length < 500) S.log.push({ r: 1 + (k >> 4), t: L[k % L.length].t + ' ' + Math.random().toString(36).slice(2, 6), p: 0, k: L[k % L.length].k, n: k++ }); __VD.saveSafe(); });
    await p.evaluate(() => { const c = __VD.csets(), ids = Object.keys(Engine.D.COURT).slice(0, 80); for (let i = 0; i < 40; i++) c.sets.push({ v: 1, id: 'b' + i, name: 'Большой ' + i, at: 1000 + i, court: Object.fromEntries(ids.map(x => [x, { cost: Math.floor(Math.random() * 60), name: Math.random().toString(36).slice(2) }])), estate: {}, ban: {} }); __VD.csSave(); }); await home(p); await sync(p);
    const n = S.db[A + '/prt'].data.length, d = rec(S); ok(n <= 40000 && d.g && d.c.b39 && !d.c.b0, `самая длинная партия и много наборов — ${n} знаков, старые наборы только на устройстве`, Object.keys(d.c).length); ok(await p.evaluate(() => __VD.csets().sets.length) === 40, 'на устройстве все наборы'); const q = await dev(S); await login(q, A); ok((await save(q)).id === d.g.s.gid, `прочитано частями (${Math.ceil(n / 900)})`); await sync(q); const r = S.db[A + '/prt'].rev; await sync(p); await sync(q); ok(S.db[A + '/prt'].rev === r, 'по кругу не переписывают'); await close(p, q);
  }],
  ['11. Вид: окно и строка', async () => {
    for (const k in DEV) { const S = srv(), p = await dev(S, { dev: k, dpr: 2 }); const fit = async (n) => { const r = await p.evaluate(() => { const t = [...document.querySelectorAll('.scrim:not(.out) .sheet')].pop() || document.querySelector('.cl-row'), b = t.getBoundingClientRect(); return { ok: b.left >= 0 && b.right <= innerWidth + 1 && t.scrollWidth <= t.clientWidth + 1, low: [...t.querySelectorAll('button')].filter(x => x.offsetParent && x.getBoundingClientRect().height < 43.5).map(x => x.textContent) }; }); ok(r.ok && !r.low.length, `${k}: ${n} помещается, кнопки не ниже 44`, r); if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${k}-${n}.png` }); };
      await fit('строка'); await p.click('[data-act="cloud"]'); await nap(p, 100); await fit('вход'); await p.fill('.cl-in', 'ZZZZ-9999'); await p.click('.cl-f button'); await nap(p, 200); ok(/нет/.test(await p.textContent('.cl-msg')), `${k}: неверный код объяснён`); await p.fill('.cl-in', A); await p.click('.cl-f button'); await nap(p, 500); await p.click('[data-act="cloud"]'); await nap(p, 100); await fit('готово'); await p.click('[data-cl="code"]'); await fit('код'); await p.click('[data-cl="out"]'); await fit('отключить'); await close(p); }
  }],
  ];
  let i = 0; await Promise.all([0, 1, 2].map(async () => { while (i < PARTS.length) { const [n, f] = PARTS[i++]; await part(n, f); } }));
  await br.close(); console.log(fails ? `НЕ ПРОШЛО: ${fails} (прошло ${oks})` : `всё прошло (${oks} проверок)`); process.exit(fails ? 1 : 0);
})();
