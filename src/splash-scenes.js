// Сцены заставки (11.29): шесть разных сцен по теме игры, каждый запуск — случайная, но не та, что в прошлый раз.
// Общие у всех: сукно, рамка, «Карточная игра», название, полоса загрузки, искры, «Коснитесь, чтобы начать» (src/splash.js).
// У каждой сцены — своя картинка в окне .spl-stage и свои подписи под полосой.
// Правила анимации (решение владельца: красиво и плавно на любых устройствах):
//   • анимируются только transform и opacity — их ведёт видеокарта, основной поток не нужен (тест splash проверяет это);
//   • базовый стиль элемента = конечное состояние: при «уменьшении движения» анимации выключены, и сцена стоит готовой;
//   • сцена собрана к ~5 с, дальше — спокойные повторы (свечение, мерцание, медленное вращение); название — на 5,6 с у всех.
// Размеры — от --w (ширина карты в веере, общая для всех сцен): сцена занимает окно 2,05·w в высоту.
const PC = require('./pcards.js');
const fs = require('fs'), path = require('path');

const ICON = {};
const ic = (n) => (ICON[n] = ICON[n] || `data:image/svg+xml;base64,${fs.readFileSync(path.join(__dirname, 'dist', 'icons', n + '.svg')).toString('base64')}`);
// гербы — те же, что на картах Домов в игре (ArtFX: золотая фигура на поле своего цвета), кадр по эмблеме
const D = require('./data.js'), ArtFX = require('./artfx.js');
const medal = (file, n) => `<img alt="" src="data:image/svg+xml;base64,${Buffer.from(ArtFX.dress(fs.readFileSync(path.join(__dirname, 'dist', file), 'utf8'), n, 'crest').replace(/viewBox="[^"]*"/, 'viewBox="48 24 124 124"')).toString('base64')}">`;
const crest = (h) => medal(`art/h_${h}.svg`, `h_${h}`), badge = (n) => medal(`icons/${n}.svg`, n);
const img = (n, cls = '') => `<img alt="" ${cls ? `class="${cls}" ` : ''}src="${ic(n)}">`;
const back = (k) => PC.back(k, { web: true }).replace(/\s*\n\s*/g, ' ');
const f = (x) => +x.toFixed(3);

// ───────────── 1. Корона: веер рубашек пяти колод, сверху опускается корона ─────────────
const s1 = (() => {
  const DECKS = ['estates', 'court', 'vassals', 'lords', 'foreign'], mid = 2;
  const cards = DECKS.map((k, i) => `<div class="s1-card" style="--r:${(i - mid) * 13}deg;--y:${Math.abs(i - mid) * 4}%;--d:${(0.25 + i * 0.75).toFixed(2)}s">${back(k)}</div>`).join('');
  return {
    name: 'Корона',
    steps: ['Тасуем колоды', 'Созываем вассалов', 'Лорды съезжаются ко двору', 'Великие лорды делят трон', 'Стол накрыт'],
    css: `
.s1-card { position: absolute; left: 50%; width: var(--w); aspect-ratio: 63.5 / 88.9; margin-left: calc(var(--w) / -2); bottom: calc(var(--w) * .18);
  border-radius: 7%; overflow: hidden; box-shadow: 0 10px 22px rgba(0,0,0,.5), 0 0 0 1px rgba(243,210,122,.35);
  transform-origin: 50% 135%; transform: rotate(var(--r)) translateY(var(--y)); animation: s1Deal .9s cubic-bezier(.2,.9,.25,1.05) var(--d) both; }
.s1-card svg { display: block; width: 100%; height: 100%; }
@keyframes s1Deal { from { transform: translate(0, 60vh) rotate(0deg) scale(.7); opacity: 0; } 60% { opacity: 1; } to { transform: rotate(var(--r)) translateY(var(--y)); opacity: 1; } }
.s1-crown { position: absolute; left: 50%; top: 0; width: calc(var(--w) * .62); margin-left: calc(var(--w) * -.31); z-index: 2; animation: s1Crown 1s cubic-bezier(.2,.9,.3,1.2) 4.9s both; }
.s1-crown img { position: relative; display: block; width: 100%; height: auto; filter: drop-shadow(0 6px 10px rgba(0,0,0,.5)); animation: splBob 3.2s ease-in-out 6s infinite; }
.s1-crown::before { content: ""; position: absolute; inset: -45%; border-radius: 50%; background: radial-gradient(closest-side, rgba(255,214,110,.6), rgba(255,214,110,0));
  animation: splPulse 3.2s ease-in-out 6s infinite; }
@keyframes s1Crown { from { transform: translateY(-40px) scale(.4); opacity: 0; } to { transform: none; opacity: 1; } }`,
    html: `${cards}<div class="s1-crown">${img('i_crown')}</div>`,
  };
})();

// ───────────── 2. Дома: гербы всех Домов игры слетаются в круг у трона (до 11.35 их было 12 — с убранными Орлами и Лунными) ─────────────
const s2 = (() => {
  const H = Object.keys(D.HOUSES);
  const items = H.map((h, i) => `<div class="s2-at" style="--a:${i * 360 / H.length}deg;--d:${(0.3 + i * 0.32).toFixed(2)}s"><div class="s2-spin"><div class="s2-med">${crest(h)}</div></div></div>`).join('');
  return {
    name: 'Дома',
    steps: ['Гонцы скачут по провинциям', 'Дома поднимают знамёна', 'Гербы собираются у трона', 'Трон пока пустует', 'Совет в сборе'],
    css: `
.s2-box { position: absolute; left: 50%; top: 50%; width: 0; height: 0; }
.s2-ring { position: absolute; left: 0; top: 0; animation: splSpin 90s linear 4.4s infinite; }
.s2-at { position: absolute; left: 0; top: 0; transform: rotate(var(--a)) translateY(calc(var(--w) * -.84)) rotate(calc(var(--a) * -1));
  animation: s2Fly 1.1s cubic-bezier(.2,.85,.3,1.1) var(--d) both; }
@keyframes s2Fly { from { transform: rotate(var(--a)) translateY(calc(var(--w) * -3.2)) rotate(calc(var(--a) * -1)) scale(.3); opacity: 0; } 50% { opacity: 1; } }
.s2-spin { animation: splSpin 90s linear 4.4s infinite reverse; }
.s2-med { position: absolute; width: calc(var(--w) * .34); height: calc(var(--w) * .34); margin: calc(var(--w) * -.17) 0 0 calc(var(--w) * -.17); border-radius: 50%; overflow: hidden;
  box-shadow: 0 0 0 2px #e6bb55, 0 0 0 3.5px #3a271b, 0 6px 12px rgba(0,0,0,.55); background: #3a271b; }
.s2-med img { display: block; max-width: none; width: 104%; height: 104%; margin: -2%; }
.s2-throne { position: absolute; width: calc(var(--w) * .74); height: calc(var(--w) * .74); margin: calc(var(--w) * -.37) 0 0 calc(var(--w) * -.37);
  animation: s2Throne .9s cubic-bezier(.2,.9,.3,1.25) 3.8s both; }
.s2-throne::before { content: ""; position: absolute; inset: -40%; border-radius: 50%; background: radial-gradient(closest-side, rgba(255,214,110,.55), rgba(255,214,110,0));
  animation: splPulse 3.4s ease-in-out 5s infinite; }
.s2-throne .s2-med { position: absolute; inset: 0; width: auto; height: auto; margin: 0; box-shadow: 0 0 0 3px #f2cb64, 0 0 0 5px #3a271b, 0 10px 24px rgba(0,0,0,.6); }
@keyframes s2Throne { from { transform: scale(.2); opacity: 0; } to { transform: none; opacity: 1; } }`,
    html: `<div class="s2-box"><div class="s2-ring">${items}</div><div class="s2-throne"><div class="s2-med">${badge('v_throne')}</div></div></div>`,
  };
})();

// ───────────── 3. Кости: две кости катятся по сукну, в столбик падают монеты ─────────────
const s3 = (() => {
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const face = (n, cls) => `<div class="s3-f ${cls}">${Array.from({ length: 9 }, (_, i) => `<i${PIPS[n].includes(i) ? ' class="on"' : ''}></i>`).join('')}</div>`;
  // противоположные грани дают в сумме 7, как у настоящей кости
  const die = (v, id) => `<div class="s3-die s3-${id}"><div class="s3-x"><div class="s3-sh"></div><div class="s3-y"><div class="s3-cube">${face(v[0], 'fr')}${face(7 - v[0], 'bk')}${face(v[1], 'rt')}${face(7 - v[1], 'lf')}${face(v[2], 'tp')}${face(7 - v[2], 'bt')}</div></div></div></div>`;
  const coins = Array.from({ length: 7 }, (_, i) => `<b style="--i:${i};--d:${(2.2 + i * 0.3).toFixed(2)}s"></b>`).join('');
  return {
    name: 'Кости',
    steps: ['Кости в кубке', 'Бросок!', 'Казна звенит', 'Удача любит смелых', 'Ставки сделаны'],
    css: `
.s3-box { position: absolute; left: 50%; bottom: calc(var(--w) * .28); width: 0; height: 0; }
.s3-die { --s: calc(var(--w) * .6); position: absolute; left: 0; bottom: 0; }
.s3-d1 { --px: calc(var(--w) * -.92); --t: .2s; --ry: 24deg; }
.s3-d2 { --px: calc(var(--w) * -.14); --t: .55s; --ry: -28deg; }
.s3-x { position: absolute; left: var(--px); bottom: 0; width: var(--s); height: var(--s); margin-left: calc(var(--s) / -2); perspective: calc(var(--w) * 5); animation: s3X 1.5s cubic-bezier(.15,.75,.3,1) var(--t) both; }
@keyframes s3X { from { transform: translateX(-70vw); } }
.s3-y { position: absolute; inset: 0; transform-style: preserve-3d; animation: s3Y 1.5s linear var(--t) both; }
@keyframes s3Y { 0% { transform: translateY(calc(var(--w) * -1.6)); animation-timing-function: cubic-bezier(.5,0,1,.6); } 30% { transform: none; animation-timing-function: cubic-bezier(0,.5,.5,1); }
  48% { transform: translateY(calc(var(--w) * -.42)); animation-timing-function: cubic-bezier(.5,0,1,.6); } 64% { transform: none; animation-timing-function: cubic-bezier(0,.5,.5,1); }
  76% { transform: translateY(calc(var(--w) * -.12)); animation-timing-function: cubic-bezier(.5,0,1,.6); } 86%, 100% { transform: none; } }
.s3-sh { position: absolute; left: -12%; right: -12%; bottom: -14%; height: 30%; border-radius: 50%; background: radial-gradient(closest-side, rgba(0,0,0,.55), rgba(0,0,0,0)); animation: s3Sh 1.5s linear var(--t) both; }
@keyframes s3Sh { 0% { transform: scale(.3); opacity: 0; } 30% { transform: none; opacity: 1; } 48% { transform: scale(.75); opacity: .7; } 64%, 100% { transform: none; opacity: 1; } }
.s3-cube { position: absolute; inset: 0; transform-style: preserve-3d; transform: rotateX(-20deg) rotateY(var(--ry)); animation: s3Roll 1.5s cubic-bezier(.2,.6,.35,1) var(--t) both; }
@keyframes s3Roll { from { transform: rotateX(-740deg) rotateY(calc(var(--ry) + 540deg)); } }
.s3-f { position: absolute; inset: 0; display: grid; grid-template: repeat(3, 1fr) / repeat(3, 1fr); padding: 13%; border-radius: 16%;
  background: radial-gradient(circle at 35% 30%, #fffaf0, #efe2c4 70%, #d8c7a0); box-shadow: inset 0 0 0 1px rgba(120,80,30,.35), inset 0 -3px 6px rgba(120,80,30,.25); backface-visibility: hidden; }
.s3-f i { display: block; margin: 16%; border-radius: 50%; }
.s3-f i.on { background: radial-gradient(circle at 40% 35%, #a3291f, #5e0f0a); box-shadow: inset 0 1px 1px rgba(0,0,0,.5); }
.s3-f.fr { transform: translateZ(calc(var(--s) / 2)); } .s3-f.bk { transform: rotateY(180deg) translateZ(calc(var(--s) / 2)); }
.s3-f.rt { transform: rotateY(90deg) translateZ(calc(var(--s) / 2)); } .s3-f.lf { transform: rotateY(-90deg) translateZ(calc(var(--s) / 2)); }
.s3-f.tp { transform: rotateX(90deg) translateZ(calc(var(--s) / 2)); background: radial-gradient(circle at 35% 30%, #ffffff, #f5ead2 80%); }
.s3-f.bt { transform: rotateX(-90deg) translateZ(calc(var(--s) / 2)); }
.s3-coins { position: absolute; left: calc(var(--w) * .56); bottom: 0; width: calc(var(--w) * .5); height: 0; }
.s3-coins b { position: absolute; left: 0; bottom: calc(var(--w) * .085 * var(--i)); width: 100%; height: calc(var(--w) * .11); border-radius: 50% / 45%;
  background: linear-gradient(180deg, #fff1b0 0%, #f2c552 30%, #b9821c 70%, #7d520c 100%); box-shadow: inset 0 -1px 0 rgba(60,30,0,.6), 0 2px 3px rgba(0,0,0,.45);
  animation: s3Coin .55s cubic-bezier(.5,0,.6,1.4) var(--d) both; }
.s3-coins b:first-child { box-shadow: inset 0 -1px 0 rgba(60,30,0,.6), 0 6px 10px rgba(0,0,0,.55); }
@keyframes s3Coin { from { transform: translateY(calc(var(--w) * -2.4)); opacity: 0; } 30% { opacity: 1; } }
.s3-gold { position: absolute; left: calc(var(--w) * .5); bottom: calc(var(--w) * .76); width: calc(var(--w) * .62); animation: s3Gold .9s cubic-bezier(.2,.9,.3,1.3) 4.5s both; }
.s3-gold img { display: block; width: 100%; filter: drop-shadow(0 4px 6px rgba(0,0,0,.5)); animation: s3Flip 4s ease-in-out 5.5s infinite; }
.s3-gold::before { content: ""; position: absolute; inset: -40%; border-radius: 50%; background: radial-gradient(closest-side, rgba(255,214,110,.6), rgba(255,214,110,0)); animation: splPulse 3s ease-in-out 5.5s infinite; }
@keyframes s3Gold { from { transform: translateY(calc(var(--w) * -1.4)) scale(.5); opacity: 0; } }
@keyframes s3Flip { 0%, 60% { transform: none; } 80% { transform: rotateY(180deg); } 100% { transform: rotateY(360deg); } }`,
    html: `<div class="s3-box">${die([6, 3, 5], 'd1')}${die([5, 1, 3], 'd2')}<div class="s3-coins">${coins}</div><div class="s3-gold">${img('i_gold')}</div></div>`,
  };
})();

// ───────────── 4. Указ: свиток разворачивается, строки пишутся, падает сургучная печать ─────────────
const s4 = (() => {
  const W = [0.86, 0.94, 0.72, 0.9, 0.62];
  const lines = W.map((w, i) => `<i style="--l:${w};--d:${(2.1 + i * 0.32).toFixed(2)}s"></i>`).join('');
  return {
    name: 'Указ',
    steps: ['Пишем указ', 'Скрепляем печатью', 'Глашатаи на площади', 'Указ оглашён', 'Да будет так'],
    css: `
.s4-sc { position: absolute; left: 50%; top: calc(var(--w) * .1); width: calc(var(--w) * 1.75); margin-left: calc(var(--w) * -.875); height: calc(var(--w) * 1.78); animation: s4In .7s ease .1s both; }
@keyframes s4In { from { transform: translateY(calc(var(--w) * -.4)); opacity: 0; } }
.s4-paper { position: absolute; left: 5%; right: 5%; top: calc(var(--w) * .07); bottom: calc(var(--w) * .07); transform-origin: 50% 0;
  background: radial-gradient(120% 90% at 50% 40%, #f6e7c1 0%, #e9d29d 60%, #cfae6c 100%); box-shadow: 0 10px 26px rgba(0,0,0,.5), inset 0 0 18px rgba(120,70,20,.35);
  animation: s4Unroll 1.2s cubic-bezier(.3,.7,.3,1) .7s both; }
@keyframes s4Unroll { from { transform: scaleY(.02); } }
.s4-rod { position: absolute; left: 0; right: 0; height: calc(var(--w) * .14); border-radius: 99px; z-index: 2;
  background: linear-gradient(180deg, #a5672b 0%, #6b3b13 55%, #3f2108 100%); box-shadow: 0 4px 8px rgba(0,0,0,.5); }
.s4-rod::before, .s4-rod::after { content: ""; position: absolute; top: -12%; bottom: -12%; width: calc(var(--w) * .1); border-radius: 40%;
  background: radial-gradient(circle at 40% 35%, #fff1b0, #e2a83a 55%, #8a5a10); }
.s4-rod::before { left: calc(var(--w) * -.04); } .s4-rod::after { right: calc(var(--w) * -.04); }
.s4-top { top: 0; } .s4-bot { bottom: 0; animation: s4Rod 1.2s cubic-bezier(.3,.7,.3,1) .7s both; }
@keyframes s4Rod { from { transform: translateY(calc(var(--w) * -1.64)); } }
.s4-txt { position: absolute; left: 14%; right: 14%; top: calc(var(--w) * .26); display: grid; gap: calc(var(--w) * .085); justify-items: center; }
.s4-h { font: 400 calc(var(--w) * .2)/1 'Forum', 'Iowan Old Style', Palatino, Georgia, serif; letter-spacing: .28em; margin-right: -.28em; color: #6b2b12; animation: splFadeIn .6s ease 1.8s both; }
.s4-txt i { display: block; justify-self: start; width: calc(100% * var(--l)); height: calc(var(--w) * .035); border-radius: 99px; background: rgba(82,44,14,.5);
  transform-origin: 0 50%; animation: s4Write .5s ease-out var(--d) both; }
@keyframes s4Write { from { transform: scaleX(0); } }
.s4-seal { position: absolute; right: 8%; bottom: calc(var(--w) * .2); width: calc(var(--w) * .5); height: calc(var(--w) * .5); z-index: 3; animation: s4Stamp .5s cubic-bezier(.5,0,.75,1.3) 4s both; }
.s4-wax { position: absolute; inset: 0; border-radius: 47% 53% 50% 50% / 52% 48% 53% 47%;
  background: radial-gradient(circle at 38% 32%, #e0574a 0%, #a51f17 45%, #6d0d08 100%); box-shadow: 0 4px 8px rgba(0,0,0,.5), inset 0 0 0 3px rgba(80,5,0,.35); }
.s4-wax img { position: absolute; inset: 20%; width: 60%; opacity: .78; }
.s4-rib { position: absolute; left: 30%; top: 70%; width: 18%; height: 70%; background: linear-gradient(180deg, #b8261c, #7d120c); transform-origin: 50% 0; transform: rotate(14deg); z-index: -1; }
.s4-rib + .s4-rib { left: 52%; transform: rotate(-12deg); }
.s4-ring { position: absolute; inset: -10%; border-radius: 50%; box-shadow: 0 0 0 2px rgba(255,214,110,.8); opacity: 0; animation: s4Ring .9s ease-out 4.4s both; }
@keyframes s4Stamp { from { transform: scale(2.6) rotate(-25deg); opacity: 0; } 60% { opacity: 1; } }
@keyframes s4Ring { from { transform: scale(.8); opacity: .9; } to { transform: scale(2); opacity: 0; } }`,
    html: `<div class="s4-sc"><div class="s4-paper"><div class="s4-txt"><div class="s4-h">УКАЗ</div>${lines}</div></div><div class="s4-rod s4-top"></div><div class="s4-rod s4-bot"></div>
<div class="s4-seal"><div class="s4-rib"></div><div class="s4-rib"></div><div class="s4-wax">${img('i_crown')}</div><div class="s4-ring"></div></div></div>`,
  };
})();

// ───────────── 5. Ночь: восходит луна, горят свечи, карта аномалий переворачивается — беда ─────────────
// (рубашка не из веера сцены 1: у одинаковых рубашек одинаковые id градиентов, а градиент из скрытой сцены не рисуется)
const s5 = (() => {
  const stars = Array.from({ length: 9 }, (_, i) => `<b style="left:${(i * 41 + 7) % 96}%;top:${(i * 23 + 5) % 44}%;--d:${(i * 0.37).toFixed(2)}s"></b>`).join('');
  const candle = (cls, h, d) => `<div class="s5-cd ${cls}" style="--h:${h};--d:${d}s"><div class="s5-halo"></div><div class="s5-fl"></div><div class="s5-wax"></div></div>`;
  return {
    name: 'Ночь',
    steps: ['Сгущаются сумерки', 'Зажигаем свечи', 'Шепчутся заговорщики', 'Беда ждёт своего часа', 'Рассвет близко'],
    bg: 'radial-gradient(120% 80% at 50% 42%, #22405a 0%, #142a3c 45%, #0a1622 78%, #050b12 100%)',
    css: `
.s5-sky { position: absolute; inset: 0; }
.s5-sky b { position: absolute; width: 3px; height: 3px; border-radius: 50%; background: #fff3c8; box-shadow: 0 0 6px 1px rgba(255,240,190,.8); animation: s5Tw 2.6s ease-in-out var(--d) infinite; }
@keyframes s5Tw { 50% { opacity: .25; transform: scale(.6); } }
.s5-moon { position: absolute; right: 4%; top: 0; width: calc(var(--w) * .5); height: calc(var(--w) * .5); border-radius: 50%; animation: s5Moon 2.4s cubic-bezier(.2,.8,.3,1) .2s both; }
.s5-moon::before { content: ""; position: absolute; inset: -50%; border-radius: 50%; background: radial-gradient(closest-side, rgba(255,240,190,.45), rgba(255,240,190,0)); }
.s5-moon::after { content: ""; position: absolute; inset: 0; border-radius: 50%; box-shadow: inset calc(var(--w) * -.12) calc(var(--w) * .05) 0 0 #f7e7b0; }
@keyframes s5Moon { from { transform: translateY(calc(var(--w) * .9)); opacity: 0; } }
.s5-card { position: absolute; left: 50%; bottom: calc(var(--w) * .2); width: calc(var(--w) * .92); aspect-ratio: 63.5 / 88.9; margin-left: calc(var(--w) * -.46);
  transform-style: preserve-3d; transform: rotateY(180deg); animation: s5Flip 1.1s cubic-bezier(.4,0,.2,1) 3.2s both, s5In .8s ease .6s backwards; }
@keyframes s5Flip { from { transform: none; } }
@keyframes s5In { from { opacity: 0; transform: translateY(calc(var(--w) * .5)); } }
.s5-side { position: absolute; inset: 0; border-radius: 7%; overflow: hidden; backface-visibility: hidden; box-shadow: 0 12px 24px rgba(0,0,0,.6), 0 0 0 1px rgba(243,210,122,.35); }
.s5-side svg { display: block; width: 100%; height: 100%; }
.s5-face { transform: rotateY(180deg); display: grid; place-items: center; align-content: center; gap: 6%;
  background: radial-gradient(90% 70% at 50% 40%, #5a1a24, #2a0a10 70%, #140407); box-shadow: inset 0 0 0 3px #3a0c12, inset 0 0 0 4px #c9952c, 0 12px 24px rgba(0,0,0,.6); }
.s5-face img { width: 58%; filter: drop-shadow(0 4px 8px rgba(0,0,0,.6)); }
.s5-face span { font: 700 calc(var(--w) * .1)/1 Lora, Georgia, serif; letter-spacing: .22em; margin-right: -.22em; color: #f2cb64; }
.s5-glow { position: absolute; left: 50%; bottom: 0; width: calc(var(--w) * 1.8); height: calc(var(--w) * 1.8); margin-left: calc(var(--w) * -.9); border-radius: 50%;
  background: radial-gradient(closest-side, rgba(220,60,50,.45), rgba(220,60,50,0)); animation: splFadeIn 1s ease 3.8s both, splPulse 3s ease-in-out 5s infinite; }
.s5-cd { position: absolute; bottom: calc(var(--w) * .2); width: calc(var(--w) * .16); height: calc(var(--w) * var(--h)); animation: splFadeIn .6s ease var(--d) both; }
.s5-l1 { left: calc(50% - var(--w) * 1.08); } .s5-l2 { left: calc(50% - var(--w) * .8); } .s5-r1 { left: calc(50% + var(--w) * .62); }
.s5-wax { position: absolute; inset: 0; border-radius: 12% 12% 6% 6% / 6% 6% 3% 3%; background: linear-gradient(90deg, #cdb78f, #fff6dc 40%, #e7d4a8 70%, #a68e63); box-shadow: 0 6px 10px rgba(0,0,0,.5); }
.s5-fl { position: absolute; left: 50%; bottom: 100%; width: calc(var(--w) * .12); height: calc(var(--w) * .21); margin: 0 0 calc(var(--w) * -.02) calc(var(--w) * -.06); transform-origin: 50% 90%;
  border-radius: 50% 50% 50% 50% / 62% 62% 38% 38%; background: radial-gradient(circle at 50% 72%, #fff 0%, #ffe28a 30%, #ff9a2a 62%, rgba(255,90,20,0) 72%);
  animation: s5Fl 1.3s ease-in-out var(--d) infinite alternate; }
@keyframes s5Fl { 0% { transform: scale(1, 1) rotate(-2deg); } 35% { transform: scale(.92, 1.08) rotate(2deg); } 70% { transform: scale(1.05, .94) rotate(-1deg); } 100% { transform: scale(.96, 1.05) rotate(1.5deg); } }
.s5-halo { position: absolute; left: 50%; bottom: calc(100% - var(--w) * .45); width: calc(var(--w) * 1.1); height: calc(var(--w) * 1.1); margin-left: calc(var(--w) * -.55); border-radius: 50%;
  background: radial-gradient(closest-side, rgba(255,190,90,.5), rgba(255,190,90,0)); animation: s5Halo 1.9s ease-in-out var(--d) infinite alternate; }
@keyframes s5Halo { from { opacity: .7; transform: scale(.94); } to { opacity: 1; transform: scale(1.04); } }`,
    html: `<div class="s5-sky">${stars}</div><div class="s5-moon"></div><div class="s5-glow"></div>
${candle('s5-l1', 0.7, 1.0)}${candle('s5-l2', 1.0, 1.4)}${candle('s5-r1', 0.85, 1.8)}
<div class="s5-card"><div class="s5-side">${back('anom')}</div><div class="s5-side s5-face">${img('i_bad')}<span>БЕДА</span></div></div>`,
  };
})();

// ───────────── 6. Год правления: колесо времён года вокруг солнца ─────────────
const s6 = (() => {
  const S = ['spring', 'summer', 'autumn', 'winter'];
  const items = S.map((s, i) => `<div class="s6-at" style="--a:${i * 90}deg;--d:${(0.6 + i * 0.7).toFixed(2)}s"><div class="s6-spin"><div class="s6-med">${badge('s_' + s)}</div></div></div>`).join('');
  const ticks = Array.from({ length: 12 }, (_, i) => `<i style="--a:${i * 30 + 15}deg;--d:${(0.3 + i * 0.12).toFixed(2)}s"></i>`).join('');
  return {
    name: 'Год',
    steps: ['Весна будит земли', 'Лето зреет на полях', 'Осень собирает подати', 'Зима испытывает Дома', 'Новый год правления'],
    css: `
.s6-box { position: absolute; left: 50%; top: 50%; width: 0; height: 0; }
.s6-track { position: absolute; width: calc(var(--w) * 1.68); height: calc(var(--w) * 1.68); margin: calc(var(--w) * -.84) 0 0 calc(var(--w) * -.84); border-radius: 50%;
  box-shadow: 0 0 0 1.5px rgba(230,187,85,.75), inset 0 0 0 1px rgba(230,187,85,.25); animation: s6Track .9s ease .1s both; }
@keyframes s6Track { from { transform: scale(.4) rotate(-90deg); opacity: 0; } }
.s6-wheel { position: absolute; left: 0; top: 0; animation: splSpin 48s linear 3.6s infinite; }
.s6-tk i { position: absolute; left: 0; top: 0; width: calc(var(--w) * .05); height: calc(var(--w) * .05); margin: calc(var(--w) * -.025) 0 0 calc(var(--w) * -.025); border-radius: 50%; background: #f2cb64;
  transform: rotate(var(--a)) translateY(calc(var(--w) * -.84)); animation: splFadeIn .4s ease var(--d) both; }
.s6-at { position: absolute; left: 0; top: 0; transform: rotate(var(--a)) translateY(calc(var(--w) * -.84)) rotate(calc(var(--a) * -1)); animation: s6Pop .8s cubic-bezier(.2,.9,.3,1.35) var(--d) both; }
@keyframes s6Pop { from { transform: rotate(var(--a)) translateY(calc(var(--w) * -.84)) rotate(calc(var(--a) * -1)) scale(0); opacity: 0; } }
.s6-spin { animation: splSpin 48s linear 3.6s infinite reverse; }
.s6-med { position: absolute; width: calc(var(--w) * .48); height: calc(var(--w) * .48); margin: calc(var(--w) * -.24) 0 0 calc(var(--w) * -.24); border-radius: 50%; overflow: hidden;
  box-shadow: 0 0 0 2px #e6bb55, 0 0 0 3.5px #3a271b, 0 6px 12px rgba(0,0,0,.55); background: #3a271b; }
.s6-med img { display: block; max-width: none; width: 104%; height: 104%; margin: -2%; }
.s6-sun { position: absolute; width: calc(var(--w) * .72); height: calc(var(--w) * .72); margin: calc(var(--w) * -.36) 0 0 calc(var(--w) * -.36); animation: s6Sun 1s cubic-bezier(.2,.9,.3,1.25) 3.4s both; }
.s6-sun::before { content: ""; position: absolute; inset: -55%; border-radius: 50%; background: radial-gradient(closest-side, rgba(255,214,110,.6), rgba(255,214,110,0)); animation: splPulse 3.2s ease-in-out 4.6s infinite; }
.s6-sun .s6-med { position: absolute; inset: 0; width: auto; height: auto; margin: 0; box-shadow: 0 0 0 3px #f2cb64, 0 0 0 5px #3a271b, 0 10px 24px rgba(0,0,0,.6); }
@keyframes s6Sun { from { transform: scale(.2) rotate(-120deg); opacity: 0; } }`,
    html: `<div class="s6-box"><div class="s6-track"></div><div class="s6-wheel"><div class="s6-tk">${ticks}</div>${items}</div><div class="s6-sun"><div class="s6-med">${crest('sun')}</div></div></div>`,
  };
})();

const SCENES = [s1, s2, s3, s4, s5, s6];
// общие для сцен анимации
const common = `
@keyframes splSpin { to { transform: rotate(360deg); } }
@keyframes splPulse { 50% { opacity: .45; transform: scale(.88); } }
@keyframes splBob { 50% { transform: translateY(-4px); } }
@keyframes splFadeIn { from { opacity: 0; } }`;
module.exports = { SCENES, common };
