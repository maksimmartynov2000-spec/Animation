// Пары Домов вдвоём (очередь 14): node tests/bal/pairs-vs.js file.json [lo=35 hi=65] [sets=a,b|all] [more=file2.json] [over=v1.json,v2.json] [cmp] [detail] [md]
// По замеру pairs2.js: доля побед Дома A против Дома B по всем наборам, где встречаются оба (или по sets=),
// ошибка, сколько наборов. Таблица 10×10 и список пар вне lo–hi; detail — по наборам для каждой такой пары.
// over= — замер правки только по части пар (pairs2.js only=bear:*): эти пары берутся из него, остальные — из file.json;
// cmp — что изменилось против file.json: пары и средние Домов.
const fs = require('fs');
const args = process.argv.slice(2);
const kv = (p, d) => { const a = args.find(x => x.startsWith(p + '=')); return a ? a.slice(p.length + 1) : d; };
const files = [args[0], ...(kv('more', '').split(',').filter(Boolean))];
const LO = +kv('lo', 35), HI = +kv('hi', 65), md = args.includes('md'), detail = args.includes('detail');
const HN = { lion: 'Лев', bull: 'Бык', deer: 'Олень', owl: 'Сова', bear: 'Медведь', serpent: 'Змей', sun: 'Солнце', wolf: 'Волк', rose: 'Роза', raven: 'Ворон' };
const MN = { sins: 'Грехи', faith: 'Вера', sieges: 'Осады', spy: 'Шпионаж', bad: 'Беды', plots: 'Замыслы', wand: 'Странники', anom: 'Аномалии', disc: 'Открытия' };
const setName = (k) => k === 'basic' ? 'Базовая' : k.split('+').map(m => MN[m] || m).join(' + ');
// vs[a][b] — [партий, побед a] по наборам
const T = {};
for (const f of files) { const X = JSON.parse(fs.readFileSync(f, 'utf8')); for (const k in X) T[k] = X[k]; }
const B = JSON.parse(JSON.stringify(T)); // до наложения over= — для cmp
for (const f of kv('over', '').split(',').filter(Boolean)) {
  const X = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const k in X) { if (!T[k]) continue; for (const a in X[k].h) for (const b in X[k].h[a].vs) { T[k].h[a].vs[b] = X[k].h[a].vs[b]; } }
}
const sets = kv('sets', 'all') === 'all' ? Object.keys(T) : kv('sets').split(',');
const HS = Object.keys(HN);
const P = {}; // P[a][b] = { n, w, by: {set: [n, w]} }
for (const a of HS) { P[a] = {}; for (const b of HS) if (a !== b) P[a][b] = { n: 0, w: 0, by: {} }; }
for (const k of sets) { const C = T[k]; if (!C) continue; for (const a in C.h) for (const b in C.h[a].vs) { const v = C.h[a].vs[b], x = P[a][b]; x.n += v[0]; x.w += v[1]; x.by[k] = v; } }
const pc = (x) => x.n ? 100 * x.w / x.n : null, se = (x) => { const p = x.w / x.n; return 100 * Math.sqrt(p * (1 - p) / x.n); };
const f0 = (v) => v == null ? '—' : v.toFixed(0);
const L = [];
L.push(`Наборов: ${sets.length}; партий: ${sets.reduce((s, k) => s + (T[k] ? T[k].games : 0), 0)}. Клетка — доля побед Дома строки против Дома столбца.`);
L.push('');
L.push('| | ' + HS.map(h => HN[h]).join(' | ') + ' | против всех |');
L.push('|---|' + HS.map(() => '---:').join('|') + '|---:|');
for (const a of HS) {
  let n = 0, w = 0;
  const cs = HS.map(b => { if (a === b) return '·'; const x = P[a][b]; if (!x.n) return '—'; n += x.n; w += x.w; const v = pc(x); const out = v < LO || v > HI; return out ? `**${f0(v)}**` : f0(v); });
  L.push(`| ${HN[a]} | ${cs.join(' | ')} | ${n ? (100 * w / n).toFixed(1) : '—'} |`);
}
L.push('');
const pairs = [];
for (let i = 0; i < HS.length; i++) for (let j = i + 1; j < HS.length; j++) {
  const a = HS[i], b = HS[j], x = P[a][b]; if (!x.n) continue;
  const v = pc(x), s = se(x), hiH = v >= 50 ? a : b, lo = v >= 50 ? b : a, vv = Math.max(v, 100 - v);
  pairs.push({ a: hiH, b: lo, v: vv, se: s, n: x.n, sets: Object.keys(x.by).length, by: v >= 50 ? x.by : P[b][a].by, sure: vv > HI + 2 * s });
}
pairs.sort((p, q) => q.v - p.v);
const outs = pairs.filter(p => p.v > HI);
L.push(`### Пары вне ${LO}–${HI}: ${outs.length} из ${pairs.length} (настоящих, больше двух ошибок: ${outs.filter(p => p.sure).length})`);
for (const p of outs) L.push(`- ${HN[p.a]} — ${HN[p.b]}: ${p.v.toFixed(1)} ± ${p.se.toFixed(1)} (${p.n} партий, наборов ${p.sets})${p.sure ? '' : ' — может быть случайностью'}`);
L.push('');
L.push(`### На границе (${HI - 5}–${HI})`);
for (const p of pairs.filter(p => p.v <= HI && p.v > HI - 5)) L.push(`- ${HN[p.a]} — ${HN[p.b]}: ${p.v.toFixed(1)} ± ${p.se.toFixed(1)} (${p.n} партий, наборов ${p.sets})`);
if (detail) {
  L.push('');
  L.push('### По наборам');
  for (const p of pairs.filter(p => p.v > HI - 5)) L.push(`- ${HN[p.a]} — ${HN[p.b]}: ` + Object.entries(p.by).sort((x, y) => y[1][1] / y[1][0] - x[1][1] / x[1][0]).map(([k, v]) => `${setName(k)} ${f0(100 * v[1] / v[0])} (${v[0]})`).join(' · '));
}
if (args.includes('cmp')) {
  const Q = {}; for (const a of HS) { Q[a] = {}; for (const b of HS) if (a !== b) Q[a][b] = { n: 0, w: 0 }; }
  for (const k of sets) { const C = B[k]; if (!C) continue; for (const a in C.h) for (const b in C.h[a].vs) { const v = C.h[a].vs[b]; Q[a][b].n += v[0]; Q[a][b].w += v[1]; } }
  L.push(''); L.push('### Что изменилось (было → стало)');
  const ch = [];
  for (let i = 0; i < HS.length; i++) for (let j = i + 1; j < HS.length; j++) { const a = HS[i], b = HS[j]; const x = P[a][b], y = Q[a][b]; if (!x.n || !y.n) continue; const v1 = pc(x), v0 = pc(y); if (Math.abs(v1 - v0) >= 0.05) ch.push({ a, b, v0, v1, d: v1 - v0, se: se(x) }); }
  ch.sort((p, q) => Math.abs(q.d) - Math.abs(p.d));
  for (const c of ch) { const flip = c.v1 < 50; const [a, b, v0, v1] = flip ? [c.b, c.a, 100 - c.v0, 100 - c.v1] : [c.a, c.b, c.v0, c.v1]; L.push(`- ${HN[a]} — ${HN[b]}: ${v0.toFixed(1)} → ${v1.toFixed(1)} (±${c.se.toFixed(1)})${v1 > HI ? ' — вне' : ''}`); }
  L.push(''); L.push('Дома (против всех): ' + HS.map(a => { let n0 = 0, w0 = 0, n1 = 0, w1 = 0; for (const b of HS) if (a !== b) { n0 += Q[a][b].n; w0 += Q[a][b].w; n1 += P[a][b].n; w1 += P[a][b].w; } return n0 ? `${HN[a]} ${(100 * w0 / n0).toFixed(1)}→${(100 * w1 / n1).toFixed(1)}` : null; }).filter(Boolean).join(' · '));
}
console.log(md ? L.join('\n') : L.join('\n').replace(/\*\*/g, ''));
