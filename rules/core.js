/* Чистые правила «СРОЧНИК»: ранги, бонусы и общие числа.
   Ни DOM, ни localStorage, ни Date.now() — только входные данные.
   Подключается до app.js и кладёт всё в глобальный объект Rules. */
(function (global) {
  'use strict';

  const RANKS = [
    { xp: 0, title: 'F', emoji: '⚪' },
    { xp: 300, title: 'E', emoji: '⚪' },
    { xp: 900, title: 'D', emoji: '🟢' },
    { xp: 1800, title: 'C', emoji: '🟢' },
    { xp: 3000, title: 'B', emoji: '🔵' },
    { xp: 4500, title: 'A', emoji: '🟣' },
    { xp: 6500, title: 'S', emoji: '🟡' }
  ];

  // Бонусы накопительные: процент сокращает время начальных занятий.
  const LEVEL_BONUSES = [0, 0.20, 0.25, 0.30, 0.35, 0.40, 0.45];

  // Занятие открывается на указанном ранге.
  const ACTION_LEVELS = { help: 3, guard: 3, mentor: 4, demobAccord: 5 };

  // Сколько здоровья забирает занятие при запуске.
  const ACTION_HEALTH_COST = { charge: 4, drill: 5, duty: 6, help: 5, guard: 9, mentor: 3, demobAccord: 12, patrol: 4, deliverFood: 4, unload: 5, dispatch: 2 };

  // Эти занятия ускоряются с ростом ранга.
  const STARTER_ACTIONS = new Set(['charge', 'drill', 'call', 'duty']);

  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  function rankIndexFor(xp) {
    let idx = 0;
    for (let i = 0; i < RANKS.length; i++) {
      if (xp >= RANKS[i].xp) idx = i;
    }
    return idx;
  }

  // Прогресс внутри текущего ранга: сколько набрано и сколько осталось до следующего.
  function rankProgressFor(xp) {
    const idx = rankIndexFor(xp);
    const rank = RANKS[idx];
    const next = RANKS[idx + 1] || null;
    const into = xp - rank.xp;
    const span = next ? next.xp - rank.xp : 1;

    return {
      idx,
      rank,
      next,
      into,
      span,
      capped: false,
      pct: next ? clamp((into / span) * 100, 0, 100) : 100
    };
  }

  global.Rules = Object.assign(global.Rules || {}, {
    RANKS,
    LEVEL_BONUSES,
    ACTION_LEVELS,
    ACTION_HEALTH_COST,
    STARTER_ACTIONS,
    clamp,
    rankIndexFor,
    rankProgressFor
  });
})(window);
