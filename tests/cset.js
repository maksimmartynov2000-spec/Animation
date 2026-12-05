// 11.8: «Конструктор карт» на экране — плитка на главном, набор, правка карты двора, новая карта, «Играть с этим набором»,
// строка «Набор карт» в «Новая партия», партия с набором (колоды, сохранение после перезагрузки), текст набора туда и обратно,
// вёрстка страниц без вылезания по ширине. iPhone 15 и iPad mini. node cset.js [file]
const { chromium } = require('playwright');
const SP = require('path').join(__dirname, '..', '.work') + '/';
const FILE = process.argv[2] || (SP + 'test-embed.html');
(async () => {
  const b = await chromium.launch();
  const res = []; const ok = (name, cond, info) => { res.push(`${cond ? 'OK ' : 'FAIL'} ${name}${info ? ' — ' + info : ''}`); if (process.env.CS_LOG) console.log(res[res.length - 1]); };
  const errs = [];
  for (const [nm, w, h] of [['i15', 393, 852], ['mini', 744, 1133]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    const p = await ctx.newPage(); p.setDefaultTimeout(8000);
    p.on('pageerror', e => errs.push(nm + ': ' + e.message));
    p.on('requestfailed', r => errs.push(nm + ': нет файла ' + r.url().slice(-60)));
    // 11.9: настройки кладём после первой загрузки и перезагружаем страницу (контекст новый — хранилище и так пустое).
    // Раньше их клал скрипт до загрузки страницы (addInitScript), который читал хранилище, — а в Chromium у страницы из файла
    // с таким скриптом после перезагрузки хранилище иногда пустое: сохранение партии пропадало, «Продолжить» не было.
    // Замер: 5 прогонов из 10 с такой ошибкой; без такого скрипта — 0 из 30 перезагрузок, по http — 0 из 10. Игра ни при чём
    await p.goto('file://' + FILE); await p.waitForSelector('#splash', { state: 'detached', timeout: 8000 }).catch(() => {});
    await p.evaluate(() => localStorage.setItem('velikie-doma-prefs-v1', JSON.stringify({ v2: 1, v3: 1, v10: 1, house: 'deer', opps: 1, speed: 'turbo', mods: ['lords', 'faith'], tut: 0, coins: false, sound: false, music: false })));
    await p.reload(); await p.waitForSelector('#splash', { state: 'detached', timeout: 8000 }).catch(() => {});
    const top = () => p.locator('.page:not(.out)').last();
    const wide = () => p.evaluate(() => { const pg = [...document.querySelectorAll('.page:not(.out)')].pop(); if (!pg) return 'нет страницы'; const W = document.documentElement.clientWidth; const bad = [...pg.querySelectorAll('*')].filter(x => { const r = x.getBoundingClientRect(); return r.width && (r.right > W + 0.5 || r.left < -0.5) && !x.closest('select'); }); return bad.slice(0, 3).map(x => x.className || x.tagName).join(', '); });
    ok(`${nm}: плитка «Конструктор» на главном`, await p.locator('[data-act="cset"]').isVisible());
    await p.click('[data-act="cset"]'); await p.waitForTimeout(350);
    ok(`${nm}: наборов нет — подсказка`, /Наборов пока нет/.test(await top().innerText()));
    await p.click('[data-cs="new"]'); await p.waitForTimeout(400);
    const rows = await p.locator('.page:not(.out) .cs-row').count();
    ok(`${nm}: набор открылся, карты двора списком`, rows > 40, rows + ' карт');
    ok(`${nm}: страница набора не шире экрана`, !(await wide()), await wide());
    // правка карты игры: цена Пряностей
    await p.fill('.page:not(.out) .cs-q', 'Пряност'); await p.waitForTimeout(200);
    await p.locator('.page:not(.out) .cs-row').first().click(); await p.waitForTimeout(400);
    const id = await p.evaluate(() => [...document.querySelectorAll('.page:not(.out)')].pop().querySelector('.pcw') ? Object.keys(DATA.COURT).find(k => DATA.COURT[k].name === document.querySelector('.page:not(.out):last-of-type .nav h1').textContent) : null);
    const c0 = await p.evaluate((i) => DATA.COURT[i].cost, id);
    await p.locator('.page:not(.out) [data-cs="num-f"][data-f="cost"][data-d="1"]').last().click(); await p.waitForTimeout(250);
    const prev = await p.evaluate(() => [...document.querySelectorAll('.page:not(.out)')].pop().querySelector('.cs-prev .pcw') ? [...document.querySelectorAll('.page:not(.out)')].pop().querySelector('.cs-prev').innerText : '');
    ok(`${nm}: «+» у цены — карта дороже, вид карты обновился`, await p.evaluate((i) => DATA.COURT[i].cost, id) === c0 + 1 && prev.includes(String(c0 + 1)), `${id}: ${c0} → ${await p.evaluate((i) => DATA.COURT[i].cost, id)}`);
    ok(`${nm}: редактор карты не шире экрана`, !(await wide()), await wide());
    await top().locator('.nav-back').click(); await p.waitForTimeout(400);
    // новая карта двора
    await p.fill('.page:not(.out) .cs-q', ''); await p.waitForTimeout(100);
    await p.click('.page:not(.out) [data-cs="add"]'); await p.waitForTimeout(400);
    await p.fill('.page:not(.out) [data-cs-name]', 'Тестовый гонец'); await p.locator('.page:not(.out) [data-cs-name]').last().press('Tab'); await p.waitForTimeout(250);
    const nid = await p.evaluate(() => Object.keys(DATA.COURT).find(k => DATA.COURT[k].name === 'Тестовый гонец'));
    ok(`${nm}: новая карта двора с названием`, !!nid && /^xc/.test(nid), nid);
    await top().locator('.nav-back').click(); await p.waitForTimeout(400);
    ok(`${nm}: в наборе — 2 карты, отметки «изменена» и «новая»`, await p.locator('.page:not(.out) .cs-b').count() === 2 && /изменено 1 · новых 1/.test(await top().innerText()));
    // текст набора
    await p.click('.page:not(.out) [data-cs="send"]'); await p.waitForTimeout(350);
    const txt = await p.evaluate(() => document.querySelector('.scrim:not(.out) .cs-ta').value);
    ok(`${nm}: «Отправить Claude» — текст: что изменилось и данные`, /Что изменилось/.test(txt) && txt.includes('Тестовый гонец') && /"v":1/.test(txt));
    await p.evaluate(() => document.querySelector('.scrim:not(.out) [data-close]').click()); await p.waitForTimeout(300);
    await p.click('.page:not(.out) [data-cs="use"]'); await p.waitForTimeout(200);
    ok(`${nm}: «Играть с этим набором» включён`, await p.locator('.page:not(.out) [data-cs="use"].on').count() === 1);
    await top().locator('.nav-back').click(); await p.waitForTimeout(400);
    // загрузка из текста
    await p.click('.page:not(.out) [data-cs="import"]'); await p.waitForTimeout(300);
    await p.fill('.scrim:not(.out) .cs-ta', txt); await p.click('.scrim:not(.out) [data-ok]'); await p.waitForTimeout(400);
    ok(`${nm}: «Загрузить из текста» — второй набор`, await p.locator('.page:not(.out) .cs-li').count() === 2);
    await top().locator('.nav-back').click(); await p.waitForTimeout(400);
    ok(`${nm}: вышли из конструктора — карты как в игре`, await p.evaluate((a) => DATA.COURT[a[0]].cost === a[1] && !DATA.COURT[a[2]], [id, c0, nid]));
    // новая партия с набором
    await p.click('[data-act="setup"]'); await p.waitForTimeout(400);
    const pick = await p.locator('.cs-pick').innerText().catch(() => '');
    ok(`${nm}: «Новая партия» — строка «Набор карт» с выбранным набором`, /Набор карт: Набор 1/.test(pick), pick.replace(/\s+/g, ' '));
    await p.click('[data-act="start"]');
    for (let i = 0; i < 300; i++) { if (await p.evaluate(() => window.__VD.S && window.__VD.isMyTurn() && !window.__VD.busy && !document.body.classList.contains('dealing'))) break; await p.waitForTimeout(100); }
    const g = await p.evaluate((a) => { const S = window.__VD.S; const all = [...S.courtDeck, ...S.courtRow, ...S.players.flatMap(q => [...q.hand, ...q.deck, ...q.discard, ...(q.inPlay || [])])]; return { cset: !!S.cset, n: all.filter(x => x === a[1]).length, cost: DATA.COURT[a[0]].cost }; }, [id, nid]);
    ok(`${nm}: партия с набором — новая карта в колоде, цена изменена`, g.cset && g.n >= 1 && g.cost === c0 + 1, JSON.stringify(g));
    await p.waitForTimeout(600);
    await p.reload(); await p.waitForSelector('#splash', { state: 'detached', timeout: 8000 }).catch(() => {}); await p.waitForTimeout(300);
    ok(`${nm}: после перезагрузки партию можно продолжить`, await p.locator('[data-act="continue"]').count() === 1);
    await p.click('[data-act="continue"]'); await p.waitForTimeout(800);
    ok(`${nm}: продолжили — карты набора на месте`, await p.evaluate((a) => !!window.__VD.S && !!window.__VD.S.cset && !!DATA.COURT[a[1]] && DATA.COURT[a[0]].cost === a[2], [id, nid, c0 + 1]));
    await ctx.close();
  }
  ok('ошибок на странице нет', !errs.length, errs.slice(0, 4).join(' | '));
  await b.close();
  console.log(res.join('\n'));
  const f = res.filter(r => r.startsWith('FAIL')).length;
  console.log(`\nИТОГ: ${res.length - f} прошли, ${f} не прошли`);
})().catch(e => { console.log('CRASH', e.stack); });
