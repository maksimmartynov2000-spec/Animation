// Разбор замера pairs2.js: node tests/bal/pairs2-report.js file.json [md] [more=file2.json,...]
// Таблица «набор × Дом», ошибка, отметки вне 42–58, вклад модулей (одиночный модуль против Базовой) и «эффект пары».
const fs = require('fs');
const files = [process.argv[2], ...((process.argv.find(a => a.startsWith('more=')) || '').slice(5).split(',').filter(Boolean))];
const T = {};
for (const f of files) {
  const X = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const k in X) {
    const c = X[k], C = T[k] = T[k] || { games: 0, rounds: 0, lead9: [0, 0], close: 0, timeouts: 0, h: {} };
    C.games += c.games; C.rounds += c.rounds; C.close += c.close; C.lead9[0] += c.lead9[0]; C.lead9[1] += c.lead9[1]; C.timeouts += c.timeouts;
    for (const h in c.h) { const H = C.h[h] = C.h[h] || { n: 0, w: 0 }; H.n += c.h[h].n; H.w += c.h[h].w; }
  }
}
const HN = { lion: 'Лев', bull: 'Бык', deer: 'Олень', owl: 'Сова', bear: 'Медведь', serpent: 'Змей', sun: 'Солнце', wolf: 'Волк', rose: 'Роза', raven: 'Ворон' };
const HS = Object.keys(HN);
const MN = { faith: 'Вера', sieges: 'Осады', spy: 'Шпионаж', bad: 'Беды', plots: 'Замыслы', wand: 'Странники', anom: 'Аномалии', disc: 'Открытия' };
const setName = (k) => k === 'basic' ? 'Базовая' : k.split('+').map(m => MN[m] || m).join(' + ');
const LO = 42, HI = 58;
const cell = (H) => {
  if (!H || !H.n) return null;
  const p = H.w / H.n, se = Math.sqrt(p * (1 - p) / H.n) * 100, v = p * 100;
  const out = v < LO || v > HI, sure = out && (v < LO - 2 * se || v > HI + 2 * se);
  return { v, se, out, sure, n: H.n };
};
const order = Object.keys(T).sort((a, b) => (a === 'basic' ? -1 : b === 'basic' ? 1 : (a.split('+').length - b.split('+').length) || a.localeCompare(b)));
const md = process.argv.includes('md');
const L = [];
const f1 = (x) => x.toFixed(0);
L.push(`Всего партий: ${Object.values(T).reduce((s, c) => s + c.games, 0)}; не доиграно: ${Object.values(T).reduce((s, c) => s + c.timeouts, 0)}`);
L.push('');
L.push('| Набор | ' + HS.map(h => HN[h]).join(' | ') + ' | партий | лидер на 9-м | близких |');
L.push('|---|' + HS.map(() => '---:').join('|') + '|---:|---:|---:|');
const flags = [];
for (const k of order) {
  const C = T[k];
  const cs = HS.map(h => { const c = cell(C.h[h]); if (!c) return '—'; if (c.out) flags.push({ k, h, ...c }); return c.sure ? `**${f1(c.v)}**` : c.out ? `${f1(c.v)}?` : f1(c.v); });
  L.push(`| ${setName(k)} | ${cs.join(' | ')} | ${C.games} | ${f1(100 * C.lead9[1] / C.lead9[0])} | ${f1(100 * C.close / C.games)} |`);
}
L.push('');
L.push('**жирным** — вне 42–58 с запасом больше двух ошибок (не случайность); «?» — вне 42–58, но в пределах двух ошибок (может быть случайностью).');
L.push('');
// средняя ошибка
const ses = []; for (const k of order) for (const h of HS) { const c = cell(T[k].h[h]); if (c) ses.push(c.se); }
L.push(`Ошибка на клетку: ${Math.min(...ses).toFixed(1)}–${Math.max(...ses).toFixed(1)} (в среднем ${(ses.reduce((a, b) => a + b, 0) / ses.length).toFixed(1)}).`);
L.push('');
L.push('### Вне 42–58');
for (const f of flags.sort((a, b) => Math.abs(b.v - 50) - Math.abs(a.v - 50))) L.push(`- ${HN[f.h]} — ${setName(f.k)}: ${f.v.toFixed(1)} ± ${f.se.toFixed(1)}${f.sure ? '' : ' (может быть случайностью)'}`);
L.push('');
// по Дому: среднее по парам, разброс
L.push('### По Домам: в среднем по 28 парам и разброс');
L.push('| Дом | Базовая | среднее по парам | меньше всего | больше всего | пар вне 42–58 |');
L.push('|---|---:|---:|---|---|---:|');
for (const h of HS) {
  const ps = order.filter(k => k.split('+').length === 2 && T[k].h[h]).map(k => ({ k, ...cell(T[k].h[h]) }));
  if (!ps.length) continue;
  const n = ps.reduce((s, x) => s + x.n, 0), w = ps.reduce((s, x) => s + T[x.k].h[h].w, 0);
  const mn = ps.reduce((a, b) => (a.v < b.v ? a : b)), mx = ps.reduce((a, b) => (a.v > b.v ? a : b));
  const b = T.basic && T.basic.h[h] ? f1(cell(T.basic.h[h]).v) : '—';
  L.push(`| ${HN[h]} | ${b} | ${(100 * w / n).toFixed(1)} | ${f1(mn.v)} (${setName(mn.k)}) | ${f1(mx.v)} (${setName(mx.k)}) | ${ps.filter(x => x.sure).length}${ps.some(x => x.out && !x.sure) ? ' (+' + ps.filter(x => x.out && !x.sure).length + '?)' : ''} |`);
}
L.push('');
// вклад модулей: одиночный модуль против Базовой; эффект пары = пара − (Базовая + вклад 1 + вклад 2)
if (T.basic) {
  L.push('### Вклад модуля (набор «Базовая + модуль» минус Базовая), п.п.');
  L.push('| Модуль | ' + HS.map(h => HN[h]).join(' | ') + ' |');
  L.push('|---|' + HS.map(() => '---:').join('|') + '|');
  const eff = {};
  for (const m of Object.keys(MN)) {
    if (!T[m]) continue; eff[m] = {};
    L.push(`| ${MN[m]} | ` + HS.map(h => { const a = cell(T[m].h[h]), b = cell(T.basic.h[h]); if (!a) return '—'; const d = b ? a.v - b.v : null; eff[m][h] = d; return d == null ? `(${f1(a.v)})` : (d > 0 ? '+' : '') + f1(d); }).join(' | ') + ' |');
  }
  L.push('');
  L.push('«(N)» — Дом есть только с этим модулем: его доля побед в наборе.');
  L.push('');
  L.push('### Эффект пары (пара минус сумма вкладов; у Домов модулей — пара минус их одиночный набор), п.п. — только где больше 6');
  for (const k of order.filter(k => k.split('+').length === 2)) {
    const [m1, m2] = k.split('+');
    const xs = [];
    for (const h of HS) {
      const c = cell(T[k].h[h]); if (!c) continue;
      const b = T.basic.h[h] ? cell(T.basic.h[h]).v : null;
      let pred;
      if (b != null) pred = b + ((eff[m1] || {})[h] || 0) + ((eff[m2] || {})[h] || 0);
      else { const own = T[m1].h[h] ? m1 : m2; pred = cell(T[own].h[h]).v; } // Дом модуля — против своего одиночного набора
      const d = c.v - pred; if (Math.abs(d) > 6) xs.push(`${HN[h]} ${d > 0 ? '+' : ''}${f1(d)} (вышло ${f1(c.v)}, ждали ${f1(pred)})`);
    }
    if (xs.length) L.push(`- ${setName(k)}: ${xs.join('; ')}`);
  }
}
console.log(md ? L.join('\n') : L.join('\n').replace(/\*\*/g, ''));
