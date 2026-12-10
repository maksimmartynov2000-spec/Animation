// Замер аномалий по Домам: разбор прогонов tests/bal/xturns.js (каждая аномалия принудительно, anom=…).
// node tests/bal/anomtab.js [dir=.work/bal/q18] [base=base1,base2] [z=3] [md=1]
// База — те же наборы и сиды с «пустой» аномалией (anom=fortune nofx=1): % побед Дома без свойства аномалии.
// Для каждой аномалии и Дома: % побед, сдвиг против базы на тех же наборах, погрешность сдвига (без учёта парности —
// с запасом) и z = сдвиг / погрешность. Перекос — |z| ≥ z= (по умолчанию 3). Файлы <имя>.json, где имя — id аномалии
// (или id-suffix: несколько прогонов одной аномалии с разными salt складываются; id.вариант — пробный вариант аномалии,
// своей строкой).
const fs = require('fs'), path = require('path');
const ARGS = Object.fromEntries(process.argv.slice(2).map(a => { const i = a.indexOf('='); return i < 0 ? [a, '1'] : [a.slice(0, i), a.slice(i + 1)]; }));
const D = require(path.resolve(__dirname, '../../src/data.js'));
const DIR = path.resolve(ARGS.dir || '.work/bal/q18');
const BASE = (ARGS.base || 'base1,base2').split(','), ZCUT = +(ARGS.z || 3);
const load = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const add = (acc, T) => { for (const [k, X] of Object.entries(T.set || {})) { const A = acc[k] = acc[k] || { games: 0, rounds: 0, win: {} }; A.games += X.games; A.rounds += X.rounds; for (const [h, [n, w]] of Object.entries(X.win)) { const W = A.win[h] = A.win[h] || [0, 0]; W[0] += n; W[1] += w; } } acc._unf = (acc._unf || 0) + (T.unfinished || 0); return acc; };
const base = {}; for (const b of BASE) add(base, load(b + '.json'));
const runs = {};
for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.json'))) {
  const key = f.replace(/\.json$/, '').split('-')[0], id = key.split('.')[0];
  if (BASE.includes(f.replace(/\.json$/, '')) || !D.ANOM[id]) continue;
  add(runs[key] = runs[key] || {}, load(f));
}
const pct = (w, n) => (n ? 100 * w / n : NaN);
const f1 = (x) => (isFinite(x) ? x.toFixed(1).replace('.', ',') : '—');
const sgn = (x) => (x > 0 ? '+' : x < 0 ? '−' : '±') + f1(Math.abs(x));
const rows = [];
for (const [key, R] of Object.entries(runs)) {
  const id = key.split('.')[0], vr = key.slice(id.length + 1);
  const sets = Object.keys(R).filter(k => k !== '_unf');
  // по наборам: база взвешивается так же, как партии прогона (у досчётов повторов в наборах может быть разное число)
  const H = {};
  let games = 0, rounds = 0, bRoundsW = 0;
  for (const k of sets) {
    games += R[k].games; rounds += R[k].rounds;
    if (base[k]) bRoundsW += R[k].games * base[k].rounds / base[k].games;
    for (const [h, [n, w]] of Object.entries(R[k].win)) { const bw = ((base[k] || { win: {} }).win[h]) || [0, 0]; (H[h] = H[h] || []).push({ n, w, m: bw[0], b: bw[1] }); }
  }
  const hs = Object.entries(H).map(([h, xs]) => {
    const N = xs.reduce((s, x) => s + x.n, 0), W = xs.reduce((s, x) => s + x.w, 0), ok = xs.filter(x => x.m > 0), NB = ok.reduce((s, x) => s + x.n, 0);
    const p = W / N, q = ok.reduce((s, x) => s + x.n / NB * x.b / x.m, 0), d = 100 * (p - q);
    const se = 100 * Math.sqrt(ok.reduce((s, x) => s + (x.n / NB) ** 2 * (p * (1 - p) / x.n + q * (1 - q) / x.m), 0));
    return { h, n: N, p: 100 * p, q: 100 * q, d, se, z: d / se };
  }).sort((a, b) => b.p - a.p);
  const bRounds = bRoundsW / games;
  const flag = hs.filter(x => Math.abs(x.z) >= ZCUT);
  const spread = Math.max(...hs.map(x => x.p)) - Math.min(...hs.map(x => x.p));
  rows.push({ id: key, name: D.ANOM[id].name + (vr ? ` · ${vr}` : ''), sets, games, unf: R._unf || 0, rounds: rounds / games, bRounds, hs, flag, spread, maxZ: Math.max(...hs.map(x => Math.abs(x.z))) });
}
rows.sort((a, b) => b.maxZ - a.maxZ);
const nm = (h) => D.HOUSES[h].short;
if (ARGS.md) {
  console.log(`| Аномалия | партий | кругов (без неё) | разброс Домов | сдвиги против базы (z ≥ ${ZCUT}) |`);
  console.log('|---|---:|---:|---:|---|');
  for (const r of rows) console.log(`| ${r.name} | ${r.games}${r.unf ? ` (+${r.unf} не доиграно)` : ''} | ${f1(r.rounds)} (${f1(r.bRounds)}) | ${f1(Math.min(...r.hs.map(x => x.p)))}–${f1(Math.max(...r.hs.map(x => x.p)))} | ${r.flag.map(x => `${nm(x.h)} ${f1(x.q)} → ${f1(x.p)} (${sgn(x.d)} ± ${f1(x.se)})`).join('; ') || '—'} |`);
} else {
  console.log(`база: ${BASE.join('+')}, партий ${Object.values(base).reduce((s, x) => s + (x.games || 0), 0)}, не доиграно ${base._unf || 0}`);
  for (const r of rows) {
    console.log(`\n${r.name} (${r.id}) — ${r.games} партий${r.unf ? `, не доиграно ${r.unf}` : ''}; наборы: ${r.sets.join(', ')}; кругов ${f1(r.rounds)} (без неё ${f1(r.bRounds)}); разброс ${f1(r.spread)}; max |z| ${f1(r.maxZ)}`);
    console.log('  ' + r.hs.map(x => `${nm(x.h)} ${f1(x.p)} (${sgn(x.d)}±${f1(x.se)}, n ${x.n})${Math.abs(x.z) >= ZCUT ? ' ◀' : ''}`).join(' · '));
  }
}
if (ARGS.out) fs.writeFileSync(ARGS.out, JSON.stringify(rows));
