// Сводка вариантов правок: node tests/bal/opts.js base.json name=file.json [name2=file2.json ...] [sets=a,b|all] [houses=a,b]
// По каждому варианту: у каждого Дома — от и до по наборам; сколько клеток вне 42–58 и сколько из них «настоящих» (>2 ошибок).
// Наборы берутся из первого варианта (или sets=); «сейчас» — те же наборы в base.json.
const fs = require('fs');
const args = process.argv.slice(2);
const base = JSON.parse(fs.readFileSync(args[0], 'utf8'));
const opt = Object.fromEntries(args.filter(a => a.startsWith('sets=') || a.startsWith('houses=')).map(a => a.split('=')));
const vars = args.slice(1).filter(a => !a.startsWith('sets=') && !a.startsWith('houses=')).map(a => { const i = a.indexOf('='); return { name: a.slice(0, i), T: JSON.parse(fs.readFileSync(a.slice(i + 1), 'utf8')) }; });
const HN = { lion: 'Лев', bull: 'Бык', deer: 'Олень', owl: 'Сова', bear: 'Медведь', serpent: 'Змей', sun: 'Солнце', wolf: 'Волк', rose: 'Роза', raven: 'Ворон' };
const sets = opt.sets && opt.sets !== 'all' ? opt.sets.split(',') : Object.keys(vars[0].T);
const hs = (opt.houses ? opt.houses.split(',') : Object.keys(HN)).filter(h => sets.some(k => base[k] && base[k].h[h]));
const cell = (H) => { if (!H || !H.n) return null; const p = H.w / H.n, se = Math.sqrt(p * (1 - p) / H.n) * 100, v = 100 * p; return { v, out: v < 42 || v > 58, sure: v < 42 - 2 * se || v > 58 + 2 * se }; };
const row = (name, T) => {
  let out = 0, sure = 0;
  for (const k of sets) for (const h in HN) { const c = cell(T[k] && T[k].h[h]); if (c) { out += c.out; sure += c.sure; } }
  const rng = hs.map(h => { const vs = sets.map(k => cell(T[k] && T[k].h[h])).filter(Boolean).map(c => c.v); if (!vs.length) return '—'; const a = Math.round(Math.min(...vs)), b = Math.round(Math.max(...vs)); return a === b ? `${a}` : `${a}–${b}`; });
  return `| ${name} | ${out} (${sure}) | ${rng.join(' | ')} |`;
};
console.log(`Наборы: ${sets.join(', ')}`);
console.log(`| Вариант | вне 42–58 (настоящих) | ${hs.map(h => HN[h]).join(' | ')} |`);
console.log(`|---|---:|${hs.map(() => '---:').join('|')}|`);
console.log(row('сейчас', base));
for (const v of vars) console.log(row(v.name, v.T));
