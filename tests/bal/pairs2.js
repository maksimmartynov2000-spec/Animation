// Точный замер Домов по наборам (очередь 11): каждое сочетание Домов (и кто ходит первым) — поровну.
// node tests/bal/pairs2.js [sets=pairs|singles|basic|all|list:faith+spy,bad] [se=2 | reps=N] [workers=4] [salt=0] [patch=file.json] [only=owl:serpent,...] out=file.json
// Пишет в out: по каждому набору и Дому — партии/победы, против кого, что покупал, каких знамён набрал, какие веры принял,
// сколько шпионил, осаждал, проводил ритуалов и т. п. Разбор — tests/bal/pairs2-report.js, почему Дом силён/слаб — tests/bal/pairs2-why.js, сравнить с правкой — tests/bal/cmp.js
const path = require('path'), fs = require('fs'), cp = require('child_process');
const SRC = path.resolve(__dirname, '../../src') + '/';
const ARGS = Object.fromEntries(process.argv.slice(2).map(a => { const i = a.indexOf('='); return i < 0 ? [a, '1'] : [a.slice(0, i), a.slice(i + 1)]; }));
const PICK = (ARGS.pick || 'sins,sieges,spy,bad,plots,wand,anom,disc').split(','); // очередь 12: «Грехи» вместо «Веры» (старый набор — pick=faith,sieges,...)

function loadDE() {
  const D = require(SRC + 'data.js'); global.DATA = D;
  const deep = (dst, src) => { for (const k in src) { if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k]) && dst[k] && typeof dst[k] === 'object') deep(dst[k], src[k]); else if (src[k] === null) delete dst[k]; else dst[k] = src[k]; } };
  const pt = ARGS.patch ? JSON.parse(fs.readFileSync(ARGS.patch, 'utf8')) : null;
  if (pt) for (const sec of ['RULES', 'ESTATES', 'COURT', 'BAN', 'HOUSES', 'FAITHS', 'NEEDS']) if (pt[sec]) deep(D[sec], pt[sec]);
  const E = require(SRC + 'engine.js');
  if (pt && pt.PERSONAS) deep(E.PERSONAS, pt.PERSONAS);
  if (pt && pt.NATURAL) Object.assign(E.NATURAL, pt.NATURAL);
  return { D, E };
}
function sets(spec) {
  const out = [];
  const add = (mods) => out.push(['lords', ...mods]);
  if (spec === 'basic' || spec === 'all') add([]);
  if (spec === 'singles' || spec === 'all') for (const m of PICK) add([m]);
  if (spec === 'pairs' || spec === 'all') for (let i = 0; i < PICK.length; i++) for (let j = i + 1; j < PICK.length; j++) add([PICK[i], PICK[j]]);
  if (spec.startsWith('list:')) for (const s of spec.slice(5).split(',')) add(s === 'basic' ? [] : s.split('+').filter(Boolean));
  return out;
}
const keyOf = (mods) => mods.slice(1).join('+') || 'basic';
const hash = (...xs) => { let h = 2166136261 >>> 0; for (const x of xs) for (const ch of String(x) + '|') { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h | 0; };

if (ARGS.worker) {
  const { D, E } = loadDE(); const DD = D;
  const jobs = JSON.parse(fs.readFileSync(ARGS.jobs, 'utf8')).filter((_, i) => i % +ARGS.of === +ARGS.worker - 1);
  const R = {};
  const inc = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
  let cur = null;
  E.setHooks({ event(S, type, d) {
    if (!cur || S !== cur.S) return;
    const st = (i) => cur.st[i];
    if (type === 'buy') { inc(st(d.p), d.estate ? 'buyE' : 'buyC'); (cur.bought[d.p][d.id] = (cur.bought[d.p][d.id] || 0) + 1); if (ARGS.cardgold) inc(st(d.p), 'b_' + d.id); }
    else if (type === 'play') { inc(st(d.p), d.plot ? 'playPlot' : 'play'); if (ARGS.cardgold && d.gold > 0) inc(st(d.p), 'cg_' + d.id, d.gold); } // cardgold=1 — золото по картам (очередь 14)
    else if (type === 'regalia') { inc(st(d.p), 'reg' + d.tier); cur.bans[d.p][d.id] = 1; if (ARGS.cardgold) inc(st(d.p), 'r_' + d.id); }
    else if (type === 'houseAct') { inc(st(d.p), 'act'); inc(st(d.p), 'actGold', d.gold || 0); }
    else if (type === 'faith') { if (d.adopt) { inc(st(d.p), 'faith'); cur.faiths[d.p][d.id] = 1; } else inc(st(d.p), 'renounce'); }
    else if (type === 'ritual') { if (d.id) inc(st(d.p), 'ritual'); }
    else if (type === 'miracle') { inc(st(d.p), 'miracle'); }
    else if (type === 'plot') { inc(st(d.p), 'plot'); }
    else if (type === 'spy') { inc(st(d.a), 'spyA'); if (d.ok) inc(st(d.a), 'spyAok'); inc(st(d.t), 'spyT'); if (d.ok) inc(st(d.t), 'spyTok'); if (d.buyoff) inc(st(d.t), 'buyoff'); if (d.ok && d.amt) { inc(st(d.a), 'spyAmt', d.amt); inc(st(d.t), 'spyAmtLost', d.amt); } if (d.ok) { const kind = d.unseat ? 'Unseat' : d.plantEstate ? 'Plant' : d.grab ? 'Grab' : d.none ? 'None' : 'Gold'; inc(st(d.a), 'spy' + kind); inc(st(d.t), 'lost' + kind); } }
    else if (type === 'siege') { inc(st(d.a), 'sigA'); if (d.win) inc(st(d.a), 'sigAwin'); inc(st(d.t), 'sigT'); if (d.win) inc(st(d.t), 'sigTlost'); if (d.win && d.gold) { inc(st(d.a), 'sigGold', d.gold); inc(st(d.t), 'sigGoldLost', d.gold); } }
    else if (type === 'beda') { if (d.p != null) inc(st(d.p), 'bedaT'); if (d.by != null && d.by !== d.p) inc(st(d.by), 'bedaBy'); }
    else if (type === 'ruin') { if (d.p != null) inc(st(d.p), 'ruinT'); if (d.by != null && d.by !== d.p) inc(st(d.by), 'ruinBy'); if (d.hex) inc(st(1 - d.p), 'hexRuin'); }
    else if (type === 'curse') { inc(st(d.p), 'curse'); }
    else if (type === 'retire') { inc(st(d.p), 'retire'); }
    else if (type === 'seat') { inc(st(d.p), 'seat'); }
    else if (type === 'sin') { if (d.p != null) inc(st(d.p), 'sin'); }
    else if (type === 'raidNow') { inc(st(d.p), 'raid'); for (const x of d.ev || []) if (x.amt > 0 && x.from != null && x.from !== x.to) { inc(st(x.to), 'boardGot', x.amt); inc(st(x.from), 'boardLost', x.amt); } }
    // очередь 14: доход по видам, набеги между игроками, перебросы «от набега», золото осад
    else if (type === 'income') {
      for (const x of d.ev || []) {
        if (x.repair) { inc(st(x.to), 'repair'); continue; }
        if (!(x.amt > 0)) continue;
        if ((x.t === 'raid' || x.t === 'hold') && x.from != null && x.from !== x.to) { inc(st(x.to), 'raidGot', x.amt); inc(st(x.from), 'raidLost', x.amt); }
        else if (x.t === 'raid') inc(st(x.to), 'raidOwn', x.amt);
        else if (x.t === 'land') inc(st(x.to), d.a === x.to ? 'landOwn' : 'landOff', x.amt);
        else if (x.t === 'craft') inc(st(x.to), 'craftInc', x.amt);
        else if (x.t === 'bad' && x.from != null) { inc(st(x.to), 'taxGot', x.amt); inc(st(x.from), 'taxLost', x.amt); }
      }
    }
    else if (type === 'dice' && !d.final && !d.peek) {
      if (d.re === 'all' && cur.dv[d.p]) {
        inc(st(d.p), 'reroll');
        const r = cur.dv[d.p].reduce((a, b) => a + b, 0);
        const hit = S.players.some(o => o.i !== d.p && o.estates.some(e => !e.ruined && DD.ESTATES[e.id] && DD.ESTATES[e.id].t === 'raid' && DD.ESTATES[e.id].n.includes(r)));
        if (hit) inc(st(d.p), 'dodge');
      }
      cur.dv[d.p] = d.vals;
    }
  } });
  (async () => {
    let done = 0;
    for (const j of jobs) {
      const mods = j.mods, key = keyOf(mods);
      const players = [j.a, j.b].map(h => ({ house: h, isBot: true, skill: 'normal', persona: E.NATURAL[h] || 'base' }));
      const S = E.newGame({ seed: hash(key, j.a, j.b, j.r, ARGS.salt || 0) & 0x7fffffff, modules: mods, players, first: 0 });
      cur = { S, st: [{}, {}], bought: [{}, {}], bans: [{}, {}], faiths: [{}, {}], dv: {} };
      let guard = 0, l9 = null;
      const lead = () => { const sc = S.players.map(p => E.regCount(p) * 100 + p.gold * 0.5); const mx = Math.max(...sc); return sc.filter(x => x === mx).length === 1 ? sc.indexOf(mx) : -1; };
      while (S.winner === null && guard++ < 1500) { await E.runTurn(S); if (l9 == null && S.round >= 9) l9 = lead(); }
      const C = R[key] = R[key] || { games: 0, timeouts: 0, rounds: 0, lead9: [0, 0], close: 0, h: {} };
      if (S.winner === null) { C.timeouts++; continue; }
      C.games++; C.rounds += S.round;
      if (l9 != null && l9 >= 0) { C.lead9[0]++; if (l9 === S.winner) C.lead9[1]++; }
      const w = S.players[S.winner];
      if (S.players.some(p => p !== w && E.regCount(p) >= E.regCount(w) - 1)) C.close++;
      S.players.forEach((p, i) => {
        const won = p === w ? 1 : 0, o = S.players[1 - i];
        const H = C.h[p.house] = C.h[p.house] || { n: 0, w: 0, first: [0, 0], vs: {}, st: {}, stW: {}, card: {}, ban: {}, faith: {}, regs: 0, rounds: 0 };
        H.n++; H.w += won; H.rounds += S.round; H.regs += E.regCount(p);
        if (i === S.first) { H.first[0]++; H.first[1] += won; }
        const V = H.vs[o.house] = H.vs[o.house] || [0, 0]; V[0]++; V[1] += won;
        for (const k of ['rollInc', 'raidInc', 'stolen', 'cardGold', 'startInc', 'upkeep', 'lost']) if (p.stats[k]) cur.st[i]['s_' + k] = p.stats[k];
        cur.st[i].gold = p.gold; cur.st[i].win = won; cur.st[i].rounds = S.round; cur.st[i].regs = E.regCount(p);
        for (const k in cur.st[i]) { inc(H.st, k, cur.st[i][k]); if (won) inc(H.stW, k, cur.st[i][k]); }
        // очередь 14: то же по сопернику — для разбора пар (tests/bal/pair-why.js)
        const VS = (H.vsst = H.vsst || {})[o.house] = H.vsst[o.house] || { n: 0 }; VS.n++;
        for (const k in cur.st[i]) inc(VS, k, cur.st[i][k]);
        for (const id in cur.bought[i]) { const c = H.card[id] = H.card[id] || [0, 0, 0]; c[0]++; c[1] += won; c[2] += cur.bought[i][id]; }
        for (const id in cur.bans[i]) { const c = H.ban[id] = H.ban[id] || [0, 0]; c[0]++; c[1] += won; }
        for (const id in cur.faiths[i]) { const c = H.faith[id] = H.faith[id] || [0, 0]; c[0]++; c[1] += won; }
      });
      if (++done % 250 === 0) process.stderr.write(`w${ARGS.worker} ${done}/${jobs.length}\n`);
    }
    process.stdout.write(JSON.stringify(R));
  })();
} else {
  const { D, E } = loadDE();
  const SETS = sets(ARGS.sets || 'pairs');
  const se = +(ARGS.se || 2) / 100;
  const jobs = [];
  for (const mods of SETS) {
    const m = { mod: Object.fromEntries(D.MODULE_KEYS.map(k => [k, mods.includes(k)])) };
    const pool = Object.keys(D.HOUSES).filter(h => E.cardOn(m, 'house', h));
    const k = pool.length, need = Math.ceil(0.25 / (se * se)); // появлений Дома, чтобы ошибка была se (при ~50%)
    const reps = ARGS.reps ? +ARGS.reps : Math.ceil(need / (2 * (k - 1)));
    // only=owl:serpent,wolf:bear — только эти пары (в обоих порядках), bear:* — все пары Медведя
    const ONLY = ARGS.only ? ARGS.only.split(',').map(x => x.split(':')) : null;
    const eq = (x, h) => x === '*' || x === h; // bear:* — все пары Медведя
    const want = (a, b) => !ONLY || ONLY.some(([x, y]) => (eq(x, a) && eq(y, b)) || (eq(x, b) && eq(y, a)));
    for (const a of pool) for (const b of pool) if (a !== b && want(a, b)) for (let r = 0; r < reps; r++) jobs.push({ mods, a, b, r: r + (+ARGS.rep0 || 0) });
  }
  // перемешать, чтобы рабочие шли с одной скоростью
  let s = 12345; const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; };
  for (let i = jobs.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [jobs[i], jobs[j]] = [jobs[j], jobs[i]]; }
  const W = +(ARGS.workers || 4);
  const jf = path.join(require('os').tmpdir(), `pretendenty-jobs-${process.pid}.json`); fs.writeFileSync(jf, JSON.stringify(jobs));
  console.log(`наборов ${SETS.length} · партий ${jobs.length} · рабочих ${W}`);
  const t0 = Date.now();
  const pass = process.argv.slice(2).filter(a => !/^(workers|out|sets|se|reps)=/.test(a));
  const runs = Array.from({ length: W }, (_, i) => new Promise((res, rej) => {
    const ch = cp.spawn(process.execPath, ['--max-old-space-size=2048', __filename, 'worker=' + (i + 1), 'of=' + W, 'jobs=' + jf, ...pass], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = ''; ch.stdout.on('data', d => out += d);
    ch.stderr.on('data', d => { const t = String(d).trim().split('\n').pop(); if (i === 0 && /^w1 /.test(t)) console.log(`${t} · ${((Date.now() - t0) / 60000).toFixed(1)} мин`); else if (!/^w\d /.test(t)) console.error(t); });
    ch.on('close', (c) => { try { res(JSON.parse(out)); } catch (e) { rej(new Error('worker ' + i + ' code ' + c + ': ' + out.slice(0, 300))); } });
  }));
  Promise.all(runs).then(rs => {
    fs.unlinkSync(jf);
    const T = {};
    const addNum = (a, b) => { for (const k in b) a[k] = (a[k] || 0) + b[k]; };
    const addArr = (a, b) => { for (const k in b) { const x = a[k] = a[k] || b[k].map(() => 0); b[k].forEach((v, i) => { x[i] += v; }); } };
    for (const r of rs) for (const key in r) {
      const c = r[key], C = T[key] = T[key] || { games: 0, timeouts: 0, rounds: 0, lead9: [0, 0], close: 0, h: {} };
      C.games += c.games; C.timeouts += c.timeouts; C.rounds += c.rounds; C.close += c.close; C.lead9[0] += c.lead9[0]; C.lead9[1] += c.lead9[1];
      for (const h in c.h) {
        const x = c.h[h], H = C.h[h] = C.h[h] || { n: 0, w: 0, first: [0, 0], vs: {}, st: {}, stW: {}, card: {}, ban: {}, faith: {}, regs: 0, rounds: 0 };
        H.n += x.n; H.w += x.w; H.regs += x.regs; H.rounds += x.rounds; H.first[0] += x.first[0]; H.first[1] += x.first[1];
        addArr(H.vs, x.vs); addNum(H.st, x.st); addNum(H.stW, x.stW);
        if (x.vsst) { H.vsst = H.vsst || {}; for (const o in x.vsst) addNum(H.vsst[o] = H.vsst[o] || {}, x.vsst[o]); } addArr(H.card, x.card); addArr(H.ban, x.ban); addArr(H.faith, x.faith);
      }
    }
    const outFile = ARGS.out || path.join(require('os').tmpdir(), 'pairs2.json');
    fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
    fs.writeFileSync(outFile, JSON.stringify(T));
    const tot = Object.values(T).reduce((s, c) => s + c.games, 0), to = Object.values(T).reduce((s, c) => s + c.timeouts, 0);
    console.log(`готово: партий ${tot}, не доиграно ${to} · ${((Date.now() - t0) / 60000).toFixed(1)} мин → ${outFile}`);
  }).catch(e => { console.error(e.message); process.exit(1); });
}
