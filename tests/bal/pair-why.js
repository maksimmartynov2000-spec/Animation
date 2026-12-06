// Почему пара Домов перекошена (очередь 14): node tests/bal/pair-why.js file.json a:b[,c:d] [sets=a,b|all] [min=0.15] [top=24]
// Замер — pairs2.js (11.14+: пишет H.vsst — счётчики по сопернику). Для пары A—B: что A делает против B
// и против остальных Домов в тех же наборах (так модули не смешиваются), и то же для B. Строки — по силе отличия.
const fs = require('fs');
const args = process.argv.slice(2);
const kv = (p, d) => { const a = args.find(x => x.startsWith(p + '=')); return a ? a.slice(p.length + 1) : d; };
const T = JSON.parse(fs.readFileSync(args[0], 'utf8'));
const HN = { lion: 'Лев', bull: 'Бык', deer: 'Олень', owl: 'Сова', bear: 'Медведь', serpent: 'Змей', sun: 'Солнце', wolf: 'Волк', rose: 'Роза', raven: 'Ворон' };
const LBL = {
  win: 'побед', rounds: 'кругов', regs: 'знамён в конце', gold: 'золота в конце',
  s_rollInc: 'доход владений на бросках', landOwn: 'Земли — свой бросок', landOff: 'Земли — чужой бросок', craftInc: 'Ремёсла',
  s_raidInc: 'доход Набегов', raidGot: 'Набеги: взяли у соперника', raidLost: 'Набеги: отдали сопернику', raidOwn: 'Набеги на своём броске',
  s_stolen: 'украли (шпионаж, налог)', s_cardGold: 'золото с карт', s_startInc: 'доход в начале хода', s_upkeep: 'содержание', s_lost: 'потеряли',
  reroll: 'перебросов', dodge: 'перебросов от чужого Набега',
  sigA: 'осад начали', sigAwin: 'осад выиграли', sigT: 'осад против них', sigTlost: 'осад проиграли защитой', sigGold: 'золото осад', sigGoldLost: 'отдали в осадах',
  spyA: 'шпионажей', spyAok: 'шпионажей удачных', spyT: 'шпионажей против них', spyTok: 'удачных против них', spyGold: 'шпионаж: взяли золото', lostGold: 'шпионаж: отдали золото',
  ruinT: 'их владений в руинах', ruinBy: 'разрушили чужих', bedaT: 'бед на них', bedaBy: 'бед подбросили', repair: 'отстроили',
  buyE: 'купили владений', buyC: 'купили карт', play: 'сыграли карт', act: 'способность Дома', actGold: 'золото способности',
  reg1: 'знамён-вассалов', reg2: 'знамён-лордов', reg3: 'великих знамён', reg4: 'великих знамён', sin: 'грехов', taxGot: 'налог взяли', taxLost: 'налог отдали',
};
const lbl = (k) => LBL[k] || k;
const want = kv('sets', 'all') === 'all' ? Object.keys(T) : kv('sets').split(',');
const MIN = +kv('min', 0.15), TOP = +kv('top', 24);
// сумма счётчиков: X — Дом, против Y (или против всех, кроме Y), по наборам, где встречаются оба
function agg(x, y, vsY) {
  const S = { n: 0 }, used = [];
  for (const k of want) {
    const C = T[k]; if (!C || !C.h[x] || !C.h[y] || !C.h[x].vsst) continue; used.push(k);
    for (const o in C.h[x].vsst) { if ((o === y) !== vsY) continue; const V = C.h[x].vsst[o]; for (const s in V) S[s] = (S[s] || 0) + V[s]; }
  }
  return { S, used };
}
const per = (S, k) => S.n ? (S[k] || 0) / S.n : 0;
const f = (v) => Math.abs(v) >= 10 ? v.toFixed(0) : v.toFixed(1);
for (const pr of args[1].split(',')) {
  const [a, b] = pr.split(':');
  const AB = agg(a, b, true), AO = agg(a, b, false), BA = agg(b, a, true), BO = agg(b, a, false);
  if (!AB.S.n) { console.log(`${HN[a]} — ${HN[b]}: не встречаются`); continue; }
  const wr = 100 * per(AB.S, 'win'), se = 100 * Math.sqrt(wr / 100 * (1 - wr / 100) / AB.S.n);
  console.log(`\n## ${HN[a]} — ${HN[b]}: ${wr.toFixed(1)} ± ${se.toFixed(1)}% (${AB.S.n} партий, наборов ${AB.used.length})`);
  console.log(`   ${HN[a]} против остальных в тех же наборах: ${(100 * per(AO.S, 'win')).toFixed(1)}%; ${HN[b]} против остальных: ${(100 * per(BO.S, 'win')).toFixed(1)}%`);
  const keys = [...new Set([...Object.keys(AB.S), ...Object.keys(BA.S)])].filter(k => k !== 'n' && k !== 'win');
  const rows = keys.map(k => {
    const ab = per(AB.S, k), ao = per(AO.S, k), ba = per(BA.S, k), bo = per(BO.S, k);
    const dev = Math.max(Math.abs(ab - ao) / Math.max(ao, ab, 0.5), Math.abs(ba - bo) / Math.max(bo, ba, 0.5));
    return { k, ab, ao, ba, bo, dev };
  }).filter(r => Math.max(r.ab, r.ao, r.ba, r.bo) >= MIN).sort((x, y) => y.dev - x.dev).slice(0, TOP);
  const w = Math.max(...rows.map(r => lbl(r.k).length), 10);
  console.log(`   ${'за партию'.padEnd(w)}  ${(HN[a] + '→' + HN[b]).padStart(16)} ${'→остальным'.padStart(11)}  ${(HN[b] + '→' + HN[a]).padStart(16)} ${'→остальным'.padStart(11)}`);
  for (const r of rows) console.log(`   ${lbl(r.k).padEnd(w)}  ${f(r.ab).padStart(16)} ${f(r.ao).padStart(11)}  ${f(r.ba).padStart(16)} ${f(r.bo).padStart(11)}`);
}
