// Печатный набор «Претендентов» (11.23): листы PDF для копицентра.
//   npm run print                → .work/print/pdf: паспорт печати, по файлу на колоду, проба размера; архив .work/print/pretendenty-pechat-<версия>.zip
//   node src/print.js html       → только страницы HTML и проверка, что всё влезло (быстро, без PDF)
//   node src/print.js only=dvor  → только колоды, в имени файла которых есть «dvor» (несколько — через запятую)
//   node src/print.js png        → ещё и снимки листов (.work/print/png) — посмотреть глазами
// Раскладка: A4 альбомом, 8 карт (4 × 2), у каждой карты свои вылеты 3 мм (между картами полоса 6 мм — в отход).
// Сетка стоит ровно по центру листа, на обороте у всех мест одна и та же рубашка колоды: при любом перевороте листа
// (по длинному или по короткому краю) рубашка попадёт на свою карту. Метки реза — на полях лицевой стороны.
// Состав — как в игре: «Вера» спрятана (её карт нет), Твердыни и Придворные убраны, отложенные знамёна не печатаются.
// Карты, которых нет без модуля, — отдельными стопками внутри колоды: на лице плашка модуля и код карты («ДВ-012»).
// 11.24: беды (проклятия и козни) — по 3 копии каждой: в партии их по 1, 2 или 3 (настройка под модулем «Беды»), лишние убирают — паспорт, раздел 5.
'use strict';
global.self = global;
const fs = require('fs'), path = require('path'), cp = require('child_process'), { pathToFileURL } = require('url');
const SRC = __dirname, ROOT = path.join(SRC, '..'), OUT = path.join(ROOT, '.work', 'print');
const D = require('./data.js'), PC = require('./pcards.js'), Aid = require('./aid.js'), SYM = require('./symicons.js'), Eng = require('./engine.js');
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
  { key: 'court', file: '01-dvor', code: 'ДВ', back: 'court', title: 'Двор', use: 'личные колоды игроков и рынок двора: Подать, карты двора, стартовые и фамильные карты Домов, козни, грехи' },
  { key: 'estates', file: '02-vladeniya', code: 'ВЛ', back: 'estates', title: 'Владения', use: 'рынок владений, проклятия и стартовые владения Домов' },
  { key: 'houses', file: '03-doma', code: 'ДМ', back: 'houses', title: 'Дома', use: 'карты Домов и их Наследники (Наследник — только в партии с баронами)' },
  { key: 'vassals', file: '04-vassaly', code: 'ВС', back: 'vassals', title: 'Вассалы', use: 'колода и ряд вассалов' },
  { key: 'lords', file: '05-barony', code: 'БР', back: 'lords', title: 'Бароны', use: 'колода и ряд баронов — средняя и длинная партия' },
  { key: 'foreign', file: '06-gercogi', code: 'ГЦ', back: 'foreign', title: 'Герцоги', use: 'колода и ряд герцогов — длинная партия' },
  { key: 'balance', file: '07-obshchiy-stol', code: 'СЛ', back: 'balance', title: 'Общий стол', use: 'карты провинций и карты модулей — лежат открыто' },
  { key: 'aid', file: '08-pamyatki', code: 'ПМ', back: null, title: 'Памятки', use: 'по две памятки каждому игроку; у памяток нет рубашки — текст с обеих сторон' },
  { key: 'wand', file: '09-stranniki', code: 'СН', back: 'wand', title: 'Странники', use: 'модуль «Странники»: колода и ряд странников' },
  { key: 'anom', file: '10-anomalii', code: 'АН', back: 'anom', title: 'Аномалии', use: 'модуль «Аномалии»: одна случайная аномалия на партию' },
  { key: 'disc_s', file: '11-otkrytiya-malye', code: 'МО', back: 'disc_s', title: 'Малые открытия', use: 'модуль «Открытия»: малые открытия (6-й круг)' },
  { key: 'disc_b', file: '12-otkrytiya-bolshie', code: 'БО', back: 'disc_b', title: 'Большие открытия', use: 'модуль «Открытия»: большие открытия (9-й круг)' },
];

function buildDecks() {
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

  // памятки: две карты, у каждой текст с обеих сторон
  const pm = deck('aid');
  put(pm, { key: '', title: 'Памятки', icons: '', rank: 0, note: `по одной каждого вида каждому игроку` }, { kind: 'aid', id: 1, o: {}, n: PLAYERS, name: 'Памятка 1: Ход / Рынок и знамёна' });
  put(pm, { key: '', title: 'Памятки', icons: '', rank: 0 }, { kind: 'aid', id: 2, o: {}, n: PLAYERS, name: 'Памятка 2: Значки / Словарь' });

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
    for (const s of d.stacks) if (s.items.some(it => it.beda)) s.note = `${s.note ? s.note + '; ' : ''}каждой беды — по ${BAD_PRINT} копии: сколько оставить — раздел 5`;
    let i = 0;
    for (const s of d.stacks) for (const it of s.items) { it.code = `${d.code}-${String(++i).padStart(3, '0')}`; it.stack = s.key; }
    d.types = i;
    d.cards = d.stacks.reduce((a, s) => a + s.items.reduce((b, it) => b + it.n, 0), 0);
    const slots = d.stacks.flatMap(s => s.items.flatMap(it => Array.from({ length: it.n }, (_, k) => ({ it, copy: k + 1 }))));
    d.layout = d.key === 'aid' ? AID_SLOTS : CARD_SLOTS;
    const per = d.layout.length;
    d.sheets = [];
    if (d.key === 'aid') { // памятки: на листе один вид — при любом перевороте листа оборот попадёт на свою памятку
      for (const id of [1, 2]) { const xs = slots.filter(x => x.it.id === id); for (let k = 0; k < xs.length; k += per) d.sheets.push(Array.from({ length: per }, (_, j) => xs[k + j] || null)); }
      d.spare = 0;
    } else {
      for (let k = 0; k < slots.length; k += per) d.sheets.push(Array.from({ length: per }, (_, j) => slots[k + j] || null));
      d.spare = d.sheets.reduce((a, sh) => a + sh.filter(x => !x).length, 0);
    }
  }
  return decks;
}

// ---------- геометрия листа ----------
const PW = 297, PH = 210; // A4 альбомом, мм
const CW = 63.5, CH = 88.9, BL = 3; // карта и вылет
const SW = CW + 2 * BL, SH = CH + 2 * BL; // 69.5 × 94.9
const COLS = 4, ROWS = 2;
const X0 = (PW - COLS * SW) / 2, Y0 = (PH - ROWS * SH) / 2; // поля: 9.5 и 10.05 мм — сетка ровно по центру
const mm = (n) => `${+n.toFixed(3)}mm`;
const cellX = (c) => X0 + c * SW, cellY = (r) => Y0 + r * SH;
// места на листе: карта — одна ячейка; памятка — две ячейки рядом без полосы между ними (133 × 88,9 мм, как открытка)
const CARD_SLOTS = Array.from({ length: COLS * ROWS }, (_, k) => ({ r: Math.floor(k / COLS), c: k % COLS, w: 1 }));
const AID_SLOTS = [{ r: 0, c: 0, w: 2 }, { r: 0, c: 2, w: 2 }, { r: 1, c: 0, w: 2 }, { r: 1, c: 2, w: 2 }];
const AW = 2 * SW, ATW = 2 * SW - 2 * BL; // памятка с вылетами и в обрез: 139 и 133 мм

// ---------- карты ----------
const AIDON = (k) => MODON(k) && k !== 'faith'; // памятка — для всех модулей игры
const aidIco = (k) => SYM.img(k, { src: ICON });
const AIDS = { 1: [Aid.front, Aid.back], 2: [Aid.icons, Aid.terms] };
function aidHtml(n, side, code) {
  const h = SYM.iconizeHTML(AIDS[n][side](R, aidIco, AIDON), { src: ICON });
  return `<div class="pa pa${n}"><div class="pa-in">${h}<span class="pc-code">${code} · Претенденты ${VERSION}</span></div></div>`;
}
function cardHtml(slot, deck) {
  const it = slot.it;
  if (it.kind === 'aid') return aidHtml(it.id, 0, it.code);
  return PC.wrap(it.kind, PC.card(it.kind, it.id, Object.assign({ bleed: true, mod: MODON, code: it.code, fit: false }, it.o)));
}
function spareHtml(d) {
  const [c0, c1] = PC.BACKS[d.back] ? PC.BACKS[d.back].c : ['#7a5e40', '#523e29'];
  return PC.wrap('module', `<div class="pcard pc-misc pc-bleed pc-spare" style="--c:${c0};--cd:${c1}"><div class="pc-panel"><div class="sp-in"><b>Запасная карта</b><span>колода «${esc(d.title)}»</span><small>чистая — впишите от руки вместо потерянной или испорченной</small></div><span class="pc-code">${d.code}-запас</span></div></div>`);
}

// ---------- страницы ----------
const CSS = () => `${fs.readFileSync(path.join(SRC, 'fonts', 'fonts.css'), 'utf8')}
${PC.CSS}
@page { size: ${PW}mm ${PH}mm; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
@media screen { body { background: #777; } .sheet { margin: 6mm auto; background: #fff; box-shadow: 0 1mm 4mm rgba(0,0,0,.35); } }
.sheet { position: relative; width: ${PW}mm; height: ${PH}mm; overflow: hidden; break-after: page; }
.cell { position: absolute; height: ${SH}mm; overflow: hidden; }
.cell > svg { display: block; }
.mk { position: absolute; background: #000; }
.lab { position: absolute; height: 3mm; font: 600 2.25mm/3mm Inter, -apple-system, sans-serif; color: #444; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lab b { font-weight: 800; color: #000; letter-spacing: .03em; }
.lab.r { text-align: right; }
/* запасная карта */
.pcw .pc-spare .pc-panel { display: flex; align-items: center; justify-content: center; text-align: center; }
.pcw .pc-spare .sp-in { display: grid; gap: 1.6mm; padding: 0 3mm; color: #8a7a5c; }
.pcw .pc-spare .sp-in b { font-size: 3.6mm; color: #6c5a3a; }
.pcw .pc-spare .sp-in span { font-size: 2.6mm; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--cd); }
.pcw .pc-spare .sp-in small { font-size: 2.3mm; line-height: 1.3; font-style: italic; }
/* памятка: две карты рядом (133 × 88,9 мм в обрез), та же рамка, что у карт; текст — из src/aid.js (один текст с листом «Памятка» в игре), в две колонки */
.pa { position: relative; width: ${AW}mm; height: ${SH}mm; padding: 5.4mm; background: #6e5a3c; font: 400 2.6mm/1.3 'Lora', Georgia, serif; color: #241d14; }
.pa2 { background: #3f5f6e; }
.pa-in { position: relative; height: 100%; border-radius: 1.6mm; background: #f3ead6; padding: 2mm 2.6mm 3.2mm; box-shadow: 0 0 0 0.45mm #e7c66b, 0 0 0 0.8mm #2a2216; overflow: hidden; }
.pa .pc-code { position: absolute; left: 0; right: 0; bottom: 0.4mm; text-align: center; font: 700 1.5mm/1 Inter, sans-serif; letter-spacing: .1em; color: rgba(36,29,20,.5); }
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

function marks(layout) {
  const t = 0.15, out = [], xs = new Set(), ys = new Set();
  for (const q of layout) { xs.add(+(cellX(q.c) + BL).toFixed(3)); xs.add(+(cellX(q.c + q.w - 1) + SW - BL).toFixed(3)); ys.add(+(cellY(q.r) + BL).toFixed(3)); ys.add(+(cellY(q.r) + SH - BL).toFixed(3)); }
  for (const x of xs) {
    out.push(`<i class="mk" style="left:${mm(x - t / 2)};top:${mm(3)};width:${mm(t)};height:${mm(Y0 - 4.5)}"></i>`);
    out.push(`<i class="mk" style="left:${mm(x - t / 2)};top:${mm(PH - Y0 + 1.5)};width:${mm(t)};height:${mm(Y0 - 4.5)}"></i>`);
  }
  for (const y of ys) {
    out.push(`<i class="mk" style="top:${mm(y - t / 2)};left:${mm(3)};height:${mm(t)};width:${mm(X0 - 4.5)}"></i>`);
    out.push(`<i class="mk" style="top:${mm(y - t / 2)};left:${mm(PW - X0 + 1.5)};height:${mm(t)};width:${mm(X0 - 4.5)}"></i>`);
  }
  return out.join('');
}
// подписи на полях: над каждой картой — свой кусок, между метками реза
function labs(row, texts) {
  const y = row === 'top' ? 4.3 : PH - 7.3;
  return texts.map((tx, c) => (tx ? `<div class="lab${c === COLS - 1 ? ' r' : ''}" style="left:${mm(cellX(c) + BL + 1.5)};top:${mm(y)};width:${mm(CW - 3)}">${tx}</div>` : '')).join('');
}
// какие стопки на листе: «Основа ДВ-002…009», наборы Домов — одной строкой: «наборы Домов: Олени, Совы ДМ-001…004»
function sheetStacks(d, sh) {
  const by = new Map(), span = (codes) => `${codes[0]}${codes[codes.length - 1] !== codes[0] ? `…${codes[codes.length - 1].slice(3)}` : ''}`;
  for (const x of sh) if (x) {
    const s = d.stacks.find(q => q.key === x.it.stack), k = s.house ? 'house' : s.key;
    const e = by.get(k) || { s, codes: [], hs: [] }; e.codes.push(x.it.code); if (s.house && !e.hs.includes(s.house)) e.hs.push(s.house); by.set(k, e);
  }
  return [...by.values()].flatMap(({ s, codes, hs }) => (hs.length ? [`наборы Домов: ${hs.map(h => D.HOUSES[h].short).join(', ')}`, span(codes)] : [`${esc(s.title)} ${span(codes)}`]));
}
// разложить строки по трём подписям нижнего поля (каждая — между метками реза своего столбца)
function packLabels(xs, boxes = 3, max = 44) {
  const out = Array(boxes).fill('');
  let b = 0;
  for (const x of xs) {
    if (out[b] && (out[b] + ' · ' + x).length > max && b < boxes - 1) b++;
    out[b] = out[b] ? `${out[b]} · ${x}` : x;
  }
  return out;
}
function deckPages(d) {
  const n = d.sheets.length, T = d.title.toUpperCase(), pages = [], aid = d.key === 'aid';
  d.sheets.forEach((sh, i) => {
    const head = `<b>${esc(T)}</b> · лист ${i + 1} из ${n}`;
    const cells = (side) => sh.map((x, k) => {
      const q = d.layout[k];
      let h;
      if (aid) h = x ? aidHtml(x.it.id, side, x.it.code) : '';
      else h = side === 0 ? (x ? cardHtml(x, d) : spareHtml(d)) : PC.back(d.back);
      return `<div class="cell${h ? '' : ' blank'}" style="left:${mm(cellX(q.c))};top:${mm(cellY(q.r))};width:${mm(q.w * SW)}">${h}</div>`;
    }).join('');
    const what = aid ? `памятка ${sh.find(Boolean).it.id} · 133 × 88,9 мм` : 'рез по меткам · 63,5 × 88,9 мм';
    pages.push(`<section class="sheet" data-deck="${d.key}" data-sheet="${i + 1}" data-side="face">${marks(d.layout)}${cells(0)}
      ${labs('top', [head, aid ? '<b>ЛИЦО</b> — на обороте вторая сторона памяток' : `<b>ЛИЦО</b> — на обороте рубашка «${esc(d.title)}»`, `${d.file}.pdf · Претенденты ${VERSION}`, 'двусторонняя печать · масштаб 100 %'])}
      ${labs('bottom', aid ? ['рез по меткам: 4 памятки на листе', '', what, 'текст с обеих сторон, рубашки нет'] : [...packLabels(sheetStacks(d, sh)), what])}</section>`);
    pages.push(`<section class="sheet" data-deck="${d.key}" data-sheet="${i + 1}" data-side="back">${cells(1)}
      ${labs('top', [head, aid ? '<b>ОБОРОТ</b> памяток' : '<b>РУБАШКА</b> — оборот листа', `${d.file}.pdf · Претенденты ${VERSION}`, aid ? 'на листе один вид памятки' : 'одна рубашка на всю колоду'])}</section>`);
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
  for (const c of document.querySelectorAll('.pcard:not(.pc-spare)')) {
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
const page = (title, body, extraCss = '') => `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS()}${extraCss}</style></head><body>${body}<script>${FIT_JS}</script></body></html>`;

// ---------- паспорт печати ----------
function passport(decks) {
  const all = decks.reduce((a, d) => a + d.cards, 0), sheets = decks.reduce((a, d) => a + d.sheets.length, 0);
  const swatch = (d) => (d.back ? `<span class="sw">${PC.back(d.back, { web: true })}</span>` : '<span class="sw none">обе стороны — текст</span>');
  const rng = (items) => (items.length > 1 ? `${items[0].code}…${items[items.length - 1].code.slice(3)}` : items[0].code);
  const cnt = (s) => s.items.reduce((a, it) => a + it.n, 0);
  const files = decks.map(d => `<tr><td class="c">${d.file.slice(0, 2)}</td><td class="fn"><b>${d.file}.pdf</b></td><td>${swatch(d)}</td><td><b>${esc(d.title)}</b><br><small>${esc(d.use)}</small></td><td class="c">${d.cards}</td><td class="c">${d.sheets.length}</td></tr>`).join('');
  const stacks = decks.map(d => `<div class="dk"><h3>${d.back ? swatch(d) : ''} ${d.file.slice(0, 2)} · ${esc(d.title)} — ${d.cards} ${pl(d.cards, 'карта', 'карты', 'карт')}${d.spare ? ` <small>(+ ${d.spare} ${pl(d.spare, 'запасная пустая', 'запасные пустые', 'запасных пустых')})</small>` : ''}</h3><table class="st"><colgroup><col style="width:15mm"><col><col style="width:12mm"><col style="width:30mm"></colgroup>${d.stacks.filter(s => !s.house).map(s => `<tr><td class="ic">${s.icons}</td><td><b>${esc(s.title)}</b>${s.note ? `<br><small>${esc(s.note)}</small>` : ''}</td><td class="c">${cnt(s)}</td><td class="cd">${rng(s.items)}</td></tr>`).join('')}${d.stacks.some(s => s.house) ? `<tr><td class="ic"></td><td><b>Наборы Домов</b><br><small>по Дому: см. «Наборы Домов» ниже</small></td><td class="c">${d.stacks.filter(s => s.house).reduce((a, s) => a + cnt(s), 0)}</td><td class="cd">${rng(d.stacks.filter(s => s.house).flatMap(s => s.items))}</td></tr>` : ''}</table></div>`).join('');
  const dk = (k) => decks.find(d => d.key === k);
  const hs = HKEYS.filter(h => dk('houses').stacks.some(s => s.house === h)).map(h => {
    const H = D.HOUSES[h], of = (k) => (dk(k).stacks.find(s => s.house === h) || { items: [] }).items;
    // 11.25: каждая карта — на своей строке (раньше шли через запятую, и код отрывался от названия)
    const li = (items) => items.map(it => `<span class="ln"><span class="cd">${it.code}</span> ${esc(it.name)}</span>`).join('');
    const need = stackOf(D.NEEDS.house[h]);
    return `<tr><td class="ic">${H.sigil}</td><td><b>${esc(H.name)}</b>${need ? `<br><small>только с модулем: ${esc(stackName(need))}</small>` : ''}</td><td>${li(of('houses'))}</td><td>${li(of('estates'))}</td><td>${li(of('court'))}<span class="ln">+&nbsp;${R.startTax}&nbsp;×&nbsp;«Подать»</span></td></tr>`;
  }).join('');
  // модули: какие стопки убрать, если модуль выключен
  const mods = [...D.MODULE_PICK.map(grp), 'great'].map(m => {
    const rows = [];
    for (const d of decks) for (const s of d.stacks) {
      const keys = s.house ? stackOf(D.NEEDS.house[s.house]) : s.key;
      if (!keys || !keys.split(/[|&]/).includes(m)) continue;
      // 11.25: без повтора названий — они уже стоят в имени стопки («Осады, Шпионаж или Беды ВЛ-021 (нужна, если включён любой из них)»)
      const how = keys.includes('|') ? ` <small>(${s.items.length > 1 ? 'нужны' : 'нужна'}, если включён любой из них)</small>` : keys.includes('&') ? ' <small>(только когда включены оба)</small>' : '';
      rows.push(`${esc(d.title)}: ${esc(s.title)} ${rng(s.items)}${how}`);
    }
    const whole = { wand: 'колода «Странники» целиком', anom: 'колода «Аномалии» целиком', disc: 'колоды «Малые открытия» и «Большие открытия» целиком', great: 'колода «Герцоги» целиком (короткая и средняя партия)' }[m];
    if (whole) rows.unshift(whole);
    // 11.25: карта модуля в колоде «Общий стол» — у каждого модуля (раньше строка была только у «Замыслов»)
    const mc = ((dk('balance').stacks.find(s => s.key === 'mods') || {}).items || []).find(it => it.id === m);
    if (mc) rows.push(`${esc(dk('balance').title)}: карта модуля ${mc.code}`);
    return `<tr><td class="ic">${m === 'great' ? '🧭' : micon(m)}</td><td><b>${esc(m === 'great' ? 'Герцоги' : mname(m))}</b></td><td>${rows.join('<br>') || '—'}</td></tr>`;
  }).join('');
  // 11.24: беды напечатаны по BAD_PRINT копии; в партии — по 1, 2 или 3, как выбрано под модулем «Беды»
  const bl = decks.flatMap(d => d.stacks.flatMap(s => s.items.filter(it => it.beda).map(it => ({ d, s, it }))));
  const NUM = { 1: 'одной', 2: 'две', 3: 'три' }, nw = (n) => NUM[n] || String(n);
  const bedaRows = bl.map(({ d, s, it }) => `<tr><td class="cd">${it.code}</td><td>${esc(it.name)}${s.key !== 'bad' ? ` <small>(${s.key.includes('|') ? esc(s.title) : `нужен ещё модуль ${s.key.split('&').filter(k => k !== 'bad').map(k => `«${esc(mname(k))}»`).join(', ')}`})</small>` : ''}</td><td>${esc(d.title)}: ${D.ESTATES[it.id] ? 'проклятие' : 'козни'}</td><td class="c">×${it.n}</td></tr>`).join('');
  const bedaHow = BAD_N.map(n => `<li><b>«по ${n}»</b> — ${n === BAD_PRINT ? `кладите все ${nw(n)} копии` : `уберите по ${nw(BAD_PRINT - n)} копии каждой беды, останется по ${nw(n)}`}${n === BAD_PRINT ? '. Так в игре по умолчанию' : ''}</li>`).join('');
  const bedas = bl.length ? `<h3>⬛ Беды: сколько копий класть в партию</h3>
<p class="lead">Каждая беда напечатана в ${BAD_PRINT} копиях. В игре под модулем «Беды» выбирают, сколько копий каждой беды в партии — так настраивают, насколько часто беды приходят:</p>
<ol class="do">${bedaHow}</ol>
<table class="bd"><tr><th>Код</th><th>Беда</th><th>Колода</th><th class="c">В наборе</th></tr>${bedaRows}</table>` : '';
  const lords = `<tr><td class="ic">👑</td><td><b>Бароны</b><br><small>короткая партия — без них</small></td><td>колода «Бароны» целиком; Наследники — в колоде «Дома» (вторая карта каждого Дома)</td></tr>`;
  const full = decks.map(d => `<h3 class="fl">${d.file.slice(0, 2)} · ${esc(d.title)}</h3><div class="cols">${d.stacks.map(s => `<div class="g${s.items.length <= 10 ? ' k' : ''}"><p class="sh">${s.icons} ${esc(s.title)}</p>${s.items.map(it => `<p><span class="cd">${it.code}</span> ${esc(it.name)}${it.n > 1 ? ` <b>×${it.n}</b>` : ''}</p>`).join('')}</div>`).join('')}</div>`).join('');
  const today = new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
  const css = `
@page { size: 210mm 297mm; margin: 12mm 13mm 14mm; }
body { font: 400 3.25mm/1.38 Inter, -apple-system, sans-serif; color: #1e1a14; }
@media screen { body { background: #fff; max-width: 184mm; margin: 8mm auto; } }
h1 { font: 700 7mm/1.1 Lora, Georgia, serif; margin: 0 0 1mm; }
h2 { font: 700 4.6mm/1.2 Lora, Georgia, serif; margin: 6mm 0 2mm; padding-bottom: 1mm; border-bottom: 0.4mm solid #a8781c; break-after: avoid; }
h3 { font: 700 3.6mm/1.25 Lora, Georgia, serif; margin: 3mm 0 1.2mm; break-after: avoid; display: flex; align-items: center; gap: 2mm; }
.lead { color: #5d5140; margin: 0 0 3mm; }
ol.do { margin: 0; padding-left: 5mm; display: grid; gap: 1.2mm; }
table { width: 100%; border-collapse: collapse; }
td, th { border-top: 0.2mm solid #d9cdb3; padding: 1mm 1.2mm; vertical-align: middle; text-align: left; }
th { font-size: 2.6mm; text-transform: uppercase; letter-spacing: .05em; color: #6c5a3a; border-top: 0; }
td.c, th.c { text-align: center; white-space: nowrap; }
td.cd, .cd { font-family: Inter, sans-serif; font-weight: 700; white-space: nowrap; color: #6c4a12; }
td.ic { width: 15mm; text-align: center; font-size: 3.6mm; white-space: nowrap; letter-spacing: -0.3mm; }
td.fn { white-space: nowrap; font-size: 3mm; }
table.st, table.hs { table-layout: fixed; }
table.hs td.ic { width: 10mm; }
small { color: #6c5a3a; font-size: 2.75mm; }
tr { break-inside: avoid; }
.sw { display: inline-block; width: 11mm; height: 15.4mm; vertical-align: middle; border-radius: 0.8mm; overflow: hidden; box-shadow: 0 0 0 0.2mm #b9a67c; flex: none; }
h3 .sw { width: 6mm; height: 8.4mm; }
.sw svg { display: block; width: 100%; height: 100%; }
.sw.none { width: auto; height: auto; box-shadow: none; font-size: 2.6mm; color: #6c5a3a; }
.dk { break-inside: avoid; }
table.st td { padding: 0.7mm 1.2mm; }
table.bd { margin-top: 3mm; }
table.hs td { vertical-align: top; padding-top: 1.4mm; padding-bottom: 1.4mm; }
table.hs td.ic, table.hs td:nth-child(2) { vertical-align: middle; }
table.hs .ln { display: block; padding-left: 3.2mm; text-indent: -3.2mm; }
.cols { columns: 2; column-gap: 7mm; font-size: 2.85mm; line-height: 1.3; }
.cols p { margin: 0; break-inside: avoid; }
.cols p.sh { display: flex; align-items: center; min-height: 4.26mm; font-weight: 700; margin-top: 1.4mm; color: #6c4a12; break-after: avoid; } /* 11.25: высота строки одна — со значком и без («Провинции» и «Карты модулей» стоят на одной линии) */
.cols .g.k { break-inside: avoid; }
.cols > .g:first-child > p.sh { margin-top: 0; } /* обе колонки начинаются на одной линии: у разрыва колонки отступ и так срезается */
.cols .cd { display: inline-block; min-width: 13mm; }
h3.fl { margin-top: 4mm; }
.note { background: #f6edd6; border-radius: 1.5mm; padding: 2mm 3mm; margin: 2mm 0; }
img.ic { width: 1.25em; height: 1.25em; vertical-align: -0.24em; margin: 0; }
td.ic img.ic, p.sh img.ic { width: 4.2mm; height: 4.2mm; vertical-align: -1mm; }
h3 img.ic { width: 4.6mm; height: 4.6mm; }
.icw { white-space: nowrap; }
.credit { margin-top: 5mm; padding-top: 2mm; border-top: 0.2mm solid #d9cdb3; font-size: 2.75mm; color: #6c5a3a; }
`;
  // 11.25: значки в паспорте — те же рисованные, что на картах (раньше — эмодзи системного шрифта)
  return page(`Паспорт печати — Претенденты ${VERSION}`, SYM.iconizeHTML(`
<h1>Претенденты — печатный набор</h1>
<p class="lead">Версия ${VERSION} · ${today} · на партию до ${PLAYERS} игроков · ${decks.length} ${pl(decks.length, 'файл', 'файла', 'файлов')} · <b>${sheets} ${pl(sheets, 'лист', 'листа', 'листов')} A4</b> (печать с двух сторон) · <b>${all} ${pl(all, 'карта', 'карты', 'карт')}</b>.
Состав — как в игре: «Вера» спрятана — её карт нет; Твердыни и Придворные убраны. Беды — по ${BAD_PRINT} копии каждой (сколько класть в партию — раздел 5).</p>
<h2>1. Что отдать в копицентр</h2>
<ol class="do">
<li>Файлы <b>01–12</b>: в каждом одна колода. Страницы идут парами: <b>лицо</b>, затем <b>рубашка</b> этого же листа. Файл <b>00</b> (этот паспорт) и <b>99</b> (проба размера) — на обычной бумаге, с одной стороны.</li>
<li>Печать <b>цветная, двусторонняя</b>, A4, <b>масштаб 100 %</b> (не «вписать в страницу»). Бумага плотная — около 300 г/м², как для визиток.</li>
<li><b>Переворот листа — любой</b> (по длинному или по короткому краю): сетка стоит ровно по центру, рубашки на обороте одинаковые — на свою карту попадут при любом способе.</li>
<li>Сначала <b>пробный лист</b> — 1-й лист любой колоды: проверить, что лицо и рубашка совпали, видны метки реза и устраивают цвета (на бумаге они темнее, чем на экране).</li>
<li><b>Резка — по меткам</b> на полях лицевой стороны. Карта 63,5 × 88,9 мм (как обычные игральные). Между картами полоса 6 мм — в отход. Углы можно скруглить (радиус около 3 мм) — по желанию. Памятки (файл 08) — по тем же меткам: на листе 4 памятки 133 × 88,9 мм, каждая — как две карты рядом, без полосы посередине.</li>
<li>На полях каждого листа подписано: колода, номер листа, лицо или рубашка, какие стопки на листе. На лице каждой карты внизу мелкий <b>код</b> («ДВ-012»): по нему сверяют набор.</li>
</ol>
<div class="note">Пустые карты «Запасная» добивают последний лист колоды: на них можно вписать от руки карту вместо потерянной. Не нужны — выбросьте.</div>
<h2>2. Файлы и колоды</h2>
<table><tr><th class="c">№</th><th>Файл</th><th>Рубашка</th><th>Колода</th><th class="c">Карт</th><th class="c">Листов</th></tr>${files}
<tr><td class="c">00</td><td class="fn"><b>00-pasport-pechati.pdf</b></td><td></td><td>этот паспорт</td><td></td><td></td></tr>
<tr><td class="c">99</td><td class="fn"><b>99-proba-razmera.pdf</b></td><td></td><td>одна страница: одни и те же карты в трёх размерах — сравнить, как читаются</td><td></td><td></td></tr></table>
<h2>3. После резки: стопки в колодах</h2>
<p class="lead">Сначала разложите карты по рубашкам — это колоды. Внутри колоды — стопки: «Основа» нужна всегда, остальные — только с их модулем (на лице карты плашка модуля). Коды в стопке идут подряд.</p>
${stacks}
<h2>4. Наборы Домов</h2>
<p class="lead">У каждого Дома — свой набор: карта Дома, Наследник, три стартовых владения и стартовая колода (на картах герб Дома). К стартовой колоде добавьте ${R.startTax} карт «Подать».</p>
<table class="hs"><colgroup><col style="width:10mm"><col style="width:31mm"><col style="width:41mm"><col style="width:44mm"><col></colgroup><tr><th></th><th>Дом</th><th>Колода «Дома»</th><th>Колода «Владения»</th><th>Колода «Двор»</th></tr>${hs}</table>
<h2>5. Модуль выключен — что убрать</h2>
<p class="lead">Стопки модуля убирают целиком. Карта, нужная при любом из нескольких модулей, остаётся, если включён хоть один из них.</p>
<table>${lords}${mods}</table>
${bedas}
<h2>6. Полный состав</h2>
${full}
<p class="credit">Рисунки на картах собраны из значков game-icons.net (авторы — Lorc, Delapouite и другие), лицензия CC BY 3.0 (creativecommons.org/licenses/by/3.0). Цвета, фон и компоновка изменены; часть рисунков и значков — свои.</p>
`, { src: ICON }), css);
}

// ---------- проба размера: одни и те же карты в трёх масштабах ----------
function sizeProbe(decks) {
  const aidSheets = decks.filter(d => d.key === 'aid').reduce((a, d) => a + d.sheets.length, 0);
  const count = (per) => aidSheets + decks.filter(d => d.key !== 'aid').reduce((a, d) => a + Math.ceil(d.cards / per), 0);
  const now = count(8);
  const rows = [[1, 8, 'как сейчас'], [0.78, 10, ''], [0.66, 15, '']];
  const sample = [['court', 'collector', { start: 'deer' }], ['court', 'sin_pride', {}], ['ban', 'jacob', {}]];
  const body = rows.map(([k, per, nm]) => {
    const w = (CW * k).toFixed(1).replace('.', ','), h = (CH * k).toFixed(1).replace('.', ',');
    const n = count(per);
    return `<div class="row"><p><b>${Math.round(k * 100)} % — ${w} × ${h} мм</b>${nm ? ` (${nm})` : ''}: ${per} ${pl(per, 'карта', 'карты', 'карт')} на лист A4, всего <b>${n} ${pl(n, 'лист', 'листа', 'листов')}</b>${n < now ? ` — на ${now - n} меньше` : ''}</p><div class="cards">${sample.map(([kind, id, o]) => `<div class="pcw ${PC.scope(kind)}" style="--u0:${k}mm">${PC.card(kind, id, Object.assign({ mod: MODON, fit: false }, o))}</div>`).join('')}</div></div>`;
  }).join('');
  return page('Проба размера', `<div class="probe"><h1>Проба размера карт</h1><p>Распечатайте на любом принтере в масштабе 100 % и посмотрите, какой текст ещё читается с расстояния вытянутой руки. Набор сейчас свёрстан в первом размере.</p>${body}</div>`,
    `@page { size: 210mm 297mm; margin: 8mm 7mm; } body { background: #fff; font: 400 3.2mm/1.35 Inter, sans-serif; color: #1e1a14; }
     .probe h1 { font: 700 5.5mm/1.2 Lora, Georgia, serif; margin: 0 0 1mm; } .probe > p { margin: 0 0 3mm; }
     .row { margin-bottom: 4mm; } .row p { margin: 0 0 1.5mm; } .cards { display: flex; gap: 2.5mm; align-items: flex-start; }`);
}

// ---------- браузер: проверка, что всё влезло; PDF; снимки ----------
async function render(decks, { pdf, png }) {
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 });
  const problems = [], made = [];
  const open = async (file) => {
    const p = await ctx.newPage();
    await p.goto(pathToFileURL(file).href, { waitUntil: 'load' });
    await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(im => (im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; })))); });
    return p;
  };
  for (const d of decks) {
    const file = path.join(OUT, 'html', d.file + '.html');
    const p = await open(file);
    await p.waitForFunction(() => document.body.dataset.ready === '1');
    const res = await p.evaluate(() => {
      const bad = [], broken = [...document.images].filter(im => !im.naturalWidth).map(im => im.src.split('/').pop());
      for (const sec of document.querySelectorAll('.sheet[data-side="face"], .sheet[data-side="back"]')) for (const cell of sec.querySelectorAll('.cell')) {
        const code = (cell.querySelector('.pc-code') || {}).textContent || '';
        const where = `лист ${sec.dataset.sheet} (${sec.dataset.side === 'face' ? 'лицо' : 'оборот'}) ${code}`;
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
        const c = cell.querySelector('.pc-code');
        if (c) { const cr = c.getBoundingClientRect(); for (const el of pan.querySelectorAll('.pc-foot *, .pc-eff *, ol, table, dl, .igrid')) { const r = el.getBoundingClientRect(); if (r.width && r.height && r.bottom > cr.top + 0.3 && r.top < cr.bottom && r.right > cr.left && r.left < cr.right && el.textContent.trim()) { const w = cr.left + cr.width / 2; if (r.left < w + 12 && r.right > w - 12) { bad.push(`${where}: код карты наезжает на «${el.textContent.trim().slice(0, 24)}»`); break; } } } }
      }
      return { bad, broken, sheets: document.querySelectorAll('.sheet').length };
    });
    if (res.broken.length) problems.push(`${d.file}: не загрузились рисунки ${[...new Set(res.broken)].join(', ')}`);
    for (const b of res.bad) problems.push(`${d.file}: ${b}`);
    if (pdf) { const out = path.join(OUT, 'pdf', d.file + '.pdf'); await p.pdf({ path: out, preferCSSPageSize: true, printBackground: true }); made.push(out); }
    if (png) {
      for (const [i, sec] of (await p.$$('.sheet')).entries()) { if (i > 3 && i < res.sheets - 2) continue; await sec.screenshot({ path: path.join(OUT, 'png', `${d.file}-${String(i + 1).padStart(2, '0')}.png`) }); }
    }
    await p.close();
    console.log(`${d.file}: ${d.cards} ${pl(d.cards, 'карта', 'карты', 'карт')}, ${d.sheets.length} ${pl(d.sheets.length, 'лист', 'листа', 'листов')}${res.bad.length ? ` — замечаний: ${res.bad.length}` : ''}`);
  }
  for (const f of ['00-pasport-pechati', '99-proba-razmera']) {
    const p = await open(path.join(OUT, 'html', f + '.html'));
    if (pdf) { const out = path.join(OUT, 'pdf', f + '.pdf'); await p.pdf({ path: out, preferCSSPageSize: true, printBackground: true }); made.push(out); }
    if (png) await p.screenshot({ path: path.join(OUT, 'png', f + '.png'), fullPage: true });
    await p.close();
  }
  await browser.close();
  return { problems, made };
}

async function main() {
  const t0 = Date.now();
  const only = arg('only') ? String(arg('only')).split(',') : null;
  const all = buildDecks();
  const decks = only ? all.filter(d => only.some(o => d.file.includes(o))) : all;
  for (const dir of ['html', 'pdf', 'png']) fs.mkdirSync(path.join(OUT, dir), { recursive: true });
  for (const d of decks) fs.writeFileSync(path.join(OUT, 'html', d.file + '.html'), page(`${d.title} — Претенденты ${VERSION}`, deckPages(d).join('\n')));
  fs.writeFileSync(path.join(OUT, 'html', '00-pasport-pechati.html'), passport(all));
  fs.writeFileSync(path.join(OUT, 'html', '99-proba-razmera.html'), sizeProbe(all));
  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({ version: VERSION, players: PLAYERS, decks: all.map(d => ({ key: d.key, file: d.file, code: d.code, back: d.back, title: d.title, cards: d.cards, types: d.types, sheets: d.sheets.length, spare: d.spare,
    stacks: d.stacks.map(s => ({ key: s.key, title: s.title, house: s.house || null, items: s.items.map(it => ({ code: it.code, kind: it.kind, id: it.id, n: it.n, name: it.name, start: (it.o && it.o.start) || null })) })) })) }, null, 1));
  const pdf = !arg('html'), png = !!arg('png');
  const { problems, made } = await render(decks, { pdf, png });
  const sheets = all.reduce((a, d) => a + d.sheets.length, 0), cards = all.reduce((a, d) => a + d.cards, 0);
  console.log(`итого: колод — ${all.length}, ${cards} ${pl(cards, 'карта', 'карты', 'карт')}, ${sheets} ${pl(sheets, 'лист', 'листа', 'листов')} A4 (страниц — ${sheets * 2})`);
  if (pdf && !only) {
    const zip = path.join(OUT, `pretendenty-pechat-${VERSION}.zip`);
    try { fs.unlinkSync(zip); } catch (e) { /* нет — и ладно */ }
    cp.execFileSync('python3', ['-c', 'import sys, zipfile, os\nz = zipfile.ZipFile(sys.argv[1], "w", zipfile.ZIP_DEFLATED)\nfor f in sys.argv[2:]: z.write(f, os.path.basename(f))\nz.close()', zip, ...made.sort()]);
    console.log(`архив: ${zip} (${Math.round(fs.statSync(zip).size / 1024 / 1024 * 10) / 10} МБ)`);
  }
  if (problems.length) { console.log(`ЗАМЕЧАНИЯ (${problems.length}):\n  ` + problems.join('\n  ')); process.exitCode = 1; } else console.log('всё влезло: замечаний нет');
  console.log(`готово за ${Math.round((Date.now() - t0) / 1000)} с`);
}
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { buildDecks, DECKS };
