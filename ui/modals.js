/* Модалки, шторки и подтверждения. */
'use strict';

/* ---------- modals ---------- */

let modalQueue = [];
let modalOpen = false;

function openModal(renderer) {
  modalQueue.push(renderer);
  if (!modalOpen) showNextModal();
}

function showNextModal() {
  const renderer = modalQueue.shift();

  if (!renderer) {
    profileAvatarDraft = null;
    modalOpen = false;
    els.modal.classList.remove('is-open');
    els.modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    return;
  }

  modalOpen = true;
  document.body.classList.add('modal-open');
  els.modal.classList.add('is-open');
  els.modal.setAttribute('aria-hidden', 'false');
  els.sheet.innerHTML = '';
  profileAvatarDraft = null;
  renderer(els.sheet);
  els.sheet.scrollTop = 0;
}

function closeModal() {
  if (!state.nameChosen && $('#profileForm', els.sheet)) return;
  showNextModal();
}

function renderLevelSheet(el, rank, gained) {
  const index = RANKS.findIndex((entry) => entry.title === rank.title);
  const story = RANK_STORY[index] || null;
  el.innerHTML = `
    <div class="sheet-emoji">${rank.emoji}</div>
    <h3 class="sheet-title">Новый уровень!</h3>
    <p class="sheet-text">Теперь твой уровень — <b class="rank-text" data-rank="${rank.title}">${rank.title}</b>.</p>
    ${story ? `<blockquote class="quote album-quote">${escapeHtml(story.text)}</blockquote>` : ''}
    <div class="sheet-rewards">
      <span class="reward-pill">+${gained * 10} ⚡ к максимуму</span>
      <span class="reward-pill">+${gained * 5} ❤️ к максимуму</span>
    </div>
    <button class="btn btn-primary" data-close>Служу Отечеству!</button>
  `;
}

// Единый редактор профиля: аватарка и ник.
let profileAvatarDraft = null;

function renderProfileSheet(el, options = {}) {
  const required = Boolean(options.required);
  const focusName = options.focusName !== false;
  const draft = { value: state.avatar, mini: state.avatarMini, render: null };
  profileAvatarDraft = draft;

  const preview = (value) => value ? `<img src="${value}" alt="Аватарка бойца">` : '🪖';

  el.innerHTML = `
    <h3 class="sheet-title">${required ? 'Знакомство' : 'Профиль бойца'}</h3>
    <p class="sheet-text">${required ? 'Выбери ник и, если хочешь, поставь свою аватарку.' : 'Аватарка и ник — в одном редакторе.'}</p>
    <div class="avatar-preview" id="profileAvatarPreview">${preview(draft.value)}</div>
    <div class="avatar-actions">
      <button class="btn btn-ghost" type="button" id="avatarPick">${draft.value ? 'Заменить фото' : 'Загрузить фото'}</button>
      <button class="btn btn-ghost" type="button" id="avatarRemove"${draft.value ? '' : ' hidden'}>Удалить</button>
    </div>
    <form id="profileForm">
      <label class="name-label" for="profileName">Ник бойца</label>
      <input id="profileName" class="name-input" maxlength="24" required autocomplete="nickname" value="${escapeHtml(state.name || '')}">
      <p class="name-error" id="profileError" aria-live="polite"></p>
      <div class="sheet-actions${required ? ' is-single' : ''}">
        ${required ? '' : '<button class="btn btn-ghost" type="button" data-close>Отмена</button>'}
        <button class="btn btn-primary" type="submit">Сохранить</button>
      </div>
    </form>
  `;

  const syncAvatar = () => {
    const box = $('#profileAvatarPreview', el);
    if (box) box.innerHTML = preview(draft.value);
    const pick = $('#avatarPick', el);
    if (pick) pick.textContent = draft.value ? 'Заменить фото' : 'Загрузить фото';
    const remove = $('#avatarRemove', el);
    if (remove) remove.hidden = !draft.value;
  };
  draft.render = syncAvatar;

  $('#avatarPick', el)?.addEventListener('click', () => els.avatarInput?.click());
  $('#avatarRemove', el)?.addEventListener('click', () => {
    draft.value = '';
    draft.mini = '';
    syncAvatar();
    haptic();
  });

  const form = $('#profileForm', el);
  const input = $('#profileName', el);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = input.value.trim();
    if (!name) { $('#profileError', el).textContent = 'Введите ник'; input.focus(); return; }
    state.name = name;
    state.nameChosen = true;
    state.avatar = draft.value;
    state.avatarMini = draft.mini;
    renderAvatar(true);
    renderAll();
    save();
    closeModal();
    haptic('success');
    toast(required ? `Добро пожаловать, ${name}!` : 'Профиль обновлён', 'good');
    if (required) showTutorial();
  });
  input.addEventListener('input', () => { $('#profileError', el).textContent = ''; });
  if (focusName) input.focus();
}

const AVATAR_SIZE = 256;
const AVATAR_MINI_SIZE = 96;
const AVATAR_MAX_SOURCE = 12 * 1024 * 1024;

function drawAvatar(source, size, quality) {
  const width = source.width || source.naturalWidth || 0;
  const height = source.height || source.naturalHeight || 0;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Браузер не поддерживает обработку фото');
  ctx.fillStyle = '#171d11';
  ctx.fillRect(0, 0, size, size);
  const scale = Math.max(size / width, size / height);
  const drawWidth = width * scale;
  const drawHeight = height * scale;
  ctx.drawImage(source, (size - drawWidth) / 2, (size - drawHeight) / 2, drawWidth, drawHeight);
  return canvas.toDataURL('image/jpeg', quality);
}

function loadAvatarBitmap(file) {  if (typeof createImageBitmap === 'function') {
    return createImageBitmap(file, { imageOrientation: 'from-image' })
      .catch(() => createImageBitmap(file));
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Не удалось открыть изображение')); };
    img.src = url;
  });
}

async function fileToAvatar(file) {
  if (!file || !file.type.startsWith('image/')) throw new Error('Выбери файл изображения');
  if (file.size > AVATAR_MAX_SOURCE) throw new Error('Файл слишком большой — до 12 МБ');
  let source;
  try {
    source = await loadAvatarBitmap(file);
  } catch {
    throw new Error('Не удалось открыть фото — подойдёт JPG или PNG');
  }
  const width = source.width || source.naturalWidth || 0;
  const height = source.height || source.naturalHeight || 0;
  if (!width || !height) throw new Error('Не удалось прочитать изображение');
  const avatar = drawAvatar(source, AVATAR_SIZE, 0.86);
  const avatarMini = drawAvatar(source, AVATAR_MINI_SIZE, 0.8);
  if (typeof source.close === 'function') source.close();
  return { avatar, avatarMini };
}

// Старые сохранения хранили только большую аватарку — готовим мини-копию
// для рейтинга один раз при запуске.
function ensureAvatarMini() {
  if (!state.avatar || state.avatarMini) return;
  const img = new Image();
  img.onload = () => {
    if (!state.avatar || state.avatarMini) return;
    try {
      state.avatarMini = drawAvatar(img, AVATAR_MINI_SIZE, 0.8);
      save();
    } catch { /* игнорируем */ }
  };
  img.src = state.avatar;
}

async function applyAvatarFile(file) {
  try {
    const result = await fileToAvatar(file);
    haptic('success');
    if (profileAvatarDraft) {
      profileAvatarDraft.value = result.avatar;
      profileAvatarDraft.mini = result.avatarMini;
      profileAvatarDraft.render?.();
      toast('Фото готово — нажми «Сохранить»', 'info');
      return;
    }
    state.avatar = result.avatar;
    state.avatarMini = result.avatarMini;
    renderAvatar(true);
    renderAll();
    save();
    toast('Аватарка обновлена', 'good');
  } catch (error) {
    haptic('error');
    toast(error?.message || 'Не удалось обработать фото', 'bad');
  }
}

function renderEventSheet(el, result) {
  const { ev, gains, bad } = result;

  el.innerHTML = `
    <div class="sheet-emoji">${ev.icon}</div>
    <h3 class="sheet-title">${ev.title}</h3>
    <p class="sheet-text">${ev.text}</p>
    ${gains.length ? `<div class="sheet-rewards">${gains.map((g) => `<span class="reward-pill ${bad ? 'is-bad' : ''}">${g}</span>`).join('')}</div>` : ''}
    <button class="btn btn-primary" data-close>Принято</button>
  `;
}

async function adminRequest(action, target, data, revision) {
  const response = await fetch(CLOUD_URL, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ initData: tg.initData, sessionId: cloudSessionId, mode: 'admin', action, target, data, revision }),
    signal: AbortSignal.timeout(15000)
  });
  const result = await response.json();
  if (result.session_expired) { expireSession(); throw new Error('Сессия завершена'); }
  if (result.conflict) throw new Error('Сохранение изменилось. Загрузите игрока заново.');
  if (!response.ok) throw new Error('Операция отклонена сервером');
  return result;
}

// Ранг определяется опытом: выбор ранга устанавливает его начальный порог,
// а ручное редактирование опыта сразу обновляет выбранный ранг.
function bindAdminRank(select, xpInput) {
  select.innerHTML = RANKS.map((rank, index) => `<option value="${index}">${rank.title} · от ${fmt(rank.xp)} XP</option>`).join('');
  const syncFromXp = () => {
    const xp = Number(xpInput.value);
    if (xpInput.value.trim() && Number.isSafeInteger(xp) && xp >= 0) select.value = String(rankIndexFor(xp));
  };
  select.addEventListener('change', () => { xpInput.value = RANKS[Number(select.value)].xp; });
  xpInput.addEventListener('input', syncFromXp);
  syncFromXp();
}

function adminItemRows(data) {
  const inventory = data.inventory || {};
  const purchases = data.purchases || {};
  const rows = SHOP.map((item) => {
    const count = item.permanent ? Number(purchases[item.id] || 0) : Number(inventory[item.id] || 0);
    return `<div class="admin-item-row"><span class="admin-item-name">${item.icon} <b>${escapeHtml(item.name)}</b><small>${item.permanent ? 'Постоянный предмет' : 'Расходник'}</small></span><input class="admin-item-count" data-admin-count="${item.id}" type="number" min="0" max="1000000" value="${count}" aria-label="Количество ${escapeHtml(item.name)}"><button type="button" data-admin-item="${item.id}" data-admin-delta="-1" aria-label="Убавить ${escapeHtml(item.name)}">−</button><button type="button" data-admin-item="${item.id}" data-admin-delta="1" aria-label="Добавить ${escapeHtml(item.name)}">+</button><button type="button" class="admin-item-edit" data-admin-edit="${item.id}" aria-label="Изменить ${escapeHtml(item.name)}">✎</button></div>`;
  }).join('');
  return `<div class="admin-items" id="adminItems"><h4>Предметы и улучшения</h4><p class="sheet-text">Изменения применятся после нажатия общей кнопки сохранения.</p>${rows}</div>`;
}

function localGrantRow() {
  return `<div class="admin-grant"><h3>Выдать предмет</h3><p>Добавляет предмет в локальный инвентарь для проверки.</p><div class="admin-grant-row"><select id="localAdminItem">${SHOP.map((item) => `<option value="${item.id}">${item.icon} ${item.name}</option>`).join('')}</select><input id="localAdminItemCount" type="number" min="1" max="1000000" step="1" value="1" aria-label="Количество предметов"><button class="btn btn-primary" id="localAdminGrant">Выдать</button></div></div>`;
}

function changeAdminItem(data, item, delta) {
  const bucket = item.permanent ? (data.purchases ||= {}) : (data.inventory ||= {});
  const current = Math.max(0, Number(bucket[item.id]) || 0);
  const next = Math.max(0, current + delta);
  const actual = next - current;
  if (!actual) return;
  bucket[item.id] = next;
  if (item.permanent) {
    const effects = { pillow: ['maxEnergy', 15], boots: ['maxEnergy', 8], locker: ['maxHp', 15], kettle: ['morale', 6] };
    const effect = effects[item.id];
    if (effect) data[effect[0]] = Math.max(effect[0] === 'maxEnergy' || effect[0] === 'maxHp' ? 100 : 0, (Number(data[effect[0]]) || 0) + effect[1] * actual);
    if (item.id === 'pillow' || item.id === 'boots') data.energy = Math.min(Number(data.maxEnergy) || 100, Number(data.energy) || 0);
    if (item.id === 'locker') data.hp = Math.min(Number(data.maxHp) || 100, Number(data.hp) || 0);
    data.morale = clamp(Number(data.morale) || 0, 0, 100);
  }
}

function renderAdmin(el) {
  el.innerHTML = `<h3 class="sheet-title">Управление игроками</h3>
    <p class="sheet-text">Поиск по последним 100 игрокам или точный поиск по Telegram ID.</p>
    <label class="admin-label">Поиск <input id="adminSearch" placeholder="Имя или Telegram ID" autocomplete="off"></label>
    <div id="adminList">Загрузка…</div>
    <label class="admin-label">Telegram ID <input id="adminTarget" inputmode="numeric" placeholder="Telegram ID"></label>
    <button class="btn btn-ghost" id="adminLoad">Загрузить игрока</button>
    <div id="adminEditor"></div>`;
  const list = $('#adminList', el);
  const target = $('#adminTarget', el);
  const editor = $('#adminEditor', el);
  let players = [];
  function showPlayers() {
    const query = $('#adminSearch', el).value.trim().toLocaleLowerCase();
    const matches = players.filter(p => `${p.name} ${p.telegram_id}`.toLocaleLowerCase().includes(query));
    list.innerHTML = matches.map(p => `<button class="admin-player" data-id="${escapeHtml(p.telegram_id)}"><b>${escapeHtml(p.name)}</b><span>${escapeHtml(p.telegram_id)} · ${fmt(p.xp)} XP${p.banned ? ' · заблокирован' : ''}</span></button>`).join('') || 'Игроки не найдены';
  }
  $('#adminSearch', el).addEventListener('input', showPlayers);
  adminRequest('list').then(result => {
    if (!el.isConnected) return;
    players = result.players;
    showPlayers();
  }).catch(() => { list.textContent = 'Не удалось загрузить список'; });
  list.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) { target.value = b.dataset.id; $('#adminLoad', el).click(); } });
  $('#adminLoad', el).addEventListener('click', async () => {
    const id = target.value.trim();
    if (!/^\d{1,20}$/.test(id)) { toast('Введите Telegram ID', 'bad'); return; }
    try {
      const player = await adminRequest('get', id);
      editor.innerHTML = `<h3 class="admin-title">Редактирование игрока</h3>
        <p class="sheet-text">ID: ${escapeHtml(id)} · ревизия ${player.revision}${player.banned ? ' · заблокирован' : ''}</p>
        <div class="admin-grid">
          <label>Имя <input id="adminName" maxlength="64"></label>
          <label>Ранг <select id="adminRank"></select></label>
          <label>Опыт (XP) <input id="adminXp" type="number" min="0" max="1000000" step="1"></label>
          <label>Деньги (₽) <input id="adminMoney" type="number" min="0" max="1000000000" step="1"></label>
         <label>Энергия <input id="adminEnergy" type="number" min="0" max="500" step="1"></label>
          <label>Максимум энергии <input id="adminMaxEnergy" type="number" min="100" max="500" step="1"></label>
          <label>Здоровье <input id="adminHp" type="number" min="0" max="300" step="1"></label>
          <label>Максимум здоровья <input id="adminMaxHp" type="number" min="100" max="300" step="1"></label>
           <label>Боевой дух <input id="adminMorale" type="number" min="0" max="100" step="1"></label>
         </div>
         <div class="admin-grant"><h4>Выдать предмет</h4><div class="admin-grant-row"><select id="adminGrantItem">${SHOP.map((item) => `<option value="${item.id}">${item.icon} ${item.name}</option>`).join('')}</select><input id="adminGrantAmount" type="number" min="1" max="1000000" value="1" inputmode="numeric" aria-label="Количество предметов"><button type="button" class="btn btn-ghost" id="adminGrantButton">Выдать</button></div></div>
         ${adminItemRows(player.data)}
         <div class="admin-history"><h4>История сохранений</h4><p class="sheet-text">Последние 12 ревизий. Восстановление создаёт новую ревизию, текущая остаётся в истории.</p><div id="adminHistory">Загрузка…</div></div>
        <details class="admin-advanced"><summary>Полное сохранение (JSON)</summary><p class="sheet-text">Для опытных пользователей: ошибки могут повредить прогресс. Сохраняется отдельно от полей выше.</p><textarea id="adminData" rows="12" spellcheck="false"></textarea><button class="btn btn-ghost" id="adminSaveJson">Сохранить JSON</button></details>
         <button class="btn btn-primary" id="adminSave">Сохранить изменения</button>
         <button class="btn btn-ghost" id="adminBan">${player.banned ? 'Разблокировать' : 'Заблокировать'}</button>
        <button class="btn btn-danger" id="adminReset">Сбросить прогресс</button>`;
      const fields = { Name: 'name', Xp: 'xp', Money: 'money', Energy: 'energy', MaxEnergy: 'maxEnergy', Hp: 'hp', MaxHp: 'maxHp', Morale: 'morale' };
      for (const [suffix, key] of Object.entries(fields)) $(`#admin${suffix}`, editor).value = player.data[key] ?? (key === 'maxEnergy' || key === 'maxHp' ? 100 : key === 'name' ? '' : 0);
      bindAdminRank($('#adminRank', editor), $('#adminXp', editor));
      $('#adminData', editor).value = JSON.stringify(player.data, null, 2);
      adminRequest('history', id).then((result) => {
        const box = $('#adminHistory', editor);
        if (!box) return;
        const entries = Array.isArray(result.history) ? result.history : [];
        if (!entries.length) { box.textContent = 'История пока пуста — она начнёт заполняться с этого момента'; return; }
        box.innerHTML = entries.map((entry) => {
          const when = entry.createdAt ? new Date(entry.createdAt).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
          const current = entry.revision === player.revision;
          return `<div class="admin-history-row"><div><b>ревизия ${entry.revision}${current ? ' · сейчас' : ''}</b><small>${when} · ${fmt(entry.xp)} XP · ${rub(entry.money)} · ${fmt(entry.actions)} действий</small></div><button class="btn btn-ghost" data-history-revision="${entry.revision}"${current ? ' disabled' : ''}>Вернуть</button></div>`;
        }).join('');
        box.addEventListener('click', async (event) => {
          const button = event.target.closest('[data-history-revision]');
          if (!button || button.disabled) return;
          const revision = Number(button.dataset.historyRevision);
          if (!confirm(`Вернуть сохранение игрока ${id} к ревизии ${revision}? Текущее состояние останется в истории.`)) return;
          try {
            await adminRequest('restore', id, null, revision);
            toast('Сохранение восстановлено', 'good');
            $('#adminLoad', el).click();
          } catch (err) { toast(err.message, 'bad'); }
        });
      }).catch(() => {
        const box = $('#adminHistory', editor);
        if (box) box.textContent = 'История недоступна: примените миграцию истории и обновите Edge Function';
      });
      const submit = async (data) => {
        if (!confirm(`Сохранить изменения игрока ${id}?`)) return;
        try { await adminRequest('save', id, data, player.revision); toast('Сохранение обновлено', 'good'); $('#adminLoad', el).click(); }
        catch (err) { toast(err.message, 'bad'); }
      };
      const draft = { ...player.data, inventory: { ...(player.data.inventory || {}) }, purchases: { ...(player.data.purchases || {}) } };
      const syncItemDraft = () => {
        SHOP.forEach((item) => {
          const input = $(`[data-admin-count="${item.id}"]`, editor);
          const bucket = item.permanent ? draft.purchases : draft.inventory;
          if (!input || !bucket) return;
          const value = Math.max(0, Math.min(1000000, Number(input.value) || 0));
          const old = Number(bucket[item.id] || 0);
          changeAdminItem(draft, item, value - old);
          input.value = String(value);
        });
      };
      $('#adminGrantButton', editor).onclick = () => {
        const item = SHOP.find((entry) => entry.id === $('#adminGrantItem', editor).value);
        const amount = Number($('#adminGrantAmount', editor).value);
        if (!item || !Number.isSafeInteger(amount) || amount < 1 || amount > 1000000) { toast('Введите корректное количество', 'bad'); return; }
        const input = $(`[data-admin-count="${item.id}"]`, editor);
        input.value = String(Math.min(1000000, (Number(input.value) || 0) + amount));
        toast(`${item.icon} Добавлено в изменения: ${item.name} ×${amount}`, 'info');
      };
      editor.addEventListener('input', (event) => {
        const input = event.target.closest('[data-admin-count]');
        if (!input) return;
        const item = SHOP.find((entry) => entry.id === input.dataset.adminCount);
        if (item) input.value = String(Math.max(0, Math.min(1000000, Number(input.value) || 0)));
      });
      editor.addEventListener('click', (event) => {
        const button = event.target.closest('[data-admin-item]');
        const edit = event.target.closest('[data-admin-edit]');
        const item = SHOP.find((entry) => entry.id === (button?.dataset.adminItem || edit?.dataset.adminEdit));
        if (!item) return;
        if (!edit) {
          const input = $(`[data-admin-count="${item.id}"]`, editor);
          input.value = String(Math.max(0, Math.min(1000000, (Number(input.value) || 0) + Number(button.dataset.adminDelta))));
          return;
        }
        openModal((modalEl) => {
          modalEl.innerHTML = `<h3 class="sheet-title">Изменить предмет</h3><p class="sheet-text">${item.icon} ${escapeHtml(item.name)}</p><div class="admin-adjust-choice"><button type="button" class="is-active" data-adjust="1">Прибавить</button><button type="button" data-adjust="-1">Убавить</button></div><label class="admin-label">Количество<input id="adminItemAmount" type="number" min="1" max="1000000" value="1" inputmode="numeric"></label><div class="sheet-actions"><button class="btn btn-ghost" data-close>Отмена</button><button class="btn btn-primary" id="applyAdminItem">Применить</button></div>`;
          let direction = 1;
          $$('.admin-adjust-choice button', modalEl).forEach((choice) => choice.onclick = () => { direction = Number(choice.dataset.adjust); $$('.admin-adjust-choice button', modalEl).forEach((b) => b.classList.toggle('is-active', b === choice)); });
          $('#applyAdminItem', modalEl).onclick = () => {
            const amount = Number($('#adminItemAmount', modalEl).value);
            if (!Number.isSafeInteger(amount) || amount < 1 || amount > 1000000) { toast('Введите корректное количество', 'bad'); return; }
            const input = $(`[data-admin-count="${item.id}"]`, editor);
            input.value = String(Math.max(0, Math.min(1000000, (Number(input.value) || 0) + amount * direction)));
            closeModal();
          };
        });
      });
      $('#adminSave', editor).onclick = () => {
        const data = { ...player.data };
        for (const [suffix, key] of Object.entries(fields)) {
          const input = $(`#admin${suffix}`, editor);
          if (key === 'name') { data.name = input.value.trim(); if (!data.name) { toast('Введите имя', 'bad'); return; } }
          else { if (!input.value.trim() || !input.checkValidity() || !Number.isSafeInteger(Number(input.value))) { toast('Проверьте значения полей', 'bad'); return; } data[key] = Number(input.value); }
        }
        syncItemDraft();
        data.inventory = draft.inventory;
        data.purchases = draft.purchases;
        data.maxEnergy = draft.maxEnergy || data.maxEnergy;
        data.maxHp = draft.maxHp || data.maxHp;
        if (data.energy > data.maxEnergy || data.hp > data.maxHp) { toast('Значение не может превышать максимум', 'bad'); return; }
        submit(data);
      };
      $('#adminSaveJson', editor).onclick = () => {
        let data;
        try { data = JSON.parse($('#adminData', editor).value); } catch { toast('Некорректный JSON', 'bad'); return; }
        if (!data || typeof data !== 'object' || Array.isArray(data)) { toast('JSON должен содержать объект', 'bad'); return; }
        submit(data);
      };
      $('#adminBan', editor).onclick = async () => {
        if (!confirm(`${player.banned ? 'Разблокировать' : 'Заблокировать'} игрока ${id}?`)) return;
        try { await adminRequest(player.banned ? 'unban' : 'ban', id); toast('Статус обновлён', 'good'); $('#adminLoad', el).click(); }
        catch (err) { toast(err.message, 'bad'); }
      };
      $('#adminReset', editor).onclick = async () => {
        if (!confirm(`Сбросить прогресс игрока ${id}? Предыдущая версия будет сохранена в журнале.`)) return;
        const fresh = defaultState();
        fresh.name = player.data.name || 'Срочник';
        try { await adminRequest('save', id, fresh, player.revision); toast('Прогресс сброшен', 'good'); $('#adminLoad', el).click(); }
        catch (err) { toast(err.message, 'bad'); }
      };
    } catch (err) { toast(err.message, 'bad'); }
  });
}

