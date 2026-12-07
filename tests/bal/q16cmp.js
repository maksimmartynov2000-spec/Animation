// Очередь 16: сравнить замер правки с базой по парам Домов вдвоём.
// node tests/bal/q16cmp.js base.json [over=v1.json,v2.json] [add] [cmp] [list] [lo=35 hi=65] [houses=lion,rose]
// Дом — среднее по его парам (каждая пара с весом 1, а не по числу партий: у правки, замеренной на парах одного Дома
// (pairs2.js only=lion:*), партий в этих парах меньше, и взвешенное среднее остальных Домов съезжает без причины).
// Пары — по всем наборам, где встречаются оба Дома. over= — пары из замера правки заменяют пары базы.
const fs = require('fs');
const args = process.argv.slice(2);
const kv = (p, d) => { const a = args.find(x => x.startsWith(p + '=')); return a ? a.slice(p.length + 1) : d; };
const LO = +kv('lo', 35), HI = +kv('hi', 65);
const HN = { lion: 'Лев', bull: 'Бык', deer: 'Олень', owl: 'Сова', bear: 'Медведь', serpent: 'Змей', sun: 'Солнце', wolf: 'Волк', rose: 'Роза', raven: 'Ворон' };
const HS = Object.keys(HN);
const load = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
function pairsOf(T) {
  const P = {}; for (const a of HS) { P[a] = {}; for (const b of HS) if (a !== b) P[a][b] = { n: 0, w: 0 }; }
  for (const k in T) { const C = T[k]; if (!C || !C.h) continue; for (const a in C.h) for (const b in C.h[a].vs || {}) { const v = C.h[a].vs[b]; P[a][b].n += v[0]; P[a][b].w += v[1]; } }
  return P;
}
const base = load(args[0]);
const after = JSON.parse(JSON.stringify(base));
// add — прогноз пакета: правки разных Домов складываются по парам (база + Δ1 + Δ2); без add — пары правки заменяют базу
const ADD = args.includes('add');
for (const f of kv('over', '').split(',').filter(Boolean)) {
  const X = load(f);
  for (const k in X) {
    if (!after[k]) continue;
    for (const a in X[k].h) for (const b in X[k].h[a].vs) {
      const v = X[k].h[a].vs[b], b0 = base[k].h[a] && base[k].h[a].vs[b], cur = after[k].h[a].vs[b];
      if (!ADD || !b0 || !b0[0] || !cur || !cur[0] || !v[0]) { after[k].h[a].vs[b] = v; continue; }
      const fr = Math.min(1, Math.max(0, cur[1] / cur[0] + v[1] / v[0] - b0[1] / b0[0])), n = Math.min(cur[0], v[0]);
      after[k].h[a].vs[b] = [n, fr * n];
    }
  }
}
const P0 = pairsOf(base), P1 = pairsOf(after);
const pc = (x) => (x.n ? (100 * x.w) / x.n : null), se = (x) => { const p = x.w / x.n; return 100 * Math.sqrt((p * (1 - p)) / x.n); };
const mean = (P, a) => { const v = HS.filter(b => b !== a && P[a][b].n).map(b => pc(P[a][b])); return v.reduce((s, x) => s + x, 0) / v.length; };
const outs = (P) => { const o = []; for (let i = 0; i < HS.length; i++) for (let j = i + 1; j < HS.length; j++) { const a = HS[i], b = HS[j], x = P[a][b]; if (!x.n) continue; const v = pc(x); if (v < LO || v > HI) o.push(v >= 50 ? [a, b, v, se(x)] : [b, a, 100 - v, se(x)]); } return o.sort((p, q) => q[2] - p[2]); };
const f1 = (v) => v.toFixed(1);
const o0 = outs(P0), o1 = outs(P1);
const hs = kv('houses', '') ? kv('houses').split(',') : HS;
console.log('Дома (среднее по парам): ' + hs.map(a => `${HN[a]} ${f1(mean(P0, a))}→${f1(mean(P1, a))}`).join(' · '));
const ms = HS.map(a => mean(P1, a));
console.log(`разброс Домов: ${f1(Math.min(...ms))}–${f1(Math.max(...ms))} · вне 45–55: ${HS.filter(a => mean(P1, a) < 45 || mean(P1, a) > 55).map(a => HN[a]).join(', ') || 'нет'}`);
console.log(`пар вне ${LO}–${HI}: ${o0.length} → ${o1.length} (настоящих, больше двух ошибок: ${o1.filter(p => p[2] > HI + 2 * p[3]).length})`);
if (args.includes('cmp')) {
  const ch = [];
  for (let i = 0; i < HS.length; i++) for (let j = i + 1; j < HS.length; j++) { const a = HS[i], b = HS[j], x = P1[a][b], y = P0[a][b]; if (!x.n || !y.n) continue; const d = pc(x) - pc(y); if (Math.abs(d) >= 0.05) ch.push([a, b, pc(y), pc(x), se(x)]); }
  ch.sort((p, q) => Math.abs(q[3] - q[2]) - Math.abs(p[3] - p[2]));
  for (const [a, b, v0, v1, s] of ch) { const fl = v1 < 50; console.log(`  ${HN[fl ? b : a]} — ${HN[fl ? a : b]}: ${f1(fl ? 100 - v0 : v0)} → ${f1(fl ? 100 - v1 : v1)} (±${f1(s)})${Math.max(v1, 100 - v1) > HI ? ' вне' : ''}`); }
}
if (args.includes('list')) for (const [a, b, v, s] of o1) console.log(`  ${HN[a]} — ${HN[b]}: ${f1(v)} ± ${f1(s)}`);
