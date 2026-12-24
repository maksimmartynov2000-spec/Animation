// 11.7 (очередь 8): аномалии и открытия на экране — значок 🌀 у номера круга и карта аномалии; окно выбора открытия (4 варианта),
// открытие в листе Дома и в карточке соперника; «Все карты» → «Стол»; страницы правил модулей. iPhone 15 и iPad mini. node anom.js [file]
const { chromium } = require('playwright');
const SP = require('path').join(__dirname, '..', '.work') + '/';
const FILE = process.argv[2] || (SP + 'test-embed.html');
(async () => {
  const b = await chromium.launch();
  const res = []; const ok = (name, cond, info) => res.push(`${cond ? 'OK ' : 'FAIL'} ${name}${info ? ' — ' + info : ''}`);
  const errs = [];
  const top = (p) => p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); return s ? s.innerText.replace(/[\u2060\u00ad]/g, '').replace(/\s+/g, ' ') : ''; });
  const close = async (p) => { await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); if (s) { const c = [...s.querySelectorAll('button')].find(x => /Закрыть/.test(x.textContent)); if (c) c.click(); else s.click(); } }); await p.keyboard.press('Escape'); await p.waitForTimeout(450); };
  for (const [nm, w, h] of [['i15', 393, 852], ['mini', 744, 1133]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    const p = await ctx.newPage(); p.setDefaultTimeout(8000);
    p.on('pageerror', e => errs.push(nm + ': ' + e.message));
    await p.addInitScript(() => { try { localStorage.setItem('velikie-doma-prefs-v1', JSON.stringify({ v2: 1, v3: 1, v10: 1, house: 'deer', opps: 1, speed: 'turbo', mods: ['lords', 'faith', 'anom', 'disc'], tut: 0, coins: false, sound: false, music: false })); } catch (e) {} });
    await p.goto('file://' + FILE); await p.waitForSelector('#splash', { state: 'detached', timeout: 8000 }).catch(() => {});
    await p.click('[data-act="setup"]'); await p.waitForTimeout(400);
    const setup = await p.evaluate(() => document.body.innerText.replace(/[\u2060\u00ad]/g, '').replace(/\s+/g, ' '));
    ok(`${nm}: в настройках — модули «Аномалии» и «Открытия»`, /Аномалии/.test(setup) && /Открытия/.test(setup));
    await p.click('[data-act="start"]');
    for (let i = 0; i < 300; i++) { if (await p.evaluate(() => window.__VD.isMyTurn() && !window.__VD.busy && !document.body.classList.contains('dealing'))) break; await p.waitForTimeout(100); }
    await p.waitForTimeout(400);
    const an = await p.evaluate(() => { const V = window.__VD, a = Engine.D.ANOM[V.S.anom], c = document.querySelector('.turnrow .anchip'), r = c && c.getBoundingClientRect(), row = c && c.closest('.turnrow').getBoundingClientRect(); return { id: V.S.anom, name: a && a.name, chip: !!c, inRow: !!(r && r.right <= row.right + 0.5 && r.left >= row.left - 0.5 && r.width > 10) }; });
    ok(`${nm}: аномалия выпала, значок 🌀 у номера круга`, an.id && an.chip && an.inRow, an.name);
    await p.evaluate(() => document.querySelector('.turnrow .anchip').click()); await p.waitForTimeout(600);
    const sh = await top(p);
    ok(`${nm}: нажали 🌀 — карта аномалии`, sh.includes(an.name) && /Аномалия/i.test(sh) && /всю\s+партию|после\s+срока\s+гаснет|один\s+раз,\s+в\s+начале\s+партии/.test(sh), sh.slice(0, 260)); // 11.25: у трёх аномалий начала партии — «один раз, в начале партии»
    await close(p);
    // 11.19: аномалия со сроком — у 🌀 число оставшихся кругов, на карте плашка; после срока значок и карта бледные
    for (const [r, want] of [[1, 8], [8, 1], [9, 0]]) {
      await p.evaluate((rr) => { const V = window.__VD; V.S.anom = 'walls'; V.S.round = rr; V.redraw(); }, r);
      await p.waitForTimeout(350);
      const st = await p.evaluate(() => { const c = document.querySelector('.turnrow .anchip'), n = c && c.querySelector('.anl'), row = c && c.closest('.turnrow'); const cr = c.getBoundingClientRect(), rr = row.getBoundingClientRect(); return { n: n ? +n.textContent : 0, off: c.classList.contains('off'), aria: c.getAttribute('aria-label'), fit: cr.right <= rr.right + 0.5 && row.scrollWidth <= row.clientWidth + 1 }; });
      ok(`${nm}: «Время крепостей», ${r}-й круг — у 🌀 ${want ? want : 'бледно, без числа'}`, st.n === want && st.off === !want && st.fit && (want ? /ещё|последний/.test(st.aria) : /срок вышел/.test(st.aria)), JSON.stringify(st));
      await p.evaluate(() => document.querySelector('.turnrow .anchip').click()); await p.waitForTimeout(600);
      const z = await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); return s ? { t: s.innerText.replace(/[\u2060\u00ad]/g, '').replace(/\s+/g, ' '), dim: !!s.querySelector('.pcw.dim'), badge: ((s.querySelector('.pcb.tag') || {}).textContent || '').replace(/\s+/g, ' ') } : null; });
      ok(`${nm}: «Время крепостей», ${r}-й круг — карта: ${want ? 'плашка срока' : 'бледная, «Срок вышел»'}`, z && (want ? z.badge.includes(want === 1 ? 'последний круг' : `ещё ${want}`) && !z.dim && /Действует ещё/.test(z.t) : z.dim && /срок вышел/.test(z.badge) && /Срок вышел/.test(z.t)), z && (z.badge + ' | ' + z.t.slice(0, 160)));
      await close(p);
    }
    // срок вышел — всплывает подсказка (запись в журнале с концом срока)
    await p.evaluate(() => { const V = window.__VD; V.S.anom = 'walls'; V.S.round = 9; Engine._t.log(V.S, '🌀 Аномалия «Время крепостей» отработала 8 кругов и больше не действует', null, 'anom'); });
    await p.waitForTimeout(500);
    const tst = await p.evaluate(() => (document.getElementById('toasts') || document.body).innerText.replace(/[\u2060\u00ad]/g, '').replace(/\s+/g, ' '));
    ok(`${nm}: срок вышел — подсказка «Срок аномалии вышел»`, /Срок аномалии вышел: «Время крепостей» больше не действует/.test(tst), tst.slice(0, 160));
    await p.evaluate((id) => { const V = window.__VD; V.S.anom = id; V.S.round = 1; V.redraw(); }, an.id); await p.waitForTimeout(300); // вернуть аномалию партии
    // открытие: 6-й круг — окно выбора из четырёх
    // 11.32: если выпало «Время открытий» (открытия на 4-м и 7-м круге), на 6-м окна нет — на этот шаг ставим аномалию без сдвига
    const pick = p.evaluate(async () => { const V = window.__VD, S = V.S, me = S.players[V.ME], keep = S.anom, A = Engine.D.ANOM[keep]; if (A && A.rule && A.rule.discAt) S.anom = 'walls'; S.round = 6; await Engine.discPick(S, me); S.anom = keep; V.redraw(); return me.disc.slice(); });
    // 11.25: окно ждём, а не отсчитываем 0,7 с — под нагрузкой полной проверки оно появлялось позже, и тест падал на нажатии
    await p.waitForSelector('.scrim:not(.out) .opt[data-v="1"]', { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(400);
    const dlg = await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); if (!s) return null; const o = [...s.querySelectorAll('.opt[data-v]')]; const sb = s.querySelector('.sheet').getBoundingClientRect(); return { t: s.innerText.replace(/[\u2060\u00ad]/g, '').replace(/\s+/g, ' '), n: o.length, fit: o.every(x => { const r = x.getBoundingClientRect(); return r.left >= sb.left && r.right <= sb.right + 0.5; }), first: o[1] && o[1].querySelector('b').textContent }; });
    ok(`${nm}: 6-й круг — окно «Малое открытие», 4 варианта, не шире листа`, dlg && dlg.n === 4 && /Малое открытие — 6-й круг/.test(dlg.t) && dlg.fit, dlg && dlg.t.slice(0, 80));
    await p.evaluate(() => document.querySelector('.scrim:not(.out) .opt[data-v="1"]').click());
    const got = await pick;
    ok(`${nm}: выбранное открытие — у игрока`, got.length === 1, got.join());
    const dname = await p.evaluate((id) => Engine.D.DISC[id].name, got[0]);
    ok(`${nm}: выбрали второе из списка`, dlg && dlg.first === dname, dname);
    await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('[data-act="my"]').click()); await p.waitForTimeout(600);
    const my = await top(p);
    ok(`${nm}: лист Дома — «Открытия» с картой и «Аномалия партии»`, my.includes('Открытия') && my.includes(dname) && /большое — на [79]-м круге/.test(my) && my.includes('Аномалия партии') && my.includes(an.name), (my.match(/Открытия.{0,80}/) || [''])[0]);
    await close(p);
    // открытие соперника — в его карточке
    await p.evaluate(() => { const V = window.__VD, o = V.S.players.find(q => q.i !== V.ME); o.disc = ['mint']; V.redraw(); });
    await p.waitForTimeout(300);
    const opp = await p.evaluate(() => { const V = window.__VD, o = V.S.players.find(q => q.i !== V.ME); const el = document.querySelector(`[data-act="opp"][data-i="${o.i}"], [data-act="info-opp"]`); if (el) el.click(); return !!el; });
    await p.waitForTimeout(600);
    if (opp) { const t = await top(p); ok(`${nm}: карточка соперника — его открытия`, /Открытия/.test(t) && /Монетный двор/.test(t), (t.match(/Открытия.{0,60}/) || [''])[0]); await close(p); }
    await ctx.close();
  }
  // «Все карты» → «Стол»: аномалии и открытия; правила модулей
  {
    const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push('cat: ' + e.message));
    await p.goto('file://' + FILE); await p.waitForSelector('#splash', { state: 'detached', timeout: 8000 }).catch(() => {});
    await p.evaluate(() => { document.body.insertAdjacentHTML('beforeend', '<button id="t-cat" data-act="catalog" style="position:fixed;left:0;top:0;width:4px;height:4px"></button><button id="t-rules" data-act="rules" style="position:fixed;left:8px;top:0;width:4px;height:4px"></button>'); });
    await p.evaluate(() => document.getElementById('t-cat').click()); await p.waitForTimeout(700);
    await p.evaluate(() => { const b = document.querySelector('[data-seg="table"]'); if (b) b.click(); }); await p.waitForTimeout(900); await p.waitForFunction(() => !document.querySelector('.catbody .lz'), null, { timeout: 15000 });
    const cat = await p.evaluate(() => { const s = document.querySelector('.catalog'); const t = s.innerText.replace(/[\u2060\u00ad]/g, '').replace(/\s+/g, ' '); const n = (k) => s.querySelectorAll(`[data-kind="${k}"]`).length; return { t, a: n('anom'), d: n('disc') }; });
    // 11.11: «Вера» спрятана — аномалий и открытий с «Верой» («Благочестивый век», «Мощи святых») в каталоге нет
    const NA = await p.evaluate(() => Object.values(Engine.D.ANOM).filter(x => x.needs !== 'faith').length), ND = await p.evaluate(() => Object.values(Engine.D.DISC).filter(x => x.needs !== 'faith').length);
    ok('«Все карты» → «Стол»: все аномалии и открытия, кроме тех, что с «Верой» (11.11)', cat.a === NA && cat.d === ND && /Малые открытия/.test(cat.t) && /Большие открытия/.test(cat.t), `аномалий ${cat.a}/${NA}, открытий ${cat.d}/${ND}`);
    await close(p); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await p.evaluate(() => document.getElementById('t-rules').click()); await p.waitForTimeout(600);
    for (const k of ['anom', 'disc']) {
      await p.evaluate((k) => { const x = [...document.querySelectorAll(`[data-mr="${k}"]`)].pop(); if (x) x.click(); }, k); await p.waitForTimeout(600);
      const t = await p.evaluate(() => { const pg = [...document.querySelectorAll('.page')].pop(); return pg ? pg.textContent.replace(/[\u2060\u00ad]/g, '').replace(/\s+/g, ' ') : ''; });
      ok(`правила модуля «${k === 'anom' ? 'Аномалии' : 'Открытия'}»: список и порядок`, k === 'anom' ? /Все аномалии/.test(t) && /Королевский мир/.test(t) && /Перед первым ходом/.test(t) : /Все открытия/.test(t) && /Книгопечатание/.test(t) && /6-м круге/.test(t), t.slice(0, 80));
      await p.keyboard.press('Escape'); await p.evaluate(() => { const pg = [...document.querySelectorAll('.page')].pop(); const bk = pg && pg.querySelector('[data-act="back"], .back'); if (bk) bk.click(); }); await p.waitForTimeout(400);
    }
    await ctx.close();
  }
  ok('без ошибок на странице', !errs.length, errs.slice(0, 3).join(' | '));
  console.log(res.join('\n'));
  console.log(res.filter(x => x.startsWith('FAIL')).length ? 'ЕСТЬ ОШИБКИ' : 'ВСЁ ПРОШЛО');
  await b.close();
  process.exit(res.some(x => x.startsWith('FAIL')) ? 1 : 0);
})();
