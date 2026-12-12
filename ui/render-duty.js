/* Наряд дня. */
'use strict';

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

