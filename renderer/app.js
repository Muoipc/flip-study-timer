(() => {
  const STORAGE_SETTINGS = 'flipStudyTimer.settings.v1';
  const STORAGE_DAILY = 'flipStudyTimer.daily.v1';

  const pad2 = (n) => String(Math.max(0, Math.floor(n))).padStart(2, '0');

  function getLocalDateKey() {
    const d = new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  // ---------- 3D Mechanical Flip Card ----------
  class FlipCard {
    constructor(el) {
      this.el = el;
      this.topStatic = el.querySelector('.half.top .digit');
      this.bottomStatic = el.querySelector('.half.bottom .digit');
      this.topFlap = el.querySelector('.flap.top-flap .digit');
      this.bottomFlap = el.querySelector('.flap.bottom-flap .digit');
      this.value = this.topStatic.textContent;
      this.animTimer = null;
    }

    setValue(nextVal, animate = true) {
      const str = String(nextVal);
      if (str === this.value) return;

      const prev = this.value;
      this.value = str;

      if (!animate) {
        clearTimeout(this.animTimer);
        this.el.classList.remove('flipping');
        this.topStatic.textContent = str;
        this.bottomStatic.textContent = str;
        this.topFlap.textContent = str;
        this.bottomFlap.textContent = str;
        return;
      }

      clearTimeout(this.animTimer);
      this.el.classList.remove('flipping');

      this.topStatic.textContent = str;
      this.bottomStatic.textContent = prev;
      this.topFlap.textContent = prev;
      this.bottomFlap.textContent = str;

      void this.el.offsetWidth;
      this.el.classList.add('flipping');

      this.animTimer = setTimeout(() => {
        this.bottomStatic.textContent = str;
        this.topFlap.textContent = str;
        this.el.classList.remove('flipping');
      }, 460);
    }

    setFinished(flag) {
      this.el.classList.toggle('finished', Boolean(flag));
    }
  }

  // ---------- Default Settings ----------
  const defaultSettings = {
    mode: 'countdown', // 'pomodoro' | 'clock' | 'countdown' | 'stopwatch'
    secondsMode: 'card', // 'card' | 'corner' | 'off'
    autoHide: true,
    tone: 'classic', // 'classic' | 'white' | 'amber'
    countdownDurationSec: 3 * 3600,
    pomoFocusMin: 25,
    pomoBreakMin: 5,
    pomoAutoNext: true,
    clockFormat: '12', // '12' | '24'
  };

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_SETTINGS);
      if (!raw) return { ...defaultSettings };
      const parsed = JSON.parse(raw);
      if (!parsed.secondsMode && typeof parsed.showSeconds === 'boolean') {
        parsed.secondsMode = parsed.showSeconds ? 'card' : 'off';
      }
      return { ...defaultSettings, ...parsed };
    } catch {
      return { ...defaultSettings };
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_SETTINGS, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }

  function loadDaily() {
    const today = getLocalDateKey();
    try {
      const raw = localStorage.getItem(STORAGE_DAILY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.date === today && typeof parsed.totalMs === 'number') {
          return parsed;
        }
      }
    } catch {
      // Ignore
    }
    return { date: today, totalMs: 0 };
  }

  function saveDaily() {
    try {
      localStorage.setItem(STORAGE_DAILY, JSON.stringify(daily));
    } catch {
      // Ignore
    }
  }

  const settings = loadSettings();
  let daily = loadDaily();

  // ---------- Runtime State ----------
  const state = {
    running: false,
    finished: false,
    countdownRemainingMs: settings.countdownDurationSec * 1000,
    countdownEndAt: 0,
    stopwatchElapsedMs: 0,
    stopwatchStartAt: 0,
    pomoPhase: 'focus',
    pomoCycle: 1,
    pomoRemainingMs: settings.pomoFocusMin * 60 * 1000,
    pomoEndAt: 0,
    lastStudyTickAt: 0,
    lastDailySaveAt: 0,
    alwaysOnTop: true,
    opacity: 1,
    panelOpen: false,
  };

  // ---------- DOM References ----------
  const body = document.body;
  const widgetEl = document.getElementById('widget');
  const topHeaderEl = document.getElementById('topHeader');
  const topModeTabs = document.getElementById('topModeTabs');
  const clockStage = document.getElementById('clockStage');
  const cardHoursEl = document.getElementById('cardHours');
  const cardMinutesEl = document.getElementById('cardMinutes');
  const cardSecondsEl = document.getElementById('cardSeconds');
  const ampmBadge = document.getElementById('ampmBadge');
  const cornerSeconds = document.getElementById('cornerSeconds');

  const cardHours = new FlipCard(cardHoursEl);
  const cardMinutes = new FlipCard(cardMinutesEl);
  const cardSeconds = new FlipCard(cardSecondsEl);

  const settingsDailyVal = document.getElementById('settingsDailyVal');

  const btnPin = document.getElementById('btnPin');
  const btnSettings = document.getElementById('btnSettings');
  const btnMin = document.getElementById('btnMin');
  const btnClose = document.getElementById('btnClose');

  const btnStartPause = document.getElementById('btnStartPause');
  const iconPlay = document.getElementById('iconPlay');
  const iconPause = document.getElementById('iconPause');
  const btnReset = document.getElementById('btnReset');
  const btnSkip = document.getElementById('btnSkip');
  const btnPomo5 = document.getElementById('btnPomo5');
  const btnPomo10 = document.getElementById('btnPomo10');
  const btnSeconds = document.getElementById('btnSeconds');

  const settingsPanel = document.getElementById('settingsPanel');
  const settingsHeaderEl = document.querySelector('.settings-header');
  const btnCloseSettings = document.getElementById('btnCloseSettings');

  const modeSegmented = document.getElementById('modeSegmented');
  const sectionCountdown = document.getElementById('sectionCountdown');
  const sectionPomodoro = document.getElementById('sectionPomodoro');
  const sectionClock = document.getElementById('sectionClock');

  const inputHours = document.getElementById('inputHours');
  const inputMinutes = document.getElementById('inputMinutes');
  const inputSeconds = document.getElementById('inputSeconds');
  const btnApplyCountdown = document.getElementById('btnApplyCountdown');

  const inputPomoFocus = document.getElementById('inputPomoFocus');
  const inputPomoBreak = document.getElementById('inputPomoBreak');
  const btnApplyPomo = document.getElementById('btnApplyPomo');
  const chkPomoAuto = document.getElementById('chkPomoAuto');

  const clockFormatSegmented = document.getElementById('clockFormatSegmented');
  const toneSegmented = document.getElementById('toneSegmented');
  const secondsModeSegmented = document.getElementById('secondsModeSegmented');

  const chkAlwaysOnTop = document.getElementById('chkAlwaysOnTop');
  const chkAutoHide = document.getElementById('chkAutoHide');
  const rangeOpacity = document.getElementById('rangeOpacity');
  const opacityVal = document.getElementById('opacityVal');

  const btnResetDaily = document.getElementById('btnResetDaily');
  const btnSnapTopRight = document.getElementById('btnSnapTopRight');

  // ---------- Helpers ----------
  function isActivelyStudying() {
    if (!state.running) return false;
    if (settings.mode === 'countdown' || settings.mode === 'stopwatch') return true;
    if (settings.mode === 'pomodoro' && state.pomoPhase === 'focus') return true;
    return false;
  }

  function updatePreventSleep() {
    const active = state.running && settings.mode !== 'clock';
    window.widgetAPI?.setPreventSleep(active);
  }

  function formatDailyLabels() {
    const totalSec = Math.floor(daily.totalMs / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    settingsDailyVal.textContent = h > 0 ? `${h}h ${pad2(m)}m` : `${m}m ${pad2(s)}s`;
  }

  function applyThemeAndAppearance() {
    const isLight = settings.mode === 'pomodoro' && state.pomoPhase === 'break';
    body.classList.toggle('theme-light', isLight);
    body.classList.toggle('theme-dark', !isLight);

    body.classList.remove('tone-classic', 'tone-white', 'tone-amber');
    body.classList.add(`tone-${settings.tone}`);

    body.classList.toggle('auto-hide', settings.autoHide);

    const is3Cards = settings.secondsMode === 'card';
    const isCornerSec = settings.secondsMode === 'corner';

    cardSecondsEl.classList.toggle('hidden', !is3Cards);
    cornerSeconds.classList.toggle('hidden', !isCornerSec);
    clockStage.classList.toggle('cards-3', is3Cards);
    clockStage.classList.toggle('cards-2', !is3Cards);

    btnSeconds.classList.toggle('active-sec', settings.secondsMode !== 'off');
    btnSeconds.textContent = is3Cards ? 'SS' : isCornerSec ? '·s' : '—';
  }

  function syncControlsUI() {
    const isClock = settings.mode === 'clock';
    const isPomo = settings.mode === 'pomodoro';

    btnStartPause.classList.toggle('hidden', isClock);
    btnReset.classList.toggle('hidden', isClock);
    btnSkip.classList.toggle('hidden', !isPomo);
    btnPomo5.classList.toggle('hidden', !isPomo);
    btnPomo10.classList.toggle('hidden', !isPomo);

    iconPlay.classList.toggle('hidden', state.running);
    iconPause.classList.toggle('hidden', !state.running);

    // Sync minimalist top mode tabs
    topModeTabs.querySelectorAll('.mode-tab').forEach((tab) => {
      const m = tab.dataset.mode;
      tab.classList.toggle('active', m === settings.mode);
      tab.classList.toggle('running-tab', state.running && m === settings.mode && m !== 'clock');
    });

    // Sync settings panel sections
    sectionCountdown.classList.toggle('hidden', settings.mode !== 'countdown');
    sectionPomodoro.classList.toggle('hidden', settings.mode !== 'pomodoro');
    sectionClock.classList.toggle('hidden', settings.mode !== 'clock');

    modeSegmented.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === settings.mode);
    });
    clockFormatSegmented.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.clockFmt === settings.clockFormat);
    });
    toneSegmented.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tone === settings.tone);
    });
    secondsModeSegmented.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.secMode === settings.secondsMode);
    });

    chkAutoHide.checked = settings.autoHide;
    chkPomoAuto.checked = settings.pomoAutoNext;
    chkAlwaysOnTop.checked = state.alwaysOnTop;
    btnPin.classList.toggle('active', state.alwaysOnTop);

    const pct = Math.round(state.opacity * 100);
    rangeOpacity.value = String(pct);
    opacityVal.textContent = `${pct}%`;

    const totalSec = settings.countdownDurationSec;
    inputHours.value = String(Math.floor(totalSec / 3600));
    inputMinutes.value = String(Math.floor((totalSec % 3600) / 60));
    inputSeconds.value = String(totalSec % 60);

    inputPomoFocus.value = String(settings.pomoFocusMin);
    inputPomoBreak.value = String(settings.pomoBreakMin);
  }

  function setCardsFinished(flag) {
    state.finished = flag;
    cardHours.setFinished(flag);
    cardMinutes.setFinished(flag);
    cardSeconds.setFinished(flag);
  }

  function renderDisplay(animate = true) {
    let hStr = '00';
    let mStr = '00';
    let sStr = '00';
    let ampm = '';

    if (settings.mode === 'clock') {
      const now = new Date();
      let h = now.getHours();
      const m = now.getMinutes();
      const s = now.getSeconds();
      if (settings.clockFormat === '12') {
        ampm = h >= 12 ? 'PM' : 'AM';
        h = h % 12 || 12;
        hStr = String(h);
      } else {
        hStr = pad2(h);
      }
      mStr = pad2(m);
      sStr = pad2(s);
    } else if (settings.mode === 'countdown') {
      const sec = Math.ceil(Math.max(0, state.countdownRemainingMs) / 1000);
      hStr = pad2(Math.floor(sec / 3600));
      mStr = pad2(Math.floor((sec % 3600) / 60));
      sStr = pad2(sec % 60);
    } else if (settings.mode === 'stopwatch') {
      const sec = Math.floor(Math.max(0, state.stopwatchElapsedMs) / 1000);
      hStr = pad2(Math.floor(sec / 3600));
      mStr = pad2(Math.floor((sec % 3600) / 60));
      sStr = pad2(sec % 60);
    } else if (settings.mode === 'pomodoro') {
      const sec = Math.ceil(Math.max(0, state.pomoRemainingMs) / 1000);
      hStr = pad2(Math.floor(sec / 3600));
      mStr = pad2(Math.floor((sec % 3600) / 60));
      sStr = pad2(sec % 60);
    }

    ampmBadge.textContent = ampm;
    ampmBadge.classList.toggle('hidden', !ampm);

    cardHours.setValue(hStr, animate);
    cardMinutes.setValue(mStr, animate);
    cardSeconds.setValue(sStr, animate);
    cornerSeconds.textContent = sStr;
  }

  // ---------- Timer Actions ----------
  function pauseTimer() {
    if (!state.running) return;
    const now = Date.now();
    accumulateDaily(now);
    if (settings.mode === 'countdown') {
      state.countdownRemainingMs = Math.max(0, state.countdownEndAt - now);
    } else if (settings.mode === 'stopwatch') {
      state.stopwatchElapsedMs = Math.max(0, now - state.stopwatchStartAt);
    } else if (settings.mode === 'pomodoro') {
      state.pomoRemainingMs = Math.max(0, state.pomoEndAt - now);
    }
    state.running = false;
    state.lastStudyTickAt = 0;
    updatePreventSleep();
    syncControlsUI();
    renderDisplay(false);
  }

  function startTimer() {
    if (settings.mode === 'clock' || state.running) return;
    const now = Date.now();
    setCardsFinished(false);

    if (settings.mode === 'countdown') {
      if (state.countdownRemainingMs <= 0) {
        state.countdownRemainingMs = settings.countdownDurationSec * 1000;
      }
      state.countdownEndAt = now + state.countdownRemainingMs;
    } else if (settings.mode === 'stopwatch') {
      state.stopwatchStartAt = now - state.stopwatchElapsedMs;
    } else if (settings.mode === 'pomodoro') {
      if (state.pomoRemainingMs <= 0) {
        state.pomoRemainingMs = (state.pomoPhase === 'focus' ? settings.pomoFocusMin : settings.pomoBreakMin) * 60 * 1000;
      }
      state.pomoEndAt = now + state.pomoRemainingMs;
    }

    state.running = true;
    state.lastStudyTickAt = now;
    updatePreventSleep();
    syncControlsUI();
    renderDisplay(false);
  }

  function toggleStartPause() {
    if (settings.mode === 'clock') return;
    if (state.running) pauseTimer();
    else startTimer();
  }

  function resetTimer() {
    pauseTimer();
    setCardsFinished(false);
    if (settings.mode === 'countdown') {
      state.countdownRemainingMs = settings.countdownDurationSec * 1000;
    } else if (settings.mode === 'stopwatch') {
      state.stopwatchElapsedMs = 0;
    } else if (settings.mode === 'pomodoro') {
      state.pomoPhase = 'focus';
      state.pomoCycle = 1;
      state.pomoRemainingMs = settings.pomoFocusMin * 60 * 1000;
      applyThemeAndAppearance();
    }
    syncControlsUI();
    renderDisplay(true);
  }

  function switchPomodoroPhase(autoStart) {
    const now = Date.now();
    if (state.pomoPhase === 'focus') {
      state.pomoPhase = 'break';
      state.pomoRemainingMs = settings.pomoBreakMin * 60 * 1000;
    } else {
      state.pomoPhase = 'focus';
      state.pomoCycle += 1;
      state.pomoRemainingMs = settings.pomoFocusMin * 60 * 1000;
    }

    applyThemeAndAppearance();

    if (autoStart) {
      state.running = true;
      state.pomoEndAt = now + state.pomoRemainingMs;
      state.lastStudyTickAt = now;
    } else {
      state.running = false;
      state.lastStudyTickAt = 0;
    }

    updatePreventSleep();
    syncControlsUI();
    renderDisplay(true);
  }

  function setMode(newMode) {
    if (settings.mode === newMode) return;
    pauseTimer();
    setCardsFinished(false);
    settings.mode = newMode;
    saveSettings();
    applyThemeAndAppearance();
    syncControlsUI();
    renderDisplay(true);
  }

  function cycleMode() {
    const order = ['pomodoro', 'clock', 'countdown', 'stopwatch'];
    const idx = order.indexOf(settings.mode);
    setMode(order[(idx + 1) % order.length]);
  }

  function setSecondsMode(newMode) {
    if (settings.secondsMode === newMode) return;
    const prevCards = settings.secondsMode === 'card' ? 3 : 2;
    const nextCards = newMode === 'card' ? 3 : 2;
    settings.secondsMode = newMode;
    saveSettings();
    applyThemeAndAppearance();
    syncControlsUI();
    if (prevCards !== nextCards) {
      window.widgetAPI?.adjustCardCount(nextCards);
    }
  }

  function cycleSecondsMode() {
    const order = ['card', 'corner', 'off'];
    const idx = order.indexOf(settings.secondsMode);
    setSecondsMode(order[(idx + 1) % order.length]);
  }

  // ---------- Daily Study Accumulator ----------
  function accumulateDaily(now) {
    const today = getLocalDateKey();
    if (daily.date !== today) {
      daily = { date: today, totalMs: 0 };
      saveDaily();
      formatDailyLabels();
    }

    if (isActivelyStudying() && state.lastStudyTickAt > 0) {
      const delta = now - state.lastStudyTickAt;
      if (delta > 0 && delta < 10000) {
        daily.totalMs += delta;
        if (now - state.lastDailySaveAt > 5000) {
          saveDaily();
          state.lastDailySaveAt = now;
        }
        formatDailyLabels();
      }
    }
    state.lastStudyTickAt = now;
  }

  // ---------- Main Tick Loop ----------
  function tick() {
    const now = Date.now();
    accumulateDaily(now);

    if (settings.mode === 'clock') {
      renderDisplay(true);
      return;
    }

    if (!state.running) return;

    if (settings.mode === 'countdown') {
      state.countdownRemainingMs = Math.max(0, state.countdownEndAt - now);
      if (state.countdownRemainingMs <= 0) {
        state.running = false;
        state.lastStudyTickAt = 0;
        setCardsFinished(true);
        saveDaily();
        updatePreventSleep();
        syncControlsUI();
      }
      renderDisplay(true);
    } else if (settings.mode === 'stopwatch') {
      state.stopwatchElapsedMs = Math.max(0, now - state.stopwatchStartAt);
      renderDisplay(true);
    } else if (settings.mode === 'pomodoro') {
      state.pomoRemainingMs = Math.max(0, state.pomoEndAt - now);
      if (state.pomoRemainingMs <= 0) {
        saveDaily();
        switchPomodoroPhase(settings.pomoAutoNext);
        return;
      }
      renderDisplay(true);
    }
  }

  // ---------- Settings Panel Open / Close ----------
  async function setSettingsOpen(open) {
    state.panelOpen = open;
    body.classList.toggle('panel-open', open);
    settingsPanel.classList.toggle('hidden', !open);
    if (window.widgetAPI && window.widgetAPI.setPanelOpen) {
      await window.widgetAPI.setPanelOpen(open, 380, 420);
    }
  }

  // ---------- Event Listeners ----------
  topModeTabs.addEventListener('click', (e) => {
    const tab = e.target.closest('.mode-tab');
    if (!tab) return;
    setMode(tab.dataset.mode);
  });

  btnSettings.addEventListener('click', () => setSettingsOpen(!state.panelOpen));
  btnCloseSettings.addEventListener('click', () => setSettingsOpen(false));

  btnPin.addEventListener('click', async () => {
    state.alwaysOnTop = !state.alwaysOnTop;
    if (window.widgetAPI) {
      state.alwaysOnTop = await window.widgetAPI.setAlwaysOnTop(state.alwaysOnTop);
    }
    syncControlsUI();
  });

  btnMin.addEventListener('click', () => window.widgetAPI?.minimize());
  btnClose.addEventListener('click', () => {
    saveDaily();
    window.widgetAPI?.close();
  });

  function setQuickPomoMinutes(minutes) {
    if (settings.mode !== 'pomodoro') return;
    pauseTimer();
    setCardsFinished(false);
    if (state.pomoPhase === 'break') {
      settings.pomoBreakMin = minutes;
    } else {
      settings.pomoFocusMin = minutes;
    }
    state.pomoRemainingMs = minutes * 60 * 1000;
    saveSettings();
    applyThemeAndAppearance();
    syncControlsUI();
    renderDisplay(true);
  }

  btnStartPause.addEventListener('click', toggleStartPause);
  btnReset.addEventListener('click', resetTimer);
  btnSkip.addEventListener('click', () => {
    if (settings.mode === 'pomodoro') {
      switchPomodoroPhase(state.running);
    }
  });
  btnPomo5.addEventListener('click', () => setQuickPomoMinutes(5));
  btnPomo10.addEventListener('click', () => setQuickPomoMinutes(10));
  btnSeconds.addEventListener('click', cycleSecondsMode);

  modeSegmented.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    setMode(btn.dataset.mode);
  });

  sectionCountdown.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sec = Number(btn.dataset.preset);
      pauseTimer();
      setCardsFinished(false);
      settings.countdownDurationSec = sec;
      state.countdownRemainingMs = sec * 1000;
      saveSettings();
      syncControlsUI();
      renderDisplay(true);
    });
  });

  btnApplyCountdown.addEventListener('click', () => {
    const h = Math.min(99, Math.max(0, parseInt(inputHours.value, 10) || 0));
    const m = Math.min(59, Math.max(0, parseInt(inputMinutes.value, 10) || 0));
    const s = Math.min(59, Math.max(0, parseInt(inputSeconds.value, 10) || 0));
    const total = Math.max(1, h * 3600 + m * 60 + s);
    pauseTimer();
    setCardsFinished(false);
    settings.countdownDurationSec = total;
    state.countdownRemainingMs = total * 1000;
    saveSettings();
    syncControlsUI();
    renderDisplay(true);
  });

  sectionPomodoro.querySelectorAll('[data-pomo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [f, b] = btn.dataset.pomo.split(',').map(Number);
      pauseTimer();
      settings.pomoFocusMin = f;
      settings.pomoBreakMin = b;
      state.pomoPhase = 'focus';
      state.pomoCycle = 1;
      state.pomoRemainingMs = f * 60 * 1000;
      saveSettings();
      applyThemeAndAppearance();
      syncControlsUI();
      renderDisplay(true);
    });
  });

  sectionPomodoro.querySelectorAll('[data-pomo-break]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const b = Number(btn.dataset.pomoBreak);
      pauseTimer();
      settings.pomoBreakMin = b;
      state.pomoPhase = 'break';
      state.pomoRemainingMs = b * 60 * 1000;
      saveSettings();
      applyThemeAndAppearance();
      syncControlsUI();
      renderDisplay(true);
    });
  });

  btnApplyPomo.addEventListener('click', () => {
    const f = Math.min(180, Math.max(1, parseInt(inputPomoFocus.value, 10) || 25));
    const b = Math.min(60, Math.max(1, parseInt(inputPomoBreak.value, 10) || 5));
    pauseTimer();
    settings.pomoFocusMin = f;
    settings.pomoBreakMin = b;
    state.pomoPhase = 'focus';
    state.pomoCycle = 1;
    state.pomoRemainingMs = f * 60 * 1000;
    saveSettings();
    applyThemeAndAppearance();
    syncControlsUI();
    renderDisplay(true);
  });

  chkPomoAuto.addEventListener('change', () => {
    settings.pomoAutoNext = chkPomoAuto.checked;
    saveSettings();
  });

  clockFormatSegmented.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    settings.clockFormat = btn.dataset.clockFmt;
    saveSettings();
    syncControlsUI();
    renderDisplay(true);
  });

  toneSegmented.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    settings.tone = btn.dataset.tone;
    saveSettings();
    applyThemeAndAppearance();
    syncControlsUI();
  });

  secondsModeSegmented.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    setSecondsMode(btn.dataset.secMode);
  });

  chkAlwaysOnTop.addEventListener('change', async () => {
    state.alwaysOnTop = chkAlwaysOnTop.checked;
    if (window.widgetAPI) {
      state.alwaysOnTop = await window.widgetAPI.setAlwaysOnTop(state.alwaysOnTop);
    }
    syncControlsUI();
  });

  chkAutoHide.addEventListener('change', () => {
    settings.autoHide = chkAutoHide.checked;
    saveSettings();
    applyThemeAndAppearance();
  });

  rangeOpacity.addEventListener('input', async () => {
    const val = Number(rangeOpacity.value) / 100;
    opacityVal.textContent = `${rangeOpacity.value}%`;
    state.opacity = val;
    widgetEl.style.opacity = String(val);
    if (window.widgetAPI) {
      await window.widgetAPI.setOpacity(val);
    }
  });

  btnResetDaily.addEventListener('click', () => {
    daily = { date: getLocalDateKey(), totalMs: 0 };
    saveDaily();
    formatDailyLabels();
  });

  btnSnapTopRight.addEventListener('click', () => {
    window.widgetAPI?.snapTopRight();
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') {
      if (e.key === 'Escape') setSettingsOpen(false);
      return;
    }

    if (e.key === 'Escape' && state.panelOpen) {
      setSettingsOpen(false);
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      toggleStartPause();
    } else if (e.key === 'r' || e.key === 'R') {
      resetTimer();
    } else if (e.key === 's' || e.key === 'S') {
      cycleSecondsMode();
    } else if (e.key === 'm' || e.key === 'M') {
      cycleMode();
    } else if (e.key === 't' || e.key === 'T') {
      btnPin.click();
    }
  });

  // ---------- Smooth Hover Controls + Custom Drag & Resize ----------
  let hideControlsTimer = null;
  let isDragging = false;
  let isResizing = false;

  function showControls() {
    clearTimeout(hideControlsTimer);
    body.classList.add('controls-visible');
  }

  function scheduleHideControls(delay = 550) {
    clearTimeout(hideControlsTimer);
    if (state.panelOpen || isDragging || isResizing) return;
    hideControlsTimer = setTimeout(() => {
      if (!state.panelOpen && !isDragging && !isResizing) {
        body.classList.remove('controls-visible');
      }
    }, delay);
  }

  widgetEl.addEventListener('pointerenter', showControls);
  widgetEl.addEventListener('pointermove', showControls);
  widgetEl.addEventListener('pointerleave', () => scheduleHideControls(500));
  window.addEventListener('blur', () => scheduleHideControls(250));

  function attachWindowDrag(el) {
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (e.target.closest('button, input, .resize-handle')) return;
      isDragging = true;
      el.classList.add('dragging');
      el.setPointerCapture(e.pointerId);
      window.widgetAPI?.dragStart();
    });

    el.addEventListener('pointermove', () => {
      if (!isDragging) return;
      window.widgetAPI?.dragMove();
    });

    const endDrag = (e) => {
      if (!isDragging) return;
      isDragging = false;
      el.classList.remove('dragging');
      if (el.hasPointerCapture(e.pointerId)) {
        el.releasePointerCapture(e.pointerId);
      }
      window.widgetAPI?.dragEnd();
    };

    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', endDrag);
  }

  attachWindowDrag(clockStage);
  attachWindowDrag(topHeaderEl);
  attachWindowDrag(settingsHeaderEl);

  document.querySelectorAll('.resize-handle').forEach((handle) => {
    handle.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      isResizing = true;
      handle.setPointerCapture(e.pointerId);
      window.widgetAPI?.resizeStart(handle.dataset.resize);
    });

    handle.addEventListener('pointermove', () => {
      if (!isResizing) return;
      window.widgetAPI?.resizeMove();
    });

    const endResize = (e) => {
      if (!isResizing) return;
      isResizing = false;
      if (handle.hasPointerCapture(e.pointerId)) {
        handle.releasePointerCapture(e.pointerId);
      }
      window.widgetAPI?.resizeEnd();
    };

    handle.addEventListener('pointerup', endResize);
    handle.addEventListener('pointercancel', endResize);
  });

  // ---------- Init ----------
  async function init() {
    if (window.widgetAPI?.platform) {
      body.classList.add(`platform-${window.widgetAPI.platform === 'darwin' ? 'mac' : window.widgetAPI.platform === 'win32' ? 'win' : 'linux'}`);
    }
    if (window.widgetAPI) {
      const winState = await window.widgetAPI.getWindowState();
      state.alwaysOnTop = winState.alwaysOnTop;
      state.opacity = winState.opacity;
    }

    widgetEl.style.opacity = String(state.opacity);
    applyThemeAndAppearance();
    syncControlsUI();
    formatDailyLabels();
    renderDisplay(false);

    setInterval(tick, 200);
  }

  init();
})();
