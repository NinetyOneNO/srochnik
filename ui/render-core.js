/* Общие рендеры: тосты, настройки, статус, деньги, renderAll. */
'use strict';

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

