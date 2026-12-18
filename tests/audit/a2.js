// Аудит 11.16, часть 2: лорды и великие лорды (ярусы l и g, 65 карт) — «написано на карте = делает движок = значки на карте».
// Отдельный файл, без браузера: node tests/audit/a2.js — в конце «ИТОГ: N проверок прошли, M не прошли» (код выхода 1, если что-то упало).
// Модуль «Вера» спрятан — его знамёна (Клотильда, Блюститель, Григорий, Гертруда, Иероним) здесь не проверяются.
const G = require('path').join(__dirname, '..', '..', 'src') + '/';
const E = require(G + 'engine.js'), D = E.D, T = E._t;
const CardFX = require(G + 'cardfx.js');
let ans = null, evs = null;
// ans(q, p, S) — ответ на вопрос движка; undefined — решает бот. evs — сюда пишутся события движка (если массив)
E.setHooks({
  ask: async (S, p, q) => { if (ans) { const r = ans(q, p, S); if (r !== undefined) return r; } return E.Bot.decide(S, p, q); },
  event: (S, type, data) => { if (evs) evs.push({ type, data }); },
});
const FULL = D.MODULE_KEYS.filter(k => k !== 'anom' && k !== 'disc');
const R0 = D.RULES; const PROV_CAP = R0.provCap; R0.provCap = 0; // бонус провинции выключен; его проверяет блок «провинции»
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL', m); } };
const eq = (a, b, m) => ok(a === b, `${m}: ждали ${b}, вышло ${a}`);
D.HOUSES.tA = { name: 'Тест А', short: 'ТестА', gen: 'ТестА', dat: 'ТестА', sigil: '🦌', dir: null, mods: {}, gold: 0, deck: ['tax'], estates: [], heir: null };
D.HOUSES.tB = Object.assign({}, D.HOUSES.tA, { name: 'Тест Б', short: 'ТестБ', gen: 'ТестБ', dat: 'ТестБ', sigil: '🦉' });
D.HOUSES.tC = Object.assign({}, D.HOUSES.tA, { name: 'Тест В', short: 'ТестВ', gen: 'ТестВ', dat: 'ТестВ', sigil: '🐺' });
const fresh = () => ({ rolled: false, played: [], roles: {}, buysUsed: 0, buys: 0, discount: 0, regDiscount: 0, built: false, rerolls: 0, extraTurn: false, retired: false, fetched: false, curse: {} });
function mk(houses = ['tA', 'tB'], mods = FULL) {
  const S = E.newGame({ seed: 11, modules: mods, players: houses.map(h => ({ house: h })), first: 0 }); S.cur = 0;
  S.mod.balance = false; // без Зависти лидера и Народной поддержки — они путают золото начала хода
  for (const p of S.players) {
    p.gold = 20; p.hand = []; p.deck = Array(12).fill('tax'); p.discard = []; p.estates = []; p.seats = []; p.plots = []; p.faiths = [];
    p.vassals = []; p.lords = []; p.greats = []; p.wand = []; p.heir = null; p.temp = { trade: 0, sci: 0, war: 0, int: 0, faith: 0 }; p.turn = fresh(); p.inPlay = [];
  }
  S.faithRow = Object.keys(D.FAITHS);
  return S;
}
const est = (S, p, ...ids) => { p.estates = ids.map(id => ({ uid: S.uid++, id })); return p.estates; };
const fx = (S, p, list, ctx = {}) => T.applyFx(S, p, list, ctx);
const big = (p, s = 'war') => { p.temp[s] = 60; };
const RR = (S, who, r, ro) => T.resolveRoll(S, who, r, ro || {});
const rollEv = (S, p, vals) => T.fire(S, 'roll', { p, vals, total: vals.reduce((t, v) => t + v, 0) }); // событие «бросок» с нужными кубиками
const myTurn = (S, p) => { S.cur = p.i; p.turn = fresh(); p.turn.rolled = true; };
const dawnOf = (S, p, id) => ((E.dawnParts(S, p) || []).find(x => x.k === 'ban:' + id) || { v: 0 }).v; // доход начала хода от этого знамени
const startGain = async (S, p) => { const g0 = p.gold; S.cur = p.i; p.turn = fresh(); await E.startOfTurn(S, p); return p.gold - g0; };
const SIN = (k) => Object.keys(D.COURT).find(id => D.COURT[id].sin === k);
const up = (id) => D.BAN[id].upkeep;
// ответы на нападение: цель — игрок t, разорить первое владение; откупа нет
const atk = (t) => (q) => (q.type === 'target' ? t : q.type === 'capture' ? q.options[0] : q.type === 'buyoff' || q.type === 'bribe' ? false : undefined);

const IDS = Object.keys(D.BAN).filter(id => !D.BAN[id].off && ['l', 'g'].includes(D.BAN[id].tier));
const FAITH_ONLY = IDS.filter(id => D.BAN[id].needs === 'faith'); // спрятанный модуль — вне аудита
const SCOPE = IDS.filter(id => !FAITH_ONLY.includes(id));

(async () => {
  // ======================= A. состав и тексты =======================
  eq(IDS.length, 65, 'в аудите 65 знамён: лорды и великие лорды, с чёрными и наследниками');
  eq(IDS.filter(id => D.BAN[id].tier === 'l' && !D.BAN[id].heir && !D.BAN[id].black).length, 34, 'лордов 34');
  eq(IDS.filter(id => D.BAN[id].heir).length, 10, 'наследников 10');
  eq(IDS.filter(id => D.BAN[id].tier === 'g').length, 19, 'великих лордов 19 (с чёрным)');
  eq(FAITH_ONLY.sort().join(), 'clotilde,gertrude,gregory,hieronymus,warden', 'только с «Верой» — 5 знамён');
  for (const id of SCOPE) { const b = D.BAN[id]; eq(b.upkeep, b.tier === 'l' ? R0.lordUpkeep : R0.greatUpkeep, `${b.name}: содержание по ярусу`); ok(b.text && /[.!]$/.test(b.text), `${b.name}: текст есть и кончается точкой`); }
  // числа в тексте = числа в данных
  const TX = {
    leopold: b => [`${b.mods.regCheap}🪙`], hugo: b => [`+${b.mods.buys} действие`], beatrice: b => [`+${b.mods.greenBonus}🪙`], hartwig: b => [`+${b.fx[0][1]}🪙`],
    jacob: b => [`+${b.mods.savings}🪙 за каждые ${R0.savingsStep}🪙`], doge: b => [`+${b.mods.estateGold}🪙 за каждые 2`], elvira: () => ['1🪙 во вклад'],
    anselm: b => [`+${b.mods.hand} карта`], ptolemy: b => [`${b.fx[0][1]} карты`], sibylla: b => [`+${b.fx[1][1]}🪙`], kasimir: b => [`+${b.fx[0][1]} действие`],
    aldo: b => [`+${b.mods.hand} карта`], corvin: b => [`+${b.mods.hand} карта`], severin: () => ['до двух'],
    gottfried: b => [`+${b.mods.siege}⚔️`, `+${b.mods.siegeLoot}🪙`], gautier: b => [`${b.mods.siege}⚔️`, `${b.mods.siegeLossFee}🪙`], sigurd: b => [`+${b.fx[0][1]}⚔️`],
    luca: b => [`+${b.mods.siege}⚔️`, `+${b.mods.siegeWinGold}🪙`], edward: b => [`+${b.mods.walls}`, `${b.mods.raidShield}🪙`], wolfrada: b => [`+${b.mods.freeSiege}⚔️`, `${R0.freeSiegeFee || 3}🪙`],
    maurice: b => [`+${b.mods.spy}🔗`, `${b.mods.spyWinGold}🪙`], wilhelm: b => [`+${b.mods.spy}🔗`, `${b.mods.spyWinGold}🪙`], isolde: b => [`${b.mods.buyToll}🪙`], guillaume: b => [`${b.mods.oppRegGold}🪙`],
    albin: b => [`+${b.mods.plotSlots} место`, `+${b.mods.plotGold}🪙`], otto: b => [`${b.mods.buyToll}🪙`, `${b.mods.oppRegGold}🪙`], ambroise: b => [`+${b.mods.plotSlots} место`, 'дважды'],
    irmina: b => [`+${b.mods.candleGold}🪙`], bruno: b => [`+${b.mods.lordIncome}🪙`], anno: b => [`${b.mods.defense}⚔️`, `+${b.mods.ruinedGold}🪙`], oswin: b => [`+${b.fx[0][1]}🪙`],
    oberon: b => [`+${b.mods.blueBonus}🪙`], euphrosyne: b => ['дважды', `+${b.mods.retireGold}🪙`], valdemar: b => [`+${b.mods.sinGold}🪙`], karl: b => [`${b.mods.sinTax}🪙`],
    morena: b => [`+${b.mods.bedaGold}🪙`], lucrezia: b => [`+${b.mods.bedaRedirect}🪙`],
    theodor: b => [`+${b.mods.provBonus_E}🪙`], hagen: b => [`+${b.mods.provBonus_N}🪙`], rowena: b => [`+${b.mods.provBonus_W}🪙`], sebastian: b => [`+${b.mods.provBonus_S}🪙`],
    heir_owl: () => ['по 1🪙'], heir_wolf: b => [`+${b.mods.siegeLoot}🪙`], heir_serpent: b => [`+${b.mods.redIncome}🪙`], heir_bear: b => [`+${b.mods.landIncome}🪙 за каждые 2`],
    heir_rose: b => [b.mods.spyGrow > 1 ? `до +${b.mods.spyGrow}🔗` : 'Первый удачный шпионаж', `на 1🔗`], heir_sun: b => [`+${b.mods.pureGold}🪙`], heir_bull: b => [`+${b.mods.craftIncome}🪙 за каждые 2`], heir_raven: b => [`+${b.mods.bedaRedirect}🪙`],
  };
  for (const id in TX) for (const s of TX[id](D.BAN[id])) ok(D.BAN[id].text.includes(s), `${D.BAN[id].name}: в тексте «${s}» — как в данных`);
  // аудит: Ансельм — «можно и сыгранную в этот ход» (решение 11.4.2), как у Святого Аврелия
  ok(/даже сыгранную в этот ход/.test(D.BAN.anselm.text) && /даже сыгранную в этот ход/.test(D.BAN.aurelius.text), 'Ансельм: в тексте «даже сыгранную в этот ход» — как в движке и у Аврелия');
  // аудит: Альбин — +2🪙 и за подготовку (как в движке: отложенные карты обоих видов)
  ok(/подготовк/.test(D.BAN.albin.text), 'Альбин: в тексте — замысел или подготовка');
  // аудит: Ильга, как и Лукреция, выбирает соперника сама
  ok(/на ваш выбор/.test(D.BAN.heir_raven.text) && /на ваш выбор/.test(D.BAN.lucrezia.text), 'Ильга и Лукреция: соперник — на ваш выбор');

  // ======================= B. значки на карте (CardFX) =======================
  const chips = (id) => CardFX.mods(D.BAN[id].mods || {});
  const txt = (c) => `${c.v || ''} ${c.c || ''}`;
  for (const id of SCOPE) {
    const b = D.BAN[id];
    for (const k in b.mods || {}) {
      const ch = CardFX.mods({ [k]: b.mods[k] }), n = b.mods[k];
      ok(!ch.some(c => c.c === k), `${b.name}: свойство ${k} — со значком и подписью, а не голым ключом`);
      if (typeof n === 'number' && n >= 2 && ch.length) ok(ch.some(c => txt(c).includes(String(n))), `${b.name}: на значке ${k} есть число ${n} (${ch.map(txt).join(' | ')})`);
    }
    if (b.on) ok(CardFX.fx(b.fx).length === b.fx.length, `${b.name}: у срабатывания все значки`);
  }
  { // каждый лорд и великий лорд: +1 значок своего направления (на карте — «+1 … постоянно»), награды при найме и надбавки нет
    const S = mk(), [a] = S.players; const p0 = E.prod(S, a);
    for (const id of SCOPE) { const b = D.BAN[id]; a.lords = b.tier === 'l' ? [id] : []; a.greats = b.tier === 'g' ? [id] : []; const p1 = E.prod(S, a);
      ok(Object.keys(p0).every(s => p1[s] - p0[s] === (s === b.dir ? 1 : 0)), `${b.name}: +1 ${D.SYM[b.dir]} и только он`); ok(!b.take && !b.tax, `${b.name}: без награды и надбавки`); } }
  { const c = chips('heir_serpent')[0]; ok(c && c.v === '+2' && c.x === 'raid' && c.dawn, `Дуглас: значок «+2🪙 × Набег» в начале хода (было «+1»): ${c && c.v}`); }
  { const c = chips('luca').find(x => x.i === 'gold'); ok(c && c.v === '+3' && /удачную осаду/.test(c.c) && !/захват|разрушен/.test(c.c), `Лука: «+3🪙 за каждую вашу удачную осаду» (было «в захвате или разрушении»): ${c && c.c}`); }
  for (const [id, n] of [['gottfried', 1], ['heir_wolf', 2]]) { const c = chips(id).find(x => x.i === 'gold'); ok(c && c.v === `+${n}` && c.pre === 'siege' && /соперник/.test(c.c) && /осад/.test(c.c), `${D.BAN[id].name}: значок «+${n}🪙 с соперника за удачную осаду»: ${c && txt(c)}`); }
  { const c = chips('gottfried'); ok(c.length === 2 && c[0].i === 'war' && c[1].i === 'gold', 'Готфрид: сначала +2⚔️, потом золото с осады — как в тексте'); }
  { const c = chips('dietrich')[0]; ok(c && c.dawn && /руин/.test(c.c) && /отстраива/.test(c.c), `Дитрих: значок «в начале хода владение в руинах отстраивается»: ${c && c.c}`); }
  { const c = chips('anno'); ok(c.length === 2 && c[0].i === 'war' && c[0].v === '−2' && /осадам против вас/.test(c[0].c) && c[1].i === 'gold', 'Анно: сначала «−2⚔️ осадам против вас» (11.25: не значок Стен — от шпионов не защищает), потом +3🪙 — как в тексте'); }
  { const c = chips('albin').find(x => x.i === 'gold'); ok(c && c.v === '+2' && /подготовк/.test(c.c), `Альбин: значок «+2🪙 за замысел или подготовку»: ${c && c.c}`); }
  { const c = chips('anselm').find(x => x.i === 'card' && !x.v); ok(c && /сыгранную в этот ход/.test(c.c), 'Ансельм: значок «даже сыгранную в этот ход»'); }
  for (const k of ['siegeLoot', 'repairStart', 'ruinedGold']) eq(CardFX.MOD_NEEDS[k], 'sieges', `${k}: без «Осад» значок бледный`);
  { const sp = CardFX.splitMods(D.BAN.gottfried.mods, (k) => k !== 'sieges'); ok(sp.off.siege && sp.off.siegeLoot && sp.offK.join() === 'sieges', 'Готфрид без «Осад»: оба свойства бледные'); }
  // модули: знамя без своего модуля в партию не идёт
  const NEED = { gottfried: 'sieges', gautier: 'sieges', dietrich: 'sieges', sigurd: 'sieges', luca: 'sieges', wolfrada: 'sieges', anno: 'sieges', maurice: 'spy', wilhelm: 'spy', albin: 'plots', ambroise: 'plots',
    valdemar: 'sins', morvena: 'sins', karl: 'sins', celestin: 'sins', clement: 'sins', morena: 'bad', lucrezia: 'bad', heir_raven: 'bad' };
  for (const id in NEED) eq(D.BAN[id].needs, NEED[id], `${D.BAN[id].name}: нужен модуль`);
  for (const [id, h, need] of [['heir_wolf', 'wolf', 'sieges'], ['heir_rose', 'rose', 'spy'], ['heir_sun', 'sun', 'sins'], ['heir_raven', 'raven', 'bad']]) eq(D.NEEDS.house[h], need, `${D.BAN[id].name}: Дом ${h} — только с модулем ${need}`);

  // ======================= C. Торговля =======================
  { // Мартин Скупой: раз в ход карта двора без действия; владение — за действие
    const S = mk(), [a] = S.players; myTurn(S, a); a.lords = ['martin']; S.courtRow = ['scribe', 'scribe', 'spicer']; S.estateRow = ['field', 'field'];
    eq(E.buysLeft(S, a), 1, 'Мартин: одно действие');
    ok((await E.buy(S, a, 'court', 0)).ok && E.buysLeft(S, a) === 1, 'Мартин: карта двора — действие не тратится');
    ok((await E.buy(S, a, 'court', 0)).ok && E.buysLeft(S, a) === 0, 'Мартин: вторая карта двора — уже за действие');
    ok(!(await E.buy(S, a, 'court', 0)).ok, 'Мартин: раз в ход');
    const S2 = mk(), [c] = S2.players; myTurn(S2, c); c.lords = ['martin']; S2.estateRow = ['field', 'field']; await E.buy(S2, c, 'estate', 0); eq(E.buysLeft(S2, c), 0, 'Мартин: владение — за действие'); }
  { // Леопольд: каждое знамя на 2🪙 дешевле; странник — по цене на карте (решение 11.2)
    const S = mk(), [a] = S.players; const ids = ['fuller', 'martin', 'jacob', 'heir_deer'], c0 = ids.map(id => E.banCost(S, a, id).total), w0 = E.banCost(S, a, 'w_scribe').total;
    a.lords = ['leopold']; ids.forEach((id, k) => eq(c0[k] - E.banCost(S, a, id).total, D.BAN.leopold.mods.regCheap, `Леопольд: ${D.BAN[id].name} дешевле на 2`)); eq(E.banCost(S, a, 'w_scribe').total, w0, 'Леопольд: странника не касается (11.2)'); }
  { // Гуго: +1 действие каждый ход
    const S = mk(), [a] = S.players; a.lords = ['hugo']; myTurn(S, a); eq(E.buysLeft(S, a), 2, 'Гуго: два действия'); S.estateRow = ['field', 'field', 'field'];
    ok((await E.buy(S, a, 'estate', 0)).ok && (await E.buy(S, a, 'estate', 0)).ok && !(await E.buy(S, a, 'estate', 0)).ok, 'Гуго: две покупки, третьей нет'); }
  { // Беатрис: Ремёсла +2🪙; Земли — как были
    const S = mk(), [a, b] = S.players; a.lords = ['beatrice']; est(S, a, 'bakery', 'field'); let g = a.gold; await RR(S, a, 2); eq(a.gold - g, D.ESTATES.bakery.inc + 2, 'Беатрис: Пекарня 1 + 2');
    g = a.gold; await RR(S, a, 1); eq(a.gold - g, D.ESTATES.field.inc, 'Беатрис: Земля — без прибавки'); g = a.gold; await RR(S, b, 2); eq(a.gold, g, 'Беатрис: Ремесло в чужой ход молчит'); }
  { // Гартвиг: вы купили владение — +3🪙; карта двора и покупка соперника — нет
    const S = mk(), [a, b] = S.players; myTurn(S, a); a.turn.buys = 5; a.lords = ['hartwig']; S.estateRow = ['field']; S.courtRow = ['scribe'];
    let g = a.gold; await E.buy(S, a, 'estate', 0); eq(a.gold - g, 3 - D.ESTATES.field.cost, 'Гартвиг: владение — +3🪙');
    g = a.gold; await E.buy(S, a, 'court', 0); eq(a.gold - g, -D.COURT.scribe.cost, 'Гартвиг: карта двора — нет');
    myTurn(S, b); S.estateRow = ['field']; g = a.gold; await E.buy(S, b, 'estate', 0); eq(a.gold, g, 'Гартвиг: покупка соперника — нет'); }
  { // Якоб: в начале хода +1🪙 за каждые 5🪙 (после содержания)
    const S = mk(), [a] = S.players; a.greats = ['jacob']; a.gold = 23; eq(dawnOf(S, a, 'jacob'), 4, 'Якоб: 23🪙 — +4'); a.gold = 24; eq(await startGain(S, a), -up('jacob') + Math.floor((24 - up('jacob')) / 5), 'Якоб: в начале хода — после содержания'); }
  { // Дож: +1🪙 за каждые 2 владения; руины и беды не в счёт
    const S = mk(), [a] = S.players; a.greats = ['doge']; const es = est(S, a, 'field', 'field', 'bakery', 'bakery', 'pasture'); eq(dawnOf(S, a, 'doge'), 2, 'Дож: 5 владений — +2');
    es[0].ruined = true; eq(dawnOf(S, a, 'doge'), 2, 'Дож: 4 целых — +2'); es[1].ruined = true; eq(dawnOf(S, a, 'doge'), 1, 'Дож: 3 целых — +1 (руины не в счёт)'); }
  { // Эльвира: раз в ход 1🪙 во вклад, без действия; в начале хода +вклад; ушла — вклад пропал
    const S = mk(), [a] = S.players; a.greats = ['elvira']; myTurn(S, a); const b0 = E.buysLeft(S, a), g0 = a.gold;
    ok(E.depositGold(S, a).ok && a.gold === g0 - 1 && a.deposit === 1 && E.buysLeft(S, a) === b0, 'Эльвира: 1🪙 во вклад, действие не тратится');
    ok(!E.depositGold(S, a).ok, 'Эльвира: раз в ход'); eq(await startGain(S, a), 1 - up('elvira'), 'Эльвира: в начале хода +1 (вклад) − содержание');
    ok(E.depositGold(S, a).ok && a.deposit === 2, 'Эльвира: в новый ход — ещё 1🪙, вклад 2'); a.greats = []; eq(await startGain(S, a), 0, 'Эльвира ушла — дохода со вклада нет'); eq(a.deposit, 0, 'Эльвира ушла — вклад пропал'); }

  // ======================= D. Наука =======================
  { // Ансельм: +1 карта в руку; раз в ход карта из сброса — и сыгранная в этот ход, без действия
    const S = mk(), [a] = S.players; const h0 = E.handSize(S, a); a.lords = ['anselm']; eq(E.handSize(S, a), h0 + 1, 'Ансельм: +1 карта в руку');
    myTurn(S, a); a.hand = ['tax']; a.discard = ['scribe']; await E.play(S, a, 0); ok(a.inPlay.includes('tax'), 'сыграли Подать');
    const b0 = E.buysLeft(S, a); ok(await E.fetchCard(S, a, 'tax'), 'Ансельм: сыгранную в этот ход — можно'); ok(a.hand.includes('tax') && !a.inPlay.includes('tax'), 'Ансельм: она в руке'); eq(E.buysLeft(S, a), b0, 'Ансельм: без действия');
    ok(!(await E.fetchCard(S, a, 'scribe')), 'Ансельм: раз в ход'); a.greats = ['aurelius']; ok(await E.fetchCard(S, a, 'scribe'), 'Ансельм и Аврелий: две карты за ход'); }
  { // Альберих: бросок дважды — игрок оставляет лучший
    for (const pick of [0, 1]) { const S = mk(), [a] = S.players; a.lords = ['alberich']; S.cur = 0; a.turn = fresh(); let q0 = null; ans = (q) => (q.type === 'advantage' ? (q0 = q, pick) : q.type === 'adjust' ? null : undefined); await E.roll(S, a, 2); ans = null;
      ok(q0 && q0.a.length === 2 && q0.b.length === 2 && S.lastRoll.vals.join() === (pick ? q0.b : q0.a).join(), `Альберих: два броска, остаётся выбранный (${pick ? 'второй' : 'первый'})`); } }
  { // Птолемей: ваш бросок, оба нечётные — 2 карты
    const S = mk(), [a, b] = S.players; a.lords = ['ptolemy']; await rollEv(S, a, [1, 3]); eq(a.hand.length, 2, 'Птолемей: 1 и 3 — 2 карты'); await rollEv(S, a, [1, 2]); eq(a.hand.length, 2, 'Птолемей: 1 и 2 — нет');
    await rollEv(S, b, [3, 5]); eq(a.hand.length, 2, 'Птолемей: бросок соперника — нет'); await rollEv(S, a, [3]); eq(a.hand.length, 2, 'Птолемей: один кубик — нет'); }
  { // Сибилла: дубль у любого игрока — карта и +2🪙
    const S = mk(), [a, b] = S.players; a.lords = ['sibylla']; let g = a.gold; await rollEv(S, b, [4, 4]); ok(a.hand.length === 1 && a.gold === g + 2, 'Сибилла: дубль соперника — карта и +2🪙');
    g = a.gold; await rollEv(S, a, [2, 2]); ok(a.hand.length === 2 && a.gold === g + 2, 'Сибилла: свой дубль — тоже'); await rollEv(S, b, [2, 3]); eq(a.hand.length, 2, 'Сибилла: не дубль — нет'); }
  { // Казимир: ваш бросок, оба чётные — +1 действие в этот ход
    const S = mk(), [a, b] = S.players; a.lords = ['kasimir']; myTurn(S, a); await rollEv(S, a, [2, 4]); eq(E.buysLeft(S, a), 2, 'Казимир: 2 и 4 — +1 действие');
    await rollEv(S, b, [6, 6]); eq(E.buysLeft(S, a), 2, 'Казимир: бросок соперника — нет'); await rollEv(S, a, [1, 3]); eq(E.buysLeft(S, a), 2, 'Казимир: нечётные — нет'); }
  { // Альдо: +1 карта в руку; ваш дубль — ещё ход, и в лишнем ходе тоже (11.18)
    const S0 = mk(), [z] = S0.players; const h0 = E.handSize(S0, z); z.greats = ['aldo']; eq(E.handSize(S0, z), h0 + 1, 'Альдо: +1 карта в руку');
    const seen = { d: 0, n: 0 };
    for (let sd = 1; sd < 200 && !(seen.d && seen.n); sd++) { const S = mk(), [a] = S.players; S.seed = sd; a.greats = ['aldo']; S.cur = 0; a.turn = fresh(); ans = (q) => (q.type === 'adjust' ? null : undefined); await E.roll(S, a, 2); ans = null;
      const d = S.lastRoll.dbl; seen[d ? 'd' : 'n']++; eq(a.turn.extraTurn, d, `Альдо: ${S.lastRoll.vals.join('+')} — ещё ход ${d ? 'да' : 'нет'}`);
      if (d) { const S2 = mk(), [c] = S2.players; S2.seed = sd; c.greats = ['aldo']; S2.cur = 0; c.turn = fresh(); S2.extraTaken = true; ans = (q) => (q.type === 'adjust' ? null : undefined); await E.roll(S2, c, 2); ans = null; ok(c.turn.extraTurn, 'Альдо: в лишнем ходе дубль снова даёт ход (11.18)'); } }
    ok(seen.d && seen.n, 'Альдо: встретились и дубль, и не дубль'); ok(!/подряд/.test(CardFX.mods({ extraTurn: 1 })[0].c) && !/подряд/.test(D.BAN.aldo.text), 'Альдо: на значке и карте — без «не два подряд»'); }
  { // Корвин: +1 карта в руку; соседние числа у любого — карта
    const S = mk(), [a, b] = S.players; const h0 = E.handSize(S, a); a.greats = ['corvin']; eq(E.handSize(S, a), h0 + 1, 'Корвин: +1 карта в руку');
    await rollEv(S, b, [3, 4]); eq(a.hand.length, 1, 'Корвин: 3 и 4 у соперника — карта'); await rollEv(S, a, [6, 5]); eq(a.hand.length, 2, 'Корвин: свой бросок 6 и 5 — карта'); await rollEv(S, b, [2, 4]); eq(a.hand.length, 2, 'Корвин: 2 и 4 — нет'); }
  { // Северин: раз в ход до двух карт рынка с торгов, без действия; на их место — новые
    const S = mk(), [a] = S.players; a.greats = ['severin']; myTurn(S, a); const b0 = E.buysLeft(S, a), row0 = S.estateRow.slice(), n0 = S.estateRow.length;
    const r1 = await E.delistCard(S, a, 'estate', 0, row0[0]); ok(r1.ok && S.estateRow.length === n0, 'Северин: владение снято, ряд добран');
    const r2 = await E.delistCard(S, a, 'court', 0, S.courtRow[0]); ok(r2.ok, 'Северин: и карту двора'); eq(E.buysLeft(S, a), b0, 'Северин: без действия');
    ok(!(await E.delistCard(S, a, 'estate', 0, S.estateRow[0])).ok && /две карты/.test(E.delistBlock(S, a) || ''), 'Северин: третью — нельзя'); }

  // ======================= E. Война =======================
  { // Готфрид: нападение +2⚔️; удачная осада — ещё +1🪙 с соперника
    const S = mk(), [a, b] = S.players; est(S, b, 'field', 'bakery'); const A0 = E.siegeOdds(S, a, b, 0).A; a.lords = ['gottfried']; eq(E.siegeOdds(S, a, b, 0).A - A0, 2 + 1, 'Готфрид: +2⚔️ к нападению и свой ⚔️');
    myTurn(S, a); big(a); b.gold = 10; ans = atk(1); const g0 = a.gold; await fx(S, a, [['siege', 2]]); ans = null; eq(b.gold, 10 - R0.siegeGold - 1, 'Готфрид: удачная осада — 2🪙 + 1🪙 с соперника'); eq(a.gold - g0, R0.siegeGold + 1, 'Готфрид: нападающему 3🪙');
    b.gold = 2; myTurn(S, a); b.estates.forEach(e => { e.ruined = false; }); ans = atk(1); await fx(S, a, [['siege', 2]]); ans = null; eq(b.gold, 0, 'Готфрид: у соперника 2🪙 — берём сколько есть'); }
  { // Робер: раз в ход 🟥 Набег без действия; Земля — за действие
    const S = mk(), [a] = S.players; a.lords = ['robert']; myTurn(S, a); S.estateRow = ['barracks', 'outpost', 'field'];
    ok((await E.buy(S, a, 'estate', 0)).ok && E.buysLeft(S, a) === 1, 'Робер: Набег без действия'); ok((await E.buy(S, a, 'estate', 0)).ok && E.buysLeft(S, a) === 0, 'Робер: второй Набег — за действие');
    const S2 = mk(), [c] = S2.players; c.lords = ['robert']; myTurn(S2, c); S2.estateRow = ['field']; await E.buy(S2, c, 'estate', 0); eq(E.buysLeft(S2, c), 0, 'Робер: Земля — за действие'); }
  { // Готье: нападение +3⚔️; проиграли — 3🪙 тому, на кого нападали
    const S = mk(), [a, b] = S.players; est(S, b, 'field'); const A0 = E.siegeOdds(S, a, b, 0).A; a.lords = ['gautier']; eq(E.siegeOdds(S, a, b, 0).A - A0, 3 + 1, 'Готье: +3⚔️ и свой ⚔️');
    myTurn(S, a); b.temp.war = 60; const ga = a.gold, gb = b.gold; ans = atk(1); await fx(S, a, [['siege', 2]]); ans = null; ok(ga - a.gold === 3 && b.gold - gb === 3, 'Готье: проиграли — 3🪙 сопернику');
    myTurn(S, a); b.temp.war = 0; big(a); const ga2 = a.gold; ans = atk(1); await fx(S, a, [['siege', 2]]); ans = null; eq(a.gold - ga2, R0.siegeGold, 'Готье: выиграли — ничего не отдаёте'); }
  { // Дитрих: в начале хода одно ваше владение в руинах отстраивается (самое дорогое)
    const S = mk(), [a] = S.players; a.lords = ['dietrich']; const es = est(S, a, 'field', 'mine', 'bakery'); es.forEach(e => { e.ruined = true; });
    await startGain(S, a); eq(es.filter(e => e.ruined).length, 2, 'Дитрих: отстроено одно'); ok(!es[1].ruined, 'Дитрих: самое дорогое — Рудник');
    await startGain(S, a); eq(es.filter(e => e.ruined).length, 1, 'Дитрих: на следующий ход — ещё одно'); }
  { // Сигурд: ваш дубль — бесплатное нападение +2⚔️ на любого соперника
    const S = mk(), [a, b] = S.players; a.lords = ['sigurd']; est(S, b, 'field'); myTurn(S, a); big(a); let q0 = null; ans = (q) => (q.type === 'target' ? (q0 = q, 1) : atk(1)(q));
    await rollEv(S, a, [5, 5]); ans = null; ok(q0 && q0.kind === 'siege' && q0.bonus === 2, 'Сигурд: дубль — нападение +2⚔️'); eq(a.stats.sieges, 1, 'Сигурд: одно нападение'); eq(E.buysLeft(S, a), 1, 'Сигурд: без действия');
    await rollEv(S, a, [5, 6]); await rollEv(S, b, [3, 3]); eq(a.stats.sieges, 1, 'Сигурд: не дубль или дубль соперника — нет'); }
  { // Лука: нападение +3⚔️; победа в нападении (осада и обстрел) +3🪙 из банка
    const S = mk(), [a, b] = S.players; est(S, b, 'field', 'bakery'); const A0 = E.siegeOdds(S, a, b, 0).A; a.greats = ['luca']; eq(E.siegeOdds(S, a, b, 0).A - A0, 3 + 1, 'Лука: +3⚔️ и свой ⚔️');
    myTurn(S, a); big(a); b.gold = 10; let g0 = a.gold; ans = atk(1); await fx(S, a, [['siege', 2]]); eq(a.gold - g0, R0.siegeGold + 3, 'Лука: осада — 2🪙 с соперника и +3🪙'); eq(b.gold, 10 - R0.siegeGold, 'Лука: +3🪙 — из банка, не с соперника');
    myTurn(S, a); g0 = a.gold; await fx(S, a, [['raze', 2, 99]]); ans = null; eq(a.gold - g0, R0.siegeGold + 3, 'Лука: обстрел (Требушет) — тоже +3🪙'); }
  { // Эдуард: 🧱 +10; чужие Набеги берут на 2🪙 меньше
    const S = mk(), [a, b] = S.players; const w0 = E.walls(S, a); a.greats = ['edward']; eq(E.walls(S, a) - w0, 10, 'Эдуард: Стены +10');
    est(S, b, 'barracks', 'outpost'); let g = a.gold; await RR(S, a, 4); eq(g - a.gold, 0, 'Эдуард: Лагерь (2🪙) — 0'); g = a.gold; await RR(S, a, 9); eq(g - a.gold, 1, 'Эдуард: Застава (3🪙) — 1'); }
  { // Вольфрада: в начале хода бесплатное нападение +4⚔️; проиграли — 3🪙 ему; можно не нападать
    const S = mk(), [a, b] = S.players; a.greats = ['wolfrada']; est(S, b, 'field'); b.temp.war = 60; let q0 = null; ans = (q) => (q.type === 'freeSiege' ? (q0 = q, 1) : atk(1)(q));
    const gb = b.gold; await startGain(S, a); ans = null; ok(q0 && q0.bonus === 4 && q0.fee === 3, 'Вольфрада: нападение +4⚔️, проигрыш — 3🪙'); eq(a.stats.sieges, 1, 'Вольфрада: напали'); eq(b.gold - gb, 3, 'Вольфрада: проиграли — 3🪙 сопернику');
    ans = (q) => (q.type === 'freeSiege' ? -1 : undefined); await startGain(S, a); ans = null; eq(a.stats.sieges, 1, 'Вольфрада: можно не нападать'); }

  // ======================= F. Интриги =======================
  for (const [id, n] of [['maurice', 2], ['wilhelm', 3]]) { // Морис, Вильгельм: шпионаж +N🔗; удачный — ещё N🪙 с цели
    const S = mk(), [a, b] = S.players; const A0 = E.spyInfo(S, a, b, 0).A; (D.BAN[id].tier === 'l' ? a.lords : a.greats).push(id); eq(E.spyInfo(S, a, b, 0).A - A0, n + 1, `${D.BAN[id].name}: +${n}🔗 и свой 🔗`);
    myTurn(S, a); big(a, 'int'); b.gold = 10; const ga = a.gold; ans = atk(1); await T.doSpy(S, a, 1, 'steal', 2, {}); ans = null; eq(b.gold, 10 - 2 - n, `${D.BAN[id].name}: удача — 2🪙 кражи и ещё ${n}🪙 с цели`); eq(a.gold - ga, 2 + n, `${D.BAN[id].name}: себе ${2 + n}🪙`);
    b.gold = 1; myTurn(S, a); ans = atk(1); await T.doSpy(S, a, 1, 'draw', 1, {}); ans = null; eq(b.gold, 0, `${D.BAN[id].name}: у цели 1🪙 — берём сколько есть`); }
  { // Изольда (2🪙) и Оттон (1🪙): соперник купил что-то на рынке — у него
    for (const [id, n] of [['isolde', 2], ['otto', 1]]) {
      const S = mk(), [a, b] = S.players; (D.BAN[id].tier === 'l' ? a.lords : a.greats).push(id); myTurn(S, b); b.turn.buys = 5; S.estateRow = ['field']; S.courtRow = ['scribe'];
      let g = a.gold, gb = b.gold; await E.buy(S, b, 'estate', 0); ok(a.gold - g === n && gb - b.gold === D.ESTATES.field.cost + n, `${D.BAN[id].name}: владение — ${n}🪙 с покупателя`);
      g = a.gold; await E.buy(S, b, 'court', 0); eq(a.gold - g, n, `${D.BAN[id].name}: карта двора — ${n}🪙`);
      myTurn(S, a); S.estateRow = ['field']; g = a.gold; await E.buy(S, a, 'estate', 0); eq(a.gold - g, -D.ESTATES.field.cost, `${D.BAN[id].name}: своя покупка — без пошлины`); } }
  { // Гильом (3🪙) и Оттон (3🪙): соперник нанял знамя — у него; странник — не знамя (11.2)
    for (const id of ['guillaume', 'otto']) {
      const S = mk(), [a, b] = S.players; (D.BAN[id].tier === 'l' ? a.lords : a.greats).push(id); myTurn(S, b); b.turn.buys = 9; b.gold = 400; S.vRow = ['fuller']; S.lRow = ['martin']; S.gRow = ['jacob']; S.wRow = ['w_scribe']; b.heir = 'heir_deer';
      for (const x of ['fuller', 'martin', 'jacob', 'heir_deer']) { const g = a.gold; ok((await E.hire(S, b, x)).ok, `нанят ${D.BAN[x].name}`); eq(a.gold - g, 3, `${D.BAN[id].name}: соперник нанял ${D.BAN[x].name} — 3🪙`); }
      const g = a.gold; await E.hire(S, b, 'w_scribe'); eq(a.gold, g, `${D.BAN[id].name}: странник — не в счёт`); } }
  { // Альбин: +1 место для замысла; сработавшая отложенная карта (замысел или подготовка) — ещё +2🪙
    const S = mk(), [a, b] = S.players; const s0 = E.plotSlots(S, a); a.lords = ['albin']; eq(E.plotSlots(S, a), s0 + 1, 'Альбин: +1 место');
    a.plots = [{ id: 'spicer', kind: 'on', on: D.COURT.spicer.pon, uid: S.uid++ }]; let g = a.gold; await rollEv(S, b, [2, 4]); eq(a.gold - g, 6 + 2, 'Альбин: замысел (Торговец пряностями 6🪙) — ещё +2🪙');
    a.plots = [{ id: 'collector', kind: 'timed', uid: S.uid++ }]; eq(await startGain(S, a), 5 + 2 - up('albin'), 'Альбин: подготовка (Сборщик 5🪙) — тоже +2🪙'); }
  { // Ренар: соперник купил владение — карта; карта двора или своя покупка — нет
    const S = mk(), [a, b] = S.players; a.lords = ['renard']; myTurn(S, b); b.turn.buys = 5; S.estateRow = ['field']; S.courtRow = ['scribe'];
    await E.buy(S, b, 'estate', 0); eq(a.hand.length, 1, 'Ренар: соперник купил владение — карта'); await E.buy(S, b, 'court', 0); eq(a.hand.length, 1, 'Ренар: карта двора — нет');
    myTurn(S, a); S.estateRow = ['field']; await E.buy(S, a, 'estate', 0); eq(a.hand.length, 1, 'Ренар: своя покупка — нет'); }
  { // Амбруаз: +1 место; замыслы и подготовки срабатывают дважды
    const S = mk(), [a, b] = S.players; const s0 = E.plotSlots(S, a); a.greats = ['ambroise']; eq(E.plotSlots(S, a), s0 + 1, 'Амбруаз: +1 место');
    a.plots = [{ id: 'spicer', kind: 'on', on: D.COURT.spicer.pon, uid: S.uid++ }]; let g = a.gold; await rollEv(S, b, [2, 4]); eq(a.gold - g, 12, 'Амбруаз: замысел дважды — 2×6🪙');
    a.plots = [{ id: 'collector', kind: 'timed', uid: S.uid++ }]; eq(await startGain(S, a), 10 - up('ambroise'), 'Амбруаз: подготовка дважды — 2×5🪙'); a.lords = ['albin']; a.plots = [{ id: 'collector', kind: 'timed', uid: S.uid++ }];
    eq(await startGain(S, a), 10 + 2 - up('ambroise') - up('albin'), 'Амбруаз и Альбин: дважды карта, +2🪙 Альбина — один раз'); }

  // ======================= G. Вера (без модуля «Вера») =======================
  { // Ирмина: +1🪙 за каждую вашу 🕯 (и свою)
    const S = mk(), [a] = S.players; a.lords = ['irmina']; eq(dawnOf(S, a, 'irmina'), E.prod(S, a).faith, 'Ирмина: по 1🪙 за 🕯'); a.lords.push('bruno'); eq(dawnOf(S, a, 'irmina'), 2, 'Ирмина: с Бруно 🕯 две — +2'); }
  { // Бруно: +1🪙 за каждого лорда и великого лорда (с собой и Наследником)
    const S = mk(), [a] = S.players; a.lords = ['bruno', 'martin', 'heir_deer']; a.greats = ['jacob']; a.vassals = ['fuller']; eq(dawnOf(S, a, 'bruno'), 4, 'Бруно: 3 лорда и великий лорд — +4, вассал не в счёт'); }
  { // Анно: нападения на вас слабее на 2⚔️ (и обстрел); удачная осада против вас — вам +3🪙 из банка
    const S = mk(), [a, b] = S.players; est(S, b, 'field'); const D0 = E.siegeOdds(S, a, b, 0).D, R0d = E.razeOdds(S, a, b, 0, 'nowalls').D; b.lords = ['anno'];
    eq(E.siegeOdds(S, a, b, 0).D - D0, 2, 'Анно: осада слабее на 2'); eq(E.razeOdds(S, a, b, 0, 'nowalls').D - R0d, 2, 'Анно: и Таран мимо стен — тоже');
    myTurn(S, a); big(a); b.gold = 10; ans = atk(1); await fx(S, a, [['siege', 2]]); ans = null; eq(b.gold, 10 - R0.siegeGold + 3, 'Анно: проиграли осаду — −2🪙, но +3🪙 из банка');
    myTurn(S, a); a.temp.war = 0; b.temp.war = 60; const gb = b.gold; ans = atk(1); await fx(S, a, [['siege', 2]]); ans = null; eq(b.gold, gb, 'Анно: отбились — без 3🪙'); }
  { // Освин: вы купили 🟦 Землю — +4🪙
    const S = mk(), [a, b] = S.players; a.lords = ['oswin']; myTurn(S, a); a.turn.buys = 5; S.estateRow = ['field', 'bakery', 'barracks'];
    let g = a.gold; await E.buy(S, a, 'estate', 0); eq(a.gold - g, 4 - D.ESTATES.field.cost, 'Освин: Пашня — +4🪙'); g = a.gold; await E.buy(S, a, 'estate', 0); eq(a.gold - g, -D.ESTATES.bakery.cost, 'Освин: Ремесло — нет');
    myTurn(S, b); S.estateRow = ['field']; g = a.gold; await E.buy(S, b, 'estate', 0); eq(a.gold, g, 'Освин: Земля соперника — нет'); }
  { // Аврелий: раз в ход карта из сброса — даже сыгранная
    const S = mk(), [a] = S.players; a.greats = ['aurelius']; myTurn(S, a); a.hand = ['tax']; await E.play(S, a, 0); ok(await E.fetchCard(S, a, 'tax'), 'Аврелий: сыгранную — можно'); a.discard = ['scribe']; ok(!(await E.fetchCard(S, a, 'scribe')), 'Аврелий: раз в ход'); }
  { // Оберон: Земли +2🪙 — и в чужой ход
    const S = mk(), [a, b] = S.players; a.greats = ['oberon']; est(S, a, 'field', 'bakery'); let g = a.gold; await RR(S, b, 1); eq(a.gold - g, 1 + 2, 'Оберон: Пашня в чужой ход 1 + 2'); g = a.gold; await RR(S, a, 2); eq(a.gold - g, 1, 'Оберон: Ремесло — без прибавки'); }
  { // Евфросиния: Отставка дважды за ход, каждая — ещё +2🪙
    const S = mk(), [a] = S.players; a.greats = ['euphrosyne']; myTurn(S, a); a.hand = ['tax', 'tax', 'tax']; const g = a.gold;
    ok(await E.retire(S, a, 0) && await E.retire(S, a, 0), 'Евфросиния: две Отставки'); eq(a.gold - g, 4, 'Евфросиния: +2🪙 за каждую'); ok(!(await E.retire(S, a, 0)), 'Евфросиния: третьей нет');
    const S2 = mk(), [c] = S2.players; myTurn(S2, c); c.hand = ['tax', 'tax']; ok(await E.retire(S2, c, 0) && !(await E.retire(S2, c, 0)), 'без Евфросинии — одна'); }

  // ======================= H. Грехи и беды =======================
  { // Вальдемар: +1🪙 за каждый ваш грех
    const S = mk(), [a] = S.players; a.lords = ['valdemar']; eq(dawnOf(S, a, 'valdemar'), 0, 'Вальдемар: без грехов — 0'); a.discard = [SIN('greed'), SIN('pride')]; eq(dawnOf(S, a, 'valdemar'), 2, 'Вальдемар: 2 греха — +2'); }
  { // Морвена: наказания грехов у всех — дважды (у соперника)
    const S = mk(), [a, b] = S.players; a.lords = ['morvena']; b.discard = [SIN('greed')]; b.gold = 20; eq(await startGain(S, b), -8, 'Морвена у соперника: Алчность при 20🪙 — −8 (вдвое)');
    const S2 = mk(), [, d] = S2.players; d.discard = [SIN('greed')]; d.gold = 20; eq(await startGain(S2, d), -4, 'без Морвены — −4'); }
  { // Карл: в начале вашего хода каждый соперник платит 2🪙 за каждый свой грех
    const S = mk(['tA', 'tB', 'tC']), [a, b, c] = S.players; a.greats = ['karl']; b.discard = [SIN('greed'), SIN('pride')]; b.gold = 10; c.discard = [SIN('lust')]; c.gold = 1;
    const g = await startGain(S, a); ok(b.gold === 6 && c.gold === 0, 'Карл: 2 греха — 4🪙, у бедного — сколько есть'); eq(g, 4 + 1 - up('karl'), 'Карл: себе 5🪙 (− содержание)'); }
  { // Целестин: наказания ваших грехов на вас не действуют
    const S = mk(), [a] = S.players; a.greats = ['celestin']; a.discard = [SIN('greed')]; a.gold = 30; ok(!E.sinned(a, 'greed'), 'Целестин: Алчность не действует'); eq(await startGain(S, a), -up('celestin'), 'Целестин: в начале хода — только содержание'); }
  { // Климент: раз в ход, без действия — грех из руки из игры и снова открыт
    const S = mk(), [a] = S.players; a.lords = ['clement']; myTurn(S, a); const id = SIN('greed'); a.hand = [id, 'tax']; S.sinPool = S.sinPool.filter(x => x !== id); const b0 = E.buysLeft(S, a);
    ok(E.sinPurge(S, a, 0).ok && S.sinPool.includes(id) && !a.hand.includes(id), 'Климент: грех снова открыт'); eq(E.buysLeft(S, a), b0, 'Климент: без действия'); }
  { // Морена: покупка соперника открыла беду — карта и +2🪙; своя — нет
    const S = mk(), [a, b] = S.players; myTurn(S, a); b.lords = ['morena']; S.estateRow = ['field']; S.estateDeck = ['bakery', 'evileye']; const gb = b.gold;
    await E.buy(S, a, 'estate', 0); ok(b.gold === gb + 2 && b.hand.length === 1, 'Морена: +2🪙 и карта');
    const S2 = mk(), [c] = S2.players; myTurn(S2, c); c.lords = ['morena']; S2.estateRow = ['field']; S2.estateDeck = ['bakery', 'evileye']; const gc = c.gold; await E.buy(S2, c, 'estate', 0); ok(c.gold === gc - 1 && !c.hand.length, 'Морена: своя покупка — нет'); }
  for (const [id, n] of [['lucrezia', 2], ['heir_raven', 1]]) { // Лукреция (+2🪙) и Ильга (+1🪙): беда от вашей покупки — сопернику на ваш выбор
    const S = mk(['tA', 'tB', 'tC']), [a, b, c] = S.players; myTurn(S, a); (D.BAN[id].tier === 'l' ? a.lords : a.greats).push(id); a.gold = 20; S.estateRow = ['field']; S.estateDeck = ['bakery', 'banditpost'];
    let seen = null; ans = (q) => (q.type === 'target' && q.kind === 'beda' ? (seen = q, 2) : undefined); await E.buy(S, a, 'estate', 0); ans = null;
    ok(seen && seen.options.length === 2, `${D.BAN[id].name}: соперника выбирают`); ok(c.gold === 16 && b.gold === 22 && a.gold === 20 - 1 + n + 2, `${D.BAN[id].name}: беда у выбранного, вам +${n}🪙`); }

  // ======================= I. провинции =======================
  R0.provCap = PROV_CAP;
  for (const [id, pv, e1, n] of [['hagen', 'N', 'pasture', 2], ['theodor', 'E', 'runestone', 5], ['rowena', 'W', 'apiary', 1], ['sebastian', 'S', 'field', 1]]) {
    const S = mk(), [a, b] = S.players; est(S, a, e1); a.lords = [id]; let g = a.gold; await RR(S, b, n); eq(a.gold - g, D.ESTATES[e1].inc + 2, `${D.BAN[id].name}: одно владение ${pv} — +2🪙`); }
  { // Набег: напечатанное — у бросившего; бонус провинции и надбавка знамени — из банка (решение 11.6: 1А и 5А)
    const S = mk(), [a, b] = S.players; b.lords = ['hagen']; est(S, b, 'barracks'); a.gold = 10; let gb = b.gold;
    await RR(S, a, 4); eq(10 - a.gold, D.ESTATES.barracks.inc, 'Хаген: Лагерь — у бросившего только напечатанные 2🪙'); eq(b.gold - gb, D.ESTATES.barracks.inc + 2, 'Хаген: +2🪙 из банка');
    a.gold = 0; gb = b.gold; await RR(S, a, 4); eq(b.gold - gb, 2, 'Хаген: у бросившего пусто — +2🪙 из банка всё равно');
    a.gold = 10; a.greats = ['edward']; gb = b.gold; await RR(S, a, 4); ok(a.gold === 10 && b.gold - gb === 2, 'Хаген против Эдуарда: Набег 0, бонус знамени не урезан');
    a.greats = []; est(S, b, 'barracks', 'pasture'); a.gold = 10; gb = b.gold; await RR(S, a, 4); ok(10 - a.gold === 2 && b.gold - gb === 2 + 1 + 2, 'Хаген и Пастбище: 2 у бросившего, бонус 1 и 2 — из банка');
    const pv = E.rollPreview(S, a, 4), g0 = S.players.map(q => q.gold); evs = []; await RR(S, a, 4); for (const q of S.players) eq(q.gold - g0[q.i], pv[q.i].gain - pv[q.i].loss, `Хаген: предпросмотр броска = итог (игрок ${q.i})`);
    const inc = evs.filter(x => x.type === 'income').pop(); evs = null; const sum = (x) => (x && x.parts || []).reduce((t, y) => t + y.v, 0);
    const vi = inc && inc.data.ev.find(x => x.from === a.i && x.to === b.i), pr = inc && inc.data.ev.find(x => x.prov && x.to === b.i);
    ok(vi && vi.amt === 2 && sum(vi) === 2, 'Хаген: строка Набега — 2🪙 у бросившего, разбивка сходится');
    ok(pr && pr.amt === 3 && sum(pr) === 3 && pr.parts.some(x => x.l === D.BAN.hagen.name && x.v === 2) && pr.src.includes('провинция'), 'Хаген: строка «· провинция» — 1 + 2🪙 знамени, из банка'); }
  { // «На абордаж» (Набеги сейчас): надбавка знамени — раз за Набег, из банка
    const S = mk(['tA', 'tB', 'tC']), [a, b, c] = S.players; a.lords = ['hagen']; est(S, a, 'barracks'); b.gold = 10; c.gold = 10; const ga = a.gold;
    await fx(S, a, [['raidNow']]); ok(b.gold === 8 && c.gold === 8, 'Пиратский рейд с Хагеном: с каждого — напечатанные 2🪙'); eq(a.gold - ga, 4 + 2, 'Пиратский рейд с Хагеном: +2🪙 из банка один раз'); }
  { // Набеги Змея до переброса: бонус провинции даёт только итоговый бросок — надбавка знамени тоже
    let done = false;
    for (let sd = 1; sd < 400 && !done; sd++) {
      const S = mk(['tA', 'serpent']), [a, b] = S.players; S.seed = sd; b.lords = ['hagen']; est(S, b, 'barracks'); a.gold = 20; S.cur = 0; a.turn = fresh(); a.turn.rerolls = 1;
      let first = null; evs = []; ans = (q) => (q.type === 'adjust' ? (first == null ? (first = q.total, first === 4 ? { a: 'reroll' } : null) : null) : undefined); await E.roll(S, a, 1); ans = null;
      const st = evs.filter(x => x.type === 'income' && x.data.sticky); evs = null;
      if (first !== 4) continue; done = true;
      ok(st.length === 1 && st[0].data.ev.length === 1, 'Змей: Набег сработал до переброса');
      eq(st.length && st[0].data.ev[0].amt, D.ESTATES.barracks.inc + D.HOUSES.serpent.mods.redBonus, 'Змей с Хагеном: до переброса — напечатанное и +1 Змея, без надбавки знамени');
    }
    ok(done, 'нашёлся бросок 4 для проверки «до переброса»');
    const S = mk(['tA', 'serpent']), [a, b] = S.players; b.lords = ['hagen']; est(S, b, 'barracks'); a.gold = 20;
    eq(E.Bot.stickyLoss(S, a, 4), D.ESTATES.barracks.inc + D.HOUSES.serpent.mods.redBonus, 'Змей с Хагеном: подсказка переброса (stickyLoss) — тоже без надбавки знамени'); }

  // ======================= J. Наследники =======================
  { // Элинор: раз в ход владение без действия
    const S = mk(), [a] = S.players; a.lords = ['heir_deer']; myTurn(S, a); S.estateRow = ['field', 'bakery', 'barracks'];
    ok((await E.buy(S, a, 'estate', 0)).ok && E.buysLeft(S, a) === 1, 'Элинор: владение без действия'); ok((await E.buy(S, a, 'estate', 0)).ok && E.buysLeft(S, a) === 0, 'Элинор: второе — за действие'); ok(!(await E.buy(S, a, 'estate', 0)).ok, 'Элинор: раз в ход');
    const S2 = mk(), [c] = S2.players; c.lords = ['heir_deer', 'robert']; myTurn(S2, c); c.turn.buysUsed = 1; S2.estateRow = ['barracks', 'field'];
    ok((await E.buy(S2, c, 'estate', 0)).ok && (await E.buy(S2, c, 'estate', 0)).ok, 'Элинор и Робер: Набег — Робером, Земля — Элинор'); }
  { // Аделард: содержание лордов и великих лордов — по 1🪙 (с ним самим); вассалы и странники — как были
    const S = mk(), [a] = S.players; a.vassals = ['fuller']; a.lords = ['martin']; a.greats = ['jacob']; a.wand = ['w_scribe']; const u0 = E.upkeepOf(a);
    a.lords.push('heir_owl'); eq(E.upkeepOf(a), u0 - (up('martin') - 1) - (up('jacob') - 1) + 1, 'Аделард: лорд 1, великий лорд 1, сам 1, вассал и странник — как были'); }
  { // Ульрик: удачная осада — ещё +2🪙 с соперника
    const S = mk(), [a, b] = S.players; a.lords = ['heir_wolf']; est(S, b, 'field'); myTurn(S, a); big(a); b.gold = 10; ans = atk(1); await fx(S, a, [['siege', 2]]); ans = null; eq(b.gold, 10 - R0.siegeGold - 2, 'Ульрик: 2🪙 + 2🪙 с соперника'); }
  { // Дуглас: в начале хода +2🪙 за каждый ваш 🟥 Набег (руины не в счёт)
    const S = mk(), [a] = S.players; a.lords = ['heir_serpent']; const es = est(S, a, 'barracks', 'outpost', 'caravan', 'field'); eq(dawnOf(S, a, 'heir_serpent'), 6, 'Дуглас: 3 Набега — +6'); es[0].ruined = true; eq(dawnOf(S, a, 'heir_serpent'), 4, 'Дуглас: Набег в руинах не в счёт'); }
  { // Уна: +1🪙 за каждые 2 Земли
    const S = mk(), [a] = S.players; a.lords = ['heir_bear']; est(S, a, 'field', 'field', 'field', 'bakery'); eq(dawnOf(S, a, 'heir_bear'), 1, 'Уна: 3 Земли — +1'); est(S, a, 'field', 'field', 'field', 'pasture'); eq(dawnOf(S, a, 'heir_bear'), 2, 'Уна: 4 Земли — +2'); }
  { // Леонора: свита у всех карт двора — даже у первой за ход
    const S = mk(), [a] = S.players; myTurn(S, a); a.hand = ['seneschal']; let g = a.gold; await E.play(S, a, 0); const plain = a.gold - g;
    const S2 = mk(), [c] = S2.players; c.lords = ['heir_lion']; myTurn(S2, c); c.hand = ['seneschal']; g = c.gold; await E.play(S2, c, 0); eq(c.gold - g, plain + 2, 'Леонора: первый Купец за ход — со свитой (+2🪙)'); }
  { // Вивьен (11.17): первый удачный шпионаж — следующие сильнее на 1🔗, до конца партии (было до +3)
    const S = mk(), [a, b] = S.players; a.lords = ['heir_rose']; const A0 = E.spyInfo(S, a, b, 0).A; big(a, 'int');
    for (let k = 1; k <= 4; k++) { myTurn(S, a); big(a, 'int'); ans = atk(1); await T.doSpy(S, a, 1, 'draw', 1, {}); ans = null; a.temp.int = 0; eq(E.spyInfo(S, a, b, 0).A - A0, Math.min(k, D.BAN.heir_rose.mods.spyGrow), `Вивьен: после ${k} удач — +${Math.min(k, D.BAN.heir_rose.mods.spyGrow)}🔗`); } }
  { // Элиан: пока нет греха — +2🪙
    const S = mk(), [a] = S.players; a.lords = ['heir_sun']; eq(dawnOf(S, a, 'heir_sun'), 2, 'Элиан: без греха — +2'); a.discard = [SIN('sloth')]; eq(dawnOf(S, a, 'heir_sun'), 0, 'Элиан: с грехом — 0'); }
  { // Гуннар: +2🪙 за каждые 2 Ремесла
    const S = mk(), [a] = S.players; a.lords = ['heir_bull']; est(S, a, 'bakery', 'bakery', 'bakery'); eq(dawnOf(S, a, 'heir_bull'), 2, 'Гуннар: 3 Ремесла — +2'); est(S, a, 'bakery', 'bakery', 'bakery', 'bakery'); eq(dawnOf(S, a, 'heir_bull'), 4, 'Гуннар: 4 Ремесла — +4'); }

  // ======================= K. отвлечённое знамя молчит =======================
  { const S = mk(), [a, b] = S.players; a.lords = ['sibylla']; a.distracted = { id: 'sibylla', left: 1 }; await rollEv(S, b, [4, 4]); eq(a.hand.length, 0, 'отвлечённая Сибилла не срабатывает');
    a.lords = ['heir_serpent']; a.distracted = { id: 'heir_serpent', left: 1 }; est(S, a, 'barracks'); eq(E.dawnGold(S, a, E.mods(S, a)).g, 0, 'отвлечённый Дуглас золота не даёт'); }

  console.log(`\nИТОГ: ${passes} проверок прошли, ${fails} не прошли`);
  if (fails) process.exitCode = 1;
})().catch(e => { console.log('CRASH', e && e.stack || e); console.log(`\nИТОГ: ${passes} проверок прошли, ${fails + 1} не прошли`); process.exitCode = 1; });
