// Все карты игры в крупном виде помещаются с запасом: текст эффектов и низ карты (плашка набора, цена) не вылезают.
// Меряем прямо в странице игры — со встроенными шрифтами Lora и Inter (без них строки переносятся иначе, и тест врёт),
// со всеми модулями (самый длинный текст) и на ширинах от руки и стола (150) до просмотра карты на телефоне и планшете (290–320).
// node cardfit.js [file]
const { chromium } = require('playwright');
const SP = require('path').join(__dirname, '..', '.work') + '/';
const FILE = process.argv[2] || (SP + 'test-embed.html');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + FILE); await p.waitForSelector('#splash', { state: 'detached', timeout: 6000 }).catch(() => {});
  const res = await p.evaluate(async () => {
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
      ...Object.keys(D.ANOM || {}).map(id => ['anom', id]), // 11.25: аномалии и открытия — тоже карты (их смотрят в игре крупно)
      ...Object.keys(D.DISC || {}).map(id => ['disc', id]),
    ];
    const host = document.createElement('div'); host.style.cssText = 'position:absolute;left:-5000px;top:0;'; host.className = 'cardfit-slack'; document.body.appendChild(host);
    // запас снизу ~0,6 мм карты (≈3 px на 320 px): Safari на iPhone рисует шрифт чуть иначе, чем Chromium, — впритык нельзя
    const st = document.createElement('style'); st.textContent = '.cardfit-slack .pc-panel { padding-bottom: calc(var(--u) * 2.4) !important; }'; document.head.appendChild(st);
    const bad = [], fail = [];
    let n = 0;
    for (const w of [150, 200, 230, 260, 290, 307, 320]) {
      host.innerHTML = list.map(([k, id], i) => { let h = ''; try { h = PC.wrap(k, PC.card(k, id, { mod: () => true }), `data-i="${i}"`, 'web big'); } catch (e) { fail.push(`${k}:${id} ${e.message}`); } return `<div style="width:${w}px;margin-bottom:8px">${h}</div>`; }).join('');
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (const el of host.querySelectorAll('[data-i]')) {
        n++;
        const [k, id] = list[+el.dataset.i];
        const pan = el.querySelector('.pc-panel'), foot = el.querySelector('.pc-foot');
        if (!pan) continue;
        const over = pan.scrollHeight - pan.clientHeight;
        const pr = pan.getBoundingClientRect(), fr = foot ? foot.getBoundingClientRect() : null;
        // 11.25: низ карты (плашка набора, цена) не должен заходить в нижнее поле панели: лишний текст сначала сдвигает его туда,
        // а высота прокрутки панели при этом ещё не растёт (раньше мерили только выход за край панели)
        const pad = parseFloat(getComputedStyle(pan).paddingBottom);
        const footOut = fr ? Math.round(fr.bottom - (pr.bottom - pad)) : 0, footWide = foot ? foot.scrollWidth - foot.clientWidth : 0;
        if (over > 1 || footOut > 1 || footWide > 1) bad.push(`${w}px ${k}:${id} текст +${over}px, низ +${footOut}px${footWide > 1 ? `, плашка шире на ${footWide}px` : ''}`);
      }
    }
    host.remove();
    // 11.25: названия на плитке рынка и карте руки не обрезаются по ширине (длинное слово — с уменьшенным шрифтом из таблицы NM_FIT,
    // её считает node tests/fit.js --write). Пропорции плитки одинаковы на всех экранах, поэтому меряем в базовом размере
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
    const nmBad = [];
    // запас 1 px (у таблицы — 2 px): тест не спорит с таблицей из-за округления
    for (const nm of names) for (const el of nh.querySelectorAll('.nm')) { el.style.setProperty('--nk', NM.fit[nm] || 1); const o = nmOver(el, NM.shy[nm] || nm, 1); if (o > 0) nmBad.push(`${el.parentNode.className === 'mcard' ? 'плитка' : 'рука'}: ${nm} (+${o.toFixed(1)}px)`); }
    nh.remove();
    // 11.25: на плитке рынка (владение, карта двора, знамя) строка эффектов внизу и плашка эффектов на рисунке не шире плитки
    const tiles = [...Object.keys(D.ESTATES).map(id => ['estate', id]), ...Object.keys(D.COURT).filter(id => !D.COURT[id].retired).map(id => ['court', id]), ...Object.keys(D.BAN).map(id => ['ban', id])];
    const th = document.createElement('div'); th.className = 'board'; th.style.cssText = 'position:absolute;left:-5000px;top:0;width:1400px;height:auto;display:flex;flex-wrap:wrap;gap:8px;--mw:86px';
    const tileBad = [], tileFn = window.__VD && window.__VD.tile;
    if (tileFn) {
      th.innerHTML = tiles.map(([k, id], i) => { try { return `<div style="width:86px" data-i="${i}">${tileFn(k, id)}</div>`; } catch (e) { tileBad.push(`${k}:${id} не рисуется: ${e.message}`); return ''; } }).join('');
      document.body.appendChild(th); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (const el of th.querySelectorAll('[data-i]')) {
        const [k, id] = tiles[+el.dataset.i], card = el.querySelector('.mcard'), cr = card.getBoundingClientRect();
        const ft = card.querySelector('.ft'); if (ft && ft.scrollWidth > ft.clientWidth) tileBad.push(`${k}:${id} строка внизу шире плитки (${ft.scrollWidth} > ${ft.clientWidth})`);
        const idx = card.querySelector('.idx'); if (idx && idx.getBoundingClientRect().right > cr.right - 2) tileBad.push(`${k}:${id} плашка эффектов шире плитки`);
      }
      th.remove();
    }
    return { fonts, total: list.length, checked: n, bad, fail, names: names.length, nmBad, nmHandle: !!(window.__VD && window.__VD.nm), tiles: tiles.length, tileBad, tileHandle: !!tileFn };
  });
  const ok = (name, cond, info) => console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${info ? ' — ' + info : ''}`);
  ok('шрифты игры загружены (Lora, Inter)', res.fonts);
  ok(`все ${res.total} карт рисуются`, !res.fail.length, res.fail.slice(0, 5).join(' | '));
  ok(`все карты помещаются на ширине 150–320 px (${res.checked} проверок)`, !res.bad.length, res.bad.slice(0, 30).join(' | '));
  ok(`названия на плитках рынка и картах руки не обрезаются (${res.names} названий)`, res.nmHandle && !res.nmBad.length, res.nmHandle ? res.nmBad.slice(0, 30).join(' | ') : 'нет таблицы __VD.nm');
  ok(`эффекты на плитках рынка не шире плитки (${res.tiles} плиток)`, res.tileHandle && !res.tileBad.length, res.tileHandle ? res.tileBad.slice(0, 30).join(' | ') : 'нет __VD.tile');
  ok('ошибок страницы нет', !errs.length, errs.join(' | '));
  await b.close();
})();
