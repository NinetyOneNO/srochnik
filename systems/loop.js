/* Игровой цикл: тик, регенерация, завершение занятий. */
'use strict';

/* ---------- game loop ---------- */

let lastCareKey = '';
let lastPackageState = '';
let lastMapBusyKey = '';
let gameTickTimer = 0;

function updateCareLive() {
  const pkg = packageState();
  if (lastPackageState === 'onway' && pkg === 'ready') {
    toast('📦 Посылка из дома прибыла', 'good');
    notifyPlayer('Посылка прибыла', 'Забери посылку на КПП.');
    playSound('success');
  }
  lastPackageState = pkg;
  const pkgMin = pkg === 'onway' ? Math.ceil((state.package.readyAt - Date.now()) / 60000) : 0;
  const leaveMin = state.leaveAt > Date.now() ? Math.ceil((state.leaveAt - Date.now()) / 60000) : 0;
  const hpFull = state.hp >= state.maxHp ? 1 : 0;
  const key = `${pkg}:${pkgMin}:${leaveMin}:${state.sickbay.used ? 1 : 0}:${hpFull}`;
  if (key === lastCareKey) return;
  lastCareKey = key;
  renderCare();
  renderKppCare();
}

function tick() {
  // В фоне телефон может замораживать таймеры и дорого перерисовывать DOM.
  // При возвращении visibilitychange вызывает tick() с актуальным временем.
  if (document.hidden) return;
  const now = Date.now();
  let changed = false;

  const done = Rules.completeActivity(state, now);
  if (done) {
    if (done.clearOnly) {
      state.busy = done.busy;
      toast(`${done.icon} ${done.title} завершено`, 'good');
      renderAll();
      save();
      return;
    }
    Object.assign(state, done.bookkeeping);
    renderActions();
    addXp(done.xpGain);
    dailyAdd('hours', done.hours);
    dailyAdd('earn', done.moneyGain);
    dailyAdd('main', 1);
    if (done.duty) dailyAdd('duty', 1);
    if (done.call) dailyAdd('call', 1);
    const gains = [`+${done.xpGain} XP`, `🕒 +${done.hours} игровых ч`];
    if (done.moneyGain > 0) gains.push(`+${fmt(done.moneyGain)} ₽`);
    if (done.moraleGain) gains.push(`${done.moraleGain > 0 ? '+' : ''}${done.moraleGain} 🔥`);
    state.busy = done.busy;
    pushLog({
      icon: done.icon,
      text: done.reward.flavor || `${done.title}: действие выполнено.`,
      gains,
      type: done.moraleGain < 0 ? 'bad' : 'good'
    });
    if (Math.random() < EVENT_CHANCE) {
      const event = triggerEvent();
      openModal((el) => renderEventSheet(el, event));
    }
    checkAchievements();
    renderAll();
    toast(`${done.icon} ${done.title} выполнено · награда получена`, 'good');
    notifyPlayer('Занятие завершено', `${done.title}: можно выбрать следующее занятие.`);
    playSound('success');
    changed = true;
  }

  if (state.sideBusy?.id && state.sideBusy.until <= now) {
    finishSideAction();
  }

  const regen = Rules.regenResources(state, now);
  state.energy = regen.energy;
  state.hp = regen.hp;
  state.lastEnergyAt = regen.lastEnergyAt;
  state.lastHpAt = regen.lastHpAt;
  if (regen.energyGained || regen.hpGained) changed = true;

  if (changed) {
    renderHero();
    save();
  }

  updateActionStates();
  updateDutyStatuses();
  renderStatusLine();
  updateEnergyPopover();
  if ($('[data-panel="actions"]')?.classList.contains('is-active')) renderCurrentDuty();
  updateCareLive();
  checkDailyReset();
  updateDailyTimer();
  // Карта не меняется каждую секунду: не заставляем мобильный браузер
  // заново пересчитывать её стеклянные узлы без изменения состояния.
  const mapBusyKey = state.busy?.id ? `${state.busy.id}:${state.busy.until}` : '';
  if (mapBusyKey !== lastMapBusyKey) {
    lastMapBusyKey = mapBusyKey;
    renderMap();
  }
  if (pruneLog(now)) { renderLog(); save(); }

}

function scheduleGameTick() {
  clearTimeout(gameTickTimer);
  if (document.hidden) return;
  const active = Boolean(state.busy?.id) || Boolean(state.sideBusy?.id);
  const actionsOpen = $('[data-panel="actions"]')?.classList.contains('is-active');
  gameTickTimer = window.setTimeout(() => {
    tick();
    scheduleGameTick();
  }, active || actionsOpen ? 1000 : 5000);
}

