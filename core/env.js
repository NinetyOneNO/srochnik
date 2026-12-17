/* Окружение: константы времени, ключи сохранения, tg и ссылки на данные.
   Загружается первым после rules/, ui/dom.js и data/game.js. */
'use strict';

/* СРОЧНИК — прототип Telegram MiniApp.
   Игра про армейский быт: наряды, чипок, боевой дух и путь до дембеля. */

'use strict';

// Версия 2 не импортирует прогресс v1.
const SAVE_KEY_BASE = 'srochnik.save.v2';
const CLOUD_META_KEY_BASE = 'srochnik.cloud.meta.v2';
const HOUR_MS = 3600000;
const ENERGY_MS = 216000; // 3 минуты 36 секунд на +1 энергии
const HP_MS = 216000; // здоровье восстанавливается так же
const EVENT_CHANCE = 0.16;
const LOG_RETENTION_MS = 24 * HOUR_MS;
const SERVICE_DAYS = 365;
const DAY_MS = 12 * HOUR_MS; // игровой день длится 12 реальных часов
const PACKAGE_DELAY_MS = 2 * HOUR_MS;
const LEAVE_COOLDOWN_MS = 7 * DAY_MS;
const ACTIVITY_BASE_SPEED = 3; // базовое ускорение занятий в 3 раза
// Свободные дела выполняются сразу; это только откат кнопки от спама.
const SIDE_COOLDOWN_MS = 1000;

/* Помощники DOM и форматирования — в ui/dom.js. */

/* ---------- Telegram ---------- */

const tg = window.Telegram?.WebApp || null;

// Изолируем данные аккаунтов даже при общем хранилище Telegram WebView.
const storageUserId = tg?.initData && Number.isSafeInteger(tg?.initDataUnsafe?.user?.id) && tg.initDataUnsafe.user.id > 0
  ? String(tg.initDataUnsafe.user.id) : '';
const SAVE_KEY = storageUserId ? `${SAVE_KEY_BASE}.user.${storageUserId}` : SAVE_KEY_BASE;
const CLOUD_META_KEY = storageUserId ? `${CLOUD_META_KEY_BASE}.user.${storageUserId}` : CLOUD_META_KEY_BASE;

// Ручная подстройка отступа под кнопки Telegram. Константы объявлены здесь,
// потому что их использует loadState() — ниже по файлу они уже не успевают.
const TG_TOP_EXTRA_MIN = -32;
const TG_TOP_EXTRA_MAX = 60;
const TG_TOP_EXTRA_STEP = 4;

// Старый общий ключ переносим только при подтверждённом владельце.
if (storageUserId) {
  try {
    const previousMeta = JSON.parse(localStorage.getItem(CLOUD_META_KEY_BASE) || '{}');
    if (String(previousMeta.user || '') === storageUserId && !localStorage.getItem(SAVE_KEY)) {
      const previousSave = localStorage.getItem(SAVE_KEY_BASE);
      if (previousSave) {
        localStorage.setItem(SAVE_KEY, previousSave);
        if (!localStorage.getItem(CLOUD_META_KEY)) localStorage.setItem(CLOUD_META_KEY, JSON.stringify(previousMeta));
      }
    }
  } catch { /* При недоступном хранилище начнём с облачной копии. */ }
}

/* ---------- game data ---------- */

// Ранги, бонусы и пороги живут в rules/core.js — здесь только ссылки.

const {
  RANK_STORY, LOCATIONS, LOGIN_REWARDS, DUTIES, ACTIONS, SIDE_ACTIONS, SHOP,
  EVENTS, QUOTES, DAILY_TASKS, DAILY_TASK_POOL, DAILY_TIERS, dailyTasksFor,
  STREAK_MILESTONES, QUESTS, BOTS, ACHIEVEMENTS,
  ACTION_MILESTONES, ACTION_RANKS, TRACKED_ACTIONS,
  RANKS, LEVEL_BONUSES, ACTION_LEVELS, ACTION_HEALTH_COST, STARTER_ACTIONS,
  dutyType, actionFor, sideDurationMs, activitySpeedBonus, activitySpeed, activityDurationMs
} = window.GameData;
