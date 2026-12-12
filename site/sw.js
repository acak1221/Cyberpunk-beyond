/* Offline support. scripts/build.mjs fills in VERSION, PRECACHE, PDFJS and VIEWS at build time. */
const VERSION = '__BUILD__';
// Exactly the URLs the page loads ('./' is the page itself; the bundles carry ?v=VERSION).
const PRECACHE = __PRECACHE__;
// SHA-256 by unversioned filename. The static host can still serve a different build under a ?v= URL.
const BUNDLE_HASHES = {};
// The PDF reader (1.7 MB) is not part of the install. It has its own cache, named after a hash of its
// files, so app updates keep it; it is stored on first use or fetched in the background ('cache-pdf').
// files: path → SHA-256, so that only this version's files are ever stored under that name.
const PDFJS = __PDFJS__;
// Top-level routes of the app: <scope>/sheet/abc opens <scope>#/sheet/abc, as 404.html does online.
const VIEWS = __VIEWS__;
const SCOPE = self.registration.scope;
const SCOPE_PATH = new URL(SCOPE).pathname;
// Cache Storage belongs to the origin. Two projects under the same *.github.io host need separate lifetimes.
const TAG = ':' + SCOPE_PATH;
const APP_CACHE = 'nc-red-app-' + VERSION + TAG;
const PDF_CACHE = 'nc-red-pdfjs-' + PDFJS.version + TAG;
const SHELL = new URL('./', SCOPE).href;
const PINNED = '?v=' + VERSION;
const PRECACHED = new Set(PRECACHE.map(url => new URL(url, SCOPE).href));
const PDF_FILES = new Map(Object.entries(PDFJS.files));
const LAZY = /^nc-(?!red\.js)[a-z0-9-]+\.js\?v=([0-9a-f]{12})$/;
// Workers before this one (up to c852236) kept index.html in their cache and answered nc-red.js?v=NEW with their
// own copy (ignoreSearch): while one stays in control, every new tab and offline start pairs the new page with old
// scripts. Only their caches hold index.html, so such a worker is replaced at once instead of waiting for «Обновить».
// Pages that are already open are left alone (a reload would drop whatever is being typed in them): they go on
// with the scripts they have loaded and move to this version when their «Обновить» is pressed or they are reopened.
const replacesLegacyWorker = () => caches.match(new URL('index.html', SCOPE).href).then(Boolean, () => false);
// True once this worker is the one in control. Without self.serviceWorker (older browsers) the registration tells.
const inControl = () => (self.serviceWorker
  ? /^activ/.test(self.serviceWorker.state)
  : !!self.registration.active && !self.registration.waiting && !self.registration.installing);

// Reloads a page into this version. client.url misses route changes made with replaceState, and a URL that differs
// only after # would not reload, so the path switches between ./ and ./index.html.
async function reload(client) {
  try {
    const { pathname, search, hash } = new URL(client.url);
    await client.navigate(new URL((pathname === SCOPE_PATH ? 'index.html' : './') + search + hash, SCOPE).href);
  } catch {}
}

// Before scoped names, two installations could even share one cache. Reads still match exact URLs.
async function oldCaches() {
  return (await caches.keys()).filter(name =>
    name !== APP_CACHE && name !== PDF_CACHE && /^nc-red-(app|runtime|pdfjs|fonts)-[a-z0-9-]+(:|$)/.test(name)
    && (!name.includes(':') || name.slice(name.indexOf(':')) === TAG));
}

async function retire(name) {
  if (name.includes(':')) return caches.delete(name); // already checked the scope
  const legacy = await caches.open(name), entries = await legacy.keys();
  const ours = entries.filter(entry => {
    const url = entry.url || entry;
    if (!url.startsWith(SCOPE)) return false;
    const file = url.slice(SCOPE.length);
    // Use the actual manifest (including vendor/qrcode), plus the older shell and versioned bundles.
    return PRECACHED.has(url) || file === 'index.html' || PDF_FILES.has(file)
      || /^nc-[a-z0-9-]+\.(?:js|css)(?:\?v=[0-9a-f]{12})?$/.test(file);
  });
  if (ours.length === entries.length) return caches.delete(name);
  await Promise.all(ours.map(entry => legacy.delete(entry, { ignoreVary: true })));
}

// Activation retires its predecessors. If two releases arrive before a user accepts
// an update, the active installation precedes any superseded waiting copy in creation order.
async function previousBuild(names) {
  for (const name of names) {
    const version = /^nc-red-app-([0-9a-f]{12})(:|$)/.exec(name)?.[1];
    if (version && version !== VERSION && await caches.match(SHELL, { cacheName: name, ignoreVary: true })) return { name, version };
  }
  return null;
}

async function digest(body) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', body));
  return [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
}

// A static host can answer even a versioned URL with an older file or a 200 fallback document.
// Reuse the previous copy only when the *new* manifest vouches for its bytes.
async function bundle(file, previous) {
  const sha = BUNDLE_HASHES[file];
  const matches = async response => response?.ok && !response.redirected && await digest(await response.clone().arrayBuffer()) === sha;
  const url = new URL(file, SCOPE).href;
  if (previous) {
    const old = await caches.match(url + '?v=' + previous.version, { cacheName: previous.name, ignoreVary: true }).catch(() => null);
    if (await matches(old).catch(() => false)) return old;
  }
  for (const cache of ['force-cache', 'reload']) {
    const response = await fetch(new Request(url + PINNED, { cache }));
    if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
    if (await matches(response)) return response;
  }
  throw new Error(file + ' failed verification');
}

// A CDN may keep returning the previous HTML after a deploy. Never put it beside these bundles.
async function checkedPage(response) {
  const html = await response.clone().text();
  if (!html.includes(`data-build="${VERSION}"`)) return null;
  return response.redirected ? new Response(html, response) : response;
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const previous = await oldCaches().then(previousBuild).catch(() => null);
    const cache = await caches.open(APP_CACHE);
    const results = await Promise.allSettled(PRECACHE.map(async url => {
      let response = url.endsWith(PINNED)
        ? await bundle(url.slice(0, -PINNED.length), previous)
        : await fetch(new Request(new URL(url, SCOPE), { cache: 'no-cache' }));
      if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
      if (url === './') {
        response = await checkedPage(response);
        if (!response) throw new Error('the page is not build ' + VERSION);
      }
      await cache.put(new URL(url, SCOPE).href, response);
    }));
    // One missing icon must not block the update, but the page or a bundle must.
    const failed = PRECACHE.filter((url, i) => results[i].status === 'rejected' && (url === './' || url.endsWith(PINNED)));
    if (failed.length) {
      await caches.delete(APP_CACHE);
      throw new Error('precache failed: ' + failed.join(', '));
    }
    if (await replacesLegacyWorker()) self.skipWaiting();
  })());
});

// A still-open tab may need an old screen for the first time after a neighbour applied the update.
// Retain only lazy scripts from the immediately previous build, under their original, exact URLs.
async function keepOpenScreens(names) {
  const previous = await previousBuild(names);
  if (!previous || !(await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).some(c => c.url.startsWith(SCOPE))) return;
  const old = await caches.open(previous.name), current = await caches.open(APP_CACHE);
  for (const entry of await old.keys()) {
    const key = entry.url || entry;
    if (!key.startsWith(SCOPE) || LAZY.exec(key.slice(SCOPE.length))?.[1] !== previous.version) continue;
    const response = await old.match(key, { ignoreVary: true });
    if (response?.ok) await current.put(key, response);
  }
}

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await oldCaches().catch(() => []);
    await keepOpenScreens(names).catch(() => {});
    // Carry forward a verified reader from an old unscoped cache or the old runtime cache.
    await adoptPdf(names.filter(name => /^nc-red-(runtime|pdfjs)-/.test(name))).catch(() => {});
    await Promise.allSettled(names.map(retire));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  // «Обновить» on a page. Normally this worker is waiting and takes over; the page reloads itself once it has.
  // After a legacy worker was replaced this worker is in control already, and that page (old scripts) waits for a
  // change of control that will not come: it is reloaded from here.
  if (event.data === 'skip-waiting') {
    if (inControl()) event.waitUntil(reload(event.source));
    else self.skipWaiting();
  } else if (event.data === 'cache-pdf') event.waitUntil(cachePdfModule());
});

// Right after a deploy an HTTP or CDN cache may still return the other pdf.js version: never store it.
async function storePdf(cache, key, sha, response) {
  const body = await response.arrayBuffer();
  if (await digest(body) !== sha) return false;
  await cache.put(key, new Response(body, response));
  return true;
}

async function adoptPdf(oldCaches) {
  const cache = await caches.open(PDF_CACHE);
  for (const [file, sha] of PDF_FILES) {
    const url = new URL(file, SCOPE).href;
    if (await cache.match(url, { ignoreVary: true })) continue;
    for (const name of oldCaches) {
      const old = await caches.match(url, { cacheName: name, ignoreVary: true });
      if (old && await storePdf(cache, url, sha, old)) break;
    }
  }
}

let pdfDownload = null;
// Sent by the page when it is online and idle: downloads only the missing files, one at a time.
function cachePdfModule() {
  if (!pdfDownload) pdfDownload = (async () => {
    const cache = await caches.open(PDF_CACHE);
    for (const [file, sha] of PDF_FILES) {
      const url = new URL(file, SCOPE).href;
      if (await cache.match(url, { ignoreVary: true })) continue;
      const response = await fetch(url, { cache: 'no-cache' });
      if (response.ok) await storePdf(cache, url, sha, response);
    }
  })().catch(() => {}).finally(() => { pdfDownload = null; });
  return pdfDownload;
}

// key has no query: after a failed import the page retries with ?retry=N, which is the same file.
async function fromPdfCache(event, key, sha) {
  const cache = await caches.open(PDF_CACHE).catch(() => null);
  const cached = cache && await cache.match(key, { ignoreVary: true }).catch(() => null);
  if (cached) return cached;
  const response = await fetch(event.request.url, { cache: 'no-cache' });
  if (cache && response.ok) event.waitUntil(storePdf(cache, key, sha, response.clone()).catch(() => {}));
  return response;
}

// The page always comes from this version's install, like the scripts it loads: a new version arrives as a
// new worker (the update notice), never as new HTML on top of old scripts, and a slow network cannot delay
// the start. Nested paths would resolve the page's relative script links under that path, so they redirect.
function navigation(event, url, rel) {
  if (rel === '' || rel === 'index.html') return fromAppCache(event, SHELL, '', true);
  const parts = rel.split('/').filter(Boolean);
  let first = parts[0];
  try { first = decodeURIComponent(first); } catch {}
  if (VIEWS.includes(first)) return Response.redirect(SCOPE + url.search + (url.hash || '#/' + parts.join('/')), 302);
  return null;
}

async function fromAppCache(event, key, rel, known) {
  const copy = await caches.match(key, { cacheName: APP_CACHE, ignoreVary: true }).catch(() => null);
  if (copy) return copy;
  if (!known) return fetch(event.request);
  // A missing asset (e.g. an icon that timed out during install) heals on the next successful use.
  let response;
  if (key === SHELL) {
    // A recovery request and its cache entry are identical for every route and query.
    const live = await fetch(SHELL, { cache: 'no-cache' });
    response = live.ok && await checkedPage(live);
    if (!response) return live;
  } else response = key.endsWith(PINNED) ? await bundle(rel) : await fetch(event.request);
  if (response.ok) {
    const saved = response.clone();
    event.waitUntil(caches.open(APP_CACHE).then(cache => cache.put(key, saved)).catch(() => {}));
  }
  return response;
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (!url.href.startsWith(SCOPE)) return;
  const rel = url.pathname.slice(SCOPE_PATH.length);
  if (PDF_FILES.has(rel)) {
    event.respondWith(fromPdfCache(event, url.origin + url.pathname, PDF_FILES.get(rel)));
    return;
  }
  if (request.mode === 'navigate') {
    const response = navigation(event, url, rel);
    if (response) {
      event.respondWith(response);
      return;
    }
  }
  // Exact URL, query included: nc-red.js?v=OTHER is never answered with this version's file.
  const key = url.origin + url.pathname + url.search;
  if (PRECACHED.has(key) || LAZY.test(rel + url.search)) {
    event.respondWith(fromAppCache(event, key, rel, PRECACHED.has(key)));
  } else if (request.mode === 'navigate') {
    // Any other page: the server's answer, or the app itself while offline.
    event.respondWith(fetch(request).catch(() => Response.redirect(SCOPE + url.search + url.hash, 302)));
  }
});
