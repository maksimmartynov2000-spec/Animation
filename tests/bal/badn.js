// 11.24: замер «Бед» по 1, 2 и 3 копии — как меняются шансы Домов вдвоём и насколько беды заметны в партии.
// Прогон:  node tests/bal/badn.js badn=1|2|3 [sets=list:bad,bad+spy] [reps=N] [r0=0] [salt=0] out=файл.json
// Отчёт:   node tests/bal/badn.js report [dir=.work/bal/badn] [md=1]   — читает badn1.json, badn2.json, badn3.json (и -части: badn1-b.json …)
// Партии ботов вдвоём, как tests/bal/xturns.js: каждое сочетание Домов набора, оба порядка хода, reps раз; сиды те же,
// что при другом числе копий (сравнение на одних и тех же раздачах Домов и порядке). По умолчанию — 8 наборов с «Бедами»:
// Базовая + Беды и Беды + каждый другой модуль. В out= — по наборам: партии, круги, % побед Домов, сколько бед сработало,
// сколько ушло из начальной раскладки, сколько осталось в колодах; по партиям — кто получил больше бед и выиграл ли.
const fs = require('fs'), path = require('path');
const SRC = path.resolve(__dirname, '../../src') + '/';
const ARGS = Object.fromEntries(process.argv.slice(2).map(a => { const i = a.indexOf('='); return i < 0 ? [a, '1'] : [a.slice(0, i), a.slice(i + 1)]; }));
global.self = global;
const D = require(SRC + 'data.js'); global.DATA = D;
const E = require(SRC + 'engine.js');
const PICK = ['sins', 'sieges', 'spy', 'plots', 'wand', 'anom', 'disc'];
const hash = (...xs) => { let h = 2166136261 >>> 0; for (const x of xs) for (const ch of String(x) + '|') { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h | 0; };
const isBad = (id) => !!((D.ESTATES[id] && D.ESTATES[id].bad) || (D.COURT[id] && D.COURT[id].scheme));
const f = (x, d = 1) => (isFinite(x) ? x.toFixed(d).replace('.', ',') : '—');

async function run() {
  const N = +ARGS.badn || 1, reps = +(ARGS.reps || 4), r0 = +(ARGS.r0 || 0);
  const spec = ARGS.sets || 'list:' + ['bad', ...PICK.map(m => 'bad+' + m)].join(',');
  const SETS = spec.slice(5).split(',').map(s => ['lords', ...s.split('+')]);
  const T = { badn: N, games: 0, unfinished: 0, set: {} };
  const t0 = Date.now();
  // кому попала беда — по событиям журнала (сам журнал партии хранит только последние 500 записей)
  let cur = null; const hit = [0, 0];
  E.setHooks({ event(S, type, d) { if (S === cur && type === 'beda' && d && !d.ward && !d.hex && (d.p === 0 || d.p === 1)) hit[d.p]++; } }); // кого ударила (11.24: с кубиком — не обязательно тот, кто открыл; порча Воронов — не в счёт)
  for (const mods of SETS) {
    const m = { mod: Object.fromEntries(D.MODULE_KEYS.map(k => [k, mods.includes(k)])) };
    const pool = Object.keys(D.HOUSES).filter(h => E.cardOn(m, 'house', h));
    const key = mods.slice(1).join('+');
    const X = T.set[key] = T.set[key] || { games: 0, rounds: 0, win: {}, beda: 0, init: 0, left: 0, total: 0, first: 0, uneven: 0, moreLost: 0, hitW: [0, 0] };
    for (const a of pool) for (const b of pool) if (a !== b) for (let r = r0; r < r0 + reps; r++) {
      const players = [a, b].map(h => ({ house: h, isBot: true, skill: 'normal', persona: E.NATURAL[h] || 'base' }));
      const S = E.newGame({ seed: hash('xt', key, a, b, r, ARGS.salt || 0) & 0x7fffffff, modules: mods, players, first: 0, badCopies: N });
      const init = (S.destroyed || []).filter(isBad).length;
      const total = [...S.estateDeck, ...S.estateRow, ...S.courtDeck, ...S.courtRow].map(x => (typeof x === 'string' ? x : x && x.id)).filter(isBad).length + init;
      let guard = 0; cur = S; hit[0] = hit[1] = 0;
      while (S.winner === null && guard++ < 1500) await E.runTurn(S);
      if (S.winner === null) { T.unfinished++; continue; }
      T.games++; X.games++; X.rounds += S.round; X.init += init; X.total += total;
      X.beda += (S.bedaGone || []).length;
      X.left += [...S.estateDeck, ...S.estateRow, ...S.courtDeck, ...S.courtRow].map(x => (typeof x === 'string' ? x : x && x.id)).filter(isBad).length;
      if (S.winner === 0) X.first++;
      if (hit[0] !== hit[1]) { X.uneven++; if (hit[S.winner] < hit[1 - S.winner]) X.moreLost++; } // больше бед — у проигравшего
      X.hitW[0] += hit[S.winner]; X.hitW[1] += hit[1 - S.winner];
      S.players.forEach((p, i) => { const W = X.win[p.house] = X.win[p.house] || [0, 0]; W[0]++; W[1] += S.winner === i ? 1 : 0; });
    }
    process.stderr.write(`×${N} ${key}: ${X.games} партий · ${((Date.now() - t0) / 60000).toFixed(1)} мин\n`);
  }
  if (ARGS.out) fs.writeFileSync(ARGS.out, JSON.stringify(T));
  console.log(`×${N}: ${T.games} партий, не доиграно ${T.unfinished}`);
}

function report() {
  const DIR = path.resolve(ARGS.dir || '.work/bal/badn');
  const R = {}; // R[n][set] — сложенные части
  for (const fn of fs.readdirSync(DIR).filter(x => /^badn\d(-[\w]+)?\.json$/.test(x))) {
    const T = JSON.parse(fs.readFileSync(path.join(DIR, fn), 'utf8')), n = T.badn;
    const A = R[n] = R[n] || { _unf: 0 }; A._unf += T.unfinished || 0;
    for (const [k, X] of Object.entries(T.set)) {
      const Y = A[k] = A[k] || { games: 0, rounds: 0, win: {}, beda: 0, init: 0, left: 0, total: 0, first: 0, uneven: 0, moreLost: 0, hitW: [0, 0] };
      for (const q of ['games', 'rounds', 'beda', 'init', 'left', 'total', 'first', 'uneven', 'moreLost']) Y[q] += X[q];
      Y.hitW[0] += X.hitW[0]; Y.hitW[1] += X.hitW[1];
      for (const [h, [a, b]] of Object.entries(X.win)) { const W = Y.win[h] = Y.win[h] || [0, 0]; W[0] += a; W[1] += b; }
    }
  }
  const NS = Object.keys(R).map(Number).sort();
  const sets = Object.keys(R[NS[0]]).filter(k => k !== '_unf');
  const sum = (n, q) => sets.reduce((s, k) => s + (R[n][k] ? R[n][k][q] : 0), 0);
  const name = (k) => k.split('+').map(m => (D.MODULES[m] || {}).name || m).join(' + ');
  const md = !!ARGS.md, out = [];
  const row = (cells) => out.push(md ? `| ${cells.join(' | ')} |` : cells.join('  ·  '));
  // 1. насколько беды заметны
  out.push(md ? '**Насколько беды заметны** (все наборы вместе)\n' : '— насколько беды заметны —');
  row(['Копий', 'Партий', 'Кругов', 'Бед в колодах', 'Ушли в раскладке', 'Сработали за партию', 'Остались в колоде', 'Беды у победителя / у проигравшего', 'Получил больше бед — проиграл']);
  if (md) row(Array(9).fill('---'));
  for (const n of NS) {
    const g = sum(n, 'games'), hw = sets.reduce((s, k) => [s[0] + R[n][k].hitW[0], s[1] + R[n][k].hitW[1]], [0, 0]);
    row([`по ${n}`, g, f(sum(n, 'rounds') / g), f(sum(n, 'total') / g), f(sum(n, 'init') / g), f(sum(n, 'beda') / g), f(sum(n, 'left') / g), `${f(hw[0] / g)} / ${f(hw[1] / g)}`, `${f(100 * sum(n, 'moreLost') / sum(n, 'uneven'))}% (из ${sum(n, 'uneven')})`]);
  }
  // 2. Дома: % побед по всем наборам (каждый набор — с весом своих партий), сдвиг против «по 1» и его погрешность
  const pooled = (n, h) => sets.reduce((s, k) => { const W = (R[n][k] && R[n][k].win[h]) || [0, 0]; return [s[0] + W[0], s[1] + W[1]]; }, [0, 0]);
  const HS = Object.keys(D.HOUSES).filter(h => pooled(NS[0], h)[0]);
  out.push(md ? '\n**Дома: % побед** (все наборы с «Бедами» вместе; сдвиг — против «по 1», п.п.; ± — погрешность сдвига)\n' : '\n— Дома: % побед —');
  row(['Дом', 'Партий', ...NS.map(n => `по ${n}`), ...NS.slice(1).map(n => `сдвиг ${n}−1`)]);
  if (md) row(Array(2 + NS.length * 2 - 1).fill('---'));
  const pr = (n, h) => { const [a, b] = pooled(n, h); return { p: b / a, n: a }; };
  for (const h of HS.sort((x, y) => pr(NS[0], y).p - pr(NS[0], x).p)) {
    const base = pr(NS[0], h);
    row([D.HOUSES[h].short, base.n, ...NS.map(n => f(100 * pr(n, h).p)), ...NS.slice(1).map(n => { const x = pr(n, h), d = x.p - base.p, se = Math.sqrt(x.p * (1 - x.p) / x.n + base.p * (1 - base.p) / base.n); return `${d >= 0 ? '+' : '−'}${f(Math.abs(100 * d))} ±${f(100 * se)}${Math.abs(d / se) >= 2.5 ? ' ⚠' : ''}`; })]);
  }
  // 3. по наборам: разброс Домов и кто вне 42–58
  out.push(md ? '\n**По наборам: разброс Домов** (худший — лучший, % побед; вне 42–58 — список)\n' : '\n— по наборам —');
  row(['Набор', ...NS.map(n => `по ${n}`)]);
  if (md) row(Array(1 + NS.length).fill('---'));
  for (const k of sets) {
    row([name(k), ...NS.map(n => {
      const X = R[n][k]; if (!X) return '—';
      const ps = Object.entries(X.win).map(([h, [a, b]]) => [h, 100 * b / a]).sort((x, y) => x[1] - y[1]);
      const off = ps.filter(([, p]) => p < 42 || p > 58).map(([h, p]) => `${D.HOUSES[h].short} ${f(p, 0)}`);
      return `${f(ps[0][1], 0)}–${f(ps[ps.length - 1][1], 0)}${off.length ? ` (${off.join(', ')})` : ''}; ${X.games} п.`;
    })]);
  }
  out.push(`\nпервый игрок выигрывает: ${NS.map(n => `по ${n} — ${f(100 * sum(n, 'first') / sum(n, 'games'))}%`).join(' · ')}; не доиграно: ${NS.map(n => R[n]._unf).join(' / ')}`);
  console.log(out.join('\n'));
}

if (ARGS.report) report(); else run();
