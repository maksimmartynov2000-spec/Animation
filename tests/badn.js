// 11.24: «Беды» по 1, 2 или 3 копии (по умолчанию по 3) — переключатель под модулем «Беды» в «Новой партии».
// Виден только с включёнными «Бедами», выбор запоминается, партия создаётся с нужным числом копий; «Правила» модуля говорят, сколько копий в партии.
// node tests/badn.js [i15|mini]
const { chromium } = require('playwright');
const SP = require('path').join(__dirname, '..', '.work') + '/';
const D = require('../src/data.js');
const VP = { i15: { width: 393, height: 852 }, mini: { width: 744, height: 1133 } }[process.argv[2] || 'i15'] || { width: 393, height: 852 };
const isBad = (id) => !!((D.ESTATES[id] && D.ESTATES[id].t === 'bad') || (D.COURT[id] && D.COURT[id].scheme));
(async () => {
  // страница — по http, не file://: под нагрузкой Chromium после перехода по file:// отдаёт пустой localStorage, и проверка «запоминается» падала
  const html = require('fs').readFileSync(SP + 'test-embed.html');
  const srv = require('http').createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(html); });
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const URL0 = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: VP, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  const p = await ctx.newPage(); p.setDefaultTimeout(5000);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const res = []; const ok = (name, cond, info) => res.push(`${cond ? 'OK ' : 'FAIL'} ${name}${info ? ' — ' + info : ''}`);
  // настройки стираются только при первом открытии — по метке в адресе (?fresh); перезапуск открывает адрес без метки.
  await p.addInitScript(() => { try { if (/fresh/.test(location.search)) { localStorage.clear(); localStorage.setItem('velikie-doma-prefs-v1', JSON.stringify({ v2: 1, v3: 1, v10: 1, v25: 1, house: 'deer', opps: 1, speed: 'turbo', mods: ['lords', 'plots'], tut: 0, coins: true })); } } catch (e) { /* нет хранилища */ } });
  const open = async () => {
    await p.waitForSelector('#splash', { state: 'detached', timeout: 15000 }).catch(() => {}); // под нагрузкой заставка уходит дольше
    await p.click('[data-act="setup"]', { timeout: 15000 }); await p.waitForSelector('details.mods', { timeout: 15000 }); await p.waitForTimeout(300);
    // под нагрузкой экран может перерисоваться и свернуть «Модули» — раскрываем, пока список не виден
    for (let i = 0; i < 6; i++) {
      const vis = await p.evaluate(() => { const d = document.querySelector('details.mods'), m = d && d.querySelector('.modlist'); return !!(d && d.open && m && m.getBoundingClientRect().height > 0); });
      if (vis) break;
      if (!(await p.evaluate(() => (document.querySelector('details.mods') || {}).open))) await p.click('details.mods > summary').catch(() => {});
      await p.waitForTimeout(400);
    }
  };
  const pick = () => p.evaluate(() => [...document.querySelectorAll('.badn button')].map(x => x.textContent + (x.classList.contains('on') ? '*' : '')).join(' '));
  await p.goto(URL0 + '?fresh=1'); await open();
  ok('без «Бед» переключателя нет', !(await p.$('.badn')));
  await p.click('.mod[data-k="bad"]'); await p.waitForTimeout(250);
  ok('включили «Беды» — переключатель «по 1 / по 2 / по 3», по умолчанию «по 3»', (await pick()) === 'по 1 по 2 по 3*', await pick());
  await p.click('.badn button[data-k="2"]'); await p.waitForTimeout(250);
  ok('выбрали «по 2»', (await pick()) === 'по 1 по 2* по 3', await pick());
  const fit = await p.evaluate(() => { const r = document.querySelector('.badn').getBoundingClientRect(), m = document.querySelector('.modlist').getBoundingClientRect(); return r.left >= m.left && r.right <= m.right + 0.5 && [...document.querySelectorAll('.badn button')].every(x => x.scrollWidth <= x.clientWidth + 1) && [...document.querySelectorAll('.badn button')].every(x => x.getBoundingClientRect().height >= 36); });
  ok('переключатель помещается, кнопки не ниже 36 px', fit);
  // запоминается после перезапуска
  await p.waitForTimeout(1500); // дать Chromium записать хранилище
  await p.goto(URL0); await open();
  await p.waitForSelector('.badn button[data-k="3"]', { state: 'visible', timeout: 10000 }).catch(async () => { await p.screenshot({ path: SP + 'badn-reload-fail.png' }); });
  ok('после перезапуска — «по 2»', (await pick()) === 'по 1 по 2* по 3', await pick());
  await p.click('.badn button[data-k="3"]'); await p.waitForTimeout(250);
  // новая партия: каждой беды — по 3
  await p.click('[data-act="start"]'); await p.waitForTimeout(900);
  const g = await p.evaluate(() => { const S = window.__VD.S; return { badN: S.badN, pool: [...S.estateDeck, ...S.estateRow, ...S.courtDeck, ...S.courtRow, ...(S.bedaGone || []), ...(S.destroyed || []), ...(S.bedaQ || []).map(x => x.id)] }; });
  const cnt = {}; for (const id of g.pool.filter(isBad)) cnt[id] = (cnt[id] || 0) + 1;
  ok('партия: badN = 3', g.badN === 3, String(g.badN));
  ok('партия: каждой беды — 3 копии', Object.keys(cnt).length >= 8 && Object.values(cnt).every(n => n === 3), JSON.stringify(cnt));
  // 11.24: беда — все бросают кубик; во всплывающем окне видно, кто что выбросил
  // Окно на скорости «турбо» живёт около 0,1 с — опросом раз в 0,2 с его можно не застать (так тест падал под нагрузкой).
  // Поэтому окно ловит наблюдатель на странице: записывает текст и размеры в тот момент, когда оно появилось.
  // В партии бывают и свои беды (по 3 копии каждой): ловим окно именно подставленной — «Неурожай».
  await p.evaluate(() => { window.__bedaPop = null; const WANT = 'Беда «' + Engine.D.ESTATES.blight.name + '»';
    const take = (el) => { if (!el.isConnected) return; const r = el.getBoundingClientRect(), s = el.querySelector('.cp-s'); if (!r.width) return;
      window.__bedaPop = [el.innerText.replace(/\s+/g, ' '), { ok: r.left >= -0.5 && r.right <= innerWidth + 0.5 && !!el.querySelector('.cp-d') && (!s || s.scrollHeight <= s.clientHeight + 1), info: `${Math.round(r.left)}–${Math.round(r.right)} из ${innerWidth}; текст ${s ? s.scrollHeight + '/' + s.clientHeight : '—'}` }]; };
    new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && n.classList.contains('cpop') && n.textContent.includes(WANT)) { take(n); requestAnimationFrame(() => take(n)); } }).observe(document.body, { childList: true, subtree: true }); });
  await p.evaluate(() => { const S = window.__VD.S; S._bedaDice = [1, 6]; S.bedaQ = [{ id: 'blight', kind: 'estate', by: null }]; Engine._t.resolveBedas(S); });
  // окно может ждать, пока игрок заберёт доход начала хода, — жмём основную кнопку, пока не появится (до 15 с: под нагрузкой сцена броска идёт дольше)
  for (let k = 0; k < 75 && !(await p.evaluate(() => !!window.__bedaPop)); k++) { await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => /Забрать|Дальше/.test(b.innerText) && b.offsetParent); if (x) x.click(); }); await p.waitForTimeout(200); }
  const [pop, popFit] = await p.evaluate(() => window.__bedaPop || ['', null]);
  await p.screenshot({ path: SP + 'badn-dice-' + (process.argv[2] || 'i15') + '.png' });
  const lg = await p.evaluate(() => { const L = window.__VD.S.log.map(x => x.t).filter(t => /🎲 Кого бьёт беда/.test(t)); return L.filter(t => /\(вы\) 1, .* 6 — меньше всех/.test(t)).pop() || L.pop() || ''; }); // строка подставленной беды: «вы 1, соперник 6»
  ok('беда: в журнале — кто что выбросил', /1/.test(lg) && /6/.test(lg) && /меньше всех/.test(lg), lg);
  ok('беда: окно с бросками — «вы ⚀1», у соперника 6, бьёт вас', /вы ⚀1/.test(pop) && /⚅6/.test(pop) && /бьёт вас/.test(pop), pop.slice(0, 140));
  ok('беда: окно помещается на экране, броски — своей строкой, текст беды не обрезан', popFit && popFit.ok, popFit && popFit.info);
  await p.evaluate(() => document.querySelectorAll('.cpop').forEach(x => x.click())); await p.waitForTimeout(600);
  // «Правила» модуля «Беды» в партии
  await p.evaluate(() => { const m = [...document.querySelectorAll('[data-act="menu"]')].find(x => x.offsetParent !== null); if (m) m.click(); }); await p.waitForTimeout(400);
  await p.evaluate(() => { const r = [...document.querySelectorAll('[data-m="rules"]')].find(x => x.offsetParent !== null); if (r) r.click(); }); await p.waitForTimeout(700);
  await p.evaluate(() => { const x = document.querySelector('.page [data-mr="bad"]'); if (x) x.click(); }); await p.waitForTimeout(700);
  const note = await p.evaluate(() => { const pg = [...document.querySelectorAll('.page')].pop(); return pg ? pg.innerText.replace(/\s+/g, ' ') : ''; });
  ok('«Правила» «Бед» в партии: «Каждой беды — по три копии»', /Каждой беды — по три копии/.test(note), note.slice(0, 160));
  ok('«Правила» «Бед»: копий — по одной, по две или по три', /по одной, по две или по три/.test(note));
  ok('«Правила» «Бед»: кого бьёт беда — кубик, у кого меньше', /бросают по кубику/.test(note) && /у кого меньше/.test(note));
  ok('ошибок нет', !errs.length, errs.slice(0, 3).join(' | '));
  console.log(res.join('\n'));
  await b.close();
  process.exit(res.some(x => x.startsWith('FAIL')) ? 1 : 0);
})().catch(e => { console.error(e); console.log('FAIL тест упал: ' + e.message); process.exit(1); });
