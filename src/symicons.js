// Рисованные значки вместо эмодзи: ресурсы, бой и случай, типы владений, провинции, гербы Домов.
// Браузер: SymIcons.observe(document.body, key => `icons/i_${key}.svg`) — заменяет эмодзи в текстовых узлах, в том числе в новых.
// Node:    require('./symicons.js').iconizeHTML(html) — то же для строки HTML (картинки — data URI).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SymIcons = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const MAP = {
    '🪙': 'gold', '⚔️': 'war', '⚔': 'war', '📜': 'sci', '🔗': 'int',
    '🧱': 'wall', '🎲': 'dice', '🗝️': 'spy', '🗝': 'spy', '⏳': 'plot', '🚩': 'banner', '🥾': 'wand',
    '🟦': 'land', '🟩': 'craft', '🟥': 'raid', '🟪': 'hold', '⬛': 'bad', // v10.25: ⬛ — беды (проклятия и козни)
    '🏔️': 'provN', '🏔': 'provN', '🌾': 'provS', '🔮': 'provE', '🌲': 'provW',
    '🐻': 'bear', '🦁': 'lion', '🌞': 'sun', '☀️': 'sun', '☀': 'sun', // 11.25: ☀️ — знак Дома Солнца (сезонов в игре нет с 11.0; был значок «Лето»)
    '🦌': 'deer', '🦉': 'owl', '🐺': 'wolf', '🥀': 'rose', '🌹': 'rose', '🐍': 'serpent', '⚖️': 'trade', '⚖': 'trade',
    '🐂': 'bull', '🐦‍⬛': 'raven', // 11.25: медальоны Быка и Ворона (раньше оставались эмодзи — в печати их не было видно на плашках)
    '😈': 'sins', '🌀': 'anom', '💡': 'disc', '🏷️': 'tag', '🏷': 'tag', '👥': 'friends', '🛠️': 'tools', '🛠': 'tools', '⚙︎': 'gear', '📶': 'wifi', // 11.35: друзья, конструктор, настройки, Wi‑Fi; 11.25: модули «Грехи», «Аномалии», «Открытия»; 🏷 — покупка (условие замысла)
    '👑': 'crown', '🪖': 'lord', '🧭': 'foreign', // 11.27: 👑 — великий лорд (корона, как на рубашке), 🪖 — лорд (шлем с забралом)
    '💰': 'treasurer', '🕯️': 'faith', '🕯': 'faith', '💥': 'raze',
    '🤝': 'unifier', '🏰': 'seigneur', '🪑': 'seat', '🛡️': 'guard', '🛡': 'guard', '🌅': 'dawn',
    // 11.35: свои значки вместо системных эмодзи — в меню, окнах, строках-подсказках и журнале
    '🎓': 'cap', '🌐': 'globe', '🔑': 'enter', '🚪': 'exit', '📱': 'phone', '🗒️': 'log', '🗒': 'log', '🩺': 'pulse', '🧩': 'puzzle', '📡': 'net',
    '☑️': 'on', '☑': 'on', '⬜': 'off', '🔥': 'fire', '🔭': 'lens', '⬆️': 'up', '⬇️': 'down', '⚠️': 'warn', '⚠︎': 'warn', '⚠': 'warn', '🤖': 'bot', '🔁': 'again',
    '📷': 'cam', '✖️': 'no', '✖': 'no', '🏦': 'bank', '👁️': 'eye', '👁': 'eye', '✈️': 'plane', '✈': 'plane', '🏆': 'cup', '🏁': 'finish', '☁️': 'cloud', '☁': 'cloud',
    '🏴‍☠️': 'skull', '☠️': 'skull', '☠': 'skull', '✋': 'action', '🫱': 'action', '🏚️': 'raze', '🏚': 'raze',
  };
  const NAME = { trade: 'весы', faith: 'свечи', raze: 'разрушение', gold: 'золото', war: 'мечи', sci: 'свитки', int: 'связи', wall: 'стены', dice: 'кубик', spy: 'шпионаж', plot: 'замысел', banner: 'знамя', wand: 'странник',
    land: 'Земля', craft: 'Ремесло', raid: 'Набег', hold: 'Твердыня', bad: 'беда', provN: 'Север', provS: 'Юг', provE: 'Восток', provW: 'Запад', none: 'без роли',
    deer: 'Олени', owl: 'Совы', wolf: 'Волки', rose: 'Розы', serpent: 'Змеи', bear: 'Медведи', lion: 'Львы', sun: 'Солнечные', bull: 'Быки', raven: 'Вороны', econ: 'экономика',
    sins: 'грехи', anom: 'аномалия', disc: 'открытие', friends: 'друзья', tools: 'конструктор', gear: 'настройки', wifi: 'Wi‑Fi',
    cap: 'обучение', globe: 'по сети', cloud: 'облако', enter: 'войти', exit: 'выйти', phone: 'устройство', log: 'журнал', memo: 'памятка', book: 'книга', pulse: 'проверка', puzzle: 'набор', net: 'связь', on: 'выбрано', off: 'не выбрано', fire: 'сжечь', lens: 'посмотреть', up: 'вверх', down: 'вниз', warn: 'внимание', bot: 'бот', again: 'ещё раз', cam: 'камера', no: 'нет', bank: 'вклад', eye: 'видно', plane: 'без интернета', cup: 'победа', finish: 'цель', skull: 'пираты',
    seat: 'место при дворе', guard: 'стража', card: 'карта', action: 'действие', siege: 'осада', trash: 'убрать из игры', reroll: 'переброс', shift: 'сдвиг броска', tag: 'скидка', dawn: 'в начале хода',
    crown: 'великий лорд', lord: 'лорд', foreign: 'великий лорд', treasurer: 'золото', unifier: 'союз', seigneur: 'основа' };
  // эмодзи, которые остаются текстом, хотя внутри них есть знак из MAP. 11.25: список пуст — у знака Дома Ворона 🐦‍⬛ (внутри него ⬛ «беды») свой значок;
  // длинные последовательности в выражении идут первыми, поэтому 🐦‍⬛ не распадается на 🐦 и ⬛
  const KEEP = [];
  const src = [...Object.keys(MAP), ...KEEP].sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const RE = new RegExp(src, 'gu'), HAS = new RegExp(src, 'u');
  // слово вместе со значком («+2🪙», «⏳-замыслы») не разрывается переносом строки.
  // 11.25: и слово перед ним, если оно привязано неразрывным пробелом («его ⚔», «за 3🪙»): браузер рвёт строку
  // перед картинкой даже через неразрывный пробел — предлог оставался висеть в конце строки
  const WORD = new RegExp(`(?:[^\\s<>]+\\u00a0)?[^\\s<>]*(?:${src})[^\\s<>]*`, 'gu');
  // значок не отрывается и от следующего слова: «🟩 Ремесло», «🎲 7» — пробел становится неразрывным
  const GLUE = new RegExp(`(${src}) `, 'gu');
  const glue = (t) => t.replace(GLUE, '$1\u00a0');
  // типографика: предлоги, союзы и числа не остаются в конце строки, тире не начинает строку (11.25: и в начале предложения — «Для победы», «При найме»)
  const SHORT = /(^|[\s(«„"\u00a0])((?:(?!(?:же|ли|бы|ль|ж|б) )[А-ЯЁа-яёA-Za-z]{1,2}|[Дд]ля|[Пп]ри|[Бб]ез|[Пп]од|[Нн]ад|[Пп]ро|[Ии]ли|[Рр]аз|[Кк]ак|[Ее]го|[Чч]ей|[Вв]сё|[Ее]щё)|[+−-]?\d+(?:[.,]\d+)?) (?=[^\s—–])/g;
  // 11.25: частицы «же, ли, бы» не начинают строку; слово с дефисом («что-то», «6-го») не рвётся после дефиса (U+2060 — соединитель слов)
  const PART = / (же|ли|бы|ль|ж|б)(?=[\s.,;:!?»)\u00a0]|$)/g;
  const HYPH = /([а-яёa-z0-9])-(?=[А-Яа-яЁёA-Za-z0-9])/g; // слева — строчная или цифра: код карты «ДВ-035» не трогаем
  // 11.25: число в конце фразы не уходит на новую строку одно («…сколько оставить — раздел 5», «бросьте ещё 2.»)
  const NUMEND = / ([+−-]?\d+(?:[.,]\d+)?)(?=[.,;:!?»)]|$)/g;
  const typo = (t) => t.replace(SHORT, '$1$2\u00a0').replace(SHORT, '$1$2\u00a0').replace(/ ([—–]) /g, '\u00a0$1 ').replace(PART, '\u00a0$1').replace(HYPH, '$1-\u2060').replace(NUMEND, '\u00a0$1');
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ---------- строка HTML (Node, печать карт) ----------
  let nodeSrc = null;
  function dataURI(key) {
    if (!nodeSrc) {
      const fs = require('fs'), path = require('path'), cache = {};
      const dir = path.join(__dirname, 'dist', 'icons');
      nodeSrc = (k) => cache[k] || (cache[k] = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(dir, `i_${k}.svg`)).toString('base64'));
    }
    return nodeSrc(key);
  }
  function img(key, opts = {}) {
    const s = (opts.src || dataURI)(key);
    const st = opts.em ? ` style="width:${opts.em}em;height:${opts.em}em"` : '';
    return `<img class="ic ic-${key}${opts.cls ? ' ' + opts.cls : ''}" src="${s}" alt="${esc(opts.alt || NAME[key] || key)}" draggable="false"${st}>`;
  }
  function iconizeHTML(html, opts = {}) {
    let out = '', skip = false;
    for (const part of String(html).split(/(<[^>]*>)/)) {
      if (part[0] === '<') {
        const m = /^<(\/?)\s*(script|style|textarea|option|title)\b/i.exec(part);
        if (m) skip = !m[1];
        out += part;
      } else out += skip ? part : glue(typo(part)).replace(WORD, (w) => `<span class="icw">${w.replace(RE, (e) => (KEEP.includes(e) ? e : img(MAP[e], Object.assign({ alt: e }, opts))))}</span>`);
    }
    return out;
  }

  // ---------- DOM (браузер) ----------
  const SKIP = /^(SCRIPT|STYLE|TEXTAREA|OPTION|SELECT|TITLE)$/;
  const XHTML = 'http://www.w3.org/1999/xhtml';
  function makeImg(key, e, srcFn) {
    const im = document.createElement('img');
    im.className = `ic ic-${key}`; im.src = srcFn(key); im.alt = e; im.draggable = false;
    return im;
  }
  function fixText(n, srcFn) {
    const s = n.nodeValue, p = n.parentNode;
    if (!s || !p || !HAS.test(s) || p.namespaceURI !== XHTML || SKIP.test(p.nodeName) || p.isContentEditable) return;
    if (p.classList && p.classList.contains('icw')) return; // уже разобрано (11.5: внутри может остаться 🐦‍⬛ текстом — не разбирать по кругу)
    const s2 = glue(typo(s));
    const frag = document.createDocumentFragment();
    let last = 0, w;
    WORD.lastIndex = 0;
    while ((w = WORD.exec(s2))) {
      if (w.index > last) frag.appendChild(document.createTextNode(s2.slice(last, w.index)));
      const span = document.createElement('span');
      span.className = 'icw';
      const t = w[0];
      let l2 = 0, m;
      RE.lastIndex = 0;
      while ((m = RE.exec(t))) {
        if (m.index > l2) span.appendChild(document.createTextNode(t.slice(l2, m.index)));
        span.appendChild(KEEP.includes(m[0]) ? document.createTextNode(m[0]) : makeImg(MAP[m[0]], m[0], srcFn));
        l2 = m.index + m[0].length;
      }
      if (l2 < t.length) span.appendChild(document.createTextNode(t.slice(l2)));
      frag.appendChild(span);
      last = w.index + t.length;
    }
    if (last < s2.length) frag.appendChild(document.createTextNode(s2.slice(last)));
    p.replaceChild(frag, n);
  }
  function iconizeDOM(root, srcFn) {
    if (!root) return;
    if (root.nodeType === 3) return fixText(root, srcFn);
    if (root.nodeType !== 1 && root.nodeType !== 11) return;
    if (root.nodeType === 1 && (SKIP.test(root.nodeName) || root.namespaceURI !== XHTML)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (HAS.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) });
    const list = [];
    while (w.nextNode()) list.push(w.currentNode);
    list.forEach(n => fixText(n, srcFn));
  }
  function observe(root, srcFn) {
    iconizeDOM(root, srcFn);
    const mo = new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === 'characterData') fixText(m.target, srcFn);
        else m.addedNodes.forEach(n => iconizeDOM(n, srcFn));
      }
    });
    mo.observe(root, { childList: true, subtree: true, characterData: true });
    return mo;
  }

  return { MAP, NAME, img, iconizeHTML, iconizeDOM, observe, dataURI, typo };
});
