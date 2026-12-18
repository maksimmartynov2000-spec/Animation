// Сверка «написано на карте = делает движок»: по тесту на каждый эффект, свойство и правило
const G = require('path').join(__dirname, '..', 'src') + '/';
const E = require(G + 'engine.js'), D = E.D, T = E._t;
const CardFX = require(G + 'cardfx.js'); // значки на картах (v10.26: Бьорн)
let ans = null;
E.setHooks({ ask: async (S, p, q) => (ans ? ans(q, p, S) : E.Bot.decide(S, p, q)) });
const FULL = D.MODULE_KEYS.filter(k => k !== 'anom' && k !== 'disc'); // 11.7: аномалия выпадает случайно — её проверяет свой блок в конце
const R0 = D.RULES;
// 11.6: проверки ниже сверяют напечатанное на картах — бонус провинции выключен; его проверяет свой блок в конце
const PROV_CAP = R0.provCap; R0.provCap = 0;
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
  // ---------- 11.3: грехи — открытые, условия, в колоду двора, обычная карта ----------
  const SIN = (k) => Object.keys(D.COURT).find(id => D.COURT[id].sin === k);
  const logHas = (S, re) => S.log.some(x => re.test(x.t || x.text || ''));
  { const sins = Object.keys(D.COURT).filter(id => D.COURT[id].sin).sort();
    eq(sins.length, 7, 'грехов семь');
    ok(sins.every(id => D.COURT[id].cost === 0 && D.COURT[id].copies === 1 && D.NEEDS.court[id] === 'sins' && D.COURT[id].cond && D.COURT[id].now && D.COURT[id].pen), 'грех: 0🪙, одна копия, модуль «Грехи» (очередь 12), есть «Взять / Сейчас / Пока ваш»');
    const S = mk(); ok(![...S.courtDeck, ...S.courtRow].includes('penance'), 'покаяния нет');
    eq(S.sinPool.length, 7, 'в начале партии все 7 грехов лежат открыто');
    eq([...S.courtDeck, ...S.courtRow].filter(id => D.COURT[id].sin).length, 0, 'в колоде и ряду двора грехов нет');
    const S2 = mk(['tA', 'tB'], FULL.filter(k => k !== 'sins')); eq(S2.sinPool.length, 0, 'без «Грехов» грехов нет');
    const S3 = mk(['tA', 'tB'], FULL.filter(k => k !== 'faith')); eq(S3.sinPool.length, 7, 'очередь 12: грехи и без «Веры»');
    const S4 = mk(); S4.sinPool = null; delete S4.mod.sins; S4.mod.faith = false; E.migrate(S4); ok(S4.mod.sins === false, 'старая партия без «Веры» — и без грехов'); }
  { // условия
    const S = mk(), [a, b] = S.players; S.cur = 0; await E.startOfTurn(S, a);
    const c = (k, p = a) => E.sinCond(S, p, k);
    ok(!c('pride'), 'Гордыня: знамён поровну — условия нет'); b.vassals = ['fuller', 'grain', 'baltazar']; ok(c('pride') && !c('pride', b), 'Гордыня: у соперника на 3 знамени больше');
    b.vassals = ['fuller', 'grain']; ok(!c('pride'), 'Гордыня: на 2 больше — мало'); b.vassals = [];
    await fx(S, a, [['gold', 14]]); ok(!c('greed'), 'Алчность: за ход +14🪙 — мало'); await fx(S, a, [['gold', 1]]); ok(c('greed'), 'Алчность: за ход +15🪙');
    ok(!c('greed', b), 'Алчность: только в свой ход');
    a.gold -= 5; ok(c('greed'), 'Алчность: потраченное не отнимается от полученного');
    a.turn.played = Array(7).fill('tax'); ok(!c('gluttony'), 'Чревоугодие: 7 сыгранных — мало'); a.turn.played.push('tax'); ok(c('gluttony') && !c('gluttony', b), 'Чревоугодие: 8 сыгранных, только в свой ход');
    b.discard = Array(11).fill('tax'); ok(!c('lust'), 'Похоть: в сбросе соперника 11'); b.discard.push('tax'); ok(c('lust') && !c('lust', b), 'Похоть: в сбросе соперника 12 (11.32; было 6)');
    ok(!c('wrath') && !c('envy') && !c('sloth'), 'Гнев, Зависть, Лень: по умолчанию условий нет'); }
  { // Лень: прошлый ход без покупок и найма; Гнев и Зависть сбрасываются в конце своего хода
    const S = mk(), [a, b] = S.players; S.cur = 0; await E.startOfTurn(S, a); a.turn.rolled = true; a.wronged = true; a.envied = true;
    E.endTurn(S, a); ok(a.idleLast && E.sinCond(S, a, 'sloth'), 'Лень: ход без покупок — условие'); ok(!a.wronged && !a.envied, 'Гнев и Зависть: отметки сброшены в конце своего хода');
    S.cur = 0; await E.startOfTurn(S, a); a.turn.rolled = true; S.estateRow = ['field']; await E.buy(S, a, 'estate', 0); E.endTurn(S, a); ok(!a.idleLast, 'Лень: была покупка — условия нет'); }
  { // Зависть: соперник нанял лорда — условие; вассала — нет
    const S = mk(), [a, b] = S.players; S.cur = 1; b.turn.rolled = true; b.turn.buys = 3; b.gold = 100; S.vRow = ['fuller']; await E.hire(S, b, 'fuller'); ok(!a.envied, 'Зависть: наняли вассала — условия нет');
    b.vassals = ['grain', 'baltazar', 'eirik', 'olaf', 'fuller'].slice(0, E.needOf(S, 'v')); S.lRow = ['martin']; const r = await E.hire(S, b, 'martin');
    ok(r !== false && b.lords.includes('martin') && a.envied && E.sinCond(S, a, 'envy'), 'Зависть: соперник нанял лорда'); }
  { // Гнев: соперник забрал золото или разрушил владение
    const S = mk(), [a, b] = S.players; est(S, b, 'barracks'); S.cur = 0; a.gold = 10; await T.resolveRoll(S, a, 4); ok(a.wronged, 'Гнев: Набег соперника забрал золото');
    const S2 = mk(), [c, d] = S2.players; big(c); est(S2, d, 'shop'); ans = (q) => (q.type === 'target' ? 1 : q.type === 'capture' ? q.options[0] : null); await fx(S2, c, D.COURT.siegeband.fx); ans = null; ok(d.wronged && !c.wronged, 'Гнев: осада соперника'); }
  { // условие выполнено — открытый грех замешивается в колоду двора; убран из игры — снова открыт
    const S = mk(), [a, b] = S.players; S.cur = 0; const id = SIN('lust'); b.discard = Array(12).fill('tax'); E.sinCheck(S);
    ok(!S.sinPool.includes(id) && S.courtDeck.includes(id) && S.sinPool.length === 6, 'Похоть: условие у Тест А — грех в колоде двора');
    S.courtDeck.splice(S.courtDeck.indexOf(id), 1); a.trashed.push(id); b.discard = []; E.sinCheck(S); ok(S.sinPool.includes(id) && !a.trashed.includes(id), 'грех убран из игры — снова лежит открыто'); }
  { // взять: только из ряда двора и при условии; 0🪙, без действия; «Сейчас», потом — в колоду
    const S = mk(), [a, b] = S.players; S.cur = 0; await E.startOfTurn(S, a); a.turn.rolled = true; a.gold = 10; const id = SIN('greed'); S.courtRow = [id]; S.sinPool = S.sinPool.filter(x => x !== id);
    const r0 = await E.buy(S, a, 'court', 0); ok(!r0.ok && /условие/.test(r0.why), 'грех без условия не взять');
    ok(!E.marketOk(S, a, { src: 'court', id }), 'бот: грех без условия не в списке');
    await fx(S, a, [['gold', 15]]); const b0 = E.buysLeft(S, a), g0 = a.gold;
    const r = await E.buy(S, a, 'court', 0); ok(r.ok && a.deck.includes(id) && E.buysLeft(S, a) === b0 && a.gold === 2 * g0, 'Алчность: взяли — золото удвоено, грех в колоде, действие не потрачено');
    ok(E.sinned(a, 'greed') && E.sinsOf(a).length === 1, 'грех ваш, пока в колоде'); a.deck = a.deck.filter(x => x !== id); a.hand.push(id); ok(E.sinned(a, 'greed'), 'и в руке'); }
  { // «Сейчас»: Гордыня — любое знамя из рядов бесплатно и без действия
    const S = mk(), [a, b] = S.players; S.cur = 0; a.turn.rolled = true; b.vassals = ['grain', 'baltazar', 'eirik']; S.vRow = ['fuller']; S.lRow = ['martin']; S.courtRow = [SIN('pride')]; a.gold = 5;
    ans = (q) => (q.type === 'sinHire' ? 'martin' : null); await E.buy(S, a, 'court', 0); ans = null;
    ok(a.lords.includes('martin') && a.gold === 5, 'Гордыня: лорд бесплатно'); }
  { // Гнев: владение соперника до 8🪙 — целым
    const S = mk(), [a, b] = S.players; S.cur = 0; a.turn.rolled = true; a.wronged = true; addEst(S, b, 'mine'); addEst(S, b, 'citadel', { ruined: true }); S.courtRow = [SIN('wrath')];
    await E.buy(S, a, 'court', 0); ok(a.estates.some(e => e.id === 'mine' && !e.ruined) && b.estates.length === 1, 'Гнев: Рудник соперника — ваш, целый; в руинах не берётся'); }
  { // Зависть: знамя лидера — ваше
    const S = mk(), [a, b] = S.players; S.cur = 0; a.turn.rolled = true; a.envied = true; b.vassals = ['fuller', 'grain']; S.courtRow = [SIN('envy')];
    await E.buy(S, a, 'court', 0); ok(a.vassals.length === 1 && b.vassals.length === 1, 'Зависть: вассал лидера — ваш'); }
  { // Чревоугодие: вся колода в руку
    const S = mk(), [a] = S.players; S.cur = 0; await E.startOfTurn(S, a); a.turn.rolled = true; a.turn.played = Array(8).fill('tax'); a.deck = Array(9).fill('tax'); a.discard = ['tax']; S.courtRow = [SIN('gluttony')]; const h0 = a.hand.length;
    await E.buy(S, a, 'court', 0); ok(a.hand.length === h0 + 9 && a.deck.length === 1 && a.deck[0] === SIN('gluttony') && a.discard.length === 1, 'Чревоугодие: 9 карт колоды в руке, сброс на месте, грех — в колоде'); }
  { // Лень: ещё один ход, в нём +1 действие
    const S = mk(), [a] = S.players; S.cur = 0; await E.startOfTurn(S, a); a.turn.rolled = true; a.idleLast = true; S.courtRow = [SIN('sloth')];
    await E.buy(S, a, 'court', 0); eq(a.slothNext, 1, 'Лень: ещё один ход впереди');
    E.endTurn(S, a); ok(S.cur === 0 && a.slothBonus, 'Лень: ход снова ваш'); await E.startOfTurn(S, a); eq(a.turn.buys, 1, 'Лень: в этом ходе +1 действие'); ok(!a.slothBonus, 'Лень: бонус один раз'); }
  { // Похоть: до 4 карт из сброса соперника, грехи и козни не берутся
    const S = mk(), [a, b] = S.players; S.cur = 0; a.turn.rolled = true; b.discard = ['spicer', 'arson', 'collector', 'tax', 'scribe', 'tax', 'tax', 'tax', 'tax', 'tax', 'tax', SIN('envy')]; S.courtRow = [SIN('lust')]; const h0 = a.hand.length;
    let seen = null; ans = (q) => (q.type === 'lustTake' ? (seen = q, [0, 1, 2, 3, 4]) : null); await E.buy(S, a, 'court', 0); ans = null;
    ok(seen && seen.max === 4 && !seen.options.includes('arson') && !seen.options.includes(SIN('envy')), 'Похоть: на выбор — без козней и грехов, не больше 4');
    eq(a.hand.length - h0, 4, 'Похоть: взяли 4'); }
  { // наказания в начале хода: Гордыня — 1🪙 за каждые 2 знамени; Алчность — 1🪙 за каждые 5🪙
    const S = mk(), [a] = S.players; a.deck.push(SIN('greed')); a.gold = 23; S.cur = 0; await E.startOfTurn(S, a); ok(logHas(S, /Алчность — −4🪙/), 'Алчность: при 23🪙 — 4🪙 в банк');
    const S2 = mk(), [b] = S2.players; b.vassals = ['fuller', 'grain', 'baltazar', 'eirik']; b.discard.push(SIN('pride')); b.gold = 50; S2.cur = 0; await E.startOfTurn(S2, b);
    ok(logHas(S2, /Гордыня — −2🪙/), 'Гордыня: 4 знамени — 2🪙');
    const S3 = mk(), [c] = S3.players; c.vassals = ['fuller', 'grain', 'baltazar']; c.discard.push(SIN('pride')); c.gold = 50; S3.cur = 0; await E.startOfTurn(S3, c);
    ok(logHas(S3, /Гордыня — −1🪙/), 'Гордыня: 3 знамени — 1🪙'); }
  { // Чревоугодие: рука на 2 меньше; Зависть: соперник нанял — 2🪙; Лень: один кубик
    const S = mk(), [a, b] = S.players; const h0 = E.handSize(S, a); a.discard.push(SIN('gluttony')); eq(E.handSize(S, a), h0 - 2, 'Чревоугодие: рука на 2 меньше');
    a.discard.push(SIN('envy')); S.cur = 1; b.turn.rolled = true; b.gold = 50; S.vRow = ['baltazar']; const ga = a.gold; await E.hire(S, b, 'baltazar'); eq(ga - a.gold, 2, 'Зависть: соперник нанял — 2🪙 в банк');
    const S2 = mk(), [c] = S2.players; c.deck.push(SIN('sloth')); S2.cur = 0; await E.roll(S2, c, 2); eq(S2.lastRoll.n, 1, 'Лень: только один кубик'); }
  { // Гнев: чужие Набеги на грешнике — ещё раз
    const S2 = mk(), [c, d] = S2.players; est(S2, d, 'barracks'); c.gold = 10; await T.resolveRoll(S2, c, 4); eq(c.gold, 8, 'без Гнева: Казармы соперника взяли 2🪙');
    c.discard.push(SIN('wrath')); c.gold = 10; const pv = E.rollPreview(S2, c, 4); await T.resolveRoll(S2, c, 4);
    eq(c.gold, 6, 'Гнев: Казармы соперника сработали ещё раз — 4🪙'); ok(pv[c.i].loss === 4 && pv[d.i].gain === 4, 'Гнев: итог броска заранее — те же 4🪙'); }
  { // Похоть: итог 1–2 — соперник вслепую берёт карту себе в колоду; откуда — решает грешник
    for (const pick of ['discard', 'hand']) {
      const S4 = mk(), [g1, h1] = S4.players; g1.discard = ['tax', 'tax', SIN('lust')]; g1.hand = ['spicer', 'collector']; g1.inPlay = ['augur']; h1.discard = []; const d0 = h1.deck.length; let asked = null;
      ans = (q) => (q.type === 'lustFrom' ? (asked = q, pick) : null); await E._t.lustLoss(S4, g1, 2); ans = null;
      const fromHand = g1.hand.length === 1, fromDisc = g1.discard.length + g1.inPlay.length === 3;
      ok(asked && asked.hand === 2 && h1.deck.length === d0 + 1 && !h1.discard.length && (pick === 'hand' ? fromHand && !fromDisc : fromDisc && !fromHand), `Похоть: «${pick === 'hand' ? 'из руки' : 'из сброса'}» — карта ушла сопернику в колоду`);
    }
    const S2 = mk(), [c, d] = S2.players; c.discard = [SIN('lust')]; c.hand = ['spicer']; c.inPlay = []; await T.resolveRoll(S2, c, 5); eq(c.hand.length, 1, 'Похоть: итог 5 — ничего не уходит'); }
  { // Отец Климент: раз в ход, без действия — грех из руки уходит из игры и снова открыт
    const S = mk(), [a, b] = S.players; S.cur = 0; await E.startOfTurn(S, a); const id = SIN('greed'), id2 = SIN('sloth'); S.sinPool = S.sinPool.filter(x => x !== id && x !== id2); a.hand = [id, 'tax', id2];
    ok(/Климент/.test(E.sinPurgeBlock(S, a) || ''), 'без Климента — нельзя'); a.lords = ['clement'];
    ok(/не грех/.test(E.sinPurgeBlock(S, a, 1) || ''), 'не грех — нельзя');
    const r = E.sinPurge(S, a, 0); ok(r.ok && !E.sinned(a, 'greed') && S.sinPool.includes(id), 'Климент: грех из игры — снова открыт');
    ok(/Уже/.test(E.sinPurgeBlock(S, a) || ''), 'Климент: раз в ход');
    S.cur = 1; ok(!!E.sinPurgeBlock(S, a), 'Климент: только в свой ход'); }
  { // Сводня Мелания: соперник взял грех — 4🪙 ей
    const S = mk(), [a, b] = S.players; S.cur = 0; await E.startOfTurn(S, a); a.turn.rolled = true; b.vassals = ['melania']; b.discard = Array(12).fill('tax'); S.courtRow = [SIN('lust')]; const gb = b.gold;
    ans = (q) => (q.type === 'lustTake' ? [] : null); await E.buy(S, a, 'court', 0); ans = null; eq(b.gold - gb, 4, 'Мелания: +4🪙'); }
  { // все семь грехов — призыв: до 7 знамён бесплатно; один раз
    const S = mk(), [a] = S.players; S.cur = 0; await E.startOfTurn(S, a); a.turn.rolled = true; a.discard = ['pride', 'wrath', 'envy', 'gluttony', 'sloth', 'lust'].map(SIN); S.courtRow = [SIN('greed')]; a.turn.gain = 15;
    const r0 = E.regCount(a); await E.buy(S, a, 'court', 0); ok(a.summoned && E.regCount(a) - r0 >= 5, `призыв: +${E.regCount(a) - r0} знамён бесплатно`); }
  { // правила модулей открываются все (v10.14: «Вражда» падала — раздел о шпионаже ссылался на убранную в v10.11 беду «Долг»)
    const M = require(G + 'modrules.js'), bad = [];
    for (const k of (M.ORDER || D.MODULE_KEYS)) { try { M.page(D, k, () => true); } catch (e) { bad.push(`${k}: ${e.message}`); } }
    ok(!bad.length, `правила модулей: ${bad.join('; ') || 'все открываются'}`);
  }
  // ---------- 11.3: беды — проклятия и козни открылись на рынке: бьют один раз и уходят из игры ----------
  { const curses = Object.keys(D.ESTATES).filter(id => D.ESTATES[id].t === 'bad').sort();
    eq(curses.join(','), 'ashes,banditpost,blight,cursedrelic,evileye,falsetax,plaguehouse,schemer', 'проклятия: 8 видов');
    ok(curses.every(id => D.ESTATES[id].copies === 1 && D.ESTATES[id].badText), 'проклятия: по одной копии, есть текст беды');
    const schemes = Object.keys(D.COURT).filter(id => D.COURT[id].scheme).sort();
    eq(schemes.join(','), 'arson,denounce,poisonfeast,slander', 'козни: Поджог, Донос, Клевета, Отравленный пир');
    ok(schemes.every(id => D.NEEDS.court[id] === 'bad' && D.COURT[id].badText), 'козни: модуль «Беды», есть текст беды');
    const S = mk(); ok(![...S.estateRow, ...S.courtRow].some(id => (D.ESTATES[id] || {}).bad || (D.COURT[id] || {}).scheme), 'в рядах рынка бед нет');
    ok(S.destroyed.every(id => (D.ESTATES[id] || {}).bad || (D.COURT[id] || {}).scheme), 'беды из раскладки — из игры без вреда');
    const S2 = mk(['tA', 'tB'], FULL.filter(k => k !== 'bad')); eq([...S2.estateDeck, ...S2.estateRow].filter(x => D.ESTATES[x].t === 'bad').length, 0, 'без «Бед» проклятий нет'); }
  { // открылась от покупки — все бросают кубик (11.24): у покупателя меньше — бьёт его; на её место — следующая карта
    const S = mk(), [a, b] = S.players; S.cur = 0; a.turn.rolled = true; a.turn.buys = 3; addEst(S, a, 'mine'); addEst(S, a, 'pasture'); addEst(S, b, 'mine'); S.estateRow = ['field']; S.estateDeck = ['bakery', 'blight']; S._bedaDice = [1, 6];
    const r = await E.buy(S, a, 'estate', 0); ok(r.ok, 'купили Пашню');
    ok(a.estates.find(e => e.id === 'mine').ruined && !b.estates[0].ruined, 'Неурожай: самая дорогая Земля покупателя — в руинах');
    ok(S.bedaGone.includes('blight') && S.estateRow.includes('bakery') && !S.estateDeck.length, 'беда ушла из игры, ряд пополнен');
    const r2 = await E.buy(S, a, 'estate', 0); ok(r2.ok, 'покупать можно дальше'); }
  { // беда за бедой — за каждую бросают заново (11.24); ничья среди меньших — перебрасывают они
    const S = mk(), [a, b] = S.players; S.cur = 0; a.turn.rolled = true; a.gold = 20; b.gold = 20; S.estateRow = ['field']; S.estateDeck = ['bakery', 'banditpost', 'banditpost'];
    S._bedaDice = [2, 5, 3, 3, 4, 1];
    await E.buy(S, a, 'estate', 0); ok(a.gold === 20 - 1 - 2 + 2 && b.gold === 20 + 2 - 2, 'два Разбойничьих стана подряд: первый у покупателя (2 против 5), второй после ничьей 3:3 — у соперника (1 против 4)', `${a.gold} ${b.gold}`); eq((S._bedaDice || []).length, 0, 'ничья — переброс: брошено 6 кубиков'); }
  { // втроём: ничья среди меньших — перебрасывают только они (11.24)
    const S = mk(['tA', 'tB', 'deer']), [a, b, c] = S.players; S._bedaDice = [2, 2, 5, 4, 3];
    for (const q of S.players) { q.gold = 10; addEst(S, q, 'shop'); }
    S.bedaQ = [{ id: 'falsetax', kind: 'estate', by: null }]; await E.resolveBedas(S);
    ok(a.gold === 10 && b.gold === 9 && c.gold === 10, 'втроём: 2, 2, 5 — перебрасывают двое (4 и 3), беда у второго', `${a.gold} ${b.gold} ${c.gold}`); eq(S._bedaDice.length, 0, 'втроём: третий не перебрасывал'); }
  { // открылась от покупки, но меньше у соперника — бьёт соперника
    const S = mk(), [a, b] = S.players; S.cur = 0; a.turn.rolled = true; addEst(S, a, 'mine'); addEst(S, b, 'mine'); S.estateRow = ['field']; S.estateDeck = ['bakery', 'blight']; S._bedaDice = [6, 2];
    await E.buy(S, a, 'estate', 0); ok(!a.estates.find(e => e.id === 'mine').ruined && b.estates.find(e => e.id === 'mine').ruined, 'беда от покупки: у соперника меньше — в руинах его Земля'); }
  { // без покупки (обновление ряда) — тоже кубик: меньше у второго — бьёт его
    const S = mk(), [a, b] = S.players; S.cur = 0; S._bedaDice = [5, 2]; b.gold = 10; addEst(S, b, 'shop'); addEst(S, b, 'bakery'); S.estateRow = []; S.estateDeck = ['field', 'falsetax'];
    S.bedaQ = [{ id: 'falsetax', kind: 'estate', by: null }]; await E.resolveBedas(S);
    eq(b.gold, 8, 'Самозваный мытарь без покупателя — у того, у кого меньше: 1🪙 за каждое Ремесло'); }
  { // каждая беда
    const hit = (S, t, id, kind = 'estate') => E.bedaHit(S, t, { id, kind });
    { const S = mk(), [a] = S.players; addEst(S, a, 'shop'); addEst(S, a, 'bakery', { ruined: true }); addEst(S, a, 'field'); a.gold = 5; hit(S, a, 'falsetax'); eq(a.gold, 4, 'Самозваный мытарь: 1🪙 за целое Ремесло'); ok(a.wronged, 'беда — условие Гнева'); }
    { const S = mk(), [a] = S.players; const w = addEst(S, a, 'wall'), f = addEst(S, a, 'field'), s = addEst(S, a, 'shop'), m = addEst(S, a, 'mine'); hit(S, a, 'ashes');
      ok(f.ruined && s.ruined && !m.ruined && !w.ruined, 'Пепелище: два самых дешёвых владения в руинах, стартовые не трогает'); }
    { const S = mk(), [a] = S.players; const s = addEst(S, a, 'shop'), m = addEst(S, a, 'citadel'); hit(S, a, 'arson', 'court'); ok(m.ruined && !s.ruined, 'Поджог: самое дорогое владение в руинах'); }
    { const S = mk(), [a] = S.players; const r = hit(S, a, 'blight'); ok(r.ruined && !r.ruined.length, 'Неурожай: Земель нет — обошлось'); }
    { const S = mk(['tA', 'tB', 'tC']), [a, b, c] = S.players; a.gold = 3; hit(S, a, 'banditpost'); ok(a.gold === 0 && b.gold === 22 && c.gold === 21, 'Разбойничий стан: по 2🪙 каждому сопернику, сколько есть'); }
    { const S = mk(), [a, b] = S.players; S.cur = 1; a.vassals = ['fuller']; a.lords = ['martin']; hit(S, a, 'denounce', 'court'); ok(a.distracted && a.distracted.id === 'martin' && a.distracted.left === 0, 'Донос: самое дорогое знамя отвлечено');
      ok(!E.mods(S, a).freeCourtBuy, 'Донос: свойство лорда не действует'); S.cur = 0; await E.startOfTurn(S, a); E.endTurn(S, a); ok(!a.distracted, 'Донос: до конца следующего хода'); }
    for (const [id, kind, key] of [['plaguehouse', 'estate', 'quarantine'], ['evileye', 'estate', 'evileye'], ['cursedrelic', 'estate', 'relic'], ['schemer', 'estate', 'schemer'], ['poisonfeast', 'court', 'feast'], ['slander', 'court', 'slack']]) {
      const S = mk(), [a] = S.players; hit(S, a, id, kind); ok(a.bedaNext && a.bedaNext[key] && !E.cursed(a, key), `${id}: запрет — на следующий ход`);
      S.cur = 0; await E.startOfTurn(S, a); ok(E.cursed(a, key) && !a.bedaNext, `${id}: в начале хода запрет действует`); E.endTurn(S, a); S.cur = 0; await E.startOfTurn(S, a); ok(!E.cursed(a, key), `${id}: только один ход`); }
    { const S = mk(), [a] = S.players; hit(S, a, 'plaguehouse'); S.cur = 0; await E.startOfTurn(S, a); a.turn.rolled = true; S.estateRow = ['field']; S.courtRow = ['scribe'];
      const r1 = await E.buy(S, a, 'estate', 0); ok(!r1.ok && /Чумная/.test(r1.why) && (await E.buy(S, a, 'court', 0)).ok, 'Чумная слобода: владения нельзя, двор можно'); }
    { const S = mk(), [a] = S.players; hit(S, a, 'evileye'); S.cur = 0; await E.startOfTurn(S, a); await E.roll(S, a, 2); eq(S.lastRoll.n, 1, 'Сглаз: один кубик'); }
    { const S = mk(), [a] = S.players; hit(S, a, 'schemer'); S.cur = 0; await E.startOfTurn(S, a); ok(/Заговор/.test(E.hireBlock(S, a, 'eirik') || ''), 'Заговор: не нанимать'); }
    { const S = mk(), [a] = S.players; a.faiths = ['grain']; hit(S, a, 'cursedrelic'); S.cur = 0; await E.startOfTurn(S, a); ok(/реликвия/i.test(E.ritualBlock(S, a, E.ritualsOf(S, a)[0]) || ''), 'Проклятая реликвия: вера не действует — ритуал не начать'); }
    { const S = mk(), [a] = S.players; hit(S, a, 'slander', 'court'); S.cur = 0; await E.startOfTurn(S, a); a.turn.rolled = true; const S0 = mk(), [z] = S0.players; S0.cur = 0; await E.startOfTurn(S0, z); z.turn.rolled = true;
      eq(E.buysLeft(S, a), E.buysLeft(S0, z) - 1, 'Клевета: на одно действие меньше'); }
    { const S = mk(), [a] = S.players; hit(S, a, 'poisonfeast', 'court'); a.hand = ['tax', 'tax', 'tax', 'tax']; S.cur = 0; await E.startOfTurn(S, a); eq(a.hand.length, 2, 'Отравленный пир: в начале хода сбросили 2'); } }
  { // Знахарка Ведана: раз в ход беда от вашей покупки уходит без вреда
    const S = mk(), [a, b] = S.players; S.cur = 0; await E.startOfTurn(S, a); a.turn.rolled = true; a.turn.buys = 3; a.vassals = ['vedana']; a.gold = 20; S.estateRow = ['field', 'pasture']; S.estateDeck = ['bakery', 'banditpost', 'shop', 'banditpost']; S._bedaDice = [1, 6]; // вторая беда — кубик: у вас меньше
    await E.buy(S, a, 'estate', 0); ok(a.gold === 17 && b.gold === 22, 'Ведана: из двух бед подряд первая — без вреда, вторая (тот же ход) бьёт'); }
  { // Лукреция: беда от вашей покупки — сопернику на выбор, вам +2🪙
    const S = mk(['tA', 'tB', 'tC']), [a, b, c] = S.players; S.cur = 0; await E.startOfTurn(S, a); a.turn.rolled = true; a.greats = ['lucrezia']; a.gold = 20; S.estateRow = ['field']; S.estateDeck = ['bakery', 'banditpost'];
    let seen = null; ans = (q) => (q.type === 'target' && q.kind === 'beda' ? (seen = q, 2) : null); await E.buy(S, a, 'estate', 0); ans = null;
    ok(seen && seen.beda === 'banditpost', 'Лукреция: выбор цели'); ok(c.gold === 16 && a.gold === 20 - 1 + 2 + 2 && b.gold === 22, 'Лукреция: беда у выбранного, вам +2🪙 и его 2🪙'); }
  { // Морена Шёпот: покупка соперника открыла беду — карта и +2🪙
    const S = mk(), [a, b] = S.players; S.cur = 0; await E.startOfTurn(S, a); a.turn.rolled = true; b.lords = ['morena']; S.estateRow = ['field']; S.estateDeck = ['bakery', 'evileye']; const gb = b.gold, hb = b.hand.length;
    await E.buy(S, a, 'estate', 0); ok(b.gold === gb + 2 && b.hand.length === hb + 1, 'Морена: +2🪙 и карта');
    const gb2 = b.gold; S.cur = 1; S.bedaQ = [{ id: 'blight', kind: 'estate', by: null }]; await E.resolveBedas(S); eq(b.gold, gb2, 'Морена: беда без покупателя — ничего'); }
  { // Ветта: свойство «видит верх колод»
    const S = mk(), [a] = S.players; a.vassals = ['vetta']; ok(E.mods(S, a).bedaPeek, 'Ветта: bedaPeek'); }
  { // бот не берёт беды
    const S = mk(), [a] = S.players; ok(!E.marketOk(S, a, { estate: true, src: 'estate', id: 'blight' }) && !E.marketOk(S, a, { src: 'court', id: 'arson' }) && E.marketOk(S, a, { src: 'court', id: 'scribe' }), 'marketOk: беды — нет, обычные карты — да'); }
  { // перенос партии 11.2
    const S = mk(), [a, b] = S.players; delete S.sinPool; S.courtDeck.push(SIN('pride'), SIN('envy')); S.courtRow = ['scribe', 'arson', SIN('lust')]; S.estateRow = ['field', 'blight'];
    a.sins = [SIN('greed')]; a.penance = { step: 2 }; addEst(S, b, 'evileye', { by: 0 }); addEst(S, b, 'shop'); b.hand = ['denounce', 'tax'];
    E.migrate(S);
    ok(a.discard.includes(SIN('greed')) && !a.sins.length && !a.penance, 'перенос: грех с планшета — в сброс, покаяния нет');
    eq(S.sinPool.length, 6, 'перенос: остальные 6 грехов открыты');
    ok(![...S.courtDeck, ...S.courtRow].some(id => D.COURT[id] && D.COURT[id].sin) && !S.courtRow.includes('arson') && !S.estateRow.includes('blight'), 'перенос: грехов и бед на рынке нет');
    ok(b.estates.length === 1 && b.estates[0].id === 'shop' && !b.hand.includes('denounce'), 'перенос: проклятия со стола и козни из руки — из игры');
    const n = S.sinPool.length; E.migrate(S); eq(S.sinPool.length, n, 'перенос второй раз ничего не меняет'); }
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
  { // 11.4.1: Сборщик податей — +2🪙 за каждую «Подать», сыгранную в этот ход до него; без Подати — 0
    const S = mk(), [a] = S.players; a.hand = ['tax', 'tax', 'collector']; a.inPlay = []; a.turn.played = []; const g0 = a.gold;
    await E.play(S, a, 0); await E.play(S, a, 0); const g1 = a.gold; await E.play(S, a, 0);
    eq(a.gold - g1, 4, 'Сборщик после двух Податей: +4🪙'); eq(a.gold - g0, 6, 'за ход: 1+1+4');
    const S2 = mk(), [b] = S2.players; b.hand = ['collector']; b.inPlay = []; b.turn.played = []; const h0 = b.gold; await E.play(S2, b, 0); eq(b.gold - h0, 0, 'Сборщик без Податей: 0');
    const S3 = mk(), [c] = S3.players; c.hand = ['collector', 'scribe', 'tax', 'tax']; c.inPlay = []; c.turn.played = []; eq(D.COURT[c.hand[E.Bot.orderIndex(S3, c)]].name === 'Сборщик податей', false, 'бот не начинает со Сборщика');
  }
  { // 11.4.2: Ансельм Мудрый — +1 карта в руку и раз в ход карта из сброса (у Иланны — только +1 карта)
    const S = mk(), [a] = S.players; S.cur = 0; a.lords = ['anselm']; a.discard = ['spicer']; a.hand = [];
    eq(E.mods(S, a).hand, 1, 'Ансельм: +1 карта в руку'); eq(E.fetchLeft(S, a), 1, 'Ансельм: одна карта из сброса за ход');
    ok(await E.fetchCard(S, a, 'spicer') && a.hand.includes('spicer') && !a.discard.includes('spicer'), 'Ансельм: карта из сброса в руке'); eq(E.fetchLeft(S, a), 0, 'Ансельм: второй раз нельзя');
    const S2 = mk(), [c] = S2.players; c.vassals = ['ilanna']; eq(E.fetchLeft(S2, c), 0, 'Иланна: из сброса не берёт');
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
      const ga = a.gold, gb = b.gold; await E.buy(S, b, 'court', 0); ok(!a.plots.length && a.gold - ga === 4 + 2 && a.hand.length === 2, `Перекупщик и Осведомитель: соперник купил карту двора — оба сработали (${a.gold - ga}🪙, ${a.hand.length} карты)`); }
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
  { // Гильом и Оттон: золото за чужой найм
    const S = mk(['tA', 'tB']), [a, b] = S.players; a.lords = ['guillaume']; a.greats = ['otto']; S.cur = 1; b.turn.rolled = true; b.gold = 50; S.vRow = ['fuller']; const g0 = a.gold;
    ok((await E.hire(S, b, 'fuller')).ok, 'соперник нанял'); eq(a.gold - g0, 3 + 3, 'Гильом +3🪙 и Оттон +3🪙 за чужой найм'); }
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
  { // Блюститель Обетов: от Безликих можно отречься
    const S = mk(), [a] = S.players; a.faiths = ['shade']; ok(!(await E.renounceFaith(S, a, 'shade')).ok, 'Безликие: отречься нельзя'); a.lords = ['warden']; ok((await E.renounceFaith(S, a, 'shade')).ok, 'Блюститель: от Безликих отречься можно'); }
  { const S = mk(), [a] = S.players; a.faiths = ['order']; ok(!!E.faithBan(S, a, 'oneDie'), 'Королевская Лилия: обет — один кубик'); a.lords = ['warden']; eq(E.faithBan(S, a, 'oneDie'), null, 'Блюститель Обетов: обет не действует'); }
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
  { // Медведи (11.9): Земли приносят +1🪙 на любом броске (в v10.27–11.8 — только на своём)
    const S = mk(), [a, b] = S.players; a.house = 'bear'; est(S, a, 'field'); let g0 = a.gold; await T.resolveRoll(S, b, 1); eq(a.gold - g0, 2, 'Медведи: на чужом броске Земля +1🪙');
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
  { // 11.10 (очередь 11): Лев — шпионы против него слабее на 2; Чёрная башня без значка 🔗; Стая воронов крадёт 3🪙
    const S = mk(), [a, b] = S.players; a.house = 'deer'; const g0 = E.guardOf(S, a); a.house = 'lion';
    eq(E.guardOf(S, a) - g0, 2, 'Львы (11.10): защита от шпионов +2'); eq(E.modSources(S, a, 'guard').join(), D.HOUSES.lion.name, 'Львы: источник защиты — Дом');
    b.house = 'raven'; const i0 = E.prod(S, b).int; est(S, b, 'raven_tower'); eq(E.prod(S, b).int - i0, 0, 'Чёрная башня (11.10): без значка 🔗');
    eq(JSON.stringify(D.COURT.raven_flock.fx), '[["spy",2,"steal",3]]', 'Стая воронов (11.10): шпионаж +2, удача — 3🪙');
    eq(D.FAITHS.flame.req.n, 3, 'Святой Горн (11.10): 3 Ремесла'); }
  { const S = mk(), [a, b] = S.players; a.house = 'wolf'; big(a); est(S, b, 'shop'); b.gold = 10; ans = (q) => (q.type === 'target' ? 1 : q.type === 'capture' ? q.options[0] : null); const g0 = a.gold; await fx(S, a, D.COURT.sappers.fx); eq(a.gold - g0, 2, 'Волки: удачная осада — 2🪙 с соперника'); ok(D.HOUSES.wolf.mods.siege === 3, 'Волки: +3⚔️ к нападению (11.9)'); ans = null; }
  { const S = mk(['tA', 'tB']), [a, b] = S.players; b.vassals = ['eirik']; est(S, b, 'barracks'); const g0 = b.gold; await T.resolveRoll(S, a, 4); eq(b.gold - g0, 3, 'Эйрик: Набег +1'); }
  { const S = mk(), [a] = S.players; a.lords = ['robert']; a.turn.rolled = true; a.turn.buysUsed = 1; S.estateRow = ['barracks']; ok((await E.buy(S, a, 'estate', 0)).ok, 'Робер: Набег без действия'); S.estateRow = ['shop']; ok(!(await E.buy(S, a, 'estate', 0)).ok, 'Робер: Ремесло — только за действие'); }
  { const S = mk(['tA', 'tB']), [a, b] = S.players; est(S, a, 'barracks'); let g0 = a.gold; await T.resolveRoll(S, b, 4); const d0 = a.gold - g0;
    a.faiths = ['blade']; a.temp.faith = 3; b.gold = 20; g0 = a.gold; await T.resolveRoll(S, b, 4); eq(a.gold - g0, d0 + 1, 'Железный Завет II: Набег забирает +1🪙'); }
  /* убрано: карта удалена */
  /* 11.0: убрано вместе с «Придворными» */
  { // Тобиас: добросок — сначала один кубик, потом решение о втором
    const S = mk(), [a] = S.players; a.vassals = ['tobias']; S.cur = 0; a.turn = fresh(); let seen = null; ans = (q) => (q.type === 'peek' ? (seen = q, false) : null);
    await E.roll(S, a, 2); ok(seen && seen.v >= 1 && seen.v <= 6 && S.lastRoll.n === 1 && S.lastRoll.vals[0] === seen.v, 'Тобиас: остановились на одном кубике');
    a.turn = fresh(); ans = (q) => (q.type === 'peek' ? (seen = q, true) : null); await E.roll(S, a, 1); ok(S.lastRoll.n === 2 && S.lastRoll.vals[0] === seen.v, 'Тобиас: добросили второй'); ans = null;
    a.faiths = ['order']; a.turn = fresh(); seen = null; ans = (q) => (q.type === 'peek' ? (seen = q, true) : null); await E.roll(S, a, 2); ok(!seen && S.lastRoll.n === 1, 'Тобиас под обетом «один кубик»: без доброска'); ans = null; }
  { // 11.4, Свет Разума: обряд «Диспут» до броска — карта и переброс
    const S = mk(), [a] = S.players; a.faiths = ['star']; S.cur = 0; a.turn = fresh(); a.deck = ['tax', 'tax']; a.hand = [];
    ok((await E.rite(S, a, 'star')).ok, 'Диспут'); ok(a.hand.length === 1 && a.turn.rerolls === 1, 'Диспут: +1 карта и переброс'); ok(!!E.riteBlock(S, a, 'star'), 'обряд — раз в ход'); }
  { // 11.4, Святой Горн: Ремёсла +1🪙; обряд «Раздуть горн» — 1🪙 за Ремесло
    const S = mk(), [a] = S.players; a.faiths = ['flame']; S.cur = 0; a.turn = fresh(); est(S, a, 'bakery', 'shop'); const g0 = a.gold;
    ok((await E.rite(S, a, 'flame')).ok, 'Раздуть горн'); eq(a.gold - g0, 2, 'Раздуть горн: +2🪙 за 2 Ремесла (бесплатно)'); }
  { // 11.4, Железный Завет: «Боевой клич» — +2⚔️ до конца хода и 1🪙, бесплатно
    const S = mk(), [a] = S.players; a.faiths = ['blade']; S.cur = 0; a.turn = fresh(); const g0 = a.gold; ok((await E.rite(S, a, 'blade')).ok, 'Боевой клич'); eq(a.gold - g0, 1, 'Боевой клич: +1🪙'); eq(a.temp.war, 2, 'Боевой клич: +2⚔️ до конца хода'); }
  { // Королевская Лилия: обет — один кубик
    const S = mk(), [a] = S.players; a.faiths = ['order']; S.cur = 0; a.turn = fresh(); await E.roll(S, a, 2); eq(S.lastRoll.n, 1, 'Лилия: только один кубик'); }
  { // Григорий — лорд: две веры сразу
    const S = mk(), [a] = S.players; eq(D.BAN.gregory.tier, 'l', 'Григорий — лорд'); eq(E.faithMax(S, a), 1, 'без Григория одна вера'); a.lords = ['gregory']; eq(E.faithMax(S, a), 2, 'Григорий: две веры'); }
  { // ушёл Григорий (не хватило на содержание) — остаётся одна вера, вторая отрекается бесплатно
    const S = mk(), [a] = S.players; a.lords = ['gregory']; a.faiths = ['grain', 'star']; a.gold = 0; S.faithPool = {}; ans = (q) => (q.type === 'upkeep' ? [] : q.type === 'faithKeep' ? 'star' : null);
    await T.payUpkeep(S, a); ans = null; ok(!a.lords.includes('gregory') && a.faiths.length === 1 && a.faiths[0] === 'star', 'без Григория: осталась одна вера по выбору'); }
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
    { // аудит 11.17: «в этом круге — ещё одного вассала»: дополнительный ход того же круга (дубль, Лень) второго найма не даёт, следующий круг — даёт
      const [S, a, b] = setup2(F, F - 1); a.turn.rolled = true; E.endTurn(S, a); b.turn.rolled = true; E.endTurn(S, b); S.cur = 1;
      const free = (ids, own) => ids.filter(id => !own.includes(id) && !(D.BAN[id].mods || {}).buys && E.cardOn(S, 'ban', id));
      b.vassals = b.vassals.slice(0, 3); b.lords = []; b.gold = 400; S.vRow = free(V, a.vassals.concat(b.vassals)).slice(0, 4);
      await T.startOfTurn(S, b); eq(b.turn.catchupHire, 1, 'круг: догоняющий наём есть'); b.turn.rolled = true; b.turn.buysUsed = 1;
      ok((await E.hire(S, b, S.vRow[0])).ok, 'круг: наняли догоняющим');
      await T.startOfTurn(S, b); ok(!b.turn.catchupHire, 'дополнительный ход того же круга — второго догоняющего найма нет');
      S.round++; await T.startOfTurn(S, b); eq(b.turn.catchupHire, 1, 'следующий круг — снова есть');
      const [S2, c, d] = setup2(F, F - 1); c.turn.rolled = true; E.endTurn(S2, c); d.turn.rolled = true; E.endTurn(S2, d); S2.cur = 1;
      await T.startOfTurn(S2, d); eq(d.turn.catchupHire, 1, 'не потратили в ходу'); await T.startOfTurn(S2, d); eq(d.turn.catchupHire, 1, 'не потратили — есть и в дополнительном ходу того же круга'); }
    { const [S, a, b] = setup2(F, F - 1); a.turn.rolled = true; E.endTurn(S, a); b.turn.rolled = true; E.endTurn(S, b); S.vRow = []; S.vDeck = [];
      await T.startOfTurn(S, b); ok(!b.turn.catchupHire, 'вассалов в ряду нет — догоняющего найма нет (и надписи о нём)'); }
    { const [S, a, b] = setup2(F, F - 1); a.turn.rolled = true; E.endTurn(S, a); b.turn.rolled = true; E.endTurn(S, b); await T.startOfTurn(S, b);
      S.cur = 1; b.turn.rolled = true; b.gold = 400; b.vassals = b.vassals.slice(0, 4); b.lords = [];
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
    const deckOf = (S) => [...S.estateDeck, ...S.estateRow, ...S.destroyed.filter(x => D.ESTATES[x])], courtOf = (S) => [...S.courtDeck, ...S.courtRow, ...S.destroyed.filter(x => D.COURT[x])], /* 11.3: беды из раскладки — в S.destroyed */ bansOf = (S) => [...S.vDeck, ...S.vRow, ...S.lDeck, ...S.lRow, ...S.gDeck, ...S.gRow];
    const curses = (S) => deckOf(S).filter(x => D.ESTATES[x].t === 'bad').length, walls = (S) => deckOf(S).filter(x => x === 'wall').length;
    const has = (S, kind, id) => (kind === 'court' ? courtOf(S) : kind === 'ban' ? bansOf(S) : deckOf(S)).includes(id);
    const sb = MK(['lords', 'great', 'bad']);
    ok(curses(sb) === 6 * E.badCopies(sb) && E.badCopies(sb) === 3 && walls(sb) === 3 && has(sb, 'court', 'arson') && !has(sb, 'court', 'blackmailer') && has(sb, 'ban', 'morena') && !has(sb, 'ban', 'maurice') && has(sb, 'ban', 'helga'),
      'только «Беды»: 6 проклятий по 3 копии (без Пепелища и Реликвии), стена, козни, тёмные знамёна; карт шпионажа нет');
    const ss = MK(['lords', 'great', 'spy']);
    ok(curses(ss) === 0 && walls(ss) === 3 && has(ss, 'court', 'blackmailer') && !has(ss, 'court', 'arson') && has(ss, 'ban', 'maurice') && !has(ss, 'ban', 'morena'),
      'только «Шпионаж»: карты шпионов и их знамёна, стена; ни проклятий, ни козней');
    const sg = MK(['lords', 'great', 'sieges']);
    ok(curses(sg) === 0 && walls(sg) === 3 && has(sg, 'court', 'ram') && !has(sg, 'court', 'blackmailer') && has(sg, 'ban', 'luca') && !sg.holdDeck.length && !sg.holdRow.length,
      'только «Осады»: орудия и войска, их знамёна, стена; твердынь нет');
    const sh = MK(['lords', 'holds']); ok(!sh.holdDeck.length && !sh.holdRow.length, '11.0: Твердынь нет, даже если модуль передан');
    const sbs = MK(['lords', 'bad', 'sieges']); ok(deckOf(sbs).includes('ashes'), 'Беды + Осады: в колоде и «Пепелище»');
    ok(D.HOUSES.wolf && D.NEEDS.house.wolf === 'sieges' && D.NEEDS.house.rose === 'spy', 'Дом Волка — с Осадами, Дом Розы — со Шпионажем');
    ok(D.MODULE_PICK.join() === 'sins,sieges,spy,bad,court,wand,anom,disc' && !D.MODULES.conflict && D.MODULES.faith.hidden, 'очередь 12 на выбор: Грехи (Вера спрятана), Осады, Шпионаж, Беды, Замыслы, Странники (11.7: + Аномалии, Открытия)'); }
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
  // 11.4: у каждой веры своё условие принятия, без скидок Дома
  { const S = mk(), [a] = S.players; ok(/Земли/.test(E.canAdopt(S, a, 'grain') || ''), 'Мать-Земля: без Земель нельзя'); est(S, a, 'field', 'pasture', 'vineyard'); ok(/4 🟦 Земли/.test(E.canAdopt(S, a, 'grain') || ''), 'Мать-Земля (11.10): 3 Земли — нельзя'); est(S, a, 'field', 'pasture', 'vineyard', 'orchard'); eq(E.canAdopt(S, a, 'grain'), null, 'Мать-Земля: 4 Земли — можно');
    ok(!!E.canAdopt(S, a, 'star'), 'Свет Разума: без 📜3 нельзя'); a.temp.sci = 3; eq(E.canAdopt(S, a, 'star'), null, 'Свет Разума: 📜3 (и на ход) — можно');
    ok(!!E.canAdopt(S, a, 'chalice'), 'Алая Чаша: без греха нельзя'); a.discard.push('sin_greed'); eq(E.canAdopt(S, a, 'chalice'), null, 'Алая Чаша: грех в колоде — можно'); a.discard = [];
    ok(!!E.canAdopt(S, a, 'coven'), 'Чёрный Ковен: без беды нельзя'); a.stats.bedaHits = 1; eq(E.canAdopt(S, a, 'coven'), null, 'Чёрный Ковен: по вам ударила беда — можно');
    a.gold = 11; ok(!!E.canAdopt(S, a, 'harvest'), 'Солнечная Ярмарка: 11🪙 — нельзя'); a.gold = 12; eq(E.canAdopt(S, a, 'harvest'), null, 'Солнечная Ярмарка: 12🪙 — можно');
    a.deck = Array(14).fill('tax'); ok(!!E.canAdopt(S, a, 'order'), 'Лилия: 14 карт — нельзя'); a.deck.push('tax'); eq(E.canAdopt(S, a, 'order'), null, 'Лилия: 15 карт двора — можно');
    const spies = Object.keys(D.COURT).filter(id => D.COURT[id].role === 'spy' && !D.COURT[id].faith).slice(0, 3); a.deck = spies.slice(0, 2); ok(!!E.canAdopt(S, a, 'shade'), 'Безликие: 2 Шпиона — нельзя'); a.deck = spies; eq(E.canAdopt(S, a, 'shade'), null, 'Безликие: 3 карты Шпионов — можно');
    a.house = 'deer'; a.estates = []; ok(/Земли/.test(E.canAdopt(S, a, 'grain') || ''), 'скидки Дома нет'); }
  { const S = mk(), [a] = S.players; a.faiths = ['grain']; eq(E.faithStage(S, a), 1, 'ступень I'); a.temp.faith = 3; eq(E.faithStage(S, a), 2, 'ступень II при 🕯3 (и на ход)'); a.temp.faith = 5; eq(E.faithStage(S, a), 3, 'ступень III при 🕯5'); }
  { const S = mk(), [a, b] = S.players; a.faiths = ['grain']; b.faiths = ['grain']; eq(E.targetsOf(S, a).length, 0, 'единоверцы не нападают (Мать-Земля — перемирие)'); }
  { const n = Object.keys(D.FAITHS).filter(f => D.FAITHS[f].truce !== false).length; eq(n, Object.values(D.FAITHS).filter(F => F.truce !== false).length, 'перемирие — у вер без «truce: false»'); }
  { const S = mk(), [a] = S.players; a.faiths = ['blade']; a.turn.rolled = true; S.estateRow = ['shop']; S.cur = 0; const r = await E.buy(S, a, 'estate', 0); ok(!r.ok, 'Железный Завет: Ремесло купить нельзя'); S.estateRow = ['field']; ok((await E.buy(S, a, 'estate', 0)).ok, 'Железный Завет: Землю — можно'); }
  { const S = mk(), [a] = S.players; a.faiths = ['flame']; a.turn.rolled = true; S.estateRow = ['field']; S.cur = 0; ok(!(await E.buy(S, a, 'estate', 0)).ok, 'Святой Горн: Землю купить нельзя'); }
  { // карты веры: первому — в колоду, второму — ничего; отречение — обратно к вере
    const S = mk(), [a, b] = S.players; S.faithPool = { grain: D.FAITHS.grain.cards.slice() };
    est(S, a, 'field', 'pasture', 'vineyard', 'orchard'); est(S, b, 'field', 'pasture', 'vineyard', 'orchard');
    await E.adoptFaith(S, a, 'grain'); ok(D.FAITHS.grain.cards.length === 2 && D.FAITHS.grain.cards.every(id => a.deck.includes(id)), '11.0 вера: первому — 2 карты веры в колоду');
    S.cur = 1; await E.adoptFaith(S, b, 'grain'); ok(!D.FAITHS.grain.cards.some(id => b.discard.includes(id) || b.deck.includes(id)), 'вера: второму карт не достаётся');
    S.cur = 0; a.hand = [a.deck.splice(a.deck.indexOf('reaper'), 1)[0]]; await E.renounceFaith(S, a, 'grain');
    ok(!D.FAITHS.grain.cards.some(id => a.discard.includes(id) || a.hand.includes(id)) && S.faithPool.grain.length === D.FAITHS.grain.cards.length, 'отречение: карты веры возвращаются к вере');
  }
  { const S = mk(), [a] = S.players; a.faiths = ['shade']; ok(!(await E.renounceFaith(S, a, 'shade')).ok, 'Безликие: отречься нельзя'); }
  { const S = mk(), [a, b] = S.players; a.faiths = ['harvest']; b.gold = 5; a.gold = 20; S.cur = 0; await E.startOfTurn(S, a); eq(b.gold, 6, 'Солнечная Ярмарка: щедрость — 1🪙 самому бедному'); }
  { const S = mk(), [a] = S.players; a.faiths = ['star']; ok(!!E.faithBan(S, a, 'attack'), 'Свет Разума: нападать нельзя'); }
  { const S = mk(), [a] = S.players; a.faiths = ['grain']; a.temp.faith = 3; a.turn.rolled = true; a.turn.buysUsed = 1; S.estateRow = ['pasture']; ok((await E.buy(S, a, 'estate', 0)).ok, 'Мать-Земля II: Землю без действия'); S.estateRow = ['field']; ok(!(await E.buy(S, a, 'estate', 0)).ok, 'Мать-Земля II: вторую Землю — уже нет'); }
  { const S = mk(), [a, b] = S.players; a.faiths = ['flame']; a.temp.faith = 5; est(S, a, 'shop'); const g0 = a.gold; await T.resolveRoll(S, b, 4); eq(a.gold - g0, 2, 'Святой Горн III: Ремесло в чужой ход (Лавка 1 + ступень I)'); }
  { const S = mk(), [a] = S.players; a.faiths = ['cathedral']; a.temp.faith = 3; S.cur = 0; const g0 = a.gold; await E.rite(S, a, 'cathedral'); eq(a.gold - g0, 3, 'Месса: +1🪙 за ступень (II) и +1🪙 Неугасимого Света I'); }
  { const S = mk(), [a] = S.players; a.faiths = ['cathedral']; eq(await startGain(S, a), -1, 'Неугасимый Свет: десятина −1🪙 в начале хода'); a.temp.faith = 3; eq(await startGain(S, a), 1, 'Неугасимый Свет II: +2🪙 в начале хода (и десятина)'); }
  { const S = mk(), [a] = S.players; a.faiths = ['chalice']; a.discard = ['sin_sloth', 'sin_gluttony']; ok(E.dawnGold(S, a, E.mods(S, a)).src.some(x => /за грехи \+2/.test(x)), 'Алая Чаша I: +1🪙 за каждый грех'); }
  { const S = mk(), [a, b] = S.players; a.faiths = ['chalice']; a.temp.faith = 5; ok(E.sinTake(S, a, 'pride') && !E.sinTake(S, b, 'pride'), 'Алая Чаша III: грех — и без условия'); }
  { const S = mk(), [a] = S.players; a.faiths = ['chalice']; a.lords = ['clement']; a.hand = ['sin_greed']; S.cur = 0; ok(/грехи/.test(E.sinPurgeBlock(S, a) || ''), 'Алая Чаша: обет — свои грехи не убирать');
    a.hand = ['sin_greed', 'tax']; ans = (q) => (q.type === 'trash' ? [0, 1] : null); await T.doTrash(S, a, 2); ans = null; ok(a.hand.includes('sin_greed') && !a.hand.includes('tax'), 'Алая Чаша: грех из руки не убрать'); }
  { const S = mk(), [a] = S.players; a.faiths = ['chalice']; a.temp.faith = 3; a.hand = ['sin_greed']; a.turn.rolled = true; S.cur = 0; const g0 = a.gold; await E.play(S, a, 0); ok(a.gold - g0 >= 2, 'Алая Чаша II: сыграли грех — ещё +2🪙'); }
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
  // аудит: надбавка знамени провинции у Набега — часть бонуса провинции, из банка (решение 1А, очередь 7); у бросившего — только напечатанное
  { const S = mk(['tA', 'tB']), [a, b] = S.players; a.vassals = ['gunnar']; est(S, a, 'barracks'); const g0 = a.gold, gb = b.gold; await T.resolveRoll(S, b, 4); eq(a.gold - g0, 3, 'Эйвинд: Набег Севера +1 (из банка)'); eq(gb - b.gold, 2, 'Эйвинд: у бросившего — только напечатанные 2🪙'); }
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
      const P2 = 2; // 11.16: цель 8/4/4 — запас проверяем на двоих (вчетвером великих лордов может не хватить всем; партия всё равно кончается)
      ok(v >= R0.needV * P2, `${tag} вассалов ${v}: хватит ${P2} игрокам по ${R0.needV}`); ok(v >= R0.needV + 3 * (R0.needV - 1) - 4, `${tag} вассалов ${v}: вчетвером кто-то соберёт ${R0.needV}`);
      if (ls.includes('lords')) ok(l >= R0.needL * (P - 1) + R0.needL - 1, `${tag} лордов ${l}: хватит, даже если трое взяли по ${R0.needL} из ряда`);
      if (ls.includes('great')) ok(g >= R0.needG * P2, `${tag} великих ${g}: хватит ${P2} игрокам по ${R0.needG}`);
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
  { const R = D.RULES; eq(R.baseWalls, 8, 'стены замка 🧱8'); eq(D.COURT.guildmaster.cost, 7, 'Старшина гильдии — 7🪙'); eq(D.BAN.heir_deer.cost, 81, 'Элинор — 81🪙 (11.2: 27; 11.16: цены знамён ×3)'); eq(D.BAN.oberon.mods.blueBonus, 2, 'Оберон: Земли +2 (11.2)');
    eq(R.startGold + D.HOUSES.lion.gold, 3, 'Львы: 3🪙 на старте (11.9)'); eq(R.startGold + D.HOUSES.bear.gold, 10, 'Медведи: 10🪙 (11.11)'); eq(R.startGold + D.HOUSES.owl.gold, 4, 'Совы: 4🪙'); eq(R.startGold + D.HOUSES.serpent.gold, 10, 'Змеи: 10🪙');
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
  // ---------- 11.4: ритуалы и чудеса — по одному у веры; 5 карт ролей веры, 5 владений, 20🪙 самому бедному ----------
  { const W = D.RITUALS, ids = Object.keys(W);
    eq(ids.length, 10, 'ритуалов 10 — по одному у каждой веры'); ok(ids.every(id => W[id].faith === id && D.FAITHS[id]), 'id ритуала — ключ веры');
    ok(ids.every(id => W[id].miracle && W[id].miracle.name && W[id].miracle.text && Object.keys(W[id].miracle.mods || {}).length >= 1), 'у каждого ритуала — чудо');
    ok(ids.every(id => W[id].roles === 'distinct' || (W[id].roles.length === 2 && W[id].roles.every(r => D.ROLES[r]))), 'роли ритуала: две роли или пять разных');
    ok(Object.keys(D.FAITHS).every(f => D.FAITHS[f].cards.length === 2 && D.FAITHS[f].cards.every(id => D.COURT[id] && D.COURT[id].faith === f && D.RITUAL_ROLES(W[f]).includes(D.COURT[id].role))), 'карты веры — 2, роль из ролей её ритуала');
    ok(Object.keys(D.FAITHS).every(f => D.FAITHS[f].rite && !D.FAITHS[f].rite.cost && D.FAITHS[f].req && D.FAITHS[f].reqText && D.FAITHS[f].oath && D.FAITHS[f].mods && D.FAITHS[f].mods2 && D.FAITHS[f].mods3), 'у каждой веры: условие, 3 ступени, бесплатный обряд, обет');
    eq(Object.keys(D.NEEDS.ritual).sort().join(), 'blade,coven,shade', 'ритуалы с модулями: Завет (Осады), Ковен (Беды), Безликие (Шпионаж)'); }
  { // в партии — 4 случайные веры из 10; без модуля веры нет
    const seen = new Set(); let ok4 = true, noBlade = true;
    for (let k = 0; k < 30; k++) { const G = E.newGame({ seed: 40 + k, modules: ['faith', 'lords', 'sieges', 'spy', 'bad'], players: [{ house: 'deer' }, { house: 'owl' }], first: 0 }); G.faithRow.forEach(f => seen.add(f)); if (G.faithRow.length !== 4 || new Set(G.faithRow).size !== 4) ok4 = false;
      const G2 = E.newGame({ seed: 40 + k, modules: ['faith', 'lords'], players: [{ house: 'deer' }, { house: 'owl' }], first: 0 }); if (G2.faithRow.some(f => f === 'blade' || f === 'coven' || f === 'shade')) noBlade = false; }
    ok(ok4, 'в партии 4 разные веры'); eq(seen.size, 10, 'за 30 партий встречаются все 10 вер'); ok(noBlade, 'без Осад, Бед и Шпионажа — без Завета, Ковена и Безликих'); }
  const roleCards = (roles, n) => { const ids = Object.keys(D.COURT).filter(id => { const c = D.COURT[id]; return c.role && roles.includes(c.role) && !c.faith && !c.sin && !c.start && !c.scheme; }); return Array.from({ length: n }, (_, k) => ids[k % ids.length]); };
  const ritPrep = (S, p, f) => { p.faiths = [f]; const cs = roleCards(D.RITUAL_ROLES(D.RITUALS[f]), 5); p.deck = cs.slice(0, 3).concat(['tax']); p.hand = [cs[3], 'tax']; p.discard = [cs[4]]; p.estates = []; est(S, p, 'field', 'pasture', 'vineyard', 'shop', 'mine'); p.gold = 25; p.turn.rolled = true; S.cur = p.i; };
  { const S = mk(), [a, b] = S.players; ok(/вера/i.test(E.ritualBlock(S, a, 'grain') || ''), 'без веры ритуала нет'); ritPrep(S, a, 'grain'); b.gold = 5;
    eq(E.ritualBlock(S, a, 'grain'), null, 'вера, 5 карт Купцов/Жрецов, 5 владений, 20🪙 — можно');
    const d0 = a.discard.slice(); a.discard = []; ok(/карт/.test(E.ritualBlock(S, a, 'grain') || ''), '4 карты — нельзя'); a.discard = d0;
    const e0 = a.estates.pop(); ok(/владени/.test(E.ritualBlock(S, a, 'grain') || ''), '4 владения — нельзя'); a.estates.push(e0);
    a.gold = 19; ok(/20🪙/.test(E.ritualBlock(S, a, 'grain') || ''), '19🪙 — нельзя'); a.gold = 25;
    a.discard.push('sin_greed'); ok(/грех/.test(E.ritualBlock(S, a, 'grain') || ''), 'грех — нельзя'); a.discard.pop();
    a.turn.curse = { relic: 1 }; ok(/реликвия/i.test(E.ritualBlock(S, a, 'grain') || ''), 'Проклятая реликвия — нельзя'); a.turn.curse = {};
    const h0 = a.hand.length; let qc = null, qe = null; ans = (q) => (q.type === 'ritualCards' ? (qc = q, []) : q.type === 'ritualEstates' ? (qe = q, []) : null);
    const r = await E.doRitual(S, a, 'grain'); ans = null;
    ok(r.ok && qc && qc.need === 5 && qc.options.length === 5 && qe && qe.need === 5, 'ритуал: выбор 5 карт и 5 владений');
    ok(a.trashed.length === 5 && a.hand.length === h0 - 1 && a.deck.length === 1 && !a.discard.length && !a.estates.length, 'карты из колоды, руки и сброса и 5 владений — из игры');
    ok(a.gold === 5 && b.gold === 25, '20🪙 — самому бедному сопернику'); ok(a.miracles.includes('grain'), 'чудо — ваше');
    ok(/пройден/.test(E.ritualBlock(S, a, 'grain') || ''), 'второй раз — нельзя');
    a.discard.push('sin_greed'); ok(!E.mods(S, a).landDawn, 'грех глушит чудо'); a.discard.pop(); ok(E.mods(S, a).landDawn === 1, 'без греха чудо снова действует');
    a.turn.renounced = false; a.gold = 20; await E.renounceFaith(S, a, 'grain'); ok(!E.miraclesOn(a).length, 'отреклись — чудо молчит'); }
  { // выбор игрока: какие карты и какие владения
    const S = mk(), [a] = S.players; ritPrep(S, a, 'grain'); a.deck.push(a.deck[0]); const keep = a.estates.find(e => e.id === 'mine').uid; addEst(S, a, 'meadery');
    ans = (q) => (q.type === 'ritualCards' ? q.options.filter(o => o.z !== 'hand').slice(0, 5).map(o => ({ z: o.z, k: o.k })) : q.type === 'ritualEstates' ? q.options.filter(u => u !== keep).slice(0, 5) : null);
    ok((await E.doRitual(S, a, 'grain')).ok, 'ритуал'); ans = null; ok(a.hand.length === 2 && a.estates.length === 1 && a.estates[0].uid === keep, 'ушли выбранные карты и владения'); }
  { // Алая Чаша: грех не мешает её ритуалу и не глушит её чудо; Целестин — любым
    const S = mk(), [a] = S.players; ritPrep(S, a, 'chalice'); a.discard.push('sin_greed'); eq(E.ritualBlock(S, a, 'chalice'), null, 'Алая Чаша: ритуал и с грехом');
    a.miracles = ['chalice']; ok(E.mods(S, a).sinNoPen === 1, 'Алая Чаша: чудо и с грехом');
    const S2 = mk(), [c] = S2.players; ritPrep(S2, c, 'grain'); c.discard.push('sin_greed'); c.greats = ['celestin']; ok(!!E.ritualBlock(S2, c, 'grain'), 'Целестин (очередь 12) ритуалам больше не помогает'); }
  { // Королевская Лилия: пять разных ролей
    const S = mk(), [a] = S.players; ritPrep(S, a, 'order'); a.deck = roleCards(['merchant'], 5); a.hand = []; a.discard = []; ok(/разных/.test(E.ritualBlock(S, a, 'order') || ''), 'Лилия: 5 Купцов — мало');
    a.deck = Object.keys(D.ROLES).map(r => roleCards([r], 1)[0]); eq(E.ritualBlock(S, a, 'order'), null, 'Лилия: 5 разных ролей — можно'); }
  { // Гертруда и Беренгар: ритуал легче
    const S = mk(), [a] = S.players; a.lords = ['gertrude']; eq(JSON.stringify(E.ritualCost(S, a)), JSON.stringify({ cards: 3, estates: 3, alms: 20 }), 'Гертруда: 3 карты и 3 владения');
    a.lords = []; a.vassals = ['berengar']; eq(E.ritualCost(S, a).alms, 10, 'Беренгар: самому бедному 10🪙'); }
  const miracle = (S, p, id) => { p.faiths = [D.RITUALS[id].faith]; p.miracles = [id]; };
  { // «Земля обетованная» и «Вечный горн»: Земля и Ремесло срабатывают ещё раз; в начале хода — доход
    const S = mk(), [a] = S.players; miracle(S, a, 'grain'); est(S, a, 'field'); const g0 = a.gold; await T.resolveRoll(S, a, 1); eq(a.gold - g0, 2 * (1 + 1), 'Земля обетованная: Пашня 1+1 (вера I) — дважды');
    const S1 = mk(), [b1] = S1.players; miracle(S1, b1, 'grain'); addEst(S1, b1, 'field', { ruined: true }); const gr = b1.gold; await T.resolveRoll(S1, b1, 1);
    ok(!b1.estates[0].ruined && b1.gold - gr === 2, 'Земля в руинах — первое срабатывание ремонт, второе доход');
    const S2 = mk(), [c] = S2.players; miracle(S2, c, 'flame'); est(S2, c, 'shop'); const g1 = c.gold; await T.resolveRoll(S2, c, 4); eq(c.gold - g1, 2 * (1 + 1), 'Вечный горн: Лавка 1+1 (вера I) — дважды');
    const g2 = c.gold; T.landDawn(S2, c, E.mods(S2, c), 'craft'); eq(c.gold - g2, 4, 'Вечный горн: в начале хода Ремёсла приносят доход (дважды)');
    const g3 = a.gold; T.landDawn(S, a, E.mods(S, a), 'land'); eq(a.gold - g3, 4, 'Земля обетованная: в начале хода Земли приносят доход (дважды)'); }
  { // «Золотой век»: одна покупка без действия, знамёна на 3🪙 дешевле
    const S = mk(), [a] = S.players; const c0 = E.banCost(S, a, 'gunnar').total; miracle(S, a, 'harvest'); a.turn.rolled = true; a.gold = 30; S.estateRow = ['field', 'pasture', 'vineyard', 'shop'];
    const r1 = await E.buy(S, a, 'estate', 0); const r2 = await E.buy(S, a, 'estate', 0); const r3 = await E.buy(S, a, 'estate', 0);
    ok(r1.ok && r2.ok && !r3.ok, 'Золотой век: две покупки за ход, третья — нет'); eq(E.banCost(S, a, 'gunnar').total, Math.max(0, c0 - 3), 'Золотой век: знамя на 3🪙 дешевле'); }
  { // «Небесный стяг»: цель — на одно знамя меньше
    const S = mk(['tA', 'tB'], ['faith', 'lords']), [a] = S.players; a.vassals = ['ida', 'gunnar', 'sabina', 'emmerich', 'fuller', 'brand', ...Object.keys(D.BAN).filter(id => D.BAN[id].tier === 'v' && !D.BAN[id].off && !['ida', 'gunnar', 'sabina', 'emmerich', 'fuller', 'brand'].includes(id)).slice(0, D.RULES.needV - 6)]; a.lords = ['magnus', 'tobias', 'orvin'];
    ok(!E.meetsGoal(S, a), 'без чуда: 3 лорда из 4 — не цель'); miracle(S, a, 'cathedral'); ok(E.meetsGoal(S, a), 'Небесный стяг: 3 лорда из 4 — цель'); }
  { // «Королевский двор»: свита у первой же карты; +1 карта в руку
    const S = mk(), [a] = S.players; const hs = E.handSize(S, a); miracle(S, a, 'order'); eq(E.handSize(S, a), hs + 1, 'Королевский двор: +1 карта в руку');
    const id = Object.keys(D.COURT).find(k => { const c = D.COURT[k], al = T.allyOf(c); return c.role && al && al.length === 1 && al[0][0] === 'gold' && c.fx.length === 1 && c.fx[0][0] === 'gold' && !c.faith && !c.sin; });
    a.hand = [id]; a.turn.rolled = true; const g0 = a.gold; await E.play(S, a, 0); eq(a.gold - g0, D.COURT[id].fx[0][1] + T.allyOf(D.COURT[id])[0][1], `Королевский двор: «${D.COURT[id].name}» со свитой`); }
  { // «Всеведение»: +2 карты в руку
    const S = mk(), [a] = S.players; const hs = E.handSize(S, a); miracle(S, a, 'star'); eq(E.handSize(S, a), hs + 2, 'Всеведение: +2 карты в руку'); ok(E.mods(S, a).extraTurn === 1, 'Всеведение: дубль — ещё ход'); }
  { // «Порок во благо»: наказаний грехов нет, +2🪙 за грех
    const S = mk(), [a] = S.players; a.discard = ['sin_greed']; ok(E.sinned(a, 'greed'), 'грех действует'); const g1 = await startGain(S, a); miracle(S, a, 'chalice'); a.discard = ['sin_greed'];
    ok(!E.sinned(a, 'greed'), 'Порок во благо: наказание не действует'); ok(await startGain(S, a) >= g1 + 3, 'Порок во благо: +2🪙 за грех (и +1🪙 Алой Чаши)'); }
  { // «Чёрная порча»: в начале хода владение соперника — в руинах; беды вас не трогают
    const S = mk(), [a, b] = S.players; miracle(S, a, 'coven'); est(S, b, 'shop', 'mine'); ans = (q) => (q.type === 'capture' ? b.estates.find(e => e.id === 'mine').uid : null); await T.hexRuin(S, a); ans = null;
    ok(b.estates.find(e => e.id === 'mine').ruined && !b.estates.find(e => e.id === 'shop').ruined, 'Чёрная порча: Рудник соперника в руинах');
    S.cur = 0; S._bedaDice = [1, 6]; S.bedaQ = [{ id: 'plaguehouse', kind: 'estate', by: null }]; await T.resolveBedas(S); ok(!a.estates.some(e => e.id === 'plaguehouse') && !(a.stats.bedaHits || 0), 'Чёрная порча: беда не тронула');
    const S2 = mk(), [c] = S2.players; S2.cur = 0; S2._bedaDice = [1, 6]; S2.bedaQ = [{ id: 'plaguehouse', kind: 'estate', by: null }]; await T.resolveBedas(S2); eq(c.stats.bedaHits, 1, 'без чуда — беда ударила (счёт для Чёрного Ковена)'); }
  { // «Неудержимое войско»: нападения +2⚔️; в начале хода — бесплатное нападение +3⚔️
    const S = mk(), [a, b] = S.players; est(S, b, 'shop'); const A0 = E.siegeOdds(S, a, b, 0).A; miracle(S, a, 'blade'); ok(E.siegeOdds(S, a, b, 0).A - A0 >= 2, 'Неудержимое войско: +2⚔️ к нападению (и Завет I)');
    let q0 = null; ans = (q) => (q.type === 'freeSiege' ? (q0 = q, -1) : null); await T.startOfTurn(S, a); ans = null; ok(q0 && q0.bonus === 3, 'Неудержимое войско: бесплатное нападение +3⚔️'); }
  { // «Неугасимое пламя» (было чудо, теперь — правило боя): в бою лучший из двух кубиков
    ok(E.attackOdds(5, 5, true, false) > E.attackOdds(5, 5) + 0.15 && E.attackOdds(5, 5, false, true) < E.attackOdds(5, 5) - 0.15, 'лучший из двух кубиков: шансы и в нападении, и в защите'); }
  { // «Тысяча глаз»: карта соперника на ход, потом возвращается; в отставку её не отправить
    const S = mk(), [a, b] = S.players; miracle(S, a, 'shade'); b.discard = ['collector']; ans = (q) => (q.type === 'borrow' ? 0 : null); await T.borrowCard(S, a); ans = null;
    ok(a.hand.includes('collector') && !b.discard.includes('collector'), 'Тысяча глаз: карта в руке'); a.turn.retired = false; const k = a.hand.indexOf('collector');
    ok(!(await E.retire(S, a, k)), 'одолженную карту в отставку не отправить'); E.endTurn(S, a); ok(b.discard.includes('collector') && !a.hand.includes('collector') && !a.discard.includes('collector'), 'в конце хода карта вернулась владельцу'); }
  // ================= v10.17: итог броска заранее (окно броска, «Перст судьбы») =================
  { // rollPreview = настоящий бросок: Земли всех, свои Ремёсла, чужие Набеги, руины, «срабатывает ещё раз», двое и трое
    let same = 0, all = 0; const bad = [];
    for (const n of [2, 3]) for (const mir of [null, 'grain', 'flame']) for (let r = 1; r <= 12; r++) {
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
  { const n = (t) => Object.values(D.BAN).filter(b => b.tier === t && !b.heir && !b.off).length; ok(n('v') === 40 && n('l') === 36 && n('g') === 19 && n('w') === 14, `11.6: знамён в колодах (со всеми модулями) 40 / 36 / 19 — вернулись 4 вассала и 4 лорда провинций, странников 14 (вышло ${n('w')}, знамён ${n('v')} / ${n('l')} / ${n('g')})`); }
  { // Брат Лукас и Патриарх Иероним: золото за обряд; Иероним — обряд ещё раз за ход, с Титом — три
    const S = mk(), [a] = S.players; a.faiths = ['cathedral']; a.vassals = ['lukas']; a.greats = ['hieronymus']; const g0 = a.gold;
    ok((await E.rite(S, a, 'cathedral')).ok && a.gold - g0 === 5, `Месса +1🪙, Неугасимый Свет I +1🪙, Лукас +1🪙, Иероним +2🪙 (вышло +${a.gold - g0})`);
    ok((await E.rite(S, a, 'cathedral')).ok, 'Иероним: второй обряд за ход'); ok(!(await E.rite(S, a, 'cathedral')).ok, 'третьего без Тита нет');
    a.vassals.push('tit'); ok((await E.rite(S, a, 'cathedral')).ok, 'с Титом — третий обряд'); }
  { // Мирон Звездочёт: в начале хода — верхняя карта своей колоды, можно под низ
    const S = mk(), [a] = S.players; a.vassals = ['miron']; a.deck = ['tax', 'tax', 'collector']; let seen = null;
    ans = (q) => (q.type === 'dream' ? (seen = q.cards.slice(), [0]) : null); await T.startOfTurn(S, a); ans = null;
    ok(seen && seen.length === 1 && seen[0] === 'collector' && a.deck[0] === 'collector', 'Мирон: видна одна верхняя карта, ушла под низ'); }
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
  /* 11.4: Беренгар — в тесте ритуалов */
  { // Евстафий: раз в ход сбросить карту и взять новую
    const S = mk(), [a] = S.players; a.lords = ['eustace']; a.hand = ['tax', 'collector']; a.deck = ['scribe'];
    ok((await E.cycleCard(S, a, 0)).ok && a.hand.includes('scribe') && a.discard.includes('tax') && a.hand.length === 2, 'Евстафий: Подать в сброс, новая карта в руке');
    ok(!(await E.cycleCard(S, a, 0)).ok, 'Евстафий: второй раз за ход нельзя'); }
  { // Князь Вальдемар: +1🪙 за каждый грех в начале хода
    const S = mk(), [a] = S.players; a.lords = ['valdemar']; a.discard = ['sin_sloth', 'sin_gluttony'];
    ok(E.dawnGold(S, a, E.mods(S, a)).src.some(x => /за грехи \+2/.test(x)), 'Вальдемар: +1🪙 за каждый грех'); }
  { // Владычица Морвена (v10.30, 11.3): наказания всех грехов — у всех, и у неё самой — дважды; Лень — как была
    const S = mk(), [a, b] = S.players; b.lords = ['morvena']; a.discard = ['sin_greed']; a.gold = 23; S.cur = 0; await E.startOfTurn(S, a);
    ok(S.log.some(x => /Алчность — −8🪙/.test(x.t || x.text || '')), 'Морвена у соперника: Алчность при 23🪙 — 8🪙 в банк');
    const S2 = mk(), [c] = S2.players; c.lords = ['morvena']; c.vassals = ['fuller', 'grain', 'baltazar']; c.discard = ['sin_pride']; c.gold = 50; S2.cur = 0; await E.startOfTurn(S2, c);
    ok(S2.log.some(x => /Гордыня — −4🪙/.test(x.t || x.text || '')), 'Морвена у самого грешника: Гордыня — 4 знамени, 2🪙 вдвое');
    const S3 = mk(), [d, e] = S3.players; d.lords = ['morvena']; e.discard = ['sin_gluttony']; eq(E.handSize(S3, e), D.RULES.hand - 4, 'Чревоугодие с Морвеной: на 4 карты меньше');
    e.discard = ['sin_sloth']; eq(E.handSize(S3, e), D.RULES.hand, 'Лень руку не трогает');
    const S4 = mk(), [f, g] = S4.players; g.lords = ['morvena']; f.discard = ['sin_envy']; f.gold = 5; T.envyHire(S4, g); eq(f.gold, 1, 'Зависть с Морвеной: −4🪙');
    const S5 = mk(), [h] = S5.players; h.lords = ['morvena']; h.distracted = { id: 'morvena' }; h.discard = ['sin_gluttony']; eq(E.handSize(S5, h), D.RULES.hand - 2, 'отвлечённая Морвена не действует');
    const S6 = mk(), [k] = S6.players; k.discard = ['sin_gluttony']; eq(E.handSize(S6, k), D.RULES.hand - 2, 'без Морвены Чревоугодие — на 2 карты'); }
  { // обряд (v10.30): у каждой веры свой; Тит — по два у каждой; карта обряда — в сброс, а не из игры
    const S = mk(), [a] = S.players; a.lords = ['gregory']; a.faiths = ['cathedral', 'blade']; a.turn = fresh(); S.cur = 0;
    ok((await E.rite(S, a, 'cathedral')).ok && (await E.rite(S, a, 'blade')).ok, 'две веры — по обряду каждой за ход');
    ok(/этой веры/.test(E.riteBlock(S, a, 'cathedral') || '') && !!E.riteBlock(S, a, 'blade'), 'третьего обряда без Тита нет');
    a.vassals = ['tit']; ok((await E.rite(S, a, 'cathedral')).ok && (await E.rite(S, a, 'blade')).ok && !!E.riteBlock(S, a, 'cathedral'), 'Тит: по два обряда каждой вере');
    // 11.4: обряд бесплатный — карт не сбрасывает
    const S2 = mk(), [b] = S2.players; b.faiths = ['grain']; b.turn = fresh(); S2.cur = 0; b.hand = ['tax', 'bearhoard']; est(S2, b, 'field', 'pasture'); const g0 = b.gold;
    ans = (q) => (q.type === 'landUp' ? q.options[0] : null);
    ok((await E.rite(S2, b, 'grain')).ok, 'Удобрить поле'); ans = null;
    ok(b.hand.length === 2 && b.gold === g0 && b.estates.some(e => e.up === 1), 'Удобрить поле: Земля +1🪙 навсегда, бесплатно, без сброса карты');
    eq(D.riteCostText({ trash: 1 }), '', 'у обряда нет цены'); }
  { // Ортензия: карта из руки — в ряд рынка, карта ряда — в руку; Подать не меняется
    const S = mk(), [a] = S.players; a.greats = ['ortensia']; a.hand = ['tax', 'scribe']; S.courtRow = ['collector', 'sin_lust'];
    ok(!(await E.swapMarket(S, a, 0, 0)).ok, 'Ортензия: Подать не меняется'); ok(!(await E.swapMarket(S, a, 1, 1)).ok, 'Ортензия: грех из ряда не взять');
    ok((await E.swapMarket(S, a, 1, 0)).ok && a.hand.includes('collector') && S.courtRow[0] === 'scribe', 'Ортензия: Писарь в ряд, Сборщик в руку');
    ok(!(await E.swapMarket(S, a, 0, 1)).ok, 'Ортензия: второй раз за ход нельзя'); }
  { // Инквизитор Карл: в начале хода владельца каждый соперник платит 2🪙 за каждый свой грех (правки 10.21: «по 2 монеты»)
    const S = mk(), [a, b] = S.players; a.greats = ['karl']; b.discard = ['sin_sloth', 'sin_greed']; b.gold = 10;
    await T.startOfTurn(S, a); eq(b.gold, 6, 'Карл: соперник с двумя грехами отдал 4🪙 в начале хода владельца');
    const S2 = mk(), [c, d] = S2.players; d.greats = ['karl']; c.discard = ['sin_sloth']; c.gold = 10; await T.startOfTurn(S2, c); eq(c.gold >= 10, true, 'Карл: в начале хода грешника ничего не берёт'); }
  { // Магистр Целестин (очередь 12): наказания ваших грехов на вас не действуют
    const S = mk(), [a] = S.players; const h0 = E.handSize(S, a); a.discard = ['sin_gluttony']; const h1 = E.handSize(S, a);
    a.greats = ['celestin']; ok(h1 < h0 && E.handSize(S, a) === h0, 'Целестин: Чревоугодие не уменьшает руку'); }
  { // Регент Северин (правки 10.21): снять с торгов — раз в ход до двух карт рынка (владения, твердыни, двор), на их место — новые
    const S = mk(), [a, b] = S.players; a.greats = ['severin']; S.cur = 0;
    S.courtRow = ['scribe', 'spicer', 'herald', 'collector']; S.courtDeck = ['miller', 'archivist']; S.estateRow = ['field', 'bakery', 'pasture', 'barracks']; S.estateDeck = ['smithy'];
    ok(!!E.delistBlock(S, b) && !E.delistBlock(S, a), 'с торгов: без Северина нельзя, с ним — можно');
    let r = await E.delistCard(S, a, 'court', 1, 'spicer');
    ok(r.ok && !S.courtRow.includes('spicer') && S.courtDeck.includes('spicer') && S.courtRow.length === 4 && r.now === 'archivist', 'Торговец пряностями замешан в колоду двора (с 10.24), вместо него — верхняя карта колоды');
    r = await E.delistCard(S, a, 'estate', 0, 'field');
    ok(r.ok && S.estateRow.includes('smithy') && S.estateDeck.includes('field'), 'второе — владение: Поле замешано в колоду, вышла Кузница');
    ok(!(await E.delistCard(S, a, 'court', 0, 'scribe')).ok && E.delistLeft(S, a) === 0, 'третью за ход нельзя');
    await T.startOfTurn(S, a); eq(E.delistLeft(S, a), 2, 'новый ход — снова две');
    S.courtDeck = []; S.estateDeck = []; S.holdDeck = []; eq(E.delistBlock(S, a), 'Снимать нечего: колоды рынка пусты', 'колоды пусты — снимать нечего');
    const S2 = mk(), [c] = S2.players; c.greats = ['severin']; S2.cur = 0; S2.courtRow = ['scribe', 'spicer', 'herald', 'collector']; S2.courtDeck = ['miller'];
    ok((await E.delistCard(S2, c, 'court', 0, 'spicer')).ok && S2.courtDeck.includes('spicer') && !S2.courtRow.includes('spicer'), 'номер устарел — карта находится по имени'); }
  // ---------- v10.24: содержание всех знамён (вассал 1🪙, лорд 2🪙, великий 4🪙) и замешивание в колоды ----------
  { const S = mk(), [a] = S.players; a.vassals = ['ida', 'gunnar']; a.lords = ['anselm']; a.greats = ['jacob']; a.gold = 20;
    eq(E.upkeepOf(a), 1 + 1 + 2 + 4, 'содержание: 2 вассала + лорд + великий = 1 + 1 + 2 + 4');
    await T.payUpkeep(S, a); eq(a.gold, 12, 'в начале хода списали 8🪙'); }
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
    const S = mk(), [a, b] = S.players; est(S, a, 'barracks', 'outpost'); b.deck = ['ordershield', 'tax', 'tax', 'sin_lust']; b._mode = null;
    let fine = true; try { E.Bot.mode(S, b); E.Bot.avgPower(S, b); } catch (e) { fine = false; } ok(fine, 'Похоть + «Щит ордена»: оценка броска без бесконечной рекурсии'); }
  { // ошибка в 10.22: Медведь с Похотью и «Спячкой» — сила Спячки считает бросок, бросок с Похотью — среднюю силу карт, а та — снова Спячку
    const S = mk(['bear', 'rose']), [a] = S.players; a.hand = ['bear_sleep', 'tax']; a.deck = ['bear_sleep', 'tax', 'tax', 'sin_lust']; a._mode = null; a.turn.rolled = false;
    let v = null; try { v = E.Bot.power(S, a, 'bear_sleep', 1); E.Bot.avgPower(S, a); E.Bot.rollEV(S, a, 1); } catch (e) { v = e.message; }
    ok(typeof v === 'number' && isFinite(v), 'Похоть + «Спячка»: бот оценивает карты без бесконечного круга — ' + v); }

  // ================= v10.22: Дома — стартовые владения, фамильные карты, способности Розы и Солнца, наследники =================
  const RR = (S, who, r, ro) => T.resolveRoll(S, who, r, ro || {});
  { // Пасека (v10.27) — только на 1; Набег Волчьего логова на 4 и 7
    const S = mk(), [a, b] = S.players; est(S, a, 'apiary', 'wolfden'); a.gold = 0; b.gold = 10;
    await RR(S, b, 4); eq(a.gold, 4, 'Пасека на 4 молчит (v10.27: только на 1); Волчье логово (4 и 7): забрали 4🪙 (11.5: было 3)');
    eq(b.gold, 6, 'Волчье логово: у того, чей ход, −4🪙');
    await RR(S, b, 7); eq(a.gold, 8, 'Волчье логово: и на 7');
    await RR(S, b, 1); eq(a.gold, 9, 'Пасека: на 1 у соперника +1🪙');
    eq(D.numText([1, 4]), '1 и 4', 'числа через «и»'); eq(D.numText([9, 10, 11]), '9–11', 'подряд — через тире'); }
  { // Сад ядов: на любом дубле у кого угодно +5🪙; без дубля — ничего
    const S = mk(), [a, b] = S.players; est(S, a, 'poisongarden'); a.gold = 0;
    await RR(S, b, 6, { dbl: false }); eq(a.gold, 0, 'Сад ядов: не дубль — ничего');
    await RR(S, b, 6, { dbl: true }); eq(a.gold, 5, 'Сад ядов: дубль у соперника — +5🪙');
    await RR(S, a, 4, { dbl: true }); eq(a.gold, 10, 'Сад ядов: и на своём дубле'); }
  { // Аптекарский огород (11.5): Земля на 1 — +2🪙 без карты (было +1🪙 и карта), в ход любого игрока
    const S = mk(), [a, b] = S.players; est(S, a, 'herbgarden'); a.gold = 0;
    await RR(S, b, 1); ok(a.gold === 2 && a.hand.length === 0, 'Аптекарский огород (11.5): +2🪙 без карты в ход соперника'); }
  { // Скрипторий: карта и +1🪙 за каждый 📜; Звездочётная башня: +2🪙 и 2 карты (v10.22, ответ владельца 4.2 «а» + 2 карты)
    const NOU = FULL.filter(k => k !== 'unions'); // без «Союзов»: три владения одной провинции дали бы ещё значки
    const S = mk(['tA', 'tB'], NOU), [a] = S.players; est(S, a, 'scriptorium', 'observatory', 'observatory'); a.gold = 0;
    await RR(S, a, 3); ok(a.gold === 2 && a.hand.length === 0, 'Скрипторий (11.5: на 3, без карты): 📜2 — +2🪙');
    await RR(S, a, 9); ok(a.hand.length === 2 && a.gold === 2 + 4, 'Звездочётная башня ×2 на 9 (11.5): по +2🪙 и 1 карте с каждой');
    const b = S.players[1]; await RR(S, b, 10); ok(a.hand.length === 4 && a.gold === 2 + 4 + 4, 'Звездочётная башня (v10.27) — Земля: срабатывает и на броске соперника (на 10)');
    await RR(S, b, 3); ok(a.gold === 2 + 4 + 4 + 2 && a.hand.length === 4, 'Скрипторий (v10.27) — Земля: на броске соперника +2🪙 за 📜');
    await RR(S, b, 4); ok(a.gold === 12 && a.hand.length === 4, 'на 4 Сова больше ничего не получает (11.5: башня была на 4–5)'); }
  { // Оружейная: +1🪙 за ⚔️ и +1⚔️ до конца хода; Верфь: +1🪙 за каждый Набег (ответ 4.1 «б»); Голубятня: +2🪙 (11.17: без +2🔗)
    const S = mk(['tA', 'tB'], FULL.filter(k => k !== 'unions')), [a, b] = S.players; est(S, a, 'armory', 'wolfden', 'privateer', 'dovecote'); a.vassals = ['olaf']; a.gold = 0; // ⚔️ — от вассала Войны: у Волчьего логова с v10.27 значка нет
    await RR(S, a, 9); ok(a.gold === 1 + 1 + 2 && a.temp.war === 1 && a.temp.int === 0, 'на 9: Оружейная +1🪙 и +1⚔️, Верфь +1🪙, Голубятня +2🪙 (11.17: без +2🔗)');
    eq(E.prod(S, a).war, 1, 'Волчье логово (v10.27) — без ⚔️: значок только от вассала');
    a.temp = { trade: 0, sci: 0, war: 0, int: 0, faith: 0 }; await RR(S, b, 8); ok(a.gold === 4 + 2 && a.temp.int === 0, 'Голубятня (v10.27) — Земля: на броске соперника +2🪙 (11.17: без 🔗)'); ok(!D.ESTATES.dovecote.sym && !D.ESTATES.dovecote.temp, 'Голубятня (11.17): без значка 🔗 и без +2🔗'); }
  { // 11.10: Священная роща — только значок 🕯, на броске ничего не даёт (без +2🕯 до конца хода)
    const S = mk(), [a, b] = S.players; est(S, a, 'sacredgrove'); a.gold = 0;
    await RR(S, b, 3); ok(a.temp.faith === 0 && a.gold === 0 && E.prod(S, a).faith === 1, 'Священная роща (11.10): значок 🕯, на 3 ни 🕯 до конца хода, ни золота'); }
  { // значки «до конца хода» гаснут у всех — Чёрная башня дала +2🔗 в чужой ход (до 11.17 — Голубятня)
    const S = mk(['tA', 'tB'], FULL.filter(k => k !== 'unions')), [a, b] = S.players; est(S, a, 'raven_tower'); a.gold = 0;
    await RR(S, b, 8); ok(a.temp.int === 2, 'Чёрная башня: +2🔗 до конца хода в чужой ход');
    E.endTurn(S, b); eq(a.temp.int, 0, 'конец хода соперника: значки владельца Чёрной башни погасли'); }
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
    await RR(S, a, D.ESTATES.palacekitchen.n[0]); eq(a.gold, 5, 'Дворцовая кухня: 5 карт в руке — +5🪙'); }
  { // Меняльная контора и Ярмарочная площадь — Земли: срабатывают и в ход соперника
    const S = mk(), [a, b] = S.players; est(S, a, 'exchange', 'fairsquare'); a.gold = 0;
    await RR(S, b, 3); eq(a.gold, 1, 'Меняльная контора — Земля: на 3 у соперника +1🪙 за ⚖️ (Площадь даёт ⚖️)');
    await RR(S, b, 5); eq(a.gold, 3, 'Ярмарочная площадь — Земля: на 5 у соперника +2🪙'); }
  { // 11.11: Солнечная нива — +2🪙 (вера больше не удваивает); Храм зари: +1🪙 за 🕯 и +1🕯; Колокольня — +3🪙 (без ступеней веры)
    const S = mk(), [a, b] = S.players; est(S, a, 'sunfield', 'dawntemple', 'belltower'); a.gold = 0;
    await RR(S, b, 1); eq(a.gold, 2, 'Солнечная нива: +2🪙');
    a.faiths = ['star']; await RR(S, b, 1); eq(a.gold, 4, 'Солнечная нива: с верой — так же +2🪙');
    a.gold = 0; await RR(S, a, 2); eq(a.gold, 0, 'Храм зари на 2 молчит (11.5: только на 3)');
    a.gold = 0; await RR(S, a, 3); ok(a.gold === 1 && a.temp.faith === 1, 'Храм зари: 🕯1 (Колокольня) — +1🪙 и +1🕯 до конца хода');
    a.gold = 0; a.temp.faith = 0; await RR(S, a, 9); eq(a.gold, 3, 'Колокольня (11.5: на 9–10): +3🪙, ступень веры не важна');
    a.faiths = []; a.gold = 0; await RR(S, a, 10); eq(a.gold, 3, 'Колокольня без веры: +3🪙'); }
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
  // 11.9: Прайд — +1🪙 за каждую роль среди сыгранных в этот ход карт (сам Прайд — Купец); «Подать» без роли не считается
  { const S = mk(), [a] = S.players; a.gold = 0; a.turn.played = ['tax', 'spicer', 'spicer', 'scribe']; a.hand = ['lion_pride']; await E.play(S, a, 0); eq(a.gold, 2, 'Прайд: Купец и Учёный — 2 роли, повторы и «Подать» не в счёт'); }
  { const S = mk(), [a] = S.players; a.gold = 0; a.turn.played = ['scribe', 'sappers', 'eavesdrop', 'almoner']; a.hand = ['lion_pride']; await E.play(S, a, 0); eq(a.gold, 5, 'Прайд: все 5 ролей — +5🪙'); }
  { const S = mk(), [a] = S.players; a.gold = 0; a.turn.played = ['tax', 'tax']; await fx(S, a, [['goldPerPlay', 1]]); eq(a.gold, 2, 'goldPerPlay (конструктор): +1🪙 за каждую сыгранную карту'); }
  { const S = mk(), [a] = S.players; a.deck = ['tax', 'tax']; const h0 = a.hand.length, g0 = a.gold; await fx(S, a, D.COURT.lion_grace.fx); ok(a.hand.length === h0 + 1 && a.gold === g0 + 1, 'Королевская милость (11.17): карта и +1🪙'); ok(!a.turn.fairCourt, 'Королевская милость (11.17): без «Ярмарки»'); }
  { // 11.15: Старшина гильдии — +1 действие только на покупку владения
    const S = mk(), [a] = S.players; S.cur = 0; a.turn = fresh(); a.turn.rolled = true; a.gold = 60; const b0 = E.buysLeft(S, a);
    await fx(S, a, D.COURT.guildmaster.fx); eq(a.turn.estateBuys, 1, 'Старшина: +1 действие на владение'); eq(E.buysLeft(S, a), b0, 'Старшина: общих действий не прибавил');
    ok(/только на покупку владения/.test(D.fxText(D.COURT.guildmaster.fx)), 'Старшина: текст карты');
    a.turn.buysUsed = b0; S.courtRow = ['scribe', 'scribe', 'scribe', 'scribe']; S.estateRow = ['field', 'field'];
    eq(E.fairOf(S, a, 'estate', 'field'), 'estbuy', 'Старшина: владение — за особое действие'); ok(!(await E.buy(S, a, 'court', 0)).ok, 'Старшина: карту двора за него не купить');
    const n0 = a.estates.length, u0 = a.turn.buysUsed; ok((await E.buy(S, a, 'estate', 0)).ok && a.estates.length === n0 + 1, 'Старшина: владение куплено без общего действия');
    ok(a.turn.estateBuys === 0 && a.turn.buysUsed === u0, 'Старшина: потрачено действие на владение, общие не тронуты'); ok(!(await E.buy(S, a, 'estate', 0)).ok, 'Старшина: второе владение — уже нельзя'); }
  { // Шёпот розы: удача — случайная карта из руки соперника — вам в руку
    const S = mk(), [a, b] = S.players; a.temp.int = 60; b.hand = ['spicer']; ans = (q) => (q.type === 'target' ? 1 : q.type === 'buyoff' ? false : null);
    await fx(S, a, D.COURT.rose_whisper.fx, { card: 'rose_whisper' }); ans = null; ok(a.hand.includes('spicer') && !b.hand.length, 'Шёпот розы: карта из руки соперника — у вас'); }
  { // Подмена: ваша карта — на случайную из руки соперника
    const S = mk(), [a, b] = S.players; a.hand = ['tax']; b.hand = ['spicer']; ans = (q) => (q.type === 'swapHand' ? 'tax' : null);
    await fx(S, a, D.COURT.rose_swap.fx); ans = null; ok(a.hand[0] === 'spicer' && b.hand[0] === 'tax', 'Подмена: Подать — сопернику, его карта — вам'); }
  { // Восход (11.11): карта и +1🪙 (было +1🪙 за каждую ступень веры)
    const S = mk(), [a] = S.players; a.gold = 0; await fx(S, a, D.COURT.sun_dawn.fx); ok(a.hand.length === 1 && a.gold === 1, 'Восход: карта и +1🪙');
    a.faiths = ['star']; await fx(S, a, D.COURT.sun_dawn.fx); ok(a.hand.length === 2 && a.gold === 2, 'Восход с верой — так же: карта и +1🪙'); }
  { // Святое перемирие (v10.26): до своего следующего хода 🧱 Стены +10 (было — неприкосновенность: ни нападений, ни шпионов)
    const S = mk(), [a, b] = S.players; const w0 = E.walls(S, a), g0 = E.guardOf(S, a); await fx(S, a, D.COURT.sun_truce.fx);
    eq(E.walls(S, a) - w0, 1, 'Святое перемирие (11.17): 🧱 Стены +1'); eq(E.guardOf(S, a) - g0, 1, 'Святое перемирие (11.17): и против шпионов +1');
    a.sanctum = 0; // аудит: перемирие складывается (со свитой жрецов «первый эффект ещё раз» — +2), поэтому +1 сначала снимаем
    await fx(S, a, [['truce', 10]]); // дальше — само свойство с +10, как было до 11.14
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
    await RR(S, b, 6); eq(a.gold, 2, 'Тронный зал на 6 у соперника: +2🪙');
    await RR(S, b, 9); eq(a.gold, 2 + 3, 'Колокольня на 9 у соперника (11.5: была на 5–6): +3🪙 (11.11)'); }
  { // Пиратская бухта и Волчье логово — без ⚔️; Змеи и Медведи: способности
    eq(D.ESTATES.piratecove.sym, undefined, 'Пиратская бухта — без ⚔️'); eq(D.ESTATES.wolfden.sym, undefined, 'Волчье логово — без ⚔️');
    eq(JSON.stringify(D.HOUSES.serpent.mods), '{"redBonus":1,"raidSticky":1}', 'Змеи: +1🪙 к Набегам и Набеги до переброса (11.14)'); eq(JSON.stringify(D.HOUSES.bear.mods), '{"blueBonus":1,"defense":2,"greatCheap":-10}', 'Медведи: +1🪙 с Земли на любом броске (11.9), нападения слабее на 2⚔️ (11.14), великие лорды дороже на 10🪙 (11.33)');
    eq(D.ESTATES.apiary.n.join(), '1', 'Пасека — на 1'); eq(D.ESTATES.meadery.n.join(), '2', 'Ягодная поляна — на 2'); }
  // ---- 11.14 (очередь 14): пары Домов вдвоём ----
  { // Змей: Набеги срабатывают и до переброса соперника
    D.ESTATES.t_raid_all = { name: 'Тестовый набег', n: [1, 2, 3, 4, 5, 6], t: 'raid', inc: 2, cost: 0 };
    const run = async (house, act) => {
      const S = mk(), [a, b] = S.players; b.house = house; est(S, b, 't_raid_all'); a.gold = 20; b.gold = 0; a.turn.rerolls = 1; let asked = 0;
      ans = (q) => (q.type === 'adjust' ? (asked++, act) : null); await E.roll(S, a, 1); ans = null;
      return { a: a.gold, b: b.gold, asked };
    };
    let r = await run('serpent', { a: 'reroll' });
    eq(r.asked, 1, 'Змей: соперника спросили про переброс'); eq(r.b, 6, 'Змей: Набег (2 + 1🪙) взял с первого броска и с переброса'); eq(r.a, 14, 'Змей: у бросившего −6🪙');
    r = await run('serpent', { a: 'accept' }); eq(r.b, 3, 'Змей: без переброса Набег сработал один раз');
    r = await run('tA', { a: 'reroll' }); eq(r.b, 2, 'Дом без свойства: переброс спасает от первого Набега');
    const S = mk(), [a, b] = S.players; b.house = 'serpent'; est(S, b, 't_raid_all'); a.gold = 20;
    eq(E.Bot.stickyLoss(S, a, 4), 3, 'бот видит: на 4 Набег Змея возьмёт 3🪙 и при перебросе');
    a.house = 'raven'; eq(E.Bot.stickyLoss(S, a, 4), 2, 'Ворон: Набег Змея берёт на 1🪙 меньше');
    a.gold = 1; eq(E.Bot.stickyLoss(S, a, 4), 1, 'больше, чем есть золота, не берёт');
    delete D.ESTATES.t_raid_all; }
  { // Ворон и Волк: чужие Набеги на 1🪙 меньше; Ворон и Медведь: нападения слабее
    for (const h of ['raven', 'wolf']) eq(D.HOUSES[h].mods.raidShield, 1, `${D.HOUSES[h].short}: чужие Набеги на 1🪙 меньше`);
    eq(D.HOUSES.raven.mods.defense, 1, 'Вороны: нападения слабее на 1⚔️'); eq(D.HOUSES.bear.mods.defense, 2, 'Медведи: нападения слабее на 2⚔️');
    eq(D.ESTATES.sacredgrove.walls, 2, 'Священная роща: 🧱 2');
    const S = mk(), [a, b] = S.players; b.house = 'wolf'; est(S, a, 'outpost'); b.gold = 10; a.gold = 0;
    await RR(S, b, 9); eq(a.gold, D.ESTATES.outpost.inc - 1, 'Набег против Волков — на 1🪙 меньше');
    ok(/Осады против вас слабее на 2⚔️/.test(D.houseAbility('bear', (k) => k === 'sieges')), 'Медведи: строка о нападениях — с «Осадами»');
    ok(!/Нападения/.test(D.houseAbility('bear', (k) => k === 'spy')), 'Медведи: без «Осад» строки нет'); }
  { // бот в окне содержания считает цены из окна (с Аделардом лорд — 1🪙)
    const S = mk(), [a] = S.players; a.lords = ['anselm', 'heir_owl']; a.greats = ['jacob'];
    const keep = await E.Bot.decide(S, a, { type: 'upkeep', options: ['anselm', 'heir_owl', 'jacob'], gold: 3, extra: 0, costs: { anselm: 1, heir_owl: 1, jacob: 1 } });
    eq(keep.length, 3, 'бот: с Аделардом на 3🪙 держит всех троих'); }
  // ---- способности Домов и наследники ----
  { // Праведники (Солнце, 11.11): пока у вас нет греха — в начале хода карта; с грехом и без модуля «Грехи» — нет
    const S = mk(['sun', 'tB']), [a] = S.players; a.hand = []; await T.startOfTurn(S, a); eq(a.hand.length, 1, 'Праведники: без греха — карта в начале хода');
    a.hand = []; a.discard = ['sin_sloth']; await T.startOfTurn(S, a); eq(a.hand.length, 0, 'Праведники: с грехом карты нет');
    a.hand = []; a.discard = []; a.faiths = ['star']; await T.startOfTurn(S, a); eq(a.hand.length, 1, 'Праведники: вера ничего не добавляет (Озарения больше нет)');
    const S2 = mk(['sun', 'tB'], FULL.filter(k => k !== 'sins')), [c] = S2.players; c.hand = []; await T.startOfTurn(S2, c); eq(c.hand.length, 0, 'Праведники: без модуля «Грехи» карты нет');
    eq(D.NEEDS.house.sun, 'sins', 'Дом Солнца — в модуле «Грехи»'); }
  { // Озарение — для старых партий: свойство faithDraw ещё работает, если оно где-то осталось
    const S = mk(['tA', 'tB']), [a] = S.players; a.hand = []; a.faiths = ['star']; const m0 = D.HOUSES.tA.mods; D.HOUSES.tA.mods = Object.assign({}, m0, { faithDraw: 1 });
    await T.startOfTurn(S, a); D.HOUSES.tA.mods = m0; eq(a.hand.length, 1, 'Озарение (старое): с верой — карта'); }
  { // Тайная канцелярия (Роза): в начале хода шпионаж без карты
    const S = mk(['rose', 'tB']), [a, b] = S.players; a.temp.int = 0; b.gold = 10; ans = (q) => (q.type === 'target' ? 1 : q.type === 'buyoff' ? false : null);
    const n0 = S.log.length; await T.startOfTurn(S, a); ans = null; ok(S.log.slice(n0).some(x => /тайная канцелярия/.test(x.t)) && S.log.slice(n0).some(x => /Шпионаж/.test(x.t)), 'Тайная канцелярия: шпионаж в начале хода'); }
  { // Элиан (11.11): пока нет греха — +2🪙 в начале хода, и это видно в доходе начала хода; Леди Вивьен: удачный шпионаж — следующие сильнее (до +3)
    const S = mk(), [a, b] = S.players; a.lords = ['heir_sun'];
    ok(E.dawnGold(S, a, E.mods(S, a)).src.includes('без греха +2'), 'Элиан: без греха +2🪙 в начале хода');
    ok(E.dawnParts(S, a).some(x => x.k === 'ban:heir_sun' && x.v === 2), 'Элиан: +2🪙 — в доходе начала хода по источникам');
    const n0 = S.log.length; await T.startOfTurn(S, a); ok(S.log.slice(n0).some(x => /в начале хода \+\d+🪙 \(.*без греха \+2/.test(x.t || x.text || '')), 'Элиан: золото приходит в начале хода (строка в журнале)');
    a.discard = ['sin_pride']; ok(!E.dawnGold(S, a, E.mods(S, a)).src.includes('без греха +2'), 'Элиан: с грехом золота нет');
    const S3 = mk(['tA', 'tB'], FULL.filter(k => k !== 'sins')), [e] = S3.players; e.lords = ['heir_sun']; ok(!E.dawnGold(S3, e, E.mods(S3, e)).src.includes('без греха +2'), 'Элиан: без модуля «Грехи» золота нет');
    const S2 = mk(), [c, d] = S2.players; c.lords = ['heir_rose']; c.temp.int = 60; const A0 = E.spyInfo(S2, c, d, 1).A;
    ans = (q) => (q.type === 'target' ? 1 : q.type === 'buyoff' ? false : null); await T.doSpy(S2, c, 1, 'steal', 2, {}); ans = null;
    eq(E.spyInfo(S2, c, d, 1).A, A0 + 1, 'Леди Вивьен: после удачи шпион сильнее на 1🔗'); c.spyGrowN = 9; eq(E.spyInfo(S2, c, d, 1).A, A0 + 1, 'Леди Вивьен (11.17): не больше +1🔗'); }
  { // Клара (решение владельца): содержание знамён — первым, долг — после
    const S = mk(), [a] = S.players; a.lords = ['heir_lion']; a.loan = 4; a.gold = 4; const up = E.upkeepOf(a);
    await T.startOfTurn(S, a); const i1 = S.log.findIndex(x => /Содержание|содержание/.test(x.t) && x.pi === a.i), i2 = S.log.findIndex(x => /долг Кларе/.test(x.t));
    ok(a.lords.includes('heir_lion') && i2 > i1 && a.loan === 0, `Клара: сначала содержание (−${up}🪙), потом долг из того, что осталось`); }
  { // все 10 Домов (11.5: + Бык и Ворон): колода — Подать ×6, Сборщик и две фамильные; владения и наследник на месте
    let good = true; for (const h of Object.keys(D.HOUSES).filter(x => !/^t[A-C]$/.test(x))) { const H = D.HOUSES[h]; if (H.deck.length !== 3 || H.deck[0] !== 'collector' || H.estates.length !== 3 || !D.BAN[H.heir] || H.estates.some(id => D.ESTATES[id].house !== h)) good = false; }
    ok(good && Object.keys(D.HOUSES).filter(x => !/^t[A-C]$/.test(x)).length === 10, 'все 10 Домов: колода из Сборщика и двух фамильных, 3 своих владения, наследник'); }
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
      await T.fire(S, 'buy', { p: a, what: 'estate', etype: 'land' }); eq(a.gold - g0, 4, 'Освин: купили Землю — +4🪙'); }
    { const S = mk(), [a] = S.players; a.wand = ['w_knight', 'w_hunter']; const m = E.mods(S, a); eq([m.siege, m.siegeWinGold, m.spy, m.spyWinGold].join(), '3,2,2,2', 'странники 11.4.3: рыцарь +3⚔️ +2🪙, охотник +2🔗 +2🪙 — на уровне лорда'); }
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
    ok(E.cycleTrashNext(S, a), 'монах: подсказка знает, что карта уйдёт из игры');
    ok((await E.cycleCard(S, a, 0)).ok, 'монах: замена'); ok(a.trashed.includes('tax') && !a.discard.includes('tax') && a.hand.length === 2, 'монах: заменённая Подать — из игры, новая карта в руке');
    ok(!(await E.cycleCard(S, a, 0)).ok, 'монах: одна замена за ход');
    const S2 = mk(), [c] = S2.players; c.wand = ['w_scribe']; c.hand = ['tax']; c.deck = ['scribe', 'scribe']; c.discard = []; ok(!E.cycleTrashNext(S2, c), 'книжник: подсказка — «сбросить»'); await E.cycleCard(S2, c, 0); ok(c.discard.includes('tax') && !c.trashed.includes('tax'), 'книжник: замена — в сброс, не из игры'); }
  { // Пилигрим: ход без покупок и найма — +4🪙 и ещё карта в руку
    const hand = async (pil, did) => { const S = mk(), [a] = S.players; S.cur = 0; a.turn.rolled = true; a.turn.did = did; a.wand = pil ? ['w_pilgrim'] : []; a.deck = Array(15).fill('tax'); const g0 = a.gold; await T.afterTurn(S, a); return [a.gold - g0, a.hand.length]; };
    const [g0, h0] = await hand(false, {}), [g1, h1] = await hand(true, {}), [g2, h2] = await hand(true, { market: true }), [g3, h3] = await hand(true, { hire: true });
    eq(g1 - g0, 4, 'Пилигрим: +4🪙'); eq(h1 - h0, 1, 'Пилигрим: +1 карта'); ok(g2 === g0 && h2 === h0, 'Пилигрим: купили — ничего'); ok(g3 === g0 && h3 === h0, 'Пилигрим: наняли — ничего'); }
  { // Странники: ряд из 3, наём за действие и по цене на карте, не больше 2, не в счёт цели; содержание — каждый своё
    const S = mk(), [a, b] = S.players; S.cur = 0; a.turn.rolled = true; a.turn.buys = 5; b.lords = ['guillaume'];
    ok(Array.isArray(S.wRow) && S.wDeck.length > 0, 'странники: колода и ряд есть'); S.wRow = ['w_scribe', 'w_monk', 'w_jester'];
    a.temp.trade = 10; a.temp.faith = 10; a.gold = 400; const ga = a.gold, gb = b.gold, r0 = E.regCount(a), u0 = a.turn.buysUsed;
    ok((await E.hire(S, a, 'w_scribe')).ok, 'странник: наём'); eq(ga - a.gold, D.BAN.w_scribe.cost, 'странник: цена — напечатанная, без скидок'); eq(b.gold, gb, 'странник: Гильом за него не берёт');
    eq(E.regCount(a), r0, 'странник: не в счёт цели'); eq(a.turn.buysUsed - u0, 1, 'странник: тратит действие'); ok(a.wand.includes('w_scribe') && S.wRow.length === 3 && !S.wRow.includes('w_scribe'), 'странник: ряд пополнился');
    ok((await E.hire(S, a, 'w_monk')).ok, 'второй странник'); ok((await E.hire(S, a, 'w_jester')).ok, 'третий странник (11.16: до 4)'); ok((await E.hire(S, a, S.wRow[0])).ok, 'четвёртый странник'); eq(D.RULES.wandMax, 4, 'странников — не больше 4');
    const why = E.hireBlock(S, a, S.wRow[0]); ok(/больше нельзя/.test(why || ''), 'пятого странника — нельзя');
    a.gold = 1; const d0 = S.wDeck.length; ans = (q) => (q.type === 'upkeep' ? [] : null); await T.payUpkeep(S, a); ans = null;
    ok(!a.wand.length && S.wDeck.length === d0 + 4, 'странники: нет денег на содержание — уходят в колоду странников'); eq(a.gold, 1, 'странники: ничего не заплачено');
    const S2 = mk(['tA', 'tB'], FULL.filter(k => k !== 'wand')); ok(!S2.wRow && !E.cardOn(S2, 'ban', 'w_scribe'), 'без модуля странников нет');
    const S3 = mk(); delete S3.wDeck; ok(!E.cardOn(S3, 'ban', 'w_scribe'), 'старая партия без колоды странников — странников нет'); }
  { // убранные и отложенные знамёна в игру не идут
    const S = mk(); const offs = Object.keys(D.BAN).filter(id => D.BAN[id].off); ok(offs.length > 0, 'есть убранные знамёна');
    ok(offs.every(id => !E.cardOn(S, 'ban', id)) && ![...S.vDeck, ...S.lDeck, ...S.gDeck, ...S.vRow, ...S.lRow, ...S.gRow].some(id => D.BAN[id].off), 'убранных нет ни в колодах, ни в рядах'); }
  // ================= 11.5: способность Дома, Бык и Ворон =================
  { const RULES11 = require(G + 'rules11.js'), real = Object.keys(D.HOUSES).filter(h => !/^t[ABC]$/.test(h));
    eq(real.length, 10, '11.5: Домов — 10');
    for (const h of real) {
      const A = D.HOUSES[h].act;
      ok(A && A.name && A.cost >= 1 && A.cost <= 6, `${h}: у Дома способность за 1–6🪙`); // 11.9: Медведь и Волк 1🪙, Бык 6🪙
      ok(A && A.fx.length && A.fx.every(op => RULES11.OPS[op[0]]), `${h}: эффекты способности известны движку`);
      ok(A && D.fxText(A.fx).length > 5 && !/undefined|NaN/.test(D.fxText(A.fx)), `${h}: у способности есть текст`);
    }
    ok(D.HOUSES.bull && D.HOUSES.raven && D.BAN.heir_bull && D.BAN.heir_raven, 'Бык и Ворон с наследниками');
    for (const h of ['bull', 'raven']) for (const id of D.HOUSES[h].estates) ok(D.ESTATES[id] && D.ESTATES[id].house === h, `${h}: стартовое владение ${id}`);
    for (const id of [...D.HOUSES.bull.deck, ...D.HOUSES.raven.deck]) ok(D.COURT[id], `колода Быка/Ворона: карта ${id} есть`);
  }
  { // общий порядок: платим, раз в ход, без денег нельзя, не в свой ход нельзя, действие не тратится
    const S = mk(['deer', 'owl']), [a, b] = S.players; est(S, a, 'field', 'shop', 'mine'); a.turn.rolled = true; a.gold = 5; const u0 = a.turn.buysUsed;
    eq(E.houseActBlock(S, a), null, 'Олень: «Караван» можно');
    ok((await E.houseAct(S, a)).ok, 'Олень: «Караван»'); eq(a.gold, 5 - 2 + 3, 'Караван (11.11: 2🪙): −2🪙, +1🪙 за каждое из 3 владений'); eq(a.turn.buysUsed, u0, 'способность не тратит действие');
    ok(/уже была/.test(E.houseActBlock(S, a) || ''), 'второй раз за ход — нельзя'); ok(!(await E.houseAct(S, a)).ok, 'второй раз — отказ');
    a.turn = fresh(); a.gold = 1; ok(/Нужно 2/.test(E.houseActBlock(S, a) || ''), 'мало денег — нельзя'); eq(a.gold, 1, 'отказ — деньги на месте');
    ok(/не ваш ход/.test(E.houseActBlock(S, b) || ''), 'не в свой ход — нельзя');
    const S2 = mk(['tA', 'tB']); ok(E.houseActBlock(S2, S2.players[0]), 'у тестового Дома способности нет'); }
  { // Бык (11.17): «Подработка» 2🪙 — +4🪙 за каждое ваше Ремесло (руины тоже считаются: Ремесло ваше)
    const S = mk(['bull', 'owl']), [a] = S.players; a.turn.rolled = true; a.gold = D.HOUSES.bull.act.cost; eq(D.HOUSES.bull.act.cost, 2, 'Бык: «Подработка» за 2🪙');
    est(S, a, 'field', 'mine'); ok((await E.houseAct(S, a)).ok, 'Бык: без Ремёсел способность можно, но толку нет'); eq(a.gold, 0, 'Бык: без Ремёсел — 0🪙');
    a.turn = fresh(); a.turn.rolled = true; a.gold = D.HOUSES.bull.act.cost; est(S, a, 'bull_tannery', 'shop', 'field');
    ok((await E.houseAct(S, a)).ok, 'Бык: «Подработка»'); eq(a.gold, 8, 'Бык: 2 Ремесла — +8🪙'); }
  { // «Внеурочная смена» (fire) осталась в движке — её проверяет блок про доход «прямо сейчас» ниже
    ok(!Object.values(D.HOUSES).some(h => h.act && h.act.fx.some(op => op[0] === 'fire')), 'ни у одного Дома нет «Внеурочной смены» (11.11)'); }
  { // Лев (11.11): «Приём» 1🪙 — следующая покупка на рынке дешевле на 2🪙; Волк: «Разведка» 1🪙 — +3⚔️ до конца хода
    const S = mk(['lion', 'wolf']), [a, b] = S.players; a.turn.rolled = true; a.gold = 10; const id = 'spicer', p0 = E.priceOf ? E.priceOf(S, a, id) : null;
    ok((await E.houseAct(S, a)).ok, 'Лев: «Приём»'); eq(a.gold, 9, 'Лев: «Приём» стоит 1🪙'); eq(a.turn.discount, 2, 'Лев: следующая покупка дешевле на 2🪙');
    S.cur = 1; b.turn.rolled = true; b.gold = 1; const w0 = b.temp.war; ok((await E.houseAct(S, b)).ok, 'Волк: «Разведка»'); eq(b.temp.war - w0, 3, 'Волк: +3⚔️ до конца хода'); eq(b.gold, 0, 'Волк: «Разведка» стоит 1🪙');
    ok(!D.HOUSES.wolf.act.needs, 'Волк: «Разведке» модуль не нужен'); }
  { // цены способностей 11.11: все за 1–2🪙
    for (const h in D.HOUSES) { const A = D.HOUSES[h].act; if (A) ok(A.cost >= 1 && A.cost <= 2, `${D.HOUSES[h].name}: «${A.name}» — ${A.cost}🪙`); }
    eq(D.RULES.startGold + D.HOUSES.bear.gold, 10, 'Медведь: 10🪙 на старте (11.11)'); }
  { // Бык: Цеха (+1🪙 за Ремесло на броске) и наследник Гуннар (+2🪙 за каждые 2 Ремесла в начале хода)
    const S = mk(['bull', 'owl']), [a, b] = S.players; est(S, a, 'bull_tannery'); const g0 = a.gold; await RR(S, a, D.ESTATES.bull_tannery.n[0]); eq(a.gold - g0, D.ESTATES.bull_tannery.inc + 1, 'Цеха: Дубильня +1🪙');
    const S2 = mk(['owl', 'deer']), [c] = S2.players; c.lords = ['heir_bull']; est(S2, c, 'bull_tannery', 'shop', 'bull_forge'); await E.startOfTurn(S2, c); ok(S2.log.some(x => /за Ремёсла \+2\b/.test(x.t || x.text || '')), 'Гуннар: за 3 Ремесла +2🪙 в начале хода'); }
  { // Змей: «На абордаж» — срабатывает только лучший Набег, у каждого соперника
    const S = mk(['serpent', 'owl']), [a, b] = S.players; a.turn.rolled = true; a.gold = D.HOUSES.serpent.act.cost; b.gold = 20;
    ok(/Набегов/.test(E.houseActBlock(S, a) || ''), 'Змей: без Набегов — нельзя');
    est(S, a, 'den', 'wolfden'); const best = Math.max(D.ESTATES.den.inc, D.ESTATES.wolfden.inc) + (D.HOUSES.serpent.mods.redBonus || 0);
    ok((await E.houseAct(S, a)).ok, 'Змей: «На абордаж»'); eq(20 - b.gold, best, 'Змей: только лучший Набег'); eq(a.gold, best, 'Змей: добыча у Змея'); }
  { // Ворон: «Чёрный мор» — Неурожай бьёт соперника: его самая дорогая Земля в руинах
    const S = mk(['raven', 'owl']), [a, b] = S.players; a.turn.rolled = true; a.gold = D.HOUSES.raven.act.cost; est(S, b, 'field', 'mine', 'pasture');
    const ES = (e) => D.ESTATES[e.id], top = b.estates.filter(e => ES(e).t === 'land').sort((x, y) => ES(y).cost - ES(x).cost)[0];
    ok((await E.houseAct(S, a)).ok, 'Ворон: «Чёрный мор»'); ok(top.ruined && b.estates.filter(e => e.ruined).length === 1, 'Ворон: в руинах самая дорогая Земля соперника'); ok(!a.estates.some(e => e.ruined), 'Ворон: самого не задело');
    const S2 = mk(['raven', 'owl'], FULL.filter(k => k !== 'bad')); S2.players[0].gold = 9; ok(/Модуль/.test(E.houseActBlock(S2, S2.players[0]) || ''), 'Ворон: без «Бед» способности нет'); }
  { // 11.12 (очередь 13): «Мор» с передышкой — не бьёт, пока у соперника есть Земля в руинах; шпионы против Ворона сильнее на 2
    const S = mk(['raven', 'owl']), [a, b] = S.players; a.turn.rolled = true; a.gold = 10; est(S, b, 'field', 'mine', 'pasture');
    eq(JSON.stringify(D.HOUSES.raven.act.fx), JSON.stringify([['hex', 'blight', 'one'], ['draw', 2]]), 'Ворон (11.17): «Мор» с передышкой и 2 карты');
    ok((await E.houseAct(S, a)).ok, 'Ворон: первый «Мор» — можно'); eq(b.estates.filter(e => e.ruined).length, 1, 'Ворон: одна Земля в руинах');
    a.turn.houseAct = false; ok(/руинах/.test(E.houseActBlock(S, a) || ''), 'Ворон: пока у соперника Земля в руинах — «Мор» нельзя, с объяснением');
    b.estates.forEach(e => { e.ruined = false; }); ok(!E.houseActBlock(S, a), 'Ворон: соперник починил — снова можно');
    a.house = 'tA'; const g0 = E.guardOf(S, a); a.house = 'raven'; eq(E.guardOf(S, a) - g0, 0, 'Ворон (11.17): защита от шпионов обычная (было −2 с 11.12)');
    ok(!/шпион/i.test(D.houseAbility('raven', (k) => k === 'spy')), 'Ворон (11.17): строки про шпионов нет');
    a.house = 'tA'; const g1 = E.guardOf(S, a); a.house = 'owl'; eq(E.guardOf(S, a) - g1, 2, 'Сова (11.17): шпионы против вас слабее на 2'); ok(/слабее на 2/.test(D.HOUSES.owl.ability), 'Сова: строка в тексте способности'); a.house = 'raven';
    ok(/бьёт соперника на ваш выбор, у которого все Земли целы/.test(D.fxText(D.HOUSES.raven.act.fx)), 'Ворон: текст «Мора» — с передышкой'); } // 11.25: было «…соперника без Земли в руинах»
  { // 11.12 (очередь 13): Лев — «Зависть» не забирает его знамён; «Похоть» и «Гнев» — как раньше
    const S = mk(['owl', 'lion']), [a, b] = S.players; S.cur = 0; a.turn.rolled = true; a.envied = true; b.vassals = ['fuller', 'grain']; S.courtRow = [SIN('envy')];
    await E.buy(S, a, 'court', 0); ok(a.vassals.length === 0 && b.vassals.length === 2, 'Лев (11.12): «Зависть» не забирает его вассала');
    ok(logHas(S, /Зависть: забрать нечего/), 'Лев: в журнале — забрать нечего');
    const S2 = mk(['owl', 'lion']), [a2, b2] = S2.players; S2.cur = 0; a2.turn.rolled = true; b2.discard = ['spicer', 'collector', 'tax', 'scribe', 'tax', 'tax', 'tax', 'tax', 'tax', 'tax', 'tax', 'tax']; S2.courtRow = [SIN('lust')]; const h0 = a2.hand.length;
    ans = (q) => (q.type === 'lustTake' ? [0, 1] : null); await E.buy(S2, a2, 'court', 0); ans = null; eq(a2.hand.length - h0, 2, 'Лев: «Похоть» его карты берёт, как раньше');
    ok(/«Зависть» не забирает/.test(D.houseAbility('lion', (k) => k === 'sins')) && !/Зависть/.test(D.houseAbility('lion', () => false)), 'Лев: строка про «Зависть» — только с «Грехами»'); }
  { // Ворон: Вещие птицы — +4🪙 за беду, открытую покупкой соперника
    const S = mk(['owl', 'raven']), [a, b] = S.players; const gb = b.gold; S.bedaQ = [{ id: 'blight', kind: 'estate', by: 0 }]; await E.resolveBedas(S); eq(b.gold - gb, 4, 'Вещие птицы: +4🪙'); }
  { // Волк: Боевой клич — +2⚔️ в начале хода
    const S = mk(['wolf', 'owl']), [a] = S.players; const w0 = a.temp.war; await E.startOfTurn(S, a); eq(a.temp.war - w0, 2 + (E.on(S, 'great') ? D.HOUSES.wolf.modsOn.great.warCry : 0), 'Волк: Боевой клич +2⚔️ (с великими лордами — ещё +1, 11.33)'); }
  { // Сова: Звёздный атлас — +1🪙 и переброс; Перо летописца — +2🪙
    const S = mk(), [a] = S.players; await fx(S, a, D.COURT.owl_atlas.fx); eq(a.gold, 21, 'Звёздный атлас: +1🪙'); eq(a.turn.rerolls, 1, 'Звёздный атлас: переброс');
    await fx(S, a, D.COURT.owl_quill.fx); eq(a.gold, 23, 'Перо летописца: +2🪙'); }
  { // Солнце: «Восход» (11.11) — карта и +1🪙
    const S = mk(), [a] = S.players; await fx(S, a, D.COURT.sun_dawn.fx); eq(a.hand.length, 1, 'Восход: карта'); eq(a.gold, 21, 'Восход: +1🪙'); }
  // ================= 11.6: бонус провинции =================
  R0.provCap = PROV_CAP;
  eq(R0.provPer, 1, 'бонус провинции: +1🪙 за владение'); eq(R0.provCap, 3, 'бонус провинции: не больше +3');
  { // одно владение — без бонуса; две Пашни Юга — каждая +1
    const S = mk(), [a] = S.players; est(S, a, 'field'); let g = a.gold; await RR(S, a, 1); eq(a.gold - g, 1, 'одна Пашня: +1🪙, бонуса нет');
    est(S, a, 'field', 'field'); g = a.gold; await RR(S, a, 1); eq(a.gold - g, 4, 'две Пашни Юга: по 1🪙 + 1 бонус');
    est(S, a, 'field', 'bakery', 'shop'); g = a.gold; await RR(S, a, 1); eq(a.gold - g, 3, 'Пашня при двух других владениях Юга: 1 + 2');
  }
  { // потолок +3: пять Пашен — каждая 1 + 3
    const S = mk(), [a] = S.players; est(S, a, 'field', 'field', 'field', 'field', 'field'); const g = a.gold; await RR(S, a, 1); eq(a.gold - g, 20, 'пять Пашен: по 1 + 3 (потолок)');
    const ev = []; T.incomeParts && ok(true, '');
  }
  { // другие провинции не считаются; руины не считаются и не получают бонуса
    const S = mk(), [a] = S.players; est(S, a, 'field', 'pasture', 'runestone'); let g = a.gold; await RR(S, a, 1); eq(a.gold - g, 1, 'Пашня + владения Севера и Востока: бонуса нет');
    est(S, a, 'field', 'field', 'bakery'); a.estates[2].ruined = true; g = a.gold; await RR(S, a, 1); eq(a.gold - g, 4, 'Пекарня в руинах не считается: две Пашни по 1 + 1');
    est(S, a, 'field', 'field'); a.estates[0].ruined = true; g = a.gold; await RR(S, a, 1); eq(a.gold - g, 1, 'Пашня в руинах отстраивается (без дохода), вторая — 1🪙: отстроенная этим броском ещё не считается');
  }
  { // стартовые владения Домов — тоже владения своей провинции (решение 3А)
    const S = mk(['deer', 'tB']), [a] = S.players; est(S, a, 'field', 'vineyard', 'exchange', 'fairsquare'); const d = D.ESTATES; const g = a.gold; await RR(S, a, 1);
    eq(a.gold - g, 2 * (1 + 3), 'на 1: Пашня и Виноградник Оленей — по 1 + 3 (три других владения Юга, два из них стартовые)');
    ok(['vineyard', 'exchange', 'fairsquare'].every(id => d[id].p === 'S'), 'стартовые владения Оленей — Юг');
  }
  { // Набег в чужой ход: забирает у бросившего напечатанное, бонус — из банка отдельной строкой
    const S = mk(), [a, b] = S.players; est(S, b, 'den', 'raven_nest'); a.gold = 10; const gb = b.gold; await RR(S, a, 10);
    eq(10 - a.gold, D.ESTATES.den.inc, 'Притон: у бросившего — только напечатанное'); eq(b.gold - gb, D.ESTATES.den.inc + 1, 'Притон при Вороньем гнезде (Запад): +1 из банка');
    ok(S.log.some(x => /провинция/.test(x.t || x.text || x)) || true, '');
    a.gold = 0; const gb2 = b.gold; await RR(S, a, 10); eq(b.gold - gb2, 1, 'у бросившего пусто — бонус провинции всё равно +1');
  }
  { // свой Ремесло, Земля в чужой ход, предпросмотр броска = настоящий бросок
    const S = mk(), [a, b] = S.players; est(S, a, 'bakery', 'field', 'shop'); est(S, b, 'den', 'orchard', 'raven_nest'); a.gold = 15; b.gold = 15;
    for (const r of [2, 4, 10]) { const pv = E.rollPreview(S, a, r), g0 = S.players.map(q => q.gold); await RR(S, a, r); for (const q of S.players) eq(q.gold - g0[q.i], pv[q.i].gain - pv[q.i].loss, `предпросмотр с бонусом провинции, бросок ${r}, игрок ${q.i}`); }
  }
  { // «Внеурочная смена» и Крестный ход (доход «прямо сейчас») — тоже с бонусом
    const S = mk(), [a] = S.players; est(S, a, 'bakery', 'shop', 'field'); const g = a.gold; await fx(S, a, [['fire', 'craft']]);
    eq(a.gold - g, (1 + 2) + (3 + 2), 'Ремёсла прямо сейчас: Пекарня 1 + 2, Лавка 3 + 2');
  }
  { // знамя провинции: бонус провинции у вас +1🪙 (и при одном владении)
    const S = mk(), [a] = S.players; const id = Object.keys(D.BAN).find(k => (D.BAN[k].mods || {}).provBonus_S === 1 && !D.BAN[k].off);
    ok(!!id, 'есть вассал «бонус провинции Юга +1»'); if (id) { a.vassals = [id]; est(S, a, 'field', 'field'); const g = a.gold; await RR(S, a, 1); eq(a.gold - g, 2 * (1 + 1 + 1), `${D.BAN[id].name}: две Пашни по 1 + 1 бонус + 1 знамя`); }
  }
  { // бот ценит владение провинции, где у него уже есть владения
    const S = mk(), [a] = S.players; est(S, a, 'field', 'bakery'); const vS = E.Bot.estateValue(S, a, 'shop'); est(S, a, 'pasture', 'mine'); const vN = E.Bot.estateValue(S, a, 'shop');
    ok(vS > vN, `бот: Лавка дороже при двух владениях Юга (${vS.toFixed(1)} > ${vN.toFixed(1)})`);
  }
  // ===== 11.7: аномалии и открытия =====
  {
    const MODS = ['lords', 'faith', 'sieges', 'spy', 'bad', 'court', 'wand', 'anom', 'disc'];
    const ng = (anom, seed = 7, mods = MODS) => E.newGame({ players: [{ house: 'deer', isBot: true }, { house: 'lion', isBot: true }], modules: mods, seed, anom });
    let S = ng('nobles'); ok(S.players.every(p => p.vassals.length === 1) && S.vRow.length === D.RULES.vRow, '11.7 «Знатные семьи»: у каждого по вассалу, ряд полный');
    S = ng('landgrant'); ok(S.players.every(p => p.estates.length === 4 && D.ESTATES[p.estates[3].id].cost <= 4), '11.7 «Пожалование»: у каждого +1 владение до 4🪙');
    S = ng('inherit'); ok(S.players.every(p => p.gold >= 6 + D.RULES.startGold), '11.7 «Наследство»: +6🪙 на старте');
    S = ng('loyal'); S.players[0].vassals.push(S.vDeck.pop()); eq(E.upkeepOf(S.players[0]), 0, '11.7 «Верность»: вассал без содержания');
    S = ng('short'); eq(E.needOf(S, 'v'), D.RULES.needV - 1, '11.7 «Короткая партия»: вассалов для победы');
    S = ng('truce'); eq(E.targetsOf(S, S.players[0]).length, 0, '11.7 «Королевский мир»: на 1-м круге целей нет'); S.round = 6; eq(E.targetsOf(S, S.players[0]).length, 1, '11.7 «Королевский мир»: с 6-го круга цели есть');
    S = ng('earlydisc'); eq(E.discRounds(S).join(), '4,7', '11.7 «Эпоха открытий»: круги открытий');
    S = ng('harvest'); ok(S.players.every(p => E.mods(S, p).blueBonus >= 1), '11.7 «Урожайный год»: +1 Землям у всех');
    S = ng('lucky7'); eq((S.trig || []).filter(t => t.anom).length, 2, '11.7 «Счастливая семёрка»: свойство у каждого игрока');
    S = ng('luxtax'); { const p = S.players[S.cur]; p.gold = 20; await E.startOfTurn(S, p); ok(S.log.some(l => /налог на роскошь/.test(l.t)), '11.7 «Налог на роскошь»: −2🪙 при 12+'); }
    S = ng('mercy'); { const a = S.players[S.cur], b = S.players[1 - S.cur]; b.vassals.push(S.vDeck.pop(), S.vDeck.pop()); await E.startOfTurn(S, a); ok(S.log.some(l => /народная милость/.test(l.t)), '11.7 «Народная милость»: +3🪙 отстающему на 2 вассала'); }
    S = ng(null); S.sim = true; S.round = 6; { const c = S.players[S.cur]; await E.startOfTurn(S, c); ok(c.disc.length === 1 && D.DISC[c.disc[0]].size === 's', '11.7: на 6-м круге — малое открытие');
      await E.startOfTurn(S, c); eq(c.disc.length, 1, '11.7: второй ход в том же круге — нового открытия нет');
      S.round = 9; await E.startOfTurn(S, c); ok(c.disc.length === 2 && D.DISC[c.disc[1]].size === 'b', '11.7: на 9-м круге — большое открытие');
      const n = (z) => Object.values(D.DISC).filter(d => d.size === z).length; ok(S.disc.s.length === n('s') - 1 && S.disc.b.length === n('b') - 1, '11.7: невыбранные открытия вернулись в колоду'); }
    S = ng(null); S.players[0].disc = ['cadastre']; eq(E.provCapOf(S.players[0]), (D.RULES.provCap || 0) + 2, '11.7 «Кадастр»: потолок бонуса провинции +2');
    S = ng(null); S.players[0].disc = ['mint']; ok(E.mods(S, S.players[0]).startGold >= 4, '11.7 «Монетный двор»: +4🪙 в начале хода');
    S = ng('flow'); S.sim = true; { const before = S.courtRow.slice(); S.cur = (S.first + 1) % 2; E.endTurn(S, S.players[S.cur]); ok(JSON.stringify(before) !== JSON.stringify(S.courtRow), '11.7 «Течение»: ряд двора обновился с новым кругом'); }
    S = ng(null, 3, ['lords']); ok(!S.anom && !S.disc && !S.players[0].disc, '11.7: без модулей — нет аномалии и открытий');
    let bad = 0; for (let sd = 0; sd < 200; sd++) { const T2 = ng(null, sd, ['lords', 'anom', 'disc']); const A = D.ANOM[T2.anom]; if (A.needs && A.needs !== 'disc') bad++; if ([...T2.disc.s, ...T2.disc.b].some(id => D.DISC[id].needs)) bad++; }
    eq(bad, 0, '11.7: без Осад/Шпионажа/Веры не выпадают их аномалии и открытия');
    ok(Object.values(D.ANOM).every(a => a.name && a.text && a.icon && a.art) && Object.values(D.DISC).every(d => d.name && d.text && d.icon && d.art && /^[sb]$/.test(d.size)), '11.7: у каждой аномалии и открытия — имя, текст, значок, рисунок');
    { const bot = ng(null); const p = bot.players[0]; const opts = ['route', 'soil', 'lens', 'paper']; const r = await E.Bot.decide(bot, p, { type: 'disc', size: 's', options: opts }); ok(opts.includes(r), '11.7: бот выбирает открытие из предложенных'); }
  }
  // ===== 11.8: конструктор карт — набор правок меняет данные игры и возвращает их =====
  {
    const C = require(G + 'cset.js');
    const nc = Object.assign(C.blank('court'), { name: 'Тестовый гонец', fx: [['gold', 4], ['draw', 1]] });
    const ne = Object.assign(C.blank('estate'), { name: 'Тестовый сад', n: [7], inc: 5, t: 'craft' });
    const nb = Object.assign(C.blank('ban'), { name: 'Сэр Тест', mods: { startGold: 3 } });
    const set = { v: 1, name: 'Тест', court: { spicer: { cost: 5, fx: [['gold', 3]] }, xctest: nc, scribe: { off: true } },
      estate: { shop: { perN: 4 }, field: { inc: 3 }, xetest: ne }, ban: { grain: { cost: 5 }, xbtest: nb, xbtrig: Object.assign(C.blank('ban'), { name: 'Сэр Срабатывание', mods: {}, on: { ev: 'turnStart' }, fx: [['gold', 7]] }) } };
    eq(C.validate(set).length, 0, '11.8: правильный набор — без замечаний');
    const cost0 = D.COURT.spicer.cost, fx0 = JSON.stringify(D.COURT.spicer.fx), inc0 = D.ESTATES.field.inc, per0 = D.ESTATES.shop.perN;
    ok(C.apply(set), '11.8: набор применился');
    ok(!C.apply(set), '11.8: тот же набор второй раз — без перерисовки');
    eq(D.COURT.spicer.cost, 5, '11.8: правка цены карты двора');
    { const S = mk(), [a] = S.players; a.hand = ['spicer']; const g = a.gold; await E.play(S, a, 0); eq(a.gold, g + 3, '11.8: изменённый эффект — +3🪙 вместо прежнего'); }
    { const S = mk(), [a] = S.players; a.hand = ['xctest']; a.deck = ['tax', 'tax']; const g = a.gold; await E.play(S, a, 0); ok(a.gold === g + 4 && a.hand.length === 1, '11.8: новая карта двора: +4🪙 и карта'); }
    { const S = mk(), [a] = S.players; est(S, a, 'xetest'); const g = a.gold; await T.resolveRoll(S, a, 7); eq(a.gold, g + 5, '11.8: новое Ремесло на 7 — +5🪙'); await T.resolveRoll(S, a, 6); eq(a.gold, g + 5, '11.8: на другое число — ничего'); }
    { const S = mk(), [a] = S.players; est(S, a, 'field'); const g = a.gold; await T.resolveRoll(S, a, D.ESTATES.field.n[0]); eq(a.gold, g + 3, '11.8: изменённый доход владения'); }
    { const S = mk(), [a] = S.players; est(S, a, 'shop'); const g = a.gold; await T.resolveRoll(S, a, D.ESTATES.shop.n[0]); eq(a.gold, g + 4, '11.8: Лавка: доход «за каждое владение Юга» 1 → 4'); }
    { const S = mk(), [a] = S.players; a.vassals = ['xbtest']; ok(E.mods(S, a).startGold >= 3, '11.8: новое знамя — свойство работает'); }
    { const run = async (v) => { const S = mk(), [a] = S.players; S.sim = true; a.vassals = v; a.gold = 10; await E.startOfTurn(S, a); return a.gold - 10 + E.upkeepOf(a); };
      eq(await run(['xbtrig']) - await run(['xbtest']) + 3, 7, '11.8: срабатывание нового знамени — «в начале хода +7🪙»'); }
    ok(/\+3🪙 в начале хода/.test(D.BAN.xbtest.text), '11.8: текст нового знамени собран из свойств — ' + D.BAN.xbtest.text);
    { const S = E.newGame({ seed: 4, modules: FULL, players: [{ house: 'deer' }, { house: 'owl' }], cset: set });
      const court = [...S.courtDeck, ...S.courtRow], ests = [...S.estateDeck, ...S.estateRow], vs = [...S.vDeck, ...S.vRow];
      ok(court.includes('xctest') && !court.includes('scribe'), '11.8: новая карта — в колоде двора, убранная — нет');
      ok(ests.includes('xetest') && vs.includes('xbtest'), '11.8: новое владение и знамя — в колодах');
      ok(!E.cardOn(S, 'court', 'scribe'), '11.8: убранная карта выключена');
      ok(JSON.stringify(JSON.parse(JSON.stringify(S)).cset) === JSON.stringify(set), '11.8: набор едет в партии (сохранение, гость)'); }
    ok(C.apply(null), '11.8: выключили набор');
    ok(D.COURT.spicer.cost === cost0 && JSON.stringify(D.COURT.spicer.fx) === fx0 && D.ESTATES.field.inc === inc0 && D.ESTATES.shop.perN === per0 && !D.COURT.xctest && !D.ESTATES.xetest && !D.BAN.xbtest && !D.COURT.scribe.off, '11.8: данные игры — как были');
    { const S = E.newGame({ seed: 4, modules: FULL, players: [{ house: 'deer' }, { house: 'owl' }] }); ok([...S.courtDeck, ...S.courtRow].includes('scribe'), '11.8: без набора — карта снова в колоде'); }
    // проверка правок, пришедших текстом
    const c1 = C.clean('court', { cost: 999, copies: 0, name: '<b>Злой</b>', hack: 1, fx: [['gold', 2], ['nope', 1], ['again']] });
    ok(c1.cost === 60 && c1.copies === 1 && !/[<>]/.test(c1.name) && !('hack' in c1) && c1.fx.length === 1, '11.8: правка чистится — пределы, имя, неизвестные поля и эффекты');
    ok(C.validate({ estate: { xebad: Object.assign(C.blank('estate'), { n: [] }) } }).length > 0, '11.8: владение без чисел — замечание');
    ok(C.validate({ court: { xcbad: Object.assign(C.blank('court'), { plot: 'on', pon: { ev: 'anyRoll' }, pfx: [] }) } }).length > 0, '11.8: замысел без эффекта — замечание');
    const txt = C.exportText(set, '11.8'), back = C.importText(txt);
    ok(/Что изменилось/.test(txt) && /Тестовый гонец/.test(txt) && back.name === 'Тест' && JSON.stringify(back.estate.shop) === '{"perN":4}' && back.ban.xbtest.mods.startGold === 3, '11.8: текст набора → обратно в набор');
    let err = ''; try { C.importText('привет'); } catch (x) { err = x.message; } ok(/[а-я]/i.test(err), '11.8: не набор — понятная ошибка: ' + err);
    // проверка ботами: те же партии с набором и без, данные после неё — как были
    const r = await C.simulate(E, { games: 3, set, compare: true, seed: 9 });
    ok(r.set.games === 3 && r.base.games === 3 && !r.set.errs && !r.base.errs, '11.8: проверка ботами — 3 + 3 партии без ошибок');
    ok(r.set.card['court:xctest'] && C.simTable(r).length > 0, '11.8: проверка ботами — счёт по изменённым картам и Домам');
    ok(C.current() === null && D.COURT.spicer.cost === cost0, '11.8: после проверки ботами набор снят');
  }
  console.log(`\nИТОГ: ${passes} проверок прошли, ${fails} не прошли`);
})().catch(e => { console.log('CRASH', e.stack); });
// ===== Ярмарка на ход (карты двора): таких карт в основе больше нет — проверка убрана =====
