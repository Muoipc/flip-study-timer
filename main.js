const {
  app,
  BrowserWindow,
  ipcMain,
  screen,
  powerSaveBlocker,
  Tray,
  Menu,
  nativeImage,
  Notification,
  globalShortcut,
} = require('electron');
const path = require('path');
const fs = require('fs');

const IS_MAC = process.platform === 'darwin';
const STATE_FILE = path.join(app.getPath('userData'), 'window-state.json');
const DEFAULT_WIDTH = 400;
const DEFAULT_HEIGHT = 178;
const MIN_WIDTH = 220;
const MIN_HEIGHT = 110;
const MARGIN = 20;
const GLOBAL_TOGGLE_ACCEL = 'CommandOrControl+Shift+F';

let mainWindow = null;
let tray = null;
let powerBlockerId = null;
let isQuitting = false;

let savedState = {
  alwaysOnTop: true,
  opacity: 1.0,
  showTrayTimer: true,
  hideDockIcon: false,
  closeToTray: true,
  globalShortcutEnabled: true,
  bounds: null,
};

let trayStatus = {
  mode: 'countdown',
  running: false,
  titleText: '',
};

let prePanelBounds = null;
let isPanelExpanded = false;

// Drag & Resize state (screen DIP coordinates — zero DPI drift)
let dragSession = null;
let resizeSession = null;

function loadState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      savedState = { ...savedState, ...parsed };
    }
  } catch {
    // Ignore corrupt state file
  }
}

function saveState() {
  try {
    if (mainWindow && !mainWindow.isDestroyed() && !isPanelExpanded) {
      savedState.bounds = mainWindow.getBounds();
    }
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify(savedState, null, 2), 'utf8');
  } catch {
    // Ignore write errors
  }
}

function getLoginItemEnabled() {
  if (!IS_MAC || !app.isPackaged) return false;
  try {
    return Boolean(app.getLoginItemSettings().openAtLogin);
  } catch {
    return false;
  }
}

function setLoginItemEnabled(enabled) {
  if (!IS_MAC || !app.isPackaged) return false;
  try {
    app.setLoginItemSettings({ openAtLogin: Boolean(enabled) });
    return getLoginItemEnabled();
  } catch {
    return false;
  }
}

function getPublicState() {
  return {
    alwaysOnTop: Boolean(savedState.alwaysOnTop),
    opacity: Math.min(1, Math.max(0.35, Number(savedState.opacity) || 1)),
    showTrayTimer: Boolean(savedState.showTrayTimer),
    hideDockIcon: Boolean(savedState.hideDockIcon),
    closeToTray: Boolean(savedState.closeToTray),
    globalShortcutEnabled: Boolean(savedState.globalShortcutEnabled),
    launchAtLogin: getLoginItemEnabled(),
    isPackaged: app.isPackaged,
  };
}

function broadcastStateSync() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('host:state-sync', getPublicState());
  }
}

function sendHostCommand(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('host:command', payload);
  }
}

function getTopRightBounds(width = DEFAULT_WIDTH, height = DEFAULT_HEIGHT) {
  const { workArea } = screen.getPrimaryDisplay();
  return {
    x: Math.round(workArea.x + workArea.width - width - MARGIN),
    y: Math.round(workArea.y + MARGIN),
    width: Math.round(width),
    height: Math.round(height),
  };
}

function isBoundsVisible(bounds) {
  if (!bounds || typeof bounds.x !== 'number' || typeof bounds.y !== 'number') return false;
  return screen.getAllDisplays().some(({ workArea }) => {
    const overlapX = bounds.x + bounds.width > workArea.x + 40 && bounds.x < workArea.x + workArea.width - 40;
    const overlapY = bounds.y + bounds.height > workArea.y + 40 && bounds.y < workArea.y + workArea.height - 40;
    return overlapX && overlapY;
  });
}

function applyWindowLevelAndWorkspaces() {
  if (!mainWindow || mainWindow.isDestroyed()) return;

  if (IS_MAC) {
    mainWindow.setHasShadow(false);
    mainWindow.setVisibleOnAllWorkspaces(true, {
      visibleOnFullScreen: true,
      skipTransformProcessType: true,
    });
    if (savedState.alwaysOnTop) {
      mainWindow.setAlwaysOnTop(true, 'screen-saver', 1);
    } else {
      mainWindow.setAlwaysOnTop(false, 'normal');
    }
  } else {
    mainWindow.setAlwaysOnTop(
      Boolean(savedState.alwaysOnTop),
      savedState.alwaysOnTop ? 'floating' : 'normal'
    );
  }
}

function applyDockVisibility() {
  if (!IS_MAC || !app.dock) return;
  try {
    if (savedState.hideDockIcon) {
      app.dock.hide();
      setTimeout(applyWindowLevelAndWorkspaces, 60);
    } else {
      Promise.resolve(app.dock.show()).then(() => {
        try {
          app.dock.setIcon(path.join(__dirname, 'assets', 'icon.png'));
        } catch {
          // Ignore icon error
        }
        setTimeout(applyWindowLevelAndWorkspaces, 60);
      });
    }
  } catch {
    // Ignore Dock transition errors
  }
}

function syncGlobalShortcuts() {
  try {
    globalShortcut.unregister(GLOBAL_TOGGLE_ACCEL);
    if (savedState.globalShortcutEnabled) {
      globalShortcut.register(GLOBAL_TOGGLE_ACCEL, () => {
        toggleWidgetVisibility();
      });
    }
  } catch {
    // Ignore shortcut registration conflicts
  }
}

function showWidgetWindow(focus = false) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  if (!mainWindow.isVisible()) {
    if (IS_MAC && !focus) {
      mainWindow.showInactive();
    } else {
      mainWindow.show();
    }
  }
  if (focus) {
    mainWindow.focus();
  }
  applyWindowLevelAndWorkspaces();
  rebuildTrayMenu();
}

function hideWidgetWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (isPanelExpanded) {
    sendHostCommand({ type: 'close-settings' });
  }
  saveState();
  mainWindow.hide();
  rebuildTrayMenu();
}

function toggleWidgetVisibility() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }
  if (mainWindow.isVisible() && !mainWindow.isMinimized()) {
    hideWidgetWindow();
  } else {
    showWidgetWindow(true);
  }
}

function snapWindowTopRight() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const current = mainWindow.getBounds();
  const target = getTopRightBounds(current.width, current.height);
  mainWindow.setBounds(target);
  if (isPanelExpanded && prePanelBounds) {
    prePanelBounds = getTopRightBounds(prePanelBounds.width, prePanelBounds.height);
  }
  saveState();
}

function updateTrayTitle() {
  if (!IS_MAC || !tray) return;
  const shouldShow =
    savedState.showTrayTimer &&
    trayStatus.mode !== 'clock' &&
    Boolean(trayStatus.titleText);

  const nextTitle = shouldShow ? ` ${trayStatus.titleText}` : '';
  tray.setTitle(nextTitle, { fontType: 'monospacedDigit' });
}

function rebuildTrayMenu() {
  if (!tray) return;

  const isVisible = Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && !mainWindow.isMinimized());
  const isClock = trayStatus.mode === 'clock';

  const contextMenu = Menu.buildFromTemplate([
    {
      label: isVisible ? 'Ẩn đồng hồ nổi' : 'Hiện đồng hồ nổi',
      accelerator: savedState.globalShortcutEnabled ? 'CmdOrCtrl+Shift+F' : undefined,
      click: () => toggleWidgetVisibility(),
    },
    { type: 'separator' },
    {
      label: trayStatus.running ? 'Tạm dừng (Pause)' : 'Bắt đầu (Start)',
      enabled: !isClock,
      click: () => sendHostCommand({ type: 'toggle-start' }),
    },
    {
      label: 'Đặt lại (Reset)',
      enabled: !isClock,
      click: () => sendHostCommand({ type: 'reset' }),
    },
    { type: 'separator' },
    {
      label: 'Chế độ',
      submenu: [
        {
          label: 'Pomodoro',
          type: 'radio',
          checked: trayStatus.mode === 'pomodoro',
          click: () => sendHostCommand({ type: 'set-mode', mode: 'pomodoro' }),
        },
        {
          label: 'Clock (Giờ thực)',
          type: 'radio',
          checked: trayStatus.mode === 'clock',
          click: () => sendHostCommand({ type: 'set-mode', mode: 'clock' }),
        },
        {
          label: 'Timer (Đếm ngược)',
          type: 'radio',
          checked: trayStatus.mode === 'countdown',
          click: () => sendHostCommand({ type: 'set-mode', mode: 'countdown' }),
        },
        {
          label: 'Stopwatch (Bấm giờ)',
          type: 'radio',
          checked: trayStatus.mode === 'stopwatch',
          click: () => sendHostCommand({ type: 'set-mode', mode: 'stopwatch' }),
        },
      ],
    },
    {
      label: 'Đưa về góc trên phải',
      click: () => {
        showWidgetWindow(false);
        snapWindowTopRight();
      },
    },
    {
      label: 'Luôn nổi trên cùng',
      type: 'checkbox',
      checked: Boolean(savedState.alwaysOnTop),
      click: (item) => {
        savedState.alwaysOnTop = item.checked;
        applyWindowLevelAndWorkspaces();
        saveState();
        broadcastStateSync();
      },
    },
    ...(IS_MAC
      ? [
          { type: 'separator' },
          {
            label: 'Hiện giờ đếm trên Menu Bar',
            type: 'checkbox',
            checked: Boolean(savedState.showTrayTimer),
            click: (item) => {
              savedState.showTrayTimer = item.checked;
              updateTrayTitle();
              saveState();
              broadcastStateSync();
            },
          },
          {
            label: 'Ẩn icon dưới thanh Dock',
            type: 'checkbox',
            checked: Boolean(savedState.hideDockIcon),
            click: (item) => {
              savedState.hideDockIcon = item.checked;
              applyDockVisibility();
              saveState();
              broadcastStateSync();
            },
          },
          {
            label: 'Khởi động cùng macOS',
            type: 'checkbox',
            enabled: app.isPackaged,
            checked: getLoginItemEnabled(),
            click: (item) => {
              setLoginItemEnabled(item.checked);
              broadcastStateSync();
              rebuildTrayMenu();
            },
          },
        ]
      : []),
    { type: 'separator' },
    {
      label: 'Cài đặt...',
      accelerator: 'CmdOrCtrl+,',
      click: () => {
        showWidgetWindow(true);
        sendHostCommand({ type: 'open-settings' });
      },
    },
    { type: 'separator' },
    {
      label: 'Thoát Flip Study Timer',
      accelerator: 'CmdOrCtrl+Q',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
}

function setupTray() {
  if (tray) return;
  try {
    const iconPath = IS_MAC
      ? path.join(__dirname, 'assets', 'trayTemplate.png')
      : path.join(__dirname, 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png');

    const img = nativeImage.createFromPath(iconPath);
    if (IS_MAC) {
      img.setTemplateImage(true);
    }

    tray = new Tray(img);
    tray.setToolTip('Flip Study Timer (Option+Click để ẩn/hiện nhanh)');

    tray.on('click', (event) => {
      if (IS_MAC && event.altKey) {
        toggleWidgetVisibility();
      }
    });

    updateTrayTitle();
    rebuildTrayMenu();
  } catch {
    // Ignore tray setup failure on headless environments
  }
}

function setupMacAppMenu() {
  if (!IS_MAC) return;

  const template = [
    {
      label: app.name,
      submenu: [
        { role: 'about', label: 'Giới thiệu Flip Study Timer' },
        { type: 'separator' },
        {
          label: 'Cài đặt...',
          accelerator: 'CmdOrCtrl+,',
          click: () => {
            showWidgetWindow(true);
            sendHostCommand({ type: 'open-settings' });
          },
        },
        { type: 'separator' },
        { role: 'hide', label: 'Ẩn Flip Study Timer' },
        { role: 'hideOthers', label: 'Ẩn cửa sổ khác' },
        { role: 'unhide', label: 'Hiện tất cả' },
        { type: 'separator' },
        {
          label: 'Thoát Flip Study Timer',
          accelerator: 'CmdOrCtrl+Q',
          click: () => {
            isQuitting = true;
            app.quit();
          },
        },
      ],
    },
    {
      label: 'Chỉnh sửa',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'Cửa sổ',
      submenu: [
        {
          label: 'Ẩn / Hiện đồng hồ nổi',
          accelerator: 'CmdOrCtrl+Shift+F',
          click: () => toggleWidgetVisibility(),
        },
        {
          label: 'Đưa về góc trên phải',
          accelerator: 'CmdOrCtrl+Shift+R',
          click: () => {
            showWidgetWindow(false);
            snapWindowTopRight();
          },
        },
        { type: 'separator' },
        { role: 'minimize', label: 'Thu nhỏ' },
        {
          label: 'Đóng cửa sổ',
          accelerator: 'CmdOrCtrl+W',
          click: () => {
            if (savedState.closeToTray) hideWidgetWindow();
            else if (mainWindow && !mainWindow.isDestroyed()) mainWindow.close();
          },
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  loadState();

  const initialBounds = isBoundsVisible(savedState.bounds)
    ? savedState.bounds
    : getTopRightBounds(DEFAULT_WIDTH, DEFAULT_HEIGHT);

  mainWindow = new BrowserWindow({
    x: initialBounds.x,
    y: initialBounds.y,
    width: initialBounds.width,
    height: initialBounds.height,
    minWidth: MIN_WIDTH,
    minHeight: MIN_HEIGHT,
    icon: path.join(__dirname, 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    thickFrame: false,
    hasShadow: false,
    resizable: false,
    fullscreenable: false,
    maximizable: false,
    alwaysOnTop: Boolean(savedState.alwaysOnTop),
    show: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Apply workspace & screen-saver level in exact macOS order
  applyWindowLevelAndWorkspaces();

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.on('show', () => rebuildTrayMenu());
  mainWindow.on('hide', () => rebuildTrayMenu());
  mainWindow.on('minimize', () => rebuildTrayMenu());
  mainWindow.on('restore', () => {
    applyWindowLevelAndWorkspaces();
    rebuildTrayMenu();
  });

  mainWindow.on('close', (event) => {
    if (IS_MAC && !isQuitting && savedState.closeToTray) {
      event.preventDefault();
      hideWidgetWindow();
      return;
    }

    if (isPanelExpanded && prePanelBounds) {
      savedState.bounds = prePanelBounds;
      isPanelExpanded = false;
    }
    saveState();
  });
}

// ---------- Smooth Custom Drag (no -webkit-app-region: drag hover bugs) ----------
ipcMain.on('window:drag-start', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  dragSession = {
    cursor: screen.getCursorScreenPoint(),
    bounds: mainWindow.getBounds(),
  };
});

ipcMain.on('window:drag-move', () => {
  if (!dragSession || !mainWindow || mainWindow.isDestroyed()) return;
  const cur = screen.getCursorScreenPoint();
  const dx = cur.x - dragSession.cursor.x;
  const dy = cur.y - dragSession.cursor.y;
  mainWindow.setBounds({
    x: Math.round(dragSession.bounds.x + dx),
    y: Math.round(dragSession.bounds.y + dy),
    width: dragSession.bounds.width,
    height: dragSession.bounds.height,
  });
});

ipcMain.on('window:drag-end', () => {
  if (!dragSession) return;
  dragSession = null;
  saveState();
});

// ---------- Smooth Custom 8-Direction Resize ----------
ipcMain.on('window:resize-start', (_event, dir) => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  resizeSession = {
    dir: String(dir || ''),
    cursor: screen.getCursorScreenPoint(),
    bounds: mainWindow.getBounds(),
  };
});

ipcMain.on('window:resize-move', () => {
  if (!resizeSession || !mainWindow || mainWindow.isDestroyed()) return;
  const cur = screen.getCursorScreenPoint();
  const dx = cur.x - resizeSession.cursor.x;
  const dy = cur.y - resizeSession.cursor.y;
  const { dir, bounds } = resizeSession;

  let { x, y, width, height } = bounds;

  if (dir.includes('e')) {
    width = Math.max(MIN_WIDTH, bounds.width + dx);
  }
  if (dir.includes('s')) {
    height = Math.max(MIN_HEIGHT, bounds.height + dy);
  }
  if (dir.includes('w')) {
    const nextW = Math.max(MIN_WIDTH, bounds.width - dx);
    x = bounds.x + (bounds.width - nextW);
    width = nextW;
  }
  if (dir.includes('n')) {
    const nextH = Math.max(MIN_HEIGHT, bounds.height - dy);
    y = bounds.y + (bounds.height - nextH);
    height = nextH;
  }

  mainWindow.setBounds({
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
  });
});

ipcMain.on('window:resize-end', () => {
  if (!resizeSession) return;
  resizeSession = null;
  saveState();
});

// ---------- Tray Status Updates from Renderer ----------
ipcMain.on('tray:update-status', (_event, next) => {
  if (!next || typeof next !== 'object') return;
  const prevRunning = trayStatus.running;
  const prevMode = trayStatus.mode;
  const prevText = trayStatus.titleText;

  trayStatus = {
    mode: String(next.mode || trayStatus.mode),
    running: Boolean(next.running),
    titleText: typeof next.titleText === 'string' ? next.titleText : '',
  };

  if (prevText !== trayStatus.titleText || prevMode !== trayStatus.mode) {
    updateTrayTitle();
  }
  if (prevRunning !== trayStatus.running || prevMode !== trayStatus.mode) {
    rebuildTrayMenu();
  }
});

// ---------- Standard & macOS Window IPC Handlers ----------
ipcMain.handle('window:get-state', () => getPublicState());

ipcMain.handle('window:set-always-on-top', (_event, enabled) => {
  savedState.alwaysOnTop = Boolean(enabled);
  applyWindowLevelAndWorkspaces();
  saveState();
  rebuildTrayMenu();
  return savedState.alwaysOnTop;
});

ipcMain.handle('mac:set-pref', (_event, key, value) => {
  const boolVal = Boolean(value);
  if (key === 'showTrayTimer') {
    savedState.showTrayTimer = boolVal;
    updateTrayTitle();
  } else if (key === 'hideDockIcon') {
    savedState.hideDockIcon = boolVal;
    applyDockVisibility();
  } else if (key === 'closeToTray') {
    savedState.closeToTray = boolVal;
  } else if (key === 'globalShortcutEnabled') {
    savedState.globalShortcutEnabled = boolVal;
    syncGlobalShortcuts();
  } else if (key === 'launchAtLogin') {
    setLoginItemEnabled(boolVal);
  }
  saveState();
  rebuildTrayMenu();
  return getPublicState();
});

ipcMain.handle('notify:send', (_event, payload) => {
  try {
    if (Notification.isSupported() && payload) {
      const n = new Notification({
        title: String(payload.title || 'Flip Study Timer'),
        body: String(payload.body || ''),
        silent: true,
      });
      n.on('click', () => showWidgetWindow(true));
      n.show();
    }
  } catch {
    // Ignore notification errors
  }
});

ipcMain.handle('window:set-opacity', (_event, opacity) => {
  const val = Math.min(1, Math.max(0.35, Number(opacity) || 1));
  savedState.opacity = val;
  saveState();
  return val;
});

ipcMain.handle('window:snap-top-right', () => {
  snapWindowTopRight();
});

ipcMain.handle('window:adjust-card-count', (_event, cardCount) => {
  if (!mainWindow || mainWindow.isDestroyed() || isPanelExpanded) return;
  const current = mainWindow.getBounds();
  const display = screen.getDisplayMatching(current);
  const { workArea } = display;

  const clockH = Math.max(80, current.height - 44);
  const idealW = cardCount === 2
    ? Math.round(clockH * 2.12 + 38)
    : Math.round(clockH * 3.1 + 46);
  const clampedW = Math.max(MIN_WIDTH, Math.min(workArea.width - 40, idealW));

  if (Math.abs(clampedW - current.width) < 12) return;

  const distLeft = current.x - workArea.x;
  const distRight = workArea.x + workArea.width - (current.x + current.width);
  let newX = distRight <= distLeft ? current.x + current.width - clampedW : current.x;
  newX = Math.max(workArea.x + 8, Math.min(newX, workArea.x + workArea.width - clampedW - 8));

  mainWindow.setBounds({
    x: Math.round(newX),
    y: current.y,
    width: clampedW,
    height: current.height,
  });
  saveState();
});

ipcMain.handle('window:set-panel-open', (_event, isOpen, minW = 390, minH = 460) => {
  if (!mainWindow || mainWindow.isDestroyed()) return;

  if (isOpen) {
    if (isPanelExpanded) return;
    const current = mainWindow.getBounds();
    if (current.width >= minW && current.height >= minH) return;

    prePanelBounds = { ...current };
    isPanelExpanded = true;

    const display = screen.getDisplayMatching(current);
    const { workArea } = display;

    const newW = Math.max(current.width, minW);
    const newH = Math.max(current.height, minH);

    const distLeft = current.x - workArea.x;
    const distRight = workArea.x + workArea.width - (current.x + current.width);
    let newX = distRight <= distLeft
      ? current.x + current.width - newW
      : current.x;

    let newY = current.y;

    newX = Math.max(workArea.x + 8, Math.min(newX, workArea.x + workArea.width - newW - 8));
    newY = Math.max(workArea.y + 8, Math.min(newY, workArea.y + workArea.height - newH - 8));

    mainWindow.setBounds({
      x: Math.round(newX),
      y: Math.round(newY),
      width: Math.round(newW),
      height: Math.round(newH),
    });
  } else {
    if (!isPanelExpanded || !prePanelBounds) return;
    const restore = prePanelBounds;
    prePanelBounds = null;
    isPanelExpanded = false;
    mainWindow.setBounds(restore);
    saveState();
  }
});

ipcMain.handle('window:minimize', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (IS_MAC && savedState.hideDockIcon) {
    hideWidgetWindow();
  } else {
    mainWindow.minimize();
  }
});

ipcMain.handle('window:close', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.close();
  }
});

ipcMain.handle('app:quit', () => {
  isQuitting = true;
  app.quit();
});

ipcMain.handle('power:set-prevent-sleep', (_event, active) => {
  if (active) {
    if (powerBlockerId === null || !powerSaveBlocker.isStarted(powerBlockerId)) {
      powerBlockerId = powerSaveBlocker.start('prevent-display-sleep');
    }
  } else if (powerBlockerId !== null && powerSaveBlocker.isStarted(powerBlockerId)) {
    powerSaveBlocker.stop(powerBlockerId);
    powerBlockerId = null;
  }
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.setAppUserModelId('com.flipstudytimer.app');

  app.on('before-quit', () => {
    isQuitting = true;
  });

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    if (powerBlockerId !== null && powerSaveBlocker.isStarted(powerBlockerId)) {
      powerSaveBlocker.stop(powerBlockerId);
      powerBlockerId = null;
    }
  });

  app.on('second-instance', () => {
    showWidgetWindow(true);
  });

  app.whenReady().then(() => {
    loadState();
    setupMacAppMenu();
    createWindow();
    setupTray();
    applyDockVisibility();
    syncGlobalShortcuts();

    app.on('activate', () => {
      showWidgetWindow(true);
    });
  });

  app.on('window-all-closed', () => {
    if (!IS_MAC) {
      app.quit();
    }
  });
}
