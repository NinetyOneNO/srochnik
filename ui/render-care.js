/* Быт: посылка, санчасть, увольнительная, посещения. */
'use strict';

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

