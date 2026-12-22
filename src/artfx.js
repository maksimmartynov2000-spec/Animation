// 11.35: «живые» рисунки карт. Файлы src/dist/art — простые: фон из двух цветов, круг и силуэт (их собирает src/mkart.js).
// Здесь рисунок одевается при показе: свет за фигурой, местность по виду карты, объёмная фигура (тёмная «толщина» + светлая грань).
// Одна функция на всё: игра (ASSET_URL в index.html), печать (src/print.js) и «Учебник» — поэтому файл игры почти не растёт.
//   ArtFX.setup(D, ART) — один раз: какой местностью одевать какой рисунок (по данным карт);
//   ArtFX.dress(svg, имя) — новый svg того же размера 220 × 164 (фон — за края, для «гибкого» окна PCards.flexArt).
// Фильтров нет: тени — копией фигуры (быстрее на телефоне и ровнее в печати).
(function (root, make) { const A = make(); if (typeof module === 'object' && module.exports) module.exports = A; else root.ArtFX = A; })(typeof self !== 'undefined' ? self : this, function () {
  const hex = (h) => { const s = h.replace('#', ''), f = s.length === 3 ? s.replace(/./g, '$&$&') : s; return [0, 2, 4].map(i => parseInt(f.slice(i, i + 2), 16)); };
  const str = (c) => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, k) => { const x = hex(a), y = hex(b); return str(x.map((v, i) => v + (y[i] - v) * k)); };
  const X0 = -110, X1 = 330, Y1 = 224; // фон рисуем шире кадра: окно рисунка на карте бывает любой ширины
  const n1 = (v) => String(+v.toFixed(1));

  // ---------- местности: c(доля) — тон между тёмным (0) и светлым (1) цветом рисунка ----------
  const poly = (pts, fill, op) => `<path d="M${pts.map(p => p.map(n1).join(' ')).join('L')}Z" fill="${fill}"${op ? ` opacity="${op}"` : ''}/>`;
  const land = (pts, fill, op) => poly([[X0, Y1], [X0, pts[0][1]], ...pts, [X1, pts[pts.length - 1][1]], [X1, Y1]], fill, op);
  const pine = (x, y, h, fill) => { const w = h * .42; return `<path d="M${n1(x)} ${n1(y - h)}l${n1(w * .5)} ${n1(h * .38)}h${n1(-w * .2)}l${n1(w * .42)} ${n1(h * .3)}h${n1(-w * .24)}l${n1(w * .46)} ${n1(h * .32)}h${n1(-w * 1.88)}l${n1(w * .46)} ${n1(-h * .32)}h${n1(-w * .24)}l${n1(w * .42)} ${n1(-h * .3)}h${n1(-w * .2)}Z" fill="${fill}"/>`; };
  const tower = (x, y, w, h, fill, roof) => `<path d="M${n1(x)} ${n1(y)}v${n1(-h)}h${n1(w)}v${n1(h)}Z${roof === 'cone' ? `M${n1(x - w * .18)} ${n1(y - h)}L${n1(x + w / 2)} ${n1(y - h - w * 1.25)}L${n1(x + w * 1.18)} ${n1(y - h)}Z` : roof === 'dome' ? `M${n1(x - w * .08)} ${n1(y - h)}a${n1(w * .58)} ${n1(w * .62)} 0 0 1 ${n1(w * 1.16)} 0ZM${n1(x + w * .46)} ${n1(y - h - w * .55)}v${n1(-w * .42)}h${n1(w * .08)}v${n1(w * .42)}Z` : `M${n1(x - w * .1)} ${n1(y - h)}v${n1(-w * .3)}h${n1(w * .26)}v${n1(w * .16)}h${n1(w * .21)}v${n1(-w * .16)}h${n1(w * .26)}v${n1(w * .16)}h${n1(w * .21)}v${n1(-w * .16)}h${n1(w * .26)}v${n1(w * .3)}Z`}" fill="${fill}"/>`;
  const star = (x, y, r, op) => `<path d="M${n1(x)} ${n1(y - r)}Q${n1(x)} ${n1(y)} ${n1(x + r)} ${n1(y)}Q${n1(x)} ${n1(y)} ${n1(x)} ${n1(y + r)}Q${n1(x)} ${n1(y)} ${n1(x - r)} ${n1(y)}Q${n1(x)} ${n1(y)} ${n1(x)} ${n1(y - r)}Z" fill="#fff" opacity="${op}"/>`;
  const STARS = [[8, 20, 5], [34, 44, 3], [58, 14, 3.4], [96, 8, 2.6], [150, 12, 3.6], [178, 30, 5], [204, 16, 3], [214, 58, 3.4], [14, 72, 3], [-24, 34, 4], [-56, 60, 3], [-80, 18, 5], [246, 30, 4], [280, 56, 3], [304, 20, 5], [40, 84, 2.4], [190, 78, 2.4]];
  const stars = (k) => STARS.map(([x, y, r]) => star(x, y, r, (.2 + r * .06) * k)).join('');
  const rays = (op, n = 18, cx = 110, cy = 86, R = 330) => { let d = ''; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, w = Math.PI / n / 1.9; d += `M${cx} ${cy}L${n1(cx + Math.cos(a - w) * R)} ${n1(cy + Math.sin(a - w) * R)}L${n1(cx + Math.cos(a + w) * R)} ${n1(cy + Math.sin(a + w) * R)}Z`; } return `<path d="${d}" fill="url(#ry)" opacity="${op}"/>`; };
  // Главное держим в полосе x 6…214, y 22…150: столько видно в окне рисунка на карте. Земля — от y ≈ 130, фигура стоит на ней.
  const SCENE = {
    // провинции: горы, поля, город башен, лес
    N: (c) => rays(.5) + poly([[-110, 150], [-70, 90], [-48, 108], [-14, 70], [6, 92], [22, 58], [52, 104], [80, 88], [110, 112], [142, 90], [168, 106], [198, 52], [220, 90], [240, 70], [268, 110], [292, 88], [330, 140], [330, 224], [-110, 224]], c(.36), .8)
      + `<path d="M22 58l-9 14 6-2 5 6 4-6 7 3ZM198 52l-10 19 7-3 6 7 4-7 6 2ZM-14 70l-10 14 6-2 5 6 4-6 6 2ZM240 70l-9 14 6-2 5 6 4-6 6 2Z" fill="#fff" opacity=".6"/>`
      + land([[-60, 134], [0, 124], [60, 136], [120, 128], [180, 137], [250, 124], [300, 134]], c(.14), .9),
    S: (c) => rays(.8, 18, 110, 112) + land([[-60, 108], [0, 98], [50, 108], [110, 100], [170, 108], [230, 98], [290, 108]], c(.44), .75)
      + land([[-70, 126], [-10, 118], [60, 128], [130, 120], [200, 128], [270, 118]], c(.2), .92)
      + `<path d="M110 122L-90 224M110 122L-26 224M110 122L30 224M110 122L84 224M110 122L136 224M110 122L190 224M110 122L246 224M110 122L310 224" stroke="${c(.6)}" stroke-width="2.6" opacity=".5"/>`,
    E: (c) => stars(1) + [[-92, 26, 48, 'dome'], [-56, 18, 70, 'cone'], [-30, 30, 40, 'dome'], [6, 15, 62, 'cone'], [27, 23, 36, 'dome'], [171, 23, 38, 'dome'], [199, 15, 66, 'cone'], [220, 32, 42, 'dome'], [260, 18, 72, 'cone'], [288, 26, 46, 'dome']].map(([x, w, h, r]) => tower(x, 142, w, h, c(.3), r)).join('') + land([[-40, 132], [40, 137], [110, 132], [190, 137], [270, 132]], c(.12), .95),
    W: (c) => rays(.45) + [[-96, 60], [-74, 78], [-46, 64], [-22, 82], [4, 66], [28, 80], [192, 78], [216, 66], [242, 84], [266, 66], [292, 80], [316, 62]].map(([x, h]) => pine(x, 142, h, c(.36))).join('') + [[-84, 46], [-34, 52], [-8, 42], [14, 50], [42, 36], [178, 38], [204, 50], [228, 44], [254, 50], [304, 48]].map(([x, h]) => pine(x, 150, h, c(.18))).join('') + land([[-50, 134], [30, 139], [110, 132], [190, 139], [270, 134]], c(.1), .95),
    wall: (c) => stars(.6) + [[-100, 40, 56], [-40, 30, 74], [4, 26, 86], [190, 26, 86], [230, 30, 74], [270, 40, 56]].map(([x, w, h]) => tower(x, 150, w, h, c(.34))).join('') + land([[-60, 132], [20, 128], [110, 134], [200, 128], [280, 132]], c(.12), .95),
    // беды: сухие ветви и туман
    bad: (c) => `<circle cx="110" cy="82" r="64" fill="#d8b98a" opacity=".17"/>` + `<g fill="none" stroke="${c(.02)}" stroke-linecap="round" opacity=".9"><path d="M-30 224C-10 160-4 120 14 70M-4 134C-22 116-36 104-56 98M4 104C18 92 30 84 44 58M10 88C-2 70-8 52-10 30M250 224C230 160 224 120 206 70M224 134C242 116 256 104 276 98M216 104C202 92 190 84 176 58M210 88C222 70 228 52 230 30" stroke-width="6.4"/><path d="M-28 108C-36 92-44 82-62 74M29 76C38 74 46 74 56 68M-6 52C-16 44-22 34-38 26M248 108C256 92 264 82 282 74M191 76C182 74 174 74 164 68M226 52C236 44 242 34 258 26" stroke-width="3.4"/></g>`
      + land([[-60, 136], [0, 130], [70, 138], [150, 130], [220, 138], [280, 132]], c(0), .95) + `<path d="M-110 124q40-10 80 0t80 0 80 0 80 0 80 0 40 0v9q-40 9-80 0t-80 0-80 0-80 0-80 0-40 0Z" fill="#fff" opacity=".07"/>`,
    // роли двора: полог купцов, книги учёных, шатры рыцарей, ночной город шпионов, окно храма
    merchant: (c) => rays(.45) + `<path d="M-110-60H330V36q-13 18-27.5 0-14 18-27.5 0-14 18-27.5 0-14 18-27.5 0-14 18-27.5 0-14 18-27.5 0-14 18-27.5 0-14 18-27.5 0-14 18-27.5 0-14 18-27.5 0-14 18-27.5 0-14 18-27.5 0-14 18-27.5 0-14 18-27.5 0-14 18-27.5 0-14 18-27.5 0Z" fill="${c(.14)}"/>` + [-82.5, -27.5, 27.5, 82.5, 137.5, 192.5, 247.5, 302.5].map(x => `<path d="M${x}-60h27.5V36q-14 18-27.5 0Z" fill="${c(.8)}" opacity=".5"/>`).join('') + land([[-40, 133], [110, 133], [260, 133]], c(.12), .95) + `<path d="M-110 133H330" stroke="${c(.7)}" stroke-width="2.4" opacity=".6"/>`,
    scholar: (c) => { let s = ''; const H = [40, 34, 44, 30, 42, 37, 46, 33, 40, 44, 31, 38], W = [11, 9, 13, 10, 8, 14, 10, 12, 9, 11, 13, 10]; for (const y of [24, 78, 132, 186]) { let x = X0, i = y; while (x < X1) { const w = W[i % 12], h = H[(i * 5) % 12]; s += `<path d="M${n1(x)} ${y}v${-h}h${w}v${h}Z" fill="${c([.3, .46, .2, .38][i % 4])}"/><path d="M${n1(x + 2)} ${n1(y - h + 7)}h${w - 4}" stroke="${c(.85)}" stroke-width="1.6" opacity=".55"/>`; x += w + 1.6; i++; } s += `<rect x="${X0}" y="${y}" width="440" height="6" fill="${c(.04)}"/>`; } return `<g opacity=".72">${s}</g><circle cx="110" cy="86" r="96" fill="url(#sp)"/>`; },
    knight: (c) => rays(.5) + `<path d="M15 224V44l-7 0 8-17 8 17h-7M203 224V44l-7 0 8-17 8 17h-7M-44 224V54l-7 0 8-17 8 17h-7M262 224V54l-7 0 8-17 8 17h-7" fill="${c(.2)}" stroke="${c(.2)}" stroke-width="2.6"/><path d="M17 48h30l-9 9 9 9h-30ZM202 48h-30l9 9-9 9h30Z" fill="${c(.85)}" opacity=".75"/>`
      + poly([[-110, 140], [-74, 88], [-38, 140]], c(.32), .9) + poly([[258, 140], [294, 88], [330, 140]], c(.32), .9) + poly([[-36, 144], [2, 98], [40, 144]], c(.4), .9) + poly([[180, 144], [218, 98], [256, 144]], c(.4), .9) + land([[-40, 134], [40, 139], [110, 132], [190, 139], [260, 134]], c(.1), .95),
    spy: (c) => `<circle cx="186" cy="50" r="22" fill="#fff7dc" opacity=".55"/><circle cx="177" cy="44" r="20.5" fill="${c(.52)}"/>` + stars(.8) + [[-110, 40, 60], [-66, 30, 86], [-36, 38, 50], [8, 26, 74], [182, 26, 58], [210, 38, 82], [250, 30, 56], [284, 46, 78]].map(([x, w, h], i) => tower(x, 146, w, h, c(.2), i % 2 ? 'cone' : '')).join('') + `<path d="M-52 82h7v10h-7ZM17 90h7v10h-7ZM192 104h6v9h-6ZM225 82h7v10h-7ZM300 86h7v10h-7ZM-20 112h6v9h-6Z" fill="#ffd98a" opacity=".8"/>` + land([[-40, 134], [110, 134], [260, 134]], c(.06), .95),
    priest: (c) => `<g fill="none" stroke="${c(.1)}" stroke-width="8"><path d="M30 224V84q8-52 80-76 72 24 80 76V224" fill="#fff" fill-opacity=".1"/><path d="M110 8V224M30 92H190" stroke-width="3.6" opacity=".45"/><path d="M-92 224V88q6-34 48-52 42 18 48 52V224M216 224V88q6-34 48-52 42 18 48 52V224" fill="#fff" fill-opacity=".07" stroke-width="6"/></g>` + `<path d="M110-30L14 224H206Z" fill="url(#ry)" opacity=".6"/>` + land([[-40, 135], [110, 135], [260, 135]], c(.08), .95),
    plain: (c) => rays(.7) + land([[-60, 126], [20, 116], [110, 126], [200, 116], [280, 126]], c(.32), .7) + land([[-60, 138], [30, 131], [110, 139], [190, 131], [280, 138]], c(.1), .95),
    // грехи: пламя с двух сторон
    sin: () => { const half = 'M110 224V146q-14 2-20-14-4 12-16 12-10-4-8-22-10 8-10 22-12-6-10-26 4-22-12-40 2 20-8 28-8-14 0-40-22 18-20 52-12-10-10-34-18 20-14 48-10-8-10-26-16 20-12 48-14 0-20-16v76Z', in2 = 'M110 224V152q-16 2-26-8-6 10-16 8-10-6-10-20-12 10-10 20-12-6-12-24 0-14-10-26 0 16-8 24-6-10-2-26-16 14-14 36-10-6-10-22-14 14-12 34-10-4-12-16-12 10-10 28-10-2-16-10v74Z';
      return rays(.4) + `<g fill="#c4321e" opacity=".62"><path d="${half}"/><path d="${half}" transform="matrix(-1 0 0 1 220 0)"/></g><g fill="#f29a35" opacity=".5"><path d="${in2}"/><path d="${in2}" transform="matrix(-1 0 0 1 220 0)"/></g>`; },
    // знамёна: занавес по бокам; у лордов — кольцо, у великих — лавр; Дома — щит
    banner: (c) => rays(.6) + `<path d="M-110-60H34Q16 40 28 96T14 224H-110ZM330-60H186Q204 40 192 96T206 224H330Z" fill="${c(.1)}" opacity=".78"/><path d="M34-60Q16 40 28 96T14 224M186-60Q204 40 192 96T206 224" fill="none" stroke="#f1cf7c" stroke-width="3" opacity=".75"/><path d="M16-60Q0 40 10 104T-6 224M-6-60Q-20 40-12 104T-28 224M-34-60Q-46 40-40 104T-54 224M-66-60Q-76 40-70 104T-82 224M204-60Q220 40 210 104T226 224M226-60Q240 40 232 104T248 224M254-60Q266 40 260 104T274 224M286-60Q296 40 290 104T302 224" fill="none" stroke="${c(.85)}" stroke-width="3" opacity=".38"/>`,
    lord: (c) => SCENE.banner(c) + ring('#f6d88a', .8),
    great: (c) => SCENE.banner(c) + laurel('#f9df97', .92),
    house: (c) => rays(1, 22) + `<path d="M47 25H173Q178 100 110 149 42 100 47 25Z" fill="${c(.02)}" opacity=".45" transform="translate(0 3)"/><path d="M47 25H173Q178 100 110 149 42 100 47 25Z" fill="${c(.52)}" stroke="#f1cf7c" stroke-width="3.4"/><path d="M53 31H167Q170 95 110 140.5 50 95 53 31Z" fill="none" stroke="#f1cf7c" stroke-width="1.2" opacity=".7"/>`,
    crest: () => rays(.9, 22),
    wand: (c) => stars(.6) + rays(.35) + land([[-60, 114], [0, 102], [60, 114], [130, 102], [200, 112], [270, 102]], c(.38), .8) + land([[-60, 134], [40, 127], [110, 134], [190, 126], [280, 135]], c(.14), .95) + `<path d="M40 224q30-40 72-52t-2-34q-12-5 6-8l8 0q-8 5 12 11 40 16 0 40-26 16-36 43Z" fill="${c(.85)}" opacity=".42"/>`,
    anom: (c) => stars(1.7) + `<circle cx="110" cy="84" r="66" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray=".1 8" stroke-linecap="round" opacity=".7"/><circle cx="110" cy="84" r="78" fill="none" stroke="#fff" stroke-width="1.2" opacity=".22"/><circle cx="110" cy="84" r="108" fill="none" stroke="#fff" stroke-width="1.2" stroke-dasharray="26 12" opacity=".2"/><circle cx="175" cy="42" r="5" fill="#ffe7a8" opacity=".85"/><circle cx="32" cy="87" r="3.6" fill="#ffe7a8" opacity=".7"/><circle cx="12" cy="130" r="6" fill="${c(.9)}" opacity=".6"/>`,
    disc: (c) => `<g fill="none" stroke="#fff" opacity=".17" stroke-width="1.6"><path d="M-110 26H330M-110 86H330M-110 146H330M-10-60V224M50-60V224M110-60V224M170-60V224M230-60V224M-70-60V224M290-60V224"/><circle cx="110" cy="86" r="96"/><circle cx="110" cy="86" r="132"/></g>` + `<path d="M110-40l13 113 113 13-113 13-13 113-13-113L-16 86l113-13Z" fill="${c(.95)}" opacity=".3"/>` + `<circle cx="110" cy="86" r="63" fill="none" stroke="#f1cf7c" stroke-width="1.8" opacity=".6"/>`,
  };
  const ring = (col, op) => `<circle cx="110" cy="86" r="65" fill="none" stroke="${col}" stroke-width="2.6" opacity="${op}"/><circle cx="110" cy="86" r="60.5" fill="none" stroke="${col}" stroke-width="1" opacity="${op * .7}"/>`;
  const laurel = (col, op) => { let d = ''; for (const s of [1, -1]) for (let i = 0; i < 9; i++) { const a = Math.PI / 2 + s * (.32 + i * .27), r = 67, x = 110 + Math.cos(a) * r, y = 84 + Math.sin(a) * r, t = a + s * 1.25; for (const k of [.55, -.55]) { const u = t + k, l = 12.5, w = 3.4; const ex = x + Math.cos(u) * l, ey = y + Math.sin(u) * l, px = -Math.sin(u) * w, py = Math.cos(u) * w, mx = (x + ex) / 2, my = (y + ey) / 2; d += `M${n1(x)} ${n1(y)}Q${n1(mx + px)} ${n1(my + py)} ${n1(ex)} ${n1(ey)}Q${n1(mx - px)} ${n1(my - py)} ${n1(x)} ${n1(y)}Z`; } } return `<path d="${d}" fill="${col}" opacity="${op}"/>`; };

  const KIND = {}; // имя рисунка → местность
  function setup(D, ART) {
    const nameOf = (id) => String((ART && ART[id]) || `art/${id}.svg`).replace(/^art\/|\.svg$/g, '');
    for (const id in D.ESTATES) { const d = D.ESTATES[id]; KIND[nameOf(id)] = d.t === 'bad' ? 'bad' : d.t === 'wall' ? 'wall' : d.p || 'plain'; }
    for (const id in D.COURT) { const d = D.COURT[id]; KIND[nameOf(id)] = d.sin ? 'sin' : d.scheme ? 'bad' : SCENE[d.role] ? d.role : 'plain'; }
    for (const id in D.BAN) { const t = D.BAN[id].tier; KIND['b_' + id] = t === 'w' ? 'wand' : t === 'g' ? 'great' : t === 'l' ? 'lord' : 'banner'; }
    for (const h in D.HOUSES) KIND['h_' + h] = 'house';
    for (const p in D.PROV) KIND['p_' + p] = p;
    for (const a in D.ANOM || {}) KIND[D.ANOM[a].art] = 'anom';
    for (const a in D.DISC || {}) KIND[D.DISC[a].art] = 'disc';
    for (const f in D.FAITHS || {}) KIND['r_' + f] = 'priest';
    for (const w in D.RITUALS || {}) KIND['w_' + w] = 'priest';
    KIND.m_sins = 'sin'; KIND.m_bad = 'bad'; KIND.m_sieges = 'knight'; KIND.m_spy = 'spy'; KIND.m_anom = 'anom'; KIND.m_disc = 'disc'; KIND.m_wand = 'wand'; KIND.m_court = 'anom'; KIND.m_sets = 'plain';
  }
  const RX = /<stop offset="0" stop-color="(#[0-9a-fA-F]+)"\/><stop offset="1" stop-color="(#[0-9a-fA-F]+)"\/>/, RING = /<circle cx="110" cy="86" r="58"[^>]*\/>/;
  function dress(svg, name, as) { // as — своя местность вместо обычной ('crest' — герб в значке, без щита)
    const m = svg.match(RX), r = svg.match(RING); if (!m || !r) return svg; // рисунок не по шаблону — как есть
    const [a, b] = [m[1], m[2]], fig = svg.slice(r.index + r[0].length).replace(/<\/svg>\s*$/, '').trim().replace(/ filter="url\(#sh\)"/g, '');
    const deep = mix(b, '#0b0610', .42), lite = mix(a, '#fff2cf', .22), c = (k) => (k <= .5 ? mix(deep, b, k * 2) : mix(b, lite, (k - .5) * 2));
    const ink = mix(deep, '#000000', .35), scene = (SCENE[as || KIND[name]] || SCENE.plain)(c);
    const sc = fig.match(/^<g transform="[^"]*?scale\(([\d.]+)\)">/), k = sc ? +sc[1] : 1; // контур — одной толщины на любом рисунке
    const shade = fig.replace(/(fill|stroke)="(?!none)[^"]*"/g, `$1="${ink}"`);
    const line = sc ? shade.replace(/^<g /, `<g stroke="${ink}" stroke-width="${+(4.4 / k).toFixed(2)}" stroke-linejoin="round" `) : shade;
    const face = fig.replace(/fill="#fbf3df"/g, 'fill="url(#fg)"');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 164"><defs>`
      + `<radialGradient id="bg" gradientUnits="userSpaceOnUse" cx="110" cy="80" r="190"><stop offset="0" stop-color="${mix(a, '#ffeec2', .42)}"/><stop offset=".34" stop-color="${mix(a, '#ffeec2', .08)}"/><stop offset=".72" stop-color="${b}"/><stop offset="1" stop-color="${deep}"/></radialGradient>`
      + `<radialGradient id="ry" gradientUnits="userSpaceOnUse" cx="110" cy="86" r="170"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`
      + `<radialGradient id="sp"><stop offset="0" stop-color="${mix(a, '#ffeec2', .3)}" stop-opacity=".95"/><stop offset=".55" stop-color="${a}" stop-opacity=".7"/><stop offset="1" stop-color="${a}" stop-opacity="0"/></radialGradient>`
      + `<linearGradient id="fg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf3"/><stop offset=".55" stop-color="#fbeecb"/><stop offset="1" stop-color="#e6c586"/></linearGradient></defs>`
      + `<rect x="${X0}" y="-60" width="440" height="284" fill="url(#bg)"/>${scene}`
      + `<g opacity=".32" transform="translate(0 5.4)">${line}</g><g transform="translate(0 1.9)">${line}</g>${face}</svg>`;
  }
  return { setup, dress, KIND, SCENE };
});
