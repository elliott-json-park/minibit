// src/ 를 글꼴까지 넣은 단일 HTML 하나로 묶는다 -> app/index.html
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const src = f => fs.readFileSync(path.join(root, 'src', f), 'utf8');
const fontFile = path.join(root, 'node_modules', 'pretendard', 'dist', 'web', 'variable', 'woff2', 'PretendardVariable.woff2');
const font = fs.readFileSync(fontFile).toString('base64');
const face = "@font-face{font-family:'Pretendard';font-weight:45 920;font-display:block;" +
  `src:url(data:font/woff2;base64,${font}) format('woff2')}`;

let html = src('index.html')
  .replace('/*__FONT__*/', () => face)
  .replace('/*__STYLE__*/', () => src('style.css'))
  .replace('//__I18N__', () => src('i18n.js'))
  .replace('//__APP__', () => src('app.js'));

for (const bad of ['—', '·']) {
  if (html.includes(bad)) throw new Error(`banned character ${JSON.stringify(bad)} found`);
}
fs.mkdirSync(path.join(root, 'app'), { recursive: true });
fs.writeFileSync(path.join(root, 'app', 'index.html'), html);
console.log('built app/index.html', Math.round(html.length / 1024), 'KB');
