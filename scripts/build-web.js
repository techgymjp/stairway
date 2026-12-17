// Web 版（GitHub Pages など）とアプリ（Android / iOS）に使うファイルを www/ にまとめる。アプリ用は --app を付ける
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const out = path.join(root, 'www');
fs.rmSync(out, { recursive: true, force: true });
const items = ['index.html', 'howto.html', 'style.css', 'main.js', 'chars.js', 'audio.js', 'i18n.js', 'ads.js', 'locales', 'lib', 'data'];
for (const item of items) {
  const src = path.join(root, item);
  if (!fs.existsSync(src)) throw new Error(`${item} not found`);
  fs.cpSync(src, path.join(out, item), { recursive: true });
}
// 使っていないライブラリはアプリに入れない
fs.rmSync(path.join(out, 'lib', 'OrbitControls.js'), { force: true });
// Google Play・App Store 用のビルドでは本番の広告を使う（ADMOB_MODE=production）
const mode = process.env.ADMOB_MODE === 'production' ? 'production' : 'test';
fs.writeFileSync(path.join(out, 'ads-config.js'), `// ビルド時に生成\nwindow.AD_MODE = '${mode}';\n`);
// タイトル画面に出すバージョン（CI では VERSION_NAME / VERSION_CODE を使う）
const version = process.env.VERSION_CODE
  ? `v${process.env.VERSION_NAME || require('../package.json').version} (build ${process.env.VERSION_CODE})`
  : 'dev';
fs.writeFileSync(path.join(out, 'build-info.js'), `// ビルド時に生成\nwindow.APP_VERSION = '${version}';\n`);
// アプリに入れるときは、Web 版だけの要素（撮影・テスト用の window.__stairway など）をファイルから取り除く
const app = process.argv.includes('--app');
if (app) {
  const strip = (file, marker) => {
    const f = path.join(out, file);
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    const kept = lines.filter(l => !l.includes(marker));
    if (kept.length === lines.length) throw new Error(`${marker} not found in ${file}`);
    fs.writeFileSync(f, kept.join('\n'));
  };
  strip('main.js', '@web-only');
  strip('index.html', '@web-only'); // Google Play へのリンク
  // Google Play へのリンクの文言（title.play）も、全言語の文章から取り除く
  const dropKey = file => {
    const f = path.join(out, file);
    const src = fs.readFileSync(f, 'utf8');
    const res = src.replace(/(["'])title\.play\1\s*:\s*(["'])(?:\\.|(?!\2).)*\2\s*,\s*/g, '');
    if (res === src) throw new Error(`title.play not found in ${file}`);
    fs.writeFileSync(f, res);
  };
  dropKey('i18n.js');
  for (const f of fs.readdirSync(path.join(out, 'locales'))) dropKey(path.join('locales', f));
  // 念のため、Web 版だけのものが残っていないか確かめる
  for (const f of ['index.html', 'main.js', 'i18n.js', ...fs.readdirSync(path.join(out, 'locales')).map(x => 'locales/' + x)]) {
    const txt = fs.readFileSync(path.join(out, f), 'utf8');
    for (const bad of ['@web-only', 'play.google.com', 'Google Play', '__stairway', 'URLSearchParams']) {
      if (txt.includes(bad)) throw new Error(`${bad} is left in ${f}`);
    }
  }
}
console.log(`built web assets into www/ (${app ? 'app' : 'web'}, ads: ${mode}, version: ${version})`);
