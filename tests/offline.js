// 11.21: игра без интернета (service worker sw.js). node offline.js
// Сайт — корень репозитория на localhost (service worker разрешён только на https и localhost).
// 1) первый запуск с интернетом — игра сохранилась на устройстве, тост и «Проверка устройства»;
// 2) сеть выключена — игра и «Учебник» открываются; «Играть вдвоём» предлагает одно устройство;
//    партия на одном устройстве идёт (экран «передайте устройство») — iPhone 15 и iPad mini;
// 3) проверка обновлений (?upd) идёт мимо памяти; сеть вернулась — игра открывается из памяти сразу, не дожидаясь сайта;
// 4) 11.35: новая версия скачивается в фоне — и во время партии; включается на главном экране сама и без загрузки с сайта;
//    сайт, где sw.js уже новый, а страница ещё старая, ничего не ломает; на итогах — кнопка «уже скачана».
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), SP = path.join(ROOT, '.work', 'offline') + '/';
fs.mkdirSync(SP, { recursive: true });
const B0 = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').match(/name="pretendenty-build" content="([^"]+)"/)[1];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const hits = { page: 0, upd: 0, sw: 0 };
const rel = { page: B0, sw: B0 }; // какую сборку «выложили»: страница и service worker могут обновиться не одновременно
const swap = (buf, b) => (b === B0 ? buf : Buffer.from(buf.toString('utf8').split(B0).join(b)));
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  let p = decodeURIComponent(u.pathname); if (p === '/') p = '/index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  if (p === '/index.html') { if (u.searchParams.has('upd')) hits.upd++; else hits.page++; }
  if (p === '/sw.js') hits.sw++;
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' });
  const body = fs.readFileSync(f); r.end(p === '/index.html' ? swap(body, rel.page) : p === '/sw.js' ? swap(body, rel.sw) : body);
});
const DEV = { i15: { viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true }, mini: { viewport: { width: 744, height: 1133 }, isMobile: true, hasTouch: true } };
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const URLS = `http://localhost:${srv.address().port}/`;
  const res = []; const ok = (n, v, x) => res.push((v ? 'OK  ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
  const b = await chromium.launch();
  for (const [dn, dev] of Object.entries(DEV)) {
    const ctx = await b.newContext({ ...dev, deviceScaleFactor: 1 });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => {
      try { localStorage.setItem('pretendenty-swtest', '1'); if (!localStorage.getItem('velikie-doma-prefs-v1')) localStorage.setItem('velikie-doma-prefs-v1', JSON.stringify({ v2: 1, v3: 1, v10: 1, house: 'deer', opps: 1, speed: 'fast', mods: ['lords'], tut: 0, coins: false, sound: false, music: false })); } catch (e) {}
      window.__toasts = []; document.addEventListener('DOMContentLoaded', () => new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.classList && n.classList.contains('toast')) window.__toasts.push(n.innerText); }).observe(document.body, { childList: true, subtree: true }));
    });
    const ready = () => p.waitForSelector('#splash', { state: 'detached', timeout: 15000 }).catch(() => {});
    // 1. первый запуск с интернетом
    await p.goto(URLS); await ready();
    let st = null;
    for (let i = 0; i < 60; i++) { st = await p.evaluate(async () => { const ks = await caches.keys(); for (const k of ks) { const c = await caches.open(k); const n = (await c.keys()).length; if (await c.match('./')) return { k, n }; } return null; }); if (st) break; await p.waitForTimeout(250); }
    ok(`${dn}: игра сохранилась на устройстве (память сборки ${B0})`, st && st.k === 'pretendenty-' + B0 && st.n >= 3, JSON.stringify(st));
    for (let i = 0; i < 40; i++) { if (await p.evaluate(() => (window.__toasts || []).some(t => /сохранена\sна\sустройстве/.test(t)))) break; await p.waitForTimeout(250); }
    ok(`${dn}: показан тост «Игра сохранена на устройстве»`, await p.evaluate(() => (window.__toasts || []).some(t => /сохранена\sна\sустройстве/.test(t))), await p.evaluate(() => (window.__toasts || []).join(' | ')));
    // 3a. проверка обновлений — мимо памяти, прямо на сайт
    const u0 = hits.upd; await p.evaluate(() => window.__VD.upd.check()); await p.waitForTimeout(1500);
    ok(`${dn}: проверка обновлений идёт на сайт, а не в память`, hits.upd > u0 && await p.evaluate(() => /новее нет/.test(window.__VD.upd.last)), `${hits.upd - u0} · ${await p.evaluate(() => window.__VD.upd.last)}`);
    // 2. без интернета
    await ctx.setOffline(true);
    const pg0 = hits.page;
    await p.reload(); await ready(); await p.waitForTimeout(600);
    ok(`${dn}: без интернета игра открылась (главный экран)`, hits.page === pg0 && await p.evaluate(() => !!document.querySelector('[data-act="duo"]')), `запросов к сайту ${hits.page - pg0}`);
    ok(`${dn}: без интернета — та же сборка`, await p.evaluate(() => window.__VD.upd.build) === B0);
    // «Проверка устройства»
    await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^\s*\S*\s*Настройки\s*$/.test(x.textContent)); if (b) b.click(); }); await p.waitForTimeout(600);
    await p.evaluate(() => { const b = document.querySelector('.page.settings [data-set="check"]'); if (b) b.click(); }); await p.waitForTimeout(2600);
    const ctext = await p.evaluate(() => (document.querySelector('.chk-sum') || {}).innerText || '');
    ok(`${dn}: «Проверка устройства» — «Работает без интернета»`, /Работает без интернета/.test(ctext), ctext.replace(/\s+/g, ' ').slice(0, 200));
    await p.screenshot({ path: SP + `check-${dn}.png` });
    // «Играть вдвоём» без интернета
    await p.reload(); await ready(); await p.waitForTimeout(400);
    const sub = await p.evaluate(() => (document.querySelector('[data-act="duo"] small') || {}).innerText || '');
    ok(`${dn}: на главном без интернета «Играть вдвоём» — «на одном устройстве»`, /нет интернета/.test(sub), sub);
    await p.click('[data-act="duo"]'); await p.waitForTimeout(500);
    const duo = await p.evaluate(() => { const os = [...document.querySelectorAll('.sheet [data-f]')].filter(b => b.classList.contains('opt')); return { order: os.map(b => b.dataset.f), dis: os.filter(b => b.disabled).map(b => b.dataset.f), note: /Нет интернета/.test((document.querySelector('.sheet') || {}).innerText || '') }; });
    ok(`${dn}: «Играть вдвоём» без интернета — первым «На одном устройстве», сеть недоступна`, duo.order[0] === 'hot' && duo.dis.includes('host') && duo.dis.includes('join') && duo.note, JSON.stringify(duo));
    await p.screenshot({ path: SP + `duo-${dn}.png` });
    await p.click('.sheet [data-f="hot"]'); await p.waitForTimeout(500);
    await p.click('[data-act="start"]');
    let cover = false;
    for (let i = 0; i < 200; i++) { cover = await p.evaluate(() => { const c = document.getElementById('cover'); return !!c && !c.hidden && !!c.querySelector('[data-act="cover-ok"]'); }); if (cover || await p.evaluate(() => window.__VD.isMyTurn())) break; await p.waitForTimeout(100); }
    const seats = await p.evaluate(() => window.__VD.S && window.__VD.S.players.length);
    if (cover) { await p.screenshot({ path: SP + `cover-${dn}.png` }); await p.click('[data-act="cover-ok"]'); }
    for (let i = 0; i < 300; i++) { if (await p.evaluate(() => window.__VD.isMyTurn() && !window.__VD.busy)) break; await p.waitForTimeout(100); }
    ok(`${dn}: без интернета партия вдвоём на одном устройстве началась`, seats === 2 && await p.evaluate(() => window.__VD.isMyTurn()), `игроков ${seats}, экран передачи ${cover}`);
    await p.screenshot({ path: SP + `game-${dn}.png` });
    // «Учебник» без интернета
    const t = await ctx.newPage(); await t.goto(URLS + 'tutorial.html').catch(() => {}); await t.waitForTimeout(800);
    const tut = await t.evaluate(async () => { const im = [...new Set([...document.images].map(i => i.src).filter(s => /tutorial\//.test(s)))]; let okn = 0; for (const s of im) { try { const r = await fetch(s); if (r.ok && (await r.blob()).size > 1000) okn++; } catch (e) {} } return { h: (document.querySelector('h1') || {}).innerText || '', n: im.length, okn }; }).catch(e => ({ err: e.message }));
    ok(`${dn}: «Учебник» открывается без интернета, снимки на месте`, tut.h && tut.n > 0 && tut.okn === tut.n, JSON.stringify(tut));
    await t.close();
    // 3b. сеть вернулась — игра открывается из памяти, сайт спрашиваем только про новую версию
    await ctx.setOffline(false);
    const pg1 = hits.page, u1 = hits.upd; const t0 = Date.now(); await p.goto(URLS); await ready(); const ms = Date.now() - t0;
    for (let i = 0; i < 40 && hits.upd === u1; i++) await p.waitForTimeout(200);
    ok(`${dn}: с интернетом игра открывается из памяти, проверка обновлений — на сайт`, hits.page === pg1 && hits.upd > u1, `${ms} мс, страниц с сайта ${hits.page - pg1}, проверок ${hits.upd - u1}`);
    // 4. обновление в фоне
    if (dn === 'i15') {
      const mem = () => p.evaluate(async () => (await caches.keys()).filter(k => k.startsWith('pretendenty-')).map(k => k.slice(12)));
      const st1 = () => p.evaluate(() => ({ build: __VD.upd.build, ready: __VD.upd.ready, last: __VD.upd.last, bar: (document.getElementById('updbar') || {}).innerText || '', game: !!__VD.S }));
      const until = async (fn, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) { /* идёт переход */ } await p.waitForTimeout(200); } return false; };
      const V2 = '12.0·aaaa1111', V3 = '12.1·bbbb2222', V4 = '12.2·cccc3333';
      await p.click('[data-act="setup"]'); await p.waitForTimeout(400); await p.click('[data-act="start"]');
      await until(() => p.evaluate(() => window.__VD.isMyTurn() && !window.__VD.busy));
      const gid = await p.evaluate(() => { window.__same = 1; return window.__VD.S.gid || 1; });
      rel.sw = V2; // sw.js на сайте уже новый, страница ещё старая
      await p.evaluate(async () => { try { await (await navigator.serviceWorker.getRegistration()).update(); } catch (e) {} }); await p.waitForTimeout(2500);
      let m = await mem();
      ok('сайт обновился наполовину — остаётся прежняя версия', m.length === 1 && m[0] === B0, JSON.stringify(m));
      rel.page = V2; const pg2 = hits.page;
      await p.evaluate(() => { window.__VD.upd.check(); });
      const got = await until(async () => { const x = await mem(); return x.length === 1 && x[0] === V2; });
      await p.waitForTimeout(1500); let s1 = await st1();
      ok('во время партии новая версия скачалась в фоне, партия идёт дальше, на экране тихо', got && s1.build === B0 && s1.ready === V2 && s1.game && !s1.bar && await p.evaluate(() => window.__same === 1), JSON.stringify(s1));
      await p.evaluate(() => { const V = window.__VD; V.S.winner = V.ME; V.redraw(); }); await p.waitForTimeout(900); s1 = await st1();
      ok('итоги: «Вышла версия 12.0 · уже скачана», кнопка', /Вышла версия 12\.0/.test(s1.bar) && /уже скачана/.test(s1.bar), s1.bar.replace(/\s+/g, ' '));
      await ctx.setOffline(true); await p.click('#updbar [data-upd="go"]'); // включается даже без сети: всё уже на устройстве
      const sw2 = await until(async () => (await st1()).build === V2);
      ok('кнопка включает скачанную версию и без интернета', sw2 && hits.page === pg2, `страниц с сайта ${hits.page - pg2}`);
      await ctx.setOffline(false); await ready();
      rel.sw = rel.page = V3; await until(() => p.evaluate(() => !!document.querySelector('[data-act="duo"]')));
      await p.evaluate(() => { window.__VD.upd.check(); });
      const sw3 = await until(async () => (await st1()).build === V3, 20000);
      ok('главный экран: новая версия скачалась и включилась сама, без загрузки страницы с сайта', sw3 && hits.page === pg2, `страниц с сайта ${hits.page - pg2}`);
      // открыта другая страница игры — не перебиваем
      await ready(); rel.sw = rel.page = V4; await p.waitForTimeout(500); await p.click('[data-act="rules"]'); await p.waitForTimeout(400);
      await p.evaluate(() => { window.__VD.upd.check(); }); await until(async () => (await st1()).ready === V4); await p.waitForTimeout(5500);
      ok('открыты правила — ждём, не перезагружаем', (await st1()).build === V3);
      await p.click('.page [data-close]'); const sw4 = await until(async () => (await st1()).build === V4);
      ok('правила закрыли — новая версия включилась', sw4);
      rel.sw = rel.page = B0;
    }
    ok(`${dn}: ошибок на странице нет`, errs.length === 0, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }
  // без интернета на самом первом запуске — не сохраняемся молча (тут проверяем, что выключенный режим не ломает страницу без service worker)
  const c2 = await b.newContext(DEV.i15); const p2 = await c2.newPage(); const e2 = []; p2.on('pageerror', e => e2.push(e.message));
  await p2.goto(URLS); await p2.waitForSelector('#splash', { state: 'detached', timeout: 15000 }).catch(() => {}); await p2.waitForTimeout(800);
  const reg2 = await p2.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length);
  ok('без отметки теста на localhost service worker не ставится (как на file:// и в тестах)', reg2 === 0 && e2.length === 0, `${reg2} ${e2.join(' | ')}`);
  await c2.close();
  await b.close(); srv.close();
  console.log(res.join('\n'));
  const bad = res.filter(r => r.startsWith('FAIL')).length;
  console.log(bad ? `не прошли: ${bad}` : 'все прошли'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
