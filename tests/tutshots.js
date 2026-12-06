// Снимки игры для «Учебника» (tutorial.html): обучающая партия (она всегда одинаковая — TUT_SEED), экран iPhone 15.
// node tests/tutshots.js  →  tutorial/*.jpg и tutorial/shots.json (версия игры, размеры снимков).
// Запускать при каждом выпуске: npm run tutorial (сборка → страница для тестов → снимки → сборка «Учебника»).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'tutorial'), PAGE = path.join(ROOT, '.work', 'test-embed.html');
const W = 393, H = 852, SAT = 59, SAB = 34, DPR = 2, Q = 74;
const PREFS = { v2: 1, v3: 1, v10: 1, house: 'deer', opps: 1, speed: 'fast', mods: [], coins: true, sound: false, music: false };

(async () => {
  if (!fs.existsSync(PAGE)) { console.error('нет .work/test-embed.html — сначала npm run build и python3 tests/make-page.py'); process.exit(1); }
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(OUT)) if (/\.jpg$/.test(f)) fs.unlinkSync(path.join(OUT, f));
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript((pr) => { try { localStorage.clear(); localStorage.setItem('velikie-doma-prefs-v1', JSON.stringify(pr)); } catch (e) {} }, PREFS);
  await p.goto('file://' + PAGE);
  await p.addStyleTag({ content: `:root{--sat:${SAT}px!important;--sab:${SAB}px!important}` });
  await p.waitForSelector('#splash', { state: 'detached', timeout: 8000 }).catch(() => {});
  await p.evaluate(() => document.fonts.ready);
  const shots = {}, wait = (ms) => p.waitForTimeout(ms);
  const VERSION = /const VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'src', 'ui.js'), 'utf8'))[1];

  // метки ①②③ поверх снимка: { sel, n, at } — at: 'tl' угол, 'c' центр, 'r' справа по центру
  const marks = (list) => p.evaluate((list) => {
    document.querySelectorAll('.tutmk').forEach(e => e.remove());
    for (const m of list) {
      const e = [...document.querySelectorAll(m.sel)].find(x => x.offsetParent !== null || x.tagName === 'HEADER'); if (!e) { console.log('нет метки', m.sel); continue; }
      const r = e.getBoundingClientRect(), d = document.createElement('div');
      d.className = 'tutmk'; d.textContent = m.n;
      const x = m.at === 'c' ? r.left + r.width / 2 - 13 : m.at === 'r' ? r.right - 30 : r.left + (m.dx || 4);
      const y = m.at === 'c' || m.at === 'r' ? r.top + r.height / 2 - 13 : r.top + (m.dy || 4);
      d.style.cssText = `position:fixed;z-index:99999;left:${Math.max(2, x)}px;top:${Math.max(2, y)}px;width:26px;height:26px;border-radius:50%;background:#f3c64e;color:#2a1c08;font:800 15px/26px Inter,system-ui;text-align:center;box-shadow:0 0 0 2px #2a1c08,0 2px 8px rgba(0,0,0,.6);pointer-events:none`;
      document.body.appendChild(d);
    }
  }, list);
  const unmark = () => p.evaluate(() => document.querySelectorAll('.tutmk').forEach(e => e.remove()));
  const shot = async (name, clip) => {
    await wait(600);
    const file = path.join(OUT, name + '.jpg');
    await p.screenshot({ path: file, type: 'jpeg', quality: Q, clip: clip || { x: 0, y: 0, width: W, height: H } });
    const c = clip || { width: W, height: H };
    shots[name] = { w: Math.round(c.width * DPR), h: Math.round(c.height * DPR), kb: Math.round(fs.statSync(file).size / 1024) };
    console.log('снимок', name, shots[name].kb + ' КБ');
  };
  const click = (sel) => p.evaluate((sel) => { const e = [...document.querySelectorAll(sel)].filter(x => x.offsetParent !== null).pop(); if (!e) throw new Error('нет кнопки ' + sel); e.click(); }, sel);
  const rect = (sel) => p.evaluate((sel) => { const e = [...document.querySelectorAll(sel)].find(x => x.offsetParent !== null); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; }, sel);
  const closeSheet = async () => { await p.evaluate(() => { for (const b of [...document.querySelectorAll('.sheet button')].filter(x => x.offsetParent !== null && /^Закрыть/.test(x.textContent.trim()))) b.click(); }); await wait(700); };
  const band = (y0, y1) => ({ x: 0, y: Math.max(0, Math.round(y0)), width: W, height: Math.round(Math.min(H, y1) - Math.max(0, y0)) });

  // 1. главный экран
  await wait(500);
  { const r = await rect('[data-act="tutorial"]'); await shot('menu', band(0, r.y + r.height + 16)); }

  // 2. новая партия: Дом, соперники, набор
  await click('[data-act="setup"]'); await wait(900);
  await shot('setup');
  await p.goto('file://' + PAGE); // обратно в главное меню — заново, с теми же настройками
  await p.addStyleTag({ content: `:root{--sat:${SAT}px!important;--sab:${SAB}px!important}` });
  await p.waitForSelector('#splash', { state: 'detached', timeout: 8000 }).catch(() => {});

  // 3. обучающая партия без подсказок: стол в начале хода
  await click('[data-act="tutorial"]'); await wait(1600);
  await p.evaluate(() => { window.__VD.S.tut.off = true; window.__VD.redraw(); }); await wait(5000); // раздача и надписи хода улеглись
  await marks([
    { sel: 'header.pbar.foe', n: 1, at: 'r', dx: 0 }, { sel: '.tiles.foe .trow', n: 2, at: 'tl', dx: -30 },
    { sel: 'section.center .well', n: 3, at: 'tl', dx: -30 }, { sel: '.exline', n: 4, at: 'tl', dx: -30 },
    { sel: '.tiles.own .trow', n: 5, at: 'tl', dx: -30 }, { sel: '.pbar.own', n: 6, at: 'tl', dx: 2, dy: -12 },
    { sel: '.handz .pile.deck', n: 7, at: 'tl', dx: 10, dy: -32 }, { sel: '.handz .hcard', n: 8, at: 'tl', dx: -6, dy: -10 },
    { sel: 'footer.abar', n: 9, at: 'tl', dx: 2, dy: -14 },
  ]);
  await shot('board');
  await unmark();

  // 4. карта из руки: выбрана, кнопка «Сыграть»
  await p.click('.handz .hcard[data-act="sel"] >> nth=2'); await wait(700);
  { const r = await rect('.handz'); await shot('hand', band(r.y - 40, H)); }
  await click('[data-act="play"]'); await wait(900);
  await click('[data-act="play-all"]').catch(() => {}); await wait(2500);

  // 5. бросок и доход
  await click('[data-act="roll"]'); await wait(2800);
  { const a = await rect('section.center'), o = await rect('.tiles.own'); await shot('roll', band(a.y - 4, o.y + o.height)); }
  await click('[data-act="coin-all"]').catch(() => {}); await wait(1500);

  // 6. окно карты: владение крупно
  await p.evaluate(() => { const e = document.querySelector('.tiles.own .tile'); e.click(); }); await wait(3000); // подсказка «листайте» гаснет
  await shot('estate');
  await closeSheet();

  // 7. рынок и 8. знамёна
  await click('[data-act="drawer"][data-d="market"]'); await wait(900);
  await shot('market');
  await p.evaluate(() => { const d = [...document.querySelectorAll('[data-act="drawer"]')].find(x => /Знам/.test(x.textContent)); d.click(); }); await wait(900);
  await shot('banners');
  // 9. окно карты двора на рынке: крупно, с пояснением и покупкой
  await click('[data-act="drawer"][data-d="market"]'); await wait(700);
  await p.evaluate(() => { const e = [...document.querySelectorAll('[data-act="info-court"]')].find(x => x.offsetParent !== null); e.click(); }); await wait(3000);
  await shot('court');
  // покупка: первая карта двора, которая по карману
  await p.evaluate(() => { const b = [...document.querySelectorAll('.sheet button')].filter(x => x.offsetParent !== null && !x.disabled && /Купить/.test(x.textContent)).pop(); if (b) b.click(); }); await wait(1200);
  await closeSheet();
  await p.evaluate(() => document.querySelectorAll('[data-act="drawer-close"]').forEach(x => x.offsetParent && x.click())); await wait(600);

  // 10. ход соперника: сводка его хода поверх стола
  await click('[data-act="end"]'); await wait(900);
  for (let i = 0; i < 8; i++) { // «Взять 3 карты» (step-ok) и прочие кнопки конца хода
    const st = await p.evaluate(() => window.__VD.step);
    if (!st && !(await p.evaluate(() => window.__VD.isMyTurn()))) break;
    await p.evaluate(() => { const b = [...document.querySelectorAll('[data-act="step-ok"], footer.abar button, .sheet button')].filter(x => x.offsetParent !== null && (x.dataset.act === 'step-ok' || /Взять|Заверш|Дальше/.test(x.textContent))).pop(); if (b) b.click(); }); await wait(900);
  }
  for (let i = 0; i < 60 && !(await p.evaluate(() => window.__VD.waitNext)); i++) await wait(300);
  await wait(1500);
  await shot('opp');
  await p.evaluate(() => { const b = [...document.querySelectorAll('#coachw button, [data-act="next"]')].filter(x => x.offsetParent !== null).pop(); if (b) b.click(); }); await wait(1500);

  // 11. правила в игре: меню → «Правила»
  await click('[data-act="menu"]'); await wait(700);
  await p.evaluate(() => { const b = [...document.querySelectorAll('[data-m="rules"], [data-act="rules"]')].find(x => x.offsetParent !== null); if (b) b.click(); }); await wait(900);
  await shot('rules');

  await b.close();
  const meta = { version: VERSION, made: new Date().toISOString().slice(0, 10), device: `iPhone 15 ${W}×${H}`, shots };
  fs.writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify(meta, null, 1) + '\n');
  const kb = Object.values(shots).reduce((a, s) => a + s.kb, 0);
  console.log(`готово: ${Object.keys(shots).length} снимков, ${kb} КБ, сборка ${VERSION}`);
  if (errs.length) { console.log('ошибки страницы:', errs.slice(0, 5)); process.exit(1); }
})();
