/* Офлайн-оболочка «СРОЧНИКА».
   Версия кэша берётся из адреса скрипта (sw.js?v=NNN), поэтому после деплоя
   старый кэш удаляется целиком. Навигация — сеть в приоритете, ассеты — кэш. */
const build = new URL(self.location.href).searchParams.get('v') || 'dev';
const CACHE = `srochnik-${build}`;
const SHELL = ['./', './index.html', './favicon.svg', './fonts.css',
  './ui/dom.js', './data/game.js',
  './core/env.js', './core/state.js',
  './platform/telegram.js', './platform/insets.js',
  './ui/els.js',
  './ui/render-hero.js', './ui/render-daily.js', './ui/render-care.js',
  './ui/render-quest.js', './ui/render-duty.js', './ui/render-log.js',
  './ui/render-map.js', './ui/render-staff.js', './ui/render-achievements.js',
  './ui/render-album.js', './ui/render-demob.js', './ui/render-core.js',
  './ui/actions.js', './ui/modals.js', './ui/tabs.js',
  './systems/admin.js', './systems/loop.js', './systems/bindings.js', './app.js',
  './rules/core.js', './rules/time.js', './rules/rewards.js', './rules/save.js', './rules/session.js',
  './styles/01-base.css', './styles/02-hero.css', './styles/03-actions.css',
  './styles/04-modals.css', './styles/05-staff.css', './styles/06-feedback.css',
  './styles/07-responsive.css', './styles/08-theme.css', './styles/09-panels.css',
  './styles/10-narrow.css', './styles/11-overrides.css'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .catch(() => null)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/version.json')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put('./index.html', copy)).catch(() => null);
          return response;
        })
        .catch(() => caches.match('./index.html').then((hit) => hit || caches.match('./')))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((hit) => hit || fetch(request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => null);
      }
      return response;
    }))
  );
});
