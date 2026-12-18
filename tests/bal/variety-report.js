// Разбор замера tests/bal/variety.js: node tests/bal/variety-report.js file.json [md=1]
const fs = require('fs');
const T = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const pc = (a, b) => b ? (100 * a / b).toFixed(1) : '—';
const DIR = { trade: 'торговля', sci: 'наука', war: 'война', int: 'интриги', faith: 'вера', wand: 'странники', mix: 'смешанно' };
const SRC = { card: 'карты', roll: 'кубики (владения)', raid: 'набеги/кражи' };
const all = { games: 0, rounds: 0, changes: 0, back9: 0, lead9: [0, 0], back2: 0, close: 0, pure: 0, path: {}, src: {}, dirs: {}, rhist: {}, changesHist: {}, first: [0, 0], who: {}, timeouts: 0 };
const addTo = (a, b) => { for (const k in b) { if (Array.isArray(b[k])) { a[k] = a[k] || b[k].map(() => 0); b[k].forEach((v, i) => { a[k][i] += v; }); } else if (b[k] && typeof b[k] === 'object') addTo(a[k] = a[k] || {}, b[k]); else a[k] = (a[k] || 0) + b[k]; } };
const rows = [];
for (const key of Object.keys(T).sort()) {
  const c = T[key]; addTo(all, c);
  rows.push(`| ${key} | ${c.games} | ${(c.rounds / c.games).toFixed(1)} | ${(c.changes / c.games).toFixed(2)} | ${pc(c.back9, c.lead9[0])} | ${pc(c.back2, c.games)} | ${pc(c.close, c.games)} | ${pc(c.first[1], c.first[0])} |`);
}
console.log('| набор | партий | кругов | смен лидера | отыгрался с 9-го круга | отставал на 2+ знамени и выиграл | разница ≤1 знамени | первый игрок |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|');
rows.forEach(r => console.log(r));
const c = all;
console.log(`| **все** | ${c.games} | ${(c.rounds / c.games).toFixed(1)} | ${(c.changes / c.games).toFixed(2)} | ${pc(c.back9, c.lead9[0])} | ${pc(c.back2, c.games)} | ${pc(c.close, c.games)} | ${pc(c.first[1], c.first[0])} |`);
console.log(`\nпо времени (лимит кругов): ${c.timeouts}`);
console.log('\nкругов в партии:', Object.entries(c.rhist).sort((a, b) => a[0] - b[0]).map(([k, v]) => `${k}:${pc(v, c.games)}%`).join(' '));
console.log('смен лидера:', Object.entries(c.changesHist).map(([k, v]) => `${k}${k === '6' ? '+' : ''}:${pc(v, c.games)}%`).join(' '));
console.log('\nпобедитель набрал больше половины знамён одного направления:');
for (const [k, v] of Object.entries(c.path).sort((a, b) => b[1] - a[1])) console.log(`  ${DIR[k] || k}: ${pc(v, c.games)}%`);
console.log(`  три четверти и больше одного направления: ${pc(c.pure, c.games)}%`);
const dt = Object.values(c.dirs).reduce((a, b) => a + b, 0);
console.log('знамёна победителей по направлениям:', Object.entries(c.dirs).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${DIR[k] || k} ${pc(v, dt)}%`).join(', '));
console.log('главный источник золота победителя:', Object.entries(c.src).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${SRC[k] || k} ${pc(v, c.games)}%`).join(', '));
console.log('\nпобеды (по всем наборам):');
for (const [k, [n, w]] of Object.entries(c.who).sort((a, b) => b[1][1] / b[1][0] - a[1][1] / a[1][0])) console.log(`  ${k}: ${pc(w, n)}% из ${n} (±${(100 * Math.sqrt(0.25 / n) * 2).toFixed(1)})`);
if (c.vs) {
  const names = [...new Set(Object.keys(c.vs).flatMap(k => k.split('>')))].sort();
  console.log('\nхарактер против характера (% побед строки):');
  console.log('      ' + names.map(n => n.slice(0, 5).padStart(6)).join(''));
  for (const a of names) console.log(a.slice(0, 5).padEnd(6) + names.map(b => { if (a === b) return '     —'; const w = c.vs[a + '>' + b] || 0, l = c.vs[b + '>' + a] || 0; return (w + l ? Math.round(100 * w / (w + l)) : 0).toString().padStart(6); }).join(''));
}
