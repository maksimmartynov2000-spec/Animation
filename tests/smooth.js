// v10.29: тест плавности на «Проверке устройства» и замер кадров в партии.
// Без партии — вместо кнопки подсказка. В партии: бросок (кадры кубиков попадают в замер «в партиях») → Меню → Настройки →
// Проверка устройства → «Тест плавности»: в отчёте все сцены во всех трёх вариантах и итог; партия не изменилась,
// подсветки и стол вернулись как были, боты снова ходят, страница проверки снова видна.
// node smooth.js [file]
const { chromium } = require('playwright');
const SP = require('path').join(__dirname, '..', '.work') + '/';
const FILE = process.argv[2] || (SP + 'test-embed.html');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); p.setDefaultTimeout(5000);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const res = []; const ok = (name, cond, info) => res.push(`${cond ? 'OK ' : 'FAIL'} ${name}${info ? ' — ' + info : ''}`);
  await p.addInitScript(() => { try { localStorage.setItem('velikie-doma-prefs-v1', JSON.stringify({ v2: 1, v3: 1, v10: 1, v25: 1, house: 'deer', opps: 1, seats: [{ type: 'bot', house: 'lion' }], speed: 'normal', mods: ['lords', 'great', 'faith', 'plots', 'seats', 'sieges', 'spy', 'bad', 'holds'], tut: 0, coins: false, sound: false, music: false })); } catch (e) {} });
  await p.goto('file://' + FILE); await p.waitForSelector('#splash', { state: 'detached', timeout: 8000 }).catch(() => {});

  // 1. без партии: кнопки нет, есть подсказка
  await p.click('[data-act="settings"]'); await p.waitForTimeout(500);
  await p.click('.page.settings [data-set="check"]'); await p.waitForTimeout(600);
  const s0 = await p.evaluate(() => { const pg = document.querySelector('.page.check:not(.out)'); return { btn: !!(pg && pg.querySelector('[data-chk="perf"]')), note: pg ? pg.innerText.replace(/\s+/g, ' ') : '', rep: (document.querySelector('#chk-txt') || {}).value || '' }; });
  ok('без партии кнопки теста нет, есть подсказка', !s0.btn && /Тест плавности — во время партии/.test(s0.note), s0.note.slice(0, 160));
  ok('без партии в отчёте строка о замере в партиях', /Плавность в партиях: замеров ещё нет/.test(s0.rep));
  await p.evaluate(() => { for (const s of document.querySelectorAll('.page')) if (s.close) s.close(); }); await p.waitForTimeout(400);

  // 2. партия с ботом, мой ход, бросок
  await p.click('[data-act="setup"]'); await p.waitForTimeout(300); await p.click('[data-act="start"]');
  const myTurn = async (n = 400) => { for (let i = 0; i < n; i++) { if (await p.evaluate(() => window.__VD.isMyTurn() && !window.__VD.busy && !document.body.classList.contains('dealing'))) return true; await p.waitForTimeout(100); } return false; };
  ok('мой ход', await myTurn());
  await p.waitForTimeout(600);
  await p.evaluate(() => { const r = [...document.querySelectorAll('.abar [data-act="roll"]')].pop(); if (r) r.click(); });
  // после броска: монеты, сдвиг, шаг — пока не появится «Завершить ход»
  for (let i = 0; i < 80; i++) { if (await p.evaluate(() => { const V = window.__VD; return V.S.players[V.ME].turn.rolled && !V.busy && !!document.querySelector('.abar [data-act="end"]') && !document.querySelector('.dstage'); })) break; await p.evaluate(() => { for (const a of ['coin-all', 'adj-ok', 'step-ok', 'next']) { const x = document.querySelector(`.abar [data-act="${a}"]`); if (x && !x.disabled) { x.click(); break; } } }); await p.waitForTimeout(250); }
  await p.waitForTimeout(1200);
  const log = await p.evaluate(() => JSON.parse(JSON.stringify(window.__VD.perf.log)));
  ok('в партии замерены кадры кубиков и раздачи', log.k.dice && log.k.dice[0] > 20 && log.k.flip && log.k.flip[0] > 20, JSON.stringify(log.k));

  // 3. Меню → Настройки → Проверка устройства
  const snap = () => p.evaluate(() => {
    const V = window.__VD, b = document.querySelector('.board');
    const hl = [...b.querySelectorAll('.glow, .go, .take, .give, .active, .coin-take, .coin-give, .rf-out')].map(e => (e.dataset.id || e.dataset.act || e.tagName) + ':' + [...e.classList].filter(c => ['glow', 'go', 'take', 'give', 'active', 'coin-take', 'coin-give', 'rf-out'].includes(c)).join('.')).sort().join(' ');
    return { S: JSON.stringify(V.S), hl, tiles: b.querySelectorAll('.tile').length, hand: b.querySelectorAll('.handz .hcard').length };
  });
  const before = await snap();
  await p.click('.pbar.foe [data-act="menu"]'); await p.waitForTimeout(400);
  await p.click('.scrim:not(.out) [data-m="settings"]'); await p.waitForTimeout(500);
  await p.click('.page.settings [data-set="check"]'); await p.waitForTimeout(1500);
  ok('кнопка «Тест плавности» на странице проверки', !!(await p.$('.page.check:not(.out) [data-chk="perf"]')));

  // 4. тест идёт: страницы спрятаны, завеса с подписью, подсветки на столе, боты на паузе
  const t0 = Date.now();
  await p.click('.page.check [data-chk="perf"]');
  await p.waitForTimeout(2500);
  const run = await p.evaluate(() => ({ on: document.body.classList.contains('perf-run'), test: window.__VD.perf.test, paused: window.__VD.perf.paused, veil: (document.querySelector('.perf-veil') || {}).textContent || '',
    pages: getComputedStyle(document.getElementById('page-root')).visibility, glow: document.querySelectorAll('.board .glow').length, go: !!document.querySelector('.board .pile.deck.go') }));
  ok('во время теста: страницы спрятаны, завеса с подписью', run.on && run.test && run.pages === 'hidden' && /Проверка плавности/.test(run.veil), JSON.stringify(run));
  ok('во время теста: боты на паузе, на столе подсветки', run.paused && run.glow >= 2 && run.go, JSON.stringify(run));
  // нажатие во время теста не доходит до стола
  await p.mouse.click(196, 700); await p.waitForTimeout(200);
  const tapped = await p.evaluate(() => !!document.querySelector('.scrim:not(.out)'));
  ok('нажатие во время теста ловит завеса', !tapped);
  for (let i = 0; i < 120; i++) { if (await p.evaluate(() => !window.__VD.perf.test)) break; await p.waitForTimeout(500); }
  const took = Date.now() - t0;
  ok('тест занял меньше 45 с', took < 45000, `${Math.round(took / 100) / 10} с`);
  await p.waitForTimeout(600);

  // 5. отчёт: все сцены во всех вариантах, итог
  const after = await p.evaluate(() => {
    const pg = document.querySelector('.page.check:not(.out)');
    return { rep: (document.querySelector('#chk-txt') || {}).value || '', vis: pg ? getComputedStyle(pg).visibility : 'нет страницы', chips: pg ? [...pg.querySelectorAll('.chk')].map(x => x.textContent.trim()).join(' | ') : '',
      btn: pg ? ((pg.querySelector('[data-chk="perf"]') || {}).textContent || '') : '' };
  });
  const lines = after.rep.split('\n');
  const head = lines.find(l => /^Тест плавности \d\d:\d\d: без анимаций \d+ кадр\S* в секунду, кадр [\d,]+ мс$/.test(l));
  ok('строка теста: частота без анимаций', !!head, head || after.rep.slice(0, 300));
  const cell = '\\d+ · [\\d,]+% · \\d+ мс';
  for (const name of ['стол с подсветками', 'полёт карт', 'монеты', 'переворот карт', 'бросок кубиков']) {
    const l = lines.find(x => x.startsWith(`  ${name}: `));
    ok(`сцена «${name}»: три варианта`, !!l && new RegExp(`^  ${name}: ${cell} \\| ${cell} \\| ${cell}$`).test(l), l || 'нет строки');
    const fps = l ? [...l.matchAll(/(\d+) · /g)].map(m => +m[1]) : [];
    ok(`сцена «${name}»: кадры считались`, fps.length === 3 && fps.every(f => f >= 20), fps.join(', '));
  }
  ok('итог теста', lines.some(l => /^  Итог: /.test(l)), lines.filter(l => /Итог|рывки/.test(l)).join(' / '));
  ok('замер в партиях — в отчёте', /Плавность в партиях \(версия [\d.]+, с /.test(after.rep) && /\n  кубики: \d+ кадр/.test(after.rep));
  ok('страница проверки снова видна, итог — значком', after.vis === 'visible' && /Плавно|Есть рывки/.test(after.chips), after.chips);
  ok('кнопка — «Проверить плавность ещё раз»', /Проверить плавность ещё раз/.test(after.btn), after.btn);

  // 6. партия и стол — как были
  await p.evaluate(() => { for (const s of document.querySelectorAll('.page')) if (s.close) s.close(); }); await p.waitForTimeout(700);
  const back = await snap();
  ok('партия не изменилась', back.S === before.S, back.S === before.S ? '' : 'состояние другое');
  ok('подсветки на столе — как были', back.hl === before.hl, `${before.hl} → ${back.hl}`);
  ok('стол на месте: плитки и рука', back.tiles === before.tiles && back.hand === before.hand, `${before.tiles}/${before.hand} → ${back.tiles}/${back.hand}`);
  const left = await p.evaluate(() => ({ veil: document.querySelectorAll('.perf-veil').length, flips: document.querySelectorAll('.perf-flips').length, stage: document.querySelectorAll('.dstage').length, fly: document.querySelectorAll('.flyc').length,
    cls: ['perf-run', 'perf-flat'].filter(c => document.body.classList.contains(c)).join(','), paused: window.__VD.perf.paused, sound: window.__VD.perf.sound, pages: getComputedStyle(document.getElementById('page-root')).visibility }));
  ok('после теста ничего лишнего не осталось', !left.veil && !left.flips && !left.stage && !left.fly && !left.cls && left.pages === 'visible', JSON.stringify(left));
  ok('пауза ботов и звук — как были', left.paused === false && left.sound === false, JSON.stringify(left));

  // 7. партия идёт дальше: завершаю ход, бот ходит, снова мой ход
  const log0 = await p.evaluate(() => window.__VD.S.log.length);
  let ended = false, how = [];
  for (let i = 0; i < 40 && !ended; i++) {
    const st = await p.evaluate(() => { const V = window.__VD; if (!V.isMyTurn()) return 'done'; for (const a of ['coin-all', 'adj-ok', 'step-ok', 'next', 'end']) { const x = document.querySelector(`.abar [data-act="${a}"]`); if (x && !x.disabled) { x.click(); return a; } } return 'wait'; });
    how.push(st); ended = st === 'done'; if (!ended) await p.waitForTimeout(400);
  }
  ok('после теста ход завершается', ended, how.join(','));
  // очередь вернулась ко мне (в начале хода может ждать окно — шпион или осада соперника, поэтому смотрим на очередь, а не на кнопки).
  // 11.9: соперник может напасть и в свой ход (шпион, выкуп при осаде) — окно защиты ждёт ответа: отвечаем последним вариантом
  // («Пусть бросают кубики», «Отдать …» — без платы), иначе его ход не закончится
  let back2 = false;
  for (let i = 0; i < 600 && ended && !back2; i++) {
    back2 = await p.evaluate(() => window.__VD.S.cur === window.__VD.ME);
    if (!back2) { await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); const o = s ? [...s.querySelectorAll('.optlist [data-v]')] : []; if (o.length) o[o.length - 1].click(); }); await p.waitForTimeout(150); }
  }
  ok('после теста партия идёт: соперник походил, очередь снова моя', back2 && (await p.evaluate(() => window.__VD.S.log.length)) > log0 + 2, `записей в журнале ${log0} → ${await p.evaluate(() => window.__VD.S.log.length)}`);
  ok('ошибок страницы нет', !errs.length, errs.slice(0, 3).join(' | '));
  console.log(res.join('\n'));
  console.log(res.some(r => r.startsWith('FAIL')) ? 'ЕСТЬ ОШИБКИ' : 'ВСЁ ПРОШЛО');
  await b.close();
})();
