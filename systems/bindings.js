/* Все обработчики событий интерфейса в одном месте. */
'use strict';

function bindEvents() {
  $('#activityTop')?.addEventListener('click', () => { setTab('actions'); haptic(); });
  $('#clearArchiveBtn')?.addEventListener('click', () => openModal((el) => {
    const count = readLogArchive().length;
    el.innerHTML = `<h3 class="sheet-title">Очистить старые события?</h3><p class="sheet-text">Будет удалён только локальный архив событий старше 24 часов: ${count} записей. Прогресс и недавние события сохранятся.</p><div class="sheet-actions"><button class="btn btn-ghost" data-close>Отмена</button><button class="btn btn-danger" id="confirmClearArchive">Очистить</button></div>`;
    $('#confirmClearArchive', el).addEventListener('click', () => {
      try {
        if (!archiveOldEvents(state.log)) throw new Error('archive unavailable');
        localStorage.removeItem(LOG_ARCHIVE_KEY);
        state.log = state.log.filter((entry) => Number(entry.t) >= Date.now() - LOG_RETENTION_MS);
        save(); renderLog(); closeModal(); toast('🧹 Старые события удалены', 'good');
      } catch { toast('Не удалось очистить локальный архив', 'bad'); }
    });
  }));
  $('#logMore')?.addEventListener('click', () => {
    logHoursShown = Math.min(24, logHoursShown + 1);
    renderLog();
  });
  $$('[data-theme-choice]').forEach((button) => button.addEventListener('click', () => {
    state.settings.theme = button.dataset.themeChoice === 'light' ? 'light' : 'dark';
    renderSettings();
    save();
  }));
  $$('[data-back]').forEach((button) => { button.textContent = '← Гарнизон'; });
  const energyButton = $('#energyDetailsBtn');
  const energyPopover = $('#energyPopover');
  energyButton?.addEventListener('click', (event) => {
    event.stopPropagation();
    energyPopover.hidden = !energyPopover.hidden;
    energyButton.setAttribute('aria-expanded', String(!energyPopover.hidden));
    updateEnergyPopover();
  });
  document.addEventListener('click', (event) => {
    if (!energyPopover || event.target.closest('#energyDetailsBtn')) return;
    energyPopover.hidden = true;
    energyButton?.setAttribute('aria-expanded', 'false');
  });
  $('#healthDetailsBtn')?.addEventListener('click', () => openModal((el) => renderRecoverySheet(el, 'health')));
  $('#rankBadge')?.addEventListener('click', () => openModal(renderLevelsSheet));
  $('#claimLoginReward')?.addEventListener('click', claimLoginReward);
  $('#inventoryList')?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-use-item]');
    if (button) useInventoryItem(button.dataset.useItem);
  });
  $('#inventoryTabs')?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-inventory-tab]');
    if (!button) return;
    inventoryTab = button.dataset.inventoryTab;
    inventoryFilters.clear();
    renderInventory();
  });
  $('#inventoryFilters')?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-inventory-filter]');
    if (!button) return;
    const category = button.dataset.inventoryFilter;
    if (inventoryFilters.has(category)) inventoryFilters.delete(category);
    else inventoryFilters.add(category);
    renderInventory();
  });
  $('#locationFilters')?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-location-filter]');
    if (!button) return;
    locationFilter = locationFilter === button.dataset.locationFilter ? null : button.dataset.locationFilter;
    renderDutyPicker();
    renderActions();
  });
  if (els.profileTop) els.profileTop.addEventListener('click', () => setTab('hero'));
  if (els.editNameBtn) els.editNameBtn.addEventListener('click', () => openModal((el) => renderProfileSheet(el, { focusName: true })));
  if (els.avatarBtn) els.avatarBtn.addEventListener('click', () => { haptic(); playSound('click'); openModal((el) => renderProfileSheet(el, { focusName: false })); });
  if (els.avatarInput) els.avatarInput.addEventListener('change', () => {
    const file = els.avatarInput.files?.[0];
    els.avatarInput.value = '';
    if (file) applyAvatarFile(file);
  });
  const actionHost = $('.layout');
  if (actionHost) {
    actionHost.addEventListener('click', (e) => {
      const side = e.target.closest('[data-side-action]');
      if (side) {
        doSideAction(side.dataset.sideAction);
        return;
      }
      const card = e.target.closest('[data-action]');
      if (!card) return;
      const actionId = card.dataset.action;
      if (card.dataset.dutyType) {
        const type = card.dataset.dutyType;
        const fresh = state.duty?.date !== gameDayKey() || !state.duty?.picked;
        if (fresh) {
          state.duty = { date: gameDayKey(), type, picked: true };
          renderActions();
        } else if (state.duty?.type !== type) {
          const assigned = DUTIES[dutyType()];
          toast(`Сегодня наряд: ${assigned ? assigned.title.toLowerCase() : 'другой'}`, 'info');
          return;
        }
      }
      doAction(actionId);
    });
  }

  $$('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const root = btn.dataset.tab;
      if (btn.classList.contains('is-active')) {
        // Повторное нажатие по активной вкладке возвращает её главный экран.
        tabMemory[root] = root;
        delete tabScroll[root];
        setTab(root);
      } else {
        setTab(tabMemory[root] || root, { restoreScroll: true, restore: true });
      }
      haptic();
      playSound('click');
    });
  });

  if (els.mapStage) {
    els.mapStage.addEventListener('click', (e) => {
      const node = e.target.closest('[data-building]');
      if (!node) return;
      haptic();
      playSound('click');
      setTab(node.dataset.building);
    });
  }

  ['#mapGrid', '#mapList'].forEach((selector) => {
    const root = $(selector);
    if (!root) return;
    root.addEventListener('click', (event) => {
      const node = event.target.closest('[data-building]');
      if (!node) return;
      haptic();
      playSound('click');
      setTab(node.dataset.building);
    });
  });

  $$('[data-map-view]').forEach((button) => {
    button.addEventListener('click', () => setMapView(button.dataset.mapView));
  });

  $$('[data-back]').forEach((btn) => {
    btn.addEventListener('click', () => {
      haptic();
      playSound('click');
      setTab('map');
    });
  });
  $$('[data-back-more]').forEach((btn) => btn.addEventListener('click', () => setTab('more')));
  $$('[data-back-settings]').forEach((btn) => btn.addEventListener('click', () => setTab('settings')));
  $$('[data-more]').forEach((btn) => btn.addEventListener('click', () => setTab(btn.dataset.more)));

  const mapTutorialBtn = $('#mapTutorialBtn');
  if (mapTutorialBtn) mapTutorialBtn.addEventListener('click', () => showTutorial(true));

  $('#shopBtn').addEventListener('click', () => {
    haptic();
    setTab('shop');
  });

  if (els.shopList) {
    els.shopList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-buy]');
      if (btn) buyItem(btn.dataset.buy);
    });
  }

  if (els.canteenMenu) {
    els.canteenMenu.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-buy]');
      if (btn) buyItem(btn.dataset.buy);
    });
  }

  [els.careList, els.kppCareList].filter(Boolean).forEach((list) => {
    list.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-care]');
      if (!btn) return;
      const action = btn.dataset.care;
      if (action === 'sendPackage') sendPackage();
      else if (action === 'claimPackage') claimPackage();
      else if (action === 'useSickbay') useSickbay();
      else if (action === 'takeLeave') takeLeave();
      else if (action === 'visit') visit();
    });
  });
  if (els.healthList) els.healthList.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-buy]');
    if (btn) buyItem(btn.dataset.buy);
  });

  if (els.questBody) {
    els.questBody.addEventListener('click', (e) => {
      if (e.target.closest('[data-claim-quest]')) claimQuest();
    });
  }

  $('#settingsReset').addEventListener('click', () => {
    haptic();
    openModal(renderResetConfirm);
  });

  $$('[data-settings-tab]').forEach((button) => {
    button.addEventListener('click', () => {
      const next = button.dataset.settingsTab === 'notifications' ? 'notifications' : 'general';
      if (settingsTab === next) return;
      settingsTab = next;
      haptic();
      playSound('click');
      renderSettingsTab();
    });
  });

  $('#soundToggle').addEventListener('click', () => {
    state.settings.sound = !state.settings.sound;
    renderSettings();
    save();
    if (state.settings.sound) playSound('success');
    toast(state.settings.sound ? '🔊 Звуки включены' : '🔇 Звуки выключены', 'info');
  });
  $('#notifyToggle').addEventListener('click', toggleNotifications);
  $('#tgNotifyPackage')?.addEventListener('click', () => toggleTgNotify('package'));
  $('#tgNotifyAction')?.addEventListener('click', () => toggleTgNotify('action'));
  $('#tgNotifyEnergy')?.addEventListener('click', () => toggleTgNotify('energy'));
  [['#insetMinus', -TG_TOP_EXTRA_STEP], ['#insetPlus', TG_TOP_EXTRA_STEP]].forEach(([selector, step]) => {
    $(selector)?.addEventListener('click', () => {
      const next = clamp(topInsetExtra() + step, TG_TOP_EXTRA_MIN, TG_TOP_EXTRA_MAX);
      if (next === state.settings.tgTopExtra) return;
      state.settings.tgTopExtra = next;
      haptic();
      syncTelegramInsets();
      renderSettings();
      save();
    });
  });
  $('#cloudSaveBtn').addEventListener('click', async () => {
    if (!cloudReady) {
      toast('☁️ Откройте игру в Telegram и проверьте соединение', 'info');
      return;
    }
    if (cloudSaving || cloudChecking) {
      toast('☁️ Синхронизация уже выполняется', 'info');
      return;
    }
    clearTimeout(saveTimer);
    saveNow();
    clearTimeout(cloudTimer);
    await flushCloudSave();
    if (cloudReady && !cloudPending) toast('☁️ Сохранение синхронизировано', 'good');
  });
  $('#exportSaveBtn')?.addEventListener('click', exportSaveFile);
  $('#diagRow')?.addEventListener('click', () => openModal(renderErrorSheet));
  window.addEventListener('error', (event) => logClientError('error', event.message, `${event.filename}:${event.lineno}`));
  window.addEventListener('unhandledrejection', (event) => logClientError('promise', event.reason?.message || event.reason, 'unhandledrejection'));
  $('#importSaveBtn')?.addEventListener('click', () => $('#importSaveInput')?.click());
  $('#importSaveInput')?.addEventListener('change', (event) => {
    const input = event.target;
    const file = input.files && input.files[0];
    input.value = '';
    importSaveFromFile(file);
  });
  $('#cloudPullBtn')?.addEventListener('click', pullCloudSave);
  $('#tutorialBtn').addEventListener('click', () => showTutorial(true));
  $('#tutorialNext').addEventListener('click', advanceTutorial);
  const adminBtn = $('#adminBtn');
  if (adminBtn) adminBtn.addEventListener('click', () => { if (isAdmin && cloudReady) setTab(adminViewOn() ? 'players' : 'admin'); });
  $('#adminViewToggle')?.addEventListener('click', () => {
    const turningOn = !adminViewOn();
    state.settings.adminView = turningOn;
    save();
    updateAdminTab();
    setTab(turningOn ? 'players' : 'map');
    toast(turningOn ? '🛡️ Админский вид включён' : '👤 Админский вид выключен', 'info');
  });
  $('#adminLocalBtn')?.addEventListener('click', () => {
    if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) setTab('admin');
  });
  $('#tutorialSkip').addEventListener('click', closeTutorial);

  const leaderboardBtn = $('#leaderboardBtn');
  if (leaderboardBtn) {
    leaderboardBtn.addEventListener('click', async () => {
      haptic();
      staffTab = 'leaderboard';
      renderStaffTab();
      if (tg?.initData && cloudReady) {
        await refreshLeaderboard(true);
        renderStaffTab();
      }
    });
  }

  const achievementsBtn = $('#achievementsBtn');
  if (achievementsBtn) {
    achievementsBtn.addEventListener('click', () => {
      haptic();
      staffTab = 'achievements';
      renderStaffTab();
    });
  }

  if (els.demobAlbumBtn) {
    els.demobAlbumBtn.addEventListener('click', () => {
      haptic();
      showDemob();
    });
  }

  const demobClose = $('#demobClose');
  if (demobClose) demobClose.addEventListener('click', hideDemob);
  const demobStay = $('#demobStay');
  if (demobStay) {
    demobStay.addEventListener('click', () => {
      haptic();
      hideDemob();
      toast('😎 Дембель никуда не денется — служба продолжается', 'good');
    });
  }
  const demobNew = $('#demobNew');
  if (demobNew) {
    demobNew.addEventListener('click', () => {
      haptic();
      hideDemob();
      openModal(renderResetConfirm);
    });
  }

  els.demob.addEventListener('click', (e) => {
    if (e.target === els.demob) hideDemob();
  });

  els.modal.addEventListener('click', (e) => {
    if (e.target === els.modal || e.target.closest('[data-close]')) {
      closeModal();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (els.demob.classList.contains('is-open')) {
      hideDemob();
      return;
    }
    if (modalOpen) closeModal();
  });

  window.addEventListener('pagehide', saveNow);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveNow();
    else {
      tick();
      renderStatusLine();
      refreshCloud();
      scheduleGameTick();
    }
  });
  window.addEventListener('pageshow', () => {
    tick();
    renderStatusLine();
    scheduleGameTick();
  });
}

