// BGM・効果音（すべて Web Audio でその場で合成。音源ファイルなし）
let ac = null, master, musicBus, sfxBus, ambBus, reverb, musicFilter;
let muted = localStorage.getItem('stairway_mute') === '1';
let mood = 'title', nextBarTime = 0, bar = 0, timer = null, ambT = null;

function makeReverb(ctx, sec = 2.6) {
  const len = ctx.sampleRate * sec, b = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  const cv = ctx.createConvolver(); cv.buffer = b; return cv;
}
export function initAudio() {
  if (ac) { if (ac.state === 'suspended' && !held) ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = ac.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(ac.destination);
  reverb = makeReverb(ac); const rvGain = ac.createGain(); rvGain.gain.value = 0.35; reverb.connect(rvGain).connect(master);
  musicFilter = ac.createBiquadFilter(); musicFilter.type = 'lowpass'; musicFilter.frequency.value = 18000;
  musicBus = ac.createGain(); musicBus.gain.value = 0.55; musicBus.connect(musicFilter); musicFilter.connect(master); musicFilter.connect(reverb);
  sfxBus = ac.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master); const sr = ac.createGain(); sr.gain.value = 0.25; sfxBus.connect(sr).connect(reverb);
  ambBus = ac.createGain(); ambBus.gain.value = 0.35; ambBus.connect(master);
  startCityHum();
  nextBarTime = ac.currentTime + 0.1;
  timer = setInterval(schedule, 120); // 先に作った音のデータがないときだけ、その場で合成して鳴らす
  updateMusic();
  ambT = setInterval(ambience, 1000);
}
// アプリが裏に回ったときや全画面広告の表示中は音を止める
let held = 0;
export function suspendAudio() { held++; if (ac && ac.state === 'running') ac.suspend(); }
export function resumeAudio() { held = Math.max(0, held - 1); if (!held && ac && ac.state === 'suspended') ac.resume(); }
export function isMuted() { return muted; }
export function toggleMute() {
  muted = !muted; localStorage.setItem('stairway_mute', muted ? '1' : '0');
  if (master) master.gain.setTargetAtTime(muted ? 0 : 0.9, ac.currentTime, 0.05);
  return muted;
}
export function setMood(m) { if (m === mood) return; mood = m; bar = 0; updateMusic(); }
export function setSlowmo(on) { // すれ違いのスローモーション中は音をこもらせる
  if (!ac) return; musicFilter.frequency.setTargetAtTime(on ? 900 : 18000, ac.currentTime, on ? 0.15 : 0.4);
}

/* ---------- 楽器 ---------- */
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function piano(t, midi, vel = 0.3, dur = 1.6, bus = musicBus) {
  const f = mtof(midi);
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + 0.008); g.gain.exponentialRampToValueAtTime(vel * 0.35, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(9000, f * 8), t); lp.frequency.exponentialRampToValueAtTime(Math.max(400, f * 2), t + dur);
  lp.connect(g).connect(bus);
  for (const [type, mul, det, v] of [['triangle', 1, 0, 1], ['sine', 2, 3, 0.35], ['sine', 1, -4, 0.5]]) {
    const o = ac.createOscillator(), og = ac.createGain(); o.type = type; o.frequency.value = f * mul; o.detune.value = det; og.gain.value = v;
    o.connect(og).connect(lp); o.start(t); o.stop(t + dur + 0.05);
  }
}
function pad(t, midis, dur, vel = 0.05) {
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + dur * 0.35); g.gain.linearRampToValueAtTime(0, t + dur);
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.connect(g).connect(musicBus);
  for (const m of midis) for (const d of [-7, 7]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = d; o.connect(lp); o.start(t); o.stop(t + dur + 0.05); }
}
function bell(t, midi, vel = 0.12, bus = musicBus) {
  const f = mtof(midi);
  for (const [mul, v, d] of [[1, 1, 2.2], [2.76, 0.4, 1.2], [5.4, 0.2, 0.6]]) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f * mul;
    g.gain.setValueAtTime(vel * v, t); g.gain.exponentialRampToValueAtTime(0.0005, t + d); o.connect(g).connect(bus); o.start(t); o.stop(t + d + 0.05);
  }
}
function noise(t, dur, vol, freq, q = 1, type = 'bandpass', bus = sfxBus) {
  const n = Math.max(1, ac.sampleRate * dur | 0), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
  const s = ac.createBufferSource(); s.buffer = b; const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ac.createGain(); g.gain.value = vol; s.connect(f).connect(g).connect(bus); s.start(t);
}
function thump(t, vol = 0.5, f0 = 70) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine';
  o.frequency.setValueAtTime(f0 * 1.8, t); o.frequency.exponentialRampToValueAtTime(f0 * 0.7, t + 0.18);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25); o.connect(g).connect(sfxBus); o.start(t); o.stop(t + 0.3);
}

/* ---------- BGM ---------- */
// 王道進行（IV–V–iii–vi）を基本に、場面ごとに変化
const PROG = {
  title: [[65, [53, 57, 60, 64]], [67, [55, 59, 62, 65]], [64, [52, 55, 59, 62]], [69, [57, 60, 64, 67]]],
  search: [[65, [53, 57, 60, 64]], [67, [55, 59, 62, 65]], [64, [52, 55, 59, 62]], [69, [57, 60, 64, 67]]],
  fate: [[62, [50, 57, 62, 65]], [67, [55, 59, 62, 66]], [64, [52, 59, 64, 67]], [69, [57, 61, 64, 69]]],
  love: [[65, [53, 60, 65, 69]], [67, [55, 62, 67, 71]], [72, [60, 64, 67, 72]], [72, [60, 64, 67, 76]]],
  lost: [[69, [57, 60, 64]], [65, [53, 57, 60]], [62, [50, 53, 57]], [64, [52, 56, 59]]],
  kuji: [[65, [53, 57, 60, 64]], [67, [55, 59, 62, 65]], [64, [52, 55, 59, 62]], [69, [57, 60, 64, 67]]],
};
const PENTA = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81];   // ヨナ抜き長音階
let melSeed = 7;
const mrand = () => (melSeed = (melSeed * 16807) % 2147483647) / 2147483647;
function schedule() {
  if (pre.ready) return;
  if (!ac || muted && mood !== 'x') { if (ac) nextBarTime = Math.max(nextBarTime, ac.currentTime); }
  while (ac && nextBarTime < ac.currentTime + 0.6) { playBar(nextBarTime, bar); nextBarTime += barLen(); bar++; }
}
function barLen() { const bpm = mood === 'fate' ? 92 : mood === 'love' ? 96 : mood === 'lost' ? 70 : 80; return 4 * 60 / bpm; }
function playBar(t, n) {
  const prog = PROG[mood] || PROG.search;
  const [root, chord] = prog[n % prog.length];
  const bl = barLen(), beat = bl / 4, e = beat / 2;
  // ベース
  piano(t, root - 24, 0.22, bl * 0.95);
  if (mood !== 'lost') piano(t + beat * 2, root - 24 + 7, 0.12, bl * 0.45);
  // パッド
  pad(t, chord.map(m => m - 12), bl, mood === 'fate' ? 0.07 : 0.045);
  // アルペジオ
  if (mood !== 'lost' || n % 2 === 0) {
    const arp = [0, 1, 2, 3, 2, 1, 2, 3];
    arp.forEach((k, i) => piano(t + i * e, chord[k % chord.length] + (i > 3 ? 12 : 0), mood === 'title' ? 0.09 : 0.11, 1.2));
  }
  // メロディ（ヨナ抜き）
  if (mood === 'search' || mood === 'love' || mood === 'fate' || mood === 'title') {
    melSeed = 1000 + (n % 8) * 37 + (mood === 'love' ? 5 : 0);
    let p = 4 + (mrand() * 3 | 0);
    for (let i = 0; i < 4; i++) {
      if (mrand() < (mood === 'fate' ? 0.85 : 0.6)) {
        p = Math.max(0, Math.min(PENTA.length - 1, p + ((mrand() * 5) | 0) - 2));
        const tt = t + i * beat + (mrand() < 0.3 ? e : 0);
        if (mood === 'love' || mood === 'title') bell(tt, PENTA[p] + 12, 0.06); else piano(tt, PENTA[p] + 12, 0.1, 1.4);
      }
    }
  }
  // 打楽器（ブラシ風）
  if (mood === 'search' || mood === 'love') {
    for (let i = 0; i < 4; i++) noise(t + i * beat + e, 0.06, 0.05, 6000, 0.7, 'highpass', musicBus);
    noise(t, 0.12, 0.08, 120, 1, 'lowpass', musicBus);
    noise(t + beat * 2, 0.12, 0.06, 120, 1, 'lowpass', musicBus);
  }
  // 鼓動（すれ違い・アプローチ中）
  if (mood === 'fate') for (let i = 0; i < 2; i++) { thump(t + i * beat * 2, 0.35, 60); thump(t + i * beat * 2 + 0.22, 0.22, 55); }
  if (mood === 'love' && n % 4 === 3) [84, 88, 91, 96].forEach((m, i) => bell(t + i * e, m, 0.05));
}

/* ---------- 環境音 ---------- */
let humSrc = null;
function startCityHum() {
  const n = ac.sampleRate * 4, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  let last = 0; for (let i = 0; i < n; i++) { last = last * 0.995 + (Math.random() * 2 - 1) * 0.05; d[i] = last; }
  humSrc = ac.createBufferSource(); humSrc.buffer = b; humSrc.loop = true;
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
  const g = ac.createGain(); g.gain.value = 0.5; humSrc.connect(f).connect(g).connect(ambBus); humSrc.start();
}
let night = 0;
export function setNight(v) { night = v; }
function ambience() {
  if (!ac || muted) return;
  const t = ac.currentTime;
  if (night < 0.5 && Math.random() < 0.12) { // 雀
    const n = 2 + (Math.random() * 4 | 0);
    for (let i = 0; i < n; i++) chirp(t + i * 0.13 + Math.random() * 0.05, 3800 + Math.random() * 900);
  }
  if (Math.random() < (night > 0.3 && night < 0.8 ? 0.05 : 0.015)) crow(t); // 夕方のカラス
  if (night > 0.6 && Math.random() < 0.4) for (let i = 0; i < 6; i++) chirp(t + i * 0.09, 4600, 0.015, 0.05); // 虫の声
}
function chirp(t, f, vol = 0.03, dur = 0.07) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine';
  o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.35, t + dur * 0.5); o.frequency.exponentialRampToValueAtTime(f * 0.9, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  o.connect(g).connect(ambBus); o.start(t); o.stop(t + dur + 0.02);
}
function crow(t) {
  for (let i = 0; i < 2 + (Math.random() * 2 | 0); i++) {
    const tt = t + i * 0.45, o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(620, tt); o.frequency.linearRampToValueAtTime(480, tt + 0.3);
    f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 3;
    g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(0.035, tt + 0.04); g.gain.exponentialRampToValueAtTime(0.0005, tt + 0.35);
    o.connect(f).connect(g).connect(ambBus); o.start(tt); o.stop(tt + 0.4);
  }
}

/* ---------- 効果音 ---------- */
const now = () => ac ? ac.currentTime : 0;
const SYNTH = {
  step() { if (!ac) return; const t = now(); noise(t, 0.05, 0.25, 900 + Math.random() * 500, 1.2); noise(t, 0.03, 0.12, 2800, 2); },
  act() { if (!ac) return; const t = now(); noise(t, 0.12, 0.08, 1800, 0.8); piano(t, 79, 0.06, 0.4, sfxBus); },
  good() { if (!ac) return; const t = now(); bell(t, 84, 0.12, sfxBus); bell(t + 0.09, 91, 0.1, sfxBus); },
  bad() { if (!ac) return; const t = now(); piano(t, 58, 0.15, 0.6, sfxBus); piano(t + 0.12, 57, 0.12, 0.7, sfxBus); },
  pick() { if (!ac) return; const t = now(); [88, 91, 96].forEach((m, i) => bell(t + i * 0.06, m, 0.08, sfxBus)); },
  fate() { // すれ違いの瞬間：心音＋煌めき＋風
    if (!ac) return; const t = now();
    thump(t, 0.7, 60); thump(t + 0.25, 0.45, 55); thump(t + 1.0, 0.6, 60); thump(t + 1.25, 0.4, 55);
    noise(t, 1.6, 0.12, 700, 0.4, 'bandpass');
    [84, 88, 91, 95, 100].forEach((m, i) => bell(t + 0.2 + i * 0.12, m, 0.07, sfxBus));
  },
  love() { if (!ac) return; const t = now(); [72, 76, 79, 84, 88, 91, 96].forEach((m, i) => bell(t + i * 0.09, m, 0.09, sfxBus)); piano(t, 48, 0.2, 3, sfxBus); piano(t, 60, 0.15, 3, sfxBus); },
  lost() { if (!ac) return; const t = now(); [69, 67, 64, 62, 57].forEach((m, i) => piano(t + i * 0.32, m, 0.13, 1.6, sfxBus)); },
  kuji() { // おみくじ筒を振る音＋鈴
    if (!ac) return; const t = now();
    for (let i = 0; i < 10; i++) noise(t + i * 0.06 + Math.random() * 0.02, 0.03, 0.25, 1400 + Math.random() * 800, 6);
    noise(t + 0.75, 0.05, 0.4, 900, 4);
    bell(t + 0.9, 93, 0.1, sfxBus); bell(t + 1.0, 100, 0.07, sfxBus);
  },
  tick() { if (!ac) return; noise(now(), 0.02, 0.15, 3000, 4); },
  click() { if (!ac) return; noise(now(), 0.02, 0.12, 2400, 3); },
};

/* ---------- 音のデータを先に作っておく ----------
   その場で合成すると、描画が重いときに予約が間に合わず音が途切れるので、
   読み込み中に BGM（場面ごとに 8 小節のループ）と効果音を OfflineAudioContext で音のデータにしておき、
   ゲーム中はそれを再生するだけにする */
const pre = { ready: false, music: {}, sfx: {} };
const SR = 44100, LOOP_BARS = 8;
const SFX_LEN = { step: 0.25, act: 0.6, good: 2.4, bad: 1.0, pick: 2.4, fate: 3.4, love: 3.6, lost: 3.2, kuji: 2.4, tick: 0.12, click: 0.12 };
const SFX_VARIANTS = { step: 4, kuji: 2 };
function renderWith(len, fn) {
  const oc = new OfflineAudioContext(1, Math.ceil(len * SR), SR);
  const out = oc.createGain(); out.connect(oc.destination);
  const saved = [ac, musicBus, sfxBus, mood];
  ac = oc; musicBus = out; sfxBus = out;
  try { fn(); } finally { [ac, musicBus, sfxBus, mood] = saved; }
  return oc.startRendering();
}
async function renderLoop(m) {
  const saved = mood; mood = m; const bl = barLen(); mood = saved;
  const loopLen = Math.round(bl * LOOP_BARS * SR), tail = 3;
  const buf = await renderWith(bl * LOOP_BARS + tail, () => { mood = m; for (let i = 0; i < LOOP_BARS; i++) playBar(i * bl, i); });
  // ループの終わりからはみ出した余韻を頭に重ねて、つなぎ目なしで繰り返せるようにする
  const src = buf.getChannelData(0), out = new AudioBuffer({ length: loopLen, numberOfChannels: 1, sampleRate: SR }), d = out.getChannelData(0);
  d.set(src.subarray(0, loopLen));
  for (let i = loopLen; i < src.length; i++) d[i - loopLen] += src[i];
  return out;
}
let preloading = null;
export function preloadAudio() {
  if (preloading) return preloading;
  if (typeof OfflineAudioContext === 'undefined') return (preloading = Promise.resolve());
  preloading = (async () => {
    try {
      const jobs = [];
      for (const m of Object.keys(PROG)) jobs.push(renderLoop(m).then(b => { pre.music[m] = b; }));
      for (const [k, len] of Object.entries(SFX_LEN)) {
        pre.sfx[k] = [];
        for (let v = 0; v < (SFX_VARIANTS[k] || 1); v++) jobs.push(renderWith(len, () => SYNTH[k]()).then(b => pre.sfx[k].push(b)));
      }
      await Promise.all(jobs);
      pre.ready = true;
      if (ac) { nextBarTime = Infinity; updateMusic(); }
    } catch (e) { console.warn('audio preload failed', e); }
  })();
  return preloading;
}
// BGM：場面が変わったら、今のループをすっとフェードアウトして次のループを頭から鳴らす
let cur = null, curMood = null;
function updateMusic() {
  if (!ac || !pre.ready || mood === curMood) return;
  const buf = pre.music[mood] || pre.music.search;
  const t = ac.currentTime;
  if (cur) { cur.g.gain.setTargetAtTime(0, t, 0.25); cur.src.stop(t + 1.6); }
  const src = ac.createBufferSource(), g = ac.createGain();
  src.buffer = buf; src.loop = true; src.connect(g).connect(musicBus); src.start(t + 0.05);
  cur = { src, g }; curMood = mood;
}
function playBuf(b, bus) { const s = ac.createBufferSource(); s.buffer = b; s.connect(bus); s.start(); }
export const sfx = {};
for (const k of Object.keys(SYNTH)) sfx[k] = () => {
  if (!ac) return;
  const list = pre.sfx[k];
  if (pre.ready && list && list.length) playBuf(list[(Math.random() * list.length) | 0], sfxBus);
  else SYNTH[k]();
};

// 雨の音（ザーッという音）：雨の強さ 0〜1
let rainG = null;
export function setRain(k) {
  if (!ac) return;
  if (!rainG) {
    if (k < 0.01) return;
    const n = ac.sampleRate * 3, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(); src.buffer = b; src.loop = true;
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 500;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
    rainG = ac.createGain(); rainG.gain.value = 0; src.connect(hp).connect(lp).connect(rainG).connect(ambBus); src.start();
  }
  const v = 0.55 * k;
  if (Math.abs(rainG.gain.value - v) > 0.005) rainG.gain.setTargetAtTime(v, ac.currentTime, 0.3);
}
