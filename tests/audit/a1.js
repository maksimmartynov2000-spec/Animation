// Аудит a1 (11.16): знамёна-вассалы (40, из них 2 чёрных) и странники (14) — «написано на карте = делает движок».
// По каждой карте: числа в тексте = числа в данных = что реально делает движок; условия («раз в ход», «ваш бросок», «если…»);
// значки на карте (CardFX: подписи и числа) — о том же. Странники — модуль целиком: наём, цена, содержание, уход в колоду, предел.
// Запуск: node tests/audit/a1.js → «ИТОГ: N проверок прошли, M не прошли» (код выхода 1 при провалах).
const G = require('path').join(__dirname, '..', '..', 'src') + '/';
const E = require(G + 'engine.js'), D = E.D, T = E._t;
const CardFX = require(G + 'cardfx.js');
const R11 = require(G + 'rules11.js');
let ans = null, EVL = null; // EVL — если массив, сюда пишутся события движка ({ type, data })
E.setHooks({ ask: async (S, p, q) => (ans ? ans(q, p, S) : E.Bot.decide(S, p, q)), event: (S, type, data) => { if (EVL) EVL.push({ type, data }); } });
const FULL = D.MODULE_KEYS.filter(k => k !== 'anom' && k !== 'disc');
const R = D.RULES;
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL', m); } };
const eq = (a, b, m) => ok(a === b, `${m}: ждали ${b}, вышло ${a}`);
// нейтральные Дома без свойств — чтобы проверять ровно одну вещь (как в fxtest)
D.HOUSES.tA = { name: 'Тест А', short: 'ТестА', gen: 'ТестА', dat: 'ТестА', sigil: '🦌', dir: null, mods: {}, gold: 0, deck: ['tax'], estates: [], heir: null };
D.HOUSES.tB = Object.assign({}, D.HOUSES.tA, { name: 'Тест Б', short: 'ТестБ', gen: 'ТестБ', dat: 'ТестБ', sigil: '🦉' });
D.HOUSES.tC = Object.assign({}, D.HOUSES.tA, { name: 'Тест В', short: 'ТестВ', gen: 'ТестВ', dat: 'ТестВ', sigil: '🐺' });
const fresh = () => ({ rolled: false, played: [], roles: {}, buysUsed: 0, buys: 0, discount: 0, regDiscount: 0, fairCourt: 0, built: false, rerolls: 0, extraTurn: false, retired: false, fetched: false, curse: {} });
function mk(houses = ['tA', 'tB'], mods = FULL) {
  const S = E.newGame({ seed: 11, modules: mods, players: houses.map(h => ({ house: h })), first: 0 });
  S.cur = 0;
  for (const p of S.players) {
    p.gold = 20; p.hand = []; p.deck = Array(12).fill('tax'); p.discard = []; p.estates = []; p.seats = []; p.plots = []; p.faiths = [];
    p.vassals = []; p.lords = []; p.greats = []; p.wand = []; p.heir = null; p.temp = { trade: 0, sci: 0, war: 0, int: 0, faith: 0 }; p.turn = fresh(); p.inPlay = []; p.trashed = [];
  }
  S.faithRow = Object.keys(D.FAITHS);
  S.bedaQ = [];
  return S;
}
const est = (S, p, ...ids) => { p.estates = ids.map(id => ({ uid: S.uid++, id })); };
const addEst = (S, p, id, x = {}) => { const e = Object.assign({ uid: S.uid++, id }, x); p.estates.push(e); return e; };
const fx = (S, p, list, ctx = {}) => T.applyFx(S, p, list, ctx);
const RR = (S, p, r) => T.resolveRoll(S, p, r);
// настоящий бросок E.roll с заданными кубиками: подбираем зерно, при котором следующие кубики — нужные
const seedFor = (vals) => { for (let s = 1; s < 5e6; s++) { const t = { seed: s }; if (vals.every(v => 1 + Math.floor(E.rnd(t) * 6) === v)) return s; } throw new Error('нет зерна для ' + vals); };
const SEEDS = {};
async function rollAs(S, p, vals) {
  S.cur = p.i; p.turn = Object.assign(fresh(), { did: {} }); S.seed = SEEDS[vals] || (SEEDS[vals] = seedFor(vals));
  await E.roll(S, p, vals.length);
  return S.lastRoll;
}
// ответ на все вопросы — «ничего» (без переброса и прочего), кроме переданных
const only = (map) => (q, p, S) => (map[q.type] ? map[q.type](q, p, S) : null);
const B = (id) => D.BAN[id];
const V = Object.keys(D.BAN).filter(id => !D.BAN[id].off && D.BAN[id].tier === 'v');
const W = Object.keys(D.BAN).filter(id => !D.BAN[id].off && D.BAN[id].tier === 'w');
const chipsOf = (id) => { const b = B(id), pr = Object.assign({}, b.prod); if (b.tier !== 'w') pr[b.dir] = (pr[b.dir] || 0) + 1; return CardFX.mods(b.mods, pr); };
const chipText = (id) => chipsOf(id).map(c => `${c.v || ''} ${c.c || ''}`).join(' | ');
// доход начала хода без «Баланса» (Зависть лидера и Поддержка — отдельный модуль, как в fxtest)
const startGain = async (S, p) => { const g0 = p.gold; p.turn = fresh(); S.cur = p.i; const b0 = S.mod.balance; S.mod.balance = false; await T.startOfTurn(S, p); S.mod.balance = b0; return p.gold - g0; };

(async () => {
  // ================= 0. состав =================
  eq(V.length, 40, 'вассалов в колодах 40'); eq(V.filter(id => B(id).black).length, 2, 'из них чёрных 2 (Ведана, Ветта)'); eq(W.length, 14, 'странников 14');
  ok(V.every(id => B(id).upkeep === R.vassalUpkeep), 'содержание каждого вассала — 1🪙 (как написано на карте)');
  ok(W.every(id => B(id).needs && String(B(id).needs).includes('wand')), 'каждому страннику нужен модуль «Странники»');
  { const up = { 1: ['w_minstrel', 'w_jester', 'w_monk', 'w_scribe', 'w_fortune', 'w_oracle'], 2: ['w_alchemist', 'w_mercenary', 'w_smuggler', 'w_seafarer', 'w_hunter', 'w_pilgrim'], 4: ['w_knight', 'w_cartographer'] };
    for (const n in up) for (const id of up[n]) eq(B(id).upkeep, +n, `${B(id).name}: содержание ${n}🪙 (решение очереди 3)`); }
  ok([...V, ...W].every(id => B(id).cost % 3 === 0), 'цены ×3 (BAN_PRICE_MUL)');
  ok(!R11.validate(D).filter(x => /знамя|награда/.test(x.where)).length, 'триггеры и награды знамён проходят проверку карт');
  // у каждого вассала текст есть и не пустой; на карте — значок направления
  ok(V.every(id => B(id).text && D.SYM[B(id).dir]), 'у вассала есть текст и значок направления');
  ok(V.every(id => { const s = CardFX.mods({}, { [B(id).dir]: 1 }); return s.length === 1 && s[0].v === '+1'; }), 'знамя даёт +1 значок своего направления');
  { const S = mk(), [a] = S.players; const w0 = E.prod(S, a).trade; a.vassals = ['fuller']; eq(E.prod(S, a).trade - w0, 1, 'вассал Торговли: +1⚖️ (на карте «+1 постоянно»)'); a.wand = ['w_smuggler']; eq(E.prod(S, a).trade - w0, 1, 'странник значка не даёт'); }

  // ================= 1. Торговля =================
  { // Агнесса Фуллер: 🟩 Ремёсла приносят +1🪙
    eq(B('fuller').mods.greenBonus, 1, 'Фуллер: в данных +1');
    const S = mk(), [a, b] = S.players; est(S, a, 'bakery'); let g = a.gold; await RR(S, a, 2); eq(a.gold - g, 1, 'Пекарня без Фуллер — 1');
    a.vassals = ['fuller']; g = a.gold; await RR(S, a, 2); eq(a.gold - g, 2, 'Фуллер: Пекарня 1 + 1');
    g = a.gold; await RR(S, b, 2); eq(a.gold - g, 0, 'Фуллер: Ремесло в чужой ход не срабатывает'); }
  { // Сэр Освальд Грейн: 🟦 Земли приносят +1🪙 — в любой ход
    const S = mk(), [a, b] = S.players; est(S, a, 'field'); a.vassals = ['grain']; let g = a.gold; await RR(S, a, 1); eq(a.gold - g, 2, 'Грейн: Пашня 1 + 1 (свой ход)');
    g = a.gold; await RR(S, b, 1); eq(a.gold - g, 2, 'Грейн: Пашня 1 + 1 (чужой ход)'); }
  { // Бальтазар Монетный: всё на рынке на 1🪙 дешевле (не дешевле 1🪙); знамёна — не рынок
    const S = mk(), [a] = S.players; const pe = E.marketPrice(S, a, 5, false), pc = E.marketPrice(S, a, 5, true), pv = E.banCost(S, a, 'grain').total;
    a.vassals = ['baltazar']; eq(pe - E.marketPrice(S, a, 5, false), 1, 'Бальтазар: владение на 1 дешевле'); eq(pc - E.marketPrice(S, a, 5, true), 1, 'Бальтазар: карта двора на 1 дешевле');
    eq(E.marketPrice(S, a, 1, false), 1, 'Бальтазар: не дешевле 1🪙'); eq(E.banCost(S, a, 'grain').total, pv, 'Бальтазар: знамя — не покупка на рынке, без скидки');
    S.cur = 0; a.turn.rolled = true; S.estateRow = ['mine']; const g = a.gold; await E.buy(S, a, 'estate', 0); eq(g - a.gold, D.ESTATES.mine.cost - 1, 'Бальтазар: Рудник куплен на 1🪙 дешевле'); }
  { // Корнелия Пышная: +2🪙 в начале хода (после содержания)
    const S = mk(), [a] = S.players; a.vassals = ['cornelia']; eq(E.dawnGold(S, a, E.mods(S, a)).g, 2, 'Корнелия: доход начала хода +2'); eq(await startGain(S, a), 2 - 1, 'Корнелия: +2 и −1🪙 содержание'); }
  { // Клара Меняла: по желанию, раз в ход 3🪙 в долг; в начале следующего хода, ПОСЛЕ содержания, спишут 4🪙
    const S = mk(), [a] = S.players; a.vassals = ['klara']; a.gold = 0; S.cur = 0;
    ok((E.takeLoan(S, a)).ok, 'Клара: долг взят'); eq(a.gold, 3, 'Клара: +3🪙'); ok(!E.takeLoan(S, a).ok, 'Клара: второй раз за ход — нельзя');
    eq(a.gold, 3, 'Клара: второй долг не дан'); await startGain(S, a);
    ok(a.vassals.includes('klara'), 'Клара: содержание 1🪙 заплачено первым — Клара осталась'); eq(a.gold, 0, 'Клара: из оставшихся 2🪙 списано 2 (не больше, чем есть)'); eq(a.loan || 0, 0, 'Клара: долг закрыт');
    const S2 = mk(), [c] = S2.players; c.vassals = ['klara']; c.gold = 10; S2.cur = 0; E.takeLoan(S2, c); await startGain(S2, c); eq(c.gold, 13 - 1 - 4, 'Клара: 10+3, в начале хода −1 содержание и −4 долг');
    ok(!E.takeLoan(S2, S2.players[1]).ok, 'Клара: без Клары долга нет');
    ok(/после содержания/.test(chipText('klara')) && !/до содержания/.test(chipText('klara')), `Клара: значок на карте — «после содержания», как в тексте и движке (${chipText('klara')})`);
    ok(chipText('klara').includes('+3') && chipText('klara').includes('−4'), 'Клара: на карте +3 и −4'); }
  { // Тибо Кости: ваш бросок с дублем — +4🪙 (только ваш, только дубль двух кубиков)
    const S = mk(), [a, b] = S.players; a.vassals = ['tibo']; ans = only({});
    let g = a.gold; await rollAs(S, a, [3, 3]); eq(a.gold - g, 4, 'Тибо: свой дубль — +4');
    g = a.gold; await rollAs(S, a, [3, 4]); eq(a.gold - g, 0, 'Тибо: не дубль — ничего');
    g = a.gold; await rollAs(S, b, [5, 5]); eq(a.gold - g, 0, 'Тибо: дубль соперника — ничего');
    g = a.gold; await rollAs(S, a, [3]); eq(a.gold - g, 0, 'Тибо: один кубик — дубля нет'); ans = null; }

  // ================= 2. Наука =================
  { // Магнус Стерн: раз в ход можно перебросить кубики
    const S = mk(), [a] = S.players; a.vassals = ['magnus']; let asks = 0; ans = only({ adjust: (q) => { asks++; return q.rerolls > 0 ? { a: 'reroll' } : null; } });
    await rollAs(S, a, [1, 2]); eq(asks, 1, 'Магнус: переброс предложен один раз'); ok(S.log.filter(x => /перебросили кубики/.test(x.t || x.text || '')).length === 1, 'Магнус: перебросили один раз');
    const S2 = mk(), [c] = S2.players; let q2 = 0; ans = only({ adjust: () => { q2++; return null; } }); await rollAs(S2, c, [1, 2]); eq(q2, 0, 'без Магнуса переброса нет'); ans = null; }
  { // Слепой Тобиас: добросок — первый кубик, потом решить про второй
    for (const more of [false, true]) {
      const S = mk(), [a] = S.players; a.vassals = ['tobias']; let seen = null; ans = only({ peek: (q) => { seen = q; return more; } });
      S.cur = 0; a.turn = Object.assign(fresh(), { did: {} }); await E.roll(S, a, 2); ans = null;
      ok(seen && seen.v >= 1 && seen.v <= 6, 'Тобиас: виден первый кубик'); eq(S.lastRoll.n, more ? 2 : 1, `Тобиас: ${more ? 'бросили второй' : 'остановились на одном'}`); } }
  { // Иланна: +1 карта в руку; Картограф (странник): +2
    const S = mk(), [a] = S.players; const h = E.handSize(S, a); a.vassals = ['ilanna']; eq(E.handSize(S, a) - h, 1, 'Иланна: рука +1');
    a.deck = Array(12).fill('tax'); a.hand = []; S.cur = 0; a.turn.rolled = true; E.endTurn(S, a); eq(a.hand.length, h + 1, 'Иланна: в конце хода добрали на 1 больше'); }
  { // Мирон Звездочёт: в начале хода — верхняя карта своей колоды двора, можно под низ
    const S = mk(), [a] = S.players; a.vassals = ['miron']; a.deck = ['scribe', 'tax', 'collector']; let seen = null; ans = only({ dream: (q) => { seen = q; return [0]; } });
    await startGain(S, a); ans = null; ok(seen && seen.cards.length === 1 && seen.cards[0] === 'collector', 'Мирон: показана одна верхняя карта колоды');
    ok(a.deck[0] === 'collector' && a.deck[a.deck.length - 1] === 'tax', 'Мирон: карта ушла под низ'); }
  { // Орвин: ваш бросок, соседние числа — карта
    const S = mk(), [a, b] = S.players; a.vassals = ['orvin']; ans = only({});
    await rollAs(S, a, [3, 4]); eq(a.hand.length, 1, 'Орвин: 3+4 — карта'); await rollAs(S, a, [3, 5]); eq(a.hand.length, 1, 'Орвин: 3+5 — ничего');
    await rollAs(S, b, [5, 6]); eq(a.hand.length, 1, 'Орвин: соседние у соперника — ничего'); await rollAs(S, a, [4]); eq(a.hand.length, 1, 'Орвин: один кубик — ничего'); ans = null; }
  { // Гедеон Счётчик: любой игрок выбросил дубль — карта
    const S = mk(), [a, b] = S.players; a.vassals = ['gideon']; ans = only({});
    await rollAs(S, b, [2, 2]); eq(a.hand.length, 1, 'Гедеон: дубль соперника — карта'); await rollAs(S, a, [6, 6]); eq(a.hand.length, 2, 'Гедеон: свой дубль — карта');
    await rollAs(S, b, [2, 3]); eq(a.hand.length, 2, 'Гедеон: не дубль — ничего'); ans = null; }

  // ================= 3. Война =================
  { // Бранд Каменный: 🧱 Стены +3
    const S = mk(), [a] = S.players; const w = E.walls(S, a); a.vassals = ['brand']; eq(E.walls(S, a) - w, 3, 'Бранд: стены +3'); eq(B('brand').needs, 'sieges', 'Бранд: нужен модуль «Осады»'); }
  { // Эйрик Быстрый: 🟥 Набеги забирают +1🪙
    const S = mk(), [a, b] = S.players; est(S, a, 'barracks'); a.vassals = ['eirik']; b.gold = 10; const g = a.gold; await RR(S, b, 4);
    eq(a.gold - g, 3, 'Эйрик: Казармы 2 + 1'); eq(b.gold, 7, 'Эйрик: забрали у бросившего'); }
  { // Бьорн Секира: каждые 2 ваших 🟥 Набега — +1⚔️ (руины не в счёт)
    // сравниваем с тем же столом без Бьорна: Набег сам даёт ⚔️, Бьорн — ещё значок направления и +1⚔️ за каждые 2 Набега
    const S = mk(), [a] = S.players; const w = (n, ru = 0) => { a.estates = []; for (let k = 0; k < n; k++) addEst(S, a, 'barracks', { ruined: k < ru }); const v0 = a.vassals; a.vassals = []; const x = E.prod(S, a).war; a.vassals = v0; return E.prod(S, a).war - x; };
    a.vassals = ['halvdan'];
    eq(w(0), 1, 'Бьорн: без Набегов — только значок направления'); eq(w(1), 1, 'Бьорн: 1 Набег — ничего'); eq(w(2), 2, 'Бьорн: 2 Набега — +1⚔️'); eq(w(3), 2, 'Бьорн: 3 — +1⚔️'); eq(w(4), 3, 'Бьорн: 4 — +2⚔️'); eq(w(3, 2), 1, 'Бьорн: Набеги в руинах не в счёт');
    a.distracted = { id: 'halvdan', left: 1 }; eq(w(4), 1, 'Бьорн: его свойства не действуют (Донос) — ⚔️ за Набеги нет'); }
  { // Олаф Щитоносец: чужие 🟥 Набеги забирают у вас на 2🪙 меньше
    const S = mk(), [a, b] = S.players; a.vassals = ['olaf']; est(S, b, 'barracks', 'wolfden'); a.gold = 10; await RR(S, a, 4);
    eq(10 - a.gold, (2 - 2) + (4 - 2), 'Олаф: Казармы 2−2, Волчье логово 4−2'); }
  { // Вигго Следопыт: сработал ваш 🟥 Набег — карта (одна за срабатывание; бонус провинции — не второе срабатывание)
    const S = mk(), [a, b] = S.players; est(S, a, 'barracks'); a.vassals = ['vigo']; b.gold = 10; await RR(S, b, 4); eq(a.hand.length, 1, 'Вигго: Набег сработал — карта');
    const S2 = mk(), [c, d] = S2.players; est(S2, c, 'barracks', 'pasture'); c.vassals = ['vigo']; d.gold = 10; const g = c.gold; await RR(S2, d, 4);
    eq(c.gold - g, 2 + 1, 'Казармы при Пастбище (Север): 2 у бросившего + 1 бонус провинции'); eq(c.hand.length, 1, 'Вигго: один Набег с бонусом провинции — одна карта');
    const S3 = mk(), [e, f] = S3.players; est(S3, e, 'barracks', 'wolfden'); e.vassals = ['vigo']; f.gold = 20; await RR(S3, f, 4); eq(e.hand.length, 2, 'Вигго: два Набега (Казармы и Логово, оба Север) — две карты');
    const S4 = mk(), [h, k] = S4.players; est(S4, h, 'barracks'); h.vassals = ['vigo']; await RR(S4, h, 4); eq(h.hand.length, 0, 'Вигго: свой бросок — Набег не срабатывает');
    // Набег сработал, но у бросившего пусто: без бонуса провинции дохода нет — карты нет; с бонусом (банк) — одна карта
    const S5 = mk(), [m5, n5] = S5.players; est(S5, m5, 'barracks'); m5.vassals = ['vigo']; n5.gold = 0; await RR(S5, n5, 4); eq(m5.hand.length, 1, 'Вигго: у бросившего пусто, бонуса нет — Набег всё равно сработал, карта (аудит 11.17)');
    const S6 = mk(), [m6, n6] = S6.players; est(S6, m6, 'barracks', 'pasture'); m6.vassals = ['vigo']; n6.gold = 0; await RR(S6, n6, 4); eq(m6.hand.length, 1, 'Вигго: у бросившего пусто, бонус провинции из банка — одна карта');
    // «Двойная добыча» (raidDouble): два срабатывания — две карты, и бонус провинции их не удваивает
    const S7 = mk(), [m7, n7] = S7.players; est(S7, m7, 'barracks', 'pasture'); m7.vassals = ['vigo']; n7.gold = 20;
    D.HOUSES.tA.mods = { raidDouble: 1 }; await RR(S7, n7, 4); D.HOUSES.tA.mods = {}; eq(m7.hand.length, 2, 'Вигго: Набег сработал дважды (Двойная добыча) — две карты, не четыре'); }
  { // аудит: «На абордаж» (Змей): «ваш лучший 🟥 Набег срабатывает прямо сейчас» — Вигго даёт карту; «Пиратский рейд» («забирает по 1🪙») — нет
    const S = mk(['serpent', 'tB']), [a, b] = S.players; S.cur = 0; a.turn.rolled = true; est(S, a, 'barracks'); a.vassals = ['vigo']; a.gold = 10; b.gold = 10;
    const r = await E.houseAct(S, a); ok(r.ok, '«На абордаж»: применили'); eq(a.hand.length, 1, 'Вигго + «На абордаж»: Набег сработал — карта');
    const S2 = mk(['serpent', 'tB']), [c, d] = S2.players; S2.cur = 0; est(S2, c, 'barracks', 'wolfden'); c.vassals = ['vigo']; d.gold = 10;
    await fx(S2, c, D.COURT.serpent_raid.fx); eq(10 - d.gold, 2, '«Пиратский рейд»: два Набега — по 1🪙'); eq(c.hand.length, 0, 'Вигго + «Пиратский рейд»: «забирает», а не «срабатывает» — карт нет');
    const S3 = mk(['serpent', 'tB']), [e, f] = S3.players; S3.cur = 0; e.turn.rolled = true; est(S3, e, 'barracks'); e.gold = 10; f.gold = 10; await E.houseAct(S3, e); eq(e.hand.length, 0, '«На абордаж» без Вигго — карт нет'); }
  { // аудит 11.17: «Пиратский рейд» («каждый Набег забирает по 1🪙») слабеет от защиты от Набегов — «чужие Набеги забирают у вас на 1🪙 меньше» (Волк, Ворон)
    const S = mk(['serpent', 'wolf']), [c, d] = S.players; S.cur = 0; est(S, c, 'barracks', 'wolfden'); d.gold = 10;
    await fx(S, c, D.COURT.serpent_raid.fx); eq(d.gold, 10, '«Пиратский рейд» против Волка (−1🪙 к Набегам): по 1🪙 − 1 — ничего');
    const S2 = mk(['serpent', 'tB']), [g, h] = S2.players; S2.cur = 0; est(S2, g, 'barracks', 'wolfden'); h.gold = 10;
    await fx(S2, g, D.COURT.serpent_raid.fx); eq(h.gold, 8, '«Пиратский рейд» без защиты: два Набега по 1🪙'); }
  { // Хельга Дозорная: отбили нападение или шпионаж — +3🪙
    const S = mk(), [a, b] = S.players; b.vassals = ['helga']; b.temp.war = 60; est(S, b, 'shop'); ans = only({ target: () => 1, capture: (q) => q.options[0] });
    let g = b.gold; await fx(S, a, [['siege', 0]]); eq(b.gold - g, 3, 'Хельга: отбили осаду — +3');
    b.temp.war = 0; b.temp.int = 60; g = b.gold; await fx(S, a, [['spy', 0, 'steal', 2]]); eq(b.gold - g, 3, 'Хельга: отбили шпионаж — +3');
    b.temp.int = 0; a.temp.war = 60; a.temp.int = 60; g = b.gold; await fx(S, a, [['siege', 0]]); eq(g - b.gold, R.siegeGold, 'Хельга: осада прошла — ничего, только потеря');
    ans = null; ok(/нападение|шпионаж/.test(B('helga').text) && B('helga').mods.defendGold === 3, 'Хельга: число 3 в тексте и данных'); }

  // ================= 4. Интриги =================
  { // Леди Белладонна: соперник купил на рынке — 1🪙 у него; наём — не покупка
    const S = mk(), [a, b] = S.players; b.vassals = ['belladonna']; S.cur = 0; a.turn.rolled = true; a.turn.buys = 5; S.estateRow = ['field', 'pasture']; S.courtRow[0] = 'spicer';
    let gb = b.gold; await E.buy(S, a, 'estate', 0); eq(b.gold - gb, 1, 'Белладонна: купили владение — +1🪙');
    gb = b.gold; await E.buy(S, a, 'court', 0); eq(b.gold - gb, 1, 'Белладонна: купили карту двора — +1🪙');
    S.vRow = ['fuller']; a.gold = 100; gb = b.gold; await E.hire(S, a, 'fuller'); eq(b.gold - gb, 0, 'Белладонна: наём знамени — не покупка');
    a.gold = 1; S.estateRow = ['field']; gb = b.gold; await E.buy(S, a, 'estate', 0); eq(b.gold - gb, 0, 'Белладонна: у покупателя после оплаты 0 — взять нечего'); }
  { // Квентин: каждый ваш шпионаж +2🔗
    const S = mk(), [a, b] = S.players; const A0 = E.spyInfo(S, a, b, 3).A; a.vassals = ['quentin']; eq(E.spyInfo(S, a, b, 3).A - A0, 1 + 2, 'Квентин: +1🔗 значок направления и +2🔗 к шпионажу'); eq(B('quentin').needs, 'spy', 'Квентин: нужен «Шпионаж»'); }
  { // Мадам Изабо: в начале хода 1🪙 у самого богатого соперника
    const S = mk(['tA', 'tB', 'tC']), [a, b, c] = S.players; a.vassals = ['isabeau']; b.gold = 10; c.gold = 33; await startGain(S, a); eq(c.gold, 32, 'Изабо: у самого богатого'); eq(b.gold, 10, 'Изабо: у остальных — нет'); }
  { // Розалинда: соперник нанял знамя — 1🪙 у него; странник — не знамя цели («за знамя» нет)
    const S = mk(), [a, b] = S.players; a.vassals = ['rosalinda']; S.cur = 1; b.turn.rolled = true; b.turn.buys = 5; b.gold = 200; S.vRow = ['fuller']; S.wRow = ['w_scribe', 'w_monk', 'w_jester'];
    let g = a.gold; await E.hire(S, b, 'fuller'); eq(a.gold - g, 1, 'Розалинда: соперник нанял вассала — +1');
    g = a.gold; await E.hire(S, b, 'w_scribe'); eq(a.gold - g, 0, 'Розалинда: странник — без платы');
    S.cur = 0; a.turn.rolled = true; a.gold = 100; S.vRow = ['grain']; g = a.gold; await E.hire(S, a, 'grain'); eq(g - a.gold, E.banCost(S, a, 'grain').total, 'Розалинда: свой наём — без платы себе'); }
  { // Ферран Златоуст: карты двора на рынке на 2🪙 дешевле (владения — нет)
    const S = mk(), [a] = S.players; const p0 = E.marketPrice(S, a, 5, true); a.vassals = ['ferran']; eq(p0 - E.marketPrice(S, a, 5, true), 2, 'Ферран: двор −2'); eq(E.marketPrice(S, a, 5, false), 5, 'Ферран: владения без скидки'); eq(E.marketPrice(S, a, 2, true), 1, 'Ферран: не дешевле 1🪙'); }
  { // Шулер Лис: соперник выбросил дубль — 2🪙 у него
    const S = mk(), [a, b] = S.players; a.vassals = ['lys']; b.gold = 10; ans = only({});
    let g = a.gold; await rollAs(S, b, [4, 4]); eq(a.gold - g, 2, 'Лис: дубль соперника — +2'); eq(b.gold, 8, 'Лис: у бросившего −2');
    g = a.gold; await rollAs(S, a, [4, 4]); eq(a.gold - g, 0, 'Лис: свой дубль — ничего'); g = a.gold; await rollAs(S, b, [4, 5]); eq(a.gold - g, 0, 'Лис: не дубль — ничего'); ans = null; }

  // ================= 5. Вера (направление) =================
  { // Мать Агата: Отставка приносит +2🪙; Сестра Хильда: Отставка — 3 карты вместо 2
    const S = mk(), [a] = S.players; S.cur = 0; a.vassals = ['agatha']; a.hand = ['scribe']; const g = a.gold; await E.retire(S, a, 0); eq(a.gold - g, 2, 'Агата: +2🪙'); eq(a.hand.length, 2, 'Агата: карт — как обычно, 2');
    const S2 = mk(), [c] = S2.players; S2.cur = 0; c.vassals = ['hilda']; c.hand = ['scribe']; await E.retire(S2, c, 0); eq(c.hand.length, 3, 'Хильда: 3 карты вместо 2');
    eq(R.retireDraw + B('hilda').mods.retireDraw, 3, 'Хильда: 2 + 1 = 3, как в тексте'); }
  { // Сестра Мирра: 🟦 Земли в чужой ход приносят +2🪙
    const S = mk(), [a, b] = S.players; est(S, a, 'pasture'); a.vassals = ['mirra']; let g = a.gold; await RR(S, b, 2); eq(a.gold - g, 3, 'Мирра: чужой ход 1+2'); g = a.gold; await RR(S, a, 2); eq(a.gold - g, 1, 'Мирра: свой ход — без прибавки'); }
  { // Отец Бенедикт: в начале хода +1🪙 за каждую провинцию с вашими владениями
    const S = mk(), [a] = S.players; a.vassals = ['benedikt']; est(S, a, 'field', 'bakery', 'pasture', 'runestone'); eq(E.dawnGold(S, a, E.mods(S, a)).g, 3, 'Бенедикт: Юг, Север, Восток — +3 (Юг дважды не в счёт)'); }
  { // Сестра Эльза: ваш бросок, оба кубика нечётные — +3🪙
    const S = mk(), [a, b] = S.players; a.vassals = ['elsa']; ans = only({});
    let g = a.gold; await rollAs(S, a, [1, 5]); eq(a.gold - g, 3, 'Эльза: 1+5 — +3'); g = a.gold; await rollAs(S, a, [2, 4]); eq(a.gold - g, 0, 'Эльза: чётные — ничего');
    g = a.gold; await rollAs(S, b, [3, 3]); eq(a.gold - g, 0, 'Эльза: бросок соперника — ничего'); g = a.gold; await rollAs(S, a, [3]); eq(a.gold - g, 0, 'Эльза: один кубик — ничего'); ans = null; }
  { // Сестра Беата: при найме уберите из игры до 2 карт из своего сброса
    const S = mk(), [a] = S.players; S.cur = 0; a.turn.rolled = true; a.gold = 200; a.discard = ['tax', 'tax', 'scribe']; S.vRow = ['beata']; let seen = null;
    ans = only({ trash: (q) => { seen = q; return [0, 1, 2]; } }); const r = await E.hire(S, a, 'beata'); ans = null;
    ok(r.ok, 'Беата: наняли'); ok(!!seen, 'Беата: при найме спросили, что убрать из сброса'); eq(a.discard.length, 1, 'Беата: из сброса ушли 2 карты (не больше 2)'); eq(a.trashed.length, 2, 'Беата: эти 2 — из игры');
    const S2 = mk(), [c, d] = S2.players; S2.cur = 0; c.turn.rolled = true; c.discard = ['tax']; d.vassals = ['grain', 'baltazar', 'eirik']; S2.vRow = ['beata']; S2.sinPool = S2.sinPool.filter(x => x !== 'sin_pride');
    ans = only({ sinHire: () => 'beata', trash: () => [0] }); S2.courtRow = ['sin_pride']; await E.buy(S2, c, 'court', 0); ans = null;
    ok(c.vassals.includes('beata') && c.trashed.includes('tax'), 'Беата: и при бесплатном найме (Гордыня) — награда при найме'); }
  { // Сводня Мелания: соперник взял грех — 4🪙 у него
    const S = mk(), [a, b] = S.players; S.cur = 0; a.gold = 10; await T.startOfTurn(S, a); a.turn.rolled = true; b.vassals = ['melania']; a.turn.gLast = a.gold; a.turn.gain = 0;
    const id = 'sin_greed'; S.courtRow = [id]; S.sinPool = S.sinPool.filter(x => x !== id); await fx(S, a, [['gold', 15]]); const gb = b.gold, ga = a.gold;
    await E.buy(S, a, 'court', 0); eq(b.gold - gb, 4, 'Мелания: +4🪙'); eq(a.gold, 2 * ga - 4, 'Мелания: у взявшего (после «Сейчас» Алчности) −4'); eq(B('melania').needs, 'sins', 'Мелания: нужен модуль «Грехи»'); }
  { // Знахарка Ведана (чёрная): раз в ход беда от вашей покупки вас не трогает — уходит из игры
    const S = mk(), [a] = S.players; S.cur = 0; a.vassals = ['vedana']; est(S, a, 'field', 'mine');
    S.bedaQ = [{ id: 'blight', kind: 'estate', by: 0 }]; await T.resolveBedas(S); ok(a.estates.every(e => !e.ruined), 'Ведана: первая беда от покупки — без вреда');
    ok((S.bedaGone || []).includes('blight'), 'Ведана: беда ушла из игры');
    S._bedaDice = [1, 6]; /* вторая беда — кубик (11.24): задаём броски, чтобы била вас */ S.bedaQ = [{ id: 'blight', kind: 'estate', by: 0 }]; await T.resolveBedas(S); ok(a.estates.some(e => e.ruined), 'Ведана: вторая беда за ход — бьёт');
    a.turn = fresh(); S._bedaDice = [1, 6]; S.bedaQ = [{ id: 'blight', kind: 'estate', by: null }]; a.estates.forEach(e => (e.ruined = false)); await T.resolveBedas(S); ok(a.estates.some(e => e.ruined), 'Ведана: беда не от вашей покупки — кубик, у вас меньше — бьёт'); }
  { // Сестра-тень Ветта (чёрная): видит верхние карты колод владений и двора — свойство для интерфейса
    const S = mk(), [a] = S.players; a.vassals = ['vetta']; ok(E.mods(S, a).bedaPeek === 1, 'Ветта: bedaPeek'); eq(B('vetta').needs, 'bad', 'Ветта: нужен модуль «Беды»'); }
  { // знамёна провинций: бонус провинции у вас +1🪙 — даже при одном владении
    for (const [id, pv, e1, n] of [['ida', 'E', 'runestone', 5], ['gunnar', 'N', 'pasture', 2], ['sabina', 'W', 'apiary', 1], ['emmerich', 'S', 'field', 1]]) {
      eq(B(id).mods['provBonus_' + pv], 1, `${B(id).name}: в данных +1 к бонусу провинции`);
      const S = mk(), [a] = S.players; est(S, a, e1); const g0 = a.gold; await RR(S, a, n); const base = a.gold - g0;
      a.vassals = [id]; const g1 = a.gold; await RR(S, a, n); eq(a.gold - g1, base + 1, `${B(id).name}: одно владение ${D.PROV[pv].gen} — +1`);
      const S2 = mk(), [c] = S2.players; c.vassals = [id]; const other = { N: 'field', S: 'pasture', E: 'field', W: 'field' }[pv]; est(S2, c, other); const g2 = c.gold; await RR(S2, c, D.ESTATES[other].n[0]); eq(c.gold - g2, D.ESTATES[other].inc, `${B(id).name}: владение другой провинции — без прибавки`); } }
  { // аудит: знамя провинции и 🟥 Набег — «+1 к бонусу провинции»; бонус провинции у Набега платит банк (решение 1А, очередь 7),
    // значит и надбавка знамени — из банка: у бросившего берут только напечатанное, защита от Набегов надбавку не съедает
    const S = mk(), [a, b] = S.players; a.vassals = ['gunnar']; est(S, a, 'barracks'); b.gold = 10; const ga = a.gold; EVL = []; await RR(S, b, 4);
    const inc = EVL.filter(x => x.type === 'income').pop(); EVL = null;
    eq(10 - b.gold, 2, 'Эйвинд + Казармы: у бросившего — только напечатанные 2🪙'); eq(a.gold - ga, 3, 'Эйвинд + Казармы: всего +3 (2 у бросившего + 1 из банка)');
    const pl = inc && inc.data.ev.find(x => x.prov && x.to === a.i);
    ok(!!pl && pl.amt === 1 && pl.from == null, 'надбавка знамени — отдельной строкой «· провинция», из банка');
    ok(!!pl && pl.parts.some(x => x.l === B('gunnar').name && x.v === 1), 'в расшифровке строки «· провинция» — «Эйвинд Хольт +1»');
    const vl = inc && inc.data.ev.find(x => x.from === b.i && x.to === a.i);
    ok(!!vl && !vl.parts.some(x => x.l === B('gunnar').name), 'в строке «у бросившего» надбавки знамени нет');
    // защита Олафа (−2) у бросившего: Казармы 2−2 = 0, надбавка знамени всё равно +1 из банка
    const S2 = mk(), [c, d] = S2.players; c.vassals = ['gunnar']; est(S2, c, 'barracks'); d.vassals = ['olaf']; d.gold = 10; const gc = c.gold;
    const pv = E.rollPreview(S2, d, 4); await RR(S2, d, 4);
    eq(10 - d.gold, 0, 'Олаф у бросившего: Казармы 2−2 — ничего (надбавку знамени у него не берут)'); eq(c.gold - gc, 1, 'Эйвинд: +1 из банка и при защите Олафа');
    eq(pv[c.i].gain, 1, 'предпросмотр броска = итог (владелец +1)'); eq(pv[d.i].loss, 0, 'предпросмотр броска = итог (бросивший −0)');
    // у бросившего пусто — надбавка знамени всё равно из банка
    const S3 = mk(), [e, f] = S3.players; e.vassals = ['gunnar']; est(S3, e, 'barracks'); f.gold = 0; const ge = e.gold; await RR(S3, f, 4); eq(e.gold - ge, 1, 'у бросившего пусто — Эйвинд всё равно +1 из банка');
    // с бонусом провинции: Казармы при Пастбище — 2 у бросившего + (1 бонус + 1 знамя) из банка; предпросмотр = итог
    const S4 = mk(), [g, h] = S4.players; g.vassals = ['gunnar']; est(S4, g, 'barracks', 'pasture'); h.gold = 10; const pv4 = E.rollPreview(S4, h, 4), gg = g.gold; await RR(S4, h, 4);
    eq(10 - h.gold, 2, 'Казармы при Пастбище + Эйвинд: у бросившего 2'); eq(g.gold - gg, 4, 'Казармы при Пастбище + Эйвинд: всего 2 + 1 + 1');
    eq(pv4[g.i].gain, 4, 'предпросмотр: владелец +4'); eq(pv4[h.i].loss, 2, 'предпросмотр: бросивший −2');
    // «На абордаж» Змея: у соперника — напечатанное и бонус Змея, надбавка знамени — из банка
    const S5 = mk(['serpent', 'tB']), [s5, t5] = S5.players; S5.cur = 0; s5.turn.rolled = true; s5.vassals = ['gunnar']; est(S5, s5, 'barracks'); s5.gold = 10; t5.gold = 10;
    await E.houseAct(S5, s5); eq(10 - t5.gold, 2 + D.HOUSES.serpent.mods.redBonus, '«На абордаж» + Эйвинд: у соперника 2 + бонус Змея (без надбавки знамени)');
    eq(s5.gold - (10 - D.HOUSES.serpent.act.cost), 2 + D.HOUSES.serpent.mods.redBonus + 1, '«На абордаж» + Эйвинд: +1 знамени — из банка');
    // Набеги Змея до переброса (11.14: «бонус провинции не даёт — это делает итоговый бросок») — без надбавки знамени
    const S6 = mk(['serpent', 'tC']), [s6, t6] = S6.players; s6.vassals = ['gunnar']; est(S6, s6, 'barracks'); t6.gold = 30; D.HOUSES.tC.mods = { reroll: 1 }; // переброс — свойство Дома
    eq(E.Bot.stickyLoss(S6, t6, 4), 2 + D.HOUSES.serpent.mods.redBonus, 'бот: Набег Змея до переброса берёт 2 + бонус Змея (без надбавки знамени)');
    let k = 0; ans = only({ adjust: () => (k++ ? null : { a: 'reroll' }) }); EVL = []; await rollAs(S6, t6, [2, 2]); ans = null; D.HOUSES.tC.mods = {}; ok(k >= 1, 'Змей до переброса: соперник перебросил');
    const st = EVL.find(x => x.type === 'income' && x.data.sticky); EVL = null;
    ok(!!st && st.data.ev.length === 1 && st.data.ev[0].amt === 2 + D.HOUSES.serpent.mods.redBonus, `Змей до переброса: Казармы берут 2 + бонус Змея, без надбавки знамени (${st ? st.data.ev.map(x => x.amt) : 'нет'})`);
    // Земли и Ремёсла — как и раньше: надбавка в доходе владения (из банка)
    const S7 = mk(), [u] = S7.players; u.vassals = ['gunnar']; est(S7, u, 'pasture'); const gu = u.gold; await RR(S7, u, 2); eq(u.gold - gu, D.ESTATES.pasture.inc + 1, 'Эйвинд + Пастбище (Земля Севера): +1 к доходу');
    // отвлечённое знамя (Донос) надбавки не даёт
    const S8 = mk(), [w8, x8] = S8.players; w8.vassals = ['gunnar']; w8.distracted = { id: 'gunnar', left: 1 }; est(S8, w8, 'barracks'); x8.gold = 10; const g8 = w8.gold; await RR(S8, x8, 4); eq(w8.gold - g8, 2, 'Эйвинд под Доносом: надбавки нет'); }

  // ================= 6. Странники =================
  { // Менестрель: соперник нанял знамя — карта и +1🪙
    const S = mk(), [a, b] = S.players; a.wand = ['w_minstrel']; S.cur = 1; b.turn.rolled = true; b.turn.buys = 5; b.gold = 200; S.vRow = ['fuller', 'grain']; S.wRow = ['w_scribe', 'w_monk', 'w_jester'];
    let g = a.gold; await E.hire(S, b, 'fuller'); eq(a.gold - g, 1, 'Менестрель: +1🪙'); eq(a.hand.length, 1, 'Менестрель: карта');
    g = a.gold; await E.hire(S, b, 'w_scribe'); eq(a.gold - g, 0, 'Менестрель: странник соперника — не знамя');
    S.cur = 0; a.turn.rolled = true; a.gold = 100; g = a.gold; await E.hire(S, a, 'grain'); eq(a.hand.length, 1, 'Менестрель: свой наём — ничего'); }
  { // Шут: соперник выбросил дубль — 3🪙 у него
    const S = mk(), [a, b] = S.players; a.wand = ['w_jester']; b.gold = 2; ans = only({}); const g = a.gold; await rollAs(S, b, [1, 1]); eq(a.gold - g, 2, 'Шут: у бросившего сколько есть (2 из 3)');
    b.gold = 10; const g2 = a.gold; await rollAs(S, b, [6, 6]); eq(a.gold - g2, 3, 'Шут: +3'); const g3 = a.gold; await rollAs(S, a, [6, 6]); eq(a.gold - g3, 0, 'Шут: свой дубль — ничего'); ans = null; }
  { // Беглый монах и Бродячий книжник: раз в ход — заменить карту из руки (монах — из игры, книжник — в сброс); оба вместе — две замены
    const S = mk(), [a] = S.players; S.cur = 0; a.wand = ['w_monk', 'w_scribe']; a.hand = ['tax', 'scribe', 'collector']; a.deck = Array(6).fill('spicer');
    ok((await E.cycleCard(S, a, 0)).ok, 'монах + книжник: первая замена'); ok(a.trashed.includes('tax'), 'первая — монах, из игры');
    ok((await E.cycleCard(S, a, 0)).ok, 'вторая замена'); ok(a.discard.includes('scribe'), 'вторая — книжник, в сброс'); ok(!(await E.cycleCard(S, a, 0)).ok, 'третьей нет');
    S.cur = 1; const S2 = mk(), [c, d] = S2.players; c.wand = ['w_scribe']; S2.cur = 1; c.hand = ['tax']; ok(!(await E.cycleCard(S2, c, 0)).ok, 'книжник: только в свой ход'); }
  { // Гадалка: раз в ход перебросить один кубик
    const S = mk(), [a] = S.players; a.wand = ['w_fortune']; let n = 0; ans = only({ adjust: (q) => { n++; return q.ones > 0 ? { a: 'one', k: 1 } : null; } });
    await rollAs(S, a, [2, 3]); ans = null; eq(n, 1, 'Гадалка: переброс одного кубика — один раз'); eq(S.lastRoll.vals[0], 2, 'Гадалка: первый кубик не тронут');
    ok(S.log.filter(x => /перебросили второй кубик/.test(x.t || x.text || '')).length === 1, 'Гадалка: перебросили один кубик'); }
  { // Слепая прорицательница: любой игрок бросил, оба чётные или оба нечётные — +2🪙
    const S = mk(), [a, b] = S.players; a.wand = ['w_oracle']; ans = only({});
    let g = a.gold; await rollAs(S, b, [2, 6]); eq(a.gold - g, 2, 'Прорицательница: чётные у соперника — +2'); g = a.gold; await rollAs(S, a, [1, 3]); eq(a.gold - g, 2, 'Прорицательница: свои нечётные — +2');
    g = a.gold; await rollAs(S, a, [1, 2]); eq(a.gold - g, 0, 'Прорицательница: разной чётности — ничего'); g = a.gold; await rollAs(S, b, [4]); eq(a.gold - g, 0, 'Прорицательница: один кубик — ничего'); ans = null; }
  { // Алхимик: ваш бросок с дублем — +6🪙
    const S = mk(), [a, b] = S.players; a.wand = ['w_alchemist']; ans = only({}); let g = a.gold; await rollAs(S, a, [5, 5]); eq(a.gold - g, 6, 'Алхимик: свой дубль +6');
    g = a.gold; await rollAs(S, b, [5, 5]); eq(a.gold - g, 0, 'Алхимик: дубль соперника — ничего'); ans = null; }
  { // Наёмный капитан: 🟥 Набеги забирают +2🪙
    const S = mk(), [a, b] = S.players; est(S, a, 'barracks'); a.wand = ['w_mercenary']; b.gold = 10; const g = a.gold; await RR(S, b, 4); eq(a.gold - g, 4, 'Наёмный капитан: Казармы 2 + 2'); }
  { // Контрабандист: всё на рынке на 2🪙 дешевле, не дешевле 1🪙
    const S = mk(), [a] = S.players; a.wand = ['w_smuggler']; eq(E.marketPrice(S, a, 5, false), 3, 'Контрабандист: владение 5 → 3'); eq(E.marketPrice(S, a, 5, true), 3, 'Контрабандист: двор 5 → 3'); eq(E.marketPrice(S, a, 2, false), 1, 'Контрабандист: не дешевле 1'); }
  { // Заморская купчиха: раз в ход карту двора из руки — в ряд рынка, взамен любую карту ряда
    const S = mk(), [a] = S.players; S.cur = 0; a.wand = ['w_seafarer']; a.hand = ['scribe', 'collector']; S.courtRow = ['spicer', 'herald', 'scribe'];
    const r = await E.swapMarket(S, a, 0, 1); ok(r.ok && a.hand.includes('herald') && S.courtRow[1] === 'scribe', 'Купчиха: обмен с рядом'); ok(!(await E.swapMarket(S, a, 0, 0)).ok, 'Купчиха: раз в ход');
    // аудит: Подать и фамильные не меняются (решение v10.21, движок и значок) — теперь и в тексте карты
    const S2 = mk(), [c] = S2.players; S2.cur = 0; c.wand = ['w_seafarer']; c.hand = ['tax', 'seneschal', 'scribe'];
    eq(E.swapHand(c).join(), '2', 'Купчиха: из руки — не Подать и не фамильная'); ok(B('w_seafarer').text.includes('(не Подать и не фамильную)'), 'Купчиха: в тексте — «не Подать и не фамильную»');
    ok(/не Подать и не фамильную/.test(chipText('w_seafarer')), 'Купчиха: и на значке');
    const S3 = mk(), [e] = S3.players; S3.cur = 0; e.hand = ['scribe']; const why = E.swapBlock(S3, e); ok(!!why && !/Ортензи/.test(why), `без Купчихи — обмена нет, без упоминания Ортензии (её в игре нет): «${why}»`); }
  { // Охотник за головами: шпионаж +2🔗; удачный — ещё 2🪙 с цели
    const S = mk(), [a, b] = S.players; const A0 = E.spyInfo(S, a, b, 0).A; a.wand = ['w_hunter']; eq(E.spyInfo(S, a, b, 0).A - A0, 2, 'Охотник: +2🔗');
    a.temp.int = 60; b.gold = 10; ans = only({ target: () => 1, buyoff: () => false }); await fx(S, a, [['spy', 0, 'steal', 1]]); ans = null; eq(b.gold, 10 - 1 - 2, 'Охотник: кража 1 + ещё 2 с цели'); }
  { // Пилигрим: закончили ход, ничего не купив и не наняв, — +4🪙 и карта
    const run = async (pil, did) => { const S = mk(), [a] = S.players; S.cur = 0; a.turn.rolled = true; a.turn.did = did; a.wand = pil ? ['w_pilgrim'] : []; a.deck = Array(15).fill('tax'); const g0 = a.gold; await T.afterTurn(S, a); return [a.gold - g0, a.hand.length]; };
    const [g0, h0] = await run(false, {}), [g1, h1] = await run(true, { retire: true, attack: true }), [g2, h2] = await run(true, { market: true }), [g3, h3] = await run(true, { hire: true });
    eq(g1 - g0, 4, 'Пилигрим: +4🪙 (Отставка и нападение — не покупки)'); eq(h1 - h0, 1, 'Пилигрим: +1 карта'); ok(g2 === g0 && h2 === h0, 'Пилигрим: купили — ничего'); ok(g3 === g0 && h3 === h0, 'Пилигрим: наняли — ничего'); }
  { // Странствующий рыцарь: каждое нападение +3⚔️, удачная осада — ещё +2🪙
    const S = mk(), [a, b] = S.players; est(S, b, 'shop'); const A0 = E.siegeOdds(S, a, b, 0).A, R0 = E.razeOdds(S, a, b, 0).A; a.wand = ['w_knight'];
    eq(E.siegeOdds(S, a, b, 0).A - A0, 3, 'Рыцарь: осада +3⚔️'); eq(E.razeOdds(S, a, b, 0).A - R0, 3, 'Рыцарь: нападение «разрушение» +3⚔️');
    a.temp.war = 60; b.gold = 10; ans = only({ target: () => 1, capture: (q) => q.options[0] }); const g = a.gold; await fx(S, a, [['siege', 0]]); ans = null;
    eq(a.gold - g, R.siegeGold + 2, 'Рыцарь: удачная осада — 2🪙 у соперника и ещё +2🪙');
    ok(!/захват|разрушени/.test(chipText('w_knight')), `Рыцарь: значок без старых «захват / разрушение» (${chipText('w_knight')})`); }
  { // Картограф: +2 карты в руку
    const S = mk(), [a] = S.players; const h = E.handSize(S, a); a.wand = ['w_cartographer']; eq(E.handSize(S, a) - h, 2, 'Картограф: рука +2');
    ok(/2/.test(chipText('w_cartographer')) && !/на карту больше/.test(chipText('w_cartographer')), `Картограф: подпись значка — про 2 карты (${chipText('w_cartographer')})`); }
  { // модуль: наём — действие и цена с карты (без скидок), содержание своё, не хватило — в колоду странников, до 4, не в счёт цели
    const S = mk(), [a, b] = S.players; S.cur = 0; a.turn.rolled = true; a.lords = ['leopold']; a.vassals = ['baltazar']; a.gold = 500; S.wRow = ['w_cartographer', 'w_knight', 'w_alchemist'];
    const g0 = a.gold, u0 = a.turn.buysUsed, r0 = E.regCount(a); ok((await E.hire(S, a, 'w_cartographer')).ok, 'странник: наём');
    eq(g0 - a.gold, B('w_cartographer').cost, 'странник: цена — напечатанная (Леопольд и Бальтазар не в счёт)'); eq(a.turn.buysUsed - u0, 1, 'странник: тратит действие'); eq(E.regCount(a), r0, 'странник: не в счёт цели');
    ok(!(await E.hire(S, a, 'w_knight')).ok, 'странник: без действия не нанять'); a.turn.buys = 5;
    a.wand = ['w_cartographer', 'w_knight', 'w_alchemist', 'w_monk']; eq(E.upkeepOf(a) - 2 - 1, 4 + 4 + 2 + 1, 'содержание странников: 4+4+2+1 (своё у каждого)');
    a.vassals = []; a.lords = []; S.anom = null; a.vasFree = true; eq(E.upkeepOf(a), 11, 'льготы вассалов («Верные вассалы») странников не касаются');
    a.vasFree = false; a.gold = 9; const d0 = S.wDeck.length; ans = only({ upkeep: () => ['w_cartographer', 'w_knight'] }); await T.payUpkeep(S, a); ans = null;
    ok(a.wand.join() === 'w_cartographer,w_knight' && a.gold === 1 && S.wDeck.length === d0 + 2 && S.wDeck.includes('w_monk'), 'не хватило на содержание — ушли в колоду странников'); }
  { // предел — 4 странника (11.16); пятого не нанять, четвёртого — можно
    const S = mk(), [a] = S.players; S.cur = 0; a.turn.rolled = true; a.turn.buys = 5; a.gold = 500; S.wRow = ['w_scribe', 'w_monk', 'w_jester'];
    eq(R.wandMax, 4, 'странников у игрока — не больше 4 (правило)'); a.wand = ['w_fortune', 'w_oracle', 'w_alchemist'];
    ok(!E.hireBlock(S, a, 'w_scribe') && (await E.hire(S, a, 'w_scribe')).ok, 'четвёртый странник — можно');
    ok(!!E.hireBlock(S, a, 'w_monk') && !(await E.hire(S, a, 'w_monk')).ok && a.wand.length === 4, 'пятый странник — нельзя'); }
  { // ряд странников обновляется, если за круг из него никого не наняли
    const S = mk(), [a, b] = S.players; S.wRow = ['w_monk', 'w_scribe', 'w_jester']; S.rowHired = {}; S.refreshDue = ['w']; const out = S.wRow[0]; await T.refreshRows(S);
    ok(!S.wRow.includes(out) && S.wRow.length === 3 && S.wDeck.includes(out), 'ряд странников: крайний ушёл в колоду, ряд полный'); }
  // ================= 7. значки на картах: числа = данные =================
  for (const id of [...V, ...W]) {
    const b = B(id), m = b.mods || {};
    const nums = (b.text.match(/\d+/g) || []).map(Number);
    const dataNums = [...Object.values(m), ...((b.fx || []).flat()), ...((b.take || []).flat())].filter(x => typeof x === 'number');
    const extra = { klara: [R.loanGold || 3, R.loanDue || 4], hilda: [R.retireDraw, R.retireDraw + (m.retireDraw || 0)], berengar: [R.ritualAlms || 20], halvdan: [m.raidPer] }[id] || [];
    const miss = nums.filter(n => !dataNums.includes(n) && !extra.includes(n));
    ok(!miss.length, `${b.name}: числа текста есть в данных (${miss.join(', ')})`);
  }

  console.log(`ИТОГ: ${passes} проверок прошли, ${fails} не прошли`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
