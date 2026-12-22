// «Учебник» — отдельная страница сайта: tutorial.html рядом с index.html (очередь 15, 11.13).
// Собирается вместе с игрой (build.py вызывает node src/tutorial.js): числа берутся из D.RULES, Дома — из D.HOUSES,
// модули — из modrules.js (те же страницы, что «Меню → Правила» в игре). Снимки экрана — tutorial/*.jpg,
// их делает tests/tutshots.js (npm run tutorial) при каждом выпуске; версия снимков — в tutorial/shots.json.
// Страница не утяжеляет index.html: шрифты игры и значки встроены в неё саму, снимки грузятся по мере прокрутки.
const fs = require('fs'), path = require('path');
const SRC = __dirname, ROOT = path.join(SRC, '..');
const D = require('./data.js'), ModRules = require('./modrules.js'), SymIcons = require('./symicons.js');
const R11 = require('./rules11.js');
const R = D.RULES;
const VERSION = /const VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(SRC, 'ui.js'), 'utf8'))[1];
const SHOTS = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'tutorial', 'shots.json'), 'utf8')); } catch (e) { return { version: '', shots: {} }; } })();

const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const q = (s) => `«${s}»`;
const pl = D.plural;

// ---------- значки: эмодзи → рисованный значок игры; каждый рисунок — один раз, в CSS ----------
const usedIcons = new Set();
function iconize(html) {
  const out = SymIcons.iconizeHTML(html, { src: () => '' });
  return out.replace(/<img class="ic ic-([A-Za-z0-9]+)([^"]*)" src="" alt="([^"]*)" draggable="false"[^>]*>/g, (m, key, cls, alt) => {
    usedIcons.add(key);
    return `<i class="ic i-${key}${cls}" role="img" aria-label="${alt}"></i>`;
  });
}
const iconCSS = () => [...usedIcons].sort().map(k => `.i-${k}{background-image:url(${SymIcons.dataURI(k)})}`).join('\n');

// гербы Домов — рисунок карты Дома, кадр по эмблеме (как в игре: ICON_FROM_ART)
function crest(h) {
  const f = path.join(SRC, 'dist', 'art', `h_${h}.svg`);
  if (!fs.existsSync(f)) return '';
  const svg = require('./artfx.js').dress(fs.readFileSync(f, 'utf8'), `h_${h}`, 'crest').replace(/viewBox="[^"]*"/, 'viewBox="48 24 124 124"');
  return `<img class="crest" src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" alt="" width="52" height="52">`;
}

// ---------- снимки ----------
function shot(name, alt, cls = '') {
  const s = SHOTS.shots[name];
  if (!s) return '';
  return `<figure class="shot${cls ? ' ' + cls : ''}"><img src="tutorial/${name}.jpg?v=${encodeURIComponent(SHOTS.version)}" width="${s.w / 2}" height="${s.h / 2}" alt="${esc(alt)}" loading="lazy" decoding="async"></figure>`;
}

// ---------- главы ----------
const L = D.LENGTHS, golds = Object.values(D.HOUSES).map(x => R.startGold + (x.gold || 0));
const ally = Object.entries(R11.ROLE_ALLY).map(([r, fx]) => `<li>${D.ROLES[r].icon} <b>${D.ROLES[r].name}</b>: ${lc(D.fxText(fx))}.</li>`).join('');
function lc(t) { return t.charAt(0).toLowerCase() + t.slice(1); }
const pick = D.MODULE_PICK.filter(k => D.MODULES[k] && !D.MODULES[k].hidden);

const chapters = [];
const ch = (id, title, lead, body, shots) => chapters.push({ id, title, lead, body, shots });

ch('start', 'Цель и как начать',
  `Вы — глава знатного Дома. Кто первым соберёт нужные знамёна, тот и займёт престол.`,
  `<h3>Цель</h3>
  <p>Собрать знамёна — вассалов, а в партиях подлиннее ещё лордов и великих лордов. Кто-то собрал — круг доигрывается до конца, чтобы у всех было поровну ходов. Цель выполнили несколько игроков — побеждает тот, у кого больше золота, а при равном золоте — у кого больше владений. Если за ${R.maxRounds} кругов цель так никто и не выполнил, побеждает тот, у кого больше знамён.</p>
  <h3>Длина партии</h3>
  <ul>${Object.values(L).map(x => `<li><b>${x.name}.</b> ${x.desc}</li>`).join('')}</ul>
  <h3>Как запустить</h3>
  <ol>
    <li><b>Обучение</b> на главном экране — партия с подсказками: раздача всегда одна и та же, игра сама показывает, куда нажать. Для первого раза — лучший выбор.</li>
    <li><b>Новая партия</b> — длина, модули, ваш Дом и соперники: боты или живой игрок по сети. Играют от 2 до ${R.maxPlayers} Домов.</li>
    <li><b>Модули</b> добавляют по одной механике. Для первых партий — без модулей, о них последняя глава.</li>
  </ol>`,
  [['menu', 'Главный экран игры: кнопки «Новая партия» и «Обучение»'], ['setup', 'Экран «Новая партия»: длина партии, модули, выбор Дома']]);

ch('table', 'Стол',
  `Весь стол — на одном экране. Сверху соперник, внизу вы.`,
  `<ol class="legend">
    <li><span><b>Соперник:</b> герб, золото, рука, знамёна. Нажмите — откроется его Дом.</span></li>
    <li><span><b>Владения соперника.</b> Они тоже приносят доход — и вам бывает от них больно.</span></li>
    <li><span><b>Кубики</b> и номер круга. Пока не бросали — лунка пустая.</span></li>
    <li><span><b>Подсказка хода:</b> что можно сделать сейчас — например, способность Дома за золото.</span></li>
    <li><span><b>Ваши владения</b>, по провинциям. Число в углу — на каком броске владение сработает, внизу — доход.</span></li>
    <li><span><b>Ваша табличка:</b> герб и печать способности ✦, золото, знамёна до цели, кнопка «Двор».</span></li>
    <li><span><b>Колода</b> — отсюда вы берёте карты.</span></li>
    <li><span><b>Рука</b> — карты двора, которые можно сыграть в этот ход. Справа — сброс.</span></li>
    <li><span><b>Кнопки хода:</b> Рынок, Знамёна, «Сыграть все карты», бросок 1 или 2 кубиков.</span></li>
  </ol>
  <p class="tip">Нажмите на любую карту — она откроется крупно, с пояснением. Листайте влево-вправо, чтобы посмотреть соседние.</p>`,
  [['board', 'Стол партии с цифрами 1–9']]);

ch('hand', 'Рука: карты двора',
  `Карты из руки — главный источник золота в начале партии.`,
  `<ul>
    <li><b>Играйте сколько угодно</b> — до броска и после. Карта даёт эффект сразу и уходит в ваш сброс.</li>
    <li>Нажмите карту, потом «Сыграть». Или «Сыграть все карты» — одной кнопкой.</li>
    <li><b>Отставка:</b> ${R.retireTo === 'discard' ? `раз в ход, не тратя действие, сбросьте одну карту руки и возьмите ${R.retireDraw || 2} из колоды` : 'раз в ход уберите из игры одну карту руки и возьмите новую'}. Ненужная карта превращается в шанс на лучшую.</li>
    <li><b>Старт:</b> у каждого Дома своя колода, в руке — ${R.hand} ${pl(R.hand, 'карта', 'карты', 'карт')}, золото ${Math.min(...golds)}–${Math.max(...golds)}🪙 (видно при выборе Дома).</li>
  </ul>
  <h3>Свита</h3>
  <p>У каждой карты двора есть роль: ⚖️ Купец, 📜 Учёный, ⚔️ Рыцарь, 🔗 Шпион, 🕯 Жрец. Сыграли за ход вторую карту той же роли — срабатывает свита этой роли. Третья и дальше — свита вдвое.</p>
  <ul>${ally}</ul>
  ${R.gainTo === 'deck' ? '<p><b>Три стопки:</b> колода, сброс и ушедшие из игры. Купленная карта двора сразу замешивается в колоду — её можно вытянуть уже в этот ход.</p>' : ''}`,
  [['hand', 'Выбрана карта «Сенешаль», внизу кнопка «Сыграть»']]);

ch('roll', 'Бросок и доход',
  `Бросок обязателен: 1 или 2 кубика — на выбор, с первого хода.`,
  `<ul>
    <li>Выпавшее число запускает владения с этим числом — <b>у всех игроков</b>, не только у вас.</li>
    <li>🟦 <b>Земля</b> — приносит доход в ход любого игрока.</li>
    <li>🟩 <b>Ремесло</b> — только в ваш ход.</li>
    <li>🟥 <b>Набег</b> — в чужой ход: забирает золото у того, кто ходит.</li>
    <li>Порядок: сначала Набеги соперников, потом Земли у всех и ваши Ремёсла.</li>
    <li>Доход забираете кнопкой «Забрать» или нажатием на светящиеся плитки.</li>
  </ul>
  <p class="tip">1 кубик — числа 1–6, ровно. 2 кубика — 2–12, чаще всего 6, 7 и 8. Владения на 1 срабатывают только с одним кубиком, на 7 и выше — только с двумя.</p>`,
  [['roll', 'Бросок 2+1=3: светятся ваши владения с числом 3']]);

ch('estates', 'Владения и провинции',
  `Владения — ваш постоянный доход. Покупаются на рынке и остаются на столе до конца партии.`,
  `<ul>
    <li><b>Провинции:</b> 🏔 Север, 🌾 Юг, 🔮 Восток, 🌲 Запад. У каждого владения — своя, стартовые тоже.</li>
    <li><b>Бонус провинции.</b> Сработало ваше владение — оно приносит ещё +${R.provPer}🪙 за каждое другое ваше владение той же провинции, но не больше +${R.provCap}🪙.</li>
    <li><b>Пара:</b> если у владения есть «пара», оно приносит больше, когда у вас есть ещё одно владение той же провинции. Это сверх бонуса.</li>
    <li>Владение <b>в руинах</b> в этот раз не платит, а отстраивается.</li>
    <li>Значки ⚖️ 📜 ⚔️ 🔗 🕯 на владениях — направления. Они нужны картам и знамёнам, которые считают значки.</li>
  </ul>`,
  [['estate', 'Владение «Виноградник» крупно: число, провинция, доход']]);

ch('market', 'Рынок',
  `За ход — одно действие: купить карту на рынке или нанять знамя.`,
  `<ul>
    <li>На рынке открыты ${R.estateRow} ${pl(R.estateRow, 'владение', 'владения', 'владений')} и ${R.courtRow} карты двора. Цена — внизу карты.</li>
    <li><b>Владение</b> сразу ложится на стол. <b>Карта двора</b> идёт в колоду и потом приходит в руку.</li>
    <li>Внизу рынка — «Ваши числа»: на каких бросках у вас уже есть владения. Выбирайте числа, которых не хватает.</li>
    <li>Некоторые карты и лорды дают ещё одно действие.${R.extraAction ? ` В длинной партии раз в ход можно купить второе действие за ${R.extraAction}🪙.` : ''}</li>
    <li>Ряд, из которого за круг ничего не взяли, в начале нового круга обновляется: самая старая (левая) карта уходит в колоду.</li>
  </ul>`,
  [['market', 'Рынок: владения и карты двора с ценами'], ['court', 'Карта двора крупно: эффект, свита и кнопка «Купить»']]);

ch('banners', 'Знамёна',
  `Знамёна — это и цель партии, и сила: каждое что-то даёт, но каждое надо содержать.`,
  `<ul>
    <li><b>Цена — только золото</b>, напечатанная на карте. Наём — действие хода.</li>
    <li><b>Вассалы</b> помогают зарабатывать. <b>Лорды</b> дороже и меняют правила лично для вас. Наследник Дома — ваш личный лорд. <b>Великие лорды</b> — только в длинной партии.</li>
    <li><b>Содержание</b> — первым делом в начале хода: вассал ${R.vassalUpkeep}🪙, лорд ${R.lordUpkeep}🪙, великий лорд ${R.greatUpkeep}🪙. Не хватает золота — выберите, кого оставить; остальные уходят.</li>
    <li>Каждое знамя даёт 1 значок своего направления.</li>
    ${R.catchupGap ? `<li><b>Догоняющий наём.</b> Если в начале круга у лидера ${R.catchupFrom === 'half' ? 'половина цели' : `${R.catchupFrom}+ знамён`}, а у вас меньше, в этом круге можно нанять ещё одного вассала — сверх действия.</li>` : ''}
  </ul>
  <p class="tip">Не нанимайте всех подряд: сначала доход, потом знамёна. Знамя, которое нечем содержать, уйдёт — и деньги за него пропадут.</p>`,
  [['banners', 'Ряды знамён: вассалы и лорды, у каждого цена и содержание']]);

const houses = Object.keys(D.HOUSES).map(h => {
  const H = D.HOUSES[h], need = D.NEEDS.house[h], A = H.act;
  return `<li class="house">${crest(h)}<div><b>${H.name}</b> <span class="path">${esc(H.path)}</span>
    <p>${D.houseAbility(h)}</p>
    ${A ? `<p class="act">✦ <b>${q(A.name)}</b> · ${A.cost}🪙 — ${lc(D.fxText(A.fx))}.</p>` : ''}
    <p class="meta">Старт: ${R.startGold + (H.gold || 0)}🪙${need ? ` · только с модулем ${q(D.MODULES[need].name)}` : ''}</p></div></li>`;
}).join('');
ch('houses', 'Дома',
  `У каждого Дома — постоянное свойство и способность ✦ за золото, раз в ход.`,
  `<p>Способность — печать ✦ рядом с гербом на вашей табличке. Нажмите — игра покажет цену и что получится. Строки с пометкой «(модуль …)» действуют, только когда модуль включён.</p>
  <ul class="houses">${houses}</ul>`,
  []);

ch('turn', 'Конец хода и ход соперника',
  `Ход заканчиваете вы сами — кнопкой внизу.`,
  `<ol>
    <li><b>Завершить ход:</b> остаток руки — в сброс, из колоды — ${R.hand} новые карты. Колода кончилась — сброс перемешивается и становится колодой.</li>
    <li><b>Ход соперника</b> идёт у вас на глазах. Его бросок запускает и ваши 🟦 Земли и 🟥 Набеги — доход забираете сами, кнопкой «Забрать».</li>
    <li>Сводка хода соперника — над столом: что сыграл, что купил, сколько получил.</li>
  </ol>
  <h3>Конец партии</h3>
  <p>Кто-то собрал знамёна — круг доигрывается. Цель выполнили несколько игроков — побеждает тот, у кого больше золота.</p>`,
  [['opp', 'Ход соперника: его бросок, ваш доход с Земель']]);

const modPages = ModRules.ORDER.map(k => ModRules.page(D, k, () => true));
const wand = D.MODULES.wand;
const mods = [...modPages.map(p => ({ key: p.key, icon: p.icon, name: p.name, html: p.html })),
  ...(wand && !wand.hidden && !ModRules.ORDER.includes('wand') ? [{ key: 'wand', icon: wand.icon, name: wand.name, html: `<div class="mr"><p class="mr-gist">${wand.desc}</p></div>` }] : [])];
ch('modules', 'Модули',
  `Модули добавляют к основе по одной механике. Включаются на экране «Новая партия» и сочетаются как угодно.`,
  `<p>Те же правила с примерами есть в самой игре: <b>Меню → Правила</b>. Там видно, какие модули включены в текущей партии.</p>
  <details class="mod" open><summary><span>🧩 Как собрать набор</span></summary><div class="mod-b">${ModRules.overview(D)}</div></details>
  ${mods.map(m => `<details class="mod" id="m-${m.key}"><summary><span>${m.icon} ${esc(m.name)}</span></summary><div class="mod-b">${m.html}</div></details>`).join('')}`,
  [['rules', 'Правила в игре: «Как ходить» на одном экране']]);

// ---------- страница ----------
const fontsCSS = fs.readFileSync(path.join(SRC, 'fonts', 'fonts.css'), 'utf8');
const body = chapters.map((c, i) => `
<section class="ch" id="${c.id}">
  <div class="txt">
    <p class="num">Глава ${i + 1}</p>
    <h2>${c.title}</h2>
    <p class="lead">${c.lead}</p>
    ${c.body}
  </div>
  ${c.shots.length ? `<div class="pics">${c.shots.map(([n, a]) => shot(n, a)).join('')}</div>` : ''}
</section>`).join('\n');
const toc = chapters.map((c, i) => `<li><a href="#${c.id}"><span>${i + 1}</span>${c.title}</a></li>`).join('');
const main = iconize(`
<header class="top">
  <p class="kicker">Претенденты · правила</p>
  <h1>Учебник</h1>
  <p class="lead">Основа игры за ${chapters.length} коротких глав, со снимками экрана. Модули — в последней главе.</p>
  <p class="ver">Игра ${esc(VERSION)}${SHOTS.version && SHOTS.version !== VERSION ? ` · снимки сделаны на ${esc(SHOTS.version)}` : ''}${SHOTS.device ? ` · снимки: ${esc(SHOTS.device)}` : ''}</p>
  <nav class="toc" aria-label="Главы"><ol>${toc}</ol></nav>
  <p class="back"><a class="btn" href="./">← В игру</a></p>
</header>
<main>${body}</main>
<footer class="end"><a class="btn primary" href="./">Играть</a><p>Свежие правила всегда в игре: Меню → Правила.</p></footer>`);

const css = `
:root{color-scheme:dark;--txt:#f6eeda;--mut:#c9bc9f;--gold1:#f6d581;--gold2:#c8922a;--gold-ink:#2a1b02;--accent:#f1c865;
--well:rgba(7,26,17,.46);--well-line:rgba(255,233,180,.16);--wood-line:rgba(255,214,140,.34);--line:rgba(246,238,218,.15);
--woodb:linear-gradient(180deg,#56392a 0%,#432c20 55%,#33211a 100%);
--felt:radial-gradient(130% 78% at 50% 44%,#2c6a4c 0%,#1e4f39 46%,#112c1e 100%);
--font-display:'Lora','Iowan Old Style',Georgia,serif;--font-body:'Inter',-apple-system,system-ui,sans-serif;
--pad:max(16px,env(safe-area-inset-left));--surface-2:rgba(7,26,17,.5);--or:#f1c865;--or-soft:rgba(241,200,101,.13)}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-behavior:smooth;scroll-padding-top:12px}
body{margin:0;background-color:#112c1e;background-image:var(--felt);background-attachment:fixed;color:var(--txt);font:16px/1.5 var(--font-body);overflow-x:hidden}
a{color:var(--accent)}
h1,h2,h3{font-family:var(--font-display);font-weight:600;line-height:1.15;margin:0}
h1{font-size:40px;color:var(--gold1)}
h2{font-size:28px;color:var(--gold1);margin-bottom:8px}
h3{font-size:19px;margin:18px 0 6px}
p,li{max-width:62ch}
ul,ol{padding-left:22px;margin:8px 0}
li{margin:5px 0}
.top,.ch,.end{width:min(100%,1100px);margin:0 auto;padding:0 var(--pad)}
.top{padding-top:max(20px,env(safe-area-inset-top));padding-bottom:8px}
.kicker,.num{margin:0;font-size:12.5px;letter-spacing:.12em;text-transform:uppercase;color:var(--mut);font-weight:600}
.lead{font-size:17.5px;color:var(--txt);margin:8px 0 10px}
.ver{font-size:13.5px;color:var(--mut);margin:0 0 14px}
.toc{background:var(--woodb);border-radius:18px;padding:10px 12px;box-shadow:inset 0 0 0 1.5px var(--wood-line),0 10px 22px rgba(0,0,0,.35)}
.toc ol{list-style:none;padding:0;margin:0;display:grid;gap:4px}
.toc a{display:flex;gap:10px;align-items:center;padding:7px 6px;border-radius:10px;color:var(--txt);text-decoration:none;font:600 16.5px/1.2 var(--font-display)}
.toc a:active{background:rgba(0,0,0,.2)}
.toc span{flex:0 0 28px;height:28px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(180deg,var(--gold1),var(--gold2));color:var(--gold-ink);font:700 14px/1 var(--font-body)}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 18px;border-radius:13px;background:rgba(0,0,0,.26);color:var(--txt);font-weight:700;text-decoration:none;box-shadow:inset 0 0 0 1.5px rgba(246,238,218,.2)}
.btn.primary{background:linear-gradient(180deg,var(--gold1),var(--gold2));color:var(--gold-ink);box-shadow:0 3px 0 rgba(0,0,0,.3),inset 0 1px 0 rgba(255,255,255,.5);min-width:200px;font-size:17px}
.back{margin:14px 0 0}
.ch{margin-top:34px;padding-top:22px;border-top:1px solid var(--line)}
.ch ul li::marker{color:var(--accent)}
.tip{background:var(--well);box-shadow:inset 0 0 0 1px var(--well-line);border-radius:12px;padding:10px 12px;color:var(--mut);font-size:15px}
.legend{list-style:none;padding:0;counter-reset:n}
.legend li{counter-increment:n;display:grid;grid-template-columns:28px minmax(0,1fr);gap:10px;align-items:start}
.legend li::before{content:counter(n);width:26px;height:26px;border-radius:50%;background:#f3c64e;color:#2a1c08;font:800 15px/26px var(--font-body);text-align:center;box-shadow:0 0 0 2px #2a1c08;margin-top:-1px}
.pics{display:grid;gap:14px;justify-items:center;margin-top:16px}
.shot{margin:0;width:min(100%,360px)}
.shot img{display:block;width:100%;height:auto;border-radius:18px;box-shadow:0 0 0 1.5px var(--wood-line),0 14px 30px rgba(0,0,0,.45);background:#143424}
.houses{list-style:none;padding:0;display:grid;gap:10px;grid-template-columns:minmax(0,1fr)}
.house{display:grid;grid-template-columns:52px minmax(0,1fr);gap:12px;align-items:start;background:var(--well);box-shadow:inset 0 0 0 1px var(--well-line);border-radius:14px;padding:10px 12px;margin:0;max-width:none}
.house .crest{border-radius:12px;background:rgba(0,0,0,.25)}
.house b{font:600 17px/1.2 var(--font-display)}
.house .path{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--mut);margin-left:4px}
.house p{margin:4px 0 0;font-size:14.5px;line-height:1.42}
.house .act{color:var(--accent)}
.house .act b{font:inherit;font-weight:700}
.house .meta{color:var(--mut);font-size:13px}
.mod{background:var(--well);box-shadow:inset 0 0 0 1px var(--well-line);border-radius:14px;margin-top:8px;overflow:hidden;max-width:820px}
.mod>summary{list-style:none;cursor:pointer;padding:12px 14px;font:600 17.5px/1.2 var(--font-display);display:flex;justify-content:space-between;gap:10px;-webkit-tap-highlight-color:transparent}
.mod>summary::-webkit-details-marker{display:none}
.mod>summary::after{content:'›';font:400 22px/1 var(--font-body);color:var(--accent);transform:rotate(90deg);transition:transform .2s}
.mod[open]>summary::after{transform:rotate(-90deg)}
.mod[open]>summary{border-bottom:1px solid rgba(246,238,218,.1)}
.mod-b{padding:6px 14px 14px;font-size:15px;overflow-x:auto}
.mod-b h3{font-size:17px}
.mr{display:grid;gap:4px}.mr-gist{font-size:16px;line-height:1.45;margin:0 0 4px}
.mr-house{margin:2px 0;padding:8px 12px;border-radius:10px;background:var(--or-soft);font-size:14px}
.mr-ex{margin:6px 0;padding:10px 12px;border-radius:12px;background:rgba(0,0,0,.2);border-left:4px solid var(--or)}
.mr-ex b{display:block;font-size:14px;margin-bottom:4px}.mr-ex p{margin:0;font-size:14.5px;line-height:1.45}
.mr-tip{font-size:14px;line-height:1.5;margin:0}
.mr-with,.mr-off{margin:8px 0 0;font-size:13.5px;color:var(--mut)}
.mr-faq dt{font-weight:650;font-size:14px;margin-top:8px}.mr-faq dd{margin:2px 0 0;font-size:14px;line-height:1.45}
.mr-bal{margin:10px 0 0;padding:8px 12px;border-radius:10px;background:rgba(0,0,0,.2);font-size:13.5px}
.mr-tab{width:100%;border-collapse:collapse;font-size:14px;margin:4px 0}
.mr-tab th,.mr-tab td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);vertical-align:top}
.mr-tab th{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--mut)}
.end{margin:40px auto 0;padding-bottom:max(30px,env(safe-area-inset-bottom));text-align:center;border-top:1px solid var(--line);padding-top:26px;color:var(--mut)}
.end p{margin:12px auto 0;font-size:14px}
.ic{display:inline-block;width:1.15em;height:1.15em;vertical-align:-.2em;background:center/contain no-repeat}
.icw{white-space:nowrap}
/* iPad и шире: текст слева, снимки справа и едут вместе с главой */
@media (min-width:760px){
  h1{font-size:48px}
  .toc ol{grid-template-columns:repeat(2,minmax(0,1fr));column-gap:14px}
  .ch{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:30px;align-items:start}
  .ch .pics{margin-top:0;position:sticky;top:16px}
  .ch:not(:has(.pics)){display:block}
  .shot{width:100%}
  .houses{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (min-width:1100px){
  .ch{grid-template-columns:minmax(0,1fr) 360px;gap:44px}
  .toc ol{grid-template-columns:repeat(3,minmax(0,1fr))}
}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}.mod>summary::after{transition:none}}`;

const html = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="pretendenty-tutorial" content="${esc(VERSION)}">
<meta name="theme-color" content="#112c1e">
<title>Учебник — Претенденты</title>
<style>
${fontsCSS}
${css}
${iconCSS()}
</style>
</head>
<body>
${main}
</body>
</html>
`;

const out = [path.join(SRC, 'dist', 'tutorial.html')];
if (fs.existsSync(path.join(ROOT, '.pretendenty-site'))) out.push(path.join(ROOT, 'tutorial.html'));
for (const f of out) fs.writeFileSync(f, html);
console.log(`tutorial.html ${Math.round(Buffer.byteLength(html) / 1024)} KB, глав ${chapters.length}, снимков ${Object.keys(SHOTS.shots).length} (сделаны на ${SHOTS.version || '—'}), значков ${usedIcons.size}`);
