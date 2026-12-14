// Рисунки карт из значков game-icons.net (CC BY 3.0; набор @iconify-json/game-icons ставится по `npm install`).
// Какой значок на каком рисунке — src/artmap.js. Запуск:
//   node src/mkart.js              — пересобрать все рисунки из таблицы
//   node src/mkart.js a_harvest …  — только названные
//   node src/mkart.js --check      — ничего не писать, только проверить таблицу (значки есть, файлы совпадают)
// У существующего файла меняется только фигура — фон (цвет вида карты) остаётся. Новый файл получает фон по полю bg.
// Шаблон один для всех рисунков (220 × 164, фон — два прямоугольника, круг, фигура в одной группе): на нём держится PCards.flexArt.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const GI = require('@iconify-json/game-icons/icons.json').icons;
const MAP = require('./artmap.js');
const DIR = path.join(__dirname, 'dist', 'art');
const CREAM = '#fbf3df', CX = 110, CY = 85, SIZE = 112;
const BG = { anom: ['#6081b4', '#24385a'], disc: ['#379187', '#16504a'] };
const head = (a, b) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 164"><defs>
<radialGradient id="bg" cx="50%" cy="48%" r="72%"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>
<radialGradient id="gl" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".7" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<pattern id="dia" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 7H14M7 0V14" stroke="#fff" stroke-opacity=".07" stroke-width="1.2"/></pattern>
<filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="2.4" stdDeviation="1.8" flood-color="#000" flood-opacity=".42"/></filter></defs>
<rect width="220" height="164" fill="url(#bg)"/><rect width="220" height="164" fill="url(#dia)"/>
<circle cx="110" cy="86" r="64" fill="url(#gl)"/><circle cx="110" cy="86" r="58" fill="none" stroke="#fbf3df" stroke-opacity=".22" stroke-width="1.6"/>
`;
const f2 = (n) => String(+n.toFixed(2)), f5 = (n) => String(+n.toFixed(5));
const paint = (body, fill) => body.replace(/fill="currentColor"/g, `fill="${fill}"`);

(async () => {
  const args = process.argv.slice(2), check = args.includes('--check'), only = args.filter(a => !a.startsWith('--'));
  const names = only.length ? only : Object.keys(MAP);
  const bad = names.filter(n => !MAP[n]); if (bad.length) { console.error('нет в src/artmap.js:', bad.join(', ')); process.exit(1); }
  const browser = await chromium.launch(), page = await browser.newPage();
  await page.setContent('<svg id="s" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"></svg>');
  const bbox = async (body) => page.evaluate((h) => { const s = document.getElementById('s'); s.innerHTML = h; const r = s.getBBox(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, body);
  // границы фигуры в единицах рисунка (без тени)
  const bounds = async (svg) => page.evaluate((h) => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;left:0;top:0;width:220px;height:164px'; d.innerHTML = h.replace(/ filter="url\(#sh\)"/, '').replace('<svg ', '<svg width="220" height="164" style="display:block" ');
    document.body.appendChild(d); const g = d.querySelector('svg > g'), r = g.getBoundingClientRect(), o = d.getBoundingClientRect(); d.remove(); return { x0: r.left - o.left, y0: r.top - o.top, x1: r.right - o.left, y1: r.bottom - o.top }; }, svg);
  // фигура части: значок набора (g) или силуэт значка самой игры (icon: 'anom' → первый контур src/dist/icons/i_anom.svg)
  const shape = (p) => {
    if (p.icon) { const m = fs.readFileSync(path.join(__dirname, 'dist', 'icons', `i_${p.icon}.svg`), 'utf8').match(/<path d="([^"]+)"/); if (!m) throw new Error('нет контура в значке ' + p.icon); return `<path fill="currentColor" d="${m[1]}"/>`; }
    if (!GI[p.g]) throw new Error('нет значка ' + p.g);
    return GI[p.g].body;
  };
  // фигура → группа: больший размер = size, центр рамки фигуры — в (x, y), поворот — вокруг этого центра; op — прозрачность (фигура «на втором плане»)
  const place = async (p) => {
    const body = shape(p), bb = await bbox(body), k = (p.size || SIZE) / Math.max(bb.w, bb.h), x = p.x == null ? CX : p.x, y = p.y == null ? CY : p.y;
    const tx = x - (bb.x + bb.w / 2) * k, ty = y - (bb.y + bb.h / 2) * k, rot = p.rot ? `rotate(${p.rot} ${f2(x)} ${f2(y)}) ` : '';
    return { t: `${rot}translate(${f2(tx)} ${f2(ty)}) scale(${f5(k)})`, body: paint(body, p.fill || CREAM), op: p.op };
  };
  let made = 0, same = 0, errors = 0;
  for (const name of names) {
    try {
      const e = typeof MAP[name] === 'string' ? { g: MAP[name] } : MAP[name], file = path.join(DIR, name + '.svg'), old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
      let colors = e.bg ? BG[e.bg] : null;
      if (!colors) { // фон существующего файла
        if (!old) throw new Error('нового файла нет, а фон (bg) не задан');
        const m = old.match(/<radialGradient id="bg"[^>]*><stop offset="0" stop-color="(#[0-9a-fA-F]+)"\/><stop offset="1" stop-color="(#[0-9a-fA-F]+)"\/>/);
        if (!m) throw new Error('не нашёл фон в существующем файле');
        colors = [m[1], m[2]];
      }
      let fig;
      if (e.parts) { // составной: общая группа с тенью, внутри — части
        const ps = []; for (const p of e.parts) ps.push(await place(p));
        fig = `<g transform="translate(0 0) scale(1)" filter="url(#sh)">${ps.map(p => `<g transform="${p.t}"${p.op ? ` opacity="${p.op}"` : ''}>${p.body}</g>`).join('')}</g>`;
      } else {
        const p = await place({ g: e.g, icon: e.icon, size: e.size, x: CX + (e.dx || 0), y: CY + (e.dy || 0), rot: e.rot });
        fig = `<g transform="${p.t}" filter="url(#sh)">${p.body}</g>`;
      }
      const svg = head(colors[0], colors[1]) + fig + '</svg>';
      const b = await bounds(svg); // фигура обязана лежать в «обязательной области» flexArt (30…190 × 22…150) с зазором 6 единиц сверху и снизу (y 28…144), лучше — внутри круга
      if (b.x0 < 32 || b.x1 > 188 || b.y0 < 28 || b.y1 > 144) { console.error(`${name}: фигура выходит за обязательную область — x ${f2(b.x0)}…${f2(b.x1)}, y ${f2(b.y0)}…${f2(b.y1)}`); errors++; }
      if (old === svg) { same++; continue; }
      if (check) { console.log('отличается от таблицы:', name); errors++; continue; }
      fs.writeFileSync(file, svg); made++;
    } catch (err) { console.error(name + ':', err.message); errors++; }
  }
  await browser.close();
  console.log(`рисунков в таблице: ${names.length}; ${check ? 'совпадают' : 'без изменений'}: ${same}${check ? '' : '; записано: ' + made}${errors ? '; ОШИБОК: ' + errors : ''}`);
  process.exit(errors ? 1 : 0);
})();
