/* Штаб и таблица лидеров. */
'use strict';

/* ---------- leaderboard / staff ---------- */

function botScore(bot) {
  const day = Math.floor(Date.now() / 86400000);
  const jitter = (hashString(`${bot.name}:${day}`) % 41) - 20;
  return Math.max(0, bot.xp + jitter);
}

function cloudEntry(entry) {
  const xp = Number(entry.xp) || 0;
  const contract = Boolean(entry.contract);
  const rank = RANKS[rankIndexFor(xp, contract)];
  const isPlayer = Boolean(entry.isMe);
  return {
    name: entry.name || 'Срочник',
    emoji: rank.emoji,
    avatar: isPlayer
      ? (safeAvatar(state.avatarMini, 40000) || safeAvatar(state.avatar))
      : safeAvatar(entry.avatar, 40000),
    xp,
    rankTitle: rank.title,
    isPlayer,
    serviceDays: Number(entry.serviceDays) || 0,
    place: Number(entry.place) || 0
  };
}

function leaderboardEntries() {
  if (cloudLeaderboard) {
    return (cloudLeaderboard.players || []).map(cloudEntry);
  }

  const bots = BOTS.map((bot) => {
    const xp = botScore(bot);
    return {
      name: bot.name,
      emoji: bot.emoji,
      avatar: '',
      xp,
      rankTitle: RANKS[rankIndexFor(xp, true)].title,
      isPlayer: false
    };
  });

  const myRank = RANKS[rankIndexFor(state.xp, state.contract)];
  const player = {
    name: state.name,
    emoji: myRank.emoji,
    avatar: safeAvatar(state.avatarMini, 40000) || safeAvatar(state.avatar),
    xp: state.xp,
    rankTitle: myRank.title,
    isPlayer: true
  };

  return [...bots, player].sort((a, b) => b.xp - a.xp || (a.isPlayer ? -1 : 1));
}

function myLeaderboardPlace() {
  if (cloudLeaderboard?.me) {
    return {
      place: Number(cloudLeaderboard.me.place) || 0,
      total: Number(cloudLeaderboard.total) || 0
    };
  }
  const entries = leaderboardEntries();
  return {
    place: entries.findIndex((entry) => entry.isPlayer) + 1,
    total: entries.length
  };
}

function renderStaff() {
  if (cloudReady && !cloudLeaderboard && !leaderboardLoading && !leaderboardError) {
    refreshLeaderboard();
  }
  if ($('[data-panel="rating"]')?.classList.contains('is-active')) renderStandalone('rating');
  if ($('[data-panel="achievements"]')?.classList.contains('is-active')) renderStandalone('achievements');
}

function renderStandalone(tab) {
  const content = $(tab === 'rating' ? '#ratingContent' : '#achievementsContent');
  if (!content) return;
  if (tab === 'rating') renderLeaderboard(content);
  else renderAchievements(content);
  content.querySelectorAll('[data-close], .sheet-handle').forEach((element) => element.remove());
}

let staffTab = 'leaderboard';
function renderStaffTab() {
  const content = $('#staffTabContent');
  if (!content) return;
  els.leaderboardBtn.classList.toggle('is-selected', staffTab === 'leaderboard');
  els.achievementsBtn.classList.toggle('is-selected', staffTab === 'achievements');
  if (staffTab === 'leaderboard') renderLeaderboard(content);
  else renderAchievements(content);
  content.querySelectorAll('[data-close], .sheet-handle').forEach((el) => el.remove());
}

