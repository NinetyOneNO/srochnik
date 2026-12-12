/* Альбом, рейтинг и экран достижений. */
'use strict';

/* ---------- дембельский альбом ---------- */

function renderAlbumMeta() {
  const meta = $('#albumMeta');
  if (!meta) return;
  const days = daysServed();
  meta.textContent = days > 0 ? `${days} ${plural(days, 'день', 'дня', 'дней')}` : '→';
}

function renderAlbum() {
  const root = $('#albumContent');
  if (!root) return;

  const days = daysServed();
  const progress = rankProgress();
  const unlocked = Object.keys(state.achievements || {}).length;
  const parcels = Number(state.stats.parcelsHome) || 0;

  const rows = RANKS.map((rank, index) => {
    const story = RANK_STORY[index] || { icon: rank.emoji, text: '' };
    const reached = state.xp >= rank.xp;
    return `
      <li class="album-rank ${reached ? 'is-reached' : ''}">
        <span class="album-mark" aria-hidden="true">${reached ? story.icon : '🔒'}</span>
        <div class="album-copy">
          <b>${rank.title}${reached ? '' : ` · с ${fmt(rank.xp)} XP`}</b>
          <span>${reached ? escapeHtml(story.text) : 'Ещё не дошёл'}</span>
        </div>
      </li>`;
  }).join('');

  root.innerHTML = `
    <div class="album-head">
      <span class="album-face" aria-hidden="true">🪖</span>
      <div class="album-id">
        <b>${escapeHtml(state.name)}</b>
        <span class="rank-text" data-rank="${progress.rank.title}">${progress.rank.title}</span>
        <small>${fmt(state.xp)} XP · ${days} ${plural(days, 'день', 'дня', 'дней')} службы</small>
      </div>
    </div>
    <div class="album-grid">
      <div><b>${fmt(state.stats.actionsTotal || 0)}</b><span>занятий</span></div>
      <div><b>${fmt(state.stats.duties || 0)}</b><span>нарядов</span></div>
      <div><b>${fmt(parcels)}</b><span>посылок домой</span></div>
      <div><b>${unlocked}/${ACHIEVEMENTS.length}</b><span>достижений</span></div>
    </div>
    <h3 class="album-title">Путь службы</h3>
    <ul class="album-ranks">${rows}</ul>
    <p class="album-note">Альбом собирается сам: записи добавляются с ростом уровня и службы.</p>
  `;
}

let ratingTab = 'all';

function renderLeaderboard(el) {
  const entries = leaderboardEntries();
  const cloud = Boolean(cloudLeaderboard);
  let rowsEntries = entries;

  if (cloud && cloudLeaderboard.me && !entries.some((entry) => entry.isPlayer)) {
    rowsEntries = [...entries, cloudEntry({ ...cloudLeaderboard.me, isMe: true })];
  }

  const rows = rowsEntries.map((entry, index) => {
    const place = entry.place || index + 1;
    const medal = place === 1 ? '🥇' : place === 2 ? '🥈' : place === 3 ? '🥉' : place;
    const details = entry.rankTitle;

    return `
      <li class="lb-row ${entry.isPlayer ? 'is-me' : ''}">
        <span class="lb-place">${medal}</span>
        <span class="lb-avatar"${entry.avatar ? '' : ' aria-hidden="true"'}>${entry.avatar ? `<img src="${entry.avatar}" alt="" loading="lazy" draggable="false" />` : entry.emoji}</span>
        <span class="lb-info">
          <b>${escapeHtml(entry.name)}${entry.isPlayer ? ' · это ты' : ''}</b>
          <span class="rank-text" data-rank="${details}">${details}</span>
        </span>
        <span class="lb-xp">${fmt(entry.xp)} XP</span>
      </li>
    `;
  }).join('');

  const note = cloud
    ? `Всего игроков: ${fmt(cloudLeaderboard.total)}. Рейтинг обновляется при сохранении прогресса.`
    : (tg?.initData && cloudReady
      ? (leaderboardError ? 'Не удалось загрузить общий рейтинг. Показан учебный список.' : 'Загружаем общий рейтинг… Показан учебный список.')
      : 'Локальный учебный рейтинг. Откройте игру в Telegram, чтобы увидеть реальных игроков.');

  const canRefresh = Boolean(tg?.initData && cloudReady);

  const season = ensureSeason();
  const daysLeft = Math.max(1, Math.ceil((Rules.SEASON_MS - (Date.now() % Rules.SEASON_MS)) / 86400000));
  const seasonEntries = cloudSeason && Array.isArray(cloudSeason.players) ? cloudSeason.players : null;
  const seasonRows = seasonEntries ? seasonEntries.map((entry, index) => {
    const place = entry.place || index + 1;
    const medal = place === 1 ? '🥇' : place === 2 ? '🥈' : place === 3 ? '🥉' : place;
    return `
      <li class="lb-row ${entry.isMe ? 'is-me' : ''}">
        <span class="lb-place">${medal}</span>
        <span class="lb-avatar" aria-hidden="true">🎖️</span>
        <span class="lb-info">
          <b>${escapeHtml(entry.name || 'Срочник')}${entry.isMe ? ' · это ты' : ''}</b>
          <span>за неделю</span>
        </span>
        <span class="lb-xp">${fmt(entry.xp)} XP</span>
      </li>`;
  }).join('') : '';
  const tabs = `
    <div class="lb-tabs" role="tablist" aria-label="Вид рейтинга">
      <button type="button" role="tab" data-rating-tab="all" class="${ratingTab === 'all' ? 'is-active' : ''}" aria-selected="${ratingTab === 'all'}">Топ игроков</button>
      <button type="button" role="tab" data-rating-tab="season" class="${ratingTab === 'season' ? 'is-active' : ''}" aria-selected="${ratingTab === 'season'}">Сезон</button>
    </div>`;

  const seasonBlock = `
    <div class="lb-season">
      <span class="lb-season-label">Твой опыт за сезон</span>
      <b class="lb-season-value">+${fmt(season.xp)} XP</b>
      <p class="lb-season-note">Сезон длится неделю. До нового сезона — ${daysLeft} ${plural(daysLeft, 'день', 'дня', 'дней')}.</p>
    </div>
    ${seasonEntries
      ? `<ul class="lb-list">${seasonRows || '<li class="lb-empty">За эту неделю ещё никто не набрал опыт</li>'}</ul>`
      : `<p class="lb-note">${seasonLoading
        ? 'Загружаем сезонную таблицу…'
        : seasonError
          ? 'Сезонная таблица недоступна. Показан только твой результат.'
          : 'Сезонная таблица появится, когда сервер начнёт считать опыт за неделю. Пока здесь только твой результат.'}</p>`}
  `;

  el.innerHTML = `
    <div class="sheet-handle"></div>
    <div class="sheet-head">
      <div>
        <h3 class="sheet-title">Рейтинг</h3>
        <p class="sheet-sub">${cloud ? 'Игроки Telegram по опыту' : 'Кто дальше всех ушёл по службе'}</p>
      </div>
      <div class="sheet-head-actions">
        ${canRefresh ? '<button class="icon-btn" id="lbRefresh" aria-label="Обновить рейтинг">↻</button>' : ''}
        <button class="icon-btn" data-close aria-label="Закрыть">✕</button>
      </div>
    </div>
    ${tabs}
    ${ratingTab === 'season' ? seasonBlock : `
      <p class="lb-note">Еженедельные награды: 🥇 100 ₽ · 🥈 70 ₽ · 🥉 50 ₽. Участвуют игроки с актуальной серией входов от 7 дней. Итоги — в понедельник в 00:00 UTC; награда зачисляется при следующем входе.</p>
      <ul class="lb-list">${rows || '<li class="lb-empty">Пока в рейтинге никого нет</li>'}</ul>
      <p class="lb-note">${note}</p>
    `}
    <button class="btn btn-ghost" data-close>Закрыть</button>
  `;

  el.querySelectorAll('[data-rating-tab]').forEach((button) => {
    button.addEventListener('click', () => {
      ratingTab = button.dataset.ratingTab;
      renderLeaderboard(el);
      if (ratingTab === 'season' && tg?.initData && cloudReady && !cloudSeason) refreshSeason();
    });
  });

  const refreshBtn = $('#lbRefresh', el);
  if (refreshBtn) {
    refreshBtn.addEventListener('click', async () => {
      refreshBtn.disabled = true;
      const ok = await refreshLeaderboard(true);
      if (ok) {
        if (el.id === 'staffTabContent') renderStaffTab();
        else renderLeaderboard(el);
      } else {
        refreshBtn.disabled = false;
        toast('Не удалось обновить рейтинг. Проверьте связь.', 'info');
      }
    });
  }
}

function renderAchievements(el) {
  const count = ACHIEVEMENTS.filter((a) => state.achievements[a.id]).length;

  const actionItems = TRACKED_ACTIONS.map((action) => {
    const completed = Number(state.stats.byAction?.[action.id]) || 0;
    const rank = actionRank(action.id);
    const next = ACTION_MILESTONES.find((goal) => completed < goal);
    return `<div class="ach-item action-rank ${rank ? `rank-${rank}` : 'is-locked'}">
      <span class="ach-icon" aria-hidden="true">${action.icon}</span>
      <div class="ach-info"><span class="ach-name">${rank ? `<span class="mastery-badge rank-${rank}" aria-label="Ранг ${rank}">${rank}</span>` : ''}${escapeHtml(action.title)}</span>
      <span class="ach-desc">${next ? `Выполнено: ${fmt(completed)} / ${next}` : `Выполнено: ${fmt(completed)} · максимальный уровень`}</span></div></div>`;
  }).join('');

  const items = ACHIEVEMENTS.map((achievement) => {
    const unlocked = Boolean(state.achievements[achievement.id]);
    let note = rewardParts(achievement.reward).join(' · ');

    if (!unlocked && achievement.progress) {
      const [current, goal] = achievement.progress();
      note = `${fmt(current)} / ${fmt(goal)}`;
    }

    return `
      <div class="ach-item ${unlocked ? 'is-unlocked' : 'is-locked'}">
        <span class="ach-icon" aria-hidden="true">${unlocked ? achievement.icon : '🔒'}</span>
        <div class="ach-info">
          <span class="ach-name">${achievement.title}</span>
          <span class="ach-desc">${achievement.desc}</span>
          <span class="ach-reward">${unlocked ? 'получено' : note}</span>
        </div>
        ${unlocked ? '<span class="ach-check">✓</span>' : ''}
      </div>
    `;
  }).join('');

  el.innerHTML = `
    <div class="sheet-handle"></div>
    <div class="sheet-head">
      <div>
        <h3 class="sheet-title">Достижения</h3>
        <p class="sheet-sub">Маленькие победы большого срока</p>
      </div>
      <button class="icon-btn" data-close aria-label="Закрыть">✕</button>
    </div>
    <div class="ach-progress"><span>Открыто</span><b>${count} / ${ACHIEVEMENTS.length}</b></div>
    <div class="bar tiny" style="margin-top:6px"><i class="fill xp" style="width:${(count / ACHIEVEMENTS.length) * 100}%"></i></div>
    <div class="ach-grid">${items}</div>
    <h3 class="action-achievements-title">Мастерство занятий</h3>
    <p class="sheet-sub">Выполняй занятия, чтобы повышать их ранг.</p>
    <div class="ach-grid">${actionItems}</div>
    <button class="btn btn-ghost" data-close>Закрыть</button>
  `;
}

