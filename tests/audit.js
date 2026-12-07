// Аудит механик (11.17): запускает все tests/audit/*.js по очереди и складывает итоги.
// Каждый файл проверяет «написано на карте = делает движок» для своей части карт и печатает
// «ИТОГ: N проверок прошли, M не прошли». Здесь — общий итог в том же виде (его читает tests/check.js).
// Запуск: node tests/audit.js [a1 a3 …] — без аргументов все файлы.
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const DIR = path.join(__dirname, 'audit');
const only = process.argv.slice(2);
const files = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter(f => f.endsWith('.js')).sort().filter(f => !only.length || only.includes(f.replace(/\.js$/, ''))) : [];
let pass = 0, fail = 0;
const bad = [];
for (const f of files) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(DIR, f)], { encoding: 'utf8', timeout: 300000, maxBuffer: 64 * 1024 * 1024 });
  const out = (r.stdout || '') + (r.stderr || '');
  const m = out.match(/(\d+) проверок прошли, (\d+) не прошли/);
  const p = m ? +m[1] : 0, q = m ? +m[2] : 0;
  pass += p; fail += q;
  const okFile = r.status === 0 && m && q === 0;
  if (!okFile) {
    bad.push(f);
    out.split('\n').filter(l => /^FAIL|Error|TypeError|ReferenceError/.test(l)).slice(0, 30).forEach(l => console.log(`  ${f}: ${l}`));
    if (!m) { fail++; console.log(`  ${f}: итог не найден (код ${r.status}${r.error ? ', ' + r.error.code : ''})`); }
  }
  console.log(`${okFile ? '✓' : '✗'} ${f} — ${m ? `${p} прошли, ${q} не прошли` : 'итог не найден'} · ${((Date.now() - t0) / 1000).toFixed(1)} с`);
}
console.log(`\nаудит: ${pass} проверок прошли, ${fail} не прошли${bad.length ? ` (${bad.join(', ')})` : ''}`);
process.exit(fail ? 1 : 0);
