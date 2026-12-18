// Аудит a3 (11.16): «написано на карте = делает движок».
// Владения (все, кроме Твердынь), карты двора (кроме карт веры), общие проверки: ключи mods, срабатывания, коды эффектов.
// Каждую находку аудита закрепляет тест с пометкой «аудит:». Запуск: node tests/audit/a3.js
const path = require('path');
const fs = require('fs');
const G = path.join(__dirname, '..', '..', 'src') + '/';
const E = require(G + 'engine.js'), D = E.D, T = E._t;
const R11 = require(G + 'rules11.js');
const CardFX = require(G + 'cardfx.js');
const PCards = require(G + 'pcards.js');
let ans = null; // ответы на вопросы движка; undefined — решает бот
E.setHooks({ ask: async (S, p, q) => { if (ans) { const r = await ans(q, p, S); if (r !== undefined) return r; } return E.Bot.decide(S, p, q); } });
const FULL = D.MODULE_KEYS.filter(k => k !== 'anom' && k !== 'disc'); // аномалия и открытия выпадают случайно
const R0 = D.RULES;
const PROV_CAP = R0.provCap; R0.provCap = 0; // бонус провинции — отдельным блоком
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL', m); } };
const eq = (a, b, m) => ok(a === b, `${m}: ждали ${b}, вышло ${a}`);
// нейтральные Дома без свойств — чтобы проверять ровно одну вещь
D.HOUSES.tA = { name: 'Тест А', short: 'ТестА', gen: 'ТестА', dat: 'ТестА', sigil: '🦌', dir: null, mods: {}, gold: 0, deck: ['tax'], estates: [], heir: null };
D.HOUSES.tB = Object.assign({}, D.HOUSES.tA, { name: 'Тест Б', short: 'ТестБ', gen: 'ТестБ', dat: 'ТестБ', sigil: '🦉' });
D.HOUSES.tC = Object.assign({}, D.HOUSES.tA, { name: 'Тест В', short: 'ТестВ', gen: 'ТестВ', dat: 'ТестВ', sigil: '🐺' });
const fresh = () => ({ rolled: false, played: [], roles: {}, buysUsed: 0, buys: 0, discount: 0, regDiscount: 0, fairCourt: 0, built: false, rerolls: 0, extraTurn: false, retired: false, fetched: false, curse: {} });
function mk(houses = ['tA', 'tB'], mods = FULL) {
  const S = E.newGame({ seed: 11, modules: mods, players: houses.map(h => ({ house: h })), first: 0 });
  S.cur = 0;
  for (const p of S.players) {
    p.gold = 20; p.hand = []; p.deck = Array(12).fill('tax'); p.discard = []; p.estates = []; p.seats = []; p.plots = []; p.faiths = []; p.wand = [];
    p.vassals = []; p.lords = []; p.greats = []; p.heir = null; p.temp = { trade: 0, sci: 0, war: 0, int: 0, faith: 0 }; p.turn = fresh(); p.inPlay = [];
  }
  // колоды рынка без бед: беда, открытая покупкой, путала бы счёт золота
  S.estateDeck = Array(20).fill('field'); S.courtDeck = Array(20).fill('scribe');
  return S;
}
const est = (S, p, ...ids) => { p.estates = ids.map(id => ({ uid: S.uid++, id })); return p.estates; };
const addEst = (S, p, id, x = {}) => { const e = Object.assign({ uid: S.uid++, id }, x); p.estates.push(e); return e; };
const fx = (S, p, list, ctx = {}) => T.applyFx(S, p, list, ctx);
const big = (p, s = 'war') => { p.temp[s] = 60; }; // нападение наверняка (и откуп шпиону не по карману)
const COURT = Object.keys(D.COURT).filter(id => !D.COURT[id].faith); // карты двора в аудите
const ESTS = Object.keys(D.ESTATES).filter(id => D.ESTATES[id].t !== 'hold'); // владения в аудите (Твердыни выключены)
const PER_SPY = ['whisperhouse']; // шпионаж без карты — доход зависит от кубиков, проверяется отдельно

(async () => {
  // ================= A. Владения: каждое число, свой и чужой бросок =================
  for (const id of ESTS) {
    const d = D.ESTATES[id];
    if (d.t === 'bad' || d.t === 'wall') continue;
    for (const own of [true, false]) {
      const nums = d.dbl ? [2, 4, 6, 8, 10, 12, 3, 7] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
      for (const r of nums) {
        const S = mk(), [a, b] = S.players; est(S, a, id);
        const roller = own ? a : b; S.cur = roller.i;
        const dbl = d.dbl ? r % 2 === 0 : false; // Сад ядов: чётные r — как дубль
        const ga = a.gold, gb = b.gold, ha = a.hand.length;
        ans = (q) => (q.type === 'buyoff' ? false : undefined);
        await T.resolveRoll(S, roller, r, { dbl });
        ans = null;
        const hit = d.dbl ? dbl : d.n.includes(r);
        const works = hit && (d.t === 'land' || (d.t === 'craft' && own) || (d.t === 'raid' && !own)); // Земля — в любой ход, Ремесло — в свой, Набег — в чужой
        let exp = 0;
        if (works) {
          if (d.per === 'hand') exp = 0; // рука пуста
          else if (d.per === 'raid') exp = d.perN * (d.t === 'raid' ? 1 : 0);
          else if (d.per === 'craft') exp = d.perN * (d.t === 'craft' ? 1 : 0);
          else if (d.per === 'land') exp = d.perN * (d.t === 'land' ? 1 : 0);
          else if (d.perProv) exp = d.perN * (d.p === d.perProv ? 1 : 0);
          else if (d.per) exp = d.perN * (d.sym === d.per ? 1 : 0);
          else exp = d.inc;
        }
        const tag = `${id} «${d.name}», ${own ? 'свой' : 'чужой'} бросок ${r}${dbl ? ' (дубль)' : ''}`;
        if (!PER_SPY.includes(id)) eq(a.gold - ga, exp, `${tag}: доход`);
        if (d.t === 'raid' && !own) eq(gb - b.gold, exp, `${tag}: Набег берёт у бросившего`);
        if (d.draw) eq(a.hand.length - ha, works ? d.draw : 0, `${tag}: карты`);
        if (d.temp) for (const k in d.temp) eq(a.temp[k] || 0, works ? d.temp[k] : 0, `${tag}: ${k} до конца хода`);
        if (d.fairCourt) eq(a.turn.fairCourt || 0, works && own ? d.fairCourt : 0, `${tag}: карта двора без действия`);
        if (d.courtDisc) eq(a.turn.courtDisc || 0, works && own ? d.courtDisc : 0, `${tag}: скидка на карту двора (в чужой ход покупать нечем)`);
      }
    }
  }
  // значки, которые владение даёт постоянно, и стены
  for (const id of ESTS) {
    const d = D.ESTATES[id]; if (d.t === 'bad') continue;
    const S = mk(), [a] = S.players; const [e] = est(S, a, id);
    if (d.sym) eq(E.prod(S, a)[d.sym], 1, `${id}: постоянный значок ${d.sym}`);
    eq(E.walls(S, a), R0.baseWalls + (d.walls || 0), `${id}: 🧱 стены +${d.walls || 0}`);
    e.ruined = true;
    eq(E.walls(S, a), R0.baseWalls, `${id}: в руинах стены не дают`);
    if (d.sym) eq(E.prod(S, a)[d.sym], 0, `${id}: в руинах значка нет`);
  }
  // Каменная стена: захватить нельзя, Таран рушит
  { const S = mk(), [a, b] = S.players; est(S, b, 'wall'); eq(E.capturable(S, b, a).length, 0, 'Каменная стена: захватить нельзя'); eq((E.takeable || E.capturable)(S, b, a).length, 0, 'Каменная стена: отнять нельзя'); }
  // Дворцовая кухня: +1🪙 за каждую карту в руке
  for (const n of [0, 2, 5]) { const S = mk(), [a] = S.players; est(S, a, 'palacekitchen'); a.hand = Array(n).fill('tax'); const g0 = a.gold; await T.resolveRoll(S, a, 3); eq(a.gold - g0, n, `Дворцовая кухня: ${n} карт в руке`); }
  // Лавка: за каждое ваше владение Юга (сама Лавка — тоже Юг), руины не в счёт
  { const S = mk(), [a] = S.players; est(S, a, 'shop', 'field', 'piratecove', 'mine'); addEst(S, a, 'outpost', { ruined: true }); const g0 = a.gold; await T.resolveRoll(S, a, 4); eq(a.gold - g0, 3, 'Лавка: 3 целых владения Юга (Рудник — Север, руины — нет)'); }
  // Верфь: за каждый ваш Набег; Горн мастеров: за каждое ваше Ремесло (и сам он)
  { const S = mk(), [a] = S.players; est(S, a, 'privateer', 'barracks', 'den'); addEst(S, a, 'port', { ruined: true }); const g0 = a.gold; await T.resolveRoll(S, a, 8); eq(a.gold - g0, 2, 'Верфь: 2 целых Набега'); }
  { const S = mk(), [a] = S.players; est(S, a, 'bull_forge', 'bakery', 'alchemy', 'field'); const g0 = a.gold; await T.resolveRoll(S, a, 5); eq(a.gold - g0, 3, 'Горн мастеров: 3 Ремесла, считая себя'); }
  // за значки: только постоянные (как закреплено в fxtest для Кузницы)
  { const S = mk(), [a] = S.players; est(S, a, 'library', 'runestone'); const g0 = a.gold; await T.resolveRoll(S, a, 3); eq(a.gold - g0, 2, 'Библиотека: 📜 своей и Рунного камня'); }
  // Дом шёпота: шпионаж без карты +1🔗, удача — украдите 2🪙 (в свой ход, после дохода)
  { const S = mk(), [a, b] = S.players; est(S, a, 'whisperhouse'); a.temp.int = 60; b.gold = 10; ans = (q) => (q.type === 'buyoff' ? false : q.type === 'target' ? 1 : undefined);
    await T.resolveRoll(S, a, 6); ans = null; eq(b.gold, 8, 'Дом шёпота: украли 2🪙'); }
  { const S = mk(), [a, b] = S.players; est(S, a, 'whisperhouse'); a.temp.int = 60; b.gold = 10; S.cur = 1; await T.resolveRoll(S, b, 6); eq(b.gold, 10, 'Дом шёпота: в чужой ход не срабатывает'); }
  // Сад ядов: любой дубль — у кого угодно
  { const S = mk(), [a, b] = S.players; est(S, a, 'poisongarden'); S.cur = 1; const g0 = a.gold; await T.resolveRoll(S, b, 7, { dbl: false }); await T.resolveRoll(S, b, 8, { dbl: true }); eq(a.gold - g0, 5, 'Сад ядов: +5 на дубле соперника, без дубля — ничего'); }
  // пара: у вас есть ещё одно (целое) владение той же провинции
  for (const id of ESTS.filter(x => D.ESTATES[x].pair)) {
    const d = D.ESTATES[id], r = d.n[0];
    const mate = ESTS.find(x => x !== id && D.ESTATES[x].p === d.p && ['land', 'craft', 'raid'].includes(D.ESTATES[x].t) && !D.ESTATES[x].n.includes(r) && !D.ESTATES[x].pair);
    const run = async (mateState) => { const S = mk(), [a] = S.players; est(S, a, id); if (mateState) addEst(S, a, mate, mateState === 'ruined' ? { ruined: true } : {}); const g0 = a.gold; await T.resolveRoll(S, a, r); return a.gold - g0; };
    eq(await run(null), d.inc, `${id}: без пары — ${d.inc}🪙`);
    eq(await run('ok'), d.inc + d.pair, `${id}: пара с «${D.ESTATES[mate].name}» — ещё +${d.pair}🪙`);
    eq(await run('ruined'), d.inc, `${id}: владение в руинах пары не даёт`);
  }
  // аудит: пара не зависит от порядка владений — руины считаются на начало броска (как бонус провинции)
  for (const order of ['mateFirst', 'mateLast']) {
    const S = mk(), [a] = S.players; S.cur = 1; // Земли — в любой ход
    const sh = { uid: S.uid++, id: 'shrine' }, hg = { uid: S.uid++, id: 'huntground', ruined: true }; // обе — Север, обе на 6
    a.estates = order === 'mateFirst' ? [hg, sh] : [sh, hg];
    const g0 = a.gold; await T.resolveRoll(S, S.players[1], 6);
    eq(a.gold - g0, D.ESTATES.shrine.inc, `аудит: пара — Охотничьи угодья отстроены этим же броском, пары ещё нет (${order})`);
    ok(!hg.ruined, `пара: угодья отстроены (${order})`);
    const g1 = a.gold; await T.resolveRoll(S, S.players[1], 6);
    eq(a.gold - g1, D.ESTATES.shrine.inc + D.ESTATES.shrine.pair + D.ESTATES.huntground.inc, `пара: на следующем броске — пара (${order})`);
  }
  // бонус провинции (11.6): +1🪙 за каждое другое ваше целое владение той же провинции, не больше 3
  R0.provCap = PROV_CAP;
  { const S = mk(), [a] = S.players; est(S, a, 'bakery', 'field', 'fairsquare'); const g0 = a.gold; await T.resolveRoll(S, a, 3); eq(a.gold - g0, 1 + 2, 'провинция: Пекарня и ещё 2 владения Юга — +2'); }
  { const S = mk(), [a] = S.players; est(S, a, 'bakery', 'field', 'fairsquare', 'piratecove', 'outpost'); const g0 = a.gold; await T.resolveRoll(S, a, 3); eq(a.gold - g0, 1 + PROV_CAP, `провинция: 4 соседа — не больше +${PROV_CAP}`); }
  { const S = mk(), [a] = S.players; est(S, a, 'bakery', 'field'); addEst(S, a, 'fairsquare', { ruined: true }); addEst(S, a, 'mine'); const g0 = a.gold; await T.resolveRoll(S, a, 3); eq(a.gold - g0, 1 + 1, 'провинция: руины и чужая провинция не в счёт'); }
  { const S = mk(), [a, b] = S.players; est(S, a, 'outpost', 'field', 'bakery'); b.gold = 10; S.cur = 1; const g0 = a.gold; await T.resolveRoll(S, b, 9);
    eq(a.gold - g0, 3 + 2, 'провинция: Набег — 3🪙 у бросившего и +2 бонуса'); eq(b.gold, 7, 'провинция: бонус Набега — из банка, у бросившего только 3🪙'); }
  R0.provCap = 0;
  // копии: сколько напечатано внизу карты (по умолчанию ×3 у владений и ×2 у карт двора) — столько и в колоде
  { const S = E.newGame({ seed: 5, modules: FULL, players: [{ house: 'tA' }, { house: 'tB' }], first: 0 });
    const gone = [...(S.destroyed || []), ...(S.bedaGone || []), ...(S.bedaQ || []).map(b => b.id)]; // беды из начальной раскладки уходят из игры (11.3)
    const all = [...S.estateDeck, ...S.estateRow, ...gone.filter(x => D.ESTATES[x])];
    for (const id of ESTS) { const d = D.ESTATES[id]; if (d.house || d.basic || !E.cardOn(S, 'estate', id)) continue; eq(all.filter(x => x === id).length, (d.copies || 3) * (d.bad ? E.badCopies(S) : 1), `${id}: копий в колоде`); }
    const allC = [...S.courtDeck, ...S.courtRow, ...gone.filter(x => D.COURT[x])];
    for (const id of COURT) { const c = D.COURT[id]; if (c.start || c.sig || c.sin || c.rule || !E.cardOn(S, 'court', id)) continue; eq(allC.filter(x => x === id).length, (c.copies || 2) * (c.scheme ? E.badCopies(S) : 1), `${id}: копий в колоде двора`); } }
  // аудит: текст проклятия — что делает беда (было «+0🪙», у Пепелища «стены +-2»)
  for (const id of ESTS.filter(x => D.ESTATES[x].t === 'bad')) { const d = D.ESTATES[id], t = D.estateText(d); ok(t && !/\+0🪙|\+-/.test(t) && d.badText.startsWith(t), `аудит: ${id} — текст «${t}»`); }
  ok(D.ESTATES.ashes.walls == null, 'аудит: у Пепелища нет мёртвого walls: -2');

  // ================= B. Карты двора: каждый код эффекта, несколько чисел =================
  for (const n of [1, 2, 5]) { const S = mk(), [a] = S.players; await fx(S, a, [['gold', n]]); eq(a.gold, 20 + n, `gold ${n}`); }
  for (const n of [1, 2, 3]) { const S = mk(), [a] = S.players; await fx(S, a, [['draw', n]]); eq(a.hand.length, n, `draw ${n}`); }
  for (const [s, n] of [['war', 2], ['int', 2], ['war', 1]]) { const S = mk(), [a, b] = S.players; await fx(S, a, [['temp', s, n]]); eq(E.sym(S, a, s), n, `temp ${s} +${n}`); await E.endTurn(S, a); eq(a.temp[s] + b.temp[s], 0, `temp ${s}: гаснет в конце хода`); }
  { const S = mk(), [a] = S.players; est(S, a, 'field', 'mine', 'bakery', 'shop', 'barracks', 'wall'); addEst(S, a, 'shipwood', { ruined: true }); addEst(S, a, 'lumbermill', { ruined: true });
    const g = async (list) => { const g0 = a.gold; await fx(S, a, list); return a.gold - g0; };
    eq(await g([['goldPerLand', 1]]), 2, 'goldPerLand 1: 2 целые Земли'); eq(await g([['goldPerLand', 3]]), 6, 'goldPerLand 3');
    eq(await g([['goldPerCraft', 1]]), 2, 'goldPerCraft 1: 2 целых Ремесла'); eq(await g(D.HOUSES.bull.act.fx), 2 * D.HOUSES.bull.act.fx[0][1], `Подработка (Бык): +${D.HOUSES.bull.act.fx[0][1]} за Ремесло`);
    eq(await g([['goldPerRaid', 1]]), 1, 'goldPerRaid 1'); eq(await g([['goldPerRaid', 2]]), 2, 'goldPerRaid 2');
    eq(await g([['goldPerEstate', 1]]), 6, 'goldPerEstate 1: 6 целых владений (и стена)'); eq(await g(D.COURT.bearhoard.pfx), 2 + 2, 'Медвежий запас, подготовка: +1 за Землю и +2'); }
  { const S = mk(), [a] = S.players; est(S, a, 'shrine'); a.temp.faith = 2; const g0 = a.gold;
    await fx(S, a, D.COURT.reliquary.fx); eq(a.gold - g0, 3, 'Реликварий: +1 за 🕯 (и «до конца хода»)'); await fx(S, a, D.COURT.reliquary.pfx); eq(a.gold - g0, 3 + 6, 'Реликварий, подготовка: +2 за 🕯');
    await fx(S, a, D.HOUSES.sun.act.fx); eq(a.gold - g0, 9 + 3 * D.HOUSES.sun.act.fx[0][2], `Паломники (Солнце): +${D.HOUSES.sun.act.fx[0][2]} за 🕯`); }
  for (const [s, n] of [[5, 2], [1, 0], [4, 2]]) { const S = mk(), [a] = S.players; a.temp.sci = s; await fx(S, a, D.COURT.owl_wisdom.fx); eq(a.hand.length, n, `Мудрость предков: 📜${s} — ${n} карт`); }
  for (const [pl, n] of [[['tax', 'tax', 'scribe', 'tax', 'collector'], 6], [['scribe', 'collector'], 0]]) { const S = mk(), [a] = S.players; a.turn.played = pl; const g0 = a.gold; await fx(S, a, D.COURT.collector.fx); eq(a.gold - g0, n, `Сборщик податей: ${pl.join(',')}`); }
  for (const [pl, n] of [[['scribe', 'archivist', 'tollkeeper', 'tax', 'lion_pride'], 2], [['lion_pride'], 1], [['sappers', 'courtesan', 'almoner', 'scribe', 'lion_pride'], 5]]) { const S = mk(), [a] = S.players; a.turn.played = pl; const g0 = a.gold; await fx(S, a, D.COURT.lion_pride.fx); eq(a.gold - g0, n, `Прайд: роли среди ${pl.join(',')}`); }
  for (const [mine, theirs, k, n] of [[0, 3, 1, 3], [1, 3, 2, 4], [3, 1, 1, 0]]) { const S = mk(), [a, b] = S.players; a.vassals = ['fuller', 'grain', 'tibo'].slice(0, mine); b.vassals = ['fuller', 'grain', 'tibo'].slice(0, theirs); const g0 = a.gold; await fx(S, a, [['envyGold', k]]); eq(a.gold - g0, n, `Зависть: ${mine} против ${theirs}, ×${k}`); }
  for (const [w, n] of [[0, 1], [3, 6]]) { const S = mk(), [a] = S.players; a.stats.siegeWins = w; const g0 = a.gold; await fx(S, a, D.COURT.wolf_trophy.fx); eq(a.gold - g0, n, `Трофеи: удачных осад ${w}`); }
  { const S = mk(), [a] = S.players; a.turn.rolled = true; await fx(S, a, D.COURT.goldhorn.fx); eq(E.buysLeft(S, a), 2, 'Золотой рог: +1 действие'); await fx(S, a, [['buys', 2]]); eq(E.buysLeft(S, a), 4, 'buys 2'); }
  { const S = mk(), [a] = S.players; await fx(S, a, [['reroll', 1]]); await fx(S, a, D.COURT.dreamer.fx); eq(a.turn.rerolls, 2, 'переброс: две карты до броска — два переброса'); }
  // Старшина гильдии: действие только на владение; следующая покупка на 2🪙 дешевле
  { const S = mk(), [a] = S.players; a.turn.rolled = true; a.turn.buysUsed = 1; S.courtRow = ['scribe']; S.estateRow = ['mine'];
    await fx(S, a, D.COURT.guildmaster.fx);
    ok(!(await E.buy(S, a, 'court', 0)).ok, 'Старшина гильдии: карту двора на это действие не купить');
    const g0 = a.gold; ok((await E.buy(S, a, 'estate', 0)).ok, 'Старшина гильдии: владение — без обычного действия'); eq(g0 - a.gold, D.ESTATES.mine.cost - 2, 'Старшина гильдии: Рудник на 2🪙 дешевле');
    eq(a.turn.discount, 0, 'скидка — на одну покупку'); }
  for (const [list, base, price] of [[[['discount', 2]], 5, 3], [[['discount', 2]], 2, 1], [[['discount', 2], ['discount', 2]], 6, 2]]) { const S = mk(), [a] = S.players; await fx(S, a, list); eq(E.marketPrice(S, a, base), price, `discount ${list.length}×2: цена ${base} → ${price} (не меньше 1🪙)`); }
  { const S = mk(), [a] = S.players; a.turn.rolled = true; a.turn.buys = 3; S.courtRow = ['scribe', 'archivist']; await fx(S, a, D.COURT.bull_yoke.fx); const g0 = a.gold; await E.buy(S, a, 'court', 0); eq(g0 - a.gold, D.COURT.scribe.cost === 1 ? 1 : D.COURT.scribe.cost - 2, 'Воловья упряжка: карта двора дешевле (не меньше 1🪙)'); const g1 = a.gold; await E.buy(S, a, 'court', 0); eq(g1 - a.gold, D.COURT.archivist.cost, 'вторая покупка — без скидки'); }
  // «Ярмарка» с карты (до 11.17 — «Королевская милость»; свойство осталось для конструктора): карта двора без действия; купленная — в колоду, и у Льва не в руку
  { const S = mk(['lion', 'tB']), [a] = S.players; a.turn.rolled = true; a.turn.buysUsed = 1; S.courtRow = ['archivist', 'scribe'];
    await fx(S, a, [['fairCourt', 1]]); const h0 = a.hand.length, d0 = a.deck.length;
    ok((await E.buy(S, a, 'court', 0)).ok, 'Ярмарка: карта двора без действия');
    ok(a.deck.length === d0 + 1 && a.deck.includes('archivist') && a.hand.length === h0, 'Ярмарка: купленная — в колоду, не в руку (Лев)');
    ok(!(await E.buy(S, a, 'court', 0)).ok, 'Ярмарка: одна покупка');
    a.turn.buysUsed = 0; await E.buy(S, a, 'court', 0); ok(a.hand.includes('scribe'), 'Лев: обычная покупка — сразу в руку');
    ok(/в колоду/.test(D.fxLine(['fairCourt', 1])) && !/в сброс/.test(D.fxLine(['fairCourt', 1])), `аудит: текст «Ярмарки» — «${D.fxLine(['fairCourt', 1])}»`);
    ok(/в колоду/.test(CardFX.court({ fx: [['fairCourt', 1]] }).play[0].c), 'аудит: значок «Ярмарки» — «в колоду»'); }
  // Королевская милость (11.17): карта и +1🪙
  { const S = mk(['lion', 'tB']), [a] = S.players; a.deck = ['tax', 'tax']; const h0 = a.hand.length, g0 = a.gold; await fx(S, a, D.COURT.lion_grace.fx);
    ok(a.hand.length === h0 + 1 && a.gold === g0 + 1 && !a.turn.fairCourt, 'Королевская милость (11.17): карта и +1🪙, без «Ярмарки»'); }
  // Королевский сад: свой бросок 1 — карта двора без действия, тоже в колоду
  { const S = mk(['lion', 'tB']), [a] = S.players; est(S, a, 'royalgarden'); await T.resolveRoll(S, a, 1); a.turn.rolled = true; a.turn.buysUsed = 1; S.courtRow = ['archivist'];
    ok((await E.buy(S, a, 'court', 0)).ok && a.deck.includes('archivist') && !a.hand.includes('archivist'), 'Королевский сад: карта двора без действия — в колоду');
    ok(/в колоду/.test(D.estateText(D.ESTATES.royalgarden)) && CardFX.estate(D.ESTATES.royalgarden).main.some(x => /в колоду/.test(x.c || '')), 'аудит: текст и значок Королевского сада — «в колоду»'); }
  // скидка на знамя: следующее знамя в этот ход; аудит — странник её не тратит
  for (const n of [4, 6]) { const S = mk(), [a] = S.players; a.turn.rolled = true; a.turn.buys = 3; a.gold = 200; S.vRow = ['fuller', 'grain']; S.wRow = ['w_minstrel'];
    await fx(S, a, [['regDiscount', n]]); eq(E.banCost(S, a, 'fuller').total, D.BAN.fuller.cost - n, `regDiscount ${n}: вассал дешевле`);
    eq(E.banCost(S, a, 'w_minstrel').total, D.BAN.w_minstrel.cost, 'странник — по напечатанной цене');
    const g0 = a.gold; ok((await E.hire(S, a, 'w_minstrel')).ok, 'наняли странника'); eq(g0 - a.gold, D.BAN.w_minstrel.cost, 'странник: полная цена');
    eq(E.banCost(S, a, 'fuller').total, D.BAN.fuller.cost - n, `аудит: после странника скидка ${n} на знамя осталась`);
    await E.hire(S, a, 'fuller'); eq(E.banCost(S, a, 'grain').total, D.BAN.grain.cost, 'скидка ушла после найма знамени'); }
  eq(D.fxText(D.HOUSES.owl.act.fx), D.fxText(D.COURT.inventor.fx), 'Учёный совет Сов = Зодчий');

  // ---------- нападения ----------
  const pick = (t, cap) => (q) => (q.type === 'buyoff' ? false : q.type === 'target' ? t : (q.type === 'capture' && cap) ? cap(q) : undefined);
  for (const n of [2, 3, 5]) { const S = mk(), [a, b] = S.players; eq(E.siegeOdds(S, a, b, n).A, n, `осада +${n}⚔️ без значков`); a.temp.war = 2; eq(E.siegeOdds(S, a, b, n).A, n + 2, `осада +${n}⚔️ и ⚔️2 до конца хода`); eq(E.siegeOdds(S, a, b, n).D, R0.baseWalls, 'оборона: стены замка'); }
  { const S = mk(), [a, b] = S.players; big(a); est(S, b, 'mine', 'shop'); b.gold = 10;
    ans = pick(1, (q) => q.options.find(u => b.estates.find(e => e.uid === u).id === 'mine')); await fx(S, a, D.COURT.siegeband.fx); ans = null;
    ok(b.estates.find(e => e.id === 'mine').ruined && !b.estates.find(e => e.id === 'shop').ruined, 'Осадный отряд: Рудник в руинах (любой цены)'); eq(a.gold, 22, 'осада: +2🪙'); eq(b.gold, 8, 'осада: с соперника'); }
  { const S = mk(), [a, b] = S.players; big(a); est(S, b, 'mine'); b.gold = 10; a.hand = ['wolf_hunt', 'sappers']; a.turn.rolled = true; ans = pick(1);
    await E.play(S, a, 0); const g0 = a.gold; await E.play(S, a, 0); ans = null; eq(a.gold - g0, 3, 'свита рыцарей: вторая карта — осада +1🪙 (итого 3)'); }
  { const S = mk(), [a, b] = S.players; b.temp.war = 60; est(S, b, 'mine'); ans = pick(1); await fx(S, a, D.COURT.wolfpack.fx); ans = null; ok(!b.estates[0].ruined && a.gold === 20, 'осада отбита: ничего'); }
  // Таран: победа — владение и Каменная стена в руинах; замысел — без стены
  { const S = mk(), [a, b] = S.players; big(a); est(S, b, 'mine', 'wall'); ans = pick(1); await fx(S, a, D.COURT.ram.fx); ans = null; ok(b.estates.every(e => e.ruined), 'Таран: владение и Каменная стена в руинах'); eq(E.walls(S, b), R0.baseWalls, 'Таран: стена больше не держит'); }
  { const S = mk(), [a, b] = S.players; big(a); est(S, b, 'mine', 'wall'); ans = pick(1); await fx(S, a, D.COURT.ram.pfx); ans = null; ok(b.estates[0].ruined && !b.estates[1].ruined, 'Таран, замысел: стена цела'); }
  { const S = mk(), [a, b] = S.players; big(a); est(S, b, 'wall'); addEst(S, b, 'field', { ruined: true }); ans = pick(1); await fx(S, a, D.COURT.ram.fx); ans = null; ok(b.estates[0].ruined, 'аудит: Таран рушит Каменную стену и без другого владения для руин'); }
  ok(!/как выше/.test(CardFX.court(D.COURT.ram).plot.chips.map(x => x.c).join(' ')), 'аудит: замысел Тарана на карте — не «как выше» (у него нет стены)');
  ok(/стена/.test(CardFX.court(D.COURT.ram).play.map(x => x.c).join(' ')) && !/стена/.test(CardFX.court(D.COURT.ram).plot.chips.map(x => x.c).join(' ')), 'Таран на карте: розыгрыш — со стеной, замысел — без');
  ok(/как выше/.test(CardFX.court(D.COURT.trebuchet).plot.chips[0].c), 'Требушет: замысел «как выше» — то же самое');
  { const S = mk(), [a, b] = S.players; big(a); est(S, b, 'mine'); ans = pick(1); await fx(S, a, D.COURT.trebuchet.fx); ans = null; ok(b.estates[0].ruined, 'Требушет: владение любой цены в руинах'); }
  // шпионаж
  for (const [list, gold, want] of [[D.COURT.raven_flock.fx, 10, 3], [D.COURT.recruiter.pfx, 10, 4], [D.COURT.raven_flock.fx, 2, 2]]) { const S = mk(), [a, b] = S.players; big(a, 'int'); b.gold = gold; ans = pick(1); await fx(S, a, list); ans = null; eq(a.gold + b.gold, 20 + gold, 'кража: золото не из банка'); eq(gold - b.gold, want, `кража ${JSON.stringify(list[0])} у соперника с ${gold}🪙`); }
  for (const n of [2, 4, 5]) { const S = mk(), [a, b] = S.players; eq(E.spyInfo(S, a, b, n).A, n, `шпионаж +${n}🔗`); a.temp.int = 1; eq(E.spyInfo(S, a, b, n).A, n + 1, `шпионаж +${n}🔗 и 🔗1`); }
  { const S = mk(), [a, b] = S.players; big(a, 'int'); b.gold = 10; a.hand = ['raven_flock', 'confidante']; a.turn.rolled = true; ans = pick(1); await E.play(S, a, 1); const g0 = a.gold; await E.play(S, a, 0); ans = null; eq(a.gold - g0, 3 + 1, 'свита шпионов: удачный шпионаж — ещё +1🪙'); }
  // аудит: Вымогатель — владение ценой до 4🪙 (замысел — до 6🪙); дороже — не отнять
  { const S = mk(), [a, b] = S.players; big(a, 'int'); est(S, b, 'mine'); ans = pick(1); await fx(S, a, D.COURT.blackmailer.fx); ans = null; ok(b.estates.length === 1 && !a.estates.length, 'аудит: Вымогатель — Рудник за 5🪙 не отнять (на карте «до 4🪙»)'); }
  { const S = mk(), [a, b] = S.players; big(a, 'int'); est(S, b, 'mine', 'shop'); ans = pick(1, (q) => q.options[0]); await fx(S, a, D.COURT.blackmailer.fx); ans = null; ok(a.estates.length === 1 && a.estates[0].id === 'shop', 'Вымогатель: Лавка за 2🪙 — ваша'); }
  { const S = mk(), [a, b] = S.players; big(a, 'int'); est(S, b, 'mine'); ans = pick(1, (q) => q.options[0]); await fx(S, a, D.COURT.blackmailer.pfx); ans = null; ok(a.estates.length === 1 && a.estates[0].id === 'mine', 'Вымогатель, подготовка: до 6🪙 — Рудник ваш'); }
  { const S = mk(), [a, b] = S.players; big(a, 'int'); est(S, b, 'shop'); b.estates[0].ruined = true; ans = pick(1); await fx(S, a, D.COURT.blackmailer.fx); ans = null; ok(!a.estates.length, 'Вымогатель: в руинах не отнять'); }
  { const S = mk(), [a, b] = S.players; big(a, 'int'); b.vassals = ['fuller']; ans = pick(1); await fx(S, a, D.COURT.recruiter.fx); ans = null;
    ok(a.vassals.includes('fuller') && !b.vassals.length, 'Вербовщик: вассал соперника — ваш'); eq(20 - a.gold, Math.ceil(D.BAN.fuller.cost / 2), 'Вербовщик: половина цены'); eq(b.gold, 20, 'Вербовщик: половина — в банк, не сопернику'); }
  { const S = mk(), [a, b] = S.players; big(a, 'int'); ans = pick(1); await fx(S, a, D.COURT.courtesan.fx); ans = null; ok(b.lockNext, 'Куртизанка: метка на его ход');
    S.cur = 1; b.turn = fresh(); await E.startOfTurn(S, b); b.turn.rolled = true; S.vRow = ['fuller']; b.gold = 100; ok(/Куртизанка/.test(E.hireBlock(S, b, 'fuller') || ''), 'Куртизанка: в свой следующий ход он не нанимает'); }
  for (const [n, gold, lose] of [[3, 20, 3], [5, 2, 2]]) { const S = mk(), [a, b] = S.players; big(a, 'int'); b.vassals = ['fuller', 'grain', 'tibo', 'baltazar', 'cornelia'].slice(0, n); b.gold = gold; ans = pick(1); await fx(S, a, D.COURT.agitator.fx); ans = null; eq(gold - b.gold, lose, `Смутьян: ${n} знамён, ${gold}🪙`); }
  { const S = mk(), [a, b] = S.players; big(a, 'int'); b.hand = ['scribe', 'archivist']; ans = pick(1); await fx(S, a, D.COURT.rose_whisper.fx); ans = null; ok(a.hand.length === 1 && b.hand.length === 1 && ['scribe', 'archivist'].includes(a.hand[0]), 'Шёпот розы: карта из его руки — вам в руку'); }
  ok(/из его руки/.test(D.fxLine(D.COURT.rose_whisper.fx[0])), `аудит: текст Шёпота розы — «${D.fxLine(D.COURT.rose_whisper.fx[0])}»`);
  // ---------- прочее ----------
  { const S = mk(['tA', 'tB', 'tC']), [a, b, c] = S.players; b.gold = 5; c.gold = 9; await fx(S, a, D.COURT.raven_omen.fx); ok(a.gold === 22 && c.gold === 7 && b.gold === 5 && a.hand.length === 1, 'Дурное знамение (11.17): 2🪙 у самого богатого и карта'); }
  { const S = mk(['tA', 'tB', 'tC']), [a, b, c] = S.players; est(S, a, 'barracks', 'den'); b.gold = 10; c.gold = 1; await fx(S, a, D.COURT.serpent_raid.fx); eq(a.gold - 20, 2 + 1, 'Пиратский рейд: по 1🪙 с каждого соперника за каждый Набег (сколько есть)'); }
  { const S = mk(['tA', 'tB', 'tC']), [a, b, c] = S.players; est(S, a, 'barracks', 'den'); b.gold = 10; c.gold = 10; await fx(S, a, D.HOUSES.serpent.act.fx); eq(a.gold - 20, 2 * D.ESTATES.den.inc, 'На абордаж: лучший Набег — у каждого соперника'); }
  { const S = mk(), [a, b] = S.players; est(S, a, 'barracks'); a.estates[0].ruined = true; await fx(S, a, D.COURT.serpent_raid.fx); ok(!a.estates[0].ruined && a.gold === 20, 'Пиратский рейд: Набег в руинах — отстраивается'); }
  { const S = mk(), [a, b] = S.players; est(S, a, 'fishvillage'); ans = (q) => (q.type === 'landUp' ? a.estates[0].uid : undefined); await fx(S, a, D.COURT.bear_honey.fx); ans = null; S.cur = 1; const g0 = a.gold; await T.resolveRoll(S, b, 6); eq(a.gold - g0, D.ESTATES.fishvillage.inc + 1, 'Медовые соты: Земля приносит на 1🪙 больше (и в чужой ход)'); }
  { const S = mk(), [a] = S.players; est(S, a, 'field', 'mine', 'bakery'); addEst(S, a, 'shipwood', { ruined: true }); await fx(S, a, D.COURT.bear_sleep.fx); ok(a.gold === 24 && a.turn.rolled, 'Спячка: +2 за целую Землю, броска нет');
    const S2 = mk(), [c] = S2.players; est(S2, c, 'field'); c.turn.rolled = true; c.hand = ['bear_sleep']; ok(!(await E.play(S2, c, 0)), 'Спячка: после броска не играется'); }
  { const S = mk(), [a] = S.players; est(S, a, 'field'); S.estateRow = ['mine']; ans = (q) => (q.type === 'swapEstate' ? { uid: a.estates[0].uid, k: 0 } : undefined); await fx(S, a, D.COURT.deer_swap.fx); ans = null;
    ok(a.estates[0].id === 'mine' && S.estateRow[0] === 'field' && a.gold === 20 - (D.ESTATES.mine.cost - D.ESTATES.field.cost), 'Меняла: дороже — доплатили разницу, своё — в ряд'); }
  { const S = mk(), [a] = S.players; est(S, a, 'mine'); S.estateRow = ['field']; ans = (q) => (q.type === 'swapEstate' ? { uid: a.estates[0].uid, k: 0 } : undefined); await fx(S, a, D.COURT.deer_swap.fx); ans = null; ok(a.estates[0].id === 'field' && a.gold === 20, 'Меняла: дешевле — без доплаты'); }
  { const S = mk(), [a, b] = S.players; a.hand = ['tax']; b.hand = ['scribe']; await fx(S, a, D.COURT.rose_swap.fx); ok(a.hand[0] === 'scribe' && b.hand[0] === 'tax', 'Подмена: ваша карта — на его'); }
  // Святое перемирие (11.17): стены +1 до вашего следующего хода; аудит — со свитой жрецов («первый эффект ещё раз») +2
  { const S = mk(), [a] = S.players; await fx(S, a, D.COURT.sun_truce.fx); eq(E.walls(S, a), R0.baseWalls + 1, 'Святое перемирие: 🧱 +1');
    S.cur = 1; await E.startOfTurn(S, S.players[1]); eq(E.walls(S, a), R0.baseWalls + 1, 'перемирие держится в чужой ход');
    S.cur = 0; a.turn = fresh(); await E.startOfTurn(S, a); eq(E.walls(S, a), R0.baseWalls, 'перемирие кончилось в начале своего хода'); }
  { const S = mk(), [a] = S.players; a.hand = ['sun_truce']; a.turn.rolled = true; a.turn.roles = { priest: 1 }; await E.play(S, a, 0); eq(E.walls(S, a), R0.baseWalls + 2, 'аудит: Святое перемирие со свитой жрецов — 🧱 +1 и ещё +1'); }
  { const S = mk(), [a] = S.players; a.hand = ['almoner']; a.turn.rolled = true; a.turn.roles = { priest: 2 }; await E.play(S, a, 0); eq(a.gold, 20 + 2 * 3, 'большая свита жрецов: первый эффект ещё дважды'); }
  // Астролябия: бросок только для вас
  { const S = mk(), [a, b] = S.players; est(S, a, 'fishvillage'); est(S, b, 'fishvillage', 'wolfden'); await T.resolveRoll(S, a, 6, { own: true }); await T.resolveRoll(S, a, 7, { own: true }); ok(a.gold === 22 && b.gold === 20, 'Астролябия: ваши Земли — да, у соперника — ничего (и его Набег)');
    b.plots = [{ id: 'herald', kind: 'on', on: D.COURT.herald.pon, uid: S.uid++ }]; a.plots = [{ id: 'owlsight', kind: 'on', on: D.COURT.owlsight.pon, uid: S.uid++ }];
    await T.fire(S, 'roll', { p: a, vals: [3, 3], total: 6, own: true }); ok(b.plots.length === 1 && !a.plots.length, 'Астролябия: замыслы — только ваши'); }
  // замыслы: срабатывание и засада
  { const S = mk(), [a, b] = S.players; a.plots = [{ id: 'sappers', kind: 'on', on: D.COURT.sappers.pon, uid: S.uid++ }]; b.gold = 10;
    await T.fire(S, 'roll', { p: b, vals: [2, 4], total: 6 }); ok(a.plots.length === 1, 'Подкопщики: оба чётные — не их замысел');
    await T.fire(S, 'roll', { p: b, vals: [1, 3], total: 4 }); ok(!a.plots.length && b.gold === 7 && a.gold === 23 && a.discard.includes('sappers'), 'Подкопщики: оба нечётные у соперника — 3🪙 у бросившего, карта в сброс'); }
  { const S = mk(), [a] = S.players; a.plots = [{ id: 'dicer', kind: 'on', on: D.COURT.dicer.pon, uid: S.uid++ }]; await T.fire(S, 'roll', { p: a, vals: [3, 4], total: 7 }); eq(a.gold, 22, 'Игрок в кости: свой бросок, соседние числа — 2🪙 из банка'); }
  { const S = mk(), [a, b] = S.players; a.plots = [{ id: 'firebugs', kind: 'on', on: D.COURT.firebugs.pon, uid: S.uid++ }, { id: 'tollkeeper', kind: 'on', on: D.COURT.tollkeeper.pon, uid: S.uid++ }]; S.cur = 1; b.turn.rolled = true; b.turn.buys = 2; S.estateRow = ['mine', 'wall'];
    await E.buy(S, b, 'estate', 0); ok(b.estates[0].ruined && !a.plots.length && a.gold === 23, 'Поджигатели и Мытник: купленное соперником — в руинах, 3🪙 у купившего'); }
  { const S = mk(), [a, b] = S.players; a.plots = [{ id: 'firebugs', kind: 'on', on: D.COURT.firebugs.pon, uid: S.uid++ }]; S.cur = 1; b.turn.rolled = true; S.estateRow = ['wall']; await E.buy(S, b, 'estate', 0); ok(!b.estates[0].ruined, 'Поджигатели: Каменная стена — «разрушить только Тараном»'); }
  { const S = mk(), [a] = S.players; a.plots = [{ id: 'lender', kind: 'on', on: D.COURT.lender.pon, uid: S.uid++ }]; a.turn.rolled = true; S.estateRow = ['field']; await E.buy(S, a, 'estate', 0); ok(!a.plots.length && a.gold === 20 - 1 + 3 && a.hand.length === 1, 'Ростовщик: вы купили владение — +3🪙 и карта'); }
  { const S = mk(), [a] = S.players; a.plots = [{ id: 'scribe', kind: 'timed', uid: S.uid++ }]; await E.startOfTurn(S, a); ok(!a.plots.length && a.hand.length >= 3 && a.discard.includes('scribe'), 'подготовка: в начале своего хода — 3 карты, карта в сброс'); }
  // козни: беда при открытии (бьёт того, чей ход)
  { const S = mk(), [a] = S.players; est(S, a, 'field', 'mine');
    E.bedaHit(S, a, { kind: 'court', id: 'arson' }); ok(a.estates.find(e => e.id === 'mine').ruined && !a.estates.find(e => e.id === 'field').ruined, 'Поджог: самое дорогое владение — в руинах'); }

  // ================= C. Общие проверки: коды эффектов, срабатывания, ключи свойств =================
  const engSrc = fs.readFileSync(G + 'engine.js', 'utf8'), uiSrc = fs.readFileSync(G + 'ui.js', 'utf8');
  const afSrc = engSrc.slice(engSrc.indexOf('async function applyFx'), engSrc.indexOf('// ---------- нападение: осада'));
  const cases = new Set([...afSrc.matchAll(/case '([a-zA-Z]+)'/g)].map(m => m[1]));
  const used = []; const add = (list, where) => { for (const op of list || []) used.push([op, where]); };
  for (const id of COURT) { const c = D.COURT[id]; add(c.fx, id); add(c.pfx, id + ' (замысел)'); add(c.ally, id + ' (свита)'); }
  for (const [id, b] of Object.entries(D.BAN)) { if (b.off) continue; add(b.fx, id); add(b.take, id + ' (награда)'); }
  for (const [id, h] of Object.entries(D.HOUSES)) if (!/^t[ABC]$/.test(id)) add(h.act && h.act.fx, id + ' (способность)');
  for (const [id, a] of Object.entries(D.ANOM)) for (const t of a.trig || []) add(t.fx, id);
  for (const [r, l] of Object.entries(R11.ROLE_ALLY)) add(l, 'свита ' + r);
  for (const [op, where] of used) {
    const k = op[0];
    ok(k in R11.OPS, `${where}: код ${k} есть в RULES11.OPS`);
    ok(cases.has(k), `${where}: код ${k} исполняет applyFx`);
    const line = D.fxLine(op); ok(line && line !== k && line !== 'Шпионаж', `${where}: у ${JSON.stringify(op)} есть текст («${line}»)`);
    if (!/способность/.test(where)) { const chip = CardFX.fx([op])[0]; ok(chip && chip.c !== k, `${where}: у ${k} есть значок на карте`); } // способность Дома на карте — словами (fxText)
  }
  eq(JSON.stringify(R11.validate(D)), '[]', 'RULES11.validate: замечаний нет');
  // срабатывания: каждое событие из карт есть в RULES11 и движок его запускает
  const ons = [];
  for (const id of COURT) if (D.COURT[id].pon) ons.push([D.COURT[id].pon, id]);
  for (const [id, b] of Object.entries(D.BAN)) if (!b.off && b.on) ons.push([b.on, id]);
  for (const [id, a] of Object.entries(D.ANOM)) for (const t of a.trig || []) if (t.on) ons.push([t.on, id]);
  const OPPB = { oppRoll: 'roll', oppBuy: 'buy', oppHire: 'hire', anyRoll: 'roll' };
  for (const [on, where] of ons) {
    ok(R11.EVENTS[on.ev], `${where}: событие ${on.ev} описано`);
    const base = OPPB[on.ev] || on.ev;
    ok(engSrc.includes(`fire(S, '${base}'`), `${where}: движок запускает «${base}» (для ${on.ev})`);
    if (on.dice) ok([].concat(on.dice).every(x => ['dbl', 'even', 'odd', 'adj'].includes(x)), `${where}: условие кубиков ${on.dice}`);
    if (on.what) ok(engSrc.includes(`what: isEstate`) && ['estate', 'court', 'bad', 'sin'].includes(on.what), `${where}: покупка «${on.what}»`);
  }
  // ключи свойств: каждый читает движок или интерфейс (мёртвый ключ = карта не делает написанного)
  const keys = {}; const addK = (o, where) => { for (const k in o || {}) (keys[k] = keys[k] || []).push(where); };
  for (const [id, b] of Object.entries(D.BAN)) { if (b.off || (b.needs && /faith/.test(b.needs) && !/sins/.test(b.needs))) continue; addK(b.mods, id); }
  for (const [id, h] of Object.entries(D.HOUSES)) { addK(h.mods, id); for (const k in h.modsOn || {}) { ok(D.MODULE_KEYS.includes(k), `${id}: modsOn — модуль ${k} есть`); addK(h.modsOn[k], id + ' (' + k + ')'); } } // 11.33: и свойства «только с модулем»
  for (const [id, a] of Object.entries(D.ANOM)) addK(a.mods, id);
  for (const [id, a] of Object.entries(D.DISC)) addK(a.mods, id);
  for (const id of ESTS) addK(D.ESTATES[id].mods, id);
  for (const k of Object.keys(keys)) {
    const re = new RegExp(`[.\\['"]${k}\\b`);
    const dyn = (/Guard$/.test(k) && /\+ 'Guard'/.test(engSrc)) || (/^provBonus_/.test(k) && /'provBonus_' \+/.test(engSrc));
    ok(re.test(engSrc) || re.test(uiSrc) || dyn, `ключ ${k} (${keys[k].slice(0, 3).join(', ')}) читает движок или интерфейс`);
  }
  // поля владений: каждое особое поле читает движок
  for (const f of ['walls', 'pair', 'sym', 'per', 'perN', 'perProv', 'draw', 'temp', 'fairCourt', 'courtDisc', 'dbl', 'spy', 'fixed', 'badText', 'bad']) ok(new RegExp(`\\.${f}\\b`).test(engSrc), `поле владения ${f} читает движок`);
  // NEEDS: карты и модули существуют
  for (const [kind, tab] of Object.entries(D.NEEDS)) {
    const T0 = { estate: D.ESTATES, court: D.COURT, house: D.HOUSES, ban: D.BAN }[kind];
    for (const [id, need] of Object.entries(tab)) { if (T0) ok(!!T0[id], `NEEDS.${kind}.${id}: карта есть`); for (const m of String(need).split(/[|&]/)) ok(D.MODULE_KEYS.includes(m), `NEEDS.${kind}.${id}: модуль ${m} есть`); }
  }
  // ================= D. Печатные карты =================
  eq(CardFX.estate(D.ESTATES.bull_forge).main[0].c, 'за каждое ваше Ремесло', 'аудит: Горн мастеров на карте — «за каждое ваше Ремесло»');
  { const wallIco = (h) => (h.match(/ic-wall/g) || []).length;
    for (const id of ESTS.filter(x => D.ESTATES[x].walls && D.ESTATES[x].t !== 'wall' && D.ESTATES[x].t !== 'bad')) {
      ok(wallIco(PCards.estate(id, { mod: (k) => k === 'spy' })) > 0, `аудит: ${id} — с одним «Шпионажем» стены на карте видны (защищают от шпионов)`);
      ok(wallIco(PCards.estate(id, { mod: () => false })) === 0, `${id}: без осад и шпионажа стен на карте нет`);
    } }
  // шпионаж без осад: стены владений и правда защищают
  { const S = mk(['tA', 'tB'], FULL.filter(k => k !== 'sieges')), [a, b] = S.players; const g0 = E.guardOf(S, b); est(S, b, 'fairsquare'); eq(E.guardOf(S, b) - g0, D.ESTATES.fairsquare.walls, 'стены владения — стража от шпионов и без осад'); }

  console.log(`ИТОГ: ${passes} проверок прошли, ${fails} не прошли`);
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); console.log(`ИТОГ: ${passes} проверок прошли, ${fails + 1} не прошли (ошибка)`); process.exit(1); });
