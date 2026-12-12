/* Вкладки, нижняя навигация и память подразделов. */
'use strict';

/* ---------- tabs ---------- */

const MAP_TABS = new Set(['map', 'actions', 'shop', 'plaz', 'kpp', 'canteen', 'sickbay', 'staff']);
const MORE_TABS = new Set(['more', 'album', 'achievements', 'log', 'settings', 'admin']);
const ADMIN_TABS = new Set(['players', 'items', 'tasks']);

// Каждая вкладка нижней панели запоминает свой последний открытый подраздел.
const tabMemory = { map: 'map', hero: 'hero', inventory: 'inventory', rating: 'rating', more: 'more' };
const tabScroll = {};

function navRootFor(tab) {
  if (MAP_TABS.has(tab)) return 'map';
  if (MORE_TABS.has(tab)) return 'more';
  return tab;
}

function currentPanelName() {
  return document.querySelector('.panel.is-active')?.dataset.panel || 'map';
}

function setTab(tab, { restoreScroll = false, restore = false } = {}) {
  const previous = currentPanelName();
  tabMemory[navRootFor(tab)] = tab;
  if (previous && previous !== tab) tabScroll[previous] = window.scrollY;
  if (tab === 'log' && !document.querySelector('[data-panel="log"]')?.classList.contains('is-active')) {
    renderLog(true);
    if (!restore) {
      const scroll = $('#logScroll');
      if (scroll) scroll.scrollTop = 0;
    }
  }
  if (tab === 'staff' && !restore) {
    staffTab = 'leaderboard';
    renderStaffTab();
  }
  if (tab === 'admin') renderAdminPanel();
  if (tab === 'settings') renderSettings();
  if (tab === 'album') renderAlbum();
  if (tab === 'rating' || tab === 'achievements') renderStandalone(tab);
  if (tab === 'players') renderPlayersPanel();
  if (tab === 'items') renderItemsPanel();
  if (tab === 'tasks') renderTasksPanel();
  $$('.panel').forEach((panel) => {
    panel.classList.toggle('is-active', panel.dataset.panel === tab);
  });
  $$('.nav-btn').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.tab === navRootFor(tab));
  });
  if (tab === 'inventory') renderInventory();

  if (window.matchMedia('(max-width: 719px)').matches) {
    if (restoreScroll && tabScroll[tab] != null) {
      const top = tabScroll[tab];
      requestAnimationFrame(() => window.scrollTo({ top, behavior: 'auto' }));
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
}

