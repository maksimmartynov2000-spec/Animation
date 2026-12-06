// node tests/bal/cmp.js base.json new.json [houses=a,b] — доля побед: было → стало по наборам (замер с правкой: pairs2.js patch=file.json)
const fs = require('fs');
const [bf, nf] = process.argv.slice(2);
const A = Object.fromEntries(process.argv.slice(4).map(a => a.split('=')));
const B = JSON.parse(fs.readFileSync(bf, 'utf8')), N = JSON.parse(fs.readFileSync(nf, 'utf8'));
const HN = { lion: 'Лев', bull: 'Бык', deer: 'Олень', owl: 'Сова', bear: 'Медведь', serpent: 'Змей', sun: 'Солнце', wolf: 'Волк', rose: 'Роза', raven: 'Ворон' };
const hs = A.houses ? A.houses.split(',') : Object.keys(HN);
const pc = (H) => H && H.n ? 100 * H.w / H.n : null;
let bad0 = 0, bad1 = 0;
for (const k of Object.keys(N)) {
  const row = []; let mx = 0;
  for (const h of Object.keys(HN)) {
    const b = pc(B[k] && B[k].h[h]), n = pc(N[k].h[h]); if (n == null) continue;
    if (b != null && (b < 42 || b > 58)) bad0++; if (n < 42 || n > 58) bad1++;
    mx = Math.max(mx, Math.abs(n - 50));
    if (hs.includes(h)) row.push(`${HN[h]} ${b == null ? '—' : b.toFixed(0)}→${n.toFixed(0)}`);
  }
  console.log(`${k.padEnd(14)} ${row.join(' · ')}  | худший ${(50 + mx).toFixed(0)}/${(50 - mx).toFixed(0)}`);
}
console.log(`клеток вне 42–58: было ${bad0}, стало ${bad1}`);
