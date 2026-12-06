// Длина партии в кругах по настройкам длины (Короткая / Средняя / Длинная), вдвоём, обычные боты, Дома — все пары поровну.
// node tests/bal/lengths.js [reps=4] [src=путь/к/src] [patch=file.json] [mods=доп.модули через +] [out=file.json]
// src — чтобы сравнить со старой версией (git worktree): node tests/bal/lengths.js src=.work/wt/src
const path = require('path'), fs = require('fs');
const ARGS = Object.fromEntries(process.argv.slice(2).map(a => { const i = a.indexOf('='); return i < 0 ? [a, '1'] : [a.slice(0, i), a.slice(i + 1)]; }));
const SRC = path.resolve(ARGS.src || path.join(__dirname, '../../src')) + '/';
const D = require(SRC + 'data.js'); global.DATA = D;
if (ARGS.patch) { const pt = JSON.parse(fs.readFileSync(ARGS.patch, 'utf8')); const deep = (d, s) => { for (const k in s) { if (s[k] && typeof s[k] === 'object' && !Array.isArray(s[k]) && d[k] && typeof d[k] === 'object') deep(d[k], s[k]); else d[k] = s[k]; } }; for (const sec in pt) if (D[sec]) deep(D[sec], pt[sec]); }
const E = require(SRC + 'engine.js');
const reps = +(ARGS.reps || 4), extra = (ARGS.mods || '').split('+').filter(Boolean);
const houses = Object.keys(D.HOUSES).filter(h => !/^t[ABC]$/.test(h));
const LEN = { short: [], medium: ['lords'], long: ['lords', 'great'] };
const hash = (...xs) => { let h = 2166136261 >>> 0; for (const x of xs) for (const ch of String(x) + '|') { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h | 0; };
(async () => {
  const out = {};
  for (const len of (ARGS.only || 'short,medium,long').split(',')) {
    const mods = [...LEN[len], ...extra], rs = []; let to = 0;
    for (let r = 0; r < reps; r++) for (const a of houses) for (const b of houses) if (a !== b) {
      const players = [a, b].map(h => ({ house: h, isBot: true, skill: 'normal', persona: E.NATURAL[h] || 'base' }));
      const S = E.newGame({ seed: hash(len, a, b, r) & 0x7fffffff, modules: mods, players, first: 0 });
      let g = 0; while (S.winner === null && g++ < 3000) await E.runTurn(S);
      if (S.winner === null) to++; else rs.push(S.round);
    }
    rs.sort((x, y) => x - y); const q = (p) => rs[Math.min(rs.length - 1, Math.floor(p * rs.length))];
    const mean = rs.reduce((s, x) => s + x, 0) / rs.length;
    out[len] = { games: rs.length, timeouts: to, mean: +mean.toFixed(1), p10: q(0.1), median: q(0.5), p90: q(0.9) };
    console.log(`${len.padEnd(6)} партий ${rs.length}, не доиграли ${to}: в среднем ${mean.toFixed(1)} кругов, медиана ${q(0.5)}, 10–90%: ${q(0.1)}–${q(0.9)}`);
  }
  if (ARGS.out) fs.writeFileSync(ARGS.out, JSON.stringify(out, null, 1));
})();
