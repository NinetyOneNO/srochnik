/* Админ-панель: игроки, предметы, задания, история сохранений. */
'use strict';

/* ---------- админский вид ---------- */

let adminPlayersCache = null;
let adminPlayer = { id: '', data: null, revision: null, banned: false };
let adminItemsDraft = null;

function adminViewOn() {
  return isAdmin && cloudReady && state.settings.adminView !== false;
}

function adminPlayerPicker() {
  const options = ['<option value="">— выбери игрока —</option>'];
  (adminPlayersCache || []).forEach((player) => {
    const selected = player.telegram_id === adminPlayer.id ? ' selected' : '';
    options.push(`<option value="${escapeHtml(player.telegram_id)}"${selected}>${escapeHtml(player.name)} · ${escapeHtml(player.telegram_id)}</option>`);
  });
  return `<label class="admin-label">Игрок<select id="adminPlayerSelect">${options.join('')}</select></label>`;
}

async function ensureAdminPlayers(force = false) {
  if (adminPlayersCache && !force) return adminPlayersCache;
  const result = await adminRequest('list');
  adminPlayersCache = Array.isArray(result.players) ? result.players : [];
  return adminPlayersCache;
}

async function loadAdminPlayer(id) {
  const result = await adminRequest('get', id);
  if (!result || !result.data) throw new Error('Игрок не найден');
  adminPlayer = { id, data: result.data, revision: result.revision, banned: Boolean(result.banned) };
  adminItemsDraft = null;
}

function bindAdminPlayerPicker(root, rerender) {
  const select = $('#adminPlayerSelect', root);
  if (!select) return;
  select.onchange = async () => {
    const id = select.value;
    try {
      if (id) await loadAdminPlayer(id);
      else adminPlayer = { id: '', data: null, revision: null, banned: false };
      adminItemsDraft = null;
      await rerender();
    } catch (err) {
      toast(err.message || 'Не удалось загрузить игрока', 'bad');
    }
  };
}

async function saveAdminPlayer(mutate, successText) {
  if (!adminPlayer.id || !adminPlayer.data) return;
  const data = JSON.parse(JSON.stringify(adminPlayer.data));
  mutate(data);
  try {
    await adminRequest('save', adminPlayer.id, data, adminPlayer.revision);
    await loadAdminPlayer(adminPlayer.id);
    toast(successText, 'good');
    renderCurrentAdminTab();
  } catch (err) {
    toast(err.message || 'Не удалось сохранить', 'bad');
  }
}

function renderCurrentAdminTab() {
  const panel = currentPanelName();
  if (panel === 'players') renderPlayersPanel();
  else if (panel === 'items') renderItemsPanel();
  else if (panel === 'tasks') renderTasksPanel();
}

function renderPlayersPanel() {
  const box = $('#playersContent');
  if (!box) return;
  adminPlayersCache = null;
  renderAdmin(box);
}

function adminRewardText(reward) {
  if (!reward) return '';
  const parts = [];
  if (reward.xp) parts.push(`+${fmt(reward.xp)} XP`);
  if (reward.money) parts.push(`+${fmt(reward.money)} ₽`);
  if (reward.energy) parts.push(`+${fmt(reward.energy)} ⚡`);
  if (reward.morale) parts.push(`+${fmt(reward.morale)} 🔥`);
  return parts.join(' · ');
}

async function renderItemsPanel() {
  const box = $('#itemsContent');
  if (!box) return;
  box.innerHTML = '<p class="sheet-text">Загрузка…</p>';
  try {
    await ensureAdminPlayers();
  } catch (err) {
    box.innerHTML = `<p class="sheet-text">Не удалось загрузить игроков: ${escapeHtml(err.message || '')}</p>`;
    return;
  }
  if (!adminPlayer.data) {
    box.innerHTML = `${adminPlayerPicker()}<p class="sheet-text">Выбери игрока — покажу его предметы и улучшения.</p>`;
    bindAdminPlayerPicker(box, renderItemsPanel);
    return;
  }
  if (!adminItemsDraft) {
    adminItemsDraft = {
      inventory: { ...(adminPlayer.data.inventory || {}) },
      purchases: { ...(adminPlayer.data.purchases || {}) }
    };
  }
  const rows = SHOP.map((item) => {
    const bucket = item.permanent ? adminItemsDraft.purchases : adminItemsDraft.inventory;
    const count = Number(bucket[item.id] || 0);
    const limit = item.max ? ` · максимум ${item.max}` : '';
    return `<div class="admin-item-row"><span class="admin-item-name">${item.icon} <b>${escapeHtml(item.name)}</b><small>${escapeHtml(item.desc || '')} · ${fmt(item.price)} ₽${limit}</small></span><input class="admin-item-count" data-item-count="${item.id}" type="number" min="0" max="1000000" value="${count}" aria-label="Количество ${escapeHtml(item.name)}"><button type="button" data-item-step="-1" data-item-id="${item.id}" aria-label="Убрать ${escapeHtml(item.name)}">−</button><button type="button" data-item-step="1" data-item-id="${item.id}" aria-label="Выдать ${escapeHtml(item.name)}">+</button></div>`;
  }).join('');
  box.innerHTML = `${adminPlayerPicker()}
    <p class="sheet-text">${escapeHtml(adminPlayer.data.name || adminPlayer.id)} · ревизия ${adminPlayer.revision}${adminPlayer.banned ? ' · заблокирован' : ''}</p>
    <div class="admin-items"><h4>Предметы и улучшения</h4><p class="sheet-text">Изменения применятся после нажатия «Сохранить».</p>${rows}</div>
    <div class="admin-local-actions"><button class="btn btn-primary" id="adminItemsSave">Сохранить</button><button class="btn btn-ghost" id="adminItemsReset">Отменить правки</button></div>`;
  bindAdminPlayerPicker(box, renderItemsPanel);
  const setCount = (id, value) => {
    const item = SHOP.find((entry) => entry.id === id);
    if (!item) return 0;
    const bucket = item.permanent ? adminItemsDraft.purchases : adminItemsDraft.inventory;
    const next = Math.max(0, Math.min(1000000, value));
    bucket[item.id] = next;
    return next;
  };
  box.onclick = (event) => {
    const step = event.target.closest('[data-item-step]');
    if (!step) return;
    const id = step.dataset.itemId;
    const item = SHOP.find((entry) => entry.id === id);
    if (!item) return;
    const bucket = item.permanent ? adminItemsDraft.purchases : adminItemsDraft.inventory;
    const value = setCount(id, Number(bucket[id] || 0) + Number(step.dataset.itemStep));
    const input = $(`[data-item-count="${id}"]`, box);
    if (input) input.value = String(value);
    haptic();
  };
  box.oninput = (event) => {
    const input = event.target.closest('[data-item-count]');
    if (!input) return;
    setCount(input.dataset.itemCount, Number(input.value) || 0);
  };
  $('#adminItemsReset', box).onclick = () => { adminItemsDraft = null; renderItemsPanel(); };
  $('#adminItemsSave', box).onclick = async () => {
    const data = JSON.parse(JSON.stringify(adminPlayer.data));
    data.inventory = data.inventory || {};
    data.purchases = data.purchases || {};
    SHOP.forEach((item) => {
      const bucket = item.permanent ? adminItemsDraft.purchases : adminItemsDraft.inventory;
      const target = Math.max(0, Math.min(1000000, Number(bucket[item.id]) || 0));
      const current = Number((item.permanent ? data.purchases : data.inventory)[item.id] || 0);
      if (target !== current) changeAdminItem(data, item, target - current);
    });
    try {
      await adminRequest('save', adminPlayer.id, data, adminPlayer.revision);
      await loadAdminPlayer(adminPlayer.id);
      toast('Предметы сохранены', 'good');
      renderItemsPanel();
    } catch (err) {
      toast(err.message || 'Не удалось сохранить', 'bad');
    }
  };
}

async function renderTasksPanel() {
  const box = $('#tasksContent');
  if (!box) return;
  box.innerHTML = '<p class="sheet-text">Загрузка…</p>';
  try {
    await ensureAdminPlayers();
  } catch (err) {
    box.innerHTML = `<p class="sheet-text">Не удалось загрузить игроков: ${escapeHtml(err.message || '')}</p>`;
    return;
  }
  if (!adminPlayer.data) {
    box.innerHTML = `${adminPlayerPicker()}<p class="sheet-text">Выбери игрока — покажу его задания и поручения.</p>`;
    bindAdminPlayerPicker(box, renderTasksPanel);
    return;
  }
  const data = adminPlayer.data;
  const ids = Array.isArray(data.daily?.tasks) ? data.daily.tasks : dailyTasksFor(data.daily?.date).map((task) => task.id);
  const tasks = ids.map((id) => DAILY_TASK_POOL.find((task) => task.id === id)).filter(Boolean);
  const progress = data.daily?.progress || {};
  const done = data.daily?.done || {};
  const taskRows = tasks.map((task) => {
    const value = Math.min(Number(progress[task.key] || 0), task.goal);
    return `<div class="admin-history-row"><div><b>${task.icon} ${escapeHtml(task.title)}</b><small>${escapeHtml(task.difficulty)} · ${value} / ${task.goal}${task.unit ? ' ' + task.unit : ''} · ${task.xp[0]}–${task.xp[1]} XP${done[task.id] ? ' · выполнено' : ''}</small></div><div class="admin-history-actions"><button class="btn btn-ghost" data-task-credit="${task.id}">Засчитать</button><button class="btn btn-ghost" data-task-reset="${task.id}">Сбросить</button></div></div>`;
  }).join('');
  const questIndex = clamp(Number(data.quest?.index) || 0, 0, QUESTS.length);
  const questRows = QUESTS.map((quest, index) => {
    const state_ = index < questIndex ? ' · пройдено' : index === questIndex ? ' · сейчас' : '';
    return `<div class="admin-history-row"><div><b>${quest.icon} ${index + 1}. ${escapeHtml(quest.title)}</b><small>${escapeHtml(quest.desc)} · ${adminRewardText(quest.reward)}${state_}</small></div></div>`;
  }).join('');
  box.innerHTML = `${adminPlayerPicker()}
    <p class="sheet-text">${escapeHtml(data.name || adminPlayer.id)} · ревизия ${adminPlayer.revision}</p>
    <div class="admin-items"><h4>Задания дня</h4><p class="sheet-text">Прогресс считается по ключу задания; «Засчитать» сразу помечает его выполненным.</p>${taskRows || '<p class="sheet-text">Заданий на сегодня нет.</p>'}</div>
    <div class="admin-items"><h4>Цепочка поручений</h4><p class="sheet-text">Пройдено ${Math.min(questIndex, QUESTS.length)} из ${QUESTS.length}.</p>${questRows}</div>
    <div class="admin-local-actions"><button class="btn btn-ghost" id="adminQuestReset">Сбросить цепочку</button><button class="btn btn-ghost" id="adminQuestSkip">Пропустить шаг</button></div>`;
  bindAdminPlayerPicker(box, renderTasksPanel);
  box.onclick = (event) => {
    const credit = event.target.closest('[data-task-credit]');
    const reset = event.target.closest('[data-task-reset]');
    if (!credit && !reset) return;
    const id = (credit || reset).dataset.taskCredit || (credit || reset).dataset.taskReset;
    const task = DAILY_TASK_POOL.find((entry) => entry.id === id);
    if (!task) return;
    if (credit) {
      saveAdminPlayer((draft) => {
        draft.daily = draft.daily || {};
        draft.daily.progress = draft.daily.progress || {};
        draft.daily.done = draft.daily.done || {};
        draft.daily.progress[task.key] = Math.max(Number(draft.daily.progress[task.key]) || 0, task.goal);
        draft.daily.done[task.id] = true;
      }, 'Задание засчитано');
    } else {
      saveAdminPlayer((draft) => {
        draft.daily = draft.daily || {};
        draft.daily.progress = draft.daily.progress || {};
        draft.daily.done = draft.daily.done || {};
        draft.daily.progress[task.key] = 0;
        delete draft.daily.done[task.id];
      }, 'Задание сброшено');
    }
  };
  $('#adminQuestReset', box).onclick = () => {
    if (!confirm('Сбросить цепочку поручений к первому заданию?')) return;
    saveAdminPlayer((draft) => { draft.quest = { ...(draft.quest || {}), index: 0 }; }, 'Цепочка сброшена');
  };
  $('#adminQuestSkip', box).onclick = () => {
    saveAdminPlayer((draft) => {
      const current = clamp(Number(draft.quest?.index) || 0, 0, QUESTS.length);
      draft.quest = { ...(draft.quest || {}), index: Math.min(QUESTS.length, current + 1) };
    }, 'Шаг пропущен');
  };
}

// Локальная панель для проверки интерфейса без Telegram и Supabase.
function renderLocalAdminPanel() {
  const root = $('#adminPanelContent');
  if (!root) return;
  root.innerHTML = `<div class="admin-local-head"><div><h3>Локальный игрок</h3><p>Изменения применяются только в этом браузере.</p></div><span class="admin-local-badge">LOCAL</span></div>
    <div class="admin-grid">
      <label>Имя <input id="localAdminName" maxlength="24"></label>
      <label>Ранг <select id="localAdminRank"></select></label>
      <label>Опыт (XP) <input id="localAdminXp" type="number" min="0" max="1000000" step="1"></label>
      <label>Деньги (₽) <input id="localAdminMoney" type="number" min="0" max="1000000000" step="1"></label>
      <label>Энергия <input id="localAdminEnergy" type="number" min="0" max="500" step="1"></label>
      <label>Макс. энергия <input id="localAdminMaxEnergy" type="number" min="100" max="500" step="1"></label>
      <label>Здоровье <input id="localAdminHp" type="number" min="0" max="300" step="1"></label>
      <label>Макс. здоровье <input id="localAdminMaxHp" type="number" min="100" max="300" step="1"></label>
      <label>Боевой дух <input id="localAdminMorale" type="number" min="0" max="100" step="1"></label>
    </div>
    <div class="admin-local-actions"><button class="btn btn-primary" id="localAdminSave">Сохранить</button><button class="btn btn-danger" id="localAdminReset">Сбросить прогресс</button></div>
    ${localGrantRow()}
    <details class="admin-advanced"><summary>Полное сохранение JSON</summary><textarea id="localAdminData" rows="14" spellcheck="false"></textarea><button class="btn btn-ghost" id="localAdminSaveJson">Сохранить JSON</button></details>`;
  const fields = { Name: 'name', Xp: 'xp', Money: 'money', Energy: 'energy', MaxEnergy: 'maxEnergy', Hp: 'hp', MaxHp: 'maxHp', Morale: 'morale' };
  for (const [suffix, key] of Object.entries(fields)) $(`#localAdmin${suffix}`, root).value = state[key] ?? (key === 'name' ? '' : 0);
  bindAdminRank($('#localAdminRank', root), $('#localAdminXp', root));
  $('#localAdminData', root).value = JSON.stringify(state, null, 2);
  $('#localAdminSave', root).onclick = () => {
    const next = { ...state };
    for (const [suffix, key] of Object.entries(fields)) {
      const input = $(`#localAdmin${suffix}`, root);
      if (key === 'name') next.name = input.value.trim() || 'Срочник';
      else if (!input.checkValidity() || !Number.isSafeInteger(Number(input.value))) { toast('Проверьте значения полей', 'bad'); return; }
      else next[key] = Number(input.value);
    }
    if (next.energy > next.maxEnergy || next.hp > next.maxHp) { toast('Значение не может превышать максимум', 'bad'); return; }
    Object.assign(state, next); save(); renderAll(); renderLocalAdminPanel(); toast('Локальные данные сохранены', 'good');
  };
  $('#localAdminSaveJson', root).onclick = () => {
    try {
      const data = JSON.parse($('#localAdminData', root).value);
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error();
      Object.assign(state, loadState(JSON.stringify({ ...data, saveVersion: 2 }))); save(); renderAll(); renderLocalAdminPanel(); toast('JSON сохранён', 'good');
    } catch { toast('Некорректный JSON', 'bad'); }
  };
  $('#localAdminGrant', root).onclick = () => {
    const id = $('#localAdminItem', root).value;
    const count = Number($('#localAdminItemCount', root).value);
    const item = SHOP.find((entry) => entry.id === id);
    if (!item || !Number.isSafeInteger(count) || count < 1 || count > 1000000) { toast('Введите корректное количество', 'bad'); return; }
    if (item.permanent) {
      state.purchases[id] = (state.purchases[id] || 0) + count;
      for (let i = 0; i < count; i += 1) item.apply();
    } else {
      state.inventory[id] = (state.inventory[id] || 0) + count;
    }
    save(); renderAll(); renderLocalAdminPanel(); toast(`${item.icon} Выдано: ${item.name} ×${count}`, 'good');
  };
  $('#localAdminReset', root).onclick = () => {
    if (!confirm('Сбросить локальный прогресс?')) return;
    const name = state.name;
    Object.assign(state, defaultState(), { name, nameChosen: true });
    save(); renderAll(); renderLocalAdminPanel(); toast('Локальный прогресс сброшен', 'good');
  };
}

function updateAdminTab() {
  const row = $('#adminRow');
  const localRow = $('#adminRowLocal');
  const localPreview = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const adminReady = isAdmin && cloudReady;
  if (row) row.hidden = !adminReady;
  if (localRow) localRow.hidden = !localPreview;
  const adminView = adminViewOn();
  document.body.classList.toggle('admin-view', adminView);
  const adminNav = $('#adminNav');
  if (adminNav) adminNav.hidden = !adminView;
  const viewToggle = $('#adminViewToggle');
  if (viewToggle) {
    viewToggle.hidden = !adminReady;
    const label = viewToggle.querySelector('b');
    if (label) label.textContent = adminView ? 'Вернуться в игру' : 'Админский вид';
  }
  renderDiagnostics();
}

// Короткая строка состояния: помогает понять, почему нет панели администратора.
function renderDiagnostics() {
  const row = $('#diagRow');
  if (!row) return;
  const errors = readClientErrors().length;
  if (!tg?.initData && !errors) { row.hidden = true; return; }
  row.hidden = false;
  const text = $('#diagText');
  if (!text) return;
  const cloud = cloudReady ? 'подключено' : 'нет связи';
  const admin = isAdmin ? 'да' : 'нет';
  const revision = cloudRevision === null || cloudRevision === undefined ? '—' : String(cloudRevision);
  const id = tg?.initDataUnsafe?.user?.id || '—';
  text.textContent = `ID ${id} · облако: ${cloud} · админ: ${admin} · ревизия: ${revision} · ошибок: ${errors}`;
}

function renderAdminPanel() {
  const root = $('#adminPanelContent');
  if (!root) return;
  if (isAdmin && cloudReady) renderAdmin(root);
  else if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) renderLocalAdminPanel();
  else root.innerHTML = '<p class="admin-access-denied">Доступ к панели закрыт.</p>';
}

function shopItemHtml(item, noTrips) {
  const bought = state.purchases[item.id] || 0;
  const soldOut = Boolean(item.max) && bought >= item.max;
  const poor = state.money < item.price;
  const blockedByTrips = !item.permanent && noTrips;
  const label = soldOut ? 'макс.' : (blockedByTrips ? 'нет похода' : rub(item.price));

  return `
    <li class="shop-item ${soldOut ? 'is-sold' : ''}">
      <span class="shop-icon" aria-hidden="true">${item.icon}</span>
      <div class="shop-info">
        <b>${item.name}</b>
        <span>${item.desc}${item.permanent && item.max ? ` · ${bought}/${item.max}` : ''}</span>
      </div>
      <button class="buy-btn ${poor && !soldOut && !blockedByTrips ? 'is-poor' : ''}" data-buy="${item.id}" ${soldOut || blockedByTrips ? 'disabled' : ''}>${label}</button>
    </li>
  `;
}

function renderShopPanel() {
  if (!els.shopList) return;

  const noTrips = false;

  els.shopMoney.textContent = rub(state.money);
  if (els.shopNote) els.shopNote.textContent = '';

  const temporary = SHOP.filter((item) => !item.permanent && !['pie', 'choco', 'energy', 'medkit'].includes(item.id)).sort((a, b) => a.price - b.price);
  const permanent = SHOP.filter((item) => item.permanent).sort((a, b) => a.price - b.price);

  els.shopList.innerHTML = `
    ${temporary.length ? '<li class="shop-section"><span>Расходники</span></li>' : ''}
    ${temporary.map((item) => shopItemHtml(item, noTrips)).join('')}
    <li class="shop-section"><span>Апгрейды казармы</span><small>всегда доступны</small></li>
    ${permanent.map((item) => shopItemHtml(item, noTrips)).join('')}
  `;

  renderCanteen();
}

function renderCanteen() {
  if (!els.canteenMenu) return;

  const noTrips = false;
  const food = SHOP.filter((item) => ['pie', 'choco', 'energy'].includes(item.id));

  if (els.canteenMoney) els.canteenMoney.textContent = rub(state.money);
  els.canteenMenu.innerHTML = food.map((item) => shopItemHtml(item, noTrips)).join('');
  if (els.healthList) els.healthList.innerHTML = SHOP.filter((item) => item.id === 'medkit').map((item) => shopItemHtml(item, false)).join('');
}

function buyItem(id) {
  const item = SHOP.find((i) => i.id === id);
  if (!item) return;

  const bought = state.purchases[id] || 0;

  if (item.max && bought >= item.max) {
    toast('Больше не продаём — склад пуст', 'info');
    return;
  }

  if (state.money < item.price) {
    toast(`💸 Не хватает ${rub(item.price - state.money)}`, 'bad');
    haptic('error');
    return;
  }

  state.money -= item.price;
  if (!item.instant) state.purchases[id] = bought + 1;
  state.stats.buys = (state.stats.buys || 0) + 1;
  if (item.temporary && !item.instant) {
    // Расходники можно купить заранее и использовать позже из инвентаря.
    state.inventory[id] = (state.inventory[id] || 0) + 1;
  } else {
    if (state.energy >= state.maxEnergy) state.lastEnergyAt = Date.now();
    if (state.hp >= state.maxHp) state.lastHpAt = Date.now();
    item.apply();
  }

  pushLog({
    icon: item.icon,
    text: `Куплено: ${item.name}`,
    gains: [`−${fmt(item.price)} ₽`],
    type: 'shop'
  });

  checkAchievements();
  save();
  renderAll();
  if (item.permanent) renderActions();

  toast(`${item.icon} ${item.name} — Куплено`, 'good');
  playSound('coin');
  haptic('success');
}

let backupPromptShown = false;

function looksFreshSave() {
  return state.xp === 0 && (Number(state.stats?.actionsTotal) || 0) === 0 && state.money <= 500;
}

function maybeOfferBackupRestore() {
  if (backupPromptShown || isResetting || sessionExpired || accountBanned) return false;
  if (!looksFreshSave()) return false;
  const backup = readSaveBackup();
  if (!backupHasProgress(backup)) return false;
  backupPromptShown = true;
  openModal(renderBackupRestoreSheet);
  return true;
}

function renderBackupRestoreSheet(el) {
  const backup = readSaveBackup();
  const xp = Number(backup?.xp) || 0;
  const money = Number(backup?.money) || 0;
  const actions = Number(backup?.stats?.actionsTotal) || 0;
  el.innerHTML = `
    <div class="sheet-emoji">🛟</div>
    <h3 class="sheet-title">Нашлась резервная копия</h3>
    <p class="sheet-text">Похоже, последнее сохранение не загрузилось. На устройстве остался прошлый прогресс: ${fmt(xp)} XP, ${rub(money)}, действий: ${fmt(actions)}. Вернуть его?</p>
    <div class="sheet-actions">
      <button class="btn btn-ghost" data-close>Не надо</button>
      <button class="btn btn-primary" id="restoreBackup">Восстановить</button>
    </div>
  `;
  $('#restoreBackup', el)?.addEventListener('click', () => {
    const saved = readSaveBackup();
    if (!saved) { closeModal(); return; }
    const restored = loadState(JSON.stringify(saved));
    Object.keys(state).forEach((key) => delete state[key]);
    Object.assign(state, restored);
    archiveOldEvents(state.log);
    haptic('success');
    saveNow();
    applyOfflineRegen();
    renderAll();
    renderLog();
    if (cloudReady) { cloudPending = true; flushCloudSave(); }
    closeModal();
    toast('🛟 Прогресс восстановлен из резервной копии', 'good');
  });
}

function renderResetConfirm(el) {
  el.innerHTML = `
    <div class="sheet-emoji">🔄</div>
    <h3 class="sheet-title">Начать службу заново?</h3>
    <p class="sheet-text">Весь прогресс, деньги и уровни будут сброшены${cloudReady ? ' также в аккаунте Telegram' : ' на этом устройстве'}. Как будто снова призыв. Восстановить прогресс не получится.</p>
    <label class="confirm-reset-field">
      <span>Напишите слово «Сбросить», чтобы подтвердить</span>
      <input class="name-input" id="resetConfirmInput" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Сбросить" aria-label="Подтверждение сброса" />
    </label>
    <div class="sheet-actions">
      <button class="btn btn-ghost" data-close>Отмена</button>
      <button class="btn btn-danger" id="confirmReset" disabled>Сбросить</button>
    </div>
  `;

  const btn = $('#confirmReset', el);
  const input = $('#resetConfirmInput', el);
  const isConfirmed = () => (input?.value || '').trim().toLowerCase() === 'сбросить';
  const syncConfirm = () => { if (btn) btn.disabled = !isConfirmed(); };
  input?.addEventListener('input', syncConfirm);
  input?.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    if (isConfirmed()) btn?.click();
  });
  syncConfirm();
  if (btn) {
    btn.addEventListener('click', async () => {
      if (!isConfirmed()) {
        toast('Напишите слово «Сбросить» для подтверждения', 'info');
        input?.focus();
        return;
      }
      if (tg?.initData && !cloudReady) {
        toast('Для сброса подключитесь к облаку и перезапустите игру.', 'bad');
        return;
      }
      if (cloudReady) {
        if (cloudSaving || cloudConflict) { toast('Сначала разрешите конфликт или дождитесь сохранения', 'info'); return; }
        btn.disabled = true;
        try {
          const result = await cloudRequest('save', defaultState(), cloudRevision);
          if (result.conflict) throw new Error('conflict');
          localStorage.removeItem(CLOUD_META_KEY);
        } catch {
          btn.disabled = false;
          toast('Не удалось сбросить облачное сохранение. Проверьте соединение.', 'bad');
          return;
        }
      }
      isResetting = true;
      clearTimeout(saveTimer);
      try {
        localStorage.removeItem(SAVE_KEY);
        localStorage.removeItem(`${SAVE_KEY}.backup`);
        localStorage.removeItem(`${SAVE_KEY}.recovery`);
      } catch (e) {
        /* игнорируем */
      }
      window.location.reload();
    });
  }
}

