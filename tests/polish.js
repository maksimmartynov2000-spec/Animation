// 12: полировка — то, что легко сломать снова. PAGE=/путь/к/index.html — проверить другую сборку (на 11.35 проверки А, Б, 1, 2, 3, 5, 6 и 7 падают).
//   А — метка первого игрока видна целиком, когда соперников несколько; Б — всё, что лежит прямо на странице, стоит по центру;
//   1 — сообщения не закрывают владения соперника, полный текст способности — в первый раз и по касанию;
//   2 — на большом экране без модулей карты рынка выше и ничего не прокручивается; 3 — мало владений — плитки крупнее, но в своей зоне;
//   4 — «Все карты» дорисовываются до конца; 5 — корона в сцене победы; 6 — «листайте» не на карте; 7 — «Подробнее» о Доме — весь прежний текст.
// node tests/polish.js [i15|land|mini|mac]   (без имени — все четыре)
const { chromium } = require('playwright'); const path = require('path');
const PAGE = process.env.PAGE || path.join(__dirname, '..', '.work', 'test-embed.html');
const DEV = { i15: [393, 852, 1], land: [852, 393, 1], mini: [744, 1133, 1], mac: [1512, 900, 0] };
const ALL = ['lords', 'great', 'sins', 'sieges', 'spy', 'bad', 'plots', 'court', 'wand', 'anom', 'disc'];
const PREFS = { v2: 1, v3: 1, v10: 1, v25: 1, house: 'deer', opps: 1, speed: 'turbo', mods: ['lords'], tut: 0, coins: false, sound: false, music: false };
const res = [], ok = (n, v, x) => res.push((v ? 'OK  ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
const seats = (...h) => h.map(house => ({ type: 'bot', house }));
const vis = (p, sel) => p.evaluate(s => { const e = [...document.querySelectorAll(s)].filter(x => x.offsetParent !== null).pop(); if (!e) return false; e.click(); return true; }, sel);
(async () => {
  const b = await chromium.launch();
  const run = async (d) => {
    const [W, H, T] = DEV[d], errs = [];
    const open = async (pr = {}, motion = 'reduce') => {
      const ctx = await b.newContext({ viewport: { width: W, height: H }, isMobile: !!T, hasTouch: !!T, reducedMotion: motion });
      await ctx.addInitScript(x => localStorage.setItem('velikie-doma-prefs-v1', JSON.stringify(x)), Object.assign({}, PREFS, { seats: seats('serpent') }, pr));
      const p = await ctx.newPage(); p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message.split('\n')[0]));
      await p.goto('file://' + PAGE); await p.waitForSelector('#splash', { state: 'detached', timeout: 9000 }).catch(() => {}); await p.waitForTimeout(400); return p;
    };
    const game = async (pr, motion) => {
      const p = await open(pr, motion); await p.click('[data-act="setup"]'); await p.waitForTimeout(250); await p.click('[data-act="start"]');
      for (let k = 0; k < 120; k++) { if (await p.evaluate(() => { const e = [...document.querySelectorAll('[data-act="coin-all"],[data-act="step-ok"]')].find(x => x.offsetParent); if (e) { e.click(); return false; } return window.__VD.isMyTurn(); })) break; await p.waitForTimeout(120); }
      await p.waitForTimeout(500); await p.evaluate(() => { document.getElementById('toasts').innerHTML = ''; }); return p;
    };
    const page = async (act, name) => { // Б: прямые дети страницы — по центру
      const p = await open(); await vis(p, `[data-act="${act}"]`); await p.waitForTimeout(500); await centered(p, name); return p; };
    const centered = async (p, name) => { const bad = await p.evaluate(() => { const B = [...document.querySelectorAll('.page:not(.out) .page-body')].pop(), cs = getComputedStyle(B), r = B.getBoundingClientRect(), mid = (r.left + parseFloat(cs.paddingLeft) + r.left + B.clientWidth - parseFloat(cs.paddingRight)) / 2;
      return [...B.children].filter(e => e.offsetParent !== null && getComputedStyle(e).position !== 'absolute').filter(e => { const q = e.getBoundingClientRect(); return Math.abs((q.left + q.right) / 2 - mid) > 2; }).map(e => e.textContent.trim().slice(0, 30)); }); ok(`${d} · Б: ${name} — всё по центру`, !bad.length, bad.join(' | ')); };

    { // А: три соперника, метка у первого, потом у последнего
      const p = await game({ seats: seats('serpent', 'bear', 'lion'), opps: 3 });
      for (const i of [1, 3]) { const m = await p.evaluate(async (i) => { __VD.S.first = i; __VD.redraw(); await new Promise(r => setTimeout(r, 250)); const c = document.querySelector('.ochip.first'), z = c && c.closest('.ochips'); if (!c) return null; c.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        const s = getComputedStyle(c, '::before'), r = c.getBoundingClientRect(), q = z.getBoundingClientRect(); return { l: r.left + parseFloat(s.left) - q.left, t: r.top + parseFloat(s.top) - q.top, act: q.bottom - r.bottom }; }, i);
        ok(`${d} · А: метка первого игрока видна целиком (соперник ${i})`, m && m.l >= -0.5 && m.t >= -0.5, JSON.stringify(m)); }
      await p.context().close(); }

    { // 1: сообщения
      const p = await game({});
      await p.evaluate(() => { __VD.S.gid = 'проверка'; }); // бот мог уже применить способность в этой партии
      const fire = () => p.evaluate(async () => { const q = __VD.S.players[1]; __VD.ev('houseAct', { p: 1, id: q.house, gold: 0 }); __VD.ev('raidNow', { p: 1, src: 'На абордаж', ev: [{ from: __VD.ME, amt: 3 }] }); await new Promise(r => setTimeout(r, 350));
        const T = [...document.querySelectorAll('#toasts .toast')], R = T.map(x => x.getBoundingClientRect()), hit = (a, c) => a.left < c.right - 1 && a.right > c.left + 1 && a.top < c.bottom - 1 && a.bottom > c.top + 1;
        return { n: T.length, hits: [...document.querySelectorAll('.tiles.foe .tile, .pbar.foe, .pbar.own, .handz, .abar')].filter(t => R.some(r => hit(r, t.getBoundingClientRect()))).map(x => x.className.slice(0, 20)), txt: T.map(x => x.innerText.replace(/\s+/g, ' ')), out: R.some(r => r.left < 0 || r.right > innerWidth || r.top < 0) }; });
      const a = await fire(); ok(`${d} · 1: сообщения не закрывают владения и планку соперника`, a.n === 2 && !a.hits.length && !a.out, JSON.stringify(a));
      ok(`${d} · 1: первый раз — полный текст способности`, /способность Дома за/.test(a.txt[0] || ''), a.txt[0]);
      await p.evaluate(() => { document.getElementById('toasts').innerHTML = ''; }); const c = await fire();
      ok(`${d} · 1: дальше — одна короткая строка`, c.n === 2 && c.txt[0].length < 45 && !c.hits.length, c.txt[0]);
      await p.click('#toasts .toast.tap').catch(() => {}); await p.waitForTimeout(400);
      const sh = await p.evaluate(() => { const D = Engine.D, h = __VD.S.players[1].house, n = (s) => s.replace(/<[^>]+>/g, '').replace(/\p{Extended_Pictographic}|\uFE0F|[\s\u2060\u00ad\u00a0]/gu, ''), t = document.querySelector('.scrim:not(.out) .sheet'); return { t: t ? t.innerText : '', full: !!t && n(t.innerText).includes(n(D.fxText(D.HOUSES[h].act.fx))) }; });
      ok(`${d} · 1: касание открывает полный текст`, sh.full, sh.t.replace(/\s+/g, ' ').slice(0, 140)); await p.keyboard.press('Escape'); await p.waitForTimeout(350);

      // 3: плитки
      const size = (n) => p.evaluate(async (n) => { const q = __VD.S.players[__VD.ME], ids = ['field', 'bakery', 'pasture', 'mine', 'shop', 'library']; q.estates = ids.slice(0, n).map((id, k) => ({ uid: 9000 + n * 10 + k, id: Engine.D.ESTATES[id] ? id : 'field' })); __VD.redraw(); await new Promise(r => setTimeout(r, 900));
        const z = document.querySelector('.tiles.own').getBoundingClientRect(), t = [...document.querySelectorAll('.tiles.own .tile')].map(x => x.getBoundingClientRect()); return { w: Math.round(t[0].width), in: t.every(r => r.left >= z.left - 1 && r.right <= z.right + 1 && r.top >= z.top - 1 && r.bottom <= z.bottom + 1), zone: Math.round(z.height) }; }, n);
      const s3 = await size(3), s4 = await size(4), s6 = await size(6);
      ok(`${d} · 3: мало владений — плитки крупнее, зона та же`, s3.w > s6.w * 1.05 && s3.w >= s4.w && s4.w >= s6.w && s3.in && s4.in && s6.in && s3.zone === s4.zone && Math.abs(s3.zone - s6.zone) <= 4, JSON.stringify([s3, s4, s6]));

      // 6: подсказка «листайте» — первая открытая карта
      await vis(p, '.tiles.own .tile'); await p.waitForTimeout(1500);
      const h = await p.evaluate(() => { const e = document.querySelector('.cn-hint'), c = document.querySelector('.cn-cur'); if (!e || !c) return null; const a = e.getBoundingClientRect(), r = c.getBoundingClientRect(); return { free: a.top >= r.bottom - 1 || a.bottom <= r.top + 1, txt: e.textContent, w: Math.round(a.width) }; });
      ok(`${d} · 6: «листайте» видно и не лежит на карте`, h && h.free && h.w > 30, JSON.stringify(h));
      await p.context().close(); }

    if (d === 'mac' || d === 'mini') { // 2
      const at = (p) => p.evaluate(() => [...document.querySelectorAll('.shop')].map(s => { const B = s.querySelector('.dbody'), c = B.querySelector('.mcard').getBoundingClientRect(); return { cls: B.className, k: +(c.height / c.width).toFixed(2), over: B.scrollHeight - B.clientHeight, cut: [...B.querySelectorAll('.nm,.fxm')].filter(e => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2).map(e => e.textContent) }; }));
      let p = await game({}); const a = await at(p);
      ok(`${d} · 2: без модулей${d === 'mac' ? ' карты выше,' : ''} всё видно без прокрутки, надписи целы`, a.length === 2 && a.every(x => x.over <= 1 && !x.cut.length && (d !== 'mac' || x.k > 1.6)), JSON.stringify(a)); await p.context().close();
      p = await game({ mods: ALL }); const c = await at(p); ok(`${d} · 2: со всеми модулями — размеры прежние`, c.every(x => !/roomy/.test(x.cls) && x.k < 1.4), JSON.stringify(c.map(x => [x.cls, x.k]))); await p.context().close(); }

    await (await page('aid', 'Памятка')).context().close();
    await (await page('cset', 'Конструктор')).context().close();

    { // 4
      const p = await page('catalog', 'Все карты');
      for (const seg of ['estates', 'court', 'houses', 'bans', 'table']) { await vis(p, `[data-seg="${seg}"]`); let left = 1; for (let k = 0; k < 60 && left; k++) { await p.waitForTimeout(100); left = await p.evaluate(() => document.querySelectorAll('.catbody .lz').length); }
        const n = await p.evaluate(() => [document.querySelectorAll('.catbody .pslot').length, document.querySelectorAll('.catbody .pslot .pcw').length]); ok(`${d} · 4: «Все карты», ${seg} — дорисованы все`, !left && n[0] > 0 && n[0] === n[1], n.join('/')); }
      await p.context().close(); }

    { // 7
      const p = await open({ mods: ALL }); await p.click('[data-act="setup"]'); await p.waitForTimeout(300);
      const hs = await p.evaluate(() => [...document.querySelectorAll('.house:not(.off)')].map(x => x.dataset.h)), bad = [];
      for (const h of hs) { await vis(p, `[data-act="house-more"][data-h="${h}"]`); await p.waitForTimeout(60);
        const miss = await p.evaluate((h) => { const D = Engine.D, x = D.HOUSES[h], n = (s) => String(s).replace(/<[^>]+>/g, '').replace(/\p{Extended_Pictographic}|\uFE0F|[\s\u2060\u00ad\u00a0]/gu, ''), t = n(([...document.querySelectorAll('.scrim:not(.out) .sheet')].pop() || {}).innerText || ''), on = () => true;
          return [x.about, D.houseAbility(h, on), x.act.name, D.fxText(x.act.fx), ...x.estates.map(id => D.ESTATES[id].name)].filter(s => !t.includes(n(s))).map(s => s.slice(0, 40)); }, h); if (miss.length) bad.push(h + ': ' + miss.join('; ')); await p.keyboard.press('Escape'); await p.waitForTimeout(330); }
      ok(`${d} · 7: «Подробнее» — весь прежний текст, все Дома`, hs.length === 10 && !bad.length, bad.join(' | ').slice(0, 300) || `Домов ${hs.length}`);
      const over = await p.evaluate(() => [...document.querySelectorAll('.hcell')].filter(c => { const m = c.querySelector('.hmore'); if (!m) return false; const r = m.getBoundingClientRect(); return [...c.querySelectorAll('.ab')].some(a => a.getBoundingClientRect().bottom > r.top + 1) || r.height < 44; }).length); ok(`${d} · 7: кнопка «Подробнее» не на тексте, не ниже 44`, !over, String(over));
      await p.context().close(); }

    { // Б: итоги
      const p = await game({}); await p.evaluate(() => { __VD.S.winner = __VD.ME; __VD.redraw(); }); await p.waitForTimeout(500); await vis(p, '[data-act="results"]'); await p.waitForTimeout(500); await centered(p, 'Итоги'); await p.context().close(); }
    { // 5: сцена победы настоящая — победу объявляет движок; звук выключен — ни одного звука
      for (const motion of ['no-preference', 'reduce']) {
        const p = await game({ speed: 'fast', mods: ['lords', 'great'] }, motion);
        await p.evaluate(() => { window.__snd = 0; const A = window.AudioContext; if (A) for (const m of ['createOscillator', 'createBufferSource']) { const o = A.prototype[m]; A.prototype[m] = function () { window.__snd++; return o.apply(this, arguments); }; } });
        await p.click('.abar [data-act="roll"]'); let r = null;
        for (let k = 0; k < 120 && !r; k++) { await p.waitForTimeout(250);
          r = await p.evaluate(() => { const S = __VD.S, v = document.querySelector('.victory'); if (v) return { scene: 1, crown: !!v.querySelector('.vic-crown'), flags: v.querySelectorAll('.vic-flags i').length, snd: window.__snd };
            if (S.winner !== null && [...document.querySelectorAll('.page:not(.out)')].some(x => /Победа/.test(x.innerText))) return { scene: 0, snd: window.__snd };
            const e = [...document.querySelectorAll('[data-act="coin-all"],[data-act="step-ok"],[data-act="next"],.abar [data-act="end"]')].find(x => x.offsetParent !== null);
            if (e) { if (e.dataset.act === 'end') { const w = S.players[__VD.ME]; w.vassals = S.vRow.concat(S.vDeck).slice(0, 8); w.lords = S.lRow.concat(S.lDeck).slice(0, 4); w.greats = S.gRow.concat(S.gDeck).slice(0, 4); w.gold = 200; } e.click(); } return null; }); }
        ok(`${d} · 5: сцена победы ${motion === 'reduce' ? '— при «уменьшении движения» сразу итоги' : '— корона и 16 знамён'}, без звука`, r && !r.snd && (motion === 'reduce' ? !r.scene : r.scene && r.crown && r.flags === 16), JSON.stringify(r)); await p.context().close(); } }
    if (d === 'i15' || d === 'mac') for (const sp of ['fast', 'normal']) { // 9: одинаковые карты бота — одной группой, только на «Быстро»
      const p = await game({ speed: sp }, 'no-preference');
      const r = await p.evaluate(async () => { const w = (ms) => new Promise(r => setTimeout(r, ms)), out = [], seen = new Map(); await w(1500); let on = true;
        (async () => { while (on) { for (const e of document.querySelectorAll('.cpop')) seen.set(e, e.querySelector('.cp-t b').textContent + ' ' + ((e.querySelector('.cp-s') || {}).innerText || '')); await w(30); } })();
        const ids = Object.keys(Engine.D.COURT).filter(id => !Engine.D.COURT[id].bad), [A, B] = ids;
        for (const id of [A, A, A, B, A]) { __VD.ev('play', { p: 1, id, gold: 1, cards: 0 }); await w(130); }
        for (let k = 0; k < 100 && (k < 5 || document.querySelector('.cpop')); k++) await w(100); on = false;
        return { A: Engine.D.COURT[A].name, B: Engine.D.COURT[B].name, seen: [...seen.values()].map(x => x.replace(/\s+/g, ' ').trim()) }; });
      const n = r.seen.map(x => (x.startsWith(`«${r.A}»`) ? 'A' : x.startsWith(`«${r.B}»`) ? 'B' : '?') + ((x.match(/×(\d)/) || [])[1] || 1)).join(' ');
      ok(`${d} · 9: ${sp === 'fast' ? '«Быстро» — одинаковые карты подряд одной группой, порядок и счёт верны' : '«Обычно» — показ прежний'}`, sp === 'fast' ? n === 'A3 B1 A1' && /\+3/.test(r.seen[0]) : n === 'A1 A2 B1 A1', n + ' — ' + r.seen.join(' | ')); await p.context().close(); }
    ok(`${d}: ошибок нет`, !errs.length, [...new Set(errs)].join(' | '));
  };
  const which = process.argv[2] ? [process.argv[2]] : Object.keys(DEV);
  await Promise.all(which.map(d => run(d).catch(e => ok(`${d}: тест дошёл до конца`, false, e.message.split('\n')[0]))));
  console.log(res.sort((x, y) => x.slice(5).localeCompare(y.slice(5))).join('\n')); await b.close(); process.exit(res.some(x => x.startsWith('FAIL')) ? 1 : 0);
})();
