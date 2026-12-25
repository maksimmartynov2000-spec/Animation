// ===================== Облако «Претендентов»: что хранить и как объединять (общее — cloud.js, взят из Sandbox как есть) =====================
// v13, задача владельца от 25.12.2026. Запись — JSON, v: 1:
//   g: { t, me, w, s, by, p } — незаконченная партия: когда в ней ходили последней (мс), место игрока, партия ботов, сама партия,
//      by — какое устройство записало (случайный номер), p — { устройство: время его последнего хода, который в этой партии учтён }
//      → видно, что из чего продолжено: отставшая уступает молча, а если ходили и тут, и там — спрашиваем игрока (relation)
//   x: { номер партии: когда закончена или заменена другой } → живой она больше не становится
//   c: { номер набора: [когда менялся, { name, court, estate, ban }] } — свои наборы карт → по набору, остаётся изменённый последним
//   y: { номер набора: когда удалён } → удалённый не возвращается
// Никогда не уходит: сетевые партии и их имена, обучение, пары и столы, настройки, звук, журнал ошибок, замеры.
// Чего эта версия не знает, остаётся в записи как было. Время — max(часы, последнее известное + 1): отставшие часы порядок не путают.
//
// h — что даёт игра (ui.js): get/set/del — хранилище; save() → { S: строка, ME, WATCH, t } | null — партия на устройстве; put(партия | null) → получилось;
//   open() — на столе или в комнате что-то идёт; fits(партия) — подходит правилам; sets() — наборы; putSets(наборы) → получилось; setsOpen() — открыт конструктор;
//   clean(набор) → проверенный набор или null; bots() — ходит бот; fresh() — перерисовать; state() — состояние облака поменялось
const CLOUD_OWN = { app: 'prt', max: 40000, sets: 60000, marks: 60 }; // sets — знаков во всех наборах до сжатия; marks — сколько помнить законченных и удалённых
CLOUD_TXT.size = 'Прогресс не помещается в облако. Он остался на устройстве.';   // файла прогресса в этой игре нет
CLOUD_IN.old = 'Этот браузер слишком старый для облака. Прогресс остаётся на устройстве.';
function cloudGame(h) {
  const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x), num = (x) => (Number.isFinite(x) && x > 0 ? x : 0);
  const src = (o, f) => Object.fromEntries(Object.entries(isObj(o) ? o : {}).filter(f));
  const read = (s) => { try { return JSON.parse(s); } catch (e) { return null; } };
  // отметки ведём, только если код когда-нибудь вводили: без кода на устройстве ничего лишнего
  const used = () => !!h.get('cloud', null);
  // me — номер этого устройства в записях партии; l — партия на устройстве: { id, p }, p — как в записи; ask — вопрос «какую продолжить», over — закончена на другом устройстве
  let login = false;
  const mark = (m) => { if (used() || login) h.set('marks', m); };
  const marks = () => {
    const m = Object.assign({ x: {}, y: {}, last: 0, ask: null, over: null, l: null, me: '' }, h.get('marks', null));
    if (!m.me) { m.me = Array.from(crypto.getRandomValues(new Uint8Array(10)), (x) => (x % 36).toString(36)).join(''); mark(m); }
    return m;
  };
  const top = (a, b) => { const o = Object.assign({}, a); for (const k in b) if (!(o[k] >= b[k])) o[k] = b[k]; return o; };
  // что учтено в партии на устройстве: ходили здесь позже всего известного — это ход этого устройства
  const lineOf = (m, L) => { const p = m.l && m.l.id === L.id ? m.l.p : {}; return Object.values(p).some((t) => t >= L.t) ? p : Object.assign({}, p, { [m.me]: L.t }); };
  const within = (a, b) => Object.keys(a).every((k) => b[k] >= a[k]);
  // партия, которую можно отправлять: не сетевая, не обучение, без чужих устройств и имён
  const mine = (S) => isObj(S) && S.v === 2 && Array.isArray(S.players) && S.players.length > 1 && !S.net && !S.tut && !S.players.some((p) => p.cid || p.nick || p.seat === 'remote');
  const idOf = (S) => String(S.gid || 'old' + cloudSig(S.players.map((p) => p.house).join() + (S.badN || 0)));
  // на случай, если имя всё же попадёт в партию: этих полей в облаке нет, на другом устройстве имена подставит сама игра
  const bare = (S) => Object.assign({}, S, { players: S.players.map((p) => { const q = Object.assign({}, p); delete q.nick; delete q.cid; delete q.name; return q; }) });
  const local = () => { const g = h.save(), S = g && read(g.S); return g && S ? { t: num(g.t), me: g.ME, w: !!g.WATCH, S, id: S.v === 2 && S.players ? idOf(S) : '', mine: mine(S) } : null; };
  const dead = (x, id, t) => x[id] !== undefined && x[id] >= t;   // для наборов: правка позже удаления возвращает набор
  const gone = (x, id) => x[id] !== undefined;                    // для партий: закончена — значит, закончена
  // партия здесь (L) и в облаке (g), обе живые: 'same' — одно и то же, 'here' — здешняя продолжает облачную, 'there' — облачная продолжает здешнюю, 'split' — ходили и тут, и там
  function relation(L, g, m) {
    const id = idOf(g.s);
    if (id !== L.id) return g.by === m.me && !login && !(m.ask && m.ask.id === id) ? 'here' : 'split';
    const p = lineOf(m, L), a = within(p, g.p), b = within(g.p, p); return a && b ? 'same' : a ? 'there' : b ? 'here' : 'split';
  }
  const trim = (o, n) => { const ks = Object.keys(o); if (ks.length > n) for (const k of ks.sort((a, b) => o[b] - o[a] || (a < b ? -1 : 1)).slice(n)) delete o[k]; };
  const join2 = (a, b) => { for (const k in b) if (!(a[k] >= b[k])) a[k] = b[k]; };
  const gameOk = (g) => isObj(g) && Number.isFinite(g.t) && g.t >= 0 && isObj(g.s) && Array.isArray(g.s.players) && g.s.players.length > 1 && g.s.players.every(isObj);

  function parse(text) {
    const d = read(text); if (!isObj(d) || !(d.v >= 1)) return null; if (d.v > 1) return 'new';
    if (!gameOk(d.g)) d.g = null; else d.g.p = top(src(d.g.p, ([, v]) => Number.isFinite(v)), { [String(d.g.by || '-')]: d.g.t });
    const time = ([, v]) => Number.isFinite(v) && v >= 0; d.x = src(d.x, time); d.y = src(d.y, time);
    d.c = src(d.c, ([k, v]) => /^[a-z0-9]{1,24}$/i.test(k) && Array.isArray(v) && Number.isFinite(v[0]) && isObj(v[1]));
    return d;
  }
  // запись + то, что на устройстве
  function join(was) {
    const d = was ? JSON.parse(JSON.stringify(was)) : { v: 1, g: null, x: {}, c: {}, y: {} }, m = marks(), L = local();
    join2(d.x, m.x); join2(d.y, m.y);
    if (d.g && gone(d.x, idOf(d.g.s))) d.g = null;
    // партию других правил (её здесь не показать) сменяет только та, в которую играли позже
    if (L && L.mine && !m.ask && !gone(d.x, L.id) && (!d.g || (L.t > d.g.t && (!h.fits(d.g.s) || relation(L, d.g, m) === 'here')))) {
      const old = d.g && idOf(d.g.s); if (old && old !== L.id) d.x[old] = Math.max(d.x[old] || 0, d.g.t);
      d.g = { t: L.t, me: L.me, w: L.w, s: bare(L.S), by: m.me, p: lineOf(m, L) };
    }
    for (const s of h.sets()) if (/^[a-z0-9]{1,24}$/i.test(s.id)) { const q = d.c[s.id], at = num(s.at); if (!q || at > q[0]) d.c[s.id] = [at, { name: s.name, court: s.court || {}, estate: s.estate || {}, ban: s.ban || {} }]; }
    let sum = 0; const keep = {};
    for (const k of Object.keys(d.c).sort((a, b) => d.c[b][0] - d.c[a][0] || (a < b ? -1 : 1))) { if (dead(d.y, k, d.c[k][0])) continue; sum += JSON.stringify(d.c[k]).length; if (sum <= CLOUD_OWN.sets) keep[k] = d.c[k]; }
    // порядок прежний: одинаковые записи — одинаковый текст
    for (const k in d.c) if (!keep[k]) delete d.c[k];
    trim(d.x, CLOUD_OWN.marks); trim(d.y, CLOUD_OWN.marks);
    return d;
  }
  // из записи — на устройство
  function take(d) {
    const r = { any: false, full: false }; if (!d) { if (login) { const m = marks(); m.ask = m.over = null; mark(m); } return r; }
    const m = marks(), x = Object.assign({}, m.x), y = Object.assign({}, m.y); join2(x, d.x); join2(y, d.y);
    const see = (t) => { if (t > m.last) m.last = t; }; if (d.g) see(d.g.t); for (const k in d.x) see(d.x[k]);
    let L = local(); const open = h.open(), g = d.g && !gone(x, idOf(d.g.s)) && h.fits(d.g.s) ? d.g : null, id = g && idOf(g.s), had = m.ask; m.ask = m.over = null;
    const put = (v) => { if (h.put(v)) { r.any = true; return true; } r.full = true; return false; };
    const bring = () => { if (put(out(g))) m.l = { id, p: g.p }; };
    if (L && L.mine && gone(x, L.id)) {   // закончили или заменили на другом устройстве: на столе или с ходами, которых там не видели, — сказать, иначе просто убрать
      if (open || L.t > x[L.id]) m.over = { id: L.id, g }; else if (put(null)) L = null;
    }
    if (g && !m.over) {
      if (L && L.mine) {
        m.ask = had; const rel = relation(L, g, m); m.ask = null;   // had: на вопрос ещё не ответили
        if (rel === 'split' || (rel === 'there' && open)) m.ask = { t: g.t, id, g, l: L.id };
        else if (rel === 'there') bring();
      // сетевую партию на устройстве не затираем никогда, обучение — только партией, в которую играли позже (или при входе)
      } else if (!open && (!L || (L.S.tut && (login || g.t > L.t)))) bring();
    }
    if (!h.setsOpen()) {
      const list = h.sets().slice(), had = new Map(list.map((s, k) => [s.id, k])); let ch = false;
      for (const k in d.c) {
        const [at, s] = d.c[k], i = had.get(k); if (dead(y, k, at) || (i !== undefined && num(list[i].at) >= at)) continue;
        const c = h.clean(s); if (!c) continue; const n = Object.assign(c, { id: k, at });
        if (i === undefined) list.push(n); else list[i] = n; ch = true;
      }
      const left = list.filter((s) => !dead(y, s.id, num(s.at))); if (left.length !== list.length) ch = true;
      if (ch) { if (h.putSets(left)) r.any = true; else r.full = true; }
    }
    mark(m); return r;
  }
  const out = (g) => ({ S: JSON.stringify(g.s), ME: Number.isInteger(g.me) && g.s.players[g.me] ? g.me : null, WATCH: !!g.w, t: g.t });
  const C = cloudMake({
    app: CLOUD_OWN.app, max: CLOUD_OWN.max, parse, join, take, text: (d) => JSON.stringify(d), count: () => 0, less: (d) => d,
    get: h.get, set: (k, v) => { h.set(k, v); if (k === 'cloud') h.state(); }, del: h.del,
    busy: () => h.bots(), empty: () => { const L = local(); return !(L && L.mine) && !h.sets().length; }, fresh: () => h.fresh()
  });
  const login0 = C.login, out0 = C.out;
  C.login = async (text, sure) => { login = true; try { return await login0(text, sure); } finally { login = false; } };
  C.out = () => { const m = marks(); if (m.ask || m.over) { m.ask = m.over = null; mark(m); } out0(); };
  // время хода: всегда позже всего, что устройство уже видело
  C.stamp = () => { const m = marks(), t = Math.max(Date.now(), m.last + 1); if (used()) { m.last = t; mark(m); } return t; };
  // партию сохранили: S — партия, moved — был ход (а не просто открыли)
  C.saved = (S, t, moved) => {
    if (!used() || !mine(S)) return; const m = marks(), id = idOf(S);
    if (!m.l || m.l.id !== id) { if (moved && m.l) m.x[m.l.id] = Math.max(m.x[m.l.id] || 0, t); m.l = { id, p: {} }; }   // новая вместо прежней
    if (moved && m.ask && m.ask.l !== id) { m.x[m.ask.id] = Math.max(m.x[m.ask.id] || 0, m.ask.t); m.ask = null; }   // на вопрос ответили новой партией
    if (m.over && m.over.id !== id) m.over = null;
    trim(m.x, CLOUD_OWN.marks); mark(m); C.touch(); if (moved) C.save();
  };
  // партия закончена или брошена
  C.ended = (S) => { if (!used() || !mine(S)) return; const m = marks(), id = idOf(S), t = C.stamp(); m.last = t; m.x[id] = t; m.ask = m.over = null; trim(m.x, CLOUD_OWN.marks); mark(m); C.touch(); C.save(); };
  C.idOf = (S) => (mine(S) ? idOf(S) : '');
  C.setGone = (id, at) => { if (!used()) return; const m = marks(), t = Math.max(Date.now(), m.last + 1, num(at) + 1); m.last = t; m.y[id] = t; trim(m.y, CLOUD_OWN.marks); mark(m); };
  // вопрос: партии разошлись (или на столе лежит отставшая); key — чтобы окно не спрашивало про то, чего уже нет
  Object.defineProperty(C, 'ask', { get: () => { const a = marks().ask, L = a && local(); return a && L && L.mine && gameOk(a.g) ? { key: [a.id, a.t, L.id].join(), here: { S: L.S, me: L.me, w: L.w, t: L.t }, there: { S: a.g.s, me: a.g.me, w: a.g.w, t: a.g.t } } : null; } });
  C.choose = (there) => {
    const m = marks(), a = m.ask, L = local(); if (!a || !L) return true;
    if (there) {
      if (!h.put(out(a.g))) return false;
      if (a.id !== L.id) m.x[L.id] = Math.max(m.x[L.id] || 0, L.t); m.l = { id: a.id, p: a.g.p };
    } else {
      const g = h.save(), t = Math.max(Date.now(), m.last + 1, a.t + 1); if (!h.put(Object.assign({}, g, { t }))) return false;
      // здешняя становится продолжением обеих: на другом устройстве отставшая уступит без вопроса
      m.last = t; m.l = { id: L.id, p: a.id === L.id ? top(lineOf(m, L), a.g.p) : lineOf(m, L) }; if (a.id !== L.id) m.x[a.id] = Math.max(m.x[a.id] || 0, a.t);
    }
    m.ask = null; mark(m); C.touch(); C.sync({ now: 1 }); return true;
  };
  // партия здесь есть, а на другом устройстве она закончена; next — новая, начатая вместо неё
  Object.defineProperty(C, 'over', { get: () => { const o = marks().over, L = o && local(); return o && L && L.id === o.id ? { key: 'x' + o.id, next: gameOk(o.g) ? { S: o.g.s, me: o.g.me, w: o.g.w, t: o.g.t } : null } : null; } });
  C.drop = () => {
    const m = marks(), g = m.over && gameOk(m.over.g) ? m.over.g : null; if (!h.put(g ? out(g) : null)) return false;
    m.l = g ? { id: idOf(g.s), p: g.p } : null; m.over = null; mark(m); C.touch(); C.sync({}); return true;
  };
  return C;
}
