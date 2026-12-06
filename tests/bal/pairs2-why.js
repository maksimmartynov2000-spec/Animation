// Почему Дом силён/слаб в наборе: node tests/bal/pairs2-why.js file.json house set [ref=set1,set2|all]
// Против кого выигрывает, первым/вторым, чем его ход отличается от того же Дома в других наборах,
// какие карты/знамёна/веры он берёт и как часто выигрывает с ними и без них.
const fs = require('fs');
const [file, h, key] = process.argv.slice(2);
const ARGS = Object.fromEntries(process.argv.slice(5).map(a => { const i = a.indexOf('='); return i < 0 ? [a, '1'] : [a.slice(0, i), a.slice(i + 1)]; }));
const T = JSON.parse(fs.readFileSync(file, 'utf8'));
const D = require('../../src/data.js');
const HN = { lion: 'Лев', bull: 'Бык', deer: 'Олень', owl: 'Сова', bear: 'Медведь', serpent: 'Змей', sun: 'Солнце', wolf: 'Волк', rose: 'Роза', raven: 'Ворон' };
const nm = (id, kind) => ((kind === 'faith' ? D.FAITHS[id] : kind === 'ban' ? D.BAN[id] : D.COURT[id] || D.ESTATES[id]) || {}).name || id;
const C = T[key], H = C.h[h];
const pc = (w, n) => n ? (100 * w / n).toFixed(0) : '—';
console.log(`${HN[h]} в «${key}»: ${pc(H.w, H.n)}% из ${H.n} · первым ${pc(H.first[1], H.first[0])}%, вторым ${pc(H.w - H.first[1], H.n - H.first[0])}% · знамён в среднем ${(H.regs / H.n).toFixed(2)} · кругов ${(H.rounds / H.n).toFixed(1)}`);
console.log('  против: ' + Object.entries(H.vs).sort((a, b) => b[1][1] / b[1][0] - a[1][1] / a[1][0]).map(([o, v]) => `${HN[o]} ${pc(v[1], v[0])}`).join(' · '));
// ход: в среднем за партию — здесь и у этого Дома в других наборах (ref)
const refs = (ARGS.ref && ARGS.ref !== 'all' ? ARGS.ref.split(',') : Object.keys(T).filter(k => k !== key && T[k].h[h]));
const R = { n: 0, st: {} }; for (const k of refs) { const X = T[k].h[h]; if (!X) continue; R.n += X.n; for (const s in X.st) R.st[s] = (R.st[s] || 0) + X.st[s]; }
const keys = [...new Set([...Object.keys(H.st), ...Object.keys(R.st)])];
const rows = keys.map(s => { const a = (H.st[s] || 0) / H.n, b = R.n ? (R.st[s] || 0) / R.n : 0; return { s, a, b, d: a - b, r: b ? a / b : a ? 9 : 1 }; }).filter(x => x.a >= 0.2 || x.b >= 0.2);
console.log(`  за партию (здесь / в других наборах${ARGS.ref ? ' ' + ARGS.ref : ''}): ` + rows.sort((x, y) => Math.abs(Math.log(y.r || 1e-9)) - Math.abs(Math.log(x.r || 1e-9))).map(x => `${x.s} ${x.a.toFixed(1)}/${R.n ? x.b.toFixed(1) : '—'}`).join(' · '));
// с победой и без: среднее за партию у победивших и проигравших партий
const W = H.w, L = H.n - H.w;
console.log('  в победах / в поражениях: ' + keys.filter(s => (H.st[s] || 0) / H.n >= 0.3).map(s => { const sw = (H.stW[s] || 0), sl = (H.st[s] || 0) - sw; return `${s} ${(sw / W).toFixed(1)}/${(sl / L).toFixed(1)}`; }).join(' · '));
const lift = (obj, min, top, what, kind) => {
  const xs = Object.entries(obj).map(([id, v]) => { const n = v[0], w = v[1], wo = H.w - w, no = H.n - n; return { id, n, share: n / H.n, wr: w / n, wro: no ? wo / no : null, cnt: v[2] }; }).filter(x => x.n >= min);
  xs.sort((a, b) => b.n - a.n);
  console.log(`  ${what} (как часто берёт · побед с ней / без неё):`);
  for (const x of xs.slice(0, top)) console.log(`    ${nm(x.id, kind).padEnd(26)} ${(100 * x.share).toFixed(0).padStart(3)}% партий${x.cnt ? ` (${(x.cnt / x.n).toFixed(1)} шт.)` : ''} · ${(100 * x.wr).toFixed(0)}% / ${x.wro == null ? '—' : (100 * x.wro).toFixed(0) + '%'}`);
};
lift(H.card, Math.max(10, H.n * 0.05), +(ARGS.top || 14), 'карты двора и владения');
lift(H.ban, Math.max(10, H.n * 0.05), +(ARGS.top || 10), 'знамёна', 'ban');
if (Object.keys(H.faith).length) lift(H.faith, Math.max(10, H.n * 0.03), 8, 'веры', 'faith');
