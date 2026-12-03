/* Чистые правила «СРОЧНИК»: множитель награды и ролл награды занятия.
   Случайность приходит аргументом rng, поэтому ролл можно проверить тестом. */
(function (global) {
  'use strict';

  const clamp = (global.Rules && global.Rules.clamp) || ((v, min, max) => Math.min(max, Math.max(min, v)));

  // Дух даёт 0.85–1.15, при здоровье ниже 25 всё умножается на 0.6.
  function rewardMultiplier(morale, hp) {
    const hpMod = hp < 25 ? 0.6 : 1;
    const moraleMod = 0.85 + (clamp(morale, 0, 100) / 100) * 0.3;
    return hpMod * moraleMod;
  }

  // Ролл награды при старте занятия: диапазон из действия × множитель.
  function rollReward(action, ctx) {
    const rng = (ctx && ctx.rng) || Math.random;
    const morale = (ctx && ctx.morale) || 0;
    const hp = ctx && typeof ctx.hp === 'number' ? ctx.hp : 100;
    const between = (min, max) => Math.floor(rng() * (max - min + 1)) + min;
    const mult = rewardMultiplier(morale, hp);

    return {
      xpGain: Math.max(1, Math.round(between(action.xp[0], action.xp[1]) * mult)),
      moneyGain: Math.round(between(action.money[0], action.money[1]) * mult),
      moraleGain: action.morale || 0
    };
  }

  global.Rules = Object.assign(global.Rules || {}, {
    rewardMultiplier,
    rollReward
  });
})(window);
