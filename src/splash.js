// Заставка при запуске (11.28, задача штаба): стол-сукно, веер рубашек пяти колод, корона, название и индикатор загрузки.
// Разметка, стили и маленький скрипт вставляются в начало <body> при сборке (src/build.py): заставка видна сразу,
// пока браузер разбирает и запускает остальной файл (~2 МБ). Убирает её ui.js (splashDone): не раньше 15 с от запуска
// и не раньше, чем игра готова (шрифты, рисунки подготовлены). Вся анимация — CSS (transform/opacity), идёт и тогда,
// когда основной код занят. Уменьшение движения в системе — без анимации. В автотестах (navigator.webdriver) заставки
// нет; ?splash=1 — показать как обычно, ?splash=3000 — показать с длительностью 3 с (для теста tests/splash.js).
// Запуск: node src/splash.js → фрагмент HTML в stdout.
const PC = require('./pcards.js');
const fs = require('fs'), path = require('path');

const DECKS = ['estates', 'court', 'vassals', 'lords', 'foreign']; // веер слева направо
// корона — картинкой (data URI): у значка свой <style>, встроенный в страницу он задел бы чужие элементы
const crown = `<img alt="" src="data:image/svg+xml;base64,${fs.readFileSync(path.join(__dirname, 'dist', 'icons', 'i_crown.svg')).toString('base64')}">`;
const STEPS = ['Тасуем колоды', 'Созываем вассалов', 'Лорды съезжаются ко двору', 'Великие лорды делят трон', 'Стол накрыт'];

const css = `
html.spl-on, html.spl-on body { background: #0f2219; }
#splash { position: fixed; inset: 0; z-index: 9999; overflow: hidden; display: grid; place-items: center;
  background: radial-gradient(120% 80% at 50% 42%, #2d6247 0%, #1a3f2d 45%, #0c2018 78%, #07130e 100%);
  color: #f3dfa6; transition: opacity .7s ease; -webkit-user-select: none; user-select: none; touch-action: none; }
#splash.out { opacity: 0; pointer-events: none; }
#splash::before { content: ""; position: absolute; inset: 0; pointer-events: none; opacity: .5;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .22 0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E"); }
#splash::after { content: ""; position: absolute; inset: 0; pointer-events: none;
  box-shadow: inset 0 0 0 10px #3a271b, inset 0 0 0 11.5px #c9952c, inset 0 0 0 13px #3a271b, inset 0 0 90px 30px rgba(0,0,0,.55); }
.spl-in { position: relative; display: grid; justify-items: center; gap: 2.2vh; width: min(92vw, 560px);
  padding: env(safe-area-inset-top) 0 env(safe-area-inset-bottom); }
.spl-eyebrow { font: 700 11px/1 Inter, system-ui, sans-serif; letter-spacing: .34em; text-transform: uppercase; color: #d9b45a; opacity: .85; }
.spl-fan { --w: min(24vw, 128px, 16.5vh); position: relative; width: min(78vw, 420px); height: calc(var(--w) * 2.05); margin: 0 0 1.5vh; }
.spl-card { position: absolute; left: 50%; width: var(--w); aspect-ratio: 63.5 / 88.9; margin-left: calc(var(--w) / -2); bottom: calc(var(--w) * .18);
  border-radius: 7%; overflow: hidden; box-shadow: 0 10px 22px rgba(0,0,0,.5), 0 0 0 1px rgba(243,210,122,.35);
  transform-origin: 50% 135%; transform: rotate(var(--r)) translateY(var(--y));
  animation: splDeal .9s cubic-bezier(.2,.9,.25,1.05) both; animation-delay: var(--d); }
.spl-card svg { display: block; width: 100%; height: 100%; }
@keyframes splDeal { from { transform: translate(0, 60vh) rotate(0deg) scale(.7); opacity: 0; } 60% { opacity: 1; } to { transform: rotate(var(--r)) translateY(var(--y)); opacity: 1; } }
.spl-crown { position: absolute; left: 50%; top: 0; width: calc(var(--w) * .62); margin-left: calc(var(--w) * -.31); z-index: 2;
  filter: drop-shadow(0 0 18px rgba(255,214,110,.55)) drop-shadow(0 6px 10px rgba(0,0,0,.5));
  animation: splCrown 1s cubic-bezier(.2,.9,.3,1.2) 4.9s both, splGlow 3.2s ease-in-out 6s infinite; }
.spl-crown img { display: block; width: 100%; height: auto; }
@keyframes splCrown { from { transform: translateY(-40px) scale(.4); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes splGlow { 50% { transform: translateY(-4px); filter: drop-shadow(0 0 30px rgba(255,214,110,.85)) drop-shadow(0 8px 12px rgba(0,0,0,.5)); } }
.spl-title { margin: 0; font: 400 clamp(40px, 11vw, 66px)/1 'Forum', 'Iowan Old Style', 'Palatino', Georgia, serif; letter-spacing: .02em;
  background: linear-gradient(180deg, #fff1c2 0%, #f2cb64 45%, #b8841f 100%); -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 3px 0 rgba(42,19,6,.55)); animation: splTitle 1.4s ease 5.6s both; }
@keyframes splTitle { from { opacity: 0; transform: scale(1.08) translateY(6px); } to { opacity: 1; transform: none; } }
.spl-rule { width: min(60vw, 260px); height: 10px; background:
  linear-gradient(90deg, transparent, #c9952c 20%, #c9952c 80%, transparent) center / 100% 1px no-repeat,
  radial-gradient(circle, #f3d27a 3px, transparent 3.5px) center / 10px 10px no-repeat; opacity: .9; animation: splFade 1s ease 6.4s both; }
@keyframes splFade { from { opacity: 0; } }
.spl-load { display: grid; justify-items: center; gap: 10px; margin-top: 1.5vh; width: min(70vw, 300px); }
.spl-bar { position: relative; width: 100%; height: 6px; border-radius: 6px; overflow: hidden; background: rgba(0,0,0,.45); box-shadow: inset 0 0 0 1px rgba(201,149,44,.55); }
.spl-bar i { position: absolute; inset: 0; transform-origin: 0 50%; transform: scaleX(0); background: linear-gradient(90deg, #9b6610, #f2cb64 70%, #fff1c2);
  animation: splBar var(--dur, 15s) linear forwards; }
@keyframes splBar { to { transform: scaleX(1); } }
#splash.wait .spl-bar i { animation: none; transform: scaleX(1); }
#splash.wait .spl-bar::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, rgba(255,255,255,.6), transparent);
  transform: translateX(-100%); animation: splShine 1.2s ease-in-out infinite; }
@keyframes splShine { to { transform: translateX(100%); } }
.spl-steps { position: relative; height: 18px; width: 100%; font: 600 13px/18px Inter, system-ui, sans-serif; color: #e9d7a6; text-align: center; }
.spl-steps span { position: absolute; inset: 0; opacity: 0; animation: splStep var(--step, 3s) ease both; }
@keyframes splStep { 0% { opacity: 0; transform: translateY(5px); } 15%, 85% { opacity: 1; transform: none; } 100% { opacity: 0; transform: translateY(-5px); } }
.spl-steps span:nth-last-child(2) { animation-name: splStepLast; }
.spl-steps .spl-rm { animation: none; }
@keyframes splStepLast { 0% { opacity: 0; transform: translateY(5px); } 15%, 100% { opacity: 1; transform: none; } }
.spl-steps span::after { content: "…"; }
.spl-steps span:nth-last-child(2)::after { content: ""; }
.spl-tap { position: absolute; left: 0; right: 0; bottom: calc(env(safe-area-inset-bottom, 0px) + max(28px, 5vh)); z-index: 2; margin: 0 auto; width: max-content; max-width: 90vw;
  padding: 7px 18px; border-radius: 999px; font: 600 14px/18px Inter, system-ui, sans-serif; letter-spacing: .04em; color: #f6e3ad;
  background: rgba(0,0,0,.28); box-shadow: inset 0 0 0 1px rgba(201,149,44,.45); opacity: 0; visibility: hidden; transform: translateY(6px);
  transition: opacity .9s ease, transform .9s ease, visibility 0s linear .9s; pointer-events: none; }
#splash.ready { cursor: pointer; }
#splash.ready .spl-tap { opacity: 1; visibility: visible; transform: none; transition: opacity .9s ease, transform .9s ease; animation: splTap 2.4s ease-in-out 1s infinite; }
@keyframes splTap { 50% { opacity: .6; } }
.spl-dust { position: absolute; inset: 0; pointer-events: none; }
.spl-dust b { position: absolute; bottom: -10px; width: 4px; height: 4px; border-radius: 50%; background: #f3d27a; box-shadow: 0 0 8px 2px rgba(243,210,122,.6); opacity: 0;
  animation: splDust var(--t) linear var(--d) infinite; }
@keyframes splDust { 0% { transform: translate(0, 0); opacity: 0; } 15% { opacity: .9; } 100% { transform: translate(var(--x), -105vh); opacity: 0; } }
@media (prefers-reduced-motion: reduce) {
  #splash, #splash *, #splash *::before, #splash *::after { animation: none !important; transition: none !important; }
  .spl-steps span { opacity: 0; } .spl-steps .spl-rm { opacity: 1; }
  .spl-bar i { transform: scaleX(1); opacity: .55; }
  .spl-dust { display: none; }
  .spl-tap { transform: none; }
}`;

const n = DECKS.length, mid = (n - 1) / 2;
const cards = DECKS.map((k, i) => {
  const r = (i - mid) * 13, y = Math.abs(i - mid) * 4;
  return `<div class="spl-card" style="--r:${r}deg;--y:${y}%;--d:${(0.25 + i * 0.75).toFixed(2)}s">${PC.back(k, { web: true }).replace(/\s*\n\s*/g, ' ')}</div>`;
}).join('');
const dust = Array.from({ length: 14 }, (_, i) => {
  const left = (i * 37 + 11) % 100, t = 9 + (i * 7) % 7, d = (i * 1.3) % 9, x = ((i * 53) % 60) - 30;
  return `<b style="left:${left}%;--t:${t}s;--d:${d.toFixed(1)}s;--x:${x}px"></b>`;
}).join('');
const steps = STEPS.map((s, i) => `<span style="animation-delay:calc(var(--step, 3s) * ${i})">${s}</span>`).join('') + '<span class="spl-rm">Готовим стол</span>'; // spl-rm — только при уменьшении движения: надпись без смены

// маленький скрипт: включить фон страницы, задать длительность; в автотестах и после автообновления (адрес …?v=сборка) — сразу убрать
const js = `(function(){var q=/[?&]splash=(\\d+)/.exec(location.search),el=document.getElementById('splash');
var auto=navigator.webdriver&&!q,upd=!q&&/[?&]v=/.test(location.search);if(auto||upd){el.remove();window.__SPLASH={ms:0,skip:true,upd:upd};return;}
var ms=q&&+q[1]>1?+q[1]:15000;window.__SPLASH={ms:ms};document.documentElement.classList.add('spl-on');
el.style.setProperty('--dur',ms+'ms');el.style.setProperty('--step',(ms/${STEPS.length}).toFixed(0)+'ms');})();`;

const html = `<style>${css.replace(/\n\s*/g, ' ').trim()}</style>
<div id="splash" role="img" aria-label="Претенденты — загрузка"><div class="spl-dust">${dust}</div><div class="spl-in">
<div class="spl-eyebrow">Карточная игра</div>
<div class="spl-fan">${cards}<div class="spl-crown">${crown}</div></div>
<h1 class="spl-title">Претенденты</h1><div class="spl-rule"></div>
<div class="spl-load"><div class="spl-bar"><i></i></div><div class="spl-steps">${steps}</div></div>
</div><div class="spl-tap">Коснитесь, чтобы начать</div></div>
<script>${js}</script>
`;
if (require.main === module) process.stdout.write(html);
module.exports = { html };
