/* Занятия: карточки, опыт и уровни, события, запуск и завершение. */
'use strict';

/* ---------- actions render ---------- */

function actionRewardChips(action) {
  return [
    ...(action.money?.[1] > 0 ? [`<span class="chip-money">+${action.money[0]}–${action.money[1]} ₽</span>`] : []),
    ...(action.morale ? [`<span>${action.morale > 0 ? '+' : '−'}${Math.abs(action.morale)} 🔥</span>`] : []),
    ...(action.hp ? [`<span>+${action.hp} ❤️</span>`] : [])
  ];
}

function actionCardHtml(action, dutyKey = null) {
  const chips = [
    ...(ACTION_HEALTH_COST[action.id] ? [`<span class="chip-health">❤️ −${ACTION_HEALTH_COST[action.id]}</span>`] : []),
    `<span>+${action.xp[0]}–${action.xp[1]} XP</span>`,
    ...actionRewardChips(action)
  ];
  const rank = actionRank(dutyKey ? `duty:${dutyKey}` : action.id);

  return `
    <button class="action-card ${rank ? `action-rank rank-${rank}` : ''}" data-action="${action.id}"${dutyKey ? ` data-duty-type="${dutyKey}"` : ''} aria-label="${action.title}">
      <span class="action-icon" aria-hidden="true">${action.icon}</span>
      <span class="action-main">
        <span class="action-title">${action.title}</span>
        <span class="action-desc">${action.desc}</span>
        <span class="action-chips">${chips.join('')}</span>
      </span>
      <span class="action-side">
        <span class="action-time">🕒 ${fmtDuration(activityDurationMs(action))}</span>
        <span class="action-energy">⚡ ${action.energy}</span>
        <span class="action-status"></span>
      </span>
      <span class="cd-line" aria-hidden="true"></span>
    </button>
  `;
}

function sideCardHtml(side) {
  const chips = [
    `<span>+${side.xp[0]}–${side.xp[1]} XP</span>`,
    ...actionRewardChips(side)
  ];
  const rank = actionRank(side.id);

  return `
    <button class="action-card side-card ${rank ? `action-rank rank-${rank}` : ''}" data-side-action="${side.id}" aria-label="${side.title}">
      <span class="action-icon" aria-hidden="true">${side.icon}</span>
      <span class="action-main">
        <span class="action-title">${side.title}</span>
        <span class="action-desc">${side.desc}</span>
        <span class="action-chips">${chips.join('')}</span>
      </span>
      <span class="action-side">
        <span class="action-time">⏱ ${fmtSideDuration(sideDurationMs(side))}</span>
        <span class="action-energy">⚡ ${side.energy}</span>
        <span class="action-status"></span>
      </span>
      <span class="cd-line" aria-hidden="true"></span>
    </button>
  `;
}

function renderSideActions() {
  const section = $('#sideActions');
  const grid = $('#sideActionGrid');
  if (!section || !grid) return;
  section.hidden = false;
  grid.innerHTML = SIDE_ACTIONS.map(sideCardHtml).join('');
  updateSideActionStates();
}

function updateSideActionStates() {
  const grid = $('#sideActionGrid');
  if (!grid) return;
  const now = Date.now();
  const sideActive = sideBusyAction();
  SIDE_ACTIONS.forEach((side) => {
    const running = sideActive?.id === side.id;
    const blocked = Boolean(sideActive) && !running;
    const lowEnergy = state.energy < side.energy;
    grid.querySelectorAll(`[data-side-action="${side.id}"]`).forEach((root) => {
      root.classList.toggle('is-cd', running);
      root.classList.toggle('is-blocked', blocked);
      root.classList.toggle('is-locked', !running && !blocked && lowEnergy);
      const status = $('.action-status', root);
      const line = $('.cd-line', root);
      if (running) {
        const total = sideActive.totalMs || sideDurationMs(side) || 1;
        const remain = Math.max(0, sideActive.until - now);
        status.textContent = `⏱ ${fmtClock(remain)}`;
        line.style.width = `${clamp((1 - remain / total) * 100, 0, 100)}%`;
      } else if (blocked) {
        status.textContent = 'занято';
        line.style.width = '0%';
      } else {
        status.textContent = '';
        line.style.width = '0%';
      }
    });
  });
}

function fillActionGrid(container, actions, dutyKey = null) {
  if (!container) return;

  container.innerHTML = actions.map((action) => {
    if (action.id === 'duty' && dutyKey) return actionCardHtml({ ...actionFor('duty'), ...DUTIES[dutyKey] }, dutyKey);
    return actionCardHtml(actionFor(action.id));
  }).join('');

  actions.forEach((base) => {
    container.querySelectorAll(`[data-action="${base.id}"]`).forEach((root) => {
      const list = cardEls.get(base.id) || [];
      list.push({
        root,
        status: $('.action-status', root),
        line: $('.cd-line', root)
      });
      cardEls.set(base.id, list);
    });
  });
}

function renderActions() {
  cardEls.clear();

  const location = LOCATIONS.find((entry) => entry.id === locationFilter);
  const barracksActions = ACTIONS.filter((action) => action.id !== 'duty' && (!location || location.actions.includes(action.id)))
    .sort((a, b) => activityDurationMs(actionFor(a.id)) - activityDurationMs(actionFor(b.id)));
  fillActionGrid(els.actionGrid, barracksActions);
  renderSideActions();
  const empty = $('#filterEmpty');
  if (empty) empty.hidden = !location || barracksActions.length > 0;
  const grids = { plaz: els.plazGrid, kpp: els.kppGrid, canteen: els.canteenGrid, shop: els.shopGrid, sickbay: els.sickbayGrid, staff: els.staffGrid };
  Object.entries(grids).forEach(([id, grid]) => {
    const location = LOCATIONS.find((entry) => entry.id === id);
    // Наряд есть только там, где он по уставу; пока не выбран — показываем варианты.
    const hasDuty = location.duties.length > 0;
    const decided = state.duty?.picked && state.duty?.date === gameDayKey();
    const dutyHere = hasDuty && (!decided || location.duties[0] === dutyType());
    fillActionGrid(grid, ACTIONS.filter((action) => location.actions.includes(action.id) || (action.id === 'duty' && dutyHere)), dutyHere ? location.duties[0] : null);
  });

  updateActionStates();
  updateDutyStatuses();
}

function updateActionStates() {
  const now = Date.now();
  const levelIdx = rankIndexFor(state.xp);

  ACTIONS.forEach((base) => {
    const action = actionFor(base.id);
    const refs = cardEls.get(base.id) || [];
    if (!refs.length) return;

    const requiredLevel = ACTION_LEVELS[base.id] || 0;
    const periodOk = levelIdx >= requiredLevel;
    const remain = (state.cooldowns[base.id] || 0) - now;
    const blocker = busyBlockerFor(base.id);
    const lowEnergy = state.energy < action.energy;
    const cooldownMs = (base.cooldownHours || base.hours) * HOUR_MS;

    refs.forEach((ref) => {
      ref.root.classList.toggle('is-period-locked', !periodOk);
      ref.root.classList.toggle('is-cd', periodOk && remain > 0);
      ref.root.classList.toggle('is-locked', periodOk && remain <= 0 && !blocker && lowEnergy);
      ref.root.classList.toggle('is-blocked', periodOk && remain <= 0 && Boolean(blocker));

      if (!periodOk) {
        ref.status.textContent = `🔒 ${RANKS[requiredLevel].title}`;
        ref.line.style.width = '0%';
      } else if (remain > 0) {
        ref.status.textContent = blocker?.id === base.id ? 'выполняется' : `⏱ ${fmtDuration(remain)}`;
        ref.line.style.width = `${clamp((1 - remain / cooldownMs) * 100, 0, 100)}%`;
      } else if (blocker) {
        ref.status.textContent = blocker.id === base.id ? 'выполняется' : 'занято';
        ref.line.style.width = '0%';
      } else {
        ref.status.textContent = '';
        ref.line.style.width = '0%';
      }
    });
  });
  updateSideActionStates();
}

/* ---------- xp / level ---------- */

function applyRankPromotion(from, to) {
  const gained = to - from;
  state.maxEnergy += 10 * gained;
  state.energy = Math.min(state.maxEnergy, state.energy + 15 * gained);
  state.maxHp += 5 * gained;
  state.hp = Math.min(state.maxHp, state.hp + 10 * gained);

  const rank = RANKS[to];
  pushLog({
    icon: '🎖️',
    text: `Новый уровень — ${rank.title}!`,
    gains: [`+${10 * gained} ⚡ макс.`, `+${5 * gained} ❤️ макс.`],
    type: 'level'
  });

  openModal((el) => renderLevelSheet(el, rank, gained));
  playSound('level');
  haptic('success');
}

// Недельный сезон: ключ считается в rules/time.js, здесь только состояние.
function ensureSeason(now = Date.now()) {
  const key = Rules.seasonKey(now);
  if (!state.season || state.season.key !== key) state.season = { key, xp: 0 };
  return state.season;
}

function addXp(amount) {
  if (!amount) return;

  const before = rankIndexFor(state.xp, state.contract);
  state.xp = Math.max(0, state.xp + amount);
  if (amount > 0) ensureSeason().xp += amount;
  const after = rankIndexFor(state.xp, state.contract);

  if (after <= before) return;
  applyRankPromotion(before, after);
  // Обновляем карточки: изменились доступ и время начальных занятий.
  renderActions();
  renderDutyPicker();
}

/* ---------- events ---------- */

function triggerEvent() {
  const ev = pick(EVENTS);
  const now = Date.now();
  if (ev.energy < 0 && state.energy >= state.maxEnergy) state.lastEnergyAt = now;
  if (ev.hp < 0 && state.hp >= state.maxHp) state.lastHpAt = now;
  const gains = [];
  let bad = false;

  if (ev.money) {
    state.money = Math.max(0, state.money + ev.money);
    if (ev.money > 0) state.stats.totalEarned = (state.stats.totalEarned || 0) + ev.money;
    gains.push(`${ev.money > 0 ? '+' : ''}${fmt(ev.money)} ₽`);
  }
  if (ev.xp) {
    addXp(ev.xp);
    gains.push(`${ev.xp > 0 ? '+' : ''}${ev.xp} XP`);
  }
  if (ev.hp) {
    state.hp = clamp(state.hp + ev.hp, 0, state.maxHp);
    gains.push(`${ev.hp > 0 ? '+' : ''}${ev.hp} ❤️`);
    if (ev.hp < 0) bad = true;
  }
  if (ev.energy) {
    state.energy = clamp(state.energy + ev.energy, 0, state.maxEnergy);
    gains.push(`${ev.energy > 0 ? '+' : ''}${ev.energy} ⚡`);
    if (ev.energy < 0) bad = true;
  }
  if (ev.morale) {
    state.morale = clamp(state.morale + ev.morale, 0, 100);
    gains.push(`${ev.morale > 0 ? '+' : ''}${ev.morale} 🔥`);
    if (ev.morale < 0) bad = true;
  }

  state.stats.events = (state.stats.events || 0) + 1;

  pushLog({
    icon: ev.icon,
    text: `${ev.title}. ${ev.text}`,
    gains,
    type: bad ? 'bad' : 'good'
  });

  return { ev, gains, bad };
}

/* ---------- action execution ---------- */

function doSideAction(id) {
  const side = SIDE_ACTIONS.find((entry) => entry.id === id);
  if (!side) return;

  if (state.sideBusy?.id && state.sideBusy.until <= Date.now()) finishSideAction();

  const activeSide = sideBusyAction();
  if (activeSide) {
    const cooling = !state.sideBusy?.reward;
    toast(cooling ? '⏳ Секунду — кнопка остывает' : `⏳ Сначала закончите: ${activeSide.title.toLowerCase()}`, 'info');
    haptic('error');
    return;
  }

  if (state.energy < side.energy) {
    toast('⚡ Не хватает энергии — отдохни или загляни в столовую', 'bad');
    haptic('error');
    return;
  }

  const now = Date.now();
  if (side.energy && state.energy >= state.maxEnergy) state.lastEnergyAt = now;
  state.energy -= side.energy;

  // Награда выдаётся сразу: ставим уже готовое дело и тут же его закрываем.
  state.sideBusy = {
    id,
    title: side.title,
    icon: side.icon,
    startedAt: now,
    until: now,
    reward: {
      xpGain: rand(side.xp[0], side.xp[1]),
      moneyGain: side.money ? rand(side.money[0], side.money[1]) : 0,
      moraleGain: side.morale || 0,
      hpGain: side.hp || 0,
      flavor: pick(side.flavor)
    }
  };
  finishSideAction();

  // Короткий откат, чтобы нельзя было зажать кнопку.
  state.sideBusy = {
    id,
    title: side.title,
    icon: side.icon,
    startedAt: now,
    until: now + SIDE_COOLDOWN_MS,
    totalMs: SIDE_COOLDOWN_MS,
    reward: null
  };

  // Тик может прийти на миллисекунду раньше — снимаем откат отдельным таймером.
  window.setTimeout(() => {
    if (state.sideBusy?.id === id && !state.sideBusy.reward) finishSideAction();
  }, SIDE_COOLDOWN_MS + 40);

  renderAll();
  save();
}

function finishSideAction() {
  const done = Rules.completeSideAction(state, Date.now(), SIDE_ACTIONS);
  if (!done) return;

  state.sideBusy = done.busy;
  if (done.clearOnly) {
    renderAll();
    save();
    return;
  }

  state.money = done.bookkeeping.money;
  state.stats = done.bookkeeping.stats;
  if (done.moneyGain) dailyAdd('earn', done.moneyGain);
  state.morale = done.bookkeeping.morale;
  state.hp = done.bookkeeping.hp;

  const gains = [];
  if (done.moneyGain) gains.push(`+${fmt(done.moneyGain)} ₽`);
  if (done.moraleGain) gains.push(`+${done.moraleGain} 🔥`);
  if (done.hpGain) gains.push(`+${done.hpGain} ❤️`);
  gains.unshift(`+${done.xpGain} XP`);
  dailyAdd('side', 1);

  addXp(done.xpGain);
  renderActions();
  checkAchievements();
  pushLog({
    icon: done.icon,
    text: done.reward.flavor || `${done.title}: готово.`,
    gains,
    type: 'good'
  });

  renderAll();
  save();
  haptic('success');
  playSound('success');
  toast(`${done.icon} ${done.title} выполнено · ${gains.join(' · ')}`, 'good');
}

function doAction(id) {
  const base = ACTIONS.find((a) => a.id === id);
  if (!base) return;
  const action = actionFor(id);
  const now = Date.now();

  const requiredLevel = ACTION_LEVELS[id] || 0;
  if (rankIndexFor(state.xp) < requiredLevel) {
    toast(`🔒 Откроется на уровне ${RANKS[requiredLevel].title}`, 'info');
    haptic('error');
    return;
  }

  const remain = (state.cooldowns[id] || 0) - now;
  if (remain > 0) {
    toast(`⏱ Ещё ${fmtDuration(remain)} — рано`, 'info');
    return;
  }

  const blocker = busyAction();
  if (blocker) {
    toast(`⛔ Сначала закончите: ${blocker.title.toLowerCase()}`, 'info');
    haptic('error');
    return;
  }

  if (state.energy < action.energy) {
    toast('⚡ Не хватает энергии — отдохни или загляни в столовую', 'bad');
    haptic('error');
    return;
  }

  // Здоровье расходуется при начале, как и энергия; награды — по завершении.
  const healthCost = ACTION_HEALTH_COST[id] || 0;
  if (healthCost && state.hp <= healthCost) {
    toast(`❤️ Нужно больше ${healthCost} здоровья`, 'bad');
    return;
  }

  if (state.energy >= state.maxEnergy) state.lastEnergyAt = now;
  state.energy -= action.energy;
  if (healthCost) {
    if (state.hp >= state.maxHp) state.lastHpAt = now;
    state.hp -= healthCost;
  }

  const { xpGain, moneyGain, moraleGain } = Rules.rollReward(action, { morale: state.morale, hp: state.hp });
  if (base.cooldownHours) state.cooldowns[id] = now + base.cooldownHours * HOUR_MS;

  const durationMs = activityDurationMs(action);
  state.busy = {
    id,
    title: action.title,
    icon: action.icon,
    startedAt: now,
    totalMs: durationMs,
    dutyType: action.duty ? dutyType() : null,
    until: now + durationMs,
    rewardVersion: 1,
    reward: { xpGain, moneyGain, moraleGain, hours: action.hours, flavor: pick(action.flavor), icon: action.icon, title: action.title, duty: Boolean(action.duty) }
  };
  renderAll();
  save();
  haptic('success');
  playSound('success');

  toast(`${action.icon} ${action.title} начато`, 'info');
}

