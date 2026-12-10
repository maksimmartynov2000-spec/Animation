// Аудит ботов 11.16 (цены знамён ×3): запас на содержание, пошлины, откуп от шпиона, пороги в долях цены знамени.
// node tests/audit/bots.js — в конце «ИТОГ: N проверок прошли, M не прошли»
const G = require('path').join(__dirname, '..', '..', 'src') + '/';
const E = require(G + 'engine.js'), D = E.D, B = E.Bot;
E.setHooks({ ask: async (S, p, q) => B.decide(S, p, q) });
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL', m); } };
const eq = (a, b, m) => ok(a === b, `${m}: ждали ${b}, вышло ${a}`);
// нейтральный Дом без свойств и способности — проверяем ровно одну вещь
D.HOUSES.tA = { name: 'Тест А', short: 'ТестА', gen: 'ТестА', dat: 'ТестА', sigil: '🦌', dir: null, mods: {}, gold: 0, deck: ['tax'], estates: [], heir: null };
D.HOUSES.tB = Object.assign({}, D.HOUSES.tA, { name: 'Тест Б', short: 'ТестБ', gen: 'ТестБ', dat: 'ТестБ', sigil: '🦉' });
const fresh = () => ({ rolled: false, roles: {}, buysUsed: 0, buys: 0, discount: 0, regDiscount: 0, built: false, rerolls: 0, extraTurn: false, retired: false, fetched: false, curse: {} });
function mk(houses = ['tA', 'tB'], mods = ['lords']) {
  const S = E.newGame({ seed: 11, modules: mods, players: houses.map(h => ({ house: h, isBot: true, skill: 'normal', persona: E.NATURAL[h] || 'base' })), first: 0 });
  S.cur = 0;
  for (const p of S.players) {
    p.gold = 20; p.hand = []; p.deck = Array(12).fill('tax'); p.discard = []; p.inPlay = []; p.estates = []; p.seats = []; p.plots = [];
    p.vassals = []; p.lords = []; p.greats = []; p.heir = null; p.turn = fresh(); p._risk = null;
  }
  return S;
}
const VAS = Object.keys(D.BAN).filter(id => D.BAN[id].tier === 'v' && !D.BAN[id].heir && !['oppRegGold', 'buyToll', 'regGold', 'lordUpkeep1', 'guard', 'walls', 'shield'].some(k => (D.BAN[id].mods || {})[k]));
const est = (S, p, ...ids) => { p.estates = ids.map(id => ({ uid: S.uid++, id })); };

(async () => {
  ok(VAS.length >= 8, `вассалов для проверок хватает (${VAS.length})`);
  // уровень цен знамён: 1 — цены 11.14, с 11.15 знамёна ×3
  { const vs = Object.values(D.BAN).filter(b => b.tier === 'v'); const k = B.px(); ok(Math.abs(k - vs.reduce((t, b) => t + b.cost, 0) / vs.length / 10) < 1e-9, 'px — средняя цена вассала / 10'); ok(k > 2.5 && k < 3.5, `px при ценах ×3 — около 3 (вышло ${k.toFixed(2)})`); }

  // запас на содержание: без угроз — как раньше (содержание + 1🪙 вдвоём)
  { const S = mk(), [a] = S.players; a.vassals = VAS.slice(0, 3); eq(B.upkeepReserve(S, a), E.upkeepOf(a) + 1, 'без угроз: запас = содержание + 1🪙'); eq(B.upkeepReserve(S, a, 2), E.upkeepOf(a) + 3, 'запас с содержанием нанимаемого'); }
  // Змей с Набегами: «На абордаж» до нашего хода заберёт лучший Набег (3 + 1 за свойство Дома) — в запас
  { const S = mk(['tA', 'serpent']), [a, b] = S.players; a.vassals = VAS.slice(0, 3); a.gold = 30; est(S, b, 'port', 'outpost');
    const r = B.takeRisk(S, a); ok(r.sure >= 4, `Змей: «На абордаж» наверняка — ${r.sure}🪙`);
    ok(B.upkeepReserve(S, a) >= E.upkeepOf(a) + 1 + 4, `запас против Змея: содержание + 1 + 4 и больше (вышло ${B.upkeepReserve(S, a)})`); }
  // новичок запаса не держит
  { const S = mk(['tA', 'serpent']), [a, b] = S.players; a.skill = 'novice'; a.vassals = VAS.slice(0, 3); est(S, b, 'port'); eq(B.upkeepReserve(S, a), 0, 'новичок: без запаса'); }

  // пошлины соперника — из своего золота: за наём (Розалинда) и за покупку (Белладонна)
  { const S = mk(), [a, b] = S.players; b.vassals = ['rosalinda']; eq(B.toll(S, a, 'oppRegGold'), 1, 'Розалинда: пошлина за наём 1🪙'); eq(B.hireNet(S, a, { cost: { total: 24 } }), 25, 'наём за 24🪙 с пошлиной — 25🪙'); }
  { const S = mk(), [a, b] = S.players; b.vassals = ['belladonna']; a.gold = 10; eq(B.toll(S, a, 'buyToll'), 1, 'Белладонна: пошлина за покупку 1🪙');
    ok(B.okToSpend(S, a, 8), 'покупка за 8🪙 из 10🪙: после пошлины остаётся запас'); ok(!B.okToSpend(S, a, 9), 'покупка за 9🪙 из 10🪙: пошлина съела бы запас'); ok(B.okToSpend(S, a, 9, false), 'не покупка на рынке — пошлины нет'); }

  // нехватка на содержание: во что обойдётся
  { const S = mk(), [a] = S.players; a.vassals = VAS.slice(0, 3); eq(B.shortPen(S, a, 3), 0, 'золота на содержание хватает — потерь нет'); ok(B.shortPen(S, a, 2) > 0, 'не хватает 1🪙 — уйдёт вассал'); ok(B.shortPen(S, a, 0) > B.shortPen(S, a, 2), 'золота нет — уйдут все'); }

  // откуп от шпиона: не платить, если после откупа не хватит на содержание (раньше платили, лишь бы осталось 2🪙)
  { const S = mk(['tA', 'tB'], ['lords', 'spy']), [a, b] = S.players; a.vassals = VAS.slice(0, 5); a.gold = 12; b.gold = 40;
    const q = { type: 'buyoff', cost: 9, from: 1, A: 7, G: 4, odds: 0.8, effect: 'poach', param: 1 };
    const old = q.odds * B.spyLoot(S, b, a, 'poach', 1) / B.px() > q.cost * 1.05 && a.gold - q.cost >= 2; // прежняя оценка (до 11.16)
    ok(old, 'прежний бот откупился бы от Вербовщика за 9🪙 из 12🪙');
    eq(B.decide(S, a, q), false, 'откуп 9🪙 из 12🪙 при содержании 5🪙 — нет: уйдут два вассала наверняка'); }
  // откуп от Смуты, когда без откупа не хватит на содержание ещё сильнее, — платить
  { const S = mk(['tA', 'tB'], ['lords', 'spy']), [a] = S.players; a.vassals = VAS.slice(0, 8); a.gold = 16;
    eq(B.decide(S, a, { type: 'buyoff', cost: 3, from: 1, A: 6, G: 5, odds: 0.6, effect: 'tax', param: 1 }), true, 'Смута заберёт 8🪙 из 16🪙 при содержании 8🪙 — откуп 3🪙 выгоднее'); }
  // богатый бот откупается от Куртизанки: потерянный ход найма при ценах ×3 дороже 15🪙
  { const S = mk(['tA', 'tB'], ['lords', 'spy']), [a] = S.players; a.vassals = VAS.slice(0, 8); a.gold = 200;
    ok(B.spyLoot(S, S.players[1], a, 'lock', 1) > 15, 'Куртизанка против богатого: потеря больше 15🪙');
    eq(B.decide(S, a, { type: 'buyoff', cost: 15, from: 1, A: 11, G: 6, odds: 0.97, effect: 'lock', param: 1 }), true, '200🪙 и знамя по карману — откуп 15🪙 от Куртизанки'); }
  // свита шпионов уже набрана — её золото тоже уйдёт при удаче
  { const S = mk(['tA', 'tB'], ['lords', 'spy']), [a, b] = S.players; a.vassals = VAS.slice(0, 4); a.gold = 14; b.turn.spyGold = 6;
    eq(B.decide(S, a, { type: 'buyoff', cost: 6, from: 1, A: 6, G: 4, odds: 0.9, effect: 'steal', param: 2 }), true, 'кража 2🪙 + свита 6🪙 при 14🪙 и содержании 4🪙 — откуп 6🪙');
    b.turn.spyGold = 0; eq(B.decide(S, a, { type: 'buyoff', cost: 6, from: 1, A: 6, G: 4, odds: 0.9, effect: 'steal', param: 2 }), false, 'без свиты — кража 2🪙 не стоит откупа 6🪙'); }

  // «золота с запасом» — в долях цены знамени: при 200🪙 вассал за 24🪙 — нанимать
  { const S = mk(), [a] = S.players; a.gold = 200; const os = B.regOptions(S, a).filter(o => o.tier === 'v'); ok(os.length > 0 && B.wantRecruit(S, a, os), 'богатый бот нанимает вассала'); }

  // кэш оценки угроз: обновляется после найма (Смута — за каждое знамя)
  { const S = mk(['tA', 'tB'], ['lords']), [a] = S.players; a.vassals = VAS.slice(0, 2); const r1 = B.takeRisk(S, a); a.vassals = VAS.slice(0, 3); const r2 = B.takeRisk(S, a); ok(r1 !== r2, 'оценка угроз пересчитывается, когда знамён стало больше'); }

  // 11.17 (аудит): грех берут, а не покупают — пошлину за него бот в запас не закладывает
  ok(B.paysToll({ estate: false, id: 'tax' }) === true, 'карта двора — с пошлиной за покупку');
  ok(B.paysToll({ estate: true, id: Object.keys(D.ESTATES)[0] }) === true, 'владение — с пошлиной за покупку');
  ok(B.paysToll({ estate: false, id: 'sin_pride' }) === false, 'грех — без пошлины');

  // 11.19: «Почта» / чудо «Золотой век» — покупка на рынке без действия. Наняв знамя единственным действием, бот раньше её терял
  { let n = 0, hired = 0, both = 0;
    for (let s = 1; s <= 12; s++) {
      const S = mk(['tA', 'tB'], ['lords']), [a] = S.players; S.seed = 1000 + s * 7; a.disc = ['post']; a.gold = 120;
      eq(E.mods(S, a).fairAny, 1, 'Почта: покупка без действия');
      await B.takeTurn(S, a); n++;
      const h = E.regCount(a) > 0; if (h) hired++; if (h && a.turn.fairAnyUsed) both++;
    }
    ok(hired >= 6, `Почта: бот с запасом золота нанимает знамя (${hired} из ${n})`);
    eq(both, hired, 'Почта: нанял знамя — бесплатная покупка на рынке всё равно сделана');
  }

  console.log(`ИТОГ: ${passes} проверок прошли, ${fails} не прошли`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e.stack); process.exit(1); });
