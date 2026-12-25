// 15 言語の切り替え。端末の言語で初期値を決め、タイトル画面の言語メニューで変更できる（localStorage に保存）
// 日本語・英語はこのファイル、そのほかの言語は locales/<コード>.js（選ばれたときだけ読み込む）
export const LANGS = [
  ['ja', '日本語'], ['en', 'English'], ['es', 'Español'], ['pt', 'Português'], ['de', 'Deutsch'], ['fr', 'Français'],
  ['it', 'Italiano'], ['ko', '한국어'], ['zh-TW', '繁體中文'], ['id', 'Bahasa Indonesia'], ['ru', 'Русский'],
  ['vi', 'Tiếng Việt'], ['tr', 'Türkçe'], ['th', 'ไทย'], ['ar', 'العربية'],
];
const CODES = LANGS.map(l => l[0]);
const KEY = 'stairway_lang';
const saved = (() => { try { return localStorage.getItem(KEY); } catch (e) { return null; } })();
// 端末の言語 → 対応する言語（中国語はすべて繁体字、インドネシア語の古いコード in も）
function detect() {
  for (const raw of navigator.languages || [navigator.language || 'en']) {
    const l = (raw || '').toLowerCase();
    if (l.startsWith('zh')) return 'zh-TW';
    if (l.startsWith('in')) return 'id';
    const base = l.split('-')[0];
    if (CODES.includes(base)) return base;
  }
  return 'en';
}
export let lang = CODES.includes(saved) ? saved : detect();
const PACKS = {};
async function loadPack(l) {
  if (l === 'ja' || l === 'en' || PACKS[l]) return;
  try { PACKS[l] = (await import(`./locales/${l}.js`)).default; } catch (e) { console.warn('locale load failed', l, e); }
}
await loadPack(lang);

const DICT = {
  ja: {
    'doc.title': '運命の階段　須賀神社の奇跡',
    'title.h1': '運命の階段<small>須賀神社の奇跡</small>',
    'title.lead': '四谷・須賀神社の男坂。<br>この石段のどこかで、運命の人とすれ違う――',
    'title.start': '石段へ',
    'title.howto': '遊び方',
    'title.album': '縁帳（運命の人 図鑑）',
    'title.best': '結ばれた運命の人：{n} / {total}',
    'title.credit': '地形・建物：国土地理院 標高タイル／国土交通省 PLATEAU',
    'legal.privacy': 'プライバシーポリシー',
    'legal.adSettings': '広告の設定',
    'url.privacy': 'https://techgym.jp/privacy-policy/',
    'loading': '読み込み中…',
    'mute.on': '♪ ON', 'mute.off': '♪ OFF', 'mute.label': '音のオン・オフ',
    'pad.up': '上る', 'pad.down': '下る', 'pad.act': 'アクション',
    'kuji.h1': '今日のおみくじ',
    'kuji.go': '石段へ',
    'kuji.dir': '待ち人　{d}来たる', 'kuji.top': '上より', 'kuji.bottom': '下より',
    'kuji.look': '目印　{v}', 'kuji.hint': '縁　{v}', 'kuji.none': '待ち人　来たる。ただし、しるしは無し。',
    'kuji.0': '大吉', 'kuji.1': '中吉', 'kuji.2': '小吉', 'kuji.3': '吉', 'kuji.4': '末吉',
    'clear.retry': 'もう一度', 'clear.title': 'タイトルへ', 'clear.share': '結果をシェア',
    'clear.love': '恋愛成就', 'clear.lost': 'すれ違いのまま…',
    'clear.loveMsg': '運命の人　<b>{name}</b>　と結ばれた。<br>タイム {time}秒　／　おみくじ {kuji}',
    'clear.lostMsg': '{msg}<br>運命の人は　<b>{name}</b>　だった。',
    'clear.kujiLove': '縁結び', 'clear.kujiLost': '失恋',
    'clear.count': '結ばれた運命の人 {n} / {total}',
    'clear.tip': '次はこうしてみよう：{how}',
    'clear.retries': '（やり直し {n} 回）',
    'go.label': 'GAME OVER ─ {cause}',
    'cause.time': '時間切れ', 'cause.heart': 'ハートが尽きた', 'cause.gone': '見失った',
    'hud.search': '運命の人を探して',
    'hud.searchMission': '石段を行き交う人の中に、運命の人がいる。',
    'hud.left': '残り {s}秒',
    'toast.place': '須賀神社　男坂',
    'sep.wx': '・', 'sep.time': '　', 'title.play': 'Android版を Google Play で入手', 'tod.morning': '朝', 'tod.day': '昼', 'tod.evening': '夕方', 'tod.night': '夜', 'wx.rain': '雨', 'wx.rainbow': '雨上がり',
    'miss.default': '…伝わらなかったみたい',
    'miss.far': '遠すぎて気づいてもらえない',
    'miss.timing': 'タイミングが違ったみたい',
    'miss.instant': 'もう、あの瞬間は過ぎてしまった',
    'lose.heart': '彼女は戸惑って、去っていった。',
    'lose.time': '{name}の姿は、人混みに消えた。',
    'lose.gone': '{name}は行ってしまった。',
    'say.win': '{name}「……また、会えたね。」',
    'say.fate': '――この人だ。',
    'say.view': '{name}は景色を眺めている',
    'say.run': '{name}が駆け出した！',
    'say.wait': '{name}「……あの、」',
    'say.hint': '{name}　{hint}',
    'prog.parallel': '並んで {n}歩', 'prog.behind': 'うしろを {n}歩', 'prog.pick': '落とし物を拾った',
    'prog.glance': '目が合った {n}/3', 'prog.turn': '振り向いた…！', 'prog.ahead': '先回りした', 'prog.over': '追い越した',
    'album.love': '♥ 成就', 'album.how': '攻略：{how}', 'album.trait': '{move}／♥{hearts}／{time}秒',
    'album.empty': 'まだ誰とも結ばれていません。<br>石段で運命の人と結ばれると、ここに載ります。',
    'move.normal': 'まっすぐ歩く', 'move.pause': 'ときどき立ち止まる', 'move.run': 'ときどき走り出す', 'move.pace': '行ったり来たりする',
    'pause.h1': 'ポーズ', 'pause.resume': '再開', 'pause.title': 'タイトルへ',
    'howto.play': '石段へ', 'howto.back': 'タイトルへ',
    'reward.text': '広告を見て、もう一度やり直す？<br><small>同じ運命の人と、最初から（残り {n} 回）</small>',
    'reward.watch': '▶ 広告を見てやり直す', 'reward.skip': 'やめる', 'reward.loading': '読み込み中…', 'reward.fail': '広告を読み込めませんでした',
    'share.title': '運命の階段　須賀神社の奇跡',
    'share.love': '「運命の階段　須賀神社の奇跡」で、運命の人 {name} と結ばれた！ 結ばれた人 {n}/{total} #運命の階段 #techgym',
    'share.lost': '「運命の階段　須賀神社の奇跡」で、運命の人 {name} とすれ違ってしまった…（{cause}） #運命の階段 #techgym',
    'share.dialog': '結果をシェア',
    'share.copied': 'シェア文をコピーしました',
  },
  en: {
    'doc.title': 'Stairway of Fate: Miracle at Suga Shrine',
    'title.h1': 'Stairway of Fate<small>Miracle at Suga Shrine</small>',
    'title.lead': 'The Otokozaka stairs of Suga Shrine, Yotsuya, Tokyo.<br>Somewhere on these steps, you will pass the one meant for you…',
    'title.start': 'To the Stairs',
    'title.howto': 'How to Play',
    'title.album': 'Book of Fate (Collection)',
    'title.best': 'Destined loves found: {n} / {total}',
    'title.credit': 'Terrain & buildings: GSI elevation tiles / MLIT PLATEAU',
    'legal.privacy': 'Privacy Policy',
    'legal.adSettings': 'Ad Settings',
    'url.privacy': 'https://techgym.jp/privacy-policy-en/',
    'loading': 'Loading…',
    'mute.on': '♪ ON', 'mute.off': '♪ OFF', 'mute.label': 'Sound on/off',
    'pad.up': 'Up', 'pad.down': 'Down', 'pad.act': 'Action',
    'kuji.h1': "Today's Fortune",
    'kuji.go': 'To the Stairs',
    'kuji.dir': 'Your match comes {d}', 'kuji.top': 'from above', 'kuji.bottom': 'from below',
    'kuji.look': 'Sign: {v}', 'kuji.hint': 'Bond: {v}', 'kuji.none': 'Your match is coming — but there are no signs.',
    'kuji.0': 'Great Blessing', 'kuji.1': 'Middle Blessing', 'kuji.2': 'Small Blessing', 'kuji.3': 'Blessing', 'kuji.4': 'Future Blessing',
    'clear.retry': 'Play Again', 'clear.title': 'Title', 'clear.share': 'Share Result',
    'clear.love': 'Love Fulfilled', 'clear.lost': 'Missed Each Other…',
    'clear.loveMsg': 'You and your destined love <b>{name}</b> found each other.<br>Time {time}s / Fortune: {kuji}',
    'clear.lostMsg': '{msg}<br>Your destined love was <b>{name}</b>.',
    'clear.kujiLove': 'Bound', 'clear.kujiLost': 'Heartbreak',
    'clear.count': 'Destined loves found {n} / {total}',
    'clear.tip': 'Next time, try this: {how}',
    'clear.retries': ' (retries: {n})',
    'go.label': 'GAME OVER — {cause}',
    'cause.time': 'Time up', 'cause.heart': 'Out of hearts', 'cause.gone': 'Lost sight of her',
    'hud.search': 'Find your destined love',
    'hud.searchMission': 'Among the people on the stairs is the one meant for you.',
    'hud.left': '{s}s left',
    'toast.place': 'Suga Shrine — Otokozaka',
    'sep.wx': ' · ', 'sep.time': '  ', 'title.play': 'Get it on Google Play (Android)', 'tod.morning': 'Morning', 'tod.day': 'Day', 'tod.evening': 'Evening', 'tod.night': 'Night', 'wx.rain': 'Rain', 'wx.rainbow': 'After the rain',
    'miss.default': "…It didn't reach her.",
    'miss.far': "Too far away — she didn't notice.",
    'miss.timing': 'Wrong timing…',
    'miss.instant': 'That moment has already passed.',
    'lose.heart': 'Confused, she walked away.',
    'lose.time': '{name} vanished into the crowd.',
    'lose.gone': '{name} is gone.',
    'say.win': '{name}: "…We meet again."',
    'say.fate': '— It\'s her.',
    'say.view': '{name} is gazing at the view',
    'say.run': '{name} started running!',
    'say.wait': '{name}: "…Um,"',
    'say.hint': '{name}: {hint}',
    'prog.parallel': 'Side by side: {n}', 'prog.behind': 'Behind her: {n}', 'prog.pick': 'Picked up what she dropped',
    'prog.glance': 'Eyes met {n}/3', 'prog.turn': 'She turned around…!', 'prog.ahead': 'You got there first', 'prog.over': 'You overtook her',
    'album.love': '♥ Fulfilled', 'album.how': 'How: {how}', 'album.trait': '{move} / ♥{hearts} / {time}s',
    'album.empty': "You haven't found anyone yet.<br>When you win the heart of a destined love on the stairs, she appears here.",
    'move.normal': 'Walks steadily', 'move.pause': 'Stops now and then', 'move.run': 'Breaks into a run', 'move.pace': 'Walks back and forth',
    'pause.h1': 'Paused', 'pause.resume': 'Resume', 'pause.title': 'Title',
    'howto.play': 'To the Stairs', 'howto.back': 'Title',
    'reward.text': 'Watch an ad to try again?<br><small>Same destined love, from the start ({n} left)</small>',
    'reward.watch': '▶ Watch ad & retry', 'reward.skip': 'No thanks', 'reward.loading': 'Loading…', 'reward.fail': "Couldn't load the ad",
    'share.title': 'Stairway of Fate',
    'share.love': 'I found my destined love {name} in "Stairway of Fate: Miracle at Suga Shrine"! {n}/{total} found #StairwayOfFate #techgym',
    'share.lost': 'I missed my destined love {name} in "Stairway of Fate: Miracle at Suga Shrine"… ({cause}) #StairwayOfFate #techgym',
    'share.dialog': 'Share your result',
    'share.copied': 'Copied to clipboard',
  },
};

// 運命の女の子たちの英語の設定（日本語は main.js の FATED）
const FATED_EN = {
  haruka: { name: 'Haruka', clue: 'Light-blue hair clip', hint: '"I like someone who matches my pace."', how: 'Walk 3 steps side by side with her on the same step, then press Action.' },
  mio: { name: 'Mio', clue: 'Black bob', hint: '"When someone chases me, I want to run."', how: 'After you pass, stay still for 3 seconds. When she comes back to your side, press Action.' },
  sakura: { name: 'Sakura', clue: 'Pink hair clip', hint: '"Oh… I think I dropped something."', how: 'Press Action on the step where she dropped it to pick it up, then catch up with her (within 1 step) and press Action.' },
  nagi: { name: 'Nagi', clue: 'Leaf-green skirt', hint: '"I want to stop for a while where I can see the view."', how: 'While she is gazing at the view on the landing or at the end of the stairs, go to her step and press Action.' },
  kotone: { name: 'Kotone', clue: 'Yellow hair clip', hint: '"If you\'re waiting where I\'m going, I\'ll believe in fate."', how: 'Overtake her, wait first at the end of the stairs she is heading to, and press Action when she arrives.' },
  yui: { name: 'Yui', clue: 'Lilac coat', hint: '"I look back because I want you to notice."', how: 'Press Action the moment she looks back. Do it 3 times (pressing when she isn\'t looking resets it).' },
  chihiro: { name: 'Chihiro', clue: 'Fresh-green hair clip', hint: '"Follow me quietly, one step behind."', how: 'Facing the same way, follow exactly 1 step behind her for 4 steps, then press Action.' },
  rin: { name: 'Rin', clue: 'Navy outfit', hint: '"If only we could meet face to face once more."', how: 'Overtake her, turn around, and press Action the moment you pass her face to face (within 1 step).' },
  hinata: { name: 'Hinata', clue: 'Crimson skirt', hint: '"That one moment as we pass is everything."', how: 'During the slow motion as you pass, press Action the moment she is right beside you (within 1 step).' },
  tsumugi: { name: 'Tsumugi', clue: 'Twin tails', hint: '"I like fun people. Up, down, and up again."', how: 'Within 2 steps of her, step ▲ ▼ ▲, then press Action.' },
};

export function t(key, vars) {
  const pack = PACKS[lang];
  let s = (DICT[lang] && DICT[lang][key]) ?? (pack && pack.dict[key]) ?? (lang === 'ja' ? null : DICT.en[key]) ?? DICT.ja[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
  return s;
}
// 運命の女の子の設定（name / clue / hint / how）を今の言語で
export function fd(f, field) {
  if (lang === 'ja') return f[field];
  const pack = PACKS[lang], v = pack && pack.fated[f.id] && pack.fated[f.id][field];
  return v ?? (FATED_EN[f.id] ? FATED_EN[f.id][field] : f[field]);
}

// data-i18n（中身）・data-i18n-html（HTML）・data-i18n-href・data-i18n-aria を書き換える
export function applyI18n(root = document) {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.body.classList.toggle('en', lang !== 'ja');                    // 日本語以外（縦書きをやめる など）
  document.body.classList.toggle('other', lang !== 'ja' && lang !== 'en'); // 日本語・英語以外（遊び方は locales の文章）
  const hx = document.getElementById('howtoX');
  if (hx) hx.innerHTML = PACKS[lang] ? PACKS[lang].howto : '';
  const sel = document.getElementById('langSel');
  if (sel) sel.value = lang;
  document.title = t('doc.title');
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
  root.querySelectorAll('[data-i18n-href]').forEach(el => { el.href = t(el.dataset.i18nHref); });
  root.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  root.querySelectorAll('[data-lang]').forEach(el => el.classList.toggle('on', el.dataset.lang === lang));
}
export async function setLang(l) {
  if (!CODES.includes(l)) return;
  await loadPack(l);
  lang = l;
  try { localStorage.setItem(KEY, l); } catch (e) {}
  applyI18n();
}
