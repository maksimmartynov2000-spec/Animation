// Две версии по наборам (файлы tests/bal/pairs2.js с одними сидами): какие наборы совпали партия в партию, и сдвиги Домов
// в наборах с «Аномалиями», с «Открытиями» без «Аномалий» и во всех вместе (± — одна ошибка разности).
// node tests/bal/setcmp.js .work/bal/q17/v1118.json .work/bal/q21/v1119.json
const fs = require('fs');
const [af, bf] = process.argv.slice(2);
const A = JSON.parse(fs.readFileSync(af, 'utf8')), B = JSON.parse(fs.readFileSync(bf, 'utf8'));
const HN = { lion: 'Львы', bull: 'Быки', deer: 'Олени', owl: 'Совы', bear: 'Медведи', serpent: 'Змеи', sun: 'Солнечные', wolf: 'Волки', rose: 'Розы', raven: 'Вороны' };
const same = [], diff = [];
for (const k of Object.keys(A)) {
  const a = A[k], b = B[k]; if (!b) { console.log('нет в новом:', k); continue; }
  const sig = (x) => JSON.stringify([x.games, x.rounds, x.timeouts, Object.entries(x.h).sort().map(([h, H]) => [h, H.n, H.w, H.vs, H.regs, H.rounds])]);
  (sig(a) === sig(b) ? same : diff).push(k);
}
console.log('совпали:', same.length, '| изменились:', diff.length, '—', diff.sort().join(', '));
const pool = (X, keys) => { const P = {}; let g = 0, r = 0; for (const k of keys) { g += X[k].games; r += X[k].rounds; for (const [h, H] of Object.entries(X[k].h)) { const Q = P[h] = P[h] || { n: 0, w: 0 }; Q.n += H.n; Q.w += H.w; } } return { P, g, r }; };
for (const [title, keys] of [['с «Аномалиями»', Object.keys(A).filter(k => k.split('+').includes('anom'))], ['с «Открытиями» без «Аномалий»', Object.keys(A).filter(k => k.split('+').includes('disc') && !k.split('+').includes('anom'))], ['все 37', Object.keys(A)]]) {
  const a = pool(A, keys), b = pool(B, keys);
  console.log(`\n${title}: наборов ${keys.length}, партий ${b.g}; кругов ${(a.r / a.g).toFixed(1)} → ${(b.r / b.g).toFixed(1)}`);
  const rows = Object.keys(b.P).map(h => { const x = a.P[h], y = b.P[h], p = 100 * x.w / x.n, q = 100 * y.w / y.n, se = 100 * Math.sqrt((p / 100) * (1 - p / 100) / x.n + (q / 100) * (1 - q / 100) / y.n); return { h, p, q, d: q - p, se, n: y.n }; }).sort((u, v) => v.q - u.q);
  for (const r of rows) console.log(`  ${HN[r.h].padEnd(10)} ${r.p.toFixed(1)} → ${r.q.toFixed(1)}  (${r.d >= 0 ? '+' : '−'}${Math.abs(r.d).toFixed(1)} ± ${r.se.toFixed(1)}; партий ${r.n})`);
  const qs = rows.map(r => r.q), ps = rows.map(r => r.p);
  console.log(`  разброс ${Math.min(...ps).toFixed(1)}–${Math.max(...ps).toFixed(1)} → ${Math.min(...qs).toFixed(1)}–${Math.max(...qs).toFixed(1)}`);
}
