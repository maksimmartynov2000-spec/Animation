// ===================== КАРКАС 11.0 =====================
// Карты описываются данными, текст и значки собираются из этих данных — основа будущего конструктора карт.
//   OPS        — все эффекты карт и их параметры (проверка карт и поля конструктора)
//   EVENTS     — триггеры: «вы/соперник купили карту», «бросили кубики», «в начале хода»… (замыслы, беды, аномалии, открытия)
//   DICE       — условия двух кубиков: дубль, оба чётные, оба нечётные, соседние числа
//   ROLE_ALLY  — свита по ролям: один эффект на роль (включается правилом roleAlly в очереди 1)
//   validate() — проверка всех карт: эффекты, параметры, триггеры
// Триггер на карте: on: { ev: 'oppBuy', what: 'court' }, fx: [[...]], once: true — сработал и ушёл (замысел).
// Подробно — src/V11.md.
const RULES11 = (() => {
  // параметры эффекта: n — число, n? — необязательное число, sym — значок направления, card — карта двора,
  // etype — вид владения, spyfx — что даёт удачный шпионаж, flag? — особая цель разрушения
  const OPS = {
    gold: 'n', draw: 'n', temp: 'sym n', buys: 'n', estateBuys: 'n', discount: 'n', regDiscount: 'n', reroll: 'n', fairCourt: 'n',
    goldIfFaith: 'n', goldPerCraft: 'n n?', goldPerRaid: 'n n?', goldPerLand: 'n n?', goldPerProv: 'n n?', goldPerSym: 'sym n n?',
    goldPerBanner: 'n', envyGold: 'n', goldPerSin: 'n', goldPerEstate: 'n', goldPerPlay: 'n', goldPerRole: 'n', goldPerCapture: 'n n', perPlayed: 'card n', stageGold: 'n',
    drawPerStage: 'n', drawPerSym: 'sym n', siege: 'n', raze: 'n n? flag?', spy: 'n spyfx n?', ambush: 'n', levy: 'n', forage: 'sym n', board: 'n',
    fire: 'etype', landUp: 'n', sleep: 'n', raidNow: 'n?', truce: 'n?', trash: 'n', trashGold: 'n n',
    siegeGold: 'n', spyGold: 'n', again: '', ruinBought: '', trashDiscard: 'n',
    hex: 'curse',
    echo: '', fetchOne: '', snatch: '', shield: '', ownRoll: '', swapEstate: '', swapHand: '', unseat: '',
  };
  const SPYFX = ['steal', 'sabotage', 'estate', 'poach', 'distract', 'lock', 'tax', 'riot', 'arson', 'denounce', 'slander', 'feast', 'handCard', 'grab', 'burn'];
  const ETYPES = ['land', 'craft', 'raid'];
  const SYMS = ['trade', 'sci', 'war', 'int', 'faith'];

  // события. Свои: срабатывают от действий владельца карты; opp* — от действий соперника.
  // Номер круга — условие n у turnStart («на 6-м круге»). reveal подключается в очереди 4 (беды).
  const EVENTS = {
    turnStart: 'В начале вашего хода, после содержания',
    turnEnd: 'В конце вашего хода',
    roll: 'Вы бросили кубики',
    anyRoll: 'Любой игрок бросил кубики',
    oppRoll: 'Соперник бросил кубики',
    buy: 'Вы купили',
    oppBuy: 'Соперник купил',
    hire: 'Вы наняли знамя',
    oppHire: 'Соперник нанял знамя',
    rite: 'Вы провели обряд',
    oppRite: 'Соперник провёл обряд',
    reveal: 'На рынке открылась карта',
  };
  const OPP = { oppRoll: 'roll', oppBuy: 'buy', oppHire: 'hire', oppRite: 'rite' };
  const WHAT = { court: 'карту двора', estate: 'владение', bad: 'проклятие', sin: 'грех' };
  const ETNAME = { land: '🟦 Землю', craft: '🟩 Ремесло', raid: '🟥 Набег' };
  const DICE = { dbl: 'выпал дубль', even: 'оба кубика чётные', odd: 'оба кубика нечётные', adj: 'на кубиках соседние числа' };

  // условие двух кубиков; на одном кубике ни одно из них не выполняется
  function diceOk(cond, vals) {
    if (Array.isArray(cond)) return cond.some(c => diceOk(c, vals)); // 11.2: список условий — подходит любое
    if (!vals || vals.length !== 2) return false;
    const [a, b] = vals;
    switch (cond) {
      case 'dbl': return a === b;
      case 'even': return a % 2 === 0 && b % 2 === 0;
      case 'odd': return a % 2 === 1 && b % 2 === 1;
      case 'adj': return Math.abs(a - b) === 1;
    }
    return false;
  }
  // подходит ли событие триггеру: ev — что случилось, mine — это сделал владелец карты (или событие ничьё), ctx — подробности
  function match(on, ev, mine, ctx = {}) {
    if (!on) return false;
    if (on.ev === 'anyRoll') { if (ev !== 'roll') return false; } // и свой бросок, и соперника (решение владельца, очередь 2)
    else if (OPP[on.ev]) { if (OPP[on.ev] !== ev || mine !== false) return false; }
    else if (on.ev !== ev || mine === false) return false;
    if (on.what && ctx.what !== on.what) return false;
    if (on.etype && ctx.etype !== on.etype) return false; // 11.2: вид владения (Аббат Освин — 🟦 Земля)
    // условие броска: дубль / чётные / нечётные / соседние или сумма — подходит любое из указанных
    if (on.dice || on.sum) {
      const tot = ctx.total != null ? ctx.total : (ctx.vals || []).reduce((t, v) => t + v, 0);
      if (!((on.dice && !(on.dice === 'dbl' && ctx.noDbl) && diceOk(ctx.noDbl && Array.isArray(on.dice) ? on.dice.filter(c => c !== 'dbl') : on.dice, ctx.vals)) || (on.sum && on.sum.includes(tot)))) return false;
    }
    if (on.n && ctx.round !== on.n) return false;
    return true;
  }
  function trigText(on) {
    if (!on) return '';
    let t = EVENTS[on.ev] || on.ev;
    if ((on.ev === 'buy' || on.ev === 'oppBuy')) t += ' ' + (on.etype ? ETNAME[on.etype] : WHAT[on.what] || 'что-то на рынке');
    if (on.dice || on.sum) t += ': ' + [on.dice ? [].concat(on.dice).map(x => DICE[x]).join(' или ') : '', on.sum ? `выпало ${on.sum.join(' или ')}` : ''].filter(Boolean).join(' или ');
    if (on.n) t = `На ${on.n}-м круге, в начале вашего хода`;
    return t;
  }
  // коротко — для угла карты и плашки замысла: «дубль», «соперник купил владение»
  const SHORT_EV = { anyRoll: 'любой бросок', roll: 'ваш бросок', oppRoll: 'бросок соперника', buy: 'вы купили', oppBuy: 'соперник купил' };
  function trigShort(on) {
    if (!on) return '';
    if (on.dice || on.sum) {
      const c = [on.dice ? [].concat(on.dice).map(x => DICE_SHORT[x]).join(' или ') : '', on.sum ? `выпало ${on.sum.join(' или ')}` : ''].filter(Boolean).join(' или ');
      return SHORT_EV[on.ev] ? `${SHORT_EV[on.ev]}: ${c}` : c;
    }
    if (on.ev === 'buy' || on.ev === 'oppBuy') return `${SHORT_EV[on.ev]} ${on.etype ? ETNAME[on.etype] : WHAT[on.what] || 'что-то'}`;
    return trigText(on).toLowerCase();
  }
  const DICE_SHORT = { dbl: 'дубль', even: 'оба чётные', odd: 'оба нечётные', adj: 'соседние числа' };
  // вероятность условия на одном броске двух кубиков (для ботов и подсказок)
  function rollChance(on) {
    if (!on || !(on.dice || on.sum)) return 0;
    let k = 0;
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if ((on.dice && diceOk(on.dice, [a, b])) || (on.sum && on.sum.includes(a + b))) k++;
    return k / 36;
  }

  // свита по ролям (решение владельца: один эффект на роль; усиленная — дважды)
  const ROLE_ALLY = {
    scholar: [['draw', 1]],      // учёные: +1 карта
    merchant: [['gold', 2]],     // купцы: +2🪙
    knight: [['siegeGold', 1]],  // рыцари: +1🪙 к каждой удачной осаде в этот ход
    spy: [['spyGold', 1]],       // шпионы: +1🪙 к каждому удачному шпионажу в этот ход
    priest: [['again']],         // жрецы: первый эффект карты — ещё раз
  };

  // проверка одного эффекта: ошибки — строками
  function checkOp(op, D) {
    if (!Array.isArray(op) || typeof op[0] !== 'string') return ['эффект не массив'];
    const spec = OPS[op[0]];
    if (spec === undefined) return [`неизвестный эффект «${op[0]}»`];
    const ps = spec ? spec.split(' ') : [], args = op.slice(1), out = [];
    const need = ps.filter(x => !x.endsWith('?')).length;
    if (args.length < need || args.length > ps.length) out.push(`«${op[0]}»: параметров ${args.length}, нужно ${need === ps.length ? need : `${need}–${ps.length}`}`);
    ps.forEach((t, i) => {
      const v = args[i], opt = t.endsWith('?'), k = t.replace('?', '');
      if (v === undefined || (opt && v === null)) return;
      const ok = k === 'n' ? Number.isFinite(v) : k === 'sym' ? SYMS.includes(v) : k === 'card' ? !!(D && D.COURT[v]) : k === 'etype' ? ETYPES.includes(v) : k === 'curse' ? !!(D && D.ESTATES[v] && D.ESTATES[v].bad)
        : k === 'spyfx' ? SPYFX.includes(v) : k === 'flag' ? typeof v === 'string' : true;
      if (!ok) out.push(`«${op[0]}»: параметр ${i + 1} (${k}) = ${JSON.stringify(v)}`);
    });
    return out;
  }
  function checkTrig(on) {
    if (!on) return [];
    const out = [];
    if (!EVENTS[on.ev]) out.push(`неизвестное событие «${on.ev}»`);
    if (on.what && !WHAT[on.what]) out.push(`неизвестное «что купили»: ${on.what}`);
    if (on.dice && ![].concat(on.dice).every(x => DICE[x])) out.push(`неизвестное условие кубиков: ${on.dice}`);
    if (on.etype && !ETYPES.includes(on.etype)) out.push(`неизвестный вид владения: ${on.etype}`);
    if (on.sum && !(Array.isArray(on.sum) && on.sum.every(x => Number.isInteger(x) && x >= 1 && x <= 12))) out.push('сумма кубиков — список чисел 1–12');
    return out;
  }
  // проверка всех карт: [{ where, problem }]
  function validate(D) {
    const bad = [];
    const fx = (list, where) => { for (const op of list || []) for (const pr of checkOp(op, D)) bad.push({ where, problem: pr }); };
    const trig = (on, where) => { for (const pr of checkTrig(on)) bad.push({ where, problem: pr }); };
    for (const [id, c] of Object.entries(D.COURT)) { fx(c.fx, `двор ${id}`); fx(c.ally, `свита ${id}`); fx(c.pfx, `замысел ${id}`); trig(c.on, `двор ${id}`); trig(c.pon, `замысел ${id}`); if (c.plot === 'on' && !c.pon) bad.push({ where: `замысел ${id}`, problem: 'нет условия pon' }); }
    for (const [id, f] of Object.entries(D.FAITHS)) fx(f.rite && f.rite.fx, `обряд ${id}`);
    for (const [id, b] of Object.entries(D.BAN)) { fx(b.take, `награда ${id}`); trig(b.on, `знамя ${id}`); fx(b.on && b.fx, `знамя ${id}`); }
    for (const [id, e] of Object.entries(D.ESTATES)) { trig(e.on, `владение ${id}`); fx(e.on && e.fx, `владение ${id}`); }
    for (const [r, list] of Object.entries(ROLE_ALLY)) { if (!D.ROLES[r]) bad.push({ where: `свита роли ${r}`, problem: 'нет такой роли' }); fx(list, `свита роли ${r}`); }
    return bad;
  }
  return { OPS, SPYFX, ETYPES, EVENTS, OPP, WHAT, DICE, DICE_SHORT, ROLE_ALLY, diceOk, match, trigText, trigShort, rollChance, checkOp, checkTrig, validate };
})();
if (typeof module !== 'undefined') module.exports = RULES11;
