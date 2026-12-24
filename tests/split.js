// 11.0: модули на выбор — Вера, Осады, Шпионаж, Беды, Замыслы (Твердыни и «Придворные» убраны). 11.11: вместо спрятанной «Веры» — «Грехи».
// Экран «Новая партия»: пять переключателей; старые настройки («Вражда» = осады + шпионаж) — Осады, Шпионаж и Беды включены;
// партия с одними Бедами: проклятия и козни есть, карт шпионажа нет, Розы и Волков нет; фильтр «Все карты»;
// правила модулей; сохранение до 11.0 не продолжается (новая игра). iPhone 15. node split.js [file]
const { chromium } = require('playwright');
const SP = require('path').join(__dirname, '..', '.work') + '/';
const FILE = process.argv[2] || (SP + 'test-embed.html');
const SAVE_KEY = 'velikie-doma-save-v1', PREF_KEY = 'velikie-doma-prefs-v1';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  const p = await ctx.newPage(); p.setDefaultTimeout(5000);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const res = []; const ok = (name, cond, info) => res.push(`${cond ? 'OK ' : 'FAIL'} ${name}${info ? ' — ' + info : ''}`);
  // настройки и сохранение подкладываем до запуска страницы (#prefs= / #inject=)
  await p.addInitScript(([pk, sk]) => {
    const h = location.hash;
    const m1 = h.match(/#prefs=([^#]*)/), m2 = h.match(/#inject=([^#]*)/);
    try { if (m1) localStorage.setItem(pk, decodeURIComponent(m1[1])); if (m2) localStorage.setItem(sk, decodeURIComponent(m2[1])); } catch (e) {}
    if (m1 || m2) history.replaceState(null, '', location.pathname + location.search);
  }, [PREF_KEY, SAVE_KEY]);
  const home = async () => { await p.waitForSelector('#splash', { state: 'detached', timeout: 6000 }).catch(() => {}); await p.waitForTimeout(400); };
  const open = async (hash) => { await p.goto('about:blank'); await p.goto('file://' + FILE + (hash || '')); await home(); };
  const prefs = (o) => '#prefs=' + encodeURIComponent(JSON.stringify(Object.assign({ v2: 1, v3: 1, v10: 1, house: 'deer', opps: 1, seats: [{ type: 'bot', house: 'lion' }], speed: 'turbo', tut: 0, coins: false, sound: false, music: false }, o)));
  const modsOn = () => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.modlist .mod')].map(x => [x.dataset.k, x.classList.contains('on')])));

  // 1. старые настройки: «Вражда» (осады + шпионаж) без отметки v25 — включены все четыре модуля
  await open(prefs({ mods: ['lords', 'great', 'faith', 'sieges', 'spy'] }));
  await p.click('[data-act="setup"]'); await p.waitForTimeout(500);
  let m = await modsOn();
  ok('на экране восемь модулей: Грехи, Осады, Шпионаж, Беды, Замыслы, Странники, Аномалии, Открытия (11.7; 11.11: «Грехи» вместо спрятанной «Веры»)', Object.keys(m).join(',') === 'sins,sieges,spy,bad,court,wand,anom,disc', Object.keys(m).join(','));
  ok('старые настройки с «Враждой» — Осады, Шпионаж и Беды включены; с «Верой» — «Грехи» (11.11)', m.sieges && m.spy && m.bad && m.sins && !m.court, JSON.stringify(m));

  // 2. оставить только Беды (и Грехи): выключаем Осады и Шпионаж
  for (const k of ['sieges', 'spy']) { await p.click(`.modlist .mod[data-k="${k}"]`); await p.waitForTimeout(150); }
  m = await modsOn();
  ok('переключатели работают по одному: остались Грехи и Беды', m.bad && m.sins && !m.sieges && !m.spy, JSON.stringify(m));
  // недоступные Дома остаются в списке, но серые и не нажимаются
  const hs = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.houses .house')].map(x => [x.dataset.h, x.classList.contains('off') && x.disabled])));
  ok('без Шпионажа Дом Розы недоступен, без Осад — Дом Волка; Олени доступны', hs.rose && hs.wolf && !hs.deer, JSON.stringify(hs));
  await p.click('[data-act="start"]'); await p.waitForTimeout(1500);
  const g = await p.evaluate(() => { const S = window.__VD.S; const gone = [...(S.destroyed || []), ...(S.bedaGone || [])], est = [...S.estateDeck, ...S.estateRow, ...gone.filter(x => DATA.ESTATES[x])], court = [...S.courtDeck, ...S.courtRow, ...gone.filter(x => DATA.COURT[x])]; /* 11.3: беды из раскладки — уже из игры */ return { mod: S.mod, curses: new Set(est.filter(x => DATA.ESTATES[x].t === 'bad')).size, cursesN: est.filter(x => DATA.ESTATES[x].t === 'bad').length, badN: S.badN, relic: est.includes('cursedrelic'), wall: est.includes('wall'), schemes: court.filter(x => DATA.COURT[x].scheme).length, spyCards: court.filter(x => ['blackmailer', 'courtesan', 'agitator', 'recruiter'].includes(x)).length, holds: S.holdDeck.length + S.holdRow.length }; });
  ok('партия с Бедами (и Грехами): 6 проклятий, каждого по badN копий (11.24) — «Проклятой реликвии» нет (она с «Верой», 11.11), козни, Каменная стена; шпионов нет, твердынь нет', g.mod.bad && !g.mod.spy && g.curses === 6 && g.cursesN === 6 * (g.badN || 1) && !g.relic && g.wall && g.schemes > 0 && g.spyCards === 0 && g.holds === 0, JSON.stringify(Object.assign({}, g, { mod: undefined })));
  // 3. «Все карты»: в фильтре по наборам — четыре бывшие части «Вражды»
  await p.evaluate(() => { const m = [...document.querySelectorAll('[data-act="menu"]')].find(x => x.offsetParent !== null); if (m) m.click(); }); await p.waitForTimeout(400);
  await p.evaluate(() => { const c = [...document.querySelectorAll('[data-m="catalog"]')].find(x => x.offsetParent !== null); if (c) c.click(); }); await p.waitForTimeout(700); await p.waitForFunction(() => !document.querySelector('.catbody .lz'), null, { timeout: 15000 });
  const sets = await p.evaluate(() => { const pg = [...document.querySelectorAll('.page')].pop(); return pg ? pg.innerText.replace(/\s+/g, ' ') : ''; });
  ok('«Все карты»: кнопки «Осады», «Шпионаж», «Беды»', /Осады/.test(sets) && /Шпионаж/.test(sets) && /Беды/.test(sets), sets.slice(0, 160));
  await p.evaluate(() => { for (const s of document.querySelectorAll('.page, .scrim')) if (s.close) s.close(); }); await p.waitForTimeout(300);
  // 4. правила: у Осад, Шпионажа и Бед свои страницы
  const pages = await p.evaluate(() => [...document.querySelectorAll('[data-mr]')].map(x => x.dataset.mr).join(','));
  await p.evaluate(() => { const m = [...document.querySelectorAll('[data-act="menu"]')].find(x => x.offsetParent !== null); if (m) m.click(); }); await p.waitForTimeout(400);
  await p.evaluate(() => { const r = [...document.querySelectorAll('[data-m="rules"]')].find(x => x.offsetParent !== null); if (r) r.click(); }); await p.waitForTimeout(700);
  const mr = await p.evaluate(() => [...document.querySelectorAll('.page [data-mr]')].map(x => x.dataset.mr).join(','));
  ok('правила: страницы модулей Осады, Шпионаж, Беды; Твердынь нет', !mr.split(',').includes('holds') && ['sieges', 'spy', 'bad'].every(k => mr.split(',').includes(k)), mr || pages);
  await p.evaluate(() => { const x = document.querySelector('.page [data-mr="bad"]'); if (x) x.click(); }); await p.waitForTimeout(700);
  const badPage = await p.evaluate(() => { const pg = [...document.querySelectorAll('.page')].pop(); return pg ? pg.innerText.replace(/\s+/g, ' ') : ''; });
  ok('страница «Беды»: проклятия, козни, не покупаются — бьют при открытии', /Беды/.test(badPage) && /проклят/i.test(badPage) && /козни/i.test(badPage) && /не покупают/.test(badPage) && /открыл/.test(badPage), badPage.slice(0, 140));

  // 5. сохранение до 11.0 (без rv: 11) — новая игра, продолжить нельзя
  await open(prefs({ mods: ['lords', 'great', 'faith', 'sieges', 'spy'], v25: 1 }));
  await p.click('[data-act="setup"]'); await p.waitForTimeout(300); await p.click('[data-act="start"]');
  let s0 = null; for (let i = 0; i < 40 && !s0; i++) { s0 = await p.evaluate((k) => localStorage.getItem(k), SAVE_KEY); if (!s0) await p.waitForTimeout(150); }
  ok('новая партия сохраняется с отметкой 11.0', s0 && JSON.parse(JSON.parse(s0).S).rv === 11, s0 ? String(JSON.parse(JSON.parse(s0).S).rv) : 'нет');
  const old = () => { const x = JSON.parse(s0), S = JSON.parse(x.S); delete S.rv; x.S = JSON.stringify(S); return JSON.stringify(x); };
  await open('#inject=' + encodeURIComponent(old()));
  const cont = await p.evaluate(() => !!document.querySelector('[data-act="continue"]'));
  ok('сохранение до 11.0: «Продолжить» нет', !cont);
  ok('ошибок страницы нет', !errs.length, errs.join(' | '));
  console.log(res.join('\n'));
  await b.close();
})();
