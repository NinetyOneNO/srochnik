/* Рендеры экранов: боец, день, быт, магазин, журнал, карта, штаб, альбом. */
'use strict';

/* ---------- DOM ---------- */

const els = {
  heroName: $('#heroName'),
  rankBadge: $('#rankBadge'),
  lvlChip: $('#lvlChip'),
  rankBadgeTop: $('#rankBadgeTop'),
  lvlChipTop: $('#lvlChipTop'),
  xpLabel: $('#xpLabel'),
  xpBar: $('#xpBar'),
  hpVal: $('#hpVal'),
  hpBar: $('#hpBar'),
  hpHint: $('#hpHint'),
  energyVal: $('#energyVal'),
  energyBar: $('#energyBar'),
  moraleVal: $('#moraleVal'),
  moraleBar: $('#moraleBar'),
  moraleHint: $('#moraleHint'),
  statusText: $('#statusText'),
  statusTime: $('#statusTime'),
  statusDetails: $('#statusDetails'),
  statusProgress: $('#statusProgress'),
  activityDock: $('#activityDock'),
  soundToggle: $('#soundToggle'),
  notifyToggle: $('#notifyToggle'),
  tgNotifyPackage: $('#tgNotifyPackage'),
  tgNotifyAction: $('#tgNotifyAction'),
  tgNotifyEnergy: $('#tgNotifyEnergy'),
  tgBotLink: $('#tgBotLink'),
  tutorial: $('#tutorial'),
  tutorialCount: $('#tutorialCount'),
  tutorialEmoji: $('#tutorialEmoji'),
  tutorialTitle: $('#tutorialTitle'),
  tutorialText: $('#tutorialText'),
  tutorialDots: $('#tutorialDots'),
  tutorialNext: $('#tutorialNext'),
  daysLeft: $('#daysLeft'),
  dutyCount: $('#dutyCount'),
  periodMeta: $('#periodMeta'),
  streakMeta: $('#streakMeta'),
  moneyTop: $('#moneyTop'),
  topName: $('#topName'),
  topLevel: $('#topLevel'),
  profileTop: $('#profileTop'),
  editNameBtn: $('#editNameBtn'),
  avatarBtn: $('#avatarBtn'),
  avatarMedia: $('#avatarMedia'),
  topAvatar: $('#topAvatar'),
  avatarInput: $('#avatarInput'),
  shopMoney: $('#shopMoney'),
  shopTrips: $('#shopTrips'),
  shopSpeed: $('#shopSpeed'),
  shopList: $('#shopList'),
  shopNote: $('#shopNote'),
  dailyList: $('#dailyList'),
  careList: $('#careList'),
  kppCareList: $('#kppCareList'),
  healthList: $('#healthList'),
  questBody: $('#questBody'),
  questCounter: $('#questCounter'),
  dutyPicker: $('#dutyPicker'),
  staffPosition: $('#staffPosition'),
  staffAch: $('#staffAch'),
  leaderboardBtn: $('#leaderboardBtn'),
  achievementsBtn: $('#achievementsBtn'),
  demobAlbumBtn: $('#demobAlbumBtn'),
  actionGrid: $('#actionGrid'),
  plazGrid: $('#plazGrid'),
  kppGrid: $('#kppGrid'),
  canteenGrid: $('#canteenGrid'),
  shopGrid: $('#shopGrid'),
  sickbayGrid: $('#sickbayGrid'),
  staffGrid: $('#staffGrid'),
  canteenMenu: $('#canteenMenu'),
  canteenMoney: $('#canteenMoney'),
  mapStage: $('#mapStage'),
  mapDay: $('#mapDay'),
  mapCentral: $('.map-node-center'),
  mapCentralNote: $('#mapCentralNote'),
  mapStatusPlaz: $('#mapStatusPlaz'),
  mapStatusKpp: $('#mapStatusKpp'),
  mapStatusCanteen: $('#mapStatusCanteen'),
  mapStatusShop: $('#mapStatusShop'),
  mapStatusSickbay: $('#mapStatusSickbay'),
  mapStatusStaff: $('#mapStatusStaff'),
  log: $('#log'),
  quote: $('#quote'),
  toasts: $('#toasts'),
  modal: $('#modal'),
  sheet: $('#sheet'),
  demob: $('#demob'),
  demobConfetti: $('#demobConfetti'),
  demobText: $('#demobText'),
  demobStats: $('#demobStats')
};

const cardEls = new Map();

/* ---------- hero render ---------- */

function updateHpHint() {
  if (!els.hpHint) return;
  if (state.hp >= state.maxHp) {
    els.hpHint.textContent = 'полностью восстановлено';
  } else {
    const missing = Math.max(0, Math.ceil(state.maxHp - state.hp));
    const wait = Math.max(0, state.lastHpAt + missing * HP_MS - Date.now());
    const timer = `Полное восстановление — ${fmtClock(wait)}`;
    els.hpHint.textContent = state.hp < 25 ? `❕ ${timer}` : timer;
  }
  els.hpHint.classList.toggle('is-alert', state.hp < 25);
  els.hpHint.title = state.hp < 25 ? 'Доход снижен из-за низкого здоровья' : '';
}

let renderedAvatar = null;

function renderAvatar(force = false) {
  if (!force && renderedAvatar === state.avatar) return;
  renderedAvatar = state.avatar;
  // В разметку попадает только проверенный data:image — даже если сейв правили руками.
  const source = safeAvatar(state.avatar);
  const markup = source
    ? `<img src="${source}" alt="" draggable="false" />`
    : '🪖';
  if (els.avatarMedia) els.avatarMedia.innerHTML = markup;
  if (els.topAvatar) els.topAvatar.innerHTML = markup;
  els.avatarBtn?.classList.toggle('has-photo', Boolean(source));
}

function renderHero() {
  renderAvatar();
  const r = rankProgress();
  els.heroName.textContent = state.name;
  els.rankBadge.textContent = `Ранг ${r.rank.title}`;
  els.rankBadge.dataset.rank = r.rank.title;
  const periodText = '';
  if (els.lvlChip) els.lvlChip.textContent = periodText;
  if (els.rankBadgeTop) els.rankBadgeTop.textContent = `Уровень ${r.rank.title}`;
  if (els.lvlChipTop) els.lvlChipTop.textContent = periodText;

  if (r.capped) {
    els.xpLabel.textContent = `${r.into} XP до S`;
  } else if (r.next) {
    els.xpLabel.textContent = `${r.into} / ${r.span} XP`;
  } else {
    els.xpLabel.textContent = 'S · максимум';
  }
  els.xpBar.style.width = `${r.pct}%`;

  els.hpVal.textContent = Math.round(state.hp);
  els.hpBar.style.width = `${clamp((state.hp / state.maxHp) * 100, 0, 100)}%`;
  updateHpHint();

  els.energyVal.textContent = `${Math.round(state.energy)}/${state.maxEnergy}`;
  els.energyBar.style.width = `${clamp((state.energy / state.maxEnergy) * 100, 0, 100)}%`;

  els.moraleVal.textContent = Math.round(state.morale);
  els.moraleBar.style.width = `${clamp(state.morale, 0, 100)}%`;
  els.moraleHint.textContent = `доход ×${(0.85 + (state.morale / 100) * 0.3).toFixed(2)}`;

  const days = daysUntilDemob();
  if (els.daysLeft) els.daysLeft.textContent = days === 0 ? 'дембель! 😎' : `${days} ${plural(days, 'день', 'дня', 'дней')}`;
  els.dutyCount.textContent = fmt(state.stats.duties);
  if (els.streakMeta) els.streakMeta.textContent = `${state.streak?.count || 0} ${plural(state.streak?.count || 0, 'день', 'дня', 'дней')}`;
  els.moneyTop.textContent = rub(state.money);
  if (els.topName) els.topName.textContent = state.name;
  if (els.topLevel) { els.topLevel.textContent = r.rank.title; els.topLevel.dataset.rank = r.rank.title; }
  const buffs = $('#heroBuffs');
  if (buffs) buffs.innerHTML = `<div class="hero-buffs-title">Бонус</div><div class="hero-buffs-grid"><div><span>Начальные занятия</span><b>−${Math.round(LEVEL_BONUSES[r.idx] * 100)}% времени</b></div><div><span>Скорость от улучшений</span><b>+${Math.round(activitySpeedBonus() * 100)}%</b></div></div>`;
}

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
  if (state.streak.lastDate === today) return false;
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

/* ---------- быт: посылка, санчасть, увольнительная ---------- */

function packageState() {
  const p = state.package;
  if (!p.sentAt) return 'idle';
  if (p.claimed) return 'claimed';
  if (Date.now() >= p.readyAt) return 'ready';
  return 'onway';
}

function careItems() {
  const pkg = packageState();
  const items = [];

  if (pkg === 'idle') {
    items.push({
      id: 'package-send',
      icon: '📦',
      title: 'Посылка из дома',
      desc: 'Отправить запрос маме — посылка придёт через 2 часа',
      btn: 'Отправить',
      action: 'sendPackage'
    });
  } else if (pkg === 'onway') {
    items.push({
      id: 'package-wait',
      icon: '🚚',
      title: 'Посылка в пути',
      desc: `Мама уже собирает · осталось ${fmtDuration(state.package.readyAt - Date.now())}`,
      btn: 'в пути',
      disabled: true
    });
  } else if (pkg === 'ready') {
    items.push({
      id: 'package-ready',
      icon: '📦',
      title: 'Посылка из дома',
      desc: 'Печенье, носки и записка «Кушай»',
      btn: 'Забрать',
      action: 'claimPackage'
    });
  } else {
    items.push({
      id: 'package-done',
      icon: '✅',
      title: 'Посылка из дома',
      desc: 'Сегодня уже получена. Мама — лучшая.',
      btn: 'получено',
      disabled: true
    });
  }

  if (!state.sickbay.used) {
    const fullHp = state.hp >= state.maxHp;
    items.push({
      id: 'sickbay',
      icon: '🏥',
      title: 'Санчасть',
      desc: fullHp
        ? 'Здоровье в порядке — лечиться не нужно.'
        : 'Перевязка и таблетка: +40 ❤️, но −3 🔥. Раз в день.',
      btn: fullHp ? 'здоров' : 'Сходить',
      action: fullHp ? undefined : 'useSickbay',
      disabled: fullHp
    });
  } else {
    items.push({
      id: 'sickbay',
      icon: '🏥',
      title: 'Санчасть',
      desc: 'Медсестра сказала: «Здоров, иди служи».',
      btn: 'закрыто',
      disabled: true
    });
  }

  return items;
}

function kppItems() {
  const items = [];
  const leaveLeft = state.leaveAt - Date.now();
  if (leaveLeft > 0) {
    items.push({
      id: 'leave',
      icon: '🚌',
      title: 'Увольнительная',
      desc: `Следующая через ${fmtDuration(leaveLeft)}`,
      btn: 'недоступно',
      disabled: true
    });
  } else {
    items.push({
      id: 'leave',
      icon: '🚌',
      title: 'Увольнительная',
      desc: 'Город, шаурма и полная ⚡. День службы не пропускается.',
      btn: 'Пойти',
      action: 'takeLeave'
    });
  }

  items.push({ id: 'visit', icon: '🚶', title: 'Посещения', desc: 'Поднять боевой дух встречей с близкими. Раз в игровой день.', btn: state.visitedToday ? 'получено' : 'Посетить', action: state.visitedToday ? undefined : 'visit', disabled: Boolean(state.visitedToday) });
  return items;
}

function renderCare() {
  if (!els.careList) return;
  els.careList.innerHTML = careItems().filter((item) => item.id === 'sickbay').map((item) => `
    <li class="care-item ${item.disabled ? 'is-disabled' : ''}">
      <span class="care-icon" aria-hidden="true">${item.icon}</span>
      <div class="care-main">
        <b>${item.title}</b>
        <span>${item.desc}</span>
      </div>
      <button class="care-btn" ${item.action ? `data-care="${item.action}"` : ''} ${item.disabled ? 'disabled' : ''}>${item.btn}</button>
    </li>
  `).join('');
}

function renderKppCare() {
  if (!els.kppCareList) return;
  els.kppCareList.innerHTML = [...careItems().filter((item) => item.id.startsWith('package-')), ...kppItems()].map(careItemHtml).join('');
}

function careItemHtml(item) {
  return `<li class="care-item ${item.disabled ? 'is-disabled' : ''}"><span class="care-icon" aria-hidden="true">${item.icon}</span><div class="care-main"><b>${item.title}</b><span>${item.desc}</span></div><button class="care-btn" ${item.action ? `data-care="${item.action}"` : ''} ${item.disabled ? 'disabled' : ''}>${item.btn}</button></li>`;
}

function sendPackage() {
  if (state.package.sentAt) return;
  const now = Date.now();
  state.package.sentAt = now;
  state.package.readyAt = now + PACKAGE_DELAY_MS;
  state.package.claimed = false;

  pushLog({
    icon: '📮',
    text: 'Запрос на посылку отправлен. Мама уже собирает гостинцы.',
    gains: [],
    type: 'info'
  });

  renderCare();
  renderKppCare();
  save();
  toast('📮 Запрос отправлен — посылка придёт через 2 часа', 'info');
  haptic('success');
}

function claimPackage() {
  if (packageState() !== 'ready') return;

  state.package.claimed = true;
  state.package.date = gameDayKey();
  state.stats.packages = (state.stats.packages || 0) + 1;
  const energyBefore = state.energy;
  const moraleBefore = state.morale;
  if (state.energy >= state.maxEnergy) state.lastEnergyAt = Date.now();
  applyReward({ energy: 25, morale: 10 });
  const receivedEnergy = state.energy - energyBefore;
  const receivedMorale = state.morale - moraleBefore;

  pushLog({
    icon: '📦',
    text: 'Посылка из дома: печенье, носки и записка «Кушай, сынок».',
    gains: [`+${receivedEnergy} ⚡`, `+${receivedMorale} 🔥`],
    type: 'good'
  });

  checkAchievements();
  renderAll();
  save();
  toast('📦 Посылка получена!', 'good');
  window.setTimeout(() => openModal((el) => {
    el.innerHTML = `<div class="sheet-emoji">🎁</div><h3 class="sheet-title">Содержимое посылки</h3><p class="sheet-text">Получено: +${receivedEnergy} ⚡ энергии и +${receivedMorale} 🔥 боевого духа.${receivedEnergy < 25 || receivedMorale < 10 ? ' Часть награды не поместилась из-за предела характеристик.' : ''}</p><button class="btn btn-primary" data-close>Понятно</button>`;
  }), 2500);
  haptic('success');
}

function useSickbay() {
  if (state.sickbay.used) return;
  if (state.hp >= state.maxHp) {
    toast('❤️ Здоровье и так в порядке — санчасть не нужна', 'info');
    return;
  }
  if (!requireFree()) return;

  state.sickbay.used = true;
  state.hp = Math.min(state.maxHp, state.hp + 40);
  state.morale = clamp(state.morale - 3, 0, 100);

  pushLog({
    icon: '🏥',
    text: 'Санчасть: перевязали, дали таблетку и освобождение от строевой.',
    gains: ['+40 ❤️', '−3 🔥'],
    type: 'good'
  });

  renderAll();
  save();
  toast('🏥 Подлечился в санчасти', 'good');
  haptic('success');
}

function takeLeave() {
  const left = state.leaveAt - Date.now();
  if (left > 0) {
    toast(`🚌 Увольнительная будет через ${fmtDuration(left)}`, 'info');
    return;
  }
  if (!requireFree()) return;

  state.leaveAt = Date.now() + LEAVE_COOLDOWN_MS;
  state.energy = state.maxEnergy;
  state.morale = clamp(state.morale + 25, 0, 100);
  state.stats.leaves = (state.stats.leaves || 0) + 1;

  pushLog({
    icon: '🚌',
    text: 'Увольнительная: город, шаурма и ни одного «равняйсь».',
    gains: ['+25 🔥', '⚡ полная'],
    type: 'good'
  });

  checkAchievements();
  renderAll();
  save();
  toast('🚌 Увольнительная! День службы не пропущен', 'good');
  haptic('success');
}

function visit() {
  if (state.visitedDate !== gameDayKey()) {
    state.visitedDate = gameDayKey();
    state.visitedToday = false;
  }
  if (state.visitedToday) return;
  state.visitedToday = true;
  state.morale = clamp(state.morale + 12, 0, 100);
  pushLog({ icon: '🚶', text: 'Посещения: встретился с близкими.', gains: ['+12 🔥'], type: 'good' });
  checkAchievements();
  renderAll(); save(); toast('🚶 Боевой дух поднят', 'good');
}

/* ---------- квесты прапорщика ---------- */

function currentQuest() {
  return QUESTS[state.quest.index] || null;
}

function renderQuest() {
  if (!els.questBody) return;

  const total = QUESTS.length;
  const idx = state.quest.index;
  if (els.questCounter) els.questCounter.textContent = `${Math.min(idx, total)} / ${total}`;

  if (idx >= total) {
    els.questBody.innerHTML = `
      <div class="quest-done">
        <span aria-hidden="true">🎖️</span>
        <b>Все поручения выполнены</b>
        <small>Прапорщик доволен. Это почти комплимент.</small>
      </div>
    `;
    return;
  }

  const q = QUESTS[idx];
  const ready = q.check();

  els.questBody.innerHTML = `
    <div class="quest-current">
      <span class="quest-icon" aria-hidden="true">${q.icon}</span>
      <div class="quest-main">
        <b>${q.title}</b>
        <span>${q.desc}</span>
        <div class="quest-reward">${rewardParts(q.reward).join(' · ')}</div>
      </div>
    </div>
    <button class="btn ${ready ? 'btn-primary' : 'btn-ghost'}" data-claim-quest ${ready ? '' : 'disabled'}>
      ${ready ? 'Забрать награду' : 'Пока не выполнено'}
    </button>
  `;
}

function claimQuest() {
  const q = currentQuest();
  if (!q || !q.check()) return;

  applyReward(q.reward);
  state.quest.index += 1;

  pushLog({
    icon: q.icon,
    text: `Поручение прапорщика выполнено: ${q.title}`,
    gains: rewardParts(q.reward),
    type: 'level'
  });

  checkAchievements();
  renderAll();
  save();
  toast('🎖️ Поручение выполнено — награда получена', 'good');
  haptic('success');
}

/* ---------- развод на наряд ---------- */

let locationFilter = null;
function renderDutyPicker() {
  if (!els.dutyPicker) return;
  const filters = $('#locationFilters');
  if (filters) filters.innerHTML = LOCATIONS.map((entry) => `<button type="button" data-location-filter="${entry.id}" class="${entry.id === locationFilter ? 'is-active' : ''}" aria-pressed="${entry.id === locationFilter}">${entry.icon} ${entry.title}</button>`).join('');
  renderCurrentDuty();
}

// Показываем сохранённое занятие и его уже зафиксированные награды.
function renderCurrentDuty() {
  if (!els.dutyPicker) return;
  const active = busyAction();
  if (!active) {
    els.dutyPicker.innerHTML = '<div class="duty-label">Текущее занятие</div><div class="duty-value">Свободен</div>';
    return;
  }
  const reward = state.busy.reward;
  const details = reward ? [`${reward.hours} игровых ч`, `+${reward.xpGain} XP`, reward.moneyGain ? `+${reward.moneyGain} ₽` : '', reward.moraleGain ? `${reward.moraleGain > 0 ? '+' : ''}${reward.moraleGain} 🔥` : ''].filter(Boolean).join(' · ') : 'Награда уже начислена';
  const start = Number(state.busy.startedAt) || 0;
  const total = Number(state.busy.totalMs) || (start ? active.until - start : 0);
  const duration = total > 0 ? ` · всего ${fmtDuration(total)}` : '';
  els.dutyPicker.innerHTML = `<div class="duty-label">Текущее занятие</div><div class="duty-value">${escapeHtml(active.icon)} ${escapeHtml(active.title)}</div><div class="duty-note">Осталось ${fmtClock(active.until - Date.now())}${duration}</div><div class="duty-note">${details}${reward ? ' после завершения' : ''}</div>`;
}

// У нарядов общий идентификатор действия, поэтому активный определяется по виду.
function updateDutyStatuses() {
  const active = busyAction();
  const activeDuty = active?.id === 'duty' ? state.duty?.type : null;
  $$('[data-action="duty"]').forEach((card) => {
    const type = card.dataset.dutyType;
    const isActive = Boolean(activeDuty) && (!type || type === activeDuty);
    const status = $('.action-status', card);
    if (!status) return;
    if (isActive) status.textContent = 'выполняется';
    else if (activeDuty && status.textContent === 'выполняется') status.textContent = 'занято';
  });
}

/* ---------- log render ---------- */

function timeLabel(ts) {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

let logHoursShown = 1;
let logWindowEnd = Date.now();

// Храним события за 24 часа; отображаем историю часовыми порциями.
function pruneLog(now = Date.now()) {
  const cutoff = now - LOG_RETENTION_MS;
  const before = state.log.length;
  if (!archiveOldEvents(state.log, now)) return false;
  state.log = state.log.filter((entry) => Number(entry.t) >= cutoff);
  return before !== state.log.length;
}

function renderLogEntry(entry, prepend) {
  const empty = $('.log-empty', els.log);
  if (empty) empty.remove();

  const li = document.createElement('li');
  li.className = `log-item log-${entry.type || 'info'}`;

  const gains = (entry.gains || []).map((g) => `<span>${escapeHtml(String(g))}</span>`).join('');

  li.innerHTML = `
    <span class="log-icon" aria-hidden="true">${escapeHtml(String(entry.icon || '•'))}</span>
    <div class="log-body">
      <p>${escapeHtml(String(entry.text || ''))}</p>
      <div class="log-meta">
        <time>${timeLabel(entry.t)}</time>
        <div class="log-gains">${gains}</div>
      </div>
    </div>
  `;

  if (prepend) els.log.insertBefore(li, els.log.firstChild);
  else els.log.appendChild(li);

}

function renderLog(reset = false) {
  if (reset) { logHoursShown = 1; logWindowEnd = Date.now(); }
  const now = Date.now();
  if (pruneLog(now)) save();
  const cutoff = Math.max(now - LOG_RETENTION_MS, logWindowEnd - logHoursShown * HOUR_MS);
  const visible = state.log.filter((entry) => entry.t >= cutoff);
  const more = $('#logMore');
  els.log.innerHTML = '';
  if (!visible.length) {
    const li = document.createElement('li');
    li.className = 'log-empty';
    li.textContent = 'За выбранное время событий нет.';
    els.log.appendChild(li);
  } else {
    visible.forEach((entry) => renderLogEntry(entry, false));
  }
  if (more) more.hidden = !state.log.some((entry) => entry.t < cutoff);
}

function pushLog({ icon, text, gains = [], type = 'info' }) {
  const entry = { t: Date.now(), icon, text, gains: gains.filter(Boolean), type };
  state.log.unshift(entry);
  pruneLog();
  renderLog();
  save();
}

/* ---------- toast ---------- */

function toast(text, type = 'info') {
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = text;
  els.toasts.appendChild(el);

  window.setTimeout(() => {
    el.classList.add('out');
    window.setTimeout(() => el.remove(), 260);
  }, 2300);
}

function renderAll() {
  renderHero();
  renderDaily();
  renderLoginCalendar();
  renderInventory();
  renderCare();
  renderKppCare();
  renderQuest();
  renderDutyPicker();
  renderSideActions();
  renderStaff();
  renderShopPanel();
  renderCanteen();
  renderMap();
  updateActionStates();
  updateDutyStatuses();
  renderStatusLine();
  renderMoney();
  renderSettings();
  renderAlbumMeta();
}

let settingsTab = 'general';

function renderSettingsTab() {
  $$('[data-settings-tab]').forEach((btn) => {
    const active = btn.dataset.settingsTab === settingsTab;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  $$('[data-settings-page]').forEach((page) => {
    page.classList.toggle('is-active', page.dataset.settingsPage === settingsTab);
  });
}

function renderSettings() {
  renderSettingsTab();
  renderDiagnostics();
  const theme = state.settings.theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#e9eef7' : '#0a0c12');
  $$('[data-theme-choice]').forEach((button) => {
    const active = button.dataset.themeChoice === theme;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  if (tg) {
    try {
      const color = theme === 'light' ? '#e9eef7' : '#0a0c12';
      tg.setHeaderColor?.(color);
      tg.setBackgroundColor?.(color);
    } catch (e) { /* Не все версии Telegram поддерживают смену цвета. */ }
  }
  if (els.soundToggle) {
    els.soundToggle.classList.toggle('is-on', Boolean(state.settings.sound));
    els.soundToggle.setAttribute('aria-checked', String(Boolean(state.settings.sound)));
  }
  if (els.notifyToggle) {
    els.notifyToggle.classList.toggle('is-on', Boolean(state.settings.notify));
    els.notifyToggle.setAttribute('aria-checked', String(Boolean(state.settings.notify)));
  }
  const insetRow = $('#insetRow');
  if (insetRow) {
    insetRow.hidden = !tg?.initData;
    const extra = topInsetExtra();
    if ($('#insetValue')) $('#insetValue').textContent = extra > 0 ? `+${extra}` : extra < 0 ? `−${Math.abs(extra)}` : '0';
    if ($('#insetMinus')) $('#insetMinus').disabled = extra <= TG_TOP_EXTRA_MIN;
    if ($('#insetPlus')) $('#insetPlus').disabled = extra >= TG_TOP_EXTRA_MAX;
  }
  const cloudPullRow = $('#cloudPullRow');
  if (cloudPullRow) cloudPullRow.hidden = !tg?.initData;
  [['package', els.tgNotifyPackage], ['action', els.tgNotifyAction], ['energy', els.tgNotifyEnergy]].forEach(([kind, toggle]) => {
    if (!toggle) return;
    const on = tgNotifyEnabled(kind);
    toggle.classList.toggle('is-on', on);
    toggle.setAttribute('aria-checked', String(on));
  });
}

function renderStatusLine() {
  if (!els.statusText) return;
  const now = Date.now();
  const active = busyAction();
  if (els.activityDock) els.activityDock.hidden = !active;
  if (active) {
    const elapsed = Math.max(0, now - (state.busy.startedAt || (state.busy.until - (state.busy.totalMs || HOUR_MS))));
    const total = state.busy.totalMs || Math.max(HOUR_MS, state.busy.until - (state.busy.startedAt || now));
    const remaining = Math.max(0, active.until - now);
    els.statusText.textContent = `${active.icon} ${active.title} —`;
    els.statusTime.textContent = fmtClock(remaining);
    const reward = state.busy.reward;
    const details = [];
    if (reward) {
      const rewards = [
        reward.xpGain ? `+${reward.xpGain} XP` : '',
        reward.moneyGain ? `+${fmt(reward.moneyGain)} ₽` : '',
        reward.moraleGain ? `${reward.moraleGain > 0 ? '+' : ''}${reward.moraleGain} 🔥` : ''
      ].filter(Boolean);
      if (rewards.length) details.push(`После завершения: ${rewards.join(' · ')}`);
    }
    if (els.statusDetails) els.statusDetails.textContent = details.join(' · ');
    els.statusProgress.style.width = `${clamp((elapsed / total) * 100, 0, 100)}%`;
  } else {
    els.statusText.textContent = '';
    els.statusTime.textContent = '';
    if (els.statusDetails) els.statusDetails.textContent = '';
    els.statusProgress.style.width = '0%';
  }
}

function renderRecoverySheet(el, resource) {
  const energy = resource === 'energy';
  const value = energy ? state.energy : state.hp;
  const max = energy ? state.maxEnergy : state.maxHp;
  const interval = energy ? ENERGY_MS : HP_MS;
  const lastAt = energy ? state.lastEnergyAt : state.lastHpAt;
  const missing = Math.max(0, Math.ceil(max - value));
  const wait = missing ? Math.max(0, lastAt + missing * interval - Date.now()) : 0;
  el.innerHTML = `<h3 class="sheet-title">${energy ? '⚡ Энергия' : '❤️ Здоровье'}</h3><p class="sheet-text">${Math.round(value)} / ${max}</p><p class="sheet-text">Полное восстановление — ${missing ? fmtDuration(wait) : 'полное'}</p><button class="btn btn-primary" data-close>Закрыть</button>`;
}

function updateEnergyPopover() {
  const popup = $('#energyPopover');
  if (!popup || popup.hidden) return;
  const missing = Math.max(0, Math.ceil(state.maxEnergy - state.energy));
  const wait = missing ? Math.max(0, state.lastEnergyAt + missing * ENERGY_MS - Date.now()) : 0;
  popup.textContent = `Полное восстановление — ${missing ? fmtDuration(wait) : 'полное'}`;
}

function renderMoney() {
  els.moneyTop.textContent = rub(state.money);
}

/* ---------- map of the garrison ---------- */

const MAP_BUILDINGS = [
  { id: 'actions', icon: '🏛️', title: 'Казарма', rgb: '255, 194, 75', center: true },
  { id: 'plaz', icon: '🚩', title: 'Плац', rgb: '110, 168, 255' },
  { id: 'kpp', icon: '🛂', title: 'КПП', rgb: '255, 107, 107' },
  { id: 'canteen', icon: '🍲', title: 'Столовая', rgb: '255, 159, 90' },
  { id: 'shop', icon: '🛒', title: 'Чипок', rgb: '255, 194, 75' },
  { id: 'sickbay', icon: '🏥', title: 'Санчасть', rgb: '61, 220, 151' },
  { id: 'staff', icon: '🗂️', title: 'Штаб', rgb: '169, 139, 255' }
];

function garrisonNote(id) {
  const busy = busyAction();
  if (id === 'actions') return busy ? `идёт: ${busy.title.toLowerCase()}` : 'свободен · выбери занятие';
  if (id === 'plaz') return 'строевая площадка';
  if (id === 'kpp') return packageState() === 'ready' ? 'посылка ждёт' : 'пропуск и караул';
  if (id === 'canteen') return state.energy < state.maxEnergy * 0.35 ? 'пора подкрепиться' : 'по распорядку';
  if (id === 'shop') return 'открыто';
  if (id === 'sickbay') return state.hp < state.maxHp && !state.sickbay.used ? 'есть перевязка' : 'медпункт';
  if (id === 'staff') {
    const quest = currentQuest();
    return quest && quest.check() ? 'поручение готово' : 'документы';
  }
  return '';
}

function renderGarrisonViews() {
  const grid = $('#mapGrid');
  const list = $('#mapList');
  if (!grid || !list) return;
  const items = MAP_BUILDINGS.map((building) => ({ ...building, note: garrisonNote(building.id) }));
  grid.innerHTML = items.map((building) => `
    <button type="button" class="garrison-card${building.center ? ' is-center' : ''}" data-building="${building.id}" style="--node: ${building.rgb}">
      <span class="garrison-icon" aria-hidden="true">${building.icon}</span>
      <span class="garrison-copy"><b>${escapeHtml(building.title)}</b><small>${escapeHtml(building.note)}</small></span>
    </button>`).join('');
  list.innerHTML = items.map((building) => `
    <button type="button" class="garrison-row${building.center ? ' is-center' : ''}" data-building="${building.id}" style="--node: ${building.rgb}">
      <span class="garrison-icon" aria-hidden="true">${building.icon}</span>
      <span class="garrison-copy"><b>${escapeHtml(building.title)}</b><small>${escapeHtml(building.note)}</small></span>
      <span class="garrison-go" aria-hidden="true">→</span>
    </button>`).join('');
  const busy = busyAction();
  [grid, list].forEach((root) => {
    root.querySelector('[data-building="actions"]')?.classList.toggle('is-busy', Boolean(busy));
  });
}

function applyMapView() {
  const view = ['grid', 'circle', 'list'].includes(state.settings.mapView) ? state.settings.mapView : 'circle';
  const stage = $('#mapStage');
  const grid = $('#mapGrid');
  const list = $('#mapList');
  if (stage) stage.hidden = view !== 'circle';
  if (grid) grid.hidden = view !== 'grid';
  if (list) list.hidden = view !== 'list';
  $$('[data-map-view]').forEach((button) => {
    const active = button.dataset.mapView === view;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-selected', String(active));
  });
  if (view !== 'circle') renderGarrisonViews();
}

function setMapView(view) {
  const next = ['grid', 'circle', 'list'].includes(view) ? view : 'circle';
  if (state.settings.mapView === next) return;
  state.settings.mapView = next;
  save();
  applyMapView();
  haptic();
  playSound('click');
}

function renderMap() {
  const busy = busyAction();
  if (els.mapCentralNote) {
    els.mapCentralNote.textContent = busy
      ? `идёт: ${busy.title.toLowerCase()}`
      : 'свободен · выбери занятие';
  }
  if (els.mapCentral) els.mapCentral.classList.toggle('is-busy', Boolean(busy));

  // Бейджи подсказывают, где игрока что-то ждёт.
  const badge = (building, text) => {
    const node = document.querySelector(`.map-node[data-building="${building}"] .map-badge`);
    if (!node) return;
    node.textContent = text || '';
    node.hidden = !text;
  };
  const quest = currentQuest();
  badge('kpp', packageState() === 'ready' ? '📦' : '');
  badge('sickbay', state.hp < state.maxHp && !state.sickbay.used ? '❤️' : '');
  badge('staff', quest && quest.check() ? '🎖️' : '');
  const affordable = SHOP.some((item) => {
    if (!item.permanent) return false;
    const owned = state.purchases[item.id] || 0;
    const limit = item.max || 1;
    return owned < limit && state.money >= item.price;
  });
  badge('shop', affordable ? '💰' : '');
  badge('canteen', state.energy < state.maxEnergy * 0.35 ? '🍲' : '');
  badge('plaz', '');

  if (els.mapStatusShop) els.mapStatusShop.textContent = '';

  if (els.mapStatusPlaz) {
    els.mapStatusPlaz.textContent = '';
  }

  if (els.mapStatusKpp) {
    els.mapStatusKpp.textContent = '';
  }

  if (els.mapStatusCanteen) {
    els.mapStatusCanteen.textContent = '';
  }

  if (els.mapStatusSickbay) {
    els.mapStatusSickbay.textContent = '';
  }

  if (els.mapStatusStaff) {
    els.mapStatusStaff.textContent = '';
  }

  if ((state.settings?.mapView || 'circle') !== 'circle') renderGarrisonViews();
}

/* ---------- leaderboard / staff ---------- */

function botScore(bot) {
  const day = Math.floor(Date.now() / 86400000);
  const jitter = (hashString(`${bot.name}:${day}`) % 41) - 20;
  return Math.max(0, bot.xp + jitter);
}

function cloudEntry(entry) {
  const xp = Number(entry.xp) || 0;
  const contract = Boolean(entry.contract);
  const rank = RANKS[rankIndexFor(xp, contract)];
  const isPlayer = Boolean(entry.isMe);
  return {
    name: entry.name || 'Срочник',
    emoji: rank.emoji,
    avatar: isPlayer
      ? (safeAvatar(state.avatarMini, 40000) || safeAvatar(state.avatar))
      : safeAvatar(entry.avatar, 40000),
    xp,
    rankTitle: rank.title,
    isPlayer,
    serviceDays: Number(entry.serviceDays) || 0,
    place: Number(entry.place) || 0
  };
}

function leaderboardEntries() {
  if (cloudLeaderboard) {
    return (cloudLeaderboard.players || []).map(cloudEntry);
  }

  const bots = BOTS.map((bot) => {
    const xp = botScore(bot);
    return {
      name: bot.name,
      emoji: bot.emoji,
      avatar: '',
      xp,
      rankTitle: RANKS[rankIndexFor(xp, true)].title,
      isPlayer: false
    };
  });

  const myRank = RANKS[rankIndexFor(state.xp, state.contract)];
  const player = {
    name: state.name,
    emoji: myRank.emoji,
    avatar: safeAvatar(state.avatarMini, 40000) || safeAvatar(state.avatar),
    xp: state.xp,
    rankTitle: myRank.title,
    isPlayer: true
  };

  return [...bots, player].sort((a, b) => b.xp - a.xp || (a.isPlayer ? -1 : 1));
}

function myLeaderboardPlace() {
  if (cloudLeaderboard?.me) {
    return {
      place: Number(cloudLeaderboard.me.place) || 0,
      total: Number(cloudLeaderboard.total) || 0
    };
  }
  const entries = leaderboardEntries();
  return {
    place: entries.findIndex((entry) => entry.isPlayer) + 1,
    total: entries.length
  };
}

function renderStaff() {
  if (cloudReady && !cloudLeaderboard && !leaderboardLoading && !leaderboardError) {
    refreshLeaderboard();
  }
  if ($('[data-panel="rating"]')?.classList.contains('is-active')) renderStandalone('rating');
  if ($('[data-panel="achievements"]')?.classList.contains('is-active')) renderStandalone('achievements');
}

function renderStandalone(tab) {
  const content = $(tab === 'rating' ? '#ratingContent' : '#achievementsContent');
  if (!content) return;
  if (tab === 'rating') renderLeaderboard(content);
  else renderAchievements(content);
  content.querySelectorAll('[data-close], .sheet-handle').forEach((element) => element.remove());
}

let staffTab = 'leaderboard';
function renderStaffTab() {
  const content = $('#staffTabContent');
  if (!content) return;
  els.leaderboardBtn.classList.toggle('is-selected', staffTab === 'leaderboard');
  els.achievementsBtn.classList.toggle('is-selected', staffTab === 'achievements');
  if (staffTab === 'leaderboard') renderLeaderboard(content);
  else renderAchievements(content);
  content.querySelectorAll('[data-close], .sheet-handle').forEach((el) => el.remove());
}

/* ---------- achievements ---------- */

function checkAchievements(silent = false) {
  state.achievements = state.achievements || {};
  const newly = [];

  for (let pass = 0; pass < 3; pass++) {
    state.stats.bestMoney = Math.max(state.stats.bestMoney || 0, state.money);
    let changed = false;

    ACHIEVEMENTS.forEach((achievement) => {
      if (state.achievements[achievement.id]) return;

      let unlocked = false;
      try {
        unlocked = Boolean(achievement.check());
      } catch (e) {
        unlocked = false;
      }
      if (!unlocked) return;

      state.achievements[achievement.id] = Date.now();
      if (achievement.reward.money) {
        state.money += achievement.reward.money;
        state.stats.totalEarned += achievement.reward.money;
      }
      if (achievement.reward.morale) {
        state.morale = clamp(state.morale + achievement.reward.morale, 0, 100);
      }

      newly.push(achievement);
      changed = true;
    });

    if (!changed) break;
  }

  if (!newly.length) {
    renderStaff();
    return;
  }

  if (silent) {
    save();
    renderStaff();
    renderHero();
    return;
  }

  newly.forEach((achievement) => {
    pushLog({
      icon: achievement.icon,
      text: `Достижение: ${achievement.title}`,
      gains: rewardParts(achievement.reward),
      type: 'level'
    });
  });

  toast(
    newly.length === 1
      ? `🎖️ Достижение: ${newly[0].title}`
      : `🎖️ Новых достижений: ${newly.length}`,
    'good'
  );
  haptic('success');
  save();
  renderStaff();
  renderHero();
}

/* ---------- дембельский альбом ---------- */

function renderAlbumMeta() {
  const meta = $('#albumMeta');
  if (!meta) return;
  const days = daysServed();
  meta.textContent = days > 0 ? `${days} ${plural(days, 'день', 'дня', 'дней')}` : '→';
}

function renderAlbum() {
  const root = $('#albumContent');
  if (!root) return;

  const days = daysServed();
  const progress = rankProgress();
  const unlocked = Object.keys(state.achievements || {}).length;
  const parcels = Number(state.stats.parcelsHome) || 0;

  const rows = RANKS.map((rank, index) => {
    const story = RANK_STORY[index] || { icon: rank.emoji, text: '' };
    const reached = state.xp >= rank.xp;
    return `
      <li class="album-rank ${reached ? 'is-reached' : ''}">
        <span class="album-mark" aria-hidden="true">${reached ? story.icon : '🔒'}</span>
        <div class="album-copy">
          <b>${rank.title}${reached ? '' : ` · с ${fmt(rank.xp)} XP`}</b>
          <span>${reached ? escapeHtml(story.text) : 'Ещё не дошёл'}</span>
        </div>
      </li>`;
  }).join('');

  root.innerHTML = `
    <div class="album-head">
      <span class="album-face" aria-hidden="true">🪖</span>
      <div class="album-id">
        <b>${escapeHtml(state.name)}</b>
        <span class="rank-text" data-rank="${progress.rank.title}">${progress.rank.title}</span>
        <small>${fmt(state.xp)} XP · ${days} ${plural(days, 'день', 'дня', 'дней')} службы</small>
      </div>
    </div>
    <div class="album-grid">
      <div><b>${fmt(state.stats.actionsTotal || 0)}</b><span>занятий</span></div>
      <div><b>${fmt(state.stats.duties || 0)}</b><span>нарядов</span></div>
      <div><b>${fmt(parcels)}</b><span>посылок домой</span></div>
      <div><b>${unlocked}/${ACHIEVEMENTS.length}</b><span>достижений</span></div>
    </div>
    <h3 class="album-title">Путь службы</h3>
    <ul class="album-ranks">${rows}</ul>
    <p class="album-note">Альбом собирается сам: записи добавляются с ростом уровня и службы.</p>
  `;
}

let ratingTab = 'all';

function renderLeaderboard(el) {
  const entries = leaderboardEntries();
  const cloud = Boolean(cloudLeaderboard);
  let rowsEntries = entries;

  if (cloud && cloudLeaderboard.me && !entries.some((entry) => entry.isPlayer)) {
    rowsEntries = [...entries, cloudEntry({ ...cloudLeaderboard.me, isMe: true })];
  }

  const rows = rowsEntries.map((entry, index) => {
    const place = entry.place || index + 1;
    const medal = place === 1 ? '🥇' : place === 2 ? '🥈' : place === 3 ? '🥉' : place;
    const details = entry.rankTitle;

    return `
      <li class="lb-row ${entry.isPlayer ? 'is-me' : ''}">
        <span class="lb-place">${medal}</span>
        <span class="lb-avatar"${entry.avatar ? '' : ' aria-hidden="true"'}>${entry.avatar ? `<img src="${entry.avatar}" alt="" loading="lazy" draggable="false" />` : entry.emoji}</span>
        <span class="lb-info">
          <b>${escapeHtml(entry.name)}${entry.isPlayer ? ' · это ты' : ''}</b>
          <span class="rank-text" data-rank="${details}">${details}</span>
        </span>
        <span class="lb-xp">${fmt(entry.xp)} XP</span>
      </li>
    `;
  }).join('');

  const note = cloud
    ? `Всего игроков: ${fmt(cloudLeaderboard.total)}. Рейтинг обновляется при сохранении прогресса.`
    : (tg?.initData && cloudReady
      ? (leaderboardError ? 'Не удалось загрузить общий рейтинг. Показан учебный список.' : 'Загружаем общий рейтинг… Показан учебный список.')
      : 'Локальный учебный рейтинг. Откройте игру в Telegram, чтобы увидеть реальных игроков.');

  const canRefresh = Boolean(tg?.initData && cloudReady);

  const season = ensureSeason();
  const daysLeft = Math.max(1, Math.ceil((Rules.SEASON_MS - (Date.now() % Rules.SEASON_MS)) / 86400000));
  const seasonEntries = cloudSeason && Array.isArray(cloudSeason.players) ? cloudSeason.players : null;
  const seasonRows = seasonEntries ? seasonEntries.map((entry, index) => {
    const place = entry.place || index + 1;
    const medal = place === 1 ? '🥇' : place === 2 ? '🥈' : place === 3 ? '🥉' : place;
    return `
      <li class="lb-row ${entry.isMe ? 'is-me' : ''}">
        <span class="lb-place">${medal}</span>
        <span class="lb-avatar" aria-hidden="true">🎖️</span>
        <span class="lb-info">
          <b>${escapeHtml(entry.name || 'Срочник')}${entry.isMe ? ' · это ты' : ''}</b>
          <span>за неделю</span>
        </span>
        <span class="lb-xp">${fmt(entry.xp)} XP</span>
      </li>`;
  }).join('') : '';
  const tabs = `
    <div class="lb-tabs" role="tablist" aria-label="Вид рейтинга">
      <button type="button" role="tab" data-rating-tab="all" class="${ratingTab === 'all' ? 'is-active' : ''}" aria-selected="${ratingTab === 'all'}">Топ игроков</button>
      <button type="button" role="tab" data-rating-tab="season" class="${ratingTab === 'season' ? 'is-active' : ''}" aria-selected="${ratingTab === 'season'}">Сезон</button>
    </div>`;

  const seasonBlock = `
    <div class="lb-season">
      <span class="lb-season-label">Твой опыт за сезон</span>
      <b class="lb-season-value">+${fmt(season.xp)} XP</b>
      <p class="lb-season-note">Сезон длится неделю. До нового сезона — ${daysLeft} ${plural(daysLeft, 'день', 'дня', 'дней')}.</p>
    </div>
    ${seasonEntries
      ? `<ul class="lb-list">${seasonRows || '<li class="lb-empty">За эту неделю ещё никто не набрал опыт</li>'}</ul>`
      : `<p class="lb-note">${seasonLoading
        ? 'Загружаем сезонную таблицу…'
        : seasonError
          ? 'Сезонная таблица недоступна. Показан только твой результат.'
          : 'Сезонная таблица появится, когда сервер начнёт считать опыт за неделю. Пока здесь только твой результат.'}</p>`}
  `;

  el.innerHTML = `
    <div class="sheet-handle"></div>
    <div class="sheet-head">
      <div>
        <h3 class="sheet-title">Рейтинг</h3>
        <p class="sheet-sub">${cloud ? 'Игроки Telegram по опыту' : 'Кто дальше всех ушёл по службе'}</p>
      </div>
      <div class="sheet-head-actions">
        ${canRefresh ? '<button class="icon-btn" id="lbRefresh" aria-label="Обновить рейтинг">↻</button>' : ''}
        <button class="icon-btn" data-close aria-label="Закрыть">✕</button>
      </div>
    </div>
    ${tabs}
    ${ratingTab === 'season' ? seasonBlock : `
      <p class="lb-note">Еженедельные награды: 🥇 100 ₽ · 🥈 70 ₽ · 🥉 50 ₽. Участвуют игроки с актуальной серией входов от 7 дней. Итоги — в понедельник в 00:00 UTC; награда зачисляется при следующем входе.</p>
      <ul class="lb-list">${rows || '<li class="lb-empty">Пока в рейтинге никого нет</li>'}</ul>
      <p class="lb-note">${note}</p>
    `}
    <button class="btn btn-ghost" data-close>Закрыть</button>
  `;

  el.querySelectorAll('[data-rating-tab]').forEach((button) => {
    button.addEventListener('click', () => {
      ratingTab = button.dataset.ratingTab;
      renderLeaderboard(el);
      if (ratingTab === 'season' && tg?.initData && cloudReady && !cloudSeason) refreshSeason();
    });
  });

  const refreshBtn = $('#lbRefresh', el);
  if (refreshBtn) {
    refreshBtn.addEventListener('click', async () => {
      refreshBtn.disabled = true;
      const ok = await refreshLeaderboard(true);
      if (ok) {
        if (el.id === 'staffTabContent') renderStaffTab();
        else renderLeaderboard(el);
      } else {
        refreshBtn.disabled = false;
        toast('Не удалось обновить рейтинг. Проверьте связь.', 'info');
      }
    });
  }
}

function renderAchievements(el) {
  const count = ACHIEVEMENTS.filter((a) => state.achievements[a.id]).length;

  const actionItems = TRACKED_ACTIONS.map((action) => {
    const completed = Number(state.stats.byAction?.[action.id]) || 0;
    const rank = actionRank(action.id);
    const next = ACTION_MILESTONES.find((goal) => completed < goal);
    return `<div class="ach-item action-rank ${rank ? `rank-${rank}` : 'is-locked'}">
      <span class="ach-icon" aria-hidden="true">${action.icon}</span>
      <div class="ach-info"><span class="ach-name">${rank ? `<span class="mastery-badge rank-${rank}" aria-label="Ранг ${rank}">${rank}</span>` : ''}${escapeHtml(action.title)}</span>
      <span class="ach-desc">${next ? `Выполнено: ${fmt(completed)} / ${next}` : `Выполнено: ${fmt(completed)} · максимальный уровень`}</span></div></div>`;
  }).join('');

  const items = ACHIEVEMENTS.map((achievement) => {
    const unlocked = Boolean(state.achievements[achievement.id]);
    let note = rewardParts(achievement.reward).join(' · ');

    if (!unlocked && achievement.progress) {
      const [current, goal] = achievement.progress();
      note = `${fmt(current)} / ${fmt(goal)}`;
    }

    return `
      <div class="ach-item ${unlocked ? 'is-unlocked' : 'is-locked'}">
        <span class="ach-icon" aria-hidden="true">${unlocked ? achievement.icon : '🔒'}</span>
        <div class="ach-info">
          <span class="ach-name">${achievement.title}</span>
          <span class="ach-desc">${achievement.desc}</span>
          <span class="ach-reward">${unlocked ? 'получено' : note}</span>
        </div>
        ${unlocked ? '<span class="ach-check">✓</span>' : ''}
      </div>
    `;
  }).join('');

  el.innerHTML = `
    <div class="sheet-handle"></div>
    <div class="sheet-head">
      <div>
        <h3 class="sheet-title">Достижения</h3>
        <p class="sheet-sub">Маленькие победы большого срока</p>
      </div>
      <button class="icon-btn" data-close aria-label="Закрыть">✕</button>
    </div>
    <div class="ach-progress"><span>Открыто</span><b>${count} / ${ACHIEVEMENTS.length}</b></div>
    <div class="bar tiny" style="margin-top:6px"><i class="fill xp" style="width:${(count / ACHIEVEMENTS.length) * 100}%"></i></div>
    <div class="ach-grid">${items}</div>
    <h3 class="action-achievements-title">Мастерство занятий</h3>
    <p class="sheet-sub">Выполняй занятия, чтобы повышать их ранг.</p>
    <div class="ach-grid">${actionItems}</div>
    <button class="btn btn-ghost" data-close>Закрыть</button>
  `;
}

/* ---------- demob ---------- */

function clearModals() {
  modalQueue = [];
  modalOpen = false;
  els.modal.classList.remove('is-open');
  els.modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('modal-open');
}

function showDemob() {
  clearModals();
  state.demobSeen = true;

  const days = Math.min(SERVICE_DAYS, daysServed());
  const achCount = ACHIEVEMENTS.filter((a) => state.achievements[a.id]).length;
  const favoriteEntry = Object.entries(state.stats.byAction || {}).sort((a, b) => b[1] - a[1])[0];
  const favorite = favoriteEntry ? ACTIONS.find((a) => a.id === favoriteEntry[0]) : null;

  const stats = [
    ['Дней службы', `${days} ${plural(days, 'день', 'дня', 'дней')}`],
    ['Действий', fmt(state.stats.actionsTotal || 0)],
    ['Заработано', rub(state.stats.totalEarned || 0)],
    ['Достижений', `${achCount} / ${ACHIEVEMENTS.length}`]
  ];

  if (favorite) {
    stats.push(['Любимое дело', `${favorite.icon} ${favorite.title}`]);
  }

  els.demobStats.innerHTML = stats.map(([label, value], index) => {
    const wide = stats.length % 2 === 1 && index === stats.length - 1;
    return `<div class="demob-stat"${wide ? ' style="grid-column:1/-1"' : ''}><span>${label}</span><b>${value}</b></div>`;
  }).join('');

  els.demobText.textContent = `${state.name}, год позади! Ты прошёл путь от учебки до дембеля. Портянки сняты, берцы начищены, альбом собран.`;

  const confetti = ['🎉', '🎊', '⭐', '🎖️', '😎', '🪖'];
  els.demobConfetti.innerHTML = Array.from({ length: 16 }, (_, i) => {
    const left = (i * 6.3 + (i % 3) * 7) % 100;
    const delay = -(i % 8) * 0.6;
    const duration = 3.6 + (i % 5) * 0.5;
    const size = 14 + (i % 4) * 3;
    return `<span style="left:${left}%;animation-delay:${delay}s;animation-duration:${duration}s;font-size:${size}px">${confetti[i % confetti.length]}</span>`;
  }).join('');

  els.demob.classList.add('is-open');
  els.demob.setAttribute('aria-hidden', 'false');
  document.body.classList.add('demob-open');
  save();
  haptic('success');
}

function hideDemob() {
  els.demob.classList.remove('is-open');
  els.demob.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('demob-open');
}

