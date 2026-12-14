// 11.22: игра по Wi‑Fi без интернета (src/p2p.js) — хозяин (iPhone 15) и гость (iPad mini) в двух браузерах, без брокеров.
// Знакомство кодом текстом (камера в тесте ничего не видит), партия, обрыв и «Соединить заново», QR-код читается.
// Отдельно: камера (поддельная, показывает QR-код приглашения) — гость читает код камерой. node wifi.js
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), SP = path.join(ROOT, '.work', 'wifi') + '/';
fs.mkdirSync(SP, { recursive: true });
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p === '/') p = '/index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/javascript' }); r.end(fs.readFileSync(f));
});
// кадр для поддельной камеры: QR-код в формате y4m (I420), 640×480
function y4m(file, text) {
  const qrcode = require(path.join(ROOT, 'src', 'vendor', 'qrcode.js'));
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const W = 640, H = 480, n = q.getModuleCount(), s = Math.floor(400 / (n + 8)), x0 = Math.floor((W - s * n) / 2), y0 = Math.floor((H - s * n) / 2);
  const Y = Buffer.alloc(W * H, 235), UV = Buffer.alloc(W * H / 2, 128);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) for (let dy = 0; dy < s; dy++) Y.fill(16, (y0 + y * s + dy) * W + x0 + x * s, (y0 + y * s + dy) * W + x0 + x * s + s);
  const fr = Buffer.concat([Buffer.from('FRAME\n'), Y, UV]);
  fs.writeFileSync(file, Buffer.concat([Buffer.from(`YUV4MPEG2 W${W} H${H} F10:1 Ip A1:1 C420jpeg\n`), fr, fr, fr]));
}
const PREF = (house, seats) => ({ v2: 1, v3: 1, v10: 1, house, seats, opps: 1, speed: 'turbo', mods: ['lords'], coins: false, sound: false, music: false });
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const URLS = `http://localhost:${srv.address().port}/`;
  const res = []; const ok = (n, v, x) => res.push((v ? 'OK  ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const mk = async (name, prefs, vp) => {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce', permissions: ['camera'] });
    const p = await ctx.newPage(); p.setDefaultTimeout(4000);
    p.errs = []; p.on('pageerror', e => p.errs.push(name + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|WebSocket/.test(m.text())) p.errs.push(name + ' console: ' + m.text().slice(0, 200)); });
    await p.addInitScript((prefs) => { window.PRETENDENTY_NET = { brokers: ['ws://127.0.0.1:9'] }; try { localStorage.setItem('velikie-doma-prefs-v1', JSON.stringify(prefs)); } catch (e) {} }, prefs);
    await p.goto(URLS); await p.waitForSelector('#splash', { state: 'detached', timeout: 8000 }).catch(() => {});
    return p;
  };
  const host = await mk('хозяин', PREF('deer', [{ type: 'remote', house: 'random' }]), { width: 393, height: 852 });
  const guest = await mk('гость', PREF('owl', [{ type: 'bot', house: 'random' }]), { width: 744, height: 1133 });
  const st = (p) => p.evaluate(() => { const V = window.__VD, S = V.S; if (!S) return null; return { gid: S.gid, me: V.ME, cur: S.cur, round: S.round, my: V.isMyTurn(), gold: S.players.map(q => q.gold), wifi: V.wifi.on }; });
  const play = (p) => p.evaluate(() => {
    const vis = (el) => el && el.offsetParent !== null && !el.disabled, q = (s) => [...document.querySelectorAll(s)].filter(vis);
    const V = window.__VD, S = V.S; if (!S || S.winner !== null) return 'over';
    const sh = [...document.querySelectorAll('.scrim:not(.out)')].pop();
    if (sh) { const o = [...sh.querySelectorAll('[data-v]')].filter(vis); if (o.length) { o[0].click(); return 'sheet'; } const bt = [...sh.querySelectorAll('button.primary')].filter(vis)[0] || [...sh.querySelectorAll('[data-close]')].filter(vis)[0]; if (bt) bt.click(); return 'sheet'; }
    const cc = q('.board [data-act="coin-card"]'); if (cc.length) { cc[0].click(); return 'coin'; }
    for (const a of ['coin-all', 'step-ok', 'adj-ok', 'next']) { const el = q(`[data-act="${a}"]`)[0]; if (el) { el.click(); return a; } }
    if (!V.isMyTurn() || V.busy) return 'wait';
    const me = S.players[V.ME];
    if (!me.turn.rolled) { const r = q('.abar [data-act="roll"]'); if (r.length) { r[r.length - 1].click(); return 'roll'; } return 'wait'; }
    if (V.drawer) { q('.drawer [data-act="drawer-close"]')[0].click(); return 'close'; }
    const e = q('.abar [data-act="end"]')[0]; if (e) { e.click(); return 'end'; } return 'wait';
  });
  const both = async (until, max = 1500) => { for (let it = 0; it < max; it++) { await play(host); await play(guest); const s = await st(host); if (s && await until(s)) return s; await host.waitForTimeout(25); } return st(host); };
  const txt = (p, sel) => p.evaluate((sel) => { const t = [...document.querySelectorAll(sel)].filter(x => x.readOnly).pop(); return t ? t.value : ''; }, sel);
  const sheetOpen = (p) => p.evaluate(() => !!document.querySelector('.scrim:not(.out) .wifisheet, .scrim:not(.out).wifisheet, .wifisheet'));
  // знакомство кодом текстом: хозяин → приглашение, гость → ответ, хозяин → соединить
  async function handshake(guestFirst) {
    await host.waitForSelector('.wifisheet .wqr', { timeout: 10000 });
    await host.click('.wifisheet [data-w="text"]'); await host.waitForTimeout(200);
    const inv = await txt(host, '.wifisheet .wtxt');
    if (guestFirst) await guestFirst();
    await guest.waitForSelector('.wifisheet [data-w="text"]', { timeout: 6000 });
    await guest.click('.wifisheet [data-w="text"]'); await guest.waitForTimeout(150);
    await guest.fill('.wifisheet [data-w-in]', inv); await guest.click('.wifisheet [data-w="paste-go"]');
    await guest.waitForSelector('.wifisheet .wqr', { timeout: 10000 });
    await guest.click('.wifisheet [data-w="text2"]'); await guest.waitForTimeout(150);
    const ans = await txt(guest, '.wifisheet .wtxt');
    await host.fill('.wifisheet [data-w-in]', ans); await host.click('.wifisheet [data-w="paste-go"]');
    let t = 0; for (; t < 60; t++) { if (await host.evaluate(() => window.__VD.wifi.on) && await guest.evaluate(() => window.__VD.wifi.on)) break; await host.waitForTimeout(200); }
    return { inv, ans, ms: t * 200 };
  }

  // 1. хозяин: «Играть вдвоём» → «По Wi‑Fi без интернета» → «Создать» → «Создать — по Wi‑Fi»
  await host.click('[data-act="duo"]'); await host.waitForTimeout(350);
  const opts = await host.evaluate(() => [...document.querySelectorAll('.scrim:not(.out) .opt')].map(b => b.dataset.f));
  ok('в «Играть вдвоём» есть «По Wi‑Fi без интернета»', opts.includes('wifi'), opts.join(','));
  await host.click('.scrim:not(.out) [data-f="wifi"]'); await host.waitForTimeout(450);
  await host.click('.scrim:not(.out) [data-f="create"]'); await host.waitForTimeout(450);
  const startT = await host.evaluate(() => (document.querySelector('[data-act="start"]') || {}).innerText || '');
  ok('кнопка «Создать — по Wi‑Fi»', /Wi‑Fi/.test(startT), startT);
  await host.click('[data-act="start"]'); await host.waitForTimeout(400);
  await host.waitForSelector('.wifisheet .wqr', { timeout: 10000 });
  await host.screenshot({ path: SP + 'host-qr-i15.png' });
  // 2. гость: «Играть вдвоём» → «По Wi‑Fi» → «Войти»
  const hs = await handshake(async () => {
    await guest.click('[data-act="duo"]'); await guest.waitForTimeout(350);
    await guest.click('.scrim:not(.out) [data-f="wifi"]'); await guest.waitForTimeout(450);
    await guest.click('.scrim:not(.out) [data-f="enter"]'); await guest.waitForTimeout(800);
    await guest.screenshot({ path: SP + 'guest-cam-mini.png' });
  });
  ok('коды короткие (QR читается легко)', hs.inv.length < 400 && hs.ans.length < 400, `приглашение ${hs.inv.length}, ответ ${hs.ans.length} знаков`);
  ok('соединились напрямую', await host.evaluate(() => window.__VD.wifi.on) === 1 && await guest.evaluate(() => window.__VD.wifi.on) === 1, `за ${hs.ms} мс`);
  await host.waitForTimeout(1500);
  // гость входит в комнату сообщением по новому каналу: под нагрузкой оно приходит не сразу — ждём кнопку до 10 с
  for (let k = 0; k < 50 && !(await host.evaluate(() => { const b = document.querySelector('[data-act="lobby-start"]'); return !!b && !b.disabled; })); k++) await host.waitForTimeout(200);
  ok('окна Wi‑Fi закрылись сами', !(await sheetOpen(host)) && !(await sheetOpen(guest)));
  const lob = await host.evaluate(() => (document.querySelector('.lobby') || {}).innerText || '');
  ok('хозяин: в комнате гость, «Начать партию» доступна', await host.evaluate(() => { const b = document.querySelector('[data-act="lobby-start"]'); return !!b && !b.disabled; }), lob.replace(/\s+/g, ' ').slice(0, 160));
  await host.screenshot({ path: SP + 'host-lobby-i15.png' }); await guest.screenshot({ path: SP + 'guest-lobby-mini.png' });
  // 3. партия
  await host.click('[data-act="lobby-start"]'); await host.waitForTimeout(1500);
  const s2 = await both(async (s) => s.round >= 3);
  const g2 = await st(guest);
  ok('партия по Wi‑Fi идёт: 3-й круг, стол у гостя тот же', s2 && s2.round >= 3 && g2 && g2.gid === s2.gid && g2.me !== s2.me, JSON.stringify([s2, g2]));
  await guest.screenshot({ path: SP + 'guest-game-mini.png' });
  // 4. обрыв и «Соединить заново»
  await host.evaluate(() => window.__VD.wifi.drop()); await host.waitForTimeout(1500);
  const offG = await guest.evaluate(() => window.__VD.wifi.on);
  ok('обрыв: связь пропала у обоих', await host.evaluate(() => window.__VD.wifi.on) === 0 && offG === 0, `гость ${offG}`);
  await host.click('.board .netb'); await host.waitForTimeout(500);
  const nst = await host.evaluate(() => (document.querySelector('.netsheet') || {}).innerText || '');
  ok('лист «Связь»: Wi‑Fi и «Соединить по Wi‑Fi»', /Wi‑Fi/.test(nst) && /Соединить по Wi‑Fi/.test(nst), nst.replace(/\s+/g, ' ').slice(0, 160));
  await host.click('.netsheet [data-nf="re"]'); await host.waitForTimeout(400);
  const hs2 = await handshake(async () => { await guest.evaluate(() => window.__VD.wifi.relink()); await guest.waitForTimeout(600); });
  ok('«Соединить заново» — связь вернулась', await host.evaluate(() => window.__VD.wifi.on) === 1 && await guest.evaluate(() => window.__VD.wifi.on) === 1, `за ${hs2.ms} мс`);
  await host.waitForTimeout(1200);
  const s3 = await both(async (s) => s.round >= s2.round + 2);
  const g3 = await st(guest);
  ok('после «Соединить заново» партия продолжается, та же', s3 && g3 && s3.gid === s2.gid && g3.gid === s2.gid && s3.round >= s2.round + 2 && JSON.stringify(s3.gold) === JSON.stringify(g3.gold), JSON.stringify([s3 && s3.round, g3 && g3.round]));
  // 5. QR-код: нарисованный читается обратно
  const qrOk = await host.evaluate(async (t) => {
    const svg = window.__VD.wifi.qr(t), img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await img.decode();
    const c = document.createElement('canvas'); c.width = c.height = 360; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 360, 360);
    return window.__VD.wifi.read(x.getImageData(0, 0, 360, 360)) === t;
  }, hs.inv);
  ok('QR-код приглашения читается обратно (jsQR)', qrOk);
  ok('ошибок на страницах нет', !host.errs.length && !guest.errs.length, [...host.errs, ...guest.errs].slice(0, 3).join(' | '));
  await b.close();

  // 6. камера: поддельная камера показывает QR-код приглашения — гость читает его сам и показывает QR-ответ
  const b2 = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const hctx = await b2.newContext({ viewport: { width: 393, height: 852 }, permissions: ['camera'] }); const hp = await hctx.newPage();
  await hp.addInitScript(() => { try { localStorage.setItem('velikie-doma-prefs-v1', JSON.stringify({ v2: 1, v3: 1, v10: 1, house: 'deer', seats: [{ type: 'remote', house: 'random' }], speed: 'turbo', mods: ['lords'] })); } catch (e) {} });
  await hp.goto(URLS); await hp.waitForSelector('#splash', { state: 'detached', timeout: 8000 }).catch(() => {});
  await hp.click('[data-act="duo"]'); await hp.waitForTimeout(350); await hp.click('.scrim:not(.out) [data-f="wifi"]'); await hp.waitForTimeout(450); await hp.click('.scrim:not(.out) [data-f="create"]'); await hp.waitForTimeout(450);
  await hp.click('[data-act="start"]'); await hp.waitForSelector('.wifisheet .wqr', { timeout: 10000 });
  await hp.click('.wifisheet [data-w="text"]'); await hp.waitForTimeout(200);
  const inv = await hp.evaluate(() => [...document.querySelectorAll('.wifisheet .wtxt')].find(x => x.readOnly).value);
  y4m(SP + 'cam.y4m', inv);
  const b3 = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + SP + 'cam.y4m'] });
  const gctx = await b3.newContext({ viewport: { width: 744, height: 1133 }, permissions: ['camera'] }); const gp = await gctx.newPage(); const gerr = []; gp.on('pageerror', e => gerr.push(e.message));
  await gp.goto(URLS); await gp.waitForSelector('#splash', { state: 'detached', timeout: 8000 }).catch(() => {});
  await gp.click('[data-act="duo"]'); await gp.waitForTimeout(350); await gp.click('.scrim:not(.out) [data-f="wifi"]'); await gp.waitForTimeout(450); await gp.click('.scrim:not(.out) [data-f="enter"]');
  const seen = await gp.waitForSelector('.wifisheet .wqr', { timeout: 15000 }).then(() => true, () => false);
  await gp.screenshot({ path: SP + 'guest-answer-mini.png' });
  ok('камера: гость прочитал QR-код приглашения и показал QR-код ответа', seen, gerr.join(' | '));
  await b2.close(); await b3.close(); srv.close();
  console.log(res.join('\n'));
  const bad = res.filter(r => r.startsWith('FAIL')).length;
  console.log(bad ? `не прошли: ${bad}` : 'все прошли'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
