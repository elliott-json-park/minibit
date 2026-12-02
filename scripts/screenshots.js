// Captures README screenshots from the browser demo. Run with: node_modules/electron/dist/electron.exe scripts/screenshots.js
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const outDir = path.join(root, 'docs', 'screenshots');
const page = path.join(root, 'app', 'index.html');
const wait = ms => new Promise(r => setTimeout(r, ms));

// Every shot starts from fresh sample data in its own in-memory session
const SHOTS = [
  { name: 'calendar-en', lang: 'en', js: `prev(0); prev(1);` },
  { name: 'insights-en', lang: 'en', js: `tall(); M.setView(0,'insight'); M.setView(1,'insight');`, delay: 3200 },
  { name: 'settings-en', lang: 'en', js: `tall(); prev(0); M.setView(1,'settings');` },
  { name: 'app-settings-en', lang: 'en', js: `prev(0); prev(1); M.openApp();` },
  { name: 'calendar-ko', lang: 'ko', js: `prev(0); prev(1);` },
  { name: 'insights-zh', lang: 'zh', js: `tall(); M.setView(0,'insight'); M.setView(1,'insight');`, delay: 3200 }
];

const helpers = `
  const M = window.__minibit, W = [...M.live.values()];
  const prev = i => W[i].el.querySelector('.mnav.prev').click();
  const tall = () => W.forEach(w => { w.d.h = 560; w.d.y = Math.max(60, (innerHeight - 560) / 2 - 20); w.el.style.height = '560px'; w.el.style.top = w.d.y + 'px'; });
`;

app.whenReady().then(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const win = new BrowserWindow({
    width: 1280, height: 800, show: false, useContentSize: true,
    webPreferences: { offscreen: true, partition: 'screenshots' }
  });
  win.webContents.setFrameRate(30);
  for (const s of SHOTS) {
    await win.webContents.session.clearStorageData({ storages: ['localstorage'] });
    const url = require('url').pathToFileURL(page).href + '?lang=' + s.lang;
    for (let t = 0; t < 3; t++) { try { await win.loadURL(url + '&t=' + Date.now()); break; } catch (e) { console.error('retry', s.name, e.message); await wait(500); } }
    await wait(1800);
    await win.webContents.executeJavaScript(`(() => { ${helpers} ${s.js} })()`);
    await wait(s.delay || 1600);
    const img = await win.webContents.capturePage();
    fs.writeFileSync(path.join(outDir, s.name + '.png'), img.toPNG());
    console.log('shot', s.name, img.getSize());
  }
  app.quit();
});
