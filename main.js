// minibit: one transparent, click-through window over the desktop that hosts every habit widget
const { app, BrowserWindow, Tray, Menu, ipcMain, screen, shell, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

const DEV = process.argv.includes('--dev');
const LOG = DEV || process.argv.includes('--log');
let win = null;
let quitting = false;
app.on('before-quit', () => { quitting = true; });
let tray = null;
let state = {
  display: 'desktop',
  autostart: true,
  tray: { add: 'New habit widget', app: 'App settings', show: 'Show widgets', quit: 'Quit minibit' }
};

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => showWidgets());
  app.whenReady().then(start);
}

app.setAppUserModelId('com.elliott.minibit');
// 다른 창에 가려졌다 돌아오면 투명 창이 다시 그려지지 않는 문제를 막는다
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');

function backupDir() {
  return path.join(app.getPath('userData'), 'backups');
}

// 바탕화면 그림을 읽어 위젯 뒤에 흐리게 깔아 준다. 투명 창은 뒤를 흐리게 할 수 없어서다.
let wallKey = '';
function wallpaperPath() {
  try {
    const out = require('child_process').execFileSync('reg', ['query', 'HKCU\\Control Panel\\Desktop', '/v', 'WallPaper'], { encoding: 'utf8', windowsHide: true });
    const m = out.match(/WallPaper\s+REG_SZ\s+(.+)/i);
    if (m && m[1].trim() && fs.existsSync(m[1].trim())) return m[1].trim();
  } catch (e) { /* 레지스트리에 없으면 아래로 */ }
  const t = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Themes', 'TranscodedWallpaper');
  return fs.existsSync(t) ? t : null;
}
function regValue(key, name) {
  try {
    const out = require('child_process').execFileSync('reg', ['query', key, '/v', name], { encoding: 'utf8', windowsHide: true });
    const m = out.match(new RegExp(name + '\\s+REG_\\w+\\s+(.*)', 'i'));
    return m ? m[1].trim() : null;
  } catch (e) { return null; }
}
// 바탕화면 맞춤 방식과 바탕색: 이것까지 같아야 위젯 뒤 흐린 그림이 실제 바탕과 맞는다
function wallpaperLayout() {
  const style = regValue('HKCU\\Control Panel\\Desktop', 'WallpaperStyle');
  const tile = regValue('HKCU\\Control Panel\\Desktop', 'TileWallpaper');
  const fit = tile === '1' ? 'tile' : { '10': 'fill', '6': 'fit', '2': 'stretch', '22': 'span', '0': 'center' }[style] || 'fill';
  const rgb = (regValue('HKCU\\Control Panel\\Colors', 'Background') || '0 0 0').split(/\s+/).map(Number);
  const bg = rgb.length === 3 && rgb.every(n => n >= 0 && n <= 255) ? `rgb(${rgb.join(',')})` : '#000';
  return { fit, bg };
}
function wallpaper() {
  const d = screen.getPrimaryDisplay(), b = d.bounds, wa = d.workArea;
  const geo = { sw: b.width, sh: b.height, ox: b.x - wa.x, oy: b.y - wa.y, ...(process.platform === 'win32' ? wallpaperLayout() : { fit: 'fill', bg: '#000' }) };
  const p = process.platform === 'win32' ? wallpaperPath() : null;
  if (!p) { wallKey = ''; return { ...geo, data: null }; }
  try {
    const st = fs.statSync(p);
    if (st.size > 40e6) return { ...geo, data: null };
    wallKey = p + st.mtimeMs + geo.fit + geo.bg;
    const buf = fs.readFileSync(p);
    const mime = buf[0] === 0x89 ? 'image/png' : buf[0] === 0x42 && buf[1] === 0x4d ? 'image/bmp' : 'image/jpeg';
    return { ...geo, data: `data:${mime};base64,${buf.toString('base64')}` };
  } catch (e) {
    return { ...geo, data: null };
  }
}
function watchWallpaper() {
  setInterval(() => {
    if (!win) return;
    const p = wallpaperPath();
    let key = '';
    try { const l = wallpaperLayout(); key = p ? p + fs.statSync(p).mtimeMs + l.fit + l.bg : ''; } catch (e) { }
    if (key !== wallKey) win.webContents.send('mb:wallpaper', wallpaper());
  }, 20000);
}

function workArea() {
  return screen.getPrimaryDisplay().workArea;
}

function createWindow() {
  const { x, y, width, height } = workArea();
  win = new BrowserWindow({
    x, y, width, height,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    title: 'minibit',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
      backgroundThrottling: false
    }
  });
  win.setIgnoreMouseEvents(true, { forward: true });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  if (LOG) {
    win.on('show', () => console.log('[main] show', win.isAlwaysOnTop()));
    win.webContents.on('console-message', e => console.log('[renderer]', e.level, e.message));
    win.webContents.on('did-finish-load', () => console.log('[main] loaded', JSON.stringify(win.getBounds()), win.isVisible()));
    if (process.env.MB_SHOT) {
      if (process.env.MB_EVAL) setTimeout(() => win.webContents.executeJavaScript(process.env.MB_EVAL).catch(e => console.log('[eval]', e.message)), 3000);
      setTimeout(async () => {
        const img = await win.webContents.capturePage();
        fs.writeFileSync(process.env.MB_SHOT, img.toPNG());
        console.log('[main] shot saved');
      }, 6000);
    }
  }
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.once('ready-to-show', () => {
    showWidgets();
    if (DEV) win.webContents.openDevTools({ mode: 'detach' });
  });
  win.on('closed', () => { win = null; });
  // «바탕화면 보기»나 최소화로 창이 숨겨지면 바로 다시 보이게 한다
  win.on('minimize', () => { if (win) { win.restore(); win.showInactive(); } });
  win.on('hide', () => setTimeout(() => { if (win && !quitting) win.showInactive(); }, 300));
  setInterval(() => {
    if (!win || quitting) return;
    if (win.isMinimized()) win.restore();
    if (!win.isVisible()) win.showInactive();
    win.webContents.invalidate();
  }, 3000);

  const fit = () => {
    if (!win) return;
    win.setBounds(workArea());
    win.webContents.send('mb:wallpaper', wallpaper());
  };
  screen.on('display-metrics-changed', fit);
  screen.on('display-added', fit);
  screen.on('display-removed', fit);
}

function applyDisplay() {
  if (!win) return;
  win.setAlwaysOnTop(state.display === 'top', 'floating');
}

function applyAutostart() {
  if (!app.isPackaged) return; // 개발 중에는 electron.exe 를 시작 프로그램에 넣지 않는다
  app.setLoginItemSettings({ openAtLogin: !!state.autostart });
}

function showWidgets() {
  if (!win) return;
  // 잠깐 맨 위로 올려 다른 창 뒤에 숨지 않게 한 뒤 사용자가 고른 표시 방식으로 돌아간다
  win.setAlwaysOnTop(true, 'floating');
  win.showInactive();
  win.moveTop();
  setTimeout(applyDisplay, 1200);
}

// 바탕화면 고정: 바탕화면이 앞에 나오는 순간(다른 창을 내리거나 «바탕화면 보기», 바탕화면 클릭) 위젯 창을 그 위로 올린다.
// 다른 앱을 쓰는 동안에는 그 앱 뒤에 있다가, 바탕화면으로 돌아오면 늘 보인다.
let fgClass = null;
function foregroundClass() {
  if (process.platform !== 'win32') return null;
  if (fgClass === null) {
    try {
      const koffi = require('koffi');
      const u = koffi.load('user32.dll');
      const getFg = u.func('void* __stdcall GetForegroundWindow()');
      const getCls = u.func('int __stdcall GetClassNameW(void* h, _Out_ uint16_t* buf, int n)');
      const buf = new Uint16Array(128);
      fgClass = () => {
        const h = getFg();
        if (!h) return '';
        const n = getCls(h, buf, 128);
        return String.fromCharCode(...buf.subarray(0, n));
      };
    } catch (e) {
      console.error('koffi unavailable', e.message);
      fgClass = false;
    }
  }
  return fgClass ? fgClass() : null;
}
const DESKTOP_CLASSES = new Set(['Progman', 'WorkerW']);
function raiseAboveDesktop() {
  if (!win || quitting) return;
  if (win.isMinimized()) win.restore();
  if (!win.isVisible()) win.showInactive();
  // 잠깐 맨 위 층에 올렸다 내리면 일반 창들 가운데 맨 위에 남는다
  win.setAlwaysOnTop(true, 'floating');
  win.moveTop();
  setTimeout(() => { if (win && state.display !== 'top') win.setAlwaysOnTop(false); }, 60);
  win.webContents.invalidate();
}
function watchDesktop() {
  let wasDesktop = false, ticks = 0;
  setInterval(() => {
    if (!win || quitting || state.display === 'top') return;
    const cls = foregroundClass();
    if (cls == null) return;
    const isDesktop = DESKTOP_CLASSES.has(cls);
    if (LOG && isDesktop !== wasDesktop) console.log('[desktop]', isDesktop, cls);
    ticks++;
    // 바탕화면으로 넘어온 순간, 그리고 바탕화면에 머무는 동안 2초마다 한 번
    if (isDesktop && (!wasDesktop || ticks % 8 === 0)) raiseAboveDesktop();
    wasDesktop = isDesktop;
  }, 250);
}

function send(cmd) {
  if (!win) return;
  showWidgets();
  win.focus();
  win.webContents.send('mb:command', cmd);
}

function buildTray() {
  const icon = nativeImage.createFromPath(path.join(__dirname, 'assets', 'tray.png'));
  if (!tray) {
    tray = new Tray(icon);
    tray.setToolTip('minibit');
    tray.on('click', showWidgets);
  }
  const t = state.tray;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: t.add, click: () => send('add') },
    { label: t.app, click: () => send('app') },
    { label: t.show, click: showWidgets },
    { type: 'separator' },
    { label: t.quit, click: () => app.quit() }
  ]));
}

function start() {
  Menu.setApplicationMenu(null);
  createWindow();
  buildTray();

  watchDesktop();
  ipcMain.handle('mb:get-wallpaper', () => wallpaper());
  watchWallpaper();

  ipcMain.on('mb:interactive', (_e, on) => {
    if (!win) return;
    win.setIgnoreMouseEvents(!on, { forward: true });
  });

  ipcMain.on('mb:settings', (_e, s) => {
    if (!s || typeof s !== 'object') return;
    if (s.display === 'desktop' || s.display === 'top') state.display = s.display;
    if (typeof s.autostart === 'boolean') state.autostart = s.autostart;
    if (s.tray && typeof s.tray === 'object') state.tray = { ...state.tray, ...s.tray };
    applyDisplay();
    applyAutostart();
    buildTray();
  });

  ipcMain.on('mb:backup', (_e, json, day) => {
    if (typeof json !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
    try {
      const dir = backupDir();
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, `minibit-${day}.json`), json, 'utf8');
      const files = fs.readdirSync(dir).filter(f => /^minibit-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
      files.slice(0, Math.max(0, files.length - 30)).forEach(f => fs.unlinkSync(path.join(dir, f)));
    } catch (err) {
      console.error('backup failed', err);
    }
  });

  ipcMain.on('mb:open-backups', () => {
    fs.mkdirSync(backupDir(), { recursive: true });
    shell.openPath(backupDir());
  });
}

app.on('window-all-closed', () => app.quit());
