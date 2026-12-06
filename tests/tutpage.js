// «Учебник» (tutorial.html, 11.13): страница собрана под текущую версию, снимки свежие и на месте,
// вёрстка без сдвига вбок на iPhone 15 и iPad 11" (стоя и лёжа), ссылка из игры ведёт на неё.
// node tests/tutpage.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };

(async () => {
  const VERSION = /const VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'src', 'ui.js'), 'utf8'))[1];
  const file = path.join(ROOT, 'tutorial.html');
  ok(fs.existsSync(file), 'tutorial.html в корне сайта');
  const html = fs.readFileSync(file, 'utf8');
  ok(html.includes(`<meta name="pretendenty-tutorial" content="${VERSION}">`), `страница собрана под ${VERSION} (npm run build)`);
  const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'tutorial', 'shots.json'), 'utf8'));
  ok(meta.version === VERSION, `снимки сделаны на ${meta.version}, игра ${VERSION} (не совпадает — npm run tutorial)`);
  const refs = [...html.matchAll(/src="tutorial\/([a-z0-9]+)\.jpg/g)].map(m => m[1]);
  ok(refs.length >= 10, `на странице ${refs.length} снимков`);
  ok(refs.every(n => fs.existsSync(path.join(ROOT, 'tutorial', n + '.jpg'))), 'все снимки на месте');
  ok(Object.keys(meta.shots).every(n => refs.includes(n)), 'каждый снимок из shots.json есть на странице');
  ok(!/«Вер[аеоы]»|С «Верой»/.test(html), 'спрятанный модуль «Вера» не упоминается');
  ok(Buffer.byteLength(html) < 600 * 1024, `страница ${Math.round(Buffer.byteLength(html) / 1024)} КБ (меньше 600)`);
  ok(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').includes("PRETENDENTY_LINKS = { tutorial: 'tutorial.html' }"), 'в игре на сайте есть ссылка «Учебник»');

  const b = await chromium.launch();
  for (const [name, w, h] of [['iPhone 15', 393, 852], ['iPad 11 стоя', 834, 1194], ['iPad 11 лёжа', 1194, 834]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('requestfailed', r => errs.push('не загрузилось ' + r.url().slice(-40)));
    await p.goto('file://' + file);
    await p.evaluate(() => document.fonts.ready);
    await p.evaluate(() => document.querySelectorAll('img[loading]').forEach(i => { i.loading = 'eager'; }));
    await p.evaluate(() => Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))));
    await p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
    const r = await p.evaluate(() => ({
      sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
      wide: [...document.querySelectorAll('main *, header *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('.mod-b')).map(e => e.tagName.toLowerCase() + '.' + e.className).slice(0, 3),
      broken: [...document.images].filter(i => !i.naturalWidth).map(i => i.src.slice(-30)),
      chapters: document.querySelectorAll('section.ch').length,
      fonts: [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family).join(','),
      icons: [...document.querySelectorAll('i.ic')].filter(i => getComputedStyle(i).backgroundImage === 'none').length,
    }));
    ok(r.sw <= r.cw && !r.wide.length, `${name}: нет сдвига вбок (${r.sw}/${r.cw}) ${r.wide.join(' ')}`);
    ok(!r.broken.length, `${name}: все картинки загрузились ${r.broken.join(' ')}`);
    ok(r.chapters >= 8 && r.chapters <= 10, `${name}: глав ${r.chapters}`);
    ok(/Lora/.test(r.fonts) && /Inter/.test(r.fonts), `${name}: шрифты игры (${r.fonts})`);
    ok(!r.icons, `${name}: у всех значков есть рисунок`);
    ok(!errs.length, `${name}: без ошибок ${errs.slice(0, 2).join(' ')}`);
    if (w > 800) {
      const side = await p.evaluate(() => { const t = document.querySelector('#table .txt').getBoundingClientRect(), s = document.querySelector('#table .pics').getBoundingClientRect(); return s.left >= t.right - 1; });
      ok(side, `${name}: снимок справа от текста`);
    }
    fs.mkdirSync(path.join(ROOT, '.work'), { recursive: true });
    await p.screenshot({ path: path.join(ROOT, '.work', `tutpage-${w}.png`) });
    await p.close();
  }
  await b.close();
  console.log(fails ? `${fails} не прошли` : 'всё прошло');
  process.exit(fails ? 1 : 0);
})();
