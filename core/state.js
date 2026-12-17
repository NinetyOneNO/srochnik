/* Состояние игры, локальные сохранения и синхронизация с облаком. */
'use strict';

// Читает state, поэтому живёт в app.js, а не в data/.
function currentDailyTasks() {
  return Array.isArray(state.daily.tasks)
    ? state.daily.tasks.map((id) => DAILY_TASK_POOL.find((task) => task.id === id)).filter(Boolean)
    : DAILY_TASKS;
}

function ownedItemCount() {
  return SHOP.filter((item) => Number(item.permanent ? state.purchases?.[item.id] : state.inventory?.[item.id]) > 0).length;
}


function actionRank(id) {
  const count = Number(state.stats.byAction?.[id]) || 0;
  for (let i = ACTION_MILESTONES.length - 1; i >= 0; i--) {
    if (count >= ACTION_MILESTONES[i]) return ACTION_RANKS[i];
  }
  return '';
}


/* ---------- state ---------- */

// Всё, что правилам нужно знать об окружении: время, ник, данные заданий.
function saveContext() {
  return {
    now: Date.now(),
    name: tgUser()?.first_name?.trim() || 'Срочник',
    dailyTasks: dailyTasksFor('g0').map((task) => task.id),
    actions: ACTIONS,
    sideActions: SIDE_ACTIONS,
    duties: DUTIES,
    questCount: QUESTS.length,
    topExtraMin: TG_TOP_EXTRA_MIN,
    topExtraMax: TG_TOP_EXTRA_MAX
  };
}

function defaultState() {
  return Rules.createDefaultState(saveContext());
}

function safeAvatar(value, limit = 200000) {
  return Rules.safeAvatar(value, limit);
}

// Ошибка чтения не должна молча превращаться в новую службу: держим копию.
function backupSave(raw) {
  try {
    localStorage.setItem(`${SAVE_KEY}.recovery`, raw);
  } catch (e) { /* в хранилище нет места */ }
}

// Резервная копия, которую пишут adoptCloud и initializeCloud. Если сохранение
// однажды не загрузилось, прогресс можно вернуть отсюда.
function readSaveBackup() {
  try {
    const raw = localStorage.getItem(`${SAVE_KEY}.backup`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.saveVersion === 2 ? parsed : null;
  } catch (e) {
    return null;
  }
}

function backupHasProgress(backup) {
  if (!backup) return false;
  return (Number(backup.xp) || 0) >= 50
    || (Number(backup.money) || 0) >= 2000
    || (Number(backup.stats?.actionsTotal) || 0) >= 5;
}

// Ошибки клиента: держим последние 20 на устройстве, чтобы их можно было
// посмотреть в настройках. Наружу ничего не уходит без отдельного эндпоинта.
const ERROR_KEY = 'srochnik.errors.v1';

function readClientErrors() {
  try {
    const list = JSON.parse(localStorage.getItem(ERROR_KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

function logClientError(kind, message, where) {
  try {
    const list = readClientErrors();
    list.unshift({
      t: Date.now(),
      kind: String(kind || 'error'),
      message: String(message || '').slice(0, 300),
      where: String(where || '').slice(0, 200),
      build: document.querySelector('script[src^="app.js"]')?.getAttribute('src') || '',
      sent: false
    });
    localStorage.setItem(ERROR_KEY, JSON.stringify(list.slice(0, 20)));
  } catch (e) { /* хранилище может быть переполнено */ }
  window.setTimeout(flushClientErrors, 2000);
}

// Отправляем до пяти неотправленных ошибок в облако, когда есть Telegram и связь.
let errorsFlushing = false;
async function flushClientErrors() {
  if (errorsFlushing || !tg?.initData || !cloudReady) return;
  const pending = readClientErrors().filter((item) => !item.sent).slice(0, 5);
  if (!pending.length) return;
  errorsFlushing = true;
  try {
    const result = await cloudRequest('error', pending);
    if (result && typeof result.stored === 'number') {
      const keys = new Set(pending.map((item) => `${item.t}|${item.message}`));
      const next = readClientErrors()
        .map((item) => (keys.has(`${item.t}|${item.message}`) ? { ...item, sent: true } : item));
      localStorage.setItem(ERROR_KEY, JSON.stringify(next.slice(0, 20)));
    }
  } catch (e) { /* повторим при следующем запуске */ }
  finally { errorsFlushing = false; }
}

function clearClientErrors() {
  try { localStorage.removeItem(ERROR_KEY); } catch (e) { /* игнорируем */ }
}

function renderErrorSheet(el) {
  const list = readClientErrors();
  el.innerHTML = `
    <h3 class="sheet-title">Ошибки на устройстве</h3>
    <p class="sheet-text">Последние ${list.length} записей. Они никуда не отправляются.</p>
    ${list.length ? `<ul class="error-list">${list.map((item) => `
      <li><time>${timeLabel(item.t)}</time><b>${escapeHtml(item.kind)}</b><span>${escapeHtml(item.message)}</span><small>${escapeHtml(item.where)}</small></li>`).join('')}</ul>` : '<p class="sheet-text">Пока пусто.</p>'}
    <div class="sheet-actions">
      <button class="btn btn-ghost" data-close>Закрыть</button>
      <button class="btn btn-danger" id="clearErrorsBtn">Очистить</button>
    </div>`;
  $('#clearErrorsBtn', el).addEventListener('click', () => {
    clearClientErrors();
    closeModal();
    renderDiagnostics();
    toast('Журнал ошибок очищен', 'info');
  });
}

function loadState(rawOverride) {
  const ctx = saveContext();
  const base = Rules.createDefaultState(ctx);
  let raw = '';
  try { raw = rawOverride === undefined ? localStorage.getItem(SAVE_KEY) : rawOverride; } catch (e) { return base; }
  if (!raw) return base;
  let saved = null;
  try { saved = JSON.parse(raw); } catch (e) { backupSave(raw); return base; }
  if (!saved || saved.saveVersion !== 2) return base;
  try {
    return Rules.migrateState(saved, ctx);
  } catch (e) {
    // Слияние упало — сохраняем исходник и держим прочитанные поля,
    // чтобы прогресс не обнулился при следующем сохранении.
    backupSave(raw);
    return { ...base, ...saved, saveVersion: 2 };
  }
}

const state = loadState();

// Архив хранится отдельно на устройстве и никогда не отправляется в облако.
const LOG_ARCHIVE_KEY = `${SAVE_KEY_BASE}.log-archive.${storageUserId || 'local'}`;
function readLogArchive() {
  try { const value = JSON.parse(localStorage.getItem(LOG_ARCHIVE_KEY) || '[]'); return Array.isArray(value) ? value : []; }
  catch { return []; }
}
function archiveOldEvents(entries, now = Date.now()) {
  const old = entries.filter((entry) => Number(entry.t) > 0 && Number(entry.t) < now - LOG_RETENTION_MS);
  if (!old.length) return true;
  try {
    const archive = readLogArchive();
    const seen = new Set(archive.map((entry) => JSON.stringify(entry)));
    old.forEach((entry) => { const key = JSON.stringify(entry); if (!seen.has(key)) { archive.push(entry); seen.add(key); } });
    localStorage.setItem(LOG_ARCHIVE_KEY, JSON.stringify(archive));
    return true;
  } catch { return false; }
}

let saveTimer = null;
let isResetting = false;
const CLOUD_URL = 'https://kxuwpsfkjeyzsytclsys.supabase.co/functions/v1/telegram-save';
let cloudRevision = null;
let cloudReady = false;
let cloudPending = false;
let cloudSaving = false;
let cloudConflict = false;
let cloudTimer = null;
let cloudInitFailed = false;
let cloudChecking = false;
let isAdmin = false;
let accountBanned = false;
let cloudLeaderboard = null;
let leaderboardLoading = false;
let cloudSeason = null;
let seasonLoading = false;
let seasonError = false;
let leaderboardError = false;
const cloudSessionId = crypto.randomUUID();
let sessionExpired = false;

function expireSession() {
  if (sessionExpired) return;
  sessionExpired = true;
  cloudReady = false;
  cloudPending = false;
  clearTimeout(cloudTimer);
  clearTimeout(saveTimer);
  try { localStorage.setItem(SAVE_KEY + '.backup', JSON.stringify(state)); } catch { /* игнорируем */ }
  const overlay = document.createElement('div');
  overlay.className = 'session-expired';
  overlay.innerHTML = '<div><h2>Вход с другого устройства</h2><p>Эта сессия завершена. Чтобы продолжить здесь, откройте игру заново — другая сессия завершится.</p><button id="sessionRestart">Открыть заново</button></div>';
  document.body.appendChild(overlay);
  document.getElementById('sessionRestart').addEventListener('click', () => location.reload());
  cloudStatus('Сессия завершена: вход с другого устройства');
}

function showBanned() {
  if (accountBanned) return;
  accountBanned = true;
  cloudReady = false;
  clearTimeout(cloudTimer);
  clearTimeout(saveTimer);
  const overlay = document.createElement('div');
  overlay.className = 'session-expired';
  overlay.innerHTML = '<div><h2>Доступ заблокирован</h2><p>Обратитесь к администратору игры.</p></div>';
  document.body.appendChild(overlay);
}

function adoptCloud(result, notify = false) {
  archiveOldEvents(state.log);
  try { localStorage.setItem(SAVE_KEY + '.backup', JSON.stringify(state)); } catch { /* keep cloud copy */ }
  const loaded = loadState(JSON.stringify(result.data));
  archiveOldEvents(loaded.log);
  Object.keys(state).forEach((key) => delete state[key]);
  Object.assign(state, loaded);
  cloudRevision = result.revision;
  cloudPending = false;
  cloudConflict = false;
  cloudLeaderboard = null;
  leaderboardError = false;
  setCloudMeta({ user: String(tg.initDataUnsafe.user.id), revision: cloudRevision, dirty: false });
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  applyOfflineRegen();
  renderActions();
  renderAll();
  renderLog();
  cloudStatus('Прогресс обновлён из аккаунта Telegram');
  if (notify) toast('📱 Обнаружен вход или изменения на другом устройстве — данные обновлены', 'info');
}

/* ---------- перенос сохранения между устройствами ---------- */

function exportSaveFile() {
  const payload = {
    app: 'srochnik',
    saveVersion: 2,
    exportedAt: new Date().toISOString(),
    state
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `srochnik-${todayKey()}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast('💾 Сохранение скачано', 'good');
}

// Файл может быть как { state }, так и самим сохранением.
function parseSaveFile(text) {
  const parsed = JSON.parse(text);
  const raw = parsed && parsed.state && typeof parsed.state === 'object' ? parsed.state : parsed;
  if (!raw || raw.saveVersion !== 2) throw new Error('Это не сохранение «СРОЧНИКА»');
  return raw;
}

function importSaveFromFile(file) {
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) { toast('Файл слишком большой', 'bad'); return; }
  const reader = new FileReader();
  reader.onerror = () => toast('Не удалось прочитать файл', 'bad');
  reader.onload = () => {
    let raw = null;
    try {
      raw = parseSaveFile(String(reader.result || ''));
    } catch (error) {
      toast(error.message || 'Файл не подошёл', 'bad');
      return;
    }
    openModal((el) => renderImportConfirm(el, raw));
  };
  reader.readAsText(file);
}

function renderImportConfirm(el, raw) {
  const preview = Rules.migrateState(raw, saveContext());
  el.innerHTML = `
    <h3 class="sheet-title">Заменить прогресс?</h3>
    <p class="sheet-text">В файле: <b>${escapeHtml(preview.name || 'Срочник')}</b>, ранг ${RANKS[Rules.rankIndexFor(preview.xp)].title}, ${fmt(preview.xp)} XP, ${rub(preview.money)}.</p>
    <p class="sheet-text">Текущий прогресс уйдёт в резервную копию, его можно будет вернуть через восстановление.</p>
    <div class="sheet-actions">
      <button class="btn btn-ghost" data-close>Отмена</button>
      <button class="btn btn-primary" id="confirmImport">Заменить</button>
    </div>`;
  $('#confirmImport', el).addEventListener('click', () => {
    try { localStorage.setItem(SAVE_KEY + '.backup', JSON.stringify(state)); } catch (e) { /* места может не быть */ }
    Object.keys(state).forEach((key) => delete state[key]);
    Object.assign(state, preview);
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* игнорируем */ }
    closeModal();
    renderAll();
    toast('📥 Сохранение загружено', 'good');
    window.setTimeout(() => window.location.reload(), 600);
  });
}

async function pullCloudSave() {
  if (!tg?.initData) {
    toast('Облако доступно только в Telegram', 'info');
    return;
  }
  try {
    const result = await cloudRequest('load');
    if (!result.exists) {
      toast('В облаке пока нет сохранения', 'info');
      return;
    }
    openModal((el) => {
      el.innerHTML = `
        <h3 class="sheet-title">Взять прогресс из облака?</h3>
        <p class="sheet-text">Текущий прогресс будет заменён сохранением аккаунта Telegram. Копия останется на устройстве.</p>
        <div class="sheet-actions">
          <button class="btn btn-ghost" data-close>Отмена</button>
          <button class="btn btn-primary" id="confirmCloudPull">Загрузить</button>
        </div>`;
      $('#confirmCloudPull', el).addEventListener('click', () => {
        closeModal();
        adoptCloud(result);
        toast('📲 Прогресс загружен из аккаунта', 'good');
      });
    });
  } catch (e) {
    toast('Не удалось связаться с облаком', 'bad');
  }
}

async function refreshCloud() {
  if (!cloudReady || cloudChecking || cloudSaving || isResetting) return;
  cloudChecking = true;
  try {
    const result = await cloudRequest('load');
    if (result.exists && result.revision !== cloudRevision) {
      clearTimeout(cloudTimer);
      clearTimeout(saveTimer);
      adoptCloud(result, true);
    }
  } catch {
    if (sessionExpired || accountBanned) return;
    cloudStatus('Нет связи с облаком. Прогресс сохранён на устройстве.');
  } finally { cloudChecking = false; }
}

function cloudStatus(message) {
  const el = document.querySelector('#cloudStatus');
  if (el) el.textContent = message;
}

async function cloudRequest(mode, data, revision) {
  const response = await fetch(CLOUD_URL, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ initData: tg.initData, sessionId: cloudSessionId, mode, data, revision }),
    signal: AbortSignal.timeout(15000)
  });
  const result = await response.json();
  if (result.banned) { showBanned(); throw new Error('banned'); }
  if (result.session_expired) { expireSession(); throw new Error('session expired'); }
  if (response.status === 409) return { conflict: true };
  if (!response.ok) {
    // Сервер может отклонить сохранение: слишком большой прирост опыта или денег.
    const error = new Error(result && result.reason ? `cloud:${result.reason}` : 'cloud request failed');
    error.reason = result && result.reason ? String(result.reason) : '';
    throw error;
  }
  return result;
}

function cloudMeta() {
  try { return JSON.parse(localStorage.getItem(CLOUD_META_KEY) || '{}'); } catch { return {}; }
}

async function refreshLeaderboard(force = false) {
  if (!tg?.initData || !cloudReady || leaderboardLoading) return false;
  if (leaderboardError && !force) return false;
  leaderboardLoading = true;
  leaderboardError = false;
  try {
    const result = await cloudRequest('leaderboard');
    if (result && Array.isArray(result.players)) {
      cloudLeaderboard = result;
      renderStaff();
      return true;
    }
    leaderboardError = true;
  } catch {
    leaderboardError = true;
  } finally {
    leaderboardLoading = false;
  }
  return false;
}

async function refreshSeason(force = false) {
  if (!tg?.initData || !cloudReady || seasonLoading) return false;
  const host = $('#ratingContent') || $('#staffTabContent');
  if (!host) return false;
  if (seasonError && !force) return false;
  seasonLoading = true;
  seasonError = false;
  renderLeaderboard(host);
  try {
    const result = await cloudRequest('season');
    if (result && Array.isArray(result.players)) {
      cloudSeason = result;
      seasonLoading = false;
      renderLeaderboard(host);
      return true;
    }
    seasonError = true;
  } catch {
    seasonError = true;
  } finally {
    seasonLoading = false;
  }
  renderLeaderboard(host);
  return false;
}

function setCloudMeta(meta) {
  try { localStorage.setItem(CLOUD_META_KEY, JSON.stringify(meta)); } catch { /* local storage unavailable */ }
}

function scheduleCloudSave() {
  if (!cloudReady || cloudConflict || isResetting) return;
  cloudPending = true;
  clearTimeout(cloudTimer);
  cloudTimer = setTimeout(flushCloudSave, 1500);
}

async function flushCloudSave() {
  if (!cloudReady || cloudSaving || cloudConflict || !cloudPending) return;
  if (cloudChecking) { clearTimeout(cloudTimer); cloudTimer = setTimeout(flushCloudSave, 1500); return; }
  cloudSaving = true;
  cloudPending = false;
  const snapshot = JSON.parse(JSON.stringify(state));
  snapshot.log = snapshot.log.filter((entry) => Number(entry.t) >= Date.now() - LOG_RETENTION_MS);
  try {
    cloudStatus('Сохранение в аккаунт…');
    const result = await cloudRequest('save', snapshot, cloudRevision);
    if (result.conflict) {
      const latest = await cloudRequest('load');
      if (!latest.exists) throw new Error('cloud save unavailable');
      clearTimeout(saveTimer);
      adoptCloud(latest, true);
    } else {
      cloudRevision = result.revision;
      setCloudMeta({ user: String(tg.initDataUnsafe?.user?.id || ''), revision: cloudRevision, dirty: cloudPending });
      cloudStatus('Прогресс сохранён в аккаунте Telegram');
    }
  } catch (error) {
    if (sessionExpired || accountBanned) return;
    if (error && error.reason) {
      // Сервер отклонил прогресс как невозможный: не зацикливаем отправку.
      cloudPending = false;
      cloudReady = false;
      cloudStatus('Сервер отклонил сохранение: прогресс выглядит невозможным. Проверь время на устройстве и перезагрузи игру.');
      toast('⚠️ Облако отклонило сохранение', 'bad');
      return;
    }
    cloudPending = true;
    setCloudMeta({ ...cloudMeta(), dirty: true });
    cloudStatus('Не удалось сохранить в облаке. Прогресс на устройстве; перезапустите игру для сверки.');
    cloudReady = false;
  } finally {
    cloudSaving = false;
    if (cloudPending && cloudReady && !cloudConflict) { clearTimeout(cloudTimer); cloudTimer = setTimeout(flushCloudSave, 1500); }
  }
}

async function initializeCloud() {
  if (!tg?.initData || !tg.initDataUnsafe?.user?.id) {
    cloudStatus('Локальное сохранение. Для синхронизации откройте игру в Telegram.');
    return;
  }
  const localRaw = localStorage.getItem(SAVE_KEY);
  const localMeta = cloudMeta();
  const user = String(tg.initDataUnsafe.user.id);
  try {
    cloudStatus('Загрузка сохранения аккаунта…');
    const result = await cloudRequest('login');
    isAdmin = result.is_admin === true;
    const adminRow = $('#adminRow');
    if (adminRow) adminRow.hidden = !isAdmin;
    updateAdminTab();
    if (result.exists) {
      const useLocal = Boolean(localRaw && localMeta.user === user && localMeta.dirty && localMeta.revision === result.revision);
      if (localRaw && !useLocal && (!localMeta.user || localMeta.revision !== result.revision)) {
        try { localStorage.setItem(SAVE_KEY + '.backup', localRaw); } catch { /* preserve when possible */ }
      }
      if (!useLocal) {
        archiveOldEvents(state.log);
        const loaded = loadState(JSON.stringify(result.data));
        archiveOldEvents(loaded.log);
        Object.keys(state).forEach((key) => delete state[key]);
        Object.assign(state, loaded);
        try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch { /* игнорируем */ }
      }
      cloudRevision = result.revision;
      cloudPending = useLocal;
    } else {
      cloudRevision = 0;
      cloudPending = true;
    }
    cloudReady = true;
    updateAdminTab();
    setCloudMeta({ user, revision: cloudRevision, dirty: cloudPending });
    cloudStatus('Аккаунт Telegram подключён');
    flushClientErrors();
    if (Number(result.weekly_reward) > 0) toast(`🏆 Награда рейтинга: +${fmt(result.weekly_reward)} ₽`, 'good');
  } catch {
    if (sessionExpired || accountBanned) return;
    cloudInitFailed = true;
    cloudReady = false;
    updateAdminTab();
    if (localMeta.user === user) setCloudMeta({ ...localMeta, dirty: true });
    cloudStatus('Облако недоступно. Игра сохранится на устройстве; перезапустите её для синхронизации.');
  }
}

function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 150);
}

function saveNow() {
  if (isResetting || sessionExpired || accountBanned) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    if ((cloudInitFailed || (!cloudReady && cloudMeta().user)) && tg?.initDataUnsafe?.user?.id) {
      const meta = cloudMeta();
      if (!meta.user || meta.user === String(tg.initDataUnsafe.user.id)) setCloudMeta({ ...meta, user: String(tg.initDataUnsafe.user.id), dirty: true });
    }
    if (cloudReady && !cloudConflict) {
      setCloudMeta({ ...cloudMeta(), dirty: true });
      scheduleCloudSave();
    }
  } catch (e) {
    /* хранилище может быть недоступно */
  }
}

function applyOfflineRegen() {
  const now = Date.now();
  const regen = Rules.regenResources(state, now);
  state.energy = regen.energy;
  state.hp = regen.hp;
  state.lastEnergyAt = regen.lastEnergyAt;
  state.lastHpAt = regen.lastHpAt;
}

/* ---------- derived values ---------- */

function daysServed() {
  return Rules.daysServed(state.startedAt, Date.now());
}

function rankIndexFor(xp) {
  return Rules.rankIndexFor(xp);
}

function rankProgress() {
  return Rules.rankProgressFor(state.xp);
}

function rewardMultiplier() {
  return Rules.rewardMultiplier(state.morale, state.hp);
}

function daysUntilDemob() {
  return Rules.daysUntilDemob(state.startedAt, Date.now());
}

function busyAction() {
  if (!state.busy?.id) return null;
  if (state.busy.until <= Date.now()) return null;
  return {
    id: state.busy.id,
    title: state.busy.title || 'Занятие',
    icon: state.busy.icon || '⏳',
    until: state.busy.until
  };
}

function busyBlockerFor() {
  return busyAction();
}

function sideBusyAction() {
  if (!state.sideBusy?.id) return null;
  if (state.sideBusy.until <= Date.now()) return null;
  return {
    id: state.sideBusy.id,
    title: state.sideBusy.title || 'Свободное дело',
    icon: state.sideBusy.icon || '⏳',
    until: state.sideBusy.until,
    totalMs: state.sideBusy.totalMs || 0
  };
}

function requireFree() {
  const blocker = busyAction();
  if (!blocker) return true;
  toast(`⛔ Сначала закончите: ${blocker.title.toLowerCase()}`, 'info');
  haptic('error');
  return false;
}

