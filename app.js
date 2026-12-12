/* Точка входа: загрузка игры после всех модулей. */
'use strict';

async function boot() {
  initTelegram();
  await initializeCloud();
  applyOfflineRegen();
  checkDailyReset(false);
  seedLog();
  els.quote.textContent = pick(QUOTES);
  renderActions();
  renderAll();
  applyMapView();
  renderLog();
  bindEvents();
  updateAdminTab();
  tick();
  checkAchievements(true);
  setTab(adminViewOn() ? 'players' : 'map');
  save();
  ensureAvatarMini();


  scheduleGameTick();
  window.setInterval(() => { if (!document.hidden) refreshCloud(); }, 15000);
  window.setInterval(() => { if (!document.hidden && cloudReady) refreshLeaderboard(); }, 60000);
  window.setInterval(() => {
    if (document.hidden) return;
    if ($('[data-panel="hero"]')?.classList.contains('is-active')) updateHpHint();
  }, 1000);
  if (maybeOfferBackupRestore()) return;
  if (!state.nameChosen) openModal((el) => renderProfileSheet(el, { required: true, focusName: true }));
  else if (state.tutorialSeen) maybeShowNotifySetup();
  else showTutorial();
}

boot();


