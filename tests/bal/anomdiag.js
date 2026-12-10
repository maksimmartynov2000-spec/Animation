// Диагностика аномалии по Домам: как часто Дом отстаёт по знамёнам (и на 2+, и по владениям, и там и там), знамёна и
// владения к 9-му кругу, золото к 5-му, покупки и наём по окнам кругов 1–4 / 5–8 / 9+. Сверху — доля всех ходов, после
// которых выполнено условие «отстающему» (по ней видно, как часто карта срабатывает: рука на следующий ход добирается
// в конце хода), и та же доля только для кругов 1–N.
// node tests/bal/anomdiag.js anom=books [nofx=1] [patch=файл.js] [src=.work/wtp/src] sets=list:spy+anom,sieges+anom reps=4 [salt=an]
// Сиды — как у tests/bal/xturns.js (первые reps повторов). src= — другая копия движка (пробная).
const path = require('path');
const ARGS = Object.fromEntries(process.argv.slice(2).map(a => { const i = a.indexOf('='); return i < 0 ? [a, '1'] : [a.slice(0, i), a.slice(i + 1)]; }));
const SRC = path.resolve(ARGS.src || path.join(__dirname, '../../src'));
const D = require(path.join(SRC, 'data.js')); global.DATA = D;
const E = require(path.join(SRC, 'engine.js'));
if (ARGS.nofx && ARGS.anom && D.ANOM[ARGS.anom]) { const a = D.ANOM[ARGS.anom]; a.mods = {}; delete a.rule; delete a.trig; delete a.to; }
if (ARGS.patch) require(path.resolve(ARGS.patch))(D, E);
const hash = (...xs) => { let h = 2166136261 >>> 0; for (const x of xs) for (const ch of String(x) + '|') { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h | 0; };
const SETS = ARGS.sets.slice(5).split(',').map(s => ['lords', ...s.split('+')]);
const H = {}; const h = (k) => H[k] = H[k] || { n: 0, w: 0, turns: 0, behind: 0, tied: 0, ahead: 0, rounds: 0, buyE: [0, 0, 0], buyC: [0, 0, 0], hire: [0, 0, 0], reg8: 0, gold4: 0, est8: 0, gap: 0, behindW: 0, turnsW: 0, behind2: 0, be: 0, both: 0, b8: 0 };
let cur = null; const BR = {};
// окна: 0 — круги 1–4, 1 — 5–8, 2 — 9+
const win = (S) => S.round <= 4 ? 0 : S.round <= 8 ? 1 : 2;
E.setHooks({ event(S, type, d) {
  if (!cur || S !== cur || !d) return;
  const p = S.players[d.p]; if (!p) return;
  if (type === 'buy') h(p.house)[d.estate ? 'buyE' : 'buyC'][win(S)]++;
  else if (type === 'regalia') h(p.house).hire[win(S)]++;
} });
(async () => {
  const reps = +(ARGS.reps || 4);
  for (const mods of SETS) {
    const m = { mod: Object.fromEntries(D.MODULE_KEYS.map(k => [k, mods.includes(k)])) };
    const pool = Object.keys(D.HOUSES).filter(x => E.cardOn(m, 'house', x));
    for (const a of pool) for (const b of pool) if (a !== b) for (let r = 0; r < reps; r++) {
      const key = mods.slice(1).join('+');
      const players = [a, b].map(x => ({ house: x, isBot: true, skill: 'normal', persona: E.NATURAL[x] || 'base' }));
      const S = E.newGame({ seed: hash('xt', key, a, b, r, ARGS.salt || 0) & 0x7fffffff, modules: mods, players, first: 0, anom: ARGS.anom });
      cur = S; let guard = 0; const per = [[], []];
      while (S.winner === null && guard++ < 1500) {
        const who = S.cur; await E.runTurn(S);
        const p = S.players[who], o = S.players[1 - who];
        const rp = E.regCount(p), ro = E.regCount(o);
        per[who].push(rp < ro ? -1 : rp > ro ? 1 : 0);
        per[who].gap = (per[who].gap || 0) + Math.max(0, ro - rp);
        if (ro - rp >= 2) per[who].b2 = (per[who].b2 || 0) + 1;
        if (rp < ro && S.round <= 8) per[who].b8 = (per[who].b8 || 0) + 1;
        if (rp < ro) { BR[S.round] = (BR[S.round] || 0) + 1; }
        { const ep = p.estates.filter(e => !e.ruined).length, eo = o.estates.filter(e => !e.ruined).length; if (ep < eo) { per[who].be = (per[who].be || 0) + 1; if (rp < ro) per[who].bo = (per[who].bo || 0) + 1; } }
        if (S.round === 5 && per[who].g4 == null) per[who].g4 = p.gold;
        if (S.round === 9 && per[who].r8 == null) { per[who].r8 = rp; per[who].e8 = p.estates.filter(e => !e.ruined).length; }
      }
      cur = null;
      if (S.winner === null) continue;
      S.players.forEach((p, i) => {
        const X = h(p.house), won = S.winner === i;
        X.n++; X.w += won ? 1 : 0; X.rounds += S.round; X.turns += per[i].length;
        X.behind += per[i].filter(v => v < 0).length; X.tied += per[i].filter(v => v === 0).length; X.ahead += per[i].filter(v => v > 0).length;
        X.gap += per[i].gap || 0; X.behind2 += per[i].b2 || 0;
        X.be += per[i].be || 0; X.both += per[i].bo || 0; X.b8 += per[i].b8 || 0;
        if (won) { X.behindW += per[i].filter(v => v < 0).length; X.turnsW += per[i].length; }
        X.reg8 += per[i].r8 || 0; X.est8 += per[i].e8 || 0; X.gold4 += per[i].g4 || 0;
      });
    }
  }
  const f = (x, d = 1) => x.toFixed(d);
  { const tot = Object.values(H).reduce((a, X) => a + X.turns, 0); let acc = 0; const out = []; for (let r = 1; r <= 40; r++) { acc += BR[r] || 0; if ([4, 6, 8, 10, 12, 14, 16].includes(r)) out.push(`до ${r}-го: ${(100 * acc / tot).toFixed(1)}%`); } console.log('отстаёт по знамёнам в круги 1–N (доля всех ходов):', out.join(' · ')); }
  { const A = Object.values(H).reduce((a, X) => { for (const k of ['turns', 'behind', 'behind2', 'be', 'both', 'b8']) a[k] = (a[k] || 0) + X[k]; return a; }, {}); console.log('ВСЕГО ходов', A.turns, '| отстаёт по знамёнам', (100 * A.behind / A.turns).toFixed(1) + '%', '| на 2+', (100 * A.behind2 / A.turns).toFixed(1) + '%', '| по владениям', (100 * A.be / A.turns).toFixed(1) + '%', '| и там и там', (100 * A.both / A.turns).toFixed(1) + '%', '| отстаёт в круги 1–8', (100 * A.b8 / A.turns).toFixed(1) + '%'); }
  console.log('Дом | партий | побед% | кругов | ходов | отстаёт% | по влад.% | и то и то% | ничья% | впереди% | отстаёт на 2+% | ср.отрыв | отстаёт% в победах | знамён к 9-му | владений к 9-му | 🪙 к 5-му | владений куплено 1–4/5–8/9+ | двора 1–4/5–8/9+ | наём 1–4/5–8/9+');
  for (const [k, X] of Object.entries(H).sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n)) {
    const n = X.n || 1;
    console.log([k, X.n, f(100 * X.w / n), f(X.rounds / n), f(X.turns / n), f(100 * X.behind / X.turns), f(100 * X.be / X.turns), f(100 * X.both / X.turns), f(100 * X.tied / X.turns), f(100 * X.ahead / X.turns), f(100 * X.behind2 / X.turns), f(X.gap / X.turns, 2), f(100 * X.behindW / Math.max(1, X.turnsW)), f(X.reg8 / n, 2), f(X.est8 / n, 2), f(X.gold4 / n), X.buyE.map(v => f(v / n, 2)).join('/'), X.buyC.map(v => f(v / n, 2)).join('/'), X.hire.map(v => f(v / n, 2)).join('/')].join(' | '));
  }
})();
