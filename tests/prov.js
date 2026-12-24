// 11.6 (очередь 7): бонус провинции на экране — полоска «🌾 Юг ×2 · +1🪙» над своим рядом, плитки по провинциям,
// доход плитки с бонусом, лист «Провинции» по нажатию на полоску, правила, карты провинций в «Все карты» (раздел «Стол»).
// iPhone 15 и узкий экран (подписи короче, полоска не обрезана). node prov.js [file]
const { chromium } = require('playwright');
const SP = require('path').join(__dirname, '..', '.work') + '/';
const FILE = process.argv[2] || (SP + 'test-embed.html');
(async () => {
  const b = await chromium.launch();
  const res = []; const ok = (name, cond, info) => res.push(`${cond ? 'OK ' : 'FAIL'} ${name}${info ? ' — ' + info : ''}`);
  const errs = [];
  for (const [nm, w, h] of [['i15', 393, 852], ['se', 320, 568]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    const p = await ctx.newPage(); p.setDefaultTimeout(6000);
    p.on('pageerror', e => errs.push(nm + ': ' + e.message));
    await p.addInitScript(() => { try { localStorage.setItem('velikie-doma-prefs-v1', JSON.stringify({ v2: 1, v3: 1, v10: 1, house: 'deer', opps: 1, speed: 'turbo', mods: ['lords', 'faith'], tut: 0, coins: false, sound: false, music: false })); } catch (e) {} });
    await p.goto('file://' + FILE); await p.waitForSelector('#splash', { state: 'detached', timeout: 6000 }).catch(() => {});
    await p.click('[data-act="setup"]'); await p.waitForTimeout(400); await p.click('[data-act="start"]');
    for (let i = 0; i < 300; i++) { if (await p.evaluate(() => window.__VD.isMyTurn() && !window.__VD.busy && !document.body.classList.contains('dealing'))) break; await p.waitForTimeout(100); }
    // свой набор: Юг ×2 (Поле, Пекарня), Восток ×3 (Библиотека, Рунный камень, Слобода знахарей), Запад ×1 (Лесопилка), Север — руины
    await p.evaluate(() => { const V = window.__VD, q = V.S.players[V.ME]; q.estates = [['library', 1], ['field', 2], ['lumbermill', 3], ['runestone', 4], ['bakery', 5], ['herbvillage', 6], ['pasture', 7]].map(([id, uid]) => ({ id, uid: 9000 + uid })); q.estates[6].ruined = true; V.redraw(); });
    await p.waitForTimeout(500);
    const st = await p.evaluate(() => { const s = document.querySelector('.tiles.own > .pgls'); if (!s) return null; const r = s.getBoundingClientRect(), z = s.parentElement.getBoundingClientRect(); return { labs: [...s.querySelectorAll('.pgl')].map(x => ({ t: x.textContent.replace(/\s+/g, ' ').trim(), on: x.classList.contains('on'), l: x.getBoundingClientRect().left, r: x.getBoundingClientRect().right })), l: r.left, r: r.right, zl: z.left, zr: z.right }; });
    if (nm === 'i15') {
      ok(`${nm}: полоска провинций — Юг ×2 +1, Восток ×3 +2, Запад ×1; руины Севера не в счёт`, st && st.labs.length === 3 && /Юг ×2 · \+1/.test(st.labs[0].t) && /Восток ×3 · \+2/.test(st.labs[1].t) && /Запад ×1$/.test(st.labs[2].t) && st.labs[0].on && !st.labs[2].on, st && st.labs.map(x => x.t).join(' | '));
      const tl = await p.evaluate(() => [...document.querySelectorAll('.tiles.own .trow .tile')].map(t => t.getAttribute('data-id') + ':' + t.querySelector('.inc').innerText.replace(/\s+/g, '')));
      const ord = tl.map(x => x.split(':')[0]);
      ok(`${nm}: свой ряд по провинциям — Юг, Восток, Запад, потом руины Севера`, ord.join(',') === 'field,bakery,herbvillage,library,runestone,lumbermill,pasture', ord.join(','));
      const inc = Object.fromEntries(tl.map(x => x.split(':')));
      ok(`${nm}: доход плиток с бонусом — Поле +2, Библиотека +4, Лесопилка +2`, inc.field === '+2' && inc.library === '+4' && inc.lumbermill === '+2', tl.join(' '));
      await p.evaluate(() => document.querySelector('.tiles.own > .pgls').click()); await p.waitForTimeout(500);
      const sh = await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); return s ? s.innerText.replace(/\s+/g, ' ') : ''; });
      ok(`${nm}: нажали на полоску — лист с разделом «Провинции»`, /Провинции \+1/.test(sh) && /Восток: 3 \+2/.test(sh) && /Север: 0 нет владений/.test(sh), (sh.match(/Провинции.{0,160}/) || [''])[0]);
      await p.evaluate(() => { const s = [...document.querySelectorAll('.scrim:not(.out)')].pop(); if (s) s.click(); });
      await p.keyboard.press('Escape'); await p.waitForTimeout(400);
      // правила и «Все карты»
      await p.evaluate(() => { document.body.insertAdjacentHTML('beforeend', '<button id="t-rules" data-act="rules" style="position:fixed;left:0;top:0;width:4px;height:4px"></button>'); });
      await p.evaluate(() => document.getElementById('t-rules').click()); await p.waitForTimeout(600);
      const rules = await p.evaluate(() => { const pg = [...document.querySelectorAll('.page')].pop(); return pg ? pg.textContent.replace(/\s+/g, ' ') : ''; }); // разделы правил свёрнуты — textContent
      ok(`${nm}: в правилах — «Бонус провинции» без «союзов»`, /Бонус провинции\. Ваше владение сработало/.test(rules) && !/союз/i.test(rules.match(/Провинции\..{0,600}/) ? rules.match(/Провинции\..{0,600}/)[0] : ''), (rules.match(/Бонус провинции\..{0,90}/) || [''])[0]);
    } else {
      ok(`${nm}: подписи короче и полоска не обрезана слева`, st && st.labs.length === 3 && st.labs[0].l >= st.zl - 0.5 && st.labs.every(x => x.r <= st.zr + 0.5), st && JSON.stringify(st.labs.map(x => [x.t, Math.round(x.l), Math.round(x.r)])) + ` зона ${Math.round(st.zl)}–${Math.round(st.zr)}`);
    }
    await ctx.close();
  }
  // карты провинций — в основе, с бонусом (печатные карты из pcards — в «Все карты», раздел «Стол»)
  {
    const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => errs.push('cat: ' + e.message));
    await p.goto('file://' + FILE); await p.waitForSelector('#splash', { state: 'detached', timeout: 6000 }).catch(() => {});
    await p.evaluate(() => { document.body.insertAdjacentHTML('beforeend', '<button id="t-cat" data-act="catalog" style="position:fixed;left:0;top:0;width:4px;height:4px"></button>'); });
    await p.evaluate(() => document.getElementById('t-cat').click()); await p.waitForTimeout(700);
    await p.evaluate(() => { const b = document.querySelector('[data-seg="table"]'); if (b) b.click(); }); await p.waitForTimeout(700); await p.waitForFunction(() => !document.querySelector('.catbody .lz'), null, { timeout: 15000 });
    const cat = await p.evaluate(() => { const s = document.querySelector('.catalog') || document.body; return s.innerText.replace(/\s+/g, ' '); });
    const n = (cat.match(/за каждое другое ваше владение провинции/g) || []).length;
    ok('«Все карты» → «Стол»: 4 карты провинций с бонусом, без «Союза»', n >= 4 && !/Союз/.test(cat), `карт с бонусом: ${n}`);
    await ctx.close();
  }
  ok('без ошибок на странице', !errs.length, errs.slice(0, 3).join(' | '));
  console.log(res.join('\n'));
  console.log(res.filter(x => x.startsWith('FAIL')).length ? 'ЕСТЬ ОШИБКИ' : 'ВСЁ ПРОШЛО');
  await b.close();
  process.exit(res.some(x => x.startsWith('FAIL')) ? 1 : 0);
})();
