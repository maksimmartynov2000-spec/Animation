// Один набор отдельно, остальные — от и до: node tests/bal/focus.js base.json focus=spy+bad houses=raven,lion name=file.json [...] [sets=a,b]
// Для вариантов, которые чинят Дом в одном наборе: видно, сколько он стал там и что с ним в других наборах.
const fs = require('fs');
const args = process.argv.slice(2);
const base = JSON.parse(fs.readFileSync(args[0], 'utf8'));
const kv = (p) => { const a = args.find(x => x.startsWith(p + '=')); return a ? a.slice(p.length + 1) : null; };
const focus = kv('focus'), hs = kv('houses').split(',');
const vars = args.slice(1).filter(a => !/^(focus|houses|sets)=/.test(a)).map(a => { const i = a.lastIndexOf('='); return { name: a.slice(0, i), T: JSON.parse(fs.readFileSync(a.slice(i + 1), 'utf8')) }; });
const sets = kv('sets') ? kv('sets').split(',') : Object.keys(vars[0].T);
const HN = { lion: 'Лев', bull: 'Бык', deer: 'Олень', owl: 'Сова', bear: 'Медведь', serpent: 'Змей', sun: 'Солнце', wolf: 'Волк', rose: 'Роза', raven: 'Ворон' };
const MN = { faith: 'Вера', sieges: 'Осады', spy: 'Шпионаж', bad: 'Беды', plots: 'Замыслы', wand: 'Странники', anom: 'Аномалии', disc: 'Открытия' };
const setName = (k) => k === 'basic' ? 'Базовая' : k.split('+').map(m => MN[m] || m).join(' + ');
const pc = (T, k, h) => { const H = T[k] && T[k].h[h]; return H && H.n ? 100 * H.w / H.n : null; };
const others = sets.filter(k => k !== focus);
const out = (T) => { let n = 0; for (const k of sets) for (const h in HN) { const v = pc(T, k, h); if (v != null && (v < 42 || v > 58)) n++; } return n; };
const cols = [];
for (const h of hs) { cols.push(`${HN[h]}: «${setName(focus)}»`); cols.push(`${HN[h]}: другие`); }
console.log(`| Вариант | ${cols.join(' | ')} | вне 42–58 |`);
console.log(`|---|${cols.map(() => '---:').join('|')}|---:|`);
const row = (name, T) => {
  const cs = [];
  for (const h of hs) {
    const f = pc(T, focus, h); cs.push(f == null ? '—' : Math.round(f));
    const vs = others.map(k => pc(T, k, h)).filter(v => v != null);
    cs.push(vs.length ? `${Math.round(Math.min(...vs))}–${Math.round(Math.max(...vs))}` : '—');
  }
  return `| ${name} | ${cs.join(' | ')} | ${out(T)} |`;
};
console.log(row('сейчас', base));
for (const v of vars) console.log(row(v.name, v.T));
