/* Чистые правила «СРОЧНИК»: стартовое состояние и слияние сохранения.
   Модуль не читает localStorage и не берёт время сам — всё приходит в ctx.
   Схема сейва: saveVersion 2, старые версии отбрасываются. */
(function (global) {
  'use strict';

  const clamp = (global.Rules && global.Rules.clamp) || ((v, min, max) => Math.min(max, Math.max(min, v)));
  const gameDayKeyFrom = (global.Rules && global.Rules.gameDayKeyFrom) || ((startedAt, ts) => `g${Math.floor((ts - startedAt) / 43200000)}`);

  // Аватар храним только как data:image и с ограничением по длине.
  function safeAvatar(value, limit = 200000) {
    return typeof value === 'string' && value.length <= limit && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value)
      ? value
      : '';
  }

  // ctx: { now, name, dailyTasks, actions, sideActions, duties, questCount, topExtraMin, topExtraMax }
  function createDefaultState(ctx) {
    const now = ctx.now;
    const dayKey = gameDayKeyFrom(now, now);
    return {
      saveVersion: 2,
      name: ctx.name || 'Срочник',
      avatar: '',
      avatarMini: '',
      xp: 0,
      money: 120,
      energy: 100,
      maxEnergy: 100,
      hp: 100,
      maxHp: 100,
      morale: 75,
      cooldowns: {},
      busy: { id: null, title: '', icon: '', until: 0, startedAt: 0, totalMs: 0 },
      sideBusy: { id: null, title: '', icon: '', until: 0, startedAt: 0, reward: null },
      purchases: { boots: 0, pillow: 0, kettle: 0, locker: 0, laces: 0, watch: 0, planner: 0 },
      duty: { date: dayKey, type: 'kitchen', picked: false },
      package: { date: dayKey, sentAt: 0, readyAt: 0, claimed: false },
      leaveAt: 0,
      sickbay: { date: dayKey, used: false },
      visitedToday: false,
      streak: { count: 0, lastDate: '' },
      loginRewards: { lastClaimDate: '', count: 0 },
      inventory: {},
      quest: { index: 0 },
      season: { key: '', xp: 0 },
      daily: {
        date: dayKey,
        tasks: ctx.dailyTasks.slice(),
        progress: { hours: 0, earn: 0, call: 0, side: 0, main: 0, duty: 0 },
        done: {}
      },
      settings: {
        sound: true,
        notify: false,
        theme: 'dark',
        adminView: true,
        mapView: 'circle',
        tgTopExtra: 0,
        tgNotify: { package: true, action: true, energy: true }
      },
      tutorialSeen: false,
      notifySetupSeen: false,
      timeVersion: 1,
      stats: {
        duties: 0,
        totalEarned: 0,
        actionsTotal: 0,
        byAction: {},
        events: 0,
        buys: 0,
        bestMoney: 120,
        leaves: 0,
        packages: 0,
        hours: 0
      },
      achievements: {},
      demobSeen: false,
      contract: false,
      nameChosen: false,
      log: [],
      lastEnergyAt: now,
      lastHpAt: now,
      startedAt: now
    };
  }

  // Слияние прочитанного сохранения с дефолтами. Неизвестные занятия и типы
  // наряда отбрасываются, числа зажимаются в допустимые пределы.
  function migrateState(saved, ctx) {
    const base = createDefaultState(ctx);
    const now = ctx.now;
    const actions = ctx.actions || [];
    const sideActions = ctx.sideActions || [];
    const duties = ctx.duties || {};
    const questCount = Number(ctx.questCount) || 0;

    const savedBusy = saved.busy || {};
    const knownBusy = savedBusy.id ? actions.find((a) => a.id === savedBusy.id) : null;
    const savedSide = saved.sideBusy || {};
    const knownSide = savedSide.id ? sideActions.find((a) => a.id === savedSide.id) : null;

    const merged = {
      ...base,
      ...saved,
      name: saved.name || base.name,
      avatar: safeAvatar(saved.avatar),
      avatarMini: safeAvatar(saved.avatarMini, 40000),
      daily: {
        ...base.daily,
        ...(saved.daily || {}),
        tasks: Array.isArray(saved.daily?.tasks) ? saved.daily.tasks : null,
        progress: { ...base.daily.progress, ...(saved.daily?.progress || {}) },
        done: saved.daily?.done || {}
      },
      stats: {
        ...base.stats,
        ...(saved.stats || {}),
        byAction: { ...base.stats.byAction, ...(saved.stats?.byAction || {}) }
      },
      achievements: saved.achievements && typeof saved.achievements === 'object' && !Array.isArray(saved.achievements)
        ? { ...saved.achievements }
        : {},
      demobSeen: Boolean(saved.demobSeen),
      contract: false,
      nameChosen: saved.nameChosen === undefined ? true : Boolean(saved.nameChosen),
      purchases: { ...base.purchases, ...(saved.purchases || {}) },
      cooldowns: saved.cooldowns || {},
      busy: {
        id: savedBusy.id || null,
        title: savedBusy.title || knownBusy?.title || (savedBusy.id ? 'Занятие' : ''),
        icon: savedBusy.icon || knownBusy?.icon || (savedBusy.id ? '⏳' : ''),
        until: Number(savedBusy.until) || 0,
        startedAt: Number(savedBusy.startedAt) || 0,
        totalMs: Number(savedBusy.totalMs) || 0,
        dutyType: duties[savedBusy.dutyType] ? savedBusy.dutyType : null,
        reward: savedBusy.reward || null,
        rewardVersion: savedBusy.rewardVersion || 0
      },
      sideBusy: {
        id: savedSide.id || null,
        title: savedSide.title || knownSide?.title || (savedSide.id ? 'Свободное дело' : ''),
        icon: savedSide.icon || knownSide?.icon || (savedSide.id ? '⏳' : ''),
        until: Number(savedSide.until) || 0,
        startedAt: Number(savedSide.startedAt) || 0,
        reward: savedSide.reward || null
      },
      duty: {
        date: saved.duty?.date || base.duty.date,
        type: duties[saved.duty?.type] ? saved.duty.type : base.duty.type,
        picked: Boolean(saved.duty?.picked)
      },
      package: {
        date: saved.package?.date || base.package.date,
        sentAt: Number(saved.package?.sentAt) || 0,
        readyAt: Number(saved.package?.readyAt) || 0,
        claimed: Boolean(saved.package?.claimed)
      },
      leaveAt: Number(saved.leaveAt) || 0,
      sickbay: {
        date: saved.sickbay?.date || base.sickbay.date,
        used: Boolean(saved.sickbay?.used)
      },
      visitedToday: Boolean(saved.visitedToday),
      streak: {
        count: Math.max(0, Number(saved.streak?.count) || 0),
        lastDate: saved.streak?.lastDate || ''
      },
      loginRewards: { ...base.loginRewards, ...(saved.loginRewards || {}) },
      inventory: { ...base.inventory, ...(saved.inventory || {}) },
      season: {
        key: saved.season?.key || '',
        xp: Math.max(0, Number(saved.season?.xp) || 0)
      },
      quest: {
        index: clamp(Number(saved.quest?.index) || 0, 0, questCount)
      },
      settings: {
        ...base.settings,
        ...(saved.settings || {}),
        tgTopExtra: clamp(Number(saved.settings?.tgTopExtra) || 0, ctx.topExtraMin, ctx.topExtraMax),
        adminView: saved.settings?.adminView !== false,
        mapView: ['grid', 'circle', 'list'].includes(saved.settings?.mapView) ? saved.settings.mapView : 'circle',
        tgNotify: { ...base.settings.tgNotify, ...(saved.settings?.tgNotify || {}) }
      },
      tutorialSeen: Boolean(saved.tutorialSeen),
      notifySetupSeen: Boolean(saved.notifySetupSeen),
      log: Array.isArray(saved.log) ? saved.log : []
    };

    merged.maxEnergy = clamp(Number(merged.maxEnergy) || 100, 100, 500);
    merged.maxHp = clamp(Number(merged.maxHp) || 100, 100, 300);
    merged.energy = clamp(Number(merged.energy) || 0, 0, merged.maxEnergy);
    merged.hp = clamp(Number(merged.hp) || 0, 0, merged.maxHp);
    merged.morale = clamp(Number(merged.morale) || 0, 0, 100);
    merged.money = Math.max(0, Number(merged.money) || 0);
    merged.xp = Math.max(0, Number(merged.xp) || 0);
    merged.startedAt = Number(merged.startedAt) || now;

    // Старые сейвы без timeVersion считали службу вдвое быстрее: сохраняем
    // накопленное время, чтобы дембель не прыгнул вперёд.
    if (!saved.timeVersion) {
      const elapsed = Math.max(0, now - merged.startedAt);
      merged.startedAt = now - elapsed / 2;
      merged.daily.date = gameDayKeyFrom(merged.startedAt, now);
      merged.duty.date = merged.daily.date;
      merged.package.date = merged.daily.date;
      merged.sickbay.date = merged.daily.date;
    }
    merged.timeVersion = 1;
    merged.lastEnergyAt = Number(merged.lastEnergyAt) || now;
    merged.lastHpAt = Number(merged.lastHpAt) || now;
    return merged;
  }

  global.Rules = Object.assign(global.Rules || {}, {
    safeAvatar,
    createDefaultState,
    migrateState
  });
})(window);
