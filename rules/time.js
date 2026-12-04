/* Чистые правила «СРОЧНИК»: время, игровой день и длительности занятий.
   Всё считается от переданных аргументов, текущее время приходит снаружи. */
(function (global) {
  'use strict';

  const HOUR_MS = 3600000;
  const DAY_MS = 12 * HOUR_MS;        // игровой день — 12 реальных часов
  const ENERGY_MS = 216000;           // +1 энергия каждые 3:36
  const HP_MS = 216000;               // +1 здоровье каждые 3:36
  const SERVICE_DAYS = 365;
  const ACTIVITY_BASE_SPEED = 3;      // базовое ускорение занятий
  const SEASON_MS = 7 * DAY_MS;       // недельный сезон рейтинга

  // Ключ сезона: недели считаются от начала эпохи, без часовых поясов.
  function seasonKey(ts) {
    return `s${Math.floor(ts / SEASON_MS)}`;
  }

  // Ключ игрового дня: g0, g1, ... от момента старта службы.
  function gameDayKeyFrom(startedAt, ts) {
    const start = Number(startedAt) || ts;
    return `g${Math.floor((ts - start) / DAY_MS)}`;
  }

  function daysServed(startedAt, now) {
    return Math.max(0, Math.floor((now - startedAt) / DAY_MS));
  }

  function daysUntilDemob(startedAt, now) {
    return Math.max(0, SERVICE_DAYS - daysServed(startedAt, now));
  }

  // Прибавка к скорости от покупок в чипке.
  function activitySpeedBonus(purchases) {
    const p = purchases || {};
    return (p.laces || 0) * 0.10 + (p.watch || 0) * 0.15 + (p.planner || 0) * 0.20;
  }

  function activitySpeed(speedBonus) {
    return ACTIVITY_BASE_SPEED * (1 + (speedBonus || 0));
  }

  // Реальная длительность занятия: сначала база, потом ускорение и бонус ранга.
  function activityDurationMs(action, ctx) {
    const xp = ctx && ctx.xp ? ctx.xp : 0;
    const purchases = (ctx && ctx.purchases) || {};
    const speedBonus = activitySpeedBonus(purchases);
    const rankBonus = Rules.STARTER_ACTIONS.has(action.id) ? Rules.LEVEL_BONUSES[Rules.rankIndexFor(xp)] : 0;
    const ms = action.baseMinutes
      ? (action.baseMinutes * 60000) / (1 + speedBonus)
      : (action.hours * HOUR_MS) / activitySpeed(speedBonus);
    return Math.max(60 * 1000, Math.round(ms * (1 - rankBonus)));
  }

  // Свободные минуты идут в секундах и не ускоряются.
  function sideDurationMs(side) {
    return (side.durationSeconds || 0) * 1000;
  }

  global.Rules = Object.assign(global.Rules || {}, {
    HOUR_MS,
    DAY_MS,
    ENERGY_MS,
    HP_MS,
    SERVICE_DAYS,
    ACTIVITY_BASE_SPEED,
    SEASON_MS,
    seasonKey,
    gameDayKeyFrom,
    daysServed,
    daysUntilDemob,
    activitySpeedBonus,
    activitySpeed,
    activityDurationMs,
    sideDurationMs
  });
})(window);
