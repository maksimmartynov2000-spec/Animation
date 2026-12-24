// 11.25: надписи в игре не обрезаются. Обходит экраны (главный, каталог, памятка, правила, настройки, настройка партии;
// в партии со всеми модулями — стол, листы «Рынок» и «Знамёна», «Мой двор», соперник, журнал, аномалия, стопки, карты крупно, меню)
// и ищет элементы со своим текстом, который не поместился: по ширине (многоточие или обрезка) или по высоте.
// Заодно: подсказка ряда видна целиком, заголовки разделов «Моего двора» — в одну строку, предел странников в подсказке — как в правилах.
// node tests/trunc.js [i15|mini|land]
const { chromium } = require('playwright');
const SP = require('path').join(__dirname, '..', '.work') + '/';
const tag = process.argv[2] || 'i15', [W, H, SAT, SAB] = { i15: [393, 852, 59, 34], mini: [744, 1133, 24, 20], land: [1133, 744, 24, 20] }[tag];
const PREFS = { v2: 1, v3: 1, v10: 1, v25: 1, house: 'deer', seats: [{ type: 'bot', house: 'owl' }], opps: 1, speed: 'turbo', mods: ['lords', 'great', 'sins', 'sieges', 'spy', 'bad', 'plots', 'court', 'wand', 'anom', 'disc'], tut: 0, coins: false, sound: false, music: false };
(async () => {
  const b = await chromium.launch();
  const res = []; const ok = (n, v, x) => res.push((v ? 'OK  ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
  const errs = []; let cut = [], seen = [];
  const mk = async () => { const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }); const p = await ctx.newPage(); p.setDefaultTimeout(2500); p.on('pageerror', e => errs.push(e.message.split('\n')[0]));
    // одна и та же партия при каждом запуске: случайность страницы — с постоянным зерном
    await p.addInitScript((pr) => { Math.random = (() => { let s = 12345; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; })(); try { localStorage.clear(); localStorage.setItem('velikie-doma-prefs-v1', JSON.stringify(pr)); } catch (e) {} }, PREFS);
    await p.goto('file://' + SP + 'test-embed.html'); await p.addStyleTag({ content: `:root{--sat:${SAT}px!important;--sab:${SAB}px!important}` }); await p.waitForSelector('#splash', { state: 'detached', timeout: 8000 }).catch(() => {}); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400); return p; };
  const scan = (p, where) => p.evaluate((where) => {
    const out = [], seen = new Set();
    for (const e of document.querySelectorAll('body *')) {
      if (e.offsetParent === null || !e.clientWidth) continue; const cs = getComputedStyle(e);
      if (![...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim())) continue; // только элементы со своим текстом
      const r = e.getBoundingClientRect(); if (r.width < 4 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
      const hx = !/visible|auto|scroll/.test(cs.overflowX) && e.scrollWidth > e.clientWidth + 1, hy = !/visible|auto|scroll/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 2;
      if (!hx && !hy) continue;
      const key = e.className + '|' + e.textContent.trim(); if (seen.has(key)) continue; seen.add(key);
      out.push(`${where}: «${e.textContent.trim().replace(/\s+/g, ' ').slice(0, 60)}» (${hx ? `ширина ${e.scrollWidth} > ${e.clientWidth}` : `высота ${e.scrollHeight} > ${e.clientHeight}`})`);
    }
    return out;
  }, where);
  const add = async (p, where) => { await p.waitForTimeout(400); cut = cut.concat(await scan(p, where)); seen.push(where); };
  const clickVis = (p, sel) => p.evaluate((sel) => { const e = [...document.querySelectorAll(sel)].filter(x => x.offsetParent !== null).pop(); if (!e) return false; e.click(); return true; }, sel);
  const scrollDown = (p, sel) => p.evaluate((sel) => { const e = [...document.querySelectorAll(sel)].filter(x => x.offsetParent !== null && x.scrollHeight > x.clientHeight + 20).pop(); if (!e) return false; e.scrollTop = e.scrollHeight; return true; }, sel);
  const closeAll = async (p) => { for (let i = 0; i < 4; i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(200); } };
  const step = async (name, fn) => { try { await fn(); } catch (e) { errs.push(`шаг «${name}»: ${e.message.split('\n')[0]}`); } };
  const PG = '.page, .page *, .sheet, .sheet *';

  // 1. главный экран и его страницы
  let p = await mk();
  await add(p, 'главный экран');
  for (const [act, name] of [['catalog', 'каталог'], ['aid', 'памятка'], ['rules', 'правила'], ['settings', 'настройки']]) {
    await step(name, async () => { if (!(await clickVis(p, `[data-act="${act}"]`))) throw new Error('нет кнопки ' + act); await p.waitForTimeout(800); await p.waitForFunction(() => !document.querySelector('.catbody .lz'), null, { timeout: 15000 }); await add(p, name); if (await scrollDown(p, PG)) await add(p, name + ', низ'); });
    await p.close(); p = await mk();
  }
  await step('настройка партии', async () => { await p.click('[data-act="setup"]'); await p.waitForTimeout(450); await add(p, 'настройка партии'); });
  // 2. партия
  let fact = {};
  await step('партия', async () => {
    await p.click('[data-act="start"]'); await p.waitForTimeout(900);
    for (let k = 0; k < 200; k++) { const s = await p.evaluate(() => ({ my: __VD.isMyTurn(), coins: __VD.coins, step: __VD.step, q: !!document.querySelector('.scrim:not(.out) .sheet') })); if (s.coins) await p.click('[data-act="coin-all"]').catch(() => {}); else if (s.step) await p.click('[data-act="step-ok"]').catch(() => {}); else if (s.my && !s.q) break; await p.waitForTimeout(150); }
    await p.waitForTimeout(700); await add(p, 'стол');
    // подсказки рядов: на iPad ряды рынка и знамён лежат на столе, на телефоне — в листах
    const rows = () => p.evaluate(() => [...document.querySelectorAll('.dlab')].filter(x => x.offsetParent !== null).map(x => { const b = x.querySelector('b'), h = [...x.children].find(c => c.tagName === 'SPAN' && !c.classList.contains('dk')), dk = x.querySelector('.dk'); const rb = b.getBoundingClientRect(), rh = h && h.getBoundingClientRect(), rd = dk && dk.getBoundingClientRect(), rx = x.getBoundingClientRect();
      return { t: b.textContent, hint: h ? h.textContent.replace(/\s+/g, ' ') : '', inRow: !rh || (rh.left >= rx.left - 0.5 && rh.right <= rx.right + 0.5), dkTop: !rd || Math.abs(rd.top - rb.top) < 6, dkRight: !rd || Math.abs(rd.right - rx.right) < 1.5, clash: !!(rh && rd && rh.right > rd.left - 2 && rh.left < rd.right && rh.top < rd.bottom - 2 && rh.bottom > rd.top + 2) }; }));
    let labs = await rows();
    const drawers = await p.evaluate(() => [...new Set([...document.querySelectorAll('[data-act="drawer"]')].filter(e => e.offsetParent !== null).map(x => x.dataset.d))]);
    for (const d of drawers) await step('лист ' + d, async () => { await clickVis(p, `[data-act="drawer"][data-d="${d}"]`); await add(p, 'лист ' + d); labs = labs.concat(await rows());
      if (d === 'regalia') fact.note = await p.evaluate(() => ((document.querySelector('.drawer .dnote') || {}).textContent || '')); // на iPad «Знамёна» — панель без примечания
      if (d === 'market') fact.sin = await p.evaluate(() => { const r = [...document.querySelectorAll('.drawer .drow')].find(x => /^Грехи/.test((x.querySelector('.dlab b') || {}).textContent || '')); const s = r && r.querySelector('.mslot .buyb'); return s ? [...s.children].map(c => c.textContent) : null; });
      if (await scrollDown(p, '.drawer .dbody')) { await add(p, 'лист ' + d + ', низ'); labs = labs.concat(await rows()); } await clickVis(p, '[data-act="drawer-close"]'); await p.waitForTimeout(350); });
    fact.labs = labs;
    if (!fact.sin) fact.sin = await p.evaluate(() => { const r = [...document.querySelectorAll('.drow')].find(x => x.offsetParent !== null && /^Грехи/.test((x.querySelector('.dlab b') || {}).textContent || '')); const s = r && r.querySelector('.mslot .buyb'); return s ? [...s.children].map(c => c.textContent) : null; });
    fact.wandMax = await p.evaluate(() => Engine.D.RULES.wandMax);
    for (const [sel, name] of [['[data-act="my"]', 'мой двор'], ['[data-act="opp"]', 'соперник'], ['[data-act="log"]', 'журнал'], ['[data-act="anom"]', 'аномалия'], ['[data-act="pile"][data-w="discard"]', 'сброс'], ['[data-act="pile"]', 'колода'], ['[data-act="res"]', 'значок'], ['.tile', 'владение на столе'], ['.hcard', 'карта руки']]) {
      await step(name, async () => { if (!(await clickVis(p, sel))) throw new Error('нет ' + sel); await p.waitForTimeout(550); await add(p, name);
        if (name === 'мой двор') fact.heads = await p.evaluate(() => [...document.querySelectorAll('.sheet .sec-h h3')].filter(x => x.offsetParent !== null).map(x => ({ t: x.textContent.trim(), lines: Math.round(x.getBoundingClientRect().height / parseFloat(getComputedStyle(x).lineHeight)) })));
        if (await scrollDown(p, PG)) await add(p, name + ', низ'); await closeAll(p); await p.evaluate(() => { const d = document.querySelector('[data-act="desel"]'); if (d && d.offsetParent !== null) d.click(); }); await p.waitForTimeout(250); });
    }
    await step('меню', async () => { await clickVis(p, '[data-act="menu"]'); await p.waitForTimeout(450); await add(p, 'меню');
      const items = await p.evaluate(() => [...document.querySelectorAll('[data-m]')].filter(e => e.offsetParent !== null).map(x => x.dataset.m)); await closeAll(p);
      for (const m of items.filter(x => x !== 'quit')) await step('меню → ' + m, async () => { await clickVis(p, '[data-act="menu"]'); await p.waitForTimeout(350); await clickVis(p, `[data-m="${m}"]`); await p.waitForTimeout(700); await add(p, 'меню → ' + m); if (await scrollDown(p, PG)) await add(p, 'меню → ' + m + ', низ'); await closeAll(p); });
    });
  });
  cut = [...new Set(cut)];
  ok(`${tag}: экранов ${seen.length} — надписи не обрезаны`, seen.length >= 25 && !cut.length, cut.slice(0, 8).join(' | ') || seen.join(', '));
  const labs = fact.labs || [], hinted = labs.filter(x => x.hint);
  ok('ряды рынка и знамён: подсказка целиком внутри ряда, счётчик «в колоде N» — в первой строке справа и не под подсказкой', hinted.length >= 5 && labs.every(x => x.inRow && x.dkTop && x.dkRight && !x.clash), labs.filter(x => !(x.inRow && x.dkTop && x.dkRight && !x.clash)).map(x => `${x.t}: ${JSON.stringify(x)}`).slice(0, 4).join(' | ') || `рядов с подсказкой ${hinted.length}`);
  ok('грехи на рынке: подпись под картой в две строки — «условие», «на карте»', JSON.stringify(fact.sin) === '["условие","на карте"]', JSON.stringify(fact.sin));
  if (fact.note) ok(`лист «Знамёна»: странников «не больше ${fact.wandMax}» — как в правилах`, new RegExp('не больше ' + fact.wandMax + '\\.').test(fact.note) && !/не больше двух/.test(fact.note), fact.note.slice(0, 160));
  const heads = fact.heads || [];
  ok('«Мой двор»: названия разделов — в одну строку', heads.length >= 5 && heads.every(x => x.lines === 1), heads.filter(x => x.lines !== 1).map(x => `${x.t}: строк ${x.lines}`).join(' | ') || heads.map(x => x.t).join(', '));
  ok('ошибок нет', !errs.length, [...new Set(errs)].join(' | '));
  console.log(res.join('\n'));
  await b.close();
  process.exit(res.some(x => x.startsWith('FAIL')) ? 1 : 0);
})();
