// 11.18: лишние ходы за дубль без «не два подряд» — как часто, у кого, какие цепочки.
// node tests/bal/xturns.js [sets=all|list:anom,disc] [reps=N] [r0=0] [anom=fortune] [nofx=1] [patch=file.js] [salt=0] [out=file.json]
// r0 — с какого повтора начать: досчитать те же наборы новыми партиями (сиды r0…r0+reps−1), не повторяя прежние.
// nofx=1 — у аномалии anom= убрать свойства (та же карта на столе, но без лишних ходов): сравнение на тех же партиях.
// patch=file.js — вариант для пробы: модуль `module.exports = (D, E) => { … }` правит данные перед замером
// (например, D.ANOM.walls.mods = { walls: 1 }).
// В out= ещё и разбивка по наборам (set: партии, % побед Домов) и сколько партий не доиграно (unfinished) — для замера аномалий.
// Партии ботов вдвоём (как pairs2.js: каждое сочетание Домов, оба порядка, reps раз). Лишний ход — запись журнала
// «… выбросили дубль — ещё один ход» (11.19: и «…: колесо фортуны — ещё один ход»). Цепочка — лишние ходы одного игрока подряд; второй и дальше в цепочке
// до 11.18 не давались («не два подряд»). Источник — кто дал свойство extraTurn (Альдо, «Колесо фортуны», «Астрономия» …).
const path = require('path');
const SRC = path.resolve(__dirname, '../../src') + '/';
const ARGS = Object.fromEntries(process.argv.slice(2).map(a => { const i = a.indexOf('='); return i < 0 ? [a, '1'] : [a.slice(0, i), a.slice(i + 1)]; }));
const D = require(SRC + 'data.js'); global.DATA = D;
const E = require(SRC + 'engine.js');
if (ARGS.nofx && ARGS.anom && D.ANOM[ARGS.anom]) { const a = D.ANOM[ARGS.anom]; a.mods = {}; delete a.rule; delete a.trig; } // 11.19: и правило (колесо), и срабатывания
if (ARGS.patch) require(path.resolve(ARGS.patch))(D, E); // вариант для пробы
const PICK = ['sins', 'sieges', 'spy', 'bad', 'plots', 'wand', 'anom', 'disc'];
function sets(spec) {
  const out = [], add = (m) => out.push(['lords', ...m]);
  if (spec === 'all') { add([]); for (const m of PICK) add([m]); for (let i = 0; i < PICK.length; i++) for (let j = i + 1; j < PICK.length; j++) add([PICK[i], PICK[j]]); }
  else if (spec.startsWith('list:')) for (const s of spec.slice(5).split(',')) add(s === 'basic' ? [] : s.split('+'));
  return out;
}
const hash = (...xs) => { let h = 2166136261 >>> 0; for (const x of xs) for (const ch of String(x) + '|') { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h | 0; };
(async () => {
  const SETS = sets(ARGS.sets || 'all'), reps = +(ARGS.reps || 2), r0 = +(ARGS.r0 || 0);
  const T = { games: 0, rounds: 0, turns: 0, extra: 0, chain: {}, gamesWith: 0, gamesChain3: 0, src: {}, house: {}, more: [0, 0], maxChain: 0, win: {}, vs: {}, set: {}, unfinished: 0 };
  const t0 = Date.now();
  for (const mods of SETS) {
    const m = { mod: Object.fromEntries(D.MODULE_KEYS.map(k => [k, mods.includes(k)])) };
    const pool = Object.keys(D.HOUSES).filter(h => E.cardOn(m, 'house', h));
    for (const a of pool) for (const b of pool) if (a !== b) for (let r = r0; r < r0 + reps; r++) {
      const key = mods.slice(1).join('+') || 'basic';
      const players = [a, b].map(h => ({ house: h, isBot: true, skill: 'normal', persona: E.NATURAL[h] || 'base' }));
      const S = E.newGame({ seed: hash('xt', key, a, b, r, ARGS.salt || 0) & 0x7fffffff, modules: mods, players, first: 0, anom: ARGS.anom });
      const ex = [0, 0]; let chainP = -1, chainN = 0, last = null, guard = 0, c3 = false;
      const close = () => { if (chainN) { T.chain[chainN] = (T.chain[chainN] || 0) + 1; T.maxChain = Math.max(T.maxChain, chainN); if (chainN >= 2) c3 = true; } chainP = -1; chainN = 0; };
      while (S.winner === null && guard++ < 1500) {
        const who = S.cur;
        await E.runTurn(S);
        T.turns++;
        const fresh = []; for (let i = S.log.length - 1; i >= 0 && S.log[i] !== last; i--) fresh.push(S.log[i]);
        last = S.log[S.log.length - 1];
        const got = fresh.some(x => x.k === 'extra' && /(дубль|колесо фортуны) — ещё один ход/.test(x.t) && x.p === who); // 11.19: и колесо
        if (got) {
          const p = S.players[who]; ex[who]++; T.extra++;
          for (const s of E.modSources(S, p, 'extraTurn')) T.src[s] = (T.src[s] || 0) + 1;
          const H = T.house[p.house] = T.house[p.house] || [0, 0]; H[0]++;
          if (chainP === who) chainN++; else { close(); chainP = who; chainN = 1; }
        } else close();
      }
      close();
      if (S.winner === null) { T.unfinished++; continue; }
      T.games++; T.rounds += S.round;
      { const F = T.first0 = T.first0 || [0, 0]; F[0]++; F[1] += S.winner === 0 ? 1 : 0; } // победы того, кто ходит первым (first: 0)
      { const X = T.set[key] = T.set[key] || { games: 0, rounds: 0, win: {} }; X.games++; X.rounds += S.round; S.players.forEach((p, i) => { const W = X.win[p.house] = X.win[p.house] || [0, 0]; W[0]++; W[1] += S.winner === i ? 1 : 0; }); }
      S.players.forEach((p, i) => { const W = T.win[p.house] = T.win[p.house] || [0, 0]; W[0]++; W[1] += S.winner === i ? 1 : 0; const V = T.vs[p.house + ':' + S.players[1 - i].house] = T.vs[p.house + ':' + S.players[1 - i].house] || [0, 0]; V[0]++; V[1] += S.winner === i ? 1 : 0; });
      if (ex[0] + ex[1]) T.gamesWith++;
      if (c3) T.gamesChain3++;
      S.players.forEach(p => { const H = T.house[p.house] = T.house[p.house] || [0, 0]; H[1]++; });
      if (ex[0] !== ex[1]) { T.more[0]++; if (ex[S.winner] > ex[1 - S.winner]) T.more[1]++; }
    }
    process.stderr.write(`${mods.slice(1).join('+') || 'basic'}: ${T.games} партий · ${((Date.now() - t0) / 60000).toFixed(1)} мин\n`);
  }
  const f = (x, d = 1) => x.toFixed(d).replace('.', ',');
  const extraNew = Object.entries(T.chain).reduce((s, [n, c]) => s + (n - 1) * c, 0);
  console.log(`партий ${T.games}, кругов в среднем ${f(T.rounds / T.games)}, ходов ${T.turns}`);
  console.log(`лишних ходов: ${T.extra} (${f(100 * T.extra / T.games)} на 100 партий); партий хоть с одним — ${f(100 * T.gamesWith / T.games)}%`);
  console.log(`цепочки (лишних ходов подряд у одного игрока): ${Object.entries(T.chain).map(([n, c]) => `${n} — ${c}`).join(', ')}; самая длинная — ${T.maxChain}`);
  console.log(`новых по 11.18 (второй и дальше в цепочке): ${extraNew} — ${f(100 * extraNew / Math.max(1, T.extra))}% лишних ходов; партий с 3+ ходами подряд — ${f(100 * T.gamesChain3 / T.games, 2)}%`);
  console.log(`у кого больше лишних ходов — тот выиграл: ${f(100 * T.more[1] / Math.max(1, T.more[0]))}% (из ${T.more[0]} партий, где их было не поровну)`);
  console.log(`первый игрок выигрывает: ${f(100 * (T.first0 || [0, 0])[1] / Math.max(1, (T.first0 || [0, 0])[0]))}%`);
  console.log('источники:', Object.entries(T.src).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(' · '));
  console.log('Дома, % побед:', Object.entries(T.win).sort((x, y) => y[1][1] / y[1][0] - x[1][1] / x[1][0]).map(([h, [n, w]]) => `${D.HOUSES[h].short} ${f(100 * w / n)}`).join(' · '));
  if (ARGS.out) require('fs').writeFileSync(ARGS.out, JSON.stringify(T));
  console.log('Дома (лишних ходов на 100 партий Дома):', Object.entries(T.house).sort((x, y) => y[1][0] / y[1][1] - x[1][0] / x[1][1]).map(([h, [x, n]]) => `${D.HOUSES[h].short} ${f(100 * x / n)}`).join(' · '));
})();
