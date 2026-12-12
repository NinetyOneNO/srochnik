/* Боец: аватар, профиль, подсказка здоровья. */
'use strict';

/* ---------- hero render ---------- */

function updateHpHint() {
  if (!els.hpHint) return;
  if (state.hp >= state.maxHp) {
    els.hpHint.textContent = 'полностью восстановлено';
  } else {
    const missing = Math.max(0, Math.ceil(state.maxHp - state.hp));
    const wait = Math.max(0, state.lastHpAt + missing * HP_MS - Date.now());
    const timer = `Полное восстановление — ${fmtClock(wait)}`;
    els.hpHint.textContent = state.hp < 25 ? `❕ ${timer}` : timer;
  }
  els.hpHint.classList.toggle('is-alert', state.hp < 25);
  els.hpHint.title = state.hp < 25 ? 'Доход снижен из-за низкого здоровья' : '';
}

let renderedAvatar = null;

function renderAvatar(force = false) {
  if (!force && renderedAvatar === state.avatar) return;
  renderedAvatar = state.avatar;
  // В разметку попадает только проверенный data:image — даже если сейв правили руками.
  const source = safeAvatar(state.avatar);
  const markup = source
    ? `<img src="${source}" alt="" draggable="false" />`
    : '🪖';
  if (els.avatarMedia) els.avatarMedia.innerHTML = markup;
  if (els.topAvatar) els.topAvatar.innerHTML = markup;
  els.avatarBtn?.classList.toggle('has-photo', Boolean(source));
}

function renderHero() {
  renderAvatar();
  const r = rankProgress();
  els.heroName.textContent = state.name;
  els.rankBadge.textContent = `Ранг ${r.rank.title}`;
  els.rankBadge.dataset.rank = r.rank.title;
  const periodText = '';
  if (els.lvlChip) els.lvlChip.textContent = periodText;
  if (els.rankBadgeTop) els.rankBadgeTop.textContent = `Уровень ${r.rank.title}`;
  if (els.lvlChipTop) els.lvlChipTop.textContent = periodText;

  if (r.capped) {
    els.xpLabel.textContent = `${r.into} XP до S`;
  } else if (r.next) {
    els.xpLabel.textContent = `${r.into} / ${r.span} XP`;
  } else {
    els.xpLabel.textContent = 'S · максимум';
  }
  els.xpBar.style.width = `${r.pct}%`;

  els.hpVal.textContent = Math.round(state.hp);
  els.hpBar.style.width = `${clamp((state.hp / state.maxHp) * 100, 0, 100)}%`;
  updateHpHint();

  els.energyVal.textContent = `${Math.round(state.energy)}/${state.maxEnergy}`;
  els.energyBar.style.width = `${clamp((state.energy / state.maxEnergy) * 100, 0, 100)}%`;

  els.moraleVal.textContent = Math.round(state.morale);
  els.moraleBar.style.width = `${clamp(state.morale, 0, 100)}%`;
  els.moraleHint.textContent = `доход ×${(0.85 + (state.morale / 100) * 0.3).toFixed(2)}`;

  const days = daysUntilDemob();
  if (els.daysLeft) els.daysLeft.textContent = days === 0 ? 'дембель! 😎' : `${days} ${plural(days, 'день', 'дня', 'дней')}`;
  els.dutyCount.textContent = fmt(state.stats.duties);
  if (els.streakMeta) els.streakMeta.textContent = `${state.streak?.count || 0} ${plural(state.streak?.count || 0, 'день', 'дня', 'дней')}`;
  els.moneyTop.textContent = rub(state.money);
  if (els.topName) els.topName.textContent = state.name;
  if (els.topLevel) { els.topLevel.textContent = r.rank.title; els.topLevel.dataset.rank = r.rank.title; }
  const buffs = $('#heroBuffs');
  if (buffs) buffs.innerHTML = `<div class="hero-buffs-title">Бонус</div><div class="hero-buffs-grid"><div><span>Начальные занятия</span><b>−${Math.round(LEVEL_BONUSES[r.idx] * 100)}% времени</b></div><div><span>Скорость от улучшений</span><b>+${Math.round(activitySpeedBonus() * 100)}%</b></div></div>`;
}

