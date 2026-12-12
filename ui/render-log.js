/* Журнал событий. */
'use strict';

/* ---------- log render ---------- */

function timeLabel(ts) {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

let logHoursShown = 1;
let logWindowEnd = Date.now();

// Храним события за 24 часа; отображаем историю часовыми порциями.
function pruneLog(now = Date.now()) {
  const cutoff = now - LOG_RETENTION_MS;
  const before = state.log.length;
  if (!archiveOldEvents(state.log, now)) return false;
  state.log = state.log.filter((entry) => Number(entry.t) >= cutoff);
  return before !== state.log.length;
}

function renderLogEntry(entry, prepend) {
  const empty = $('.log-empty', els.log);
  if (empty) empty.remove();

  const li = document.createElement('li');
  li.className = `log-item log-${entry.type || 'info'}`;

  const gains = (entry.gains || []).map((g) => `<span>${escapeHtml(String(g))}</span>`).join('');

  li.innerHTML = `
    <span class="log-icon" aria-hidden="true">${escapeHtml(String(entry.icon || '•'))}</span>
    <div class="log-body">
      <p>${escapeHtml(String(entry.text || ''))}</p>
      <div class="log-meta">
        <time>${timeLabel(entry.t)}</time>
        <div class="log-gains">${gains}</div>
      </div>
    </div>
  `;

  if (prepend) els.log.insertBefore(li, els.log.firstChild);
  else els.log.appendChild(li);

}

function renderLog(reset = false) {
  if (reset) { logHoursShown = 1; logWindowEnd = Date.now(); }
  const now = Date.now();
  if (pruneLog(now)) save();
  const cutoff = Math.max(now - LOG_RETENTION_MS, logWindowEnd - logHoursShown * HOUR_MS);
  const visible = state.log.filter((entry) => entry.t >= cutoff);
  const more = $('#logMore');
  els.log.innerHTML = '';
  if (!visible.length) {
    const li = document.createElement('li');
    li.className = 'log-empty';
    li.textContent = 'За выбранное время событий нет.';
    els.log.appendChild(li);
  } else {
    visible.forEach((entry) => renderLogEntry(entry, false));
  }
  if (more) more.hidden = !state.log.some((entry) => entry.t < cutoff);
}

function pushLog({ icon, text, gains = [], type = 'info' }) {
  const entry = { t: Date.now(), icon, text, gains: gains.filter(Boolean), type };
  state.log.unshift(entry);
  pruneLog();
  renderLog();
  save();
}

