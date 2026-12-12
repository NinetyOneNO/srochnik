/* Карта гарнизона и виды: сетка, круг, список. */
'use strict';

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

