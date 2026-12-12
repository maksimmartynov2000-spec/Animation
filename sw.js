// Претенденты — игра без интернета (service worker). Шаблон: build.py подставляет метку сборки и список файлов
// и кладёт готовый sw.js в корень сайта рядом с index.html.
// Первый запуск с интернетом: файлы игры (index.html — в нём всё: код, рисунки, шрифты), «Учебник» и его снимки
// ложатся в память устройства. Дальше страница сначала берётся из сети (так приходят обновления), а если сети нет
// или она молчит дольше 4 секунд — из памяти. Проверка обновлений (?upd=…) и игра по сети идут мимо: им нужна сеть.
const CACHE = 'pretendenty-11.22·fb36c661';
const FILES = ["./", "tutorial.html", "tutorial/banners.jpg", "tutorial/board.jpg", "tutorial/court.jpg", "tutorial/estate.jpg", "tutorial/hand.jpg", "tutorial/market.jpg", "tutorial/menu.jpg", "tutorial/opp.jpg", "tutorial/roll.jpg", "tutorial/rules.jpg", "tutorial/setup.jpg"];
const WAIT = 4000;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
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
  if (!key) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const net = fetch(req).then((r) => {
      if (r && r.ok && r.type === 'basic' && !r.redirected) cache.put(key, r.clone()).catch(() => {});
      return r;
    });
    const saved = cache.match(key);
    try {
      const r = await Promise.race([net, new Promise((res, rej) => setTimeout(() => rej(new Error('долго')), WAIT))]);
      if (r && r.ok && !r.redirected) return r; // перенаправили (вход в Wi-Fi самолёта и т. п.) — лучше своя копия
      return (await saved) || r;
    } catch (err) {
      const s = await saved;
      if (s) return s;
      return net; // в памяти нет — ждём сеть дальше
    }
  })());
});
