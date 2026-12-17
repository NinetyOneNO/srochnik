/* День: задания, награда входа, инвентарь, стрик, сброс дня. */
'use strict';

/* ---------- daily render ---------- */

function rewardParts(reward) {
  const parts = [];
  if (reward.money) parts.push(`+${fmt(reward.money)} ₽`);
  if (reward.xp) parts.push(`+${reward.xp} XP`);
  if (reward.morale) parts.push(`+${reward.morale} 🔥`);
  if (reward.hp) parts.push(`+${reward.hp} ❤️`);
  if (reward.energy) parts.push(`+${reward.energy} ⚡`);
  if (reward.item) {
    const item = SHOP.find((entry) => entry.id === reward.item);
    if (item) parts.push(`${item.icon} ${item.name} ×${reward.count || 1}`);
  }
  return parts;
}

function renderDaily() {
  updateDailyTimer();
  els.dailyList.innerHTML = currentDailyTasks().map((task) => {
    const done = Boolean(state.daily.done[task.id]);
    const raw = state.daily.progress[task.key] || 0;
    const prog = Math.min(raw, task.goal);
    const pct = clamp((prog / task.goal) * 100, 0, 100);

    return `
      <li class="daily ${done ? 'is-done' : ''}">
        <span class="daily-check" aria-hidden="true">${done ? '✓' : ''}</span>
        <div class="daily-main">
          <div class="daily-top">
            <span class="daily-title">${task.icon} ${task.title}</span>
            <span class="daily-reward">${task.xp ? `+${task.xp[0]}–${task.xp[1]} XP · ${task.difficulty}` : rewardParts(task.reward).join(' · ')}</span>
          </div>
          <div class="bar tiny"><i style="width:${pct}%"></i></div>
          <div class="daily-progress">${done ? 'выполнено' : `${prog} / ${task.goal}${task.unit ? ' ' + task.unit : ''}`}</div>
        </div>
      </li>
    `;
  }).join('');
}

function updateDailyTimer() {
  const timer = $('#dailyTimer');
  if (!timer) return;
  const elapsed = Math.max(0, Date.now() - state.startedAt);
  const hours = Math.ceil((DAY_MS - elapsed % DAY_MS) / HOUR_MS);
  timer.textContent = `До обновления: ${hours} ч`;
}

function applyReward(reward) {
  if (reward.money) {
    state.money += reward.money;
    state.stats.totalEarned = (state.stats.totalEarned || 0) + reward.money;
  }
  if (reward.morale) state.morale = clamp(state.morale + reward.morale, 0, 100);
  if (reward.hp) state.hp = clamp(state.hp + reward.hp, 0, state.maxHp);
  if (reward.energy) state.energy = clamp(state.energy + reward.energy, 0, state.maxEnergy);
  if (reward.xp) addXp(reward.xp);
}

// Календарь выдаётся раз в календарный день, предметы хранятся до использования.
function renderLoginCalendar() {
  const root = $('#loginCalendar');
  const button = $('#claimLoginReward');
  if (!root || !button) return;
  const progress = state.loginRewards.count || 0;
  const claimed = state.loginRewards.lastClaimDate === todayKey();
  const index = (claimed ? Math.max(0, progress - 1) : progress) % LOGIN_REWARDS.length;
  root.innerHTML = `<p>Входов подряд: ${state.streak.count}</p><div class="login-calendar">${LOGIN_REWARDS.map((reward, i) => {
    const item = SHOP.find((entry) => entry.id === reward.item);
    const label = [reward.money ? `${reward.money} ₽` : '', reward.xp ? `${reward.xp} XP` : '', item ? `${item.icon} ×${reward.count}` : ''].filter(Boolean).join(' · ');
    const done = i < index || (i === index && claimed);
    return `<div class="login-day ${i === index ? 'is-current' : ''} ${done ? 'is-claimed' : ''}"><b>Награда ${i + 1}${done ? ' ✓' : ''}</b><span>${label}</span></div>`;
  }).join('')}</div>`;
  button.disabled = claimed;
  button.classList.toggle('is-claimed', claimed);
  button.textContent = claimed ? 'Сегодня получено' : 'Забрать награду';
}

let inventoryTab = 'consumable';
const inventoryFilters = new Set();
function inventoryCategory(item) {
  if (item.id === 'medkit' || item.id === 'locker') return 'health';
  if (['pie', 'choco', 'energy'].includes(item.id)) return 'food';
  if (['laces', 'watch', 'planner'].includes(item.id)) return 'speed';
  return 'comfort';
}
function renderInventory() {
  const root = $('#inventoryList');
  const filters = $('#inventoryFilters');
  if (!root || !filters) return;
  const categories = inventoryTab === 'consumable'
    ? [['food', '🥟 Еда и напитки'], ['health', '❤️ Здоровье']]
    : [['health', '❤️ Здоровье'], ['speed', '⚡ Скорость'], ['comfort', '🛏️ Быт']];
  filters.innerHTML = categories.map(([id, label]) => `<button type="button" data-inventory-filter="${id}" class="${inventoryFilters.has(id) ? 'is-active' : ''}" aria-pressed="${inventoryFilters.has(id)}">${label}</button>`).join('');
  $$('#inventoryTabs [data-inventory-tab]').forEach((button) => button.classList.toggle('is-active', button.dataset.inventoryTab === inventoryTab));
  const items = SHOP.filter((item) => {
    const count = inventoryTab === 'consumable' ? state.inventory[item.id] : state.purchases[item.id];
    return (inventoryTab === 'consumable' ? item.temporary : item.permanent) && count > 0 && (!inventoryFilters.size || inventoryFilters.has(inventoryCategory(item)));
  });
  root.innerHTML = items.length ? items.map((item) => {
    const count = inventoryTab === 'consumable' ? state.inventory[item.id] : state.purchases[item.id];
    return `<div class="inventory-row"><span>${item.icon} <b>${item.name}</b><small>${item.desc} · ${count}${item.permanent && item.max ? `/${item.max}` : ' шт.'}</small></span>${item.temporary ? `<button class="care-btn" data-use-item="${item.id}">Использовать</button>` : '<span class="inventory-owned">Активно</span>'}</div>`;
  }).join('') : '<p class="inventory-empty">Здесь пока нет предметов.</p>';
}

function claimLoginReward() {
  if (state.loginRewards.lastClaimDate === todayKey()) return;
  const reward = LOGIN_REWARDS[(state.loginRewards.count || 0) % LOGIN_REWARDS.length];
  state.loginRewards.lastClaimDate = todayKey();
  state.loginRewards.count = (state.loginRewards.count || 0) + 1;
  if (reward.item) state.inventory[reward.item] = (state.inventory[reward.item] || 0) + reward.count;
  applyReward(reward);
  pushLog({ icon: '🎁', text: 'Ежедневная награда получена', gains: rewardParts(reward), type: 'good' });
  checkAchievements(); renderAll(); save(); toast('🎁 Награда получена', 'good');
}

function useInventoryItem(id) {
  const item = SHOP.find((entry) => entry.id === id && entry.temporary);
  if (!item || !(state.inventory[id] > 0)) return;
  if (item.blocked && item.blocked()) { toast(item.fullMsg || 'Сейчас это не нужно', 'info'); return; }
  if (state.energy >= state.maxEnergy) state.lastEnergyAt = Date.now();
  if (state.hp >= state.maxHp) state.lastHpAt = Date.now();
  state.inventory[id] -= 1;
  item.apply();
  checkAchievements();
  renderAll(); save();
  toast(`${item.icon} ${item.name} использован`, 'good');
}

function renderLevelsSheet(el) {
  const current = rankIndexFor(state.xp);
  el.innerHTML = `<h3 class="sheet-title">Уровни и бонусы</h3><p class="sheet-text">Бонусы сокращают время начальных занятий и не суммируются между уровнями.</p><div class="level-list">${RANKS.slice(0, current + 2).map((rank, i) => `<div class="level-row ${i === current ? 'is-current' : ''}"><b>${rank.title}${i === current ? ' · текущий' : i > current ? ' · следующий' : ''}</b><span>${LEVEL_BONUSES[i] ? `Начальные занятия на ${Math.round(LEVEL_BONUSES[i] * 100)}% быстрее` : 'Базовая скорость'}${i ? ' · +10 к максимуму энергии и +5 к максимуму здоровья' : ''}${i === 3 ? ' · доступ к помощи и караулу' : i === 4 ? ' · доступ к обучению молодых' : i === 5 ? ' · доступ к аккорду' : ''}</span></div>`).join('')}</div><button class="btn btn-primary" data-close>Закрыть</button>`;
  $$('.level-row', el).forEach((row, i) => { row.dataset.rank = RANKS[i].title; });
}

function dailyAdd(key, amount) {
  if (!amount) return;
  state.daily.progress[key] = (state.daily.progress[key] || 0) + amount;
  checkDailyTasks();
}

function checkDailyTasks() {
  let completed = false;

  currentDailyTasks().forEach((task) => {
    if (state.daily.done[task.id]) return;
    if ((state.daily.progress[task.key] || 0) < task.goal) return;

    state.daily.done[task.id] = true;
    const reward = task.xp ? { xp: rand(task.xp[0], task.xp[1]) } : task.reward;
    applyReward(reward);
    completed = true;

    pushLog({
      icon: '✅',
      text: `Задание дня: ${task.title}`,
      gains: rewardParts(reward),
      type: 'level'
    });
    toast(`✅ Задание дня выполнено: ${task.title}`, 'good');
  });

  if (completed) {
    haptic('success');
    renderDaily();
    renderHero();
  }
}

function assignDailyDuty() {
  const current = state.duty?.type;
  const type = DUTIES[current] ? current : 'kitchen';
  state.duty = { date: gameDayKey(), type, picked: false };
  // Новый день — снова можно выбрать любой наряд.
  if (document.getElementById('plazGrid')) renderActions();
}

function updateStreak() {
  const today = todayKey();
  if (state.streak.lastDate === today) {
    // Серия не рвётся, но после сброса счётчик должен начинаться с одного дня.
    if ((Number(state.streak.count) || 0) < 1) {
      state.streak.count = 1;
      return true;
    }
    return false;
  }
  if (state.streak.lastDate === yesterdayKey()) state.streak.count += 1;
  else state.streak.count = 1;
  state.streak.lastDate = today;

  const milestone = STREAK_MILESTONES[state.streak.count];
  if (!milestone) return true;

  applyReward(milestone.reward);
  pushLog({
    icon: milestone.icon,
    text: `Стрик входов: ${state.streak.count} ${plural(state.streak.count, 'день', 'дня', 'дней')} подряд!`,
    gains: rewardParts(milestone.reward),
    type: 'level'
  });
  toast(`${milestone.icon} ${state.streak.count} ${plural(state.streak.count, 'день', 'дня', 'дней')} подряд — награда!`, 'good');
  return true;
}

function checkDailyReset(notify = true) {
  const today = gameDayKey();
  let changed = false;

  if (state.package.date !== today && (!state.package.sentAt || state.package.claimed)) {
    state.package = { date: today, sentAt: 0, readyAt: 0, claimed: false };
    changed = true;
  }
  if (state.sickbay.date !== today) {
    state.sickbay = { date: today, used: false };
    changed = true;
  }
  if (state.visitedDate !== today) {
    state.visitedDate = today;
    state.visitedToday = false;
    changed = true;
  }
  if (state.duty.date !== today) {
    assignDailyDuty();
    changed = true;
  }
  if (state.daily.date !== today) {
    state.daily = {
      date: today,
      tasks: dailyTasksFor(today, rankIndexFor(state.xp)).map((task) => task.id),
      progress: { hours: 0, earn: 0, call: 0, side: 0, main: 0, duty: 0 },
      done: {}
    };
    const kettle = state.purchases?.kettle || 0;
    if (kettle > 0) state.morale = clamp(state.morale + 6 * kettle, 0, 100);
    changed = true;
    if (notify) {
      toast('🌅 Новый игровой день — задания обновились', 'info');
      notifyPlayer('Новый игровой день', 'Задания обновились.');
    }
  }

  if (updateStreak()) changed = true;

  if (changed) {
    renderDaily();
    renderLoginCalendar();
    renderShopPanel();
    renderCare();
    renderKppCare();
    renderQuest();
    renderDutyPicker();
    renderActions();
    renderHero();
    save();
  }
  return changed;
}

