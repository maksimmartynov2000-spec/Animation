// Аудит a4 (11.16): Дома, аномалии и открытия, правила модулей и общие правила — «написано = делает движок».
// Раздел A — исправления аудита: у каждого — проверка и текста, и движка. Раздел B — сверка без расхождений.
// Запуск: node tests/audit/a4.js — в конце «ИТОГ: N проверок прошли, M не прошли», код выхода 1 при провалах.
const path = require('path'), fs = require('fs');
const G = path.join(__dirname, '..', '..', 'src') + '/';
const E = require(G + 'engine.js'), D = E.D, T = E._t, R = D.RULES;
const M = require(G + 'modrules.js'), Aid = require(G + 'aid.js'), CardFX = require(G + 'cardfx.js');
const SRC = (f) => fs.readFileSync(G + f, 'utf8');
let ans = null;
const hooks = (extra = {}) => E.setHooks(Object.assign({ ask: async (S, p, q) => (ans ? ans(q, p, S) : E.Bot.decide(S, p, q)) }, extra));
hooks();
let fails = 0, passes = 0; const part = {}; let cur = '';
const section = (k) => { cur = k; part[k] = part[k] || [0, 0]; };
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL', m); } if (cur) part[cur][c ? 0 : 1]++; };
const eq = (a, b, m) => ok(a === b, `${m}: ждали ${b}, вышло ${a}`);
const has = (s, sub, m) => ok(String(s).includes(sub), `${m}: нет «${sub}»`);
const hasNot = (s, sub, m) => ok(!String(s).includes(sub), `${m}: лишнее «${sub}»`);
const txt = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/ ([.,:;)])/g, '$1');
const num = (s, re) => { const m = String(s).match(re); return m ? +m[1] : NaN; };
const hid = (k) => !!(D.MODULES[k] || {}).hidden;
const live = (x) => !x.needs || String(x.needs).split('|').some(k => !hid(k));
const HS = Object.keys(D.HOUSES); // 10 Домов игры (до тестовых)
const VIS = D.MODULE_KEYS.filter(k => !hid(k) && !(R.off11 || []).includes(k)); // модули, которые можно включить в игре
const FULL = D.MODULE_KEYS.filter(k => k !== 'anom' && k !== 'disc');
// нейтральные Дома без свойств — чтобы проверять ровно одну вещь (как в tests/fxtest.js)
D.HOUSES.tA = { name: 'Тест А', short: 'ТестА', gen: 'ТестА', dat: 'ТестА', sigil: '🦌', dir: null, mods: {}, gold: 0, deck: ['tax'], estates: [], heir: null };
D.HOUSES.tB = Object.assign({}, D.HOUSES.tA, { name: 'Тест Б', short: 'ТестБ', gen: 'ТестБ', dat: 'ТестБ', sigil: '🦉' });
const fresh = () => ({ rolled: false, played: [], roles: {}, buysUsed: 0, buys: 0, discount: 0, regDiscount: 0, fairCourt: 0, built: false, rerolls: 0, extraTurn: false, retired: false, fetched: false, curse: {} });
function mk(houses = ['tA', 'tB'], mods = FULL, anom) {
  const S = E.newGame({ seed: 11, modules: mods, players: houses.map(h => ({ house: h })), first: 0, anom });
  S.cur = 0;
  for (const p of S.players) {
    p.gold = 20; p.hand = []; p.deck = Array(12).fill('tax'); p.discard = []; p.estates = []; p.seats = []; p.plots = []; p.faiths = []; p.disc = []; p.wand = [];
    p.vassals = []; p.lords = []; p.greats = []; p.heir = null; p.temp = { trade: 0, sci: 0, war: 0, int: 0, faith: 0 }; p.turn = fresh(); p.inPlay = [];
  }
  return S;
}
const est = (S, p, ...ids) => { p.estates = ids.map(id => ({ uid: S.uid++, id })); };
const fx = (S, p, list, ctx = {}) => T.applyFx(S, p, list, ctx);
const gains = async (S, roller, r) => { const g0 = S.players.map(q => q.gold); await T.resolveRoll(S, roller, r); return S.players.map(q => q.gold - g0[q.i]); };
const dawn = async (S, p) => { const g = p.gold; await E.startOfTurn(S, p); return p.gold - g; };
const page = (k, on = () => true) => txt(M.page(D, k, on).html);
// сид, при котором два следующих кубика — дубль (кубики берутся из S.seed, как в движке)
const dblSeed = (from = 1) => { for (let s = from; ; s++) { const Q = { seed: s }; const x = 1 + Math.floor(E.rnd(Q) * 6), y = 1 + Math.floor(E.rnd(Q) * 6); if (x === y) return s; } };
const noDblSeed = (from = 1) => { for (let s = from; ; s++) { const Q = { seed: s }; const x = 1 + Math.floor(E.rnd(Q) * 6), y = 1 + Math.floor(E.rnd(Q) * 6); if (x !== y) return s; } }; // 11.18
// что разложено в партии (колоды, ряды, очередь бед и ушедшие беды) — для счёта проклятий, козней и чёрных знамён
const kinds = (xs) => new Set(xs).size; // 11.26: беды — по 3 копии, в описаниях считаем виды
const dealt = (mods, seed = 3, badCopies) => {
  const S = E.newGame({ seed, modules: mods, players: [{ house: 'deer' }, { house: 'owl' }], first: 0, badCopies });
  const pool = [...S.estateDeck, ...S.estateRow, ...S.courtDeck, ...S.courtRow, ...(S.bedaQ || []).map(b => b.id), ...(S.bedaGone || []), ...(S.destroyed || [])];
  const bans = [S.vDeck, S.vRow, S.lDeck, S.lRow, S.gDeck, S.gRow].flatMap(x => x || []);
  const curses = pool.filter(id => D.ESTATES[id] && D.ESTATES[id].t === 'bad');
  return { S, curses: curses.length, curseKinds: kinds(curses), curseIds: curses, schemes: pool.filter(id => D.COURT[id] && D.COURT[id].scheme).length, schemeKinds: kinds(pool.filter(id => D.COURT[id] && D.COURT[id].scheme)), black: bans.filter(id => D.BAN[id].black), pool };
};

(async () => {
  // =====================================================================================
  // A. ИСПРАВЛЕНИЯ АУДИТА
  // =====================================================================================

  section('A — исправления аудита');
  // A1. Тайная канцелярия Дома Розы и открытие «Тайная полиция»: шпионаж без карты — с +1🔗 (движок: doSpy(…, 1, 'steal', 2))
  for (const [label, house, disc, text] of [['Дом Розы', 'rose', null, D.HOUSES.rose.ability], ['Тайная полиция', 'tA', 'police', D.DISC.police.text]]) {
    has(text, '(+1🔗)', `${label}: в тексте — сила шпиона`);
    const S = mk([house, 'tB']), [a, b] = S.players; if (disc) a.disc = [disc];
    a.temp.int = 60; b.gold = 20; let q0 = null;
    ans = (q) => (q.type === 'target' && q.kind === 'spy' ? ((q0 = q), b.i) : q.type === 'buyoff' ? false : null);
    await E.startOfTurn(S, a); ans = null;
    ok(!!q0, `${label}: в начале хода — шпионаж без карты`);
    eq(q0 && q0.bonus, num(text, /\(\+(\d+)🔗\)/), `${label}: +🔗 на карте = бонус движка`);
    eq(q0 && q0.options.find(o => o.i === b.i).A, E.sym(S, a, 'int') + 1 + (E.mods(S, a).spy || 0), `${label}: сила шпиона — 🔗 игрока +1 (и «шпионаж +N» Дома, 11.33)`);
    eq(20 - b.gold, num(text, /украдите (\d+)🪙/), `${label}: удача — украдите 2🪙`);
  }
  eq(CardFX.mods({ freeSpy: 1 })[0].v, '+1', 'значок freeSpy на карте — «+1» 🔗');

  // A2. «Астрономия»: дубль — ещё один ход, и в лишнем ходе тоже (11.18). «Колесо фортуны» с 11.19 — без дубля, см. A2б
  for (const [label, set, text] of [['Астрономия', (S, a) => { a.disc = ['astro']; }, D.DISC.astro.text]]) {
    ok(!/подряд/.test(text) && /ещё один ход/.test(text), `${label}: в тексте — ещё один ход, без «не два подряд»`);
    const S = mk(), [a] = S.players; set(S, a);
    await E.startOfTurn(S, a); S.seed = dblSeed(1); await E.roll(S, a, 2);
    ok(S.lastRoll.dbl && a.turn.extraTurn, `${label}: дубль — ещё один ход`);
    E.endTurn(S, a); eq(S.cur, 0, `${label}: ход снова у бросившего`);
    await E.startOfTurn(S, a); S.seed = dblSeed(S.seed + 1); await E.roll(S, a, 2);
    ok(S.lastRoll.dbl && a.turn.extraTurn, `${label}: дубль в добавочном ходе — снова ещё один ход`);
    E.endTurn(S, a); eq(S.cur, 0, `${label}: и третий ход подряд — у бросившего`);
    await E.startOfTurn(S, a); S.seed = noDblSeed(S.seed + 1); await E.roll(S, a, 2);
    ok(!S.lastRoll.dbl && !a.turn.extraTurn, `${label}: без дубля — лишнего хода нет`);
    E.endTurn(S, a); eq(S.cur, 1, `${label}: после хода без дубля — ход соперника`);
  }
  ok(!/подряд/.test(CardFX.mods({ extraTurn: 1 })[0].c), 'значок extraTurn — без «не два подряд»');
  // A2б. «Колесо фортуны» (11.19): в конце каждого хода шанс 1 из 6 на ещё один ход — кубики ни при чём; с дублем не складывается
  { const W = D.ANOM.fortune, wheelLog = (S, L) => S.log.slice(L).some(x => /колесо фортуны — ещё один ход/.test(x.t));
    eq(num(W.text, /бросьте кубик: выпало (\d+)/), W.rule.wheel, 'Колесо фортуны: «бросьте кубик: выпало 6» на карте = шанс 1 из 6 в движке');
    eq(W.rule.wheel, 6, 'Колесо фортуны: шанс 1 из 6');
    ok(/\(дубль\) — не бросайте/.test(W.text) && !W.mods, 'Колесо фортуны: «ходите ещё раз (дубль) — не бросайте», без свойства «дубль — ход»');
    let n = 0, hit = 0, bad = 0, n2 = 0, hit2 = 0;
    for (let s = 1; s <= 1500; s++) {
      const S = mk(), [a] = S.players; S.anom = 'fortune';
      await E.startOfTurn(S, a); S.seed = noDblSeed(s * 13); await E.roll(S, a, 2);
      let L = S.log.length; E.endTurn(S, a); n++;
      const w = wheelLog(S, L); if (w) hit++;
      if (w !== (S.cur === 0)) bad++; // выпало колесо — ход снова у бросившего; нет — у соперника
      if (w) { // в самом лишнем ходе колесо крутится снова
        await E.startOfTurn(S, a); S.seed = noDblSeed(S.seed + 1); await E.roll(S, a, 2);
        L = S.log.length; E.endTurn(S, a); n2++; if (wheelLog(S, L)) hit2++;
      }
    }
    eq(bad, 0, 'Колесо фортуны: лишний ход — ровно когда выпало колесо');
    ok(Math.abs(hit / n - 1 / 6) < 0.03, `Колесо фортуны: в ${(100 * hit / n).toFixed(1)}% ходов — около 1 из 6 (${hit} из ${n})`);
    ok(n2 > 100 && hit2 > 0 && hit2 / n2 < 0.3, `Колесо фортуны: в лишнем ходе колесо крутится снова (${hit2} из ${n2})`);
    // с дублем не складывается: дубль (Астрономия) уже дал ход — колесо не крутится, лишний ход один, случайность не тратится
    let same = 0, m = 0;
    for (let s = 1; s <= 40; s++) {
      const seeds = [];
      for (const fortune of [true, false]) {
        const S = mk(), [a] = S.players; a.disc = ['astro']; if (fortune) S.anom = 'fortune';
        await E.startOfTurn(S, a); S.seed = dblSeed(s * 17); await E.roll(S, a, 2);
        const L = S.log.length; E.endTurn(S, a);
        if (fortune) { m++; ok(a.turn.extraTurn && !wheelLog(S, L) && S.log.slice(L).some(x => /выбросили дубль — ещё один ход/.test(x.t)) && S.cur === 0, `Колесо фортуны + дубль (сид ${s}): один лишний ход — за дубль`); }
        seeds.push(S.seed);
      }
      if (seeds[0] === seeds[1]) same++;
    }
    eq(same, m, 'Колесо фортуны: при лишнем ходе за дубль колесо не крутится (случайность не тронута)');
    { const S = mk(), [a] = S.players; S.anom = 'fortune'; S.winner = 0; S.seed = 5; const s0 = S.seed; E.endTurn(S, a); ok(!a.turn.wheel, 'Колесо фортуны: после победы не крутится'); }
  }

  // A3. Описания модулей (выбор модулей, «Правила»): числа — как разложено в партии
  { const m = D.MODULES.bad.desc.match(/^(\d+) проклятий в колоде владений \(с «Осадами» — (\d+)\) и (\d+) козни/);
    ok(!!m, 'Беды: описание с числами проклятий и козней');
    const b1 = dealt(['bad']), b2 = dealt(['bad', 'sieges']);
    if (m) { eq(b1.curseKinds, +m[1], 'Беды: проклятий в партии'); eq(b2.curseKinds, +m[2], 'Беды с «Осадами»: проклятий'); eq(b1.schemeKinds, +m[3], 'Беды: козней'); eq(b1.curses, 3 * b1.curseKinds, 'Беды: каждого проклятия — 3 копии'); has(D.MODULES.bad.desc, 'каждой беды по 3 копии', 'Беды: описание — по 3 копии'); }
    eq(new Set(b2.curseIds).size * 3, b2.curses, 'каждое проклятие — в трёх экземплярах (11.26)');
    ok(!b1.curseIds.includes('cursedrelic') && !b2.curseIds.includes('cursedrelic'), '«Проклятая реликвия» (Беды и Вера) без «Веры» не выходит');
    const nA = num(D.MODULES.anom.desc, /Всего (\d+)/), liveA = Object.keys(D.ANOM).filter(id => live(D.ANOM[id]));
    eq(liveA.length, nA, 'Аномалии: «Всего N» — без спрятанной «Веры»');
    const seen = new Set(); for (let sd = 1; sd <= 800 && seen.size < liveA.length; sd++) seen.add(E.newGame({ seed: sd, modules: VIS, players: [{ house: 'deer' }, { house: 'owl' }], first: 0 }).anom);
    eq(seen.size, nA, 'Аномалии: в партию выпадает каждая из N'); ok([...seen].every(id => live(D.ANOM[id])), 'Аномалии: спрятанные в партию не выпадают');
    has(D.MODULES.great.desc, `ещё ${R.needG}.`, 'Великие лорды: «для победы — ещё N»');
    eq(E.needOf(E.newGame({ seed: 2, modules: ['lords', 'great'], players: [{ house: 'deer' }, { house: 'owl' }], first: 0 }), 'g'), R.needG, 'Великие лорды: цель движка');
  }

  // A4. «Шпионаж» (страница модуля): пример с Вымогателем, без «того же броска у бед», откуп, переманивание — половина цены в банк
  { const P = page('spy');
    hasNot(P, 'Тот же бросок', 'Шпионаж: беды не бросают «🔗 против стражи» (11.3)');
    hasNot(P, 'С «Бедами»: общий бросок', 'Шпионаж: «с Бедами — общий бросок» убрано');
    const sb = D.COURT.blackmailer.fx.find(o => o[0] === 'spy')[1];
    const m = P.match(/У вас 🔗(\d+)\. «([^»]+)» \(\+(\d+)\): сила \d+ \+ \d+ = (\d+)\. У соперника 🔗0 и 🧱(\d+): стража (\d+)\. Разница (\d+) — он может откупиться за (\d+)🪙/);
    ok(!!m, 'Шпионаж: пример «Вымогатель и откуп» читается');
    if (m) {
      eq(m[2], D.COURT.blackmailer.name, 'пример: карта — Вымогатель'); eq(+m[3], sb, 'пример: сила Вымогателя — как на карте');
      const S = mk(), [a, b] = S.players; a.temp.int = +m[1];
      const info = E.spyInfo(S, a, b, sb); eq(info.A, +m[4], 'пример: сила шпиона'); eq(E.guardOf(S, b), +m[5], 'пример: 🧱 замка против шпиона'); eq(info.G, +m[6], 'пример: стража');
      eq(info.A - info.G, +m[7], 'пример: разница');
      let bq = null; ans = (q) => (q.type === 'target' ? b.i : q.type === 'buyoff' ? ((bq = q), true) : null);
      const ga = a.gold, gb = b.gold; await fx(S, a, D.COURT.blackmailer.fx); ans = null;
      eq(bq && bq.cost, +m[8], 'пример: цена откупа — как в движке'); eq(gb - b.gold, +m[8], 'откуп: жертва платит'); eq(a.gold - ga, +m[8], 'откуп: шпиону');
    }
    has(P, `открытие «${D.DISC.police.name}» (модуль «Открытия»)`, 'Шпионаж: без карты — и «Тайная полиция»');
    if (R.poachHalf) has(P, 'половину его напечатанной цены (с округлением вверх) вы платите в банк; соперник денег не получает', 'Шпионаж: переманивание — половина цены в банк');
    const S = mk(), [a, b] = S.players; a.temp.int = 60; b.vassals = ['fuller']; const ga = a.gold, gb = b.gold;
    ans = (q) => (q.type === 'target' ? b.i : q.type === 'buyoff' ? false : q.type === 'poach' ? 'fuller' : null);
    await fx(S, a, D.COURT.recruiter.fx); ans = null;
    ok(a.vassals.includes('fuller') && !b.vassals.includes('fuller'), 'Вербовщик: вассал переманен');
    eq(ga - a.gold, R.poachHalf ? Math.ceil(D.BAN.fuller.cost / 2) : D.BAN.fuller.cost, 'переманивание: цена'); eq(b.gold, R.poachHalf ? gb : gb + D.BAN.fuller.cost, 'переманивание: соперник денег не получает');
  }

  // A5. «Беды» (страница модуля): числа из данных, «Пепелище» — с «Осадами», «Проклятой реликвии» нет, Климент — с «Грехами»
  { const P = page('bad'), m = P.match(/Беды — (\d+) \S+ \(с «Осадами» — (\d+)\) и (\d+) козни\..*И (\d+) «чёрных»/);
    ok(!!m, 'Беды: суть модуля с числами');
    const long = dealt(['bad', 'lords', 'great']), withSins = dealt(['bad', 'lords', 'great', 'sins']);
    if (m) { eq(+m[1], dealt(['bad']).curseKinds, 'Беды (страница): проклятий'); eq(+m[2], dealt(['bad', 'sieges']).curseKinds, 'Беды (страница): с «Осадами»'); eq(+m[3], dealt(['bad']).schemeKinds, 'Беды (страница): козней'); eq(+m[4], long.black.length, 'Беды (страница): чёрных знамён (длинная партия)'); }
    eq(withSins.black.length, long.black.length + 1, 'с «Грехами» — ещё одно чёрное знамя'); ok(withSins.black.includes('clement') && !long.black.includes('clement'), 'Климент — только с «Грехами»');
    has(P, 'Климент (с «Грехами»)', 'Беды: Климент помечен «с Грехами»'); has(P, 'С «Грехами»: ещё одно чёрное знамя — Отец Климент', 'Беды: с другими модулями — Климент');
    if (hid('faith')) hasNot(P, D.ESTATES.cursedrelic.name, 'Беды: «Проклятая реликвия» (с «Верой») не в комплекте');
    has(P, `«${D.ESTATES.ashes.name}» (с «Осадами»)`, 'Беды: «Пепелище» — с «Осадами»');
    has(page('sieges'), `«${D.ESTATES.ashes.name}» (с «Бедами»)`, 'Осады: «Пепелище» — с «Бедами»');
    ok(!dealt(['bad']).curseIds.includes('ashes') && dealt(['bad', 'sieges']).curseIds.includes('ashes'), '«Пепелище» в колоде — только с «Осадами»');
    // пример «Беда за покупкой»: Неурожай — самая дорогая 🟦 Земля в руинах, карта уходит из игры
    const S = mk(), [a] = S.players; const lands = Object.keys(D.ESTATES).filter(id => D.ESTATES[id].t === 'land' && !D.ESTATES[id].house && !D.ESTATES[id].bad).sort((x, y) => D.ESTATES[x].cost - D.ESTATES[y].cost);
    const lo = lands[0], hi = lands[lands.length - 1]; est(S, a, lo, hi); S._bedaDice = [1, 6]; /* кого бьёт — кубик: у вас меньше */ S.bedaQ = [{ id: 'blight', kind: 'estate', by: a.i }]; await T.resolveBedas(S);
    ok(a.estates.find(e => e.id === hi).ruined && !a.estates.find(e => e.id === lo).ruined, 'Неурожай: в руинах самая дорогая Земля');
    ok((S.bedaGone || []).includes('blight') && !a.estates.some(e => e.id === 'blight'), 'Неурожай: уходит из игры, у игрока не остаётся');
  }

  // A5б (11.24; 11.26). «Беды» — ровно 3 копии (R.badCopies): каждого проклятия и каждой козни по 3, остальные карты — как в данных;
  // выбора 1/2/3 больше нет (opts.badCopies не действует); сохранения 11.24–11.25 читают своё S.badN, старые без поля — по 1
  { const isBad = (id) => !!((D.ESTATES[id] && D.ESTATES[id].t === 'bad') || (D.COURT[id] && D.COURT[id].scheme));
    const cnt = (xs) => xs.reduce((m, id) => { m[id] = (m[id] || 0) + 1; return m; }, {});
    const mods = ['bad', 'sieges', 'lords'], x = dealt(mods), cn = cnt(x.pool);
    eq(R.badCopies, 3, 'Беды: в правилах — 3 копии'); eq(E.BAD_COPIES, 3, 'Беды: E.BAD_COPIES = 3'); eq(x.S.badN, 3, 'Беды: партия — по 3');
    const bads = Object.keys(cn).filter(isBad);
    ok(bads.length >= 8 && bads.every(id => cn[id] === 3 * ((D.ESTATES[id] || D.COURT[id]).copies || 1)), `Беды: каждой беды — по 3 (${bads.length} видов)`);
    ok(Object.keys(cn).filter(id => !isBad(id) && D.ESTATES[id] && !D.ESTATES[id].t !== 'hold').every(id => cn[id] === (D.ESTATES[id].copies || 3)), 'Беды: владения — по своим копиям, как были');
    for (const n of [1, 2]) eq(dealt(mods, 3, n).S.badN, 3, `Беды: старый параметр «по ${n}» не действует — по 3`);
    ok(E.badCopies({}) === 1 && E.badCopies({ badN: 2 }) === 2 && E.badCopies({ badN: 7 }) === 1, 'Беды: сохранения — без поля по 1, 11.24–11.25 — как было записано');
    has(page('bad'), 'каждой беды по 3 копии', 'Беды (страница): по 3 копии'); hasNot(page('bad'), 'по одной, по две', 'Беды (страница): без выбора 1/2/3');
    hasNot(SRC('ui.js'), 'data-act="badn"', 'Новая партия: выбора числа копий беды нет');
  }

  // A6. «Аномалии» (страница): пример — «Урожайный год» + Дом Медведя (+ открытие «Плодородные почвы»), без спрятанной «Веры»
  { const P = page('anom');
    if (hid('faith')) { hasNot(P, 'Мать-Земля', 'Аномалии: пример без спрятанной веры'); has(P, `«${D.ANOM.harvest.name}» и ${D.HOUSES.bear.name} вместе дают 🟦 Землям +2🪙`, 'Аномалии: пример с Домом'); has(P, `«${D.DISC.soil.name}» — +3🪙`, 'Аномалии: пример с открытием'); }
    const S = mk(['bear', 'tB']), [a] = S.players; S.anom = 'harvest'; est(S, a, 'field');
    eq((await gains(S, a, D.ESTATES.field.n[0]))[0], D.ESTATES.field.inc + 2, 'Урожайный год + Дом Медведя: Земля +2🪙');
    a.disc = ['soil']; eq((await gains(S, a, D.ESTATES.field.n[0]))[0], D.ESTATES.field.inc + 3, '…и с «Плодородными почвами» — +3🪙');
  }

  // A7. Памятка: в начале хода — содержание, потом свойства 🌅, потом подготовки; беда бьёт того, у кого бросок меньше, и уходит из игры
  { const F = txt(Aid.front(R, (k) => `[${k}]`, () => true));
    const i1 = F.indexOf('содержание знамён'), i2 = F.indexOf('[dawn] свойства'), ip = F.indexOf('[plot] подготовки'); ok(i1 >= 0 && i2 > i1, 'Памятка: содержание — раньше свойств начала хода');
    ok(ip > i2, 'Памятка: подготовки — после свойств начала хода'); // как в движке: проверка ниже
    if (R.bedaOnReveal) { has(F, 'бьёт того, у кого меньше', 'Памятка: беда бьёт того, у кого бросок меньше'); has(F, 'уходит из игры', 'Памятка: беда уходит из игры'); hasNot(F, 'всегда, пока лежит', 'Памятка: проклятие не лежит на столе'); }
    // движок: свойства начала хода срабатывают до подготовок — «Банк» (+1🪙 за каждые 5🪙 казны) считает казну ещё без золота «Сборщика податей»
    { const S3 = mk(), [c] = S3.players, g0 = R.savingsStep; c.gold = g0; c.disc = ['bank']; c.plots = [{ id: 'collector', kind: 'timed', uid: S3.uid++ }];
      await E.startOfTurn(S3, c); eq(c.gold, g0 + 1 + 5, 'свойства начала хода — раньше подготовок: «Банк» считает казну до золота подготовки'); }
    // убранные модули (R.off11) в памятке не показываются, даже если on() их «включил» (старые настройки хранили Твердыни — «Памятка» с главного экрана их показывала)
    { const all = [Aid.front, Aid.back, Aid.icons, Aid.terms].map(f => txt(f(R, (k) => `[${k}]`, () => true))).join(' ');
      for (const w of ['Тверды', 'При дворе', 'Место при дворе', 'Сдвиг броска']) hasNot(all, w, 'Памятка: убранный модуль не показываем'); }
    // памятка для печати (полная игра без спрятанных модулей): нет слов убранных модулей и «Веры»
    { const IN = new Set([...D.MODULE_PICK.flatMap(k => D.modMembers(k)), 'lords', 'great']), on = (k) => IN.has(k), all = [Aid.front, Aid.back, Aid.icons, Aid.terms].map(f => txt(f(R, (k) => `[${k}]`, on))).join(' ');
      for (const w of ['Тверды', 'при дворе', 'Опала', 'верам', 'обряд', 'Ритуал', 'Карта беды уходит']) hasNot(all, w, 'Памятка (полная игра): устаревшее слово');
      has(all, 'вы: ⚔️ + число на карте + 🎲 он: ⚔️ + 🧱 Стены + 🎲', 'Памятка: формула осады — у защитника его ⚔️ и Стены');
      has(all, `Замок даёт каждому 🧱${R.baseWalls}, от шпиона — 🧱${Math.floor(R.baseWalls * R.spyCastle)}`, 'Памятка: Стены замка — как в движке'); }
    // движок: золота нет — вассал уходит, хотя доход начала хода (Монетный двор +4🪙) пришёл бы потом
    const S = mk(), [a] = S.players; a.gold = 0; a.vassals = ['fuller']; a.disc = ['mint'];
    ans = (q) => (q.type === 'upkeep' ? ['fuller'] : null); await E.startOfTurn(S, a); ans = null;
    eq(a.vassals.length, 0, 'содержание — раньше дохода начала хода: вассал ушёл'); eq(a.gold, 4, '…а доход начала хода пришёл после');
    // беда открылась покупкой: бьёт покупателя один раз и уходит, на рынке и у игрока её нет
    const S2 = mk(), [p] = S2.players; p.turn.rolled = true; p.gold = 50; est(S2, p, 'field');
    S2.estateDeck = S2.estateDeck.filter(id => id !== 'blight'); S2.estateRow = ['bakery', ...S2.estateRow.filter(id => id !== 'blight' && id !== 'bakery')].slice(0, R.estateRow); S2.estateDeck.push('blight'); S2._bedaDice = [1, 6];
    const rb = await E.buy(S2, p, 'estate', 0); ok(rb.ok, 'покупка, которая открыла беду');
    ok(p.estates.find(e => e.id === 'field').ruined, 'беда ударила покупателя (у него меньше на кубике)'); eq(p.stats.bedaHits, 1, 'беда бьёт один раз');
    ok(!S2.estateRow.includes('blight') && !p.estates.some(e => e.id === 'blight') && (S2.bedaGone || []).includes('blight'), 'беда ушла из игры: не в ряду и не у игрока');
    eq(S2.estateRow.length, R.estateRow, 'ряд владений добран');
  }

  // A8. «Правила» (ui.js): колода Дома, стартовое золото, Ярмарка, пример первого хода, каталог
  const UI = SRC('ui.js');
  { hasNot(UI, 'Подать и 3 карты Дома', 'Правила: колода — не «3 карты Дома»');
    has(UI, 'две фамильные карты и фамильный придворный', 'Правила: в колоде — фамильный придворный');
    for (const h of HS) {
      const H = D.HOUSES[h], S = E.newGame({ seed: 5, modules: [...VIS, 'lords'], players: [{ house: h }, { house: h === 'deer' ? 'owl' : 'deer' }], first: 0 }), p = S.players[0];
      const cnt = {}; for (const id of [...p.hand, ...p.deck, ...p.discard]) cnt[id] = (cnt[id] || 0) + 1;
      const want = { tax: R.startTax }; for (const id of [...H.deck, ...(H.courtier ? [H.courtier] : [])]) want[id] = (want[id] || 0) + 1;
      eq(JSON.stringify(Object.keys(cnt).sort().map(k => [k, cnt[k]])), JSON.stringify(Object.keys(want).sort().map(k => [k, want[k]])), `${H.name}: стартовая колода`);
      eq(H.deck.filter(id => D.COURT[id].sig).length, 2, `${H.name}: две фамильные карты`); ok(H.deck.includes('collector'), `${H.name}: Сборщик податей`);
      eq(p.gold, R.startGold + (H.gold || 0), `${H.name}: стартовое золото`); eq(p.estates.map(e => e.id).join(), H.estates.join(), `${H.name}: стартовые владения`);
      eq(p.heir, H.heir, `${H.name}: Наследник (с лордами)`); eq(p.hand.length, R.hand, `${H.name}: в руке ${R.hand}`);
    }
    { const S = E.newGame({ seed: 5, modules: [], players: [{ house: 'deer' }, { house: 'lion' }], first: 0 });
      ok(!E.on(S, 'seats') && [...S.players[0].hand, ...S.players[0].deck].includes(D.HOUSES.deer.courtier), 'придворный в колоде и без модуля «Придворные»'); }
    has(UI, "courtiers.has(id) && !(R.off11 || []).includes('seats')", 'Каталог: придворному Дома не нужен модуль «Придворные»');
    has(UI, '[...x.deck, ...(x.courtier && D.COURT[x.courtier] ? [x.courtier] : [])]', 'Каталог Домов: в колоде — придворный');
    has(UI, 'указано при выборе Дома', 'Правила: стартовое золото — при выборе Дома'); hasNot(UI, 'указано на карте Дома', 'Правила: не «на карте Дома»');
    ok(HS.every(h => D.HOUSES[h].act && (!D.HOUSES[h].act.needs || D.HOUSES[h].act.needs === D.NEEDS.house[h])), 'у каждого Дома — способность на карте (место «Старт» на карте занято)');
  }
  { // Ярмарка: её дают лорд Мартин, Наследница Оленей, карты и открытие; у Домов её нет
    has(UI, 'её дают некоторые лорды (и Наследница Оленей), карты и открытия', 'Правила: кто даёт Ярмарку'); hasNot(UI, 'её дают Дом Оленя', 'Правила: Дом Оленя Ярмарки не даёт');
    const K = ['freeCheap', 'freeCourtBuy', 'freeEstateBuy', 'fairAny', 'freeBasic', 'fairPlus'], fair = (m) => K.some(k => m && m[k]);
    eq(HS.filter(h => fair(D.HOUSES[h].mods)).length, 0, 'Ярмарка: ни у одного Дома');
    eq(Object.keys(D.BAN).filter(id => D.BAN[id].heir && fair(D.BAN[id].mods)).join(), 'heir_deer', 'Ярмарка: из Наследников — только у Оленей');
    ok(Object.keys(D.BAN).some(id => D.BAN[id].tier === 'l' && !D.BAN[id].heir && !D.BAN[id].off && fair(D.BAN[id].mods)), 'Ярмарка: есть у лордов');
    ok(Object.values(D.COURT).some(c => c.fx.some(o => o[0] === 'fairCourt' || o[0] === 'estateBuys')) && Object.values(D.DISC).some(d => fair(d.mods)), 'Ярмарка: есть у карт двора и открытий');
    const S = mk(['deer', 'tB']), [a] = S.players; a.turn.rolled = true; eq(E.fairOf(S, a, 'estate', 'field'), null, 'Олени без знамён: покупка — за действие');
    a.lords = ['heir_deer']; ok(!!E.fairOf(S, a, 'estate', 'field'), 'с Леди Элинор: владение без действия');
  }
  { // пример первого хода (Правила): текст считается кодом ui.js — сверяю с движком
    const i = UI.indexOf('{ const H0 = D.HOUSES.deer'), j = UI.indexOf('</p></div>`; }', i);
    ok(i > 0 && j > i, 'пример первого хода найден в ui.js');
    const ex = txt(new Function('D', 'R', 'let b = ""; ' + UI.slice(i, j + 14) + '; return b;')(D, R));
    const n0 = num(ex, /На старте (\d+)🪙/), n1 = num(ex, /владения — (\d+)🪙/), n2 = num(ex, /итого (\d+)🪙/), n3 = num(ex, /— (\d+)🪙\. Действие/), nv = num(ex, /вассалы — от (\d+)🪙/);
    const S = E.newGame({ seed: 4, modules: [], players: [{ house: 'deer' }, { house: 'owl' }], first: 0 }), a = S.players[0];
    eq(a.gold, n0, 'пример: золото на старте');
    a.deck.push(...a.hand); a.hand = []; for (const id of ['tax', 'tax', 'collector']) { a.deck.splice(a.deck.indexOf(id), 1); a.hand.push(id); }
    await E.startOfTurn(S, a); eq(a.gold, n1, 'пример: после «Купцов» в начале хода');
    for (const id of ['tax', 'tax', 'collector']) await E.play(S, a, a.hand.indexOf(id));
    eq(a.gold, n2, 'пример: после «Подати», «Подати» и Сборщика');
    a.turn.rolled = true; await T.resolveRoll(S, a, 4); eq(a.gold, n3, 'пример: после броска 4 (с бонусом провинции)');
    eq(E.marketPrice(S, a, 5), 5 - num(ex, /рынок на (\d+)🪙 дешевле/), 'пример: скидка Оленей на рынке');
    eq(Math.min(...Object.values(D.BAN).filter(x => x.tier === 'v' && !x.off && !x.heir).map(x => x.cost)), nv, 'пример: самый дешёвый вассал');
    hasNot(ex, 'скидку на вассалов', 'пример: скидки за значки на знамёна нет (11.2)'); eq(E.banCost(S, a, Object.keys(D.BAN).find(id => D.BAN[id].tier === 'v' && D.BAN[id].dir === 'trade' && !D.BAN[id].off)).disc, 0, 'движок: скидки за ⚖️ нет');
  }
  { // каталог: проклятия — по одной копии, владения — по 3; Странники — до R.wandMax; Твердыни выключены
    has(UI, '(проклятия — по ${E.BAD_COPIES})', 'Каталог: проклятия — по 3 (11.26)'); has(UI, 'козни — по ${E.BAD_COPIES})', 'Каталог: козни — по 3 (11.26)'); hasNot(UI, 'плохие — по 2', 'Каталог: не «плохие — по 2»');
    const d = dealt(['bad', 'sieges']), cnt = {}; for (const id of d.pool) if (D.ESTATES[id]) cnt[id] = (cnt[id] || 0) + 1;
    ok(Object.keys(cnt).every(id => cnt[id] === 3), 'в партии: владения по 3, проклятия тоже по 3 (11.26)');
    has(UI, '🥾 Странники — не в счёт цели, не больше ${R.wandMax || 2}', 'Каталог: предел странников — из правил'); hasNot(UI, 'не в счёт цели, не больше 2\'', 'Каталог: не «не больше 2»');
    const S = mk(), [a] = S.players; const W = Object.keys(D.BAN).filter(id => D.BAN[id].tier === 'w' && !D.BAN[id].off);
    a.wand = W.slice(0, R.wandMax - 1); S.wRow = W.slice(R.wandMax - 1, R.wandMax + 2);
    eq(E.hireBlock(S, a, S.wRow[0]), null, `странник: ${R.wandMax - 1} — можно ещё`); a.wand = W.slice(0, R.wandMax); ok(!!E.hireBlock(S, a, S.wRow[0]), `странник: ${R.wandMax} — больше нельзя`);
    eq(E.regCount(a), 0, 'странники не в счёт цели');
    has(UI, "(R.off11 || []).includes('holds') ? '' :", 'Каталог: Твердыни — только если модуль есть'); ok(!E.on(E.newGame({ seed: 1, modules: ['holds'], players: [{ house: 'deer' }, { house: 'owl' }], first: 0 }), 'holds'), 'Твердыни в 11.x выключены');
  }
  { // отставка: «карта беды уходит из игры» — только до 11.3 (беду не купить, в руку она не попадает)
    has(UI, "R.badOnce && !R.bedaOnReveal ? ' Карта беды при этом уходит из игры.'", 'Правила: про беду в руке — только без bedaOnReveal');
    const S = mk(), [a] = S.players; a.turn.rolled = true; S.courtRow[0] = 'arson'; const r = await E.buy(S, a, 'court', 0);
    ok(!r.ok, 'козни с рынка не купить — в руку не попадают');
  }

  // A9. Учебник: догоняющий наём — с R.catchupFrom знамён у лидера; стартовое золото — при выборе Дома
  { const TUT = SRC('tutorial.js');
    has(TUT, "R.catchupFrom === 'half' ? 'половина цели' : `${R.catchupFrom}+ знамён`", 'Учебник: условие догоняющего найма из правил'); hasNot(TUT, 'Если лидер обогнал вас по знамёнам', 'Учебник: не «если лидер обогнал»');
    has(TUT, '(видно при выборе Дома)', 'Учебник: стартовое золото — при выборе Дома'); hasNot(TUT, '(написано на карте Дома)', 'Учебник: не «на карте Дома»');
    const V = Object.keys(D.BAN).filter(id => D.BAN[id].tier === 'v' && !D.BAN[id].off && !D.BAN[id].black);
    for (const [lead, want] of [[R.catchupFrom - 1, false], [R.catchupFrom, true]]) {
      const S = mk(['tA', 'tB'], VIS), [a, b] = S.players; a.vassals = V.slice(0, lead); S.cur = 1; E.endTurn(S, b); // с «Балансом» вместо догоняющего найма — Зависть и Поддержка
      eq(!!(S.catchup && S.catchup[b.i]), want, `догоняющий наём: у лидера ${lead} знамён`);
      if (want && S.catchup) { ok(!S.catchup[a.i], 'догоняющий наём: у лидера — нет'); S.cur = 1; b.turn = fresh(); await E.startOfTurn(S, b); eq(b.turn.catchupHire || (b.turn.buys ? 1 : 0), 1, 'догоняющий наём: ещё один вассал сверх действия'); }
    }
  }

  // A10. Движок: «Бурный рынок» и беды — открытая беда не застревает в ряду, а бьёт того, у кого меньше на кубике (11.24)
  { const S = E.newGame({ seed: 5, modules: ['bad', 'anom'], players: [{ house: 'deer' }, { house: 'owl' }], first: 0, anom: 'flow' });
    const k = S.estateDeck.findIndex(id => D.ESTATES[id].bad); const [c] = S.estateDeck.splice(k, 1); S.estateDeck = S.estateDeck.filter(id => !D.ESTATES[id].bad); S.courtDeck = S.courtDeck.filter(id => !D.COURT[id].scheme); S.estateDeck.push(c); // 11.26: бед по 3 копии — в колоде оставляем одну, проверяемую
    S.cur = 1; E.endTurn(S, S.players[1]);
    eq(S.cur, 0, 'Бурный рынок: новый круг'); ok(!S.estateRow.some(id => D.ESTATES[id].bad), 'Бурный рынок: беда не легла в ряд'); eq(S.estateRow.length, R.estateRow, 'Бурный рынок: ряд владений полный');
    ok((S.bedaQ || []).some(b => b.id === c && b.by == null), 'Бурный рынок: открытая беда — в очереди бед');
    S._bedaDice = [1, 6]; hooks({ humanTurn: async () => {} }); await E.runTurn(S); hooks();
    eq((S.bedaQ || []).length, 0, 'Бурный рынок: очередь бед разобрана в начале хода'); ok((S.bedaGone || []).includes(c), 'Бурный рынок: беда ушла из игры');
    eq(S.players[0].stats.bedaHits || 0, 1, 'Бурный рынок: беда ударила того, у кого меньше на кубике'); eq(S.players[1].stats.bedaHits || 0, 0, 'Бурный рынок: другого — нет');
  }

  // A11. Движок: странник не тратит скидку «следующее знамя» (Учёный совет Сов, Зодчий) — его цена без скидок
  for (const [label, house, give] of [['Учёный совет (Совы)', 'owl', async (S, a) => { const r = await E.houseAct(S, a); ok(r.ok, 'Учёный совет сработал'); }], ['Зодчий', 'tA', async (S, a) => fx(S, a, [['regDiscount', 4]])]]) {
    const S = mk([house, 'tB']), [a] = S.players; a.gold = 300; a.turn.rolled = true; a.turn.buys = 3;
    const W = Object.keys(D.BAN).filter(id => D.BAN[id].tier === 'w' && !D.BAN[id].off); S.wRow = W.slice(0, 3); S.vRow = ['fuller', 'grain', 'eirik'];
    await give(S, a); const disc = D.HOUSES.owl.act.fx[0][1]; eq(E.banCost(S, a, 'fuller').total, D.BAN.fuller.cost - disc, `${label}: знамя дешевле`);
    const g = a.gold; ok((await E.hire(S, a, W[0])).ok, `${label}: странник нанят`); eq(g - a.gold, D.BAN[W[0]].cost, `${label}: странник — по напечатанной цене`);
    eq(E.banCost(S, a, 'fuller').total, D.BAN.fuller.cost - disc, `${label}: скидка осталась на следующее знамя`);
    ok((await E.hire(S, a, 'fuller')).ok, `${label}: знамя нанято`); eq(E.banCost(S, a, 'grain').total, D.BAN.grain.cost, `${label}: скидка потрачена на знамя`);
  }

  // A12. «Ярмарка» с карты (свойство карт конструктора; до 11.17 — Королевская милость) и Королевский сад: купленная — в колоду, не в руку (и у Львов)
  { has(D.fxText([['fairCourt', 1]]), R.gainTo === 'deck' ? '(купленная — в колоду, не в руку)' : '(купленная — в сброс, не в руку)', 'Ярмарка с карты: куда идёт купленная');
    has(D.estateText(D.ESTATES.royalgarden), 'не в руку', 'Королевский сад: купленная — не в руку');
    const S = mk(['lion', 'tB']), [a] = S.players; a.turn.rolled = true; a.gold = 50; const C = Object.keys(D.COURT).filter(id => D.COURT[id].cost > 0 && !D.COURT[id].sin && !D.COURT[id].scheme && !D.COURT[id].sig && !D.COURT[id].off && !D.NEEDS.court[id]);
    S.courtRow = C.slice(0, R.courtRow);
    const c1 = S.courtRow[0]; ok((await E.buy(S, a, 'court', 0)).ok, 'Львы: покупка за действие'); ok(a.hand.includes(c1), 'Львы: купленная карта — сразу в руку');
    await fx(S, a, [['fairCourt', 1]]); const c2 = S.courtRow[0]; ok((await E.buy(S, a, 'court', 0)).ok, 'Львы: покупка с Ярмаркой с карты');
    ok(!a.hand.includes(c2) && (R.gainTo === 'deck' ? a.deck.includes(c2) : a.discard.includes(c2)), 'Ярмарка с карты: купленная — в колоду, не в руку');
  }

  // A-грех. Грех не покупают, а берут (правила «Грехов»: 0🪙, без действия): Белладонна и Мытня («соперник купил что-то на рынке»)
  // его не видят, а «Лень» («прошлый ход без покупок и найма») взятый грех не ломает. Мелания («соперник взял грех») — видит.
  {
    const S = mk(), [a, b] = S.players; S.cur = 0; a.gold = 10; await T.startOfTurn(S, a); a.turn.rolled = true; b.vassals = ['belladonna']; b.disc = ['toll']; a.turn.gLast = a.gold; a.turn.gain = 0;
    ok((E.mods(S, b).buyToll || 0) >= 2, 'Белладонна и Мытня: у соперника есть пошлина');
    const id = 'sin_greed'; S.courtRow = [id]; S.sinPool = S.sinPool.filter(x => x !== id); await fx(S, a, [['gold', 15]]); const gb = b.gold;
    ok((await E.buy(S, a, 'court', 0)).ok, 'Грех: взяли из ряда'); eq(b.gold - gb, 0, 'Грех: пошлины Белладонны и Мытни нет');
    ok(!(a.turn.did || {}).market, 'Грех: ход не считается ходом с покупкой (условие «Лени»)');
    const S2 = mk(), [c, d] = S2.players; S2.cur = 0; c.turn.rolled = true; c.turn.buys = 5; d.vassals = ['belladonna']; d.disc = ['toll']; S2.estateRow = ['field'];
    const gd = d.gold; await E.buy(S2, c, 'estate', 0); eq(d.gold - gd, 2, 'Покупка владения: Белладонна +1 и Мытня +1'); ok(!!(c.turn.did || {}).market, 'Покупка владения: ход с покупкой');
    has(D.MODULES.sins.desc + ' ' + page('sins'), 'без действия', 'Правила «Грехов»: грех берут без действия');
  }

  // A-абордаж. «На абордаж» Змеев: «ваш лучший 🟥 Набег срабатывает прямо сейчас» — лучший ЦЕЛЫЙ (раньше брали самый доходный,
  // даже в руинах: он только отстраивался, и способность пропадала); в руинах — только когда целых нет
  {
    const S = mk(['serpent', 'tB']), [a, b] = S.players; S.cur = 0; est(S, a, 'den', 'barracks'); a.estates[0].ruined = true; b.gold = 10;
    const r = await E.houseAct(S, a); ok(r.ok, 'На абордаж: сработала');
    eq(10 - b.gold, D.ESTATES.barracks.inc + D.HOUSES.serpent.mods.redBonus, 'На абордаж: Притон в руинах — сработал целый Лагерь наёмников');
    ok(a.estates[0].ruined, 'На абордаж: Притон в руинах так и остался в руинах');
    const S2 = mk(['serpent', 'tB']), [c, d] = S2.players; S2.cur = 0; est(S2, c, 'den'); c.estates[0].ruined = true; d.gold = 10;
    ok((await E.houseAct(S2, c)).ok, 'На абордаж: только Набег в руинах — тоже можно'); eq(d.gold, 10, 'На абордаж: из руин золота нет'); ok(!c.estates[0].ruined, 'На абордаж: Набег в руинах отстроился');
  }

  // A-конец. Правила конца партии — как в движке: равное золото у выполнивших цель — больше владений; ${R.maxRounds} кругов — больше знамён
  {
    has(SRC('ui.js'), 'при равном золоте — у кого больше владений', 'Правила: при равном золоте — больше владений');
    has(SRC('ui.js'), 'Если за ${R.maxRounds} кругов цель так никто и не выполнил, побеждает тот, у кого больше знамён', 'Правила: предел кругов');
    has(SRC('tutorial.js'), 'при равном золоте — у кого больше владений', 'Учебник: при равном золоте — больше владений');
    const S = mk(), [a, b] = S.players; S.first = 0; S.cur = 1; a.vassals = ['grain', 'baltazar']; b.vassals = ['eirik']; a.gold = 0; b.gold = 50;
    S.round = R.maxRounds; b.turn.rolled = true; await T.afterTurn(S, b);
    ok(S.round > R.maxRounds, 'Предел: круг закончился'); eq(S.winner, 0, 'Предел кругов: побеждает больше знамён, а не золото'); ok(!!S.timeout, 'Предел кругов: отмечено «время вышло»');
  }

  // =====================================================================================
  // B. СВЕРКА БЕЗ РАСХОЖДЕНИЙ
  // =====================================================================================

  section('B — сверка без расхождений');
  // B1. Дома: способность Дома (✦) — цена и действие как на карте
  { const act = async (h, setup, check, label) => {
      const S = mk([h, 'tB']), [a, b] = S.players; S.cur = 0; await setup(S, a, b);
      const g = a.gold; const r = await E.houseAct(S, a); ok(r.ok, `${D.HOUSES[h].name}: «${D.HOUSES[h].act.name}» — ${r.why || 'сработала'}`); await check(S, a, b, g, label);
      ok(!!E.houseActBlock(S, a), `${D.HOUSES[h].name}: способность — раз в ход`);
    };
    const C = (h) => D.HOUSES[h].act.cost;
    await act('deer', (S, a) => est(S, a, 'field', 'bakery', 'shop'), (S, a, b, g) => eq(a.gold - g, 3 - C('deer'), 'Олени, Караван: +1🪙 за каждое владение'));
    await act('owl', () => {}, (S, a) => eq(a.turn.regDiscount, D.HOUSES.owl.act.fx[0][1], 'Совы, Учёный совет: следующее знамя дешевле'));
    await act('wolf', () => {}, (S, a, b, g) => { eq(a.temp.war, 3, 'Волки, Разведка: +3⚔️ до конца хода'); eq(g - a.gold, C('wolf'), 'Волки: цена'); });
    await act('serpent', (S, a, b) => { est(S, a, 'den'); b.gold = 10; }, (S, a, b, g) => { const v = D.ESTATES.den.inc + D.HOUSES.serpent.mods.redBonus; eq(10 - b.gold, v, 'Змеи, На абордаж: Набег у соперника (+1🪙 Змеев)'); eq(a.gold - g, v - C('serpent'), 'Змеи: добыча минус цена'); });
    await act('bear', (S, a) => est(S, a, 'field', 'pasture', 'bakery'), (S, a, b, g) => eq(a.gold - g, 2 * D.HOUSES.bear.act.fx[0][1] - C('bear'), `Медведи, Медвежья сила: +${D.HOUSES.bear.act.fx[0][1]}🪙 за каждую Землю`));
    await act('lion', () => {}, (S, a) => eq(E.marketPrice(S, a, 5), 3, 'Львы, Приём: следующая покупка на 2🪙 дешевле'));
    await act('rose', (S, a) => { a.deck = ['tax', 'tax']; }, (S, a, b, g) => { eq(a.hand.length, 1, 'Розы, Записка: карта'); eq(g - a.gold, C('rose'), 'Розы: цена'); });
    await act('sun', () => {}, (S, a, b, g) => eq(a.gold - g, E.sym(S, a, 'faith') * D.HOUSES.sun.act.fx[0][2] - C('sun'), `Солнце, Паломники: +${D.HOUSES.sun.act.fx[0][2]}🪙 за каждый 🕯`));
    await act('bull', (S, a) => est(S, a, 'bakery', 'shop', 'field'), (S, a, b, g) => eq(a.gold - g, 2 * D.HOUSES.bull.act.fx[0][1] - C('bull'), `Быки, Подработка: +${D.HOUSES.bull.act.fx[0][1]}🪙 за каждое Ремесло`));
    { const lands = Object.keys(D.ESTATES).filter(id => D.ESTATES[id].t === 'land' && !D.ESTATES[id].house && !D.ESTATES[id].bad).sort((x, y) => D.ESTATES[x].cost - D.ESTATES[y].cost);
      await act('raven', (S, a, b) => est(S, b, lands[0], lands[lands.length - 1]), (S, a, b, g) => { ok(b.estates[1].ruined && !b.estates[0].ruined, 'Вороны, Чёрный мор: самая дорогая Земля соперника — в руинах'); eq(g - a.gold, C('raven'), 'Вороны: цена'); }); }
    const S = mk(['raven', 'tB'], FULL.filter(k => k !== 'bad')); ok(!!E.houseActBlock(S, S.players[0]), 'Чёрный мор — только с «Бедами»');
  }
  // B2. Дома: числа способности = свойства движка
  { const A = (h) => D.houseAbility(h, () => true), Mo = (h) => D.HOUSES[h].mods;
    eq(num(A('deer'), /на (\d+)🪙 дешевле/), Mo('deer').marketDiscount, 'Олени: скидка на рынке'); eq(num(A('deer'), /\+(\d+)🪙 за каждые 2/), Mo('deer').estateGold, 'Олени: Купцы');
    const wolf0 = D.houseAbility('wolf', (k) => k !== 'great'); eq(num(wolf0, /осада \+(\d+)⚔️/), Mo('wolf').siege, 'Волки: осада'); eq(num(wolf0, /клич: в начале хода \+(\d+)⚔️/), Mo('wolf').warCry, 'Волки: боевой клич'); eq(num(A('wolf'), /на (\d+)🪙 меньше/), Mo('wolf').raidShield, 'Волки: защита от Набегов');
    eq(num(A('serpent'), /\+(\d+)🪙/), Mo('serpent').redBonus, 'Змеи: Набеги'); eq(num(A('bear'), /\+(\d+)🪙/), Mo('bear').blueBonus, 'Медведи: Земли'); eq(num(A('bear'), /слабее на (\d+)⚔️/), Mo('bear').defense, 'Медведи: защита');
    eq(num(A('lion'), /слабее на (\d+)/), Mo('lion').guard, 'Львы: стража'); eq(num(A('owl'), /подготовка — ещё \+(\d+)🪙/), Mo('owl').plotGold, 'Совы: сработавший замысел или подготовка (11.31)'); ok(!/подготовка/.test(D.houseAbility('owl', (k) => k !== 'plots')), 'Совы: строка о замыслах — только с «Замыслами»'); eq(num(A('bull'), /\+(\d+)🪙/), Mo('bull').greenBonus, 'Быки: Ремёсла');
    eq(num(A('raven'), /вам \+(\d+)🪙/), Mo('raven').bedaGold, 'Вороны: золото за беду'); eq(num(A('raven'), /на (\d+)🪙 меньше/), Mo('raven').raidShield, 'Вороны: защита от Набегов');
    eq(/сильнее на/.test(A('raven')) || Mo('raven').guard !== undefined, false, 'Вороны: без «шпионы сильнее» (11.17)'); eq(num(A('owl'), /слабее на (\d+)/), Mo('owl').guard, 'Совы: шпионы слабее'); eq(num(A('raven'), /слабее на (\d+)⚔️/), Mo('raven').defense, 'Вороны: защита от нападений');
    // и в движке
    { const S = mk(['deer', 'tB']), [a] = S.players; est(S, a, 'field', 'bakery', 'shop', 'pasture'); eq(await dawn(S, a), 2, 'Олени: 4 владения — +2🪙 в начале хода'); }
    // 11.33: у Волков с великими лордами осада и клич сильнее (modsOn.great) — без модуля числа как напечатаны в основной строке
    for (const [mods, add] of [[FULL.filter(k => k !== 'great'), 0], [FULL, 1]]) { const W = add ? (D.HOUSES.wolf.modsOn || {}).great || {} : {}, w = add ? ' (с великими лордами)' : '';
      const S = mk(['wolf', 'tB'], mods), [a, b] = S.players; await E.startOfTurn(S, a); eq(a.temp.war, Mo('wolf').warCry + (W.warCry || 0), 'Волки: боевой клич в начале хода' + w);
      eq(E.siegeOdds(S, a, b, 0).A, E.sym(S, a, 'war') + Mo('wolf').siege + (W.siege || 0), 'Волки: нападение сильнее' + w); }
    for (const h of ['wolf', 'raven']) { const S = mk([h, 'tB']), [a, b] = S.players; est(S, b, 'den'); a.gold = 10; eq((await gains(S, a, D.ESTATES.den.n[0]))[0], -(D.ESTATES.den.inc - Mo(h).raidShield), `${D.HOUSES[h].name}: чужой Набег забирает меньше`); }
    { const S = mk(['serpent', 'tB']), [a, b] = S.players; est(S, a, 'den'); b.gold = 10; eq((await gains(S, b, D.ESTATES.den.n[0]))[0], D.ESTATES.den.inc + 1, 'Змеи: Набег +1🪙'); }
    { const S = mk(['bull', 'tB']), [a] = S.players; est(S, a, 'bakery'); eq((await gains(S, a, D.ESTATES.bakery.n[0]))[0], D.ESTATES.bakery.inc + 1, 'Быки: Ремесло +1🪙'); }
    for (const h of ['bear', 'raven']) { const S = mk(['tB', h]), [a, b] = S.players; eq(E.siegeOdds(S, a, b, 0).D, E.sym(S, b, 'war') + E.walls(S, b) + Mo(h).defense, `${D.HOUSES[h].name}: нападения слабее`); }
    { const S0 = mk(['tB', 'tA']), g0 = E.guardOf(S0, S0.players[1]);
      for (const h of ['lion', 'raven', 'owl']) { const S = mk(['tB', h]); eq(E.guardOf(S, S.players[1]), g0 + (Mo(h).guard || 0), `${D.HOUSES[h].name}: стража против шпиона`); } }
    { const S = mk(['sun', 'tB']), [a] = S.players; await E.startOfTurn(S, a); eq(a.hand.length, 1, 'Солнце: без греха — карта в начале хода'); }
    { const S = mk(['owl', 'tB']), [a] = S.players; eq(E.mods(S, a).reroll, 1, 'Совы: переброс'); let rq = null; ans = (q) => (q.type === 'adjust' ? ((rq = rq || q), null) : null); await E.roll(S, a, 2); ans = null; eq(rq && rq.rerolls, 1, 'Совы: переброс предложен'); }
    { const S = mk(['tB', 'raven']), [a, b] = S.players; a.turn.rolled = true; a.gold = 50; est(S, a, 'field'); S.estateDeck = S.estateDeck.filter(id => id !== 'blight'); S.estateRow[0] = 'bakery'; S.estateDeck.push('blight');
      const gb = b.gold; await E.buy(S, a, 'estate', 0); eq(b.gold - gb, Mo('raven').bedaGold, 'Вороны: покупка соперника открыла беду — +4🪙'); }
    { const S = mk(['raven', 'tB']), [a] = S.players; a.turn.rolled = true; a.gold = 50; est(S, a, 'field'); S.estateDeck = S.estateDeck.filter(id => id !== 'blight'); S.estateRow[0] = 'bakery'; S.estateDeck.push('blight');
      await E.buy(S, a, 'estate', 0); ok(!a.estates.find(e => e.id === 'field').ruined, 'Вороны: беда от своей покупки не трогает'); }
    // 11.33: строки «с великими лордами» — числа = свойства, цена великого лорда в движке; без модуля их нет
    { const Ab = (h) => D.houseAbility(h, (k) => k === 'great'), A0 = (h) => D.houseAbility(h, (k) => k !== 'great'), NG = FULL.filter(k => k !== 'great');
      const gid = Object.keys(D.BAN).find(id => D.BAN[id].tier === 'g' && !D.BAN[id].off);
      for (const h of HS) { const H = D.HOUSES[h], gc = H.mods.greatCheap || 0, S = mk([h, 'tB']), S0 = mk(['tA', 'tB']);
        eq(E.banCost(S, S.players[0], gid).total, Math.max(1, E.banCost(S0, S0.players[0], gid).total - gc), `${H.name}: цена великого лорда (${gc > 0 ? '−' : '+'}${Math.abs(gc)}🪙)`);
        if (gc) eq(num(Ab(h), new RegExp(`великий лорд вам на (\\d+)🪙 ${gc > 0 ? 'дешевле' : 'дороже'}`)), Math.abs(gc), `${H.name}: на карте — великие лорды на ${Math.abs(gc)}🪙 ${gc > 0 ? 'дешевле' : 'дороже'}`);
        else ok(!/великий лорд вам/.test(Ab(h)), `${H.name}: строки о цене великих лордов нет`);
        ok(!/великий лорд вам|ещё \+\d+⚔️, боевой клич|Каждый ваш шпионаж \+/.test(A0(h)), `${H.name}: без великих лордов строки «с великими лордами» не видно`);
        if (H.modsOn && H.modsOn.great) { const g = H.modsOn.great, Sg = mk([h, 'tB']), Sn = mk([h, 'tB'], NG); for (const k in g) eq((E.mods(Sg, Sg.players[0])[k] || 0) - (E.mods(Sn, Sn.players[0])[k] || 0), g[k], `${H.name}: с великими лордами ${k} +${g[k]}`); } }
      const W = (D.HOUSES.wolf.modsOn || {}).great; if (W) { const M0 = Mo('wolf'), T = D.HOUSES.wolf.abilityMod.great; // 11.35: в партии — сразу итог (abilityWith), вне партии — «ещё +N»
        eq(num(Ab('wolf'), /осада \+(\d+)⚔️/), M0.siege + W.siege, 'Волки: с великими лордами — осада, итог'); eq(num(Ab('wolf'), /клич: в начале хода \+(\d+)⚔️/), M0.warCry + W.warCry, 'Волки: с великими лордами — клич, итог'); eq(num(Ab('wolf'), /на (\d+)🪙 меньше/), M0.raidShield, 'Волки: с великими лордами — защита'); ok(!/ещё/.test(Ab('wolf')), 'Волки: в партии нет «ещё +N»');
        eq(num(T, /осада ещё \+(\d+)⚔️/), W.siege, 'Волки: строка модуля — осада'); eq(num(T, /клич — ещё \+(\d+)⚔️/), W.warCry, 'Волки: строка модуля — клич'); }
      const Ro = (D.HOUSES.rose.modsOn || {}).great; if (Ro) eq(num(Ab('rose'), /Каждый ваш шпионаж \+(\d+)🔗/), Ro.spy, 'Розы: с великими лордами — шпионаж');
    }
    for (const [h, need] of Object.entries(D.NEEDS.house)) { ok(!E.houseOn(E.newGame({ seed: 1, modules: VIS.filter(k => k !== need), players: [{ house: 'deer' }, { house: 'owl' }], first: 0 }), h), `${D.HOUSES[h].name}: без модуля Дом недоступен`); }
  }

  // B3. Аномалии: числа на карте = свойства, и действие в движке
  { const soft = Object.keys(D.ANOM).filter(id => live(D.ANOM[id]) && D.ANOM[id].kind === 'soft'), rule = Object.keys(D.ANOM).filter(id => live(D.ANOM[id]) && D.ANOM[id].kind === 'rule');
    ok(soft.length + rule.length === Object.keys(D.ANOM).filter(id => live(D.ANOM[id])).length, 'аномалии: каждая — «числа» или «правило»');
    has(page('anom'), `${soft.length} меняют числа, ${rule.length} — правила`, 'Аномалии: счёт видов на странице');
    for (const id of soft) { const a = D.ANOM[id], ks = Object.keys(a.mods || {}); if (ks.length === 1) eq(num(a.text.replace(/^Первые \d+ круг\S*\s*/, ''), /(\d+)/), a.mods[ks[0]], `аномалия «${a.name}»: число на карте`); }
    // 11.19: срок — «Первые N кругов» на карте ровно у тех, у кого to, и N = to
    for (const id of Object.keys(D.ANOM)) { const a = D.ANOM[id]; eq(num(a.text, /^Первые (\d+) круг/) || null, a.to || null, `аномалия «${a.name}»: срок на карте = срок в движке`); }
    { const S = mk(['tA', 'tB'], VIS, 'walls'); eq(E.anomLeft(S), 8, 'срок: на 1-м круге — ещё 8'); S.round = 8; eq(E.anomLeft(S), 1, 'срок: на 8-м — последний'); ok(E.anomOn(S), 'срок: на 8-м действует'); S.round = 9; eq(E.anomLeft(S), 0, 'срок: на 9-м — вышел'); ok(!E.anomOn(S), 'срок: на 9-м не действует');
      const S2 = mk(['tA', 'tB'], VIS, 'fair'); eq(E.anomLeft(S2), null, 'без срока — anomLeft null'); S2.round = 40; ok(E.anomOn(S2), 'без срока — действует и на 40-м круге'); }
    { const S = mk(['tA', 'tB'], VIS, 'walls'), [a, b] = S.players; S.round = 8; S.cur = 1; const L = S.log.length; E.endTurn(S, b);
      eq(S.round, 9, 'срок: круг сменился'); ok(S.log.slice(L).some(x => /Аномалия «Время крепостей» отработала 8 кругов и больше не действует/.test(x.t)), 'срок: в журнале — «отработала 8 кругов»'); }
    const run = async (id, f) => { const S = mk(['tA', 'tB'], VIS, id); eq(S.anom, id, `аномалия «${D.ANOM[id].name}» в партии`); await f(S, ...S.players); };
    await run('harvest', async (S, a, b) => { est(S, b, 'field'); eq((await gains(S, a, D.ESTATES.field.n[0]))[1], D.ESTATES.field.inc + 1, 'Урожайный год: Земля соперника +1🪙'); });
    await run('crafts', async (S, a) => { est(S, a, 'bakery'); eq((await gains(S, a, D.ESTATES.bakery.n[0]))[0], D.ESTATES.bakery.inc + 1, 'Время ремёсел: Ремесло +1🪙'); });
    await run('banditry', async (S, a, b) => { est(S, b, 'den'); a.gold = 10; eq((await gains(S, a, D.ESTATES.den.n[0]))[0], -(D.ESTATES.den.inc + 1), 'Разбой: Набег забирает +1🪙'); });
    await run('bounty', async (S, a) => eq(await dawn(S, a), 1, 'Щедрость: +1🪙 в начале хода'));
    await run('fair', async (S, a) => eq(E.marketPrice(S, a, 5), 4, 'Ярмарочный год: рынок на 1🪙 дешевле'));
    await run('heralds', async (S, a) => eq(E.banCost(S, a, 'fuller').total, D.BAN.fuller.cost - 1, 'Герольды: знамя на 1🪙 дешевле'));
    await run('books', async (S, a, b) => { eq(E.handSize(S, a), R.hand, 'Век книг: поровну — без прибавки'); b.vassals = ['fuller']; eq(E.handSize(S, a), R.hand + 1, 'Век книг: отстаёте от лидера — +1 карта в руку'); eq(E.handSize(S, b), R.hand, 'Век книг: лидер — без прибавки');
      a.vassals = ['grain']; eq(E.handSize(S, a), R.hand, 'Век книг: догнали — без прибавки');
      a.vassals = []; a.deck = Array(12).fill('tax'); a.hand = []; S.cur = 0; a.turn = fresh(); E.endTurn(S, a); eq(a.hand.length, R.hand + 1, 'Век книг: в конце хода отстающий добирает на карту больше');
      S.round = 8; eq(E.handSize(S, a), R.hand + 1, 'Век книг: на 8-м круге ещё +1'); S.round = 9; eq(E.handSize(S, a), R.hand, 'Век книг: с 9-го круга — без прибавки'); });
    await run('walls', async (S, a) => { eq(E.walls(S, a), R.baseWalls + 2, 'Время крепостей: 🧱 +2'); S.round = 8; eq(E.walls(S, a), R.baseWalls + 2, 'Время крепостей: на 8-м круге ещё +2'); S.round = 9; eq(E.walls(S, a), R.baseWalls, 'Время крепостей: с 9-го — как обычно'); });
    await run('intrigue', async (S, a, b) => { eq(E.spyInfo(S, a, b, 0).A, E.sym(S, a, 'int') + 2, 'Время интриг: шпионаж +2🔗'); S.round = 9; eq(E.spyInfo(S, a, b, 0).A, E.sym(S, a, 'int'), 'Время интриг: с 9-го круга — без прибавки'); });
    await run('warfare', async (S, a, b) => { eq(E.siegeOdds(S, a, b, 0).A, E.sym(S, a, 'war') + 2, 'Время войны: нападение +2⚔️'); S.round = 9; eq(E.siegeOdds(S, a, b, 0).A, E.sym(S, a, 'war'), 'Время войны: с 9-го круга — без прибавки'); });
    await run('dice', async (S, a) => { let rq = null; ans = (q) => (q.type === 'adjust' ? ((rq = rq || q), null) : null); await E.roll(S, a, 2); ans = null; eq(rq && rq.rerolls, 1, 'Вещие кости: переброс раз в ход'); });
    await run('hands', async (S, a) => { eq(E.buysLeft(S, a), 2, 'Горячая пора: +1 действие'); S.round = 2; eq(E.buysLeft(S, a), 2, 'Горячая пора: на 2-м круге ещё +1'); S.round = 3; eq(E.buysLeft(S, a), 1, 'Горячая пора: с 3-го круга — одно действие'); });
    await run('short', async (S) => eq(E.needOf(S, 'v'), R.needV - 1, 'Короткая партия: вассалов на 1 меньше'));
    await run('loyal', async (S, a) => { a.vassals = ['fuller']; a.lords = [Object.keys(D.BAN).find(id => D.BAN[id].tier === 'l' && !D.BAN[id].heir && !D.BAN[id].off)]; eq(E.upkeepOf(a), R.lordUpkeep, 'Верность: вассал без содержания, лорд платит'); });
    await run('craftany', async (S, a, b) => { est(S, b, 'bakery'); eq((await gains(S, a, D.ESTATES.bakery.n[0]))[1], D.ESTATES.bakery.inc, 'Ремёсла в чужой ход'); });
    await run('raidown', async (S, a, b) => { est(S, a, 'den'); const g = await gains(S, a, D.ESTATES.den.n[0]); eq(g[0], D.ESTATES.den.inc, 'свой Набег на своём броске'); eq(g[1], 0, '…платит банк');
      S.round = 9; const g9 = await gains(S, a, D.ESTATES.den.n[0]); eq(g9[0], 0, 'Лихие люди: с 9-го круга свой Набег на своём броске молчит'); });
    await run('luxtax', async (S, a) => { a.gold = D.ANOM.luxtax.rule.luxFrom; eq(await dawn(S, a), -D.ANOM.luxtax.rule.luxTax, 'Налог на роскошь: 12🪙 — −2🪙'); a.gold = 11; S.cur = 0; eq(await dawn(S, a), 0, 'Налог на роскошь: 11🪙 — без налога'); });
    await run('mercy', async (S, a, b) => { b.vassals = ['fuller', 'grain']; eq(await dawn(S, a), 3, 'Народная милость: отстаёте на 2 — +3🪙'); b.vassals = ['fuller']; eq(await dawn(S, a), 0, 'Народная милость: на 1 — ничего'); });
    await run('retire', async (S, a) => { const t = D.ANOM.retire.text; a.hand = ['tax']; a.deck = Array(6).fill('tax'); const g = a.gold; ok(await E.retire(S, a, 0), 'отставка');
      eq(a.hand.length, num(t, /возьмите (\d+)/), 'Великая отставка: карт — как на карте'); eq(a.hand.length, R.retireDraw, 'Великая отставка: 2 карты, как обычно'); eq(a.gold - g, num(t, /\+(\d+)🪙/), 'Великая отставка: +1🪙, как на карте'); });
    await run('earlydisc', async (S) => eq(E.discRounds(S).join(), '4,7', 'Время открытий: 4-й и 7-й круг'));
    await run('truce', async (S, a) => { const to = D.ANOM.truce.to; S.round = to; eq(E.targetsOf(S, a).length, 0, `Королевский мир: на ${to}-м круге целей нет`); S.round++; ok(E.targetsOf(S, a).length > 0, `Королевский мир: с ${to + 1}-го — есть`); });
    eq(num(D.ANOM.truce.text, /Первые (\d+) круг/), D.ANOM.truce.to, 'Королевский мир: число кругов на карте'); eq(D.ANOM.truce.to, 3, 'Королевский мир: 3 круга (11.19)');
    { const S = E.newGame({ seed: 7, modules: VIS, players: [{ house: 'deer' }, { house: 'owl' }], first: 0, anom: 'inherit' }); ok(S.players.every(p => p.gold === R.startGold + D.HOUSES[p.house].gold + num(D.ANOM.inherit.text, /\+(\d+)🪙/)), 'Наследство: +6🪙 на старте'); }
    { const S = E.newGame({ seed: 7, modules: VIS, players: [{ house: 'deer' }, { house: 'owl' }], first: 0, anom: 'nobles' }); ok(S.players.every(p => p.vassals.length === 1), 'Знатные семьи: по вассалу'); }
    { const S = E.newGame({ seed: 7, modules: VIS, players: [{ house: 'deer' }, { house: 'owl' }], first: 0, anom: 'landgrant' }); ok(S.players.every(p => p.estates.length === 4 && D.ESTATES[p.estates[3].id].cost <= num(D.ANOM.landgrant.text, /до (\d+)🪙/)), 'Пожалование: владение до 4🪙'); }
    // срабатывания на броске: Счастливая семёрка, Добрые соседи, Чёт и нечет
    const trig = async (id, roller, vals) => { const S = mk(['tA', 'tB'], [...FULL, 'anom'], id); const p = S.players[roller]; p.deck = Array(6).fill('tax'); const g0 = S.players.map(q => q.gold), h0 = S.players.map(q => q.hand.length);
      await T.fire(S, 'roll', { p, vals, total: vals.reduce((x, y) => x + y, 0) }); return S.players.map(q => [q.gold - g0[q.i], q.hand.length - h0[q.i]]); };
    eq(JSON.stringify(await trig('lucky7', 0, [3, 4])), '[[2,1],[0,0]]', 'Счастливая семёрка: 7 — бросившему +2🪙 и карту');
    eq(JSON.stringify(await trig('lucky7', 0, [3, 3])), '[[0,0],[0,0]]', 'Счастливая семёрка: не 7 — ничего');
    eq(JSON.stringify(await trig('neighbors', 0, [3, 4])), '[[1,0],[1,0]]', 'Добрые соседи: соседние числа — каждому +1🪙');
    eq(JSON.stringify(await trig('neighbors', 0, [3, 5])), '[[0,0],[0,0]]', 'Добрые соседи: не соседние — ничего');
    eq(JSON.stringify(await trig('evenodd', 0, [2, 4])), '[[2,0],[0,0]]', 'Чёт и нечет: оба чётные — бросившему +2🪙');
    eq(JSON.stringify(await trig('evenodd', 0, [1, 3])), '[[0,1],[0,0]]', 'Чёт и нечет: оба нечётные — бросивший берёт карту');
    eq(JSON.stringify(await trig('evenodd', 0, [1, 2])), '[[0,0],[0,0]]', 'Чёт и нечет: разные — ничего');
  }

  // B4. Открытия: числа на карте = свойства, действие в движке, счёт и круги
  { const live2 = (z) => Object.keys(D.DISC).filter(id => D.DISC[id].size === z && live(D.DISC[id]));
    const nS = live2('s').length, nB = live2('b').length; ok(nS >= 4 && nB >= 4, `открытий хватает на выбор из 4 (малых ${nS}, больших ${nB})`);
    has(D.MODULES.disc.desc, `На ${R.discAt ? R.discAt[0] : 6}-м круге`, 'Открытия: круг малого'); has(D.MODULES.disc.desc, `на ${R.discAt ? R.discAt[1] : 9}-м — одно большое`, 'Открытия: круг большого');
    has(D.MODULES.disc.desc, 'из четырёх случайных', 'Открытия: выбор из четырёх'); eq(R.discOffer || 4, 4, 'движок: выбор из 4');
    { const S = E.newGame({ seed: 9, modules: VIS, players: [{ house: 'deer' }, { house: 'owl' }], first: 0, anom: 'flow' }); /* аномалия задана: иные сдвигают круги открытий */ eq(E.discRounds(S).join(), '6,9', 'движок: круги открытий 6 и 9');
      S.round = 6; const c = S.players[S.cur]; let q0 = null; ans = (q) => (q.type === 'disc' ? ((q0 = q), q.options[0]) : null); await E.startOfTurn(S, c); ans = null;
      eq(q0 && q0.options.length, 4, 'на 6-м круге — выбор из 4'); ok(q0 && q0.options.every(id => D.DISC[id].size === 's' && live(D.DISC[id])), 'малые открытия, без спрятанной «Веры»'); }
    for (const id of Object.keys(D.DISC)) { const d = D.DISC[id], ks = Object.keys(d.mods || {}); if (ks.length === 1 && /^\D*\+?(\d+)/.test(d.text) && !['bank', 'cadastre', 'police'].includes(id)) eq(num(d.text, /(\d+)/), d.mods[ks[0]], `открытие «${d.name}»: число на карте`); }
    eq(num(D.DISC.bank.text, /за каждые (\d+)🪙/), R.savingsStep, 'Банк: шаг сбережений');
    eq(num(D.DISC.cadastre.text, /до \+(\d+)🪙/), R.provCap + D.DISC.cadastre.mods.provCapPlus, 'Кадастр: новый потолок'); eq(num(D.DISC.cadastre.text, /а не до \+(\d+)🪙/), R.provCap, 'Кадастр: обычный потолок');
    const run = async (id, f, houses = ['tA', 'tB']) => { const S = mk(houses), [a, b] = S.players; a.disc = [id]; await f(S, a, b); };
    await run('route', async (S, a) => eq(await dawn(S, a), 2, 'Торговый путь: +2🪙 в начале хода'));
    await run('mint', async (S, a) => eq(await dawn(S, a), 4, 'Монетный двор: +4🪙 в начале хода'));
    await run('bank', async (S, a) => { a.gold = 12; eq(await dawn(S, a), 2, 'Банк: +1🪙 за каждые 5🪙'); });
    await run('tools', async (S, a) => { est(S, a, 'bakery'); eq((await gains(S, a, D.ESTATES.bakery.n[0]))[0], D.ESTATES.bakery.inc + 1, 'Инструменты: Ремесло +1🪙'); });
    await run('trails', async (S, a, b) => { est(S, a, 'den'); b.gold = 10; eq((await gains(S, b, D.ESTATES.den.n[0]))[0], D.ESTATES.den.inc + 1, 'Тропы: Набег +1🪙'); });
    await run('irrig', async (S, a) => { est(S, a, 'field'); eq((await gains(S, a, D.ESTATES.field.n[0]))[0], 2 * D.ESTATES.field.inc, 'Орошение: Земля срабатывает дважды'); });
    await run('works', async (S, a, b) => { est(S, a, 'bakery'); eq((await gains(S, b, D.ESTATES.bakery.n[0]))[0], D.ESTATES.bakery.inc, 'Мануфактура: Ремесло в чужой ход'); });
    await run('fleet', async (S, a, b) => { est(S, a, 'den'); const g = await gains(S, a, D.ESTATES.den.n[0]); eq(g[0], D.ESTATES.den.inc, 'Флот: свой Набег на своём броске'); eq(g[1], 0, 'Флот: платит банк'); });
    await run('heraldry', async (S, a) => eq(E.banCost(S, a, 'fuller').total, D.BAN.fuller.cost - 1, 'Геральдика: знамя на 1🪙 дешевле'));
    await run('diplo', async (S, a) => eq(E.banCost(S, a, 'fuller').total, D.BAN.fuller.cost - 3, 'Дипломатия: знамя на 3🪙 дешевле'));
    await run('guild', async (S, a) => eq(E.marketPrice(S, a, 5), 4, 'Гильдия: рынок на 1🪙 дешевле'));
    await run('paper', async (S, a) => eq(E.handSize(S, a), R.hand + 1, 'Бумага: +1 карта'));
    await run('print', async (S, a) => eq(E.handSize(S, a), R.hand + 2, 'Книгопечатание: +2 карты'));
    await run('lens', async (S, a) => { let rq = null; ans = (q) => (q.type === 'adjust' ? ((rq = rq || q), null) : null); await E.roll(S, a, 2); ans = null; eq(rq && rq.rerolls, 1, 'Линзы: переброс'); });
    await run('powder', async (S, a, b) => eq(E.siegeOdds(S, a, b, 0).A, E.sym(S, a, 'war') + 2, 'Порох: нападение +2⚔️'));
    await run('cipher', async (S, a, b) => eq(E.spyInfo(S, a, b, 0).A, E.sym(S, a, 'int') + 2, 'Шифр: шпионаж +2🔗'));
    await run('masonry', async (S, a) => eq(E.walls(S, a), R.baseWalls + 3, 'Каменная кладка: 🧱 +3'));
    await run('cadastre', async (S, a) => eq(E.provCapOf(a), R.provCap + 2, 'Кадастр: потолок бонуса провинции +2'));
    await run('toll', async (S, a, b) => { S.cur = 1; b.turn.rolled = true; b.gold = 20; S.estateRow[0] = 'bakery'; const ga = a.gold; await E.buy(S, b, 'estate', 0); eq(a.gold - ga, 1, 'Мытня: соперник купил — 1🪙 вам'); eq(b.gold, 20 - E.marketPrice(S, b, D.ESTATES.bakery.cost) - 1, 'Мытня: у покупателя −1🪙'); });
    await run('post', async (S, a) => { a.turn.rolled = true; a.gold = 60; S.estateRow = ['bakery', 'field', 'shop']; const r = []; for (let k = 0; k < 3; k++) r.push((await E.buy(S, a, 'estate', 0)).ok); eq(r.join(), 'true,true,false', 'Почта: одна покупка без действия + действие'); });
    await run('academy', async (S, a) => { a.hand = ['spicer']; a.deck = ['tax', 'tax']; const g = a.gold; await E.play(S, a, 0); eq(a.gold - g, 2 + E.R11.ROLE_ALLY.merchant[0][1], 'Академия: первая карта — со свитой'); });
    await run('army', async (S, a) => { let q0 = null; ans = (q) => (q.type === 'freeSiege' ? ((q0 = q), null) : null); await E.startOfTurn(S, a); ans = null; eq(q0 && q0.bonus, 3, 'Регулярная армия: нападение +3⚔️'); eq(q0 && q0.fee, num(D.DISC.army.text, /отдайте ему (\d+)🪙/), 'Регулярная армия: проиграли — отдайте 3🪙'); });
  }

  // B5. Общие правила: цель по длине партии и наборам, содержание знамён, конец партии
  { const g = (mods) => E.newGame({ seed: 2, modules: mods, players: [{ house: 'deer' }, { house: 'owl' }], first: 0 });
    const goalOf = (desc) => [num(desc, /(\d+) вассалов/), num(desc, /(\d+) лорда/), num(desc, /(\d+) великих лорда/)].map(n => (isNaN(n) ? 0 : n)).join();
    for (const L of Object.values(D.LENGTHS)) { const S = g(L.mods); eq(['v', 'l', 'g'].map(t => E.needOf(S, t)).join(), goalOf(L.desc), `${L.name} партия: цель`); }
    for (const P of Object.values(D.PRESETS)) { const S = g(P.modules); eq(['v', 'l', 'g'].map(t => E.needOf(S, t)).join(), goalOf(P.desc), `набор «${P.name}»: цель`); }
    const pick = (t) => Object.keys(D.BAN).find(id => D.BAN[id].tier === t && !D.BAN[id].off && !D.BAN[id].heir && !D.BAN[id].black);
    for (const t of ['v', 'l', 'g']) ok(Object.values(D.BAN).filter(b => b.tier === t).every(b => b.upkeep === { v: R.vassalUpkeep, l: R.lordUpkeep, g: R.greatUpkeep }[t]), `содержание — одно на ступень (${t})`);
    const p0 = mk().players[0];
    eq(num(D.LENGTHS.short.desc, /каждый — (\d+)🪙 содержания/), E.upkeepCost(p0, pick('v')), 'Короткая: содержание вассала');
    eq(num(D.LENGTHS.medium.desc, /лорд (\d+)🪙/), E.upkeepCost(p0, pick('l')), 'Средняя: содержание лорда');
    eq(num(D.LENGTHS.long.desc, /Великий лорд — (\d+)🪙/), E.upkeepCost(p0, pick('g')), 'Длинная: содержание великого лорда');
    // конец партии: круг доигрывается; цель у нескольких — больше золота; кто к концу круга цель потерял — не побеждает
    const V = Object.keys(D.BAN).filter(id => D.BAN[id].tier === 'v' && !D.BAN[id].off && !D.BAN[id].heir && !D.BAN[id].black);
    { const S = mk(['tA', 'tB'], VIS), [a, b] = S.players; a.vassals = V.slice(0, R.needV); b.vassals = V.slice(R.needV, 2 * R.needV); a.gold = 5; b.gold = 50;
      S.finishers = [0]; S.cur = 1; b.turn.rolled = true; await T.afterTurn(S, b); eq(S.winner, 1, 'конец круга: цель у обоих — побеждает тот, у кого больше золота'); }
    { const S = mk(['tA', 'tB'], VIS), [a, b] = S.players; a.vassals = V.slice(0, R.needV - 1); b.vassals = V.slice(R.needV, R.needV + 2);
      S.finishers = [0]; S.cur = 1; b.turn.rolled = true; await T.afterTurn(S, b); ok(S.winner === null && !(S.finishers || []).length, 'конец круга: цель потеряна — партия продолжается'); }
    { const S = mk(['tA', 'tB'], VIS), [a, b] = S.players; a.vassals = V.slice(0, R.needV); S.finishers = [0]; S.cur = 0; a.turn.rolled = true; await T.afterTurn(S, a);
      ok(S.winner === null && S.cur === 1, 'цель выполнена — круг доигрывается (ход соперника)'); }
  }

  for (const k in part) console.log(`${k}: ${part[k][0]} прошли, ${part[k][1]} не прошли`);
  console.log(`ИТОГ: ${passes} проверок прошли, ${fails} не прошли`);
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); console.log(`ИТОГ: ${passes} проверок прошли, ${fails + 1} не прошли`); process.exit(1); });
