/* Загрузчик поверх игры: офлайн-оболочка и подсказка об обновлении.
   Отдельный файл, чтобы не трогать app.js и его глобалы. */
(function () {
  'use strict';

  const script = document.querySelector('script[src*="app.js?v="]');
  const match = script && script.getAttribute('src').match(/app\.js\?v=(\d+)/);
  const build = match ? match[1] : '';
  if (!build) return;

  // Service worker кэширует оболочку; версия в адресе скрипта чистит старый кэш.
  // На localhost он только мешает правкам, поэтому там выключаем и снимаем старый.
  const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    if (isLocal) {
      navigator.serviceWorker.getRegistrations()
        .then((list) => list.forEach((registration) => registration.unregister()))
        .catch(() => null);
    } else {
      navigator.serviceWorker.register(`sw.js?v=${build}`).catch(() => { /* офлайн не критичен */ });
    }
  }

  const bar = document.getElementById('updateBar');
  const button = document.getElementById('updateReload');
  if (!bar) return;

  button?.addEventListener('click', () => window.location.reload());

  let checking = false;
  async function check() {
    if (checking) return;
    checking = true;
    try {
      const response = await fetch(`version.json?ts=${Date.now()}`, { cache: 'no-store' });
      if (!response.ok) return;
      const data = await response.json();
      if (data && String(data.build) !== build) bar.hidden = false;
    } catch (e) { /* нет сети — молчим */ }
    finally { checking = false; }
  }

  check();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  window.addEventListener('focus', check);
})();
