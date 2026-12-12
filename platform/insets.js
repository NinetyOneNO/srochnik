/* Отступы под кнопки Telegram и первая запись журнала. */
'use strict';

/* Точка входа: загрузка игры после всех модулей. */
'use strict';

/* ---------- boot ---------- */

// Fullscreen в Telegram рисует кнопки управления поверх страницы.
// contentSafeAreaInset должен учитывать и вырез, и панель Telegram, но часть
// клиентов отдаёт там только вырез. Поэтому в полноэкранном режиме добавляем
// запас на строку кнопок и пересчитываем отступ несколько раз после запуска.
const TG_FULLSCREEN_BUTTONS = 48;
const TG_DEFAULT_TOP_GAP = 12;

function telegramInsets() {
  const safe = tg.safeAreaInset || {};
  const content = tg.contentSafeAreaInset || {};
  const safeTop = Math.max(0, Number(safe.top) || 0);
  const contentTop = Math.max(0, Number(content.top) || 0);
  const fullscreen = tg.isFullscreen === true;
  // Если панель кнопок уже вошла в contentSafeAreaInset, запас не нужен.
  const buttonsTop = fullscreen && contentTop < safeTop + TG_FULLSCREEN_BUTTONS ? safeTop + TG_FULLSCREEN_BUTTONS : 0;
  return {
    top: Math.max(safeTop, contentTop, buttonsTop),
    bottom: Math.max(0, Number(safe.bottom) || 0, Number(content.bottom) || 0)
  };
}

// Зазор сверху такой же, как между нижней панелью и текущим занятием.
function topGapPx() {
  const nav = document.querySelector('.bottom-nav');
  const dock = document.querySelector('.activity-dock');
  if (!nav || !dock) return TG_DEFAULT_TOP_GAP;
  const navHeight = nav.getBoundingClientRect().height;
  if (!navHeight) return TG_DEFAULT_TOP_GAP;
  const navBottom = parseFloat(getComputedStyle(nav).bottom) || 0;
  const dockBottom = parseFloat(getComputedStyle(dock).bottom) || 0;
  return clamp(Math.round(dockBottom - navBottom - navHeight), 6, 20);
}

function topInsetExtra() {
  return clamp(Number(state?.settings?.tgTopExtra) || 0, TG_TOP_EXTRA_MIN, TG_TOP_EXTRA_MAX);
}

function syncTelegramInsets() {
  if (!tg) return;
  const insets = telegramInsets();
  const root = document.documentElement;
  root.style.setProperty('--tg-top-gap', `${topGapPx()}px`);
  root.style.setProperty('--tg-safe-top', `${Math.max(0, insets.top + topInsetExtra())}px`);
  root.style.setProperty('--tg-safe-bottom', `${insets.bottom}px`);
}

function watchTelegramInsets() {
  let tries = 0;
  const tick = () => {
    syncTelegramInsets();
    tries += 1;
    if (tries < 12) window.setTimeout(tick, tries < 4 ? 250 : 1000);
  };
  tick();
  window.addEventListener('resize', syncTelegramInsets);
  window.visualViewport?.addEventListener('resize', syncTelegramInsets);
}

function initTelegram() {
  if (!tg) return;
  try {
    tg.ready();
    tg.expand();
    try { tg.disableVerticalSwipes?.(); } catch (e) { /* старые клиенты */ }
    if (tg.setHeaderColor) tg.setHeaderColor('#0a0c12');
    if (tg.setBackgroundColor) tg.setBackgroundColor('#0a0c12');
    syncTelegramInsets();
    ['safeAreaChanged', 'contentSafeAreaChanged', 'fullscreenChanged', 'viewportChanged'].forEach((event) => {
      try { tg.onEvent(event, syncTelegramInsets); } catch (e) { /* старые клиенты */ }
    });
    watchTelegramInsets();
  } catch (e) {
    /* Telegram API может быть доступен частично */
  }
}

function seedLog() {
  if (state.log.length) return;
  state.log.push({
    t: Date.now(),
    icon: '🪖',
    text: 'Добро пожаловать в казарму! Начни с зарядки — энергия уже капает.',
    gains: [],
    type: 'info'
  });
}

