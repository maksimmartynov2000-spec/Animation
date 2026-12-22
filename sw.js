// Претенденты — игра без интернета и обновления в фоне (service worker). Шаблон: build.py подставляет метку сборки и список
// файлов и кладёт готовый sw.js в корень сайта рядом с index.html.
// 11.35: игра открывается сразу из памяти устройства, а новая версия скачивается в фоне:
//   • вышла новая сборка → браузер видит новый sw.js и ставит его (install): все файлы — в новую память «pretendenty-сборка»;
//   • скачалось целиком → новая память становится рабочей, старая удаляется; игра включает новую версию вне партии (src/ui.js, updTick);
//   • не скачалось (пропала связь; сайт ещё отдаёт старую страницу рядом с новым sw.js) → остаётся прежняя версия, попробуем позже.
// Мимо памяти идут: проверка обновлений (?upd=…), игра по сети и страница, которую попросили другой сборкой (?v=…), — им нужен сайт.
const BUILD = '11.34·ad04edef';
const CACHE = 'pretendenty-' + BUILD;
const FILES = ["./", "tutorial.html", "tutorial/banners.jpg", "tutorial/board.jpg", "tutorial/court.jpg", "tutorial/estate.jpg", "tutorial/hand.jpg", "tutorial/market.jpg", "tutorial/menu.jpg", "tutorial/opp.jpg", "tutorial/roll.jpg", "tutorial/rules.jpg", "tutorial/setup.jpg"];
const WAIT = 4000;

// страницу сверяем с меткой: сайт раздают много серверов, и какой-то может ещё держать прошлую index.html
async function load(cache, f) {
  const r = await fetch(new Request(f === './' ? './?upd=' + encodeURIComponent(BUILD) : f, { cache: 'reload' }));
  if (!r.ok || r.redirected) throw new Error(f + ': ' + r.status);
  if (f === './') {
    const t = await r.clone().text();
    if (!t.includes('name="pretendenty-build" content="' + BUILD + '"')) throw new Error('страница другой сборки');
  }
  return () => cache.put(f, r);
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    try {
      const page = await load(cache, './');
      await Promise.all(FILES.filter((f) => f !== './').map(async (f) => (await load(cache, f))()));
      await page(); // страница ложится в память последней: есть она — есть всё
    } catch (err) { await caches.delete(CACHE); throw err; }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('pretendenty-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// ключ в памяти: страница игры с любыми ?v=… — это './'
const keyOf = (url) => {
  const u = new URL(url), base = new URL('./', self.registration.scope);
  if (u.origin !== base.origin || !u.pathname.startsWith(base.pathname)) return null;
  const rest = u.pathname.slice(base.pathname.length);
  return rest === '' || rest === 'index.html' ? './' : rest;
};

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.searchParams.has('upd')) return; // проверка новой сборки — только из сети
  const key = keyOf(req.url);
  if (!key || !FILES.includes(key)) return;
  const v = url.searchParams.get('v'), other = key === './' && v && v !== BUILD; // просят другую сборку — сначала сайт
  e.respondWith((async () => {
    const saved = await (await caches.open(CACHE)).match(key);
    if (saved && !other) return saved;
    if (!saved) return fetch(req);
    try {
      const r = await Promise.race([fetch(req), new Promise((res, rej) => setTimeout(() => rej(new Error('долго')), WAIT))]);
      return r && r.ok && !r.redirected ? r : saved; // перенаправили (вход в Wi-Fi самолёта и т. п.) — лучше своя копия
    } catch (err) { return saved; }
  })());
});
