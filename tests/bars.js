// 11.25: планки игроков — флажки знамён не наезжают на соседей и планка не шире экрана, как бы тесно ни было.
// Своя планка: строка флажков с подписью → две строки без подписи → счётчик «n/g» → без знамён; затем по шагам (data-fit) — монеты без значка, «Двор» без значков, золото мельче.
// Планка соперника: флажки сужаются, а не помещаются — счётчик «n/g».
// Состояния собираются на живой планке: число флажков (8, 12, 16) × золото × монеты дохода × значки на «Дворе». node bars.js
const { chromium } = require('playwright');
const SP = require('path').join(__dirname, '..', '.work') + '/';
(async () => {
  const b = await chromium.launch();
  const res = []; const ok = (n, v, x) => res.push((v ? 'OK  ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
  const DEV = { i15: [393, 852], mini: [744, 1133], land: [852, 393] };
  const errs = [], modes = {}, bad = { own: [], foe: [] }; let nOwn = 0, nFoe = 0;
  for (const [dev, [W, H]] of Object.entries(DEV)) for (const mods of ['', 'lords', 'lords,great']) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(([mods]) => { try { localStorage.setItem('velikie-doma-prefs-v1', JSON.stringify({ v2: 1, v3: 1, v10: 1, house: 'owl', opps: 1, speed: 'turbo', mods, tut: 0 })); } catch (e) {} }, [mods.split(',').filter(Boolean)]);
    await p.goto('file://' + SP + 'test-embed.html');
    await p.waitForSelector('#splash', { state: 'detached', timeout: 5000 }).catch(() => {});
    await p.click('[data-act="setup"]').catch(() => {}); await p.waitForTimeout(300);
    for (let k = 0; k < 4 && !(await p.evaluate(() => !!window.__VD.S)); k++) { await p.click('[data-act="start"]').catch(() => {}); await p.waitForTimeout(400); }
    await p.waitForTimeout(600);
    const tag0 = `${dev}, ${mods || 'основа'}`;
    // своя планка
    for (const gold of ['4', '28', '128']) for (const coin of [0, 1, 2]) for (const ex of [0, 1]) {
      const r = await p.evaluate(([gold, coin, ex]) => {
        const m = document.querySelector('.pbar.own'); if (!m) return null;
        m.querySelectorAll('.barcoin').forEach(x => x.remove());
        m.querySelector('.goldbig b').textContent = gold;
        const z = m.querySelector('.pipz'), src = m.querySelector('.goldbig .ic').src;
        if (coin) z.insertAdjacentHTML('beforebegin', `<button class="barcoin"><img class="ic ic-dawn" src="${src}" alt="">+11</button>`);
        if (coin > 1) z.insertAdjacentHTML('beforebegin', '<button class="barcoin give">−2</button>');
        const myb = m.querySelector('.myb'); myb.innerHTML = (ex ? `<i><img class="ic" src="${src}" alt="">2 😈1</i>` : '') + 'Двор';
        window.__VD.fitBar();
        const R = (el) => (el && el.getClientRects().length ? el.getBoundingClientRect() : null);
        const pc = m.querySelector('.pipsb .pc'), pl = m.querySelector('.pipsb .pl'), bR = R(m.querySelector('.pipsb')), mR = R(myb), cR = R(pc), lR = R(pl), bar = m.getBoundingClientRect();
        const pips = [...m.querySelectorAll('.pips i')].filter(x => x.getClientRects().length).map(x => x.getBoundingClientRect());
        const rows = new Set(pips.map(q => Math.round(q.top + q.height / 2))).size, prev = z.previousElementSibling.getBoundingClientRect();
        const right = Math.max(0, ...pips.map(q => q.right), lR ? lR.right : 0, cR ? cR.right : 0, bR ? bR.right : 0), pr = parseFloat(getComputedStyle(m).paddingRight) || 0;
        const e = [];
        if (m.scrollWidth > m.clientWidth + 1) e.push(`планка шире экрана: ${m.scrollWidth} > ${m.clientWidth}`);
        if (mR.right > bar.right - pr + 1) e.push(`«Двор» за полем планки: ${Math.round(mR.right)} из ${Math.round(bar.right - pr)}`);
        if (right > mR.left - 3) e.push(`знамёна наезжают на «Двор»: ${Math.round(right)} > ${Math.round(mR.left)}`);
        if (bR && bR.left < prev.right + 2) e.push(`знамёна наезжают слева: ${Math.round(bR.left)} < ${Math.round(prev.right)}`);
        if (pips.length && (Math.max(...pips.map(q => q.bottom)) > bar.bottom - 1 || Math.min(...pips.map(q => q.top)) < bar.top + 1)) e.push('флажки выше планки');
        if (pips.length && Math.min(...pips.map(q => q.width)) < 4.9) e.push('флажок уже 5 px');
        if (lR && pl.scrollWidth > pl.clientWidth + 1) e.push('подпись обрезана');
        return { e, mode: (pips.length ? (lR ? 'строка с подписью' : rows > 1 ? 'две строки' : 'строка') : cR ? 'счётчик' : 'без знамён') + (m.dataset.fit ? ', шаг ' + m.dataset.fit : '') };
      }, [gold, coin, ex]);
      nOwn++;
      if (!r) { bad.own.push(`${tag0}: планки нет`); continue; }
      modes[r.mode] = (modes[r.mode] || 0) + 1;
      if (r.e.length) bad.own.push(`${tag0}, золото ${gold}, монет ${coin}${ex ? ', значки' : ''} (${r.mode}): ${r.e.join('; ')}`);
    }
    if (dev === 'i15' && mods === 'lords,great') { await p.evaluate(() => { const m = document.querySelector('.pbar.own'); m.querySelectorAll('.barcoin').forEach(x => x.remove()); m.querySelector('.goldbig b').textContent = '4'; m.querySelector('.myb').innerHTML = 'Двор'; window.__VD.fitBar(); }); await p.screenshot({ path: SP + 'bars-i15-16.png' }); }
    // планка соперника
    for (const gold of ['4', '128']) for (const coin of [0, 1]) {
      const r = await p.evaluate(([gold, coin]) => {
        const m = document.querySelector('.pbar.foe'); if (!m || !m.querySelector('.pmain')) return null;
        m.querySelectorAll('.barcoin').forEach(x => x.remove());
        const g = m.querySelector('.gold b'); if (g) g.textContent = gold;
        if (coin) m.querySelector('.gold').insertAdjacentHTML('beforebegin', '<button class="barcoin">+11</button>');
        void m.offsetWidth;
        const R = (el) => (el && el.getClientRects().length ? el.getBoundingClientRect() : null);
        const pips = [...m.querySelectorAll('.pips i')].filter(x => x.getClientRects().length).map(x => x.getBoundingClientRect()), cR = R(m.querySelector('.who .pc'));
        const pm = m.querySelector('.pmain').getBoundingClientRect(), next = [...m.children].filter(x => !x.classList.contains('pmain') && x.getClientRects().length).map(x => x.getBoundingClientRect()).sort((a, c) => a.left - c.left)[0];
        const right = Math.max(0, ...pips.map(q => q.right), cR ? cR.right : 0), e = [];
        if (m.scrollWidth > m.clientWidth + 1) e.push(`планка шире экрана: ${m.scrollWidth} > ${m.clientWidth}`);
        if (next && right > next.left - 3) e.push(`знамёна наезжают на соседа: ${Math.round(right)} > ${Math.round(next.left)}`);
        if (!pips.length && !cR) e.push('знамён не видно');
        if (pips.length && Math.min(...pips.map(q => q.width)) < 4.9) e.push('флажок уже 5 px');
        return { e, mode: pips.length ? 'флажки' : 'счётчик' };
      }, [gold, coin]);
      nFoe++;
      if (!r) { bad.foe.push(`${tag0}: планки нет`); continue; }
      modes['соперник: ' + r.mode] = (modes['соперник: ' + r.mode] || 0) + 1;
      if (r.e.length) bad.foe.push(`${tag0}, золото ${gold}, монет ${coin} (${r.mode}): ${r.e.join('; ')}`);
    }
    await ctx.close();
  }
  ok(`своя планка: ${nOwn} состояний — знамёна не наезжают на «Двор», планка не шире экрана`, !bad.own.length, bad.own.slice(0, 4).join(' | '));
  ok(`планка соперника: ${nFoe} состояний — знамёна не наезжают на золото и карты`, !bad.foe.length, bad.foe.slice(0, 4).join(' | '));
  ok('встретились все виды: строка с подписью, две строки, счётчик, шаги; у соперника — флажки и счётчик', ['строка с подписью', 'две строки', 'счётчик', 'соперник: флажки', 'соперник: счётчик'].every(k => modes[k]) && Object.keys(modes).some(k => /шаг/.test(k)), JSON.stringify(modes));
  ok('ошибок нет', !errs.length, errs.join(' | '));
  console.log(res.join('\n'));
  await b.close();
  process.exit(res.some(x => x.startsWith('FAIL')) ? 1 : 0);
})();
