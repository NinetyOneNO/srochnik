/* Telegram: пользователь, вибрация, звук, уведомления, первое обучение. */
'use strict';


function tgUser() {
  try {
    return tg?.initDataUnsafe?.user || null;
  } catch (e) {
    return null;
  }
}

function haptic(kind = 'light') {
  const h = tg?.HapticFeedback;
  if (!h) return;
  try {
    if (kind === 'error') h.notificationOccurred('error');
    else if (kind === 'success') h.notificationOccurred('success');
    else h.impactOccurred('light');
  } catch (e) {
    /* вибрация может быть недоступна */
  }
}

/* ---------- sound and notifications ---------- */

let audioContext = null;

function playSound(kind = 'click') {
  if (!state?.settings?.sound) return;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    audioContext = audioContext || new AudioContextClass();
    if (audioContext.state === 'suspended') audioContext.resume();
    const notes = {
      click: [520], success: [660, 880], error: [220], coin: [880, 1175], level: [523, 659, 784, 1047]
    }[kind] || [520];
    const start = audioContext.currentTime;
    notes.forEach((frequency, index) => {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const at = start + index * 0.085;
      oscillator.type = kind === 'error' ? 'triangle' : 'sine';
      oscillator.frequency.setValueAtTime(frequency, at);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.045, at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.12);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.13);
    });
  } catch (e) {
    /* Web Audio может быть недоступен или заблокирован хостом */
  }
}

function notifyPlayer(title, body) {
  if (!state.settings?.notify || !document.hidden || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title, { body, tag: 'srochnik-' + title });
  } catch (e) {
    /* уведомления могут быть заблокированы во встроенном webview */
  }
}

async function toggleNotifications() {
  if (state.settings.notify) {
    state.settings.notify = false;
  } else {
    if (!('Notification' in window)) {
      toast('🔔 Уведомления не поддерживаются в этом приложении', 'info');
      return;
    }
    try {
      const permission = Notification.permission === 'default'
        ? await Notification.requestPermission()
        : Notification.permission;
      if (permission !== 'granted') {
        toast('🔔 Разреши уведомления в настройках браузера', 'info');
        return;
      }
      state.settings.notify = true;
    } catch (e) {
      toast('🔔 Уведомления недоступны в этом приложении', 'info');
      return;
    }
  }
  save();
  renderSettings();
  toast(state.settings.notify ? '🔔 Уведомления включены' : '🔕 Уведомления выключены', 'good');
}

/* ---------- telegram bot notifications ---------- */

const TG_NOTIFY_KINDS = {
  package: 'Посылки',
  action: 'Занятия',
  energy: 'Энергия'
};

function tgNotifyEnabled(kind) {
  return state.settings?.tgNotify?.[kind] !== false;
}

function toggleTgNotify(kind, { silent = false } = {}) {
  if (!state.settings.tgNotify) state.settings.tgNotify = { package: true, action: true, energy: true };
  const next = !tgNotifyEnabled(kind);
  state.settings.tgNotify[kind] = next;
  save();
  renderSettings();
  if (!silent) toast(`${next ? '🔔' : '🔕'} ${TG_NOTIFY_KINDS[kind]}: уведомления ${next ? 'включены' : 'выключены'}`, 'good');
}

function maybeShowNotifySetup() {
  if (state.notifySetupSeen || !state.nameChosen) return;
  state.notifySetupSeen = true;
  save();
  openModal((el) => renderNotifySetupSheet(el));
}

function renderNotifySetupSheet(el) {
  const rows = [
    ['package', '📦', 'Посылки', 'Посылка прибыла на КПП'],
    ['action', '✅', 'Занятия', 'Основное занятие завершилось'],
    ['energy', '⚡', 'Энергия', 'Восстановилась до максимума']
  ];
  el.innerHTML = `
    <div class="sheet-emoji">🔔</div>
    <h3 class="sheet-title">Уведомления в Telegram</h3>
    <p class="sheet-text">Бот напишет, если ты не в игре. Выбери, что присылать:</p>
    <div class="notify-setup">
      ${rows.map(([kind, icon, title, note]) => `
        <div class="setting-row notify-setup-row" data-tg-kind="${kind}" role="switch" tabindex="0" aria-checked="${tgNotifyEnabled(kind)}">
          <span class="setting-icon">${icon}</span>
          <span class="setting-copy"><b>${title}</b><small>${note}</small></span>
          <span class="setting-toggle ${tgNotifyEnabled(kind) ? 'is-on' : ''}" aria-hidden="true"></span>
        </div>`).join('')}
    </div>
    <p class="sheet-sub">Сообщения придут только после «Старта» в боте.</p>
    <div class="sheet-actions">
      <a class="btn btn-ghost" href="https://t.me/srochnik_game_bot?start=notify" target="_blank" rel="noopener">Открыть бота</a>
      <button class="btn btn-primary" type="button" data-close>Готово</button>
    </div>
  `;
  $$('[data-tg-kind]', el).forEach((row) => {
    const kind = row.dataset.tgKind;
    const paint = () => {
      const on = tgNotifyEnabled(kind);
      row.setAttribute('aria-checked', String(on));
      row.querySelector('.setting-toggle')?.classList.toggle('is-on', on);
    };
    const flip = () => {
      toggleTgNotify(kind, { silent: true });
      paint();
    };
    row.addEventListener('click', flip);
    row.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      flip();
    });
  });
}

/* ---------- first-run tutorial ---------- */

const TUTORIAL_STEPS = [
  { icon: '🗺️', title: 'Гарнизон', text: 'Выбери здание на карте, чтобы войти. В Казарме собраны занятия со всей части — воспользуйся фильтрами, чтобы найти нужное.' },
  { icon: '⏱️', title: 'Занятия', text: 'Выбери занятие и дождись его завершения — тогда получишь награду. Одновременно можно выполнять только одно занятие.' },
  { icon: '🎒', title: 'Припасы', text: 'Следи за энергией и здоровьем. Купленные еда и лекарства попадают в инвентарь — используй их, когда понадобятся.' },
  { icon: '🎖️', title: 'Твой путь', text: 'Выполняй задания, собирай ежедневные награды и повышай ранг. Следить за прогрессом можно во вкладке «Боец», а за достижениями и рейтингом — в Штабе.' }
];
let tutorialIndex = 0;

function showTutorial(force = false) {
  if (!els.tutorial || (!force && state.tutorialSeen)) return;
  tutorialIndex = 0;
  state.tutorialSeen = true;
  renderTutorialStep();
  els.tutorial.classList.add('is-open');
  els.tutorial.setAttribute('aria-hidden', 'false');
  save();
}

function renderTutorialStep() {
  const step = TUTORIAL_STEPS[tutorialIndex];
  if (!step) return;
  els.tutorialCount.textContent = `${tutorialIndex + 1} / ${TUTORIAL_STEPS.length}`;
  els.tutorialEmoji.textContent = step.icon;
  els.tutorialTitle.textContent = step.title;
  els.tutorialText.textContent = step.text;
  els.tutorialDots.innerHTML = TUTORIAL_STEPS.map((_, i) => `<i class="${i === tutorialIndex ? 'is-active' : ''}"></i>`).join('');
  els.tutorialNext.textContent = tutorialIndex === TUTORIAL_STEPS.length - 1 ? 'Начать службу' : 'Далее';
}

function advanceTutorial() {
  playSound('click');
  tutorialIndex += 1;
  if (tutorialIndex >= TUTORIAL_STEPS.length) {
    closeTutorial();
    return;
  }
  renderTutorialStep();
}

function closeTutorial() {
  if (!els.tutorial) return;
  els.tutorial.classList.remove('is-open');
  els.tutorial.setAttribute('aria-hidden', 'true');
  state.tutorialSeen = true;
  save();
  maybeShowNotifySetup();
}

