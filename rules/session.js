/* Чистые правила «СРОЧНИК»: тик игры — регенерация и завершение занятия.
   Мутируют только переданный снимок состояния, без DOM, таймеров и звука.
   Оболочка (app.js) сама решает, когда применить патч и что показать. */
(function (global) {
  'use strict';

  const clamp = (global.Rules && global.Rules.clamp) || ((v, min, max) => Math.min(max, Math.max(min, v)));
  const ENERGY_MS = (global.Rules && global.Rules.ENERGY_MS) || 216000;
  const HP_MS = (global.Rules && global.Rules.HP_MS) || 216000;

  // Энергия и здоровье капают по одному за 3:36; таймеры сдвигаются на целые шаги.
  function regenResources(state, now) {
    const result = {
      energy: state.energy,
      hp: state.hp,
      lastEnergyAt: state.lastEnergyAt,
      lastHpAt: state.lastHpAt,
      energyGained: 0,
      hpGained: 0
    };

    if (state.energy < state.maxEnergy) {
      const gain = Math.floor((now - state.lastEnergyAt) / ENERGY_MS);
      if (gain > 0) {
        result.energy = Math.min(state.maxEnergy, state.energy + gain);
        result.lastEnergyAt = state.lastEnergyAt + gain * ENERGY_MS;
        result.energyGained = result.energy - state.energy;
      }
    } else {
      result.lastEnergyAt = now;
    }

    if (state.hp < state.maxHp) {
      const gain = Math.floor((now - state.lastHpAt) / HP_MS);
      if (gain > 0) {
        result.hp = Math.min(state.maxHp, state.hp + gain);
        result.lastHpAt = state.lastHpAt + gain * HP_MS;
        result.hpGained = result.hp - state.hp;
      }
    } else {
      result.lastHpAt = now;
    }

    return result;
  }

  // Завершённое занятие: считает деньги, дух и статистику. Опыт, задания дня,
  // журнал и события остаются оболочке — у них свой порядок и свои эффекты.
  function completeActivity(state, now) {
    const busy = state.busy;
    if (!busy?.id || busy.until > now) return null;

    const title = busy.title || 'Занятие';
    const icon = busy.icon || '✅';
    const reward = busy.reward || null;
    const cleared = { id: null, title: '', icon: '', until: 0 };

    if (!reward) {
      return { clearOnly: true, title, icon, busy: cleared };
    }

    const xpGain = Number(reward.xpGain) || 0;
    const moneyGain = Number(reward.moneyGain) || 0;
    const moraleGain = Number(reward.moraleGain) || 0;
    const hours = Number(reward.hours) || 0;

    const stats = { ...state.stats, byAction: { ...((state.stats && state.stats.byAction) || {}) } };
    const money = state.money + moneyGain;
    const morale = clamp(state.morale + moraleGain, 0, 100);

    if (reward.duty) stats.duties = (stats.duties || 0) + 1;
    stats.totalEarned = (stats.totalEarned || 0) + moneyGain;
    stats.actionsTotal = (stats.actionsTotal || 0) + 1;
    stats.hours = (stats.hours || 0) + hours;
    stats.byAction[busy.id] = (stats.byAction[busy.id] || 0) + 1;
    if (reward.duty && busy.dutyType) {
      const dutyKey = `duty:${busy.dutyType}`;
      stats.byAction[dutyKey] = (stats.byAction[dutyKey] || 0) + 1;
    }

    return {
      clearOnly: false,
      id: busy.id,
      title,
      icon,
      reward,
      xpGain,
      moneyGain,
      moraleGain,
      hours,
      duty: Boolean(reward.duty),
      call: busy.id === 'call',
      bookkeeping: { money, morale, stats },
      busy: cleared
    };
  }

  // Завершённое свободное дело: те же правила, что у занятия, но без часов службы.
  // Названия и иконки берутся из данных, деньги/дух/здоровье — из сохранённой награды.
  function completeSideAction(state, now, sides) {
    const entry = state.sideBusy;
    if (!entry?.id || entry.until > now) return null;

    const side = (sides || []).find((item) => item.id === entry.id);
    const reward = entry.reward || null;
    const title = entry.title || side?.title || 'Свободное дело';
    const icon = entry.icon || side?.icon || '✅';
    const cleared = { id: null, title: '', icon: '', until: 0, startedAt: 0, reward: null };

    if (!reward) return { clearOnly: true, title, icon, busy: cleared };

    const xpGain = Number(reward.xpGain) || 0;
    const moneyGain = Number(reward.moneyGain) || 0;
    const moraleGain = Number(reward.moraleGain) || 0;
    const hpGain = Number(reward.hpGain) || 0;

    const stats = { ...state.stats, byAction: { ...((state.stats && state.stats.byAction) || {}) } };
    stats.totalEarned = (stats.totalEarned || 0) + moneyGain;
    stats.actionsTotal = (stats.actionsTotal || 0) + 1;
    stats.byAction[entry.id] = (stats.byAction[entry.id] || 0) + 1;

    return {
      clearOnly: false,
      id: entry.id,
      title,
      icon,
      reward,
      xpGain,
      moneyGain,
      moraleGain,
      hpGain,
      bookkeeping: {
        money: state.money + moneyGain,
        morale: clamp(state.morale + moraleGain, 0, 100),
        hp: clamp(state.hp + hpGain, 0, state.maxHp),
        stats
      },
      busy: cleared
    };
  }

  // Сколько осталось до конца занятия: для док-строки и прогресса.
  function busyRemaining(busy, now) {
    if (!busy?.id) return { active: false, remaining: 0, elapsed: 0, total: 0, pct: 0 };
    const remaining = Math.max(0, busy.until - now);
    const total = busy.totalMs || Math.max(60000, busy.until - (busy.startedAt || now));
    const elapsed = Math.max(0, total - remaining);
    return {
      active: busy.until > now,
      remaining,
      elapsed,
      total,
      pct: clamp((elapsed / total) * 100, 0, 100)
    };
  }

  global.Rules = Object.assign(global.Rules || {}, {
    regenResources,
    completeActivity,
    completeSideAction,
    busyRemaining
  });
})(window);
