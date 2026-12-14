// Таблица FIT для карт в игре (src/pcards.js): во сколько раз ужать текст эффектов карты, чтобы он поместился.
// Рисунок карты сам уступает место тексту (34,3 → 25 мм), поэтому в таблицу попадают только самые плотные карты.
// Меряем в странице игры (шрифты Lora и Inter), со всеми модулями, на тех же ширинах, что и tests/cardfit.js;
// для каждой карты берём самое маленькое k по всем ширинам. Строже, чем cardfit: низ карты (плашка набора, цена)
// не должен заходить в нижнее поле панели; запас на разницу шрифтов Safari и Chromium — тот же, что в cardfit (поле больше на 0,2 мм карты).
// Вторая таблица — NM_FIT (src/ui.js): во сколько раз уменьшить название на плитке рынка и карте руки, чтобы длинное слово
// не обрезалось по краям. Пропорции плитки одинаковы на всех экранах (шрифт задан от её ширины), поэтому меряем в базовом размере.
//   node tests/fit.js           — показать таблицы и чем они отличаются от нынешних
//   node tests/fit.js --write   — записать таблицы в src/pcards.js и src/ui.js (потом npm run build и node tests/cardfit.js)
//   node tests/fit.js --report  — ничего не подбирать: какие карты сейчас не помещаются и на сколько
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const FILE = path.join(ROOT, '.work', 'test-embed.html');
const WRITE = process.argv.includes('--write'), REPORT = process.argv.includes('--report');
const KMIN = 0.7; // ниже текст уже мелкий: такую карту надо сокращать, а не ужимать
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + FILE); await p.waitForSelector('#splash', { state: 'detached', timeout: 6000 }).catch(() => {});
  const res = await p.evaluate(async ({ KMIN, REPORT }) => {
    await document.fonts.ready;
    const D = DATA, PC = PCards; // глобальные имена сборки (не свойства window)
    const fonts = document.fonts.check('16px Lora') && document.fonts.check('600 16px Inter');
    const list = [
      ...Object.keys(D.ESTATES).map(id => ['estate', id]),
      ...Object.keys(D.COURT).filter(id => !D.COURT[id].retired).map(id => ['court', id]),
      ...Object.keys(D.BAN).map(id => ['ban', id]),
      ...Object.keys(D.HOUSES).map(id => ['house', id]),
      ...Object.keys(D.FAITHS).map(id => ['faith', id]),
      ...Object.keys(D.RITUALS || {}).map(id => ['ritual', id]),
      ...Object.keys(D.PROV).map(id => ['prov', id]),
      ...(PC.MOD_CARDS || []).map(id => ['module', id]),
      ...['envy', 'support', 'alms', 'lore', 'trade'].map(id => ['rule', id]),
      ...Object.keys(D.ANOM || {}).map(id => ['anom', id]),
      ...Object.keys(D.DISC || {}).map(id => ['disc', id]),
    ];
    const keyOf = (k, id) => (k === 'estate' ? 'e:' : k === 'court' ? 'c:' : k[0] + ':') + id;
    const host = document.createElement('div'); host.style.cssText = 'position:absolute;left:-5000px;top:0;'; host.className = 'cardfit-slack'; document.body.appendChild(host);
    // запас, как в cardfit: нижнее поле панели на 0,2 мм карты больше обычного (2,2 → 2,4)
    const st = document.createElement('style'); st.textContent = '.cardfit-slack .pc-panel { padding-bottom: calc(var(--u) * 2.4) !important; }'; document.head.appendChild(st);
    const out = {}, fail = [], low = [], rep = [];
    for (const w of [150, 200, 230, 260, 290, 307, 320]) {
      host.innerHTML = list.map(([k, id], i) => { let h = ''; try { h = PC.wrap(k, PC.card(k, id, REPORT ? { mod: () => true } : { mod: () => true, fit: false }), `data-i="${i}"`, 'web big'); } catch (e) { if (w === 150) fail.push(`${k}:${id} ${e.message}`); } return `<div style="width:${w}px;margin-bottom:8px">${h}</div>`; }).join('');
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const U = w / 63.5;
      for (const el of host.querySelectorAll('[data-i]')) {
        const [k, id] = list[+el.dataset.i], key = keyOf(k, id);
        const pan = el.querySelector('.pc-panel'), eff = el.querySelector('.pc-eff'), foot = el.querySelector('.pc-foot');
        if (!pan || !eff) continue;
        const pad = parseFloat(getComputedStyle(pan).paddingBottom);
        // на сколько px низ карты (или текст, если строки с ценой нет) заходит за нижнее поле панели
        const overBy = () => { const pr = pan.getBoundingClientRect(), last = (foot || eff).getBoundingClientRect(); return Math.max(pan.scrollHeight - pan.clientHeight, last.bottom - (pr.bottom - pad)); };
        if (REPORT) { const o = overBy(); if (o > 0.3) rep.push([w, key, +(o / U).toFixed(2)]); continue; }
        let kk = 1;
        while (kk > KMIN && overBy() > 0.3) { kk = +(kk - 0.01).toFixed(2); eff.style.setProperty('--k', kk); }
        if (overBy() > 0.3) low.push(`${w}px ${key}`);
        if (kk < 1 && (out[key] == null || kk < out[key])) out[key] = kk;
      }
    }
    host.remove();
    // названия на плитке рынка (.mcard) и карте руки (.hcard): уменьшаем, пока самое длинное слово не поместится с запасом
    const NM = (window.__VD && window.__VD.nm) || { fit: {}, shy: {} };
    const names = [...new Set([...Object.values(D.ESTATES), ...Object.values(D.COURT).filter(c => !c.retired), ...Object.values(D.BAN), ...Object.values(D.FAITHS)].map(x => x.name).filter(Boolean))];
    const nh = document.createElement('div'); nh.className = 'board'; nh.style.cssText = 'position:absolute;left:-5000px;top:0;width:400px;height:300px;display:block;--mw:86px;--cw:93px;--ch:130px';
    nh.innerHTML = '<div style="width:86px"><div class="mcard"><span class="nm"></span></div></div><div class="hcard" style="position:relative;left:0;bottom:0"><span class="nm"></span></div>';
    document.body.appendChild(nh);
    const nmProbe = (el) => { const s = document.createElement('span'); s.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap;padding:0'; el.appendChild(s); return s; };
    // на сколько px самое длинное слово названия шире строки (слово с мягким переносом меряем по частям, первая — с дефисом); SLACK — запас на разницу экранов и браузеров
    const nmOver = (el, text, slack) => { el.textContent = ''; const pr = nmProbe(el), cs = getComputedStyle(el), room = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); let w = 0;
      for (const word of text.replace(/-(?=\S)/g, '-\u200b').split(/[\s\u200b]+/)) { const ps = word.split('\u00ad'); ps.forEach((part, i) => { pr.textContent = part + (i < ps.length - 1 ? '-' : ''); w = Math.max(w, pr.getBoundingClientRect().width); }); } // после дефиса браузер переносит сам
      pr.remove(); el.textContent = text; return w - (room - slack); };
    const spans = [...nh.querySelectorAll('.nm')], nmOut = {}, nmLow = [], SLACK = 2; // 2 px из 86 — около 2 % ширины плитки
    for (const n of names) {
      let k = 1; const text = NM.shy[n] || n;
      for (const el of spans) { el.style.setProperty('--nk', k); while (k > 0.6 && nmOver(el, text, SLACK) > 0) { k = +(k - 0.01).toFixed(2); el.style.setProperty('--nk', k); } if (nmOver(el, text, SLACK) > 0) nmLow.push(n); }
      if (k < 1) nmOut[n] = k;
    }
    nh.remove();
    return { fonts, total: list.length, out, fail, low, rep, cur: PC.FIT, names: names.length, nmOut, nmLow, nmCur: NM.fit };
  }, { KMIN, REPORT });
  await b.close();
  if (!res.fonts) { console.log('FAIL шрифты игры не загрузились — таблице верить нельзя'); process.exit(1); }
  if (errs.length || res.fail.length) { console.log('FAIL ошибки:', [...errs, ...res.fail].slice(0, 10).join(' | ')); process.exit(1); }
  if (REPORT) {
    const worst = {}; for (const [w, key, o] of res.rep) if (!worst[key] || o > worst[key][1]) worst[key] = [w, o];
    const xs = Object.entries(worst).sort((a, b) => b[1][1] - a[1][1]);
    console.log(`карт: ${res.total}; не помещаются: ${xs.length}`);
    for (const [key, [w, o]] of xs) console.log(`  ${key}: на ${o} мм карты (ширина ${w}px)`);
    return;
  }
  const keys = Object.keys(res.out).sort();
  const table = '{' + keys.map(k => `${JSON.stringify(k)}:${res.out[k]}`).join(',') + '}';
  const cur = res.cur || {};
  const diff = [...new Set([...keys, ...Object.keys(cur)])].filter(k => (cur[k] || 1) !== (res.out[k] || 1)).sort();
  console.log(`карт: ${res.total}; в таблице: ${keys.length} (было ${Object.keys(cur).length}); самое маленькое k: ${keys.length ? Math.min(...keys.map(k => res.out[k])) : 1}`);
  for (const k of diff) console.log(`  ${k}: ${cur[k] || 1} → ${res.out[k] || 1}`);
  if (res.low.length) console.log(`НЕ ВЛЕЗАЮТ даже при k = ${KMIN} (текст надо сокращать): ${[...new Set(res.low)].join(', ')}`);
  // названия на плитках
  const nkeys = Object.keys(res.nmOut).sort((a, b) => res.nmOut[a] - res.nmOut[b] || a.localeCompare(b, 'ru'));
  const ntable = '{' + nkeys.map(k => `${JSON.stringify(k)}:${res.nmOut[k]}`).join(',') + '}';
  const ncur = res.nmCur || {};
  const ndiff = [...new Set([...nkeys, ...Object.keys(ncur)])].filter(k => (ncur[k] || 1) !== (res.nmOut[k] || 1)).sort((a, b) => a.localeCompare(b, 'ru'));
  console.log(`названий: ${res.names}; в таблице NM_FIT: ${nkeys.length} (было ${Object.keys(ncur).length}); самое маленькое k: ${nkeys.length ? Math.min(...nkeys.map(k => res.nmOut[k])) : 1}`);
  for (const k of ndiff) console.log(`  ${k}: ${ncur[k] || 1} → ${res.nmOut[k] || 1}`);
  if (res.nmLow.length) console.log(`НЕ ВЛЕЗАЮТ даже при k = 0.6 (нужен мягкий перенос в NM_SHY): ${[...new Set(res.nmLow)].join(', ')}`);
  if (WRITE) {
    const put = (file, re, line, what) => { const f = path.join(ROOT, 'src', file), s = fs.readFileSync(f, 'utf8'); if (!re.test(s)) { console.log(`FAIL в src/${file} нет строки «${what}»`); process.exit(1); } fs.writeFileSync(f, s.replace(re, () => line)); };
    put('pcards.js', /^  const FIT = \{.*\};$/m, `  const FIT = ${table};`, 'const FIT = {…};');
    put('ui.js', /^  const NM_FIT = \{.*\};$/m, `  const NM_FIT = ${ntable};`, 'const NM_FIT = {…};');
    console.log('записано в src/pcards.js и src/ui.js — пересоберите (npm run build) и проверьте: node tests/cardfit.js');
  } else { console.log(table); console.log(ntable); }
  if (res.low.length || res.nmLow.length) process.exit(1);
})();
