(() => {
  const STORAGE_SETTINGS = 'flipStudyTimer.settings.v1';
  const STORAGE_DAILY = 'flipStudyTimer.daily.v1';

  const pad2 = (n) => String(Math.max(0, Math.floor(n))).padStart(2, '0');

  function getLocalDateKey() {
    const d = new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  // ---------- WebAudio Sound Engine (Flip Sounds + Completion Chimes) ----------
  let audioCtx = null;
  let noiseBuffer = null;

  function getAudioCtx() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    return audioCtx;
  }

  function getNoiseBuffer(ctx) {
    if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
    const len = Math.floor(ctx.sampleRate * 0.12);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuffer = buf;
    return buf;
  }

  function playFlipSound(style = 'flip', volumePct = 55) {
    try {
      const vol = Math.min(1, Math.max(0, Number(volumePct) / 100));
      if (vol <= 0.001) return;
      const ctx = getAudioCtx();
      if (!ctx) return;

      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(vol, now);
      master.connect(ctx.destination);

      if (style === 'flip') {
        // Classic 2-stage mechanical flip card: crisp release tick + lower card slap
        const buf = getNoiseBuffer(ctx);

        const n1 = ctx.createBufferSource();
        n1.buffer = buf;
        const f1 = ctx.createBiquadFilter();
        f1.type = 'bandpass';
        f1.frequency.setValueAtTime(2400, now);
        f1.Q.setValueAtTime(1.8, now);
        const g1 = ctx.createGain();
        g1.gain.setValueAtTime(0.001, now);
        g1.gain.linearRampToValueAtTime(0.28, now + 0.004);
        g1.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
        n1.connect(f1).connect(g1).connect(master);
        n1.start(now);
        n1.stop(now + 0.032);

        const n2 = ctx.createBufferSource();
        n2.buffer = buf;
        const f2 = ctx.createBiquadFilter();
        f2.type = 'bandpass';
        f2.frequency.setValueAtTime(920, now + 0.038);
        f2.Q.setValueAtTime(1.1, now + 0.038);
        const g2 = ctx.createGain();
        g2.gain.setValueAtTime(0.001, now + 0.038);
        g2.gain.linearRampToValueAtTime(0.45, now + 0.043);
        g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
        n2.connect(f2).connect(g2).connect(master);
        n2.start(now + 0.038);
        n2.stop(now + 0.1);

        const thud = ctx.createOscillator();
        thud.type = 'triangle';
        thud.frequency.setValueAtTime(175, now + 0.038);
        thud.frequency.exponentialRampToValueAtTime(68, now + 0.088);
        const tg = ctx.createGain();
        tg.gain.setValueAtTime(0.22, now + 0.038);
        tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
        thud.connect(tg).connect(master);
        thud.start(now + 0.038);
        thud.stop(now + 0.095);
      } else if (style === 'wood') {
        // Warm wooden metronome / woodblock knock
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(760, now);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.38, now + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
        osc.connect(g).connect(master);
        osc.start(now);
        osc.stop(now + 0.07);

        const bodyOsc = ctx.createOscillator();
        bodyOsc.type = 'triangle';
        bodyOsc.frequency.setValueAtTime(290, now);
        bodyOsc.frequency.exponentialRampToValueAtTime(180, now + 0.05);
        const bg = ctx.createGain();
        bg.gain.setValueAtTime(0.18, now);
        bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
        bodyOsc.connect(bg).connect(master);
        bodyOsc.start(now);
        bodyOsc.stop(now + 0.06);
      } else if (style === 'watch') {
        // Crisp Swiss mechanical watch tick
        const buf = getNoiseBuffer(ctx);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(3800, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.34, now + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);
        src.connect(hp).connect(g).connect(master);
        src.start(now);
        src.stop(now + 0.022);

        const ping = ctx.createOscillator();
        ping.type = 'sine';
        ping.frequency.setValueAtTime(4200, now);
        const pg = ctx.createGain();
        pg.gain.setValueAtTime(0.08, now);
        pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.015);
        ping.connect(pg).connect(master);
        ping.start(now);
        ping.stop(now + 0.018);
      } else if (style === 'keycap') {
        // Deep creamy mechanical keyboard "thock"
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(85, now + 0.055);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.42, now + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.062);
        osc.connect(g).connect(master);
        osc.start(now);
        osc.stop(now + 0.068);

        const buf = getNoiseBuffer(ctx);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1400, now);
        bp.Q.setValueAtTime(1.5, now);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.24, now);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);
        src.connect(bp).connect(ng).connect(master);
        src.start(now);
        src.stop(now + 0.026);
      } else if (style === 'drop') {
        // Gentle water droplet plop
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(1180, now + 0.075);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.24, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
        osc.connect(g).connect(master);
        osc.start(now);
        osc.stop(now + 0.1);
      } else if (style === 'paper') {
        // Crisp book / calendar page turn swish
        const buf = getNoiseBuffer(ctx);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1600, now);
        bp.frequency.exponentialRampToValueAtTime(3400, now + 0.09);
        bp.Q.setValueAtTime(0.9, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.32, now + 0.025);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
        src.connect(bp).connect(g).connect(master);
        src.start(now);
        src.stop(now + 0.115);
      } else if (style === 'typewriter') {
        // Vintage mechanical typewriter metallic strike
        const buf = getNoiseBuffer(ctx);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const hp = ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.setValueAtTime(3100, now);
        hp.Q.setValueAtTime(2.6, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.45, now + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
        src.connect(hp).connect(g).connect(master);
        src.start(now);
        src.stop(now + 0.036);

        const clack = ctx.createOscillator();
        clack.type = 'square';
        clack.frequency.setValueAtTime(880, now);
        clack.frequency.exponentialRampToValueAtTime(220, now + 0.024);
        const cg = ctx.createGain();
        cg.gain.setValueAtTime(0.14, now);
        cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);
        clack.connect(cg).connect(master);
        clack.start(now);
        clack.stop(now + 0.03);
      } else if (style === 'bamboo') {
        // Hollow zen bamboo clack (shishi-odoshi)
        const osc1 = ctx.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(620, now);
        osc1.frequency.exponentialRampToValueAtTime(540, now + 0.085);
        const g1 = ctx.createGain();
        g1.gain.setValueAtTime(0.001, now);
        g1.gain.linearRampToValueAtTime(0.36, now + 0.004);
        g1.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
        osc1.connect(g1).connect(master);
        osc1.start(now);
        osc1.stop(now + 0.115);

        const osc2 = ctx.createOscillator();
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(1240, now);
        osc2.frequency.exponentialRampToValueAtTime(1060, now + 0.04);
        const g2 = ctx.createGain();
        g2.gain.setValueAtTime(0.12, now);
        g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
        osc2.connect(g2).connect(master);
        osc2.start(now);
        osc2.stop(now + 0.05);
      } else {
        // 'soft' — ultra-subtle low-pass tap
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(120, now + 0.032);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.18, now + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
        osc.connect(g).connect(master);
        osc.start(now);
        osc.stop(now + 0.045);
      }
    } catch {
      // Ignore WebAudio restriction errors
    }
  }

  function playChime(kind = 'complete', styleOverride = null) {
    try {
      const ctx = getAudioCtx();
      if (!ctx) return;

      const style = styleOverride || settings?.chimeStyle || 'warm';
      const now = ctx.currentTime;

      let notes = [];
      let wave = 'sine';

      if (style === 'zen') {
        // Resonant bronze singing bowl harmonic
        const base = kind === 'break' ? 432 : 528;
        notes = [
          { freq: base, offset: 0, dur: 1.5, gain: 0.14 },
          { freq: base * 2.0, offset: 0, dur: 1.1, gain: 0.05 },
          { freq: base * 2.98, offset: 0.01, dur: 0.75, gain: 0.025 },
        ];
      } else if (style === 'piano') {
        wave = 'triangle';
        notes = kind === 'break'
          ? [
              { freq: 783.99, offset: 0, dur: 0.5, gain: 0.12 },
              { freq: 659.25, offset: 0.13, dur: 0.55, gain: 0.11 },
              { freq: 523.25, offset: 0.26, dur: 0.75, gain: 0.13 },
            ]
          : [
              { freq: 523.25, offset: 0, dur: 0.45, gain: 0.11 },
              { freq: 659.25, offset: 0.12, dur: 0.5, gain: 0.12 },
              { freq: 783.99, offset: 0.24, dur: 0.75, gain: 0.14 },
            ];
      } else if (style === 'digital') {
        wave = 'square';
        const f = kind === 'break' ? 880 : 1046.5;
        notes = [
          { freq: f, offset: 0, dur: 0.09, gain: 0.055 },
          { freq: f, offset: 0.13, dur: 0.09, gain: 0.055 },
          { freq: f * 1.25, offset: 0.28, dur: 0.16, gain: 0.06 },
        ];
      } else {
        // 'warm' default
        notes = kind === 'break'
          ? [
              { freq: 783.99, offset: 0, dur: 0.45, gain: 0.12 },
              { freq: 587.33, offset: 0.18, dur: 0.65, gain: 0.11 },
            ]
          : [
              { freq: 659.25, offset: 0, dur: 0.42, gain: 0.11 },
              { freq: 880.0, offset: 0.16, dur: 0.7, gain: 0.13 },
            ];
      }

      for (const note of notes) {
        const osc = ctx.createOscillator();
        const gainNode = ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(note.freq, now + note.offset);

        gainNode.gain.setValueAtTime(0.0001, now + note.offset);
        gainNode.gain.exponentialRampToValueAtTime(note.gain, now + note.offset + 0.015);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, now + note.offset + note.dur);

        osc.connect(gainNode);
        gainNode.connect(ctx.destination);

        osc.start(now + note.offset);
        osc.stop(now + note.offset + note.dur + 0.03);
      }
    } catch {
      // Ignore WebAudio restriction errors
    }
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
      if (str === this.value) return false;

      const prev = this.value;
      this.value = str;

      const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (!animate || reducedMotion) {
        clearTimeout(this.animTimer);
        this.el.classList.remove('flipping');
        this.topStatic.textContent = str;
        this.bottomStatic.textContent = str;
        this.topFlap.textContent = str;
        this.bottomFlap.textContent = str;
        return true;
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
      return true;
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
    tone: 'classic', // 'classic' | 'white' | 'amber' | 'sepia'
    soundAlert: true,
    chimeStyle: 'warm', // 'warm' | 'zen' | 'piano' | 'digital'
    flipSoundFreq: 'minute', // 'off' | 'minute' | 'second'
    flipSoundType: 'flip', // 'flip' | 'wood' | 'watch' | 'keycap' | 'drop' | 'soft'
    flipSoundVolume: 55,
    notifyAlert: true,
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
    showTrayTimer: true,
    hideDockIcon: false,
    closeToTray: true,
    globalShortcutEnabled: true,
    launchAtLogin: false,
    isPackaged: false,
    panelOpen: false,
    lastTraySignature: '',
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

  const chkSoundAlert = document.getElementById('chkSoundAlert');
  const btnTestSound = document.getElementById('btnTestSound');
  const chimeStyleSegmented = document.getElementById('chimeStyleSegmented');
  const sectionFlipSound = document.getElementById('sectionFlipSound');
  const flipFreqSegmented = document.getElementById('flipFreqSegmented');
  const flipSoundGrid = document.getElementById('flipSoundGrid');
  const rangeFlipVolume = document.getElementById('rangeFlipVolume');
  const flipVolVal = document.getElementById('flipVolVal');
  const btnTestFlipSound = document.getElementById('btnTestFlipSound');
  const chkNotifyAlert = document.getElementById('chkNotifyAlert');
  const chkAlwaysOnTop = document.getElementById('chkAlwaysOnTop');
  const chkAutoHide = document.getElementById('chkAutoHide');
  const rangeOpacity = document.getElementById('rangeOpacity');
  const opacityVal = document.getElementById('opacityVal');

  const chkShowTrayTimer = document.getElementById('chkShowTrayTimer');
  const chkHideDockIcon = document.getElementById('chkHideDockIcon');
  const chkCloseToTray = document.getElementById('chkCloseToTray');
  const chkGlobalShortcut = document.getElementById('chkGlobalShortcut');
  const chkLaunchAtLogin = document.getElementById('chkLaunchAtLogin');

  const btnResetDaily = document.getElementById('btnResetDaily');
  const btnSnapTopRight = document.getElementById('btnSnapTopRight');
  const btnQuitApp = document.getElementById('btnQuitApp');

  // ---------- Helpers ----------
  function isActivelyStudying() {
    if (!state.running) return false;
    if (settings.mode === 'countdown' || settings.mode === 'stopwatch') return true;
    if (settings.mode === 'pomodoro' && state.pomoPhase === 'focus') return true;
    return false;
  }

  function triggerCompletionAlert(title, message, chimeKind = 'complete') {
    if (settings.soundAlert) {
      playChime(chimeKind);
    }
    if (settings.notifyAlert) {
      window.widgetAPI?.notify(title, message);
    }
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

  function applyHostState(winState) {
    if (!winState || typeof winState !== 'object') return;
    if (typeof winState.alwaysOnTop === 'boolean') state.alwaysOnTop = winState.alwaysOnTop;
    if (typeof winState.opacity === 'number') state.opacity = winState.opacity;
    if (typeof winState.showTrayTimer === 'boolean') state.showTrayTimer = winState.showTrayTimer;
    if (typeof winState.hideDockIcon === 'boolean') state.hideDockIcon = winState.hideDockIcon;
    if (typeof winState.closeToTray === 'boolean') state.closeToTray = winState.closeToTray;
    if (typeof winState.globalShortcutEnabled === 'boolean') state.globalShortcutEnabled = winState.globalShortcutEnabled;
    if (typeof winState.launchAtLogin === 'boolean') state.launchAtLogin = winState.launchAtLogin;
    if (typeof winState.isPackaged === 'boolean') state.isPackaged = winState.isPackaged;
  }

  function applyThemeAndAppearance() {
    const isLight = settings.mode === 'pomodoro' && state.pomoPhase === 'break';
    body.classList.toggle('theme-light', isLight);
    body.classList.toggle('theme-dark', !isLight);

    body.classList.remove('tone-classic', 'tone-white', 'tone-amber', 'tone-sepia');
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

    topModeTabs.querySelectorAll('.mode-tab').forEach((tab) => {
      const m = tab.dataset.mode;
      tab.classList.toggle('active', m === settings.mode);
      tab.classList.toggle('running-tab', state.running && m === settings.mode && m !== 'clock');
    });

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
    flipFreqSegmented.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.flipFreq === settings.flipSoundFreq);
    });
    flipSoundGrid.querySelectorAll('.chip-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.flipSound === settings.flipSoundType);
    });
    chimeStyleSegmented.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.chimeStyle === settings.chimeStyle);
    });

    sectionFlipSound.classList.toggle('sound-off', settings.flipSoundFreq === 'off');
    rangeFlipVolume.value = String(settings.flipSoundVolume);
    flipVolVal.textContent = `${settings.flipSoundVolume}%`;

    chkSoundAlert.checked = Boolean(settings.soundAlert);
    chkNotifyAlert.checked = Boolean(settings.notifyAlert);
    chkAutoHide.checked = Boolean(settings.autoHide);
    chkPomoAuto.checked = Boolean(settings.pomoAutoNext);
    chkAlwaysOnTop.checked = Boolean(state.alwaysOnTop);
    btnPin.classList.toggle('active', state.alwaysOnTop);

    if (chkShowTrayTimer) chkShowTrayTimer.checked = Boolean(state.showTrayTimer);
    if (chkHideDockIcon) chkHideDockIcon.checked = Boolean(state.hideDockIcon);
    if (chkCloseToTray) chkCloseToTray.checked = Boolean(state.closeToTray);
    if (chkGlobalShortcut) chkGlobalShortcut.checked = Boolean(state.globalShortcutEnabled);
    if (chkLaunchAtLogin) {
      chkLaunchAtLogin.checked = Boolean(state.launchAtLogin);
      chkLaunchAtLogin.disabled = !state.isPackaged;
      chkLaunchAtLogin.title = state.isPackaged ? '' : 'Chỉ khả dụng khi chạy bản .app đã cài đặt';
    }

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

  function pushTrayStatus(hNum, mStr, sStr) {
    if (!window.widgetAPI?.updateTrayStatus) return;

    let titleText = '';
    if (settings.mode !== 'clock') {
      const core = hNum > 0 ? `${pad2(hNum)}:${mStr}:${sStr}` : `${mStr}:${sStr}`;
      if (settings.mode === 'pomodoro') {
        const tag = state.pomoPhase === 'break' ? 'Nghỉ' : 'Focus';
        titleText = `${tag} ${core}`;
      } else {
        titleText = core;
      }
    }

    const sig = `${settings.mode}|${state.running ? 1 : 0}|${titleText}`;
    if (sig === state.lastTraySignature) return;
    state.lastTraySignature = sig;

    window.widgetAPI.updateTrayStatus({
      mode: settings.mode,
      running: state.running,
      titleText,
    });
  }

  function setCardsFinished(flag) {
    state.finished = flag;
    cardHours.setFinished(flag);
    cardMinutes.setFinished(flag);
    cardSeconds.setFinished(flag);
  }

  function renderDisplay(animate = true) {
    let hNum = 0;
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
        hNum = h;
        hStr = String(h);
      } else {
        hNum = h;
        hStr = pad2(h);
      }
      mStr = pad2(m);
      sStr = pad2(s);
    } else if (settings.mode === 'countdown') {
      const sec = Math.ceil(Math.max(0, state.countdownRemainingMs) / 1000);
      hNum = Math.floor(sec / 3600);
      hStr = pad2(hNum);
      mStr = pad2(Math.floor((sec % 3600) / 60));
      sStr = pad2(sec % 60);
    } else if (settings.mode === 'stopwatch') {
      const sec = Math.floor(Math.max(0, state.stopwatchElapsedMs) / 1000);
      hNum = Math.floor(sec / 3600);
      hStr = pad2(hNum);
      mStr = pad2(Math.floor((sec % 3600) / 60));
      sStr = pad2(sec % 60);
    } else if (settings.mode === 'pomodoro') {
      const sec = Math.ceil(Math.max(0, state.pomoRemainingMs) / 1000);
      hNum = Math.floor(sec / 3600);
      hStr = pad2(hNum);
      mStr = pad2(Math.floor((sec % 3600) / 60));
      sStr = pad2(sec % 60);
    }

    ampmBadge.textContent = ampm;
    ampmBadge.classList.toggle('hidden', !ampm);

    const hChanged = cardHours.setValue(hStr, animate);
    const mChanged = cardMinutes.setValue(mStr, animate);
    const sChanged = cardSeconds.setValue(sStr, animate);
    cornerSeconds.textContent = sStr;

    // Trigger mechanical flip sound on live ticks
    if (animate && settings.flipSoundFreq !== 'off' && (state.running || settings.mode === 'clock')) {
      const shouldPlay = settings.flipSoundFreq === 'second'
        ? (sChanged || mChanged || hChanged)
        : (mChanged || hChanged);
      if (shouldPlay) {
        playFlipSound(settings.flipSoundType, settings.flipSoundVolume);
      }
    }

    pushTrayStatus(hNum, mStr, sStr);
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

  function switchPomodoroPhase(autoStart, fromNaturalEnd = false) {
    const now = Date.now();
    if (state.pomoPhase === 'focus') {
      state.pomoPhase = 'break';
      state.pomoRemainingMs = settings.pomoBreakMin * 60 * 1000;
      if (fromNaturalEnd) {
        triggerCompletionAlert(
          'Hoàn thành phiên Focus',
          `Nghỉ giải lao ${settings.pomoBreakMin} phút.`,
          'break'
        );
      }
    } else {
      state.pomoPhase = 'focus';
      state.pomoCycle += 1;
      state.pomoRemainingMs = settings.pomoFocusMin * 60 * 1000;
      if (fromNaturalEnd) {
        triggerCompletionAlert(
          `Bắt đầu vòng Focus #${state.pomoCycle}`,
          `Tập trung ${settings.pomoFocusMin} phút.`,
          'complete'
        );
      }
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
    if (!['pomodoro', 'clock', 'countdown', 'stopwatch'].includes(newMode)) return;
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
        triggerCompletionAlert('Hết giờ đếm ngược', 'Phiên học của bạn đã hoàn thành.', 'complete');
      }
      renderDisplay(true);
    } else if (settings.mode === 'stopwatch') {
      state.stopwatchElapsedMs = Math.max(0, now - state.stopwatchStartAt);
      renderDisplay(true);
    } else if (settings.mode === 'pomodoro') {
      state.pomoRemainingMs = Math.max(0, state.pomoEndAt - now);
      if (state.pomoRemainingMs <= 0) {
        saveDaily();
        switchPomodoroPhase(settings.pomoAutoNext, true);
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
    if (window.widgetAPI?.setPanelOpen) {
      await window.widgetAPI.setPanelOpen(open, 392, 470);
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

  btnQuitApp.addEventListener('click', () => {
    saveDaily();
    window.widgetAPI?.quitApp();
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
      switchPomodoroPhase(state.running, false);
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

  flipFreqSegmented.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    settings.flipSoundFreq = btn.dataset.flipFreq;
    saveSettings();
    syncControlsUI();
    if (settings.flipSoundFreq !== 'off') {
      playFlipSound(settings.flipSoundType, settings.flipSoundVolume);
    }
  });

  flipSoundGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('.chip-btn');
    if (!btn) return;
    settings.flipSoundType = btn.dataset.flipSound;
    if (settings.flipSoundFreq === 'off') {
      settings.flipSoundFreq = 'minute';
    }
    saveSettings();
    syncControlsUI();
    playFlipSound(settings.flipSoundType, settings.flipSoundVolume);
  });

  rangeFlipVolume.addEventListener('input', () => {
    settings.flipSoundVolume = Number(rangeFlipVolume.value);
    flipVolVal.textContent = `${settings.flipSoundVolume}%`;
    saveSettings();
  });

  rangeFlipVolume.addEventListener('change', () => {
    if (settings.flipSoundVolume > 0) {
      playFlipSound(settings.flipSoundType, settings.flipSoundVolume);
    }
  });

  btnTestFlipSound.addEventListener('click', () => {
    playFlipSound(settings.flipSoundType, settings.flipSoundVolume || 55);
  });

  chimeStyleSegmented.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    settings.chimeStyle = btn.dataset.chimeStyle;
    saveSettings();
    syncControlsUI();
    playChime('complete', settings.chimeStyle);
  });

  chkSoundAlert.addEventListener('change', () => {
    settings.soundAlert = chkSoundAlert.checked;
    saveSettings();
    if (settings.soundAlert) playChime('complete');
  });

  btnTestSound.addEventListener('click', () => {
    playChime('complete');
  });

  chkNotifyAlert.addEventListener('change', () => {
    settings.notifyAlert = chkNotifyAlert.checked;
    saveSettings();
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

  async function bindMacToggle(el, prefKey) {
    if (!el) return;
    el.addEventListener('change', async () => {
      if (!window.widgetAPI?.setMacPref) return;
      const nextState = await window.widgetAPI.setMacPref(prefKey, el.checked);
      applyHostState(nextState);
      syncControlsUI();
    });
  }

  bindMacToggle(chkShowTrayTimer, 'showTrayTimer');
  bindMacToggle(chkHideDockIcon, 'hideDockIcon');
  bindMacToggle(chkCloseToTray, 'closeToTray');
  bindMacToggle(chkGlobalShortcut, 'globalShortcutEnabled');
  bindMacToggle(chkLaunchAtLogin, 'launchAtLogin');

  btnResetDaily.addEventListener('click', () => {
    daily = { date: getLocalDateKey(), totalMs: 0 };
    saveDaily();
    formatDailyLabels();
  });

  btnSnapTopRight.addEventListener('click', () => {
    window.widgetAPI?.snapTopRight();
  });

  // Keyboard shortcuts (including macOS Cmd+, and Cmd+Q)
  window.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === ',') {
      e.preventDefault();
      setSettingsOpen(!state.panelOpen);
      return;
    }

    if (e.target.tagName === 'INPUT') {
      if (e.key === 'Escape') setSettingsOpen(false);
      return;
    }

    if (e.metaKey || e.ctrlKey || e.altKey) return;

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

  // ---------- Host Commands (from macOS Menu Bar Tray & App Menu) ----------
  window.widgetAPI?.onHostCommand?.((payload) => {
    if (!payload || typeof payload !== 'object') return;
    if (payload.type === 'toggle-start') {
      toggleStartPause();
    } else if (payload.type === 'reset') {
      resetTimer();
    } else if (payload.type === 'set-mode' && payload.mode) {
      setMode(payload.mode);
    } else if (payload.type === 'open-settings') {
      setSettingsOpen(true);
    } else if (payload.type === 'close-settings') {
      setSettingsOpen(false);
    }
  });

  window.widgetAPI?.onStateSync?.((hostState) => {
    applyHostState(hostState);
    widgetEl.style.opacity = String(state.opacity);
    syncControlsUI();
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
      const plat = window.widgetAPI.platform;
      body.classList.add(`platform-${plat === 'darwin' ? 'mac' : plat === 'win32' ? 'win' : 'linux'}`);
    }
    if (window.widgetAPI?.getWindowState) {
      const winState = await window.widgetAPI.getWindowState();
      applyHostState(winState);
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
