// ===================== Облако «Претендентов»: что хранить и как объединять (общее — cloud.js, взят из Sandbox как есть) =====================
// v13, задача владельца от 25.12.2026. Запись — JSON, v: 1:
//   g: { t, me, w, s } — незаконченная партия: когда в ней ходили последней (мс), место игрока, партия ботов, сама партия → остаётся последняя
//   x: { номер партии: когда закончена или заменена другой } → прежняя с другого устройства не возвращается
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
  const MARK = { x: {}, y: {}, last: 0, ask: null };
  // отметки ведём, только если код когда-нибудь вводили: без кода на устройстве ничего лишнего
  const used = () => !!h.get('cloud', null);
  const marks = () => Object.assign({}, MARK, h.get('marks', null));
  const mark = (m) => { if (used() || login) h.set('marks', m); };
  let login = false;
  // партия, которую можно отправлять: не сетевая, не обучение, без чужих устройств и имён
  const mine = (S) => isObj(S) && S.v === 2 && Array.isArray(S.players) && S.players.length > 1 && !S.net && !S.tut && !S.players.some((p) => p.cid || p.nick || p.seat === 'remote');
  const idOf = (S) => String(S.gid || 'old' + cloudSig(S.players.map((p) => p.house).join() + (S.badN || 0)));
  // на случай, если имя всё же попадёт в партию: этих полей в облаке нет, на другом устройстве имена подставит сама игра
  const bare = (S) => Object.assign({}, S, { players: S.players.map((p) => { const q = Object.assign({}, p); delete q.nick; delete q.cid; delete q.name; return q; }) });
  const local = () => { const g = h.save(), S = g && read(g.S); return g && S ? { t: num(g.t), me: g.ME, w: !!g.WATCH, S, id: S.v === 2 && S.players ? idOf(S) : '', mine: mine(S) } : null; };
  const dead = (x, id, t) => x[id] !== undefined && x[id] >= t;
  const trim = (o, n) => { const ks = Object.keys(o); if (ks.length > n) for (const k of ks.sort((a, b) => o[b] - o[a] || (a < b ? -1 : 1)).slice(n)) delete o[k]; };
  const join2 = (a, b) => { for (const k in b) if (!(a[k] >= b[k])) a[k] = b[k]; };
  const gameOk = (g) => isObj(g) && Number.isFinite(g.t) && g.t >= 0 && isObj(g.s) && Array.isArray(g.s.players) && g.s.players.length > 1 && g.s.players.every(isObj);

  function parse(text) {
    const d = read(text); if (!isObj(d) || !(d.v >= 1)) return null; if (d.v > 1) return 'new';
    if (!gameOk(d.g)) d.g = null;
    const time = ([, v]) => Number.isFinite(v) && v >= 0; d.x = src(d.x, time); d.y = src(d.y, time);
    d.c = src(d.c, ([k, v]) => /^[a-z0-9]{1,24}$/i.test(k) && Array.isArray(v) && Number.isFinite(v[0]) && isObj(v[1]));
    return d;
  }
  // запись + то, что на устройстве
  function join(was) {
    const d = was ? JSON.parse(JSON.stringify(was)) : { v: 1, g: null, x: {}, c: {}, y: {} }, m = marks(), L = local();
    join2(d.x, m.x); join2(d.y, m.y);
    if (d.g && dead(d.x, idOf(d.g.s), d.g.t)) d.g = null;
    if (L && L.mine && !m.ask && !dead(d.x, L.id, L.t) && (!d.g || L.t > d.g.t)) {
      const old = d.g && idOf(d.g.s); if (old && old !== L.id) d.x[old] = Math.max(d.x[old] || 0, d.g.t);
      d.g = { t: L.t, me: L.me, w: L.w, s: bare(L.S) };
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
    const r = { any: false, full: false }; if (!d) { if (login) { const m = marks(); m.ask = null; mark(m); } return r; }
    const m = marks(), x = Object.assign({}, m.x), y = Object.assign({}, m.y); join2(x, d.x); join2(y, d.y);
    const see = (t) => { if (t > m.last) m.last = t; }; if (d.g) see(d.g.t); for (const k in d.x) see(d.x[k]);
    if (login) m.ask = null;
    if (!h.open()) {
      let L = local(); const put = (g) => { if (h.put(g)) { r.any = true; return true; } r.full = true; return false; };
      if (L && L.mine && dead(x, L.id, L.t) && put(null)) L = null;   // закончили на другом устройстве
      const g = d.g && !dead(x, idOf(d.g.s), d.g.t) && h.fits(d.g.s) ? d.g : null, id = g && idOf(g.s);
      if (!g || !L || !L.mine || id === L.id) m.ask = null;
      if (g && (login || m.ask) && L && L.mine && id !== L.id) m.ask = { t: g.t, id, g };       // первый вход, партии разные: спросить
      // сетевую партию на устройстве не затираем никогда, обучение — только партией, в которую играли позже (или при входе)
      else if (g && (!L || (L.mine ? g.t > L.t : L.S.tut && (login || g.t > L.t)))) {
        if (put(out(g)) && L && L.mine && L.id !== id) m.x[L.id] = Math.max(m.x[L.id] || 0, L.t);
      }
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
  C.out = () => { const m = marks(); if (m.ask) { m.ask = null; mark(m); } out0(); };
  // время хода: всегда позже всего, что устройство уже видело
  C.stamp = () => { const m = marks(), t = Math.max(Date.now(), m.last + 1); if (used()) { m.last = t; mark(m); } return t; };
  // партию сохранили: S — партия, prev — номер той, что лежала до неё, moved — был ход (а не просто открыли)
  C.saved = (S, prev, t, moved) => {
    if (!used() || !mine(S)) return; const m = marks(), id = idOf(S);
    if (moved && prev && prev !== id) m.x[prev] = Math.max(m.x[prev] || 0, t);
    if (moved && m.ask) { m.x[m.ask.id] = Math.max(m.x[m.ask.id] || 0, m.ask.t); m.ask = null; }   // пошли здесь — выбрали эту
    trim(m.x, CLOUD_OWN.marks); mark(m); C.touch(); if (moved) C.save();
  };
  // партия закончена или брошена
  C.ended = (S) => { if (!used() || !mine(S)) return; const m = marks(), id = idOf(S), t = C.stamp(); m.last = t; m.x[id] = t; trim(m.x, CLOUD_OWN.marks); mark(m); C.touch(); C.save(); };
  C.idOf = (S) => (mine(S) ? idOf(S) : '');
  C.setGone = (id, at) => { if (!used()) return; const m = marks(), t = Math.max(Date.now(), m.last + 1, num(at) + 1); m.last = t; m.y[id] = t; trim(m.y, CLOUD_OWN.marks); mark(m); };
  // вопрос первого входа: две разные партии
  Object.defineProperty(C, 'ask', { get: () => { const a = marks().ask, L = a && local(); return a && L && L.mine && gameOk(a.g) ? { here: { S: L.S, me: L.me, w: L.w, t: L.t }, there: { S: a.g.s, me: a.g.me, w: a.g.w, t: a.g.t } } : null; } });
  C.choose = (there) => {
    const m = marks(), a = m.ask, L = local(); if (!a) return true;
    if (there) { if (!h.put(out(a.g))) return false; if (L) m.x[L.id] = Math.max(m.x[L.id] || 0, L.t); m.ask = null; mark(m); } else {
      const g = h.save(), t = Math.max(Date.now(), m.last + 1, a.t + 1); if (!g || !h.put(Object.assign({}, g, { t }))) return false;
      m.last = t; m.x[a.id] = Math.max(m.x[a.id] || 0, a.t); m.ask = null; mark(m);
    }
    C.touch(); C.sync({ now: 1 }); return true;
  };
  return C;
}
