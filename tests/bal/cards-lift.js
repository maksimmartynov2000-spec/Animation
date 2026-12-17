// Какие карты «решают» партию и какие никто не берёт — по замеру tests/bal/pairs2.js.
// node tests/bal/cards-lift.js file.json [min=300]
// Для каждой карты рынка (двор, владения) и знамени: в скольких партиях её купили/наняли, доля побед у тех, кто купил,
// против доли побед у тех, кто не купил (в тех же наборах, где карта есть). «Подъём» — разница этих долей.
const fs = require('fs'), path = require('path');
const T = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const ARGS = Object.fromEntries(process.argv.slice(3).map(a => a.split('=')));
const D = require(path.resolve(__dirname, '../../src/data.js'));
const name = (id) => (D.COURT[id] || D.ESTATES[id] || D.BAN[id] || {}).name || id;
const kind = (id) => D.BAN[id] ? 'знамя ' + D.BAN[id].tier : D.ESTATES[id] ? 'владение' : D.COURT[id] ? 'двор' : '?';
const acc = {};
for (const key in T) {
  const C = T[key];
  let G = 0; for (const h in C.h) G += C.h[h].n; // игроко-партий в наборе
  let W = 0; for (const h in C.h) W += C.h[h].w;
  const seen = {};
  for (const h in C.h) {
    const H = C.h[h];
    for (const src of ['card', 'ban']) for (const id in H[src]) { const [n, w] = H[src][id]; const a = seen[id] = seen[id] || [0, 0]; a[0] += n; a[1] += w; }
  }
  for (const id in seen) { const a = acc[id] = acc[id] || { n: 0, w: 0, N: 0, Wt: 0, sets: 0 }; a.n += seen[id][0]; a.w += seen[id][1]; a.N += G; a.Wt += W; a.sets++; }
}
const min = +(ARGS.min || 300);
const rows = Object.entries(acc).map(([id, a]) => {
  const p1 = a.w / a.n, p0 = (a.Wt - a.w) / Math.max(1, a.N - a.n);
  return { id, nm: name(id), k: kind(id), take: a.n / a.N, p1, p0, lift: p1 - p0, n: a.n };
});
const fmt = (r) => `| ${r.nm} | ${r.k} | ${(100 * r.take).toFixed(0)}% | ${(100 * r.p1).toFixed(1)} | ${(100 * r.p0).toFixed(1)} | ${r.lift >= 0 ? '+' : ''}${(100 * r.lift).toFixed(1)} |`;
const head = '| карта | вид | берут | победы взявших | не взявших | подъём |\n|---|---|---:|---:|---:|---:|';
console.log('Больше всего «решают» (подъём, при n ≥ ' + min + '):\n' + head);
rows.filter(r => r.n >= min).sort((a, b) => b.lift - a.lift).slice(0, +(ARGS.top || 25)).forEach(r => console.log(fmt(r)));
console.log('\nМеньше всего полезны (подъём):\n' + head);
rows.filter(r => r.n >= min).sort((a, b) => a.lift - b.lift).slice(0, +(ARGS.top || 25)).forEach(r => console.log(fmt(r)));
console.log('\nРедко берут (меньше 5% партий, где карта в игре):\n' + head);
rows.filter(r => r.take < 0.05).sort((a, b) => a.take - b.take).forEach(r => console.log(fmt(r)));
