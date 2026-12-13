// Печатный набор (src/print.js, 11.23): в колодах ровно те карты, что раскладывает игра (все модули, 4 игрока),
// наборы Домов совпадают со стартом в движке, коды карт не повторяются, у каждой колоды своя рубашка,
// и на листах всё влезает (текст карт и памяток, плашки, код карты) — с шрифтами игры, в настоящем Chromium.
// node tests/print.js
'use strict';
global.self = global;
const path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const D = require(path.join(ROOT, 'src', 'data.js')), E = require(path.join(ROOT, 'src', 'engine.js'));
const PC = require(path.join(ROOT, 'src', 'pcards.js')), P = require(path.join(ROOT, 'src', 'print.js'));
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const R = D.RULES, PLAYERS = R.maxPlayers || 4;

const decks = P.buildDecks(), deck = (k) => decks.find(d => d.key === k);
const count = (ids) => { const m = {}; for (const x of ids) m[x] = (m[x] || 0) + 1; return m; };
const same = (a, b) => { const ks = new Set([...Object.keys(a), ...Object.keys(b)]); return [...ks].filter(k => (a[k] || 0) !== (b[k] || 0)).map(k => `${k}: печать ${a[k] || 0}, игра ${b[k] || 0}`); };
const printed = (d, pick = () => true) => count(d.stacks.filter(pick).flatMap(s => s.items.flatMap(it => Array(it.n).fill(String(it.id)))));
const idOf = (x) => (typeof x === 'string' ? x : x && x.id);

// 1. устройство набора
const codes = decks.flatMap(d => d.stacks.flatMap(s => s.items.map(it => it.code)));
ok(new Set(codes).size === codes.length, `коды карт не повторяются (${codes.length} видов)`);
ok(codes.every(c => /^[А-Я]{2}-\d{3}$/.test(c)), 'коды вида «ДВ-012»');
ok(new Set(decks.map(d => d.code)).size === decks.length && new Set(decks.map(d => d.file)).size === decks.length, 'у колод разные коды и файлы');
ok(decks.every(d => !d.back || PC.BACKS[d.back]), 'у каждой колоды есть рубашка');
ok(new Set(decks.filter(d => d.back).map(d => d.back)).size === decks.filter(d => d.back).length, 'рубашки колод не повторяются');
for (const d of decks) {
  const places = d.sheets.length * d.layout.length, used = d.sheets.reduce((a, sh) => a + sh.filter(Boolean).length, 0);
  ok(used === d.cards && (d.key === 'aid' || places - used === d.spare) && d.sheets.every(sh => sh.length === d.layout.length), `${d.file}: ${d.cards} карт на ${d.sheets.length} листах, запасных ${d.spare}`);
}
ok(decks.every(d => d.key === 'aid' || d.spare < d.layout.length), 'запасные карты только добивают последний лист');

// 2. состав — как в игре: все модули (кроме спрятанной «Веры»), бароны и герцоги, 4 игрока
const mods = [...D.MODULE_PICK.flatMap(k => D.modMembers(k)), 'lords', 'great'];
const HS = Object.keys(D.HOUSES);
const BADMAX = Math.max(...E.BAD_N); // 11.24: беды в наборе — по 3 копии, как партия «по 3»
const S = E.newGame({ players: HS.slice(0, PLAYERS).map(h => ({ house: h })), modules: mods, seed: 7, badCopies: BADMAX });
ok(S.badN === BADMAX, `партия для сверки — беды по ${BADMAX} копии`);
const notHouse = (s) => !s.house;
const gone = (B) => (S.destroyed || []).map(idOf).filter(id => B[id]); // беды из начальной раскладки уходят из игры без вреда
let diff = same(printed(deck('estates'), notHouse), count([...S.estateDeck, ...S.estateRow, ...gone(D.ESTATES)].map(idOf)));
ok(!diff.length, `«Владения»: рынок, беды и стена — как в игре${diff.length ? ' — ' + diff.join('; ') : ''}`);
diff = same(printed(deck('court'), s => notHouse(s) && s.key !== 'tax'), count([...S.courtDeck, ...S.courtRow, ...(S.sinPool || []), ...gone(D.COURT)].map(idOf)));
ok(!diff.length, `«Двор»: рынок двора, козни и грехи — как в игре${diff.length ? ' — ' + diff.join('; ') : ''}`);
ok((printed(deck('court'), s => s.key === 'tax').tax || 0) === R.startTax * PLAYERS, `«Подать»: ${R.startTax} × ${PLAYERS} игрока`);
{ // 11.24: каждая беда — BADMAX копий, у остальных карт число копий как в данных; в паспорте — сколько убрать для «по 1» и «по 2»
  const items = decks.flatMap(d => d.stacks.flatMap(s => s.items));
  const isB = (it) => (it.kind === 'estate' && D.ESTATES[it.id].bad) || (it.kind === 'court' && D.COURT[it.id].scheme);
  const bs = items.filter(isB);
  ok(bs.length >= 10 && bs.every(it => it.n === BADMAX && it.beda), `беды: ${bs.length} видов, каждой по ${BADMAX} копии`);
  ok(items.filter(it => !isB(it)).every(it => !it.beda), 'пометка «беда» — только у бед');
  const pas = require('fs').readFileSync(require('path').join(ROOT, 'src', 'print.js'), 'utf8');
  ok(/Беды: сколько копий класть в партию/.test(pas) && /уберите по \$\{nw\(BAD_PRINT - n\)\} копии каждой беды/.test(pas), 'паспорт: раздел «Беды: сколько копий класть в партию»');
}
for (const [k, a, b] of [['vassals', 'vDeck', 'vRow'], ['lords', 'lDeck', 'lRow'], ['foreign', 'gDeck', 'gRow'], ['wand', 'wDeck', 'wRow']]) {
  diff = same(printed(deck(k)), count([...S[a], ...S[b]].map(idOf)));
  ok(!diff.length, `«${deck(k).title}»: как колода и ряд в игре${diff.length ? ' — ' + diff.join('; ') : ''}`);
}
for (const [k, sz] of [['disc_s', 's'], ['disc_b', 'b']]) {
  diff = same(printed(deck(k)), count((S.disc && S.disc[sz]) || []));
  ok(!diff.length, `«${deck(k).title}»: как в игре${diff.length ? ' — ' + diff.join('; ') : ''}`);
}
const anom = Object.keys(D.ANOM).filter(id => !String(D.NEEDS.anom[id] || '').split(/[|&]/).includes('faith'));
diff = same(printed(deck('anom')), count(anom));
ok(!diff.length, `«Аномалии»: все, кроме карт «Веры» (${anom.length})${diff.length ? ' — ' + diff.join('; ') : ''}`);
ok(!deck('anom').stacks.some(s => s.items.some(it => D.ANOM[it.id] && D.ANOM[it.id].needs === 'faith')), 'карт «Веры» в наборе нет');

// 3. наборы Домов — как старт в движке: стартовая колода (+ Подать), три владения, карта Дома и Наследник
for (const h of HS) {
  const G = E.newGame({ players: [{ house: h }, { house: h === HS[0] ? HS[1] : HS[0] }], modules: mods, seed: 3 }), p = G.players[0];
  const st = (k) => (deck(k).stacks.find(s => s.house === h) || { items: [] }).items;
  const start = count([...p.deck, ...p.hand, ...p.discard].map(idOf)); delete start.tax;
  const pc = count(st('court').map(it => it.id)), pe = count(st('estates').map(it => it.id)), ph = st('houses').map(it => it.id);
  const bad = [...same(pc, start), ...same(pe, count(p.estates.map(idOf)))];
  if (ph[0] !== h || (p.heir && ph[1] !== p.heir)) bad.push(`Дом/Наследник: ${ph.join(', ')}`);
  ok(!bad.length, `набор Дома «${D.HOUSES[h].short}»: как старт в игре${bad.length ? ' — ' + bad.join('; ') : ''}`);
}

// 4. листы: всё влезло (сборка страниц и проверка в Chromium, без PDF)
const r = cp.spawnSync(process.execPath, [path.join(ROOT, 'src', 'print.js'), 'html'], { cwd: ROOT, encoding: 'utf8', timeout: 240000 });
const out = (r.stdout || '') + (r.stderr || '');
ok(r.status === 0 && /всё влезло/.test(out), 'на листах всё влезло: текст карт и памяток, плашки, код карты');
if (r.status !== 0) console.log(out.split('\n').filter(l => /ЗАМЕЧАНИЯ|^\s{2}\S/.test(l)).slice(0, 20).join('\n'));
const tot = out.match(/итого: .*/);
if (tot) console.log('     ' + tot[0]);

console.log(fails ? `\n${fails} не прошли` : '\nвсё прошло');
process.exit(fails ? 1 : 0);
