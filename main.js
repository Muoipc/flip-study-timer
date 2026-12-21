const { app, BrowserWindow, ipcMain, screen, powerSaveBlocker } = require('electron');
const path = require('path');
const fs = require('fs');

const IS_MAC = process.platform === 'darwin';
const STATE_FILE = path.join(app.getPath('userData'), 'window-state.json');
const DEFAULT_WIDTH = 400;
const DEFAULT_HEIGHT = 178;
const MIN_WIDTH = 220;
const MIN_HEIGHT = 110;
const MARGIN = 20;

let mainWindow = null;
let powerBlockerId = null;
let savedState = {
  alwaysOnTop: true,
  opacity: 1.0,
  bounds: null,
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
    alwaysOnTop: Boolean(savedState.alwaysOnTop),
    show: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (savedState.alwaysOnTop) {
    mainWindow.setAlwaysOnTop(true, 'floating');
  }

  if (IS_MAC) {
    // Keep widget visible on every Space and above full-screen apps
    mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    mainWindow.setHasShadow(false);
  }

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.on('close', () => {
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

// ---------- Smooth Custom 8-Direction Resize (works cleanly with thickFrame: false) ----------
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

// ---------- Standard Window IPC Handlers ----------
ipcMain.handle('window:get-state', () => ({
  alwaysOnTop: Boolean(savedState.alwaysOnTop),
  opacity: Math.min(1, Math.max(0.35, Number(savedState.opacity) || 1)),
}));

ipcMain.handle('window:set-always-on-top', (_event, enabled) => {
  savedState.alwaysOnTop = Boolean(enabled);
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setAlwaysOnTop(savedState.alwaysOnTop, savedState.alwaysOnTop ? (IS_MAC ? 'screen-saver' : 'floating') : 'normal');
  }
  saveState();
  return savedState.alwaysOnTop;
});

ipcMain.handle('window:set-opacity', (_event, opacity) => {
  // Opacity is rendered via CSS on #widget to preserve Windows per-pixel alpha corners
  const val = Math.min(1, Math.max(0.35, Number(opacity) || 1));
  savedState.opacity = val;
  saveState();
  return val;
});

ipcMain.handle('window:snap-top-right', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const current = mainWindow.getBounds();
  const target = getTopRightBounds(current.width, current.height);
  mainWindow.setBounds(target);
  if (isPanelExpanded && prePanelBounds) {
    prePanelBounds = getTopRightBounds(prePanelBounds.width, prePanelBounds.height);
  }
  saveState();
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

ipcMain.handle('window:set-panel-open', (_event, isOpen, minW = 380, minH = 420) => {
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
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.minimize();
  }
});

ipcMain.handle('window:close', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.close();
  }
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

  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    if (IS_MAC && app.dock) {
      try {
        app.dock.setIcon(path.join(__dirname, 'assets', 'icon.png'));
      } catch {
        // Ignore missing icon
      }
    }
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (powerBlockerId !== null && powerSaveBlocker.isStarted(powerBlockerId)) {
      powerSaveBlocker.stop(powerBlockerId);
    }
    app.quit();
  });
}
