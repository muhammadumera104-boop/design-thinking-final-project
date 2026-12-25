// Dawai Card service worker: the whole app works offline after the first visit.
// The VERSION and SHELL list between the stamp markers are written by tools/stamp-sw.mjs.
// @stamp-start
const VERSION = '6880a3f1bc75';
const SHELL = [
  "./",
  "index.html",
  "style.css",
  "app.js",
  "manifest.json",
  "js/accounts.js",
  "js/art.js",
  "js/audio.js",
  "js/backup.js",
  "js/canvas.js",
  "js/carddata.js",
  "js/db.js",
  "js/demo.js",
  "js/i18n.js",
  "js/icons.js",
  "js/keepform.js",
  "js/lang/en.js",
  "js/lang/ro.js",
  "js/lang/ur.js",
  "js/maintenance.js",
  "js/medcheck.js",
  "js/media.js",
  "js/model.js",
  "js/problems.js",
  "js/raw.js",
  "js/reminders.js",
  "js/state.js",
  "js/strings.js",
  "js/time.js",
  "js/ui.js",
  "js/util.js",
  "js/views/actions.js",
  "js/views/cards.js",
  "js/views/care.js",
  "js/views/confirm.js",
  "js/views/doctor.js",
  "js/views/doseactions.js",
  "js/views/family.js",
  "js/views/home.js",
  "js/views/imagetools.js",
  "js/views/login.js",
  "js/views/more.js",
  "js/views/parts.js",
  "js/views/patient.js",
  "js/views/problems.js",
  "js/views/roles.js",
  "js/views/safety.js",
  "js/views/settings.js",
  "js/views/today.js",
  "js/views/welcome.js",
  "js/views/wizard.js",
  "js/zip.js",
  "libraries/qrcode-generator/LICENSE.txt",
  "libraries/qrcode-generator/qrcode.js",
  "libraries/qrcode-generator/qrcode_UTF8.js",
  "assets/fonts/FONTLOG.txt",
  "assets/fonts/OFL-Geist.txt",
  "assets/fonts/OFL.txt",
  "assets/fonts/geist-latin-wght-normal.woff2",
  "assets/fonts/noto-nastaliq-urdu-arabic-400-normal.woff2",
  "assets/fonts/noto-nastaliq-urdu-arabic-700-fixed.woff2",
  "assets/img/demo-bottle-c.svg",
  "assets/img/demo-box-a.svg",
  "assets/img/demo-box-b.svg",
  "assets/img/demo-strip-d.svg",
  "icons/apple-touch-icon.png",
  "icons/badge-96.png",
  "icons/favicon.svg",
  "icons/icon-192.png",
  "icons/icon-32.png",
  "icons/icon-512.png",
  "icons/icon-maskable-192.png",
  "icons/icon-maskable-512.png",
  "audio/manifest.json"
];
// @stamp-end

const CACHE = `dawai-card-${VERSION}`;
const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(self.location.hostname);

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('dawai-card-') && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

// A reminder was tapped: bring the open app forward on today's medicines, or open it there.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const hash = String(event.notification.data?.url || '#/home');
  event.waitUntil((async () => {
    const [page] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!page) { await self.clients.openWindow(`./${hash}`); return; }
    page.postMessage({ go: hash });
    try { await page.focus(); } catch { /* the browser may refuse; the page has moved anyway */ }
  })());
});

async function fromNetwork(request, cacheKey) {
  const res = await fetch(request);
  if (res.status === 200 && res.type === 'basic') {
    // A full phone must not stop the page from loading: the copy is only a bonus here.
    try { await (await caches.open(CACHE)).put(cacheKey || request, res.clone()); } catch { /* no room */ }
  }
  return res;
}

/** Sound players ask for a part of the file, and iPhones refuse a stored copy that ignores the request. */
async function part(request, res) {
  const m = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') || '');
  if (!m) return res;
  const all = await res.arrayBuffer();
  const from = +m[1], to = Math.min(m[2] ? +m[2] : Infinity, all.byteLength - 1);
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${all.byteLength}` } });
  return new Response(all.slice(from, to + 1), {
    status: 206,
    headers: {
      'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Range': `bytes ${from}-${to}/${all.byteLength}`,
      'Content-Length': String(to - from + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Page loads: the app shell for the app's own address (routing happens in the page with #/hash).
  // A file opened on its own, such as a licence text, stays that file.
  const home = self.registration.scope;
  if (request.mode === 'navigate' && [home, `${home}index.html`].includes(url.origin + url.pathname)) {
    event.respondWith((async () => {
      if (LOCAL) { try { return await fromNetwork('index.html', 'index.html'); } catch { /* offline */ } }
      return (await caches.match('index.html')) || fetch(request);
    })());
    return;
  }
  if (request.headers.has('range')) {
    event.respondWith((async () => { const hit = await caches.match(request.url); return hit ? part(request, hit) : fetch(request); })());
    return;
  }
  // The audio list may change when the team verifies new clips: network first.
  if (LOCAL || url.pathname.endsWith('/audio/manifest.json')) {
    event.respondWith(fromNetwork(request).catch(async () => (await caches.match(request)) || Response.error()));
    return;
  }
  // Everything else: cache first, then network (and keep a copy).
  event.respondWith((async () => (await caches.match(request)) || fromNetwork(request))());
});
