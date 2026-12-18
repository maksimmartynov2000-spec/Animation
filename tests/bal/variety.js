// Разнообразие партий вдвоём (декабрь 2026, после 11.29): смена лидера, отыгрыши, какими путями побеждают, характеры ботов.
// node tests/bal/variety.js [mode=houses|personas] [sets=all|basic|singles|pairs|list:spy+bad,...] [reps=N] [workers=4] [salt=0] [patch=file.js] out=file.json
//  mode=houses   — каждый Дом со своим «родным» характером (как в pairs2.js), все пары Домов в обоих порядках, reps на пару.
//  mode=personas — Дома случайные, характеры ботов (PERSONAS) — все пары в обоих порядках, reps на пару: нет ли одного
//                  характера, который выигрывает почти всегда.
// Пишет по каждому набору: партии, круги, смены лидера, «отыгрался» (победил, отставая на 9-м круге / на 2+ знамени),
// по каким направлениям знамён набран победитель (торговля, наука, война, интриги, вера), откуда у него золото,
// и победы по Домам/характерам. Разбор — node tests/bal/variety-report.js file.json
const path = require('path'), fs = require('fs'), cp = require('child_process');
const SRC = path.resolve(__dirname, '../../src') + '/';
const ARGS = Object.fromEntries(process.argv.slice(2).map(a => { const i = a.indexOf('='); return i < 0 ? [a, '1'] : [a.slice(0, i), a.slice(i + 1)]; }));
const PICK = (ARGS.pick || 'sins,sieges,spy,bad,plots,wand,anom,disc').split(',');
const MODE = ARGS.mode || 'houses';
const PERS = (ARGS.pers || 'base,econ,land,craft,war,sea,spy,sci,faith,court,omen,rush,deck').split(',');

function loadDE() {
  const D = require(SRC + 'data.js'); global.DATA = D;
  if (ARGS.patch) require(path.resolve(ARGS.patch))(D); // правка данных для проб: module.exports = (D) => { ... }
  const E = require(SRC + 'engine.js');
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
const inc = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
const blank = () => ({ games: 0, timeouts: 0, rounds: 0, rhist: {}, changes: 0, changesHist: {}, lead9: [0, 0], back9: 0, back2: 0, close: 0, path: {}, pure: 0, src: {}, who: {}, first: [0, 0] });

if (ARGS.worker) {
  const { D, E } = loadDE();
  const jobs = JSON.parse(fs.readFileSync(ARGS.jobs, 'utf8')).filter((_, i) => i % +ARGS.of === +ARGS.worker - 1);
  const R = {};
  (async () => {
    let done = 0;
    for (const j of jobs) {
      const key = keyOf(j.mods);
      const players = [0, 1].map(k => ({ house: j.h[k], isBot: true, skill: 'normal', persona: j.p[k] }));
      const S = E.newGame({ seed: hash(key, j.h, j.p, j.r, ARGS.salt || 0) & 0x7fffffff, modules: j.mods, players, first: 0 });
      // лидер после каждого круга: больше знамён, при равенстве — больше золота; ничья — нет лидера
      const score = (p) => E.regCount(p) * 1000 + p.gold;
      let guard = 0, lastRound = S.round, leader = -1, changes = 0, l9 = null; const maxDef = [0, 0];
      const look = () => {
        const sc = S.players.map(score), mx = Math.max(...sc);
        const L = sc.filter(x => x === mx).length === 1 ? sc.indexOf(mx) : -1;
        if (L >= 0 && leader >= 0 && L !== leader) changes++;
        if (L >= 0) leader = L;
        S.players.forEach((p, i) => { const d = E.regCount(S.players[1 - i]) - E.regCount(p); if (d > maxDef[i]) maxDef[i] = d; });
        if (l9 == null && S.round >= 9) l9 = L;
      };
      while (S.winner === null && guard++ < 1500) { await E.runTurn(S); if (S.round !== lastRound) { lastRound = S.round; look(); } }
      const C = R[key] = R[key] || blank();
      if (S.winner === null) { C.timeouts++; continue; }
      if (S.timeout) C.timeouts++;
      C.games++; C.rounds += S.round; inc(C.rhist, S.round);
      C.changes += changes; inc(C.changesHist, Math.min(changes, 6));
      const wi = S.winner, w = S.players[wi], o = S.players[1 - wi];
      if (l9 != null && l9 >= 0) { C.lead9[0]++; if (l9 === wi) C.lead9[1]++; else C.back9++; }
      if (maxDef[wi] >= 2) C.back2++;
      if (E.regCount(o) >= E.regCount(w) - 1) C.close++;
      if (wi === S.first) C.first[1]++; C.first[0]++;
      // путь к победе: направления знамён победителя
      const dirs = {}; for (const id of [...w.vassals, ...w.lords, ...w.greats]) { const b = D.BAN[id]; if (b) inc(dirs, b.dir); }
      const tot = Object.values(dirs).reduce((a, b) => a + b, 0) || 1;
      const top = Object.entries(dirs).sort((a, b) => b[1] - a[1]);
      const main = top.length && top[0][1] / tot >= 0.5 ? top[0][0] : 'mix';
      inc(C.path, main); for (const d in dirs) inc(C.dirs = C.dirs || {}, d, dirs[d]); if (top.length && top[0][1] / tot >= 0.75) C.pure++;
      // откуда золото у победителя
      const s = w.stats, srcs = { roll: s.rollInc || 0, raid: (s.raidInc || 0) + (s.stolen || 0), card: s.cardGold || 0 };
      const sm = Object.entries(srcs).sort((a, b) => b[1] - a[1])[0][0]; inc(C.src, sm);
      // победы по Дому / характеру
      S.players.forEach((p, i) => { const k = MODE === 'personas' ? j.p[i] : j.h[i]; const W = C.who[k] = C.who[k] || [0, 0]; W[0]++; if (i === wi) W[1]++; });
      if (MODE === 'personas') { const a = j.p[wi], b = j.p[1 - wi]; const V = (C.vs = C.vs || {}); inc(V, a + '>' + b); }
      if (++done % 250 === 0) process.stderr.write(`w${ARGS.worker} ${done}/${jobs.length}\n`);
    }
    process.stdout.write(JSON.stringify(R));
  })();
} else {
  const { D, E } = loadDE();
  const SETS = sets(ARGS.sets || 'all');
  const reps = +(ARGS.reps || 4);
  const jobs = [];
  let s = 777 + (+ARGS.salt || 0); const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; };
  for (const mods of SETS) {
    const m = { mod: Object.fromEntries(D.MODULE_KEYS.map(k => [k, mods.includes(k)])) };
    const pool = Object.keys(D.HOUSES).filter(h => E.cardOn(m, 'house', h));
    if (MODE === 'personas') {
      for (const a of PERS) for (const b of PERS) if (a !== b) for (let r = 0; r < reps; r++) {
        const ha = pool[Math.floor(rnd() * pool.length)]; let hb; do { hb = pool[Math.floor(rnd() * pool.length)]; } while (hb === ha);
        jobs.push({ mods, h: [ha, hb], p: [a, b], r });
      }
    } else for (const a of pool) for (const b of pool) if (a !== b) for (let r = 0; r < reps; r++) jobs.push({ mods, h: [a, b], p: [E.NATURAL[a] || 'base', E.NATURAL[b] || 'base'], r });
  }
  for (let i = jobs.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [jobs[i], jobs[j]] = [jobs[j], jobs[i]]; }
  const W = +(ARGS.workers || 4);
  const jf = path.join(require('os').tmpdir(), `pretendenty-var-${process.pid}.json`); fs.writeFileSync(jf, JSON.stringify(jobs));
  console.log(`режим ${MODE} · наборов ${SETS.length} · партий ${jobs.length} · рабочих ${W}`);
  const t0 = Date.now();
  const pass = process.argv.slice(2).filter(a => !/^(workers|out|sets|reps)=/.test(a));
  const runs = Array.from({ length: W }, (_, i) => new Promise((res, rej) => {
    const ch = cp.spawn(process.execPath, ['--max-old-space-size=2048', __filename, 'worker=' + (i + 1), 'of=' + W, 'jobs=' + jf, ...pass], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = ''; ch.stdout.on('data', d => out += d);
    ch.stderr.on('data', d => { const t = String(d).trim().split('\n').pop(); if (i === 0 && /^w1 /.test(t)) console.log(`${t} · ${((Date.now() - t0) / 60000).toFixed(1)} мин`); else if (!/^w\d /.test(t)) console.error(t); });
    ch.on('close', (c) => { try { res(JSON.parse(out)); } catch (e) { rej(new Error('worker ' + i + ' code ' + c + ': ' + out.slice(0, 300))); } });
  }));
  Promise.all(runs).then(rs => {
    fs.unlinkSync(jf);
    const T = {};
    const add = (a, b) => { for (const k in b) { if (Array.isArray(b[k])) { a[k] = a[k] || b[k].map(() => 0); b[k].forEach((v, i) => { a[k][i] += v; }); } else if (b[k] && typeof b[k] === 'object') add(a[k] = a[k] || {}, b[k]); else a[k] = (a[k] || 0) + b[k]; } };
    for (const r of rs) for (const key in r) add(T[key] = T[key] || blank(), r[key]);
    const outFile = ARGS.out || path.join(require('os').tmpdir(), 'variety.json');
    fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
    fs.writeFileSync(outFile, JSON.stringify(T));
    const tot = Object.values(T).reduce((a, c) => a + c.games, 0), to = Object.values(T).reduce((a, c) => a + c.timeouts, 0);
    console.log(`готово: партий ${tot}, по времени ${to} · ${((Date.now() - t0) / 60000).toFixed(1)} мин → ${outFile}`);
  }).catch(e => { console.error(e.message); process.exit(1); });
}
