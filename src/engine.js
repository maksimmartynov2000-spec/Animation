// ===================== ДВИЖОК «ПРЕТЕНДЕНТЫ» (v2) =====================
const Engine = (() => {
  const D = (typeof DATA !== 'undefined') ? DATA : require('./data.js');
  const R11 = (typeof RULES11 !== 'undefined') ? RULES11 : require('./rules11.js'); // каркас 11.0: триггеры, свита ролей, проверка карт
  const R = D.RULES;
  const SYMS = D.SYMS;

  let HOOKS = {};
  function setHooks(h) { HOOKS = h || {}; }
  const CAP = (x) => (R.courtCapOff ? Infinity : x); // «макс.» на разовых картах двора
  // S.sim — партия-«прикидка» сильного бота: без событий, журнала и пауз
  // 11.4.1: ошибка в подсказке или анимации экрана не должна обрывать ход — сообщаем о ней отдельно, партия идёт дальше
  function emit(S, type, data) { if (S.players) goldTrack(S); if (HOOKS.event && !S.sim) { try { HOOKS.event(S, type, data); } catch (e) { setTimeout(() => { throw e; }, 0); } } }
  // 11.3: золото, полученное за ход, — у того, чей ход (условие Алчности); считается при каждой записи журнала и каждом событии
  function goldTrack(S) { const c = S.players[S.cur]; if (c && c.turn && c.turn.gLast != null) { if (c.gold > c.turn.gLast) c.turn.gain = (c.turn.gain || 0) + c.gold - c.turn.gLast; c.turn.gLast = c.gold; } }
  // ---------- 11.0: триггеры (замыслы, беды, аномалии, открытия) ----------
  // источники: замыслы игроков с полем on, владения и знамёна с on в данных, S.trig — общие (аномалии, открытия, тесты)
  function listeners(S) {
    const out = [];
    for (const p of S.players) {
      for (const pl of p.plots || []) if (pl.on) out.push({ p, on: pl.on, fx: pl.fx || (D.COURT[pl.id] || {}).pfx, once: pl.once !== false, name: (D.COURT[pl.id] || {}).name, plot: pl, drop: () => { const k = p.plots.indexOf(pl); if (k >= 0) p.plots.splice(k, 1); } });
      for (const e of p.estates) { const d = D.ESTATES[e.id]; if (d && d.on && !e.ruined) out.push({ p, on: d.on, fx: d.fx, name: d.name }); }
      for (const id of [...p.vassals, ...p.lords, ...p.greats, ...(p.wand || [])]) { const b = D.BAN[id]; if (b && b.on && id !== (p.distracted && p.distracted.id)) out.push({ p, on: b.on, fx: b.fx, name: b.name }); } // 11.2: и странники
    }
    for (const t of S.trig || []) { const p = S.players[t.pi]; if (t.anom && !anomOn(S)) continue; /* 11.19: срок аномалии вышел */ if (p) out.push({ p, on: t.on, fx: t.fx, once: !!t.once, name: t.name, drop: () => { const k = S.trig.indexOf(t); if (k >= 0) S.trig.splice(k, 1); } }); }
    return out;
  }
  // событие ev от игрока ctx.p (или ничьё): срабатывают подходящие триггеры — свои и «соперник …»
  async function fire(S, ev, ctx = {}) {
    if (S.winner !== null || (S.fireDepth || 0) > 2) return;
    // ctx.own — бросок «только для вас» (Астролябия): соперников он не касается
    const hits = listeners(S).filter(l => (!ctx.own || l.p === ctx.p) && R11.match(l.on, ev, ctx.p ? ctx.p === l.p : null, { ...ctx, round: ctx.round != null ? ctx.round : S.round }));
    if (!hits.length) return;
    S.fireDepth = (S.fireDepth || 0) + 1;
    try {
      for (const l of hits) {
        if (S.winner !== null) break;
        if (l.drop && l.once) l.drop();
        // замысел игрока: открывается, срабатывает и уходит в сброс; бьёт по тому, кто его запустил (бросил, купил)
        if (l.plot) { await resolvePlot(S, l.p, l.plot, ctx.p && ctx.p !== l.p ? ctx.p : null, ctx); continue; }
        log(S, `⚡ ${nm(l.p)}: ${l.name ? `«${l.name}» — ` : ''}${R11.trigText(l.on).replace(/^./, (x) => x.toLowerCase())}`, l.p.i, 'plot');
        emit(S, 'trig', { p: l.p.i, ev, name: l.name || '' });
        await applyFx(S, l.p, l.fx || [], { trig: ev, active: ctx.p && ctx.p !== l.p ? ctx.p : null, ev: ctx });
      }
    } finally { S.fireDepth--; }
  }
  // свита карты: в 11.0 (правило roleAlly) — общая для роли, иначе своя у карты
  const allyOf = (c) => (R.roleAlly && c && c.role && R11.ROLE_ALLY[c.role]) || (c && c.ally) || null;
  // карта двора досталась игроку: в 11.0 (правило gainTo: 'deck') — замешивается в колоду, иначе — в сброс
  function gainCourt(S, p, id) { if (R.gainTo === 'deck') { p.deck.push(id); shuffle(S, p.deck); } else p.discard.push(id); }
  // 11.3: условия грехов — золото, полученное за ход (Алчность), и «соперник забрал ваше золото или разрушил владение» (Гнев).
  // Считаем по разнице между записями журнала: у того, чей ход, — прирост золота; у остальных — потеря золота или целого владения от чужого действия
  const HARM_KINDS = { steal: 1, win: 1, siege: 1 };
  function trackLog(S, pi, kind) {
    goldTrack(S);
    for (const q of S.players || []) {
      const e = (q.estates || []).filter(x => !x.ruined).length;
      if (q.hG != null && pi != null && pi !== q.i && HARM_KINDS[kind] && (q.gold < q.hG || e < q.hE)) q.wronged = true;
      q.hG = q.gold; q.hE = e;
    }
  }
  function log(S, text, pi = null, kind = '') {
    if (S.players) trackLog(S, pi, kind);
    if (S.sim) return;
    S.log.push({ r: S.round, t: text, p: pi, k: kind });
    if (S.log.length > 500) S.log.shift();
    emit(S, 'log', { text, pi, kind });
  }
  async function pause(S, what) { if (HOOKS.delay && !S.sim) await HOOKS.delay(S, what); }

  // ---------- случайность (воспроизводимая) ----------
  function rnd(S) {
    S.seed = (S.seed + 0x6D2B79F5) | 0;
    let t = S.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function shuffle(S, a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(S) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const d6 = (S) => 1 + Math.floor(rnd(S) * 6);
  const rollVals = (S, n) => n === 2 ? [d6(S), d6(S)] : [d6(S)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sum = (a) => a.reduce((s, x) => s + x, 0);

  // ---------- справочные функции ----------
  const ES = (e) => D.ESTATES[typeof e === 'string' ? e : e.id];
  const BD = (id) => D.BAN[id];
  const allBans = (p) => p.vassals.concat(p.lords, p.greats);
  const regCount = (p) => p.vassals.length + p.lords.length + p.greats.length;
  const TIERS = ['v', 'l', 'g'];
  const tierList = (p, t) => (t === 'v' ? p.vassals : t === 'l' ? p.lords : t === 'w' ? (p.wand = p.wand || []) : p.greats);
  const wandOf = (p) => (p && p.wand) || []; // 11.2: странники игрока — не знамёна цели, но свойства и содержание как у знамён
  const opps = (S, p) => S.players.filter(q => q !== p);
  // v2: эффекты «у соперника» не растут с числом игроков. Набег срабатывает в ход любого другого игрока (RULES.raidNeighbor — старый вариант: только того, кто ходит перед вами);
  // «взять у соперника» — у самого богатого из подходящих (при равенстве — ближайшего по ходу)
  const prevOf = (S, p) => S.players[(p.i - 1 + S.players.length) % S.players.length];
  function richest(S, p, pred) {
    let best = null; const N = S.players.length;
    for (let k = 1; k < N; k++) { const o = S.players[(p.i + k) % N]; if (pred && !pred(o)) continue; if (!best || o.gold > best.gold) best = o; }
    return best;
  }
  const rivals = (S, p, pred) => R.oneRival === false ? opps(S, p).filter(o => !pred || pred(o)) : [richest(S, p, pred)].filter(Boolean);
  const nm = (p) => `${D.HOUSES[p.house].sigil} ${p.name}`;
  // падежи названий Домов — из данных: «Змеи» → «Змей», «Олени (вы)» → «Оленей (вы)», «Змеям»
  const youOf = (p) => (/ \(вы\)$/.test(p.name) ? ' (вы)' : '');
  const nmG = (p) => `${D.HOUSES[p.house].sigil} ${D.HOUSES[p.house].gen}${youOf(p)}`;
  const nmD = (p) => `${D.HOUSES[p.house].sigil} ${D.HOUSES[p.house].dat}${youOf(p)}`;
  const short = (p) => D.HOUSES[p.house].short;
  const shortG = (p) => D.HOUSES[p.house].gen;
  // дописать итог к строке журнала, если после неё ничего не добавилось; иначе — отдельной строкой
  function logAppend(S, entry, tail, pi, kind) {
    if (S.sim || !entry) return;
    const last = S.log[S.log.length - 1];
    if (last === entry) { entry.t += tail; emit(S, 'log', { text: entry.t, pi, kind, edit: true }); }
    else log(S, `   итог: ${tail.replace(/^[:,]\s*/, '')}`, pi, kind);
  }

  // ---------- модули (части правил, которые можно выключить) ----------
  // S.mod нет (старые сохранения) — значит включено всё
  const OFF11 = new Set(R.off11 || []); // 11.0: модули, которых больше нет (Придворные, Твердыни)
  const on = (S, k) => !OFF11.has(k) && (!S.mod || S.mod[k] !== false);
  // v10.25: бросок «🔗 против стражи» — общий для Шпионажа и Бед; защита (🧱 Стены, щит, Хельга) — при Осадах, Шпионаже или Бедах
  const spyOn = (S) => on(S, 'spy') || on(S, 'bad');
  const fightOn = (S) => on(S, 'sieges') || spyOn(S);
  const wandOn = (S) => on(S, 'wand') && !!S.wDeck; // 11.2: странники; в партиях до 11.2 колоды странников нет
  // сколько знамён яруса нужно для победы: вассалы — всегда, лорды и великие — если включён их модуль
  const needOf = (S, t) => (t === 'v' ? R.needV + (AR(S, 'needV') || 0) : t === 'l' ? (on(S, 'lords') ? R.needL : 0) : (on(S, 'great') ? R.needG : 0));
  const goal = (S) => needOf(S, 'v') + needOf(S, 'l') + needOf(S, 'g');
  // сколько знамён не хватает до цели; чудо «Небесный стяг» (ритуал «Святое знамя») закрывает одно — того уровня, которого нет
  const goalShort = (S, p) => TIERS.reduce((s, t) => s + Math.max(0, needOf(S, t) - tierList(p, t).length), 0);
  const meetsGoal = (S, p) => goalShort(S, p) <= (miracleOn(p, 'goalMinus') ? 1 : 0);
  const rowOf = (S, t) => (t === 'v' ? S.vRow : t === 'l' ? S.lRow : t === 'w' ? S.wRow : S.gRow);
  const deckOf = (S, t) => (t === 'v' ? S.vDeck : t === 'l' ? S.lDeck : t === 'w' ? S.wDeck : S.gDeck);
  // карта нужна модулю: needs 'a|b' — достаточно любого из них; знамёна лордов и великих — только со своим модулем
  const cardOn = (S, kind, id) => {
    const k = D.NEEDS && D.NEEDS[kind] && D.NEEDS[kind][id];
    if (k && !k.split('|').some(x => x.split('&').every(y => on(S, y)))) return false;
    if ((kind === 'court' && D.COURT[id] && D.COURT[id].off) || (kind === 'estate' && D.ESTATES[id] && D.ESTATES[id].off)) return false; // 11.8: убрана в наборе конструктора
    if (kind === 'ban') { const t = D.BAN[id] && D.BAN[id].tier; if (D.BAN[id] && D.BAN[id].off) return false; /* 11.2: убранные и отложенные */ if (t === 'l' && !on(S, 'lords')) return false; if (t === 'g' && !on(S, 'great')) return false; if (t === 'w' && !wandOn(S)) return false; }
    return true;
  };
  const houseOn = (S, h) => cardOn(S, 'house', h);
  // 11.7: аномалия партии (одна на партию) и её правило; открытия игрока
  const anomOf = (S) => (S && S.anom && D.ANOM && D.ANOM[S.anom]) || null;
  // 11.19: у части аномалий срок — первые a.to кругов (свойства и правило); потом аномалия гаснет
  const anomOn = (S) => { const a = anomOf(S); return !!a && (!a.to || S.round <= a.to); };
  const anomLeft = (S) => { const a = anomOf(S); return a && a.to ? Math.max(0, a.to - S.round + 1) : null; }; // сколько кругов ещё (с текущим); null — вся партия
  const AR = (S, k) => { const a = anomOf(S); return a && a.rule && anomOn(S) ? a.rule[k] : undefined; };
  const discOf = (p) => ((p && p.disc) || []).filter(id => D.DISC && D.DISC[id]);
  const discRounds = (S) => AR(S, 'discAt') || R.discAt || [6, 9];
  const provCapOf = (q) => (R.provCap || 0) + discOf(q).reduce((t, id) => t + ((D.DISC[id].mods || {}).provCapPlus || 0), 0); // Кадастр
  const truceNow = (S) => !!AR(S, 'truce'); // Королевский мир (11.19: срок — у аномалии, to)
  // вера действует, если включён модуль и на столе нет проклятия «Проклятая реликвия»
  const faithsOf = (S, p) => (on(S, 'faith') ? (p.faiths || []) : []);
  // запрет на один ход (Куртизанка, Клевета): p.turn.curse — ключ → 1, снимается в конце хода
  const isCursed = (p, id) => !!(p.turn && p.turn.curse && p.turn.curse[id]);
  // 11.3: беда (проклятие или козни) бьёт один раз; запреты «в следующий ход» лежат в p.bedaNext и в начале хода переходят в p.turn.curse
  const cursed = (p, key) => isCursed(p, key);
  // 11.3: грех — обычная карта двора: ваш, пока лежит в колоде, руке, сбросе или сыгран; key — поле sin у карты
  const SIN_ZONES = ['deck', 'hand', 'discard', 'inPlay'];
  const sinsOf = (p) => { const out = []; if (p) for (const z of SIN_ZONES) for (const id of p[z] || []) if (D.COURT[id] && D.COURT[id].sin) out.push(id); return out; };
  // 11.4: чудо «Порок во благо» (Алая Чаша) — наказания ваших грехов не действуют
  const sinned = (p, key) => !!p && SIN_ZONES.some(z => (p[z] || []).some(id => D.COURT[id] && D.COURT[id].sin === key)) && !miracleOn(p, 'sinNoPen') && !banHas(p, 'sinNoPen'); // очередь 12: и Магистр Целестин
  // Владычица Морвена (v10.30): пока она у кого-то из игроков, наказания всех грехов — у всех, и у неё самой — срабатывают дважды (кроме Лени)
  const sinMul = (S) => (S && S.players && S.players.some(q => (mods(S, q).sinDouble || 0) > 0) ? 2 : 1);
  const sinCount = (p) => new Set(sinsOf(p).map(id => D.COURT[id].sin)).size;
  // ритуалы (11.4): у веры один ритуал (id = ключ веры); чудо действует, пока вы в его вере, без Проклятой реликвии
  // и без грехов — кроме веры с sinOk (Алая Чаша) и Магистра Целестина
  const RIT = D.RITUALS || {};
  const miraclesOf = (p) => ((p && p.miracles) || []).filter(id => RIT[id] && (p.faiths || []).includes(RIT[id].faith));
  // свойство со знамён игрока без учёта отвлечённого лорда (Куртизанка) — для правил, которые нельзя брать из mods(): там чудеса
  const banHas = (p, key) => !!p && allBans(p).some(id => id !== (p.distracted && p.distracted.id) && (D.BAN[id].mods || {})[key]);
  const sinSafe = (p) => banHas(p, 'sinSafe'); // Магистр Целестин: грехи не мешают ритуалам и чудесам
  const sinOkFaith = (f) => !!(D.FAITHS[f] && D.FAITHS[f].sinOk);
  const faithDone = (p, f) => (p.miracles || []).some(id => RIT[id] && RIT[id].faith === f);
  const miraclesOn = (p) => { if (!p || cursed(p, 'relic')) return []; const quiet = sinsOf(p).length && !sinSafe(p); return miraclesOf(p).filter(id => !quiet || sinOkFaith(RIT[id].faith)); };
  const miracleOn = (p, key) => miraclesOn(p).some(id => (RIT[id].miracle.mods || {})[key]);
  const miracleName = (key) => { for (const id in RIT) if ((RIT[id].miracle.mods || {})[key]) return `чудо «${RIT[id].miracle.name}»`; return 'чудо'; };
  // сыгранные в этот ход карты — по порядку розыгрыша (карта уже лежит в сбросе, но для свиты и «за каждую сыгранную» считается здесь)
  const playedOf = (p) => (p.turn && p.turn.played) || p.inPlay || [];
  const rolesPlayed = (p) => new Set(playedOf(p).map(id => (D.COURT[id] || {}).role).filter(Boolean)).size; // 11.9: сколько разных ролей среди сыгранных в этот ход карт
  const faithActive = (S, p) => !cursed(p, 'relic');
  // ступень веры: I — всегда, II — при 🕯3, III — при 🕯5 (на столе и на ход)
  const faithCandles = (S, p) => prod(S, p).faith + ((p.temp && p.temp.faith) || 0);
  const faithStage = (S, p) => { const c = faithCandles(S, p); const up = allBans(p).reduce((t, id) => t + ((D.BAN[id].mods || {}).stageUp || 0), 0); return Math.min(3, 1 + (c >= (R.faithStage2 || 3) ? 1 : 0) + (c >= (R.faithStage3 || 5) ? 1 : 0) + up); };

  // 11.33: свойства Дома; modsOn — те, что действуют только с модулем ({ great: {...} } — с «Великими лордами»)
  function houseMods(S, p) {
    const H = D.HOUSES[p.house], mo = H.modsOn;
    if (!mo) return H.mods;
    const m = Object.assign({}, H.mods);
    for (const k in mo) if (on(S, k)) for (const x in mo[k]) m[x] = (m[x] || 0) + mo[k][x];
    return m;
  }
  function mods(S, p) {
    const m = {};
    const add = (o) => { if (!o) return; for (const k in o) m[k] = (m[k] || 0) + o[k]; };
    add(houseMods(S, p));
    // отвлечённый лорд (Куртизанка) до конца своего хода не действует
    const off = p.distracted && p.distracted.id;
    for (const id of allBans(p)) if (id !== off) add(D.BAN[id].mods);
    for (const id of wandOf(p)) add(D.BAN[id].mods); // 11.2: странники
    for (const e of p.estates) if (!e.ruined) add(D.ESTATES[e.id].mods);
    if (faithsOf(S, p).length && faithActive(S, p)) { const st = faithStage(S, p); for (const f of p.faiths) { const F = D.FAITHS[f]; add(F.mods); if (st >= 2) add(F.mods2); if (st >= 3) add(F.mods3); } }
    for (const id of miraclesOn(p)) add(RIT[id].miracle.mods); // чудеса ритуалов
    // модуль «Придворные»: свойства карт, которые сидят при дворе
    if (on(S, 'seats')) for (const id of p.seats || []) add((D.COURT[id].seat || {}).mods);
    { const a = anomOf(S); if (a && anomOn(S)) add(a.mods); } // 11.7: аномалия — всем (11.19: пока не вышел срок)
    for (const id of discOf(p)) add(D.DISC[id].mods); // 11.7: открытия
    return m;
  }
  // откуда у игрока свойство (Лорд-протектор Эдуард → captureImmune): для подсказок «почему нападать бесполезно»
  function modSources(S, p, key) {
    const out = [];
    const add = (o, name) => { if (o && o[key]) out.push(name); };
    add(houseMods(S, p), D.HOUSES[p.house].name);
    const off = p.distracted && p.distracted.id;
    for (const id of allBans(p)) if (id !== off) add(D.BAN[id].mods, D.BAN[id].name);
    for (const id of wandOf(p)) add(D.BAN[id].mods, D.BAN[id].name);
    for (const e of p.estates) if (!e.ruined) add(D.ESTATES[e.id].mods, D.ESTATES[e.id].name);
    if (faithsOf(S, p).length && faithActive(S, p)) { const st = faithStage(S, p); for (const f of p.faiths) { const F = D.FAITHS[f]; add(F.mods, F.name); if (st >= 2) add(F.mods2, F.name); if (st >= 3) add(F.mods3, F.name); } }
    for (const id of miraclesOn(p)) add(RIT[id].miracle.mods, `Чудо «${RIT[id].miracle.name}»`);
    if (on(S, 'seats')) for (const id of p.seats || []) add((D.COURT[id].seat || {}).mods, D.COURT[id].name);
    { const a = anomOf(S); if (a && anomOn(S)) add(a.mods, `Аномалия «${a.name}»`); }
    for (const id of discOf(p)) add(D.DISC[id].mods, `Открытие «${D.DISC[id].name}»`);
    return [...new Set(out)];
  }
  // сколько свойства даёт каждый источник: [{ name, v }] — для расшифровки дохода «2 · пара +2 · Хаген +1»
  function modParts(S, p, key) {
    const out = [];
    const add = (o, name, k) => { if (o && o[key]) out.push({ name, v: o[key], k }); };
    add(houseMods(S, p), D.HOUSES[p.house].short, 'house:' + p.house);
    const off = p.distracted && p.distracted.id;
    for (const id of allBans(p)) if (id !== off) add(D.BAN[id].mods, D.BAN[id].name, 'ban:' + id);
    for (const id of wandOf(p)) add(D.BAN[id].mods, D.BAN[id].name, 'ban:' + id);
    for (const e of p.estates) if (!e.ruined) add(D.ESTATES[e.id].mods, D.ESTATES[e.id].name, 'est:' + e.uid);
    if (faithsOf(S, p).length && faithActive(S, p)) { const st = faithStage(S, p); for (const f of p.faiths) { const F = D.FAITHS[f], o = {}; for (const x of [F.mods, st >= 2 ? F.mods2 : null, st >= 3 ? F.mods3 : null]) for (const k in x || {}) o[k] = (o[k] || 0) + x[k]; add(o, F.name, 'faith:' + f); } }
    for (const id of miraclesOn(p)) add(RIT[id].miracle.mods, `Чудо «${RIT[id].miracle.name}»`, 'miracle:' + id);
    if (on(S, 'seats')) for (const id of p.seats || []) add((D.COURT[id].seat || {}).mods, D.COURT[id].name, 'seat:' + id);
    { const a = anomOf(S); if (a && anomOn(S)) add(a.mods, a.name, 'anom:' + S.anom); }
    for (const id of discOf(p)) add(D.DISC[id].mods, D.DISC[id].name, 'disc:' + id);
    return out;
  }
  const emptySyms = () => ({ trade: 0, sci: 0, war: 0, int: 0, faith: 0 });
  // значки игрока; src — если передан, туда пишется, откуда каждый значок (для подсказки «откуда ресурс»)
  function prodCalc(S, p, src) {
    const r = emptySyms();
    const add = (s, n, what) => { if (!n) return; r[s] += n; if (src) src.push(Object.assign({ s, n }, what)); };
    const hd = D.HOUSES[p.house].dir; if (hd) add(hd, 1, { k: 'house', id: p.house });          // родное направление Дома
    for (const e of p.estates) { if (e.ruined) continue; const d = ES(e); if (d.sym) add(d.sym, 1, { k: 'estate', id: e.id }); }
    for (const id of allBans(p)) { const b = D.BAN[id]; add(b.dir, 1, { k: 'ban', id }); for (const k in b.prod) add(k, b.prod[k], { k: 'ban', id }); }
    if (on(S, 'seats')) for (const id of p.seats || []) { const pr = (D.COURT[id].seat || {}).prod; for (const k in pr || {}) add(k, pr[k], { k: 'seat', id }); }
    // Бьорн Секира: ⚔️ за ваши Набеги — v10.26: +1 за каждые 2 (raidPer) (свойства знамён читаем прямо — mods() сам зависит от prod через ступень веры)
    // аудит 11.16: отвлечённое Доносом знамя («свойства не действуют») ⚔️ за Набеги не даёт — как и все его свойства в mods()
    for (const id of allBans(p)) { if (id === (p.distracted && p.distracted.id)) continue; const bm = D.BAN[id].mods || {}, rs = bm.raidSym || 0; if (rs) add('war', rs * Math.floor(p.estates.filter(e => !e.ruined && ES(e).t === 'raid').length / (bm.raidPer || 1)), { k: 'raidSym', id }); }
    // чудо «Святая земля» (ритуал «Великая жатва»): каждая ваша Земля — ещё и 🕯
    if (on(S, 'faith') && miracleOn(p, 'landFaith')) add('faith', p.estates.filter(e => !e.ruined && ES(e).t === 'land').length, { k: 'miracle', id: 'grain_a' });
    // ступени веры дают и значки (Пламя Предков II: +2⚔️); ступень считаем по свечам без этих значков
    if (on(S, 'faith') && (p.faiths || []).length && faithActive(S, p)) {
      const c = r.faith + ((p.temp && p.temp.faith) || 0);
      const up = allBans(p).reduce((t, id) => t + ((D.BAN[id].mods || {}).stageUp || 0), 0);
      const st = Math.min(3, 1 + (c >= (R.faithStage2 || 3) ? 1 : 0) + (c >= (R.faithStage3 || 5) ? 1 : 0) + up);
      for (const f of p.faiths) { const F = D.FAITHS[f]; if (!F) continue; for (const [k, pr] of [[2, F.prod2], [3, F.prod3]]) if (st >= k && pr) for (const x in pr) add(x, pr[x], { k: 'faith', id: f, st: k }); }
    }
    return r;
  }
  const prod = (S, p) => prodCalc(S, p, null);
  const prodSources = (S, p) => { const src = []; prodCalc(S, p, src); return src; };
  const sym = (S, p, s) => prod(S, p)[s] + (p.temp[s] || 0);
  function walls(S, p) {
    let w = R.baseWalls || 0;
    for (const e of p.estates) if (!e.ruined) w += ES(e).walls || 0;
    w += mods(S, p).walls || 0;
    if (p.sanctum) w += p.sanctum === true ? 10 : p.sanctum; // v10.26: Святое перемирие — 🧱 Стены +10 до своего следующего хода (true — из сохранения до 10.26)
    return w;
  }
  const handSize = (S, p) => R.hand + (mods(S, p).hand || 0) + (mods(S, p).handBehind && behindLeader(S, p) ? mods(S, p).handBehind : 0) + (R.sciStep ? Math.floor(prod(S, p).sci / R.sciStep) : 0) - (sinned(p, 'gluttony') ? (R.gluttonyHand || 1) * sinMul(S) : 0); // 📜 Знания; грех Чревоугодие — на 1 меньше (с Морвеной — на 2)
  const plotSlots = (S, p) => (on(S, 'plots') ? R.plotSlots + (mods(S, p).plotSlots || 0) : 0);
  // мест при дворе: 2 + 1 за каждого лорда + свойства (Изольда, Леонора, Камергер)
  const seatMax = (S, p) => (on(S, 'seats') ? (R.courtSeats || 2) + (p ? p.lords.length + (mods(S, p).seatSlots || 0) : 0) : 0);
  // предел «Ярмарки» Оленей: напечатанная цена карты двора, которую можно купить без траты действия (Сенешаль поднимает предел)
  const fairLimit = (S, p) => { const m = mods(S, p); return m.freeCheap ? m.freeCheap + (m.fairPlus || 0) : 0; };
  const canSeat = (S, id) => !!(on(S, 'seats') && D.COURT[id] && D.COURT[id].seat);

  // сколько копий каждой беды (проклятия в колоде владений, козни в колоде двора). 11.26: в новой партии — всегда R.badCopies (3);
  // поле S.badN читается для сохранений 11.24–11.25 (там было 1, 2 или 3; нет поля — по 1, как до 11.24)
  const BAD_N = [1, 2, 3], BAD_COPIES = R.badCopies || 3;
  const badCopies = (S) => (S && BAD_N.includes(S.badN) ? S.badN : 1);
  function freshTurn() {
    return { rolled: false, played: [], roles: {}, buysUsed: 0, buys: 0, discount: 0, regDiscount: 0, fairCourt: 0, built: false, rerolls: 0, extraTurn: false, retired: false, fetched: false, curse: {} };
  }

  // ---------- создание партии ----------
  function newGame(opts) {
    const S = {
      v: 2, rv: 11, rq: 4, seed: opts.seed != null ? opts.seed : (Math.random() * 2 ** 31) | 0, gid: Math.random().toString(36).slice(2, 10), uid: 1, round: 1, cur: 0, first: 0,
      log: [], winner: null, lastRoll: null, players: [], turnNo: 0, extraTaken: false, destroyed: [],
    };
    if (opts.cset) S.cset = opts.cset; // 11.8: набор конструктора карт — едет с партией (сохранение, гость по сети)
    S.badN = BAD_COPIES; // 11.26: «Беды» — всегда по 3 копии каждой (настройки 1/2/3 больше нет)
    // opts.modules: массив включённых модулей или объект {модуль: true/false}; нет — включено всё
    const om = opts.modules;
    S.mod = Object.fromEntries(D.MODULE_KEYS.map(k => [k, !(R.off11 || []).includes(k) && (!om ? true : Array.isArray(om) ? om.includes(k) : om[k] !== false)])); // 11.0: Придворные и Твердыни убраны
    opts.players.forEach((po, i) => {
      const H = D.HOUSES[po.house];
      const p = {
        i, house: po.house, name: po.name || H.short, isBot: !!po.isBot, persona: po.persona || 'base', skill: po.skill || 'normal', gold: R.startGold + (H.gold || 0),
        estates: [], vassals: [], lords: [], greats: [], wand: [], heir: null, faiths: [], deck: [], hand: [], discard: [], inPlay: [], plots: [], seats: [], trashed: [], sins: [], ritual: null, miracles: [],
        temp: emptySyms(), turn: freshTurn(),
        stats: { stolen: 0, sieges: 0, captured: 0, lost: 0, rollInc: 0, raidInc: 0, cardGold: 0, startInc: 0, siegeWins: 0, upkeep: 0, released: 0, retired: 0, destroyed: 0 },
      };
      H.estates.forEach(id => p.estates.push({ uid: S.uid++, id }));
      if (H.heir && cardOn(S, 'ban', H.heir)) p.heir = H.heir;
      // модуль «Придворные»: второй фамильный придворный Дома лежит в стартовой колоде
      // 11.0: Придворных нет — оба фамильных придворных Дома лежат в стартовой колоде обычными картами
      const fam2 = (on(S, 'seats') ? [H.courtier2] : [H.courtier, H.courtier2]).filter(id => id && cardOn(S, 'court', id));
      p.deck = shuffle(S, [...Array(R.startTax).fill('tax'), ...H.deck, ...fam2]);
      if (on(S, 'seats') && H.courtier && cardOn(S, 'court', H.courtier)) p.seats.push(H.courtier);
      S.players.push(p);
    });
    S.estateDeck = [];
    for (const id in D.ESTATES) { const d = D.ESTATES[id]; if (!d.basic && !d.house && d.t !== 'hold' && cardOn(S, 'estate', id)) for (let k = 0; k < (d.copies || 3) * (d.bad ? badCopies(S) : 1); k++) S.estateDeck.push(id); }
    shuffle(S, S.estateDeck);
    // веры партии (11.4): 4 случайные из 10 (без вер, чьих модулей нет: Завет — осады, Ковен — беды, Безликие — шпионаж)
    S.faithRow = [];
    if (on(S, 'faith')) S.faithRow = shuffle(S, Object.keys(D.FAITHS).filter(f => cardOn(S, 'faith', f))).slice(0, R.faithInGame || 4);
    S.courtDeck = [];
    S.faithPool = {}; for (const f of S.faithRow) S.faithPool[f] = (D.FAITHS[f].cards || []).filter(id => D.COURT[id]);
    for (const id in D.COURT) { const c = D.COURT[id]; if (c.faith || c.sin) continue; /* карты вер — у веры; грехи — открыто рядом с рынком (11.3) */ if (!c.start && !c.sig && !c.rule && cardOn(S, 'court', id)) for (let k = 0; k < (c.copies || 2) * (c.scheme ? badCopies(S) : 1); k++) S.courtDeck.push(id); }
    shuffle(S, S.courtDeck);
    S.sinPool = Object.keys(D.COURT).filter(id => D.COURT[id].sin && cardOn(S, 'court', id)); // 11.3: открытые грехи
    // твердыни: копий каждой — по числу игроков; колода твердынь и открытый ряд из R.holdRow (купили — открывается следующая)
    S.holdDeck = shuffle(S, Object.keys(D.ESTATES).filter(id => D.ESTATES[id].t === 'hold' && cardOn(S, 'estate', id)).flatMap(id => Array(Math.min(D.ESTATES[id].copies || 1, S.players.length)).fill(id)));
    S.holdRow = [];
    S.estateRow = []; S.courtRow = [];
    // знамёна: общая колода вассалов (ряд 4), колоды лордов и великих лордов (ряды по 3); Наследники — у планшетов
    const bans = (t) => shuffle(S, Object.keys(D.BAN).filter(id => D.BAN[id].tier === t && !D.BAN[id].heir && cardOn(S, 'ban', id)));
    S.vDeck = bans('v'); S.lDeck = on(S, 'lords') ? bans('l') : []; S.gDeck = on(S, 'great') ? bans('g') : [];
    S.vRow = []; S.lRow = []; S.gRow = [];
    if (on(S, 'wand')) { S.wDeck = []; S.wDeck = bans('w'); S.wRow = []; } // 11.2: странники — своя колода и ряд из R.wRow
    refill(S);
    // 11.3: беда, открывшаяся при раскладке, уходит из игры без вреда
    for (const b of S.bedaQ || []) { S.destroyed.push(b.id); log(S, `Раскладка: открылась беда «${bedaDef(b).name}» — уходит из игры без вреда`, null, 'market'); }
    S.bedaQ = [];
    anomSetup(S, opts);
    S.players.forEach(p => drawCards(S, p, handSize(S, p)));
    S.first = opts.first != null ? opts.first : Math.floor(rnd(S) * S.players.length);
    S.cur = S.first;
    S.players.forEach(p => { if (p.i !== S.first) p.gold += (R.seatGold || 0); });
    log(S, `Партия началась. Цель — ${goalText(S)}.`, null, 'info');
    if (anomOf(S)) log(S, `🌀 Аномалия партии — «${anomOf(S).name}»: ${anomOf(S).text}`, null, 'anom');
    if (S.disc) log(S, `💡 Открытия — на ${discRounds(S)[0]}-м круге малое, на ${discRounds(S)[1]}-м большое: каждый выбирает одно из четырёх.`, null, 'info');
    log(S, `Первый ход: ${nm(S.players[S.cur])}`, null, 'info');
    return S;
  }
  // 11.7: аномалия партии (модуль «Аномалии») и колоды открытий (модуль «Открытия»); opts.anom — заданная аномалия (тесты, замеры)
  function anomSetup(S, opts) {
    S.trig = S.trig || [];
    if (on(S, 'anom')) {
      const pool = Object.keys(D.ANOM).filter(id => cardOn(S, 'anom', id));
      S.anom = opts.anom && D.ANOM[opts.anom] ? opts.anom : pool.length ? pool[Math.floor(rnd(S) * pool.length)] : null;
      const a = anomOf(S);
      if (a) {
        for (const t of a.trig || []) for (const p of S.players) S.trig.push({ pi: p.i, on: t.on, fx: t.fx, name: a.name, anom: true });
        if (a.rule && a.rule.vasFree) for (const p of S.players) p.vasFree = 1;
        for (const p of S.players) {
          if (a.setup === 'gold') p.gold += a.setupGold || 0;
          if (a.setup === 'vassal' && S.vDeck.length) { const id = S.vDeck.pop(); p.vassals.push(id); }
          if (a.setup === 'estate') { const k = S.estateDeck.findIndex(id => !D.ESTATES[id].bad && D.ESTATES[id].t !== 'bad' && D.ESTATES[id].cost <= 4); if (k >= 0) p.estates.push({ uid: S.uid++, id: S.estateDeck.splice(k, 1)[0] }); }
        }
        if (a.setup) refill(S);
      }
    }
    if (on(S, 'disc')) {
      S.disc = { s: [], b: [] };
      for (const id in D.DISC) if (cardOn(S, 'disc', id)) S.disc[D.DISC[id].size].push(id);
      shuffle(S, S.disc.s); shuffle(S, S.disc.b);
      for (const p of S.players) p.disc = [];
    }
  }
  // 11.7: открытие — на 6-м круге малое, на 9-м большое (Время открытий: на 4-м и 7-м); из четырёх случайных, остальные — обратно в колоду
  async function discPick(S, p) {
    if (!S.disc || !p.disc || S.winner !== null) return;
    const k = discRounds(S).indexOf(S.round); if (k < 0) return;
    const size = k === 0 ? 's' : 'b';
    if (discOf(p).some(id => D.DISC[id].size === size)) return; // уже выбрали (ещё один ход в том же круге)
    const pool = S.disc[size]; if (!pool || !pool.length) return;
    const offer = pool.splice(Math.max(0, pool.length - (R.discOffer || 4)));
    let pick = await ask(S, p, { type: 'disc', size, options: offer.slice() });
    if (!offer.includes(pick)) pick = offer[0];
    p.disc.push(pick);
    for (const id of offer) if (id !== pick) mixIn(S, pool, id);
    const d = D.DISC[pick];
    log(S, `💡 ${nm(p)}: ${size === 's' ? 'малое' : 'большое'} открытие «${d.name}» — ${d.text.replace(/^./, x => x.toLowerCase())}`, p.i, 'disc');
    emit(S, 'disc', { p: p.i, id: pick, size, offer });
    emit(S, 'change');
  }
  const goalText = (S) => {
    const parts = [`${needOf(S, 'v')} вассалов`];
    if (needOf(S, 'l')) parts.push(`${needOf(S, 'l')} лорда`);
    if (needOf(S, 'g')) parts.push(`${needOf(S, 'g')} великих лорда`);
    return parts.length > 1 ? parts.slice(0, -1).join(', ') + ' и ' + parts[parts.length - 1] : parts[0];
  };
  // 11.3: беда — проклятие (в колоде владений) или козни (в колоде двора). Открылась в ряду — в очередь S.bedaQ, на её место открывается следующая
  const bedaOn = (S) => !!R.bedaOnReveal && on(S, 'bad');
  const isBeda = (kind, id) => (kind === 'estate' ? !!(D.ESTATES[id] && D.ESTATES[id].bad) : !!(D.COURT[id] && D.COURT[id].scheme));
  const bedaDef = (b) => (b.kind === 'estate' ? D.ESTATES[b.id] : D.COURT[b.id]);
  function refill(S) {
    const by = S.bedaBy != null ? S.bedaBy : null;
    for (const [kind, row, deck, n] of [['estate', S.estateRow, S.estateDeck, R.estateRow], ['court', S.courtRow, S.courtDeck, R.courtRow]]) {
      while (row.length < n && deck.length) {
        const id = deck.pop();
        if (bedaOn(S) && isBeda(kind, id)) (S.bedaQ = S.bedaQ || []).push({ id, kind, by });
        else row.push(id);
      }
    }
    if (S.holdRow && S.holdDeck) while (S.holdRow.length < (R.holdRow || 3) && S.holdDeck.length) S.holdRow.push(S.holdDeck.pop());
    for (const [row, deck, n] of [[S.vRow, S.vDeck, R.vRow], [S.lRow, S.lDeck, R.lRow], [S.gRow, S.gDeck, R.gRow], [S.wRow, S.wDeck, R.wRow || 3]]) while (row && deck && row.length < n && deck.length) row.push(deck.pop());
  }
  // v10.24 (решение владельца): карта, вернувшаяся в общую колоду (рынка или знамён), замешивается — колода перемешивается
  function mixIn(S, deck, id) { if (!deck || id == null) return; deck.push(id); shuffle(S, deck); }
  // беды из игры не уходят: замешать обратно в колоду рынка (владений или двора)
  function backToDeck(S, kind, id) {
    const deck = kind === 'estate' ? S.estateDeck : S.courtDeck;
    if (!deck) return;
    deck.push(id); shuffle(S, deck);
  }
  // сброс целиком: прошлые ходы + сыгранные в этот ход (они лежат сверху)
  const discardOf = (p) => [...p.discard, ...(p.inPlay || [])];
  function takeFromDiscard(p, id) {
    const k = (p.inPlay || []).lastIndexOf(id);
    if (k >= 0) { p.inPlay.splice(k, 1); return true; }
    const j = p.discard.indexOf(id);
    if (j >= 0) { p.discard.splice(j, 1); return true; }
    return false;
  }
  function drawCards(S, p, n) {
    let drawn = 0;
    for (let i = 0; i < n; i++) {
      if (!p.deck.length) {
        if (!p.discard.length) break;
        p.deck = shuffle(S, p.discard); p.discard = [];
      }
      p.hand.push(p.deck.pop()); drawn++;
    }
    return drawn;
  }

  // ---------- общение с игроком / ботом ----------
  async function ask(S, p, q) {
    if (p.isBot || !HOOKS.ask) return Bot.decide(S, p, q);
    return await HOOKS.ask(S, p, q);
  }

  // ---------- содержание знамён: первым делом в начале хода ----------
  // v10.24 (решение владельца): платят все знамёна — вассал 1🪙, лорд 2🪙, великий лорд 4🪙 (RULES)
  // не хватает золота — игрок выбирает, кого оставить; остальные уходят и замешиваются в свою колоду
  const upkeepList = (p) => [...p.vassals, ...p.lords, ...p.greats, ...wandOf(p)].filter(id => (D.BAN[id].upkeep || 0) > 0);
  // чудо «Верность до гроба» (ритуал «Посвящение»): содержание каждого лорда и великого лорда — 1🪙 (вассал и так 1🪙)
  // v10.27: Аделард (наследник Сов) — содержание лордов и великих лордов 1🪙; не действует, пока его «отвлёк» шпион (как и прочие свойства знамён)
  const lordRelief = (p) => { const off = p.distracted && p.distracted.id; return [...p.vassals, ...p.lords, ...p.greats].some(b => b !== off && (D.BAN[b].mods || {}).lordUpkeep1); };
  const upkeepCost = (p, id) => { const u = D.BAN[id].upkeep || 0, t = D.BAN[id].tier; if (t === 'w') return u; if (t === 'v' && p.vasFree) return 0; /* 11.7: аномалия «Верные вассалы» */ /* 11.2: у странника своё содержание, льготы знамён его не касаются */ if (u > 0 && miracleOn(p, 'upkeepOne')) return 1; if (u > 1 && t !== 'v' && lordRelief(p)) return 1; return u; };
  const upkeepOf = (p) => upkeepList(p).reduce((s, id) => s + upkeepCost(p, id), 0);
  async function payUpkeep(S, p) {
    const extra = p.upkeepExtra || 0; p.upkeepExtra = 0;
    const list = upkeepList(p);
    if (!list.length) return;
    const need = upkeepOf(p) + extra;
    if (need <= 0) return;
    if (p.gold >= need) {
      p.gold -= need; p.stats.upkeep += need;
      log(S, `${nm(p)} платят содержание ${wandOf(p).length ? 'знамён и странников' : 'знамён'}: −${need}🪙${extra ? ` (из них ${extra}🪙 — смута)` : ''}`, p.i, 'upkeep');
      emit(S, 'upkeep', { p: p.i, paid: need, released: [] });
      return;
    }
    let keep = await ask(S, p, { type: 'upkeep', options: list.slice(), gold: p.gold, extra, costs: Object.fromEntries(list.map(id => [id, upkeepCost(p, id)])) });
    if (!Array.isArray(keep)) keep = [];
    keep = keep.filter(id => list.includes(id));
    // оставить можно только тех, на кого хватает золота
    while (keep.length && keep.reduce((s, id) => s + upkeepCost(p, id), 0) + extra > p.gold) keep.pop();
    const pay = keep.length ? keep.reduce((s, id) => s + upkeepCost(p, id), 0) + extra : 0;
    const gone = list.filter(id => !keep.includes(id));
    p.greats = p.greats.filter(id => !gone.includes(id)); p.lords = p.lords.filter(id => !gone.includes(id)); p.vassals = p.vassals.filter(id => !gone.includes(id)); if (p.wand) p.wand = p.wand.filter(id => !gone.includes(id));
    for (const id of gone) { if (!D.BAN[id].heir) mixIn(S, deckOf(S, D.BAN[id].tier), id); p.stats.released++; log(S, `${nm(p)}: не хватило золота на содержание — «${D.regName(D.BAN[id])}» уходит${D.BAN[id].heir ? '' : ` и замешивается в колоду ${({ v: 'вассалов', l: 'лордов', g: 'великих лордов', w: 'странников' })[D.BAN[id].tier]}`}`, p.i, 'upkeep'); }
    p.gold -= pay; p.stats.upkeep += pay;
    if (pay) log(S, `${nm(p)} платят содержание: −${pay}🪙`, p.i, 'upkeep');
    refill(S);
    emit(S, 'upkeep', { p: p.i, paid: pay, released: gone });
    await trimFaiths(S, p);
    await trimSeats(S, p); // ушёл лорд — мест при дворе меньше
  }

  // ---------- начало хода ----------
  // доход в начале хода (без дани и Зависти): сколько и откуда — для хода и для подсказки в интерфейсе
  function dawnGold(S, p, m) {
    let g = 0; const src = [];
    const est = (t) => p.estates.filter(e => !e.ruined && ES(e).t === t).length;
    if (m.startGold) { g += m.startGold; src.push(`постоянный доход +${m.startGold}`); }
    { const v = R.faithStep ? Math.floor(prod(S, p).faith / R.faithStep) : 0; if (v) { g += v; src.push(`подаяния за 🕯 +${v}`); } } // 🕯 Подаяния
    if (m.interest) { const v = Math.min(m.interest, Math.floor(p.gold / (R.interestStep || 10))); if (v) { g += v; src.push(`проценты +${v}`); } }
    if (m.savings) { const v = m.savings * Math.floor(p.gold / (R.savingsStep || 10)); if (v) { g += v; src.push(`сбережения +${v}`); } }
    if (m.deposit && p.deposit) { g += p.deposit; src.push(`вклад +${p.deposit}`); } // Банкирша Эльвира
    const pr = prod(S, p);
    for (const s of SYMS) if (m['symIncome_' + s]) { const v = m['symIncome_' + s] * Math.min(R.symIncomeMax || 4, Math.floor(pr[s] / 2)); if (v) { g += v; src.push(`за ${D.SYM[s]} +${v}`); } }
    if (m.landIncome) { const v = Math.floor(est('land') / 2) * m.landIncome; if (v) { g += v; src.push(`за Земли +${v}`); } }
    if (m.plotIncome && p.plots.length) { const v = p.plots.length * m.plotIncome; g += v; src.push(`за замыслы +${v}`); }
    if (m.craftIncome) { const v = Math.floor(est('craft') / 2) * m.craftIncome; if (v) { g += v; src.push(`за Ремёсла +${v}`); } }
    if (m.redIncome) { const v = m.redIncome * Math.min(R.redIncomeMax || 4, est('raid')); if (v) { g += v; src.push(`за набеги +${v}`); } }
    if (m.seatIncome && on(S, 'seats') && (p.seats || []).length > 1) { const v = (p.seats.length - 1) * m.seatIncome; g += v; src.push(`за придворных +${v}`); } // Церемониймейстер: за каждого другого придворного
    if (m.banIncome) { const v = Math.floor(regCount(p) / 2) * m.banIncome; if (v) { g += v; src.push(`за знамёна +${v}`); } } // Братство Клинка III
    if (m.lordIncome && (p.lords.length + p.greats.length)) { const v = (p.lords.length + p.greats.length) * m.lordIncome; g += v; src.push(`за лордов +${v}`); }
    if (m.provIncome) { const v = new Set(p.estates.filter(e => !e.ruined).map(e => ES(e).p).filter(Boolean)).size * m.provIncome; if (v) { g += v; src.push(`за провинции +${v}`); } } // Отец Бенедикт: за каждую провинцию
    if (m.candleGold) { const v = prod(S, p).faith * m.candleGold; if (v) { g += v; src.push(`за 🕯 +${v}`); } } // Мать Ирмина
    if (m.estateGold) { const v = Math.floor(p.estates.filter(e => !e.ruined && !ES(e).bad).length / 2) * m.estateGold; if (v) { g += v; src.push(`казначейство +${v}`); } } // Дож Лоренцо
    if (m.faithGold && faithsOf(S, p).length) { g += m.faithGold; src.push(`вера +${m.faithGold}`); }
    if (m.stageDawn && faithsOf(S, p).length && faithActive(S, p)) { const v = m.stageDawn * faithStage(S, p); if (v) { g += v; src.push(`ступени веры +${v}`); } } // Элиан (v10.22)
    if (m.sinGold && sinsOf(p).length) { const v = m.sinGold * sinsOf(p).length; g += v; src.push(`за грехи +${v}`); } // Князь Вальдемар
    if (m.pureGold && on(S, 'sins') && !sinsOf(p).length) { g += m.pureGold; src.push(`без греха +${m.pureGold}`); } // 11.11: Элиан, наследник Солнца-праведников
    if (m.curseIncome) { const n = opps(S, p).reduce((t, o) => t + o.estates.filter(e => ES(e).bad && e.by === p.i).length, 0); if (n) { g += n * m.curseIncome; src.push(`за проклятия у соперников +${n * m.curseIncome}`); } } // Лукреция
    // «Плата»: +N🪙 из банка за каждого соперника, у кого значков этого вида меньше
    for (const s of SYMS) if (m['symFee_' + s]) { const v = R.oneRival === false ? m['symFee_' + s] * opps(S, p).filter(o => prod(S, o)[s] < pr[s]).length : (opps(S, p).every(o => prod(S, o)[s] < pr[s]) ? m['symFee_' + s] : 0); if (v) { g += v; src.push(`${D.SYM[s]} больше, чем у соперников, +${v}`); } }
    return { g, src };
  }
  // доход начала хода по источникам: [{ k: 'house:lion' | 'ban:id' | 'seat:id' | 'faith:id' | 'est:uid' | 'rule:faith', name, v, why }]
  // сумма частей = dawnGold(S, p, mods).g; если свойства как-то сцепились и сумма не сошлась — null (тогда по строкам src)
  function dawnParts(S, p) {
    const total = dawnGold(S, p, mods(S, p)).g;
    if (!total) return [];
    const base = dawnGold(S, p, {});
    const out = [];
    if (base.g) out.push({ k: 'rule:faith', name: 'Подаяния', v: base.g, why: `🕯${prod(S, p).faith}: каждые ${R.faithStep}🕯 — +1🪙` });
    const cards = [];
    cards.push(['house:' + p.house, D.HOUSES[p.house].short, houseMods(S, p)]);
    const off = p.distracted && p.distracted.id;
    for (const id of allBans(p)) if (id !== off) cards.push(['ban:' + id, D.BAN[id].name, D.BAN[id].mods]);
    for (const e of p.estates) if (!e.ruined && ES(e).mods) cards.push(['est:' + e.uid, ES(e).name, ES(e).mods]);
    if (faithsOf(S, p).length && faithActive(S, p)) { const st = faithStage(S, p); for (const f of p.faiths) { const F = D.FAITHS[f], o = {}; for (const x of [F.mods, st >= 2 ? F.mods2 : null, st >= 3 ? F.mods3 : null]) for (const k in x || {}) o[k] = (o[k] || 0) + x[k]; cards.push(['faith:' + f, F.name, o]); } }
    if (on(S, 'seats')) for (const id of p.seats || []) cards.push(['seat:' + id, D.COURT[id].name, (D.COURT[id].seat || {}).mods]);
    for (const [k, name, m] of cards) {
      if (!m) continue;
      const r = dawnGold(S, p, m), v = r.g - base.g;
      if (v > 0) out.push({ k, name, v, why: r.src.filter(x => !base.src.includes(x)).join(', ') });
    }
    return out.reduce((a, x) => a + x.v, 0) === total ? out : null;
  }
  async function startOfTurn(S, p) {
    p.turn = freshTurn();
    p.turn.gLast = p.gold; p.turn.gain = 0; // 11.3: золото, полученное за ход, — для условия Алчности
    if (p.slothBonus) { p.slothBonus = false; p.turn.buys += 1; log(S, `${nm(p)}: ход Лени — +1 действие`, p.i, 'extra'); }
    // 11.3: беды «в следующий ход» (Чумная слобода, Сглаз, Проклятая реликвия, Заговор, Клевета, Отравленный пир)
    if (p.bedaNext) { Object.assign(p.turn.curse, p.bedaNext); p.bedaNext = null; }
    if (p.sanctum) { p.sanctum = false; log(S, `${nm(p)}: Святое перемирие кончилось`, p.i, 'quiet'); } // v10.22: «до вашего следующего хода»
    if (p.lockNext) { p.turn.curse.lock = 1; p.lockNext = false; log(S, `${nm(p)}: Куртизанка — в этот ход нанимать знамёна нельзя`, p.i, 'envy'); }
    await payUpkeep(S, p);
    await fire(S, 'turnStart', { p }); // 11.0: подготовка и «на N-м круге» — после содержания
    await discPick(S, p); // 11.7: открытие — после содержания, до дохода начала хода
    if (S.winner !== null) return;
    { const lt = AR(S, 'luxTax'); if (lt && p.gold >= AR(S, 'luxFrom')) { p.gold -= lt; log(S, `${nm(p)}: налог на роскошь — −${lt}🪙 в банк (в казне было ${p.gold + lt}🪙)`, p.i, 'anom'); } }
    // 11.0, Капитан Дитрих: в начале хода одно своё владение в руинах отстраивается (самое дорогое)
    if (mods(S, p).repairStart) { const rs = p.estates.filter(e => e.ruined).sort((x, y) => ES(y).cost - ES(x).cost).slice(0, mods(S, p).repairStart); for (const e of rs) repair(S, p, e, []); }
    // Клара Меняла: долг — после содержания знамён (v10.22, решение владельца: содержание всегда первым); списывают сколько есть, не больше долга
    if (p.loan) { const v = Math.min(p.loan, p.gold); p.gold -= v; log(S, `${nm(p)}: долг Кларе Меняле — −${v}🪙${v < p.loan ? ` (из ${p.loan}🪙: больше нечем)` : ''}`, p.i, 'upkeep'); emit(S, 'loan', { p: p.i, paid: v, due: p.loan }); p.loan = 0; }
    depositCheck(S, p); // ушла Эльвира (например, не хватило на содержание) — вклад пропал
    // обет «Десятина» (Собор Единого): 1🪙 — в банк
    { const tf = faithBan(S, p, 'tithe'); if (tf) { const v = Math.min(1, p.gold); if (v) { p.gold -= v; log(S, `${nm(p)}: десятина «${D.FAITHS[tf].name}» — −${v}🪙`, p.i, 'faith'); } } }
    // обет «Щедрость» (Праздник Урожая): 1🪙 самому бедному сопернику
    { const gf = faithBan(S, p, 'gift'); if (gf && p.gold > 0) { let poor = null; for (const o of opps(S, p)) if (!poor || o.gold < poor.gold) poor = o; const v = Math.min(p.gold, D.FAITHS[gf].oathN || 1); if (poor && v) { p.gold -= v; poor.gold += v; log(S, `${nm(p)}: щедрость «${D.FAITHS[gf].name}» — ${v}🪙 ${nmD(poor)}`, p.i, 'faith'); } } }
    // грехи (v10.15): платежи — по золоту до дохода начала хода; не хватает — сколько есть
    { const k = sinMul(S), mv = k > 1 ? ' — Морвена: вдвое' : '';
      if (sinned(p, 'pride')) { const v = Math.min(Math.floor(regCount(p) / (R.prideStep || 1)) * k, p.gold); if (v) { p.gold -= v; log(S, `${nm(p)}: Гордыня — −${v}🪙 за знамёна${mv}`, p.i, 'sin'); } } // 11.3: 1🪙 за каждые 2 знамени
      if (sinned(p, 'greed')) { const v = Math.min(Math.floor(p.gold / 5) * k, p.gold); if (v) { p.gold -= v; log(S, `${nm(p)}: Алчность — −${v}🪙 в банк${mv}`, p.i, 'sin'); } } }
    // Клевета: в этот ход карты двора покупать нельзя
    if (p.slanderNext) { p.turn.curse.slander = 1; p.slanderNext = false; log(S, `${nm(p)}: Клевета — в этот ход карты двора покупать нельзя`, p.i, 'envy'); }
    { const cl = { quarantine: 'Чумная слобода — в этот ход владения не покупаете', evileye: 'Сглаз — в этот ход один кубик', relic: 'Проклятая реликвия — в этот ход вера не действует', schemer: 'Заговор — в этот ход знамёна не нанимаете', slack: 'Клевета — в этот ход на одно действие меньше', feast: 'Отравленный пир — сбросьте 2 карты' };
      for (const k in cl) if (p.turn.curse[k]) log(S, `${nm(p)}: ${cl[k]}`, p.i, 'envy'); }
    if (p.turn.curse.slack) p.turn.buysUsed++; // Клевета (11.3): действием меньше
    if (Object.keys(p.turn.curse).length) emit(S, 'curse', { p: p.i, ids: Object.keys(p.turn.curse) });
    const m = mods(S, p);
    const counts = S.players.map(regCount);
    const max = Math.max(...counts);
    const leaders = counts.filter(c => c === max).length;
    const bal = on(S, 'balance');
    let envyPaid = 0, supportGot = 0;
    const tribute = [];
    if (bal && max > 0 && counts[p.i] === max && leaders === 1 && !m.envyImmune) {
      const second = Math.max(...counts.filter((c, i) => i !== p.i));
      const tax = max - second; // по 1🪙 за каждое знамя отрыва от второго
      const paid = Math.min(tax, p.gold);
      if (paid > 0) { p.gold -= paid; envyPaid = paid; log(S, `${nm(p)} заплатили Зависть: −${paid}🪙 (единственный лидер по знамёнам)`, p.i, 'envy'); }
    }
    if ((bal || R.supportBase) && max - counts[p.i] >= R.supportGap) {
      const sv = R.supportPer ? R.supportGold * (max - counts[p.i]) : R.supportGold;
      p.gold += sv; supportGot = sv;
      log(S, `${nm(p)} получили Народную поддержку: +${sv}🪙 (отстают от лидера на ${D.banners(max - counts[p.i])})`, p.i, 'support');
    }
    { const mg = AR(S, 'mercy'); if (mg && max - counts[p.i] >= AR(S, 'mercyGap')) { p.gold += mg; supportGot += mg; log(S, `${nm(p)}: народная милость — +${mg}🪙 (отстают от лидера на ${D.banners(max - counts[p.i])})`, p.i, 'support'); } } // 11.7
    // догоняющий наём: если в начале круга у лидера R.catchupFrom+ знамён, кто отстаёт от него (на R.catchupGap и больше), в этом круге может нанять ещё одного вассала (R.catchupTier)
    const cuT = R.catchupTier || 'v'; // некого нанимать (ряд пуст) или свои вассалы уже набраны — догоняющего найма нет
    // аудит 11.17: «в этом круге — ещё одного вассала»: в дополнительном ходу того же круга (Колесо, Астрономия, Лень) второго не даём
    if (S.catchup && S.catchup[p.i] && p.catchupRound !== S.round && !sinned(p, 'envy') && !(R.catchupOnce && p.catchupSpent >= R.catchupOnce) && tierList(p, cuT).length < needOf(S, cuT) && rowOf(S, cuT).length) {
      if (R.catchupHireOnly) p.turn.catchupHire = 1; else p.turn.buys += 1;
      p.turn.catchup = true;
      { const ci = S.catchupInfo;
        log(S, `🫱 Догоняющий наём: у ${ci ? `${ci.lead.map(i => nmG(S.players[i])).join(' и ')} ${D.banners(ci.mx)}` : 'лидера больше знамён'}, у ${nmG(p)} ${D.banners(regCount(p))} — в этот ход ${nm(p)} могут нанять ещё одного вассала без траты действия`, p.i, 'catchup'); }
    }
    const { g, src } = dawnGold(S, p, m);
    const dparts = g > 0 ? dawnParts(S, p) : []; // до зачисления: проценты и сбережения считаются от золота на руках
    const pr = prod(S, p);
    if (g > 0) { p.gold += g; p.stats.startInc += g; log(S, `${nm(p)} получили в начале хода +${g}🪙 (${src.join(', ')})`, p.i, 'gold'); }
    const take = (o, v, why) => { v = Math.min(v, o.gold); if (v <= 0) return; o.gold -= v; p.gold += v; tribute.push({ i: o.i, v, why: why.split(' ')[0] }); log(S, `${why}: ${nm(o)} отдали ${v}🪙 ${nmD(p)}`, p.i, 'steal'); };
    if (m.tithe) for (const o of rivals(S, p, o => o.gold > 0)) take(o, m.tithe, 'Десятина');
    if (m.sinTax) for (const o of opps(S, p)) { const n = sinsOf(o).length; if (n && o.gold > 0) take(o, n * m.sinTax, `Инквизитор Карл — за ${n} ${D.plural(n, 'грех', 'греха', 'грехов')}`); } // v10.21
    if (m.tribute) for (const o of rivals(S, p, o => o.gold > 0 && prod(S, o).war < pr.war)) take(o, m.tribute, 'Дань — у них ⚔️ меньше');
    if (on(S, 'faith')) {
      const mine = faithsOf(S, p);
      const same = (o) => mine.some(f => faithsOf(S, o).includes(f));
      if (m.infidelTithe) for (const o of rivals(S, p, o => o.gold > 0 && !same(o))) take(o, m.infidelTithe, 'Обет');
      if (m.faithTithe) { for (const o of rivals(S, p, o => o.gold > 0 && !same(o))) take(o, m.faithTithe, 'Святыни'); } if (m.faithTithe) for (const o of opps(S, p)) { if (!same(o)) continue; else if (mine.length) { o.gold += m.faithTithe; log(S, `Святыни: ${nm(o)} получили +${m.faithTithe}🪙 — единоверцы ${nmG(p)}`, o.i, 'gold'); } }
    }
    emit(S, 'dawn', { p: p.i, gain: g, src, parts: dparts, envy: envyPaid, support: supportGot, tribute });
    if (HOOKS.collect && !S.sim && (g > 0 || envyPaid || supportGot || tribute.length)) await HOOKS.collect(S, { kind: 'dawn', p: p.i, gain: g, src });
    if (m.warCry) p.temp.war += m.warCry;
    // Праведники (Дом Солнца, 11.11): пока у вас нет греха — в начале хода карта (золото Элиана — в dawnGold)
    if (m.pureDraw && on(S, 'sins') && !sinsOf(p).length) { const got = drawCards(S, p, m.pureDraw); if (got) log(S, `${nm(p)}: праведники — без греха взяли ${D.cards(got)}`, p.i, 'draw'); }
    // Озарение (Дом Солнца до 11.11): пока у вас есть вера — в начале хода карта; осталось для старых партий с «Верой»
    if (m.faithDraw && faithsOf(S, p).length && faithActive(S, p)) { const got = drawCards(S, p, m.faithDraw); if (got) log(S, `${nm(p)}: Озарение — взяли ${D.cards(got)}`, p.i, 'draw'); }
    // Тайная канцелярия (Дом Розы): бесплатный шпионаж в начале хода
    if (m.freeSpy && on(S, 'spy')) { log(S, `${nm(p)}: тайная канцелярия выходит на дело`, p.i, 'info'); await doSpy(S, p, 1, 'steal', 2, { src: 'Тайная канцелярия' }); if (S.winner !== null) return; }
    // Баронесса Вольфрада (v10.21): бесплатное нападение +4⚔️ на любого соперника — по желанию; проиграли — отдайте ему 3🪙
    if (m.freeSiege && on(S, 'sieges') && !faithBan(S, p, 'attack')) {
      const os = targetsOf(S, p);
      if (os.length) {
        const bonus = m.freeSiege, options = os.map(o => ({ i: o.i, ...siegeOdds(S, p, o, bonus), loot: capturable(S, o, p, R.siegeLoot + (m.lootPlus || 0)).length, gold: o.gold }));
        const ti = await ask(S, p, { type: 'freeSiege', bonus, fee: R.freeSiegeFee || 3, options });
        const t = os.find(o => o.i === ti);
        if (t) { log(S, `${nm(p)}: ${modSources(S, p, 'freeSiege').join(', ') || 'Вольфрада'} — бесплатная осада`, p.i, 'info'); await siegeAt(S, p, t, bonus, { lossFee: R.freeSiegeFee || 3 }); if (S.winner !== null) return; }
        else log(S, `${nm(p)}: бесплатной осады в этот ход нет`, p.i, 'quiet');
      }
    }
    const timed = p.plots.filter(x => x.kind === 'timed');
    for (const pl of timed) {
      p.plots.splice(p.plots.indexOf(pl), 1);
      await resolvePlot(S, p, pl, null);
      if (S.winner !== null) return;
    }
    await dreamPeek(S, p, m);
    // чудеса начала хода: Земли приносят доход; карта из сброса соперника на ход; кубики соперника на его следующий ход
    if (m.landDawn && S.winner === null) landDawn(S, p, m, 'land');
    if (m.craftDawn && S.winner === null) landDawn(S, p, m, 'craft');
    if (m.borrow && S.winner === null) await borrowCard(S, p);
    if (m.hexRuin && S.winner === null) await hexRuin(S, p);
    if (m.dictateDice && S.winner === null) await dictateDice(S, p);
    // Отравленный пир (11.3): в руке на 2 карты меньше — сбросить 2 карты на выбор
    if (p.turn.curse.feast && S.winner === null) await discardHand(S, p, Math.min(2, handFree(p).length), 'Отравленный пир');
    await sinCheck(S);
    emit(S, 'change');
  }
  // Толкователь снов при дворе — вещий сон: посмотреть верхние карты своей колоды, каждую оставить сверху или положить под низ
  async function dreamPeek(S, p, m) {
    const k = Math.min((m.dreamPeek || 0) + (m.peekTop || 0), p.deck.length); // Толкователь снов при дворе; Мирон Звездочёт — верхняя карта
    if (k <= 0) return;
    const top = p.deck.slice(-k).reverse(); // [0] — самая верхняя
    const ch = await ask(S, p, { type: 'dream', cards: top.slice() });
    const down = new Set(Array.isArray(ch) ? ch.filter(i => i >= 0 && i < k) : []);
    p.deck.splice(p.deck.length - k, k);
    const keep = top.filter((_, i) => !down.has(i)), bottom = top.filter((_, i) => down.has(i));
    for (let i = keep.length - 1; i >= 0; i--) p.deck.push(keep[i]);
    p.deck.unshift(...bottom);
    log(S, `${nm(p)}: вещий сон — ${bottom.length ? `${D.cards(bottom.length)} под низ колоды` : k > 1 ? 'обе карты остаются сверху' : 'карта остаётся сверху'}${keep.length && bottom.length ? `, ${D.cards(keep.length)} сверху` : ''}`, p.i, 'info');
  }

  async function resolvePlot(S, p, pl, active, ev = {}) {
    const c = D.COURT[pl.id];
    const m = mods(S, p);
    const g0 = p.gold;
    log(S, pl.kind === 'on' ? `${plotIcon(pl.on)} ${nm(p)}: сработал замысел «${c.name}» — ${R11.trigShort(pl.on)}` : `⏳ ${nm(p)}: сработала подготовка «${c.name}»`, p.i, 'plot');
    const entry = S.log[S.log.length - 1];
    await applyFx(S, p, pl.fx || c.pfx, { active, plot: true, ev });
    if (m.plotTwice && S.winner === null) { log(S, `   ${modSources(S, p, 'plotTwice').join(', ') || 'Кардинал'}: ещё раз`, p.i, 'plot'); await applyFx(S, p, pl.fx || c.pfx, { active, plot: true, ev, twice: true }); } // 11.2: Кардинал Амбруаз
    const bonus = (m.plotGold || 0) + (pl.kind === 'timed' ? (m.timedPlotBonus || 0) : 0);
    if (bonus) p.gold += bonus;
    const dg = p.gold - g0;
    if (dg > 0) logAppend(S, entry, `: +${dg}🪙`, p.i, 'plot');
    p.discard.push(pl.id);
    emit(S, 'plot', { p: p.i, id: pl.id, kind: pl.kind, gold: dg, active: active ? active.i : null });
  }
  // значок замысла: 🎲 — на бросок, 🏷 — на покупку
  const plotIcon = (on) => (on && (on.dice || on.sum) ? '🎲' : '🏷️');

  // ---------- эффекты карт ----------
  async function applyFx(S, p, fx, ctx = {}) {
    for (const op of fx || []) {
      const [k, a, b, c] = op;
      const est = (t) => p.estates.filter(e => !e.ruined && ES(e).t === t).length;
      switch (k) {
        case 'gold': p.gold += a; break;
        case 'goldPerSin': { const n = sinsOf(p).length; p.gold += a * n; if (!n) log(S, `   Грехов нет — золота нет`, p.i, 'quiet'); break; } // 11.4, Алая Чаша
        case 'envyGold': p.gold += a * Math.max(0, Math.max(...S.players.map(regCount)) - regCount(p)); break; // грех Зависть (11.3): +1🪙 за каждое знамя отставания от лидера
        // 11.0, свита по ролям: рыцари и шпионы — золото к каждой удачной осаде / шпионажу в этот ход; жрецы — первый эффект карты ещё раз
        case 'siegeGold': p.turn.siegeGold = (p.turn.siegeGold || 0) + a; break;
        case 'spyGold': p.turn.spyGold = (p.turn.spyGold || 0) + a; break;
        case 'again': {
          const c0 = ctx.card && D.COURT[ctx.card], f0 = c0 && (c0.fx || [])[0];
          if (!f0 || f0[0] === 'echo' || f0[0] === 'again') break;
          log(S, `   Свита жрецов: ещё раз — ${D.fxLine(f0)}`, p.i, 'play');
          await applyFx(S, p, [f0], { ...ctx, again: true });
          break;
        }
        case 'goldIfFaith': if (faithsOf(S, p).length) p.gold += a; break;
        case 'draw': drawCards(S, p, a); break;
        case 'temp': p.temp[a] += b; break;
        case 'goldPerCraft': p.gold += Math.min(CAP(b), est('craft') * a); break;
        case 'goldPerRaid': p.gold += Math.min(CAP(b), est('raid') * a); break;
        case 'goldPerSym': { const n = sym(S, p, a); p.gold += Math.min(CAP(c), n * b); break; }
        case 'goldPerLand': p.gold += Math.min(CAP(b), est('land') * a); break;
        case 'goldPerProv': { const n = new Set(p.estates.filter(e => !e.ruined).map(e => ES(e).p).filter(Boolean)).size; p.gold += Math.min(CAP(b), n * a); break; }
        case 'buys': p.turn.buys += a; break;
        case 'estateBuys': p.turn.estateBuys = (p.turn.estateBuys || 0) + a; break; // 11.15: Старшина гильдии — действие только на покупку владения
        case 'discount': p.turn.discount += a; break;
        case 'stageGold': { const st = faithsOf(S, p).length && faithActive(S, p) ? faithStage(S, p) : 0; if (st) { p.gold += a * st; log(S, `   +${a * st}🪙 за ступени веры (${st})`, p.i, 'gold'); } else log(S, `   Веры нет — ступеней нет`, p.i, 'quiet'); break; }
        case 'perPlayed': { const n = playedOf(p).filter(id => id === a).length; if (n) { p.gold += n * b; log(S, `   +${n * b}🪙 за сыгранные «${D.COURT[a].name}»`, p.i, 'gold'); } break; } // Сборщик податей
        case 'fairCourt': p.turn.fairCourt = (p.turn.fairCourt || 0) + a; break; // «Ярмарка» на этот ход: карта двора без траты действия
        case 'regDiscount': p.turn.regDiscount += a; break;
        case 'reroll': if (!p.turn.rolled) p.turn.rerolls += a; break;
        case 'forage': {
          const mine = sym(S, p, a);
          for (const o of rivals(S, p, o => sym(S, o, a) < mine && o.gold > 0)) {
            {
              const amt = Math.min(b, o.gold); o.gold -= amt; p.gold += amt;
              log(S, `   ${nm(p)} забрали ${amt}🪙 у ${nmG(o)} — у ${shortG(o)} ${D.SYM[a]} меньше`, p.i, 'steal');
            }
          }
          break;
        }
        case 'siege': await doSiege(S, p, a, ctx); break;
        case 'raze': await doRaze(S, p, a, b, c); break;
        case 'spy': await doSpy(S, p, a, b, c, ctx); break;
        case 'trash': await doTrash(S, p, a); break;
        case 'trashDiscard': await trashDiscard(S, p, a); break; // 11.2: Сестра Беата
        case 'trashGold': await doTrash(S, p, a, b); break;
        case 'board': {
          const os = opps(S, p).filter(o => o.gold > 0);
          if (!os.length) break;
          const o = os.reduce((x, y) => (y.gold > x.gold ? y : x));
          const amt = Math.min(sym(S, p, 'war') >= prod(S, o).war ? a : 1, o.gold);
          o.gold -= amt; p.gold += amt;
          log(S, `   Абордаж: ${nm(p)} забрали ${amt}🪙 у ${nmG(o)} (у них больше всего золота)`, p.i, 'steal');
          break;
        }
        case 'levy': {
          for (const o of rivals(S, p, o => o.gold > 0)) {
            const amt = Math.min(a, o.gold); if (!amt) continue;
            o.gold -= amt; p.gold += amt;
            log(S, `   ${nm(p)} забрали ${amt}🪙 у ${nmG(o)}`, p.i, 'steal');
          }
          break;
        }
        case 'unseat': if (on(S, 'seats')) await doUnseat(S, p); break;
        // 11.5: порча — беда-проклятие a бьёт соперника сразу (Дом Ворона)
        case 'hex': {
          const os = rivals(S, p, (o) => hexOk(S, o, a, b)); // 11.12: «Мор» с передышкой — только по тем, у кого нет Земли в руинах
          if (!os.length) break;
          let t = os[0];
          if (os.length > 1) { const ti = await ask(S, p, { type: 'target', kind: 'beda', beda: a, bkind: 'estate', hex: true, options: os.map(o => ({ i: o.i, gold: o.gold })) }); t = os.find(o => o.i === ti) || os[0]; }
          const def = D.ESTATES[a];
          log(S, `   Порча «${def.name}» на ${nmD(t)}: ${def.badText}`, p.i, 'beda');
          if (miracleOn(t, 'bedaImmune')) { log(S, `   ${miracleName('bedaImmune')}: беда ${nmG(t)} не трогает`, t.i, 'quiet'); break; }
          t.stats.bedaHits = (t.stats.bedaHits || 0) + 1;
          const res = bedaHit(S, t, { kind: 'estate', id: a, cheap: b === 'cheap', any: b === 'any' || b === 'oneAny', one: b === 'one' || b === 'oneAny' }); // очередь 13 (замеры): b = 'cheap' — Неурожай бьёт самую дешёвую Землю, 'any' — самое дорогое владение любого вида, 'one' — только если у соперника нет Земли в руинах
          emit(S, 'beda', Object.assign({ p: t.i, id: a, kind: 'estate', by: p.i, hex: true, redirect: true }, res));
          break;
        }
        // Страда / Крестный ход: ваши Ремёсла или Земли приносят доход прямо сейчас (руины — отстраиваются)
        case 'fire': {
          const m = mods(S, p); let g = 0; const ev = [];
          freezeRuins(S);
          for (const e of p.estates) {
            const d = ES(e); if (d.t !== a) continue;
            if (e.ruined) { repair(S, p, e, ev); continue; }
            g += estateIncome(S, p, d, m, e) + (e.up || 0);
          }
          PROV_FROZEN = null;
          if (g) { p.gold += g; log(S, `   ${a === 'craft' ? 'Ремёсла' : 'Земли'} принесли +${g}🪙`, p.i, 'gold'); }
          break;
        }
        // Двойная игра: ещё раз эффект предыдущей сыгранной в этот ход карты двора
        case 'echo': {
          const prev = playedOf(p).slice(0, -1).reverse().find(id => { const x = D.COURT[id]; return x && !x.bad && !(x.fx || []).some(op => op[0] === 'echo'); });
          if (!prev) { log(S, `   Повторять нечего: до неё в этот ход карт двора не было`, p.i, 'quiet'); break; }
          log(S, `   Двойная игра: ещё раз «${D.COURT[prev].name}»`, p.i, 'play');
          await applyFx(S, p, D.COURT[prev].fx, { card: prev, echo: true });
          break;
        }
        // Перехват: карта из сброса соперника — вам в руку
        case 'snatch': {
          const os = opps(S, p).filter(o => o.discard.some(id => !D.COURT[id].bad));
          if (!os.length) { log(S, `   В сбросах соперников брать нечего`, p.i, 'quiet'); break; }
          const opts = []; for (const o of os) for (const id of new Set(o.discard)) if (!D.COURT[id].bad) opts.push(id);
          const ch = await ask(S, p, { type: 'snatch', from: os[0].i, options: [...new Set(opts)] });
          const id = opts.includes(ch) ? ch : opts[0];
          const o = os.find(x => x.discard.includes(id));
          o.discard.splice(o.discard.indexOf(id), 1); p.hand.push(id);
          log(S, `   Перехват: ${nm(p)} забрали себе в руку «${D.COURT[id].name}» из сброса ${nmG(o)}`, p.i, 'steal');
          emit(S, 'spy', { a: p.i, t: o.i, ok: true, grab: id });
          break;
        }
        // Святые мощи: карта из своего сброса — в руку. Сыгранные в этот ход не берутся (v10.17): иначе мощи возвращали
        // сами себя — и через «Двойную игру» — без конца, каждый раз +1🪙. «Даже сыгранную в этот ход» — только у Аврелия и Летописца
        case 'fetchOne': {
          const opts = [...new Set(p.discard)];
          if (!opts.length) { log(S, `   В сбросе нет карт${(p.inPlay || []).length ? ' — сыгранные в этот ход не берутся' : ''}`, p.i, 'quiet'); break; }
          const ch = await ask(S, p, { type: 'fetchOne', options: opts });
          const id = opts.includes(ch) ? ch : opts[0];
          p.discard.splice(p.discard.indexOf(id), 1); p.hand.push(id);
          log(S, `   ${nm(p)} вернули в руку «${D.COURT[id].name}»`, p.i, 'draw');
          break;
        }
        case 'goldPerBanner': { const v = a * regCount(p); if (v) p.gold += v; break; }
        case 'shield': p.shield = 2; log(S, `   ${nm(p)}: до конца их следующего хода чужие Набеги и Твердыни у них ничего не забирают`, p.i, 'info'); break;
        // ---------- v10.22: фамильные карты Домов ----------
        case 'goldPerEstate': p.gold += a * p.estates.filter(e => !e.ruined && !ES(e).bad).length; break; // Торговый дом
        case 'swapEstate': await swapEstate(S, p); break; // Меняла
        case 'drawPerSym': { const n = Math.floor(sym(S, p, a) / b); if (n) drawCards(S, p, n); else log(S, `   ${D.SYM[a]} меньше ${b} — карт нет`, p.i, 'quiet'); break; } // Мудрость предков
        case 'ownRoll': await ownRoll(S, p); break; // Астролябия
        case 'goldPerCapture': { const n = (R.siegeRuin ? p.stats.siegeWins : p.stats.captured) || 0; /* 11.0: за удачные осады */ p.gold += n ? a * n : b; if (!n) log(S, `   ${R.siegeRuin ? 'Удачных осад' : 'Захватов'} за партию пока нет — +${b}🪙`, p.i, 'quiet'); break; } // Трофеи
        case 'raidNow': raidNow(S, p, a, b, ctx.houseAct && D.HOUSES[ctx.houseAct].act ? D.HOUSES[ctx.houseAct].act.name : null); break; // Пиратский рейд (a — сколько забирает каждый Набег, если задано; b — только один лучший Набег)
        case 'landUp': await landUp(S, p, a); break; // Медовые соты
        case 'sleep': { // Спячка: до броска — в этот ход без броска, +a🪙 за каждую вашу Землю
          if (p.turn.rolled) { log(S, `   Бросок уже был — Спячка не сработала`, p.i, 'quiet'); break; }
          const n = p.estates.filter(e => !e.ruined && ES(e).t === 'land' && !ES(e).bad).length;
          p.turn.rolled = true; p.turn.slept = true; p.gold += a * n;
          log(S, `   Спячка: в этот ход без броска — ${a}🪙 × ${n} ${D.plural(n, 'Земля', 'Земли', 'Земель')}`, p.i, 'info');
          emit(S, 'sleep', { p: p.i, gold: a * n, lands: n });
          break;
        }
        case 'goldPerPlay': p.gold += a * playedOf(p).length; break; // за каждую сыгранную в этот ход карту, и эту тоже (Прайд до 11.9)
        case 'goldPerRole': { const n = rolesPlayed(p); p.gold += a * n; log(S, `   +${a * n}🪙 за ${n} ${D.plural(n, 'роль', 'роли', 'ролей')} сыгранных карт`, p.i, 'gold'); break; } // 11.9: за каждую роль среди сыгранных в этот ход карт
        case 'swapHand': await swapHandCard(S, p); break; // Подмена
        case 'drawPerStage': { const st = stageOf(S, p); drawCards(S, p, a + st * (st ? faithsOf(S, p).length : 0)); break; } // Восход
        case 'truce': p.sanctum = (p.sanctum === true ? 10 : (p.sanctum || 0)) + (a || 10); /* аудит: складывается — со свитой жрецов («первый эффект ещё раз») 🧱 +4, было +2 */ log(S, `   Святое перемирие: до своего следующего хода у ${nmG(p)} 🧱 Стены +${p.sanctum}`, p.i, 'info'); emit(S, 'sanctum', { p: p.i, walls: p.sanctum }); break;
        // замысел бьёт по тому, кто его запустил (бросил кубики, купил); сработал от вашего броска или покупки — из банка
        case 'ambush': {
          const act = ctx.active;
          if (act && act !== p) {
            const amt = Math.min(a, act.gold); act.gold -= amt; p.gold += amt;
            if (amt) log(S, `   ${nm(p)} забрали ${amt}🪙 у ${nmG(act)}`, p.i, 'steal');
            else log(S, `   У ${nmG(act)} нет золота`, p.i, 'quiet');
          } else { p.gold += a; }
          break;
        }
        // Поджигатели: купленное соперником владение — сразу в руинах (стена не защищает); сработал от вашей покупки — ничего
        case 'ruinBought': {
          const act = ctx.active, uid = ctx.ev && ctx.ev.uid;
          const e = act && act !== p && uid != null ? act.estates.find(x => x.uid === uid) : null;
          if (!e || e.ruined || ES(e).fixed) { log(S, `   Обращать в руины нечего`, p.i, 'quiet'); break; }
          e.ruined = true;
          log(S, `   «${ES(e).name}» ${nmG(act)} — в руинах`, p.i, 'steal');
          emit(S, 'ruin', { p: act.i, uid: e.uid, by: p.i });
          break;
        }
      }
      if (S.winner !== null) return;
    }
  }

  // ---------- нападение: осада и шпионаж — по одному правилу ----------
  // сила = значок нападающего (⚔️ в осаде, 🔗 у шпиона; вместе с «до конца хода») + число на карте + способности + кубик;
  // защита = тот же значок защитника + стены (осада) или стража (шпион) + кубик; замок у каждого даёт +2. Больше — успех.
  // ab / db — нападающий / защитник бросает два кубика и берёт лучший (чудо «Неугасимое пламя»)
  const DIE1 = [0, 1, 1, 1, 1, 1, 1].map(x => x / 6), DIE2 = [0, 1, 3, 5, 7, 9, 11].map(x => x / 36);
  const attackOdds = (A, Dv, ab = false, db = false) => { const pa = ab ? DIE2 : DIE1, pd = db ? DIE2 : DIE1; let w = 0; for (let x = 1; x <= 6; x++) for (let y = 1; y <= 6; y++) if (A + x > Dv + y) w += pa[x] * pd[y]; return w; };
  const fightDie = (S, p) => (mods(S, p).fightBest ? Math.max(d6(S), d6(S)) : d6(S));
  // кого можно атаковать: единоверцев нельзя (модуль «Вера»)
  const sameFaith = (S, a, t) => faithsOf(S, a).some(f => faithsOf(S, t).includes(f));
  // перемирие: общая вера, которая запрещает единоверцам нападать (у Пламени, Клинка, Тени и Круга перемирия нет)
  const truce = (S, a, t) => faithsOf(S, a).some(f => D.FAITHS[f].truce !== false && faithsOf(S, t).includes(f));
  // v10.26: Святое перемирие больше не запрещает выбирать игрока целью — оно даёт 🧱 Стены +10 (см. walls)
  const targetsOf = (S, a) => (truceNow(S) ? [] : opps(S, a).filter(o => !truce(S, a, o))); // 11.7: Королевский мир — первые круги ни на кого
  const noTargetWhy = (S) => (truceNow(S) ? `Королевский мир — до ${anomOf(S).to + 1}-го круга нападать и шпионить нельзя` : 'соперники — единоверцы');
  function siegeOdds(S, a, t, bonus) {
    const A = sym(S, a, 'war') + bonus + (mods(S, a).siege || 0);
    const Dv = sym(S, t, 'war') + walls(S, t) + (mods(S, t).defense || 0) + (mods(S, t).shield || 0);
    return { A, D: Dv, p: attackOdds(A, Dv, !!mods(S, a).fightBest, !!mods(S, t).fightBest) };
  }
  function capturable(S, t, a, maxCost = 99) {
    if (mods(S, t).captureImmune) return [];
    if (R.siegeRuin) return t.estates.filter(e => { const d = ES(e); return !d.fixed && !e.ruined && !d.bad; }); // 11.0: в руины — владение любой цены
    return t.estates.filter(e => {
      const d = ES(e);
      if (d.fixed || e.ruined || d.bad) return false;
      if (d.cost > maxCost) return false;
      if (d.t === 'hold' && !canOwnEstate(a, e.id)) return false;
      return true;
    });
  }
  // аудит: Вымогатель отнимает владение «ценой до N🪙» — предел цены действует и в 11.0 (siegeRuin — только про осаду в руины)
  function takeable(S, t, a, maxCost = 99) {
    if (mods(S, t).captureImmune) return [];
    return t.estates.filter(e => { const d = ES(e); return !d.fixed && !e.ruined && !d.bad && d.cost <= maxCost && (d.t !== 'hold' || canOwnEstate(a, e.id)); });
  }
  function moveEstate(S, from, to, uid) {
    const k = from.estates.findIndex(e => e.uid === uid);
    if (k < 0) return null;
    const [e] = from.estates.splice(k, 1);
    to.estates.push(e);
    return e;
  }
  async function doSiege(S, a, bonus, ctx) {
    const fb = faithBan(S, a, 'attack');
    if (fb) { log(S, `   ${nm(a)}: вера «${D.FAITHS[fb].name}» запрещает нападать на владения`, a.i, 'info'); return; }
    const os = targetsOf(S, a);
    if (!os.length) { if (opps(S, a).length) log(S, `   Нападать не на кого: ${noTargetWhy(S, a)}`, a.i, 'info'); return; }
    const options = os.map(o => { const el = capturable(S, o, a, R.siegeLoot + (mods(S, a).lootPlus || 0)); return { i: o.i, ...siegeOdds(S, a, o, bonus), loot: el.length, lootIds: el.map(e => e.id), gold: o.gold }; });
    const ti = await ask(S, a, { type: 'target', kind: 'siege', bonus, options });
    const t = S.players[ti];
    if (!t || t === a) return;
    await siegeAt(S, a, t, bonus, ctx || {});
  }
  // само нападение на выбранного соперника; ctx.lossFee — сколько отдать защитнику при проигрыше (Вольфрада)
  async function siegeAt(S, a, t, bonus, ctx = {}) {
    const o = siegeOdds(S, a, t, bonus);
    (a.turn.did = a.turn.did || {}).attack = true;
    const ar = fightDie(S, a), dr = fightDie(S, t);
    const A = o.A + ar, Dv = o.D + dr;
    a.stats.sieges++;
    log(S, `⚔️ Осада: ${nm(a)} нападают на ${nmG(t)} — атака ${o.A}+${ar}🎲 = ${A}, оборона ${o.D}+${dr}🎲 = ${Dv}`, a.i, 'siege');
    const win = A > Dv;
    if (win) { a.stats.siegeWins++; }
    let got = null, gold = 0, ransom = null;
    if (win && R.siegeRuin) ({ got, gold } = await ruinWin(S, a, t));
    else if (win) {
      const el = capturable(S, t, a, R.siegeLoot + (mods(S, a).lootPlus || 0));
      if (el.length) {
        const uid = await ask(S, a, { type: 'capture', from: t.i, options: el.map(e => e.uid), ransom: !!R.siegeRansom });
        const e0 = el.find(x => x.uid === uid) || el[0];
        const price = ES(e0).cost;
        // откуп: жертва может оставить владение себе, заплатив нападающему его цену
        if (R.siegeRansom && t.gold >= price && await ask(S, t, { type: 'bribe', cost: price, from: a.i, estate: e0.id, uid: e0.uid, siege: true })) {
          t.gold -= price; a.gold += price; gold = price; ransom = e0.id;
          log(S, `   ${nm(a)} победили; ${nm(t)} откупились — ${price}🪙 за «${ES(e0).name}»`, a.i, 'bribe');
        } else {
          const e = moveEstate(S, t, a, e0.uid);
          // захваченное владение приходит в руинах: отстроится, когда первый раз сработает по правилу цвета; Капитан Дитрих — без руин
          if (e) { const clean = !!mods(S, a).cleanCapture; e.ruined = !clean; got = e.id; a.stats.captured++; t.stats.lost++; log(S, `   ${nm(a)} победили и забрали владение «${ES(e).name}» — ${clean ? 'без руин: Капитан Дитрих' : 'оно в руинах'}`, a.i, 'win'); }
        }
      } else { const im = mods(S, t).captureImmune ? modSources(S, t, 'captureImmune') : []; log(S, `   ${nm(a)} победили, но забрать нечего${im.length ? ` — владения ${nmG(t)} защищает «${im.join('», «')}»` : ''}`, a.i, 'win'); }
      const m = mods(S, a);
      if (m.siegeWinGold) { a.gold += m.siegeWinGold; log(S, `   ${nm(a)}: +${m.siegeWinGold}🪙 за победу`, a.i, 'gold'); }
    } else {
      log(S, `   ${nm(t)} отбились`, t.i, 'fail');
      lostAttack(S, a, t, ctx.lossFee || 0);
    }
    emit(S, 'siege', { a: a.i, t: t.i, A, D: Dv, ar, dr, win, got, gold, ransom, ruin: !!R.siegeRuin });
    await pause(S, 'siege');
  }

  // 11.0 (решение владельца): удачная осада — владение соперника в руинах, без захвата и разрушения; нападающий забирает
  // у соперника R.siegeGold🪙 (+ свита рыцарей), сколько у того есть. Руины отстраиваются, когда выпадает число владения
  async function ruinWin(S, a, t, opt = {}) {
    let got = null;
    const el = capturable(S, t, a);
    if (el.length) {
      const uid = await ask(S, a, { type: 'capture', from: t.i, options: el.map(e => e.uid), ruin: true });
      const e = el.find(x => x.uid === uid) || el[0];
      e.ruined = true; got = e.id; a.stats.captured++; t.stats.lost++;
      log(S, `   ${nm(a)} победили: «${ES(e).name}» ${nmG(t)} в руинах`, a.i, 'win');
    } else { const im = mods(S, t).captureImmune ? modSources(S, t, 'captureImmune') : []; log(S, `   ${nm(a)} победили, но разорить нечего${im.length ? ` — владения ${nmG(t)} защищает «${im.join('», «')}»` : ''}`, a.i, 'win'); }
    // аудит: Таран рушит Каменную стену и тогда, когда другого владения для руин нет (было — только вместе с ним); защиту Эдуарда уважаем
    if (opt.wall && !mods(S, t).captureImmune) { const w = t.estates.find(x => x.id === 'wall' && !x.ruined); if (w) { w.ruined = true; log(S, `   Таран заодно обрушил Каменную стену ${nmG(t)}`, a.i, 'win'); } }
    const want = (R.siegeGold || 0) + ((a.turn && a.turn.siegeGold) || 0) + (mods(S, a).siegeLoot || 0), gold = Math.min(want, t.gold); // + Готфрид, Ульрик
    if (gold > 0) { t.gold -= gold; a.gold += gold; log(S, `   ${nm(a)} забирают у ${nmG(t)} ${gold}🪙${a.turn && a.turn.siegeGold ? ' (со свитой рыцарей)' : ''}`, a.i, 'steal'); }
    const m = mods(S, a);
    if (m.siegeWinGold) { a.gold += m.siegeWinGold; log(S, `   ${nm(a)}: +${m.siegeWinGold}🪙 за победу`, a.i, 'gold'); }
    { const rg = mods(S, t).ruinedGold || 0; if (rg) { t.gold += rg; log(S, `   ${modSources(S, t, 'ruinedGold').join(', ') || 'Епископ Анно'}: ${nm(t)} получают ${rg}🪙 из банка — на восстановление`, t.i, 'gold'); } } // 11.2
    return { got, gold };
  }
  // проиграли нападение: Готье Кровавый (и бесплатное нападение Вольфрады) — золото тому, на кого нападали; защитнику — Хельга
  function lostAttack(S, a, t, fee) {
    const f = (mods(S, a).siegeLossFee || 0) + (fee || 0), v = Math.min(f, a.gold);
    if (v > 0) { a.gold -= v; t.gold += v; log(S, `   ${nm(a)} проиграли осаду — отдают ${v}🪙 ${nmD(t)}`, a.i, 'steal'); }
    defended(S, t);
  }
  function defended(S, t) { const g = mods(S, t).defendGold || 0; if (g) { t.gold += g; log(S, `   ${modSources(S, t, 'defendGold').join(', ') || 'Хельга'}: ${nm(t)} отбились — +${g}🪙`, t.i, 'gold'); } }

  // ---------- разрушение: осадные орудия; владение уходит из игры навсегда ----------
  function destroyable(S, t, maxCost = 99, flag = null) {
    if (mods(S, t).captureImmune) return [];
    return t.estates.filter(e => { const d = ES(e); if (d.bad) return false; if (d.fixed && flag !== 'wall') return false; return d.cost <= maxCost; });
  }
  function razeOdds(S, a, t, bonus, flag) {
    const A = sym(S, a, 'war') + bonus + (mods(S, a).siege || 0);
    const Dv = sym(S, t, 'war') + (flag === 'nowalls' ? 0 : walls(S, t)) + (mods(S, t).defense || 0) + (mods(S, t).shield || 0);
    return { A, D: Dv, p: attackOdds(A, Dv, !!mods(S, a).fightBest, !!mods(S, t).fightBest) };
  }
  async function doRaze(S, a, bonus, maxCost, flag) {
    const fb = faithBan(S, a, 'attack');
    if (fb) { log(S, `   ${nm(a)}: вера «${D.FAITHS[fb].name}» запрещает нападать на владения`, a.i, 'info'); return; }
    const os = targetsOf(S, a);
    if (!os.length) { if (opps(S, a).length) log(S, `   Нападать не на кого: ${noTargetWhy(S, a)}`, a.i, 'info'); return; }
    const options = os.map(o => ({ i: o.i, ...razeOdds(S, a, o, bonus, flag), loot: (R.siegeRuin ? capturable(S, o, a) : destroyable(S, o, maxCost, flag)).length, gold: o.gold }));
    const ti = await ask(S, a, { type: 'target', kind: 'raze', bonus, maxCost, flag, options });
    const t = S.players[ti];
    if (!t || t === a) return;
    const o = razeOdds(S, a, t, bonus, flag);
    (a.turn.did = a.turn.did || {}).attack = true;
    const ar = fightDie(S, a), dr = fightDie(S, t), A = o.A + ar, Dv = o.D + dr;
    a.stats.sieges++;
    log(S, `💥 Разрушение: ${nm(a)} обстреливают ${nmG(t)} — атака ${o.A}+${ar}🎲 = ${A}, оборона ${o.D}+${dr}🎲 = ${Dv}`, a.i, 'siege');
    const win = A > Dv;
    let gone = null, gold = 0, got = null;
    if (win && R.siegeRuin) { a.stats.siegeWins++; ({ got, gold } = await ruinWin(S, a, t, { wall: flag === 'wall' })); }
    else if (win) {
      a.stats.siegeWins++;
      const el = destroyable(S, t, maxCost, flag);
      if (el.length) {
        const uid = await ask(S, a, { type: 'raze', from: t.i, options: el.map(e => e.uid) });
        const e0 = el.find(x => x.uid === uid) || el[0];
        t.estates.splice(t.estates.indexOf(e0), 1); S.destroyed.push(e0.id); gone = e0.id; t.stats.lost++; a.stats.destroyed++;
        log(S, `   «${ES(e0).name}» ${nmG(t)} разрушено и уходит из игры`, a.i, 'win');
        // Таран: заодно рушит одну Каменную стену соперника
        if (flag === 'wall') { const w = t.estates.find(e => e.id === 'wall' && !e.ruined); if (w) { t.estates.splice(t.estates.indexOf(w), 1); S.destroyed.push('wall'); t.stats.lost++; a.stats.destroyed++; log(S, `   Таран заодно ломает Каменную стену ${nmG(t)}`, a.i, 'win'); } }
      } else { const im = mods(S, t).captureImmune ? modSources(S, t, 'captureImmune') : []; log(S, `   Разрушать нечего${im.length ? ` — владения ${nmG(t)} защищает «${im.join('», «')}»` : ''}`, a.i, 'win'); }
      const m = mods(S, a);
      if (m.siegeWinGold) { a.gold += m.siegeWinGold; log(S, `   ${nm(a)}: +${m.siegeWinGold}🪙 за победу`, a.i, 'gold'); }
    } else { log(S, `   ${nm(t)} отбились`, t.i, 'fail'); lostAttack(S, a, t, 0); }
    emit(S, 'siege', { a: a.i, t: t.i, A, D: Dv, ar, dr, win, raze: true, gone, gold, got, ruin: !!R.siegeRuin });
    await pause(S, 'siege');
  }
  // подбросить проклятие (v10.14): шпионаж (+3🔗) против 🔗 и стражи соперника; удача — проклятие у него на столе,
  // провал или откуп — проклятие замешивается обратно в колоду владений
  // 11.0: беда одноразовая — не подбросили, уходит из игры
  function plantBack(S, id) { if (R.badOnce) S.destroyed.push(id); else backToDeck(S, 'estate', id); }
  async function doPlantEstate(S, a, id, bonus = R.plantSpy || 3) {
    const fb = faithBan(S, a, 'spy');
    const os = targetsOf(S, a);
    if (fb || !os.length) { plantBack(S, id); log(S, `   Подбросить некому${fb ? ` — вера «${D.FAITHS[fb].name}» запрещает шпионить` : ''}: «${ES(id).name}» ${R.badOnce ? 'уходит из игры' : 'замешано обратно в колоду владений'}`, a.i, 'info'); return; }
    const sure = !!mods(S, a).curseSure; // Лукреция Отравительница (v10.21): без броска и без откупа
    const options = os.map(o => Object.assign({ i: o.i, ...spyInfo(S, a, o, bonus, true), gold: o.gold }, sure ? { p: 1, ok: true, sure: true } : {}));
    const ti = await ask(S, a, { type: 'target', kind: 'plantEstate', bonus, estate: id, options });
    const t = S.players[ti] && S.players[ti] !== a ? S.players[ti] : os[0];
    const info = spyInfo(S, a, t, bonus, true);
    (a.turn.did = a.turn.did || {}).attack = true;
    a.stats.spies = (a.stats.spies || 0) + 1;
    if (sure) {
      log(S, `⬛ Подбросить: ${nm(a)} → ${nmG(t)} «${ES(id).name}» — ${modSources(S, a, 'curseSure').join(', ') || 'Лукреция'}: без броска, откупиться нельзя`, a.i, 'steal');
      t.estates.push({ uid: S.uid++, id, by: a.i }); darkWin(S, a); spyAllyGold(S, a, t);
      emit(S, 'spy', { a: a.i, t: t.i, ok: true, plantEstate: id, sure: true });
      return;
    }
    if (await buyoff(S, a, t, info, { plantEstate: id })) { plantBack(S, id); return; }
    const ar = fightDie(S, a), gr = fightDie(S, t), At = info.A + ar, Gt = info.G + gr;
    const ok = At > Gt;
    log(S, `⬛ Подбросить: ${nm(a)} → ${nmG(t)} «${ES(id).name}», шпион ${info.A}+${ar}🎲 = ${At}, стража ${info.G}+${gr}🎲 = ${Gt}: ${ok ? 'удача — проклятие у них' : (R.badOnce ? 'провал, проклятие уходит из игры' : 'провал, проклятие замешано обратно в колоду владений')}`, a.i, ok ? 'steal' : 'fail');
    if (ok) { t.estates.push({ uid: S.uid++, id, by: a.i }); darkWin(S, a); spyAllyGold(S, a, t); } else { plantBack(S, id); defended(S, t); }
    emit(S, 'spy', { a: a.i, t: t.i, ok, plantEstate: id, ar, gr, A: At, G: Gt });
  }
  // Морена Шёпот: проклятие легло или козни удались — ещё золото
  // 11.0: свита шпионов — за каждый удачный шпионаж в этот ход ещё золото из кошелька соперника
  function spyAllyGold(S, a, t) {
    const v = Math.min((a.turn && a.turn.spyGold) || 0, t.gold);
    if (v > 0) { t.gold -= v; a.gold += v; log(S, `   Свита шпионов: ${nm(a)} забирают у ${nmG(t)} ещё ${v}🪙`, a.i, 'steal'); }
  }
  function darkWin(S, a) { const g = mods(S, a).darkWinGold || 0; if (g) { a.gold += g; log(S, `   ${modSources(S, a, 'darkWinGold').join(', ') || 'Морена'}: +${g}🪙`, a.i, 'gold'); } }

  // ---------- шпионаж ----------
  // одна защита на всё: от шпионов, как и от нападений, — 🧱 Стены (своя 🛡 Стража убрана)
  // от шпиона замок защищает не целиком: R.spyCastle — доля родовых 🧱 (1 — все, 0.5 — половина, 0 — замок не мешает шпиону)
  const spyWalls = (S, t) => walls(S, t) - Math.ceil((R.baseWalls || 0) * (1 - (R.spyCastle == null ? 1 : R.spyCastle))); // 🧱 против шпиона: замок — вполовину
  const guardOf = (S, t) => spyWalls(S, t) + (mods(S, t).guard || 0) + (mods(S, t).shield || 0);
  // dark — проклятие или козни (v10.21): Морена сильнее (darkSpy), Ведана защищает (darkGuard)
  function spyInfo(S, a, t, bonus, dark) {
    const ma = mods(S, a), grow = ma.spyGrow ? Math.min(ma.spyGrow, a.spyGrowN || 0) : 0; // Леди Вивьен (v10.22)
    const A = sym(S, a, 'int') + bonus + (ma.spy || 0) + grow + (dark ? (ma.darkSpy || 0) : 0);
    const G = sym(S, t, 'int') + guardOf(S, t) + (dark ? (mods(S, t).darkGuard || 0) : 0);
    const p = attackOdds(A, G, !!mods(S, a).fightBest, !!mods(S, t).fightBest);
    return { A, G, p, ok: p >= 0.5 };
  }
  // откуп: до броска жертва может заплатить шпиону 3🪙 за каждую 🔗 разницы сил (не меньше 3🪙) — шпионаж отменён
  const buyoffCost = (info) => (R.spyBuyoff || 0) * Math.max(1, info.A - info.G);
  async function buyoff(S, a, t, info, extra) {
    if (!R.spyBuyoff) return false;
    if (!(info.p > 0)) return false; // v10.26: шпиону не пробить защиту (например, 🧱+10 у Эдуарда или в Святое перемирие) — откуп не предлагаем
    const cost = buyoffCost(info);
    if (t.gold < cost) return false;
    const yes = await ask(S, t, Object.assign({ type: 'buyoff', cost, from: a.i, A: info.A, G: info.G, odds: info.p }, extra || {}));
    if (!yes) return false;
    t.gold -= cost; a.gold += cost;
    log(S, `   ${nm(t)} откупились от шпионажа — ${cost}🪙 ${nmD(a)}`, t.i, 'bribe');
    emit(S, 'spy', { a: a.i, t: t.i, ok: false, buyoff: cost });
    return true;
  }
  async function doSpy(S, a, bonus, effect, param, ctx) {
    const fb = faithBan(S, a, 'spy');
    if (fb) { log(S, `   ${nm(a)}: вера «${D.FAITHS[fb].name}» запрещает шпионить`, a.i, 'info'); return; }
    const os = targetsOf(S, a);
    if (!os.length) { if (opps(S, a).length) log(S, `   Шпионить не за кем: ${noTargetWhy(S, a)}`, a.i, 'info'); return; }
    const dark = !!(ctx && ctx.card && D.COURT[ctx.card] && D.COURT[ctx.card].scheme); // козни
    const options = os.map(o => ({ i: o.i, ...spyInfo(S, a, o, bonus, dark), gold: o.gold, plots: o.plots.length, plotsOk: !!(o.plots.length && !mods(S, o).plotProtect), lootIds: effect === 'estate' ? takeable(S, o, a, param).map(e => e.id) : [] })); // аудит: с пределом цены
    const ti = await ask(S, a, { type: 'target', kind: 'spy', bonus, effect, param, options });
    const t = S.players[ti];
    if (!t || t === a) return;
    const info = spyInfo(S, a, t, bonus, dark);
    (a.turn.did = a.turn.did || {}).attack = true;
    if (await buyoff(S, a, t, info, { effect, param, card: ctx && ctx.card || null, src: ctx && ctx.src || null })) return;
    const ar = fightDie(S, a), gr = fightDie(S, t);
    const At = info.A + ar, Gt = info.G + gr;
    a.stats.spies = (a.stats.spies || 0) + 1;
    if (At <= Gt) {
      log(S, `🗝 Шпионаж: ${nm(a)} против ${nmG(t)} — шпион ${info.A}+${ar}🎲 = ${At}, стража ${info.G}+${gr}🎲 = ${Gt}: провал`, a.i, 'fail');
      defended(S, t);
      emit(S, 'spy', { a: a.i, t: t.i, ok: false, ar, gr, A: At, G: Gt });
      return;
    }
    log(S, `🗝 Шпионаж: ${nm(a)} против ${nmG(t)} — шпион ${info.A}+${ar}🎲 = ${At}, стража ${info.G}+${gr}🎲 = ${Gt}: удача`, a.i, 'siege');
    if (dark) darkWin(S, a);
    const ma = mods(S, a), mt = mods(S, t);
    if (ma.spyGrow && (a.spyGrowN || 0) < ma.spyGrow) { a.spyGrowN = (a.spyGrowN || 0) + 1; log(S, `   Леди Вивьен: следующие шпионажи ${nmG(a)} сильнее — +${a.spyGrowN}🔗`, a.i, 'info'); }
    const nothing = () => { log(S, `   Удача, но взять нечего`, a.i, 'quiet'); emit(S, 'spy', { a: a.i, t: t.i, ok: true, none: true, ar, gr, A: At, G: Gt }); };
    spyAllyGold(S, a, t);
    if (ma.spyWinGold) { const v = Math.min(ma.spyWinGold, t.gold); t.gold -= v; a.gold += v; log(S, v ? `   ${nm(a)}: ещё ${v}🪙 у ${nmG(t)} за удачный шпионаж` : `   ${nm(a)}: за удачный шпионаж взять у ${nmG(t)} нечего`, a.i, v ? 'steal' : 'quiet'); } // 11.2: у цели, а не из банка
    if (effect === 'sabotage') {
      if (t.plots.length && !mt.plotProtect) {
        const k = Math.floor(rnd(S) * t.plots.length);
        const [pl] = t.plots.splice(k, 1);
        t.discard.push(pl.id);
        log(S, `   ${nm(a)} сорвали замысел ${nmG(t)}: «${D.COURT[pl.id].name}» ушёл в сброс`, a.i, 'steal');
        emit(S, 'spy', { a: a.i, t: t.i, ok: true, ar, gr, A: At, G: Gt });
        return;
      }
      if (on(S, 'seats') && !mt.seatGuard && (t.seats || []).length) {
        const opts = t.seats.map((id, k) => ({ i: t.i, k, id }));
        const ch = await ask(S, a, { type: 'unseat', options: opts });
        const o = (ch != null && opts[ch]) || opts[0];
        if (t.seats[o.k] === o.id) {
          t.seats.splice(o.k, 1); t.discard.push(o.id);
          log(S, `   ${nm(a)} устроили опалу: «${D.COURT[o.id].name}» ${nmG(t)} уходит в их сброс`, a.i, 'steal');
          emit(S, 'unseat', { a: a.i, t: t.i, id: o.id });
          await trimSeats(S, t);
        }
        emit(S, 'spy', { a: a.i, t: t.i, ok: true, ar, gr, A: At, G: Gt, unseat: o.id });
        return;
      }
      return nothing();
    }
    if (effect === 'estate') {
      const el = takeable(S, t, a, param); // аудит: было capturable — в 11.0 без предела цены, Вымогатель брал и Рудник за 5🪙
      if (el.length) {
        const uid = await ask(S, a, { type: 'capture', from: t.i, options: el.map(e => e.uid), blackmail: true });
        const e0 = el.find(e => e.uid === uid) || el[0];
        const e = moveEstate(S, t, a, e0.uid);
        if (e) { a.stats.captured++; t.stats.lost++; log(S, `   Вымогательство: владение «${ES(e).name}» переходит от ${nmG(t)} к ${nm(a)}`, a.i, 'steal'); }
        updateTitles(S);
        emit(S, 'spy', { a: a.i, t: t.i, ok: true, estate: e ? e.id : null, ar, gr, A: At, G: Gt });
        return;
      }
      if (mods(S, t).captureImmune) log(S, `   Владения ${nmG(t)} защищает «${modSources(S, t, 'captureImmune').join('», «')}» — отнять нельзя`, a.i, 'quiet');
      return nothing();
    }
    const done = (x) => emit(S, 'spy', Object.assign({ a: a.i, t: t.i, ok: true, ar, gr, A: At, G: Gt }, x));
    if (effect === 'grab') {
      // перехват: карта из сброса соперника — в ваш сброс
      if (t.discard.length) {
        const ch = await ask(S, a, { type: 'grab', from: t.i, options: [...new Set(t.discard)] });
        const id = t.discard.includes(ch) ? ch : t.discard[0];
        t.discard.splice(t.discard.indexOf(id), 1); a.discard.push(id);
        log(S, `   Перехват: ${nm(a)} забрали из сброса ${nmG(t)} «${D.COURT[id].name}»`, a.i, 'steal');
        done({ grab: id }); return;
      }
      return nothing();
    }
    if (effect === 'burn') {
      if (t.discard.length) {
        const ch = await ask(S, a, { type: 'burn', from: t.i, max: param, options: [...new Set(t.discard)] });
        const list = (Array.isArray(ch) ? ch : [ch]).filter(Boolean).slice(0, param);
        const burnt = [];
        for (const id of list) { const k = t.discard.indexOf(id); if (k >= 0) { t.discard.splice(k, 1); t.trashed.push(id); burnt.push(D.COURT[id].name); } }
        while (burnt.length < param && t.discard.length) { const id = t.discard.pop(); t.trashed.push(id); burnt.push(D.COURT[id].name); }
        log(S, `   Поджог архива: у ${nmG(t)} сгорели ${burnt.map(x => `«${x}»`).join(', ')}`, a.i, 'steal');
        done({ burn: burnt.length }); return;
      }
      return nothing();
    }
    if (effect === 'poach') {
      // вербовка: вассал соперника переходит к вам, вы платите ему напечатанную цену
      const can = a.vassals.length < needOf(S, 'v');
      const half = !!R.poachHalf, priceOf = (id) => (half ? Math.ceil(D.BAN[id].cost / 2) : D.BAN[id].cost); // poachHalf: половина цены — в банк
      const opts = can ? t.vassals.filter(id => priceOf(id) <= a.gold && !faithBan(S, a, 'hire_' + D.BAN[id].dir)) : [];
      if (opts.length) {
        const ch = await ask(S, a, { type: 'poach', from: t.i, options: opts });
        const id = opts.includes(ch) ? ch : opts[0];
        const price = priceOf(id);
        a.gold -= price; if (!half) t.gold += price;
        t.vassals.splice(t.vassals.indexOf(id), 1); a.vassals.push(id);
        log(S, `   Вербовка: ${nm(a)} переманили у ${nmG(t)} вассала «${D.regName(D.BAN[id])}», заплатив ${half ? `в банк ${price}🪙` : `им ${price}🪙`}`, a.i, 'steal');
        checkGoal(S, a);
        done({ poach: id }); return;
      }
      return nothing();
    }
    if (effect === 'distract') {
      if (t.lords.length) {
        const ch = await ask(S, a, { type: 'distract', from: t.i, options: t.lords.slice() });
        const id = t.lords.includes(ch) ? ch : t.lords[0];
        t.distracted = { id, left: 0 };
        log(S, `   Куртизанка: «${D.regName(D.BAN[id])}» ${nmG(t)} не действует до конца их следующего хода`, a.i, 'steal');
        done({ distract: id }); return;
      }
      return nothing();
    }
    if (effect === 'lock') { // Куртизанка: в свой следующий ход соперник не нанимает знамён
      t.lockNext = true;
      log(S, `   Куртизанка: в свой следующий ход ${nm(t)} не смогут нанимать знамёна`, a.i, 'steal');
      done({ lock: true }); return;
    }
    if (effect === 'tax') { // Смутьян: соперник отдаёт в банк по param🪙 за каждое своё знамя
      const amt = Math.min(t.gold, regCount(t) * param);
      if (amt > 0) { t.gold -= amt; log(S, `   Смута: ${nm(t)} отдают в банк ${amt}🪙 (${param}🪙 за каждое знамя)`, a.i, 'steal'); done({ tax: amt }); return; }
      return nothing();
    }
    if (effect === 'riot') {
      if (t.greats.length) { // смута дорожит содержание великих лордов — как на картах и в окнах (с 10.24 содержание платят и вассалы)
        t.upkeepExtra = (t.upkeepExtra || 0) + param;
        log(S, `   Смута: в следующий ход ${nm(t)} заплатят за содержание на ${param}🪙 больше`, a.i, 'steal');
        done({ riot: param }); return;
      }
      return nothing();
    }
    if (effect === 'arson') { // Поджог: соперник теряет param🪙 — в банк
      const amt = Math.min(param, t.gold);
      if (amt > 0) { t.gold -= amt; log(S, `   Поджог: ${nm(t)} теряют ${amt}🪙`, a.i, 'steal'); done({ arson: amt }); return; }
      return nothing();
    }
    if (effect === 'denounce' || effect === 'feast') { // Донос: param случайных карт из руки — в сброс; Отравленный пир: одна карта и param🪙 в банк
      const gone = [];
      for (let k = 0; k < (effect === 'feast' ? 1 : param) && t.hand.length; k++) { const [id] = t.hand.splice(Math.floor(rnd(S) * t.hand.length), 1); t.discard.push(id); gone.push(id); }
      const amt = effect === 'feast' ? Math.min(param, t.gold) : 0;
      t.gold -= amt;
      if (!gone.length && !amt) return nothing();
      const what = [gone.length ? `сбрасывают ${gone.map(x => `«${D.COURT[x].name}»`).join(', ')}` : '', amt ? `теряют ${amt}🪙` : ''].filter(Boolean).join(' и ');
      log(S, `   ${effect === 'feast' ? 'Отравленный пир' : 'Донос'}: ${nm(t)} ${what}`, a.i, 'steal');
      done({ toss: gone, lose: amt }); return;
    }
    if (effect === 'handCard') { // Шёпот розы (v10.22): случайная карта из руки соперника — вам в руку
      const ks = handFree(t);
      if (!ks.length) return nothing();
      const k = ks[Math.floor(rnd(S) * ks.length)];
      const [id] = t.hand.splice(k, 1); a.hand.push(id);
      log(S, `   Шёпот розы: ${nm(a)} забрали из руки ${nmG(t)} «${D.COURT[id].name}»`, a.i, 'steal');
      done({ handCard: id }); return;
    }
    if (effect === 'slander') { // Клевета: в свой следующий ход он не покупает карты двора
      t.slanderNext = true;
      log(S, `   Клевета: в свой следующий ход ${nm(t)} не смогут покупать карты двора`, a.i, 'steal');
      done({ slander: true }); return;
    }
    const amt = Math.min(param + (ma.stealBonus || 0), t.gold);
    t.gold -= amt; a.gold += amt; a.stats.stolen += amt;
    log(S, `   Кража: ${nm(a)} забрали ${amt}🪙 у ${nmG(t)}`, a.i, 'steal');
    emit(S, 'spy', { a: a.i, t: t.i, ok: true, amt, ar, gr, A: At, G: Gt });
  }

  // 11.4: обет Алой Чаши — свои грехи из игры не убирать
  const keepSin = (S, p) => !!faithBan(S, p, 'keep_sin');
  const trashLock = (S, p) => { const bi = borrowIdx(p), out = bi >= 0 ? [bi] : []; if (keepSin(S, p)) p.hand.forEach((id, k) => { if (sinKey(id) && !out.includes(k)) out.push(k); }); return out; };
  async function doTrash(S, p, n, each = 0, need = 0) {
    const lock = trashLock(S, p);
    if (!p.hand.some((_, k) => !lock.includes(k))) return 0;
    const idxs = await ask(S, p, { type: 'trash', max: n, each, need, label: (p.turn && p.turn.trashLabel) || '', lock });
    if (!Array.isArray(idxs) || !idxs.length) return 0;
    const sorted = [...new Set(idxs)].filter(i => i >= 0 && i < p.hand.length && !lock.includes(i)).sort((x, y) => y - x).slice(0, n);
    const names = [];
    for (const i of sorted) { const [id] = p.hand.splice(i, 1); names.push(D.COURT[id].name); (p.trashed = p.trashed || []).push(id); }
    if (names.length) log(S, `   ${nm(p)} убрали из колоды навсегда: ${names.join(', ')}${each ? ` (+${each * names.length}🪙)` : ''}`, p.i, 'trash');
    if (each) p.gold += each * names.length;
    return names.length;
  }

  // 11.2, Сестра Беата: убрать из игры до n карт своего сброса (можно ни одной)
  async function trashDiscard(S, p, n) {
    const pile = discardOf(p);
    if (!pile.length) { log(S, `   ${nm(p)}: сброс пуст — убирать нечего`, p.i, 'quiet'); return 0; }
    let idx = await ask(S, p, { type: 'trash', cards: pile, max: n, need: 0, each: 0, label: 'Убрать из игры — из сброса' });
    idx = [...new Set((Array.isArray(idx) ? idx : []).filter(k => k >= 0 && k < pile.length && !(keepSin(S, p) && sinKey(pile[k]))))].slice(0, n);
    const gone = idx.map(k => pile[k]);
    for (const id of gone) takeFromDiscard(p, id);
    (p.trashed = p.trashed || []).push(...gone);
    if (gone.length) log(S, `   ${nm(p)} убрали из игры карты из сброса: ${gone.map(x => `«${D.COURT[x].name}»`).join(', ')}`, p.i, 'trash');
    return gone.length;
  }
  // обряд (v10.30): карты из руки — в свой сброс; одолженную карту сбросить нельзя
  async function discardHand(S, p, n, label) {
    if (!handFree(p).length) return 0;
    const bi = borrowIdx(p);
    const idxs = await ask(S, p, { type: 'trash', discard: true, max: n, need: n, each: 0, label, lock: bi >= 0 ? [bi] : [] });
    if (!Array.isArray(idxs) || !idxs.length) return 0;
    const sorted = [...new Set(idxs)].filter(i => i >= 0 && i < p.hand.length && i !== bi).sort((x, y) => y - x).slice(0, n);
    const names = [];
    for (const i of sorted) { const [id] = p.hand.splice(i, 1); names.push(D.COURT[id].name); p.discard.push(id); }
    if (names.length) log(S, `   ${nm(p)} сбросили: ${names.join(', ')}`, p.i, 'quiet');
    return names.length;
  }

  // ---------- вера ----------
  // 11.4: у каждой веры своё условие принятия (D.FAITHS[f].req), скидок Дома нет
  // все карты двора игрока: колода, рука, сброс, сыгранные в этот ход (одолженная «Чужими руками» — не его)
  const ownCards = (p) => { const out = [...p.deck, ...p.hand, ...p.discard, ...(p.inPlay || [])], b = p.borrow && !p.borrow.played ? out.indexOf(p.borrow.id, p.deck.length) : -1; if (b >= 0) out.splice(b, 1); return out; };
  function faithReq(S, p, f) {
    const F = D.FAITHS[f], q = F.req || {};
    let have = 0;
    switch (q.k) {
      case 'sym': have = sym(S, p, q.s); break;
      case 'est': have = p.estates.filter(e => !e.ruined && ES(e).t === q.t).length; break;
      case 'sin': have = sinsOf(p).length; break;
      case 'beda': have = (p.stats && p.stats.bedaHits) || 0; break;
      case 'gold': have = p.gold; break;
      case 'role': have = ownCards(p).filter(id => D.COURT[id] && D.COURT[id].role === q.r).length; break;
      case 'cards': have = ownCards(p).length; break;
    }
    const need = q.n || 1;
    return { k: q.k, need, have, ok: have >= need, text: F.reqText || '' };
  }
  // две веры — пока у вас Архиепископ Григорий (даже отвлечённый Куртизанкой: веры за ход не меняются)
  const faithMax = (S, p) => (mods(S, p).twoFaiths || allBans(p).some(id => (D.BAN[id].mods || {}).twoFaiths) ? 2 : 1);
  function canAdopt(S, p, f) {
    if (!on(S, 'faith') || !D.FAITHS[f]) return 'Модуль «Вера» выключен';
    if (S.faithRow && !S.faithRow.includes(f)) return 'Этой веры нет в партии';
    if (p.faiths.includes(f)) return 'Вы уже исповедуете эту веру';
    if (p.faiths.length >= faithMax(S, p)) return p.faiths.length ? 'Сначала отрекитесь от своей веры' : 'Нельзя';
    if (p.turn.renounced) return 'Новую веру можно принять со следующего хода';
    const r = faithReq(S, p, f);
    if (!r.ok) return `Условие: ${r.text}${r.need > 1 ? ` (сейчас ${r.have})` : ''}`;
    return null;
  }
  async function adoptFaith(S, p, f) {
    if (S.winner !== null || S.players[S.cur] !== p) return { ok: false, why: 'Сейчас не ваш ход' };
    const why = canAdopt(S, p, f);
    if (why) return { ok: false, why };
    p.faiths.push(f);
    const F = D.FAITHS[f], g = mods(S, p).faithAdoptGold || 0;
    if (g) p.gold += g;
    log(S, `${F.icon} ${nm(p)} приняли веру «${F.name}»: ${F.text.replace(/\.$/, '')}. Обет: ${F.oathText.replace(/\.$/, '').replace(/^./, (x) => x.toLowerCase())}${g ? `. +${g}🪙` : ''}`, p.i, 'faith');
    // карты веры: их получает тот, кто принял веру первым (пока они у веры)
    const got = S.faithPool && S.faithPool[f] ? S.faithPool[f].splice(0) : [];
    if (got.length) { for (const id of got) gainCourt(S, p, id); log(S, `   Карты веры — ${R.gainTo === 'deck' ? 'в колоду' : 'в сброс'} ${nmG(p)}: ${got.map(id => `«${D.COURT[id].name}»`).join(', ')}`, p.i, 'faith'); }
    emit(S, 'faith', { p: p.i, id: f, adopt: true });
    emit(S, 'change');
    return { ok: true };
  }
  async function renounceFaith(S, p, f) {
    if (S.winner !== null || S.players[S.cur] !== p) return { ok: false, why: 'Сейчас не ваш ход' };
    if (!p.faiths.includes(f)) return { ok: false, why: 'Вы не исповедуете эту веру' };
    if (D.FAITHS[f].oath === 'no_renounce' && !oathFree(p)) return { ok: false, why: `Обет «${D.FAITHS[f].name}»: отречься нельзя` };
    const cost = mods(S, p).freeRenounce ? 0 : (R.renounceCost || 3);
    if (p.gold < cost) return { ok: false, why: `Нужно ${cost}🪙` };
    p.gold -= cost; p.turn.renounced = true;
    dropFaith(S, p, f, `${nm(p)} отреклись от веры «${D.FAITHS[f].name}»${cost ? ` (−${cost}🪙)` : ''}`);
    emit(S, 'change');
    return { ok: true };
  }
  // уйти из веры: карты этой веры уходят из колоды, руки, сброса, замыслов — обратно к вере
  function dropFaith(S, p, f, why) {
    p.faiths = p.faiths.filter(x => x !== f);
    log(S, why, p.i, 'faith');
    // чудо этой веры уходит вместе с верой
    { const gone = (p.miracles || []).filter(id => RIT[id] && RIT[id].faith === f); if (gone.length) { p.miracles = p.miracles.filter(id => !gone.includes(id)); log(S, `   Чудеса уходят вместе с верой: ${gone.map(id => `«${RIT[id].miracle.name}»`).join(', ')}`, p.i, 'faith'); } }
    // карты этой веры уходят из колоды, руки, сброса, замыслов — обратно к вере
    { const mine = new Set(D.FAITHS[f].cards || []), back = [];
      for (const k of ['deck', 'hand', 'discard', 'inPlay', 'seats']) { const pile = p[k] || []; for (let x = pile.length - 1; x >= 0; x--) if (mine.has(pile[x])) back.push(...pile.splice(x, 1)); }
      for (let x = p.plots.length - 1; x >= 0; x--) if (mine.has(p.plots[x].id)) back.push(p.plots.splice(x, 1)[0].id);
      if (back.length) { (S.faithPool = S.faithPool || {})[f] = (S.faithPool[f] || []).concat(back); log(S, `   Карты веры возвращаются к вере: ${back.map(id => `«${D.COURT[id].name}»`).join(', ')}`, p.i, 'faith'); } }
    emit(S, 'faith', { p: p.i, id: f, adopt: false });
  }
  // ушёл Архиепископ Григорий — двух вер больше нельзя: одну оставьте, от другой отрекаетесь бесплатно
  async function trimFaiths(S, p) {
    for (let g = 0; g < 3 && (p.faiths || []).length > faithMax(S, p); g++) {
      let keep = await ask(S, p, { type: 'faithKeep', options: p.faiths.slice() });
      if (!p.faiths.includes(keep)) keep = p.faiths[0];
      const drop = p.faiths.find(f => f !== keep);
      dropFaith(S, p, drop, `${nm(p)}: без Архиепископа Григория две веры нельзя — остаётся «${D.FAITHS[keep].name}», от «${D.FAITHS[drop].name}» отреклись без платы`);
    }
  }

  // ---------- обряд веры (11.4): бесплатно, раз в ход у каждой вашей веры ----------
  function riteBlock(S, p, f) {
    if (!on(S, 'faith')) return 'Модуль «Вера» выключен';
    if (S.winner !== null || S.players[S.cur] !== p) return 'Сейчас не ваш ход';
    if (!p.faiths.includes(f)) return 'Это не ваша вера';
    if (!faithActive(S, p)) return 'Проклятая реликвия: вера не действует';
    // Тит и Иероним, ступень III Неугасимого Света — ещё по обряду каждой вере
    { const m = mods(S, p), more = (m.riteTwice || 0) + (m.riteExtra || 0), used = (p.turn && p.turn.riteCnt && p.turn.riteCnt[f]) || 0, two = p.faiths.length > 1 ? ' этой веры' : '';
      if (used >= 1 + more) return more ? `Обряды${two} на этот ход закончились` : `Обряд${two} уже был в этот ход`; }
    const F = D.FAITHS[f];
    if (F.rite.fx.some(op => op[0] === 'trashGold' || op[0] === 'trash') && !handFree(p).length) return 'Нет карт в руке';
    if (F.rite.fx.some(op => op[0] === 'spy') && (faithBan(S, p, 'spy') || !targetsOf(S, p).length)) return 'Шпионить не у кого';
    return null;
  }
  async function rite(S, p, f) {
    const why = riteBlock(S, p, f);
    if (why) return { ok: false, why };
    const F = D.FAITHS[f];
    (p.turn.rites = p.turn.rites || {})[f] = true; p.turn.riteN = (p.turn.riteN || 0) + 1;
    const rc = p.turn.riteCnt = p.turn.riteCnt || {}; rc[f] = (rc[f] || 0) + 1;
    p.turn.trashLabel = `Обряд «${F.rite.name}»`;
    try {
      (p.turn.did = p.turn.did || {}).rite = true;
      log(S, `${F.icon} ${nm(p)}: обряд «${F.rite.name}» (${F.name})`, p.i, 'faith');
      const g0 = p.gold;
      await applyFx(S, p, F.rite.fx, { rite: f });
      { const rg = mods(S, p).riteGold || 0; if (rg) { p.gold += rg; log(S, `   ${modSources(S, p, 'riteGold').join(', ')}: +${rg}🪙 за обряд`, p.i, 'gold'); } } // Брат Лукас, Патриарх Иероним, Неугасимый Свет
      emit(S, 'rite', { p: p.i, id: f, gold: p.gold - g0 });
      await fire(S, 'rite', { p, id: f });
    } finally { p.turn.trashLabel = ''; }
    emit(S, 'change');
    return { ok: true };
  }

  // ---------- 11.5, очередь 6: активная способность Дома ----------
  // HOUSES[h].act = { name, cost, fx, when?, needs?, text }: раз в ход, без траты действия, за cost🪙.
  // when: 'pre' — только до броска, 'post' — только после; needs — нужен модуль
  const houseActOf = (p) => { const H = p && D.HOUSES[p.house]; return (H && H.act) || null; };
  // 11.12: порча с передышкой ('one') бьёт только того, у кого нет Земли в руинах и есть целая Земля
  const hexOk = (S, o, a, b) => a !== 'blight' || (b === 'oneAny' ? !o.estates.some(e => e.ruined && !ES(e).fixed && !ES(e).bad) && o.estates.some(e => !e.ruined && !ES(e).fixed && !ES(e).bad) // очередь 14 (замеры): «Мор» — любое владение, по одному
    : b !== 'one' || (!o.estates.some(e => e.ruined && ES(e).t === 'land') && o.estates.some(e => !e.ruined && !ES(e).fixed && !ES(e).bad && ES(e).t === 'land')));
  function houseActBlock(S, p) {
    const A = houseActOf(p);
    if (!A) return 'У вашего Дома нет активной способности';
    if (S.winner !== null || S.players[S.cur] !== p) return 'Сейчас не ваш ход';
    if (A.needs && !on(S, A.needs)) return 'Модуль для этой способности выключен';
    if (p.turn.houseAct) return 'Способность Дома уже была в этот ход';
    if (A.when === 'pre' && p.turn.rolled) return 'Только до броска';
    if (A.when === 'post' && !p.turn.rolled) return 'Только после броска';
    if (p.gold < A.cost) return `Нужно ${A.cost}🪙`;
    if (A.fx.some(op => op[0] === 'spy') && (!spyOn(S) || faithBan(S, p, 'spy') || !targetsOf(S, p).length)) return 'Шпионить не у кого';
    if (A.fx.some(op => op[0] === 'siege' || op[0] === 'raze') && (!on(S, 'sieges') || faithBan(S, p, 'attack') || !targetsOf(S, p).length)) return 'Нападать не на кого';
    if (A.fx.some(op => op[0] === 'trash' || op[0] === 'trashGold') && !handFree(p).length) return 'Нет карт в руке';
    if (A.fx.some(op => op[0] === 'raidNow') && !p.estates.some(e => ES(e).t === 'raid')) return 'У вас нет 🟥 Набегов';
    if (A.fx.some(op => op[0] === 'fire') && !p.estates.some(e => ES(e).t === A.fx.find(op => op[0] === 'fire')[1] && !e.ruined)) return A.fx.find(op => op[0] === 'fire')[1] === 'craft' ? 'У вас нет 🟩 Ремёсел' : 'У вас нет 🟦 Земель';
    if (A.fx.some(op => op[0] === 'hex') && !opps(S, p).some(o => !miracleOn(o, 'bedaImmune'))) return 'Порча никого не возьмёт';
    { const hx = A.fx.find(op => op[0] === 'hex'); if (hx && hx[2] === 'one' && !opps(S, p).some(o => hexOk(S, o, hx[1], hx[2]))) return 'У соперников уже есть Земля в руинах (или нет целых Земель)'; } // 11.12
    return null;
  }
  async function houseAct(S, p) {
    const why = houseActBlock(S, p);
    if (why) return { ok: false, why };
    const A = houseActOf(p);
    p.gold -= A.cost; p.turn.houseAct = true;
    log(S, `${nm(p)}: «${A.name}» (способность Дома) — −${A.cost}🪙`, p.i, 'gold');
    const g0 = p.gold;
    p.turn.trashLabel = `«${A.name}»`;
    try { await applyFx(S, p, A.fx, { houseAct: p.house }); } finally { p.turn.trashLabel = ''; }
    p.stats.acts = (p.stats.acts || 0) + 1;
    emit(S, 'houseAct', { p: p.i, id: p.house, cost: A.cost, gold: p.gold - g0 });
    emit(S, 'change');
    return { ok: true };
  }

  // ---------- модуль «Придворные»: места при дворе ----------
  // посадить карту из руки (вместо розыгрыша); мест нет — один из придворных уходит в ваш сброс
  async function seat(S, p, idx, from = 'hand') {
    const pile = from === 'discard' ? p.discard : p.hand;
    const id = pile[idx];
    if (!id || !canSeat(S, id) || (from !== 'discard' && idx === borrowIdx(p))) return false;
    if (from === 'discard' && (!(mods(S, p).seatFromDiscard > 0) || p.turn.discardSeated)) return false;
    let out = null;
    const extra = ((D.COURT[id].seat || {}).mods || {}).seatSlots || 0; // Камергер сам добавляет места — садится без замены
    if (p.seats.length >= seatMax(S, p) + extra) {
      const k = await ask(S, p, { type: 'seatReplace', card: id, options: p.seats.slice() });
      if (k == null || k < 0 || k >= p.seats.length || pile[idx] !== id) return false;
      [out] = p.seats.splice(k, 1);
      p.discard.push(out);
    }
    pile.splice(idx, 1);
    if (from === 'discard') p.turn.discardSeated = true;
    p.seats.push(id);
    const c = D.COURT[id];
    log(S, `🪑 ${nm(p)} посадили ко двору${from === 'discard' ? ' из сброса' : ''} «${c.name}»: ${c.stext.replace(/\.$/, '')}${out ? `. «${D.COURT[out].name}» уходит в сброс` : ''}`, p.i, 'seat');
    { const sg = mods(S, p).seatGold || 0; if (sg) { p.gold += sg; log(S, `   ${nm(p)}: +${sg}🪙 за посадку ко двору`, p.i, 'gold'); } }
    emit(S, 'seat', { p: p.i, id, out, discard: from === 'discard' });
    await trimSeats(S, p);
    updateTitles(S);
    emit(S, 'change');
    return true;
  }
  // посадить карту из своего сброса (Архиепископ Григорий, Сорель Аш): раз в ход, в свой ход
  async function seatFromDiscard(S, p, id) {
    if (S.winner !== null || S.players[S.cur] !== p) return false;
    if (p.discard.indexOf(id) < 0 && (p.inPlay || []).includes(id)) { takeFromDiscard(p, id); p.discard.push(id); } // сыгранная в этот ход — тоже в сбросе
    const idx = p.discard.indexOf(id);
    if (idx < 0) return false;
    const ok = await seat(S, p, idx, 'discard');
    return ok;
  }
  // мест стало меньше (ушёл Камергер): лишние придворные по выбору владельца уходят в его сброс
  async function trimSeats(S, p) {
    for (let g = 0; g < 6 && p.seats.length > seatMax(S, p); g++) {
      let k = await ask(S, p, { type: 'seatDrop', options: p.seats.slice(), max: seatMax(S, p) });
      if (k == null || k < 0 || k >= p.seats.length) k = 0;
      const [out] = p.seats.splice(k, 1);
      p.discard.push(out);
      log(S, `🪑 ${nm(p)}: мест при дворе теперь ${seatMax(S, p)} — «${D.COURT[out].name}» уходит в сброс`, p.i, 'seat');
      emit(S, 'unseat', { a: null, t: p.i, id: out });
    }
  }
  // опала: один придворный соперника уходит в сброс владельца (кроме тех, кого защищает Заговорщик)
  function unseatOptions(S, p) {
    const out = [];
    for (const o of opps(S, p)) { if (mods(S, o).seatGuard) continue; (o.seats || []).forEach((id, k) => out.push({ i: o.i, k, id })); }
    return out;
  }
  async function doUnseat(S, p) {
    const opts = unseatOptions(S, p);
    if (!opts.length) { log(S, `   Опала: прогнать некого${opps(S, p).some(o => (o.seats || []).length) ? ' — придворные соперника под защитой' : ''}`, p.i, 'info'); return; }
    const ch = await ask(S, p, { type: 'unseat', options: opts });
    const o = ch != null && opts[ch];
    if (!o) return;
    const t = S.players[o.i];
    if (t.seats[o.k] !== o.id) return;
    t.seats.splice(o.k, 1); t.discard.push(o.id);
    log(S, `   Опала: «${D.COURT[o.id].name}» ${nmG(t)} уходит в их сброс`, p.i, 'steal');
    emit(S, 'unseat', { a: p.i, t: t.i, id: o.id });
    await trimSeats(S, t);
    updateTitles(S);
  }

  // ---------- Отставка: раз в ход убрать из игры карту из руки и взять одну из своей колоды ----------
  async function retire(S, p, idx) {
    if (R.retire === false) return false; // Отставки в правилах больше нет
    if (S.winner !== null || S.players[S.cur] !== p || p.turn.retired) return false;
    if (faithBan(S, p, 'no_retire')) return false;
    const id = p.hand[idx];
    if (!id || idx === borrowIdx(p)) return false; // одолженную карту в отставку не отправить
    p.hand.splice(idx, 1);
    (p.turn.did = p.turn.did || {}).retire = true;
    const curse = !!D.COURT[id].bad || (R.badOnce && !!D.COURT[id].scheme); // 11.0: козни — тоже карты бед
    // 11.0 (решение владельца): Отставка — сбросить одну, взять две; карта беды одноразовая — уходит из игры
    // до 11.0: карта уходит из игры, взять одну; беда замешивается обратно в колоду двора
    const to = R.retireTo === 'discard' ? (curse && R.badOnce ? 'gone' : 'discard') : curse ? 'deck' : 'gone';
    if (to === 'discard') p.discard.push(id); else if (to === 'deck') backToDeck(S, 'court', id); else p.trashed.push(id);
    const m = mods(S, p);
    p.turn.retiredN = (p.turn.retiredN || 0) + 1; p.turn.retired = p.turn.retiredN >= 1 + (m.retireMore || 0); p.stats.retired++; // 11.2: Евфросиния — дважды за ход
    const got = drawCards(S, p, (R.retireDraw || 1) + (m.retireDraw || 0));
    if (m.retireGold) p.gold += m.retireGold;
    log(S, `${nm(p)}: отставка — «${D.COURT[id].name}» ${to === 'discard' ? 'в сброс' : to === 'deck' ? 'замешана в колоду двора' : 'уходит из игры'}${got ? `, взяли ${D.cards(got)}` : ''}${m.retireGold ? `, +${m.retireGold}🪙` : ''}`, p.i, 'trash');
    emit(S, 'retire', { p: p.i, id, drew: got });
    emit(S, 'change');
    return true;
  }
  // Святой Аврелий, Летописец при дворе, Звёздный Свет III: каждый — раз в ход карта из сброса в руку. Одинаковые свойства складываются
  const fetchLeft = (S, p) => Math.max(0, (mods(S, p).fetch || 0) - ((p.turn && p.turn.fetchN) || 0));
  async function fetchCard(S, p, id) {
    if (S.winner !== null || S.players[S.cur] !== p || fetchLeft(S, p) <= 0) return false;
    if (!discardOf(p).includes(id)) return false;
    takeFromDiscard(p, id); p.hand.push(id); p.turn.fetchN = (p.turn.fetchN || 0) + 1; p.turn.fetched = fetchLeft(S, p) <= 0;
    log(S, `${nm(p)} вернули в руку из сброса «${D.COURT[id].name}»`, p.i, 'draw');
    emit(S, 'change');
    return true;
  }

  // снять проклятие: в свой ход, после броска, действие + 2🪙 — проклятие замешивается в колоду владений
  function purgeBlock(S, p, e) {
    if (S.winner !== null || S.players[S.cur] !== p) return 'Сейчас не ваш ход';
    if (!e || !ES(e).bad) return 'Это не проклятие';
    if (!p.turn.rolled) return 'Сначала бросьте кубики';
    if (freePurgeOn(S, p)) return null; // Отец Климент (v10.21): раз в ход — без действия и без золота
    if (buysLeft(S, p) <= 0) return 'Действия на этот ход закончились';
    const cost = R.purgeCost || 2;
    if (p.gold < cost) return `Нужно ${cost}🪙`;
    return null;
  }
  const freePurgeOn = (S, p) => !!mods(S, p).freePurge && !(p.turn && p.turn.freePurged);
  async function purgeBad(S, p, uid) {
    const e = p.estates.find(x => x.uid === uid);
    const why = purgeBlock(S, p, e);
    if (why) return { ok: false, why };
    const free = freePurgeOn(S, p), cost = free ? 0 : R.purgeCost || 2;
    if (free) p.turn.freePurged = true; else { p.gold -= cost; p.turn.buysUsed++; }
    p.estates.splice(p.estates.indexOf(e), 1);
    backToDeck(S, 'estate', e.id);
    log(S, `${nm(p)} сняли проклятие «${ES(e).name}» (${free ? `${modSources(S, p, 'freePurge').join(', ') || 'Отец Климент'}: без действия и без золота` : `−${cost}🪙, действие`}) — оно замешано в колоду владений`, p.i, 'buy');
    emit(S, 'purge', { p: p.i, id: e.id });
    emit(S, 'change');
    return { ok: true };
  }

  // ---------- действия знамён (v10.21) ----------
  // Клара Меняла: раз в ход 3🪙 в долг; в начале следующего хода, до содержания, — 4🪙 (сколько есть)
  function loanBlock(S, p) {
    if (S.winner !== null || S.players[S.cur] !== p) return 'Сейчас не ваш ход';
    if (!mods(S, p).loan) return 'Нужна Клара Меняла';
    if (p.turn.loaned) return 'Долг уже взят в этот ход';
    return null;
  }
  function takeLoan(S, p) {
    const why = loanBlock(S, p);
    if (why) return { ok: false, why };
    const g = R.loanGold || 3, due = R.loanDue || 4;
    p.gold += g; p.loan = (p.loan || 0) + due; p.turn.loaned = true;
    log(S, `${nm(p)}: Клара Меняла — ${g}🪙 в долг, в начале следующего хода отдать ${due}🪙`, p.i, 'gold');
    emit(S, 'loan', { p: p.i, got: g, due }); emit(S, 'change');
    return { ok: true };
  }
  // Банкирша Эльвира (правки 10.21): вклад — раз в ход 1🪙 на отдельный счёт; в начале каждого хода +столько 🪙, сколько на счёте.
  // Счёт не украсть (это не казна); уйдёт Эльвира — счёт пропадёт
  const hasDeposit = (p) => allBans(p).some(id => (D.BAN[id].mods || {}).deposit);
  function depositCheck(S, p) { if (p.deposit && !hasDeposit(p)) { log(S, `${nm(p)}: Банкирши Эльвиры больше нет — вклад ${p.deposit}🪙 пропал`, p.i, 'upkeep'); emit(S, 'deposit', { p: p.i, lost: p.deposit }); p.deposit = 0; } }
  function depositBlock(S, p) {
    if (S.winner !== null || S.players[S.cur] !== p) return 'Сейчас не ваш ход';
    if (!mods(S, p).deposit) return 'Нужна Банкирша Эльвира';
    if (p.turn.deposited) return 'Вклад уже пополнен в этот ход';
    if (p.gold < 1) return 'Нет золота';
    return null;
  }
  function depositGold(S, p) {
    const why = depositBlock(S, p);
    if (why) return { ok: false, why };
    p.gold -= 1; p.deposit = (p.deposit || 0) + 1; p.turn.deposited = true;
    log(S, `${nm(p)}: +1🪙 во вклад у Банкирши Эльвиры — во вкладе ${p.deposit}🪙, в начале каждого хода +${p.deposit}🪙`, p.i, 'gold');
    emit(S, 'deposit', { p: p.i, put: 1, total: p.deposit }); emit(S, 'change');
    return { ok: true, total: p.deposit };
  }
  // Регент Северин (правки 10.21): снять с торгов — раз в ход до двух карт рынка (владения, твердыни, двор); карта (с 10.24) замешивается в колоду; было — под низ своей колоды, на её место выходит новая
  const DELIST_ROWS = ['estate', 'hold', 'court'];
  const delistLeft = (S, p) => Math.max(0, (mods(S, p).delist || 0) - (p.turn.delisted || 0));
  function delistOptions(S) { const out = []; for (const src of DELIST_ROWS) { const [row, deck] = rowPair(S, src); if (row && deck && deck.length) row.forEach((id, k) => out.push({ src, k, id })); } return out; }
  function delistBlock(S, p) {
    if (S.winner !== null || S.players[S.cur] !== p) return 'Сейчас не ваш ход';
    if (!mods(S, p).delist) return 'Нужен Регент Северин';
    if (!delistLeft(S, p)) return `Уже сняли ${mods(S, p).delist === 1 ? 'карту' : 'две карты'} в этот ход`;
    if (!delistOptions(S).length) return 'Снимать нечего: колоды рынка пусты';
    return null;
  }
  async function delistCard(S, p, src, k, id) {
    const why = delistBlock(S, p);
    if (why) return { ok: false, why };
    if (!DELIST_ROWS.includes(src)) return { ok: false, why: 'Такой карты на рынке нет' };
    const [row, deck] = rowPair(S, src);
    if (id != null && row[k] !== id) k = row.indexOf(String(id)); // стол у гостя мог не успеть обновиться
    if (k < 0 || row[k] == null || !deck || !deck.length) return { ok: false, why: 'Такой карты на рынке нет' };
    const old = row.splice(k, 1)[0]; refill(S); mixIn(S, deck, old); // сначала ряд добирается, потом снятая карта замешивается — сразу не вернётся
    p.turn.delisted = (p.turn.delisted || 0) + 1;
    const nmc = (x) => (x ? (src === 'court' ? D.COURT[x] : D.ESTATES[x]).name : '—');
    const now = row[row.length - 1];
    log(S, `${nm(p)}: Регент Северин снял с торгов «${nmc(old)}» — замешана в колоду; на рынке теперь «${nmc(now)}»`, p.i, 'market');
    emit(S, 'delist', { p: p.i, src, id: old, now }); emit(S, 'change');
    await resolveBedas(S);
    return { ok: true, id: old, now };
  }
  // Бродячий книжник (странник; до 11.2 — Евстафий): раз в ход сбросить карту из руки и взять новую;
  // Беглый монах — то же, но карта уходит из игры. Оба у вас — дважды за ход, первый раз (или первые) — из игры
  function cycleBlock(S, p) {
    if (S.winner !== null || S.players[S.cur] !== p) return 'Сейчас не ваш ход';
    const m = mods(S, p);
    if (!m.cycle) return 'Нужен Бродячий книжник или Беглый монах';
    if ((p.turn.cycledN || (p.turn.cycled ? 1 : 0)) >= m.cycle) return 'Уже было в этот ход';
    if (!handFree(p).length) return 'В руке нет карт';
    return null;
  }
  // 11.4.1: следующая замена уберёт карту из игры (Беглый монах), а не в сброс — для подсказок и окна выбора
  function cycleTrashNext(S, p) { const m = mods(S, p); return (p.turn.cycledN || (p.turn.cycled ? 1 : 0)) < (m.cycleTrash || 0); }
  async function cycleCard(S, p, idx) {
    const why = cycleBlock(S, p);
    if (why) return { ok: false, why };
    if (!handFree(p).includes(idx)) return { ok: false, why: 'Эту карту нельзя' };
    const m = mods(S, p), n0 = p.turn.cycledN || (p.turn.cycled ? 1 : 0), gone = n0 < (m.cycleTrash || 0) && !(keepSin(S, p) && sinKey(p.hand[idx]));
    const [id] = p.hand.splice(idx, 1); if (gone) (p.trashed = p.trashed || []).push(id); else p.discard.push(id);
    p.turn.cycledN = n0 + 1; p.turn.cycled = p.turn.cycledN >= m.cycle;
    const h0 = p.hand.length; drawCards(S, p, 1);
    log(S, `${nm(p)}: ${(gone ? modSources(S, p, 'cycleTrash') : modSources(S, p, 'cycle')).join(', ') || 'Бродячий книжник'} — «${D.COURT[id].name}» ${gone ? 'уходит из игры' : 'в сброс'}${p.hand.length > h0 ? ', взяли новую карту' : ', а брать нечего'}`, p.i, gone ? 'trash' : 'draw');
    emit(S, 'cycle', { p: p.i, id }); emit(S, 'change');
    return { ok: true };
  }
  // Ортензия: раз в ход карту двора из руки — в ряд рынка, взамен любую карту ряда (не грех) — в руку. Подать и фамильные не меняются
  const swapRow = (S) => S.courtRow.map((_, k) => k).filter(k => { const c = D.COURT[S.courtRow[k]]; return !!c && !c.sin && !c.rule; });
  const swapHand = (p) => handFree(p).filter(k => { const c = D.COURT[p.hand[k]]; return !!c && !c.start && !c.sig && !c.sin; }); // 11.3: грех не отдать — убрать только «из игры»
  function swapBlock(S, p) {
    if (S.winner !== null || S.players[S.cur] !== p) return 'Сейчас не ваш ход';
    if (!mods(S, p).marketSwap) return 'Обмена с рынком у вас нет'; // аудит 11.16: было «Нужна Ортензия» — её в игре нет, обмен даёт Заморская купчиха
    if (p.turn.swapped) return 'Обмен уже был в этот ход';
    if (!swapHand(p).length) return 'Нечего отдать: Подать и фамильные не меняются';
    if (!swapRow(S).length) return 'В ряду рынка нечего взять';
    return null;
  }
  // ---------- v10.22: фамильные карты с выбором ----------
  // Меняла: своё владение — в ряд рынка, владение из ряда — себе; новое дороже — доплатить разницу напечатанных цен
  const swapOwnOpts = (p) => p.estates.filter(e => !e.ruined && !ES(e).bad && ES(e).t !== 'hold');
  const swapRowOpts = (S) => S.estateRow.map((id, k) => ({ k, id })).filter(x => x.id && !D.ESTATES[x.id].bad && D.ESTATES[x.id].t !== 'hold');
  const swapDiff = (e, rid) => Math.max(0, D.ESTATES[rid].cost - ES(e).cost);
  async function swapEstate(S, p) {
    const own = swapOwnOpts(p), row = swapRowOpts(S);
    const ok = own.some(e => row.some(x => swapDiff(e, x.id) <= p.gold));
    if (!ok) { log(S, `   Меняла: менять нечего${own.length && row.length ? ' — не хватает золота на доплату' : ''}`, p.i, 'quiet'); return; }
    const ch = await ask(S, p, { type: 'swapEstate', own: own.map(e => e.uid), row: row.map(x => x.k) });
    const e = ch && p.estates.find(x => x.uid === ch.uid), rid = ch && S.estateRow[ch.k];
    if (!e || !rid || !swapOwnOpts(p).includes(e) || !swapRowOpts(S).some(x => x.k === ch.k) || swapDiff(e, rid) > p.gold) { log(S, `   Меняла: ${nm(p)} не стали меняться`, p.i, 'quiet'); return; }
    const diff = swapDiff(e, rid), oldId = e.id;
    p.gold -= diff;
    p.estates.splice(p.estates.indexOf(e), 1);
    p.estates.push({ uid: S.uid++, id: rid });
    S.estateRow[ch.k] = oldId;
    log(S, `   Меняла: ${nm(p)} отдали на рынок «${D.ESTATES[oldId].name}» и взяли «${D.ESTATES[rid].name}»${diff ? ` — доплатили ${diff}🪙` : ''}`, p.i, 'buy');
    emit(S, 'swapEstate', { p: p.i, give: oldId, take: rid, diff });
  }
  // Астролябия: ещё один бросок — только для вас (сколько кубиков — решаете вы)
  async function ownRoll(S, p) {
    const oneOnly = cursed(p, 'evileye') || sinned(p, 'sloth') || faithBan(S, p, 'oneDie');
    const n = oneOnly ? 1 : ((await ask(S, p, { type: 'ownRoll' })) === 2 ? 2 : 1);
    const vals = rollVals(S, n), total = sum(vals), dbl = n === 2 && vals[0] === vals[1];
    log(S, `🎲 Астролябия: ${nm(p)} бросили ещё раз — ${n === 2 ? `${vals[0]}+${vals[1]} = ${total}` : vals[0]}; этот бросок только для них`, p.i, 'roll');
    emit(S, 'dice', { p: p.i, vals, n, own: true }); // как обычный бросок: кубики летят, потом ложатся
    emit(S, 'dice', { p: p.i, vals, n, total, adj: 0, final: true, own: true });
    await resolveRoll(S, p, total, { dbl, own: true });
    await fire(S, 'roll', { p, vals, total, own: true }); // замыслы — только свои
  }
  // 11.14 (очередь 14): свойство Дома raidSticky (Змей) — его 🟥 Набеги срабатывают и на броске соперника до переброса
  // (переброс, переброс одного кубика, «Перст судьбы»); руины не отстраивает, бонус провинции не даёт — это делает итоговый бросок
  function stickyRaids(S, a, r, dbl) {
    const ev = [];
    for (const o of opps(S, a)) {
      const m = mods(S, o);
      if (!m.raidSticky || cursed(o, 'bandits') || (R.raidNeighbor && prevOf(S, o) !== a)) continue;
      for (const e of o.estates) {
        const d = ES(e);
        if (d.t !== 'raid' || e.ruined || !d.n || !hitsRoll(d, r, dbl)) continue;
        // аудит 11.16: надбавка знамён провинции — часть бонуса провинции: его до переброса нет (раньше её брали у соперника)
        const amt = a.shield > 0 ? 0 : Math.min(Math.max(0, d.inc + (m.redBonus || 0) - (mods(S, a).raidShield || 0)), a.gold);
        if (amt > 0) { a.gold -= amt; o.gold += amt; o.stats.raidInc += amt; ev.push({ to: o.i, from: a.i, amt, src: `${d.name} · до переброса`, id: e.id, uid: e.uid, t: 'raid' }); }
      }
    }
    if (!ev.length) return;
    for (const x of ev) log(S, `   ${nm(S.players[x.to])}: +${x.amt}🪙 ${x.src} (у ${shortG(a)})`, x.to, 'income');
    a.wronged = true;
    emit(S, 'income', { r, ev, a: a.i, sticky: true });
  }
  // Пиратский рейд: ваши Набеги срабатывают сейчас у каждого соперника — как будто он выбросил их число
  function raidNow(S, p, flat, one, src) { // src — название для журнала и тоста (способность Дома Змея — «На абордаж»)
    const RN = src || 'Пиратский рейд';
    const m = mods(S, p);
    let raids = p.estates.filter(e => ES(e).t === 'raid');
    // аудит 11.17: «лучший Набег» — лучший целый; Набег в руинах (он только отстроится) — лишь когда целых нет
    if (one && raids.length) { const ok = raids.filter(e => !e.ruined), pool = ok.length ? ok : raids; raids = [pool.reduce((x, y) => (ES(y).inc > ES(x).inc ? y : x))]; }
    if (!raids.length) { log(S, `   ${RN}: Набегов нет`, p.i, 'quiet'); return; }
    if (cursed(p, 'bandits')) { log(S, `   ${RN}: Разбойничий стан — Набеги молчат`, p.i, 'quiet'); return; }
    const ev = [], hitN = new Map(); // hitN — сколько раз Набег сработал (Вигго: карта за срабатывание, и без добычи)
    for (const o of opps(S, p)) {
      const wr = sinned(o, 'wrath') ? sinMul(S) : 0; // Гнев: ещё раз (с Морвеной — ещё два)
      for (const e of raids) {
        const d = ES(e);
        for (let x = 0; x < (m.raidDouble ? 2 : 1) + wr; x++) {
          if (e.ruined) { repair(S, p, e, ev); continue; }
          // очередь 14 (замеры): boardPierce — способность «На абордаж» не слабеет от защиты от Набегов; boardRich — +N🪙, если у соперника золота больше
          const shieldV = src && m.boardPierce ? 0 : (mods(S, o).raidShield || 0), rich = src && m.boardRich && o.gold > p.gold ? m.boardRich : 0;
          // аудит 11.16: надбавка знамён провинции — часть бонуса провинции, она из банка (provRaid), а не у соперника
          const amt = o.shield > 0 ? 0 : Math.min(flat != null ? Math.max(0, flat - shieldV) : Math.max(0, d.inc + (m.redBonus || 0) + rich - shieldV), o.gold); // аудит 11.17: «Пиратский рейд» тоже слабеет от защиты от Набегов (Волк, Ворон, Олаф, Эдуард: «чужие Набеги забирают у вас меньше»)
          if (amt > 0) { o.gold -= amt; p.gold += amt; p.stats.raidInc += amt; hitN.set(e, (hitN.get(e) || 0) + 1); ev.push({ to: p.i, from: o.i, amt, src: d.name, id: e.id, uid: e.uid, t: 'raid', parts: raidParts(S, p, d, 'redBonus', o, amt) }); }
          else { ev.push({ to: p.i, from: o.i, amt: 0, src: d.name, id: e.id, uid: e.uid, t: 'raid', zero: true }); hitN.set(e, (hitN.get(e) || 0) + 1); } // аудит 11.17: сработал и без добычи — карта Вигго всё равно
        }
      }
    }
    for (const e of raids) if (!e.ruined && provRaid(S, p, ES(e), e, ES(e).name, ev) > 0 && !hitN.get(e)) hitN.set(e, 1); // 11.6: бонус провинции — раз за Набег, из банка
    const got = ev.filter(x => x.amt > 0);
    for (const x of got) if (x.from !== x.to && S.players[x.from]) S.players[x.from].wronged = true; // 11.3: Гнев
    log(S, got.length ? `   ${RN}: ${got.map(x => `+${x.amt}🪙 ${x.src}${x.from != null ? ` (у ${shortG(S.players[x.from])})` : ''}`).join(', ')}` : `   ${RN}: взять нечего`, p.i, got.length ? 'steal' : 'quiet');
    emit(S, 'raidNow', { p: p.i, ev, src: src || null });
    // аудит 11.16: Вигго Следопыт «Сработал ваш 🟥 Набег — возьмите карту» — и когда Набег «срабатывает прямо сейчас» («На абордаж»);
    // «Пиратский рейд» (flat: «каждый Набег забирает по 1🪙») — не срабатывание, карт не даёт
    const rd = flat == null ? (m.raidDraw || 0) : 0, hits = [...hitN.values()].reduce((t, n) => t + n, 0);
    if (rd && hits) { const gotC = drawCards(S, p, rd * hits); if (gotC) log(S, `   ${nm(p)}: сработал Набег — взяли ${D.cards(gotC)}`, p.i, 'draw'); }
  }
  // Медовые соты: одной вашей Земле — метка «+1🪙» до конца партии (можно и на ту же ещё раз); метка лежит на карте
  async function landUp(S, p, a) {
    const lands = p.estates.filter(e => ES(e).t === 'land' && !ES(e).bad);
    if (!lands.length) { log(S, `   Медовые соты: Земель нет`, p.i, 'quiet'); return; }
    const ch = await ask(S, p, { type: 'landUp', options: lands.map(e => e.uid) });
    const e = lands.find(x => x.uid === ch) || lands[0];
    e.up = (e.up || 0) + a;
    log(S, `   Медовые соты: «${ES(e).name}» теперь приносит на ${e.up}🪙 больше — до конца партии`, p.i, 'info');
    emit(S, 'landUp', { p: p.i, uid: e.uid, up: e.up });
  }
  // Подмена: ваша карта из руки — на случайную из руки соперника
  async function swapHandCard(S, p) {
    const mine = handFree(p).filter(k => !sinKey(p.hand[k])), os = opps(S, p).filter(o => handFree(o).length); // 11.3: грех не отдать
    if (!mine.length || !os.length) { log(S, `   Подмена: ${mine.length ? 'у соперников пустые руки' : 'в руке нечего отдать'}`, p.i, 'quiet'); return; }
    let o = os[0];
    if (os.length > 1) { const ti = await ask(S, p, { type: 'swapWho', options: os.map(x => x.i) }); o = os.find(x => x.i === ti) || os[0]; }
    const ch = await ask(S, p, { type: 'swapHand', from: o.i, options: mine.map(k => p.hand[k]) });
    const myK = mine.find(k => p.hand[k] === ch) ?? mine[0];
    const ks = handFree(o), oK = ks[Math.floor(rnd(S) * ks.length)];
    const give = p.hand[myK], take = o.hand[oK];
    p.hand[myK] = take; o.hand[oK] = give;
    log(S, `   Подмена: ${nm(p)} отдали ${nmD(o)} «${D.COURT[give].name}» и взяли у них наугад «${D.COURT[take].name}»`, p.i, 'steal');
    emit(S, 'swapHand', { a: p.i, t: o.i, give, take });
  }
  async function swapMarket(S, p, hi, ri) {
    const why = swapBlock(S, p);
    if (why) return { ok: false, why };
    if (!swapHand(p).includes(hi) || !swapRow(S).includes(ri)) return { ok: false, why: 'Эту карту нельзя' };
    const mine = p.hand[hi], theirs = S.courtRow[ri];
    p.hand[hi] = theirs; S.courtRow[ri] = mine; p.turn.swapped = true;
    log(S, `${nm(p)}: ${modSources(S, p, 'marketSwap').join(', ') || 'Ортензия'} — «${D.COURT[mine].name}» в ряд рынка, «${D.COURT[theirs].name}» в руку`, p.i, 'buy');
    emit(S, 'swap', { p: p.i, gave: mine, got: theirs }); emit(S, 'change');
    return { ok: true };
  }

  // ---------- розыгрыш карты ----------
  // Свита: 2-я карта той же роли за ход — срабатывает её «Свита»; 3-я и дальше — «Свита» дважды. У карты без блока «Свита» бонуса нет
  async function play(S, p, idx, opt = {}) {
    if (S.winner !== null || S.players[S.cur] !== p) return false;
    const id = p.hand[idx];
    if (!id) return false;
    const c = D.COURT[id];
    if (opt.seat) return seat(S, p, idx);
    if (oathPlay(S, p, id)) return false;
    if (c.preRoll && p.turn.rolled && !opt.plot) return false; // v10.22: «до броска» (Спячка) — после броска не играется
    const m = mods(S, p);
    if (opt.plot) {
      if (!c.plot || p.plots.length >= plotSlots(S, p) || idx === borrowIdx(p)) return false;
      p.hand.splice(idx, 1);
      // 11.0: два вида — ⏳ подготовка (в начале следующего хода, после содержания) и замысел с условием (pon: бросок или покупка)
      if (c.plot === 'on') p.plots.push({ id, kind: 'on', on: c.pon, uid: S.uid++ });
      else p.plots.push({ id, kind: c.plot, uid: S.uid++ });
      log(S, `${nm(p)} отложили карту рубашкой вверх: ${c.plot === 'on' ? `замысел ${plotIcon(c.pon)}` : 'подготовка ⏳ (сработает в начале их следующего хода)'}`, p.i, 'plotset');
      emit(S, 'play', { p: p.i, id, plot: true, kind: c.plot });
      emit(S, 'change');
      return true;
    }
    if (p.borrow && !p.borrow.played && idx === borrowIdx(p)) p.borrow.played = true; // сыграна одолженная карта — вернётся владельцу в конце хода
    p.hand.splice(idx, 1);
    p.inPlay.push(id); // сыгранная карта — сразу в сброс (лежит сверху, в замес посреди хода не идёт)
    if (p.turn.played) p.turn.played.push(id);
    const before = c.role ? (p.turn.roles[c.role] || 0) : 0;
    // свита: в этот ход уже сыграна карта той же роли; у Сборщика податей свиту запускает сыгранная до него «Подать» (allyBy)
    // «большая» свита (дважды) — у всех одинаково: до карты сыграны две другие карты её роли (у Сборщика — два других Купца)
    const by = c.allyBy ? playedOf(p).slice(0, -1).includes(c.allyBy) : null;
    const allyB = !!m.allyBig && !!(c.role || c.allyBy); // чудо «Созвездие»: двойная свита у всех ваших карт двора
    const ally = allyB || (by != null ? (by || !!m.allyAll) : !!(c.role && (before >= 1 || (c.role === 'scholar' && m.allyScholar) || m.allyAll)));
    const allyFx = allyOf(c);
    const big = (allyB && !!allyFx) || (ally && !!(c.role && allyFx && before >= 2) && (by == null || R.allyByDouble !== false));
    if (c.role) p.turn.roles[c.role] = before + 1;
    const g0 = p.gold, h0 = p.hand.length, t0 = { ...p.temp };
    log(S, `${nm(p)} сыграли «${c.name}»${big ? ' с большой свитой' : ally && allyFx ? ' со свитой' : ''}`, p.i, 'play');
    const entry = S.log[S.log.length - 1];
    // свита: усиленная — дважды. Золото рыцарей и шпионов к осадам и шпионажам — до эффекта карты, чтобы работало и на её осаду
    const allyN = ally && allyFx ? (big ? 2 : 1) : 0, PRE = ['siegeGold', 'spyGold'];
    for (let k = 0; k < allyN; k++) await applyFx(S, p, allyFx.filter(o => PRE.includes(o[0])), { card: id });
    await applyFx(S, p, c.fx, { card: id });
    for (let k = 0; k < allyN && S.winner === null; k++) await applyFx(S, p, allyFx.filter(o => !PRE.includes(o[0])), { card: id });
    // жрец веры: последователю — ещё и строка «Вере»
    if (c.faith && c.ffx && S.winner === null && faithsOf(S, p).includes(c.faith) && faithActive(S, p)) { await applyFx(S, p, c.ffx, { card: id }); }
    if (c.sin && m.sinPlayGold) p.gold += m.sinPlayGold; // 11.4: Алая Чаша II — сыграли грех, ещё золото (попадёт в строку журнала ниже)
    // козни: сыграли — карта уходит в колоду двора, удача или провал
    if (c.scheme && m.schemeKeep) log(S, `   «${c.name}» остаётся у ${nmG(p)} — в их сбросе: ${modSources(S, p, 'schemeKeep').join(', ') || 'Сестра-тень Ветта'}`, p.i, 'quiet'); // v10.21
    else if (c.scheme) { const k = p.inPlay.lastIndexOf(id); if (k >= 0) { p.inPlay.splice(k, 1); if (R.badOnce) { p.trashed.push(id); log(S, `   «${c.name}» уходит из игры`, p.i, 'quiet'); } else { backToDeck(S, 'court', id); log(S, `   «${c.name}» уходит в колоду двора`, p.i, 'quiet'); } } }
    const dg = p.gold - g0, dh = p.hand.length - h0;
    const temp = {}; for (const k of SYMS) if ((p.temp[k] || 0) > (t0[k] || 0)) temp[k] = p.temp[k] - (t0[k] || 0);
    const bits = [];
    if (dg > 0) { bits.push(`+${dg}🪙`); p.stats.cardGold += dg; }
    for (const k in temp) bits.push(`+${temp[k]}${D.SYM[k]} до конца хода`);
    if (dh > 0) bits.push(`взяли ${D.cards(dh)}`);
    if (bits.length) logAppend(S, entry, `: ${bits.join(', ')}`, p.i, 'play');
    emit(S, 'play', { p: p.i, id, ally: !!(ally && allyFx), big, gold: dg, cards: dh, temp });
    sinCheck(S);
    emit(S, 'change');
    return true;
  }

  // ---------- бросок: 1 или 2 кубика, у всех с начала партии ----------
  async function roll(S, p, n) {
    if (p.turn.rolled || S.winner !== null || S.players[S.cur] !== p) return false;
    const m = mods(S, p);
    const oneOnly = cursed(p, 'evileye') || sinned(p, 'sloth') || faithBan(S, p, 'oneDie'); // проклятие «Сглаз», грех Лень или обет «Собора Единого»: только один кубик
    if (n !== 2 || oneOnly) n = 1;
    // чудо «Нашёптанная судьба»: сколько кубиков бросать, решил соперник (запреты на второй кубик сильнее)
    let forced = false;
    if (p.forceDice) { const fd = p.forceDice; p.forceDice = null; forced = true; n = fd.n === 2 && !oneOnly ? 2 : 1; log(S, `${nm(p)}: ${miracleName('dictateDice')} ${nmG(S.players[fd.by])} — бросают ${n === 2 ? 'два кубика' : 'один кубик'}`, p.i, 'dice'); }
    // предсказание до броска (старые карты)
    let guess = null;
    if (m.predict) { const g = await ask(S, p, { type: 'predict', n }); if (g >= 1 && g <= 12) guess = g; }
    let vals;
    if (m.peek && !oneOnly && !forced) {
      // Слепой Тобиас, добросок: первый кубик — и, увидев его, решить, бросать ли второй
      const v1 = rollVals(S, 1);
      emit(S, 'dice', { p: p.i, vals: v1, n: 1, peek: true });
      const more = await ask(S, p, { type: 'peek', v: v1[0] });
      if (more) { vals = [v1[0], rollVals(S, 1)[0]]; n = 2; } else { vals = v1; n = 1; }
      log(S, `${nm(p)}: добросок — ${n === 2 ? `к ${v1[0]} бросили второй кубик` : `остановились на одном кубике`}`, p.i, 'dice');
      emit(S, 'dice', { p: p.i, vals, n });
    } else {
      vals = rollVals(S, n);
      emit(S, 'dice', { p: p.i, vals, n });
    }
    // Альберих: бросок с преимуществом — второй бросок, выбрать любой
    if (m.advantage) {
      const v2 = rollVals(S, n);
      const ch = await ask(S, p, { type: 'advantage', a: vals.slice(), b: v2.slice(), n });
      log(S, `${nm(p)}: бросок с преимуществом — ${sum(vals)} или ${sum(v2)}`, p.i, 'dice');
      if (ch === 1) vals = v2;
      emit(S, 'dice', { p: p.i, vals, n });
    }
    let rerolls = (m.reroll || 0) + p.turn.rerolls;
    let ones = m.rerollOne || 0; // Око Провидца I: раз в ход перебросить один из кубиков
    const shCost = R.shiftCost || 0;
    let shifts = m.shift && p.gold >= shCost ? 1 : 0, delta = 0; // Гадатель: раз в ход за 2🪙 сдвинуть сумму на 1 (сдвиг — последнее решение по броску)
    let sets = m.setDie && !p.turn.setUsed ? 1 : 0, turned = -1; // чудо «Перст судьбы»: раз в ход повернуть кубик на любую грань; такой дубль не считается
    for (let guard = 0; guard < 20 && (rerolls > 0 || ones > 0 || shifts > 0 || sets > 0); guard++) {
      const total = sum(vals);
      const ch = await ask(S, p, { type: 'adjust', vals: vals.slice(), n, total, rerolls, ones, shifts, shiftCost: shCost, sets });
      if (ch && ((ch.a === 'set' && sets > 0 && ch.v >= 1 && ch.v <= 6) || (ch.a === 'reroll' && rerolls > 0) || (ch.a === 'one' && ones > 0))) stickyRaids(S, p, total, n === 2 && vals[0] === vals[1]); // 11.14: Набеги Змея — и до переброса
      if (ch && ch.a === 'set' && sets > 0 && ch.v >= 1 && ch.v <= 6) {
        const k = n === 2 && ch.k === 1 ? 1 : 0;
        sets--; p.turn.setUsed = true; turned = k; vals = vals.slice(); const was = vals[k]; vals[k] = ch.v;
        log(S, `${nm(p)}: ${miracleName('setDie')} — ${n === 2 ? (k ? 'второй кубик' : 'первый кубик') : 'кубик'} ${was} → ${ch.v}`, p.i, 'dice');
        emit(S, 'dice', { p: p.i, vals, n, re: k });
        continue;
      }
      if (ch && ch.a === 'reroll' && rerolls > 0) {
        rerolls--; vals = rollVals(S, n); turned = -1;
        log(S, `${nm(p)} перебросили кубики`, p.i, 'dice');
        emit(S, 'dice', { p: p.i, vals, n, re: 'all' }); // re — переброс: интерфейс снова подбрасывает кубики, даже если выпало то же
        continue;
      }
      if (ch && ch.a === 'one' && ones > 0) {
        const k = n === 2 && ch.k === 1 ? 1 : 0;
        ones--; vals = vals.slice(); const was = vals[k]; vals[k] = rollVals(S, 1)[0]; if (k === turned) turned = -1;
        log(S, `${nm(p)} перебросили ${n === 2 ? (k ? 'второй кубик' : 'первый кубик') : 'кубик'}: ${was} → ${vals[k]}`, p.i, 'dice');
        emit(S, 'dice', { p: p.i, vals, n, re: k });
        continue;
      }
      if (ch && ch.a === 'shift' && shifts > 0 && p.gold >= shCost && (ch.d === 1 || ch.d === -1) && total + ch.d >= 1 && total + ch.d <= 12) { shifts--; delta = ch.d; p.gold -= shCost; break; }
      break;
    }
    const total = sum(vals) + delta;
    p.turn.rolled = true;
    const dbl = n === 2 && vals[0] === vals[1] && turned < 0; // дубль от «Перста судьбы» не считается
    S.lastRoll = { p: p.i, vals, n, total, adj: delta, dbl };
    (p.turn.did = p.turn.did || {}).twoDice = n === 2;
    if (m.extraTurn && dbl) p.turn.extraTurn = true; // 11.18: и в лишнем ходе — дубль снова даёт ход (было: не два подряд)
    if (m.doubleGold && dbl) { p.gold += m.doubleGold; log(S, `${nm(p)}: дубль — +${m.doubleGold}🪙`, p.i, 'gold'); }
    const lowRoll = m.lowRollGold && vals.includes(1) ? m.lowRollGold : 0;
    const vs = (n === 2 ? `${vals[0]}+${vals[1]} = ${sum(vals)}` : `${vals[0]}`) + (delta ? ` → ${total} (сдвиг ${delta > 0 ? '+1' : '−1'} за ${shCost}🪙: ${modSources(S, p, 'shift').join(', ') || 'Гадатель'})` : '');
    log(S, `🎲 ${nm(p)} выбросили ${vs}`, p.i, 'roll');
    emit(S, 'dice', { p: p.i, vals, n, total, adj: delta, final: true });
    if (lowRoll) { p.gold += lowRoll; log(S, `${nm(p)}: на кубике выпала 1 — +${lowRoll}🪙`, p.i, 'gold'); }
    if (m.doubleDraw && dbl) { const got = drawCards(S, p, m.doubleDraw); if (got) log(S, `${nm(p)}: дубль — взяли ${D.cards(got)}`, p.i, 'draw'); } // Око Провидца II
    if (guess != null) {
      if (guess === total) { p.gold += m.predict; log(S, `${nm(p)}: предсказание сбылось (${guess}) — +${m.predict}🪙`, p.i, 'gold'); }
      else log(S, `${nm(p)}: предсказали ${guess} — не сбылось`, p.i, 'quiet');
    }
    if (total <= (R.lustLow || 2) && sinned(p, 'lust')) for (let k = sinMul(S); k > 0; k--) await lustLoss(S, p, total); // грех Похоть (v10.18); с Морвеной — две карты
    await resolveRoll(S, p, total, { dbl });
    await fire(S, 'roll', { p, vals, total, noDbl: turned >= 0 });
    sinCheck(S); // 11.0: замыслы на бросок и условия двух кубиков; дубль от «Перста судьбы» не считается
    emit(S, 'change');
    return true;
  }
  // Похоть (v10.18, по проверке владельца): итог броска 1–2 — грешник выбирает, откуда: из руки или из сброса (сыгранные в этот ход —
  // тоже в сбросе); оттуда соперник, следующий по ходу, вслепую берёт одну карту в свой сброс. Одна стопка пуста — без вопроса.
  // Козни и одолженная карта («Чужими руками») не уходят
  async function lustLoss(S, p, total) {
    const to = S.players[(p.i + 1) % S.players.length], bid = p.borrow ? p.borrow.id : null;
    const ok = (id) => D.COURT[id] && !D.COURT[id].scheme && id !== bid;
    const hand = [], disc = [];
    p.hand.forEach((id, i) => { if (ok(id)) hand.push(['hand', i]); });
    for (const w of ['discard', 'inPlay']) (p[w] || []).forEach((id, i) => { if (ok(id)) disc.push([w, i]); });
    if ((!hand.length && !disc.length) || to === p) { log(S, `${nm(p)}: Похоть — итог ${total}, но отдать нечего`, p.i, 'quiet'); return; }
    let src = hand.length && disc.length ? await ask(S, p, { type: 'lustFrom', total, to: to.i, hand: hand.length, discard: disc.length }) : hand.length ? 'hand' : 'discard';
    if (src !== 'hand' && src !== 'discard') src = 'discard';
    const pool = src === 'hand' ? hand : disc;
    const [w, i] = pool[Math.floor(rnd(S) * pool.length)];
    const [id] = p[w].splice(i, 1);
    mixIn(S, to.deck, id); // 11.3: взятая карта — сопернику в колоду, а не в сброс
    log(S, `${nm(p)}: Похоть — итог ${total}, ${nm(to)} вслепую взяли ${w === 'hand' ? 'из руки' : 'из сброса'} «${D.COURT[id].name}» себе в колоду`, p.i, 'sin');
    emit(S, 'lust', { a: to.i, t: p.i, ids: [id], lose: true, total, from: src });
  }

  // надбавка знамён к бонусу провинции (11.6): «Бонус провинции Севера у вас +1🪙»
  const provB = (m, d) => (d.p ? (m['provBonus_' + d.p] || 0) : 0);
  // 11.6 (очередь 7): бонус провинции — владение сработало: +provPer🪙 за каждое другое ваше владение той же провинции
  // (руины не считаются), не больше provCap. e — само владение (его не считаем); без e — как для нового, ещё не купленного
  // PROV_FROZEN — руины на начало броска: владение, отстроенное этим же броском, в бонус ещё не идёт (порядок владений не важен)
  let PROV_FROZEN = null;
  const freezeRuins = (S) => { PROV_FROZEN = new Set(); for (const q of S.players) for (const x of q.estates) if (x.ruined) PROV_FROZEN.add(x.uid); };
  const provMates = (q, d, e) => (d.p && d.t !== 'bad' && d.t !== 'hold' ? q.estates.filter(x => x !== e && !(PROV_FROZEN ? PROV_FROZEN.has(x.uid) : x.ruined) && ES(x).p === d.p).length : 0);
  const provSyn = (q, d, e) => Math.min(provCapOf(q), (R.provPer || 0) * provMates(q, d, e));
  const provLab = (q, d, e) => { const n = provMates(q, d, e); return `${D.PROV[d.p].icon} ещё ${n} ${D.PROV[d.p].gen}${(R.provPer || 0) * n > provCapOf(q) ? ` (не больше +${provCapOf(q)})` : ''}`; };
  // пара: у вас есть ещё одно (не разрушенное) владение той же провинции
  const pairOn = (q, d) => !!(d.pair && d.p && q.estates.filter(e => !(PROV_FROZEN ? PROV_FROZEN.has(e.uid) : e.ruined) && ES(e).p === d.p).length >= 2); // аудит: руины — на начало броска (PROV_FROZEN), как у бонуса провинции: иначе пара зависела от порядка владений
  // ступень веры игрока (0 — веры нет или она не действует)
  const stageOf = (S, q) => (faithsOf(S, q).length && faithActive(S, q) ? faithStage(S, q) : 0);
  // v10.22: владение срабатывает на этом броске — число или (Сад ядов) любой дубль
  const hitsRoll = (d, r, dbl) => (d.dbl ? !!dbl : d.n.includes(r));
  function estateIncome(S, q, d, m, e0) {
    const est = (f) => q.estates.filter(e => !e.ruined && f(ES(e))).length;
    let v;
    if (d.perProv) v = d.perN * est(x => x.p === d.perProv);
    else if (d.per === 'land') v = d.perN * est(x => x.t === 'land');
    else if (d.per === 'raid') v = d.perN * est(x => x.t === 'raid');
    else if (d.per === 'craft') v = d.perN * est(x => x.t === 'craft'); // 11.5: Горн мастеров (Дом Быка)
    else if (d.per === 'provS') v = d.perN * est(x => x.p === 'S');
    else if (d.per === 'prov') v = d.perN * new Set(q.estates.filter(e => !e.ruined).map(e => ES(e).p).filter(Boolean)).size;
    else if (d.per === 'hand') v = d.perN * q.hand.length; // Дворцовая кухня (v10.22): за каждую карту в руке
    else if (d.per) v = d.perN * Math.floor(prod(S, q)[d.per] / (d.perDiv || 1)); // Скрипторий: «за каждые 2 📜»
    else v = d.inc;
    if (d.perStage) v += d.perStage * stageOf(S, q); // Колокольня: +1🪙 за ступень веры
    if (pairOn(q, d)) v += d.pair;
    v += provSyn(q, d, e0) + provB(m, d);
    if (d.t === 'land') v += (m.blueBonus || 0);
    if (d.t === 'craft') v += (m.greenBonus || 0);
    return Math.max(0, v);
  }

  const SYMW = { trade: '⚖️', sci: '📜', war: '⚔️', int: '🔗', faith: '🕯' };
  function incomeParts(S, q, d, m, roller, e) {
    const est = (f) => q.estates.filter(e => !e.ruined && f(ES(e))).length;
    const parts = [];
    let base, lab = '';
    if (d.perProv) { const n = est(x => x.p === d.perProv); base = d.perN * n; lab = `${d.perN}×${n} ${D.PROV[d.perProv].gen}`; }
    else if (d.per === 'land') { const n = est(x => x.t === 'land'); base = d.perN * n; lab = `${d.perN}×${n} 🟦`; }
    else if (d.per === 'raid') { const n = est(x => x.t === 'raid'); base = d.perN * n; lab = `${d.perN}×${n} 🟥`; }
    else if (d.per === 'craft') { const n = est(x => x.t === 'craft'); base = d.perN * n; lab = `${d.perN}×${n} 🟩`; }
    else if (d.per === 'provS') { const n = est(x => x.p === 'S'); base = d.perN * n; lab = `${d.perN}×${n} Юга`; }
    else if (d.per === 'prov') { const n = new Set(q.estates.filter(e => !e.ruined).map(e => ES(e).p).filter(Boolean)).size; base = d.perN * n; lab = `${d.perN}×${n} провинций`; }
    else if (d.per === 'hand') { const n = q.hand.length; base = d.perN * n; lab = `${d.perN}×${n} карт в руке`; }
    else if (d.per && d.perDiv) { const n = prod(S, q)[d.per], k = Math.floor(n / d.perDiv); base = d.perN * k; lab = `${d.perN}×${k} (${n}${SYMW[d.per] || ''} ÷ ${d.perDiv})`; }
    else if (d.per) { const n = prod(S, q)[d.per]; base = d.perN * n; lab = `${d.perN}×${n}${SYMW[d.per] || ''}`; }
    else base = d.inc;
    parts.push({ v: base, l: lab });
    if (d.perStage) { const st = stageOf(S, q); if (st) parts.push({ v: d.perStage * st, l: `ступени веры ×${st}` }); }
    if (pairOn(q, d)) parts.push({ v: d.pair, l: 'пара' });
    { const pb = provSyn(q, d, e); if (pb) parts.push({ v: pb, l: provLab(q, d, e), prov: 1 }); }
    const src = (key) => { for (const x of modParts(S, q, key)) parts.push({ v: x.v, l: x.name }); };
    if (d.p) src('provBonus_' + d.p);
    if (d.t === 'land') src('blueBonus');
    if (d.t === 'craft') src('greenBonus');
    if (d.t === 'land' && roller && q !== roller && m.landOthers) src('landOthers');
    if (d.t === 'land' && roller && q === roller && m.landOwn) src('landOwn');
    if (e && e.up) parts.push({ v: e.up, l: 'Медовые соты' }); // v10.22: метки «+1» на Земле
    const tot = parts.reduce((a, x) => a + x.v, 0);
    if (tot < 0) parts.push({ v: -tot, l: 'не меньше 0' });
    return parts;
  }
  // 11.6: Набег сработал в чужой ход — бонус провинции владельцу из банка, отдельной строкой (у жертвы его не берут).
  // аудит 11.16: надбавка знамён провинции («Бонус провинции Севера у вас +1🪙 — даже при одном владении») — часть бонуса,
  // тоже из банка (раньше её забирали у жертвы: её съедала защита от Набегов и пустая казна). Возвращает, сколько дал банк
  function provRaid(S, o, d, e, src, ev) {
    const ps = provSyn(o, d, e), pb = ps + provB(mods(S, o), d); if (!(pb > 0)) return 0;
    o.gold += pb; o.stats.raidInc += pb;
    const parts = (ps > 0 ? [{ v: ps, l: provLab(o, d, e), prov: 1 }] : []).concat(d.p ? modParts(S, o, 'provBonus_' + d.p).map(x => ({ v: x.v, l: x.name })) : []);
    ev.push({ to: o.i, amt: pb, src: `${src} · провинция`, id: e.id, uid: e.uid, t: 'raid', prov: true, parts });
    return pb;
  }
  // Набег / Твердыня: из чего сложилось, сколько взяли (bonusKey — redBonus / holdBonus; shieldOf — у кого берут)
  function raidParts(S, o, d, bonusKey, victim, amt, e) {
    const parts = [{ v: d.inc, l: '' }];
    if (e) { const pb = provSyn(o, d, e); if (pb) parts.push({ v: pb, l: provLab(o, d, e), prov: 1 }); } // свой Набег (Змеи): бонус провинции — в той же сумме
    for (const x of modParts(S, o, bonusKey)) parts.push({ v: x.v, l: x.name });
    if (d.p && !(victim && bonusKey === 'redBonus')) for (const x of modParts(S, o, 'provBonus_' + d.p)) parts.push({ v: x.v, l: x.name }); // аудит 11.16: у Набега — в строке «· провинция»
    if (victim) for (const x of modParts(S, victim, 'raidShield')) parts.push({ v: -x.v, l: x.name });
    const tot = parts.reduce((a, x) => a + x.v, 0);
    if (amt != null && amt < tot) parts.push({ v: amt - tot, l: amt === 0 ? 'брать нечего' : 'больше у них нет' });
    return parts;
  }
  // v10.22: что владение даёт сверх золота — сразу, при срабатывании (q — владелец, a — тот, чей бросок).
  // Карты и значки — владельцу в любой ход; покупка без действия, скидка на двор и шпионаж — только в свой ход (это Ремёсла)
  function estatePerks(S, q, a, d, after) {
    const out = {};
    if (d.draw && (!d.drawOwn || q === a)) { const got = drawCards(S, q, d.draw); if (got) { out.cards = got; log(S, `   ${nm(q)}: «${d.name}» — взяли ${D.cards(got)}`, q.i, 'draw'); } }
    if (d.temp) for (const k in d.temp) { q.temp[k] = (q.temp[k] || 0) + d.temp[k]; (out.temp = out.temp || {})[k] = d.temp[k]; }
    if (d.fairCourt && q === a) { a.turn.fairCourt = (a.turn.fairCourt || 0) + d.fairCourt; out.fair = d.fairCourt; log(S, `   ${nm(q)}: «${d.name}» — в этот ход карта двора без траты действия`, q.i, 'info'); }
    if (d.courtDisc && q === a) { a.turn.courtDisc = (a.turn.courtDisc || 0) + d.courtDisc; out.disc = d.courtDisc; log(S, `   ${nm(q)}: «${d.name}» — следующая карта двора в этот ход на ${d.courtDisc}🪙 дешевле`, q.i, 'info'); }
    if (d.spy && q === a && on(S, 'spy')) { after.push({ bonus: d.spy[0], effect: d.spy[1], param: d.spy[2], src: d.name }); out.spy = true; }
    if (out.temp) log(S, `   ${nm(q)}: «${d.name}» — ${Object.keys(out.temp).map(k => `+${out.temp[k]}${D.SYM[k]}`).join(', ')} до конца хода`, q.i, 'info');
    return Object.keys(out).length ? out : null;
  }
  // руины (захваченное владение): когда оно срабатывает по правилу своего цвета, оно отстраивается — вместо дохода
  function repair(S, q, e, ev) {
    e.ruined = false;
    ev.push({ to: q.i, amt: 0, src: ES(e).name, id: e.id, uid: e.uid, t: ES(e).t, repair: true });
    log(S, `   ${nm(q)} отстроили «${ES(e).name}»`, q.i, 'repair');
  }
  // ro.dbl — на кубиках дубль (Сад ядов); ro.own — бросок только для бросившего (Астролябия): чужие владения и замыслы молчат
  async function resolveRoll(S, a, r, ro = {}) {
    const N = S.players.length;
    const ev = [], after = [], hitN = {}; // hitN — сколько раз сработали Набеги игрока (Вигго: карта за срабатывание, и без добычи)
    const hit = (q) => { hitN[q.i] = (hitN[q.i] || 0) + 1; };
    freezeRuins(S); // 11.6: бонус провинции считает руины на начало броска (дальше до сводки — без await)
    const wr = sinned(a, 'wrath') ? sinMul(S) : 0; // грех Гнев (v10.18): чужие Набеги срабатывают на грешнике ещё раз (с Морвеной — ещё два)
    for (let k = 1; k < N && !ro.own; k++) {
      const o = S.players[(a.i - k + N) % N];
      if (R.raidNeighbor && prevOf(S, o) !== a) continue; // набег — в ход любого другого игрока (старый вариант: только того, кто ходит перед владельцем)
      const m = mods(S, o), bandit = cursed(o, 'bandits'); // Разбойничий стан: Набеги и Твердыни не срабатывают
      for (const e of o.estates) {
        const d = ES(e);
        if (d.t !== 'raid' || !hitsRoll(d, r, ro.dbl)) continue;
        if (bandit) { ev.push({ to: o.i, from: a.i, amt: 0, src: d.name, id: e.id, uid: e.uid, t: 'raid', zero: true, bandit: true }); continue; } // не срабатывает: ни дохода, ни отстройки
        const base = m.raidDouble ? 2 : 1; // чудо «Двойная добыча»: Набег срабатывает ещё раз
        for (let x = 0; x < base + wr; x++) {
          const src = !x ? d.name : x < base ? `${d.name} · ещё раз` : `${d.name} · Гнев`;
          if (e.ruined) { repair(S, o, e, ev); continue; }
          // аудит 11.16: надбавка знамён провинции — часть бонуса провинции: из банка в provRaid, а не у бросившего
          const amt = a.shield > 0 ? 0 : Math.min(Math.max(0, d.inc + (m.redBonus || 0) - (mods(S, a).raidShield || 0)), a.gold);
          if (amt > 0) { const parts = raidParts(S, o, d, 'redBonus', a, amt); a.gold -= amt; o.gold += amt; o.stats.raidInc += amt; ev.push({ to: o.i, from: a.i, amt, src, id: e.id, uid: e.uid, t: 'raid', parts }); }
          else ev.push({ to: o.i, from: a.i, amt: 0, src, id: e.id, uid: e.uid, t: 'raid', zero: true });
          provRaid(S, o, d, e, src, ev); hit(o); // 11.6: бонус провинции — из банка; аудит 11.17: Набег сработал (выпало число, не в руинах) — Вигго даёт карту, даже если у бросившего пусто
        }
      }
    }
    for (const q of S.players) {
      if (ro.own && q !== a) continue;
      const m = mods(S, q);
      // проклятия: Неурожай — Земли молчат; Самозваный мытарь — доход Ремёсел уходит тому, кто подбросил
      const blight = cursed(q, 'blight'), taxE = q.estates.find(e => ES(e).bad === 'tax');
      const taxTo = taxE && taxE.by != null && S.players[taxE.by] && taxE.by !== q.i ? S.players[taxE.by] : null;
      for (const e of q.estates) {
        const d = ES(e);
        if (!hitsRoll(d, r, ro.dbl)) continue;
        // Земля: в ход любого игрока (старый вариант: в свой ход и в ход того, кто ходит перед вами)
        if ((d.t === 'land' && (q === a || R.landNeighbor === false || prevOf(S, q) === a)) || (d.t === 'craft' && (q === a || m.craftAny))) { // Праздник Урожая II: Ремёсла и в чужой ход
          // чудеса «Щедрая нива» и «Рог изобилия»: срабатывает ещё раз; Солнечная нива (v10.22): есть вера — ещё раз целиком
          const times = ((d.t === 'land' && m.landDouble) || (d.t === 'craft' && m.craftDouble) ? 2 : 1) + (d.faithTwice && stageOf(S, q) ? 1 : 0);
          for (let x = 0; x < times; x++) {
            const src = x ? `${d.name} · ещё раз` : d.name;
            if (e.ruined) { repair(S, q, e, ev); continue; } // в руинах: первое срабатывание — ремонт, второе — уже доход
            if (blight && d.t === 'land') { ev.push({ to: q.i, amt: 0, src: d.name, id: e.id, uid: e.uid, t: d.t, zero: true, blight: true }); break; }
            let v = estateIncome(S, q, d, m, e) + (e.up || 0); // e.up — метки «Медовых сот»
            if (d.t === 'land' && q !== a && m.landOthers) v += m.landOthers; // на чужих бросках
            if (d.t === 'land' && q === a && m.landOwn) v += m.landOwn;       // на своём броске (Медовар)
            const perk = estatePerks(S, q, a, d, after); // v10.22: карты, значки до конца хода, покупка без действия, скидка, шпионаж
            if (v > 0) {
              q.gold += v; q.stats.rollInc += v; ev.push({ to: q.i, amt: v, src, id: e.id, uid: e.uid, t: d.t, parts: incomeParts(S, q, d, m, a, e), perk });
              if (taxTo && d.t === 'craft') { q.gold -= v; q.stats.rollInc -= v; taxTo.gold += v; taxTo.stats.stolen += v; ev.push({ to: taxTo.i, from: q.i, amt: v, src: ES(taxE).name, id: taxE.id, uid: taxE.uid, t: 'bad' }); }
            } else if (perk) ev.push({ to: q.i, amt: 0, src, id: e.id, uid: e.uid, t: d.t, perk, perkOnly: true });
          }
        }
      }
    }
    {
      const m = mods(S, a), bandit = cursed(a, 'bandits');
      if (m.redOwn) for (const e of a.estates) {
        const d = ES(e);
        if (d.t !== 'raid' || !hitsRoll(d, r, ro.dbl)) continue;
        if (bandit) { ev.push({ to: a.i, amt: 0, src: d.name, id: e.id, uid: e.uid, t: 'raid', own: true, zero: true, bandit: true }); continue; }
        for (let x = 0; x < (m.raidDouble ? 2 : 1); x++) { // «Двойная добыча»: ещё раз
          if (e.ruined) { repair(S, a, e, ev); continue; }
          const v = d.inc + (m.redBonus || 0) + provB(m, d) + provSyn(a, d, e);
          a.gold += v; a.stats.raidInc += v; if (v > 0) hit(a); ev.push({ to: a.i, amt: v, src: x ? `${d.name} · ещё раз` : d.name, id: e.id, uid: e.uid, t: 'raid', own: true, parts: raidParts(S, a, d, 'redBonus', null, v, e) });
        }
      }
      for (const e of a.estates) {
        const d = ES(e);
        if (d.t !== 'hold' || !hitsRoll(d, r, ro.dbl)) continue;
        if (bandit) { ev.push({ to: a.i, amt: 0, src: d.name, id: e.id, uid: e.uid, t: 'hold', zero: true, bandit: true }); continue; }
        if (e.ruined) { repair(S, a, e, ev); continue; }
        let left = d.cap || Infinity; // потолок за одно срабатывание (если задан)
        for (const o of rivals(S, a, o => o.gold > 0)) {
          const amt = o.shield > 0 ? 0 : Math.min(Math.max(0, d.inc + (m.holdBonus || 0) + provB(m, d) - (mods(S, o).raidShield || 0)), o.gold, left);
          if (amt > 0) { const parts = raidParts(S, a, d, 'holdBonus', o, amt); o.gold -= amt; a.gold += amt; a.stats.raidInc += amt; left -= amt; ev.push({ to: a.i, from: o.i, amt, src: d.name, id: e.id, uid: e.uid, t: 'hold', parts }); }
          else ev.push({ to: a.i, from: o.i, amt: 0, src: d.name, id: e.id, uid: e.uid, t: 'hold', zero: true });
        }
      }
    }
    PROV_FROZEN = null;
    // сводка в журнал: по строке на игрока — что получил и что отдал
    const paid = ev.filter(x => x.amt > 0);
    for (const x of paid) if ((x.t === 'raid' || x.t === 'hold') && x.from != null && x.from !== x.to && S.players[x.from]) S.players[x.from].wronged = true; // 11.3: Набег — условие Гнева
    const fixed = ev.filter(x => x.repair);
    if (!paid.length) log(S, `   Ни одно владение не принесло золота`, null, 'quiet');
    for (let k = 0; k < N; k++) {
      const q = S.players[(a.i + k) % N];
      const gain = paid.filter(x => x.to === q.i), loss = paid.filter(x => x.from === q.i);
      if (!gain.length && !loss.length) continue;
      const parts = gain.map(x => `+${x.amt}🪙 ${x.src}${x.from != null ? ` (у ${shortG(S.players[x.from])})` : ''}`)
        .concat(loss.map(x => `−${x.amt}🪙 ${x.src}${x.to != null ? ' ' + shortG(S.players[x.to]) : ''}`));
      const net = sum(gain.map(x => x.amt)) - sum(loss.map(x => x.amt));
      log(S, `   ${nm(q)}: ${parts.join(', ')}${parts.length > 1 ? ` → итого ${net > 0 ? '+' : net < 0 ? '−' : ''}${Math.abs(net)}🪙` : ''}`, q.i, 'income');
    }
    emit(S, 'income', { r, ev: paid.concat(ev.filter(x => x.zero || x.perkOnly), fixed), a: a.i, own: !!ro.own, dbl: !!ro.dbl });
    for (const q of S.players) {
      const rd = mods(S, q).raidDraw || 0;
      if (!rd) continue;
      const hits = hitN[q.i] || 0; // аудит 11.16: за срабатывание Набега, а не за строку дохода (строка «· провинция» давала вторую карту)
      if (hits) { const got = drawCards(S, q, rd * hits); if (got) log(S, `   ${nm(q)}: сработал Набег — взяли ${D.cards(got)}`, q.i, 'draw'); }
    }
    // ручной сбор монет: интерфейс ждёт, пока игроки за этим устройством заберут золото со своих карт
    if (HOOKS.collect && !S.sim && paid.length) await HOOKS.collect(S, { kind: 'roll', r, ev: paid, a: a.i });
    // Дом шёпота (v10.22): шпионаж без карты — после дохода, когда всё золото уже собрано
    for (const sp of after) { await doSpy(S, a, sp.bonus, sp.effect, sp.param, { src: sp.src }); if (S.winner !== null) return; }
  }


  // предпросмотр броска (v10.17): кто сколько получит и отдаст, если у игрока a выпадет r — партия не меняется.
  // Повторяет resolveRoll: Набеги соперников, Земли и Ремёсла всех, свои Набеги (Змеи) и Твердыни; руины — ремонт вместо дохода.
  // Замыслы на числе и золото за союз после ремонта руин (модуль «Союзы») не считаются. Возвращает [{ i, gain, loss }] по игрокам
  function rollPreview(S, a, r) {
    const N = S.players.length, gold = S.players.map(q => q.gold), out = S.players.map(q => ({ i: q.i, gain: 0, loss: 0 }));
    const move = (from, to, v) => { if (!(v > 0)) return; if (from != null) { gold[from] -= v; out[from].loss += v; } gold[to] += v; out[to].gain += v; };
    const ruined = new Set(); for (const q of S.players) for (const e of q.estates) if (e.ruined) ruined.add(e.uid);
    const fix = (e) => { if (!ruined.has(e.uid)) return false; ruined.delete(e.uid); return true; }; // руины: это срабатывание уходит на ремонт
    for (let k = 1; k < N; k++) {
      const o = S.players[(a.i - k + N) % N];
      if (R.raidNeighbor && prevOf(S, o) !== a) continue;
      const m = mods(S, o);
      if (cursed(o, 'bandits')) continue;
      for (const e of o.estates) {
        const d = ES(e);
        if (d.t !== 'raid' || !d.n.includes(r)) continue;
        for (let x = 0; x < (m.raidDouble ? 2 : 1) + (sinned(a, 'wrath') ? sinMul(S) : 0); x++) { // «Двойная добыча» и Гнев грешника (с Морвеной — вдвое)
          if (fix(e)) continue;
          move(a.i, o.i, a.shield > 0 ? 0 : Math.min(Math.max(0, d.inc + (m.redBonus || 0) - (mods(S, a).raidShield || 0)), gold[a.i]));
          move(null, o.i, provSyn(o, d, e) + provB(m, d)); // 11.6: бонус провинции — из банка (аудит 11.16: с надбавкой знамён провинции)
        }
      }
    }
    for (const q of S.players) {
      const m = mods(S, q), blight = cursed(q, 'blight'), taxE = q.estates.find(e => ES(e).bad === 'tax');
      const taxTo = taxE && taxE.by != null && S.players[taxE.by] && taxE.by !== q.i ? S.players[taxE.by] : null;
      for (const e of q.estates) {
        const d = ES(e);
        if (!hitsRoll(d, r, false)) continue;
        if (!((d.t === 'land' && (q === a || R.landNeighbor === false || prevOf(S, q) === a)) || (d.t === 'craft' && (q === a || m.craftAny)))) continue;
        const times = ((d.t === 'land' && m.landDouble) || (d.t === 'craft' && m.craftDouble) ? 2 : 1) + (d.faithTwice && stageOf(S, q) ? 1 : 0);
        for (let x = 0; x < times; x++) {
          if (fix(e)) continue;
          if (blight && d.t === 'land') break;
          let v = estateIncome(S, q, d, m, e) + (e.up || 0);
          if (d.t === 'land' && q !== a && m.landOthers) v += m.landOthers;
          if (d.t === 'land' && q === a && m.landOwn) v += m.landOwn;
          if (v > 0) move(null, taxTo && d.t === 'craft' ? taxTo.i : q.i, v); // Самозваный мытарь: доход Ремёсел — подбросившему
        }
      }
    }
    const m = mods(S, a), bandit = cursed(a, 'bandits');
    if (!bandit) for (const e of a.estates) {
      const d = ES(e);
      if (!d.n.includes(r)) continue;
      if (d.t === 'raid' && m.redOwn) for (let x = 0; x < (m.raidDouble ? 2 : 1); x++) { if (fix(e)) continue; move(null, a.i, d.inc + (m.redBonus || 0) + provB(m, d) + provSyn(a, d, e)); }
      if (d.t === 'hold') {
        if (fix(e)) continue;
        let left = d.cap || Infinity;
        const pool = R.oneRival === false ? opps(S, a).filter(o => gold[o.i] > 0) : (() => { let best = null; for (let k = 1; k < N; k++) { const o = S.players[(a.i + k) % N]; if (gold[o.i] > 0 && (!best || gold[o.i] > gold[best.i])) best = o; } return best ? [best] : []; })();
        for (const o of pool) { const amt = o.shield > 0 ? 0 : Math.min(Math.max(0, d.inc + (m.holdBonus || 0) + provB(m, d) - (mods(S, o).raidShield || 0)), gold[o.i], left); move(o.i, a.i, amt); left -= Math.max(0, amt); }
      }
    }
    return out;
  }

  // ---------- рынок ----------
  function marketPrice(S, p, base, court = false) {
    const m = mods(S, p);
    // общее правило: скидки складываются, но цена на рынке не бывает ниже 1🪙
    const torg = R.tradeStep ? Math.floor(sym(S, p, 'trade') / R.tradeStep) : 0; // ⚖️ Торг
    if (base <= 0) return 0; // грех (v10.15) стоит 0🪙 — только действие
    return Math.max(1, base - (m.marketDiscount || 0) - torg - (court ? (m.courtCheap || 0) + (p.turn.courtDisc || 0) : 0) - p.turn.discount);
  }
  const buysLeft = (S, p) => 1 + p.turn.buys + (mods(S, p).buys || 0) - p.turn.buysUsed;
  // второе действие: раз в ход можно заплатить R.extraAction🪙 в банк и сделать ещё одно действие
  // R.extraBehind: второе действие — только тому, у кого знамён меньше, чем у лидера
  const behindLeader = (S, p) => regCount(p) < Math.max(...S.players.map(regCount));
  // чудо «Благодать» (ритуал «Освящение собора»): второе действие за 3🪙 — в любой партии
  const extraOn = (S, p) => (!!R.extraAction && (!R.extraActionNeeds || on(S, R.extraActionNeeds))) || !!(p && mods(S, p).cheapAction);
  const extraCost = (S, p) => (p && mods(S, p).cheapAction ? (R.miracleAction || 3) : R.extraAction);
  const canBuyAction = (S, p) => extraOn(S, p) && S.players[S.cur] === p && p.turn.rolled && !p.turn.extraBought && p.gold >= extraCost(S, p) && S.winner === null && (!R.extraBehind || behindLeader(S, p));
  function buyAction(S, p) {
    if (!extraOn(S, p)) return { ok: false, why: 'В этой партии второго действия нет' };
    const X = extraCost(S, p);
    if (S.players[S.cur] !== p) return { ok: false, why: 'Сейчас не ваш ход' };
    if (!p.turn.rolled) return { ok: false, why: 'Сначала бросьте кубики' };
    if (p.turn.extraBought) return { ok: false, why: 'Второе действие за ход — только одно' };
    if (R.extraBehind && !behindLeader(S, p)) return { ok: false, why: 'Второе действие — только у того, кто отстаёт по знамёнам' };
    if (p.gold < X) return { ok: false, why: `Нужно ${X}🪙` };
    p.gold -= X; p.turn.extraBought = true;
    if (R.extraMarketOnly) p.turn.extraBuy = (p.turn.extraBuy || 0) + 1; else p.turn.buys++;
    log(S, `${nm(p)} заплатили ${X}🪙 за ${R.extraMarketOnly ? 'ещё одну покупку' : 'второе действие'}${X !== R.extraAction ? ` — ${miracleName('cheapAction')}` : ''}`, p.i, 'buy');
    emit(S, 'change');
    return { ok: true };
  }
  // обет веры запрещает покупку: Набеги, Земли, Твердыни
  function oathBuy(S, p, src, id) {
    if (src === 'court') return null;
    const d = D.ESTATES[id]; if (!d) return null;
    const f = faithBan(S, p, 'no_' + d.t);
    return f ? `Обет «${D.FAITHS[f].name}»: ${D.FAITHS[f].oathText.replace(/\.$/, '').replace(/^./, (x) => x.toLowerCase())}` : null;
  }
  // обет запрещает разыграть карту (Братство Клинка — карты Шпионов)
  function oathPlay(S, p, id) {
    const c = D.COURT[id];
    if (c && c.faith && !faithActive(S, p)) return 'Проклятая реликвия: пока она у вас, карты веры не действуют';
    if (c && c.role === 'spy') { const f = faithBan(S, p, 'no_role_spy'); if (f) return `Обет «${D.FAITHS[f].name}»: карты Шпионов играть нельзя`; }
    return null;
  }
  // «Ярмарка» — покупка на рынке без траты действия (свойства лордов и карт). Возвращает вид или null
  // какую «Ярмарку» владения потратит эта покупка: сначала узкую (Земля, Набег), потом общую — так они складываются
  function estFairSlot(S, p, def) {
    const m = mods(S, p), t = p.turn || {};
    if (def.t === 'land' && (m.freeLandBuy || 0) > 0 && !t.freeLandUsed) return 'freeLandUsed';
    if (def.t === 'raid' && (m.freeRaidBuy || 0) > 0 && !t.freeRaidUsed) return 'freeRaidUsed';
    if ((m.freeEstateBuy || 0) > 0 && !t.freeEstUsed) return 'freeEstUsed';
    return null;
  }
  function fairOf(S, p, src, id) {
    const isEstate = src !== 'court';
    const def = isEstate ? D.ESTATES[id] : D.COURT[id];
    if (!def || !p.turn || (!isEstate && def.sin)) return null; // грех и так без действия (v10.30) — это не «Ярмарка»
    const m = mods(S, p), fm = fairLimit(S, p);
    if (src === 'court' && ((p.turn.courtBought || 0) < (R.freeCourt || 0) || (R.courtPair && p.turn.courtPaid && !p.turn.courtBought))) return 'pair';
    if (fm > 0 && !p.turn.cheapUsed && def.cost <= fm && (src === 'court' || !m.fairCourt)) return 'cheap';
    if (src === 'basic' && !def.fixed && (m.freeBasic || 0) > 0 && !p.turn.basicUsed) return 'basic';
    if (src === 'court' && (p.turn.fairCourt || 0) > 0) return 'turn';
    if (isEstate && (p.turn.estateBuys || 0) > 0) return 'estbuy'; // 11.15: действие только на владение
    if (src === 'court' && (m.freeCourtBuy || 0) > 0 && !p.turn.freeCourtUsed) return 'court';
    if (isEstate && estFairSlot(S, p, def)) return 'estate';
    if ((m.fairAny || 0) > 0 && !p.turn.fairAnyUsed && !def.sin) return 'any'; // чудо «Вечная ярмарка»
    return null;
  }
  // твердыни: у игрока каждый вид — один (сколько всего — не ограничено)
  const holdsOf = (p) => p.estates.filter(e => D.ESTATES[e.id].t === 'hold');
  const canOwnEstate = (p, id) => !(D.ESTATES[id].t === 'hold' && p.estates.some(e => e.id === id));
  // запас базовых владений «всегда в продаже» (R.basicStock); сейчас таких нет — все владения в колоде рынка
  const BASIC_IDS = Object.keys(D.ESTATES).filter(id => D.ESTATES[id].basic);
  const basicLeft = (S, id) => {
    const st = R.basicStock && R.basicStock[id];
    if (st == null) return Infinity;
    let n = 0; for (const q of S.players) for (const e of q.estates) if (e.id === id) n++;
    return Math.max(0, st - n);
  };

  async function buy(S, p, src, key) {
    if (S.winner !== null || S.players[S.cur] !== p) return { ok: false, why: 'Сейчас не ваш ход' };
    if (!p.turn.rolled) return { ok: false, why: 'Сначала бросьте кубики' };
    // чудо «Ясновидение»: верхняя карта колоды владений или двора — как ещё одна карта ряда
    const top = src === 'estateTop' || src === 'courtTop';
    if (top) { if (!mods(S, p).deckTop) return { ok: false, why: 'Верхнюю карту колоды покупает только тот, у кого «Ясновидение»' }; src = src === 'estateTop' ? 'estate' : 'court'; }
    let id = null;
    if (top) id = deckTopOf(src === 'estate' ? S.estateDeck : S.courtDeck);
    else if (src === 'basic') id = D.ESTATES[key] && D.ESTATES[key].basic && cardOn(S, 'estate', key) ? key : null;
    else if (src === 'estate') id = S.estateRow[key];
    else if (src === 'court') id = S.courtRow[key];
    else if (src === 'hold') id = (S.holdRow || [])[key];
    if (!id) return { ok: false, why: 'Карты нет' };
    if (src === 'basic' && basicLeft(S, id) <= 0) return { ok: false, why: 'Эти владения кончились' };
    if (src !== 'court' && cursed(p, 'quarantine')) return { ok: false, why: 'Чумная слобода: пока она у вас, владения покупать нельзя' };
    if (src === 'court' && isCursed(p, 'slander')) return { ok: false, why: 'Клевета: в этот ход карты двора покупать нельзя' };
    const isEstate = src !== 'court';
    const def = isEstate ? D.ESTATES[id] : D.COURT[id];
    if (R.bedaOnReveal && (def.bad || def.scheme)) return { ok: false, why: 'Это беда — её не покупают' };
    if (def.sin && (top || !sinTake(S, p, def.sin))) return { ok: false, why: top ? 'Грех берут только из ряда' : `Грех берёт только тот, у кого выполнено условие: ${def.cond}` };
    if (isEstate && !canOwnEstate(p, id)) return { ok: false, why: 'Такая Твердыня у вас уже есть' };
    { const ob = oathBuy(S, p, src, id); if (ob) return { ok: false, why: ob }; }
    const price = marketPrice(S, p, def.cost, !isEstate);
    const fm = fairLimit(S, p);
    const sinBuy = !isEstate && !!def.sin; // грех (v10.30) — без действия и сколько угодно за ход; Ярмарка и бесплатные покупки на него не тратятся
    const freeC = !sinBuy && src === 'court' && ((p.turn.courtBought || 0) < (R.freeCourt || 0) || (R.courtPair && p.turn.courtPaid && !p.turn.courtBought));
    const freeX = !sinBuy && !freeC && fm > 0 && !p.turn.cheapUsed && def.cost <= fm && (src === 'court' || !mods(S, p).fairCourt); // «Ярмарка» Оленей — по напечатанной цене
    const freeB = !freeC && !freeX && src === 'basic' && !def.fixed && (mods(S, p).freeBasic || 0) > 0 && !p.turn.basicUsed;
    // «Ярмарка» с карты двора (Оруженосец, Шептун, Послушник): на этот ход, тратится первой
    const freeT = (!sinBuy && !freeC && !freeX && !freeB && src === 'court' && (p.turn.fairCourt || 0) > 0) || (!freeC && !freeX && !freeB && isEstate && (p.turn.estateBuys || 0) > 0); // 11.15: и действие Старшины гильдии — только на владение
    // лорды: Мартин Скупой — карта двора без действия, Леопольд Миротворец — владение без действия (раз в ход)
    const freeL = !sinBuy && !freeC && !freeX && !freeB && !freeT && src === 'court' && (mods(S, p).freeCourtBuy || 0) > 0 && !p.turn.freeCourtUsed;
    const estSlot = isEstate ? estFairSlot(S, p, def) : null;
    const freeE = !freeC && !freeX && !freeB && isEstate && !!estSlot; // Элинор — любое владение, Колос II — Земля, Робер — Набег
    const freeA = !sinBuy && !freeC && !freeX && !freeB && !freeT && !freeL && !freeE && (mods(S, p).fairAny || 0) > 0 && !p.turn.fairAnyUsed; // чудо «Вечная ярмарка»
    const freeP = !freeC && !freeX && !freeB && !freeT && !freeL && !freeE && !freeA && buysLeft(S, p) <= 0 && (p.turn.extraBuy || 0) > 0; // оплаченная «ещё покупка»
    const freeS = sinBuy; // грех — без действия (v10.30; раньше так было только с Владычицей Морвеной)
    if (!freeC && !freeX && !freeB && !freeT && !freeL && !freeE && !freeA && !freeP && !freeS && buysLeft(S, p) <= 0) return { ok: false, why: 'Действия на этот ход закончились' };
    if (p.gold < price) return { ok: false, why: `Нужно ${price}🪙` };
    p.gold -= price; p.turn.discount = 0;
    if (!isEstate) p.turn.courtDisc = 0; // Тронный зал (v10.22): скидка — на одну карту двора
    if (freeC) p.turn.courtBought = (p.turn.courtBought || 0) + 1;
    else if (freeX) p.turn.cheapUsed = true;
    else if (freeB) p.turn.basicUsed = true;
    else if (freeT) { if (isEstate) p.turn.estateBuys--; else p.turn.fairCourt--; }
    else if (freeP) p.turn.extraBuy--;
    // бесплатную покупку лорда тратим, только когда действия кончились — так игрок не теряет её зря
    else if (freeL && buysLeft(S, p) <= 0) p.turn.freeCourtUsed = true;
    else if (freeE && buysLeft(S, p) <= 0) p.turn[estSlot] = true;
    else if (freeL && !p.turn.freeCourtUsed) p.turn.freeCourtUsed = true;
    else if (freeE && !p.turn[estSlot]) p.turn[estSlot] = true;
    else if (freeA) p.turn.fairAnyUsed = true;
    else if (freeS) p.turn.lastFair = false;
    else { p.turn.buysUsed++; if (src === 'court') p.turn.courtPaid = true; p.turn.lastFair = false; }
    if (freeC || freeX || freeB || (freeT && !isEstate) || freeL || freeE || freeA) p.turn.lastFair = true;
    if (def.bad || def.sin) { /* проклятие — сразу подбрасывают сопернику; грех — ложится перед покупателем (takeSin ниже) */ }
    else if (isEstate) { p.estates.push({ uid: S.uid++, id }); const lb = def.t === 'land' ? Math.min(mods(S, p).landBuyGold || 0, Math.max(0, price - 1)) : 0; /* как скидка: Земля не дешевле 1🪙 */ if (lb) { p.gold += lb; log(S, `   ${nm(p)}: Лесничий возвращает ${lb}🪙 за новую Землю`, p.i, 'gold'); } } else if (freeT) gainCourt(S, p, id); /* «Ярмарка» с карты двора: купленное — в сброс (11.0 — в колоду) */ else if (mods(S, p).courtToHand) p.hand.push(id); else if (R.courtToTop) p.deck.push(id); else gainCourt(S, p, id);
    if (top) (src === 'estate' ? S.estateDeck : S.courtDeck).pop();
    else {
      if (src === 'estate') S.estateRow.splice(key, 1);
      if (src === 'court') S.courtRow.splice(key, 1);
      if (src === 'hold') S.holdRow.splice(key, 1);
      if (src === 'estate' || src === 'court' || src === 'hold') (S.rowHired = S.rowHired || {})[src] = true;
    }
    // «Пошлина»: соперник с этим свойством получает из банка за каждую вашу покупку на рынке
    // 11.17 (аудит): грех не покупают, а берут (0🪙, без действия) — Мытня и Белладонна его не видят
    if (!sinBuy) for (const o of opps(S, p)) { const t = mods(S, o).buyToll; if (t) { const v = Math.min(t, p.gold); p.gold -= v; o.gold += v; log(S, `${modSources(S, o, 'buyToll').join(', ') || 'Пошлина'}: ${nm(o)} ${v ? `взяли ${v}🪙 у ${nmG(p)}` : `ничего не взяли у ${nmG(p)} — золота нет`} за покупку`, o.i, v ? 'steal' : 'quiet'); } } // 11.2: у покупателя, а не из банка
    S.lastBought = id;
    S.bedaBy = p.i; refill(S); S.bedaBy = null; // 11.3: беда, открытая этой покупкой, бьёт покупателя
    log(S, `${nm(p)} купили ${isEstate ? (def.bad ? 'проклятие' : 'владение') : def.sin ? 'грех' : 'карту двора'} «${def.name}» за ${price}🪙${top ? ' — верхнюю карту колоды, Ясновидение' : ''}${p.turn.lastFair ? ' — Ярмарка, действие не тратится' : freeS ? ` — ${modSources(S, p, 'freeSin').join(', ') || 'Морвена'}: действие не тратится` : ''}`, p.i, 'buy');
    if (!sinBuy) { const did = p.turn.did = p.turn.did || {}; did.market = true; if (isEstate) did.buyEstate = true; } // взятый грех — не покупка: «Лень» его не считает
    emit(S, 'buy', { p: p.i, id, estate: isEstate, price, top });
    if (isEstate && def.bad) await doPlantEstate(S, p, id);
    else if (def.sin) await takeSin(S, p, id);
    await resolveBedas(S);
    await fire(S, 'buy', { p, id, what: isEstate ? (def.bad ? 'bad' : 'estate') : def.sin ? 'sin' : 'court', etype: isEstate && !def.bad ? def.t : null, uid: isEstate && !def.bad ? (p.estates.filter(e => e.id === id).pop() || {}).uid : null });
    emit(S, 'change');
    return { ok: true };
  }

  // ---------- знамёна: вассалы, лорды, великие лорды ----------
  // цена = напечатанная + надбавки ваших знамён − способности; не меньше 1🪙 (11.2: скидки за значки нет — R.discCap 0)
  function banCost(S, p, id) {
    const b = D.BAN[id];
    if (!b) return { total: Infinity, ok: false };
    if (b.tier === 'w') return { total: b.cost, base: b.cost, disc: 0, tax: 0, cheap: 0, ok: true }; // 11.2: странник — по напечатанной цене, скидки на знамёна его не касаются
    const m = mods(S, p);
    const disc = R.discCap && R.discCap[b.tier] && D.SYM[b.dir] ? Math.min(R.discCap[b.tier], Math.max(0, sym(S, p, b.dir))) : 0; // 11.2: скидки нет (discCap 0); у странника и значка нет
    let tax = 0;
    for (const x of allBans(p)) { const t = D.BAN[x].tax; if (t && t[b.tier]) tax += t[b.tier]; }
    const cheap = (m.regCheap || 0) + (b.tier === 'v' ? (m.vasCheap || 0) : b.tier === 'l' ? (m.lordCheap || 0) : (m.greatCheap || 0)) + (p.turn ? p.turn.regDiscount : 0);
    const base = R.costScale ? Math.round(b.cost * (R.costScale[b.tier] || 1)) : b.cost; // costScale — только для подбора цен в лаборатории
    const total = Math.max(1, base - disc + tax - cheap);
    return { total, base, disc, tax, cheap, ok: true };
  }
  // можно ли нанять (без учёта золота): модуль, ряд или Наследник, свободное место в цели, запреты веры
  function hireBlock(S, p, id) {
    const b = D.BAN[id];
    if (!b || !cardOn(S, 'ban', id)) return 'Это знамя в этой партии выключено';
    if (cursed(p, 'schemer')) return 'Заговор: пока он у вас, нанимать знамёна нельзя';
    if (isCursed(p, 'lock')) return 'Куртизанка: в этот ход нанимать знамёна нельзя';
    const inRow = b.heir ? p.heir === id : rowOf(S, b.tier).includes(id) || (!!mods(S, p).deckTop && deckTopOf(deckOf(S, b.tier)) === id); // «Ясновидение»: и верх колоды
    if (!inRow) return b.heir ? 'Наследник уже на службе' : 'Этого знамени нет в ряду';
    if (b.tier === 'w') { if (wandOf(p).length >= (R.wandMax || 2)) return `Странников у вас уже ${R.wandMax || 2} — больше нельзя`; return null; } // 11.2: странник — не знамя цели, запреты вер его не касаются
    if (tierList(p, b.tier).length >= needOf(S, b.tier)) return `У вас уже ${needOf(S, b.tier)} — больше не нужно`;
    const fb = faithBan(S, p, 'hire_' + b.dir);
    if (fb && b.tier !== 'g') return `Вера «${D.FAITHS[fb].name}» запрещает нанимать знамёна направления «${D.DIRS[b.dir].name}»`;
    return null;
  }
  // запрет веры: возвращает id веры, которая запрещает действие, или null
  const oathFree = (p) => allBans(p).some(id => (D.BAN[id].mods || {}).oathFree); // Блюститель Обетов: обеты на вас не действуют
  function faithBan(S, p, what) {
    if (oathFree(p)) return null;
    for (const f of faithsOf(S, p)) { const bn = (D.FAITHS[f] || {}).oath; if (bn === what || (bn === 'peace' && (what === 'attack' || what === 'spy'))) return f; }
    return null;
  }
  const hireFree = (S, p) => !!R.splitActions && !p.turn.hireUsed; // свой найм за ход, отдельно от покупки
  async function hire(S, p, id) {
    if (S.winner !== null || S.players[S.cur] !== p) return { ok: false, why: 'Сейчас не ваш ход' };
    if (!p.turn.rolled) return { ok: false, why: 'Сначала бросьте кубики' };
    // догоняющий наём отстающему тратится первым: обычное действие остаётся на покупку или другое знамя
    const catchupH = !hireFree(S, p) && (p.turn.catchupHire || 0) > 0 && !!D.BAN[id] && (!R.catchupTier || D.BAN[id].tier === R.catchupTier);
    if (!hireFree(S, p) && !catchupH && buysLeft(S, p) <= 0) return { ok: false, why: R.splitActions ? 'Знамя в этот ход уже нанято' : 'Действия на этот ход закончились' };
    const why = hireBlock(S, p, id);
    if (why) return { ok: false, why };
    const b = D.BAN[id], c = banCost(S, p, id);
    if (p.gold < c.total) return { ok: false, why: `Нужно ${c.total}🪙` };
    p.gold -= c.total; p.turn.built = true; if (hireFree(S, p)) p.turn.hireUsed = true; else if (catchupH) { p.turn.catchupHire--; p.catchupSpent = (p.catchupSpent || 0) + 1; p.catchupRound = S.round; } else p.turn.buysUsed++; if (b.tier !== 'w') p.turn.regDiscount = 0; /* аудит: странник — не знамя, скидка его не касается и на нём не сгорает */
    tierList(p, b.tier).push(id);
    let fromTop = false;
    if (b.heir) p.heir = null;
    else if (rowOf(S, b.tier).includes(id)) { const row = rowOf(S, b.tier); row.splice(row.indexOf(id), 1); (S.rowHired = S.rowHired || {})[b.tier] = true; refill(S); }
    else { const dk = deckOf(S, b.tier); if (deckTopOf(dk) === id) { dk.pop(); fromTop = true; } }
    if (b.tier === 'w') { // 11.2: странник — без награды, без «за знамя» и не в счёт цели
      log(S, `🥾 ${nm(p)} наняли странника «${D.regName(b)}» за ${c.total}🪙. Странников: ${wandOf(p).length} из ${R.wandMax || 2}`, p.i, 'regalia');
      (p.turn.did = p.turn.did || {}).hire = true;
      emit(S, 'change');
      emit(S, 'regalia', { p: p.i, id, tier: 'w', cost: c.total });
      return { ok: true };
    }
    const what = b.tier === 'v' ? 'вассала' : b.tier === 'l' ? (b.heir ? 'Наследника' : 'лорда') : 'великого лорда';
    log(S, `🚩 ${nm(p)} наняли ${what} «${D.regName(b)}» за ${c.total}🪙${fromTop ? ' — верхнюю карту колоды, Ясновидение' : ''}${catchupH ? ' (догоняющий наём, без действия)' : ''}. Знамён: ${regCount(p)} из ${goal(S)}`, p.i, 'regalia');
    (p.turn.did = p.turn.did || {}).hire = true;
    // аудит 11.16: награда при найме — у всех ярусов (в 11.4 от удалённой строки ритуалов осталось «if (b.tier !== 'v')» — вассалы, Сестра Беата, награды не получали)
    if (b.take) { await applyFx(S, p, b.take, {}); log(S, `${nm(p)}: награда «${b.name}» при найме`, p.i, 'gold'); }
    { const rg = mods(S, p).regGold || 0; if (rg) { p.gold += rg; log(S, `   ${nm(p)}: ${modSources(S, p, 'regGold').join(', ') || 'новое знамя'} — +${rg}🪙 за новое знамя`, p.i, 'gold'); } }
    oppRegToll(S, p);
    envyHire(S, p, id);
    checkGoal(S, p);
    emit(S, 'change');
    emit(S, 'regalia', { p: p.i, id, tier: b.tier, cost: c.total });
    await fire(S, 'hire', { p, id });
    sinCheck(S);
    return { ok: true };
  }
  // 11.2 (решение владельца): Розалинда, Гильом, Оттон — золото у того, кто нанял, а не из банка
  function oppRegToll(S, p) {
    for (const o of opps(S, p)) { const t = mods(S, o).oppRegGold || 0; if (!t) continue; const v = Math.min(t, p.gold); p.gold -= v; o.gold += v; log(S, `   ${nm(o)}: ${modSources(S, o, 'oppRegGold').join(', ') || 'соперник нанял знамя'} — ${v ? `взяли ${v}🪙 у ${nmG(p)}` : `у ${nmG(p)} золота нет`} за знамя`, o.i, v ? 'steal' : 'quiet'); }
  }
  // грех Зависть: соперник нанял знамя — завистник отдаёт 1🪙 в банк
  function envyHire(S, p, id) {
    const b = D.BAN[id];
    if (b && (b.tier === 'l' || b.tier === 'g')) for (const o of opps(S, p)) o.envied = true; // 11.3: условие Зависти — соперник нанял лорда или великого лорда
    const k = sinMul(S) * (R.envyFee || 1);
    for (const o of opps(S, p)) if (sinned(o, 'envy') && o.gold > 0) { const v = Math.min(k, o.gold); o.gold -= v; log(S, `   ${nm(o)}: Зависть — −${v}🪙, ${nm(p)} наняли знамя${sinMul(S) > 1 ? ' (Морвена: вдвое)' : ''}`, o.i, 'sin'); }
  }
  // найм без цены и без действия (Гордыня, призыв семи грехов): из ряда, как обычный найм — с наградой знамени и свойствами «за новое знамя»
  async function freeHire(S, p, id, why) {
    const b = D.BAN[id];
    tierList(p, b.tier).push(id);
    { const row = rowOf(S, b.tier); const k = row.indexOf(id); if (k >= 0) row.splice(k, 1); (S.rowHired = S.rowHired || {})[b.tier] = true; refill(S); }
    const what = b.tier === 'v' ? 'вассала' : b.tier === 'l' ? 'лорда' : 'великого лорда';
    log(S, `🚩 ${nm(p)}: ${why} — ${what} «${D.regName(b)}» бесплатно и без действия. Знамён: ${regCount(p)} из ${goal(S)}`, p.i, 'regalia');
    if (p.turn) (p.turn.did = p.turn.did || {}).hire = true;
    if (b.take) { await applyFx(S, p, b.take, {}); log(S, `${nm(p)}: награда «${b.name}» при найме`, p.i, 'gold'); } // аудит 11.16: и у вассалов
    { const rg = mods(S, p).regGold || 0; if (rg) { p.gold += rg; log(S, `   ${nm(p)}: ${modSources(S, p, 'regGold').join(', ') || 'новое знамя'} — +${rg}🪙 за новое знамя`, p.i, 'gold'); } }
    oppRegToll(S, p);
    envyHire(S, p, id);
    checkGoal(S, p);
    emit(S, 'regalia', { p: p.i, id, tier: b.tier, cost: 0 });
    emit(S, 'change');
    await fire(S, 'hire', { p, id });
  }

  // ---------- беды (11.3, модуль «Беды») ----------
  // Беда открылась в ряду рынка — все бросают кубик, бьёт один раз того, у кого меньше (11.24; было: покупателя, иначе того, чей ход), и уходит из игры.
  // Ведана — раз в ход беда от вашей покупки без броска уходит без вреда; Лукреция — беда от вашей покупки без броска бьёт соперника
  // на ваш выбор, вам +2🪙; Морена — покупка соперника открыла беду: карта и +2🪙
  const ruinable = (e) => { const d = ES(e); return !d.fixed && !e.ruined && !d.bad; };
  async function resolveBedas(S) {
    while (S.bedaQ && S.bedaQ.length && S.winner === null) {
      const b = S.bedaQ.shift(), def = bedaDef(b);
      (S.bedaGone = S.bedaGone || []).push(b.id);
      const buyer = b.by != null ? S.players[b.by] : null;
      let t = buyer || S.players[S.cur], rolls = null;
      log(S, `⬛ Открылась беда «${def.name}»${buyer ? ` — её открыла покупка ${nmG(buyer)}` : ''}: ${def.badText}`, t.i, 'beda');
      if (buyer) for (const o of opps(S, buyer)) { // Морена Шёпот
        const m = mods(S, o), g = m.bedaGold || 0, dr = m.bedaDraw || 0;
        if (!g && !dr) continue;
        o.gold += g; const got = dr ? drawCards(S, o, dr) : 0;
        log(S, `   ${modSources(S, o, 'bedaGold').join(', ') || 'Морена'}: ${nm(o)} ${[g ? `+${g}🪙` : '', got ? `+${D.cards(got)}` : ''].filter(Boolean).join(' и ')}`, o.i, 'gold');
      }
      if (buyer && mods(S, buyer).bedaRedirect) { // Лукреция Отравительница
        const os = opps(S, buyer);
        if (os.length) {
          let ti = os[0].i;
          if (os.length > 1) ti = await ask(S, buyer, { type: 'target', kind: 'beda', beda: b.id, bkind: b.kind, options: os.map(o => ({ i: o.i, gold: o.gold })) });
          t = os.find(o => o.i === ti) || os[0];
          const g = mods(S, buyer).bedaRedirect; buyer.gold += g;
          log(S, `   ${modSources(S, buyer, 'bedaRedirect').join(', ') || 'Лукреция'}: беда бьёт ${nmG(t)}, ${nm(buyer)} +${g}🪙`, buyer.i, 'steal');
        }
      } else if (buyer && mods(S, buyer).bedaWard && buyer.turn && !buyer.turn.bedaWarded) { // Знахарка Ведана
        buyer.turn.bedaWarded = true;
        log(S, `   ${modSources(S, buyer, 'bedaWard').join(', ') || 'Ведана'}: беда ${nmG(buyer)} не трогает — уходит из игры`, buyer.i, 'quiet');
        emit(S, 'beda', { p: buyer.i, id: b.id, kind: b.kind, by: b.by, ward: true });
        emit(S, 'change');
        continue;
      }
      else if (R.bedaDice) { // 11.24: кого бьёт беда — решает кубик: бросают все, меньший получает; ничья среди меньших — перебрасывают они
        const r = bedaRoll(S); t = r.t; rolls = r.rolls;
        log(S, `   🎲 Кого бьёт беда: ${rolls.map(rr => rr.map(x => `${nm(S.players[x.i])} ${x.v}`).join(', ')).join(' → переброс: ')} — меньше всех у ${nmG(t)}`, t.i, 'beda');
      }
      if (miracleOn(t, 'bedaImmune')) { // 11.4: чудо «Чёрная порча» — беды вас не трогают
        log(S, `   ${miracleName('bedaImmune')}: беда ${nmG(t)} не трогает — уходит из игры`, t.i, 'quiet');
        emit(S, 'beda', { p: t.i, id: b.id, kind: b.kind, by: b.by, ward: true, immune: true, rolls });
        emit(S, 'change');
        continue;
      }
      t.stats.bedaHits = (t.stats.bedaHits || 0) + 1; // 11.4: условие Чёрного Ковена
      const res = bedaHit(S, t, b);
      emit(S, 'beda', Object.assign({ p: t.i, id: b.id, kind: b.kind, by: b.by, redirect: !!(buyer && buyer !== t && !rolls), rolls }, res));
      if (HOOKS.collect && !S.sim) await HOOKS.collect(S, Object.assign({ kind: 'beda', p: t.i, id: b.id, bkind: b.kind, by: b.by }, res));
      emit(S, 'change');
    }
    sinCheck(S);
  }
  // 11.24 (решение владельца): все бросают по кубику; беда бьёт того, у кого меньше; ничья среди меньших — перебрасывают только они
  function bedaRoll(S) {
    let pool = S.players.map(q => q.i); const rolls = [];
    for (let k = 0; k < 50; k++) {
      const rr = pool.map(i => ({ i, v: S._bedaDice && S._bedaDice.length ? S._bedaDice.shift() : d6(S) })); rolls.push(rr); // S._bedaDice — заданные броски, только для тестов
      const mn = Math.min(...rr.map(x => x.v)), low = rr.filter(x => x.v === mn);
      if (low.length === 1) return { t: S.players[low[0].i], rolls };
      pool = low.map(x => x.i);
    }
    return { t: S.players[pool[0]], rolls };
  }
  function bedaHit(S, t, b) {
    const key = b.kind === 'estate' ? D.ESTATES[b.id].bad : D.COURT[b.id].scheme;
    const next = (k) => { (t.bedaNext = t.bedaNext || {})[k] = 1; };
    const ruin = (es) => { for (const e of es) { e.ruined = true; emit(S, 'ruin', { p: t.i, uid: e.uid, beda: b.id }); } return es.map(e => ES(e).name); };
    const byCost = (f, dir) => t.estates.filter(e => ruinable(e) && f(ES(e))).sort((x, y) => dir * (ES(x).cost - ES(y).cost));
    t.wronged = true; // условие Гнева: «беда» — тоже вред
    const out = { key };
    switch (key) {
      case 'tax': { const n = t.estates.filter(e => !e.ruined && ES(e).t === 'craft').length, v = Math.min(n, t.gold); t.gold -= v; out.gold = v; log(S, `   ${nm(t)} отдают в банк ${v}🪙 (Ремёсел: ${n})`, t.i, 'beda'); break; }
      case 'blight': { const r = b.one && t.estates.some(e => e.ruined && (b.any ? !ES(e).fixed && !ES(e).bad : ES(e).t === 'land')) ? [] : ruin(byCost(d => b.any || d.t === 'land', b.cheap ? 1 : -1).slice(0, 1)); out.ruined = r; log(S, r.length ? `   ${nm(t)}: в руинах «${r[0]}»` : `   ${nm(t)}: целых Земель нет — обошлось`, t.i, 'beda'); break; }
      case 'walls': { const r = ruin(byCost(() => true, 1).slice(0, 2)); out.ruined = r; log(S, r.length ? `   ${nm(t)}: в руинах ${r.map(x => `«${x}»`).join(' и ')}` : `   ${nm(t)}: целых владений нет — обошлось`, t.i, 'beda'); break; }
      case 'arson': { const r = ruin(byCost(() => true, -1).slice(0, 1)); out.ruined = r; log(S, r.length ? `   ${nm(t)}: в руинах «${r[0]}»` : `   ${nm(t)}: целых владений нет — обошлось`, t.i, 'beda'); break; }
      case 'bandits': { const taken = []; for (const o of opps(S, t)) { const v = Math.min(2, t.gold); if (v) { t.gold -= v; o.gold += v; } taken.push({ i: o.i, v }); } out.taken = taken; log(S, `   ${taken.map(x => `${nm(S.players[x.i])} +${x.v}🪙`).join(', ')} — у ${nmG(t)}`, t.i, 'beda'); break; }
      case 'denounce': {
        const bs = [...t.vassals, ...t.lords, ...t.greats].sort((x, y) => D.BAN[y].cost - D.BAN[x].cost);
        if (!bs.length) { log(S, `   ${nm(t)}: знамён нет — обошлось`, t.i, 'beda'); break; }
        t.distracted = { id: bs[0], left: S.players[S.cur] === t ? 1 : 0 }; out.ban = bs[0];
        log(S, `   ${nm(t)}: свойства «${D.regName(D.BAN[bs[0]])}» не действуют до конца их следующего хода`, t.i, 'beda'); break;
      }
      case 'quarantine': case 'evileye': case 'relic': case 'schemer': case 'feast': next(key); out.next = key; break;
      case 'slander': next('slack'); out.next = 'slack'; break;
    }
    return out;
  }

  // 11.3: что из рынка можно взять: беду — нельзя, грех — только из ряда двора и при выполненном условии
  function marketOk(S, p, o) {
    const d = o.estate ? D.ESTATES[o.id] : D.COURT[o.id];
    if (!d) return false;
    if (R.bedaOnReveal && (d.bad || d.scheme)) return false;
    if (d.sin) return o.src === 'court' && sinTake(S, p, d.sin);
    return true;
  }
  // 11.3: перенос партии 11.2 — грехи с планшета в сброс, неоткрытые грехи — в открытые; проклятия и козни с рынка и со стола — из игры
  function migrate(S) {
    if (S && S.mod && S.mod.sins === undefined) S.mod.sins = S.mod.faith !== false; // очередь 12: грехи — свой модуль; в старых партиях — как «Вера»
    if (!S || S.sinPool) return S;
    const isSin = (id) => !!(D.COURT[id] && D.COURT[id].sin), isScheme = (id) => !!(D.COURT[id] && D.COURT[id].scheme), isCurse = (id) => !!(D.ESTATES[id] && D.ESTATES[id].bad);
    S.sinPool = [...(S.courtDeck || []), ...(S.courtRow || [])].filter(isSin);
    S.courtDeck = (S.courtDeck || []).filter(id => !isSin(id)); S.courtRow = (S.courtRow || []).filter(id => !isSin(id) && !isScheme(id));
    S.estateRow = (S.estateRow || []).filter(id => !isCurse(id));
    for (const p of S.players) {
      for (const id of p.sins || []) p.discard.push(id);
      p.sins = []; p.penance = null;
      p.estates = p.estates.filter(e => !isCurse(e.id));
      for (const z of ['deck', 'hand', 'discard', 'inPlay']) p[z] = (p[z] || []).filter(id => !isScheme(id));
    }
    for (const id of Object.keys(D.COURT)) if (isSin(id) && cardOn(S, 'court', id) && !S.sinPool.includes(id) && !S.players.some(p => sinsOf(p).includes(id))) S.sinPool.push(id);
    refill(S); S.bedaGone = (S.bedaGone || []).concat((S.bedaQ || []).map(b => b.id)); S.bedaQ = [];
    return S;
  }
  // ---------- грехи (11.3, модуль «Вера») ----------
  // Грехи лежат открыто (S.sinPool). Условие выполнено у кого-то — грех замешивается в колоду двора; из ряда двора его берёт только тот,
  // у кого условие выполнено сейчас: 0🪙, без действия. Взяли — «Сейчас», потом грех — в колоду взявшего. Убран из игры — снова в открытых
  const sinKey = (id) => D.COURT[id] && D.COURT[id].sin;
  const sinIdOf = (key) => Object.keys(D.COURT).find(id => D.COURT[id].sin === key);
  // очередь 13: защита от «Сейчас» чужих грехов — lustGuard: Похоть не берёт ваших карт; sinGuard: Похоть, Гнев и Зависть ничего у вас не забирают
  const sinGuarded = (S, o, key) => { const m = mods(S, o); return !!(m.sinGuard || m[key + 'Guard']); }; // sinGuard — все три; lustGuard / wrathGuard / envyGuard — по одному
  // 11.4: взять грех из ряда — по его условию; Алая Чаша III — и без условия
  const sinTake = (S, p, key) => sinCond(S, p, key) || (mods(S, p).sinFree || 0) > 0;
  function sinCond(S, p, key) {
    if (!p || S.winner !== null) return false;
    const mine = S.players[S.cur] === p;
    switch (key) {
      case 'pride': return opps(S, p).some(o => regCount(o) - regCount(p) >= (R.sinPrideGap || 3));
      case 'greed': if (mine) goldTrack(S); return mine && !!p.turn && (p.turn.gain || 0) >= (R.sinGreedGold || 15);
      case 'wrath': return !!p.wronged;
      case 'envy': return !!p.envied;
      case 'gluttony': return mine && !!p.turn && (p.turn.played || []).length >= (R.sinGlutCards || 8);
      case 'sloth': return !!p.idleLast;
      case 'lust': return opps(S, p).some(o => !sinGuarded(S, o, 'lust') && o.discard.length >= (R.sinLustPile || 6));
    }
    return false;
  }
  // проверка: убранные из игры грехи — назад в открытые; открытый грех, чьё условие выполнено у кого-то, — в колоду двора
  function sinCheck(S) {
    if (!S.sinPool) return;
    for (const q of S.players) for (let k = (q.trashed || []).length - 1; k >= 0; k--) if (sinKey(q.trashed[k])) { const [id] = q.trashed.splice(k, 1); S.sinPool.push(id); log(S, `😈 Грех «${D.COURT[id].name}» убран из игры — снова лежит открыто`, q.i, 'sin'); }
    for (let k = S.sinPool.length - 1; k >= 0; k--) {
      const id = S.sinPool[k], who = S.players.filter(q => sinCond(S, q, sinKey(id)));
      if (!who.length) continue;
      S.sinPool.splice(k, 1); mixIn(S, S.courtDeck, id);
      log(S, `😈 Условие греха «${D.COURT[id].name}» выполнено у ${who.map(nmG).join(' и ')} — грех замешан в колоду двора`, null, 'sin');
      emit(S, 'sinDeck', { id, who: who.map(q => q.i) });
    }
  }
  // взяли грех: «Сейчас», потом карта замешивается в колоду взявшего; Мелания берёт свою плату; все семь — призыв
  async function takeSin(S, p, id) {
    const c = D.COURT[id];
    log(S, `😈 ${nm(p)} взяли грех «${c.name}»: пока он у них — ${c.pen}`, p.i, 'sin');
    emit(S, 'sin', { p: p.i, id });
    await sinNow(S, p, c.sin);
    mixIn(S, p.deck, id);
    log(S, `   «${c.name}» замешан в колоду ${nmG(p)}`, p.i, 'quiet');
    // Сводня Мелания (v10.21): соперник взял грех — она берёт у него золото (после «Сейчас»)
    for (const o of opps(S, p)) { const f = mods(S, o).sinFee || 0; if (!f || S.winner !== null) continue; const v = Math.min(f, p.gold); if (v) { p.gold -= v; o.gold += v; log(S, `${modSources(S, o, 'sinFee').join(', ') || 'Мелания'}: ${nm(o)} берут ${v}🪙 у ${nmG(p)} за грех`, o.i, 'gold'); } }
    if (S.winner === null && sinCount(p) >= 7 && !p.summoned) await summon(S, p);
    emit(S, 'change');
  }
  // Гнев (11.3): владение соперника до R.wrathLoot🪙 — целым; не стартовое, не в руинах
  const wrathLoot = (S, t, a) => (mods(S, t).captureImmune || sinGuarded(S, t, 'wrath') ? [] : t.estates.filter(e => { const d = ES(e); return !d.fixed && !e.ruined && !d.bad && d.cost <= (R.wrathLoot || 8) && (d.t !== 'hold' || canOwnEstate(a, e.id)); }));
  async function sinNow(S, p, key) {
    if (key === 'pride') { // Гордыня (11.3): любое знамя из рядов — вассал, лорд или великий лорд — бесплатно и без действия
      const opts = TIERS.flatMap(t => rowOf(S, t) || []).filter(id => !hireBlock(S, p, id));
      if (!opts.length) { log(S, `   Гордыня: нанять некого`, p.i, 'quiet'); return; }
      const ch = await ask(S, p, { type: 'sinHire', options: opts });
      await freeHire(S, p, opts.includes(ch) ? ch : opts[0], 'Гордыня');
    } else if (key === 'greed') { // Алчность: удвоить золото
      const g = p.gold; p.gold += g;
      log(S, `   Алчность: золото удвоено — +${g}🪙`, p.i, 'gold');
    } else if (key === 'wrath') { // Гнев (11.3): владение соперника до 8🪙 — целым, без нападения
      const os = opps(S, p).filter(o => wrathLoot(S, o, p).length);
      if (!os.length) { log(S, `   Гнев: забрать нечего`, p.i, 'quiet'); return; }
      let t = os[0];
      if (os.length > 1) { const ti = await ask(S, p, { type: 'target', kind: 'wrath', options: os.map(o => ({ i: o.i, loot: wrathLoot(S, o, p).length })) }); t = os.find(o => o.i === ti) || os[0]; }
      const el = wrathLoot(S, t, p);
      const uid = await ask(S, p, { type: 'capture', from: t.i, options: el.map(e => e.uid), wrath: true });
      const e0 = el.find(e => e.uid === uid) || el[0];
      const e = moveEstate(S, t, p, e0.uid);
      if (e) { p.stats.captured++; t.stats.lost++; log(S, `   Гнев: «${ES(e).name}» ${nmG(t)} — теперь у ${nmG(p)}, целое`, p.i, 'steal'); emit(S, 'capture', { a: p.i, t: t.i, id: e.id, wrath: true }); }
    } else if (key === 'envy') { // Зависть: любое знамя лидера — ваше, даже великий лорд (из тех рядов, где вам ещё нужно)
      const os = opps(S, p).filter(o => !sinGuarded(S, o, 'envy')), top = os.length ? Math.max(...os.map(regCount)) : 0;
      const opts = []; for (const o of os) if (regCount(o) === top) for (const t of TIERS) if ((!R.envyTiers || R.envyTiers.includes(t)) && tierList(p, t).length < needOf(S, t)) for (const id of tierList(o, t)) opts.push({ i: o.i, id }); // R.envyTiers — ярусы, которые может увести Зависть (замеры очереди 13)
      if (!opts.length) { log(S, `   Зависть: забрать нечего — у лидера нет знамён, которые вам нужны`, p.i, 'quiet'); return; }
      const ch = await ask(S, p, { type: 'sinBanner', options: opts });
      const o = (ch != null && opts[ch]) || opts[0], t = S.players[o.i], b = D.BAN[o.id];
      const from = tierList(t, b.tier); from.splice(from.indexOf(o.id), 1); tierList(p, b.tier).push(o.id);
      if (t.distracted && t.distracted.id === o.id) t.distracted = null;
      log(S, `   Зависть: ${b.tier === 'v' ? 'вассал' : b.tier === 'l' ? 'лорд' : 'великий лорд'} «${D.regName(b)}» ушёл от ${nmG(t)} к ${nmD(p)}`, p.i, 'steal');
      emit(S, 'poach', { a: p.i, t: t.i, id: o.id, envy: true });
      checkGoal(S, p);
    } else if (key === 'gluttony') { // Чревоугодие (11.3): вся колода — в руку (сброс не замешивается)
      const n = p.deck.length; p.hand.push(...p.deck.splice(0).reverse());
      log(S, `   Чревоугодие: вся колода в руку — ${D.cards(n)}`, p.i, 'draw');
    } else if (key === 'sloth') { // Лень (11.3): после этого хода (и хода за дубль, если он будет) — ещё один полный ход, в нём +1 действие
      p.slothNext = (p.slothNext || 0) + 1;
      log(S, `   Лень: после этого хода — ещё один, и в нём +1 действие`, p.i, 'extra');
    } else if (key === 'lust') { // Похоть (11.3): до 4 карт из сброса соперника — себе в руку, сколько захотите (и 0); грехи не берутся
      const ok = (id) => D.COURT[id] && !D.COURT[id].scheme && !D.COURT[id].sin && !D.COURT[id].rule;
      const os = opps(S, p).filter(o => !sinGuarded(S, o, 'lust') && o.discard.some(ok));
      if (!os.length) { log(S, `   Похоть: в сбросах соперников брать нечего`, p.i, 'quiet'); return; }
      let t = os[0];
      if (os.length > 1) { const ti = await ask(S, p, { type: 'target', kind: 'lust', options: os.map(o => ({ i: o.i, n: o.discard.filter(ok).length })) }); t = os.find(o => o.i === ti) || os[0]; }
      const opts = t.discard.filter(ok), n = Math.min(R.lustTake || 4, opts.length);
      let pick = await ask(S, p, { type: 'lustTake', from: t.i, options: opts.slice(), max: n });
      pick = [...new Set((Array.isArray(pick) ? pick : []).map(Number).filter(k => Number.isInteger(k) && k >= 0 && k < opts.length))].slice(0, n); // сколько выбрали — столько и берём, хоть ни одной
      const got = pick.map(k => opts[k]);
      for (const id of got) { const j = t.discard.indexOf(id); if (j >= 0) { t.discard.splice(j, 1); p.hand.push(id); } }
      log(S, got.length ? `   Похоть: ${nm(p)} забрали из сброса ${nmG(t)} — ${got.map(id => `«${D.COURT[id].name}»`).join(', ')}` : `   Похоть: ${nm(p)} ничего не взяли из сброса ${nmG(t)}`, p.i, got.length ? 'steal' : 'quiet');
      emit(S, 'lust', { a: p.i, t: t.i, ids: got });
    }
  }
  // все семь грехов (один раз за партию): до 7 знамён из рядов — бесплатно и без действия; цель выполнена — победа в конце круга, как обычно
  async function summon(S, p) {
    p.summoned = true;
    const n = R.sinSummon || 7;
    log(S, `😈 ${nm(p)} собрали все семь грехов — призыв: до ${D.banners(n)} бесплатно и без действия`, p.i, 'sin');
    emit(S, 'summon', { p: p.i });
    for (let k = 0; k < n && S.winner === null; k++) {
      const opts = [];
      for (const t of TIERS) for (const id of rowOf(S, t) || []) { const why = hireBlock(S, p, id); if (!why || /^(Заговор|Куртизанка)/.test(why)) opts.push(id); } // призыв — не наём: запреты на наём его не держат
      if (!opts.length) { log(S, `   Призыв: больше нанять некого`, p.i, 'quiet'); break; }
      const ch = await ask(S, p, { type: 'summon', options: opts, left: n - k });
      if (ch == null) break;
      await freeHire(S, p, opts.includes(ch) ? ch : opts[0], 'призыв семи грехов');
    }
  }
  // Отец Климент (11.3): раз в ход, без действия — грех из руки уходит из игры и снова лежит открыто
  function sinPurgeBlock(S, p, idx) {
    if (S.winner !== null || S.players[S.cur] !== p) return 'Сейчас не ваш ход';
    if (!mods(S, p).sinPurge) return 'Нужен Отец Климент';
    if (keepSin(S, p)) return `Обет веры «${D.FAITHS[faithBan(S, p, 'keep_sin')].name}»: свои грехи из игры не убирать`;
    if (p.turn.sinPurged) return 'Уже убрали грех в этот ход';
    if (idx != null && !sinKey(p.hand[idx])) return 'Это не грех';
    if (idx == null && !p.hand.some(sinKey)) return 'В руке нет греха';
    return null;
  }
  function sinPurge(S, p, idx) {
    if (idx == null) idx = p.hand.findIndex(sinKey);
    const why = sinPurgeBlock(S, p, idx);
    if (why) return { ok: false, why };
    const [id] = p.hand.splice(idx, 1); p.trashed.push(id); p.turn.sinPurged = true;
    log(S, `${nm(p)}: ${modSources(S, p, 'sinPurge').join(', ') || 'Отец Климент'} — грех «${D.COURT[id].name}» убран из игры`, p.i, 'trash');
    sinCheck(S);
    emit(S, 'sinPurge', { p: p.i, id }); emit(S, 'change');
    return { ok: true, id };
  }
  // ---------- ритуалы (11.4, модуль «Вера») ----------
  // У веры один ритуал (D.RITUALS[f]). Всё за один ход, без действия: 5 карт двора ролей веры (колода, рука, сброс) и 5 своих владений
  // уходят из игры, самому бедному сопернику — 20🪙. Награда — чудо до конца партии (p.miracles). Грех мешает (кроме Алой Чаши и Целестина)
  const ritualOn = (S, id) => !!RIT[id] && on(S, 'faith') && cardOn(S, 'ritual', id) && (!S.faithRow || S.faithRow.includes(RIT[id].faith));
  const ritualsFor = (S, f) => (ritualOn(S, f) ? [f] : []);
  const ritualsOf = (S, p) => faithsOf(S, p).flatMap(f => ritualsFor(S, f));
  const deckTopOf = (d) => (d && d.length ? d[d.length - 1] : null);
  // одолженная карта («Чужими руками») лежит в руке, но она чужая: убрать из игры, в отставку, отложить — нельзя
  const borrowIdx = (p) => (p && p.borrow && !p.borrow.played ? p.hand.indexOf(p.borrow.id) : -1);
  const handFree = (p) => p.hand.map((_, k) => k).filter(k => k !== borrowIdx(p));
  // самый бедный соперник; при равенстве — на выбор игрока
  async function pickPoor(S, p) {
    const min = Math.min(...opps(S, p).map(o => o.gold)), poor = opps(S, p).filter(o => o.gold === min);
    if (poor.length < 2) return poor[0];
    const ti = await ask(S, p, { type: 'target', kind: 'ritualPoor', options: poor.map(o => ({ i: o.i, gold: o.gold })) });
    return poor.find(o => o.i === ti) || poor[0];
  }
  // цена ритуала у игрока: Аббатиса Гертруда — на 2 карты и 2 владения меньше, Хронист Беренгар — 10🪙 вместо 20🪙
  function ritualCost(S, p) {
    const m = mods(S, p), less = m.ritualLess || 0;
    return { cards: Math.max(1, (R.ritualCards || 5) - less), estates: Math.max(1, (R.ritualEstates || 5) - less), alms: Math.max(0, (R.ritualAlms || 20) - (m.ritualCheap || 0)) };
  }
  // карты, годные для ритуала: { z: 'deck' | 'hand' | 'discard', k: индекс, id } — роли веры; одолженную карту отдать нельзя
  function ritualCardOpts(S, p, id) {
    const roles = D.RITUAL_ROLES(RIT[id]), out = [], bi = borrowIdx(p);
    for (const z of ['deck', 'hand', 'discard', 'inPlay']) (p[z] || []).forEach((cid, k) => { const c = D.COURT[cid]; if (c && c.role && roles.includes(c.role) && !(z === 'hand' && k === bi)) out.push({ z, k, id: cid }); });
    return out;
  }
  // сколько из нужных карт у игрока есть: для «пяти разных ролей» — число разных ролей
  function ritualCardsHave(S, p, id) {
    const opts = ritualCardOpts(S, p, id);
    return RIT[id].roles === 'distinct' ? new Set(opts.map(o => D.COURT[o.id].role)).size : opts.length;
  }
  const ritualEstOpts = (p) => p.estates.filter(e => !ES(e).bad);
  function ritualBlock(S, p, id) {
    if (!on(S, 'faith')) return 'Модуль «Вера» выключен';
    if (S.winner !== null || S.players[S.cur] !== p) return 'Сейчас не ваш ход';
    const W = RIT[id];
    if (!W || !ritualOn(S, id)) return 'Этого ритуала нет в партии';
    if (!faithsOf(S, p).includes(W.faith)) return `Нужна вера «${D.FAITHS[W.faith].name}»`;
    if (faithDone(p, W.faith)) return 'Ритуал пройден — чудо уже ваше';
    if (sinsOf(p).length && !sinSafe(p) && !sinOkFaith(W.faith)) return 'У вас грех — ритуал не провести, пока грех не убран из игры';
    if (cursed(p, 'relic')) return 'Проклятая реликвия: вера не действует';
    if (!opps(S, p).length) return 'Некому отдать золото';
    const c = ritualCost(S, p), hc = ritualCardsHave(S, p, id), he = ritualEstOpts(p).length;
    if (hc < c.cards) return W.roles === 'distinct' ? `Нужны карты ${c.cards} разных ролей (сейчас ${hc})` : `Нужно ${D.cards(c.cards)} ${W.roles.map(r => D.ROLE_GEN[r]).join(' или ')} (сейчас ${hc})`;
    if (he < c.estates) return `Нужно ${c.estates} ${D.plural(c.estates, 'владение', 'владения', 'владений')} (сейчас ${he})`;
    if (p.gold < c.alms) return `Нужно ${c.alms}🪙`;
    return null;
  }
  const startRitual = (S, p, id) => doRitual(S, p, id);
  async function doRitual(S, p, id) {
    const why = ritualBlock(S, p, id);
    if (why) return { ok: false, why };
    const W = RIT[id], F = D.FAITHS[W.faith], c = ritualCost(S, p), lab = `Ритуал «${W.name}»`;
    // 1) карты: игрок выбирает; не хватило выбора — добираем самые дешёвые (для «пяти ролей» — по одной каждой роли)
    const opts = ritualCardOpts(S, p, id);
    let pick = await ask(S, p, { type: 'ritualCards', id, need: c.cards, distinct: W.roles === 'distinct', options: opts.map(o => ({ z: o.z, k: o.k, id: o.id })), label: lab });
    pick = (Array.isArray(pick) ? pick : []).map(x => opts.find(o => o.z === x.z && o.k === x.k)).filter(Boolean);
    pick = [...new Set(pick)];
    const okPick = (list) => W.roles === 'distinct' ? new Set(list.map(o => D.COURT[o.id].role)).size === list.length : true;
    if (!okPick(pick)) pick = [];
    pick = pick.slice(0, c.cards);
    const cheap = opts.slice().sort((x, y) => (D.COURT[x.id].cost || 0) - (D.COURT[y.id].cost || 0));
    for (const o of cheap) { if (pick.length >= c.cards) break; if (pick.includes(o) || (W.roles === 'distinct' && pick.some(q => D.COURT[q.id].role === D.COURT[o.id].role))) continue; pick.push(o); }
    // 2) владения
    const eo = ritualEstOpts(p);
    let eu = await ask(S, p, { type: 'ritualEstates', id, need: c.estates, options: eo.map(e => e.uid), label: lab });
    eu = [...new Set((Array.isArray(eu) ? eu : []).filter(u => eo.some(e => e.uid === u)))].slice(0, c.estates);
    for (const e of eo.slice().sort((x, y) => (x.ruined ? 0 : 1) - (y.ruined ? 0 : 1) || ES(x).cost - ES(y).cost)) { if (eu.length >= c.estates) break; if (!eu.includes(e.uid)) eu.push(e.uid); }
    // 3) кому золото
    const poor = await pickPoor(S, p);
    if (ritualBlock(S, p, id)) return { ok: false, why: ritualBlock(S, p, id) }; // пока выбирали, что-то изменилось (сеть)
    // всё сразу: карты и владения — из игры, золото — бедному
    const byZone = {}; for (const o of pick) (byZone[o.z] = byZone[o.z] || []).push(o.k);
    const gone = [];
    for (const z in byZone) for (const k of byZone[z].sort((x, y) => y - x)) gone.push(p[z].splice(k, 1)[0]);
    (p.trashed = p.trashed || []).push(...gone);
    const lost = [];
    for (const u of eu) { const e = p.estates.find(x => x.uid === u); if (!e) continue; p.estates.splice(p.estates.indexOf(e), 1); S.destroyed.push(e.id); p.stats.lost++; lost.push(ES(e).name); }
    p.gold -= c.alms; poor.gold += c.alms;
    (p.miracles = p.miracles || []).push(id);
    p.stats.rituals = (p.stats.rituals || 0) + 1;
    log(S, `✨ ${nm(p)}: ритуал «${W.name}» (${F.name}) — из игры уходят ${gone.map(x => `«${D.COURT[x].name}»`).join(', ')} и ${lost.map(x => `«${x}»`).join(', ')}; ${nmD(poor)} — ${c.alms}🪙`, p.i, 'faith');
    log(S, `🌟 ${nm(p)}: чудо «${W.miracle.name}» — ${W.miracle.text.replace(/\.$/, '').replace(/^./, x => x.toLowerCase())}`, p.i, 'faith');
    emit(S, 'ritual', { p: p.i, id, cards: gone, estates: lost, poor: poor.i, alms: c.alms });
    emit(S, 'miracle', { p: p.i, id });
    sinCheck(S);
    checkGoal(S, p); // «Небесный стяг» сразу приближает победу
    emit(S, 'change');
    return { ok: true };
  }
  // для экрана: что нужно ритуалу и что есть сейчас
  function ritualProgress(S, p, id) {
    if (!p || !RIT[id]) return null;
    const c = ritualCost(S, p);
    return { cost: c, cards: ritualCardsHave(S, p, id), estates: ritualEstOpts(p).length, gold: p.gold, done: faithDone(p, RIT[id].faith), why: ritualBlock(S, p, id) };
  }
  // 11.4: чудеса «Земля обетованная» и «Вечный горн» — в начале хода ваши Земли (Ремёсла) приносят доход, как будто выпало их число
  function landDawn(S, p, m, t = 'land') {
    const key = t === 'land' ? 'landDawn' : 'craftDawn';
    if (t === 'land' && cursed(p, 'blight')) { log(S, `${nm(p)}: ${miracleName(key)} — Неурожай, Земли молчат`, p.i, 'quiet'); return; }
    const taxE = t === 'craft' ? p.estates.find(e => ES(e).bad === 'tax') : null;
    const taxTo = taxE && taxE.by != null && S.players[taxE.by] && taxE.by !== p.i ? S.players[taxE.by] : null;
    let g = 0;
    for (const e of p.estates) {
      const d = ES(e);
      if (d.t !== t) continue;
      const dbl = t === 'land' ? m.landDouble : m.craftDouble;
      for (let x = 0; x < (dbl ? 2 : 1) + (d.faithTwice && stageOf(S, p) ? 1 : 0); x++) { // чудо «ещё раз» и Солнечная нива с верой
        if (e.ruined) { repair(S, p, e, []); continue; }
        const v = estateIncome(S, p, d, m, e) + (e.up || 0);
        if (v > 0) g += v;
      }
    }
    if (!g) return;
    if (taxTo) { taxTo.gold += g; taxTo.stats.stolen += g; log(S, `${nm(p)}: ${miracleName(key)} — доход Ремёсел ${g}🪙 забрал ${nm(taxTo)} (${ES(taxE).name})`, p.i, 'quiet'); return; }
    p.gold += g; p.stats.rollInc += g; log(S, `🔔 ${nm(p)}: ${miracleName(key)} — ${t === 'land' ? 'Земли' : 'Ремёсла'} принесли +${g}🪙`, p.i, 'gold');
  }
  // 11.4: чудо «Чёрная порча» (ритуал «Шабаш») — в начале хода одно владение соперника на выбор — в руинах
  async function hexRuin(S, p) {
    const os = opps(S, p).filter(o => capturable(S, o, p).length);
    if (!os.length) { log(S, `${nm(p)}: ${miracleName('hexRuin')} — у соперников нечего обратить в руины`, p.i, 'quiet'); return; }
    let ti = os[0].i;
    if (os.length > 1) ti = await ask(S, p, { type: 'target', kind: 'hex', options: os.map(o => ({ i: o.i, gold: o.gold, loot: capturable(S, o, p).length })) });
    const t = os.find(o => o.i === ti) || os[0], el = capturable(S, t, p);
    const uid = await ask(S, p, { type: 'capture', from: t.i, options: el.map(e => e.uid), ruin: true, hex: true });
    const e = el.find(x => x.uid === uid) || el[0];
    e.ruined = true;
    log(S, `🦇 ${nm(p)}: ${miracleName('hexRuin')} — «${ES(e).name}» ${nmG(t)} в руинах`, p.i, 'steal');
    emit(S, 'ruin', { p: t.i, uid: e.uid, hex: true });
    emit(S, 'change');
  }
  // чудо «Чужими руками» (ритуал «Ночной совет»): карта из сброса соперника — в руку на этот ход
  async function borrowCard(S, p) {
    const options = [];
    for (const o of opps(S, p)) for (const id of new Set(o.discard)) { const c = D.COURT[id]; if (c && !c.scheme && !c.sin && !c.rule) options.push({ i: o.i, id }); }
    if (!options.length) return;
    const k = await ask(S, p, { type: 'borrow', options });
    const pick = Number.isInteger(k) ? options[k] : null;
    if (!pick) return;
    const o = S.players[pick.i], j = o.discard.indexOf(pick.id);
    if (j < 0) return;
    o.discard.splice(j, 1); p.hand.push(pick.id); p.borrow = { id: pick.id, from: o.i, played: false };
    log(S, `🌑 ${nm(p)}: ${miracleName('borrow')} — «${D.COURT[pick.id].name}» из сброса ${nmG(o)}, до конца хода`, p.i, 'faith');
    emit(S, 'ritual', { p: p.i, borrow: pick.id, from: o.i });
  }
  function returnBorrowed(S, p) {
    const b = p.borrow; p.borrow = null;
    if (!b || !S.players[b.from]) return;
    const o = S.players[b.from];
    for (const pile of [p.inPlay, p.hand, p.discard, p.deck]) {
      const k = pile.lastIndexOf(b.id);
      if (k >= 0) { pile.splice(k, 1); o.discard.push(b.id); log(S, `   «${D.COURT[b.id].name}» вернулась в сброс ${nmG(o)}`, o.i, 'quiet'); return; }
    }
  }
  // чудо «Нашёптанная судьба» (ритуал «Обет молчания»): решить за соперника, сколько кубиков он бросит в свой следующий ход
  async function dictateDice(S, p) {
    const os = opps(S, p);
    if (!os.length) return;
    const ch = await ask(S, p, { type: 'dictate', options: os.map(o => o.i) });
    if (!ch || !(ch.n === 1 || ch.n === 2)) return;
    const t = S.players[ch.i];
    if (!t || t === p) return;
    t.forceDice = { n: ch.n, by: p.i };
    log(S, `🌑 ${nm(p)}: ${miracleName('dictateDice')} — ${nm(t)} в свой следующий ход бросают ${ch.n === 2 ? 'два кубика' : 'один кубик'}`, p.i, 'faith');
    emit(S, 'ritual', { p: p.i, dictate: t.i, n: ch.n });
  }

  function checkGoal(S, p) {
    if (!meetsGoal(S, p)) return;
    if (R.finishRound) {
      if (!S.finishers) S.finishers = [];
      if (!S.finishers.includes(p.i)) {
        S.finishers.push(p.i);
        log(S, `🏁 У ${nmG(p)} ${D.banners(goal(S))} — цель выполнена! Круг доигрывается до конца`, p.i, 'victory');
      }
    } else {
      S.winner = p.i;
      log(S, `🏆 Победа: ${nm(p)}, ${D.banners(goal(S))}`, p.i, 'victory');
    }
  }
  // титулов в v2 нет: оставлено пустым, чтобы старые вызовы ничего не ломали
  function updateTitles() {}

  // ---------- ход целиком ----------
  function endTurn(S, p) {
    if (p.borrow) returnBorrowed(S, p);
    checkGoal(S, p); // цель могла сложиться и без найма: чудо «Небесный стяг» проснулось после покаяния
    if (p.shield > 0) p.shield--; // Щит ордена: до конца следующего хода
    if (p.distracted && --p.distracted.left < 0) p.distracted = null;
    // 11.3: условия грехов — Лень (ход без покупок и найма), Гнев и Зависть считаются «с вашего прошлого хода»
    { const did = p.turn.did || {}; p.idleLast = !did.market && !did.hire; p.wronged = false; p.envied = false; }
    p.turn.curse = {}; // запреты на один ход (Куртизанка, Клевета) кончаются вместе с ходом
    // R.taxOnce: сыгранная Подать уходит из игры — колода чистится сама, без Отставки
    const once = (id) => R.taxOnce && D.COURT[id] && D.COURT[id].start;
    const keep = !!mods(S, p).keepHand; // чудо «Звёздная память»: несыгранные карты остаются в руке, новых — сколько обычно
    p.discard.push(...(keep ? [] : p.hand), ...p.inPlay.filter(id => !once(id)));
    for (const id of p.inPlay) if (once(id)) p.trashed.push(id);
    if (!keep) p.hand = [];
    p.inPlay = [];
    for (const q of S.players) q.temp = emptySyms(); // v10.22: значки «до конца хода» гаснут у всех — Земли дают их и в чужой ход
    drawCards(S, p, handSize(S, p) + (p.turn.idleDraw || 0)); // + Пилигрим
    // 11.19: «Колесо фортуны» — в конце хода шанс 1 из N на ещё один ход (кубики ни при чём); с дублем не складывается
    if (!p.turn.extraTurn && AR(S, 'wheel') && S.winner === null && rnd(S) < 1 / AR(S, 'wheel')) { p.turn.extraTurn = true; p.turn.wheel = true; }
    const extra = p.turn.extraTurn; // 11.18: без ограничения «не два подряд»
    if (extra) {
      S.extraTaken = true; // идёт лишний ход: конец круга ждёт его
      log(S, p.turn.wheel ? `${nm(p)}: колесо фортуны — ещё один ход` : `${nm(p)} выбросили дубль — ещё один ход`, p.i, 'extra');
    } else if ((p.slothNext || 0) > 0) { // грех Лень: полный ход сразу; дубль в нём снова даёт ещё ход
      p.slothNext--; S.extraTaken = false; p.slothBonus = true; // 11.3: в ходе Лени +1 действие
      log(S, `${nm(p)}: Лень — ещё один ход`, p.i, 'extra');
    } else {
      S.extraTaken = false;
      S.cur = (S.cur + 1) % S.players.length;
      if (S.cur === S.first) {
        S.round++;
        { const a = anomOf(S); if (a && a.to && S.round === a.to + 1) log(S, `🌀 Аномалия «${a.name}» отработала ${a.to} ${D.plural(a.to, 'круг', 'круга', 'кругов')} и больше не действует`, null, 'anom'); } // 11.19
        // обновление рынка в начале круга (поток, в правилах выключен): самая старая карта ряда замешивается в колоду, открывается новая
        for (const [flow, row, deck, what] of [[(R.courtFlow || 0) + (AR(S, 'flow') || 0), S.courtRow, S.courtDeck, 'court'], [(R.estateFlow || 0) + (AR(S, 'flow') || 0), S.estateRow, S.estateDeck, 'estate']]) {
          for (let k = 0; k < (flow || 0) && row.length && deck.length; k++) {
            const id = row.shift(); refill(S); mixIn(S, deck, id); // аудит: новая карта — через refill: открытая беда уходит в очередь бед и бьёт того, чей ход (было: ложилась в ряд, и купить её было нельзя)
            log(S, `Рынок обновился: «${(what === 'court' ? D.COURT[id] : D.ESTATES[id]).name}» ${what === 'court' ? 'замешана' : 'замешано'} в колоду`, null, 'market');
          }
        }
        // ряды, из которых за круг ничего не взяли, обновит первый игрок в начале своего хода (refreshRows)
        S.refreshDue = staleRows(S);
        S.rowHired = {};
        S.catchup = null;
        if (R.catchupGap && !(R.catchupOff && on(S, R.catchupOff))) { // с модулем «Баланс» вместо этого — Зависть и Поддержка
          const cs = S.players.map(regCount), mx = Math.max(...cs);
          if (mx >= cuFrom(S)) {
            S.catchup = Object.fromEntries(S.players.filter(q => mx - cs[q.i] >= R.catchupGap).map(q => [q.i, mx - cs[q.i]]));
            S.catchupInfo = { round: S.round, mx, cs, lead: S.players.filter(q => cs[q.i] === mx).map(q => q.i) }; // для объяснения: у кого сколько знамён
          }
        }
      }
    }
    S.turnNo++;
    emit(S, 'endturn', { p: p.i });
    emit(S, 'change');
  }

  // с какого числа знамён у лидера включается догоняющий наём: число или 'half' — половина цели (в «Знакомстве» — с 3)
  const cuFrom = (S) => (R.catchupFrom === 'half' ? Math.ceil(goal(S) / 2) : (R.catchupFrom || 0));
  // ---------- новый круг: обновление рядов ----------
  // ряд, из которого за круг ничего не взяли (ни купили, ни наняли), сдвигается: крайняя карта замешивается в свою колоду (с 10.24; было — под низ)
  const ROWS = () => [['estate', 'владений'], ['court', 'двора'], ['hold', 'твердынь'], ['v', 'вассалов'], ['l', 'лордов'], ['g', 'великих лордов'], ['w', 'странников']];
  const rowPair = (S, k) => (k === 'estate' ? [S.estateRow, S.estateDeck] : k === 'court' ? [S.courtRow, S.courtDeck] : k === 'hold' ? [S.holdRow, S.holdDeck] : [rowOf(S, k), deckOf(S, k)]);
  function staleRows(S) {
    return ROWS().map(([k]) => k).filter(k => {
      if ((S.rowHired || {})[k]) return false;
      if (!R.rowRefresh && !['v', 'l', 'g', 'w'].includes(k)) return false;
      const [row, deck] = rowPair(S, k);
      return !!(row && row.length && deck && deck.length);
    });
  }
  // по одному ряду: игрок за столом видит, какая карта уходит, и может сам «смахнуть» её (HOOKS.collect kind 'refresh')
  async function refreshRows(S) {
    const rows = S.refreshDue || [];
    S.refreshDue = null;
    if (!rows.length) return;
    S.refreshing = rows.slice();
    for (let j = 0; j < rows.length; j++) {
      const k = rows[j];
      const [row, deck] = rowPair(S, k);
      if (!row || !row.length || !deck || !deck.length) { S.refreshing.shift(); continue; }
      if (HOOKS.collect && !S.sim) await HOOKS.collect(S, { kind: 'refresh', p: S.cur, rows: rows.slice(j), row: k, id: row[0] });
      if (row[0] == null) { S.refreshing.shift(); continue; }
      const id = row.shift();
      const name = ['v', 'l', 'g', 'w'].includes(k) ? D.BAN[id].name : k === 'court' ? D.COURT[id].name : D.ESTATES[id].name;
      refill(S); mixIn(S, deck, id); // сначала ряд добирается, потом ушедшая карта замешивается — сразу не вернётся
      const nw = row[row.length - 1];
      const nwName = nw == null ? null : ['v', 'l', 'g', 'w'].includes(k) ? D.BAN[nw].name : k === 'court' ? D.COURT[nw].name : D.ESTATES[nw].name;
      log(S, `↻ Новый круг: из ряда ${ROWS().find(x => x[0] === k)[1]} за круг ничего не взяли — «${name}» замешана в колоду${nwName ? `, открылась «${nwName}»` : ''}`, null, 'market');
      S.refreshing.shift();
      emit(S, 'refresh', { rows: [k], row: k, out: id, in: nw });
      emit(S, 'change');
      await resolveBedas(S);
    }
    S.refreshing = null;
  }

  async function runTurn(S) {
    if (S.winner !== null) return;
    if (S.refreshDue) await refreshRows(S);
    if (S.bedaQ && S.bedaQ.length) await resolveBedas(S); // аудит: беды, открытые «Бурным рынком» в конце круга, — до хода первого игрока, как при обновлении рядов
    const p = S.players[S.cur];
    emit(S, 'turn', { p: p.i });
    await startOfTurn(S, p);
    if (S.winner !== null) return;
    if (p.isBot || !HOOKS.humanTurn) await Bot.takeTurn(S, p);
    else await HOOKS.humanTurn(S, p);
    if (S.winner !== null) return;
    return afterTurn(S, p);
  }
  async function afterTurn(S, p) {
    if (!p.turn.rolled) await roll(S, p, 1); // ход без броска невозможен
    if (S.winner !== null) return;
    if (HOOKS.collect && !S.sim) { const n = handSize(S, p); await HOOKS.collect(S, { kind: 'draw', p: p.i, n, shuffle: p.deck.length < n && (p.discard.length + p.hand.length + p.inPlay.length) > 0 }); }
    { const m = mods(S, p), d = p.turn.did || {}; // 11.2, Пилигрим: закончили ход, ничего не купив и не наняв
      if ((m.idleGold || m.idleDraw) && !d.market && !d.hire) { p.gold += m.idleGold || 0; p.turn.idleDraw = m.idleDraw || 0; log(S, `${nm(p)}: ${modSources(S, p, 'idleGold').join(', ') || 'Пилигрим'} — ход без покупок и найма: +${m.idleGold || 0}🪙${m.idleDraw ? ` и ${D.cards(m.idleDraw)} в новую руку` : ''}`, p.i, 'gold'); } }
    await fire(S, 'turnEnd', { p });
    endTurn(S, p);
    // конец круга: побеждает тот, у кого цель всё ещё выполнена (вассала могли переманить); равенство — больше золота
    if (R.finishRound && S.finishers && S.finishers.length && S.cur === S.first && !S.extraTaken) {
      const ok = S.players.filter(q => meetsGoal(S, q));
      if (ok.length) {
        const best = ok.sort((x, y) => y.gold - x.gold || y.estates.length - x.estates.length)[0];
        S.winner = best.i;
        log(S, `🏆 Победа: ${nm(best)}, ${D.banners(goal(S))}${ok.length > 1 ? ' (при равенстве — больше золота)' : ''}`, best.i, 'victory');
        emit(S, 'change');
        return;
      }
      S.finishers = [];
      log(S, `К концу круга цель ни у кого не выполнена — партия продолжается`, null, 'info');
    }
    if (S.round > R.maxRounds && S.winner === null) {
      const best = [...S.players].sort((x, y) => regCount(y) - regCount(x) || y.gold - x.gold)[0];
      S.winner = best.i; S.timeout = true;
      log(S, `Время вышло. Победа по числу знамён: ${nm(best)}`, best.i, 'victory');
      emit(S, 'change');
    }
  }

  // ---------- вероятности ----------
  // во сколько бот оценивает лишний значок: ≈1🪙 скидки на каждое будущее знамя его направления
  const symWorth = () => 1;
  const TWO = [0, 0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1];
  function pRoll(n, r) { if (n === 1) return r >= 1 && r <= 6 ? 1 / 6 : 0; return r >= 2 && r <= 12 ? TWO[r] / 36 : 0; }

  // ===================== БОТ =====================
  // «Характеры» ботов: веса типов владений, значков, ролей двора и темп набора знамён
  // 11.9 (очередь 10): характеры под 11.x — у каждого из 10 Домов свой (раньше в привязке были Луна и Орёл, не было Быка и Ворона,
  // веса твердынь и стен). Новые поля: dir — прибавка к знамёнам направления своего Дома (в 🪙), faith — охота принимать веру,
  // rite — охота проводить ритуал (множитель к выгоде чуда). Ключи прежних характеров оставлены — по ним живут сохранения.
  const PERSONAS = {
    base: { name: 'Обычный' },
    econ: { name: 'Купец', type: { land: 1.25, craft: 1.25, raid: 0.75 }, role: { merchant: 1.3, knight: 0.7, spy: 0.7, priest: 0.8 } },
    land: { name: 'Землевладелец', type: { land: 1.5, craft: 0.9, raid: 0.7 }, role: { priest: 1.4, merchant: 1.2, knight: 0.7, spy: 0.7 }, dir: 2, faith: 1.2 },
    craft: { name: 'Мастер', type: { craft: 1.3, land: 0.9, raid: 0.7 }, role: { merchant: 1.2, knight: 1.1, spy: 0.7, priest: 0.8 }, dir: 2 },
    war: { name: 'Воин', type: { raid: 1.3, wall: 1.2 }, role: { knight: 1.8, merchant: 0.8, scholar: 0.6, spy: 0.6, priest: 0.6 }, aggro: 1.5, dir: 2 },
    sea: { name: 'Мореход', type: { raid: 1.6, land: 0.9, craft: 0.9 }, role: { knight: 1.4, merchant: 1.1, scholar: 0.7, spy: 0.8, priest: 0.6 }, aggro: 1.2, dir: 2 },
    spy: { name: 'Заговорщик', type: { raid: 1.2 }, role: { spy: 1.8, merchant: 0.8, scholar: 0.7, knight: 0.6, priest: 0.7 }, aggro: 1.3, plots: 1.3, dir: 2 },
    sci: { name: 'Учёный', role: { scholar: 1.8, merchant: 0.9, knight: 0.6, spy: 0.7, priest: 0.9 }, plots: 1.6, dir: 2 },
    faith: { name: 'Священник', role: { priest: 1.8, scholar: 1.0, merchant: 0.9, knight: 0.6, spy: 0.6 }, dir: 2, faith: 1.5, rite: 1.3 },
    court: { name: 'Придворный', role: { merchant: 1.2, scholar: 1.2, knight: 1.2, spy: 1.2, priest: 1.2 }, dir: 2 },
    omen: { name: 'Вещун', role: { spy: 1.2 }, plots: 1.2, dir: 1 }, // Ворон: беды и чуть шпионажа
    rush: { name: 'Охотник за знамёнами', recruit: 'fast' },
    deck: { name: 'Колодостроитель', role: { merchant: 2, scholar: 2, knight: 2, spy: 2, priest: 2 } },
  };
  // родной «характер» бота для каждого Дома (11.9: все 10 Домов 11.x)
  const NATURAL = { deer: 'econ', owl: 'sci', wolf: 'war', serpent: 'sea', bear: 'land', lion: 'court', rose: 'spy', sun: 'faith', bull: 'craft', raven: 'omen' };
  // уровни силы: k — сколько прикидок на вариант, d — на сколько кругов вперёд, top — сколько вариантов каждого вида
  const SCORE_W = { reg: 20, gold: 0.3, inc: 4 };
  const SKILL = { novice: null, normal: null, strong: { k: 3, d: 4, top: 3, ms: 500 }, expert: { k: 8, d: 6, top: 5, ms: 1500 } };
  const SKILL_NAMES = { novice: 'Новичок', normal: 'Обычный', strong: 'Сильный', expert: 'Эксперт' };
  const Bot = {
    PERSONAS,
    P(p) { return PERSONAS[p.persona] || PERSONAS.base; },
    // сколько кубиков игрок обычно бросает: что выгоднее по ожидаемому доходу (запоминаем на ход)
    mode(S, q) {
      const c = q._mode;
      if (c && c.t === S.turnNo) return c.m;
      q._mode = { t: S.turnNo, m: 1 }; // на время расчёта: повторный вход (Похоть → avgPower → pNum → mode) берёт 1 кубик — без бесконечной рекурсии (ошибка с 10.18)
      const m = this.rollEV(S, q, 2) > this.rollEV(S, q, 1) + 0.05 ? 2 : 1;
      q._mode = { t: S.turnNo, m };
      return m;
    },
    pNum(S, q, r) { return this.mode(S, q) === 2 ? 0.85 * pRoll(2, r) + 0.15 * pRoll(1, r) : 0.85 * pRoll(1, r) + 0.15 * pRoll(2, r); },
    // что стоит потерять найм на ход (проклятие «Заговор»): много, если знамя по карману
    hireStake(S, p) {
      const c = p._stake;
      if (c && c.t === S.turnNo) return c.v;
      let mn = Infinity;
      for (const t of TIERS) { if (tierList(p, t).length >= needOf(S, t)) continue; for (const id of rowOf(S, t) || []) mn = Math.min(mn, banCost(S, p, id).total); }
      const v = mn <= p.gold + 3 ? 4 * this.px() : 1; // 11.16: потерянный найм — в долях цены знамени
      p._stake = { t: S.turnNo, v };
      return v;
    },
    rollValue(S, p, r) {
      let v = 0; const m = mods(S, p);
      // проклятия у нас: Неурожай — Земли молчат, Мытарь — доход Ремёсел уходит подбросившему, Разбойничий стан — Набеги и Твердыни не срабатывают
      const blight = cursed(p, 'blight'), taxed = cursed(p, 'tax'), bandit = cursed(p, 'bandits');
      for (const e of p.estates) {
        const d = ES(e);
        if (d.bad || !hitsRoll(d, r, false)) continue;
        if (bandit && (d.t === 'raid' || d.t === 'hold')) continue; // Разбойничий стан: не срабатывают
        if (e.ruined) { if (d.t !== 'raid' || m.redOwn) v += 0.5; continue; }
        const tw = d.faithTwice && stageOf(S, p) ? 1 : 0; // Солнечная нива с верой — ещё раз
        if (d.t === 'land' && !blight) v += (estateIncome(S, p, d, m, e) + (e.up || 0) + (m.landOwn || 0) + this.perkValue(S, p, d, true)) * ((m.landDouble ? 2 : 1) + tw);
        if (d.t === 'craft' && !taxed) v += (estateIncome(S, p, d, m, e) + this.perkValue(S, p, d, true)) * ((m.craftDouble ? 2 : 1) + tw);
        if (d.t === 'hold' && !bandit) { let h = 0; for (const o of rivals(S, p, o => o.gold > 0)) h += Math.min(d.inc + (m.holdBonus || 0), o.gold); v += Math.min(h, d.cap || Infinity); }
        if (d.t === 'raid' && m.redOwn && !bandit) v += (d.inc + (m.redBonus || 0)) * (m.raidDouble ? 2 : 1);
      }
      let g = p.gold;
      for (const o of opps(S, p)) {
        if (R.raidNeighbor && prevOf(S, o) !== p) continue;
        if (cursed(o, 'bandits')) continue; // его Набеги молчат
        const mo = mods(S, o);
        const tm = (mo.raidDouble ? 2 : 1) + (sinned(p, 'wrath') ? sinMul(S) : 0); // «Двойная добыча» соперника и наш Гнев (с Морвеной — вдвое)
        for (const e of o.estates) { const d = ES(e); if (d.t === 'raid' && !e.ruined && d.n.includes(r)) for (let k = 0; k < tm; k++) { const x = Math.min(d.inc + (mo.redBonus || 0), g); v -= x; g -= x; } }
      }
      if (r <= (R.lustLow || 2) && sinned(p, 'lust')) v -= (this.avgPower(S, p) + 1) * sinMul(S); // Похоть: карта уйдёт сопернику (с Морвеной — две)
      for (const pl of p.plots) if (pl.on && pl.on.sum && pl.on.sum.includes(r)) v += 4;
      return v;
    },
    // вред от проклятия key у игрока o за один круг (в золоте); у Мытаря это и доход того, кто подбросил
    curseRound(S, o, key) {
      const m = mods(S, o), inc = (x) => estateIncome(S, o, ES(x), m, x);
      const own = (x) => ES(x).n.reduce((t, r) => t + this.pNum(S, o, r), 0);
      const any = (x) => S.players.reduce((u, q) => u + ES(x).n.reduce((t, r) => t + this.pNum(S, q, r), 0), 0);
      const live = (t) => o.estates.filter(x => !x.ruined && ES(x).t === t);
      switch (key) {
        case 'blight': return live('land').reduce((a, x) => a + inc(x) * any(x), 0);
        case 'tax': return live('craft').reduce((a, x) => a + inc(x) * (m.craftAny ? any(x) : own(x)), 0);
        case 'bandits': {
          const rich = rivals(S, o, q => q.gold > 0).length;
          return live('raid').reduce((a, x) => a + ES(x).inc * (any(x) - own(x)), 0) + live('hold').reduce((a, x) => a + ES(x).inc * own(x) * Math.max(1, rich), 0);
        }
        case 'walls': return fightOn(S) ? 0.6 : 0;
        case 'quarantine': return 0.7; // покупка владений закрыта: Земли, Ремёсла, Твердыни и проклятия в ответ
        case 'evileye': return Math.max(0, this.rollEV(S, o, 2) - this.rollEV(S, o, 1)) + 0.2;
        case 'relic': return faithsOf(S, o).length ? 1 + 0.5 * faithStage(S, o) : 0;
        case 'schemer': return this.hireStake(S, o);
      }
      return 0;
    },
    // грех (v10.15): штраф «До конца игры» за один круг, в золоте
    sinPen(S, p, key) {
      switch (key) {
        case 'pride': return Math.floor(regCount(p) / (R.prideStep || 1)) + 0.6; // 11.3: 1🪙 за каждые 2 знамени
        case 'greed': return Math.max(1, Math.floor(p.gold / 5));
        case 'wrath': { let v = 0.3; for (const o of opps(S, p)) { const mo = mods(S, o); for (const e of o.estates) { const d = ES(e); if (d.t === 'raid' && !e.ruined) v += (d.inc + (mo.redBonus || 0)) * d.n.reduce((t, r) => t + this.pNum(S, p, r), 0); } } return v; } // чужие Набеги — ещё раз
        case 'envy': return 0.6 * (R.envyFee || 1) * opps(S, p).length + (S.catchup && S.catchup[p.i] ? 2 : 0.3);
        case 'gluttony': return this.avgPower(S, p) * 0.8 * (R.gluttonyHand || 1);
        case 'sloth': return Math.max(0, this.rollEV(S, p, 2) - this.rollEV(S, p, 1)) + 0.2;
        case 'lust': { const c = this.avgPower(S, p) + 1; return 0.2 + Math.min(c / 3, Math.max(0, this.rollEV(S, p, 1) - this.rollEV(S, p, 2)) + c / 36); } // один кубик — 1–2 в трети бросков; два — только 1+1
      }
      return 0;
    },
    // ценность греха: «Сейчас» минус штраф за остаток партии (с верой — не дороже покаяния); чем ближе к семи, тем ближе призыв
    sinValue(S, p, id) {
      const key = D.COURT[id].sin, T = this.horizon(S);
      let now = 0;
      if (key === 'pride') { const opts = TIERS.flatMap(t => rowOf(S, t) || []).filter(x => !hireBlock(S, p, x)); now = opts.length ? Math.max(...opts.map(x => banCost(S, p, x).total + this.banWorth(S, p, x))) + 3 : 0; }
      else if (key === 'greed') now = p.gold;
      else if (key === 'wrath') { for (const o of opps(S, p)) for (const e of wrathLoot(S, o, p)) now = Math.max(now, this.estateValue(S, p, e.id) + ES(e).cost * 0.5); } // 11.3: целым
      else if (key === 'envy') { const eo = opps(S, p).filter(o => !sinGuarded(S, o, 'envy')), top = eo.length ? Math.max(...eo.map(regCount)) : 0; for (const o of eo) if (regCount(o) === top) for (const t of TIERS) if ((!R.envyTiers || R.envyTiers.includes(t)) && tierList(p, t).length < needOf(S, t)) for (const v of tierList(o, t)) now = Math.max(now, D.BAN[v].cost * (1 + this.zs(S) / 2) + this.banWorth(S, p, v)); }
      else if (key === 'gluttony') now = p.deck.length * this.avgPower(S, p) * 0.8; // 11.3: вся колода в руку
      else if (key === 'sloth') now = this.incomeEst(S, p) + 11; // 11.3: в ходе Лени +1 действие
      else if (key === 'lust') { const avg = this.avgPower(S, p); for (const o of opps(S, p)) { if (sinGuarded(S, o, 'lust')) continue; const vs = o.discard.filter(id => D.COURT[id] && !D.COURT[id].scheme && !D.COURT[id].sin && !D.COURT[id].rule).map(id => this.power(S, p, id, avg)).sort((x, y) => y - x).slice(0, R.lustTake || 4); const good = vs.filter(x => x > avg); now = Math.max(now, good.reduce((t, x) => t + x, 0) * 1.2 + good.length * 0.5); } }
      let pen = this.sinPen(S, p, key) * (key === 'sloth' ? 1 : sinMul(S)) * T; // Морвена — наказания вдвое
      pen *= 0.85; // грех — ещё и карта колоды: сыграли — маленький эффект (11.3)
      if (!sinsOf(p).length) { const mm = mods(S, p); pen += ((mm.pureDraw || 0) * this.avgPower(S, p) + (mm.pureGold || 0)) * T * 0.9; } // очередь 12: первый грех лишает праведника карты и золота
      if (!sinSafe(p)) { // 11.4: грех закрывает ритуал своей веры и глушит чудеса, пока не убран из игры (Алая Чаша, Целестин — нет)
        for (const f of faithsOf(S, p)) if (ritualOn(S, f) && !faithDone(p, f) && !sinOkFaith(f)) pen += 2 + (this.ritualSoon(S, p) ? 6 : 0);
        pen += 6 * miraclesOn(p).filter(id => !sinOkFaith(RIT[id].faith)).length;
      }
      const have = sinCount(p); if (!p.summoned && have >= 4) now += (have - 3) * 8; // ближе к семи грехам — ближе призыв
      return now - pen - 3; // запас: парные партии — без запаса грешный бот выигрывал 46 из 100, с запасом 3 — 49 из 100
    },
    // вред от проклятия у нас за остаток партии — стоит ли тратить действие и 2🪙, чтобы его снять
    badHarm(S, p, e) { return this.curseRound(S, p, ES(e).bad) * this.horizon(S); },
    purgePick(S, p) {
      let best = null, bv = 5.5;
      for (const e of p.estates) { if (!ES(e).bad || purgeBlock(S, p, e)) continue; const v = this.badHarm(S, p, e); if (v > bv) { bv = v; best = e; } }
      return best;
    },
    // 11.14: сколько заберут Набеги raidSticky на сумме r, если изменить бросок (они срабатывают и до переброса)
    stickyLoss(S, p, r) {
      if (p.shield > 0) return 0;
      let g = p.gold, v = 0;
      const sh = mods(S, p).raidShield || 0;
      for (const o of opps(S, p)) {
        const mo = mods(S, o);
        if (!mo.raidSticky || cursed(o, 'bandits') || (R.raidNeighbor && prevOf(S, o) !== p)) continue;
        for (const e of o.estates) { const d = ES(e); if (d.t === 'raid' && !e.ruined && d.n && !d.dbl && d.n.includes(r)) { const x = Math.min(Math.max(0, d.inc + (mo.redBonus || 0) - sh), g); v += x; g -= x; } }
      }
      return v;
    },
    // ценность выпавших кубиков: доход с числа + дубль (ещё ход, карты, золото)
    rollScore(S, p, vals, n, d = 0) {
      let v = this.rollValue(S, p, sum(vals) + d);
      if (n === 2 && vals.length === 2 && vals[0] === vals[1]) { const m = mods(S, p); v += (m.extraTurn ? 6 : 0) + (m.doubleDraw || 0) * 1.2 + (m.doubleGold || 0); }
      return v;
    },
    // Гадатель (сдвиг ±1): после броска берут лучшее из трёх соседних сумм
    rollEV(S, p, n) {
      const sh = (mods(S, p).shift || 0) > 0 && p.gold >= (R.shiftCost || 0), c = R.shiftCost || 0, val = [];
      for (let r = 1; r <= 12; r++) val[r] = this.rollValue(S, p, r);
      let ev = 0;
      for (let r = 1; r <= 12; r++) { const pr = pRoll(n, r); if (!pr) continue; ev += pr * (sh ? Math.max(val[r], r > 1 ? val[r - 1] - c : -1e9, r < 12 ? val[r + 1] - c : -1e9) : val[r]); }
      if (n === 2) ev += this.dblValue(S, p) / 6; // v10.22: дубль выпадает в 1 броске из 6
      return ev;
    },
    // v10.22: лучший обмен для Менялы: { uid, k, gain } (gain — выгода в 🪙 с учётом доплаты) или null
    swapPick(S, p) {
      let best = null;
      for (const e of swapOwnOpts(p)) for (const x of swapRowOpts(S)) {
        const diff = swapDiff(e, x.id); if (diff > p.gold) continue;
        const gain = this.estateValue(S, p, x.id) - this.estateValue(S, p, e.id) - diff;
        if (!best || gain > best.gain) best = { uid: e.uid, k: x.k, gain };
      }
      return best;
    },
    // v10.22: Астролябия — ценность броска «только для вас» (только свои владения)
    ownRollEV(S, p, n) {
      if (n === 2 && (cursed(p, 'evileye') || sinned(p, 'sloth') || faithBan(S, p, 'oneDie'))) return -1;
      let ev = 0; const m = mods(S, p);
      for (let r = 1; r <= 12; r++) {
        const pr = pRoll(n, r); if (!pr) continue;
        let v = 0;
        for (const e of p.estates) { const d = ES(e); if (d.bad || e.ruined || !hitsRoll(d, r, false)) continue; if (d.t === 'land' || d.t === 'craft') v += estateIncome(S, p, d, m, e) + (e.up || 0) + this.perkValue(S, p, d, true); else if (d.t === 'raid' && m.redOwn) v += d.inc + (m.redBonus || 0); }
        ev += pr * v;
      }
      return ev + (n === 2 ? this.dblValue(S, p) / 6 : 0);
    },
    // v10.22: худшая карта в руке (для Подмены): { id, v }
    worstHand(S, p, avg, only) {
      let b = null;
      for (const id of only || p.hand) { if (!D.COURT[id]) continue; const v = D.COURT[id].start ? 0.5 : this.power(S, p, id, avg); if (!b || v < b.v) b = { id, v }; }
      return b || { id: (only || p.hand)[0], v: 0 };
    },
    // v10.22: что приносят ваши владения «на любом дубле» (Сад ядов), если на вашем броске выпал дубль
    dblValue(S, p) {
      const m = mods(S, p); let v = 0;
      if (cursed(p, 'blight')) return 0;
      for (const e of p.estates) { const d = ES(e); if (!d.dbl || d.bad || e.ruined) continue; v += estateIncome(S, p, d, m, e) + (e.up || 0) + (m.landOwn || 0); }
      return v;
    },
    // v10.22: добавки владения сверх золота в 🪙: карты, значки до конца хода, покупка без действия, скидка, шпионаж (own — свой бросок)
    perkValue(S, p, d, own) {
      let v = 0;
      if (d.draw && (own || !d.drawOwn)) v += d.draw * 1.4; // 11.5: drawOwn — только на своём броске
      if (d.temp) for (const k in d.temp) v += d.temp[k] * (own ? 0.35 : 0.1);
      if (own && d.fairCourt) v += d.fairCourt * 1.8;
      if (own && d.courtDisc) v += Math.min(d.courtDisc, 2) * 0.6;
      if (own && d.spy && on(S, 'spy')) v += 1.6;
      return v;
    },
    // лучший сдвиг для выпавших кубиков: [очки, сдвиг]
    bestShift(S, p, vals, n, shifts) {
      let b = this.rollScore(S, p, vals, n), d0 = 0;
      if (shifts > 0) for (const d of [-1, 1]) { const t = sum(vals) + d; if (t < 1 || t > 12) continue; const v = this.rollScore(S, p, vals, n, d) - (R.shiftCost || 0); if (v > b + 0.01) { b = v; d0 = d; } }
      return [b, d0];
    },
    diceCount(S, p) {
      if (cursed(p, 'evileye') || sinned(p, 'sloth') || faithBan(S, p, 'oneDie')) return 1;
      if (p.skill === 'novice' && rnd(S) < 0.35) return rnd(S) < 0.5 ? 1 : 2;
      return this.rollEV(S, p, 1) > this.rollEV(S, p, 2) + 0.05 ? 1 : 2;
    },
    // сколько ещё ходов продлится партия: лидер берёт знамя примерно раз в 2 круга
    // отнятое у соперника: вам плюс, ему минус; чем меньше игроков, тем это ценнее (в дуэли — вдвое)
    zs(S) { return 1 + 1 / Math.max(1, S.players.length - 1); },
    horizon(S) { const mx = Math.max(...S.players.map(regCount)); return clamp(1.8 * (goal(S) - mx) - 0.5, 2, 16); },

    // знамёна, которые можно нанять сейчас (без учёта золота)
    banOptions(S, p) {
      const out = [];
      for (const t of TIERS) {
        if (tierList(p, t).length >= needOf(S, t)) continue;
        const ids = (rowOf(S, t) || []).slice();
        if (t === 'l' && p.heir) ids.push(p.heir);
        if (mods(S, p).deckTop) { const tp = deckTopOf(deckOf(S, t)); if (tp && !ids.includes(tp)) ids.push(tp); } // «Ясновидение»
        for (const id of ids) if (!hireBlock(S, p, id)) out.push({ id, tier: t, def: D.BAN[id], cost: banCost(S, p, id) });
      }
      return out;
    },
    regOptions(S, p) { return this.banOptions(S, p); },
    // ценность знамени сверх продвижения к цели: свойства до конца партии, награда, минус содержание и надбавки
    banWorth(S, p, id) {
      const b = D.BAN[id], T = this.horizon(S);
      const pr = Object.assign({}, b.prod); if (b.tier !== 'w') pr[b.dir] = (pr[b.dir] || 0) + 1; // странник значка не даёт
      let v = this.modValue(S, p, b.mods || {}, pr);
      if (b.on && b.fx) v += T * this.trigRate(S, p, b.on) * this.trigFxValue(S, p, b.fx); // 11.2: знамёна со срабатыванием
      if (b.take) for (const [k, a] of b.take) v += k === 'gold' ? a : k === 'draw' ? a * 1.2 : k === 'unseat' ? 2.5 : 1;
      { const up = upkeepCost(p, id); if (up) v -= up * T * 0.95; } // своё содержание: с чудом или Аделардом лорд стоит 1🪙
      if (b.tax) for (const t of TIERS) if (b.tax[t]) { const left = needOf(S, t) - tierList(p, t).length - (t === b.tier ? 1 : 0); if (left > 0) v -= b.tax[t] * left; }
      if (b.tier === 'l' && on(S, 'seats')) v += T * 0.35; // лорд — ещё одно место при дворе
      return v;
    },
    banScore(S, p, o) { const P = this.P(p), b = D.BAN[o.id]; return this.banWorth(S, p, o.id) - o.cost.total + (P.dir && b && b.dir === (D.HOUSES[p.house] || {}).dir ? P.dir : 0); }, // 11.9: характер тянет к направлению своего Дома
    // 11.2: сколько раз за ваш ход в среднем срабатывает условие знамени (за круг — бросков столько, сколько игроков)
    trigRate(S, p, onT) {
      const N = S.players.length, ch = (onT.dice || onT.sum) ? R11.rollChance(onT) : 1;
      switch (onT.ev) {
        case 'roll': return ch * (this.mode(S, p) === 2 || !(onT.dice || onT.sum) ? 1 : 0.15);
        case 'anyRoll': return ch * (0.85 * N);
        case 'oppRoll': return ch * 0.85 * (N - 1);
        case 'buy': return onT.etype ? 0.2 : onT.what === 'estate' ? 0.45 : 0.7;
        case 'oppBuy': return (onT.etype ? 0.2 : onT.what === 'estate' ? 0.45 : 0.7) * (N - 1);
        case 'hire': return 0.3;
        case 'oppHire': return 0.3 * (N - 1);
        case 'rite': return on(S, 'faith') ? (faithsOf(S, p).length ? 0.6 : 0.25) : 0;
        case 'turnStart': case 'turnEnd': return 1;
      }
      return 0.2;
    },
    trigFxValue(S, p, fx) {
      let v = 0;
      for (const [k, a] of fx || []) {
        if (k === 'gold') v += a;
        else if (k === 'draw') v += 1.2 * a;
        else if (k === 'buys') v += 2.5 * a;
        else if (k === 'siege') v += on(S, 'sieges') ? 2.5 + 0.2 * a : 0;
        else if (k === 'ambush') v += Math.min(a, 0.6 * Math.max(...opps(S, p).map(o => o.gold), 0)) * (0.5 + this.zs(S) / 2);
        else v += 1;
      }
      return v;
    },
    // 11.2: странники — лучший из ряда по «ценность − цена»; null — никого не стоит
    wandPick(S, p, gold = p.gold) {
      if (!wandOn(S) || wandOf(p).length >= (R.wandMax || 2) || p.skill === 'novice' && rnd(S) < 0.5) return null;
      let best = null, bv = 1.5;
      for (const id of S.wRow || []) { if (hireBlock(S, p, id)) continue; const c = banCost(S, p, id); if (c.total > gold - this.upkeepReserve(S, p, D.BAN[id].upkeep || 0)) continue; const v = this.banWorth(S, p, id) - c.total; if (v > bv) { bv = v; best = { id, tier: 'w', def: D.BAN[id], cost: c, score: v }; } }
      return best;
    },
    // 11.2: запас на содержание — в начале следующего хода, до дохода; extra — содержание того, кого нанимаем
    // 11.16 (аудит ботов): + то, что соперники почти наверняка заберут до содержания (takeRisk: ожидание + 2 разброса);
    // прежний запас (содержание + 1🪙) при ценах ×3 не спасал: за 1–2🪙 недостачи уходил вассал за 24–48🪙
    upkeepReserve(S, p, extra = 0) {
      if (p.skill === 'novice') return 0;
      const r = this.takeRisk(S, p);
      return Math.max(0, upkeepOf(p) + extra + (S.players.length > 2 ? 2 : 1) + Math.ceil(r.sure + r.mean + 2 * r.sd));
    },
    // 11.2: знамя цели заменить дороже, чем странника; в счёт — и цена замены
    keepValue(S, p, id) { return this.banWorth(S, p, id) + D.BAN[id].cost * (D.BAN[id].tier === 'w' ? 0.4 : 0.9); },
    // 11.16: во что обойдётся нехватка на содержание, если к началу своего хода останется g🪙: уйдут знамёна (кого — как в решении 'upkeep');
    // знамя цели придётся нанять заново — его цена (и свойства), странника — как в keepValue
    shortPen(S, p, g) {
      const list = upkeepList(p); if (!list.length) return 0;
      const ex = p.upkeepExtra || 0;
      if (g >= upkeepOf(p) + ex) return 0;
      let left = g - ex, pen = 0;
      for (const id of list.slice().sort((x, y) => this.keepValue(S, p, y) - this.keepValue(S, p, x))) {
        const u = upkeepCost(p, id); if (u <= left) { left -= u; continue; }
        pen += D.BAN[id].tier === 'w' ? Math.max(0, this.keepValue(S, p, id)) : D.BAN[id].cost + Math.max(0, this.banWorth(S, p, id));
      }
      return pen;
    },
    // 11.16: пошлины соперников (Розалинда, Гильом, Оттон — за наём; Белладонна, Изольда, Привратник — за покупку) платит сам игрок
    toll(S, p, k) { return opps(S, p).reduce((t, o) => t + (mods(S, o)[k] || 0), 0); },
    hireNet(S, p, o) { return o.cost.total + this.toll(S, p, 'oppRegGold') - (mods(S, p).regGold || 0); },
    // 11.17 (аудит): грех не покупают, а берут — пошлину за покупку (Белладонна, Мытня) за него не платят
    paysToll(b) { return !!b && (b.estate || !(D.COURT[b.id] && D.COURT[b.id].sin)); },
    // 11.16 (аудит ботов): сколько золота соперники заберут у p в свои ходы — до его следующего содержания:
    // «Набеги прямо сейчас» (способность Дома Змея, «Пиратский рейд»), осады и орудия, шпионаж (кража, Смута, поджог),
    // поборы, «Абордаж», десятина, дань, налог на грехи, Твердыни. sure — каждый ход наверняка; mean и sd — ожидание
    // и разброс остального (карта придёт в руку — по составу колоды соперника, руку не подсматриваем; нападение удастся)
    takeRisk(S, p) {
      const c = p._risk;
      if (c && c.t === S.turnNo && c.r === regCount(p) && c.e === p.estates.length) return c.v;
      const mp = mods(S, p), v = { sure: 0, mean: 0, sd: 0 };
      let vr = 0;
      for (const o of opps(S, p)) {
        const mo = mods(S, o), canHit = targetsOf(S, o).includes(p), A = houseActOf(o);
        const actOn = A && (!A.needs || on(S, A.needs));
        const tempOf = (s) => (actOn ? A.fx.filter(op => op[0] === 'temp' && op[1] === s).reduce((t, op) => t + op[2], 0) : 0); // «Разведка» Волков — до карт
        const raids = o.estates.filter(e => ES(e).t === 'raid' && !ES(e).bad && !e.ruined);
        const siegeG = (R.siegeGold || 0) + (mo.siegeLoot || 0);
        // что заберёт эффект, если сработает, и шанс, что нападение удастся
        const fxTake = (fx) => {
          let t = 0, pr = 0;
          for (const [k, a, b, cc] of fx || []) {
            if (k === 'raidNow') {
              if (!raids.length || p.shield > 0 || cursed(o, 'bandits')) continue;
              const xs = raids.map(e => (a != null ? a : Math.max(0, ES(e).inc + (mo.redBonus || 0) + provB(mo, ES(e)) - (mp.raidShield || 0))));
              t += (b ? Math.max(...xs) : xs.reduce((s, x) => s + x, 0)) * (mo.raidDouble ? 2 : 1); pr = 1;
            } else if (k === 'levy' || k === 'board') { t += a; pr = 1; }
            else if ((k === 'siege' || (k === 'raze' && R.siegeRuin)) && on(S, 'sieges') && canHit && !faithBan(S, o, 'attack')) { t += siegeG; pr = Math.max(pr, siegeOdds(S, o, p, a + (mo.warCry || 0) + tempOf('war')).p); }
            else if (k === 'spy' && spyOn(S) && canHit && !faithBan(S, o, 'spy')) {
              const g = b === 'steal' ? cc + (mo.stealBonus || 0) : b === 'tax' ? regCount(p) * cc : (b === 'arson' || b === 'feast') ? cc : b === 'riot' && p.greats.length ? cc : 0;
              t += g + (mo.spyWinGold || 0); pr = Math.max(pr, spyInfo(S, o, p, a + tempOf('int')).p);
            }
          }
          return { t, pr };
        };
        // t — сколько заберёт, q — шанс (карта в руке × удача)
        const add = (t, q) => { if (!(t > 0) || !(q > 0)) return; if (q >= 1) { v.sure += t; return; } v.mean += t * q; vr += t * t * q * (1 - q); };
        if (actOn) { const x = fxTake(A.fx); add(x.t, x.pr); }
        const all = this.allCards(o), n = Math.max(1, all.length), hs = handSize(S, o) + 1, cnt = {}; // рука и Отставка
        for (const id of all) cnt[id] = (cnt[id] || 0) + 1;
        for (const id in cnt) { const cd = D.COURT[id]; if (!cd || cd.bad) continue; const x = fxTake(cd.fx); add(x.t, x.pr * Math.min(1, cnt[id] * hs / n)); }
        // свита: вторая за ход карта роли добавляет к каждому следующему удачному шпионажу (осаде) 1🪙, третья и дальше — по 2🪙;
        // k карт роли в руке — до (k−1)²🪙 сверху. Число карт роли в руке — биномиальное по составу колоды
        const ret = (role, isAct, odds) => {
          if (!(odds > 0)) return;
          let r = 0, act = 0;
          for (const id of all) { const cd = D.COURT[id]; if (!cd || cd.role !== role) continue; r++; if (cd.fx.some(isAct)) act++; }
          if (r < 2 || !act) return;
          const f = Math.min(1, r / n), sh = act / r; let m1 = 0, m2 = 0, cmb = 1;
          for (let k = 1; k <= hs; k++) { cmb = cmb * (hs - k + 1) / k; if (k < 2) continue; const pk = cmb * f ** k * (1 - f) ** (hs - k), x = (k - 1) * (k - 1) * sh * odds; m1 += pk * x; m2 += pk * x * x; }
          v.mean += m1; vr += Math.max(0, m2 - m1 * m1);
        };
        if (spyOn(S) && canHit && !faithBan(S, o, 'spy')) ret('spy', op => op[0] === 'spy', spyInfo(S, o, p, 3 + tempOf('int')).p); // обычный шпионаж с карты: +2…+5🔗
        if (on(S, 'sieges') && canHit && !faithBan(S, o, 'attack')) ret('knight', op => op[0] === 'siege' || (op[0] === 'raze' && R.siegeRuin), siegeOdds(S, o, p, 2 + (mo.warCry || 0) + tempOf('war')).p); // осада с карты: +2…+3⚔️
        if (mo.freeSpy && on(S, 'spy') && canHit && !faithBan(S, o, 'spy')) add(2 + (mo.stealBonus || 0) + (mo.spyWinGold || 0), spyInfo(S, o, p, 1 + tempOf('int')).p);
        if (mo.freeSiege && on(S, 'sieges') && canHit && !faithBan(S, o, 'attack')) add(siegeG, siegeOdds(S, o, p, mo.freeSiege + (mo.warCry || 0) + tempOf('war')).p);
        if (mo.tithe) add(mo.tithe, 1);
        if (mo.tribute && prod(S, p).war < prod(S, o).war) add(mo.tribute, 1);
        if (mo.sinTax && sinsOf(p).length) add(mo.sinTax * sinsOf(p).length, 1);
        for (const e of o.estates) { const d = ES(e); if (d.t === 'hold' && !e.ruined) add(d.inc + (mo.holdBonus || 0), Math.min(1, d.n.reduce((s, r) => s + this.pNum(S, o, r), 0))); }
      }
      v.sd = Math.sqrt(vr);
      p._risk = { t: S.turnNo, r: regCount(p), e: p.estates.length, v };
      return v;
    },
    target(S, p) {
      const os = this.banOptions(S, p);
      if (!os.length) return null;
      return this.pickBuild(S, p, os);
    },
    pickBuild(S, p, aff) {
      if (p.skill === 'novice') return aff[Math.floor(rnd(S) * aff.length)];
      let best = null, bv = -Infinity;
      for (const o of aff) { const v = this.banScore(S, p, o); if (v > bv) { bv = v; best = o; } }
      return best;
    },
    incomeEst(S, p) {
      const n = this.mode(S, p);
      let ev = this.rollEV(S, p, n);
      // доход на чужих бросках
      for (const o of opps(S, p)) for (let r = 1; r <= 12; r++) {
        const pr = this.pNum(S, o, r); if (!pr) continue;
        for (const e of p.estates) { if (e.ruined) continue; const d = ES(e); if (d.t === 'land' && d.n.includes(r) && (R.landNeighbor === false || o === prevOf(S, p))) ev += pr * (estateIncome(S, p, d, mods(S, p), e) + (mods(S, p).landOthers || 0)); if (d.t === 'raid' && d.n.includes(r) && (!R.raidNeighbor || o === prevOf(S, p))) ev += pr * (Math.min(d.inc, 2) + provSyn(p, d, e)); }
      }
      return ev + 2.5 - upkeepOf(p);
    },
    allCards(p) { return [...p.deck, ...p.discard, ...p.hand, ...p.inPlay]; },
    // ценность эффектов карты (и способности Дома, 11.5) — в золоте этого хода; avg — средняя сила карты в руке
    fxVal(S, p, fx, avg) {
      let v = 0;
      for (const [k, a, b, cc] of fx || []) {
        switch (k) {
          case 'gold': v += a; break;
          case 'draw': v += a * avg; break;
          case 'temp': v += b * (0.6 + 0.8 * Math.min(2, this.symNeed(S, p, a))); break;
          case 'goldPerCraft': v += Math.min(CAP(b), a * p.estates.filter(e => !e.ruined && ES(e).t === 'craft').length); break;
          case 'goldPerRaid': v += Math.min(CAP(b), a * (p.estates.filter(e => ES(e).t === 'raid').length + 0.3)); break;
          case 'goldPerSym': v += Math.min(CAP(cc), b * (prod(S, p)[a] + 0.5)); break;
          case 'goldPerLand': v += Math.min(CAP(b), a * (p.estates.filter(e => ES(e).t === 'land').length + 0.5)); break;
          case 'goldPerSin': v += a * (sinsOf(p).length + 0.3); break; // 11.4
          case 'goldPerProv': v += Math.min(CAP(b), a * new Set(p.estates.map(e => ES(e).p).filter(Boolean)).size + 0.3); break;
          case 'goldIfFaith': v += faithsOf(S, p).length ? a : on(S, 'faith') ? a * 0.4 : 0; break;
          case 'buys': v += 1; break;
          case 'discount': v += a * 0.6; break;
          case 'fairCourt': v += a * 1.4; break;
          case 'estateBuys': v += a * 0.9; break; // 11.15: чуть меньше, чем любое действие
          case 'stageGold': v += faithsOf(S, p).length ? a * faithStage(S, p) : 0; break;
          case 'perPlayed': v += (p.turn && p.turn.played && p.turn.played.includes(a)) ? b * p.turn.played.filter(id => id === a).length : b * Math.max(0.6, Math.min(3, p.hand.concat(p.deck).filter(id => id === a).length / Math.max(1, p.hand.length + p.deck.length) * 3)); break;
          case 'regDiscount': v += a * 0.7; break;
          case 'reroll': v += 0.8; break;
          // 11.0, свита по ролям: золото к осадам и шпионажам в этот ход — если в руке есть чем нападать
          case 'siegeGold': v += on(S, 'sieges') && p.hand.some(id => D.COURT[id] && D.COURT[id].fx.some(o => o[0] === 'siege' || o[0] === 'raze')) ? a * 0.9 : a * 0.15; break;
          case 'spyGold': v += spyOn(S) && p.hand.some(id => D.COURT[id] && D.COURT[id].fx.some(o => o[0] === 'spy')) ? a * 0.8 : a * 0.15; break;
          case 'again': break; // считает power(): первый эффект карты
          case 'forage': v += b * Math.min(R.oneRival === false ? 9 : 1, opps(S, p).filter(o => prod(S, o)[a] < prod(S, p)[a] + 1).length) * 0.8; break;
          case 'siege': {
            let best = 0;
            for (const o of opps(S, p)) { const od = attackOdds(prod(S, p).war + a + (mods(S, p).siege || 0) + (mods(S, p).warCry || 0), prod(S, o).war + walls(S, o) + (mods(S, o).defense || 0)); best = Math.max(best, od * (this.siegeSwing(S, p, o).v + (mods(S, p).siegeWinGold || 0))); }
            v += 0.3 + best; break;
          }
          case 'raze': {
            let best = 0;
            if (faithBan(S, p, 'attack')) { v += 0; break; }
            for (const o of targetsOf(S, p)) { const od = razeOdds(S, p, o, a, cc).p; best = Math.max(best, od * (this.razeSwing(S, p, o, b, cc) + (mods(S, p).siegeWinGold || 0))); }
            v += 0.2 + best; break;
          }
          case 'spy': {
            let best = 0;
            if (faithBan(S, p, 'spy')) break;
            for (const o of targetsOf(S, p)) {
              const od = attackOdds(prod(S, p).int + a + (mods(S, p).spy || 0), prod(S, o).int + guardOf(S, o));
              const steal = (n) => Math.min(n + (mods(S, p).stealBonus || 0), Math.max(2, o.gold)) * this.zs(S);
              let loot;
              if (b === 'steal') loot = steal(cc);
              else if (b === 'sabotage') loot = Math.max(o.plots.length ? 3 * this.zs(S) : 0, on(S, 'seats') && !mods(S, o).seatGuard && (o.seats || []).length ? 0.45 * Math.max(...o.seats.map(x => this.seatWorth(S, o, x))) : 0);
              else if (b === 'estate') loot = this.lootSwing(S, p, o, cc, false).v;
              else loot = this.spyLoot(S, p, o, b, cc);
              best = Math.max(best, od * loot);
            }
            v += 0.3 + best; break;
          }
          case 'hex': { // 11.5: порча на соперника — по самому выгодному сопернику
            let best = 0; const key = (D.ESTATES[a] || {}).bad, T = this.horizon(S), dz = this.zs(S);
            for (const o of opps(S, p)) {
              const ests = o.estates.filter(e => ruinable(e));
              let x = 0;
              if (key === 'evileye') x = 0.45 * this.rollEV(S, o, 2);
              else if (key === 'bandits') x = Math.min(2, o.gold) * (opps(S, o).length > 1 ? 1.5 : 1);
              else if (key === 'blight') { const l = (b === 'one' && o.estates.some(e => e.ruined && ES(e).t === 'land')) || (b === 'oneAny' && o.estates.some(e => e.ruined && !ES(e).fixed && !ES(e).bad)) ? null : ests.filter(e => b === 'any' || b === 'oneAny' || ES(e).t === 'land').sort((x1, y1) => (b === 'cheap' ? -1 : 1) * (ES(y1).cost - ES(x1).cost))[0]; x = l ? Math.min(T, 4) * 0.5 * Math.max(1, ES(l).inc || 1) + 0.5 : 0; }
              else if (key === 'walls') x = Math.min(2, ests.length) * Math.min(T, 4) * 0.4;
              else if (key === 'schemer') x = regCount(o) + 1 >= goal(S) ? 6 : 1.5;
              else if (key === 'quarantine') x = 1;
              else if (key === 'relic') x = faithsOf(S, o).length ? 2.5 : 0;
              else if (key === 'tax') x = Math.min(o.gold, o.estates.filter(e => !e.ruined && ES(e).t === 'craft').length);
              best = Math.max(best, x * dz * this.leaderBias(S, p, o));
            }
            v += best; break;
          }
          case 'trash': v += 1.2; break;
          case 'trashGold': v += 1.2 + a * b * 0.7; break;
          case 'fire': { const m = mods(S, p); v += p.estates.filter(e => !e.ruined && ES(e).t === a).reduce((t, e) => t + estateIncome(S, p, ES(e), m, e), 0); break; }
          case 'echo': v += avg * 0.9; break;
          case 'snatch': v += opps(S, p).some(o => o.discard.length) ? avg * 1.3 + 1.2 : 0.3; break;
          case 'fetchOne': v += p.discard.length ? avg * 1.2 : 0.3; break;
          case 'goldPerBanner': v += a * regCount(p) + 0.3; break;
          case 'shield': { let x = 0; for (const o of opps(S, p)) for (const e of o.estates) { const d = ES(e); if (d.t === 'raid' && !e.ruined) x += d.n.reduce((t, r) => t + this.pNum(S, p, r), 0) * d.inc; if (d.t === 'hold' && !e.ruined) x += d.n.reduce((t, r) => t + this.pNum(S, o, r), 0) * d.inc; } v += x * 1.5 + 0.3; break; }
          case 'board': v += 2; break;
          // ---------- v10.22: фамильные карты ----------
          case 'goldPerEstate': v += a * p.estates.filter(e => !e.ruined && !ES(e).bad).length; break;
          case 'swapEstate': v += swapOwnOpts(p).length && swapRowOpts(S).some(x => D.ESTATES[x.id].cost > 2) ? 1.6 : 0.2; break;
          case 'drawPerSym': v += Math.floor(sym(S, p, a) / b) * avg; break;
          case 'ownRoll': v += Math.max(this.ownRollEV(S, p, 1), this.ownRollEV(S, p, 2)); break;
          case 'goldPerCapture': { const n = (R.siegeRuin ? p.stats.siegeWins : p.stats.captured) || 0; v += n ? a * n : b; break; }
          case 'raidNow': { // a — «по 1🪙» (v10.22); b — только лучший Набег (11.5, Дом Змея)
            const m = mods(S, p); let rs = p.estates.filter(e => ES(e).t === 'raid' && !e.ruined);
            if (b && rs.length) rs = [rs.reduce((x, y) => (ES(y).inc > ES(x).inc ? y : x))];
            v += opps(S, p).reduce((t, o) => t + rs.reduce((u, e) => u + Math.min(Math.max(0, (a != null ? a : ES(e).inc + (m.redBonus || 0)) - (b && m.boardPierce ? 0 : (mods(S, o).raidShield || 0))), Math.max(1, o.gold)), 0), 0) * this.zs(S); break; // аудит 11.17: с защитой от Набегов
          }
          case 'landUp': v += p.estates.some(e => ES(e).t === 'land') ? 0.6 * this.horizon(S) * 0.45 : 0; break;
          case 'sleep': v += p.turn && p.turn.rolled ? 0 : Math.max(0, a * p.estates.filter(e => !e.ruined && ES(e).t === 'land' && !ES(e).bad).length - this.rollEV(S, p, this.diceCount(S, p))); break;
          case 'goldPerPlay': v += a * ((p.turn && p.turn.played ? p.turn.played.length : 0) + 1.5); break;
          case 'goldPerRole': v += a * (rolesPlayed(p) + 1.2); break;
          case 'swapHand': v += opps(S, p).some(o => o.hand.length) && p.hand.length > 1 ? avg * 0.5 + 0.4 : 0; break;
          case 'drawPerStage': v += (a + stageOf(S, p) * (stageOf(S, p) ? faithsOf(S, p).length : 0)) * avg; break;
          case 'truce': v += 0.6 + 0.8 * opps(S, p).filter(o => this.allCards(o).some(id => D.COURT[id].fx.some(op => op[0] === 'siege' || op[0] === 'spy')) || (mods(S, o).freeSpy || 0) || (mods(S, o).freeSiege || 0)).length; break;
          // поборы: вам с каждого соперника, им минус — в дуэли размах вдвое
          case 'levy': v += a * (R.oneRival === false ? S.players.length : 2) * 0.9; break;
          // опала: соперник теряет придворного (он вернётся к нему через колоду — поэтому меньше половины ценности)
          case 'unseat': { let best = 0; for (const o of unseatOptions(S, p)) best = Math.max(best, this.seatWorth(S, S.players[o.i], o.id) * this.leaderBias(S, p, S.players[o.i])); v += 0.4 * best; break; }
        }
      }
      return v;
    },
    power(S, p, id, avg) {
      const c = D.COURT[id];
      const val = (fx) => this.fxVal(S, p, fx, avg);
      const af = allyOf(c), afv = af && af[0] && af[0][0] === 'again' ? val((c.fx || []).slice(0, 1)) : val(af);
      // карта-замысел: её цена — замысел (засада и руины — удар по сопернику, в дуэли вдвое), со скидкой на ожидание
      if (c.plotCard && on(S, 'plots')) {
        let pv = val((c.pfx || []).filter(op => op[0] !== 'ambush' && op[0] !== 'ruinBought'));
        for (const op of c.pfx || []) { if (op[0] === 'ambush') pv += op[1] * 1.6; if (op[0] === 'ruinBought') pv += 4; }
        return Math.max(val(c.fx), (p.plots.length < plotSlots(S, p) ? 0.8 : 0.45) * pv); // 11.9: места для замыслов заняты — карта-замысел подождёт (раньше бот скупал их и разыгрывал вхолостую)
      }
      return val(c.fx) + (af && ((c.role === 'scholar' && mods(S, p).allyScholar) || mods(S, p).allyAll) ? 1 : c.allyBy ? 0.75 : (c.role && (p.turn.roles || {})[c.role] ? 1 : 0.4)) * afv;
    },
    avgPower(S, p) {
      const all = this.allCards(p);
      if (!all.length) return 1;
      // повторный вход — средняя сила считается внутри силы карты (Похоть → avgPower → «Спячка» → бросок → Похоть → …):
      // без защиты это бесконечный круг и переполнение стека (найдено в 10.22). Внутри круга берём обычную среднюю силу
      if (this._avg) return 1.5;
      this._avg = true;
      try { let s = 0; for (const id of all) s += this.power(S, p, id, 1.2); return s / all.length; } finally { this._avg = false; }
    },
    // ценность n лишних значков s по их правилу до конца партии: ⚖️ — скидка на рынке, 📜 — карта в руку, 🕯 — золото в начале хода
    symRule(S, p, s, n = 1) {
      const step = s === 'trade' ? R.tradeStep : s === 'sci' ? R.sciStep : s === 'faith' ? R.faithStep : 0;
      if (!step) return 0;
      const T = this.horizon(S), have = prod(S, p)[s];
      const done = Math.floor((have + n) / step) - Math.floor(have / step);
      const part = done || (((have % step) + n) / step) * 0.45; // незаконченный шаг — часть цены
      const per = s === 'trade' ? 0.65 : s === 'sci' ? Math.max(0.9, this._swIn ? 1.2 : (this._swIn = true, (() => { try { return this.avgPower(S, p); } finally { this._swIn = false; } })())) : 1;
      return part * T * per;
    },
    // сколько стоит лишний значок направления s: скидка на знамёна этого направления, которые ещё понадобятся
    // (в рядах и Наследник), пока скидка не упёрлась в предел; плюс шаг к условию веры
    symNeed(S, p, s) {
      const have = sym(S, p, s); let need = 0;
      for (const t of TIERS) {
        const left = needOf(S, t) - tierList(p, t).length; if (left <= 0 || have >= R.discCap[t]) continue;
        const ids = (rowOf(S, t) || []).concat(t === 'l' && p.heir ? [p.heir] : []);
        const k = ids.filter(id => D.BAN[id].dir === s).length;
        need += Math.min(left, k) * 0.55 + (left > k ? 0.15 * (left - k) : 0);
      }
      if (on(S, 'faith')) need += this.faithSymNeed(S, p, s);
      return Math.min(3, need);
    },
    // вера для бота: ценность блага минус цена запрета (до конца партии)
    faithValue(S, p, f) {
      const F = D.FAITHS[f], T = this.horizon(S);
      let v = this.modValue(S, p, F.mods, {});
      { const c = prod(S, p).faith + 1; const p2 = c >= (R.faithStage2 || 3) ? 0.9 : c >= 2 ? 0.55 : 0.3, p3 = c >= (R.faithStage3 || 5) ? 0.85 : c >= 3 ? 0.35 : 0.12;
        if (F.mods2) v += p2 * this.modValue(S, p, F.mods2, {}); if (F.mods3) v += p3 * this.modValue(S, p, F.mods3, {}); }
      v += Math.max(0, this.riteValueEst(S, p, f)) * T * 0.5;
      const all = this.allCards(p).concat(p.plots.map(pl => pl.id));
      const has = (k) => all.filter(id => D.COURT[id].fx.some(op => op[0] === k) || (D.COURT[id].pfx || []).some(op => op[0] === k)).length;
      const ob = F.oath;
      if ((ob === 'spy' || ob === 'peace') && spyOn(S)) v -= has('spy') * 3 + ((mods(S, p).spy || 0) > 0 ? 6 : 0) + 1;
      if ((ob === 'attack' || ob === 'peace') && on(S, 'sieges')) v -= has('siege') * 3 + ((mods(S, p).siege || 0) + (mods(S, p).warCry || 0) > 0 ? 8 : 0) + 1;
      if (ob === 'no_role_spy') v -= all.filter(id => D.COURT[id].role === 'spy').length * 2.5;
      if (ob === 'no_retire') v -= 0.15 * T;
      if (ob === 'tithe') v -= T;
      if (ob === 'gift') v -= T * 1.2; // отдаём сопернику: в дуэли вдвойне
      if (ob === 'oneDie') v -= p.estates.filter(e => ES(e).n.some(r => r > 6)).length * T * 0.12 + 1;
      if (ob === 'no_craft') v -= 1.5 + p.estates.filter(e => ES(e).t === 'craft').length * 0.5;
      if (ob === 'no_renounce') v -= 1;
      // карты веры достаются первому принявшему
      { const pool = (S.faithPool && S.faithPool[f]) || []; if (pool.length) { const avg = this.avgPower(S, p), n = this.allCards(p).length; v += pool.reduce((t, id) => t + Math.max(0, this.power(S, p, id, avg) - avg * 0.6), 0) * T * handSize(S, p) / (n + pool.length) * 0.9; } }
      if (ob === 'no_raid' || ob === 'no_land' || ob === 'no_hold' || ob === 'no_wall') v -= 1.5 + p.estates.filter(e => ES(e).t === ob.slice(3)).length * 0.5 + (ob === 'no_land' ? 2 : 0);
      if (ob === 'keep_sin') v -= (mods(S, p).sinPurge ? 3 : 0.5);
      // 11.4: ритуал этой веры — надежда на чудо (грубо: чудо минус цена, со скидкой на то, что до него далеко)
      if (ritualOn(S, f)) { const g = this.miracleValue(S, p, f) - this.ritualPrice(S, p, f); if (g > 0) v += g * 0.25; }
      if (ob && ob.startsWith('hire_')) {
        const dir = ob.slice(5);
        const left = needOf(S, 'v') - p.vassals.length + needOf(S, 'l') - p.lords.length;
        const k = S.vRow.concat(S.lRow, p.heir ? [p.heir] : []).filter(id => D.BAN[id].dir === dir).length;
        v -= Math.min(left, 3) * 0.8 + k * 1.2 + (D.HOUSES[p.house].dir === dir || (p.heir && D.BAN[p.heir].dir === dir) ? 6 : 0);
      }
      // единоверцы не нападают друг на друга: в мирной вере с агрессором — плюс, агрессору — минус
      const sameWith = D.FAITHS[f].truce === false ? 0 : opps(S, p).filter(o => faithsOf(S, o).includes(f)).length;
      if (sameWith) v += (fightOn(S) ? 1.5 : 0) * sameWith - ((mods(S, p).spy || 0) + (mods(S, p).warCry || 0) > 0 ? 4 : 0);
      return v;
    },
    // грубая ценность обряда для оценки веры заранее (до принятия)
    riteValueEst(S, p, f) {
      const F = D.FAITHS[f], est = (t) => p.estates.filter(e => ES(e).t === t).length;
      let v = 0;
      for (const op of F.rite.fx) { const [k, a, b] = op; v += k === 'gold' ? a : k === 'draw' ? a * 1.6 : k === 'temp' ? b * 0.6 : k === 'goldPerLand' ? a * est('land') : k === 'goldPerCraft' ? a * est('craft')
        : k === 'goldPerSin' ? a * (sinsOf(p).length + 0.5) : k === 'landUp' ? (est('land') ? 0.3 * this.horizon(S) : 0) : k === 'levy' ? a * this.zs(S) : k === 'reroll' ? 0.5 : k === 'discount' ? a * 0.6
        : k === 'stageGold' ? a * 1.5 : k === 'spy' ? 2 : k === 'trashGold' ? 1.6 : 0; }
      return v;
    },
    bestFaith(S, p, onlyReady) {
      if (!on(S, 'faith') || p.faiths.length >= faithMax(S, p)) return null;
      let best = null, bv = 0.8;
      const fk = this.P(p).faith || 1; // 11.9: характер «Священник» охотнее принимает веру
      for (const f of (S.faithRow || Object.keys(D.FAITHS))) { if (p.faiths.includes(f)) continue; if (onlyReady && canAdopt(S, p, f)) continue; const v0 = this.faithValue(S, p, f), v = v0 > 0 ? v0 * fk : v0; if (v > bv) { bv = v; best = f; } }
      return best ? { f: best, v: bv } : null;
    },
    // 11.4: условие лучшей ещё не принятой веры — что докупить (значки, владения, роли); bonus — насколько стоит постараться
    faithWant(S, p) {
      if (this._fs || !on(S, 'faith') || p.faiths.length >= faithMax(S, p) || p.turn.renounced) return null;
      this._fs = true;
      try {
        const b = this.bestFaith(S, p, false); if (!b) return null;
        const r = faithReq(S, p, b.f); if (r.ok) return null;
        const q = D.FAITHS[b.f].req || {}, left = r.need - r.have;
        return Object.assign({ f: b.f, left, bonus: clamp(b.v / (left + 1) / 3, 0, 3) }, q);
      } finally { this._fs = false; }
    },
    faithSymNeed(S, p, s) {
      const w = this.faithWant(S, p);
      return w && w.k === 'sym' && w.s === s ? clamp(w.bonus / 2, 0, 1.5) : 0;
    },
    estateValue(S, p, id) {
      const d = D.ESTATES[id]; const m = mods(S, p);
      const pOwnN = (nums) => nums.reduce((s, r) => s + 0.55 * this.pNum(S, p, r) + 0.45 * (0.5 * pRoll(1, r) + 0.5 * pRoll(2, r)), 0);
      const pOthN = (nums) => opps(S, p).reduce((s, o) => s + nums.reduce((t, r) => t + this.pNum(S, o, r), 0), 0);
      const pPrevN = (nums) => !R.raidNeighbor ? pOthN(nums) : nums.reduce((t, r) => t + this.pNum(S, prevOf(S, p), r), 0);
      const pr = prod(S, p);
      let amt;
      if (d.bad) return -(d.inc || 1) * this.horizon(S) * 0.3;
      if (d.perProv) amt = d.perN * (p.estates.filter(e => ES(e).p === d.perProv).length + 1);
      else if (d.per === 'land') amt = d.perN * p.estates.filter(e => ES(e).t === 'land').length;
      else if (d.per === 'raid') amt = d.perN * p.estates.filter(e => ES(e).t === 'raid').length;
      else if (d.per === 'provS') amt = d.perN * (p.estates.filter(e => ES(e).p === 'S').length + 1);
      else if (d.per === 'prov') amt = d.perN * (new Set(p.estates.map(e => ES(e).p).filter(Boolean)).size + 1);
      else if (d.per === 'hand') amt = d.perN * handSize(S, p);
      else if (d.per) amt = d.perN * Math.floor((pr[d.per] + 1) / (d.perDiv || 1));
      else amt = d.inc;
      if (d.perStage) amt += d.perStage * Math.max(1, stageOf(S, p));
      if (d.faithTwice) amt *= stageOf(S, p) || on(S, 'faith') ? 1.6 : 1;
      if (d.pair && d.p && p.estates.some(e => !e.ruined && ES(e).p === d.p)) amt += d.pair;
      if (d.p && d.t !== 'raid') amt += (m['provBonus_' + d.p] || 0);
      if (d.t === 'land') amt += (m.blueBonus || 0);
      if (d.t === 'craft') amt += (m.greenBonus || 0);
      const pb = provSyn(p, d) + (d.t === 'raid' && d.p ? (m['provBonus_' + d.p] || 0) : 0); // 11.6: бонус провинции нового владения (из банка — и у Набега не упирается в золото жертвы; аудит 11.16: с надбавкой знамён)
      if (d.t !== 'raid') amt += pb;
      let ev = 0;
      // v10.22: Сад ядов — на любом дубле (дубль — 1 бросок двух кубиков из 6)
      const pd = (q) => (this.mode(S, q) === 2 ? 0.85 : 0.15) / 6;
      const own = d.dbl ? pd(p) : pOwnN(d.n), oth = d.dbl ? opps(S, p).reduce((t, o) => t + pd(o), 0) : R.landNeighbor === false ? pOthN(d.n) : d.n.reduce((t, r) => t + this.pNum(S, prevOf(S, p), r), 0);
      if (d.t === 'land') ev = (amt + (m.landOwn || 0) + this.perkValue(S, p, d, true)) * own + (amt + (m.landOthers || 0) + this.perkValue(S, p, d, false)) * oth;
      else if (d.t === 'craft') ev = (amt + this.perkValue(S, p, d, true)) * own;
      else if (d.t === 'raid') ev = (Math.min(amt + (m.redBonus || 0), 4) * 0.85 + pb) * pPrevN(d.n) + (m.redOwn ? (amt + (m.redBonus || 0) + pb) * own : 0);
      // золото, отнятое у соперников, ценно вдвойне: вам +, им −
      else if (d.t === 'hold') ev = own * Math.min(d.cap || Infinity, rivals(S, p).reduce((s, o) => s + Math.min(amt, Math.max(1, o.gold)), 0)) * 1.5;
      // синергия с уже имеющимися «за каждое»
      let syn = 0;
      const landOth = (nums) => (R.landNeighbor === false ? pOthN(nums) : nums.reduce((t, r) => t + this.pNum(S, prevOf(S, p), r), 0));
      for (const e of p.estates) {
        const x = ES(e);
        // 11.6: бонус провинции — у каждого вашего владения этой провинции (пока не упёрлось в потолок) +1🪙 за срабатывание
        if (d.p && x.p === d.p && !e.ruined && (R.provPer || 0) * (provMates(p, x, e) + 1) <= (R.provCap || 0)) syn += (R.provPer || 0) * (x.t === 'land' ? pOwnN(x.n) + landOth(x.n) : x.t === 'craft' ? pOwnN(x.n) : x.t === 'raid' ? pPrevN(x.n) + (m.redOwn ? pOwnN(x.n) : 0) : 0);
        if (x.per === 'land' && d.t === 'land') syn += x.perN * pOwnN(x.n);
        if (x.per === 'raid' && d.t === 'raid') syn += x.perN * pOwnN(x.n);
        if (x.per === 'provS' && d.p === 'S') syn += x.perN * pOwnN(x.n);
        if (x.perProv && x.perProv === d.p) syn += x.perN * pOwnN(x.n);
        // первая пара: владение этой провинции, у которого ещё нет пары, начнёт приносить больше
        if (x.pair && x.p === d.p && d.p && p.estates.filter(f => !f.ruined && ES(f).p === d.p).length === 1) syn += x.pair * (x.t === 'land' ? pOwnN(x.n) + (R.landNeighbor === false ? pOthN(x.n) : 0) : pOwnN(x.n));
        if (x.per && x.per === d.sym) syn += x.perN * pOwnN(x.n);
      }
      const T = this.horizon(S);
      let val = (ev + syn) * T;
      if (d.t === 'land' && m.landIncome) val += T * m.landIncome * (p.estates.filter(e => ES(e).t === 'land').length % 2 ? 0.9 : 0.35);
      if (d.t === 'craft' && m.craftIncome) val += T * m.craftIncome * (p.estates.filter(e => ES(e).t === 'craft').length % 2 ? 0.9 : 0.35);
      if (d.t === 'raid' && m.redIncome) val += T * m.redIncome * 0.9;
      if (d.t === 'land' && m.landBuyGold) val += m.landBuyGold;
      if (d.p && m.provIncome) { const ps = new Set(p.estates.map(e => ES(e).p).filter(Boolean)); if (!ps.has(d.p) && ps.size % 2 === 1) val += T * m.provIncome * 0.9; }
      if (d.sym) val += 1.2 + this.symNeed(S, p, d.sym) * 0.9 * symWorth(S, p) + this.symRule(S, p, d.sym, 1);
      if (d.walls && fightOn(S)) { // 🧱 защищают и от шпионов (v10.25: стены — при любом из трёх модулей)
        // угроза осады: насколько соперники сильнее нашей обороны
        const myDef = prod(S, p).war + walls(S, p) + (m.defense || 0);
        // стены: сколько захватов они предотвратят до конца партии. Осадную карту соперник играет раз в «колода / рука» ходов
        const T2 = this.horizon(S);
        let saved = 0;
        for (const o of opps(S, p)) {
          const cards = this.allCards(o).concat(o.plots.map(pl => pl.id));
          const sc = cards.filter(id => D.COURT[id].fx.some(op => op[0] === 'siege')).length;
          const bonus = sc ? Math.max(...cards.map(id => { const op = D.COURT[id].fx.find(x => x[0] === 'siege'); return op ? op[1] : 0; })) : 2;
          const A = prod(S, o).war + bonus + (mods(S, o).siege || 0) + (mods(S, o).warCry || 0);
          const cut = attackOdds(A, myDef) - attackOdds(A, myDef + d.walls);
          const plays = sc ? sc * T2 * handSize(S, o) / Math.max(6, cards.length) : 0.15 * T2 / 3; // без осадных карт — небольшой запас на будущее
          if (cut > 0) saved += cut * plays * (this.siegeSwing(S, o, p).v + (mods(S, o).siegeWinGold || 0));
        }
        val += saved * 0.85;
        val += d.walls * 0.2;
      }
      // постоянное свойство твердыни — та же оценка, что у свойств знамён и придворных (до конца партии)
      if (d.mods) val += this.modValue(S, p, d.mods, {}) * 0.9 + (d.mods.holdBonus ? d.mods.holdBonus * this.horizon(S) * pOwnN(d.n) : 0);
      if (d.guard && spyOn(S)) val += d.guard * (0.4 + 0.5 * opps(S, p).filter(o => (mods(S, o).spy || 0) > 0 || o.plots.length).length);
      const P = this.P(p);
      if (P.type && P.type[d.t] != null) val *= P.type[d.t];
      if (d.sym && P.sym && P.sym[d.sym]) val += P.sym[d.sym];
      return val;
    },
    courtValue(S, p, id) {
      const avg = this.avgPower(S, p);
      const c = D.COURT[id], P = this.P(p);
      const pw = this.power(S, p, id, avg) * ((P.role && c.role && P.role[c.role]) || 1);
      const n = this.allCards(p).length;
      const T = this.horizon(S);
      // козни разыгрываются один раз и уходят в колоду двора: ценность — один розыгрыш, если карта успеет прийти в руку
      if (c.scheme) return clamp(T * handSize(S, p) / (n + 1), 0, 1) * (pw - avg * 0.3) + this.PRANK.scheme;
      const asCard = T * handSize(S, p) * (pw - avg) / (n + 1);
      if (!canSeat(S, id)) return asCard;
      // можно посадить ко двору: ценность места с поправкой на то, когда карта придёт в руку
      const delay = mods(S, p).courtToHand ? 0 : (p.deck.length + n / 2) / handSize(S, p);
      const gain = this.seatGain(S, p, id, true) * clamp((T - delay) / T, 0, 1);
      return Math.max(asCard, 0.8 * gain - avg);
    },
    // сколько принесёт карта, сидящая при дворе, до конца партии (в золоте)
    seatWorth(S, p, id) {
      const c = D.COURT[id]; if (!c || !c.seat) return 0;
      // ценность руки считается через силу карт, а сила опалы — через ценность придворных: без защиты это бесконечная рекурсия
      if (this._sw) return this._seatWorth(S, p, id);
      this._sw = true;
      try { return this._seatWorth(S, p, id); } finally { this._sw = false; }
    },
    _seatWorth(S, p, id) { const c = D.COURT[id]; return this.modValue(S, p, c.seat.mods || {}, c.seat.prod || {}); },
    // ценность постоянных свойств (придворный, знамя, вера) до конца партии — в золоте
    modValue(S, p, m, pr) {
      const T = this.horizon(S), pm = mods(S, p);
      const pOwn = (nums) => nums.reduce((t, r) => t + this.pNum(S, p, r), 0);
      const pOth = (nums) => opps(S, p).reduce((t, o) => t + nums.reduce((u, r) => u + this.pNum(S, o, r), 0), 0);
      const pPrevOnly = (nums) => nums.reduce((u, r) => u + this.pNum(S, prevOf(S, p), r), 0);
      const pPrev = (nums) => !R.raidNeighbor ? pOth(nums) : pPrevOnly(nums);
      const nRiv = R.oneRival === false ? opps(S, p).length : 1;
      const est = (t) => p.estates.filter(e => !e.ruined && ES(e).t === t);
      const leftOf = (t) => Math.max(0, needOf(S, t) - tierList(p, t).length);
      let v = 0;
      for (const k in m) {
        const n = m[k];
        switch (k) {
          case 'startGold': v += n * T; break;
          case 'provCapPlus': { // 11.7, Кадастр: потолок бонуса провинции выше — по нынешним владениям провинций (+ запас на будущие)
            const cap = provCapOf(p), per = R.provPer || 0;
            for (const pv in D.PROV) { const xs = p.estates.filter(e => !e.ruined && ES(e).p === pv && ES(e).t !== 'bad'); const k = xs.length - 1; if (k <= 0) continue; const ex = Math.max(0, Math.min(cap + n, per * k) - Math.min(cap, per * k)); v += ex * T * xs.reduce((t, e) => t + pOwn(ES(e).n || []), 0); }
            v += n * T * 0.15; break;
          }
          case 'marketDiscount': v += n * T * 0.6; break;
          case 'courtCheap': v += n * T * 0.3; break;
          case 'greenBonus': v += n * T * (est('craft').reduce((t, e) => t + pOwn(ES(e).n), 0) + 0.1); break;
          case 'plotIncome': v += on(S, 'plots') ? n * T * Math.max(1, p.plots.length) : 0; break;
          case 'craftIncome': v += n * T * (Math.floor(est('craft').length / 2) + 0.3); break;
          case 'blueBonus': v += n * T * (est('land').reduce((t, e) => t + pOwn(ES(e).n) + (R.landNeighbor === false ? pOth(ES(e).n) : pPrevOnly(ES(e).n)), 0) + 0.1); break;
          case 'redBonus': v += n * T * (est('raid').reduce((t, e) => t + 0.85 * pPrev(ES(e).n) + (pm.redOwn ? pOwn(ES(e).n) : 0), 0) + 0.1); break;
          case 'hand': v += n * T * Math.max(0.8, this._sw && this._swIn ? 1.2 : (this._swIn = true, (() => { try { return this.avgPower(S, p); } finally { this._swIn = false; } })())); break;
          case 'regCheap': v += n * Math.max(0, goal(S) - regCount(p)); break;
          case 'plotGold': v += on(S, 'plots') ? n * T * Math.min(0.9, 0.18 * plotSlots(S, p) + 0.1) : 0; break;
          case 'seatGuard': { let threat = 0; for (const o of opps(S, p)) threat += this.allCards(o).filter(x => (D.COURT[x].fx || []).some(op => op[0] === 'unseat')).length; v += 1 + 2.5 * threat; break; }
          // отнятое у соперника: вам плюс, ему минус — в дуэли ценнее
          case 'tithe': v += n * T * (R.oneRival === false ? opps(S, p).reduce((t, o) => t + (o.gold > 0 ? 0.95 : 0.6), 0) : 0.97) * (0.5 + this.zs(S) / 2); break;
          case 'interest': v += Math.min(n, (p.gold + 3) / (R.interestStep || 5)) * T * 0.7; break;
          case 'allyScholar': {
            const all = this.allCards(p), sc = all.filter(x => D.COURT[x].role === 'scholar' && D.COURT[x].ally);
            const av = (fx) => (fx || []).reduce((t, [k, a]) => t + (k === 'gold' ? a : k === 'draw' ? 1.2 * a : 1), 0);
            v += n * T * handSize(S, p) / Math.max(6, all.length) * sc.reduce((t, x) => t + av(D.COURT[x].ally), 0) * 0.65 + 0.5; break;
          }
          case 'lowRollGold': v += n * T * (this.mode(S, p) === 2 ? 11 / 36 : 1 / 6); break;
          case 'raidShield': { let x = 0; for (const o of opps(S, p)) for (const e of o.estates) { const d = ES(e); if (d.t === 'raid') x += pOwn(d.n); if (d.t === 'hold') x += d.n.reduce((u, r) => u + this.pNum(S, o, r), 0); } v += n * T * (x + 0.12); break; }
          case 'holdBonus': v += n * T * (est('hold').reduce((t, e) => t + pOwn(ES(e).n), 0) * nRiv + 0.1); break;
          case 'regGold': v += n * Math.max(0, goal(S) - regCount(p)) * 0.9; break;
          case 'oppRegGold': v += n * opps(S, p).reduce((t, o) => t + Math.max(0, goal(S) - regCount(o)), 0) * 0.7; break;
          case 'fairPlus': v += pm.freeCheap ? n * T * 0.25 : 0; break;
          case 'buyToll': v += n * T * 0.75 * opps(S, p).length; break;
          case 'siege': {
            if (!on(S, 'sieges')) break;
            const all = this.allCards(p), sc = all.filter(x => D.COURT[x].fx.some(op => op[0] === 'siege') || (D.COURT[x].pfx || []).some(op => op[0] === 'siege')).length;
            v += n * (T * sc * handSize(S, p) / Math.max(6, all.length) * 0.12 * 8 + 0.5); break;
          }
          case 'symFee_trade': case 'symFee_sci': case 'symFee_war': case 'symFee_int': case 'symFee_faith': {
            const sy = k.slice(7), mine = prod(S, p)[sy];
            if (R.oneRival === false) v += n * T * opps(S, p).reduce((t, o) => t + (prod(S, o)[sy] < mine ? 0.9 : prod(S, o)[sy] === mine ? 0.45 : 0.15), 0);
            else v += n * T * opps(S, p).reduce((t, o) => t * (prod(S, o)[sy] < mine ? 0.9 : prod(S, o)[sy] === mine ? 0.45 : 0.15), 1);
            break;
          }
          case 'redIncome': v += n * T * (est('raid').length + 0.3); break;
          case 'landOthers': v += n * T * (est('land').reduce((t, e) => t + (R.landNeighbor === false ? pOth(ES(e).n) : pPrevOnly(ES(e).n)), 0) + 0.1); break;
          case 'landBuyGold': v += n * Math.max(0.6, T * 0.28); break;
          case 'lordIncome': v += n * T * (p.lords.length + p.greats.length + (leftOf('l') + leftOf('g')) * 0.35); break;
          case 'warCry': v += n * (1 + this.symNeed(S, p, 'war') * 0.8 * symWorth(S, p)) + (on(S, 'sieges') ? n * T * 0.1 : 0); break;
          case 'reroll': v += n * T * 0.45; break;
          case 'raidDraw': v += n * T * (est('raid').reduce((t, e) => t + 0.85 * pPrev(ES(e).n) + (pm.redOwn ? pOwn(ES(e).n) : 0), 0) + 0.08) * 1.2; break;
          case 'landOwn': v += n * T * (est('land').reduce((t, e) => t + pOwn(ES(e).n), 0) + 0.1); break;
          case 'lordUpkeep1': v += on(S, 'lords') ? T * ((p.lords.length + leftOf('l') * 0.5) * 1 + (on(S, 'great') ? (p.greats.length + leftOf('g') * 0.5) * 3 : 0)) * 0.6 : 0; break; // v10.27: Аделард
          case 'plotSlots': v += on(S, 'plots') ? n * T * 0.35 : 0; break;
          case 'freeBasic': v += n * T * 0.35; break;
          case 'seatSlots': v += on(S, 'seats') ? n * T * 0.5 : 0; break;
          case 'seatIncome': v += on(S, 'seats') ? n * T * Math.max(1, (p.seats || []).length + 0.4) : 0; break; // за каждого другого придворного
          case 'shift': { // Гадатель: насколько лучше брать лучшую из трёх соседних сумм — по нынешним владениям
            if (pm.shift) { v += n * T * 0.15; break; } // второй сдвиг не нужен: сдвиг раз в ход
            const val = []; for (let r = 1; r <= 12; r++) val[r] = this.rollValue(S, p, r);
            const c = R.shiftCost || 0; let g = 0, b0 = -1e9, b1 = -1e9;
            for (const nd of [1, 2]) { let e0 = 0, e1 = 0; for (let r = 1; r <= 12; r++) { const pr = pRoll(nd, r); if (!pr) continue; e0 += pr * val[r]; e1 += pr * Math.max(val[r], r > 1 ? val[r - 1] - c : -1e9, r < 12 ? val[r + 1] - c : -1e9); } b0 = Math.max(b0, e0); b1 = Math.max(b1, e1); } g = b1 - b0;
            v += n * T * Math.max(0.6, g + 0.2); break; // +0.2 — владений станет больше
          }
          case 'provIncome': { const np = new Set(p.estates.map(e => ES(e).p).filter(Boolean)).size; v += n * T * (np + 0.3); break; }
          case 'symIncome_trade': case 'symIncome_sci': case 'symIncome_war': case 'symIncome_int': case 'symIncome_faith': { const sy = k.slice(10); v += n * T * (Math.floor((prod(S, p)[sy] + (pr[sy] || 0)) / 2) + 0.35); break; }
          case 'savings': v += n * Math.min(6, (p.gold + 3) / (R.savingsStep || 10)) * T * 0.7; break;
          case 'vasCheap': v += n * leftOf('v'); break;
          case 'lordCheap': v += n * leftOf('l'); break;
          case 'greatCheap': v += n * leftOf('g'); break;
          case 'buys': v += n * T * 1.8; break;
          case 'extraTurn': v += n * T * 0.55; break;
          case 'advantage': v += n * T * 1.1; break;
          case 'predict': v += n * T * (this.mode(S, p) === 2 ? 0.16 : 0.15); break;
          case 'freeCourtBuy': v += n * T * 0.9; break;
          case 'freeEstateBuy': v += n * T * 1.0; break;
          case 'freeLandBuy': v += n * T * 0.6; break;
          case 'freeRaidBuy': v += n * T * 0.5; break;
          case 'doubleGold': v += n * T * (this.mode(S, p) === 2 ? 1 / 6 : 0.05); break;
          case 'allyAll': { const all = this.allCards(p), al = all.filter(x => D.COURT[x].role && D.COURT[x].ally); const av = (fx) => (fx || []).reduce((t, [k, a]) => t + (k === 'gold' ? a : k === 'draw' ? 1.2 * a : 1), 0); v += n * T * handSize(S, p) / Math.max(6, all.length) * al.reduce((t, x) => t + av(D.COURT[x].ally), 0) * 0.5 + 0.5; break; }
          case 'lootPlus': v += on(S, 'sieges') ? Math.min(n, 5) * T * 0.15 : 0; break;
          case 'siegeLoot': v += on(S, 'sieges') ? n * T * 0.12 : 0; break; // 11.0: Готфрид, Ульрик — золото к осаде
          case 'repairStart': v += on(S, 'sieges') ? n * T * 0.15 * (1 + p.estates.filter(e => e.ruined).length) : 0; break; // 11.0: Дитрих
          case 'redOwn': v += n * T * (est('raid').reduce((t, e) => t + pOwn(ES(e).n) * (ES(e).inc + (pm.redBonus || 0)), 0) + 0.25); break;
          case 'provBonus_N': case 'provBonus_S': case 'provBonus_E': case 'provBonus_W': {
            const pv = k.slice(10);
            const xs = p.estates.filter(e => !e.ruined && ES(e).p === pv);
            const hit = xs.reduce((t, e) => { const d = ES(e); return t + (d.t === 'land' ? pOwn(d.n) + (R.landNeighbor === false ? pOth(d.n) : 0) : d.t === 'raid' ? 0.85 * pPrev(d.n) + (pm.redOwn ? pOwn(d.n) : 0) : pOwn(d.n) * (d.t === 'hold' ? nRiv : 1)); }, 0);
            v += n * T * (hit + 0.12); break;
          }
          case 'oathFree': v += on(S, 'faith') ? (faithsOf(S, p).length ? 4 : 1.5) : 0; break;
          case 'stageUp': v += on(S, 'faith') ? (faithsOf(S, p).length ? n * T * 0.8 : 1.5) : 0; break;
          case 'craftAny': v += n * T * (est('craft').reduce((t, e) => t + pOth(ES(e).n) * estateIncome(S, p, ES(e), pm, e), 0) + 0.2); break;
          case 'banIncome': v += n * T * (Math.floor(regCount(p) / 2) + 0.6); break;
          case 'landIncome': v += n * T * (Math.floor(est('land').length / 2) + 0.3); break;
          case 'fetch': v += n * T * 0.7; break;
          case 'retireDraw': v += n * T * 0.6; break;
          case 'retireGold': v += n * T * 0.85; break;
          case 'faithGold': v += on(S, 'faith') ? n * T * (faithsOf(S, p).length ? 1 : 0.55) : 0; break;
          case 'faithEase': case 'faithAdoptGold': case 'freeRenounce': v += on(S, 'faith') && !faithsOf(S, p).length ? n * 0.9 : 0; break;
          case 'infidelTithe': case 'faithTithe': v += on(S, 'faith') ? n * T * Math.min(nRiv, opps(S, p).length) * 0.6 : 0; break;
          case 'shield': v += fightOn(S) ? n * 1.2 : 0; break;
          case 'spyWinGold': v += on(S, 'spy') ? n * T * 0.2 : 0; break;
          case 'freeSpy': v += on(S, 'spy') ? n * T * 1.3 : 0; break;
          case 'spy': v += on(S, 'spy') ? n * 1.2 : 0; break;
          case 'guard': v += spyOn(S) ? n * 0.5 : 0; break;
          case 'stealBonus': v += on(S, 'spy') ? n * T * 0.15 : 0; break;
          case 'walls': v += fightOn(S) ? n * 0.6 : 0; break;
          case 'captureImmune': v += on(S, 'sieges') || on(S, 'spy') ? 4 : 0; break; // захват и шпион-вымогатель
          case 'siegeWinGold': v += on(S, 'sieges') ? n * T * 0.1 : 0; break;
          case 'tribute': { const xs = opps(S, p).map(o => (prod(S, o).war < prod(S, p).war + (pr.war || 0) ? 0.85 : 0.25)); v += n * T * (R.oneRival === false ? xs.reduce((a, b) => a + b, 0) : 1 - xs.reduce((a, x) => a * (1 - x), 1)); break; }
          case 'timedPlotBonus': v += on(S, 'plots') ? n * T * 0.15 : 0; break;
          case 'plotSpread': case 'plotThird': v += on(S, 'plots') ? n * T * 0.25 : 0; break;
          case 'seatGold': v += on(S, 'seats') ? n * T * 0.12 : 0; break;
          case 'seatFromDiscard': v += on(S, 'seats') ? T * 0.4 : 0; break;
          case 'twoFaiths': v += on(S, 'faith') ? (faithsOf(S, p).length ? T * 0.6 : 2) : 0; break;
          case 'rerollOne': v += n * T * 0.35; break;
          case 'doubleDraw': v += n * T * (this.mode(S, p) === 2 ? 1 / 6 : 0.03) * 1.2; break;
          case 'peek': v += T * 0.5; break;
          case 'raidSym': v += n * (est('raid').length + 0.5) / (m.raidPer || 1) * (1.2 + this.symNeed(S, p, 'war') * 0.9 * symWorth(S, p)); break; // v10.26: Бьорн — за каждые 2 Набега
          case 'raidPer': break;
          case 'riteTwice': v += on(S, 'faith') ? (faithsOf(S, p).length ? T * 0.8 : 0.6) : 0; break;
          case 'candleGold': v += n * T * (prod(S, p).faith + 0.3); break;
          case 'estateGold': v += n * T * (Math.floor(p.estates.filter(e => !e.ruined && !ES(e).bad).length / 2) + 0.3); break;
          case 'dreamPeek': v += T * 0.3; break;
          // v10.21 — новые знамёна
          case 'riteGold': v += on(S, 'faith') ? n * T * (faithsOf(S, p).length ? 0.9 : 0.35) : 0; break;
          case 'riteExtra': v += on(S, 'faith') ? (faithsOf(S, p).length ? T * 0.6 : 0.5) : 0; break;
          case 'peekTop': v += T * 0.25; break;
          case 'darkGuard': v += on(S, 'bad') ? n * 0.6 : 0; break;
          case 'darkSpy': v += on(S, 'bad') ? n * (0.5 + T * 0.08) : 0; break;
          case 'darkWinGold': v += on(S, 'bad') ? n * T * 0.15 : 0; break;
          case 'loan': v += T * 0.35; break;
          case 'defendGold': v += fightOn(S) ? n * T * 0.12 : 0; break;
          case 'sinFee': v += on(S, 'sins') ? n * 1.5 : 0; break;
          case 'markGold': v += on(S, 'faith') ? n * (faithsOf(S, p).length ? 4 : 2) : 0; break;
          case 'schemeKeep': v += on(S, 'bad') ? 2 : 0; break;
          case 'cycle': v += T * 0.5; break;
          case 'cycleTrash': v += T * 0.25; break; // 11.2: Беглый монах — карта уходит из игры
          case 'plotTwice': v += on(S, 'plots') ? n * T * 0.9 : 0; break; // Кардинал Амбруаз
          case 'retireMore': v += n * T * 0.8; break; // Евфросиния: вторая Отставка
          case 'ruinedGold': v += on(S, 'sieges') ? n * T * 0.08 * opps(S, p).length : 0; break; // Епископ Анно
          case 'defense': v += on(S, 'sieges') ? n * 0.6 + n * T * 0.05 : 0; break;
          case 'idleGold': v += n * T * 0.2; break; // Пилигрим: ход без покупок и найма
          case 'idleDraw': v += n * T * 0.25; break;
          case 'freePurge': v += on(S, 'bad') ? (p.estates.some(e => ES(e).bad) ? 4 : 1.5) + T * 0.1 : 0; break;
          case 'siegeLossFee': v -= on(S, 'sieges') ? n * T * 0.05 : 0; break;
          case 'sinGold': v += on(S, 'sins') ? n * T * (sinsOf(p).length + 0.3) : 0; break;
          case 'pureGold': v += on(S, 'sins') ? n * T * (sinsOf(p).length ? 0.3 : 0.9) : 0; break; // 11.11: Элиан — золото, пока нет греха
          case 'pureDraw': v += on(S, 'sins') ? n * T * this.avgPower(S, p) * (sinsOf(p).length ? 0.3 : 0.9) : 0; break;
          case 'ritualLess': case 'ritualCheap': v += on(S, 'faith') ? (faithsOf(S, p).length ? 3 : 1) * (k === 'ritualLess' ? 1 : 0.5) : 0; break; // 11.4: ритуал легче
          case 'cleanCapture': v += on(S, 'sieges') ? 2.5 : 0; break;
          case 'sinDouble': { // Морвена (v10.30): наказания всех грехов — вдвое; выгодно, когда грешат соперники, а не мы
            if (!on(S, 'faith')) break;
            const pen = (q) => sinsOf(q).reduce((t, id) => { const k = D.COURT[id].sin; return t + (k === 'sloth' ? 0 : this.sinPen(S, q, k)); }, 0);
            v += Math.max(-3, (opps(S, p).reduce((t, o) => t + pen(o), 0) - 1.5 * pen(p)) * T * 0.5) + 0.5; break;
          }
          case 'curseSure': v += on(S, 'bad') ? T * 0.3 + 2 : 0; break;
          case 'curseIncome': v += on(S, 'bad') ? n * T * (opps(S, p).reduce((t, o) => t + o.estates.filter(e => ES(e).bad && e.by === p.i).length, 0) + 0.3) : 0; break;
          case 'marketSwap': v += T * 0.6; break;
          case 'freeSiege': v += on(S, 'sieges') ? T * 0.9 : 0; break;
          case 'sinTax': v += on(S, 'sins') ? n * T * (opps(S, p).reduce((t, o) => t + sinsOf(o).length, 0) + 0.3) * 0.9 : 0; break;
          case 'deposit': v += Math.max(0, T * (T - 3) / 2) * 0.8 + (p.deposit || 0) * T; break; // Эльвира: вклад растёт на 1🪙 в ход, доход — весь вклад
          case 'delist': v += T * 0.8; break; // Северин: снять с торгов то, что нужно сопернику
          case 'sinSafe': v += on(S, 'sins') ? (sinsOf(p).length ? 6 : 2) : 0; break;
          // 11.4: свойства вер и чудеса
          case 'landDawn': case 'craftDawn': { const t = k === 'landDawn' ? 'land' : 'craft'; v += n * T * est(t).reduce((u, e) => u + estateIncome(S, p, ES(e), pm, e) + (e.up || 0), 0) * 0.9; break; }
          case 'landDouble': case 'craftDouble': { const t = k === 'landDouble' ? 'land' : 'craft'; v += T * est(t).reduce((u, e) => { const d = ES(e); return u + (estateIncome(S, p, d, pm, e) + (e.up || 0)) * (pOwn(d.n) + (t === 'land' && R.landNeighbor === false ? pOth(d.n) : 0)); }, 0); break; }
          case 'sinNoPen': v += on(S, 'sins') ? 2 + sinsOf(p).reduce((u, id) => u + Math.max(0, this.sinPen(S, p, D.COURT[id].sin)), 0) * 0.5 : 0; break;
          case 'sinPlayGold': v += on(S, 'sins') ? n * T * (sinsOf(p).length * 0.3 + 0.1) : 0; break;
          case 'sinFree': v += on(S, 'sins') ? 2 + T * 0.2 : 0; break;
          case 'bedaGold': v += on(S, 'bad') ? n * T * 0.25 * opps(S, p).length : 0; break;
          case 'bedaWard': v += on(S, 'bad') ? T * 0.5 : 0; break;
          case 'bedaRedirect': v += on(S, 'bad') ? T * (0.7 + n * 0.25) : 0; break;
          case 'bedaImmune': v += on(S, 'bad') ? T * 0.9 : 0; break;
          case 'hexRuin': v += T * 2 * this.zs(S); break;
          case 'fairAny': v += n * T * 1.5; break;
          case 'borrow': v += n * T * 1.4; break;
          case 'goalMinus': v += 14 + 2 * T; break;
          default: v += 1;
        }
      }
      for (const s of SYMS) if (pr[s]) { v += pr[s] * (1.2 + this.symNeed(S, p, s) * 0.9 * symWorth(S, p)) + this.symRule(S, p, s, pr[s]); if (pm['symIncome_' + s]) v += pr[s] * T * 0.5; }
      return v;
    },
    // выгода посадить карту: ценность места минус худший нынешний придворный (если мест нет); now — ещё и минус розыгрыш сейчас
    seatGain(S, p, id, later) {
      const max = seatMax(S, p) + ((((D.COURT[id] && D.COURT[id].seat) || {}).mods || {}).seatSlots || 0); // скобки: без них у всех, кроме Камергера, выходило 0 мест
      if (!seatMax(S, p) || !canSeat(S, id)) return -Infinity;
      const lose = (p.seats || []).length >= max ? Math.min(...p.seats.map(x => this.seatWorth(S, p, x))) : 0;
      return this.seatWorth(S, p, id) - lose - (later ? 0 : this.power(S, p, id, this.avgPower(S, p)));
    },
    // посадить ко двору выгодные карты из руки (до розыгрыша)
    async seatPhase(S, p) {
      if (!seatMax(S, p)) return;
      for (let g = 0; g < 3; g++) {
        let bi = -1, bv = 0.5;
        p.hand.forEach((id, i) => { if (!canSeat(S, id)) return; const v = this.seatGain(S, p, id) + (p.skill === 'novice' ? rnd(S) * 4 - 2 : 0); if (v > bv) { bv = v; bi = i; } });
        if (bi < 0) break;
        if (!await seat(S, p, bi)) break;
        await pause(S, 'play');
      }
      if ((mods(S, p).seatFromDiscard || 0) > 0 && !p.turn.discardSeated && S.players[S.cur] === p) {
        let bid = null, bv = 0.8;
        for (const id of new Set(p.discard)) { if (!canSeat(S, id)) continue; const v = this.seatGain(S, p, id, true); if (v > bv) { bv = v; bid = id; } }
        if (bid) { await seatFromDiscard(S, p, bid); await pause(S, 'play'); }
      }
    },
    bestPurchase(S, p, maxPrice = Infinity, only = null) {
      const opts = [];
      for (const id of BASIC_IDS) if (cardOn(S, 'estate', id) && basicLeft(S, id) > 0) opts.push({ src: 'basic', key: id, id, estate: true });
      S.estateRow.forEach((id, k) => opts.push({ src: 'estate', key: k, id, estate: true }));
      (S.holdRow || []).forEach((id, k) => opts.push({ src: 'hold', key: k, id, estate: true }));
      S.courtRow.forEach((id, k) => opts.push({ src: 'court', key: k, id, estate: false }));
      if (mods(S, p).deckTop) { const te = deckTopOf(S.estateDeck), tc = deckTopOf(S.courtDeck); if (te) opts.push({ src: 'estateTop', key: -1, id: te, estate: true }); if (tc) opts.push({ src: 'courtTop', key: -1, id: tc, estate: false }); } // «Ясновидение»
      for (let k = opts.length - 1; k >= 0; k--) if (oathBuy(S, p, opts[k].src === 'courtTop' ? 'court' : opts[k].src, opts[k].id) || (opts[k].estate ? cursed(p, 'quarantine') : isCursed(p, 'slander'))) opts.splice(k, 1);
      for (let k = opts.length - 1; k >= 0; k--) if (!marketOk(S, p, opts[k])) opts.splice(k, 1); // 11.3: беды не покупаются, грех — только при условии
      const want = this.faithWant(S, p); // 11.4: условие веры, которую бот хочет принять
      let best = null, bs = 0.4;
      for (const o of opts) {
        if (only === 'estate' && !o.estate) continue;
        if ((only === 'land' || only === 'raid') && !(o.estate && D.ESTATES[o.id].t === only)) continue;
        if (only === 'court' && o.estate) continue;
        const def = o.estate ? D.ESTATES[o.id] : D.COURT[o.id];
        if (o.estate && !canOwnEstate(p, o.id)) continue;
        if (!o.estate && def.sin && this.ritualSoon(S, p)) continue; // грех закроет близкий ритуал — не сейчас (Алая Чаша, Целестин — можно)
        const price = marketPrice(S, p, def.cost, !o.estate);
        if (price > p.gold || def.cost > maxPrice) continue;
        if (maxPrice < Infinity && o.estate && mods(S, p).fairCourt) continue;
        let v = o.estate ? (def.bad ? this.plantEstateValue(S, p, o.id) : this.estateValue(S, p, o.id)) : def.sin ? this.sinValue(S, p, o.id) : this.courtValue(S, p, o.id);
        if (want && o.estate && !def.bad && want.k === 'est' && want.t === def.t) v += want.bonus; // 11.4: владение к условию веры
        if (want && !o.estate && !def.sin && ((want.k === 'role' && def.role === want.r) || want.k === 'cards')) v += want.bonus * (want.k === 'cards' ? 0.4 : 1);
        if (!o.estate && !def.sin && def.role && this.ritualRoleWant(S, p, def.role)) v += 1.2; // карта к ритуалу своей веры
        if (!o.estate && R.courtPair && !p.turn.courtPaid) {
          let b2 = 0;
          S.courtRow.forEach((id2, k2) => { if (k2 === o.key) return; const p2 = marketPrice(S, p, D.COURT[id2].cost, true); if (p2 + price > p.gold) return; b2 = Math.max(b2, this.courtValue(S, p, id2) - p2); });
          v += b2;
        }
        // богатому боту цена почти не важна: золото без дела не приносит знамён
        const pw = p.gold >= 30 ? 0.25 : p.gold >= 18 ? 0.6 : 1;
        const sc = v - price * pw + rnd(S) * (p.skill === 'novice' ? 5 : 0.6);
        if (sc > bs) { bs = sc; best = { ...o, price, score: sc }; }
      }
      return best;
    },
    okToSpend(S, p, price, market = true) {
      if (p.gold - price - (market ? this.toll(S, p, 'buyToll') : 0) < this.upkeepReserve(S, p)) return false; // 11.2: не тратить запас на содержание (11.16: и пошлину за покупку)
      const t = this.target(S, p);
      if (!t) return true;
      const need = t.cost.total;
      const inc = this.incomeEst(S, p);
      if (p.gold + inc >= need && p.gold - price + inc < need) return false;
      if (this.P(p).save === 2 && p.gold + 2 * inc >= need && p.gold - price + 2 * inc < need) return false;
      return true;
    },
    handGold(S, p) {
      let g = 0;
      for (const id of p.hand) {
        for (const [k, a, b, c] of D.COURT[id].fx) {
          if (k === 'gold') g += a;
          if (k === 'goldPerCraft') g += Math.min(CAP(b), a * p.estates.filter(e => ES(e).t === 'craft').length);
          if (k === 'goldPerRaid') g += Math.min(CAP(b), a * p.estates.filter(e => ES(e).t === 'raid').length);
          if (k === 'goldPerSym') g += Math.min(CAP(c), b * sym(S, p, a));
        }
      }
      return g;
    },
    wantPlot(S, p, id) {
      const c = D.COURT[id];
      if (!c.plot) return false;
      if (c.plotCard) return true; // 11.0: карта-замысел — её сила в замысле, разыгрывать её почти незачем
      const t = this.target(S, p);
      if (c.fx.some(op => op[0] === 'raze')) {
        const op = c.fx.find(x => x[0] === 'raze');
        const best = Math.max(0, ...targetsOf(S, p).map(o => razeOdds(S, p, o, op[1], op[3]).p));
        if (best < 0.45 / (this.P(p).aggro || 1)) return true;
      }
      if (c.fx.some(op => op[0] === 'siege')) {
        const best = Math.max(...opps(S, p).map(o => siegeOdds(S, p, o, c.fx.find(op => op[0] === 'siege')[1]).p));
        if (best < 0.45 / (this.P(p).aggro || 1)) return true;
      }
      if (c.fx.some(op => op[0] === 'spy')) {
        const ok = opps(S, p).some(o => spyInfo(S, p, o, c.fx.find(op => op[0] === 'spy')[1]).ok);
        if (!ok) return true;
      }
      const pg = mods(S, p).plotGold || 0;
      // 11.30: замысел — только если он ценнее розыгрыша сейчас (карта и её свита ролей); раньше Сова откладывала учёных
      // наугад, теряла свиту и добор — 25–35% в наборах с «Замыслами»
      const avg = this.avgPower(S, p), pv = this.fxVal(S, p, c.pfx || [], avg) * 0.85 + pg;
      if (pv < this.power(S, p, id, avg)) return false;
      if (!t) return rnd(S) < (0.4 + 0.2 * pg) * (this.P(p).plots || 1);
      const afford = p.gold + this.handGold(S, p) >= t.cost.total;
      if (afford && pg < 2) return false;
      return rnd(S) < (0.6 + 0.15 * pg) * (this.P(p).plots || 1);
    },
    orderIndex(S, p) {
      const pri = (id) => {
        const fx = D.COURT[id].fx;
        if (fx.some(op => op[0] === 'draw' || op[0] === 'drawPerSym' || op[0] === 'drawPerStage')) return 0;
        if (fx.some(op => op[0] === 'temp')) return 1;
        if (fx.some(op => op[0] === 'goldPerPlay' || op[0] === 'goldPerRole' || op[0] === 'perPlayed')) return 5; // Прайд, Сборщик податей — последним: +1🪙 за каждую сыгранную карту
        if (fx.some(op => ['siege', 'raze', 'spy', 'plant', 'forage', 'board'].includes(op[0]))) return 4;
        if (fx.some(op => op[0] === 'trash')) return 3;
        return 2;
      };
      // ставим вперёд карту роли, которая уже сыграна (свита)
      let bi = -1, bv = Infinity;
      p.hand.forEach((id, i) => {
        const c = D.COURT[id];
        if (oathPlay(S, p, id)) return;
        if (c.preRoll && p.turn.rolled) return; // Спячка: после броска не играется
        let v = pri(id);
        if (c.role && p.turn.roles[c.role] && c.ally) v -= 0.5;
        if (c.allyBy && R.botAllyByLast !== false) v += 0.9; // Сборщик — после Податей и других Купцов: так его свита сработает, а может и дважды
        if (v < bv) { bv = v; bi = i; }
      });
      return bi;
    },
    // обряд (11.4 — бесплатный): ценность эффекта сейчас
    riteValue(S, p, f) {
      const F = D.FAITHS[f], avg = this.avgPower(S, p);
      const est = (t) => p.estates.filter(e => !e.ruined && ES(e).t === t).length;
      let v = 0;
      for (const op of F.rite.fx) {
        const [k, a, b, cc] = op;
        if (k === 'gold') v += a;
        else if (k === 'draw') v += a * Math.max(1, avg) * 0.8;
        else if (k === 'temp') v += b * (this.symNeed(S, p, a) > 0 ? 1 : 0.25) + (a === 'war' && p.hand.some(id => D.COURT[id].fx.some(x => x[0] === 'siege' || x[0] === 'raze')) ? 1.5 * b : 0)
          + (a === 'int' && p.hand.some(id => D.COURT[id].fx.some(x => x[0] === 'spy')) ? 1.2 * b : 0) + (a === 'faith' ? 1.2 * b : 0);
        else if (k === 'goldPerLand') v += a * est('land');
        else if (k === 'goldPerCraft') v += a * est('craft');
        else if (k === 'goldPerSin') v += a * sinsOf(p).length;
        else if (k === 'landUp') v += p.estates.some(e => ES(e).t === 'land') ? a * 0.3 * this.horizon(S) : 0;
        else if (k === 'levy') v += a * opps(S, p).filter(o => o.gold > 0).length * this.zs(S);
        else if (k === 'reroll') v += p.turn.rolled ? 0 : 0.8 * a;
        else if (k === 'discount') v += p.turn.rolled ? a * 0.7 : a * 0.5;
        else if (k === 'stageGold') v += a * (faithActive(S, p) ? faithStage(S, p) : 0);
        else if (k === 'spy') v += 2.2 + (cc || 0) * 0.3;
        else if (k === 'trashGold') v += Math.min(a, p.hand.filter(id => id === 'tax' || D.COURT[id].bad || this.power(S, p, id, avg) < avg * 0.7).length) * (b + 0.8);
      }
      return v;
    },
    // ---------- ритуалы (11.4) ----------
    // ценность чуда до конца партии
    // ценность чуда — по тому, что останется после ритуала (5 самых дешёвых владений уходят: Земли под «Землю обетованную» могут уйти вместе с ними)
    miracleValue(S, p, id) {
      const c = ritualCost(S, p), keep = p.estates;
      const gone = new Set(ritualEstOpts(p).map(e => ({ uid: e.uid, v: Math.max(0, this.estateValue(S, p, e.id)) * (e.ruined ? 0.6 : 1) })).sort((x, y) => x.v - y.v).slice(0, c.estates).map(o => o.uid));
      p.estates = keep.filter(e => !gone.has(e.uid));
      try { return this.modValue(S, p, (RIT[id].miracle || {}).mods || {}, {}); } finally { p.estates = keep; }
    },
    // цена ритуала: 5 самых слабых подходящих карт (их розыгрыши до конца партии), 5 самых дешёвых владений, золото бедному
    ritualPrice(S, p, id) {
      const c = ritualCost(S, p), avg = this.avgPower(S, p), T = this.horizon(S);
      const plays = T * handSize(S, p) / Math.max(1, this.allCards(p).length);
      const cards = ritualCardOpts(S, p, id).map(o => ({ role: D.COURT[o.id].role, v: Math.max(0, this.power(S, p, o.id, avg)) })).sort((a, b) => a.v - b.v);
      let cv = 0;
      if (RIT[id].roles === 'distinct') { const seen = new Set(); for (const o of cards) if (!seen.has(o.role) && seen.size < c.cards) { seen.add(o.role); cv += o.v; } }
      else cv = cards.slice(0, c.cards).reduce((t, o) => t + o.v, 0);
      const ev = ritualEstOpts(p).map(e => Math.max(0, this.estateValue(S, p, e.id)) * (e.ruined ? 0.6 : 1)).sort((a, b) => a - b).slice(0, c.estates).reduce((t, v) => t + v, 0);
      return cv * plays * 0.8 + ev + c.alms * (1 + 0.6 * (this.zs(S) - 1)) * 1.15;
    },
    // близок ли ритуал своей веры, которому грех помешал бы (не брать грех)
    ritualSoon(S, p) {
      if (sinSafe(p)) return false;
      return ritualsOf(S, p).some(id => {
        if (sinOkFaith(RIT[id].faith) || faithDone(p, RIT[id].faith)) return false;
        const c = ritualCost(S, p);
        return ritualCardsHave(S, p, id) >= c.cards - 1 && ritualEstOpts(p).length >= c.estates - 1 && p.gold >= c.alms * 0.6;
      });
    },
    // нужна ли ещё карта этой роли к ритуалу своей веры
    ritualRoleWant(S, p, role) {
      return ritualsOf(S, p).some(id => !faithDone(p, RIT[id].faith) && D.RITUAL_ROLES(RIT[id]).includes(role) && ritualCardsHave(S, p, id) < ritualCost(S, p).cards
        && this.miracleValue(S, p, id) > 15);
    },
    async ritualPhase(S, p, when) {
      if (!on(S, 'faith') || !faithsOf(S, p).length || when !== 'post') return;
      for (const id of ritualsOf(S, p)) {
        if (ritualBlock(S, p, id)) continue;
        const gain = this.miracleValue(S, p, id), price = this.ritualPrice(S, p, id);
        if (gain * (this.P(p).rite || 1) <= price * (p.skill === 'novice' ? 1.25 : 1) + 2) continue; // 11.9: «Священник» охотнее идёт на ритуал
        const r = await doRitual(S, p, id);
        if (r && r.ok) await pause(S, 'play');
        if (S.winner !== null) return;
      }
    },
    // v10.21: действия знамён до броска — Евстафий (сбросить слабую карту и взять новую), Ортензия (обмен с рынком)
    async banPrePhase(S, p) {
      const avg = this.avgPower(S, p);
      // Банкирша Эльвира: 1🪙 во вклад — сразу, в начале хода: окупается за ход и дальше приносит каждый ход (покупки ниже сами оставят на содержание)
      if (!depositBlock(S, p) && this.horizon(S) >= 2) { depositGold(S, p); await pause(S, 'buy'); }
      if (!swapBlock(S, p)) {
        let hi = -1, hv = Infinity, ri = -1, rv = -Infinity;
        for (const k of swapHand(p)) { const v = this.power(S, p, p.hand[k], avg); if (v < hv) { hv = v; hi = k; } }
        for (const k of swapRow(S)) { const v = this.power(S, p, S.courtRow[k], avg); if (v > rv) { rv = v; ri = k; } }
        if (hi >= 0 && ri >= 0 && rv - hv > 1.2) { const r = await swapMarket(S, p, hi, ri); if (r.ok) await pause(S, 'play'); if (S.winner !== null) return; }
      }
      for (let g = 0; g < 3 && !cycleBlock(S, p); g++) { // 11.2: книжник и монах — до двух раз за ход
        let k0 = -1, v0 = Infinity;
        for (const k of handFree(p)) { const id = p.hand[k], v = id === 'tax' ? 0.3 : this.power(S, p, id, avg); if (v < v0) { v0 = v; k0 = k; } }
        if (!(k0 >= 0 && v0 < avg * 0.8)) break;
        const r = await cycleCard(S, p, k0); if (!r.ok) break; await pause(S, 'play'); if (S.winner !== null) return;
      }
    },
    // v10.21: перед действием — Климент (проклятие снять бесплатно), Клара (долг, если с ним хватает на нужное знамя)
    async banActPhase(S, p) {
      if (freePurgeOn(S, p)) { const pe = this.purgePick(S, p) || p.estates.find(e => ES(e).bad); if (pe && !purgeBlock(S, p, pe)) { const r = await purgeBad(S, p, pe.uid); if (r.ok) await pause(S, 'buy'); if (S.winner !== null) return; } }
      if (!loanBlock(S, p) && buysLeft(S, p) > 0) {
        const g = R.loanGold || 3, all = this.regOptions(S, p);
        const ok = (o, gold) => this.hireNet(S, p, o) <= gold - this.upkeepReserve(S, p, upkeepCost(p, o.id)) || (regCount(p) + 1 >= goal(S) && o.cost.total <= gold); // 11.16: как при найме — с запасом на содержание
        const now = all.filter(o => ok(o, p.gold)), more = all.filter(o => ok(o, p.gold + g));
        if (more.length > now.length && this.wantRecruit(S, p, more)) takeLoan(S, p);
      }
    },
    // 11.5, очередь 6: способность Дома — раз в ход, если стоит своих денег. До броска — то, что меняет бросок;
    // сразу после броска — добор карт (их ещё сыграть); остальное — после карт, перед покупками
    actStage(A) {
      if (A.when === 'pre' || A.fx.some(op => op[0] === 'reroll' || op[0] === 'sleep')) return 'pre';
      if (A.fx.some(op => ['draw', 'fetchOne', 'snatch', 'drawPerSym', 'drawPerStage', 'swapHand', 'temp'].includes(op[0]))) return 'early'; // значки — до карт: ими нападают и шпионят
      return 'late';
    },
    // чистая выгода способности Дома сейчас: эффекты минус цена. Скидки и действия — по тому, что на них купим
    actWorth(S, p) {
      const A = houseActOf(p);
      if (!A) return -Infinity;
      const avg = this.avgPower(S, p), g0 = p.gold, left = g0 - A.cost;
      const hasFx = (op) => p.hand.some(id => D.COURT[id] && !D.COURT[id].bad && D.COURT[id].fx.some(x => x[0] === op));
      let v = 0;
      for (const op of A.fx) {
        const [k, a, b] = op;
        if (k === 'discount' || k === 'buys' || k === 'fairCourt') {
          let bp = null;
          try { p.gold = left + (k === 'discount' ? a : 0); bp = this.bestPurchase(S, p, Infinity, k === 'fairCourt' ? 'court' : null); } finally { p.gold = g0; }
          if (k === 'discount') v += bp ? Math.min(a, bp.price) * 0.9 : 0.1;
          else { // +1 действие: вторая покупка или найм вдобавок к основному — если денег хватит на обе (11.9: «Ярмарка» — так же, но вторая покупка — только карта двора; раньше её ценность была урезана до 2,8🪙, и при цене 3🪙 бот ею не пользовался никогда)
            const t = this.target(S, p), main = t && t.cost.total <= left ? t.cost.total : bp ? bp.price : 0;
            let b2 = null; try { p.gold = left - main; b2 = main ? this.bestPurchase(S, p, Infinity, k === 'fairCourt' ? 'court' : null) : null; } finally { p.gold = g0; }
            v += b2 ? Math.min(b2.score + b2.price * 0.5, 7) : 0.2;
          }
        } else if (k === 'regDiscount') { const os = this.regOptions(S, p).filter(o => o.cost.total <= left + a); v += os.length && this.wantRecruit(S, p, os) ? a * 0.9 : 0.1; }
        else if (k === 'temp' && a === 'war') v += on(S, 'sieges') && (hasFx('siege') || hasFx('raze')) ? b * 1.1 : 0.15 * b;
        else if (k === 'temp' && a === 'int') v += spyOn(S) && hasFx('spy') ? b : 0.15 * b;
        else if (k === 'echo') { const last = playedOf(p).slice().reverse().find(id => D.COURT[id] && !D.COURT[id].bad && !(D.COURT[id].fx || []).some(x => x[0] === 'echo')); v += last ? this.power(S, p, last, avg) * 0.9 : 0; }
        else if (k === 'goldPerPlay') v += a * playedOf(p).length;
        else if (k === 'goldPerRole') v += a * rolesPlayed(p);
        else v += this.fxVal(S, p, [op], avg);
      }
      return v - A.cost;
    },
    async actPhase(S, p, stage) {
      const A = houseActOf(p);
      if (!A || this.actStage(A) !== stage || houseActBlock(S, p)) return;
      if (p.skill === 'novice' && rnd(S) < 0.4) return;
      const net = this.actWorth(S, p);
      if (net < 0.4) return;
      if (net < 2 && !this.okToSpend(S, p, A.cost, false)) return; // не окупается сразу — не тратить отложенное на знамя
      const r = await houseAct(S, p);
      if (r.ok) await pause(S, 'play');
    },
    async ritePhase(S, p, pre = false) {
      // Тит: обряд можно провести дважды за ход — тогда второй круг; Иероним — ещё один. До броска — только обряды с перебросом
      for (let round = 0; round < 3; round++) for (const f of (p.faiths || []).slice()) {
        if (riteBlock(S, p, f) || (pre && !D.FAITHS[f].rite.fx.some(op => op[0] === 'reroll'))) continue;
        if (this.riteValue(S, p, f) + (mods(S, p).riteGold || 0) <= 0.1) continue; // 11.4: обряд бесплатный — проводим, если есть толк
        const r = await rite(S, p, f);
        if (r.ok) await pause(S, 'play');
        if (S.winner !== null) return;
      }
    },
    async faithPhase(S, p) {
      for (let g = 0; g < 2; g++) {
        const b = this.bestFaith(S, p, true);
        if (!b || (p.skill === 'novice' && rnd(S) < 0.3)) return;
        const r = await adoptFaith(S, p, b.f);
        if (!r.ok) return;
        await pause(S, 'play');
      }
    },
    // Отставка: убрать худшую карту руки (плохую карту, Подать, слабую), если колода от этого не станет слишком тонкой
    pickRetire(S, p) {
      if (R.retire === false || p.turn.retired || !p.hand.length || faithBan(S, p, 'no_retire')) return -1;
      const all = this.allCards(p).length;
      const avg = this.avgPower(S, p);
      let bi = -1, bv = Infinity;
      p.hand.forEach((id, i) => { const c = D.COURT[id]; const v = c.bad ? -10 : this.power(S, p, id, avg) + (c.sig ? 3 : 0); if (v < bv) { bv = v; bi = i; } });
      if (bi < 0) return -1;
      // 11.0: Отставка — сбросить одну, взять две: почти всегда выгодно, если есть что брать
      if (R.retireTo === 'discard') return p.deck.length + p.discard.length > 0 ? bi : -1;
      const c = D.COURT[p.hand[bi]];
      if (c.bad) { const ch = Math.max(0, ...targetsOf(S, p).map(o => spyInfo(S, p, o, 1).p)); return faithBan(S, p, 'spy') || ch < 0.4 ? bi : -1; }
      if (all <= 7) return -1;
      return bv < avg * 0.8 ? bi : -1;
    },
    async fetchPhase(S, p) {
      if (fetchLeft(S, p) <= 0 || S.players[S.cur] !== p) return false;
      const pool = [...new Set(discardOf(p))];
      if (!pool.length) return false;
      const avg = this.avgPower(S, p); let bid = null, bv = -Infinity;
      for (const id of pool) { const v = this.power(S, p, id, avg) - (D.COURT[id].bad ? 20 : 0) - (oathPlay(S, p, id) ? 20 : 0); if (v > bv) { bv = v; bid = id; } }
      if (!bid || bv <= 0) return false;
      return await fetchCard(S, p, bid);
    },
    async takeTurn(S, p) {
      await pause(S, 'start');
      // Отец Климент (11.3): грех из руки — из игры (раз в ход, без действия)
      if (!sinPurgeBlock(S, p)) { const r = sinPurge(S, p); if (r.ok) await pause(S, 'play'); if (S.winner !== null) return; }
      for (let g = 0; g < 2; g++) { const k = this.pickRetire(S, p); if (k < 0 || !(await retire(S, p, k))) break; await pause(S, 'play'); } // 11.2: Евфросиния — вторая Отставка
      await this.banPrePhase(S, p);
      if (S.winner !== null) return;
      await this.faithPhase(S, p);
      await this.ritualPhase(S, p, 'pre');
      if (S.winner !== null) return;
      await this.seatPhase(S, p);
      let guard = 0;
      while (guard++ < 20) {
        const idx = p.hand.findIndex(id => !D.COURT[id].bad && !oathPlay(S, p, id) && D.COURT[id].fx.some(op => op[0] === 'draw' || op[0] === 'reroll'));
        if (idx < 0) break;
        const id = p.hand[idx];
        if (D.COURT[id].plot === 'timed' && p.plots.length < plotSlots(S, p) && rnd(S) < 0.25) await play(S, p, idx, { plot: true });
        else await play(S, p, idx);
        await pause(S, 'play');
        if (S.winner !== null) return;
      }
      // v10.22: Спячка — только до броска: верные 2🪙 за Землю против ожидаемого броска
      { const k = p.hand.findIndex(id => D.COURT[id].preRoll && !oathPlay(S, p, id));
        if (k >= 0) { const c = D.COURT[p.hand[k]], op = c.fx.find(x => x[0] === 'sleep'); const lands = p.estates.filter(e => !e.ruined && ES(e).t === 'land' && !ES(e).bad).length;
          if (op && op[1] * lands > this.rollEV(S, p, this.diceCount(S, p)) + 0.8) { await play(S, p, k); await pause(S, 'play'); if (S.winner !== null) return; } } }
      await this.actPhase(S, p, 'pre');
      if (S.winner !== null) return;
      await this.ritePhase(S, p, true);
      if (S.winner !== null) return;
      await roll(S, p, this.diceCount(S, p));
      await pause(S, 'roll');
      if (S.winner !== null) return;
      await this.seatPhase(S, p);
      await this.ritePhase(S, p);
      await this.actPhase(S, p, 'early');
      if (S.winner !== null) return;
      let plotted = 0; guard = 0;
      while (guard++ < 30) {
        let idx = p.hand.length ? this.orderIndex(S, p) : -1;
        // рука сыграна — Святой Аврелий и др.: вернуть лучшую карту из сброса (можно сыгранную в этот ход) и сыграть ещё раз
        if (idx < 0) { if (!(await this.fetchPhase(S, p))) break; idx = this.orderIndex(S, p); if (idx < 0) break; }
        const id = p.hand[idx]; const c = D.COURT[id];
        if (c.plot && plotted < 1 + ((mods(S, p).plotGold || 0) >= 2 ? 1 : 0) + ((this.P(p).plots || 1) > 1 ? 1 : 0) && p.plots.length < plotSlots(S, p) && this.wantPlot(S, p, id)) {
          await play(S, p, idx, { plot: true }); plotted++;
        } else await play(S, p, idx);
        await pause(S, 'play');
        if (S.winner !== null) return;
      }
      await this.faithPhase(S, p); // свечи «до конца хода» с карт двора могли открыть веру
      await this.ritePhase(S, p);
      await this.ritualPhase(S, p, 'post');
      if (S.winner !== null) return;
      await this.actPhase(S, p, 'late');
      if (S.winner !== null) return;
      await this.banActPhase(S, p);
      if (S.winner !== null) return;
      // одно действие за ход (или больше с бонусами): знамя ИЛИ покупка
      guard = 0;
      if (SKILL[p.skill] && SKILL[p.skill].k && !S.sim) {
        while (buysLeft(S, p) > 0 && guard++ < 4) {
          const ch = await this.lookahead(S, p, SKILL[p.skill]);
          if (!ch || ch.type === 'pass') break;
          const r = ch.type === 'build' ? await hire(S, p, ch.id) : await buy(S, p, ch.src, ch.key);
          await pause(S, ch.type === 'build' ? 'build' : 'buy');
          if (S.winner !== null) return;
          if (!r.ok) break;
          if (ch.type === 'buy' && ch.src === 'court' && mods(S, p).courtToHand) {
            const bid = S.lastBought || null; const idx = bid ? p.hand.lastIndexOf(bid) : -1;
            if (idx >= 0 && canSeat(S, bid) && this.seatGain(S, p, bid) > 1) await seat(S, p, idx); else if (idx >= 0 && !D.COURT[bid].fx.some(op => op[0] === 'reroll')) { await play(S, p, idx); if (S.winner !== null) return; }
          }
        }
        guard = 99;
      }
      if (R.splitActions && hireFree(S, p) && S.winner === null) {
        const aff = this.regOptions(S, p).filter(o => this.hireNet(S, p, o) <= p.gold - this.upkeepReserve(S, p, upkeepCost(p, o.id)) || (regCount(p) + 1 >= goal(S) && o.cost.total <= p.gold));
        if (aff.length && this.wantRecruit(S, p, aff)) { const pick = this.pickBuild(S, p, aff); const r = await hire(S, p, pick.id); await pause(S, 'build'); if (S.winner !== null) return; }
      }
      while (buysLeft(S, p) > 0 && guard++ < 4) {
        const aff = this.regOptions(S, p).filter(o => this.hireNet(S, p, o) <= p.gold - this.upkeepReserve(S, p, upkeepCost(p, o.id)) || (regCount(p) + 1 >= goal(S) && o.cost.total <= p.gold)); // 11.2: запас на содержание (последнее знамя — без запаса)
        if (aff.length && this.wantRecruit(S, p, aff)) {
          const pick = this.pickBuild(S, p, aff);
          const r = await hire(S, p, pick.id);
          await pause(S, 'build');
          if (S.winner !== null) return;
          if (r.ok) continue;
        }
        { const w = this.wandPick(S, p); const bp = w && this.bestPurchase(S, p); // 11.2: странник — если выгоднее лучшей покупки
          if (w && (!bp || w.score >= Math.max(4, 0.5 * bp.score)) && (!this.target(S, p) || this.okToSpend(S, p, w.cost.total, false))) { const r = await hire(S, p, w.id); await pause(S, 'build'); if (S.winner !== null) return; if (r.ok) continue; } }
        { const pe = this.purgePick(S, p); if (pe && (freePurgeOn(S, p) || p.gold - (R.purgeCost || 2) >= Math.max(2, this.upkeepReserve(S, p)))) { const r = await purgeBad(S, p, pe.uid); await pause(S, 'buy'); if (S.winner !== null) return; if (r.ok) continue; } }
        const best = this.bestPurchase(S, p);
        if (!best) break;
        if (!this.okToSpend(S, p, best.price, this.paysToll(best))) break;
        const r = await buy(S, p, best.src, best.key);
        if (!r.ok) break;
        await pause(S, 'buy');
        // Дом Льва: купленная карта двора сразу в руке — сыграть её в этот же ход
        if (best.src === 'court' && mods(S, p).courtToHand) {
          const bid = S.lastBought || null;
          const idx = bid ? p.hand.lastIndexOf(bid) : -1;
          if (idx >= 0 && canSeat(S, bid) && this.seatGain(S, p, bid) > 1) await seat(S, p, idx); else if (idx >= 0 && !D.COURT[bid].fx.some(op => op[0] === 'reroll')) { await play(S, p, idx); if (S.winner !== null) return; }
        }
      }
      if (on(S, 'sins') && S.winner === null) { // грехи (v10.30; очередь 12 — свой модуль) — без действия: после покупок берём выгодные
        for (let g2 = 0; g2 < 7; g2++) {
          const k = S.courtRow.findIndex(id => D.COURT[id].sin && !this.ritualSoon(S, p) && sinTake(S, p, D.COURT[id].sin) && this.sinValue(S, p, id) > 1.5 + rnd(S));
          if (k < 0) break; const r = await buy(S, p, 'court', k); if (!r.ok) break; await pause(S, 'buy'); if (S.winner !== null) return;
        }
      }
      if ((p.turn.catchupHire || 0) > 0 && buysLeft(S, p) <= 0 && S.winner === null) {
        const aff = this.regOptions(S, p).filter(o => this.hireNet(S, p, o) <= p.gold - this.upkeepReserve(S, p, upkeepCost(p, o.id)) && (!R.catchupTier || D.BAN[o.id].tier === R.catchupTier));
        if (aff.length) { const pick = this.pickBuild(S, p, aff); const r = await hire(S, p, pick.id); await pause(S, 'build'); if (S.winner !== null) return; }
      }
      if (extraOn(S, p) && S.winner === null && buysLeft(S, p) <= 0 && canBuyAction(S, p) && p.skill !== 'novice') {
        const X = extraCost(S, p);
        const aff = R.extraMarketOnly ? [] : this.regOptions(S, p).filter(o => this.hireNet(S, p, o) + X <= p.gold - this.upkeepReserve(S, p, upkeepCost(p, o.id)) || (regCount(p) + 1 >= goal(S) && o.cost.total + X <= p.gold)); // 11.2: и тут запас на содержание
        let did = false;
        if (aff.length) {
          const pick = this.pickBuild(S, p, aff);
          if (pick && (p.gold - X - pick.cost.total >= 0) && (regCount(p) >= 2 || p.gold - X - pick.cost.total >= 4) && this.wantRecruit(S, p, aff)) { // 11.16: как и в основное действие — раз выгоднее вложиться, не нанимать и за 10🪙
            const r0 = buyAction(S, p);
            if (r0.ok) { const r = await hire(S, p, pick.id); await pause(S, 'build'); did = r.ok; if (S.winner !== null) return; }
          }
        }
        if (!did && !p.turn.extraBought && p.gold >= X + (R.extraMarketOnly ? 6 : 14)) {
          const best = this.bestPurchase(S, p, p.gold - X);
          if (best && best.score > X + 2 && this.okToSpend(S, p, best.price + X, this.paysToll(best))) { const r0 = buyAction(S, p); if (r0.ok) { const r = await buy(S, p, best.src, best.key); if (r.ok) await pause(S, 'buy'); } }
        }
      }
      if ((mods(S, p).freeBasic || 0) && !p.turn.basicUsed) {
        let bid = null, bsc = -0.5;
        for (const id of BASIC_IDS) { if (basicLeft(S, id) <= 0) continue; const pr = marketPrice(S, p, D.ESTATES[id].cost); if (pr > p.gold || !this.okToSpend(S, p, pr)) continue; const sc = this.estateValue(S, p, id) - pr; if (sc > bsc) { bsc = sc; bid = id; } }
        if (bid) { const r = await buy(S, p, 'basic', bid); if (r.ok) await pause(S, 'buy'); }
      }
      // 11.19: «Почта», чудо «Золотой век» — покупка без действия; наняв знамя первым действием, бот её терял
      if ((mods(S, p).fairAny || 0) > 0 && !p.turn.fairAnyUsed && S.winner === null) {
        const fb = this.bestPurchase(S, p);
        if (fb && this.okToSpend(S, p, fb.price, this.paysToll(fb))) { const r = await buy(S, p, fb.src, fb.key); if (r.ok) await pause(S, 'buy'); if (S.winner !== null) return; }
      }
      const fm = fairLimit(S, p);
      if (fm && !p.turn.cheapUsed) {
        const cb = this.bestPurchase(S, p, fm);
        if (cb && this.okToSpend(S, p, cb.price, this.paysToll(cb))) { const r = await buy(S, p, cb.src, cb.key); if (r.ok) await pause(S, 'buy'); }
      }
      // «Ярмарка» с карт двора: купить карту двора, не тратя действие (пока есть такие покупки в этот ход)
      for (let g3 = 0; g3 < 4 && (p.turn.fairCourt || 0) > 0 && S.winner === null; g3++) {
        const cb = this.bestPurchase(S, p, Infinity, 'court');
        if (!cb || !this.okToSpend(S, p, cb.price, this.paysToll(cb))) break;
        const r = await buy(S, p, cb.src, cb.key); if (!r.ok) break; await pause(S, 'buy');
      }
      // 11.15: действие Старшины гильдии — только на покупку владения
      for (let g4 = 0; g4 < 4 && (p.turn.estateBuys || 0) > 0 && S.winner === null; g4++) {
        const eb = this.bestPurchase(S, p, Infinity, 'estate');
        if (!eb || !this.okToSpend(S, p, eb.price)) break;
        const r = await buy(S, p, eb.src, eb.key); if (!r.ok) break; await pause(S, 'buy');
      }
      // лорды: бесплатная покупка карты двора (Мартин) и владения (Леопольд)
      for (const [flag, used, isEst] of [['freeCourtBuy', 'freeCourtUsed', false], ['freeLandBuy', 'freeLandUsed', 'land'], ['freeRaidBuy', 'freeRaidUsed', 'raid'], ['freeEstateBuy', 'freeEstUsed', true]]) {
        if (!(mods(S, p)[flag] > 0) || p.turn[used] || S.winner !== null) continue;
        const cb = this.bestPurchase(S, p, Infinity, typeof isEst === 'string' ? isEst : isEst ? 'estate' : 'court');
        if (cb && this.okToSpend(S, p, cb.price, this.paysToll(cb))) { const r = await buy(S, p, cb.src, cb.key); if (r.ok) await pause(S, 'buy'); }
      }
      if (R.freeCourt || (R.courtPair && p.turn.courtPaid)) {
        let g2 = 0;
        while ((p.turn.courtBought || 0) < (R.freeCourt || 1) && g2++ < 3) {
          let bk = null, bs = 0;
          S.courtRow.forEach((id, k) => {
            const price = marketPrice(S, p, D.COURT[id].cost, true);
            if (D.COURT[id].sin || price > p.gold || !this.okToSpend(S, p, price)) return; // грех бесплатной покупкой не взять
            const sc = this.courtValue(S, p, id) - price + 1.5;
            if (sc > bs) { bs = sc; bk = k; }
          });
          if (bk === null) break;
          const r = await buy(S, p, 'court', bk);
          if (!r.ok) break;
          await pause(S, 'buy');
        }
      }
      // Регент Северин: в конце хода снять с торгов то, что нужнее всего следующему сопернику
      if (S.winner === null && !delistBlock(S, p)) {
        const nx = S.players[(p.i + 1) % S.players.length];
        for (let g = 0; g < 2 && nx !== p && !delistBlock(S, p); g++) {
          const best = this.bestPurchase(S, nx, nx.gold + 4);
          if (!best || !DELIST_ROWS.includes(best.src) || best.score < 2) break;
          const [row] = rowPair(S, best.src), id = row[best.key];
          const r = await delistCard(S, p, best.src, best.key, id); if (!r.ok) break; await pause(S, 'buy');
        }
      }
    },
    // варианты действия: знамёна по силам, покупки на рынке (лучшие по оценке) и «ничего»
    candidates(S, p, top) {
      const out = [{ type: 'pass' }];
      for (const o of this.banOptions(S, p)) if (o.cost.total <= p.gold) out.push({ type: 'build', id: o.id, h: 100 + this.banScore(S, p, o) });
      const opts = [];
      for (const id of BASIC_IDS) if (cardOn(S, 'estate', id) && basicLeft(S, id) > 0) opts.push({ src: 'basic', key: id, id, estate: true });
      S.estateRow.forEach((id, k) => opts.push({ src: 'estate', key: k, id, estate: true }));
      (S.holdRow || []).forEach((id, k) => opts.push({ src: 'hold', key: k, id, estate: true }));
      S.courtRow.forEach((id, k) => opts.push({ src: 'court', key: k, id, estate: false }));
      for (let k = opts.length - 1; k >= 0; k--) if (oathBuy(S, p, opts[k].src, opts[k].id) || (opts[k].estate ? cursed(p, 'quarantine') : isCursed(p, 'slander'))) opts.splice(k, 1);
      for (let k = opts.length - 1; k >= 0; k--) if (!marketOk(S, p, opts[k])) opts.splice(k, 1); // 11.3: беды не покупаются, грех — только при условии
      const buys = [];
      for (const o of opts) {
        const def = o.estate ? D.ESTATES[o.id] : D.COURT[o.id];
        if (o.estate && !canOwnEstate(p, o.id)) continue;
        const price = marketPrice(S, p, def.cost, !o.estate);
        if (price > p.gold) continue;
        const v = o.estate ? (def.bad ? this.plantEstateValue(S, p, o.id) : this.estateValue(S, p, o.id)) : def.sin ? this.sinValue(S, p, o.id) : this.courtValue(S, p, o.id);
        buys.push({ type: 'buy', src: o.src, key: o.key, id: o.id, h: v - price });
      }
      buys.sort((a, b) => b.h - a.h);
      const builds = out.filter(x => x.type === 'build').sort((a, b) => b.h - a.h).slice(0, top);
      return [out[0], ...builds, ...buys.slice(0, top)];
    },
    // оценка позиции для игрока i: знамёна, золото и будущий доход — против лучшего соперника
    score(S, i) {
      const W = SCORE_W; const val = (q) => (S.winner === q.i ? 1000 : 0) + regCount(q) * W.reg + q.gold * W.gold + this.incomeEst(S, q) * W.inc;
      const me = val(S.players[i]);
      return me - Math.max(...S.players.filter(q => q.i !== i).map(val));
    },
    async lookahead(S, p, cfg) {
      const cands = this.candidates(S, p, cfg.top);
      if (cands.length <= 1) return cands[0] || null;
      const strip = JSON.stringify(Object.assign({}, S, { log: [] }));
      const sum = cands.map(() => 0), cnt = cands.map(() => 0);
      const t0 = Date.now();
      // прикидки идут по кругу по всем вариантам; если время на ход вышло — останавливаемся (но не раньше двух кругов)
      for (let k = 0; k < cfg.k; k++) {
        for (let ci = 0; ci < cands.length; ci++) {
          const c = cands[ci];
          const C = JSON.parse(strip); C.sim = true;
          C.seed = (S.seed ^ (0x9E3779B1 * (k + 1))) | 0;
          for (const q of C.players) { q.isBot = true; q.skill = 'normal'; }
          const q = C.players[p.i];
          if (c.type === 'build') await hire(C, q, c.id);
          else if (c.type === 'buy') await buy(C, q, c.src, c.key);
          // остаток хода закрываем, дальше несколько кругов играют обычные боты
          q.turn.buysUsed = 99;
          await afterTurn(C, q);
          const stop = C.round + cfg.d;
          let g = 0;
          while (C.winner === null && C.round < stop && g++ < 60) await runTurn(C);
          sum[ci] += this.score(C, p.i); cnt[ci]++;
        }
        // в браузере даём странице перерисоваться между кругами прикидок
        if (typeof window !== 'undefined') await new Promise(r => setTimeout(r, 0));
        if (k >= 1 && cfg.ms && Date.now() - t0 > cfg.ms) break;
      }
      let best = null, bv = -Infinity;
      cands.forEach((c, ci) => { const v = sum[ci] / cnt[ci] + (c.type === 'pass' ? -0.5 : 0); if (v > bv) { bv = v; best = c; } });
      return best;
    },
    wantRecruit(S, p, aff) {
      if (p.skill === 'novice' && rnd(S) < 0.3) return false;
      // знамя почти всегда лучше; рано и при слабом доходе иногда выгоднее вложиться в доход
      const pick = this.pickBuild(S, p, aff);
      const P = this.P(p);
      if (P.recruit === 'eager') return true;
      // золота с запасом: узкое место — действия, а не деньги; копить дальше бессмысленно
      // 11.16 (аудит ботов): «запас» и «слабый доход» — в долях цены знамени (px). С прежними порогами при ценах ×3
      // бот нанимал всё, что по карману, и почти не вкладывался в доход — проигрывал такому же боту с порогами ×3 в 2 партиях из 3
      const k = this.px(), r = regCount(p);
      if (p.gold - pick.cost.total >= (6 + 2 * r) * k) return true;
      const best = this.bestPurchase(S, p);
      if (!best) return true;
      const inc = this.incomeEst(S, p);
      if (P.recruit === 'fast') return !(best.score > 9 + r && inc < (3 + r) * k);
      if (P.recruit === 'patient') return !(best.score > 3 + r && inc < (8 + 1.2 * r) * k);
      return !(best.score > 6 + r && inc < (5 + r) * k);
    },
    // 11.16: уровень цен знамён — 1 при ценах 11.14 (вассал в среднем 10🪙): под них подобраны пороги в золоте; с 11.15 — 3
    px() { const vs = Object.values(D.BAN).filter(b => b.tier === 'v'); return vs.length ? Math.max(1, vs.reduce((t, b) => t + b.cost, 0) / vs.length / 10) : 1; },
    plotNums(S, p, count, exclude) {
      const w = [];
      for (let k = 1; k <= 12; k++) { if (exclude && exclude.includes(k)) continue; let s = 0; for (const q of S.players) s += this.pNum(S, q, k); w.push({ k, s: s + rnd(S) * 0.01 }); }
      w.sort((x, y) => y.s - x.s);
      return w.slice(0, count).map(x => x.k);
    },
    // кого бить: того, кто ближе к победе (знамёна + запас золота); за столом из 3–4 — особенно лидера
    leaderBias(S, p, o) {
      const sc = (q) => regCount(q) + q.gold / (12 * this.px()); // 11.16: золото — в долях цены знамени
      let b = 1 + 0.25 * (sc(o) - sc(p));
      if (S.players.length > 2 && R.leaderFocus !== false) { const top = Math.max(...opps(S, p).map(sc)); if (sc(o) >= top) b += (R.leaderFocusW != null ? R.leaderFocusW : 0.35); }
      return clamp(b, 0.6, 2.2);
    },
    estateWorth(S, p, e) { const d = ES(e); return d.cost * 1.3 + (d.sym ? 2 : 0); },
    plantEstateValue(S, p, id) {
      const d = ES(id), T = this.horizon(S), k = 1 / Math.max(1, S.players.length - 1);
      if (faithBan(S, p, 'spy')) return -5;
      let best = 0;
      for (const o of targetsOf(S, p)) {
        const h = this.curseRound(S, o, d.bad);
        if (h <= 0) continue;
        const purged = h * T > 5.5; // снимет, как только сможет: вред — пара кругов и его 2🪙 с действием
        const dmg = (purged ? h * Math.min(T, 2.5) + 3.5 : h * T) * (d.bad === 'tax' ? 1 + k : k); // Мытарь: его доход Ремёсел — нам
        best = Math.max(best, spyInfo(S, p, o, R.plantSpy || 3).p * dmg * this.leaderBias(S, p, o));
      }
      return best * this.PRANK.curse;
    },
    // v10.14, решение владельца: боты охотнее на пакости — проклятия ценят в 2,5 раза выше, козням +3 к оценке.
    // Парные партии (те же Дома и кубики): «охотный» бот выиграл 48 из 100 у прежнего — сила та же; проклятий в партии ~в 2,5 раза больше, сыгранных козней ~в 3
    PRANK: { curse: 2.5, scheme: 3 },
    // разрушение: соперник теряет владение (нам — только его потеря; в дуэли это весь выигрыш)
    razeSwing(S, a, t, maxCost, flag) {
      if (R.siegeRuin) return this.ruinSwing(S, a, t).v; // 11.0: орудия тоже оставляют руины
      const el = destroyable(S, t, maxCost, flag);
      const k = 1 / Math.max(1, S.players.length - 1);
      if (!el.length) return 0;
      if (this._ls) return Math.max(...el.map(e => ES(e).cost)) * 1.2 * k;
      this._ls = true;
      try { return Math.max(...el.map(e => this.estateValue(S, t, e.id))) * k * this.leaderBias(S, a, t); } finally { this._ls = false; }
    },
    // ценность новых шпионских действий для нападающего (в золоте, с учётом вреда сопернику)
    spyLoot(S, a, t, kind, n) {
      const k = 1 / Math.max(1, S.players.length - 1), steal = (x) => Math.min(x + (mods(S, a).stealBonus || 0), Math.max(2, t.gold)) * this.zs(S);
      const avgA = 1.2, avgT = 1.2;
      switch (kind) {
        case 'grab': return t.discard.length ? 1.5 + 1.2 * k : 0;
        case 'burn': return t.discard.length ? Math.min(n, t.discard.length) * 1.1 * k : 0;
        // 11.16 (аудит ботов): вассал и потерянный ход найма — в долях цены знамени (px): при ценах ×3 откуп от Куртизанки
        // за 15🪙 казался дороже потери (6), и бот с 200🪙 ходами не мог нанять
        case 'poach': { const pr = (id) => (R.poachHalf ? Math.ceil(D.BAN[id].cost / 2) : D.BAN[id].cost); const ok = a.vassals.length < needOf(S, 'v') && t.vassals.some(id => pr(id) <= a.gold); return ok ? (R.poachHalf ? 10 * k + 6 : 8 * k + 4) * this.px() : 0; }
        case 'lock': { const ids = TIERS.filter(tr => tierList(t, tr).length < needOf(S, tr)).flatMap(tr => rowOf(S, tr) || []); const cheap = Math.min(...ids.map(id => banCost(S, t, id).total), Infinity); return t.gold + 4 >= cheap ? (5 * k + 1) * this.px() : 1.5 * k; }
        case 'tax': return Math.min(t.gold, regCount(t) * n) * k * 1.1;
        case 'distract': return t.lords.length ? 4 * k : 0;
        case 'riot': return upkeepList(t).length ? n * k * 1.4 : 0;
        case 'sabotage': return t.plots.length ? 3 * this.zs(S) : on(S, 'seats') && (t.seats || []).length ? 1.5 : 0;
        case 'arson': return Math.min(n, Math.max(1, t.gold)) * k * 1.1;
        case 'denounce': return Math.min(n, t.hand.length) * 1.4 * k;
        case 'slander': return 2 * k + 0.5;
        case 'handCard': return t.hand.length ? 2.1 * this.zs(S) * 0.7 : 0; // Шёпот розы (v10.22); без avgPower — иначе круг power → spyLoot → avgPower → power
        case 'feast': return (Math.min(1, t.hand.length) * 1.4 + Math.min(n, t.gold)) * k;
      }
      return steal(n || 2);
    },
    // захват владения: нападающий получает его ценность, жертва теряет свою (в дуэли это весь выигрыш соперника).
    // Если жертва может откупиться (R.ransom), размах ограничен ценой владения: плюс вам, минус ей.
    // 11.0: выгода удачной осады — золото из кошелька соперника и его владение в руинах (до отстройки)
    ruinSwing(S, a, t) {
      const k = 1 / Math.max(1, S.players.length - 1);
      const gold = Math.min((R.siegeGold || 0) + ((a.turn && a.turn.siegeGold) || 0) + (mods(S, a).siegeLoot || 0), t.gold);
      const el = capturable(S, t, a);
      let best = el.length ? el[0].uid : null, bv = 0;
      if (!this._ls) { this._ls = true; try { for (const e of el) { const v = this.estateValue(S, t, e.id) * k * 0.5; if (v > bv) { bv = v; best = e.uid; } } } finally { this._ls = false; } }
      else if (el.length) bv = Math.max(...el.map(e => ES(e).cost)) * 0.4 * k;
      return { v: gold * (1 + k) + bv, uid: best };
    },
    siegeSwing(S, a, t) { return R.siegeRuin ? this.ruinSwing(S, a, t) : this.lootSwing(S, a, t, R.siegeLoot, R.siegeRansom); },
    lootSwing(S, a, t, maxCost, ransom) {
      const el = takeable(S, t, a, maxCost); // аудит: отнять владение — с пределом цены (Вымогатель, Гнев); было capturable — в 11.0 без предела
      const k = 1 / Math.max(1, S.players.length - 1);
      if (!el.length) return { v: 0, uid: null }; // брать нечего — ничего
      if (this._ls) return { v: Math.max(...el.map(e => ES(e).cost)) * 1.3 * (1 + k), uid: el[0].uid };
      this._ls = true;
      let best = el[0].uid, bv = -1; const seen = {};
      try {
        for (const e of el) {
          let v = seen[e.id];
          if (v == null) {
            v = this.estateValue(S, a, e.id) * 0.8 + this.estateValue(S, t, e.id) * k;
            if (ransom) { const c = ES(e).cost; if (t.gold >= c) v = Math.min(v, c * (1 + k) + 0.5); }
            seen[e.id] = v;
          }
          if (v > bv) { bv = v; best = e.uid; }
        }
      } finally { this._ls = false; }
      return { v: bv, uid: best };
    },
    decide(S, p, q) {
      switch (q.type) {
        case 'disc': { // 11.7: открытие — самое ценное до конца партии
          let best = q.options[0], bv = -1e9;
          for (const id of q.options) { const v = this.modValue(S, p, D.DISC[id].mods || {}, {}); if (v > bv) { bv = v; best = id; } }
          return best;
        }
        case 'freeSiege': { // Вольфрада: нападать, если ожидаемая добыча больше риска отдать 3🪙
          let best = -1, bv = 0.5;
          for (const o of q.options) { const t = S.players[o.i]; const v = o.p * this.siegeSwing(S, p, t).v - (1 - o.p) * (q.fee || 3); if (o.loot && v > bv) { bv = v; best = o.i; } }
          return best;
        }
        case 'target': {
          // v10.26: шанс 0% у всех целей (например, 🧱+10 у Эдуарда или в Святое перемирие) — бот не нападает и не шпионит, как человек кнопкой «Не осаждать» / «Отказаться»
          if ((q.kind === 'siege' || q.kind === 'raze' || q.kind === 'spy') && q.options.length && q.options.every(o => o.p === 0)) return null;
          let best = null, bv = -Infinity;
          for (const o of q.options) {
            const t = S.players[o.i];
            let v;
            if (q.kind === 'siege') {
              v = o.p * this.siegeSwing(S, p, t).v;
            } else if (q.kind === 'raze') {
              v = o.p * this.razeSwing(S, p, t, q.maxCost, q.flag);
            } else if (q.kind === 'beda' || q.kind === 'hex') { // Лукреция (11.3): беду — лидеру по знамёнам, при равенстве — самому богатому
              v = regCount(t) * 10 + t.gold * 0.3 + t.estates.filter(e => !e.ruined).length;
            } else if (q.kind === 'plantEstate') {
              v = o.p * (0.5 + this.curseRound(S, t, ES(q.estate).bad));
            } else if (q.kind === 'wrath') {
              v = this.lootSwing(S, p, t, R.wrathLoot || 6, false).v;
            } else if (q.kind === 'lust') {
              const avg = this.avgPower(S, p); v = t.discard.filter(id => D.COURT[id] && !D.COURT[id].scheme && !D.COURT[id].sin && !D.COURT[id].rule).map(id => this.power(S, p, id, avg)).sort((x, y) => y - x).slice(0, R.lustTake || 3).reduce((s2, x) => s2 + x, 0);
            } else if (q.kind === 'penancePoor' || q.kind === 'ritualPoor') {
              v = -t.gold;
            } else {
              const pk = o.p != null ? o.p : (o.ok ? 1 : 0);
              if (pk < 0.12) { v = -10 + rnd(S); }
              else {
                if (q.effect === 'steal') v = Math.min(q.param, t.gold);
                else if (q.effect === 'sabotage') v = t.plots.length ? 4 : (t.seats || []).length ? 1.5 : 0;
                else if (q.effect === 'estate') v = this.lootSwing(S, p, t, q.param, false).v;
                else v = this.spyLoot(S, p, t, q.effect, q.param);
                v *= pk;
              }
            }
            v *= this.leaderBias(S, p, t);
            if (v > bv) { bv = v; best = o.i; }
          }
          return best;
        }
        // ---------- v10.22: фамильные карты ----------
        case 'swapEstate': { const b = this.swapPick(S, p); return b && b.gain > 0.5 ? { uid: b.uid, k: b.k } : null; }
        case 'ownRoll': return this.ownRollEV(S, p, 2) > this.ownRollEV(S, p, 1) + 0.05 ? 2 : 1;
        case 'landUp': { let b = q.options[0], bv = -Infinity; for (const uid of q.options) { const e = p.estates.find(x => x.uid === uid); if (!e) continue; const d = ES(e); const v = d.dbl ? 0.3 : d.n.reduce((t, r) => t + this.pNum(S, p, r) + opps(S, p).reduce((u, o) => u + this.pNum(S, o, r), 0), 0); if (v > bv) { bv = v; b = uid; } } return b; }
        case 'swapHand': return this.worstHand(S, p, this.avgPower(S, p), q.options).id;
        case 'swapWho': { let b = q.options[0], bv = -Infinity; for (const i of q.options) { const o = S.players[i]; const v = o.hand.length + regCount(o) * 0.5; if (v > bv) { bv = v; b = i; } } return b; }
        case 'grab': case 'snatch': case 'fetchOne': { const avg = this.avgPower(S, p); let b = q.options[0], bv = -Infinity; for (const id of q.options) { const v = D.COURT[id].bad ? -9 : this.power(S, p, id, avg); if (v > bv) { bv = v; b = id; } } return b; }
        case 'buyoff': {
          // откупиться, если ожидаемый ущерб (шанс удачи × что потеряем) больше цены откупа
          if (p.gold < q.cost) return false;
          const a = S.players[q.from];
          let loss;
          if (q.plantEstate) loss = 3.5 + 1.5 * this.curseRound(S, p, ES(q.plantEstate).bad); // снимать: действие и 2🪙, а пока лежит — вред
          else if (q.effect === 'estate') loss = this.lootSwing(S, a, p, q.param, false).v;
          else if (q.effect === 'steal') loss = Math.min(q.param || 2, p.gold);
          else loss = this.spyLoot(S, a, p, q.effect, q.param);
          // 11.16: удачный шпионаж забирает и золото свиты шпионов (оно уже набрано в этот ход — видно по сыгранным картам)
          // и Морены; и чем обернётся нехватка на содержание в начале своего хода (уйдёт знамя) — если откупиться и если нет.
          // Раньше откуп платили, лишь бы осталось 2🪙, — и теряли за это вассала
          const ma = mods(S, a), e = q.effect, n = q.param || 0, odds = q.odds || 0;
          const ag = Math.min(((a.turn && a.turn.spyGold) || 0) + (ma.spyWinGold || 0), p.gold);
          loss += ag;
          const gl = ag + (q.plantEstate || e === 'estate' ? 0 : e === 'steal' ? (n || 2) + (ma.stealBonus || 0) : e === 'tax' ? regCount(p) * n : e === 'arson' || e === 'feast' ? n : e === 'riot' && p.greats.length ? n : 0);
          const pay = q.cost + this.shortPen(S, p, p.gold - q.cost), not = odds * (loss + this.shortPen(S, p, p.gold - gl)) + (1 - odds) * this.shortPen(S, p, p.gold);
          return not > pay * 1.05 && p.gold - q.cost >= 0;
        }
        case 'burn': { const t = S.players[q.from], avg = this.avgPower(S, t); return q.options.filter(id => !D.COURT[id].bad).sort((x, y) => this.power(S, t, y, avg) - this.power(S, t, x, avg)).slice(0, q.max); }
        case 'poach': { let b = q.options[0], bv = -Infinity; for (const id of q.options) { const v = this.banWorth(S, p, id) - D.BAN[id].cost * 0.5; if (v > bv) { bv = v; b = id; } } return b; }
        case 'distract': { const t = S.players[q.from]; let b = q.options[0], bv = -Infinity; for (const id of q.options) { const v = this.modValue(S, t, D.BAN[id].mods || {}, {}); if (v > bv) { bv = v; b = id; } } return b; }
        case 'raze': { const t = S.players[q.from]; let b = q.options[0], bv = -Infinity; for (const uid of q.options) { const e = t.estates.find(x => x.uid === uid); if (!e) continue; const v = this.estateValue(S, t, e.id); if (v > bv) { bv = v; b = uid; } } return b; }
        case 'sinHire': case 'summon': { let b = q.options[0], bv = -Infinity; for (const id of q.options) { const v = banCost(S, p, id).total + this.banWorth(S, p, id); if (v > bv) { bv = v; b = id; } } return b; }
        case 'sinBanner': { let bk = 0, bv = -Infinity; q.options.forEach((o, k) => { const v = D.BAN[o.id].cost + this.banWorth(S, p, o.id); if (v > bv) { bv = v; bk = k; } }); return bk; }
        case 'lustFrom': { const avg = this.avgPower(S, p), bid = p.borrow ? p.borrow.id : null, ok = (id) => D.COURT[id] && !D.COURT[id].scheme && id !== bid; const mean = (xs) => { const v = xs.filter(ok).map(id => this.power(S, p, id, avg)); return v.length ? v.reduce((t, x) => t + x, 0) / v.length : Infinity; }; return mean(p.hand) < mean([...p.discard, ...(p.inPlay || [])]) - 0.3 ? 'hand' : 'discard'; } // Похоть: отдать из стопки, где карты слабее
        case 'lustTake': { const avg = this.avgPower(S, p); return q.options.map((id, k) => ({ k, v: this.power(S, p, id, avg) })).filter(x => x.v > avg).sort((x, y) => y.v - x.v).slice(0, q.max).map(x => x.k); } // Похоть: только то, что лучше средней своей карты
        case 'penanceEstate': { let b = q.options[0], bv = Infinity; for (const uid of q.options) { const e = p.estates.find(x => x.uid === uid); if (!e) continue; const v = this.estateValue(S, p, e.id); if (v < bv) { bv = v; b = uid; } } return b; }
        case 'penanceSin': { let b = q.options[0], bv = -Infinity; for (const id of q.options) { const v = this.sinPen(S, p, D.COURT[id].sin); if (v > bv) { bv = v; b = id; } } return b; }
        case 'capture': {
          const t = S.players[q.from];
          let best = q.options[0], bv = -1;
          const ls = q.ruin ? this.ruinSwing(S, p, t) : this.lootSwing(S, p, t, 99, q.blackmail || q.ransom);
          if (ls.uid != null && q.options.includes(ls.uid)) return ls.uid;
          for (const uid of q.options) { const e = t.estates.find(x => x.uid === uid); if (!e) continue; const v = this.estateWorth(S, p, e); if (v > bv) { bv = v; best = uid; } }
          return best;
        }
        case 'bribe': {
          if (p.gold < q.cost) return false;
          const d = D.ESTATES[q.estate]; if (!d) return false;
          // владение стоит оставить, если до конца партии оно принесёт больше своей цены (или держит союз, значок, стены)
          const keep = this.estateValue(S, p, q.estate) + (d.sym ? 2 : 0);
          return keep > q.cost * 1.1;
        }
        case 'adjust': {
          const sh = q.shifts || 0;
          const [cur, cd] = this.bestShift(S, p, q.vals, q.n, sh);
          let best = cd ? { a: 'shift', d: cd } : { a: 'accept' }, bv = cur + 0.5;
          const sunk = this.stickyLoss(S, p, q.total); // 11.14: Набеги Змея сработают и до переброса — переброс от них не спасает
          if (q.rerolls > 0) { const ev = this.rollEV(S, p, q.n) - sunk; if (ev > bv) { bv = ev; best = { a: 'reroll' }; } }
          if (q.ones > 0) for (let k = 0; k < q.vals.length; k++) {
            let ev = -sunk; for (let d = 1; d <= 6; d++) { const vs = q.vals.slice(); vs[k] = d; ev += this.bestShift(S, p, vs, q.n, sh)[0] / 6; }
            if (ev > bv) { bv = ev; best = { a: 'one', k }; }
          }
          // чудо «Перст судьбы»: повернуть кубик на лучшую грань
          if (q.sets > 0) for (let k = 0; k < q.vals.length; k++) for (let d = 1; d <= 6; d++) {
            if (d === q.vals[k]) continue;
            const vs = q.vals.slice(); vs[k] = d; const ev = this.bestShift(S, p, vs, q.n, sh)[0] - sunk;
            if (ev > bv + 0.5) { bv = ev; best = { a: 'set', k, v: d }; }
          }
          return best;
        }
        case 'faithKeep': {
          const st = faithStage(S, p);
          const w = (f) => { const F = D.FAITHS[f]; let v = Object.keys(F.mods || {}).length; if (st >= 2) v += Object.keys(F.mods2 || {}).length + Object.keys(F.prod2 || {}).length; if (st >= 3) v += Object.keys(F.mods3 || {}).length; return v + (F.oath === 'no_renounce' ? 0.5 : 0); };
          return q.options.slice().sort((x, y) => w(y) - w(x))[0];
        }
        case 'peek': {
          const stop = this.rollScore(S, p, [q.v], 1);
          let more = 0; for (let d = 1; d <= 6; d++) more += this.rollScore(S, p, [q.v, d], 2) / 6;
          return more > stop + 0.2;
        }
        case 'dream': {
          const avg = this.avgPower(S, p), out = [];
          q.cards.forEach((id, i) => { const c = D.COURT[id]; const v = c.bad ? -9 : id === 'tax' ? 0 : this.power(S, p, id, avg); if (v < avg * 0.85) out.push(i); });
          return out;
        }
        case 'advantage': return this.rollValue(S, p, sum(q.a)) >= this.rollValue(S, p, sum(q.b)) ? 0 : 1;
        case 'predict': {
          // самое вероятное число при этом числе кубиков; при равных — где у вас доход
          let best = 7, bv = -1;
          for (let r = 1; r <= 12; r++) { const pr = pRoll(q.n, r); if (!pr) continue; const v = pr + 0.001 * this.rollValue(S, p, r); if (v > bv) { bv = v; best = r; } }
          return best;
        }
        case 'upkeep': {
          // оставить самых ценных, на кого хватает золота
          // 11.2: знамя цели заменить дороже, чем странника; в счёт — и цена замены
          const keepV = (id) => this.keepValue(S, p, id);
          const ord = q.options.slice().sort((x, y) => keepV(y) - keepV(x));
          const keep = []; let left = q.gold - (q.extra || 0);
          for (const id of ord) { const u = q.costs && q.costs[id] != null ? q.costs[id] : (D.BAN[id].upkeep || 0); if (u <= left) { keep.push(id); left -= u; } }
          return keep;
        }
        case 'plotNums': return this.plotNums(S, p, q.count || 1, q.exclude);
        case 'seatDrop':
        case 'seatReplace': {
          let bk = 0, bv = Infinity;
          q.options.forEach((id, k) => { const v = this.seatWorth(S, p, id); if (v < bv) { bv = v; bk = k; } });
          return bk;
        }
        case 'unseat': {
          let bk = null, bv = -Infinity;
          q.options.forEach((o, k) => { const t = S.players[o.i]; const v = this.seatWorth(S, t, o.id) * this.leaderBias(S, p, t); if (v > bv) { bv = v; bk = k; } });
          return bk;
        }
        case 'trash': {
          const avg = this.avgPower(S, p), lock = q.lock || [];
          // обряд (v10.30): карта — в сброс, а не из игры — отдаём самую слабую на этот ход
          if (q.discard) return p.hand.map((id, i) => [i, D.COURT[id].bad ? -9 : this.power(S, p, id, avg)]).filter(([i]) => !lock.includes(i)).sort((a, b) => a[1] - b[1]).slice(0, q.need || q.max).map(x => x[0]);
          const worth = (id) => (D.COURT[id].bad ? -9 : id === 'tax' ? 0 : this.power(S, p, id, avg));
          // жертва ритуала из сброса: самые слабые карты
          if (q.cards && !q.need) { const total = this.allCards(p).length; return q.cards.map((id, i) => [i, worth(id), id]).filter(x => D.COURT[x[2]].bad || (x[2] === 'tax' && total > 9)).sort((a, b) => a[1] - b[1]).slice(0, q.max).map(x => x[0]); } // 11.2: Сестра Беата — по желанию
          if (q.cards) return q.cards.map((id, i) => [i, worth(id)]).sort((a, b) => a[1] - b[1]).slice(0, q.need || q.max).map(x => x[0]);
          const total = this.allCards(p).length;
          const out = [];
          // обязательное число карт (покаяние, обряд, жертва ритуала) — добираем самыми слабыми, даже если колода маленькая
          const fill = () => { if (q.need && out.length < q.need) p.hand.map((id, i) => [i, worth(id)]).filter(([i]) => !out.includes(i) && !lock.includes(i)).sort((a, b) => a[1] - b[1]).slice(0, q.need - out.length).forEach(([i]) => out.push(i)); };
          p.hand.forEach((id, i) => { if (!lock.includes(i) && D.COURT[id].bad && out.length < q.max) out.push(i); });
          if (total - out.length <= 8 && !q.each) { fill(); return out; }
          p.hand.forEach((id, i) => { if (!lock.includes(i) && id === 'tax' && out.length < q.max && (total - out.length > 7 || q.each >= 2)) out.push(i); });
          fill();
          return out;
        }
        // 11.4: ритуал — 5 самых слабых карт (для «пяти разных ролей» — слабейшая каждой роли) и 5 самых дешёвых владений (руины — первыми)
        case 'ritualCards': { const avg = this.avgPower(S, p), opts = q.options.map(o => ({ z: o.z, k: o.k, role: D.COURT[o.id].role, v: this.power(S, p, o.id, avg) + (o.z === 'hand' ? 0.3 : 0) })).sort((a, b) => a.v - b.v);
          const out = [], seen = new Set(); for (const o of opts) { if (out.length >= q.need) break; if (q.distinct && seen.has(o.role)) continue; seen.add(o.role); out.push({ z: o.z, k: o.k }); } return out; }
        case 'ritualEstates': { const es = q.options.map(uid => p.estates.find(x => x.uid === uid)).filter(Boolean).map(e => ({ uid: e.uid, v: Math.max(0, this.estateValue(S, p, e.id)) * (e.ruined ? 0.6 : 1) })).sort((a, b) => a.v - b.v); return es.slice(0, q.need).map(o => o.uid); }
        case 'borrow': { const avg = this.avgPower(S, p); let best = null, bv = 0.5; q.options.forEach((o, k) => { const v = this.power(S, p, o.id, avg); if (v > bv) { bv = v; best = k; } }); return best; }
        case 'dictate': {
          // кубики соперника: столько, сколько ему хуже (его доход по броску)
          let best = null, bv = 0.25;
          for (const i of q.options) { const o = S.players[i]; const e1 = this.rollEV(S, o, 1), e2 = this.rollEV(S, o, 2); if (Math.abs(e1 - e2) > bv) { bv = Math.abs(e1 - e2); best = { i, n: e1 < e2 ? 1 : 2 }; } }
          return best;
        }
      }
      return null;
    },
  };

  const build = (S, p, kind, id) => hire(S, p, id == null ? kind : id); // старое имя
  return {
    D, R, R11, allyOf, on, needOf, goal, goalText, meetsGoal, cardOn, houseOn, setHooks, newGame, runTurn, startOfTurn, play, roll, buy, hire, build, retire, fetchCard, endTurn, adoptFaith, renounceFaith, canAdopt, faithReq, faithMax,
    SKILL, SKILL_NAMES, SCORE_W, mods, prod, sym, walls, upkeepCost, regCount, banCost, hireBlock, faithBan, faithsOf, tierList, rowOf, allBans, upkeepOf, marketPrice, buysLeft, basicLeft,
    _t: { log: (...a) => log(...a), applyFx: (...a) => applyFx(...a), resolveRoll: (...a) => resolveRoll(...a), payUpkeep: (...a) => payUpkeep(...a), doSpy: (...a) => doSpy(...a), refreshRows, startOfTurn: (...a) => startOfTurn(...a), returnBorrowed: (...a) => returnBorrowed(...a), borrowCard: (...a) => borrowCard(...a), lustLoss: (...a) => lustLoss(...a), envyHire: (...a) => envyHire(...a), doTrash: (...a) => doTrash(...a), hexRuin: (...a) => hexRuin(...a), landDawn: (...a) => landDawn(...a), resolveBedas: (...a) => resolveBedas(...a), fire: (...a) => fire(...a), afterTurn: (...a) => afterTurn(...a), listeners, allyOf, gainCourt }, // для тестов
    cuFrom, houseMods, modParts, incomeParts, dawnParts, guardOf, spyWalls, oathFree, discardOf, playedOf, takeFromDiscard, backToDeck, purgeBad, purgeBlock, prodSources, dawnGold, modSources, fetchLeft,
    nmG, shortG, canOwnEstate, plotSlots, seatMax, fairLimit, fairOf, isCursed, cursed, sinned, sinCount, sinsOf, migrate, sinCond, sinTake, sinCheck, takeSin, marketOk, sinPurge, sinPurgeBlock, resolveBedas, bedaHit,
    rollPreview, RIT, ritualOn, ritualsFor, ritualsOf, ritualBlock, startRitual, doRitual, ritualProgress, ritualCost, ritualCardOpts, ritualCardsHave, ritualEstOpts, faithDone, ownCards, sinSafe,
    stageOf, hitsRoll, swapOwnOpts, swapRowOpts, swapDiff, // v10.22
    anomOf, anomOn, anomLeft, AR, discOf, discRounds, provCapOf, truceNow, discPick: (...a) => discPick(...a), // 11.7
    BAD_N, BAD_COPIES, badCopies, // 11.24; 11.26 — BAD_COPIES
    houseActOf, houseActBlock, houseAct, takeLoan, loanBlock, cycleCard, cycleBlock, cycleTrashNext, swapMarket, swapBlock, swapRow, swapHand, freePurgeOn, delistBlock, delistCard, delistOptions, delistLeft, depositBlock, depositGold, miraclesOf, miraclesOn, miracleOn, deckTopOf, borrowIdx, handFree, upkeepCost, extraCost, goalShort, attackOdds, rite, riteBlock, faithStage, faithCandles, oathBuy, oathPlay, canSeat, seatFromDiscard, unseatOptions, handSize, siegeOdds, razeOdds, spyInfo, capturable, takeable, destroyable, targetsOf, sameFaith, truce, buyAction, canBuyAction, extraOn, behindLeader, hireFree, pRoll, estateIncome, nm, ES, Bot, rnd, PERSONAS, NATURAL,
  };
})();
if (typeof module !== 'undefined') module.exports = Engine;
