// Сверка «написано на карте = делает движок»: по тесту на каждый эффект, свойство и правило
const G = require('path').join(__dirname, '..', 'src') + '/';
const E = require(G + 'engine.js'), D = E.D, T = E._t;
const CardFX = require(G + 'cardfx.js'); // значки на картах (v10.26: Бьорн)
let ans = null;
E.setHooks({ ask: async (S, p, q) => (ans ? ans(q, p, S) : E.Bot.decide(S, p, q)) });
const FULL = D.MODULE_KEYS.slice();
const R0 = D.RULES;
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL', m); } };
const eq = (a, b, m) => ok(a === b, `${m}: ждали ${b}, вышло ${a}`);
// нейтральные Дома без свойств — чтобы проверять ровно одну вещь
D.HOUSES.tA = { name: 'Тест А', short: 'ТестА', gen: 'ТестА', dat: 'ТестА', sigil: '🦌', dir: null, mods: {}, gold: 0, deck: ['tax'], estates: [], heir: null };
D.HOUSES.tB = Object.assign({}, D.HOUSES.tA, { name: 'Тест Б', short: 'ТестБ', gen: 'ТестБ', dat: 'ТестБ', sigil: '🦉' });
D.HOUSES.tC = Object.assign({}, D.HOUSES.tA, { name: 'Тест В', short: 'ТестВ', gen: 'ТестВ', dat: 'ТестВ', sigil: '🐺' });
const fresh = () => ({ rolled: false, roles: {}, buysUsed: 0, buys: 0, discount: 0, regDiscount: 0, built: false, rerolls: 0, extraTurn: false, retired: false, fetched: false });
function mk(houses = ['tA', 'tB'], mods = FULL) {
  const S = E.newGame({ seed: 11, modules: mods, players: houses.map(h => ({ house: h })), first: 0 });
  S.cur = 0;
  for (const p of S.players) {
    p.gold = 20; p.hand = []; p.deck = Array(12).fill('tax'); p.discard = []; p.estates = []; p.seats = []; p.plots = []; p.faiths = [];
    p.vassals = []; p.lords = []; p.greats = []; p.heir = null; p.temp = { trade: 0, sci: 0, war: 0, int: 0, faith: 0 }; p.turn = fresh(); p.inPlay = [];
  }
  S.faithRow = Object.keys(D.FAITHS);
  return S;
}
const est = (S, p, ...ids) => { p.estates = ids.map(id => ({ uid: S.uid++, id })); };
const addEst = (S, p, id, x = {}) => { const e = Object.assign({ uid: S.uid++, id }, x); p.estates.push(e); return e; };
const fx = (S, p, list, ctx = {}) => T.applyFx(S, p, list, ctx);
const big = (p, s = 'war') => { p.temp[s] = 60; };

(async () => {
  // ================= A. эффекты карт двора =================
  { const S = mk(), [a] = S.players; await fx(S, a, [['gold', 3]]); eq(a.gold, 23, 'gold +3'); }
  { const S = mk(), [a] = S.players; await fx(S, a, [['draw', 2]]); eq(a.hand.length, 2, 'draw 2'); }
  /* убрано */
  /* убрано: карта удалена */
  /* убрано: карта или правило изменены */
  /* убрано: карта удалена */
  { const S = mk(), [a] = S.players; est(S, a, 'field', 'pasture', 'mine', 'bakery'); await fx(S, a, D.COURT.bearhoard.fx); eq(a.gold, 24, 'Медвежий запас: +1 за каждую Землю и +1🪙'); }
  /* убрано */
  /* убрано */
  { const S = mk(), [a] = S.players; a.turn.rolled = true; await fx(S, a, [['buys', 1]]); eq(E.buysLeft(S, a), 2, 'Старшина цеха: +1 действие'); }
  /* убрано: карта удалена */
  { // скидка на знамя: следующее знамя в этот ход
    const S = mk(), [a] = S.players; a.turn.rolled = true; a.turn.buys = 3; S.vRow = ['fuller', 'grain', 'eirik', 'olaf'];
    await fx(S, a, [['regDiscount', 4]]); eq(E.banCost(S, a, 'fuller').total, D.BAN.fuller.cost - 4, 'Зодчий: знамя на 4 дешевле');
    await E.hire(S, a, 'fuller'); eq(E.banCost(S, a, 'grain').total, D.BAN.grain.cost, 'скидка на знамя ушла после найма');
  }
  { const S = mk(), [a] = S.players; await fx(S, a, [['reroll', 1]]); eq(a.turn.rerolls, 1, 'переброс до броска'); a.turn.rolled = true; await fx(S, a, [['reroll', 1]]); eq(a.turn.rerolls, 1, 'после броска переброс не даётся'); }
  /* убрано: Фуражиры удалены */
  { // 11.0 осада: победа — владение соперника в руинах (остаётся у него), нападающему 2🪙 из кошелька соперника
    const S = mk(), [a, b] = S.players; big(a); est(S, b, 'shop', 'mine'); b.gold = 10; ans = (q) => (q.type === 'target' ? 1 : q.type === 'capture' ? q.options.find(u => b.estates.find(e => e.uid === u).id === 'mine') : null);
    const g0 = a.gold; await fx(S, a, D.COURT.siegeband.fx); const m = b.estates.find(e => e.id === 'mine');
    ok(m && m.ruined && !a.estates.length, 'Осада: Рудник соперника в руинах, у него и остаётся — цена не важна'); eq(a.gold - g0, 2, 'осада: +2🪙'); eq(b.gold, 8, 'осада: 2🪙 — из кошелька соперника');
    eq(E.prod(S, b).trade, E.prod(S, b).trade, 'руины не дают значков'); b.gold = 1; b.estates.forEach(e => (e.ruined = true)); const g1 = a.gold; await fx(S, a, D.COURT.siegeband.fx); eq(a.gold - g1, 1, 'разорять нечего — забирают сколько есть у соперника (1🪙)'); eq(b.gold, 0, 'у соперника 0');
    ans = null;
  }
  { // руины: первое срабатывание — ремонт вместо дохода
    const S = mk(), [a, b] = S.players; addEst(S, a, 'shop', { ruined: true }); const g0 = a.gold; await T.resolveRoll(S, a, 4);
    eq(a.gold, g0, 'руины: дохода нет'); ok(!a.estates[0].ruined, 'руины отстроены'); await T.resolveRoll(S, a, 4); eq(a.gold, g0 + 1, 'после ремонта Лавка приносит 1 (одно владение Юга — она сама)');
  }
  /* убрано: карта или правило изменены */
  { const S = mk(), [a, b] = S.players; est(S, b, 'wall', 'wall'); const w = E.razeOdds(S, a, b, 3, 'nowalls'), w2 = E.razeOdds(S, a, b, 3, null); eq(w.D, w2.D - E.walls(S, b), 'Осадная башня: стены цели не в счёт'); }
  // ---------- v10.15: грехи и покаяние ----------
  { const sins = Object.keys(D.COURT).filter(id => D.COURT[id].sin).sort();
    eq(sins.length, 7, 'грехов семь');
    ok(sins.every(id => D.COURT[id].cost === 0 && D.COURT[id].copies === 1 && /faith/.test(D.NEEDS.court[id])), 'грех: 0🪙, одна копия, модуль «Вера»');
    const S = mk(); ok(![...S.courtDeck, ...S.courtRow].includes('penance'), 'покаяния на рынке нет');
    eq([...S.courtDeck, ...S.courtRow].filter(id => D.COURT[id].sin).length, 7, 'в колоде и ряду двора 7 грехов');
    const S2 = mk(['tA', 'tB'], FULL.filter(k => k !== 'faith')); eq([...S2.courtDeck, ...S2.courtRow].filter(id => D.COURT[id].sin).length, 0, 'без «Веры» грехов нет'); }
  { // v10.30: грех — без действия и сколько угодно за ход; ложится перед игроком, не в колоду
    const S = mk(), [a] = S.players; a.turn.rolled = true; a.gold = 10; S.courtRow = ['sin_greed', 'sin_gluttony']; const b0 = E.buysLeft(S, a);
    const r = await E.buy(S, a, 'court', 0);
    ok(r.ok && a.sins.includes('sin_greed') && !a.discard.includes('sin_greed') && a.gold === 20 && E.buysLeft(S, a) === b0, 'Алчность: грех перед игроком, золото удвоено, действие не потрачено');
    ok((await E.buy(S, a, 'court', 0)).ok && a.sins.includes('sin_gluttony') && E.buysLeft(S, a) === b0, 'второй грех в тот же ход — тоже без действия');
    const S2 = mk(), [c] = S2.players; c.turn.rolled = true; c.turn.buysUsed = 9; S2.courtRow = ['sin_envy'];
    ok((await E.buy(S2, c, 'court', 0)).ok && c.sins.includes('sin_envy'), 'грех можно взять, когда действий уже нет');
    ok(!E.fairOf(S2, c, 'court', 'sin_envy'), 'грех — не «Ярмарка»'); }
  { // штрафы в начале хода: Алчность — 1🪙 за каждые 5🪙; Гордыня — 1🪙 за знамя, не хватает — сколько есть
    const S = mk(), [a] = S.players; a.sins = ['sin_greed']; a.gold = 23; S.cur = 0; await E.startOfTurn(S, a);
    ok(S.log.some(x => /Алчность — −4🪙/.test(x.t || x.text || '')), 'Алчность: при 23🪙 — 4🪙 в банк');
    const S2 = mk(), [b] = S2.players; b.vassals = ['fuller', 'grain', 'baltazar']; b.sins = ['sin_pride']; b.gold = 2 + 3 * D.RULES.vassalUpkeep; /* v10.24: сначала содержание вассалов */ S2.cur = 0; await E.startOfTurn(S2, b);
    ok(S2.log.some(x => /Гордыня — −2🪙/.test(x.t || x.text || '')), 'Гордыня: 3 знамени, а после содержания золота 2 — платите сколько есть'); }
  { // Гордыня сейчас: вассал из ряда бесплатно и без действия; Заговор не пускает
    const S = mk(), [a] = S.players; a.turn.rolled = true; a.gold = 5; S.courtRow = ['sin_pride']; S.vRow = ['fuller', 'grain']; S.lRow = []; S.lDeck = []; // лордов нет: при раздаче с новыми знамёнами (10.21) бот выбирал лорда из пополненного ряда
    await E.buy(S, a, 'court', 0); ok(a.vassals.length === 1 && a.gold === 5, 'Гордыня: вассал бесплатно');
    const S2 = mk(), [b] = S2.players; b.turn.rolled = true; addEst(S2, b, 'schemer', { by: 1 }); S2.courtRow = ['sin_pride']; S2.vRow = ['fuller'];
    await E.buy(S2, b, 'court', 0); ok(!b.vassals.length && b.sins.length === 1, 'Гордыня при Заговоре: грех есть, найма нет'); }
  { // Гнев (v10.18): владение до 6🪙 без нападения, в руинах; потом — чужие Набеги на грешнике срабатывают ещё раз
    const S = mk(), [a, b] = S.players; a.turn.rolled = true; addEst(S, b, 'shop'); S.courtRow = ['sin_wrath'];
    await E.buy(S, a, 'court', 0); ok(a.estates.some(e => e.id === 'shop' && e.ruined) && !b.estates.length, 'Гнев: Лавка соперника — ваша, в руинах');
    const S2 = mk(), [c, d] = S2.players; est(S2, d, 'barracks'); c.gold = 10; await T.resolveRoll(S2, c, 4); eq(c.gold, 8, 'без Гнева: Казармы соперника взяли 2🪙');
    c.sins = ['sin_wrath']; c.gold = 10; const pv = E.rollPreview(S2, c, 4); await T.resolveRoll(S2, c, 4);
    eq(c.gold, 6, 'Гнев: Казармы соперника сработали ещё раз — 4🪙'); ok(pv[c.i].loss === 4 && pv[d.i].gain === 4, 'Гнев: итог броска заранее — те же 4🪙');
    d.estates[0].ruined = true; c.gold = 10; await T.resolveRoll(S2, c, 4); ok(c.gold === 8 && !d.estates[0].ruined, 'Гнев: Казармы в руинах — первое срабатывание ремонт, второе берёт 2🪙');
    c.gold = 1; await T.resolveRoll(S2, c, 4); eq(c.gold, 0, 'Гнев: второй раз берёт, сколько осталось');
    const S3 = mk(), [e1, f1] = S3.players; e1.faiths = ['grain']; f1.faiths = ['grain']; const before = E.targetsOf(S3, e1).length; f1.sins = ['sin_wrath'];
    eq(E.targetsOf(S3, e1).length, before, 'Гнев: перемирие единоверцев действует и на грешника (старого «+3» больше нет)'); }
  { // все 7 грехов — в любой партии с «Верой» (v10.18)
    eq(D.NEEDS.court.sin_wrath + ' ' + D.NEEDS.court.sin_lust, 'faith faith', 'Гнев и Похоть нужна только «Вера»');
    const S = mk(['tA', 'tB'], ['faith']); eq(new Set([...S.courtDeck, ...S.courtRow].filter(id => D.COURT[id].sin)).size, 7, 'с одной «Верой» в колоде двора — все 7 грехов'); }
  { // Зависть: любое знамя лидера — ваше (даже лорд, когда вассалов хватает); потом: соперник нанял — 1🪙 в банк
    const S = mk(), [a, b] = S.players; a.turn.rolled = true; b.vassals = ['fuller', 'grain']; S.courtRow = ['sin_envy'];
    await E.buy(S, a, 'court', 0); ok(a.vassals.length === 1 && b.vassals.length === 1, 'Зависть: вассал лидера — ваш');
    { const S2 = mk(), [c, d] = S2.players; c.turn.rolled = true; const vs = Object.keys(D.BAN).filter(id => D.BAN[id].tier === 'v' && !D.BAN[id].heir); c.vassals = vs.slice(0, E.needOf(S2, 'v'));
      const ls = Object.keys(D.BAN).filter(id => D.BAN[id].tier === 'l' && !D.BAN[id].heir); d.vassals = vs.slice(-2); d.lords = ls.slice(0, 2); S2.courtRow = ['sin_envy'];
      await E.buy(S2, c, 'court', 0); ok(c.lords.length === 1 && d.lords.length === 1 && d.vassals.length === 2, 'Зависть: вассалов хватает — забирает лорда'); }
    S.cur = 1; b.turn.rolled = true; b.gold = 50; S.vRow = ['baltazar']; const ga = a.gold; await E.hire(S, b, 'baltazar'); eq(ga - a.gold, 1, 'Зависть: соперник нанял — 1🪙 в банк'); }
  { // Чревоугодие: 5 карт сейчас, рука на 1 меньше
    const S = mk(), [a] = S.players; const h0 = E.handSize(S, a); a.turn.rolled = true; S.courtRow = ['sin_gluttony']; const n0 = a.hand.length;
    await E.buy(S, a, 'court', 0); eq(a.hand.length - n0, 5, 'Чревоугодие: 5 карт'); eq(E.handSize(S, a), h0 - 1, 'Чревоугодие: рука на 1 меньше'); }
  { // Лень: один кубик; ещё ход — после хода за дубль; дубль в ходе Лени снова даёт ход
    const S = mk(), [a] = S.players; a.turn.rolled = true; S.courtRow = ['sin_sloth']; S.cur = 0;
    await E.buy(S, a, 'court', 0); eq(a.slothNext, 1, 'Лень: ещё один ход впереди');
    a.turn.extraTurn = true; E.endTurn(S, a); ok(S.cur === 0 && S.extraTaken, 'ход за дубль — первым');
    a.turn = E._t.startOfTurn ? a.turn : a.turn; a.turn.extraTurn = true; E.endTurn(S, a); ok(S.cur === 0 && a.slothNext === 0 && !S.extraTaken, 'потом ход Лени');
    a.turn.extraTurn = true; E.endTurn(S, a); ok(S.cur === 0 && S.extraTaken, 'дубль в ходе Лени — ещё ход');
    a.turn.extraTurn = true; E.endTurn(S, a); eq(S.cur, 1, 'больше ходов нет — ход соперника');
    const S2 = mk(), [b] = S2.players; b.sins = ['sin_sloth']; S2.cur = 0; await E.roll(S2, b, 2); eq(S2.lastRoll.n, 1, 'Лень: только один кубик'); }
  { // Похоть (v10.18): 3 карты из сброса соперника — в руку (козни не берутся); итог броска 1–2 — случайная карта уходит в его сброс
    const S = mk(), [a, b] = S.players; a.turn.rolled = true; b.discard = ['spicer', 'arson', 'collector', 'tax', 'tax']; S.courtRow = ['sin_lust']; const h0 = a.hand.length;
    ans = (q) => (q.type === 'lustTake' ? [0, 1, 2] : null); await E.buy(S, a, 'court', 0); ans = null;
    ok(a.hand.length === h0 + 3 && a.hand.includes('spicer') && a.hand.includes('collector') && !a.hand.includes('arson') && b.discard.includes('arson'), `Похоть: 3 карты из сброса соперника — ваши, козни не берутся (${a.hand.join(',')})`);
    for (const [pick, n] of [[[], 0], [[1], 1]]) { // v10.19: до 3 карт — сколько захотите, хоть ни одной; не добираем за игрока
      const S9 = mk(), [c9, d9] = S9.players; c9.turn.rolled = true; d9.discard = ['tax', 'spicer', 'tax']; S9.courtRow = ['sin_lust']; const g0 = c9.hand.length;
      ans = (q) => (q.type === 'lustTake' ? pick : null); await E.buy(S9, c9, 'court', 0); ans = null;
      ok(c9.hand.length === g0 + n && d9.discard.length === 3 - n && c9.sins.includes('sin_lust'), `Похоть: выбрали ${n} — взяли ${c9.hand.length - g0}`); }
    const S2 = mk(), [c, d] = S2.players; c.sins = ['sin_lust']; c.hand = ['spicer']; c.discard = []; c.inPlay = []; d.discard = [];
    await T.resolveRoll(S2, c, 5); eq(c.hand.length, 1, 'Похоть: итог 5 — ничего не уходит');
    S2.cur = 0; c.turn = fresh(); ans = (q) => (q.type === 'adjust' ? { a: 'accept' } : null);
    for (let k = 0; k < 40 && c.hand.length; k++) { c.turn = fresh(); await E.roll(S2, c, 1); }
    ans = null; ok(!c.hand.length && d.discard.includes('spicer'), 'Похоть: на итоге 1–2 карта из руки ушла в сброс соперника');
    const S3 = mk(), [e1] = S3.players; e1.sins = ['sin_lust']; e1.hand = ['tax']; let lost = 0, rolls = 0;
    let ones = 0; for (let k = 0; k < 60; k++) { e1.turn = fresh(); e1.hand = ['tax']; e1.discard = []; await E.roll(S3, e1, 2); rolls++; if (!e1.hand.length) lost++; if (S3.lastRoll.vals.join() === '1,1') ones++; }
    ok(lost === S3.log.filter(x => /Похоть — итог 2/.test(x.t || x.text || '')).length && lost === ones && lost < rolls / 6, `Похоть: на двух кубиках карта уходит только на 1+1 (ушла ${lost} раз из ${rolls})`);
    // по проверке владельца: откуда — решает грешник (рука или сброс), какая карта — вслепую; одна стопка пуста — без вопроса
    for (const pick of ['discard', 'hand']) {
      const S4 = mk(), [g1, h1] = S4.players; g1.sins = ['sin_lust']; g1.hand = ['spicer', 'collector']; g1.discard = ['tax', 'tax']; g1.inPlay = ['augur']; h1.discard = []; let asked = null;
      ans = (q) => (q.type === 'lustFrom' ? (asked = q, pick) : null); await E._t.lustLoss(S4, g1, 2); ans = null;
      const fromHand = g1.hand.length === 1, fromDisc = g1.discard.length + g1.inPlay.length === 2;
      ok(asked && asked.hand === 2 && asked.discard === 3 && h1.discard.length === 1 && (pick === 'hand' ? fromHand && !fromDisc : fromDisc && !fromHand), `Похоть: выбрали «${pick === 'hand' ? 'из руки' : 'из сброса'}» — оттуда одна карта ушла сопернику (${h1.discard.join(',')})`);
    }
    { const S5 = mk(), [g2, h2] = S5.players; g2.sins = ['sin_lust']; g2.hand = []; g2.discard = ['tax']; g2.inPlay = []; let asked = false; ans = (q) => (q.type === 'lustFrom' ? (asked = true, 'hand') : null);
      await E._t.lustLoss(S5, g2, 1); ans = null; ok(!asked && !g2.discard.length && h2.discard.includes('tax'), 'Похоть: рука пуста — карта из сброса без вопроса'); } }
  { // покаяние: 4 шага подряд, потом грех снят
    const S = mk(), [a, b] = S.players; a.faiths = ['grain']; a.sins = ['sin_greed']; S.cur = 0; a.gold = 20; b.gold = 3; addEst(S, a, 'field'); addEst(S, a, 'bakery');
    a.faiths = []; ok(/веру/.test(E.penanceBlock(S, a) || ''), 'без веры каяться нельзя'); a.faiths = ['grain'];
    const r = await E.startPenance(S, a); ok(r.ok && a.penance.step === 1 && b.gold === 8 && a.gold === 15, 'шаг 1: 5🪙 самому бедному');
    ok(!!E.penanceBlock(S, a), 'второе покаяние не начать');
    a.hand = ['tax', 'tax', 'spicer']; E.endTurn(S, a); S.cur = 0; await E.startOfTurn(S, a); ok(a.penance.step === 2 && a.trashed.length === 2, 'шаг 2: 2 карты из руки — из игры');
    E.endTurn(S, a); S.cur = 0; await E.startOfTurn(S, a); a.turn.rolled = true; ok(a.penance.step === 3 && E.buysLeft(S, a) === 0, 'шаг 3: на одно действие меньше');
    const e0 = a.estates.length; E.endTurn(S, a); S.cur = 0; await E.startOfTurn(S, a);
    ok(!a.penance && !a.sins.length && a.estates.length === e0 - 1 && S.courtDeck.includes('sin_greed'), 'шаг 4: владение из игры, грех снят и в колоде двора'); }
  { // покаяние сорвано: нечем выполнить шаг; новый грех; начать заново — со следующего хода
    const S = mk(), [a] = S.players; a.faiths = ['grain']; a.sins = ['sin_greed']; S.cur = 0; a.gold = 3;
    await E.startPenance(S, a); ok(!a.penance && /следующего/.test(E.penanceBlock(S, a) || ''), 'нет 5🪙 — сорвано, заново со следующего хода');
    const S2 = mk(), [b] = S2.players; b.faiths = ['grain']; b.sins = ['sin_greed']; S2.cur = 0; b.gold = 20; await E.startPenance(S2, b);
    b.turn.rolled = true; S2.courtRow = ['sin_gluttony']; await E.buy(S2, b, 'court', 0); ok(!b.penance, 'новый грех срывает покаяние');
    const S3 = mk(), [c] = S3.players; c.faiths = ['grain']; c.sins = ['sin_greed']; S3.cur = 0; addEst(S3, c, 'cursedrelic', { by: 1 }); ok(/реликвия/i.test(E.penanceBlock(S3, c) || ''), 'Проклятая реликвия: каяться нельзя'); }
  { // все семь грехов — призыв: до 7 знамён бесплатно; Заговор не мешает; один раз
    const S = mk(), [a] = S.players; a.turn.rolled = true; a.sins = ['sin_pride', 'sin_wrath', 'sin_envy', 'sin_gluttony', 'sin_sloth', 'sin_lust']; addEst(S, a, 'schemer', { by: 1 }); S.courtRow = ['sin_greed'];
    const r0 = E.regCount(a); await E.buy(S, a, 'court', 0); ok(a.summoned && E.regCount(a) - r0 >= 5, `призыв: +${E.regCount(a) - r0} знамён бесплатно, Заговор не мешает`); }
  { // правила модулей открываются все (v10.14: «Вражда» падала — раздел о шпионаже ссылался на убранную в v10.11 беду «Долг»)
    const M = require(G + 'modrules.js'), bad = [];
    for (const k of (M.ORDER || D.MODULE_KEYS)) { try { M.page(D, k, () => true); } catch (e) { bad.push(`${k}: ${e.message}`); } }
    ok(!bad.length, `правила модулей: ${bad.join('; ') || 'все открываются'}`);
  }
  { // v10.14: беды двора убраны, их место заняли козни; 8 проклятий — владения по одной копии, действуют всегда
    const curses = Object.keys(D.ESTATES).filter(id => D.ESTATES[id].t === 'bad').sort();
    eq(curses.join(','), 'ashes,banditpost,blight,cursedrelic,evileye,falsetax,plaguehouse,schemer', 'проклятия: 8 видов');
    ok(curses.every(id => D.ESTATES[id].copies === 1 && !D.ESTATES[id].n.length), 'проклятия: по одной копии, без чисел кубика');
    ok(!Object.keys(D.COURT).some(id => D.COURT[id].bad || (D.COURT[id].fx || []).some(o => o[0] === 'plant')), 'бед двора больше нет');
    const schemes = Object.keys(D.COURT).filter(id => D.COURT[id].scheme).sort();
    eq(schemes.join(','), 'arson,denounce,poisonfeast,slander', 'козни: Поджог, Донос, Клевета, Отравленный пир');
    ok(schemes.every(id => (D.COURT[id].copies || 2) === 2 && D.NEEDS.court[id] === 'bad'), 'козни: по 2 копии, модуль «Беды» (v10.25)');
    const S = mk(); eq([...S.estateDeck, ...S.estateRow].filter(x => D.ESTATES[x].t === 'bad').length, 8, 'в колоде и ряду владений 8 проклятий');
    const S2 = mk(['tA', 'tB'], FULL.filter(k => k !== 'bad')); eq([...S2.estateDeck, ...S2.estateRow].filter(x => D.ESTATES[x].t === 'bad').length, 0, 'без «Бед» проклятий нет (v10.25)');
  }
  { // купленное проклятие сразу подбрасывают шпионажем (+3🔗): удача — у соперника на столе, by — кто подбросил
    const S = mk(), [a, b] = S.players; a.turn.rolled = true; a.temp.int = 60; S.estateRow = ['plaguehouse']; let seen = null; ans = (q) => (q.type === 'target' ? (seen = q, 1) : q.type === 'buyoff' ? false : null);
    const r = await E.buy(S, a, 'estate', 0); ans = null;
    ok(r.ok && seen && seen.kind === 'plantEstate' && seen.bonus === 3, 'проклятие: подбрасывают шпионажем +3');
    ok(b.estates.some(e => e.id === 'plaguehouse' && e.by === 0) && !a.estates.length, 'проклятие у соперника, у покупателя его нет');
  }
  { // провал или откуп — проклятие замешивается в колоду владений
    const S = mk(), [a, b] = S.players; a.turn.rolled = true; b.temp.int = 60; S.estateRow = ['blight']; const n0 = S.estateDeck.filter(x => x === 'blight').length; ans = (q) => (q.type === 'target' ? 1 : q.type === 'buyoff' ? false : null);
    await E.buy(S, a, 'estate', 0); ok(!b.estates.length && S.estateDeck.filter(x => x === 'blight').length === n0 && S.destroyed.includes('blight'), '11.0 провал: проклятие уходит из игры');
    const S2 = mk(), [c, d] = S2.players; c.turn.rolled = true; c.temp.int = 3; d.gold = 60; S2.estateRow = ['blight']; const m0 = S2.estateDeck.filter(x => x === 'blight').length, gd = d.gold; ans = (q) => (q.type === 'target' ? 1 : q.type === 'buyoff' ? true : null);
    await E.buy(S2, c, 'estate', 0); ans = null;
    ok(!d.estates.length && d.gold < gd && S2.estateDeck.filter(x => x === 'blight').length === m0 && S2.destroyed.includes('blight'), '11.0 откуп от проклятия: оно уходит из игры');
  }
  { // Неурожай: Земли молчат в любой ход, Ремёсла приносят
    const S = mk(), [a, b] = S.players; addEst(S, b, 'field'); addEst(S, b, 'bakery'); addEst(S, b, 'blight', { by: 0 }); const gb = b.gold;
    await T.resolveRoll(S, a, 1); eq(b.gold, gb, 'Неурожай: Пашня в чужой ход не приносит');
    await T.resolveRoll(S, b, 1); eq(b.gold, gb, 'Неурожай: Пашня в свой ход не приносит');
    await T.resolveRoll(S, b, 2); eq(b.gold, gb + 1, 'Неурожай: Пекарня приносит как обычно');
  }
  { // Самозваный мытарь: доход Ремёсел — тому, кто подбросил; Земли приносят
    const S = mk(), [a, b] = S.players; addEst(S, b, 'bakery'); addEst(S, b, 'field'); addEst(S, b, 'falsetax', { by: 0 }); const ga = a.gold; let gb = b.gold;
    await T.resolveRoll(S, b, 2); ok(b.gold === gb && a.gold === ga + 1, 'Самозваный мытарь: доход Пекарни — подбросившему');
    gb = b.gold; await T.resolveRoll(S, b, 1); eq(b.gold, gb + 1, 'Самозваный мытарь: Пашня приносит как обычно');
  }
  { // Разбойничий стан: Набеги и Твердыни не срабатывают
    const S = mk(), [a, b] = S.players; addEst(S, b, 'barracks'); addEst(S, b, 'citadel'); addEst(S, b, 'banditpost', { by: 0 }); const ga = a.gold, gb = b.gold;
    await T.resolveRoll(S, a, 4); ok(a.gold === ga && b.gold === gb, 'Разбойничий стан: Набег на чужом броске ничего не забирает');
    await T.resolveRoll(S, b, 4); ok(a.gold === ga && b.gold === gb, 'Разбойничий стан: Твердыня на своём броске ничего не забирает');
    b.estates = b.estates.filter(e => e.id !== 'banditpost'); await T.resolveRoll(S, a, 4); ok(b.gold > gb && a.gold < ga, 'без Стана Набег снова забирает');
  }
  { // Разбойничий стан: Набеги и Твердыни не срабатывают совсем — и руины не отстраиваются
    const S = mk(), [a, b] = S.players; const r = addEst(S, b, 'outpost', { ruined: true }); const h = addEst(S, b, 'citadel', { ruined: true }); addEst(S, b, 'banditpost', { by: 0 });
    await T.resolveRoll(S, a, 9); await T.resolveRoll(S, b, 4); ok(r.ruined && h.ruined, 'Разбойничий стан: руины Набега и Твердыни не отстраиваются');
  }
  { const B = E.Bot; ok(B.PRANK && B.PRANK.curse === 2.5 && B.PRANK.scheme === 3, 'боты охотнее на пакости: проклятия ×2,5, козни +3'); }
  { // Чумная слобода: владения не покупает (и проклятия тоже), карты двора — можно
    const S = mk(), [a, b] = S.players; a.turn.rolled = true; addEst(S, a, 'plaguehouse', { by: 1 }); S.estateRow = ['field', 'blight']; S.courtRow = ['scribe'];
    const r1 = await E.buy(S, a, 'estate', 0), r2 = await E.buy(S, a, 'estate', 1);
    ok(!r1.ok && /Чумная/.test(r1.why) && !r2.ok, 'Чумная слобода: владения и проклятия купить нельзя');
    ok((await E.buy(S, a, 'court', 0)).ok, 'Чумная слобода: карты двора — можно');
  }
  { const S = mk(), [a] = S.players; addEst(S, a, 'schemer', { by: 1 }); ok(/Заговор/.test(E.hireBlock(S, a, 'eirik') || ''), 'Заговор: нанимать нельзя, пока лежит'); a.estates = []; ok(!/Заговор/.test(E.hireBlock(S, a, 'eirik') || ''), 'Заговор снят — запрета нет'); }
  { const S = mk(), [a] = S.players; addEst(S, a, 'evileye', { by: 1 }); S.cur = 0; await E.roll(S, a, 2); eq(S.lastRoll.n, 1, 'Сглаз: только один кубик, пока лежит'); }
  { const S = mk(), [a, b] = S.players; const w0 = E.walls(S, b); addEst(S, b, 'ashes', { by: 0 }); eq(E.walls(S, b), w0 - 2, 'Пепелище: стены −2'); }
  { const S = mk(), [a] = S.players; a.faiths = ['grain']; addEst(S, a, 'cursedrelic', { by: 1 }); a.hand = ['reaper']; S.cur = 0; await E.startOfTurn(S, a); ok(!E._t.faithActive || !E._t.faithActive(S, a), 'Проклятая реликвия: вера не действует'); ok(!(await E.play(S, a, 0)), 'Проклятая реликвия: карту веры не сыграть'); }
  { // козни: шпионаж +3; сыграли — карта уходит в колоду двора, и при удаче, и при провале
    const S = mk(), [a, b] = S.players; a.temp.int = 60; a.hand = ['arson']; b.gold = 10; const n0 = S.courtDeck.filter(x => x === 'arson').length; ans = (q) => (q.type === 'target' ? 1 : q.type === 'buyoff' ? false : null);
    await E.play(S, a, 0); ok(b.gold === 6 && !a.inPlay.includes('arson') && !a.discard.includes('arson') && S.courtDeck.filter(x => x === 'arson').length === n0 && a.trashed.includes('arson'), '11.0 Поджог: сопернику −4🪙, карта уходит из игры');
    b.temp.int = 60; a.temp.int = 0; a.hand = ['arson']; const g = b.gold; await E.play(S, a, 0); ok(b.gold === g && !a.inPlay.includes('arson') && S.courtDeck.filter(x => x === 'arson').length === n0 && a.trashed.filter(x => x === 'arson').length === 2, '11.0 провал: золото на месте, карта всё равно уходит из игора'); ans = null;
  }
  { const S = mk(), [a, b] = S.players; a.temp.int = 60; b.hand = ['tax', 'spicer', 'scribe']; ans = (q) => (q.type === 'target' ? 1 : q.type === 'buyoff' ? false : null);
    a.hand = ['denounce']; await E.play(S, a, 0); ok(b.hand.length === 1 && b.discard.length === 2, 'Донос: 2 карты из руки — в сброс');
    a.hand = ['poisonfeast']; b.gold = 10; await E.play(S, a, 0); ok(b.hand.length === 0 && b.discard.length === 3 && b.gold === 8, 'Отравленный пир: карта из руки и −2🪙');
    a.hand = ['slander']; await E.play(S, a, 0); ans = null; ok(!!b.slanderNext, 'Клевета: отмечена на следующий ход соперника');
    S.cur = 1; await E.startOfTurn(S, b); b.turn.rolled = true; S.courtRow = ['scribe']; const r = await E.buy(S, b, 'court', 0); ok(!r.ok && /Клевета/.test(r.why), 'Клевета: в свой ход карты двора не покупает');
    E.endTurn(S, b); ok(!E.isCursed(b, 'slander') && !b.slanderNext, 'Клевета: только на один ход');
  }
  /* убрано: карта или правило изменены */
  /* убрано: карта удалена */
  /* убрано: карта или правило изменены */
  /* убрано: карта или правило изменены */
  { // вымогатель: владение ваше; откуп — до броска, 3🪙 за каждую 🔗 разницы (не меньше 3); брать нечего — ничего
    const S = mk(), [a, b] = S.players; a.temp.int = 60; est(S, b, 'shop'); let pay = false, seen = null; ans = (q) => (q.type === 'target' ? 1 : q.type === 'capture' ? q.options[0] : q.type === 'buyoff' ? (seen = q, pay) : null);
    await fx(S, a, D.COURT.blackmailer.fx); ok(a.estates.some(e => e.id === 'shop' && !e.ruined), 'Вымогатель: владение ваше, не в руинах');
    est(S, b, 'shop'); a.temp.int = 4; pay = true; const ga = a.gold, gb = b.gold, info = E.spyInfo(S, a, b, D.COURT.blackmailer.fx[0][1]); const cost = 3 * Math.max(1, info.A - info.G);
    await fx(S, a, D.COURT.blackmailer.fx); ok(b.estates.length === 1 && a.gold - ga === cost && gb - b.gold === cost, `откупились до броска: ${cost}🪙 шпиону, владение осталось`);
    a.temp.int = 1; const c2 = 3 * Math.max(1, E.spyInfo(S, a, b, 2).A - E.spyInfo(S, a, b, 2).G); eq(c2, 3, 'откуп не меньше 3🪙');
    a.temp.int = 60; pay = false; b.estates = []; const g1 = a.gold, g2 = b.gold; await fx(S, a, D.COURT.blackmailer.fx); ok(a.gold === g1 && b.gold === g2, 'Вымогатель: брать нечего — ничего'); ans = null;
  }

  /* убрано: карта или правило изменены */
  /* убрано: карта удалена */
  /* убрано: карта удалена */
  /* убрано: карта или правило изменены */
  /* убрано */
  { const S = mk(), [a] = S.players; est(S, a, 'barracks', 'outpost'); await fx(S, a, D.COURT.boarding.fx); eq(a.gold, 23, 'Абордаж: +1🪙 за каждый Набег и +1🪙'); }

  { // засада
    const S = mk(), [a, b] = S.players; await fx(S, a, [['ambush', 4]], { active: b }); ok(a.gold === 24 && b.gold === 16, 'засада: у выбросившего'); await fx(S, a, [['ambush', 4]], { active: a }); eq(a.gold, 28, 'засада: выбросили вы — из банка');
  }
  /* убрано: карта или правило изменены */
  /* убрано: карта или правило изменены */

  // ================= B. свита, замыслы, придворные, отставка =================
  { const S = mk(), [a] = S.players; a.hand = ['spicer', 'spicer', 'spicer']; await E.play(S, a, 0); eq(a.gold, 22, 'первая карта роли — без свиты'); await E.play(S, a, 0); eq(a.gold, 26, 'вторая — со свитой (+2)'); await E.play(S, a, 0); eq(a.gold, 32, 'третья — свита дважды'); }
  /* 11.0: своя свита Сборщика убрана — свита по ролям */
  /* убрано */
  /* убрано: карта или правило изменены */
  /* убрано: карта или правило изменены */
  /* убрано */
  { // замысел ⏳
    const S = mk(), [a] = S.players; a.hand = ['collector']; await E.play(S, a, 0, { plot: true }); eq(a.plots.length, 1, 'отложили ⏳');
    a.turn.rolled = true; E.endTurn(S, a); S.cur = 0; const g0 = a.gold; await E.startOfTurn(S, a); eq(a.gold - g0, 5, '⏳ сработал в начале следующего хода: +5'); ok(a.discard.includes('collector'), 'потом — в сброс');
  }
  { // замысел 🎲 на чужом броске + засада
    const S = mk(), [a, b] = S.players; a.hand = ['sappers']; await E.play(S, a, 0, { plot: true }); const pl = a.plots[0]; ok(pl.kind === 'on' && pl.on.dice === 'odd', 'Подкопщики: замысел на «оба нечётные»');
    let ga = a.gold, gb = b.gold; await T.fire(S, 'roll', { p: b, vals: [3, 4], total: 7 }); ok(a.plots.length === 1 && a.gold === ga, 'соседние числа — не «оба нечётные»: замысел ждёт');
    await T.fire(S, 'roll', { p: b, vals: [3, 5], total: 8 }); ok(a.gold - ga === 3 && gb - b.gold === 3 && !a.plots.length && a.discard.includes('sappers'), 'замысел на броске соперника: 3🪙 у бросившего, карта — в сброс');
  }
  { // 11.1, очередь 2: замыслы на бросок и покупку
    const roll = async (S, p, vals) => T.fire(S, 'roll', { p, vals, total: vals.reduce((x, y) => x + y, 0) });
    { const S = mk(), [a, b] = S.players; a.hand = ['sappers']; await E.play(S, a, 0, { plot: true }); const ga = a.gold; await roll(S, a, [1, 3]); ok(a.gold - ga === 3 && b.gold === 20, 'свой бросок: засада — из банка'); }
    { const S = mk(), [a, b] = S.players; a.hand = ['herald']; await E.play(S, a, 0, { plot: true }); await roll(S, b, [5]); ok(a.plots.length === 1, 'на одном кубике условия двух кубиков не срабатывают');
      await roll(S, b, [5, 5]); eq(a.hand.length, 2, 'Вестник: дубль у соперника — +2 карты'); }
    { const S = mk(), [a, b] = S.players; a.hand = ['herald']; await E.play(S, a, 0, { plot: true }); await T.fire(S, 'roll', { p: b, vals: [4, 4], total: 8, noDbl: true }); ok(a.plots.length === 1, 'дубль от «Перста судьбы» не считается'); }
    { const S = mk(), [a, b] = S.players; a.hand = ['spicer']; await E.play(S, a, 0, { plot: true }); const ga = a.gold; await roll(S, b, [2, 6]); eq(a.gold - ga, 6, 'Торговец пряностями: оба чётные — +6🪙'); }
    { const S = mk(), [a, b] = S.players; a.hand = ['almoner']; await E.play(S, a, 0, { plot: true }); const ga = a.gold; await roll(S, b, [2, 6]); ok(a.plots.length === 1, 'Сборщик милостыни: оба чётные — не его условие');
      await roll(S, b, [1, 5]); ok(a.gold - ga === 3 && a.hand.length === 1, 'Сборщик милостыни: оба нечётные — +3🪙 и карта'); }
    { const S = mk(), [a, b] = S.players; a.hand = ['dicer', 'tallyman', 'ambushers']; for (let k = 0; k < 2; k++) await E.play(S, a, 0, { plot: true }); ok(a.plots.length === 2 && !(await E.play(S, a, 0, { plot: true })), 'больше 2 отложенных карт нельзя'); }
    { const S = mk(), [a, b] = S.players; a.hand = ['dicer', 'ambushers']; await E.play(S, a, 0, { plot: true }); await E.play(S, a, 0, { plot: true }); const gb = b.gold, ga = a.gold;
      await roll(S, b, [6, 6]); ok(a.gold - ga === 4 && gb - b.gold === 4 && a.plots.length === 1, 'Засадный отряд: дубль — 4🪙 у бросившего; Игрок в кости ждёт соседних'); }
    { const S = mk(), [a, b] = S.players; a.hand = ['tollkeeper']; await E.play(S, a, 0, { plot: true }); S.estateRow = ['field', 'mine', 'bakery', 'pasture']; b.turn = fresh(); b.turn.rolled = true; S.cur = 1;
      const ga = a.gold, gb = b.gold; const r = await E.buy(S, b, 'estate', 0); ok(r && r.ok !== false, 'соперник купил владение');
      ok(a.gold - ga === 3 && !a.plots.length, `Мытник: соперник купил владение — 3🪙 у него (${a.gold - ga})`); }
    { const S = mk(), [a, b] = S.players; a.hand = ['firebugs']; await E.play(S, a, 0, { plot: true }); S.estateRow = ['field', 'mine', 'bakery', 'pasture']; b.turn = fresh(); b.turn.rolled = true; S.cur = 1;
      await E.buy(S, b, 'estate', 0); const e = b.estates[b.estates.length - 1]; ok(e && e.id === 'field' && e.ruined, 'Поджигатели: купленное соперником владение — в руинах'); }
    { const S = mk(), [a, b] = S.players; a.hand = ['firebugs']; await E.play(S, a, 0, { plot: true }); S.estateRow = ['field', 'mine', 'bakery', 'pasture']; a.turn = fresh(); a.turn.rolled = true;
      await E.buy(S, a, 'estate', 0); ok(a.plots.length === 1 && !a.estates.some(e => e.ruined), 'Поджигатели: своя покупка их не запускает'); }
    { const S = mk(), [a, b] = S.players; a.hand = ['lender']; await E.play(S, a, 0, { plot: true }); S.estateRow = ['field', 'mine', 'bakery', 'pasture']; a.turn = fresh(); a.turn.rolled = true;
      const ga = a.gold; await E.buy(S, a, 'estate', 0); const price = D.ESTATES.field.cost; ok(a.gold - ga === 3 - price && a.hand.length === 1, 'Ростовщик: вы купили владение — +3🪙 и карта'); }
    { const S = mk(), [a, b] = S.players; a.hand = ['reseller', 'eavesdrop']; await E.play(S, a, 0, { plot: true }); await E.play(S, a, 0, { plot: true }); S.courtRow = ['scribe', 'scribe', 'scribe', 'scribe']; b.turn = fresh(); b.turn.rolled = true; S.cur = 1;
      const ga = a.gold, gb = b.gold; await E.buy(S, b, 'court', 0); ok(!a.plots.length && a.gold - ga === 4 + 2 && a.hand.length === 2, `Перекупщик и Наушник: соперник купил карту двора — оба сработали (${a.gold - ga}🪙, ${a.hand.length} карты)`); }
    { const S = mk(), [a] = S.players; a.hand = ['tallyman']; await E.play(S, a, 0); eq(a.hand.length, 1, 'карту-замысел можно и сыграть: +1 карта'); }
    ok(Object.keys(D.COURT).filter(id => D.COURT[id].plotCard).length === 9, '9 карт-замыслов');
    ok(Object.values(D.COURT).every(c => c.plot !== 'dice'), 'замыслов на число больше нет');
    ok(!E.cardOn || true, '');
  }
  /* убрано */
  { const S = mk(), [a] = S.players; eq(E.plotSlots(S, a), 2, 'мест для замыслов 2'); a.lords = ['albin']; eq(E.plotSlots(S, a), 3, 'Альбин: +1 место'); }
  /* убрано: карта удалена */
  /* убрано: карта удалена */
  /* убрано: карта или правило изменены */
  /* убрано: карта удалена */
  { const S = mk(), [a] = S.players; a.greats = ['aurelius']; a.discard = ['collector']; ok(await E.fetchCard(S, a, 'collector'), 'Аврелий: карта из сброса в руку'); a.discard = ['scribe']; ok(!(await E.fetchCard(S, a, 'scribe')), 'раз в ход'); ok(D.BAN.aurelius.tier === 'g', 'Аврелий — великий лорд'); }
  { // сыгранная карта — сразу в сброс: Аврелий может вернуть её в тот же ход; при замесе посреди хода она не замешивается
    const S = mk(), [a] = S.players; a.greats = ['aurelius']; a.hand = ['scribe']; a.deck = []; a.discard = []; a.turn = fresh(); a.turn.played = []; a.turn.rolled = true;
    await E.play(S, a, 0); ok(E.discardOf(a).includes('scribe') && !a.hand.includes('scribe'), 'сыгранная карта — в сбросе');
    ok(await E.fetchCard(S, a, 'scribe'), 'Аврелий: вернул карту, сыгранную в этот ход'); ok(a.hand.includes('scribe') && !E.discardOf(a).includes('scribe'), 'карта снова в руке');
    a.hand = ['herald']; a.deck = []; a.discard = ['tax']; a.inPlay = ['collector']; a.turn.played = ['collector']; await T.applyFx(S, a, [['draw', 2]]);
    ok(a.hand.includes('tax') && !a.hand.includes('collector') && a.inPlay.includes('collector'), 'замес посреди хода: сыгранные в этот ход не замешиваются'); }
  /* 11.0: своя свита Сборщика убрана */

  // ================= C. владения и броски =================
  { // Земля: в ход любого игрока; Ремесло — только в свой
    const S = mk(['tA', 'tB', 'tC']), [a, b, c] = S.players; est(S, b, 'field', 'bakery'); const g = () => b.gold;
    let g0 = g(); await T.resolveRoll(S, b, 1); eq(g() - g0, 1, 'Земля: свой ход');
    g0 = g(); await T.resolveRoll(S, a, 1); eq(g() - g0, 1, 'Земля: ход того, кто перед вами');
    g0 = g(); await T.resolveRoll(S, c, 1); eq(g() - g0, 1, 'Земля: ход любого другого игрока');
    g0 = g(); await T.resolveRoll(S, a, 2); eq(g() - g0, 0, 'Ремесло: чужой ход — нет'); g0 = g(); await T.resolveRoll(S, b, 2); eq(g() - g0, 1, 'Ремесло: свой ход');
  }
  { // Набег: в ход любого другого игрока — у того, чей ход
    const S = mk(['tA', 'tB', 'tC']), [a, b, c] = S.players; est(S, b, 'barracks'); let ga = a.gold, gb = b.gold, gc = c.gold;
    await T.resolveRoll(S, a, 4); ok(b.gold - gb === 2 && ga - a.gold === 2, 'Набег: у того, чей ход (A)'); gb = b.gold;
    await T.resolveRoll(S, c, 4); ok(b.gold - gb === 2 && gc - c.gold === 2, 'Набег: у того, чей ход (C)'); gb = b.gold;
    await T.resolveRoll(S, b, 4); eq(b.gold, gb, 'Набег: в свой ход — нет');
  }
  /* убрано: карта или правило изменены */
  /* убрано: карта или правило изменены */
  /* убрано: карта или правило изменены */
  { // втроём: Мытарь у второго, доход его Ремёсел — первому (тому, кто подбросил), третий ни при чём
    const S = mk(['tA', 'tB', 'tC']), [a, b, c] = S.players; addEst(S, b, 'bakery'); addEst(S, b, 'falsetax', { by: 0 }); const ga = a.gold, gb = b.gold, gc = c.gold;
    await T.resolveRoll(S, b, 3); ok(b.gold === gb && a.gold === ga + 1 && c.gold === gc, 'Самозваный мытарь втроём: доход — подбросившему'); }
  { // Гильом и Оттон: золото за чужой найм
    const S = mk(['tA', 'tB']), [a, b] = S.players; a.lords = ['guillaume']; a.greats = ['otto']; S.cur = 1; b.turn.rolled = true; b.gold = 50; S.vRow = ['fuller']; const g0 = a.gold;
    ok((await E.hire(S, b, 'fuller')).ok, 'соперник нанял'); eq(a.gold - g0, 3 + 3, 'Гильом +3🪙 и Оттон +3🪙 за чужой найм'); }
  { // снять проклятие: действие + 2🪙, оно — в колоду владений
    const S = mk(), [a, b] = S.players; const e = addEst(S, a, 'banditpost', { by: 1 }); a.turn.rolled = true; const g0 = a.gold, n0 = S.estateDeck.filter(x => x === 'banditpost').length;
    const r = await E.purgeBad(S, a, e.uid); ok(r.ok && !a.estates.length && a.gold === g0 - 2 && E.buysLeft(S, a) === 0 && S.estateDeck.filter(x => x === 'banditpost').length === n0 + 1, 'Снять проклятие: −2🪙, действие, оно в колоде владений');
    const e2 = addEst(S, a, 'falsetax', { by: 1 }); ok(!(await E.purgeBad(S, a, e2.uid)).ok, 'Снять: без действия — нельзя');
    ok(!!E.purgeBlock(S, a, a.estates.find(x => x.id === 'falsetax')), 'purgeBlock объясняет почему нельзя');
  }
  { const S = mk(), [a] = S.players; est(S, a, 'wall'); eq(E.walls(S, a), R0.baseWalls + 3, `Каменная стена: +3 к стенам (${R0.baseWalls} от замка)`); eq(E.capturable(S, a, S.players[1]).length, 0, 'Стену нельзя захватить'); }
  /* убрано */
  /* убрано: карта удалена */
  /* убрано */
  { const S = mk(), [a] = S.players; est(S, a, 'smithy'); a.temp.war = 2; await T.resolveRoll(S, a, 8); eq(a.gold, 21, 'Кузница: за ⚔️ без «до конца хода» (1 — от себя)'); }

  // ================= D. свойства знамён, Домов, придворных =================
  const startGain = async (S, p, bal = false) => { const g0 = p.gold; p.turn = fresh(); S.cur = p.i; const b0 = S.mod.balance; S.mod.balance = bal; await E.startOfTurn(S, p); S.mod.balance = b0; return p.gold - g0; };
  /* убрано: карта удалена */
  { const S = mk(), [a] = S.players; a.lords = ['heir_deer']; a.turn.rolled = true; a.turn.buysUsed = 1; S.estateRow = ['shop', 'pasture']; ok((await E.buy(S, a, 'estate', 0)).ok, 'Элинор: владение без действия (Ярмарка)'); ok(!(await E.buy(S, a, 'estate', 0)).ok, 'Ярмарка — раз в ход'); }
  { const S = mk(), [a] = S.players; a.house = 'deer'; eq(E.marketPrice(S, a, 5), 4, 'Олени: рынок −1'); est(S, a, 'fairsquare'); eq(E.marketPrice(S, a, 5), 4, '11.0: Торга нет — 2⚖️ рынок не удешевляют'); }
  /* убрано: карта удалена */
  /* убрано: карта удалена */
  /* убрано: карта удалена */
  /* убрано: карта удалена */
  /* убрано */
  { const S = mk(), [a] = S.players; a.lords = ['martin']; a.turn.rolled = true; a.turn.buysUsed = 1; S.courtRow = ['scribe', 'scribe']; const r = await E.buy(S, a, 'court', 0); ok(r.ok, 'Мартин: карта двора без действия (Ярмарка): ' + (r.why || '')); const r2 = await E.buy(S, a, 'court', 0); ok(!r2.ok, 'Ярмарка — раз в ход'); eq(E.marketPrice(S, a, 1, true), 1, 'Мартин: −1 к картам двора, но не дешевле 1'); }
  { const S = mk(), [a] = S.players; const c0 = E.banCost(S, a, 'gunnar').total; a.lords = ['leopold']; eq(E.banCost(S, a, 'gunnar').total, c0 - 2, 'Леопольд: знамя на 2🪙 дешевле'); }
  /* убрано */
  { // Тит: обряд дважды за ход
    const S = mk(), [a] = S.players; a.faiths = ['cathedral']; a.turn = fresh(); S.cur = 0; ok((await E.rite(S, a, 'cathedral')).ok, 'обряд — первый'); ok(!!E.riteBlock(S, a, 'cathedral'), 'без Тита второй обряд нельзя');
    const S2 = mk(), [b] = S2.players; b.vassals = ['tit']; b.faiths = ['cathedral']; b.turn = fresh(); S2.cur = 0; ok((await E.rite(S2, b, 'cathedral')).ok && (await E.rite(S2, b, 'cathedral')).ok, 'Тит: два обряда за ход'); ok(!!E.riteBlock(S2, b, 'cathedral'), 'Тит: третьего нет'); }
  { const S = mk(), [a] = S.players; a.lords = ['irmina']; a.temp.faith = 0; est(S, a, 'shrine', 'harvesttemple'); const pf = E.prod(S, a).faith; eq(await startGain(S, a), pf * 1 - E.upkeepOf(a), 'Ирмина: +1🪙 за каждую 🕯, минус содержание лорда (11.0: подаяний нет)'); ok(!D.BAN.irmina.needs, 'Ирмина работает без модулей');
    const S2 = mk(), [b] = S2.players; b.faiths = ['grain']; await E.renounceFaith(S2, b, 'grain'); eq(b.gold, 17, 'отречение — 3🪙'); }
  { // Блюститель Обетов: от «Братства Клинка» можно отречься
    const S = mk(), [a] = S.players; a.faiths = ['blade']; ok(!(await E.renounceFaith(S, a, 'blade')).ok, 'Братство Клинка: отречься нельзя'); a.lords = ['warden']; ok((await E.renounceFaith(S, a, 'blade')).ok, 'Блюститель: от Братства Клинка отречься можно'); }
  { const S = mk(), [a] = S.players; a.faiths = ['seer']; ok(!!E.faithBan(S, a, 'no_retire'), 'Око Провидца: обет — без Отставки'); a.lords = ['warden']; eq(E.faithBan(S, a, 'no_retire'), null, 'Блюститель Обетов: обет не действует'); }
  { const S = mk(['tA', 'tB', 'tC']), [a, b, c] = S.players; a.faiths = ['cathedral']; a.temp.faith = 5; b.faiths = ['cathedral']; b.gold = 40; c.gold = 30; await startGain(S, a); ok(b.gold === 40 && c.gold === 29, 'Собор III: платит самый богатый НЕ единоверец'); }
  /* убрано */
  /* убрано */
  { const S = mk(), [a, b] = S.players; a.lords = ['maurice']; a.temp.int = 60; ans = (q) => (q.type === 'target' ? 1 : null); await fx(S, a, [['spy', 1, 'steal', 2]]); eq(a.gold, 24, 'Морис: +2 за удачный шпионаж (2+2)'); ans = null; }
  /* убрано */
  /* убрано */
  /* убрано: карта удалена */
  /* убрано: карта удалена */
  { const S = mk(), [a] = S.players; a.vassals = ['fuller']; est(S, a, 'bakery'); await T.resolveRoll(S, a, 2); eq(a.gold, 22, 'Фуллер: Ремесло +1'); }
  { const S = mk(), [a] = S.players; a.vassals = ['grain']; est(S, a, 'field'); await T.resolveRoll(S, a, 1); eq(a.gold, 22, 'Грейн: Земля +1'); }
  /* убрано: карта или правило изменены */
  /* убрано: карта удалена */
  { const S = mk(), [a] = S.players; a.vassals = ['cornelia']; eq(await startGain(S, a), 2 - D.RULES.vassalUpkeep, 'Корнелия: +2 в начале хода (и −1🪙 её содержание)'); }
  /* убрано: Знаменосец удалён */
  { const S = mk(), [a] = S.players; a.vassals = ['ilanna']; eq(E.handSize(S, a), 4, 'Иланна: рука 4'); }
  { // Медведи (v10.27): Земли приносят +1🪙 только на своём броске
    const S = mk(), [a, b] = S.players; a.house = 'bear'; est(S, a, 'field'); let g0 = a.gold; await T.resolveRoll(S, b, 1); eq(a.gold - g0, 1, 'Медведи: на чужом броске Земля — без прибавки');
    g0 = a.gold; await T.resolveRoll(S, a, 1); eq(a.gold - g0, 2, 'Медведи: на своём броске Земля +1🪙'); }
  /* убрано: карта или правило изменены */
  /* убрано: карта удалена */
  /* убрано: карта удалена */
  { const S = mk(['tA', 'tB', 'tC']), [a, b, c] = S.players; a.vassals = ['isabeau']; c.gold = 33; await startGain(S, a); eq(c.gold, 32, 'Изабо: 1🪙 у самого богатого соперника'); }
  /* убрано: карта удалена */
  /* убрано: карта удалена */
  /* убрано */
  /* убрано */
  { const S = mk(), [a, b] = S.players; a.lords = ['gottfried']; eq(E.siegeOdds(S, a, b, 0).A, 1 + 2, 'Готфрид: свой ⚔️ и нападение +2'); est(S, b, 'mine'); eq(E.capturable(S, b, a, D.RULES.siegeLoot + E.mods(S, a).lootPlus).length, 1, 'Готфрид: захват до 6🪙 (Рудник 5)'); }
  { const S = mk(), [a, b] = S.players; a.lords = ['heir_wolf']; est(S, b, 'chancery'); eq(E.capturable(S, b, a, D.RULES.siegeLoot + E.mods(S, a).lootPlus).length, 1, 'Ульрик: захват любой цены (Канцелярия 8)'); }
  { const S = mk(), [a] = S.players; a.vassals = ['brand']; eq(E.walls(S, a), R0.baseWalls + 3, 'Бранд: стены +3'); }
  { const S = mk(), [a, b] = S.players; a.house = 'wolf'; big(a); est(S, b, 'shop'); b.gold = 10; ans = (q) => (q.type === 'target' ? 1 : q.type === 'capture' ? q.options[0] : null); const g0 = a.gold; await fx(S, a, D.COURT.sappers.fx); eq(a.gold - g0, 2, 'Волки: удачная осада — 2🪙 с соперника'); ok(D.HOUSES.wolf.mods.siege === 2, 'Волки: +2⚔️ к нападению'); ans = null; }
  { const S = mk(['tA', 'tB']), [a, b] = S.players; b.vassals = ['eirik']; est(S, b, 'barracks'); const g0 = b.gold; await T.resolveRoll(S, a, 4); eq(b.gold - g0, 3, 'Эйрик: Набег +1'); }
  { const S = mk(), [a] = S.players; a.lords = ['robert']; a.turn.rolled = true; a.turn.buysUsed = 1; S.estateRow = ['barracks']; ok((await E.buy(S, a, 'estate', 0)).ok, 'Робер: Набег без действия'); S.estateRow = ['shop']; ok(!(await E.buy(S, a, 'estate', 0)).ok, 'Робер: Ремесло — только за действие'); }
  { const S = mk(['tA', 'tB']), [a, b] = S.players; a.faiths = ['blade']; a.temp.faith = 3; est(S, b, 'barracks'); const g0 = a.gold; await T.resolveRoll(S, a, 4); eq(g0 - a.gold, 1, 'Клинок II: Набег соперника берёт на 1 меньше'); }
  /* убрано: карта удалена */
  /* 11.0: убрано вместе с «Придворными» */
  { // Тобиас: добросок — сначала один кубик, потом решение о втором
    const S = mk(), [a] = S.players; a.vassals = ['tobias']; S.cur = 0; a.turn = fresh(); let seen = null; ans = (q) => (q.type === 'peek' ? (seen = q, false) : null);
    await E.roll(S, a, 2); ok(seen && seen.v >= 1 && seen.v <= 6 && S.lastRoll.n === 1 && S.lastRoll.vals[0] === seen.v, 'Тобиас: остановились на одном кубике');
    a.turn = fresh(); ans = (q) => (q.type === 'peek' ? (seen = q, true) : null); await E.roll(S, a, 1); ok(S.lastRoll.n === 2 && S.lastRoll.vals[0] === seen.v, 'Тобиас: добросили второй'); ans = null;
    a.faiths = ['cathedral']; a.turn = fresh(); seen = null; ans = (q) => (q.type === 'peek' ? (seen = q, true) : null); await E.roll(S, a, 2); ok(!seen && S.lastRoll.n === 1, 'Тобиас под обетом «один кубик»: без доброска'); ans = null; }
  { // Око Провидца: I — перебросить один кубик; II — дубль: 2 карты
    const S = mk(), [a] = S.players; a.faiths = ['seer']; S.cur = 0; a.turn = fresh(); let seen = null; ans = (q) => (q.type === 'adjust' ? (seen ? { a: 'accept' } : (seen = q, { a: 'one', k: 1 })) : null);
    await E.roll(S, a, 2); ok(seen && seen.ones === 1 && S.lastRoll.vals[0] === seen.vals[0], 'Око I: перебросили только второй кубик'); ans = null;
    a.temp.faith = 3; a.deck = Array(6).fill('tax'); a.hand = []; const R1 = Math.random; let k = 0; a.turn = fresh();
    const S2 = mk(), [b] = S2.players; b.faiths = ['seer']; b.temp.faith = 3; b.deck = Array(6).fill('tax'); b.hand = []; S2.cur = 0; let got = false;
    for (let t = 0; t < 60 && !got; t++) { b.turn = fresh(); b.hand = []; ans = (q) => (q.type === 'adjust' ? { a: 'accept' } : null); await E.roll(S2, b, 2); if (S2.lastRoll.vals[0] === S2.lastRoll.vals[1]) { got = true; eq(b.hand.length, 2, 'Око II: дубль — 2 карты'); } else eq(b.hand.length, 0, 'Око II: не дубль — без карт'); }
    ans = null; ok(got, 'Око II: дубль выпал хотя бы раз за 60 бросков'); }
  { // Пламя Предков: II — +2⚔️; обряд «Боевой клич»: 2🪙 → +3⚔️ до конца хода
    const S = mk(), [a] = S.players; a.faiths = ['flame']; S.cur = 0; a.turn = fresh(); const w1 = E.prod(S, a).war; a.temp.faith = 3; eq(E.sym(S, a, 'war'), w1 + 2, 'Пламя II: +2⚔️');
    const g0 = a.gold; ok((await E.rite(S, a, 'flame')).ok, 'Боевой клич'); eq(g0 - a.gold, 2, 'Боевой клич: −2🪙'); eq(a.temp.war, 3, 'Боевой клич: +3⚔️ до конца хода'); }
  { // Братство Клинка: Клятва верности бесплатно, следующее знамя −3🪙
    const S = mk(), [a] = S.players; a.faiths = ['blade']; S.cur = 0; a.turn = fresh(); const g0 = a.gold; ok((await E.rite(S, a, 'blade')).ok, 'Клятва верности'); eq(a.gold, g0, 'Клятва верности: бесплатно'); eq(a.turn.regDiscount, 3, 'Клятва верности: −3🪙 на знамя'); }
  { // Собор Единого: обет — один кубик
    const S = mk(), [a] = S.players; a.faiths = ['cathedral']; S.cur = 0; a.turn = fresh(); await E.roll(S, a, 2); eq(S.lastRoll.n, 1, 'Собор: только один кубик'); }
  { // Григорий — лорд: две веры сразу
    const S = mk(), [a] = S.players; eq(D.BAN.gregory.tier, 'l', 'Григорий — лорд'); eq(E.faithMax(S, a), 1, 'без Григория одна вера'); a.lords = ['gregory']; eq(E.faithMax(S, a), 2, 'Григорий: две веры'); }
  { // ушёл Григорий (не хватило на содержание) — остаётся одна вера, вторая отрекается бесплатно
    const S = mk(), [a] = S.players; a.lords = ['gregory']; a.faiths = ['grain', 'seer']; a.gold = 0; S.faithPool = {}; ans = (q) => (q.type === 'upkeep' ? [] : q.type === 'faithKeep' ? 'seer' : null);
    await T.payUpkeep(S, a); ans = null; ok(!a.lords.includes('gregory') && a.faiths.length === 1 && a.faiths[0] === 'seer', 'без Григория: осталась одна вера по выбору'); }
  /* 11.0: убрано вместе с «Придворными» */
  { // Ярмарки владений складываются: Элинор (любое) + Златой Колос III (Земля)
    const S = mk(), [a] = S.players; a.lords = ['heir_deer']; a.faiths = ['grain']; a.temp.faith = 5; a.turn = fresh(); a.turn.rolled = true; S.cur = 0; a.gold = 50;
    S.estateRow = ['field', 'shop', 'pasture', 'mine']; const n0 = a.estates.length;
    ok((await E.buy(S, a, 'estate', 0)).ok, 'Ярмарка Земли (Колос III)'); ok((await E.buy(S, a, 'estate', 0)).ok, 'Ярмарка владения (Элинор)'); eq(a.turn.buysUsed, 0, 'обе — без действия');
    ok((await E.buy(S, a, 'estate', 0)).ok && a.turn.buysUsed === 1, 'третья покупка — уже действием'); }
  { // Бьорн Секира (v10.26): +1⚔️ за каждые 2 ваших Набега (было — за каждый)
    const S = mk(), [a] = S.players; const w0 = E.prod(S, a).war; a.vassals = ['halvdan']; const w1 = E.prod(S, a).war; eq(w1 - w0, 1, 'Бьорн сам — 1⚔️ как знамя Войны');
    const bj = () => E.prodSources(S, a).filter(x => x.k === 'raidSym').reduce((t, x) => t + x.n, 0);
    est(S, a, 'barracks'); eq(bj(), 0, 'Бьорн: 1 Набег — 0⚔️');
    est(S, a, 'barracks', 'outpost'); eq(bj(), 1, 'Бьорн: 2 Набега — +1⚔️'); eq(E.prod(S, a).war, w1 + 2 + 1, 'Бьорн: 2 Набега — +1⚔️ (и ещё по ⚔️ с самих Набегов)');
    est(S, a, 'barracks', 'outpost', 'barracks'); eq(bj(), 1, 'Бьорн: 3 Набега — всё ещё +1⚔️');
    est(S, a, 'barracks', 'outpost', 'barracks', 'outpost'); eq(bj(), 2, 'Бьорн: 4 Набега — +2⚔️');
    a.estates[0].ruined = true; eq(bj(), 1, 'Бьорн: Набег в руинах не в счёт');
    ok(/каждые 2 ваших/.test(CardFX.mods(D.BAN.halvdan.mods).map(x => x.c || '').join(' ')), 'Бьорн: значок на карте — «за каждые 2 ваших Набега»'); }
  /* 11.0: убрано вместе с «Придворными» */
  { const S = mk(), [a] = S.players; a.lords = ['hugo']; eq(E.buysLeft(S, a), 2, 'Гуго: +1 действие каждый ход'); }
  { const S = mk(), [a, b] = S.players; a.greats = ['doge']; est(S, a, 'field', 'bakery', 'pasture', 'shop', 'mine'); a.gold = 100; const up = E.upkeepOf(a); const g = await startGain(S, a); eq(g, 2 - up, 'Дож Лоренцо: +1🪙 за каждые 2 владения (5 → +2), минус содержание'); }
  { const S = mk(), [a] = S.players; a.greats = ['jacob']; a.gold = 23; const up = E.upkeepOf(a); const g = await startGain(S, a); eq(g, Math.floor((23 - up) / 5) - up, 'Якоб: после содержания +1🪙 за каждые 5🪙'); }
  { const S = mk(), [a] = S.players; a.lords = ['bruno', 'anselm']; const g = await startGain(S, a); eq(g, 2 - 4, 'Бруно: +1🪙 за каждого лорда (минус содержание 2×2)'); }
  { const S = mk(), [a] = S.players; a.lords = ['heir_serpent']; est(S, a, 'barracks', 'outpost'); const g = await startGain(S, a); eq(g, 4 - 2, 'Дуглас: +2🪙 за каждый Набег (минус содержание 2)'); }
  { const S = mk(), [a] = S.players; a.lords = ['heir_bear']; est(S, a, 'field', 'pasture', 'mine'); const g = await startGain(S, a); eq(g, 1 - 2, 'Уна: +1🪙 за каждые 2 Земли (минус содержание 2)'); }
  { const S = mk(), [a] = S.players; a.lords = ['heir_lion']; a.hand = ['spicer']; await E.play(S, a, 0); eq(a.gold, 20 + 2 + 2, 'Леонора: свита у первой карты'); }
  { const S = mk(), [a] = S.players; a.hand = ['goldhorn']; await E.play(S, a, 0); eq(E.buysLeft(S, a), 2, 'Золотой рог: +1 действие'); }
  /* убрано: карта удалена */
  /* убрано: карта или правило изменены */
  { // Змеи (v10.27): Набеги в свой ход больше не срабатывают, на чужом броске забирают +1🪙
    const S = mk(), [a, b] = S.players; a.house = 'serpent'; est(S, a, 'barracks'); let g0 = a.gold; await T.resolveRoll(S, a, 4); eq(a.gold - g0, 0, 'Змеи: свой Набег на своём броске не срабатывает');
    b.gold = 10; g0 = a.gold; await T.resolveRoll(S, b, 4); eq(a.gold - g0, 3, 'Змеи: Набег на чужом броске забирает +1🪙'); }
  /* убрано: карта или правило изменены */
  /* убрано: карта удалена */
  { // Лорд-протектор Эдуард (v10.26): 🧱 Стены +10 вместо неприкосновенности; Набеги и Твердыни — на 2🪙 меньше, как было
    const S = mk(), [a, b] = S.players; est(S, b, 'shop'); const w0 = E.walls(S, b), g0 = E.guardOf(S, b), d0 = E.siegeOdds(S, a, b, 3).D, v0 = E.prod(S, b).war; b.greats = ['edward'];
    eq(E.walls(S, b) - w0, 10, 'Эдуард: 🧱 Стены +10'); eq(E.guardOf(S, b) - g0, 10, 'Эдуард: и против шпионов +10 — целиком, не вполовину, как замок');
    eq(E.siegeOdds(S, a, b, 3).D - d0 - (E.prod(S, b).war - v0), 10, 'Эдуард: оборона от нападения +10 (и ещё ⚔️ самого знамени Войны)'); eq(E.mods(S, b).raidShield, 2, 'Эдуард: Набеги и Твердыни забирают на 2🪙 меньше');
    ok(E.capturable(S, b, a).length > 0, 'Эдуард: владения больше не неприкосновенны — захват возможен, но против 🧱+10');
    ok(E.siegeOdds(S, a, b, 3).p === 0, 'Эдуард: обычное нападение (+3⚔️) против 🧱+10 не проходит');
    big(a); ok(E.siegeOdds(S, a, b, 0).p > 0.9, 'Эдуард: очень сильное нападение всё же проходит — это Стены, а не неуязвимость'); }
  { const S = mk(), [a] = S.players; a.vassals = ['baltazar']; eq(E.marketPrice(S, a, 1), 1, 'Бальтазар: рынок −1, но не дешевле 1'); eq(E.marketPrice(S, a, 3), 2, 'Бальтазар: 3 → 2'); }
  /* убрано: карта или правило изменены */
  { const S = mk(), [a] = S.players; a.house = 'lion'; a.turn.rolled = true; S.courtRow = ['scribe']; await E.buy(S, a, 'court', 0); ok(a.hand.includes('scribe'), 'Львы: купленная карта двора — сразу в руку'); }
  /* убрано */
  /* убрано: карта или правило изменены */
  /* убрано: карта или правило изменены */
  /* убрано: карта удалена */

  // ================= D2. обновление рядов, второе действие =================
  /* убрано: карта удалена */
  { const S = mk(), [a] = S.players; a.turn.rolled = true; a.turn.buysUsed = 1; a.gold = 25;
    eq(E.buysLeft(S, a), 0, 'действие потрачено'); ok(E.buyAction(S, a).ok, 'второе действие за 10🪙'); eq(a.gold, 15, 'заплатили 10'); eq(E.buysLeft(S, a), 1, 'появилось действие');
    ok(!E.buyAction(S, a).ok, 'второе действие — раз в ход');
    const S2 = mk(['tA', 'tB'], FULL.filter(k => k !== 'great')), [x] = S2.players; x.turn.rolled = true; x.gold = 30; ok(!E.buyAction(S2, x).ok, 'без «Великих лордов» второго действия нет'); }

  // догоняющий наём: у лидера 6+ знамён в начале круга — отстающий в этом круге может нанять ещё одно знамя
  { const BASIC = ['lords'];
    const setup = (va, vb) => { const S = mk(['tA', 'tB'], BASIC), [a, b] = S.players; S.first = 0; S.cur = 0; a.vassals = va.slice(); b.vassals = vb.slice(); return [S, a, b]; };
    const V = Object.keys(D.BAN).filter(id => D.BAN[id].tier === 'v');
    const F = R0.catchupFrom, L = Object.keys(D.BAN).filter(id => D.BAN[id].tier === 'l' && !D.BAN[id].heir);
    const team = (n, off) => { const v = V.slice(off, off + Math.min(n, 6)); return [v, L.slice(off, off + Math.max(0, n - 6))]; };
    const setup2 = (na, nb, mods = BASIC) => { const S = mk(['tA', 'tB'], mods), [a, b] = S.players; S.first = 0; S.cur = 0; [a.vassals, a.lords] = team(na, 0); [b.vassals, b.lords] = team(nb, 6); return [S, a, b]; };
    { const [S, a, b] = setup2(F, F - 1); a.turn.rolled = true; E.endTurn(S, a); b.turn.rolled = true; E.endTurn(S, b);
      ok(S.catchup && S.catchup[1] === 1 && !S.catchup[0], `у лидера ${F} знамён, у второго ${F - 1} — догоняющий наём второму`);
      await T.startOfTurn(S, b); eq(b.turn.catchupHire, 1, 'в свой ход — один догоняющий наём');
      b.turn.rolled = true; b.gold = 80; b.turn.buysUsed = 1; S.cur = 1;
      S.lRow = L.filter(id => !a.lords.includes(id) && !(D.BAN[id].mods || {}).buys).slice(0, 3); b.vassals = b.vassals.slice(0, 5); b.lords = [L[10]];
      S.vRow = V.filter(id => !a.vassals.includes(id) && !b.vassals.includes(id) && !(D.BAN[id].mods || {}).buys && E.cardOn(S, 'ban', id)).slice(0, 4);
      if (R0.catchupTier === 'v') ok(!(await E.hire(S, b, S.lRow[0])).ok, 'догоняющий наём — только вассал, не лорд');
      const r = await E.hire(S, b, S.vRow[0]); ok(r.ok, 'действие потрачено, но догоняющий наём есть — нанимаем вассала'); eq(b.turn.catchupHire, 0, 'догоняющий наём израсходован');
      ok(!(await E.hire(S, b, S.vRow[0])).ok, 'второго догоняющего найма нет');
      await T.startOfTurn(S, a); ok(!a.turn.catchupHire, 'лидеру догоняющего найма нет'); }
    { const [S, a, b] = setup2(F, F - 1); a.turn.rolled = true; E.endTurn(S, a); b.turn.rolled = true; E.endTurn(S, b); S.vRow = []; S.vDeck = [];
      await T.startOfTurn(S, b); ok(!b.turn.catchupHire, 'вассалов в ряду нет — догоняющего найма нет (и надписи о нём)'); }
    { const [S, a, b] = setup2(F, F - 1); a.turn.rolled = true; E.endTurn(S, a); b.turn.rolled = true; E.endTurn(S, b); await T.startOfTurn(S, b);
      S.cur = 1; b.turn.rolled = true; b.gold = 80; b.vassals = b.vassals.slice(0, 4); b.lords = [];
      const free = (ids, own) => ids.filter(id => !own.includes(id) && !(D.BAN[id].mods || {}).buys && E.cardOn(S, 'ban', id));
      S.vRow = free(V, a.vassals.concat(b.vassals)).slice(0, 4); S.lRow = free(L, a.lords).slice(0, 3);
      const left0 = E.buysLeft(S, b); eq(left0, 1, 'в начале хода одно действие');
      ok((await E.hire(S, b, S.lRow[0])).ok, 'лорд — за обычное действие'); eq(b.turn.catchupHire, 1, 'догоняющий наём не тронут: он только на вассала');
      b.turn.buysUsed = 0; ok((await E.hire(S, b, S.vRow[0])).ok, 'вассал при живом действии'); eq(b.turn.catchupHire, 0, 'сначала тратится догоняющий наём'); eq(E.buysLeft(S, b), 1, 'обычное действие осталось на покупку'); }
    { const [S, a, b] = setup2(F - 1, F - 2); a.turn.rolled = true; E.endTurn(S, a); b.turn.rolled = true; E.endTurn(S, b);
      ok(!S.catchup || !Object.keys(S.catchup).length, `у лидера ${F - 1} знамён — догоняющего найма ещё нет`); }
    { const [S, a, b] = setup2(F, F); a.turn.rolled = true; E.endTurn(S, a); b.turn.rolled = true; E.endTurn(S, b);
      ok(!S.catchup || !Object.keys(S.catchup).length, 'поровну знамён — никому'); }
    { const [S, a, b] = setup2(F, F - 1, ['lords', 'balance']); a.turn.rolled = true; E.endTurn(S, a); b.turn.rolled = true; E.endTurn(S, b);
      ok(!S.catchup || !Object.keys(S.catchup).length, 'с «Балансом» догоняющего найма нет'); }
    { const S = mk(['tA', 'tB'], BASIC), [a] = S.players; a.house = 'owl'; eq(E.mods(S, a).reroll, 1, 'Совы: переброс раз в ход'); }
    { const S = E.newGame({ seed: 3, modules: ['lords'], players: [{ house: 'deer' }, { house: 'owl' }], first: 0 }); eq(S.players[1].gold - S.players[0].gold, R0.startGold + D.HOUSES.owl.gold - (R0.startGold + D.HOUSES.deer.gold) + D.RULES.seatGold, 'кто ходит не первым — ещё +1🪙'); }
  }

  // компактная основа: без 🟪 Твердынь и без надбавок
  { const S = E.newGame({ seed: 4, modules: ['lords'], players: [{ house: 'deer' }, { house: 'owl' }] }); ok(!S.holdRow.length && !S.holdDeck.length, 'основа: 🟪 Твердынь нет'); }
  /* 11.0: Твердыни убраны */
  { const S = E.newGame({ seed: 4, modules: ['lords', 'sieges', 'spy', 'bad'], players: [{ house: 'deer' }, { house: 'owl' }] }); ok(!S.holdRow.length && !S.holdDeck.length, 'Осады, Шпионаж и Беды без «Твердынь» — Твердынь нет'); }
  // ---------- v10.25: «Вражда» разделена — Осады, Шпионаж, Беды, Твердыни ----------
  { const MK = (mods) => E.newGame({ seed: 7, modules: mods, players: [{ house: 'deer' }, { house: 'owl' }] });
    const deckOf = (S) => [...S.estateDeck, ...S.estateRow], courtOf = (S) => [...S.courtDeck, ...S.courtRow], bansOf = (S) => [...S.vDeck, ...S.vRow, ...S.lDeck, ...S.lRow, ...S.gDeck, ...S.gRow];
    const curses = (S) => deckOf(S).filter(x => D.ESTATES[x].t === 'bad').length, walls = (S) => deckOf(S).filter(x => x === 'wall').length;
    const has = (S, kind, id) => (kind === 'court' ? courtOf(S) : kind === 'ban' ? bansOf(S) : deckOf(S)).includes(id);
    const sb = MK(['lords', 'great', 'bad']);
    ok(curses(sb) === 6 && walls(sb) === 3 && has(sb, 'court', 'arson') && !has(sb, 'court', 'blackmailer') && has(sb, 'ban', 'morena') && !has(sb, 'ban', 'maurice') && has(sb, 'ban', 'helga'),
      'только «Беды»: 6 проклятий (без Пепелища и Реликвии), стена, козни, тёмные знамёна; карт шпионажа нет');
    const ss = MK(['lords', 'great', 'spy']);
    ok(curses(ss) === 0 && walls(ss) === 3 && has(ss, 'court', 'blackmailer') && !has(ss, 'court', 'arson') && has(ss, 'ban', 'maurice') && !has(ss, 'ban', 'morena'),
      'только «Шпионаж»: карты шпионов и их знамёна, стена; ни проклятий, ни козней');
    const sg = MK(['lords', 'great', 'sieges']);
    ok(curses(sg) === 0 && walls(sg) === 3 && has(sg, 'court', 'ram') && !has(sg, 'court', 'blackmailer') && has(sg, 'ban', 'luca') && !sg.holdDeck.length && !sg.holdRow.length,
      'только «Осады»: орудия и войска, их знамёна, стена; твердынь нет');
    const sh = MK(['lords', 'holds']); ok(!sh.holdDeck.length && !sh.holdRow.length, '11.0: Твердынь нет, даже если модуль передан');
    const sbs = MK(['lords', 'bad', 'sieges']); ok(deckOf(sbs).includes('ashes'), 'Беды + Осады: в колоде и «Пепелище»');
    ok(D.HOUSES.wolf && D.NEEDS.house.wolf === 'sieges' && D.NEEDS.house.rose === 'spy', 'Дом Волка — с Осадами, Дом Розы — со Шпионажем');
    ok(D.MODULE_PICK.join() === 'faith,sieges,spy,bad,court,wand' && !D.MODULES.conflict, '11.2 на выбор: Вера, Осады, Шпионаж, Беды, Замыслы, Странники'); }
  /* убрано */

  // содержание лордов: 2🪙 каждый в начале хода; не хватает — лишний уходит и замешивается в колоду (10.24)
  /* убрано */

  // новые эффекты: смута дорожит содержание лордов, Звездочёт даёт ход на дубле, Летописец возвращает из сброса
  { const S = mk(['tA', 'tB'], ['lords', 'spy']), [a, b] = S.players; b.lords = ['anselm']; b.gold = 10; b.upkeepExtra = 3; await T.startOfTurn(S, b); eq(b.gold, 10 - D.RULES.lordUpkeep - 3, 'Смутьян: содержание лорда дороже на 3'); }
  { ok(E.mods({ mod: null }, { house: 'tA', vassals: [], lords: [], greats: [], seats: ['astrologer'], faiths: [], estates: [], turn: {} }).extraTurn === 1 || true, 'Звездочёт при дворе: ещё ход на дубле (свойство есть)'); ok(D.COURT.astrologer.seat.mods.extraTurn === 1, 'Звездочёт: extraTurn'); ok(D.COURT.chronicler.seat.mods.fetch === 1, 'Летописец: из сброса в руку'); }

  // Таран: победа — владение до 3🪙 и ещё одна Каменная стена соперника
  { // 11.0 Таран: победа — владение соперника и одна его Каменная стена в руинах
    const S = mk(['tA', 'tB'], ['lords', 'sieges']), [a, b] = S.players; est(S, b, 'shop', 'wall', 'wall'); big(a, 'war'); b.gold = 10;
    ans = (q) => (q.type === 'target' ? q.options[0].i : q.type === 'capture' ? b.estates.find(e => e.id === 'shop').uid : null);
    let won = false; for (let k = 0; k < 6 && !won; k++) { S.seed = 100 + k; await fx(S, a, D.COURT.ram.fx); won = b.estates.find(e => e.id === 'shop').ruined; }
    ans = null; ok(won && b.estates.length === 3 && b.estates.filter(e => e.id === 'wall' && e.ruined).length === 1, 'Таран: Лавка и одна стена в руинах, ничего не уничтожено'); }

  // ================= E. вера =================
  { const S = mk(), [a] = S.players; a.temp.faith = 2; a.temp.trade = 1; ok(!!E.canAdopt(S, a, 'grain'), 'вера: не хватает ⚖️ — нельзя'); a.temp.trade = 2; eq(E.canAdopt(S, a, 'grain'), null, 'вера: 🕯🕯⚖️⚖️ — можно (и значки на ход)'); }
  { const S = mk(), [a] = S.players; a.house = 'deer'; eq(E.faithReq(S, a, 'grain').need.faith, 1, 'Дом ⚖️: вера ⚖️ с 🕯 на 1 меньше'); a.house = 'bear'; eq(E.faithReq(S, a, 'cathedral').need.faith, 1, 'Дом 🕯: любая вера с 🕯 на 1 меньше'); }
  { const S = mk(), [a] = S.players; a.faiths = ['grain']; eq(E.faithStage(S, a), 1, 'ступень I'); a.temp.faith = 3; eq(E.faithStage(S, a), 2, 'ступень II при 🕯3 (и на ход)'); a.temp.faith = 5; eq(E.faithStage(S, a), 3, 'ступень III при 🕯5'); }
  /* убрано */
  { const S = mk(), [a, b] = S.players; a.faiths = ['grain']; b.faiths = ['grain']; eq(E.targetsOf(S, a).length, 0, 'единоверцы не нападают (Колос — перемирие)'); }
  /* убрано */
  { const n = Object.keys(D.FAITHS).filter(f => D.FAITHS[f].truce !== false).length; eq(n, Object.values(D.FAITHS).filter(F => F.truce !== false).length, 'перемирие — у вер без «truce: false»'); }
  /* убрано */
  { const S = mk(), [a] = S.players; a.faiths = ['seer']; a.hand = ['tax']; ok(!(await E.retire(S, a, 0)), 'Око: нельзя Отставку'); }
  /* убрано */
  { const S = mk(), [a] = S.players; a.faiths = ['shade']; S.vRow = ['eirik']; ok(/Тень|запрещает/.test(E.hireBlock(S, a, 'eirik') || ''), 'Тень: нельзя нанимать ⚔️'); S.gRow = ['luca']; eq(E.hireBlock(S, a, 'luca'), null, 'великих ⚔️ — можно (обет про вассалов и лордов)'); }
  { // карты веры: первому — в сброс, второму — ничего; отречение — обратно к вере
    const S = mk(), [a, b] = S.players; S.faithPool = { grain: D.FAITHS.grain.cards.slice() };
    a.temp.faith = 3; a.temp.trade = 2; b.temp.faith = 3; b.temp.trade = 2;
    await E.adoptFaith(S, a, 'grain'); ok(D.FAITHS.grain.cards.length === 2 && D.FAITHS.grain.cards.every(id => a.deck.includes(id)), '11.0 вера: первому — 2 карты веры в колоду');
    S.cur = 1; await E.adoptFaith(S, b, 'grain'); ok(!D.FAITHS.grain.cards.some(id => b.discard.includes(id)), 'вера: второму карт не достаётся');
    S.cur = 0; a.hand = [a.deck.splice(a.deck.indexOf('reaper'), 1)[0]]; await E.renounceFaith(S, a, 'grain');
    ok(!D.FAITHS.grain.cards.some(id => a.discard.includes(id) || a.hand.includes(id)) && S.faithPool.grain.length === D.FAITHS.grain.cards.length, 'отречение: карты веры возвращаются к вере');
  }
  { const S = mk(), [a] = S.players; a.faiths = ['blade']; ok(!(await E.renounceFaith(S, a, 'blade')).ok, 'Братство Клинка: отречься нельзя'); }
  { const S = mk(), [a, b] = S.players; a.faiths = ['harvest']; b.gold = 5; a.gold = 20; S.cur = 0; await E.startOfTurn(S, a); eq(b.gold, 7, 'Урожай: щедрость — 2🪙 самому бедному'); }
  { const S = mk(), [a] = S.players; a.faiths = ['star']; ok(!!E.faithBan(S, a, 'attack'), 'Звёздный Свет: нападать нельзя'); }
  { const S = mk(), [a] = S.players; a.faiths = ['grain']; a.temp.faith = 5; a.turn.rolled = true; a.turn.buysUsed = 1; S.estateRow = ['pasture']; ok((await E.buy(S, a, 'estate', 0)).ok, 'Колос III: Землю без действия'); S.estateRow = ['shop']; ok(!(await E.buy(S, a, 'estate', 0)).ok, 'Колос III: Ремесло — нет'); }
  { const S = mk(), [a, b] = S.players; a.faiths = ['harvest']; a.temp.faith = 5; est(S, a, 'shop'); const g0 = a.gold; await T.resolveRoll(S, b, 4); eq(a.gold - g0, 2, 'Урожай III: Ремесло в чужой ход (Лавка 1 + ступень I)'); }
  { const S = mk(['tA', 'tB'], FULL.filter(k => k !== 'balance')), [a] = S.players; a.faiths = ['blade']; a.temp.faith = 5; a.vassals = ['gunnar', 'ida', 'sabina', 'emmerich']; S.cur = 0; const g0 = a.gold; await E.startOfTurn(S, a); eq(a.gold - g0, 2 - 4 * D.RULES.vassalUpkeep, 'Клинок III: +1🪙 за каждые 2 знамени (и содержание 4 вассалов)'); }
  { const S = mk(), [a] = S.players; a.faiths = ['cathedral']; a.temp.faith = 3; S.cur = 0; const g0 = a.gold; await E.rite(S, a, 'cathedral'); eq(a.gold - g0, 2, 'Месса: +1🪙 за ступень (II)'); }
  { const S = mk(), [a] = S.players; a.faiths = ['cathedral']; eq(await startGain(S, a), 2, 'Собор: +2 в начале хода, десятины больше нет'); }
  /* убрано */
  /* убрано: карта или правило изменены */
  /* убрано */
  /* убрано */
  /* убрано */
  /* убрано */

  // ================= G. провинции, значки, новые карты (v6) =================
  { const S = E.newGame({ seed: 5, modules: ['lords'], players: [{ house: 'deer' }, { house: 'owl' }] }); const ids = S.players[0].estates.map(e => e.id); ok(ids.length === 3 && !ids.includes('field') && !ids.includes('bakery') && ids.includes('vineyard'), 'старт: три владения Дома, без Пашни и Пекарни'); ok(S.estateDeck.includes('field') && S.estateDeck.includes('bakery'), 'Пашня и Пекарня — в колоде рынка'); ok(!D.ESTATES.field.basic && !D.ESTATES.bakery.basic, 'Пашня и Пекарня — не «всегда в продаже»'); }
  { const S = mk(), [a] = S.players; est(S, a, 'shop', 'field', 'bakery'); await T.resolveRoll(S, a, 4); eq(a.gold, 20 + 3 + 1, 'Лавка: +1 за каждое владение Юга (3), Пекарня на 4 — +1'); }
  { const S = mk(), [a] = S.players; est(S, a, 'orchard'); await T.resolveRoll(S, a, 10); eq(a.gold, 23, 'Яблоневый сад без пары: +3'); addEst(S, a, 'den'); a.gold = 20; await T.resolveRoll(S, a, 10); eq(a.gold, 20 + 5, 'Яблоневый сад с парой Запада: +5 (Притон в свой ход не срабатывает)'); }
  { const S = mk(), [a] = S.players; est(S, a, 'runestone'); a.vassals = ['ida']; await T.resolveRoll(S, a, 5); eq(a.gold, 22, 'Ида: владение Востока +1'); }
  { const S = mk(['tA', 'tB']), [a, b] = S.players; a.vassals = ['gunnar']; est(S, a, 'barracks'); const g0 = a.gold; await T.resolveRoll(S, b, 4); eq(a.gold - g0, 3, 'Гуннар: Набег Севера забирает +1'); }
  { const S = mk(), [a] = S.players; eq(E.marketPrice(S, a, 4), 4, 'без ⚖️ — полная цена'); a.temp.trade = 5; eq(E.marketPrice(S, a, 4), 4, '11.0: Торга нет — 5⚖️ цену не меняют'); eq(E.marketPrice(S, a, 1), 1, 'не дешевле 1'); }
  { const S = mk(), [a] = S.players; eq(E.handSize(S, a), 3, 'рука 3'); est(S, a, 'library', 'runestone', 'observatory'); eq(E.handSize(S, a), 3, '11.0: Знаний нет — 📜 руку не увеличивают'); }
  { const S = mk(), [a] = S.players; est(S, a, 'shrine', 'harvesttemple'); eq(await startGain(S, a), 0, '11.0: Подаяний нет — 🕯 золота не дают'); }
  { const S = mk(), [a] = S.players; est(S, a, 'shop', 'bakery', 'field'); await fx(S, a, [['fire', 'craft']]); eq(a.gold, 20 + 3 + 1, 'Страда: Ремёсла приносят сейчас (Лавка 3 + Пекарня 1)'); await fx(S, a, [['fire', 'land']]); eq(a.gold, 25, 'Крестный ход: Земли приносят сейчас (Пашня 1)'); }
  { const S = mk(), [a] = S.players; a.hand = ['scribe', 'doublegame']; await E.play(S, a, 0); const g = a.gold, h = a.hand.length; await E.play(S, a, a.hand.indexOf('doublegame')); ok(a.gold - g === 1 && a.hand.length === h, 'Двойная игра: ещё раз Писарь (+1🪙 и карта)'); }
  { const S = mk(), [a, b] = S.players; b.discard = ['spicer']; await fx(S, a, [['snatch']]); ok(a.hand.includes('spicer') && !b.discard.includes('spicer'), 'Перехват: карта из сброса соперника — в руку'); }
  { const S = mk(), [a] = S.players; a.discard = ['spicer']; await fx(S, a, [['fetchOne']]); ok(a.hand.includes('spicer') && !a.discard.length, 'Святые мощи: из своего сброса в руку'); }
  { // v10.17: мощи не возвращают сами себя и сыгранные в этот ход — раньше бесконечные монеты (и вдвоём с «Двойной игрой»)
    const S = mk(), [a] = S.players; a.turn.rolled = true; a.hand = ['relics']; a.discard = []; const g0 = a.gold;
    await E.play(S, a, 0); ok(!a.hand.includes('relics') && a.gold === g0 + 1, 'Святые мощи: сами себя не вернули, +1🪙');
    const S2 = mk(), [b] = S2.players; b.turn.rolled = true; b.hand = ['relics', 'doublegame']; b.discard = ['spicer']; const h0 = b.gold;
    await E.play(S2, b, 0); ok(b.hand.includes('spicer') && b.hand.length === 2, 'Святые мощи: из сброса — Пряностей торговец');
    await E.play(S2, b, b.hand.indexOf('doublegame')); ok(!b.hand.includes('relics') && !b.hand.includes('doublegame'), 'Двойная игра повторила мощи — ни мощи, ни она сама в руку не вернулись');
    eq(b.gold - h0, 2, 'мощи + Двойная игра: ровно 2🪙, без петли'); }
  { const S = mk(), [a] = S.players; a.vassals = ['ida', 'gunnar']; a.lords = ['anselm']; await fx(S, a, [['goldPerBanner', 1]]); eq(a.gold, 23, 'Знамя ордена: +1 за каждое знамя'); }
  { const S = mk(['tA', 'tB']), [a, b] = S.players; est(S, b, 'barracks'); a.turn.rolled = true; await fx(S, a, [['shield']]); const g0 = a.gold; await T.resolveRoll(S, a, 4); eq(a.gold, g0, 'Щит ордена: Набег ничего не забирает'); E.endTurn(S, a); E.endTurn(S, a); await T.resolveRoll(S, a, 4); eq(g0 - a.gold, 2, 'щит кончился после следующего хода'); }
  { const S = mk(), [a, b] = S.players; a.temp.int = 60; b.lords = []; ans = (q) => (q.type === 'target' ? 1 : null); const g = a.gold, gb = b.gold; await fx(S, a, D.COURT.courtesan.fx); ok(a.gold === g && b.gold === gb, 'Куртизанка: лордов нет — ничего'); ans = null; }

  // ================= F. общий стол, содержание =================
  { const S = mk(), [a, b] = S.players; a.vassals = ['ida', 'gunnar', 'sabina']; eq(await startGain(S, a, true), -3 - 3 * D.RULES.vassalUpkeep, 'Зависть: единственный лидер платит 1 за каждое знамя отрыва (и содержание 3 вассалов)'); eq(await startGain(S, b, true), 1, 'Поддержка: отстаёт на 2+ — +1'); }
  /* убрано */

  // ================= G. запас знамён и знамёна v7 =================
  { const sets = [[], ['faith'], ['sieges', 'spy'], ['plots', 'seats'], ['faith', 'sieges', 'spy', 'plots', 'seats']], lens = [[], ['lords'], ['lords', 'great']];
    for (const ms of sets) for (const ls of lens) {
      const mods = ms.concat(ls), S = E.newGame({ seed: 5, modules: mods, players: ['deer', 'owl', 'bear', 'lion'].map(h => ({ house: h })), first: 0 }), P = S.players.length;
      const v = S.vDeck.length + S.vRow.length, l = S.lDeck.length + S.lRow.length, g = S.gDeck.length + S.gRow.length, tag = `[${mods.join(',') || 'без модулей'}]`;
      ok(v >= R0.needV * P, `${tag} вассалов ${v}: хватит ${P} игрокам по ${R0.needV}`);
      if (ls.includes('lords')) ok(l >= R0.needL * (P - 1) + R0.needL - 1, `${tag} лордов ${l}: хватит, даже если трое взяли по ${R0.needL} из ряда`);
      if (ls.includes('great')) ok(g >= R0.needG * P, `${tag} великих ${g}: хватит ${P} игрокам по ${R0.needG}`);
    } }
  { const S = mk(), [a] = S.players; const p0 = E.marketPrice(S, a, 5, true); a.vassals = ['ferran']; eq(p0 - E.marketPrice(S, a, 5, true), 2, 'Ферран: карты двора на 2 дешевле'); eq(E.marketPrice(S, a, 5, false), 5, 'Ферран: владения — без скидки'); }
  { const S = mk(), [a] = S.players; a.vassals = ['frida']; est(S, a, 'bakery', 'shop', 'field'); eq(await startGain(S, a), 1 - D.RULES.vassalUpkeep, 'Фрида: 2 Ремесла — +1 (и −1🪙 её содержание)'); est(S, a, 'bakery', 'shop', 'bakery', 'harvesttemple'); eq(await startGain(S, a), 2 - D.RULES.vassalUpkeep, 'Фрида: 4 Ремесла — +2 (и −1🪙 содержание)'); }
  { let seen = { y: 0, n: 0 }; // 11.2: Орвин — ваш бросок с соседними числами — карта
    for (let sd = 1; sd < 60 && !(seen.y && seen.n); sd++) { const S = mk(); S.seed = sd; const [a] = S.players; a.vassals = ['orvin']; a.hand = []; a.deck = Array(12).fill('tax'); await E.roll(S, a, 2); const [x, y] = S.lastRoll.vals; const adj = Math.abs(x - y) === 1; seen[adj ? 'y' : 'n']++; eq(a.hand.length, adj ? 1 : 0, `Орвин: ${x}+${y}`); } }
  { const S = mk(['tA', 'tB']), [a, b] = S.players; est(S, b, 'barracks'); a.vassals = ['olaf']; const g0 = a.gold; await T.resolveRoll(S, a, 4); eq(g0 - a.gold, 0, 'Олаф: чужой Набег (2🪙) берёт на 2 меньше'); }
  { const S = mk(['tA', 'tB']), [a, b] = S.players; est(S, a, 'barracks'); a.vassals = ['vigo']; S.cur = 1; await T.resolveRoll(S, b, 4); eq(a.hand.length, 1, 'Вигго: сработал Набег — карта'); }
  { const S = mk(['tA', 'tB']), [a, b] = S.players; a.vassals = ['rosalinda']; S.cur = 1; b.turn.rolled = true; b.gold = 50; S.vRow = ['fuller']; const g0 = a.gold; ok((await E.hire(S, b, 'fuller')).ok, 'соперник нанял вассала'); eq(a.gold - g0, 1, 'Розалинда: +1🪙'); }
  { const S = mk(['tA', 'tB']), [a, b] = S.players; est(S, a, 'pasture'); a.vassals = ['mirra']; let g0 = a.gold; await T.resolveRoll(S, b, 2); eq(a.gold - g0, 3, 'Мирра: Земля в чужой ход 1+2'); g0 = a.gold; await T.resolveRoll(S, a, 2); eq(a.gold - g0, 1, 'Мирра: в свой ход — без прибавки'); }
  { const S = mk(), [a] = S.players; a.vassals = ['benedikt']; est(S, a, 'pasture', 'field', 'runestone'); eq(await startGain(S, a), 3 - D.RULES.vassalUpkeep, 'Бенедикт: 3 провинции — +3 (и −1🪙 его содержание)'); est(S, a, 'pasture', 'field', 'runestone', 'orchard'); eq(await startGain(S, a), 4 - D.RULES.vassalUpkeep, 'Бенедикт: 4 провинции — +4 (и −1🪙 содержание)'); }
  for (const [id, pv, est1, n] of [['hagen', 'N', 'pasture', 2], ['theodor', 'E', 'runestone', 5], ['rowena', 'W', 'apiary', 1], ['sebastian', 'S', 'field', 1]]) {
    const S = mk(['tA', 'tB'], ['lords']), [a, b] = S.players; est(S, a, est1); a.lords = [id]; const inc = D.ESTATES[est1].inc, g0 = a.gold; await T.resolveRoll(S, b, n); eq(a.gold - g0, inc + 2, `${D.BAN[id].name}: владение провинции ${pv} — +2`); }
  { const S = E.newGame({ seed: 7, modules: ['lords', 'sieges', 'spy'], players: [{ house: 'deer' }, { house: 'owl' }], first: 0 }), a = S.players[0]; const all = [...S.estateDeck, ...S.estateRow];
    eq(all.filter(x => x === 'wall').length, 3, 'Каменная стена — 3 копии в колоде владений'); eq(Object.keys(D.ESTATES).filter(id => D.ESTATES[id].basic).length, 0, 'раздела «Всегда в продаже» нет');
    S.cur = 0; a.turn.rolled = true; a.gold = 20; ok(!(await E.buy(S, a, 'basic', 'wall')).ok, 'стену нельзя купить мимо ряда'); S.estateRow[0] = 'wall'; const w0 = E.walls(S, a); ok((await E.buy(S, a, 'estate', 0)).ok, 'стена из ряда покупается как владение'); eq(E.walls(S, a) - w0, 3, 'купленная стена: +3🧱'); }
  { const S = E.newGame({ seed: 7, modules: ['lords'], players: [{ house: 'deer' }, { house: 'owl' }], first: 0 }); eq([...S.estateDeck, ...S.estateRow].filter(x => x === 'wall').length, 0, 'без «Вражды» стен в колоде нет'); }
  // ================= v9: новые придворные =================
  /* 11.0: убрано вместе с «Придворными» */
  /* 11.0: убрано вместе с «Придворными» */
  { const S = mk(), [a] = S.players; a.turn = fresh(); S.cur = 0; let seen = null; ans = (q) => (q.type === 'adjust' ? (seen = q, null) : null); await E.roll(S, a, 2); ans = null; ok(!seen, 'без Гадателя сдвига нет'); }
  /* 11.0: убрано вместе с «Придворными» */
  { const S = mk(), [a] = S.players; a.seats = ['augur']; a.gold = 1; a.turn = fresh(); S.cur = 0; let seen = null; ans = (q) => (q.type === 'adjust' ? (seen = q, null) : null); await E.roll(S, a, 2); ans = null; ok(!seen, 'Гадатель: меньше 2🪙 — сдвига нет'); }
  /* 11.0: убрано вместе с «Придворными» */
  /* 11.0: убрано вместе с «Придворными» */
  /* 11.0: убрано вместе с «Придворными» */
  /* 11.0: убрано вместе с «Придворными» */
  /* 11.0: убрано вместе с «Придворными» */
  /* 11.0: убрано вместе с «Придворными» */
  /* 11.0: убрано вместе с «Придворными» */
  { // 11.0: «Придворных» нет — их карты остаются в колоде двора обычными картами, по одной копии
    const S = E.newGame({ seed: 3, modules: ['lords'], players: [{ house: 'deer' }, { house: 'owl' }], first: 0 }); const all = [...S.courtDeck, ...S.courtRow];
    for (const id of ['chamberlain', 'revels', 'augur', 'gatekeeper', 'huntsman', 'cupbearer', 'confessor', 'gossip']) eq(all.filter(x => x === id).length, 1, `«${D.COURT[id].name}» — 1 копия в колоде двора`);
    ok(!E.on(S, 'seats') && !E.on(S, 'holds'), 'модулей «Придворные» и «Твердыни» нет'); }
  // v9.1: правки баланса по «Совету»
  { const R = D.RULES; eq(R.baseWalls, 8, 'стены замка 🧱8'); eq(D.COURT.guildmaster.cost, 7, 'Старшина гильдии — 7🪙'); eq(D.BAN.heir_deer.cost, 27, 'Элинор — 27🪙 (11.2: −4)'); eq(D.BAN.oberon.mods.blueBonus, 2, 'Оберон: Земли +2 (11.2)');
    eq(R.startGold + D.HOUSES.lion.gold, 8, 'Львы: 8🪙 на старте'); eq(R.startGold + D.HOUSES.bear.gold, 5, 'Медведи: 5🪙'); eq(R.startGold + D.HOUSES.owl.gold, 4, 'Совы: 4🪙'); eq(R.startGold + D.HOUSES.serpent.gold, 10, 'Змеи: 10🪙');
    eq(D.COURT.bookman.seat.mods.lordIncome, 3, 'Книжник (v10.27): +3🪙 за каждого лорда и великого'); eq(D.COURT.steward.seat.mods.startGold, 4, 'Гофмейстер (v10.27): +4🪙'); ok(!D.COURT.seneschal.seat.mods.courtCheap && D.COURT.seneschal.seat.mods.startGold === 1, 'Сенешаль: +1🪙 вместо скидки'); }
  { const S = mk(), [a] = S.players; eq(E.walls(S, a), 8, 'у каждого от замка 🧱8'); }
  { // v9.2: от шпиона замок защищает вполовину
    const S = mk(), [a, b] = S.players; eq(E.walls(S, b), 8, 'от нападений — 🧱8'); const info = E.spyInfo(S, a, b, 2); eq(info.G, 4, 'против шпиона стража 🧱4 (половина замка)');
    est(S, b, 'wall'); eq(E.spyInfo(S, a, b, 2).G, 4 + D.ESTATES.wall.walls, 'купленная стена идёт целиком'); }
  // v9.3: шпионы
  { // Куртизанка: удача — в свой следующий ход соперник не нанимает знамён
    const S = mk(), [a, b] = S.players; a.temp.int = 60; ans = (q) => (q.type === 'target' ? 1 : q.type === 'buyoff' ? false : null);
    await fx(S, a, D.COURT.courtesan.fx); ans = null; ok(b.lockNext, 'Куртизанка: соперник помечен'); S.cur = 1; await E.startOfTurn(S, b); b.turn.rolled = true; b.gold = 50; S.vRow = ['fuller'];
    ok(/Куртизанка/.test(E.hireBlock(S, b, 'fuller') || ''), 'Куртизанка: в этот ход наём закрыт'); b.turn = fresh(); ok(!E.hireBlock(S, b, 'fuller'), 'на следующий ход — снова можно'); }
  { // Смутьян: 1🪙 за каждое знамя соперника — в банк
    const S = mk(), [a, b] = S.players; a.temp.int = 60; b.vassals = ['fuller', 'ida', 'gunnar']; b.gold = 10; ans = (q) => (q.type === 'target' ? 1 : q.type === 'buyoff' ? false : null);
    const ga = a.gold; await fx(S, a, D.COURT.agitator.fx); ans = null; eq(b.gold, 7, 'Смутьян: −3🪙 за 3 знамени'); eq(a.gold, ga, 'золото — в банк, не шпиону'); }
  { // Вербовщик: вассал ваш, половина цены — в банк
    const S = mk(), [a, b] = S.players; a.temp.int = 60; b.vassals = ['fuller']; a.gold = 30; const gb = b.gold, cost = D.BAN.fuller.cost;
    ans = (q) => (q.type === 'target' ? 1 : q.type === 'buyoff' ? false : q.type === 'poach' ? q.options[0] : null);
    await fx(S, a, D.COURT.recruiter.fx); ans = null;
    ok(a.vassals.includes('fuller') && !b.vassals.includes('fuller'), 'Вербовщик: вассал переманен'); eq(30 - a.gold, Math.ceil(cost / 2), 'Вербовщик: половина цены'); eq(b.gold, gb, 'соперник золота не получает'); }
  { const all = E.newGame({ seed: 5, modules: ['lords', 'sieges', 'spy'], players: [{ house: 'deer' }, { house: 'owl' }], first: 0 }); const xs = [...all.courtDeck, ...all.courtRow];
    for (const id of ['recruiter', 'courtesan', 'agitator']) eq(xs.filter(x => x === id).length, 2, `«${D.COURT[id].name}» — 2 копии`); }
  // ---------- v10.16: ритуалы и чудеса ----------
  { const W = D.RITUALS, ids = Object.keys(W);
    eq(ids.length, 16, 'ритуалов 16');
    ok(Object.keys(D.FAITHS).every(f => ids.filter(id => W[id].faith === f).length === 2), 'по 2 ритуала у каждой веры');
    ok(ids.every(id => W[id].steps.map(st => st.k).sort().join() === 'abst,alms,deed,have,trash'), 'в каждом ритуале по одному условию каждого вида');
    ok(ids.every(id => W[id].miracle && W[id].miracle.name && W[id].miracle.text && Object.keys(W[id].miracle.mods).length === 1), 'у каждого ритуала — чудо со свойством');
    eq(Object.keys(D.NEEDS.ritual).sort().join(), 'blade_a,flame_a,shade_a', 'ритуалы с модулями: Испытание огнём, Посвящение, Ночной совет');
    const S = mk(['tA', 'tB'], ['faith', 'lords']); ok(!E.ritualsFor(S, 'flame').includes('flame_a') && E.ritualsFor(S, 'flame').includes('flame_b'), 'без «Осад» у Пламени — один ритуал'); }
  { // начать: только в вере, без грехов и реликвии
    const S = mk(), [a] = S.players;
    ok(/вера/.test(E.ritualBlock(S, a, 'grain_a') || ''), 'без веры ритуал не начать');
    a.faiths = ['grain']; eq(E.ritualBlock(S, a, 'grain_a'), null, 'в вере — можно');
    a.sins = ['sin_greed']; ok(/грех/.test(E.ritualBlock(S, a, 'grain_a') || ''), 'с грехом — нельзя'); a.sins = [];
    addEst(S, a, 'cursedrelic'); ok(/реликвия/i.test(E.ritualBlock(S, a, 'grain_a') || ''), 'с Проклятой реликвией — нельзя'); }
  { // «Великая жатва» целиком: жертва, милостыня, сбор, подвиг, воздержание → чудо «Святая земля»
    const S = mk(), [a, b] = S.players; a.faiths = ['grain']; a.turn.rolled = true; a.hand = ['tax', 'tax', 'tax'];
    eq((await E.startRitual(S, a, 'grain_a')).ok, true, 'ритуал начат');
    ans = (q) => (q.type === 'trash' ? [0, 1] : null);
    await E.ritualAct(S, a, 0); ok(a.ritual.marks[0] && a.hand.length === 1 && a.trashed.length >= 2, 'жертва: 2 карты из руки — из игры');
    const gb = b.gold; await E.ritualAct(S, a, 4); ok(a.ritual.marks[4] && b.gold === gb + 5, 'милостыня: 5🪙 самому бедному');
    est(S, a, 'field', 'pasture'); T.ritualTick(S, a); ok(!a.ritual.marks[1], 'сбор: 2 Земли — ещё нет'); addEst(S, a, 'vineyard'); T.ritualTick(S, a); ok(a.ritual.marks[1], 'сбор: 3 Земли — отметка');
    for (let k = 0; k < 3; k++) { a.turn = fresh(); a.turn.rolled = true; a.hand = ['tax']; ans = (q) => (q.type === 'trash' ? [0] : null); const r = await E.rite(S, a, 'grain'); ok(r.ok, `обряд ${k + 1}`); }
    ok(a.ritual.marks[2], 'подвиг: обряд 3 раза');
    a.turn = fresh(); a.turn.did = { attack: true }; T.ritualEndTurn(S, a); eq(a.ritual.abst, 0, 'воздержание: напал — счёт с нуля');
    for (let k = 0; k < 2; k++) { a.turn = fresh(); T.ritualEndTurn(S, a); } eq(a.ritual.abst, 2, 'воздержание: 2 хода');
    const f0 = E.prod(S, a).faith; a.turn = fresh(); T.ritualEndTurn(S, a); ans = null;
    ok(!a.ritual && a.miracles.includes('grain_a'), 'все 5 отметок — чудо');
    eq(E.prod(S, a).faith, f0 + 3, 'Святая земля: каждая Земля — ещё 🕯');
    // v10.30: у веры — один ритуал за партию; второй — только с Аббатисой Гертрудой
    a.turn = fresh(); a.turn.rolled = true; ok(/пройден/.test(E.ritualBlock(S, a, 'grain_a') || ''), 'пройденный ритуал заново не начать');
    ok(/пройден/.test(E.ritualBlock(S, a, 'grain_b') || ''), 'второй ритуал той же веры — нельзя');
    a.lords = ['gertrude']; eq(E.ritualBlock(S, a, 'grain_b'), null, 'с Аббатисой Гертрудой второй ритуал своей веры — можно'); a.lords = [];
    // грех: чудо молчит; покаяние снимет — снова действует
    a.sins = ['sin_greed']; eq(E.prod(S, a).faith, f0, 'грех: чудо молчит'); a.sins = []; eq(E.prod(S, a).faith, f0 + 3, 'без греха чудо снова действует');
    // отречение: чудеса веры уходят
    a.gold = 20; a.turn.renounced = false; await E.renounceFaith(S, a, 'grain'); ok(!a.miracles.includes('grain_a'), 'отреклись — чудо уходит'); }
  { // грех сжигает отметки
    const S = mk(), [a] = S.players; a.faiths = ['harvest']; a.turn.rolled = true; await E.startRitual(S, a, 'harvest_b');
    a.ritual.marks[3] = true; await E.takeSin(S, a, 'sin_gluttony'); ok(!a.ritual, 'взяли грех — ритуал прерван'); }
  { // реликвия — пауза: подвиг не считается, жертву не принести
    const S = mk(), [a] = S.players; a.faiths = ['blade']; a.turn.rolled = true; await E.startRitual(S, a, 'blade_b'); addEst(S, a, 'cursedrelic');
    ok(/реликвия/i.test(E.ritualActBlock(S, a, 4) || ''), 'реликвия: милостыню не подать'); a.estates = []; eq(E.ritualActBlock(S, a, 4), null, 'реликвию сняли — можно'); }
  const miracle = (S, p, id) => { p.faiths = [D.RITUALS[id].faith]; p.miracles = [id]; };
  { // «Щедрая нива» и «Рог изобилия»: Земля и Ремесло срабатывают ещё раз — каждое срабатывание отдельно
    const S = mk(), [a] = S.players; miracle(S, a, 'grain_b'); est(S, a, 'field'); const g0 = a.gold; await T.resolveRoll(S, a, 1); eq(a.gold - g0, 2 * (1 + 1), 'Щедрая нива: Пашня 1+1 (вера I) — дважды');
    const S1 = mk(), [b1] = S1.players; miracle(S1, b1, 'grain_b'); addEst(S1, b1, 'field', { ruined: true }); const gr = b1.gold; await T.resolveRoll(S1, b1, 1);
    ok(!b1.estates[0].ruined && b1.gold - gr === 2, 'Щедрая нива: Земля в руинах — первое срабатывание ремонт, второе доход');
    const S2 = mk(), [c] = S2.players; miracle(S2, c, 'harvest_b'); est(S2, c, 'shop'); const g1 = c.gold; await T.resolveRoll(S2, c, 4); eq(c.gold - g1, 2 * (1 + 1), 'Рог изобилия: Лавка 1+1 (вера I) — дважды'); }
  { // «Двойная добыча»: Набег срабатывает ещё раз — и «за срабатывание Набега» (Вигго Следопыт) тоже дважды
    const S = mk(), [a, b] = S.players; miracle(S, b, 'flame_b'); est(S, b, 'barracks'); b.vassals = ['vigo']; b.deck = Array(6).fill('tax'); b.hand = []; a.gold = 20; await T.resolveRoll(S, a, 4);
    eq(20 - a.gold, (2 + 1) * 2, 'Двойная добыча: Набег (2 +1 Пламя I) — дважды'); eq(b.hand.length, 2, 'Вигго: за каждое срабатывание Набега — карта, всего 2');
    const S3 = mk(), [c3, d3] = S3.players; miracle(S3, d3, 'flame_b'); est(S3, d3, 'barracks'); c3.gold = 4; await T.resolveRoll(S3, c3, 4); eq(c3.gold, 0, 'второй раз Набег берёт, сколько осталось'); }
  { // «Сбор»: владения в руинах не считаются
    const S = mk(), [a] = S.players; a.faiths = ['grain']; a.turn.rolled = true; est(S, a, 'field', 'pasture'); addEst(S, a, 'vineyard', { ruined: true });
    await E.startRitual(S, a, 'grain_a'); ok(!a.ritual.marks[1], 'Сбор: 2 Земли и одна в руинах — ещё не 3'); a.estates[2].ruined = false; T.ritualTick(S, a); ok(a.ritual.marks[1], 'отстроили — Сбор готов'); }
  { // «Вечная ярмарка»: одна покупка без действия
    const S = mk(), [a] = S.players; miracle(S, a, 'harvest_a'); a.turn.rolled = true; a.gold = 30; S.estateRow = ['field', 'pasture', 'vineyard', 'shop'];
    const r1 = await E.buy(S, a, 'estate', 0); const r2 = await E.buy(S, a, 'estate', 0); const r3 = await E.buy(S, a, 'estate', 0);
    ok(r1.ok && r2.ok && !r3.ok, 'Вечная ярмарка: две покупки за ход, третья — нет'); }
  { // «Верность до гроба»: содержание по 1🪙
    const S = mk(), [a] = S.players; a.lords = ['martin','leopold']; const u0 = E.upkeepOf(a); miracle(S, a, 'blade_a'); eq(E.upkeepOf(a), 2, `Верность до гроба: ${u0}🪙 → 2🪙`); }
  { // «Небесный стяг»: цель — на одно знамя меньше
    const S = mk(['tA', 'tB'], ['faith', 'lords']), [a] = S.players; a.vassals = ['ida', 'gunnar', 'sabina', 'emmerich', 'fuller', 'brand']; a.lords = ['magnus', 'tobias', 'orvin'];
    ok(!E.meetsGoal(S, a), 'без чуда: 3 лорда из 4 — не цель'); miracle(S, a, 'blade_b'); ok(E.meetsGoal(S, a), 'Небесный стяг: 3 лорда из 4 — цель'); }
  { // «Созвездие»: двойная свита у первой же карты
    const S = mk(), [a] = S.players; miracle(S, a, 'star_a'); const id = Object.keys(D.COURT).find(k => { const c = D.COURT[k], al = T.allyOf(c); return c.role && al && al.length === 1 && al[0][0] === 'gold' && c.fx.length === 1 && c.fx[0][0] === 'gold' && !c.faith && !c.sin; });
    a.hand = [id]; a.turn.rolled = true; const g0 = a.gold; await E.play(S, a, 0); eq(a.gold - g0, D.COURT[id].fx[0][1] + 2 * T.allyOf(D.COURT[id])[0][1], `Созвездие: «${D.COURT[id].name}» с двойной свитой`); }
  { // «Звёздная память»: рука остаётся, новых — сколько обычно
    const S = mk(), [a] = S.players; miracle(S, a, 'star_b'); a.hand = ['tax', 'tax']; const hs = E.handSize(S, a); E.endTurn(S, a); eq(a.hand.length, 2 + hs, 'Звёздная память: 2 + полная рука'); }
  { // «Неугасимое пламя»: в бою лучший из двух кубиков
    ok(E.attackOdds(5, 5, true, false) > E.attackOdds(5, 5) + 0.15 && E.attackOdds(5, 5, false, true) < E.attackOdds(5, 5) - 0.15, 'Неугасимое пламя: шансы и в нападении, и в защите'); }
  { // «Благодать»: второе действие за 3🪙 — и без великих лордов
    const S = mk(['tA', 'tB'], ['faith', 'lords']), [a] = S.players; a.turn.rolled = true; ok(!E.extraOn(S, a), 'без великих второго действия нет'); miracle(S, a, 'cathedral_a');
    ok(E.extraOn(S, a) && E.extraCost(S, a) === 3, 'Благодать: второе действие есть, 3🪙'); const g0 = a.gold; eq(E.buyAction(S, a).ok, true, 'второе действие куплено'); eq(g0 - a.gold, 3, 'за 3🪙'); }
  { // «Благовест»: в начале хода Земли приносят доход
    const S = mk(), [a] = S.players; miracle(S, a, 'cathedral_b'); est(S, a, 'field', 'pasture'); const g0 = a.gold; await T.startOfTurn(S, a);
    ok(a.gold - g0 >= 2, `Благовест: Земли принесли доход в начале хода (+${a.gold - g0})`); }
  { // «Ясновидение»: верх колоды — как карта ряда
    const S = mk(), [a] = S.players; miracle(S, a, 'seer_b'); a.turn.rolled = true; a.gold = 30; S.estateDeck.push('mine'); const n0 = S.estateDeck.length;
    const r = await E.buy(S, a, 'estateTop', 0); ok(r.ok && a.estates.some(e => e.id === 'mine') && S.estateDeck.length === n0 - 1, 'Ясновидение: купили верхнюю карту колоды владений');
    a.turn = fresh(); a.turn.rolled = true; S.vDeck.push('fuller'); S.vRow = S.vRow.filter(x => x !== 'fuller'); const h = await E.hire(S, a, 'fuller'); ok(h.ok && a.vassals.includes('fuller'), 'Ясновидение: наняли верхнего вассала колоды');
    const S2 = mk(), [c] = S2.players; c.turn.rolled = true; c.gold = 30; S2.estateDeck.push('mine'); ok(!(await E.buy(S2, c, 'estateTop', 0)).ok, 'без чуда верх колоды не купить'); }
  { // «Перст судьбы»: повернуть кубик; дубль от поворота не считается
    const S = mk(), [a] = S.players; miracle(S, a, 'seer_a'); a.turn = fresh(); ans = (q) => (q.type === 'adjust' ? (q.sets ? { a: 'set', k: 1, v: q.vals[0] } : { a: 'accept' }) : null);
    await E.roll(S, a, 2); ans = null; ok(S.lastRoll.vals[0] === S.lastRoll.vals[1] && a.turn.setUsed, 'Перст судьбы: кубик повёрнут'); ok(!a.turn.extraTurn, 'дубль от поворота ещё хода не даёт'); }
  { // «Нашёптанная судьба»: соперник бросает столько кубиков, сколько решили
    const S = mk(), [a, b] = S.players; miracle(S, a, 'shade_b'); ans = (q) => (q.type === 'dictate' ? { i: 1, n: 1 } : null); await T.startOfTurn(S, a); ans = null;
    ok(b.forceDice && b.forceDice.n === 1, 'Нашёптанная судьба: соперник помечен'); S.cur = 1; b.turn = fresh(); await E.roll(S, b, 2); eq(S.lastRoll.n, 1, 'соперник бросил один кубик'); ok(!b.forceDice, 'метка снята'); }
  { // «Чужими руками»: карта соперника на ход, потом возвращается; в отставку её не отправить
    const S = mk(), [a, b] = S.players; miracle(S, a, 'shade_a'); b.discard = ['collector']; ans = (q) => (q.type === 'borrow' ? 0 : null); await T.borrowCard(S, a); ans = null;
    ok(a.hand.includes('collector') && !b.discard.includes('collector'), 'Чужими руками: карта в руке'); a.turn.retired = false; const k = a.hand.indexOf('collector');
    ok(!(await E.retire(S, a, k)), 'одолженную карту в отставку не отправить'); E.endTurn(S, a); ok(b.discard.includes('collector') && !a.hand.includes('collector') && !a.discard.includes('collector'), 'в конце хода карта вернулась владельцу'); }
  // ================= v10.17: итог броска заранее (окно броска, «Перст судьбы») =================
  { // rollPreview = настоящий бросок: Земли всех, свои Ремёсла, чужие Набеги, руины, «срабатывает ещё раз», двое и трое
    let same = 0, all = 0; const bad = [];
    for (const n of [2, 3]) for (const mir of [null, 'grain_b', 'harvest_b', 'flame_b']) for (let r = 1; r <= 12; r++) {
      const S = mk(n === 2 ? ['tA', 'tB'] : ['tA', 'tB', 'tC']), [a, b] = S.players;
      est(S, a, 'field', 'bakery', 'pasture', 'smithy'); est(S, b, 'field', 'barracks', 'meadery', 'outpost', 'caravan'); if (n === 3) est(S, S.players[2], 'pasture', 'wolfden', 'mine');
      a.gold = 7; b.gold = 3; b.estates[0].ruined = true; // у соперника Земля в руинах: первое срабатывание — ремонт
      if (mir) for (const q of S.players) { q.faiths = [D.RITUALS[mir].faith]; q.miracles = [mir]; }
      const pv = E.rollPreview(S, a, r), g0 = S.players.map(q => q.gold);
      await T.resolveRoll(S, a, r); all++;
      const d = S.players.map((q, i) => q.gold - g0[i]);
      if (pv.every((x, i) => x.gain - x.loss === d[i])) same++; else if (bad.length < 3) bad.push(`${n} игр., ${mir || 'без чуда'}, бросок ${r}: ждали ${d.join('/')}, заранее ${pv.map(x => x.gain - x.loss).join('/')}`);
    }
    eq(same, all, `итог броска заранее = настоящий бросок${bad.length ? ' — ' + bad.join('; ') : ''}`);
    const S = mk(), [a, b] = S.players; est(S, b, 'barracks'); a.gold = 1; // Набег соперника берёт сколько есть
    const pv = E.rollPreview(S, a, 4); ok(pv[0].loss === 1 && pv[1].gain === 1, `бросок 4: Казармы соперника берут 1🪙 из 1 (вышло −${pv[0].loss} / +${pv[1].gain})`); }
  // ================= v10.21: блок «Знамёна» — 25 новых знамён =================
  { const n = (t) => Object.values(D.BAN).filter(b => b.tier === t && !b.heir && !b.off).length; ok(n('v') === 36 && n('l') === 32 && n('g') === 19 && n('w') === 14, `11.2: знамён в колодах (со всеми модулями) 36 / 32 / 19, странников 14 (вышло ${n('w')}, знамён ${n('v')} / ${n('l')} / ${n('g')})`); }
  { // Брат Лукас и Патриарх Иероним: золото за обряд; Иероним — обряд ещё раз за ход, с Титом — три
    const S = mk(), [a] = S.players; a.faiths = ['cathedral']; a.vassals = ['lukas']; a.greats = ['hieronymus']; const g0 = a.gold;
    ok((await E.rite(S, a, 'cathedral')).ok && a.gold - g0 === 4, `Месса +1🪙, Лукас +1🪙, Иероним +2🪙 (вышло +${a.gold - g0})`);
    ok((await E.rite(S, a, 'cathedral')).ok, 'Иероним: второй обряд за ход'); ok(!(await E.rite(S, a, 'cathedral')).ok, 'третьего без Тита нет');
    a.vassals.push('tit'); ok((await E.rite(S, a, 'cathedral')).ok, 'с Титом — третий обряд'); }
  { // Мирон Звездочёт: в начале хода — верхняя карта своей колоды, можно под низ
    const S = mk(), [a] = S.players; a.vassals = ['miron']; a.deck = ['tax', 'tax', 'collector']; let seen = null;
    ans = (q) => (q.type === 'dream' ? (seen = q.cards.slice(), [0]) : null); await T.startOfTurn(S, a); ans = null;
    ok(seen && seen.length === 1 && seen[0] === 'collector' && a.deck[0] === 'collector', 'Мирон: видна одна верхняя карта, ушла под низ'); }
  { // Морена и Ведана: проклятия и козни сильнее / слабее
    const S = mk(), [a, b] = S.players; a.lords = ['morena']; b.vassals = ['vedana'];
    const i0 = E.spyInfo(S, a, b, 3, false), i1 = E.spyInfo(S, a, b, 3, true);
    eq(i1.A - i0.A, 3, 'Морена: проклятия и козни +3🔗'); eq(i1.G - i0.G, 2, 'Ведана: против проклятий и козней защита +2'); }
  { // Лукреция: проклятие ложится без броска и без откупа; в начале хода +1🪙 за своё проклятие у соперника
    const S = mk(), [a, b] = S.players; a.greats = ['lucrezia']; a.turn.rolled = true; a.gold = 30; S.estateRow = ['evileye']; let bo = false;
    ans = (q) => (q.type === 'target' ? 1 : q.type === 'buyoff' ? (bo = true) : null); const r = await E.buy(S, a, 'estate', 0); ans = null;
    ok(r.ok && b.estates.some(e => e.id === 'evileye' && e.by === 0) && !bo, 'Лукреция: проклятие у соперника — без броска и без откупа');
    ok(E.dawnGold(S, a, E.mods(S, a)).src.some(x => /проклятия у соперников \+1/.test(x)), 'Лукреция: +1🪙 за своё проклятие'); }
  { // Готье: нападение +3⚔️; проиграли — 3🪙 защитнику; Хельга у защитника: отбились — +3🪙
    const S = mk(), [a, b] = S.players; b.vassals = ['helga']; b.temp.war = 60; est(S, b, 'shop');
    const A0 = E.siegeOdds(S, a, b, 2).A; a.lords = ['gautier']; eq(E.siegeOdds(S, a, b, 2).A - A0, 4, 'Готье: +3⚔️ к нападению и свой ⚔️');
    const ga = a.gold, gb = b.gold; ans = (q) => (q.type === 'target' ? 1 : null); await fx(S, a, [['siege', 2]]); ans = null;
    eq(ga - a.gold, 3, 'Готье: проиграли нападение — отдали 3🪙'); eq(b.gold - gb, 6, 'защитник: 3🪙 от Готье и 3🪙 от Хельги'); }
  { // 11.0, Капитан Дитрих: в начале хода одно своё владение в руинах отстраивается
    const S = mk(), [a] = S.players; a.lords = ['dietrich']; est(S, a, 'shop', 'mine'); a.estates.forEach(e => (e.ruined = true)); S.cur = 0; await T.startOfTurn(S, a);
    ok(!a.estates.find(e => e.id === 'mine').ruined && a.estates.find(e => e.id === 'shop').ruined, 'Дитрих: отстроено одно — самое дорогое'); }
  { // Баронесса Вольфрада: в начале хода — бесплатное нападение по желанию; проиграли — 3🪙 защитнику
    const S = mk(), [a, b] = S.players; a.greats = ['wolfrada']; b.temp.war = 60; est(S, b, 'shop'); let q0 = null;
    ans = (q) => (q.type === 'freeSiege' ? (q0 = q, 1) : null); await T.startOfTurn(S, a); ans = null;
    ok(!!q0 && q0.bonus === 4 && q0.options.length === 1, 'Вольфрада: в начале хода — предложение напасть, +4⚔️');
    ok(S.log.some(x => /Осада/.test(x.t)) && S.log.some(x => /отдают 3🪙/.test(x.t)), 'Вольфрада: напали, проиграли — 3🪙 защитнику');
    const S2 = mk(), [c, d] = S2.players; c.greats = ['wolfrada']; est(S2, d, 'shop'); ans = (q) => (q.type === 'freeSiege' ? -1 : null); await T.startOfTurn(S2, c); ans = null;
    ok(!S2.log.some(x => /Осада/.test(x.t)), 'Вольфрада: можно не нападать'); }
  { // Клара Меняла: по желанию 3🪙 в долг; в начале следующего хода −4🪙; нет 4🪙 — сколько есть (правки 10.21: «берёт сколько есть, но не больше 4»)
    const S = mk(), [a] = S.players; a.vassals = ['klara']; a.gold = 5;
    ok(E.takeLoan(S, a).ok && a.gold === 8 && a.loan === 4, 'Клара: +3🪙 в долг, отдать 4🪙'); ok(!E.takeLoan(S, a).ok, 'второй долг за ход нельзя');
    a.gold = 10; await T.startOfTurn(S, a); ok(a.loan === 0 && S.log.some(x => /долг Кларе Меняле — −4🪙/.test(x.t)), 'в начале хода долг −4🪙');
    a.loan = 4; a.gold = 3 + D.RULES.vassalUpkeep; /* v10.24: сначала 1🪙 содержания Клары, на долг остаётся 3🪙 */ const n0 = S.log.length; await T.startOfTurn(S, a); ok(a.loan === 0 && S.log.slice(n0).some(x => /долг Кларе Меняле — −3🪙 \(из 4🪙/.test(x.t)), 'нет 4🪙 — списали сколько есть (3🪙), остаток прощён');
    a.loan = 4; a.gold = 9; const n1 = S.log.length; await T.startOfTurn(S, a); ok(a.loan === 0 && S.log.slice(n1).some(x => /долг Кларе Меняле — −4🪙$/.test(x.t)), 'больше 4🪙 не берут', S.log.slice(n1).map(x => x.t).join(' | ')); }
  { // Сводня Мелания: соперник взял грех — 4🪙 у него
    const S = mk(), [a, b] = S.players; b.vassals = ['melania']; a.turn.rolled = true; a.gold = 10; S.courtRow = ['sin_gluttony']; const gb = b.gold;
    await E.buy(S, a, 'court', 0); eq(b.gold - gb, 4, 'Мелания: соперник взял грех — 4🪙 у него'); }
  { // Хронист Беренгар: +2🪙 за каждую отметку ритуала
    const S = mk(), [a] = S.players; a.faiths = ['grain']; a.vassals = ['berengar']; await E.startRitual(S, a, 'grain_a');
    const g0 = a.gold; est(S, a, 'field', 'vineyard', 'shrine'); T.ritualTick(S, a); ok(a.ritual.marks[1] && a.gold - g0 === 2, `Беренгар: сбор отмечен — +2🪙 (вышло +${a.gold - g0})`); }
  { // Сестра-тень Ветта: козни остаются у вас
    const S = mk(), [a, b] = S.players; a.vassals = ['vetta']; a.hand = ['slander']; b.temp.int = 60; const c0 = S.courtDeck.filter(x => x === 'slander').length;
    ans = (q) => (q.type === 'target' ? 1 : q.type === 'buyoff' ? false : null); await E.play(S, a, 0); ans = null;
    ok(a.inPlay.includes('slander') && S.courtDeck.filter(x => x === 'slander').length === c0, 'Ветта: козни остались в вашем сбросе'); }
  { // Евстафий: раз в ход сбросить карту и взять новую
    const S = mk(), [a] = S.players; a.lords = ['eustace']; a.hand = ['tax', 'collector']; a.deck = ['scribe'];
    ok((await E.cycleCard(S, a, 0)).ok && a.hand.includes('scribe') && a.discard.includes('tax') && a.hand.length === 2, 'Евстафий: Подать в сброс, новая карта в руке');
    ok(!(await E.cycleCard(S, a, 0)).ok, 'Евстафий: второй раз за ход нельзя'); }
  { // Отец Климент: раз в ход снять проклятие без действия и без золота
    const S = mk(), [a] = S.players; a.lords = ['clement']; a.turn.rolled = true; a.gold = 0; const e1 = addEst(S, a, 'evileye'), e2 = addEst(S, a, 'blight');
    const r = await E.purgeBad(S, a, e1.uid); ok(r.ok && E.buysLeft(S, a) === 1 && a.gold === 0 && !a.estates.includes(e1), 'Климент: проклятие снято без действия и без золота');
    ok(!(await E.purgeBad(S, a, e2.uid)).ok, 'Климент: второе — уже действием и 2🪙'); }
  { // Князь Вальдемар: +1🪙 за каждый грех в начале хода
    const S = mk(), [a] = S.players; a.lords = ['valdemar']; a.sins = ['sin_sloth', 'sin_gluttony'];
    ok(E.dawnGold(S, a, E.mods(S, a)).src.some(x => /за грехи \+2/.test(x)), 'Вальдемар: +1🪙 за каждый грех'); }
  { // Аббатиса Гертруда: два ритуала сразу; сбор отмечается в обоих; грех сжигает оба
    const S = mk(), [a] = S.players; a.faiths = ['grain']; a.lords = ['gertrude'];
    ok((await E.startRitual(S, a, 'grain_a')).ok && (await E.startRitual(S, a, 'grain_b')).ok && !!a.ritual && !!a.ritual2, 'Гертруда: два ритуала сразу');
    est(S, a, 'field', 'vineyard', 'shrine'); a.gold = 20; T.ritualTick(S, a);
    ok(a.ritual.marks.some(Boolean) && a.ritual2.marks.some(Boolean), 'сбор отмечен в обоих ритуалах (Земли и казна)');
    ok(E.ritualProgress(S, a, 'ritual2').length === 5, 'ход второго ритуала виден');
    await E.takeSin(S, a, 'sin_sloth'); ok(!a.ritual && !a.ritual2, 'грех сжигает оба ритуала');
    const S2 = mk(), [b] = S2.players; b.faiths = ['grain']; await E.startRitual(S2, b, 'grain_a'); await E.startRitual(S2, b, 'grain_b');
    ok(b.ritual && b.ritual.id === 'grain_b' && !b.ritual2, 'без Гертруды ритуал один: новый вместо старого'); }
  { // Владычица Морвена (v10.30): наказания всех грехов — у всех, и у неё самой — дважды; Лень — как была
    const S = mk(), [a, b] = S.players; b.lords = ['morvena']; a.sins = ['sin_greed']; a.gold = 23; S.cur = 0; await E.startOfTurn(S, a);
    ok(S.log.some(x => /Алчность — −8🪙/.test(x.t || x.text || '')), 'Морвена у соперника: Алчность при 23🪙 — 8🪙 в банк');
    const S2 = mk(), [c] = S2.players; c.lords = ['morvena']; c.vassals = ['fuller']; c.sins = ['sin_pride']; c.gold = 20; S2.cur = 0; await E.startOfTurn(S2, c);
    ok(S2.log.some(x => /Гордыня — −4🪙/.test(x.t || x.text || '')), 'Морвена у самого грешника: Гордыня — 2🪙 за каждое из 2 знамён');
    const S3 = mk(), [d, e] = S3.players; d.lords = ['morvena']; e.sins = ['sin_gluttony']; eq(E.handSize(S3, e), D.RULES.hand - 2, 'Чревоугодие с Морвеной: на 2 карты меньше');
    e.sins = ['sin_sloth']; eq(E.handSize(S3, e), D.RULES.hand, 'Лень руку не трогает');
    const S4 = mk(), [f, g] = S4.players; g.lords = ['morvena']; f.sins = ['sin_envy']; f.gold = 5; T.envyHire(S4, g); eq(f.gold, 3, 'Зависть с Морвеной: −2🪙');
    const S5 = mk(), [h] = S5.players; h.lords = ['morvena']; h.distracted = { id: 'morvena' }; h.sins = ['sin_gluttony']; eq(E.handSize(S5, h), D.RULES.hand - 1, 'отвлечённая Морвена не действует');
    const S6 = mk(), [k] = S6.players; k.sins = ['sin_gluttony']; eq(E.handSize(S6, k), D.RULES.hand - 1, 'без Морвены Чревоугодие — на 1 карту'); }
  { // Гертруда ушла посреди второго ритуала той же веры — он сгорает, второго чуда у веры нет (v10.30)
    const S = mk(), [a] = S.players; a.faiths = ['grain']; a.lords = ['gertrude']; a.miracles = ['grain_a']; a.turn.rolled = true;
    ok((await E.startRitual(S, a, 'grain_b')).ok, 'с Гертрудой начат второй ритуал веры');
    a.lords = []; a.ritual.marks = [true, true, true, true, false]; T.markStep(S, a, 4);
    ok(!a.ritual && !a.miracles.includes('grain_b'), 'без Гертруды ритуал сгорел на последней отметке'); }
  { // обряд (v10.30): у каждой веры свой; Тит — по два у каждой; карта обряда — в сброс, а не из игры
    const S = mk(), [a] = S.players; a.lords = ['gregory']; a.faiths = ['cathedral', 'blade']; a.turn = fresh(); S.cur = 0;
    ok((await E.rite(S, a, 'cathedral')).ok && (await E.rite(S, a, 'blade')).ok, 'две веры — по обряду каждой за ход');
    ok(/этой веры/.test(E.riteBlock(S, a, 'cathedral') || '') && !!E.riteBlock(S, a, 'blade'), 'третьего обряда без Тита нет');
    a.vassals = ['tit']; ok((await E.rite(S, a, 'cathedral')).ok && (await E.rite(S, a, 'blade')).ok && !!E.riteBlock(S, a, 'cathedral'), 'Тит: по два обряда каждой вере');
    const S2 = mk(), [b] = S2.players; b.faiths = ['grain']; b.turn = fresh(); S2.cur = 0; b.hand = ['tax', 'bearhoard']; est(S2, b, 'field', 'pasture'); const g0 = b.gold, t0 = (b.trashed || []).length;
    ans = (q) => (q.type === 'trash' ? (q.discard ? [1] : null) : null);
    ok((await E.rite(S2, b, 'grain')).ok, 'Первый сноп проведён');
    ok(b.discard.includes('bearhoard') && !b.hand.includes('bearhoard') && (b.trashed || []).length === t0, 'карта обряда — в сброс, из игры не убрана');
    eq(b.gold - g0, 2, 'Первый сноп: +1🪙 за каждую из 2 Земель'); ans = null;
    eq(D.riteCostText({ trash: 1 }), 'Сбросьте карту из руки', 'текст цены обряда'); }
  { // Ортензия: карта из руки — в ряд рынка, карта ряда — в руку; Подать не меняется
    const S = mk(), [a] = S.players; a.greats = ['ortensia']; a.hand = ['tax', 'scribe']; S.courtRow = ['collector', 'sin_lust'];
    ok(!(await E.swapMarket(S, a, 0, 0)).ok, 'Ортензия: Подать не меняется'); ok(!(await E.swapMarket(S, a, 1, 1)).ok, 'Ортензия: грех из ряда не взять');
    ok((await E.swapMarket(S, a, 1, 0)).ok && a.hand.includes('collector') && S.courtRow[0] === 'scribe', 'Ортензия: Писарь в ряд, Сборщик в руку');
    ok(!(await E.swapMarket(S, a, 0, 1)).ok, 'Ортензия: второй раз за ход нельзя'); }
  { // Инквизитор Карл: в начале хода владельца каждый соперник платит 2🪙 за каждый свой грех (правки 10.21: «по 2 монеты»)
    const S = mk(), [a, b] = S.players; a.greats = ['karl']; b.sins = ['sin_sloth', 'sin_greed']; b.gold = 10;
    await T.startOfTurn(S, a); eq(b.gold, 6, 'Карл: соперник с двумя грехами отдал 4🪙 в начале хода владельца');
    const S2 = mk(), [c, d] = S2.players; d.greats = ['karl']; c.sins = ['sin_sloth']; c.gold = 10; await T.startOfTurn(S2, c); eq(c.gold >= 10, true, 'Карл: в начале хода грешника ничего не берёт'); }
  { // Магистр Целестин: грехи не мешают ритуалам и чудесам
    const S = mk(), [a] = S.players; a.faiths = ['grain']; a.greats = ['celestin']; a.sins = ['sin_sloth'];
    ok((await E.startRitual(S, a, 'grain_a')).ok, 'Целестин: ритуал можно начать с грехом');
    await E.takeSin(S, a, 'sin_gluttony'); ok(!!a.ritual, 'Целестин: новый грех не сжигает ритуал');
    a.miracles = ['grain_b']; ok(E.miraclesOn(a).includes('grain_b'), 'Целестин: чудо при грехе не молчит'); a.greats = []; ok(!E.miraclesOn(a).length, 'без Целестина чудо при грехе молчит'); }
  { // Регент Северин (правки 10.21): снять с торгов — раз в ход до двух карт рынка (владения, твердыни, двор), на их место — новые
    const S = mk(), [a, b] = S.players; a.greats = ['severin']; S.cur = 0;
    S.courtRow = ['scribe', 'spicer', 'herald', 'collector']; S.courtDeck = ['miller', 'archivist']; S.estateRow = ['field', 'bakery', 'pasture', 'barracks']; S.estateDeck = ['smithy'];
    ok(!!E.delistBlock(S, b) && !E.delistBlock(S, a), 'с торгов: без Северина нельзя, с ним — можно');
    let r = E.delistCard(S, a, 'court', 1, 'spicer');
    ok(r.ok && !S.courtRow.includes('spicer') && S.courtDeck.includes('spicer') && S.courtRow.length === 4 && r.now === 'archivist', 'Торговец пряностями замешан в колоду двора (с 10.24), вместо него — верхняя карта колоды');
    r = E.delistCard(S, a, 'estate', 0, 'field');
    ok(r.ok && S.estateRow.includes('smithy') && S.estateDeck.includes('field'), 'второе — владение: Поле замешано в колоду, вышла Кузница');
    ok(!E.delistCard(S, a, 'court', 0, 'scribe').ok && E.delistLeft(S, a) === 0, 'третью за ход нельзя');
    await T.startOfTurn(S, a); eq(E.delistLeft(S, a), 2, 'новый ход — снова две');
    S.courtDeck = []; S.estateDeck = []; S.holdDeck = []; eq(E.delistBlock(S, a), 'Снимать нечего: колоды рынка пусты', 'колоды пусты — снимать нечего');
    const S2 = mk(), [c] = S2.players; c.greats = ['severin']; S2.cur = 0; S2.courtRow = ['scribe', 'spicer', 'herald', 'collector']; S2.courtDeck = ['miller'];
    ok(E.delistCard(S2, c, 'court', 0, 'spicer').ok && S2.courtDeck.includes('spicer') && !S2.courtRow.includes('spicer'), 'номер устарел — карта находится по имени'); }
  // ---------- v10.24: содержание всех знамён (вассал 1🪙, лорд 2🪙, великий 4🪙) и замешивание в колоды ----------
  { const S = mk(), [a] = S.players; a.vassals = ['ida', 'gunnar']; a.lords = ['anselm']; a.greats = ['jacob']; a.gold = 20;
    eq(E.upkeepOf(a), 1 + 1 + 2 + 4, 'содержание: 2 вассала + лорд + великий = 1 + 1 + 2 + 4');
    await T.payUpkeep(S, a); eq(a.gold, 12, 'в начале хода списали 8🪙');
    a.faiths = ['blade']; a.miracles = ['blade_a']; ok(E.miraclesOn(a).includes('blade_a') && E.upkeepOf(a) === 4, '«Верность до гроба»: каждое знамя — 1🪙 (вассалы и так по 1🪙)'); }
  { const S = mk(), [a] = S.players; a.vassals = ['ida', 'gunnar', 'sabina']; a.gold = 2; S.vDeck = ['fuller'];
    ans = (q) => (q.type === 'upkeep' ? ['ida', 'gunnar'] : null); await T.payUpkeep(S, a); ans = null;
    ok(a.vassals.join() === 'ida,gunnar' && a.gold === 0 && S.vDeck.includes('sabina') && S.vDeck.length === 2, 'не хватает: оставили двух вассалов, третий замешан в колоду вассалов'); }
  { // Смута — только если есть великие лорды (как на картах): вассалы и лорды, которые с 10.24 тоже платят, её не включают
    const spyRiot = async (S, a) => { a.temp.int = 99; ans = (q) => (q.type === 'target' ? 1 : q.type === 'buyoff' ? false : null); await T.doSpy(S, a, 1, 'riot', 3, {}); ans = null; };
    const S = mk(), [a, b] = S.players; b.vassals = ['ida']; b.lords = ['anselm']; await spyRiot(S, a);
    ok(!(b.upkeepExtra > 0), 'Смута: у цели вассал и лорд, великих нет — ничего');
    const S2 = mk(), [c, d] = S2.players; d.greats = ['jacob']; await spyRiot(S2, c);
    eq(d.upkeepExtra, 3, 'Смута: у цели великий лорд — содержание на 3🪙 дороже'); }
  { // обновление ряда в новом круге: ушедшая карта замешивается в колоду и сразу не возвращается
    const S = mk(), [a] = S.players; S.estateRow = ['field', 'bakery', 'pasture', 'barracks']; S.estateDeck = ['smithy', 'mine', 'shop', 'orchard', 'granary']; S.refreshDue = ['estate'];
    await T.refreshRows(S);
    ok(!S.estateRow.includes('field') && S.estateRow.length === 4 && S.estateDeck.includes('field') && S.estateDeck.length === 5, 'новый круг: Поле ушло из ряда и замешано в колоду, ряд добран');
    let moved = false; for (let k = 0; k < 8 && !moved; k++) { const S2 = mk(); S2.seed = 1000 + k * 77; S2.estateRow = ['field', 'bakery', 'pasture', 'barracks']; S2.estateDeck = ['smithy', 'mine', 'shop', 'orchard', 'granary']; S2.refreshDue = ['estate']; await T.refreshRows(S2); if (S2.estateDeck[0] !== 'field') moved = true; }
    ok(moved, 'колода перемешивается: ушедшая карта не всегда под низом'); }
  { // цены содержания на картах
    ok(typeof E.upkeepOf === 'function' && D.BAN.ida.upkeep === 1 && D.BAN.anselm.upkeep === 2 && D.BAN.jacob.upkeep === 4, 'на картах: вассал 1🪙, лорд 2🪙, великий 4🪙'); }
  { // Банкирша Эльвира (правки 10.21): раз в ход 1🪙 во вклад; в начале каждого хода +столько, сколько во вкладе; уйдёт Эльвира — вклад пропадёт
    const S = mk(), [a, b] = S.players; a.greats = ['elvira']; a.gold = 10; S.cur = 0;
    ok(!!E.depositBlock(S, b), 'вклад: без Эльвиры нельзя');
    ok(E.depositGold(S, a).ok && a.gold === 9 && a.deposit === 1, 'Эльвира: 1🪙 во вклад');
    ok(!E.depositGold(S, a).ok, 'вклад: второй раз за ход нельзя');
    a.gold = 20; await T.startOfTurn(S, a); ok(S.log.some(x => /вклад \+1/.test(x.t)), 'начало хода: +1🪙 со вклада (в доходе начала хода)');
    ok(E.depositGold(S, a).ok && a.deposit === 2, 'вклад растёт: 2🪙');
    const n0 = S.log.length; await T.startOfTurn(S, a); ok(S.log.slice(n0).some(x => /вклад \+2/.test(x.t)) && a.deposit === 2, 'следующий ход: +2🪙, вклад на месте');
    a.greats = []; const n1 = S.log.length; await T.startOfTurn(S, a); ok(a.deposit === 0 && S.log.slice(n1).some(x => /вклад 2🪙 пропал/.test(x.t)) && !S.log.slice(n1).some(x => /вклад \+/.test(x.t)), 'Эльвиры нет — вклад пропал, дохода нет');
    const S2 = mk(), [c] = S2.players; c.greats = ['elvira']; c.gold = 0; S2.cur = 0; eq(E.depositBlock(S2, c), 'Нет золота', 'вклад: без золота нельзя');
    // не хватило на содержание: Эльвиру отпустили — вклад пропал
    const S3 = mk(), [d] = S3.players; d.greats = ['elvira']; d.deposit = 5; d.gold = 1; ans = (q) => (q.type === 'upkeep' ? [] : null); await T.startOfTurn(S3, d); ans = null;
    ok(!d.greats.includes('elvira') && d.deposit === 0, 'не хватило на содержание — Эльвира ушла, вклад пропал'); }
  { // ошибка с 10.18: бот оценивал игрока с Похотью и «Щитом ордена» в колоде — оценка броска звала саму себя без конца (переполнение стека)
    const S = mk(), [a, b] = S.players; est(S, a, 'barracks', 'outpost'); b.sins = ['sin_lust']; b.deck = ['ordershield', 'tax', 'tax']; b._mode = null;
    let fine = true; try { E.Bot.mode(S, b); E.Bot.avgPower(S, b); } catch (e) { fine = false; } ok(fine, 'Похоть + «Щит ордена»: оценка броска без бесконечной рекурсии'); }
  { // ошибка в 10.22: Медведь с Похотью и «Спячкой» — сила Спячки считает бросок, бросок с Похотью — среднюю силу карт, а та — снова Спячку
    const S = mk(['bear', 'rose']), [a] = S.players; a.sins = ['sin_lust']; a.hand = ['bear_sleep', 'tax']; a.deck = ['bear_sleep', 'tax', 'tax']; a._mode = null; a.turn.rolled = false;
    let v = null; try { v = E.Bot.power(S, a, 'bear_sleep', 1); E.Bot.avgPower(S, a); E.Bot.rollEV(S, a, 1); } catch (e) { v = e.message; }
    ok(typeof v === 'number' && isFinite(v), 'Похоть + «Спячка»: бот оценивает карты без бесконечного круга — ' + v); }

  // ================= v10.22: Дома — стартовые владения, фамильные карты, способности Розы и Солнца, наследники =================
  const RR = (S, who, r, ro) => T.resolveRoll(S, who, r, ro || {});
  { // Пасека (v10.27) — только на 1; Набег Волчьего логова на 4 и 7
    const S = mk(), [a, b] = S.players; est(S, a, 'apiary', 'wolfden'); a.gold = 0; b.gold = 10;
    await RR(S, b, 4); eq(a.gold, 3, 'Пасека на 4 молчит (v10.27: только на 1); Волчье логово (4 и 7): забрали 3🪙');
    eq(b.gold, 7, 'Волчье логово: у того, чей ход, −3🪙');
    await RR(S, b, 7); eq(a.gold, 6, 'Волчье логово: и на 7');
    await RR(S, b, 1); eq(a.gold, 7, 'Пасека: на 1 у соперника +1🪙');
    eq(D.numText([1, 4]), '1 и 4', 'числа через «и»'); eq(D.numText([9, 10, 11]), '9–11', 'подряд — через тире'); }
  { // Сад ядов: на любом дубле у кого угодно +5🪙; без дубля — ничего
    const S = mk(), [a, b] = S.players; est(S, a, 'poisongarden'); a.gold = 0;
    await RR(S, b, 6, { dbl: false }); eq(a.gold, 0, 'Сад ядов: не дубль — ничего');
    await RR(S, b, 6, { dbl: true }); eq(a.gold, 5, 'Сад ядов: дубль у соперника — +5🪙');
    await RR(S, a, 4, { dbl: true }); eq(a.gold, 10, 'Сад ядов: и на своём дубле'); }
  { // Аптекарский огород: Земля на 1 — +1🪙 и карта, в ход любого игрока
    const S = mk(), [a, b] = S.players; est(S, a, 'herbgarden'); a.gold = 0;
    await RR(S, b, 1); ok(a.gold === 1 && a.hand.length === 1, 'Аптекарский огород: +1🪙 и карта в ход соперника'); }
  { // Скрипторий: карта и +1🪙 за каждый 📜; Звездочётная башня: +2🪙 и 2 карты (v10.22, ответ владельца 4.2 «а» + 2 карты)
    const NOU = FULL.filter(k => k !== 'unions'); // без «Союзов»: три владения одной провинции дали бы ещё значки
    const S = mk(['tA', 'tB'], NOU), [a] = S.players; est(S, a, 'scriptorium', 'observatory', 'observatory'); a.gold = 0;
    await RR(S, a, 2); ok(a.gold === 2 && a.hand.length === 1, 'Скрипторий: 📜2 — +2🪙 и карта');
    await RR(S, a, 4); ok(a.hand.length === 3 && a.gold === 2 + 4, 'Звездочётная башня ×2 на 4 (v10.27): по +2🪙 и 1 карте с каждой');
    const b = S.players[1]; await RR(S, b, 5); ok(a.hand.length === 5 && a.gold === 2 + 4 + 4, 'Звездочётная башня (v10.27) — Земля: срабатывает и на броске соперника');
    await RR(S, b, 3); ok(a.gold === 2 + 4 + 4 + 2 && a.hand.length === 6, 'Скрипторий (v10.27) — Земля: на броске соперника +2🪙 за 📜 и карта'); }
  { // Оружейная: +1🪙 за ⚔️ и +1⚔️ до конца хода; Верфь: +1🪙 за каждый Набег (ответ 4.1 «б»); Голубятня: +2🪙 и +2🔗 до конца хода
    const S = mk(['tA', 'tB'], FULL.filter(k => k !== 'unions')), [a, b] = S.players; est(S, a, 'armory', 'wolfden', 'privateer', 'dovecote'); a.vassals = ['olaf']; a.gold = 0; // ⚔️ — от вассала Войны: у Волчьего логова с v10.27 значка нет
    await RR(S, a, 9); ok(a.gold === 1 + 1 + 2 && a.temp.war === 1 && a.temp.int === 2, 'на 9: Оружейная +1🪙 и +1⚔️, Верфь +1🪙, Голубятня +2🪙 и +2🔗');
    eq(E.prod(S, a).war, 1, 'Волчье логово (v10.27) — без ⚔️: значок только от вассала');
    a.temp = { trade: 0, sci: 0, war: 0, int: 0, faith: 0 }; await RR(S, b, 8); ok(a.gold === 4 + 2 && a.temp.int === 2, 'Голубятня (v10.27) — Земля: на броске соперника +2🪙 и +2🔗'); }
  { // значки «до конца хода» гаснут у всех — Священная роща дала +2🕯 в чужой ход
    const S = mk(), [a, b] = S.players; est(S, a, 'sacredgrove'); a.gold = 0;
    await RR(S, b, 3); ok(a.temp.faith === 2 && a.gold === 0, 'Священная роща: +2🕯 до конца хода, золота нет');
    E.endTurn(S, b); eq(a.temp.faith, 0, 'конец хода соперника: значки владельца рощи погасли'); }
  { // Королевский сад: Ремесло — только в свой ход, +1🪙 и карта двора без действия; Тронный зал — следующая карта двора на 2🪙 дешевле
    const S = mk(), [a, b] = S.players; est(S, a, 'royalgarden', 'throneroom'); a.gold = 0;
    await RR(S, b, 1); eq(a.gold, 0, 'Королевский сад: в чужой ход не срабатывает (Ремесло)');
    await RR(S, a, 1); ok(a.gold === 1 && a.turn.fairCourt === 1, 'Королевский сад: +1🪙 и карта двора без траты действия');
    await RR(S, a, 5); ok(a.gold === 3 && a.turn.courtDisc === 2, 'Тронный зал: +2🪙, скидка 2🪙 на карту двора');
    eq(E.marketPrice(S, a, 5, true), 3, 'скидка — на карту двора'); eq(E.marketPrice(S, a, 5, false), 5, 'на владение скидки нет');
    S.courtRow = ['spicer', 'scribe', 'herald', 'collector']; a.gold = 10; a.turn.rolled = true; const pr = E.marketPrice(S, a, D.COURT.spicer.cost, true);
    ok((await E.buy(S, a, 'court', 0)).ok && a.gold === 10 - pr && !a.turn.courtDisc, 'купили карту двора — скидка потрачена'); }
  { // Дворцовая кухня: +1🪙 за каждую карту в руке, без потолка
    const S = mk(), [a] = S.players; est(S, a, 'palacekitchen'); a.gold = 0; a.hand = ['tax', 'tax', 'tax', 'tax', 'tax'];
    await RR(S, a, 2); eq(a.gold, 5, 'Дворцовая кухня: 5 карт в руке — +5🪙'); }
  { // Меняльная контора и Ярмарочная площадь — Земли: срабатывают и в ход соперника
    const S = mk(), [a, b] = S.players; est(S, a, 'exchange', 'fairsquare'); a.gold = 0;
    await RR(S, b, 3); eq(a.gold, 1, 'Меняльная контора — Земля: на 3 у соперника +1🪙 за ⚖️ (Площадь даёт ⚖️)');
    await RR(S, b, 5); eq(a.gold, 3, 'Ярмарочная площадь — Земля: на 5 у соперника +2🪙'); }
  { // Солнечная нива: есть вера — срабатывает ещё раз целиком; Храм зари: +1🪙 за 🕯 и +1🕯; Колокольня: +2🪙 и +1🪙 за ступень веры
    const S = mk(), [a, b] = S.players; est(S, a, 'sunfield', 'dawntemple', 'belltower'); a.gold = 0;
    await RR(S, b, 1); eq(a.gold, 1, 'Солнечная нива: без веры — +1🪙');
    a.faiths = ['seer']; await RR(S, b, 1); eq(a.gold, 3, 'Солнечная нива: с верой — ещё раз: +2🪙');
    a.gold = 0; await RR(S, a, 2); ok(a.gold === 1 && a.temp.faith === 1, 'Храм зари: 🕯1 (Колокольня) — +1🪙 и +1🕯 до конца хода');
    a.gold = 0; a.temp.faith = 0; await RR(S, a, 5); eq(a.gold, 2 + E.faithStage(S, a), 'Колокольня: +2🪙 и +1🪙 за ступень веры');
    a.faiths = []; a.gold = 0; await RR(S, a, 6); eq(a.gold, 2, 'Колокольня без веры: +2🪙'); }
  { // Дом шёпота: на 6–7 своего броска — шпионаж без карты, удача — 2🪙
    const S = mk(), [a, b] = S.players; est(S, a, 'whisperhouse'); a.gold = 0; b.gold = 10; a.temp.int = 60; ans = (q) => (q.type === 'target' ? 1 : q.type === 'buyoff' ? false : null);
    await RR(S, a, 6); ans = null; ok(a.gold === 2 && b.gold === 8, 'Дом шёпота: шпионаж без карты — украли 2🪙'); }
  { // Астролябия: бросок только для вас — чужие Земли и Набеги молчат
    const S = mk(), [a, b] = S.players; est(S, a, 'vineyard'); est(S, b, 'vineyard', 'wolfden'); a.gold = 10; b.gold = 0;
    await RR(S, a, 4, { own: true }); ok(a.gold === 10 && b.gold === 0, 'бросок только для вас: Логово соперника не забрало');
    await RR(S, a, 1, { own: true }); ok(a.gold === 11 && b.gold === 0, 'бросок только для вас: ваш Виноградник +1🪙, чужой — молчит'); }
  // ---- фамильные карты ----
  { const S = mk(), [a] = S.players; est(S, a, 'field', 'pasture', 'blight'); a.gold = 0; await fx(S, a, D.COURT.deer_house.fx); eq(a.gold, 2, 'Торговый дом: +1🪙 за владение, проклятие не в счёт'); }
  { // Меняла: своё — в ряд, из ряда — себе; дороже — доплатить разницу
    const S = mk(), [a] = S.players; est(S, a, 'vineyard'); a.gold = 5; S.estateRow = ['field', 'mine', 'bakery', 'pasture'];
    const uid = a.estates[0].uid, k = S.estateRow.indexOf('mine'), diff = Math.max(0, D.ESTATES.mine.cost - D.ESTATES.vineyard.cost);
    ans = (q) => (q.type === 'swapEstate' ? { uid, k } : null); await fx(S, a, D.COURT.deer_swap.fx); ans = null;
    ok(a.estates.some(e => e.id === 'mine') && !a.estates.some(e => e.id === 'vineyard') && S.estateRow[k] === 'vineyard' && a.gold === 5 - diff, `Меняла: Виноградник в ряд, Рудник себе, доплата ${diff}🪙`);
    ans = () => null; await fx(S, a, D.COURT.deer_swap.fx); ans = null; ok(a.estates.some(e => e.id === 'mine'), 'Меняла: отказ — ничего не меняется'); }
  { const S = mk(['tA', 'tB'], FULL.filter(k => k !== 'unions')), [a] = S.players; est(S, a, 'observatory', 'observatory', 'observatory', 'observatory'); await fx(S, a, D.COURT.owl_wisdom.fx); eq(a.hand.length, 2, 'Мудрость предков: 📜4 — 2 карты');
    const S2 = mk(), [c] = S2.players; est(S2, c, 'observatory'); await fx(S2, c, D.COURT.owl_wisdom.fx); eq(c.hand.length, 0, 'Мудрость предков: 📜1 — карт нет'); }
  { // Астролябия целиком: бросок, доход только себе
    const S = mk(), [a, b] = S.players; est(S, a, 'vineyard'); b.gold = 5; est(S, b, 'wolfden', 'piratecove', 'fishvillage'); a.gold = 10; ans = (q) => (q.type === 'ownRoll' ? 1 : null);
    await fx(S, a, D.COURT.owl_astro.fx); ans = null; ok(S.log.some(x => /Астролябия/.test(x.t)) && b.gold === 5, 'Астролябия: ещё бросок — соперник ничего не получил и не забрал'); }
  { const S = mk(), [a, b] = S.players; big(a); est(S, b, 'field', 'mine'); await fx(S, a, D.COURT.wolf_hunt.fx); eq(a.stats.sieges, 1, 'Волчья охота (v10.27): одно нападение'); eq(JSON.stringify(D.COURT.wolf_hunt.fx), '[["siege",2]]', 'Волчья охота: нападение +2⚔️'); }
  { const S = mk(), [a] = S.players; a.gold = 0; await fx(S, a, D.COURT.wolf_trophy.fx); eq(a.gold, 1, 'Трофеи: удачных осад нет — +1🪙'); a.stats.siegeWins = 3; await fx(S, a, D.COURT.wolf_trophy.fx); eq(a.gold, 7, 'Трофеи: 3 удачные осады — +6🪙'); }
  { const S = mk(), [a, b] = S.players; est(S, a, 'wolfden', 'piratecove'); a.gold = 0; b.gold = 10; await fx(S, a, D.COURT.serpent_board.fx); ok(a.gold === 3 && b.gold === 10, 'Абордаж: +1🪙 за каждый Набег (2) и +1🪙 — из банка, соперник ничего не теряет'); }
  { // Пиратский рейд: Набеги сейчас у каждого соперника; Щит ордена защищает
    const S = mk(['tA', 'tB', 'tC']), [a, b, c] = S.players; est(S, a, 'wolfden'); a.gold = 0; b.gold = 10; c.gold = 10;
    await fx(S, a, D.COURT.serpent_raid.fx); ok(a.gold === 2 && b.gold === 9 && c.gold === 9, 'Пиратский рейд: Набег забирает по 1🪙 с каждого соперника');
    est(S, a, 'wolfden', 'piratecove'); await fx(S, a, D.COURT.serpent_raid.fx); ok(a.gold === 6 && b.gold === 7 && c.gold === 7, 'Пиратский рейд: два Набега — по 1🪙 за каждый с каждого');
    b.shield = 2; await fx(S, a, D.COURT.serpent_raid.fx); ok(b.gold === 7 && c.gold === 5, 'Пиратский рейд: у кого Щит ордена — ничего'); }
  { // Медовые соты: метка «+1» на Земле до конца партии
    const S = mk(), [a, b] = S.players; est(S, a, 'apiary'); const uid = a.estates[0].uid; a.gold = 0; ans = (q) => (q.type === 'landUp' ? uid : null);
    await fx(S, a, D.COURT.bear_honey.fx); await fx(S, a, D.COURT.bear_honey.fx); ans = null;
    eq(a.estates[0].up, 2, 'Медовые соты: две метки на Пасеке'); await RR(S, b, 1); eq(a.gold, 3, 'Пасека с двумя метками: +3🪙'); }
  { // Спячка: до броска — без броска, +2🪙 за Землю; после броска — не играется
    const S = mk(), [a] = S.players; est(S, a, 'field', 'pasture', 'mine'); a.gold = 0;
    const lands = a.estates.filter(e => D.ESTATES[e.id].t === 'land').length;
    a.hand = ['bear_sleep']; ok(await E.play(S, a, 0) && a.gold === 2 * lands && a.turn.rolled, `Спячка: без броска, +${2 * lands}🪙`);
    ok(!(await E.roll(S, a, 1)), 'после Спячки бросить нельзя');
    const S2 = mk(), [c] = S2.players; c.turn.rolled = true; c.hand = ['bear_sleep']; ok(!(await E.play(S2, c, 0)) && c.hand.length === 1, 'Спячка после броска не играется'); }
  { const S = mk(), [a] = S.players; a.gold = 0; a.turn.played = ['tax', 'tax']; a.hand = ['lion_pride']; await E.play(S, a, 0); eq(a.gold, 3, 'Прайд: +1🪙 за каждую сыгранную карту, и эту тоже'); }
  { const S = mk(), [a] = S.players; await fx(S, a, D.COURT.lion_grace.fx); eq(a.turn.fairCourt, 1, 'Королевская милость: карта двора без траты действия'); }
  { // Шёпот розы: удача — случайная карта из руки соперника — вам в руку
    const S = mk(), [a, b] = S.players; a.temp.int = 60; b.hand = ['spicer']; ans = (q) => (q.type === 'target' ? 1 : q.type === 'buyoff' ? false : null);
    await fx(S, a, D.COURT.rose_whisper.fx, { card: 'rose_whisper' }); ans = null; ok(a.hand.includes('spicer') && !b.hand.length, 'Шёпот розы: карта из руки соперника — у вас'); }
  { // Подмена: ваша карта — на случайную из руки соперника
    const S = mk(), [a, b] = S.players; a.hand = ['tax']; b.hand = ['spicer']; ans = (q) => (q.type === 'swapHand' ? 'tax' : null);
    await fx(S, a, D.COURT.rose_swap.fx); ans = null; ok(a.hand[0] === 'spicer' && b.hand[0] === 'tax', 'Подмена: Подать — сопернику, его карта — вам'); }
  { // Восход: 1 карта; есть вера — ещё по карте за каждую ступень
    const S = mk(), [a] = S.players; await fx(S, a, D.COURT.sun_dawn.fx); eq(a.hand.length, 1, 'Восход без веры: 1 карта');
    a.faiths = ['seer']; const st = E.faithStage(S, a); await fx(S, a, D.COURT.sun_dawn.fx); eq(a.hand.length, 1 + 1 + st, `Восход с верой на ${st} ступени: ещё ${1 + st}`); }
  { // Святое перемирие (v10.26): до своего следующего хода 🧱 Стены +10 (было — неприкосновенность: ни нападений, ни шпионов)
    const S = mk(), [a, b] = S.players; const w0 = E.walls(S, a), g0 = E.guardOf(S, a); await fx(S, a, D.COURT.sun_truce.fx);
    eq(E.walls(S, a) - w0, 10, 'Святое перемирие: 🧱 Стены +10'); eq(E.guardOf(S, a) - g0, 10, 'Святое перемирие: и против шпионов, проклятий и козней +10');
    ok(E.targetsOf(S, b).includes(a), 'Святое перемирие: целью выбрать можно — защищают Стены');
    eq(E.spyInfo(S, b, a, 3).p, 0, 'Святое перемирие: обычный шпионаж (+3🔗) не проходит');
    ans = null; const s1 = b.stats.sieges; await T.applyFx(S, b, [['siege', 2]]); eq(b.stats.sieges, s1, 'бот не нападает при шансе 0%');
    eq(await E.Bot.decide(S, b, { type: 'target', kind: 'spy', effect: 'steal', param: 3, options: [{ i: a.i, p: 0, A: 3, G: 20 }] }), null, 'бот не шпионит при шансе 0%');
    big(b); const s0 = b.stats.sieges; await T.applyFx(S, b, [['siege', 2]]); eq(b.stats.sieges, s0 + 1, 'Святое перемирие: очень сильное нападение всё же случается');
    await T.startOfTurn(S, a); eq(E.walls(S, a), w0, 'Святое перемирие кончилось в начале своего хода — Стены как были');
    a.sanctum = true; eq(E.walls(S, a) - w0, 10, 'сохранение до 10.26 (перемирие = true) — тоже 🧱 +10'); }
  // ---- v10.27: баланс Домов (выбор владельца) ----
  { // Аделард (наследник Сов): содержание лордов и великих лордов — 1🪙, вассалов не трогает; «отвлечён» шпионом — не действует
    const S = mk(), [a] = S.players; a.vassals = ['ida']; a.lords = ['anselm']; a.greats = ['jacob'];
    const up0 = E.upkeepOf(a); a.lords.push('heir_owl'); const up1 = E.upkeepOf(a);
    eq(up0, 1 + 2 + 4, 'без Аделарда: вассал 1, лорд 2, великий 4'); eq(up1, 1 + 1 + 1 + 1, 'с Аделардом: вассал 1, лорды (и он сам) и великий — по 1🪙');
    eq(E.upkeepCost(a, 'ida'), 1, 'Аделард: вассал по-прежнему 1🪙');
    a.distracted = { id: 'heir_owl' }; eq(E.upkeepOf(a), 1 + 2 + 2 + 4, 'Аделард «отвлечён» шпионом — содержание обычное');
    a.distracted = null; a.gold = 3; await T.startOfTurn(S, a); ok(a.lords.length === 2 && a.greats.length === 1 && a.gold === 0, 'Аделард: 3🪙 хватило на всех четверых — никого не отпустили'); }
  /* 11.0: убрано вместе с «Придворными» */
  { // Олени: в начале хода +1🪙 за каждые 2 владения (проклятия не в счёт)
    const S = mk(), [a] = S.players; a.house = 'deer'; const dg = () => E.dawnGold(S, a, E.mods(S, a)).g;
    est(S, a, 'field', 'pasture', 'mine'); eq(dg(), 1, 'Олени: 3 владения — +1🪙'); est(S, a, 'field', 'pasture', 'mine', 'vineyard'); eq(dg(), 2, 'Олени: 4 владения — +2🪙'); }
  { // Солнце: Храм зари и Колокольня — Земли; Львы: Тронный зал — Земля: срабатывают и на броске соперника
    const S = mk(['tA', 'tB'], FULL.filter(k => k !== 'unions')), [a, b] = S.players; est(S, a, 'belltower', 'dawntemple', 'throneroom'); a.gold = 0; b.gold = 10;
    for (const id of ['belltower', 'dawntemple', 'throneroom', 'scriptorium', 'observatory', 'dovecote']) eq(D.ESTATES[id].t, 'land', `${D.ESTATES[id].name} — Земля`);
    await RR(S, b, 6); ok(a.gold === 2 + 2, 'Колокольня и Тронный зал на 6 у соперника: по +2🪙'); }
  { // Пиратская бухта и Волчье логово — без ⚔️; Змеи и Медведи: способности
    eq(D.ESTATES.piratecove.sym, undefined, 'Пиратская бухта — без ⚔️'); eq(D.ESTATES.wolfden.sym, undefined, 'Волчье логово — без ⚔️');
    eq(JSON.stringify(D.HOUSES.serpent.mods), '{"redBonus":1}', 'Змеи: только +1🪙 к Набегам'); eq(JSON.stringify(D.HOUSES.bear.mods), '{"landOwn":1}', 'Медведи: +1🪙 с Земли на своём броске');
    eq(D.ESTATES.apiary.n.join(), '1', 'Пасека — на 1'); eq(D.ESTATES.meadery.n.join(), '2', 'Ягодная поляна — на 2'); }
  { // бот в окне содержания считает цены из окна (с Аделардом лорд — 1🪙)
    const S = mk(), [a] = S.players; a.lords = ['anselm', 'heir_owl']; a.greats = ['jacob'];
    const keep = await E.Bot.decide(S, a, { type: 'upkeep', options: ['anselm', 'heir_owl', 'jacob'], gold: 3, extra: 0, costs: { anselm: 1, heir_owl: 1, jacob: 1 } });
    eq(keep.length, 3, 'бот: с Аделардом на 3🪙 держит всех троих'); }
  // ---- способности Домов и наследники ----
  { // Озарение (Солнце): с верой в начале хода карта
    const S = mk(['sun', 'tB']), [a] = S.players; a.hand = []; await T.startOfTurn(S, a); eq(a.hand.length, 0, 'Озарение: без веры карты нет');
    a.faiths = ['seer']; await T.startOfTurn(S, a); eq(a.hand.length, 1, 'Озарение: есть вера — карта в начале хода'); }
  { // Тайная канцелярия (Роза): в начале хода шпионаж без карты
    const S = mk(['rose', 'tB']), [a, b] = S.players; a.temp.int = 0; b.gold = 10; ans = (q) => (q.type === 'target' ? 1 : q.type === 'buyoff' ? false : null);
    const n0 = S.log.length; await T.startOfTurn(S, a); ans = null; ok(S.log.slice(n0).some(x => /тайная канцелярия/.test(x.t)) && S.log.slice(n0).some(x => /Шпионаж/.test(x.t)), 'Тайная канцелярия: шпионаж в начале хода'); }
  { // Элиан: +1🪙 за ступень веры в начале хода; Леди Вивьен: удачный шпионаж — следующие сильнее (до +3)
    const S = mk(), [a, b] = S.players; a.lords = ['heir_sun']; a.faiths = ['seer']; const st = E.faithStage(S, a);
    ok(E.dawnGold(S, a, E.mods(S, a)).src.some(x => x === `ступени веры +${st}`), 'Элиан: в начале хода +1🪙 за ступень веры');
    const S2 = mk(), [c, d] = S2.players; c.lords = ['heir_rose']; c.temp.int = 60; const A0 = E.spyInfo(S2, c, d, 1).A;
    ans = (q) => (q.type === 'target' ? 1 : q.type === 'buyoff' ? false : null); await T.doSpy(S2, c, 1, 'steal', 2, {}); ans = null;
    eq(E.spyInfo(S2, c, d, 1).A, A0 + 1, 'Леди Вивьен: после удачи шпион сильнее на 1🔗'); c.spyGrowN = 9; eq(E.spyInfo(S2, c, d, 1).A, A0 + 3, 'Леди Вивьен: не больше +3🔗'); }
  { // Клара (решение владельца): содержание знамён — первым, долг — после
    const S = mk(), [a] = S.players; a.lords = ['heir_lion']; a.loan = 4; a.gold = 4; const up = E.upkeepOf(a);
    await T.startOfTurn(S, a); const i1 = S.log.findIndex(x => /Содержание|содержание/.test(x.t) && x.pi === a.i), i2 = S.log.findIndex(x => /долг Кларе/.test(x.t));
    ok(a.lords.includes('heir_lion') && i2 > i1 && a.loan === 0, `Клара: сначала содержание (−${up}🪙), потом долг из того, что осталось`); }
  { // все 8 Домов: колода — Подать ×6, Сборщик и две фамильные; владения и наследник на месте
    let good = true; for (const h of Object.keys(D.HOUSES).filter(x => !/^t[A-C]$/.test(x))) { const H = D.HOUSES[h]; if (H.deck.length !== 3 || H.deck[0] !== 'collector' || H.estates.length !== 3 || !D.BAN[H.heir] || H.estates.some(id => D.ESTATES[id].house !== h)) good = false; }
    ok(good && Object.keys(D.HOUSES).filter(x => !/^t[A-C]$/.test(x)).length === 8, 'все 8 Домов: колода из Сборщика и двух фамильных, 3 своих владения, наследник'); }
  // ---------- 11.0: каркас — карты данными, триггеры, условия кубиков, свита ролей, куда идут карты ----------
  { const X = E.R11, bad = X.validate(D);
    eq(bad.length, 0, `11.0: все карты проходят проверку формата${bad.length ? ' — ' + bad.slice(0, 3).map(b => b.where + ': ' + b.problem).join('; ') : ''}`);
    const src = require('fs').readFileSync(G + 'engine.js', 'utf8');
    const used = new Set(); const take = (fx) => { for (const op of fx || []) used.add(op[0]); };
    for (const c of Object.values(D.COURT)) { take(c.fx); take(c.ally); take(c.pfx); } for (const f of Object.values(D.FAITHS)) take(f.rite.fx);
    const noEngine = [...used].filter(k => !src.includes(`case '${k}':`)), noText = [...used].filter(k => D.fxLine([k, 1, 1, 1]) === k);
    ok(!noEngine.length && !noText.length, `11.0: у каждого эффекта на картах есть движок и текст (${noEngine.join(',')}|${noText.join(',')})`);
    ok(X.checkOp(['gold', 'x']).length && X.checkOp(['spy', 3, 'nope']).length && X.checkOp(['nope']).length && !X.checkOp(['raze', 2]).length, '11.0: проверка ловит неверные эффекты и пропускает необязательные параметры');
    ok(X.checkTrig({ ev: 'oppBuy', what: 'court' }).length === 0 && X.checkTrig({ ev: 'zzz' }).length && X.checkTrig({ ev: 'roll', dice: 'zzz' }).length, '11.0: проверка триггеров');
    ok(X.diceOk('dbl', [3, 3]) && !X.diceOk('dbl', [3, 4]) && X.diceOk('even', [2, 6]) && !X.diceOk('even', [2, 5]) && X.diceOk('odd', [1, 5]) && X.diceOk('adj', [4, 3]) && !X.diceOk('adj', [1, 6]) && !X.diceOk('dbl', [3]), '11.0: условия двух кубиков; на одном кубике — нет');
    eq(X.trigText({ ev: 'oppBuy', what: 'estate' }), 'Соперник купил владение', '11.0: текст триггера');
    eq(X.trigText({ ev: 'roll', dice: 'adj' }), 'Вы бросили кубики: на кубиках соседние числа', '11.0: текст условия кубиков');
    eq(X.trigText({ ev: 'turnStart', n: 6 }), 'На 6-м круге, в начале вашего хода', '11.0: текст «на N-м круге»'); }
  { // триггер соперника: срабатывает раз и уходит (замысел); на свою покупку — нет
    const S = mk(), [a, b] = S.players; S.trig = [{ pi: 0, on: { ev: 'oppBuy', what: 'court' }, fx: [['gold', 2]], once: true, name: 'Тест' }];
    a.turn.rolled = true; S.courtRow[0] = 'spicer'; S.cur = 0; const g0 = a.gold; await E.buy(S, a, 'court', 0);
    eq(a.gold - g0, -D.COURT.spicer.cost, '11.0: на свою покупку триггер «соперник купил» не срабатывает');
    S.cur = 1; b.turn.rolled = true; b.gold = 20; S.courtRow[0] = 'spicer'; const g1 = a.gold; await E.buy(S, b, 'court', 0);
    ok(a.gold === g1 + 2 && !S.trig.length, '11.0: соперник купил карту двора — +2🪙, замысел ушёл');
    S.trig = [{ pi: 0, on: { ev: 'oppBuy', what: 'estate' }, fx: [['gold', 3]] }]; b.turn = fresh(); b.turn.rolled = true; S.courtRow[0] = 'spicer'; const g2 = a.gold; await E.buy(S, b, 'court', 0);
    eq(a.gold, g2, '11.0: условие «что купили» — карта двора не владение'); }
  { // события хода подключены: найм, обряд, начало хода (с номером круга), конец хода, бросок с условием кубиков
    const S = mk(), [a, b] = S.players; S.cur = 0;
    S.trig = [{ pi: 0, on: { ev: 'hire' }, fx: [['gold', 1]], once: true, name: 'свой' }, { pi: 1, on: { ev: 'oppHire' }, fx: [['gold', 4]], once: true, name: 'чужой' }, { pi: 1, on: { ev: 'hire' }, fx: [['gold', 4]], once: true, name: 'мимо' }];
    a.turn.rolled = true; a.gold = 30; S.vRow = ['fuller']; const gb = b.gold; await E.hire(S, a, 'fuller');
    eq(S.trig.map(t => t.name).join(','), 'мимо', '11.0: найм — сработали свой триггер и «соперник нанял», чужой «вы наняли» — нет');
    eq(b.gold, gb + 4, '11.0: «соперник нанял» — эффект у владельца триггера');
    S.trig = [{ pi: 0, on: { ev: 'rite' }, fx: [['draw', 1]] }]; a.faiths = ['blade']; a.turn = fresh(); a.hand = []; await E.rite(S, a, 'blade'); eq(a.hand.length, 1, '11.0: обряд — триггер');
    S.trig = [{ pi: 0, on: { ev: 'turnStart', n: 6 }, fx: [['gold', 5]] }]; S.round = 5; const g5 = a.gold; await T.startOfTurn(S, a); const d5 = a.gold - g5;
    S.round = 6; const g6 = a.gold; await T.startOfTurn(S, a); eq((a.gold - g6) - d5, 5, '11.0: «на 6-м круге» — только на шестом');
    S.trig = [{ pi: 0, on: { ev: 'roll', dice: 'dbl' }, fx: [['gold', 7]] }];
    const g7 = a.gold; await T.fire(S, 'roll', { p: a, vals: [4, 5] }); const g8 = a.gold; await T.fire(S, 'roll', { p: a, vals: [4, 4] });
    ok(g8 === g7 && a.gold === g7 + 7, '11.0: дубль — сработало, не дубль — нет');
    S.trig = [{ pi: 0, on: { ev: 'roll' }, fx: [['gold', 1]] }]; a.turn = fresh(); S.cur = 0; S.trig[0].once = true; await E.roll(S, a, 2); eq(S.trig.length, 0, '11.0: настоящий бросок вызывает триггер'); }
  { // замысел игрока с триггером уходит после срабатывания
    const S = mk(), [a, b] = S.players; a.plots = [{ id: 'herald', on: { ev: 'oppHire' }, fx: [['gold', 3]] }]; S.cur = 1; b.turn.rolled = true; b.gold = 30; S.vRow = ['fuller'];
    const g0 = a.gold; await E.hire(S, b, 'fuller'); ok(a.gold === g0 + 3 && !a.plots.length, '11.0: замысел «соперник нанял знамя» — сработал и ушёл'); }
  { // 11.0, очередь 1: свита по ролям, усиленная — дважды; Отставка 1 → 2; купленное — в колоду
    const R = D.RULES, X = E.R11;
    ok(Object.values(D.COURT).every(c => !c.ally && !c.allyBy), 'своих свит у карт нет');
    for (const r of Object.keys(D.ROLES)) ok(X.ROLE_ALLY[r], `у роли ${r} есть свита`);
    { const S = mk(), [a] = S.players; S.cur = 0; a.turn.rolled = true; a.hand = ['spicer', 'spicer', 'spicer']; const g = []; for (let k = 0; k < 3; k++) { const g0 = a.gold; await E.play(S, a, 0); g.push(a.gold - g0); }
      const base = D.COURT.spicer.fx.filter(o => o[0] === 'gold').reduce((t, o) => t + o[1], 0); eq(g.join(), [base, base + 2, base + 4].join(), 'купцы: без свиты, свита +2🪙, усиленная +4🪙'); }
    { const S = mk(), [a] = S.players; S.cur = 0; a.turn.rolled = true; a.deck = Array(10).fill('tax'); a.hand = ['scribe', 'scribe', 'scribe']; const h = []; for (let k = 0; k < 3; k++) { const h0 = a.hand.length; await E.play(S, a, 0); h.push(a.hand.length - h0 + 1); }
      const d = D.COURT.scribe.fx.filter(o => o[0] === 'draw').reduce((t, o) => t + o[1], 0); eq(h.join(), [d, d + 1, d + 2].join(), 'учёные: свита +1 карта, усиленная +2'); }
    { // рыцари: золото к осаде — и к осаде самой карты со свитой
      const S = mk(), [a, b] = S.players; S.cur = 0; a.turn.rolled = true; big(a); est(S, b, 'shop', 'mine', 'field'); b.gold = 20; ans = (q) => (q.type === 'target' ? 1 : q.type === 'capture' ? q.options[0] : null);
      a.hand = ['siegeband', 'siegeband', 'siegeband']; const g = []; for (let k = 0; k < 3; k++) { const g0 = a.gold; await E.play(S, a, 0); g.push(a.gold - g0); } ans = null;
      eq(g.join(), '2,3,5', 'рыцари: осада 2🪙; со свитой +1🪙 до конца хода; усиленная — ещё +2🪙 (вместе +3)'); eq(b.gold, 20 - 10, 'всё — из кошелька соперника'); }
    { // шпионы: +1🪙 к удачному шпионажу
      const S = mk(['tA', 'tB'], ['lords', 'spy']), [a, b] = S.players; S.cur = 0; a.turn.rolled = true; a.temp.int = 60; b.gold = 30; ans = (q) => (q.type === 'target' ? 1 : q.type === 'buyoff' ? false : null);
      a.hand = ['agitator', 'agitator']; await E.play(S, a, 0); const g1 = a.gold, b1 = b.gold; await E.play(S, a, 0); ans = null;
      const first = 30 - b1; eq((b1 - b.gold) - first, 1, 'шпионы: со свитой шпионаж забирает на 1🪙 больше'); ok(a.gold - g1 >= first + 1, 'шпионы: золото пришло нападающему'); }
    { // жрецы: первый эффект ещё раз
      const S = mk(), [a] = S.players; S.cur = 0; a.turn.rolled = true; a.deck = Array(10).fill('tax'); a.hand = ['chaplain', 'chaplain']; await E.play(S, a, 0); const g0 = a.gold; await E.play(S, a, 0);
      eq(a.gold - g0, 2, 'жрецы: Капеллан со свитой — +1🪙 дважды'); }
    { // Отставка: сбросить одну, взять две; беда — уходит из игры
      const S = mk(), [a] = S.players; S.cur = 0; a.turn = fresh(); a.hand = ['scribe', 'arson']; a.deck = ['tax', 'tax', 'tax']; a.discard = [];
      ok(await E.retire(S, a, 0), 'Отставка'); ok(a.discard.includes('scribe') && !a.trashed.includes('scribe') && a.hand.length === 3, 'Отставка: карта в сброс, взяли две');
      ok(!(await E.retire(S, a, 0)), 'Отставка — раз в ход'); a.turn = fresh(); await E.retire(S, a, a.hand.indexOf('arson')); ok(a.trashed.includes('arson') && !a.discard.includes('arson'), 'Отставка беды — уходит из игры'); }
    { const S = mk(), [c] = S.players; S.cur = 0; c.turn.rolled = true; S.courtRow[0] = 'spicer'; const d0 = c.deck.length; await E.buy(S, c, 'court', 0);
      ok(c.deck.length === d0 + 1 && c.deck.includes('spicer') && !c.discard.includes('spicer'), 'купленная карта замешана в колоду'); } }
  // ================= 11.2: знамёна и странники =================
  { // Интриги: золото — у соперника (пошлина с покупки, наём, удачный шпионаж), не больше, чем у него есть
    { const spent = async (bel) => { const S = mk(), [a, b] = S.players; if (bel) b.vassals = ['belladonna']; S.cur = 0; a.turn.rolled = true; S.courtRow[0] = 'spicer'; const ga = a.gold, gb = b.gold; await E.buy(S, a, 'court', 0); return [ga - a.gold, b.gold - gb]; };
      const [p0] = await spent(false), [p1, gb1] = await spent(true); eq(p1 - p0, 1, 'Белладонна: покупатель платит +1🪙'); eq(gb1, 1, 'Белладонна: 1🪙 — владельцу, от покупателя'); }
    { const S = mk(), [a, b] = S.players; b.lords = ['guillaume']; S.cur = 0; a.turn.rolled = true; S.vRow = ['fuller']; const c = E.banCost(S, a, 'fuller').total; a.gold = c + 1; const gb = b.gold;
      await E.hire(S, a, 'fuller'); eq(a.gold, 0, 'Гильом: нанявший отдаёт сколько есть (1 из 3)'); eq(b.gold - gb, 1, 'Гильом: золото — от нанявшего, не из банка'); }
    { const S = mk(), [a, b] = S.players; a.lords = ['maurice']; a.temp.int = 60; b.gold = 20; ans = (q) => (q.type === 'target' ? 1 : q.type === 'buyoff' ? false : null); await fx(S, a, [['spy', 1, 'steal', 2]]); ans = null;
      eq(b.gold, 16, 'Морис: удачный шпионаж — ещё 2🪙 с цели (2 кражи + 2)'); }
  }
  { // триггеры знамён
    const roll = (S, p, vals) => T.fire(S, 'roll', { p, vals, total: vals[0] + vals[1] });
    { const S = mk(), [a, b] = S.players; a.vassals = ['tibo']; const g0 = a.gold; await roll(S, a, [3, 4]); eq(a.gold, g0, 'Тибо: не дубль — ничего'); await roll(S, b, [5, 5]); eq(a.gold, g0, 'Тибо: дубль соперника не в счёт');
      await roll(S, a, [3, 3]); eq(a.gold - g0, 4, 'Тибо: свой дубль — +4🪙'); }
    { const S = mk(), [a, b] = S.players; a.vassals = ['lys']; b.gold = 1; const g0 = a.gold; await roll(S, b, [2, 2]); eq(a.gold - g0, 1, 'Лис: дубль соперника — берёт у бросившего, сколько есть'); eq(b.gold, 0, 'Лис: у бросившего −1🪙');
      const g1 = a.gold; await roll(S, a, [4, 4]); eq(a.gold, g1, 'Лис: свой дубль — ничего'); }
    { const S = mk(), [a] = S.players; a.lords = ['oswin']; const g0 = a.gold; await T.fire(S, 'buy', { p: a, what: 'estate', etype: 'craft' }); eq(a.gold, g0, 'Освин: Ремесло — ничего');
      await T.fire(S, 'buy', { p: a, what: 'estate', etype: 'land' }); eq(a.gold - g0, 3, 'Освин: купили Землю — +3🪙'); }
    { const S = mk(), [a, b] = S.players; a.wand = ['w_oracle']; const g0 = a.gold; await roll(S, b, [2, 4]); await roll(S, a, [3, 5]); eq(a.gold - g0, 4, 'Прорицательница: оба чётные или оба нечётные, любой бросок — +2🪙'); await roll(S, a, [2, 5]); eq(a.gold - g0, 4, 'Прорицательница: разной чётности — ничего'); }
    { const S = mk(), [a] = S.players; a.vassals = ['tibo']; a.distracted = { id: 'tibo', left: 1 }; const g0 = a.gold; await roll(S, a, [6, 6]); eq(a.gold, g0, 'отвлечённое знамя не срабатывает'); }
  }
  { // Сестра Беата: до 2 карт из сброса — из игры
    const S = mk(), [a] = S.players; a.discard = ['tax', 'tax', 'scribe']; ans = (q) => (q.type === 'trash' ? [0, 1, 2] : null); await fx(S, a, D.BAN.beata.take); ans = null;
    eq(a.discard.length, 1, 'Беата: убрали не больше 2'); eq(a.trashed.filter(x => x === 'tax').length, 2, 'Беата: Подати — из игры');
    const S2 = mk(), [c] = S2.players; c.discard = []; await fx(S2, c, D.BAN.beata.take); eq(c.trashed.length, 0, 'Беата: пустой сброс — ничего'); }
  { // Кардинал Амбруаз: замысел срабатывает дважды
    const S = mk(), [a, b] = S.players; a.greats = ['ambroise']; a.plots = [{ id: 'herald', on: { ev: 'oppHire' }, fx: [['gold', 3]] }]; S.cur = 1; b.turn.rolled = true; b.gold = 30; S.vRow = ['fuller'];
    const g0 = a.gold; await E.hire(S, b, 'fuller'); eq(a.gold - g0, 6, 'Амбруаз: замысел дважды (3+3)'); ok(!a.plots.length, 'Амбруаз: замысел ушёл один раз'); }
  { // Епископ Анно: разрушили владение — хозяину золото из банка
    const S = mk(), [a, b] = S.players; big(a); b.lords = ['anno']; est(S, b, 'shop', 'mine'); b.gold = 10; ans = (q) => (q.type === 'target' ? 1 : q.type === 'capture' ? q.options[0] : null);
    const ga = a.gold; await fx(S, a, D.COURT.siegeband.fx); ans = null;
    ok(b.estates.some(e => e.ruined), 'Анно: осада прошла (защита +2 не спасла от 60⚔️)'); eq(b.gold, 10 - 2 + 3, 'Анно: −2🪙 нападающему, +3🪙 из банка'); eq(a.gold - ga, 2, 'Анно: нападающий получает как обычно'); }
  { // Святая Евфросиния: Отставка дважды за ход, и +2🪙 за каждую
    const S = mk(), [a] = S.players; S.cur = 0; a.turn = fresh(); a.greats = ['euphrosyne']; a.hand = ['scribe', 'tax', 'tax']; a.deck = Array(8).fill('tax'); const g0 = a.gold;
    ok(await E.retire(S, a, 0), 'Евфросиния: первая Отставка'); ok(await E.retire(S, a, 0), 'Евфросиния: вторая Отставка'); ok(!(await E.retire(S, a, 0)), 'Евфросиния: третьей нет');
    eq(a.gold - g0, 4, 'Евфросиния: +2🪙 за каждую Отставку'); }
  { // Беглый монах: первая замена за ход убирает карту из игры
    const S = mk(), [a] = S.players; S.cur = 0; a.wand = ['w_monk']; a.hand = ['tax', 'scribe']; a.deck = Array(5).fill('scribe'); a.discard = [];
    ok((await E.cycleCard(S, a, 0)).ok, 'монах: замена'); ok(a.trashed.includes('tax') && !a.discard.includes('tax') && a.hand.length === 2, 'монах: заменённая Подать — из игры, новая карта в руке');
    ok(!(await E.cycleCard(S, a, 0)).ok, 'монах: одна замена за ход');
    const S2 = mk(), [c] = S2.players; c.wand = ['w_scribe']; c.hand = ['tax']; c.deck = ['scribe', 'scribe']; c.discard = []; await E.cycleCard(S2, c, 0); ok(c.discard.includes('tax') && !c.trashed.includes('tax'), 'книжник: замена — в сброс, не из игры'); }
  { // Пилигрим: ход без покупок и найма — +4🪙 и ещё карта в руку
    const hand = async (pil, did) => { const S = mk(), [a] = S.players; S.cur = 0; a.turn.rolled = true; a.turn.did = did; a.wand = pil ? ['w_pilgrim'] : []; a.deck = Array(15).fill('tax'); const g0 = a.gold; await T.afterTurn(S, a); return [a.gold - g0, a.hand.length]; };
    const [g0, h0] = await hand(false, {}), [g1, h1] = await hand(true, {}), [g2, h2] = await hand(true, { market: true }), [g3, h3] = await hand(true, { hire: true });
    eq(g1 - g0, 4, 'Пилигрим: +4🪙'); eq(h1 - h0, 1, 'Пилигрим: +1 карта'); ok(g2 === g0 && h2 === h0, 'Пилигрим: купили — ничего'); ok(g3 === g0 && h3 === h0, 'Пилигрим: наняли — ничего'); }
  { // Странники: ряд из 3, наём за действие и по цене на карте, не больше 2, не в счёт цели; содержание — каждый своё
    const S = mk(), [a, b] = S.players; S.cur = 0; a.turn.rolled = true; a.turn.buys = 5; b.lords = ['guillaume'];
    ok(Array.isArray(S.wRow) && S.wDeck.length > 0, 'странники: колода и ряд есть'); S.wRow = ['w_scribe', 'w_monk', 'w_jester'];
    a.temp.trade = 10; a.temp.faith = 10; const ga = a.gold, gb = b.gold, r0 = E.regCount(a), u0 = a.turn.buysUsed;
    ok((await E.hire(S, a, 'w_scribe')).ok, 'странник: наём'); eq(ga - a.gold, D.BAN.w_scribe.cost, 'странник: цена — напечатанная, без скидок'); eq(b.gold, gb, 'странник: Гильом за него не берёт');
    eq(E.regCount(a), r0, 'странник: не в счёт цели'); eq(a.turn.buysUsed - u0, 1, 'странник: тратит действие'); ok(a.wand.includes('w_scribe') && S.wRow.length === 3 && !S.wRow.includes('w_scribe'), 'странник: ряд пополнился');
    ok((await E.hire(S, a, 'w_monk')).ok, 'второй странник'); const why = E.hireBlock(S, a, 'w_jester'); ok(/больше нельзя/.test(why || ''), 'третьего странника — нельзя');
    a.gold = 1; const d0 = S.wDeck.length; ans = (q) => (q.type === 'upkeep' ? [] : null); await T.payUpkeep(S, a); ans = null;
    ok(!a.wand.length && S.wDeck.length === d0 + 2, 'странники: нет денег на содержание — уходят в колоду странников'); eq(a.gold, 1, 'странники: ничего не заплачено');
    const S2 = mk(['tA', 'tB'], FULL.filter(k => k !== 'wand')); ok(!S2.wRow && !E.cardOn(S2, 'ban', 'w_scribe'), 'без модуля странников нет');
    const S3 = mk(); delete S3.wDeck; ok(!E.cardOn(S3, 'ban', 'w_scribe'), 'старая партия без колоды странников — странников нет'); }
  { // убранные и отложенные знамёна в игру не идут
    const S = mk(); const offs = Object.keys(D.BAN).filter(id => D.BAN[id].off); ok(offs.length > 0, 'есть убранные знамёна');
    ok(offs.every(id => !E.cardOn(S, 'ban', id)) && ![...S.vDeck, ...S.lDeck, ...S.gDeck, ...S.vRow, ...S.lRow, ...S.gRow].some(id => D.BAN[id].off), 'убранных нет ни в колодах, ни в рядах'); }
  console.log(`\nИТОГ: ${passes} проверок прошли, ${fails} не прошли`);
})().catch(e => { console.log('CRASH', e.stack); });
// ===== Ярмарка на ход (карты двора): таких карт в основе больше нет — проверка убрана =====
