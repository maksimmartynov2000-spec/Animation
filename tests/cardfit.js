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
        const footOut = fr ? Math.round(fr.bottom - pr.bottom) : 0, footWide = foot ? foot.scrollWidth - foot.clientWidth : 0;
        if (over > 1 || footOut > 1 || footWide > 1) bad.push(`${w}px ${k}:${id} текст +${over}px, низ +${footOut}px${footWide > 1 ? `, плашка шире на ${footWide}px` : ''}`);
      }
    }
    host.remove();
    return { fonts, total: list.length, checked: n, bad, fail };
  });
  const ok = (name, cond, info) => console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${info ? ' — ' + info : ''}`);
  ok('шрифты игры загружены (Lora, Inter)', res.fonts);
  ok(`все ${res.total} карт рисуются`, !res.fail.length, res.fail.slice(0, 5).join(' | '));
  ok(`все карты помещаются на ширине 150–320 px (${res.checked} проверок)`, !res.bad.length, res.bad.slice(0, 30).join(' | '));
  ok('ошибок страницы нет', !errs.length, errs.join(' | '));
  await b.close();
})();
