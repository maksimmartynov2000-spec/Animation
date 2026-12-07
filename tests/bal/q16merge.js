// Очередь 16: слить правки в один пакет для pairs2.js patch=… — node tests/bal/q16merge.js out.json a.json b.json …
// Слияние глубокое (как в pairs2.js); массивы и null — как есть (null там удаляет свойство). Совпадения ключей — ошибка.
const fs = require('fs');
const [out, ...files] = process.argv.slice(2);
const P = {};
const merge = (dst, src, path) => {
  for (const k in src) {
    const v = src[k];
    if (v && typeof v === 'object' && !Array.isArray(v)) { if (dst[k] === undefined) dst[k] = {}; else if (typeof dst[k] !== 'object' || Array.isArray(dst[k]) || dst[k] === null) throw new Error(`конфликт: ${path}${k}`); merge(dst[k], v, `${path}${k}.`); }
    else { if (dst[k] !== undefined && JSON.stringify(dst[k]) !== JSON.stringify(v)) throw new Error(`конфликт: ${path}${k}`); dst[k] = v; }
  }
};
for (const f of files) merge(P, JSON.parse(fs.readFileSync(f, 'utf8')), '');
fs.writeFileSync(out, JSON.stringify(P));
console.log(out, JSON.stringify(P));
