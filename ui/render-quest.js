/* Поручения прапорщика. */
'use strict';

/* ---------- квесты прапорщика ---------- */

function currentQuest() {
  return QUESTS[state.quest.index] || null;
}

function renderQuest() {
  if (!els.questBody) return;

  const total = QUESTS.length;
  const idx = state.quest.index;
  if (els.questCounter) els.questCounter.textContent = `${Math.min(idx, total)} / ${total}`;

  if (idx >= total) {
    els.questBody.innerHTML = `
      <div class="quest-done">
        <span aria-hidden="true">🎖️</span>
        <b>Все поручения выполнены</b>
        <small>Прапорщик доволен. Это почти комплимент.</small>
      </div>
    `;
    return;
  }

  const q = QUESTS[idx];
  const ready = q.check();

  els.questBody.innerHTML = `
    <div class="quest-current">
      <span class="quest-icon" aria-hidden="true">${q.icon}</span>
      <div class="quest-main">
        <b>${q.title}</b>
        <span>${q.desc}</span>
        <div class="quest-reward">${rewardParts(q.reward).join(' · ')}</div>
      </div>
    </div>
    <button class="btn ${ready ? 'btn-primary' : 'btn-ghost'}" data-claim-quest ${ready ? '' : 'disabled'}>
      ${ready ? 'Забрать награду' : 'Пока не выполнено'}
    </button>
  `;
}

function claimQuest() {
  const q = currentQuest();
  if (!q || !q.check()) return;

  applyReward(q.reward);
  state.quest.index += 1;

  pushLog({
    icon: q.icon,
    text: `Поручение прапорщика выполнено: ${q.title}`,
    gains: rewardParts(q.reward),
    type: 'level'
  });

  checkAchievements();
  renderAll();
  save();
  toast('🎖️ Поручение выполнено — награда получена', 'good');
  haptic('success');
}

