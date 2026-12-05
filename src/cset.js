// ===================== 11.8: КОНСТРУКТОР КАРТ =====================
// Набор правок — свои числа, эффекты и новые карты двора, владений и знамён. Хранится на устройстве (localStorage, в ui.js),
// в партию попадает целиком (S.cset): сохранение и гость сетевой партии получают тот же набор.
//   apply(set)        — подставить набор в данные игры (D.COURT / D.ESTATES / D.BAN); apply(null) — вернуть как в игре
//   clean(kind, p)    — правка карты без лишнего: только разрешённые поля, числа в пределах (набор мог прийти текстом)
//   validate(set)     — что не так: [{ kind, id, name, problem }]
//   diff(set)         — что изменилось, строками (для «Что изменилось» и текста для Claude)
//   exportText / importText — набор текстом: сверху — что изменилось словами, ниже — данные
//   simulate(E, o)    — проверка ботами: партии с набором и без (те же партии), проценты Домов, длина, кто брал изменённые карты
// Формат набора: { v: 1, id, name, at, court: { id: правка }, estate: {…}, ban: {…} }. Правка карты игры — только изменённые поля
// (off: true — убрана из игры); новая карта — new: true и все поля, id начинается с «x».
const CSET = (() => {
  const D = (typeof DATA !== 'undefined') ? DATA : require('./data.js');
  const R11 = (typeof RULES11 !== 'undefined') ? RULES11 : require('./rules11.js');
  const FXC = (typeof CardFX !== 'undefined') ? CardFX : require('./cardfx.js');
  const MAP = { court: 'COURT', estate: 'ESTATES', ban: 'BAN' };
  const KINDS = Object.keys(MAP);
  const KIND_NAME = { court: 'Двор', estate: 'Владения', ban: 'Знамёна' };
  const KIND_ONE = { court: 'карта двора', estate: 'владение', ban: 'знамя' };
  const KIND_NEW = { court: 'новая карта двора', estate: 'новое владение', ban: 'новое знамя' };
  const clone = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)));
  const artMap = () => (typeof ART !== 'undefined' ? ART : null);
  // данные игры как есть — до любых наборов
  const BASE = {}, BASE_NEEDS = {};
  for (const k of KINDS) { BASE[k] = clone(D[MAP[k]]); BASE_NEEDS[k] = clone(D.NEEDS[k] || {}); }
  const BASE_ART = clone(artMap() || {});

  // ---------- справочники полей ----------
  const ROLES = [null, ...Object.keys(D.ROLES)];
  const ETYPES = ['land', 'craft', 'raid'];
  const PROVS = [null, ...Object.keys(D.PROV)];
  const TIERS = ['v', 'l', 'g', 'w'];
  const DIRS = Object.keys(D.DIRS || { trade: 1, sci: 1, war: 1, int: 1, faith: 1 });
  const PLOTS = [null, 'timed', 'on'];
  const LIM = { cost: [0, 60], copies: [1, 6], inc: [0, 20], perN: [0, 10], upkeep: [0, 10], n: [0, 20], mod: [0, 20] };
  // эффекты, которые нельзя сыграть картой (только у замысла или у свиты)
  const PLAY_NO = ['ambush', 'again'];
  // свойства знамён — все, что есть у карт игры (движок их умеет); подпись — как на карте
  const MODS = (() => {
    const ks = new Set();
    for (const b of Object.values(D.BAN)) for (const k of Object.keys(b.mods || {})) ks.add(k);
    for (const x of [...Object.values(D.DISC || {}), ...Object.values(D.ANOM || {})]) for (const k of Object.keys(x.mods || {})) ks.add(k);
    const out = {};
    for (const k of ks) {
      const a = FXC.mods({ [k]: 1 }), b = FXC.mods({ [k]: 2 });
      // pick — можно выбрать в конструкторе: у свойства есть своя понятная строка на карте; остальные (часть другого свойства,
      // особые) остаются у своих знамён как были
      out[k] = { num: a.length > 0 && JSON.stringify(a) !== JSON.stringify(b), need: FXC.MOD_NEEDS[k] || null, pick: false };
    }
    return out;
  })();
  const EMO = { gold: '🪙', card: '🂠', war: '⚔️', int: '🔗', faith: '🕯', sci: '📜', trade: '⚖️', siege: '⚔️', spy: '🔗' };
  const chipText = (x) => { const ic = [].concat(x.i || []).map(i => EMO[i] || '').join(''); return `${x.v ? x.v + ic + ' ' : ''}${x.c || ''}`.trim(); };
  const cap = (s) => String(s || '').replace(/^./, (x) => x.toUpperCase());
  const modText = (k, n) => FXC.mods({ [k]: n }).map(chipText).join('; ');
  for (const k of Object.keys(MODS)) { const t = modText(k, 1); MODS[k].pick = !!t && t !== k && /[а-яё]{3}/i.test(t); }

  // ---------- текст знамени из свойств и срабатывания ----------
  function banText(b) {
    const parts = FXC.mods(b.mods || {}).map(chipText).filter(Boolean).map(cap);
    if (b.on && b.fx && b.fx.length) parts.push(`${cap(R11.trigText(b.on))}: ${D.fxText(b.fx).replace(/^./, (x) => x.toLowerCase())}`);
    return parts.length ? parts.map(t => (/[.!?]$/.test(t) ? t : t + '.')).join(' ') : 'Без свойств — идёт в счёт победы.';
  }
  // какие модули нужны карте (эффекты осад — «Осады», шпионажа — «Шпионаж»…), формат как у D.NEEDS: «a|b», «a&b»
  const OP_NEEDS = { siege: 'sieges', raze: 'sieges', siegeGold: 'sieges', goldPerCapture: 'sieges', spy: 'spy', spyGold: 'spy', hex: 'bad', truce: 'sieges|spy|bad' };
  function andNeeds(list) {
    let alts = [[]];
    for (const cl of list.filter(Boolean)) { const ors = String(cl).split('|'); const nx = []; for (const a of alts) for (const o of ors) nx.push([...new Set([...a, ...o.split('&')])]); alts = nx; }
    const s = [...new Set(alts.map(a => a.sort().join('&')).filter(Boolean))];
    return s.length ? s.join('|') : null;
  }
  const opsOf = (c) => [...(c.fx || []), ...(c.pfx || [])].map(op => op[0]);
  function needsOf(kind, c) {
    const cl = opsOf(c).map(o => OP_NEEDS[o]);
    if (kind === 'court' && c.plot) cl.push('plots');
    if (kind === 'ban') for (const k of Object.keys(c.mods || {})) cl.push(MODS[k] && MODS[k].need);
    return andNeeds(cl);
  }

  // ---------- проверка и очистка правки ----------
  const int = (v, [a, b]) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, Math.round(+v))) : null);
  const txt = (v, max = 40) => String(v == null ? '' : v).replace(/[<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
  function cleanOps(list, probs, where, play) {
    if (!Array.isArray(list)) return [];
    const out = [];
    for (const op of list.slice(0, 6)) {
      if (!Array.isArray(op) || !R11.OPS.hasOwnProperty(op[0])) { probs.push(`${where}: неизвестный эффект`); continue; }
      if (play && PLAY_NO.includes(op[0])) { probs.push(`${where}: «${op[0]}» — только у замысла`); continue; }
      const spec = R11.OPS[op[0]] ? R11.OPS[op[0]].split(' ') : [];
      const x = [op[0]];
      spec.forEach((t, i) => { const v = op[i + 1]; if (v === undefined || v === null || v === '') { if (!t.endsWith('?')) x.push(t.startsWith('n') ? 1 : null); else x.push(null); return; } x.push(t.startsWith('n') ? int(v, LIM.n) : txt(v, 24)); });
      while (x.length > 1 && x[x.length - 1] === null) x.pop();
      const pr = R11.checkOp(x, D); if (pr.length) { for (const p of pr) probs.push(`${where}: ${p}`); continue; }
      out.push(x);
    }
    return out;
  }
  function cleanTrig(on, probs) {
    if (!on || typeof on !== 'object') return null;
    const x = { ev: String(on.ev || '') };
    if (on.what) x.what = String(on.what);
    if (on.etype) x.etype = String(on.etype);
    if (on.dice) x.dice = [].concat(on.dice).map(String).filter(d => R11.DICE[d]); if (x.dice && !x.dice.length) delete x.dice; else if (x.dice && x.dice.length === 1) x.dice = x.dice[0];
    if (Array.isArray(on.sum)) { x.sum = [...new Set(on.sum.map(v => int(v, [2, 12])).filter(v => v))].sort((a, b) => a - b); if (!x.sum.length) delete x.sum; }
    if (on.n) x.n = int(on.n, [1, 30]);
    const pr = R11.checkTrig(x); if (pr.length) { for (const p of pr) probs.push(`условие: ${p}`); return null; }
    return x;
  }
  // правка карты: только поля, которые умеет конструктор; probs — что выбросили
  function clean(kind, p, probs = []) {
    const o = {};
    if (!p || typeof p !== 'object') return o;
    if (p.new) o.new = true;
    if (p.off) o.off = true;
    if ('name' in p) o.name = txt(p.name) || 'Без названия';
    if ('cost' in p) o.cost = int(p.cost, LIM.cost) || 0;
    if ('copies' in p) o.copies = int(p.copies, LIM.copies) || 1;
    if ('art' in p) { const a = txt(p.art, 40).replace(/[^\w-]/g, ''); if (a) o.art = a; }
    if (kind === 'court') {
      if ('role' in p) o.role = ROLES.includes(p.role) ? p.role : null;
      if ('fx' in p) o.fx = cleanOps(p.fx, probs, 'эффект', true);
      if ('plot' in p) o.plot = PLOTS.includes(p.plot) ? p.plot : null;
      if ('pfx' in p) o.pfx = cleanOps(p.pfx, probs, 'замысел', false);
      if ('pon' in p) o.pon = cleanTrig(p.pon, probs);
    } else if (kind === 'estate') {
      if ('t' in p) o.t = ETYPES.includes(p.t) ? p.t : 'land';
      if ('n' in p) o.n = Array.isArray(p.n) ? [...new Set(p.n.map(v => int(v, [1, 12])).filter(v => v))].sort((a, b) => a - b) : [];
      if ('inc' in p) o.inc = int(p.inc, LIM.inc) || 0;
      if ('perN' in p) o.perN = int(p.perN, LIM.perN) || 0; // доход «за каждое…» (Лавка, Кузница, Библиотека…)
      if ('p' in p) o.p = PROVS.includes(p.p) ? p.p : null;
    } else if (kind === 'ban') {
      if ('title' in p) o.title = txt(p.title);
      if ('tier' in p) o.tier = TIERS.includes(p.tier) ? p.tier : 'v';
      if ('dir' in p) o.dir = DIRS.includes(p.dir) ? p.dir : 'trade';
      if ('upkeep' in p) o.upkeep = int(p.upkeep, LIM.upkeep) || 0;
      if ('mods' in p) { o.mods = {}; for (const [k, v] of Object.entries(p.mods || {})) { if (!MODS[k]) { probs.push(`свойство «${txt(k, 20)}» — нет в игре`); continue; } const n = MODS[k].num ? int(v, LIM.mod) : 1; if (n) o.mods[k] = n; } }
      if ('on' in p) o.on = cleanTrig(p.on, probs);
      if ('fx' in p) o.fx = cleanOps(p.fx, probs, 'эффект', false);
    }
    return o;
  }

  // ---------- новая карта: все поля ----------
  const UPK = { v: D.RULES.vassalUpkeep, l: D.RULES.lordUpkeep, g: D.RULES.greatUpkeep, w: 1 };
  function blank(kind) {
    if (kind === 'court') return { new: true, name: 'Новая карта', role: 'merchant', cost: 3, copies: 2, fx: [['gold', 2]], plot: null, pfx: [], pon: null, art: null };
    if (kind === 'estate') return { new: true, name: 'Новое владение', t: 'land', n: [5], inc: 2, cost: 3, p: 'S', copies: 3, art: null };
    return { new: true, name: 'Новое знамя', title: 'новый союзник', tier: 'v', dir: 'trade', cost: 10, upkeep: UPK.v, mods: { startGold: 1 }, on: null, fx: [], art: null };
  }
  function make(kind, id, o) {
    if (kind === 'court') { const c = { name: o.name, role: o.role || null, cost: o.cost || 0, fx: o.fx && o.fx.length ? o.fx : [['gold', 1]], copies: o.copies || 2 }; if (o.plot && o.pfx && o.pfx.length && (o.plot === 'timed' || o.pon)) { c.plot = o.plot; c.pfx = o.pfx; if (o.plot === 'on') c.pon = o.pon; } return c; }
    if (kind === 'estate') return { name: o.name, n: o.n && o.n.length ? o.n : [6], t: o.t || 'land', inc: o.inc || 0, cost: o.cost || 0, p: o.p || null, copies: o.copies || 3 };
    const b = { id, tier: o.tier || 'v', dir: o.dir || 'trade', name: o.name, title: o.title || '', cost: o.cost || 0, mods: o.mods || {}, prod: {}, tax: null, upkeep: o.upkeep != null ? o.upkeep : UPK[o.tier || 'v'], take: null, heir: null, needs: null, black: null, on: o.on && o.fx && o.fx.length ? o.on : null, fx: o.on && o.fx && o.fx.length ? o.fx : null, off: null };
    return b;
  }

  // ---------- применить набор ----------
  let cur = '', touched = { court: new Set(), estate: new Set(), ban: new Set() }, ARTO = {}, applied = null;
  function restore() {
    const A = artMap();
    for (const k of KINDS) {
      const M = D[MAP[k]];
      for (const id of touched[k]) {
        if (BASE[k][id]) M[id] = clone(BASE[k][id]); else delete M[id];
        if (BASE_NEEDS[k][id]) D.NEEDS[k][id] = BASE_NEEDS[k][id]; else delete D.NEEDS[k][id];
        if (A) { if (BASE_ART[id]) A[id] = BASE_ART[id]; else delete A[id]; }
      }
      touched[k] = new Set();
    }
    ARTO = {};
  }
  const ART_KEY = { court: 'c', estate: 'e', ban: 'b' }, DEF_ART = { court: 'herald', estate: 'field', ban: 'b_grain' };
  function put(set) {
    const A = artMap();
    for (const k of KINDS) {
      const M = D[MAP[k]];
      for (const [id, raw] of Object.entries(set[k] || {})) {
        if (!/^[\w-]{1,24}$/.test(id)) continue;
        const p = clean(k, raw), isNew = !BASE[k][id];
        if (isNew && !p.new) continue; // правка карты, которой нет в этой версии игры
        let c;
        if (isNew) c = make(k, id, p);
        else {
          c = Object.assign(clone(BASE[k][id]), p); delete c.new;
          if (k === 'court') { if (c.plot === 'on' && !c.pon) c.plot = null; if (c.plot && !(c.pfx && c.pfx.length)) c.plot = null; if (!c.plot) { delete c.plot; delete c.pfx; delete c.pon; } if (!(c.fx && c.fx.length)) c.fx = [['gold', 1]]; }
          if (k === 'ban' && !(c.on && c.fx && c.fx.length)) { c.on = null; c.fx = null; }
          if (k === 'estate' && !(c.n && c.n.length) && ETYPES.includes(c.t)) c.n = BASE[k][id].n;
        }
        if (p.off && !(k === 'ban' && c.heir)) c.off = true; else if (k !== 'ban') delete c.off; else if (!BASE[k][id] || !BASE[k][id].off) c.off = null; // наследника Дома не убрать
        if (k === 'ban' && (isNew || ['mods', 'on', 'fx'].some(f => f in p))) c.text = banText(c);
        M[id] = c; touched[k].add(id);
        const nd = isNew ? needsOf(k, c) : andNeeds([BASE_NEEDS[k][id], needsOf(k, c)]);
        if (nd) D.NEEDS[k][id] = nd; else delete D.NEEDS[k][id];
        const art = p.art || (isNew ? DEF_ART[k] : null); // новой карте без рисунка — рисунок по умолчанию
        if (art) { ARTO[ART_KEY[k] + ':' + id] = `art/${art}.svg`; if (A && k !== 'ban') A[id] = `art/${art}.svg`; }
      }
    }
  }
  // набор → данные игры; true — что-то поменялось (надо перерисовать карты)
  function apply(set) {
    const s = set && typeof set === 'object' ? set : null;
    const key = s ? JSON.stringify([s.court || {}, s.estate || {}, s.ban || {}]) : '';
    if (key === cur) { applied = s; return false; }
    restore(); if (s) put(s); cur = key; applied = s;
    return true;
  }
  const current = () => applied;
  const artOf = (k, id) => ARTO[k + ':' + id] || null;
  const isBase = (kind, id) => !!BASE[kind][id];
  const base = (kind, id) => BASE[kind][id];
  const changed = (set) => KINDS.flatMap(k => Object.keys((set && set[k]) || {}).map(id => ({ kind: k, id })));
  const count = (set) => { const c = { edit: 0, add: 0, off: 0 }; for (const { kind, id } of changed(set)) { const p = set[kind][id]; if (p.new) c.add++; else if (p.off) c.off++; else c.edit++; } return c; };

  // ---------- описание карты одной строкой ----------
  function line(kind, c) {
    if (!c) return '';
    if (kind === 'court') return `${c.cost || 0}🪙 · ${c.role ? D.ROLES[c.role].name : 'без роли'} · ${D.fxText(c.fx || [])}${c.plot && c.pfx ? ` · ${c.plot === 'on' ? `замысел (${R11.trigShort(c.pon)})` : 'подготовка'}: ${D.fxText(c.pfx)}` : ''}`;
    if (kind === 'estate') return `${c.n && c.n.length ? D.numText(c.n) + ' · ' : ''}${(D.ETYPE[c.t] || {}).name || c.t} · ${D.estateText(c)} · ${c.cost}🪙${c.p ? ' · ' + D.PROV[c.p].name : ''}`;
    return `${(D.TIERS[c.tier] || {}).name || c.tier} · ${c.cost}🪙${c.upkeep ? ` · содержание ${c.upkeep}🪙` : ''} · ${c.text || banText(c)}`;
  }
  // ---------- что изменилось ----------
  const FIELD = { name: 'название', cost: 'цена', copies: 'копий', role: 'роль', fx: 'эффекты', plot: 'отложить', pfx: 'замысел', pon: 'условие замысла', t: 'вид', n: 'числа', inc: 'доход', perN: 'доход за каждое', p: 'провинция', title: 'титул', tier: 'ярус', dir: 'направление', upkeep: 'содержание', mods: 'свойства', on: 'срабатывание', art: 'рисунок' };
  function val(kind, f, v) {
    if (v == null || (Array.isArray(v) && !v.length)) return '—';
    if (f === 'fx' || f === 'pfx') return D.fxText(v);
    if (f === 'pon' || f === 'on') return R11.trigShort(v);
    if (f === 'role') return D.ROLES[v] ? D.ROLES[v].name : 'без роли';
    if (f === 't') return (D.ETYPE[v] || {}).name || v;
    if (f === 'n') return D.numText(v);
    if (f === 'p') return D.PROV[v] ? D.PROV[v].name : 'без провинции';
    if (f === 'tier') return (D.TIERS[v] || {}).name || v;
    if (f === 'dir') return (D.DIRS[v] || {}).name || v;
    if (f === 'plot') return v === 'on' ? 'замысел' : v === 'timed' ? 'подготовка' : 'нет';
    if (f === 'mods') return Object.keys(v).length ? Object.entries(v).map(([k, n]) => modText(k, n)).join('; ') : 'нет';
    if (f === 'cost' || f === 'inc' || f === 'upkeep' || f === 'perN') return `${v}🪙`;
    return String(v);
  }
  function diff(set) {
    const out = [];
    for (const { kind, id } of changed(set)) {
      const p = clean(kind, set[kind][id]), b = BASE[kind][id];
      if (!b && !p.new) continue;
      const nm = p.name || (b && b.name) || id;
      if (!b) { out.push({ kind, id, name: nm, add: true, text: `${KIND_NEW[kind]} — ${line(kind, kind === 'ban' ? Object.assign(make(kind, id, p), { text: banText(make(kind, id, p)) }) : make(kind, id, p))}` }); continue; }
      if (p.off) { out.push({ kind, id, name: nm, off: true, text: 'убрана из игры' }); continue; }
      const ch = Object.keys(p).filter(f => FIELD[f] && JSON.stringify(p[f]) !== JSON.stringify(b[f] == null ? null : b[f]) && !(f === 'pfx' && !p.plot && !b.plot));
      if (ch.length) out.push({ kind, id, name: b.name, text: ch.map(f => `${FIELD[f]}: ${val(kind, f, b[f])} → ${val(kind, f, p[f])}`).join('; ') });
    }
    return out;
  }
  // ---------- проверка набора ----------
  function validate(set) {
    const bad = [];
    for (const { kind, id } of changed(set)) {
      const probs = [], raw = set[kind][id], p = clean(kind, raw, probs), b = BASE[kind][id], nm = p.name || (b && b.name) || id;
      if (!b && !p.new) probs.push('такой карты нет в этой версии игры');
      const c = b ? Object.assign({}, b, p) : p;
      if (kind === 'court' && !p.off && !(c.fx && c.fx.length)) probs.push('нет эффекта — сыграть её нечего');
      if (kind === 'court' && c.plot === 'on' && !c.pon) probs.push('замысел без условия — он не сработает');
      if (kind === 'court' && c.plot && !(c.pfx && c.pfx.length)) probs.push('отложить можно, но эффекта у замысла нет');
      if (kind === 'estate' && ETYPES.includes(c.t) && !(c.n && c.n.length)) probs.push('нет чисел кубика — владение не сработает');
      if (kind === 'ban' && !p.off && !Object.keys(c.mods || {}).length && !(c.on && c.fx && c.fx.length)) probs.push('без свойств — только в счёт победы');
      for (const pr of probs) bad.push({ kind, id, name: nm, problem: pr });
    }
    return bad;
  }
  // ---------- текстом: для Claude и для другого устройства ----------
  const HEAD = 'Претенденты · набор карт';
  function exportText(set, ver = '') {
    const d = diff(set);
    const lines = [`${HEAD} «${set.name}»${ver ? ` · версия игры ${ver}` : ''}`, '', d.length ? 'Что изменилось:' : 'Пока без изменений.'];
    for (const k of KINDS) { const xs = d.filter(x => x.kind === k); if (xs.length) { lines.push(`${KIND_NAME[k]}:`); for (const x of xs) lines.push(`- ${x.name}: ${x.text}`); } }
    const data = { v: 1, name: set.name };
    for (const k of KINDS) if (set[k] && Object.keys(set[k]).length) data[k] = set[k];
    lines.push('', '--- данные набора (не меняйте руками) ---', JSON.stringify(data));
    return lines.join('\n');
  }
  // текст → набор (без id: его даёт хранилище); ошибка — исключение со словами для человека
  function importText(text) {
    const s = String(text || ''), a = s.indexOf('{"v":'), b = s.lastIndexOf('}');
    if (a < 0 || b < a) throw new Error('В тексте нет данных набора — скопируйте его целиком, вместе со строкой после «данные набора».');
    let x; try { x = JSON.parse(s.slice(a, b + 1)); } catch (e) { throw new Error('Данные набора повреждены — скопируйте текст ещё раз целиком.'); }
    if (!x || x.v !== 1) throw new Error('Это не набор карт или он из другой версии игры.');
    const set = { v: 1, name: txt(x.name) || 'Набор из текста' };
    for (const k of KINDS) { set[k] = {}; for (const [id, p] of Object.entries(x[k] || {}).slice(0, 300)) if (/^[\w-]{1,24}$/.test(id) && (BASE[k][id] || (p && p.new))) set[k][id] = clean(k, p); }
    return set;
  }
  const newId = (kind) => 'x' + ({ court: 'c', estate: 'e', ban: 'b' })[kind] + Math.random().toString(36).slice(2, 7);

  // ---------- проверка ботами ----------
  // o: { games, modules, set, compare, seed, onProgress(done, total), stop() → true — прервать, np }
  const tick = () => new Promise(r => { if (typeof MessageChannel !== 'undefined') { const ch = new MessageChannel(); ch.port1.onmessage = () => { ch.port1.close(); r(); }; ch.port2.postMessage(0); } else setTimeout(r, 0); });
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  function holdings(p, kind, id) {
    if (kind === 'court') return ['deck', 'hand', 'discard', 'inPlay'].reduce((t, z) => t + (p[z] || []).filter(x => x === id).length, 0) + (p.plots || []).filter(x => (x && x.id) === id).length;
    if (kind === 'estate') return (p.estates || []).filter(e => e.id === id).length;
    return ['vassals', 'lords', 'greats', 'wand'].reduce((t, z) => t + (p[z] || []).filter(x => x === id).length, 0);
  }
  async function simulate(E, o) {
    const prev = applied, set = o.set, np = o.np || 2, games = Math.max(1, o.games || 20), sides = o.compare ? ['base', 'set'] : ['set'];
    const watch = changed(set).filter(x => !(set[x.kind][x.id] || {}).off);
    const mk = () => ({ games: 0, errs: 0, rounds: 0, win: {}, seat: {}, card: {} });
    const res = { set: mk(), base: o.compare ? mk() : null, total: games * sides.length };
    let done = 0, t0 = now();
    const houseOk = (h) => { const k = D.NEEDS.house && D.NEEDS.house[h]; return !k || k.split('|').some(x => x.split('&').every(y => !o.modules || o.modules.includes(y))); };
    const pool = Object.keys(D.HOUSES).filter(houseOk);
    try {
      for (let g = 0; g < games; g++) {
        let sd = (o.seed || 1000) + g * 7919;
        const rnd = () => { sd = (sd * 1103515245 + 12345) % 2147483648; return sd / 2147483648; };
        const hs = [...pool].sort(() => rnd() - 0.5).slice(0, np);
        for (const side of sides) {
          if (o.stop && o.stop()) return Object.assign(res, { stopped: true });
          const A = res[side];
          apply(side === 'set' ? set : null);
          let S;
          try {
            S = E.newGame({ seed: (o.seed || 1000) + g * 17 + np, players: hs.map(h => ({ house: h, isBot: true })), modules: o.modules, cset: side === 'set' ? set : null });
            S.sim = true;
            let guard = 0;
            while (S.winner === null && guard++ < 4000) { await E.runTurn(S); if (now() - t0 > 24) { await tick(); t0 = now(); if (o.stop && o.stop()) break; } }
          } catch (e) { A.errs++; if (o.onError) o.onError(e); }
          done++;
          if (S && S.winner !== null && S.winner !== undefined) {
            A.games++; A.rounds += S.round;
            for (const p of S.players) A.seat[p.house] = (A.seat[p.house] || 0) + 1;
            const w = S.players[S.winner].house; A.win[w] = (A.win[w] || 0) + 1;
            for (const { kind, id } of watch) {
              const key = kind + ':' + id, x = A.card[key] || (A.card[key] = { held: 0, holders: 0, holderWins: 0 });
              for (const p of S.players) { const n = holdings(p, kind, id); x.held += n; if (n) { x.holders++; if (p.i === S.winner) x.holderWins++; } }
            }
          }
          if (o.onProgress) o.onProgress(done, res.total);
          await tick(); t0 = now();
        }
      }
      return res;
    } finally { apply(prev); }
  }
  // итог проверки: строки по Домам — с набором, без, разница
  function simTable(res) {
    const hs = Object.keys(Object.assign({}, res.set.seat, res.base ? res.base.seat : {}));
    const pct = (A, h) => (A && A.seat[h] ? Math.round(100 * (A.win[h] || 0) / A.seat[h]) : null);
    return hs.map(h => ({ house: h, set: pct(res.set, h), base: res.base ? pct(res.base, h) : null, games: res.set.seat[h] || 0 }))
      .sort((a, b) => (b.set || 0) - (a.set || 0));
  }

  return { KINDS, KIND_NAME, KIND_ONE, MODS, ROLES, ETYPES, PROVS, TIERS, DIRS, PLOTS, PLAY_NO, LIM, apply, current, clean, blank, make, validate, diff, line, banText, modText,
    exportText, importText, newId, artOf, isBase, base, changed, count, needsOf, simulate, simTable, HEAD };
})();
if (typeof module !== 'undefined') module.exports = CSET;
