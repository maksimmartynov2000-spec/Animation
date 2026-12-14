// Печатный набор «Претендентов»: два PDF для копицентра — на листах A4 и на листах A3 (11.26).
//   npm run print               → .work/print/pdf/pretendenty-<версия>-A4.pdf и …-A3.pdf
//   node src/print.js html      → только страницы HTML и проверка, что всё влезло (быстро, без PDF)
//   node src/print.js png       → ещё и снимки нескольких листов (.work/print/png) — посмотреть глазами
// Порядок в файле — по рубашкам (решение владельца, 11.26): Владения, Двор, Дома, Вассалы, Бароны, Герцоги, Общий стол,
// Странники, Аномалии, Малые и Большие открытия, затем Правила и памятки. Каждая рубашка начинается с нового листа,
// карты идут со всеми копиями; пустых запасных карт нет; кодов на картах нет (11.26: были «ДВ-012» внизу карты).
// Раскладка: A4 альбомом — 8 карт (4 × 2), у каждой карты свои вылеты 3 мм, между картами полоса 6 мм в отход;
// A3 альбомом — 18 карт (6 × 3) вплотную: соседние карты делят одну линию реза (с полосами 18 карт на A3 не влезают).
// Лист лиц — за ним лист рубашек. Рубашка одна на все места листа, поэтому при любом перевороте попадёт на свою карту.
// Правила и памятки (133 × 88,9 мм) — текст с обеих сторон: оборот зеркален для переворота по короткому краю.
// Состав — как в игре: «Вера» спрятана (её карт нет), Твердыни и Придворные убраны, отложенные знамёна не печатаются.
// Беды (проклятия и козни) — по 3 копии каждой: в партии их по 1, 2 или 3 (настройка под модулем «Беды»).
'use strict';
global.self = global;
const fs = require('fs'), path = require('path'), cp = require('child_process'), { pathToFileURL } = require('url');
const SRC = __dirname, ROOT = path.join(SRC, '..'), OUT = path.join(ROOT, '.work', 'print');
const D = require('./data.js'), PC = require('./pcards.js'), Aid = require('./aid.js'), RC = require('./rulecards.js'), SYM = require('./symicons.js'), Eng = require('./engine.js');
const ART = new Function(fs.readFileSync(path.join(SRC, 'art.js'), 'utf8') + ';return ART;')();
const VERSION = (fs.readFileSync(path.join(SRC, 'ui.js'), 'utf8').match(/const VERSION = '([^']+)'/) || [])[1] || '?';
const R = D.RULES, PLAYERS = R.maxPlayers || 4;
const BAD_N = Eng.BAD_N, BAD_PRINT = Math.max(...BAD_N); // 11.24: копий каждой беды в наборе — наибольшее из настройки партии (по 3)
const ARGS = process.argv.slice(2);
const arg = (k) => { const a = ARGS.find(x => x === k || x.startsWith(k + '=')); return a == null ? null : a.includes('=') ? a.slice(a.indexOf('=') + 1) : true; };

// ---------- рисунки и значки: файлы из src/dist (в PDF встраиваются векторами) ----------
const asset = (p) => pathToFileURL(path.join(SRC, 'dist', p)).href;
const ICON = (k) => asset(`icons/i_${k}.svg`);
// 11.25: рисунки карт — «гибкие» копии (PCards.flexArt) в .work/print/artx: фигура видна целиком при любой высоте окна рисунка
const ARTX = path.join(OUT, 'artx'), artxDone = new Set();
function artx(p) {
  const dst = path.join(ARTX, path.basename(p));
  if (!artxDone.has(p)) { fs.mkdirSync(ARTX, { recursive: true }); fs.writeFileSync(dst, PC.flexArt(fs.readFileSync(path.join(SRC, 'dist', p), 'utf8'))); artxDone.add(p); }
  return pathToFileURL(dst).href;
}
PC.setup({ src: ICON, art: (k, id) => artx(k === '@' ? id : k === 'e' || k === 'c' || k === 'f' ? (ART[id] || `art/${id}.svg`) : `art/${k}_${id}.svg`) });
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ---------- какие модули есть в игре ----------
const MODS = D.MODULE_PICK.flatMap(k => D.modMembers(k)); // модули на выбор (замыслы — часть «Двора»)
const INGAME = new Set([...MODS, 'lords', 'great']); // + длина партии: бароны и герцоги
const pl = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; }; // 11.25: «63 листа», «32 карты» (было «63 листов», «32 карт»)
const MODON = (k) => INGAME.has(k) || k === 'court'; // тексты карт — со строками всех модулей игры (без спрятанной «Веры»)
const alts = (need) => String(need || '').split('|').map(a => a.split('&').filter(Boolean));
const playable = (need) => alts(need).some(a => a.every(k => INGAME.has(k)));
const grp = (k) => (D.MODULES[k] && D.MODULES[k].member) || k;
// стопка карты по её модулям: '' — основа; 'sieges' — модуль; 'sieges|spy|bad' — любой из; 'bad&sieges' — оба.
// drop — модуль самой колоды (странникам не нужна пометка «Странники»); бароны — в основе
function stackOf(need, drop) {
  const as = alts(need).filter(a => a.every(k => INGAME.has(k))).map(a => [...new Set(a.filter(k => k !== drop && k !== 'lords').map(grp))]);
  if (!as.length || as.some(a => !a.length)) return '';
  return as.map(a => a.join('&')).join('|');
}
const mname = (k) => (D.MODULES[k] || {}).name || k;
const micon = (k) => (D.MODULES[k] || {}).icon || '';
const orList = (xs) => (xs.length > 1 ? xs.slice(0, -1).join(', ') + ' или ' + xs[xs.length - 1] : xs[0]);
const stackName = (s) => (!s ? 'Основа' : orList(s.split('|').map(a => a.split('&').map(mname).join(' + '))));
const stackIcons = (s) => (!s ? '🏰' : [...new Set(s.split(/[|&]/))].map(micon).join(''));
const MORDER = ['', ...D.MODULE_PICK.map(grp), 'great'];
const stackRank = (s) => { const a = s.split('|'), first = a[0].split('&')[0]; return (MORDER.indexOf(first) + 1) * 10 + (a.length > 1 ? 5 : 0) + (s.includes('&') ? 3 : 0); };
const HKEYS = Object.keys(D.HOUSES);

// ---------- колоды: одна рубашка — одна колода — один файл ----------
const DECKS = [
  { key: 'estates', file: 'vladeniya', code: 'ВЛ', back: 'estates', title: 'Владения', use: 'рынок владений, проклятия и стартовые владения Домов' },
  { key: 'court', file: 'dvor', code: 'ДВ', back: 'court', title: 'Двор', use: 'личные колоды игроков и рынок двора: Подать, карты двора, стартовые и фамильные карты Домов, козни, грехи' },
  { key: 'houses', file: 'doma', code: 'ДМ', back: 'houses', title: 'Дома', use: 'карты Домов и их Наследники (Наследник — только в партии с баронами)' },
  { key: 'vassals', file: 'vassaly', code: 'ВС', back: 'vassals', title: 'Вассалы', use: 'колода и ряд вассалов' },
  { key: 'lords', file: 'barony', code: 'БР', back: 'lords', title: 'Бароны', use: 'колода и ряд баронов — средняя и длинная партия' },
  { key: 'foreign', file: 'gercogi', code: 'ГЦ', back: 'foreign', title: 'Герцоги', use: 'колода и ряд герцогов — длинная партия' },
  { key: 'balance', file: 'obshchiy-stol', code: 'СЛ', back: 'balance', title: 'Общий стол', use: 'карты провинций и карты модулей — лежат открыто' },
  { key: 'wand', file: 'stranniki', code: 'СН', back: 'wand', title: 'Странники', use: 'модуль «Странники»: колода и ряд странников' },
  { key: 'anom', file: 'anomalii', code: 'АН', back: 'anom', title: 'Аномалии', use: 'модуль «Аномалии»: одна случайная аномалия на партию' },
  { key: 'disc_s', file: 'otkrytiya-malye', code: 'МО', back: 'disc_s', title: 'Малые открытия', use: 'модуль «Открытия»: малые открытия (6-й круг)' },
  { key: 'disc_b', file: 'otkrytiya-bolshie', code: 'БО', back: 'disc_b', title: 'Большие открытия', use: 'модуль «Открытия»: большие открытия (9-й круг)' },
  { key: 'aid', file: 'pravila-pamyatki', code: 'ПМ', back: null, title: 'Правила и памятки', use: 'карточки правил основы — по одной; памятки — по две каждого вида (на двоих игроков); рубашки нет — текст с обеих сторон' },
];
const AID_COPIES = 2; // 11.26: памяток каждого вида — по одной на игрока, на двоих (было по 4)

function buildDecks(fmt = FORMATS.A4) {
  const decks = DECKS.map(d => Object.assign({}, d, { stacks: [] }));
  const deck = (k) => decks.find(d => d.key === k);
  // стопка: { key, title, icons, note, rank, items: [{ kind, id, o, n, name, house }] }
  const put = (d, s, item) => {
    let st = d.stacks.find(x => x.key === s.key);
    if (!st) d.stacks.push(st = Object.assign({ items: [] }, s));
    st.items.push(item);
  };
  const modStack = (s, note) => ({ key: s, title: stackName(s), icons: stackIcons(s), rank: stackRank(s), note: note || (s ? `только с модулем: ${stackName(s)}` : '') });
  const houseStack = (h, what) => {
    const H = D.HOUSES[h], need = stackOf(D.NEEDS.house[h]);
    return { key: 'house:' + h, title: `${what} — ${H.short}`, icons: H.sigil, house: h, rank: 1000 + HKEYS.indexOf(h), note: `в набор Дома${need ? `; Дом — только с модулем: ${stackName(need)}` : ''}` };
  };
  const hOk = (h) => playable(D.NEEDS.house[h]);

  // Двор: Подать — по startTax каждому игроку; рынок по стопкам модулей; стартовые карты Домов — по Домам
  const dv = deck('court'), C = D.COURT, NC = D.NEEDS.court || {};
  const RORD = { null: 0, undefined: 0, merchant: 1, scholar: 2, knight: 3, spy: 4, priest: 5 };
  put(dv, { key: 'tax', title: 'Подать', icons: '🪙', rank: 1, note: `по ${R.startTax} каждому игроку (на ${PLAYERS} игроков)` }, { kind: 'court', id: 'tax', o: {}, n: R.startTax * PLAYERS, name: C.tax.name });
  const market = Object.keys(C).filter(id => { const c = C[id]; return !c.start && !c.sig && !c.faith && !c.rule && !c.off && playable(c.sin ? 'sins' : NC[id]); })
    .sort((a, b) => (C[a].scheme || C[a].sin ? 9 : RORD[C[a].role]) - (C[b].scheme || C[b].sin ? 9 : RORD[C[b].role]) || C[a].cost - C[b].cost);
  for (const id of market) { const c = C[id], s = stackOf(c.sin ? 'sins' : NC[id]); put(dv, modStack(s), { kind: 'court', id, o: {}, n: (c.copies || 2) * (c.scheme ? BAD_PRINT : 1), name: c.name, beda: !!c.scheme }); }
  for (const h of HKEYS.filter(hOk)) {
    const H = D.HOUSES[h], ids = [...H.deck, H.courtier, H.courtier2].filter(id => id && C[id] && playable(NC[id]));
    for (const id of ids) put(dv, houseStack(h, 'стартовая колода'), { kind: 'court', id, o: C[id].sig ? {} : { start: h }, n: 1, name: C[id].name, house: h });
  }

  // Владения: рынок (по 3 копии), проклятия; стартовые владения Домов
  const vl = deck('estates'), E = D.ESTATES, NE = D.NEEDS.estate || {};
  const eNum = (id) => (E[id].n && E[id].n.length ? E[id].n[0] : 99);
  const emk = Object.keys(E).filter(id => { const e = E[id]; return !e.basic && !e.house && e.t !== 'hold' && !e.off && playable(NE[id]); }).sort((a, b) => eNum(a) - eNum(b) || E[a].cost - E[b].cost);
  for (const id of emk) put(vl, modStack(stackOf(NE[id])), { kind: 'estate', id, o: {}, n: (E[id].copies || 3) * (E[id].bad ? BAD_PRINT : 1), name: E[id].name, beda: !!E[id].bad });
  for (const id of Object.keys(E).filter(id => E[id].basic && (R.basicStock || {})[id])) put(vl, { key: 'stock', title: 'Запас', icons: '', rank: 1, note: 'общий запас' }, { kind: 'estate', id, o: {}, n: R.basicStock[id], name: E[id].name });
  for (const h of HKEYS.filter(hOk)) for (const id of D.HOUSES[h].estates) if (E[id]) put(vl, houseStack(h, 'стартовые владения'), { kind: 'estate', id, o: E[id].house ? {} : { start: h }, n: 1, name: E[id].name, house: h });

  // Дома: карта Дома и её Наследник
  const dm = deck('houses');
  for (const h of HKEYS.filter(hOk)) {
    const H = D.HOUSES[h], st = houseStack(h, 'Дом и Наследник');
    put(dm, st, { kind: 'house', id: h, o: {}, n: 1, name: H.name, house: h });
    if (H.heir && D.BAN[H.heir] && !D.BAN[H.heir].off && playable(D.NEEDS.ban[H.heir])) put(dm, st, { kind: 'ban', id: H.heir, o: {}, n: 1, name: D.regName(D.BAN[H.heir]), house: h });
  }

  // знамёна: свои колоды по ярусам; внутри — по направлениям и цене
  const DIR = Object.keys(D.DIRS || {});
  for (const [t, key, drop] of [['v', 'vassals'], ['l', 'lords'], ['g', 'foreign', 'great'], ['w', 'wand', 'wand']]) {
    const d = deck(key), B = D.BAN, NB = D.NEEDS.ban || {};
    const ids = Object.keys(B).filter(id => B[id].tier === t && !B[id].heir && !B[id].off && playable(NB[id])).sort((a, b) => DIR.indexOf(B[a].dir) - DIR.indexOf(B[b].dir) || B[a].cost - B[b].cost);
    for (const id of ids) put(d, modStack(stackOf(NB[id], drop)), { kind: 'ban', id, o: {}, n: 1, name: D.regName(B[id]) });
  }

  // общий стол: провинции и карты модулей
  const sl = deck('balance');
  for (const p in D.PROV) put(sl, { key: '', title: 'Провинции', icons: '🏰', rank: 0, note: 'в любой партии' }, { kind: 'prov', id: p, o: {}, n: 1, name: D.PROV[p].name });
  for (const m of PC.MOD_CARDS) put(sl, { key: 'mods', title: 'Карты модулей', icons: '', rank: 50, note: 'на стол — карты модулей, включённых в партию' }, { kind: 'module', id: m, o: {}, n: 1, name: m === 'sets' ? 'Длина партии' : mname(m) });

  // правила и памятки: карточки размером с памятку, текст с обеих сторон (11.26: правила основы — по одной, памятки — на двоих)
  const pm = deck('aid');
  RULE_CARDS.forEach((_, k) => put(pm, { key: 'rules', title: 'Правила', icons: '', rank: 0, note: 'по одной' }, { kind: 'rule', id: k + 1, o: {}, n: 1, name: `Правила ${k + 1}` }));
  put(pm, { key: 'aid', title: 'Памятки', icons: '', rank: 1, note: `по одной каждого вида каждому игроку (на ${AID_COPIES})` }, { kind: 'aid', id: 1, o: {}, n: AID_COPIES, name: 'Памятка 1: Ход / Рынок и знамёна' });
  put(pm, { key: 'aid', title: 'Памятки', icons: '', rank: 1 }, { kind: 'aid', id: 2, o: {}, n: AID_COPIES, name: 'Памятка 2: Значки / Словарь' });

  // аномалии и открытия: свои колоды (модули «Аномалии» и «Открытия»)
  const an = deck('anom');
  for (const id in D.ANOM) if (playable(D.NEEDS.anom[id])) put(an, modStack(stackOf(D.NEEDS.anom[id], 'anom')), { kind: 'anom', id, o: {}, n: 1, name: D.ANOM[id].name });
  for (const sz of ['s', 'b']) {
    const d = deck('disc_' + sz);
    for (const id in D.DISC) if (D.DISC[id].size === sz && playable(D.NEEDS.disc[id])) put(d, modStack(stackOf(D.NEEDS.disc[id], 'disc')), { kind: 'disc', id, o: {}, n: 1, name: D.DISC[id].name });
  }

  // порядок стопок, коды карт и листы
  for (const d of decks) {
    d.stacks.sort((a, b) => a.rank - b.rank);
    for (const s of d.stacks) if (s.items.some(it => it.beda)) s.note = `${s.note ? s.note + '; ' : ''}каждой беды — по ${BAD_PRINT} копии`;
    let i = 0;
    for (const s of d.stacks) for (const it of s.items) { it.code = `${d.code}-${String(++i).padStart(3, '0')}`; it.stack = s.key; }
    d.types = i;
    d.cards = d.stacks.reduce((a, s) => a + s.items.reduce((b, it) => b + it.n, 0), 0);
    d.slots = d.stacks.flatMap(s => s.items.flatMap(it => Array.from({ length: it.n }, (_, k) => ({ it, copy: k + 1 }))));
    paginate(d, fmt);
  }
  return decks;
}

// ---------- геометрия листа ----------
const CW = 63.5, CH = 88.9, BL = 3; // карта и вылет
const SW = CW + 2 * BL, SH = CH + 2 * BL; // 69.5 × 94.9
const ATW = 133, AW = ATW + 2 * BL; // правила и памятка: в обрез 133 мм, с вылетами 139
const mm = (n) => `${+n.toFixed(3)}mm`;
// сетка: cols × rows мест размером tw × th (в обрез), между ними gap мм в отход (0 — вплотную, одна линия реза на двоих)
function grid(PW, PH, cols, rows, tw, th, gap) {
  const W = cols * tw + (cols - 1) * gap + 2 * BL, H = rows * th + (rows - 1) * gap + 2 * BL;
  const X0 = (PW - W) / 2, Y0 = (PH - H) / 2, slots = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) slots.push({ r, c, x: X0 + BL + c * (tw + gap), y: Y0 + BL + r * (th + gap) });
  return { cols, rows, tw, th, gap, X0, Y0, slots };
}
const FORMATS = {
  A4: { key: 'A4', PW: 297, PH: 210, card: grid(297, 210, 4, 2, CW, CH, 2 * BL), aid: grid(297, 210, 2, 2, ATW, CH, 2 * BL) },
  A3: { key: 'A3', PW: 420, PH: 297, card: grid(420, 297, 6, 3, CW, CH, 0), aid: grid(420, 297, 3, 3, ATW, CH, 0) },
};
// листы раздела: каждая рубашка — с нового листа; пустые места последнего листа остаются пустыми (11.26: запасных карт нет)
function paginate(d, fmt) {
  d.layout = d.key === 'aid' ? fmt.aid : fmt.card;
  const per = d.layout.slots.length;
  d.sheets = [];
  for (let k = 0; k < d.slots.length; k += per) d.sheets.push(Array.from({ length: per }, (_, j) => d.slots[k + j] || null));
  d.spare = 0;
  return d;
}

// ---------- карты ----------
const AIDON = (k) => MODON(k) && k !== 'faith'; // памятка — для всех модулей игры
const aidIco = (k) => SYM.img(k, { src: ICON });
const AIDS = { 1: [Aid.front, Aid.back], 2: [Aid.icons, Aid.terms] };
const RULE_CARDS = RC.cards(R, D, Eng.R11.ROLE_ALLY); // [[лицо, оборот], …] — карточки правил основы
function aidHtml(kind, n, side) {
  const raw = kind === 'rule' ? RULE_CARDS[n - 1][side] : AIDS[n][side](R, aidIco, AIDON);
  return `<div class="pa pa${kind === 'rule' ? 'r' : n}" data-name="${kind === 'rule' ? 'Правила' : 'Памятка'} ${n}, ${side ? 'оборот' : 'лицо'}"><div class="pa-in">${SYM.iconizeHTML(raw, { src: ICON })}</div></div>`;
}
function cardHtml(slot) {
  const it = slot.it;
  if (it.kind === 'aid' || it.kind === 'rule') return aidHtml(it.kind, it.id, 0);
  return PC.wrap(it.kind, PC.card(it.kind, it.id, Object.assign({ bleed: true, mod: MODON, fit: false }, it.o)));
}

// ---------- страницы ----------
const CSS = (F) => `${fs.readFileSync(path.join(SRC, 'fonts', 'fonts.css'), 'utf8')}
${PC.CSS}
@page { size: ${F.PW}mm ${F.PH}mm; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
@media screen { body { background: #777; } .sheet { margin: 6mm auto; background: #fff; box-shadow: 0 1mm 4mm rgba(0,0,0,.35); } }
.sheet { position: relative; width: ${F.PW}mm; height: ${F.PH}mm; overflow: hidden; break-after: page; }
.cell { position: absolute; overflow: hidden; }
.cell > svg { display: block; }
.mk { position: absolute; background: #000; }
.lab { position: absolute; height: 3mm; font: 600 2.25mm/3mm Inter, -apple-system, sans-serif; color: #444; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lab b { font-weight: 800; color: #000; letter-spacing: .03em; }
.lab.r { text-align: right; }
/* памятка: две карты рядом (133 × 88,9 мм в обрез), та же рамка, что у карт; текст — из src/aid.js (один текст с листом «Памятка» в игре), в две колонки */
.pa { position: relative; width: ${AW}mm; height: ${SH}mm; padding: 5.4mm; background: #6e5a3c; font: 400 2.6mm/1.3 'Lora', Georgia, serif; color: #241d14; }
.pa2 { background: #3f5f6e; }
.par { background: #6b3a2e; } /* 11.26: карточки правил основы */
.pa .rp { margin: 0; line-height: 1.28; text-wrap-style: pretty; }
.pa .aid.rules > .sub + * { margin-top: 0.8mm; }
.pa .aid.rules .rule + .rule { margin-top: 0.6mm; }
.pa-in { position: relative; height: 100%; border-radius: 1.6mm; background: #f3ead6; padding: 2mm 2.6mm 3.2mm; box-shadow: 0 0 0 0.45mm #e7c66b, 0 0 0 0.8mm #2a2216; overflow: hidden; }
.pa .aid { height: 100%; column-count: 2; column-gap: 5mm; column-rule: 0.25mm solid #e0d2b2; column-fill: balance; }
.pa .aid > * { break-inside: avoid; }
.pa .aid > dl, .pa .aid > .igrid { break-inside: auto; }
.pa .aid > .sub { break-after: avoid; }
.pa .aid > * + * { margin-top: 1.4mm; }
/* 11.25: «Ход» — сетка вместо колонок: шагам хода нужна ширина, таблице дохода — нет (шрифт вырос с 2,9 до 3,2 мм) */
.pa .aid.front { column-count: auto; display: grid; grid-template-columns: 1.3fr 1fr; grid-template-rows: auto auto auto 1fr; column-gap: 5mm; align-content: start; }
.pa .aid.front > * + * { margin-top: 0; }
.pa .aid.front > .ah { grid-column: 1 / -1; }
.pa .aid.front > ol.steps { grid-column: 1; grid-row: 2 / span 3; border-right: 0.25mm solid #e0d2b2; padding-right: 2.5mm; margin-right: -2.5mm; }
.pa .aid.front > table.who { grid-column: 2; grid-row: 2; align-self: start; }
.pa .aid.front > .rule.dice { grid-column: 2; grid-row: 3; align-self: start; margin-top: 1.6mm; color: #5a4a2e; }
.pa .aid.front > .rule.goal { grid-column: 2; grid-row: 4; align-self: start; }
.pa .ah { column-span: all; display: flex; align-items: baseline; justify-content: space-between; border-bottom: 0.45mm solid #a8781c; padding-bottom: 0.6mm; margin-bottom: 1.6mm; }
.pa .ah span { font-size: 1.9mm; letter-spacing: .14em; text-transform: uppercase; color: #8a5f12; font-weight: 700; }
.pa .ah b { font-size: 5mm; font-weight: 700; line-height: 1.1; }
.pa img.ic { width: 1.15em; height: 1.15em; vertical-align: -0.2em; margin: 0; }
.pa ol.steps { margin: 0; padding: 0; list-style: none; counter-reset: st; }
.pa ol.steps li { counter-increment: st; display: grid; grid-template-columns: 1.2em minmax(0, 1fr); gap: 0.42em; align-items: start; break-inside: avoid; }
.pa ol.steps li + li { margin-top: 0.36em; }
.pa ol.steps li::before { content: counter(st); width: 1.72em; height: 1.72em; border-radius: 50%; background: #a8781c; color: #fff; font-weight: 700; font-size: 0.7em; line-height: 1; display: grid; place-items: center; margin-top: 0.06em; }
.pa table.who { width: 100%; border-collapse: collapse; }
.pa table.who th { font-size: max(1.8mm, 0.62em); font-weight: 700; letter-spacing: .05em; text-transform: uppercase; color: #6c5a3a; padding: 0 0.6mm 0.6mm; text-align: center; line-height: 1.15; }
.pa table.who td { border-top: 0.25mm solid #d6c6a2; padding: 0.3em 0.6mm; text-align: center; vertical-align: middle; font-weight: 700; line-height: 1.1; }
.pa table.who td:first-child { text-align: left; font-weight: 400; white-space: nowrap; }
.pa table.who td img.ic { margin-right: 0.6mm; }
.pa table.who td small { display: block; font-size: max(1.9mm, 0.68em); font-weight: 400; color: #6c5a3a; line-height: 1.15; margin-top: 0.08em; }
.pa table.who td.no { color: #9a8a6a; font-weight: 400; }
.pa table.who td.span { text-align: left; font-weight: 400; line-height: 1.2; white-space: normal; padding-top: 0.36em; } /* беда: строка во всю таблицу — она открывается в любой ход */
.pa .rule { display: grid; grid-template-columns: 1.3em minmax(0, 1fr); gap: 0.42em; align-items: start; }
.pa .rule > img.ic { width: 1.3em; height: 1.3em; margin: 0; }
.pa .rule .fl { display: block; white-space: nowrap; padding-left: 0.5em; } /* формула боя: строка на сторону */
.pa .rule > span, .pa ol.steps li > span, .pa dl > div { text-wrap-style: pretty; } /* только стиль переноса: краткое text-wrap на вложенных .icw отменило бы их nowrap (число отрывалось от монеты) */
.pa .rule.goal { background: #f0dfb4; border-radius: 1mm; padding: 0.4em 0.5em; margin-top: 2mm; } /* цель партии — плашкой под таблицей дохода */
.pa .key { background: #f0dfb4; border-radius: 1mm; padding: 0.7mm 1.3mm; font-weight: 700; text-align: center; }
.pa .foot { font-size: 2.2mm; color: #6c5a3a; border-top: 0.25mm dashed #c9b68e; padding-top: 0.8mm; }
.pa .sub { font-size: max(1.9mm, 0.64em); font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: #8a5f12; border-bottom: 0.2mm solid #d6c6a2; padding-bottom: 0.4mm; }
.pa .aid > .sub.brk { break-before: column; margin-top: 0; } /* «Знамёна» и «На картах» — вторая колонка */
.pa .aid > .ah + * { margin-top: 0; } /* верх обеих колонок — на одной высоте (отступ у первого блока был только слева) */
.pa .aid > .igrid + .sub:not(.brk) { margin-top: 0.85em; } /* перед следующим разделом — воздух */
.pa .sub + .igrid { margin-top: 1mm; }
.pa .igrid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.28em 1.6mm; }
.pa .igrid.one { grid-template-columns: 1fr; } /* с пояснениями — по одному в строке: названия не рвутся */
.pa .ii { display: grid; grid-template-columns: 1.22em minmax(0, 1fr); gap: 0.34em; align-items: center; line-height: 1.18; }
.pa .ii > img.ic { width: 1.22em; height: 1.22em; }
.pa .ii.wide { grid-column: 1 / -1; grid-template-columns: auto auto auto auto minmax(0, 1fr); gap: 0.2em; }
.pa .ii.wide > img.ic { width: 1.1em; height: 1.1em; }
.pa .ii.wide > span { margin-left: 0.3em; }
.pa .ii.full { grid-column: 1 / -1; } /* значок с длинной подписью — на всю ширину */
.pa dl { margin: 0; }
.pa .icw { white-space: nowrap; }
.pa .icw > img.ic-faith { margin: 0 -0.14em; } /* свеча узкая — без дыр вокруг */
.pa dl > div { line-height: 1.24; break-inside: avoid; }
.pa dl > div + div { margin-top: 0.8mm; }
.pa dt { display: inline; font-weight: 700; }
.pa dd { display: inline; margin: 0; }
.cell.blank { background: #fff; }
`;

// метки реза — на полях, по линиям реза сетки
function marks(F, g) {
  const t = 0.15, out = [], xs = new Set(), ys = new Set();
  for (const q of g.slots) { xs.add(+q.x.toFixed(3)); xs.add(+(q.x + g.tw).toFixed(3)); ys.add(+q.y.toFixed(3)); ys.add(+(q.y + g.th).toFixed(3)); }
  for (const x of xs) {
    out.push(`<i class="mk" style="left:${mm(x - t / 2)};top:${mm(3)};width:${mm(t)};height:${mm(g.Y0 - 4.5)}"></i>`);
    out.push(`<i class="mk" style="left:${mm(x - t / 2)};top:${mm(F.PH - g.Y0 + 1.5)};width:${mm(t)};height:${mm(g.Y0 - 4.5)}"></i>`);
  }
  for (const y of ys) {
    out.push(`<i class="mk" style="top:${mm(y - t / 2)};left:${mm(3)};height:${mm(t)};width:${mm(g.X0 - 4.5)}"></i>`);
    out.push(`<i class="mk" style="top:${mm(y - t / 2)};left:${mm(F.PW - g.X0 + 1.5)};height:${mm(t)};width:${mm(g.X0 - 4.5)}"></i>`);
  }
  return out.join('');
}
// подписи на полях: по куску над каждым столбцом (между метками реза); подписей больше, чем столбцов, — склеиваются
function labs(F, g, row, texts) {
  texts = texts.filter(Boolean);
  const n = g.cols, boxes = Array(n).fill('');
  if (texts.length <= n) texts.forEach((t, i) => { boxes[i === texts.length - 1 && texts.length > 1 ? n - 1 : i] = t; });
  else { const per = Math.ceil(texts.length / n); for (let i = 0; i < n; i++) boxes[i] = texts.slice(i * per, (i + 1) * per).join(' · '); }
  const y = row === 'top' ? 4.3 : F.PH - 7.3;
  return boxes.map((tx, c) => (tx ? `<div class="lab${c === n - 1 && n > 1 ? ' r' : ''}" style="left:${mm(g.X0 + BL + c * (g.tw + g.gap) + 1.5)};top:${mm(y)};width:${mm(g.tw - 3)}">${tx}</div>` : '')).join('');
}
// какие стопки на листе — словами (кодов на картах нет)
function sheetStacks(d, sh) {
  const out = [];
  for (const x of sh) if (x) {
    const s = d.stacks.find(q => q.key === x.it.stack), t = s.house ? `набор Дома: ${D.HOUSES[s.house].short}` : s.title;
    if (!out.includes(t)) out.push(t);
  }
  return out;
}
// место на листе: на обороте — зеркально (переворот по короткому краю); вплотную — вылет обрезан там, где сосед
function cellAt(g, q, mirror) {
  const c = mirror ? g.cols - 1 - q.c : q.c, x = g.X0 + BL + c * (g.tw + g.gap), y = q.y;
  let clip = '';
  if (!g.gap) clip = `clip-path:inset(${q.r > 0 ? BL : 0}mm ${c < g.cols - 1 ? BL : 0}mm ${q.r < g.rows - 1 ? BL : 0}mm ${c > 0 ? BL : 0}mm);`;
  return `left:${mm(x - BL)};top:${mm(y - BL)};width:${mm(g.tw + 2 * BL)};height:${mm(g.th + 2 * BL)};${clip}`;
}
function deckPages(F, d, file) {
  const g = d.layout, n = d.sheets.length, T = d.title.toUpperCase(), pages = [], aid = d.key === 'aid';
  const hint = aid ? 'двусторонняя · переворот по короткому краю · 100 %' : 'двусторонняя печать · масштаб 100 %';
  d.sheets.forEach((sh, i) => {
    const head = `<b>${esc(T)}</b> · лист ${i + 1} из ${n}`;
    const face = sh.map((x, k) => (x ? `<div class="cell" data-name="${esc(x.it.name)}" style="${cellAt(g, g.slots[k], false)}">${cardHtml(x)}</div>` : '')).join('');
    // оборот: у карт — рубашка на всех местах листа (так она попадёт на карту при любом перевороте); у правил и памяток — вторая сторона, зеркально
    const back = sh.map((x, k) => (aid ? (x ? `<div class="cell" data-name="${esc(x.it.name)}" style="${cellAt(g, g.slots[k], true)}">${aidHtml(x.it.kind, x.it.id, 1)}</div>` : '')
      : `<div class="cell" style="${cellAt(g, g.slots[k], true)}">${PC.back(d.back)}</div>`)).join('');
    const size = aid ? '133 × 88,9 мм' : '63,5 × 88,9 мм';
    pages.push(`<section class="sheet" data-deck="${d.key}" data-sheet="${i + 1}" data-side="face">${marks(F, g)}${face}
      ${labs(F, g, 'top', [head, aid ? '<b>ЛИЦО</b> — на обороте вторая сторона' : `<b>ЛИЦО</b> — на обороте рубашка «${esc(d.title)}»`, `${file} · Претенденты ${VERSION}`, hint])}
      ${labs(F, g, 'bottom', [sheetStacks(d, sh).join(' · '), `рез по меткам · ${size}`])}</section>`);
    pages.push(`<section class="sheet" data-deck="${d.key}" data-sheet="${i + 1}" data-side="back">${back}
      ${labs(F, g, 'top', [head, aid ? '<b>ОБОРОТ</b> — вторая сторона' : '<b>РУБАШКА</b> — оборот листа', `${file} · Претенденты ${VERSION}`, hint])}</section>`);
  });
  return pages;
}
// подгонка в странице; готовность — body[data-ready]
//   памятки: самый крупный шрифт, при котором текст влезает (от 3,5 мм ≈ 10 pt вниз; 11.25: было от 3 мм — на редких сторонах оставалась пустая треть);
//   карты (11.25): рисунок сам уступает место тексту (сетка карты, 34,3 → 25 мм); мало и этого — текст эффектов ужимается шагами по 1 %
//   (--k; на карте остаётся data-k). Ниже KMIN не ужимаем — такая карта попадёт в замечания: её текст надо сокращать.
const KMIN = 0.86;
const FIT_JS = `document.fonts.ready.then(() => {
  for (const a of document.querySelectorAll('.pa .aid')) {
    // 11.25: шаги хода, таблица, правило, строка словаря не должны рваться между колонками (у разорванного блока несколько прямоугольников)
    const whole = [...a.querySelectorAll('ol.steps, table.who, .rule, .ii, dl > div')];
    const over = () => a.scrollHeight > a.clientHeight + 0.5 || a.scrollWidth > a.clientWidth + 0.5 || whole.some(e => e.getClientRects().length > 1);
    let f = 3.5; a.style.fontSize = f + 'mm';
    while (f > 2.2 && over()) { f = +(f - 0.05).toFixed(2); a.style.fontSize = f + 'mm'; }
  }
  for (const c of document.querySelectorAll('.pcard')) {
    const pan = c.querySelector('.pc-panel'), eff = c.querySelector('.pc-eff');
    if (!pan || !eff) continue;
    // 11.25: мерим по низу карты — строке с ценой: лишний текст сначала сдвигает её в нижнее поле панели, а высота прокрутки панели при этом ещё не растёт
    const foot = c.querySelector('.pc-foot'), pad = parseFloat(getComputedStyle(pan).paddingBottom);
    const over = () => pan.scrollHeight > pan.clientHeight + 0.5 || (foot && foot.getBoundingClientRect().bottom > pan.getBoundingClientRect().bottom - pad + 0.3);
    let k = 1;
    while (k > ${KMIN} && over()) { k = +(k - 0.01).toFixed(2); eff.style.setProperty('--k', k); }
    if (k < 1) c.dataset.k = k;
  }
  document.body.dataset.ready = '1';
});`;
const page = (F, title, body) => `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS(F)}</style></head><body>${body}<script>${FIT_JS}</script></body></html>`;

// ---------- браузер: проверка, что всё влезло; PDF; снимки ----------
const fileOf = (F) => `pretendenty-${VERSION}-${F.key}.pdf`;
async function render(books, { pdf, png }) {
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 });
  const problems = [], made = [];
  for (const { F, decks, html } of books) {
    const p = await ctx.newPage();
    await p.goto(pathToFileURL(html).href, { waitUntil: 'load' });
    await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(im => (im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; })))); });
    await p.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 120000 });
    const res = await p.evaluate(() => {
      const bad = [], broken = [...document.images].filter(im => !im.naturalWidth).map(im => im.src.split('/').pop());
      for (const sec of document.querySelectorAll('.sheet')) for (const cell of sec.querySelectorAll('.cell')) {
        const where = `${sec.dataset.deck}, лист ${sec.dataset.sheet} (${sec.dataset.side === 'face' ? 'лицо' : 'оборот'}) «${cell.dataset.name || 'рубашка'}»`;
        const pan = cell.querySelector('.pc-panel, .pa-in');
        if (!pan) continue;
        const box = pan.querySelector('.aid') || pan; // у памяток лишнее уходит в третью колонку — вбок
        const pr = pan.getBoundingClientRect(), foot = pan.querySelector('.pc-foot');
        const sink = foot ? foot.getBoundingClientRect().bottom - (pr.bottom - parseFloat(getComputedStyle(pan).paddingBottom)) : 0; // строка с ценой съехала в нижнее поле
        const over = Math.max(box.scrollHeight - box.clientHeight, box.scrollWidth - box.clientWidth, sink > 0.6 ? Math.ceil(sink) : 0);
        if (over > 1 || sink > 0.6) bad.push(`${where}: текст не влез на ${over}px`);
        for (const el of pan.querySelectorAll('.pc-foot > *, .pc-mtag, .pc-stag, .pc-name, .pc-type, .ah b')) {
          const r = el.getBoundingClientRect();
          if (el.scrollWidth > el.clientWidth + 1 || r.right > pr.right + 0.5 || r.left < pr.left - 0.5) bad.push(`${where}: «${el.textContent.trim().slice(0, 30)}» шире места`);
        }
      }
      for (const a of document.querySelectorAll('.pa .aid')) { const f = parseFloat(a.style.fontSize); if (f < 2.6) bad.push(`${a.closest('.pa').dataset.name}: шрифт ${f} мм — мелко, текст надо сокращать`); }
      return { bad, broken, sheets: document.querySelectorAll('.sheet').length };
    });
    if (res.broken.length) problems.push(`${F.key}: не загрузились рисунки ${[...new Set(res.broken)].join(', ')}`);
    for (const b of res.bad) problems.push(`${F.key}: ${b}`);
    if (pdf) { const out = path.join(OUT, 'pdf', fileOf(F)); await p.pdf({ path: out, preferCSSPageSize: true, printBackground: true }); made.push(out); }
    if (png) {
      const secs = await p.$$('.sheet'), want = new Set();
      decks.forEach(d => want.add(d.key));
      let k = 0; for (const sec of secs) { const dk = await sec.getAttribute('data-deck'); if (want.has(dk)) { want.delete(dk); await sec.screenshot({ path: path.join(OUT, 'png', `${F.key}-${String(++k).padStart(2, '0')}-${dk}.png`) }); } }
    }
    await p.close();
    const sheets = decks.reduce((a, d) => a + d.sheets.length, 0), cards = decks.reduce((a, d) => a + d.cards, 0);
    console.log(`${F.key}: ${cards} ${pl(cards, 'карта', 'карты', 'карт')}, ${sheets} ${pl(sheets, 'лист', 'листа', 'листов')} ${F.key} (страниц — ${res.sheets})${res.bad.length ? ` — замечаний: ${res.bad.length}` : ''}`);
    for (const d of decks) console.log(`   ${d.title}: ${d.cards} ${pl(d.cards, 'карта', 'карты', 'карт')}, ${d.sheets.length} ${pl(d.sheets.length, 'лист', 'листа', 'листов')}`);
  }
  await browser.close();
  return { problems, made };
}

async function main() {
  const t0 = Date.now();
  const only = arg('only') ? String(arg('only')).split(',') : null;
  const pdf = !arg('html'), png = !!arg('png');
  // pdf/ чистим только при сборке PDF: проверка «html» (тест, npm run check) не стирает уже собранные файлы
  for (const dir of ['html', 'pdf', 'png']) { fs.mkdirSync(path.join(OUT, dir), { recursive: true }); if (dir === 'html' || (dir === 'pdf' && pdf)) for (const f of fs.readdirSync(path.join(OUT, dir))) fs.unlinkSync(path.join(OUT, dir, f)); }
  const books = [];
  for (const F of [FORMATS.A4, FORMATS.A3]) {
    if (only && !only.includes(F.key)) continue;
    const decks = buildDecks(F), html = path.join(OUT, 'html', `pretendenty-${F.key}.html`);
    fs.writeFileSync(html, page(F, `Претенденты ${VERSION} — ${F.key}`, decks.flatMap(d => deckPages(F, d, fileOf(F))).join('\n')));
    books.push({ F, decks, html });
  }
  const all = books[0].decks;
  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({ version: VERSION, players: PLAYERS, files: books.map(b => fileOf(b.F)), decks: all.map(d => ({ key: d.key, back: d.back, title: d.title, cards: d.cards,
    stacks: d.stacks.map(s => ({ key: s.key, title: s.title, house: s.house || null, items: s.items.map(it => ({ kind: it.kind, id: it.id, n: it.n, name: it.name, start: (it.o && it.o.start) || null })) })) })) }, null, 1));
  const { problems, made } = await render(books, { pdf, png });
  const cards = all.reduce((a, d) => a + d.cards, 0);
  console.log(`итого: разделов по рубашкам — ${all.length}, ${cards} ${pl(cards, 'карта', 'карты', 'карт')}; файлы: ${made.length ? made.map(f => path.relative(ROOT, f)).join(', ') : 'без PDF'}`);
  if (problems.length) { console.log(`ЗАМЕЧАНИЯ (${problems.length}):\n  ` + problems.join('\n  ')); process.exitCode = 1; } else console.log('всё влезло: замечаний нет');
  console.log(`готово за ${Math.round((Date.now() - t0) / 1000)} с`);
}
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { buildDecks, DECKS, FORMATS, AID_COPIES };
