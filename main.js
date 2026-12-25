// 運命の階段　須賀神社の奇跡 — 3D版
// 舞台：東京・四谷 須賀神社の男坂（寸法・配置は写真をもとにした近似）
import * as THREE from 'three';
import { Sky } from './lib/Sky.js';
import { makePerson, animPerson, setExpression, setCelLight } from './chars.js';
import { initAudio, toggleMute, isMuted, setMood, setSlowmo, setNight, setRain, sfx, suspendAudio, resumeAudio, preloadAudio } from './audio.js';
import { t, fd, lang, applyI18n, setLang, LANGS } from './i18n.js';
import { Ads } from './ads.js';

const $ = id => document.getElementById(id);
// Android / iOS アプリ（Capacitor）で動いているか。Web 版では Capacitor がないので何もしない
const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const plugin = name => (NATIVE && window.Capacitor.Plugins ? window.Capacitor.Plugins[name] : null);
// シェアするときに添える URL（Web 版のゲーム）
const SHARE_URL = 'https://techgymjp.github.io/stairway/'; // シェアで共有する URL（Web 版のゲーム。GitHub Pages）
applyI18n();
const audioReady = preloadAudio(); // 地形データの読み込みと並行して、BGM・効果音のデータを作っておく
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
let seed = 20161;
const srand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const sr = (a, b) => a + srand() * (b - a);

/* =========================================================
   Renderer / scene
   ========================================================= */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.6;
$('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc9d6e3, 180, 3400);
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 14000);
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.fov = w < h ? 68 : 55;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

/* =========================================================
   Procedural textures
   ========================================================= */
const ANISO = renderer.capabilities.getMaxAnisotropy();
function canvasTex(w, h, draw, repeat = [1, 1], srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = ANISO;
  return t;
}
function speckle(g, w, h, n, alpha, lo = 0, hi = 255) {
  for (let i = 0; i < n; i++) {
    const v = (lo + Math.random() * (hi - lo)) | 0;
    g.fillStyle = `rgba(${v},${v},${v},${Math.random() * alpha})`;
    const s = Math.random() * 2.2 + 0.6;
    g.fillRect(Math.random() * w, Math.random() * h, s, s);
  }
}
function blotch(g, w, h, n, color, maxR) {
  for (let i = 0; i < n; i++) {
    const x = Math.random() * w, y = Math.random() * h, r = Math.random() * maxR + 6;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
const concreteTex = (base, rep) => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  blotch(g, w, h, 40, 'rgba(40,40,36,.10)', 90);
  blotch(g, w, h, 25, 'rgba(255,255,250,.08)', 70);
  speckle(g, w, h, 9000, 0.35);
  g.strokeStyle = 'rgba(30,30,30,.25)'; g.lineWidth = 1;
  for (let i = 0; i < 6; i++) { g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (Math.random() - .5) * 40; y += Math.random() * 25; g.lineTo(x, y); } g.stroke(); }
}, rep);
const treadTex = concreteTex('#9d9d98', [5.6 / 1.2, 0.3 / 1.2]);
const landingTex = concreteTex('#b4b4ae', [5.6 / 1.2, 2.0 / 1.2]);
const riserTex = concreteTex('#62635f', [5.6 / 1.2, 0.17 / 1.2]);
const sideTex = concreteTex('#8d8e8a', [2, 2]);
const parapetTex = concreteTex('#9c9d98', [1, 0.3]);

const stoneTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#5a5751'; g.fillRect(0, 0, w, h);
  let y = 0;
  while (y < h) {
    const rh = 36 + Math.random() * 30; let x = -Math.random() * 60;
    while (x < w) {
      const bw = 55 + Math.random() * 70, v = 115 + Math.random() * 45 | 0;
      g.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
      g.beginPath(); g.moveTo(x + 3, y + 3 + Math.random() * 3); g.lineTo(x + bw - 3, y + 3); g.lineTo(x + bw - 2 - Math.random() * 3, y + rh - 3); g.lineTo(x + 3 + Math.random() * 3, y + rh - 3); g.closePath(); g.fill();
      x += bw;
    }
    y += rh;
  }
  blotch(g, w, h, 30, 'rgba(60,90,40,.18)', 60);
  blotch(g, w, h, 30, 'rgba(20,20,20,.15)', 60);
  speckle(g, w, h, 12000, 0.3);
}, [1, 1]);
// 右の石垣：黒っぽい割石（大きさ・形のそろわない石を目地で積んだもの）
const rockTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#2e2e2c'; g.fillRect(0, 0, w, h);
  let y = -10;
  while (y < h) {
    const rh = 44 + Math.random() * 40; let x = -Math.random() * 70;
    while (x < w) {
      const bw = 50 + Math.random() * 90, v = 70 + Math.random() * 40 | 0, j = () => (Math.random() - 0.5) * 14;
      g.fillStyle = `rgb(${v},${v},${v - 3})`;
      g.beginPath(); g.moveTo(x + 4 + j(), y + 4 + j()); g.lineTo(x + bw * 0.5 + j(), y + 2 + j()); g.lineTo(x + bw - 4 + j(), y + 5 + j());
      g.lineTo(x + bw - 3 + j(), y + rh * 0.5 + j()); g.lineTo(x + bw - 5 + j(), y + rh - 4 + j()); g.lineTo(x + 5 + j(), y + rh - 3 + j()); g.lineTo(x + 3 + j(), y + rh * 0.5 + j()); g.closePath(); g.fill();
      // 石の凹凸の陰影
      const gr = g.createLinearGradient(x, y, x + bw * 0.3, y + rh); gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(1, 'rgba(0,0,0,.22)');
      g.fillStyle = gr; g.fill();
      x += bw;
    }
    y += rh;
  }
  blotch(g, w, h, 18, 'rgba(70,90,50,.16)', 70);
  speckle(g, w, h, 16000, 0.35, 0, 200);
}, [1, 1]);
const asphaltTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#505155'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 30000, 0.5, 20, 160);
  blotch(g, w, h, 30, 'rgba(20,20,25,.18)', 80);
  g.fillStyle = 'rgba(235,235,230,.85)';
  g.fillRect(20, 0, 10, h); g.fillRect(w - 30, 0, 10, h);
}, [1, 8]);
const gravelTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#b3ada1'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 40000, 0.7, 60, 240);
}, [20, 20]);
const pavingTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#8f8b84'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 64) for (let x = (y / 64 % 2) * 32; x < w + 64; x += 64) {
    const v = 150 + Math.random() * 30 | 0; g.fillStyle = `rgb(${v},${v - 3},${v - 8})`; g.fillRect(x - 62, y + 2, 60, 60);
  }
  speckle(g, w, h, 4000, 0.3);
}, [1, 8]);
const woodTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#5b3424'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 120; i++) { g.strokeStyle = `rgba(${30 + Math.random() * 40},${15 + Math.random() * 20},10,.35)`; g.beginPath(); const x = Math.random() * w; g.moveTo(x, 0); g.bezierCurveTo(x + 6, h / 3, x - 6, h * 2 / 3, x + 3, h); g.stroke(); }
}, [2, 1]);
const copperTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#4e8574'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(20,50,40,.5)'; for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  blotch(g, w, h, 20, 'rgba(120,180,160,.25)', 50); speckle(g, w, h, 3000, 0.25);
}, [6, 2]);

// facade: returns {map, emissive}
function facade(wall, kind) {
  const lit = [];
  const draw = (g, w, h, emit) => {
    g.fillStyle = emit ? '#000' : wall; g.fillRect(0, 0, w, h);
    if (!emit) { blotch(g, w, h, 20, 'rgba(0,0,0,.08)', 70); speckle(g, w, h, 5000, 0.12); }
    const floors = 4, cols = kind === 2 ? 2 : 3, fh = h / floors, cw = w / cols;
    let k = 0;
    for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++, k++) {
      const x = c * cw + cw * 0.16, y = f * fh + fh * 0.2, ww = cw * 0.68, wh = fh * (kind === 1 ? 0.62 : 0.5);
      if (emit) { if (lit[k]) { g.fillStyle = ['#ffd89a', '#fff1d0', '#ffcf80'][k % 3]; g.fillRect(x + 3, y + 3, ww - 6, wh - 6); } continue; }
      g.fillStyle = '#3c4350'; g.fillRect(x, y, ww, wh);
      g.fillStyle = 'rgba(160,190,220,.35)'; g.fillRect(x + 3, y + 3, ww / 2 - 4, wh - 6);
      g.strokeStyle = '#d9d9d4'; g.lineWidth = 3; g.strokeRect(x, y, ww, wh);
      g.beginPath(); g.moveTo(x + ww / 2, y); g.lineTo(x + ww / 2, y + wh); g.stroke();
      if (kind === 1) { // balcony rail
        g.fillStyle = 'rgba(230,230,225,.9)'; g.fillRect(c * cw + 4, y + wh * 0.55, cw - 8, 4);
        g.fillStyle = 'rgba(200,200,195,.75)'; g.fillRect(c * cw + 4, y + wh * 0.6, cw - 8, wh * 0.45);
      }
      if (kind === 2 && Math.random() < 0.5) { g.fillStyle = '#9aa0a4'; g.fillRect(x + ww * 0.6, y + wh + 6, ww * 0.35, fh * 0.15); } // AC unit
    }
  };
  for (let i = 0; i < 24; i++) lit.push(Math.random() < 0.45);
  return { map: canvasTex(256, 256, (g, w, h) => draw(g, w, h, false)), emissive: canvasTex(256, 256, (g, w, h) => draw(g, w, h, true)) };
}
const FACADES = [
  facade('#e9e6de', 1), facade('#d8d2c4', 0), facade('#c9c4bd', 2), facade('#efece6', 1),
  facade('#b9b2a6', 0), facade('#a79d90', 2), facade('#dedad2', 0),
];
const windowMats = [];
const facadeMats = FACADES.map(f => {
  const m = new THREE.MeshStandardMaterial({ map: f.map, emissiveMap: f.emissive, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.85 });
  windowMats.push(m); return m;
});

const lanternTex = canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#f6f1e6'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(150,140,120,.45)'; for (let y = 8; y < h; y += 11) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.fillStyle = '#c8202a'; g.fillRect(0, 22, w, 16); g.fillRect(0, h - 38, w, 16);
  g.fillStyle = '#111'; g.font = 'bold 74px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const cx of [128, 384]) { g.fillText('献', cx, 92); g.fillText('燈', cx, 170); }
}, [1, 1]);
const smallLanternTex = canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = '#f6f1e6'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#c8202a'; g.fillRect(0, 10, w, 10); g.fillRect(0, h - 20, w, 10);
  g.fillStyle = '#222'; g.font = 'bold 40px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const cx of [64, 192]) g.fillText('奉', cx, 64);
}, [1, 1]);
const signTex = canvasTex(512, 128, (g, w, h) => {
  g.fillStyle = '#f1cf3a'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#7a5a10'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
  g.fillStyle = '#1a1206'; g.font = 'bold 80px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('須 賀 神 社', w / 2, h / 2 + 4);
});
const plaqueTex = canvasTex(128, 256, (g, w, h) => {
  g.fillStyle = '#1d1a18'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#c8a24a'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
  g.fillStyle = '#e8c463'; g.font = 'bold 50px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  ['須', '賀', '神', '社'].forEach((c, i) => g.fillText(c, w / 2, 40 + i * 58));
});
// 坂下の石碑「須賀神社」（御影石に彫った文字）
const monumentTex = canvasTex(160, 800, (g, w, h) => {
  g.fillStyle = '#a7a59e'; g.fillRect(0, 0, w, h);
  blotch(g, w, h, 30, 'rgba(60,60,55,.18)', 50); blotch(g, w, h, 12, 'rgba(90,110,70,.15)', 40);
  speckle(g, w, h, 9000, 0.45, 30, 230);
  g.font = 'bold 118px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  ['須', '賀', '神', '社'].forEach((c, i) => {
    const y = 120 + i * 150;
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillText(c, w / 2 + 3, y + 3);   // 彫りの縁のハイライト
    g.fillStyle = '#3e3c37'; g.fillText(c, w / 2, y);
  });
});
const temariTex = canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = '#c8202a'; g.fillRect(0, 0, w, h);
  const cols = ['#f4d03f', '#ffffff', '#2e86c1', '#28b463'];
  for (let i = 0; i < 16; i++) { g.strokeStyle = cols[i % 4]; g.lineWidth = 5; g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16 + 64, h); g.stroke(); g.beginPath(); g.moveTo(i * 16 + 64, 0); g.lineTo(i * 16, h); g.stroke(); }
});
const canTex = canvasTex(128, 64, (g, w, h) => {
  g.fillStyle = '#d8dde2'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1f6fb8'; g.fillRect(0, 14, w, 36);
  g.fillStyle = '#fff'; g.font = 'bold 20px sans-serif'; g.fillText('COFFEE', 18, 40);
});

/* =========================================================
   Materials
   ========================================================= */
const M = {
  tread: new THREE.MeshStandardMaterial({ map: treadTex, color: 0xb4b4b0, roughness: 0.92 }),
  landing: new THREE.MeshStandardMaterial({ map: landingTex, color: 0xb4b4b0, roughness: 0.92 }),
  riser: new THREE.MeshStandardMaterial({ map: riserTex, roughness: 0.95 }),
  side: new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.95 }),
  nosing: new THREE.MeshStandardMaterial({ color: 0xb9b7ae, roughness: 0.8 }),
  parapet: new THREE.MeshStandardMaterial({ map: parapetTex, roughness: 0.9 }),
  stone: new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.95 }),
  asphalt: new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.95 }),
  ground: new THREE.MeshStandardMaterial({ color: 0x55565a, roughness: 1 }),
  gravel: new THREE.MeshStandardMaterial({ map: gravelTex, roughness: 1 }),
  paving: new THREE.MeshStandardMaterial({ map: pavingTex, roughness: 0.9 }),
  rail: new THREE.MeshStandardMaterial({ color: 0xd2452c, roughness: 0.45, metalness: 0.25 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x8b8f94, roughness: 0.5, metalness: 0.6 }),
  pole: new THREE.MeshStandardMaterial({ color: 0x9c9a94, roughness: 0.85 }),
  bamboo: new THREE.MeshStandardMaterial({ color: 0xbfa66a, roughness: 0.6 }),
  black: new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.6 }),
  lantern: new THREE.MeshStandardMaterial({ map: lanternTex, emissiveMap: lanternTex, emissive: 0xffc070, emissiveIntensity: 0.05, roughness: 0.8, side: THREE.DoubleSide }),
  smallLantern: new THREE.MeshStandardMaterial({ map: smallLanternTex, emissiveMap: smallLanternTex, emissive: 0xffc070, emissiveIntensity: 0.05, roughness: 0.8 }),
  sign: new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.6 }),
  plaque: new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.5 }),
  wood: new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.8 }),
  vermilion: new THREE.MeshStandardMaterial({ color: 0xb8352a, roughness: 0.6 }),
  copper: new THREE.MeshStandardMaterial({ map: copperTex, roughness: 0.55, metalness: 0.4 }),
  torii: new THREE.MeshStandardMaterial({ color: 0x9f9c95, roughness: 0.9, map: sideTex }),
  white: new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.8 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xe0b24a, roughness: 0.25, metalness: 1, emissive: 0x553300, emissiveIntensity: 0.6 }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 1 }),
  leaves: [0x3f6b34, 0x4d7a3a, 0x35602f, 0x5a8442].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 })),
  fence: new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.7 }),
  rope: new THREE.MeshStandardMaterial({ color: 0xd9c9a0, roughness: 0.9 }),
};

/* =========================================================
   Helpers
   ========================================================= */
function box(w, h, d, mat, x, y, z, parent = scene, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true;
  parent.add(m); return m;
}
const UP = new THREE.Vector3(0, 1, 0);
function cylBetween(a, b, r, mat, parent = scene, seg = 10) {
  const len = a.distanceTo(b);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize());
  m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function quad(p0, p1, p2, p3, mat, u = 1, v = 1) { // p0-p1 near edge, p2-p3 far edge
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...p0, ...p2, ...p1, ...p3], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, v, u, 0, u, v], 2));
  g.setIndex([0, 1, 2, 2, 1, 3]); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); return m;
}
function wire(a, b, sag, color = 0x1a1a1a) {
  const pts = [];
  for (let i = 0; i <= 20; i++) { const t = i / 20; const p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t); pts.push(p); }
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color }));
  scene.add(l); return pts;
}

/* =========================================================
   実データの読み込み（国土地理院 標高 + PLATEAU 建物・道路）
   ========================================================= */
const WJ = await (await fetch('data/world.json')).json();
const WB = await (await fetch('data/world.bin')).arrayBuffer();
function arr(k) {
  const m = WJ[k], n = m.shape.reduce((a, b) => a * b, 1);
  const C = { float32: Float32Array, uint16: Uint16Array, uint32: Uint32Array, uint8: Uint8Array }[m.dtype];
  return new C(WB, m.offset, n);
}

/* =========================================================
   男坂（石段）：実測に合わせ 45 段・高低差 約7.4m、最上部手前に踊り場
   ========================================================= */
const R = 0.165, T = 0.30, LD = 1.8, N1 = 39, N2 = 6, TOTAL = N1 + N2, SW = 5.6; // 石段の幅（写真で見た広さに合わせて、PLATEAU の道路面より少し広く）
const treads = [];
{ let z = 0, y = 0;
  for (let i = 1; i <= TOTAL; i++) { const d = i === N1 ? LD : T; y += R; treads.push({ zf: z, zb: z - d, y, zc: z - d / 2, d }); z -= d; } }
const ZEND = treads[TOTAL - 1].zb, YT = treads[TOTAL - 1].y;
function stairY(z) {
  if (z > 0) return 0;
  if (z <= ZEND) return YT;
  for (const t of treads) if (z <= t.zf && z > t.zb) return t.y;
  return YT;
}
// 標高データ（5m メッシュ）を石段・坂上・坂下の実寸に馴染ませる
function fixH(x, z, h) {
  const ax = Math.abs(x);
  if (z >= ZEND && z < 0 && ax <= SW / 2 + 2.6) return Math.min(h, stairY(z) - 0.5);
  if (z >= 0) return lerp(h, 0, (1 - smooth(5, 14, ax)) * (1 - smooth(3, 12, z)));
  if (z < ZEND) return lerp(h, YT, (1 - smooth(5, 14, ax)) * (1 - smooth(2, 10, ZEND - z)));
  return h;
}
// データの座標を石段の中心線に合わせる（PLATEAU の石段の道路面から求めたずれ：横1.8m・約4.3°）
const DX = 1.8, DTH = Math.atan(0.075), DC = Math.cos(DTH), DS = Math.sin(DTH);
const toGame = (x, z) => [(x - DX) * DC - z * DS, (x - DX) * DS + z * DC];
const toData = (x, z) => [x * DC + z * DS + DX, -x * DS + z * DC];
const TN = WJ.terrainNear, TF = WJ.terrainFar;
function fixedGrid(m, raw) {
  const h = new Float32Array(raw.length);
  for (let k = 0; k < m.nz; k++) for (let i = 0; i < m.nx; i++) h[k * m.nx + i] = fixH(...toGame(m.xmin + i * m.step, m.zmin + k * m.step), raw[k * m.nx + i]);
  return h;
}
const tnH = fixedGrid(TN, arr('terrainNear')), tfH = fixedGrid(TF, arr('terrainFar'));
// 地形メッシュと同じ三角形分割で高さを返す
function gridH(m, h, x, z) {
  const fx = clamp((x - m.xmin) / m.step, 0, m.nx - 1.0001), fz = clamp((z - m.zmin) / m.step, 0, m.nz - 1.0001);
  const i = fx | 0, k = fz | 0, u = fx - i, v = fz - k, o = k * m.nx + i;
  const a = h[o], b = h[o + 1], c = h[o + m.nx], d = h[o + m.nx + 1];
  return u + v <= 1 ? a + u * (b - a) + v * (c - a) : d + (1 - u) * (c - d) + (1 - v) * (b - d);
}
const inNear = (x, z) => x >= TN.xmin && x <= TN.xmin + (TN.nx - 1) * TN.step && z >= TN.zmin && z <= TN.zmin + (TN.nz - 1) * TN.step;
function meshH(gx, gz) { const [x, z] = toData(gx, gz); return inNear(x, z) ? gridH(TN, tnH, x, z) : gridH(TF, tfH, x, z) - 0.25; }
// 歩く人の足元（石段の外は道路面）
function groundAt(z) {
  if (z <= 0 && z > ZEND) return stairY(z);
  return meshH(0, z) + 0.05;
}
for (let i = 0; i < TOTAL; i++) {
  const t = treads[i];
  const top = i === N1 - 1 ? M.landing : M.tread;
  const m = new THREE.Mesh(new THREE.BoxGeometry(SW, t.y, t.d), [M.side, M.side, top, M.side, M.riser, M.side]);
  m.position.set(0, t.y / 2, t.zc); m.receiveShadow = true; m.castShadow = true; scene.add(m);
  box(SW, 0.012, 0.05, M.nosing, 0, t.y + 0.006, t.zf - 0.03, scene, false);
}

// 手すり
function railPoints(x, h) {
  const tA = treads[0], tL = treads[N1 - 1], tB = treads[N1], tE = treads[TOTAL - 1];
  return [
    new THREE.Vector3(x, h, 0.45),
    new THREE.Vector3(x, tA.y + h, tA.zf),
    new THREE.Vector3(x, tL.y + h, tL.zf),
    new THREE.Vector3(x, tL.y + h, tB.zf + 0.05),
    new THREE.Vector3(x, tB.y + h, tB.zf),
    new THREE.Vector3(x, tE.y + h, tE.zf),
    new THREE.Vector3(x, tE.y + h, tE.zf - 1.4),
  ];
}
function railYAt(pts, z) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    if (z <= a.z && z >= b.z) return lerp(a.y, b.y, (a.z - z) / (a.z - b.z || 1));
  }
  return pts[pts.length - 1].y;
}
function buildRail(x, withLower) {
  const pts = railPoints(x, 0.85);
  for (let i = 0; i < pts.length - 1; i++) cylBetween(pts[i], pts[i + 1], 0.024, M.rail);
  for (const p of pts) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), M.rail); s.position.copy(p); scene.add(s); }
  if (withLower) { const lo = railPoints(x, 0.42); for (let i = 1; i < lo.length - 2; i++) cylBetween(lo[i], lo[i + 1], 0.016, M.rail); }
  for (let z = 0.45; z >= pts[pts.length - 1].z - 0.01; z -= 1.25) {
    const gy = groundAt(z - 0.01), ry = railYAt(pts, z);
    cylBetween(new THREE.Vector3(x, gy, z), new THREE.Vector3(x, ry, z), 0.022, M.rail);
  }
  const zl = pts[pts.length - 1].z;
  cylBetween(new THREE.Vector3(x, YT, zl), new THREE.Vector3(x, YT + 0.85, zl), 0.022, M.rail);
  return pts;
}
const centerRail = buildRail(0, false);
buildRail(SW / 2 - 0.08, true);
// 上の方は、中央と右の間にもう 1 本（現地写真どおり）
{ const x = SW / 4, pts = railPoints(x, 0.85).filter(p => p.z <= treads[18].zf + 0.01);
  pts.unshift(new THREE.Vector3(x, treads[18].y + 0.85, treads[18].zf));
  for (let i = 0; i < pts.length - 1; i++) cylBetween(pts[i], pts[i + 1], 0.024, M.rail);
  for (let z = treads[18].zf; z >= pts[pts.length - 1].z - 0.01; z -= 1.25) cylBetween(new THREE.Vector3(x, groundAt(z - 0.01), z), new THREE.Vector3(x, railYAt(pts, z), z), 0.022, M.rail); }
buildRail(-SW / 2 + 0.08, true);

/* =========================================================
   石段両脇：右の石垣（奉納提灯）と左の塀
   ========================================================= */
// ワールド座標で UV を決める（どの大きさの面でも模様が実寸で並ぶ）
function worldUV(mat, su, sv) {
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      vec4 wwp = modelMatrix * vec4(position, 1.0);
      vec3 wwn = normalize(mat3(modelMatrix) * normal);
      vec2 wuv = abs(wwn.y) > 0.5 ? wwp.xz : (abs(wwn.x) > 0.5 ? wwp.zy : wwp.xy);
      #ifdef USE_MAP
        vMapUv = wuv / vec2(${su.toFixed(2)}, ${sv.toFixed(2)});
      #endif
    `);
  };
  return mat;
}
// 段鼻を結んだ線（側壁の上端はこの線に平行な斜面になる）
const NOSE = railPoints(0, 0);
function noseY(z) { return z >= NOSE[0].z ? 0 : z <= NOSE[NOSE.length - 1].z ? YT : railYAt(NOSE, z); }
// 石段に沿った斜めの側壁（段々にしない）
function slopeWall(x0, x1, hTop, sideMat, topMat, z0 = 0.7, z1 = ZEND - 0.6) {
  const zs = [z0, ...NOSE.map(p => p.z).filter(z => z < z0 && z > z1), z1];
  const P = [], G0 = [], G1 = [];
  const q = (a, b, c, d, out) => out.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let k = 0; k < zs.length - 1; k++) {
    const za = zs[k], zb = zs[k + 1], ya = noseY(za) + hTop, yb = noseY(zb) + hTop, lo = -0.8;
    q([x0, lo, za], [x0, ya, za], [x0, yb, zb], [x0, lo, zb], G0);
    q([x1, lo, za], [x1, lo, zb], [x1, yb, zb], [x1, ya, za], G0);
    q([x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, yb, zb], G1);
  }
  for (const [z, y] of [[zs[0], noseY(zs[0]) + hTop], [zs[zs.length - 1], noseY(zs[zs.length - 1]) + hTop]])
    q([x0, -0.8, z], [x1, -0.8, z], [x1, y, z], [x0, y, z], G0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...G0, ...G1], 3));
  g.addGroup(0, G0.length / 3, 0); g.addGroup(G0.length / 3, G1.length / 3, 1);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, [sideMat, topMat]); m.castShadow = m.receiveShadow = true; scene.add(m); return m;
}
const curbMat = worldUV(new THREE.MeshStandardMaterial({ map: parapetTex, side: THREE.DoubleSide, roughness: 0.9 }), 1.2, 1.2);
const stoneMat2 = worldUV(new THREE.MeshStandardMaterial({ map: stoneTex, side: THREE.DoubleSide, roughness: 0.95 }), 4, 4);
const concMat2 = worldUV(new THREE.MeshStandardMaterial({ map: sideTex, color: 0xd6d4cf, side: THREE.DoubleSide, roughness: 0.95 }), 3, 3);
const mossMat = worldUV(new THREE.MeshStandardMaterial({ map: gravelTex, color: 0x8fa07a, side: THREE.DoubleSide, roughness: 1 }), 6, 6);
// 右側（写真どおり）：手前は石段に沿って斜めに上がるコンクリートの擁壁、その奥に一段高い割石の石垣。
// 石垣の上は植え込みと金属の柵、坂の上の方には奉納提灯の棚
const rockMat = worldUV(new THREE.MeshStandardMaterial({ map: rockTex, color: 0x8a8a86, side: THREE.DoubleSide, roughness: 1 }), 3.2, 3.2);
const smoothConc = worldUV(new THREE.MeshStandardMaterial({ map: sideTex, color: 0xb9b8b2, side: THREE.DoubleSide, roughness: 0.85 }), 4, 4);
const CONC_TOP = 1.1, CONC_X1 = SW / 2 + 0.75, RIGHT_TOP = 2.7, RIGHT_X1 = SW / 2 + 3.2;
for (const sd of [-1, 1]) slopeWall(sd * SW / 2, sd * (SW / 2 + 0.22), 0.14, curbMat, curbMat);
slopeWall(SW / 2 + 0.22, CONC_X1, CONC_TOP, smoothConc, smoothConc);      // 右手前：コンクリートの擁壁
slopeWall(CONC_X1, RIGHT_X1, RIGHT_TOP, rockMat, mossMat);                 // 右奥：割石の石垣（上は植え込み）
// 擁壁の途中のコンクリートの張り出し（上面は石段と同じ傾き）
{ const za = treads[13].zf, zb = treads[19].zb;
  slopeWall(SW / 2 + 0.22, CONC_X1 + 0.15, 2.1, smoothConc, smoothConc, za, zb); }
// 石垣の上の金属の柵（石段に沿って斜め）
{ const x = CONC_X1 + 0.12, pts = railPoints(x, RIGHT_TOP + 1.0), lo = railPoints(x, RIGHT_TOP + 0.5);
  for (let i = 0; i < pts.length - 1; i++) { cylBetween(pts[i], pts[i + 1], 0.018, M.steel); cylBetween(lo[i], lo[i + 1], 0.014, M.steel); }
  for (let z = 0.4; z > ZEND; z -= 1.4) cylBetween(new THREE.Vector3(x, noseY(z) + RIGHT_TOP, z), new THREE.Vector3(x, noseY(z) + RIGHT_TOP + 1.0, z), 0.016, M.steel); }
slopeWall(-SW / 2 - 0.22, -SW / 2 - 0.5, 1.15, concMat2, concMat2);          // 左：コンクリートの塀
// 左の上の方：建物の土台の、背の高いコンクリートの壁（坂の上から見下ろすと右手にそびえる）
slopeWall(-SW / 2 - 0.5, -SW / 2 - 1.6, 4.6, smoothConc, smoothConc, treads[24].zf, ZEND - 0.6);
/* =========================================================
   地形・建物・道路（実データ）
   ========================================================= */
const groundTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#7b786f'; g.fillRect(0, 0, w, h);
  blotch(g, w, h, 40, 'rgba(70,95,50,.22)', 90); blotch(g, w, h, 30, 'rgba(30,30,30,.12)', 70);
  speckle(g, w, h, 20000, 0.35);
});
const roadTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#56575b'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 30000, 0.5, 20, 160);
  blotch(g, w, h, 30, 'rgba(20,20,25,.18)', 80);
  blotch(g, w, h, 12, 'rgba(120,120,115,.12)', 60);
});
function terrainMesh(m, h, skip, yOff) {
  const n = m.nx * m.nz, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  for (let k = 0; k < m.nz; k++) for (let i = 0; i < m.nx; i++) {
    const o = k * m.nx + i, x = m.xmin + i * m.step, z = m.zmin + k * m.step;
    pos[o * 3] = x; pos[o * 3 + 1] = h[o] + yOff; pos[o * 3 + 2] = z; uv[o * 2] = x / 10; uv[o * 2 + 1] = z / 10;
  }
  const idx = [];
  for (let k = 0; k < m.nz - 1; k++) for (let i = 0; i < m.nx - 1; i++) {
    const x0 = m.xmin + i * m.step, z0 = m.zmin + k * m.step;
    if (skip && skip(x0, z0, x0 + m.step, z0 + m.step)) continue;
    const a = k * m.nx + i, b = a + 1, c = a + m.nx, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1 }));
  mesh.receiveShadow = true; mesh.position.x = -DX;
  const grp = new THREE.Group(); grp.rotation.y = -DTH; grp.add(mesh); scene.add(grp); return mesh;
}
terrainMesh(TN, tnH, null, 0);
{ const nx1 = TN.xmin + (TN.nx - 1) * TN.step, nz1 = TN.zmin + (TN.nz - 1) * TN.step;
  terrainMesh(TF, tfH, (x0, z0, x1, z1) => x0 >= TN.xmin && x1 <= nx1 && z0 >= TN.zmin && z1 <= nz1, -0.25); }

// 建物（PLATEAU LOD1）
// 2m 格子 → 足元を占める三角形（植栽・電柱などの配置判定用）
function triGrid() {
  const map = new Map();
  const add = (ax, az, bx, bz, cx, cz) => {
    if (Math.max(Math.abs(ax), Math.abs(az)) > 160) return;
    for (let gx = Math.floor(Math.min(ax, bx, cx) / 2); gx <= Math.floor(Math.max(ax, bx, cx) / 2); gx++)
      for (let gz = Math.floor(Math.min(az, bz, cz) / 2); gz <= Math.floor(Math.max(az, bz, cz) / 2); gz++) {
        const k = gx * 100000 + gz; if (!map.has(k)) map.set(k, []); map.get(k).push([ax, az, bx, bz, cx, cz]);
      }
  };
  return { map, add, has: (x, z) => hitTri(map, x, z) };
}
const OCC = triGrid(), ROAD = triGrid();
const occAdd = OCC.add, roadAdd = ROAD.add, occupied = OCC.has, onRoad = ROAD.has;
function hitTri(map, x, z) {
  const l = map.get(Math.floor(x / 2) * 100000 + Math.floor(z / 2)); if (!l) return false;
  for (const [ax, az, bx, bz, cx, cz] of l) {
    const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (!d) continue;
    const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
    if (u >= 0 && v >= 0 && u + v <= 1) return true;
  }
  return false;
}
function cityMat(f) {
  const m = new THREE.MeshStandardMaterial({ map: f.map, emissiveMap: f.emissive, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.85, vertexColors: true, flatShading: true });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCityW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvCityW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCityW;')
      .replace('#include <map_fragment>', `
        vec3 cfn = normalize(cross(dFdx(vCityW), dFdy(vCityW)));
        bool croof = abs(cfn.y) > 0.6;
        vec2 cuv = croof ? vec2(0.02, 0.98) : (abs(cfn.x) > abs(cfn.z) ? vCityW.zy : vCityW.xy) / vec2(9.0, 12.0);
        diffuseColor *= texture2D(map, cuv);
        if (croof) diffuseColor.rgb *= 0.72;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= croof ? vec3(0.0) : texture2D(emissiveMap, cuv).rgb;');
  };
  windowMats.push(m); return m;
}
// 坂の上から道の先に見える、三角帽子（とんがり屋根）の建物。PLATEAU では平らな箱なので、写真に合わせて作り直す
const TOWER = { x: 26.95, z: 320.33, ang: 82.1 * Math.PI / 180, L: 20.1, W: 10.75, y0: 12.5, y1: 45.7 };
function inTower(pos, i) {
  const dx = pos[i * 3] - TOWER.x, dz = pos[i * 3 + 2] - TOWER.z;
  return Math.hypot(dx, dz) < 12.5 && pos[i * 3 + 1] > TOWER.y0 - 1;
}
{
  const T = TOWER, g = new THREE.Group();
  g.position.set(T.x, 0, T.z); g.rotation.y = -T.ang; scene.add(g);
  const f = facade('#e8c04a', 1);
  const wallTex = f.map.clone(); wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping; wallTex.repeat.set(2, 2.6); wallTex.needsUpdate = true;
  const lit = f.emissive.clone(); lit.wrapS = lit.wrapT = THREE.RepeatWrapping; lit.repeat.copy(wallTex.repeat); lit.needsUpdate = true;
  const wall = new THREE.MeshStandardMaterial({ map: wallTex, emissiveMap: lit, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.85 }); windowMats.push(wall);
  const plain = new THREE.MeshStandardMaterial({ color: 0xe2b840, roughness: 0.85 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x6a2616, roughness: 0.8, flatShading: true });
  const signTex2 = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#f6f4ee'; c.fillRect(0, 0, w, h); c.fillStyle = '#8a7a50'; c.font = 'bold 30px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('MANSION', w / 2, h / 2); });
  const sign = new THREE.MeshStandardMaterial({ map: signTex2, roughness: 0.7 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const yb = T.y0, yTop = T.y1 - 3;                // 本体の上端
  add(new THREE.BoxGeometry(T.L, yTop - yb, T.W), [wall, wall, plain, plain, wall, wall], 0, (yb + yTop) / 2, 0);
  // 道の側（坂の上から見える正面）の端に、細い塔屋とその上の四角錐の屋根
  const S = 8.2, tx = -T.L / 2 + S / 2 + 0.3, h1 = 4.6;
  add(new THREE.BoxGeometry(S, h1, S), plain, tx, yTop + h1 / 2, 0);
  add(new THREE.BoxGeometry(0.06, 2.0, S * 0.8), sign, tx - S / 2 - 0.04, yTop + h1 * 0.55, 0); // 正面の白い看板
  add(new THREE.BoxGeometry(S + 0.8, 0.35, S + 0.8), plain, tx, yTop + h1 + 0.17, 0);            // 軒
  const cone = add(new THREE.ConeGeometry((S + 0.6) * Math.SQRT1_2, 6.2, 4), roof, tx, yTop + h1 + 0.35 + 3.1, 0);
  cone.rotation.y = Math.PI / 4;
}
{
  const q = arr('bldPos'), mm = WJ.bldPos, nV = mm.shape[0];
  const pos = new Float32Array(nV * 3);
  for (let i = 0; i < nV * 3; i++) { const c = i % 3; pos[i] = mm.min[c] + q[i] * mm.scale[c]; }
  for (let i = 0; i < nV; i++) { const [x, z] = toGame(pos[i * 3], pos[i * 3 + 2]); pos[i * 3] = x; pos[i * 3 + 2] = z; }
  const idx = arr('bldIdx'), cat = arr('bldCat');
  // 頂点のつながりから建物ごとの色味を決める
  const par = new Int32Array(nV); for (let i = 0; i < nV; i++) par[i] = i;
  const find = a => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  for (let t = 0; t < idx.length; t += 3) { const a = find(idx[t]), b = find(idx[t + 1]); if (b !== a) par[b] = a; const c = find(idx[t + 2]); if (c !== a) par[c] = a; }
  const PAINT = [0xf6e7b8, 0xd9866a, 0xb5654c, 0x9cc9ea, 0xa8dcc6, 0xf3ad9c, 0xf5e08a, 0xc4b4e4, 0xe6cfa6, 0x6fb3b0,
    0xf4f2ec, 0xf0f0ea, 0xcfd4da, 0xe9a35f, 0x8fb2d8, 0xf7c9d4, 0xb9d98f, 0x8a6a58].map(c => { const k = new THREE.Color(c), h = {}; k.getHSL(h); return h.s > 0.2 ? k.offsetHSL(0, 0.18, -0.06) : k; });
  const col = new Uint8Array(nV * 3), cc = new THREE.Color();
  for (let i = 0; i < nV; i++) {
    const r = find(i), hsh = (r * 2654435761) >>> 0;
    // 建物ごとにカラフルな外壁（手前も奥も。白・グレーも少し混ぜる）
    cc.copy(PAINT[hsh % PAINT.length]).multiplyScalar(0.92 + (hsh >>> 8) % 16 / 100);
    col[i * 3] = Math.min(255, cc.r * 255); col[i * 3 + 1] = Math.min(255, cc.g * 255); col[i * 3 + 2] = Math.min(255, cc.b * 255);
  }
  // 用途ごとに外観（窓の並び）を分ける：戸建て・集合住宅・ビル
  const grp = c => c === 1 || c === 2 ? 1 : c >= 3 && c <= 5 ? 2 : 0;
  const lists = [[], [], []];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    if (inTower(pos, a) && inTower(pos, b) && inTower(pos, c)) continue; // 三角帽子の建物は別に作る
    lists[grp(cat[a])].push(a, b, c);
    const nyA = pos[b * 3 + 1] - pos[a * 3 + 1], nyB = pos[c * 3 + 1] - pos[a * 3 + 1];
    if (Math.abs(nyA) < 0.05 && Math.abs(nyB) < 0.05) occAdd(pos[a * 3], pos[a * 3 + 2], pos[b * 3], pos[b * 3 + 2], pos[c * 3], pos[c * 3 + 2]);
  }
  const all = new Uint32Array(idx.length); let o = 0;
  const g = new THREE.BufferGeometry();
  lists.forEach((l, i) => { all.set(l, o); g.addGroup(o, l.length, i); o += l.length; });
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
  g.setIndex(new THREE.BufferAttribute(all, 1)); g.computeVertexNormals(); g.computeBoundingSphere();
  const mats = [facade('#f1eee8', 2), facade('#eeece6', 1), facade('#e6e8ea', 0)].map(cityMat);
  const mesh = new THREE.Mesh(g, mats); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
}

// 道路面（PLATEAU 交通モデル）：地形に沿うよう細かく分割して貼る
{
  const rp = arr('roadPos'), ri = arr('roadIdx');
  const P = [], I = [];
  const vert = (x, z) => { const far = Math.hypot(x, z) > 160; P.push(x, meshH(x, z) + (far ? 0.12 : 0.04), z); return P.length / 3 - 1; };
  function tri(a, b, c, depth) {
    const lab = Math.hypot(a[0] - b[0], a[1] - b[1]), lbc = Math.hypot(b[0] - c[0], b[1] - c[1]), lca = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const d = Math.hypot((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3), lim = d < 120 ? 2.5 : d < 300 ? 7 : 1e9;
    const L = Math.max(lab, lbc, lca);
    if (L <= lim || depth > 9) {
      const cx = (a[0] + b[0] + c[0]) / 3, cz = (a[1] + b[1] + c[1]) / 3;
      if (Math.abs(cx) < SW / 2 + 0.6 && cz < 0.1 && cz > ZEND - 0.3) return; // 石段の上は描かない
      I.push(vert(...a), vert(...b), vert(...c)); return;
    }
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    if (L === lab) { const m = mid(a, b); tri(a, m, c, depth + 1); tri(m, b, c, depth + 1); }
    else if (L === lbc) { const m = mid(b, c); tri(a, b, m, depth + 1); tri(a, m, c, depth + 1); }
    else { const m = mid(c, a); tri(a, b, m, depth + 1); tri(m, b, c, depth + 1); }
  }
  for (let t = 0; t < ri.length; t += 3) {
    const v = k => toGame(rp[ri[t + k] * 3], rp[ri[t + k] * 3 + 2]);
    const a = v(0), b = v(1), c = v(2);
    occAdd(a[0], a[1], b[0], b[1], c[0], c[1]); roadAdd(a[0], a[1], b[0], b[1], c[0], c[1]);
    tri(a, b, c, 0);
  }
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(P), uv = new Float32Array(P.length / 3 * 2);
  for (let i = 0; i < P.length / 3; i++) { uv[i * 2] = P[i * 3] / 6; uv[i * 2 + 1] = P[i * 3 + 2] / 6; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(I); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  mesh.receiveShadow = true; scene.add(mesh);
}
/* =========================================================
   電柱と電線（坂下の道の両端に沿って）
   ========================================================= */
const poles = [];
function utilityPole(x, z, s) {
  const gy = meshH(x, z);
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 10, 10), M.pole);
  p.position.set(x, gy + 5, z); p.castShadow = true; scene.add(p);
  box(1.4, 0.08, 0.08, M.steel, x, gy + 9.2, z);
  box(1.0, 0.08, 0.08, M.steel, x, gy + 8.4, z);
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.8, 10), M.steel); tr.position.set(x + s * 0.4, gy + 7.4, z); scene.add(tr);
  // 街灯（道の内側へ）
  cylBetween(new THREE.Vector3(x, gy + 5.6, z), new THREE.Vector3(x - s * 1.2, gy + 6.0, z), 0.04, M.steel);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d8, emissiveIntensity: 0 }));
  lamp.position.set(x - s * 1.3, gy + 5.95, z); scene.add(lamp); windowMats.push(lamp.material);
  poles.push({ x, z, gy, s });
}
// 実際の道路の縁（PLATEAU 道路面）に沿って立てる
function roadEdge(z, sd) { let x = 0; while (Math.abs(x) < 9 && onRoad(x + sd * 0.2, z)) x += sd * 0.1; return x; }
utilityPole(-SW / 2 - 0.7, 0.9, -1); utilityPole(RIGHT_X1 - 0.2, 0.9, 1);
for (const [z, sd] of [[8, 1], [12, -1], [21, 1], [29, -1], [38, 1], [44, -1]]) {
  const e = roadEdge(z, sd); if (Math.abs(e) < 0.5 || Math.abs(e) >= 9) continue;
  utilityPole(e - sd * 0.25, z, sd);
}
for (const s of [-1, 1]) {
  const row = poles.filter(p => p.s === s && p.z > 2).sort((a, b) => a.z - b.z);
  for (let i = 0; i < row.length - 1; i++) for (const [h, dx] of [[9.2, 0.6], [9.2, -0.6], [8.4, 0.4]]) {
    const a = row[i], b = row[i + 1];
    wire(new THREE.Vector3(a.x + dx, a.gy + h, a.z), new THREE.Vector3(b.x + dx, b.gy + h, b.z), 0.5);
  }
}
// 石段の下を横切る電線
{ const L = poles[0], Rr = poles[1], gL = L.gy, gR = Rr.gy;
  const nl = poles.find(p => p.s < 0 && p.z > 2), nr = poles.find(p => p.s > 0 && p.z > 2);
  wire(new THREE.Vector3(L.x, gL + 9.2, L.z), new THREE.Vector3(Rr.x, gR + 9.2, Rr.z), 0.15);
  wire(new THREE.Vector3(L.x, gL + 9.0, L.z), new THREE.Vector3(12, meshH(12, -8) + 9, -8), 0.6);
  wire(new THREE.Vector3(Rr.x, gR + 8.4, Rr.z), new THREE.Vector3(-14, meshH(-14, -6) + 9, -6), 0.7);
  if (nl) wire(new THREE.Vector3(L.x, gL + 8.4, L.z), new THREE.Vector3(nl.x, nl.gy + 8.4, nl.z), 0.2);
  if (nr) wire(new THREE.Vector3(Rr.x, gR + 9.2, Rr.z), new THREE.Vector3(nr.x, nr.gy + 9.2, nr.z), 0.1); }
/* =========================================================
   献燈提灯
   ========================================================= */
const lanternGeo = (() => {
  const pts = []; for (let i = 0; i <= 16; i++) { const a = -Math.PI / 2 + Math.PI * i / 16; pts.push(new THREE.Vector2(Math.max(0.12, Math.cos(a) * 0.22), Math.sin(a) * 0.32)); }
  return new THREE.LatheGeometry(pts, 24);
})();
function chochin(x, y, z, s = 1) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(lanternGeo, M.lantern); body.castShadow = true; g.add(body);
  for (const yy of [0.33, -0.33]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 16), M.black); c.position.y = yy; g.add(c); }
  g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.y = Math.PI / 2; scene.add(g);
  return g;
}
const swingLanterns = [];
// （石段の中に提灯の竿は立っていない：現地写真どおり）
// 坂上のゲート（看板）
{
  const z = ZEND + 0.15;
  for (const s of [-1, 1]) cylBetween(new THREE.Vector3(s * (SW / 2 + 0.2), YT, z), new THREE.Vector3(s * (SW / 2 + 0.2), YT + 5.2, z), 0.07, M.steel);
  // 現地写真どおり：石段の上をまたぐ鉄の枠に、奉納提灯を 2 段吊るす
  for (const h of [3.0, 3.95, 5.0]) box(SW + 0.5, 0.08, 0.08, M.steel, 0, YT + h, z);
  for (const h of [3.45, 4.45]) for (let i = 0; i < 9; i++) {
    const x = -SW / 2 + 0.55 + i * (SW - 1.1) / 8;
    swingLanterns.push(chochin(x, YT + h, z + 0.05, 0.62));
  }
}
// 石垣の上の奉納提灯の棚（坂の上の方。金属の枠に何段も吊るす）
{
  const sGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.4, 16, 1, true);
  const list = [], xr = CONC_X1 + 0.55, zA = treads[16].zf, zB = ZEND + 0.3;
  for (let z = zA; z > zB; z -= 0.42) for (const h of [0.75, 1.3, 1.85, 2.4]) list.push(new THREE.Vector3(xr, noseY(z) + RIGHT_TOP + h, z));
  const im = new THREE.InstancedMesh(sGeo, M.smallLantern, list.length);
  const o = new THREE.Object3D();
  list.forEach((p, i) => { o.position.copy(p); o.rotation.y = Math.PI / 2; o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  im.castShadow = true; scene.add(im);
  for (let z = zA; z >= zB - 0.01; z -= 2.2) cylBetween(new THREE.Vector3(xr + 0.25, noseY(z) + RIGHT_TOP, z), new THREE.Vector3(xr + 0.25, noseY(z) + RIGHT_TOP + 2.9, z), 0.03, M.steel);
  for (const h of [1.0, 1.55, 2.1, 2.65]) cylBetween(new THREE.Vector3(xr + 0.12, noseY(zA) + RIGHT_TOP + h, zA), new THREE.Vector3(xr + 0.12, noseY(zB) + RIGHT_TOP + h, zB), 0.018, M.steel);
}

/* =========================================================
   木々（建物・道路を避けて配置）
   ========================================================= */
const leafGeo = new THREE.IcosahedronGeometry(1, 1);
{ const p = leafGeo.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.85 + Math.random() * 0.3; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } leafGeo.computeVertexNormals(); }
function tree(x, z, s = 1, y = null) {
  const gy = y ?? meshH(x, z);
  const g = new THREE.Group(); g.position.set(x, gy, z); g.scale.setScalar(s);
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 3.4, 8), M.trunk); tr.position.y = 1.7; tr.castShadow = true; g.add(tr);
  const n = 7 + (srand() * 5 | 0);
  for (let i = 0; i < n; i++) {
    const l = new THREE.Mesh(leafGeo, M.leaves[(srand() * 4) | 0]);
    l.position.set(sr(-1.3, 1.3), 3.4 + sr(0, 2.2), sr(-1.3, 1.3)); l.scale.setScalar(sr(0.9, 1.5));
    l.rotation.set(sr(0, 3), sr(0, 3), 0); l.castShadow = true; l.receiveShadow = true; g.add(l);
  }
  scene.add(g); return g;
}
const freeAt = (x, z, r = 1.6) => !occupied(x, z) && !occupied(x + r, z) && !occupied(x - r, z) && !occupied(x, z + r) && !occupied(x, z - r)
  && !(x > -SW / 2 - 1.5 && x < RIGHT_X1 + 0.5 && z < 3 && z > ZEND - 2);
// 石垣の上・坂の周り
for (let i = 0, n = 0; i < 400 && n < 16; i++) {
  const x = sr(-40, 40), z = sr(-45, 30);
  if (freeAt(x, z)) { tree(x, z, sr(0.8, 1.3)); n++; }
}
for (let i = 2; i < TOTAL; i += 7) { const t = treads[i], x = SW / 2 + 2.3 + sr(0, 0.6); if (i < 16 && !occupied(x, t.zc)) tree(x, t.zc, sr(0.8, 1.1), noseY(t.zc) + RIGHT_TOP - 0.05); }
// 須賀神社の境内の杜（坂上を右へ）
for (let i = 0, n = 0; i < 300 && n < 18; i++) {
  const x = 94 + sr(-28, 28), z = -13 + sr(-28, 28);
  if (freeAt(x, z)) { tree(x, z, sr(1.3, 2.0)); n++; }
}
// 遠くの街路樹（インスタンス）
{
  const tgeo = new THREE.IcosahedronGeometry(1, 0), list = [];
  for (let k = 0; k < 3000 && list.length < 700; k++) {
    const x = sr(-150, 150), z = sr(-150, 420);
    if (Math.hypot(x, z) < 35 || !freeAt(x, z, 2)) continue;
    list.push({ x, z, s: sr(1.8, 3.4) });
  }
  const tim = new THREE.InstancedMesh(tgeo, new THREE.MeshStandardMaterial({ roughness: 0.95, color: 0xffffff }), list.length);
  const o = new THREE.Object3D(), col = new THREE.Color();
  list.forEach((t, i) => { o.position.set(t.x, meshH(t.x, t.z) + t.s * 1.2, t.z); o.scale.set(t.s, t.s * 1.1, t.s); o.updateMatrix(); tim.setMatrixAt(i, o.matrix); col.set(M.leaves[i % 4].color); tim.setColorAt(i, col); });
  tim.castShadow = true; scene.add(tim);
}
/* =========================================================
   空・光
   ========================================================= */
const sky = new Sky(); sky.scale.setScalar(12000); scene.add(sky);
const U = sky.material.uniforms;
U.turbidity.value = 6; U.rayleigh.value = 1.6; U.mieCoefficient.value = 0.004; U.mieDirectionalG.value = 0.8;
if (U.cloudCoverage) { U.cloudCoverage.value = 0.5; U.cloudDensity.value = 0.55; }
const envScene = new THREE.Scene(); const envSky = new Sky(); envSky.material = sky.material; envSky.scale.setScalar(12000); envScene.add(envSky);
const pmrem = new THREE.PMREMGenerator(renderer);
let envRT = null;

const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 200 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(sun); scene.add(sun.target);
const moon = new THREE.DirectionalLight(0x8fa8ff, 0); moon.position.set(-40, 80, -30); scene.add(moon);
const hemi = new THREE.HemisphereLight(0xbcd4ff, 0x5a5048, 0.6); scene.add(hemi);
const nightLights = [];
for (const [x, y, z, c, d] of [[0, treads[6].y + 3.2, treads[6].zc, 0xffb060, 9], [0, treads[28].y + 3.2, treads[28].zc, 0xffb060, 9], [-2.0, 5.9, 1.0, 0xfff0d8, 14], [0, YT + 3, ZEND - 6, 0xfff0d8, 14]]) {
  const l = new THREE.PointLight(c, 0, d, 1.6); l.position.set(x, y, z); scene.add(l); nightLights.push(l);
}
// 星
const stars = new THREE.Points(
  new THREE.BufferGeometry().setFromPoints(Array.from({ length: 900 }, () => new THREE.Vector3().setFromSphericalCoords(5500, Math.random() * 1.35, Math.random() * Math.PI * 2))),
  new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false }));
scene.add(stars);

const fogDay = new THREE.Color(0xc6d3e0), fogSet = new THREE.Color(0xd9a588), fogNight = new THREE.Color(0x10141f);
const sunWarm = new THREE.Color(0xff9a50), sunWhite = new THREE.Color(0xfff4e4);
let todNow = -1, envDirty = 0, lightsOn = 0;
// プレイしている時刻（端末の時計）。Web 版では ?hour=18.5 のように指定して撮影・確認ができる（アプリ用のファイルからは取り除く）
let HOUR_OVERRIDE = NaN;
HOUR_OVERRIDE = parseFloat(new URLSearchParams(location.search).get('hour')); // @web-only
function clockHour() { if (!isNaN(HOUR_OVERRIDE)) return HOUR_OVERRIDE; const d = new Date(); return d.getHours() + d.getMinutes() / 60; }
function timeLabel(h) { return t(h >= 5 && h < 10 ? 'tod.morning' : h >= 10 && h < 16 ? 'tod.day' : h >= 16 && h < 19 ? 'tod.evening' : 'tod.night'); }
// 時刻 → 太陽の高度・方位（東京のおおよその動き：6時に東から昇り、18時に西へ沈む）
function sunAt(h) {
  const day = (h - 6) / 12;
  const elev = day >= 0 && day <= 1 ? 55 * Math.sin(Math.PI * day) : -28 * Math.sin(Math.PI * (((h - 18) % 24 + 24) % 24) / 12);
  const b = THREE.MathUtils.degToRad(90 + (h - 6) * 15);
  // 方位（北から時計回り）→ ゲームの座標（-Z が坂の上 = 方位 215°）
  const e = Math.sin(b), n = Math.cos(b);
  const x = e * -0.814 + n * 0.580, z = e * 0.580 + n * 0.814;
  return { elev, az: Math.atan2(x, z) };
}
const fogMorning = new THREE.Color(0xe3d3cc), skyNight = new THREE.Color(0x30406a);
function setTime(h) {
  if (Math.abs(h - todNow) < 0.01) return; todNow = h;
  const { elev, az } = sunAt(h);
  const sp = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - Math.max(elev, -10)), az);
  U.sunPosition.value.copy(sp);
  const night = 1 - smooth(-8, 2, elev);
  lightsOn = 1 - smooth(-1, 9, elev);
  const morning = h < 12;
  sun.intensity = smooth(-1, 7, elev) * (morning ? 2.9 : 3.2);
  sun.color.copy(sunWarm).lerp(sunWhite, smooth(3, 28, elev));
  if (morning) sun.color.lerp(new THREE.Color(0xffd8c0), 0.35 * (1 - smooth(5, 25, elev)));
  sun.userData.dir = sp;
  moon.intensity = night * 0.5;
  hemi.intensity = 0.55 * (1 - night) + 0.14;
  hemi.color.set(0xbcd4ff).lerp(skyNight, night);
  hemi.groundColor.set(0x5a5048).lerp(new THREE.Color(0x0c0c14), night);
  const fc = fogDay.clone().lerp(morning ? fogMorning : fogSet, 1 - smooth(4, 28, elev)).lerp(fogNight, night);
  // 雨：日差しを弱め、空を雲で覆い、遠くを灰色にかすませる
  const rk = WX.rainK;
  sun.intensity *= 1 - 0.85 * rk; hemi.intensity *= 1 - 0.35 * rk;
  fc.lerp(fogRain.clone().multiplyScalar(1 - 0.85 * night), rk * 0.8);
  scene.fog.color.copy(fc); scene.fog.near = lerp(180, 25, rk); scene.fog.far = lerp(3400, 650, rk);
  if (U.cloudCoverage) { U.cloudCoverage.value = lerp(0.5, 0.97, rk); U.cloudDensity.value = lerp(0.55, 0.95, rk); }
  if (U.showSunDisc) U.showSunDisc.value = 1 - rk;
  U.turbidity.value = lerp(6, 12, rk);
  WX.sunElev = elev;
  renderer.toneMappingExposure = lerp(0.58, 0.78, night) * (1 - 0.22 * WX.rainK);
  M.lantern.emissiveIntensity = 0.05 + lightsOn * 2.0;
  M.smallLantern.emissiveIntensity = 0.05 + lightsOn * 1.8;
  windowMats.forEach(m => m.emissiveIntensity = lightsOn * 1.3);
  nightLights.forEach(l => l.intensity = lightsOn * 6);
  stars.material.opacity = (1 - smooth(-14, -5, elev)) * (1 - WX.rainK);
  scene.environmentIntensity = lerp(1, 0.15, night) * (1 - 0.4 * WX.rainK);
  setCelLight(sp.y > 0 ? sp : new THREE.Vector3(-0.3, 0.8, -0.4), elev, morning);
  envDirty = 1;
}
/* ---------- 天気：ときどき雨、雨上がりには虹 ---------- */
const fogRain = new THREE.Color(0x8d949c);
const WX = { kind: 'clear', rainK: 0, wetK: 0, bowK: 0, sunElev: 30 };
let WX_OVERRIDE = null;
WX_OVERRIDE = new URLSearchParams(location.search).get('weather'); // Web 版だけ ?weather=rain / rainbow / clear で試せる @web-only
function pickWeather() {
  const r = Math.random(), day = sunAt(clockHour()).elev > 4;
  WX.kind = ['clear', 'rain', 'rainbow'].includes(WX_OVERRIDE) ? WX_OVERRIDE : r < 0.2 ? 'rain' : r < 0.35 && day ? 'rainbow' : 'clear';
  if (WX.kind === 'rainbow' && !day) WX.kind = 'rain';
}
// 雨粒（カメラのまわりだけに降らせる）
const RAIN_N = 1400, RAIN_BOX = [26, 16, 26];
const rainPos = new Float32Array(RAIN_N * 6);
for (let i = 0; i < RAIN_N; i++) { rainPos[i * 6] = (Math.random() - 0.5) * RAIN_BOX[0]; rainPos[i * 6 + 1] = Math.random() * RAIN_BOX[1]; rainPos[i * 6 + 2] = (Math.random() - 0.5) * RAIN_BOX[2]; }
const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainMat = new THREE.LineBasicMaterial({ color: 0xe8eef5, transparent: true, opacity: 0, depthWrite: false });
const rain = new THREE.LineSegments(rainGeo, rainMat); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
// 虹（太陽と反対側の空に、角度 約 41° の円弧。遠くに置いた板に描き、カメラに付いて動かす）
const BOW_D = 3000, BOW_HALF = BOW_D * Math.tan(THREE.MathUtils.degToRad(52));
const bowMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
  uniforms: { k: { value: 0 } },
  vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float k; varying vec2 vP;
    vec3 hue(float h){ return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
    void main(){
      float a = degrees(atan(length(vP), ${BOW_D.toFixed(1)}));
      float u = (a - 39.6) / 3.0;                       // 0 = 内側（紫）… 1 = 外側（赤）
      float band = smoothstep(0.0, 0.18, u) * (1.0 - smoothstep(0.82, 1.0, u));
      float second = smoothstep(0.0, 0.2, (a - 50.0) / 3.0) * (1.0 - smoothstep(0.8, 1.0, (a - 50.0) / 3.0)) * 0.25; // うっすら副虹
      vec3 c = hue(0.78 * (1.0 - clamp(u, 0.0, 1.0))) * band + hue(0.78 * clamp((a - 50.0) / 3.0, 0.0, 1.0)) * second;
      float inner = (1.0 - smoothstep(0.0, 0.3, u)) * step(a, 39.6) * 0.0;
      gl_FragColor = vec4(c * 0.55 * k, 1.0);
    }`,
});
const bow = new THREE.Mesh(new THREE.PlaneGeometry(BOW_HALF * 2, BOW_HALF * 2), bowMat); bow.frustumCulled = false; bow.visible = false; bow.renderOrder = -1; scene.add(bow);
const BOW_DIR = new THREE.Vector3(0.15, 0, 1).normalize(); // 坂の下へ続く道の先（北東の空）に架かる
function updateWeather(dt) {
  const go = (v, to, sp) => v + clamp(to - v, -sp * dt, sp * dt);
  const rainy = WX.kind === 'rain', after = WX.kind === 'rainbow';
  const rk = go(WX.rainK, rainy ? 1 : 0, 0.5), wk = go(WX.wetK, rainy || after ? 1 : 0, 0.5);
  const bk = go(WX.bowK, after && WX.sunElev > 2 ? 1 : 0, 0.25);
  if (rk !== WX.rainK) { WX.rainK = rk; todNow = -1; }
  if (wk !== WX.wetK) { WX.wetK = wk; for (const m of [M.tread, M.landing, M.riser]) { m.roughness = lerp(0.92, 0.38, wk); m.color.setScalar(lerp(1, 0.6, wk)); } }
  WX.bowK = bk;
  // 雨粒
  rain.visible = rk > 0.01; rainMat.opacity = 0.75 * rk;
  if (rain.visible) {
    const c = camera.position, fall = 15 * dt, drift = 1.6 * dt;
    for (let i = 0; i < RAIN_N; i++) {
      const o = i * 6; let x = rainPos[o], y = rainPos[o + 1] - fall, z = rainPos[o + 2] + drift;
      if (y < 0) { y += RAIN_BOX[1]; x = (Math.random() - 0.5) * RAIN_BOX[0]; z = (Math.random() - 0.5) * RAIN_BOX[2]; }
      if (z > RAIN_BOX[2] / 2) z -= RAIN_BOX[2];
      rainPos[o] = x; rainPos[o + 1] = y; rainPos[o + 2] = z;
      rainPos[o + 3] = x - 0.04; rainPos[o + 4] = y + 0.55; rainPos[o + 5] = z - 0.06;
    }
    rain.position.set(c.x, c.y - RAIN_BOX[1] * 0.55, c.z);
    rainGeo.attributes.position.needsUpdate = true;
  }
  // 虹：中心は太陽と反対側（地平線の下、太陽の高さぶん）
  bow.visible = bk > 0.01; bowMat.uniforms.k.value = bk;
  if (bow.visible) {
    const e = -THREE.MathUtils.degToRad(clamp(WX.sunElev, 2, 38));
    const d = new THREE.Vector3(BOW_DIR.x * Math.cos(e), Math.sin(e), BOW_DIR.z * Math.cos(e));
    bow.position.copy(camera.position).addScaledVector(d, BOW_D); bow.lookAt(camera.position);
  }
  setRain(rk);
  for (const a of npcs) if (a.p.umbrella) a.p.umbrella.visible = rk > 0.3;
  if (boy.umbrella) boy.umbrella.visible = rk > 0.3;
}
// 傘（雨の日は通りすがりの人と主人公が差す）
const UMB_COLORS = [0xe86a8a, 0x6aa8e8, 0xf2f2f2, 0x7fc8a0, 0xf0c050, 0x9a86d8, 0x30343c];
let umbN = 0;
function addUmbrella(p, color = UMB_COLORS[umbN++ % UMB_COLORS.length]) {
  const g = new THREE.Group();
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.3, 8, 1, true), new THREE.MeshStandardMaterial({ color, roughness: 0.6, side: THREE.DoubleSide, transparent: color === 0xf2f2f2, opacity: color === 0xf2f2f2 ? 0.55 : 1 }));
  canopy.position.y = 0.42; canopy.castShadow = true; g.add(canopy);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.95, 6), M.steel); stick.position.y = 0; g.add(stick);
  g.position.set(0.16, 1.55, 0.05); g.rotation.z = -0.12; g.visible = WX.rainK > 0.3;
  p.root.add(g); p.umbrella = g;
}
function updateEnv(now) {
  if (!envDirty || now - (updateEnv.last || 0) < 400) return;
  updateEnv.last = now; envDirty = 0;
  const rt = pmrem.fromScene(envScene, 0, 1, 20000);
  if (envRT) envRT.dispose(); envRT = rt; scene.environment = rt.texture;
}
function placeSun(focus) {
  const d = sun.userData.dir || UP;
  sun.target.position.copy(focus);
  sun.position.copy(focus).addScaledVector(d.y > 0.05 ? d : new THREE.Vector3(0.3, 1, 0.5).normalize(), 80);
}

/* =========================================================
   キャラクター（オリジナル）
   ========================================================= */
// 主人公：男の子（オリジナルデザイン）
const boy = makePerson({ boy: true, top: 0x2b3448, inner: 0xf6f6f2, legs: 0x24262c, shoes: 0xf2f0ea, hair: 0x231b1a, eye: 0x3c3448, bag: 0x6a4a32 });
addUmbrella(boy, 0x30343c);
scene.add(boy.root);

/* =========================================================
   位置系
   ========================================================= */
const PLAZA = 11, BOY_MAX = TOTAL + 3;
// 坂下、右の壁の前に立つ石碑「須賀神社」（大きな自然石の台座の上、低い縁石の囲いの中）
{
  const x = SW / 2 + 1.05, z = 1.45, gy = meshH(x, z) + 0.02;
  const stone = new THREE.MeshStandardMaterial({ color: 0xa3a19a, roughness: 0.95, map: concreteTex('#a7a59e', [1, 1]) });
  const face = new THREE.MeshStandardMaterial({ map: monumentTex, roughness: 0.9 });
  // 縁石の囲いと砂利
  const cw = 1.9, cd = 1.6, ch = 0.28;
  for (const [w, d, ox, oz] of [[cw, 0.14, 0, cd / 2], [cw, 0.14, 0, -cd / 2], [0.14, cd, cw / 2, 0], [0.14, cd, -cw / 2, 0]]) box(w, ch, d, M.side, x + ox, gy + ch / 2, z + oz);
  box(cw - 0.14, 0.18, cd - 0.14, mossMat, x, gy + 0.09, z, scene, false);
  // 自然石の台座
  const rg = new THREE.IcosahedronGeometry(0.62, 1);
  { const p = rg.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.82 + Math.random() * 0.3; p.setXYZ(i, p.getX(i) * k * 1.15, p.getY(i) * k * 0.55, p.getZ(i) * k); } rg.computeVertexNormals(); }
  const rock = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ color: 0x55534e, roughness: 1, flatShading: true }));
  rock.position.set(x, gy + 0.32, z); rock.castShadow = rock.receiveShadow = true; scene.add(rock);
  // 石柱（正面に「須賀神社」、坂下から見える向き）
  const H = 2.7, W = 0.46;
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(W, H, W), [stone, stone, stone, stone, face, stone]);
  pillar.position.set(x, gy + 0.55 + H / 2, z); pillar.rotation.y = -0.12; pillar.castShadow = pillar.receiveShadow = true; scene.add(pillar);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(W * 0.72, 0.16, 4), stone); cap.rotation.y = Math.PI / 4 - 0.12;
  cap.position.set(x, gy + 0.55 + H + 0.08, z); cap.castShadow = true; scene.add(cap);
}
const LANE_BOY = 0.6; // 中央の手すりのすぐ右（石段の真ん中寄り）
function posAt(i, lane) {
  if (i <= 0) { const z = 1.3 - i * 0.9; return new THREE.Vector3(lane, groundAt(z), z); }
  if (i <= TOTAL) { const t = treads[i - 1]; return new THREE.Vector3(lane, t.y, t.zc); }
  const k = i - TOTAL;
  const z = ZEND - k * 1.3 + 0.15;
  return new THREE.Vector3(lane * Math.max(0.2, 1 - k / PLAZA), groundAt(z), z);
}
function posAtF(s, lane) { const a = Math.floor(s), f = s - a; return posAt(a, lane).lerp(posAt(a + 1, lane), f); }

/* =========================================================
   女の子たち（すべてオリジナルデザイン）
   ========================================================= */
const HAIR = [0x1c1512, 0x3a2a20, 0x5a3c28, 0x7a5236, 0x2a1d18];
const TOPS = [0xf2efe8, 0xe8dcc8, 0xc9d8e8, 0xf0c9c9, 0xd6e6c8, 0x8a9bb8, 0xefe3a8, 0xb89cc8, 0x5c6f8a, 0xf6f6f6];
const BOTTOMS = [0x5d6b8a, 0x3e3a46, 0x9a7b5c, 0x6b8a7a, 0x2f3a52, 0xc8b8a0, 0x8a4a4a];
const CLIPS = [0x9fd0ff, 0xffd23f, 0xff9ab8, 0xffffff, 0x9be0a8];
const EYES = [0x6b4a3a, 0x4a6a9a, 0x5a7a4a, 0x8a4a5a, 0x3a3a5a, 0x9a6a3a];
const RIBBONS = [0x6b7fb0, 0x3f6b9a, 0x2f6a5a, 0xd08a30, 0x8a5aa8, 0x404a6a];
const pick = a => a[(Math.random() * a.length) | 0];
// 髪型と服装：同じ場面に同じ組み合わせの子が出ないよう、使われていないものから選ぶ
const STYLES = ['long', 'pony', 'bob', 'wavy', 'side', 'half', 'braids', 'hime', 'short', 'twin', 'bun'];
const OUTFITS = ['blouse', 'blazer', 'sailor', 'cardigan', 'hoodie', 'dress', 'coat', 'knit', 'tee', 'jumper', 'sailorS'];
const ACCENTS = [0x2f3a5c, 0xd04a5a, 0x3f6b9a, 0x2f6a5a, 0xd08a30, 0x8a5aa8, 0xc8a040, 0xe07a9a];
function randomLook(except = []) {
  const freeS = STYLES.filter(x => !except.some(l => l.hairStyle === x));
  const freeO = OUTFITS.filter(x => !except.some(l => l.outfit === x));
  const outfit = pick(freeO.length ? freeO : OUTFITS);
  const bottom = outfit === 'dress' || outfit === 'coat' ? null : pick(['pleat', 'pleat', 'flare', 'pants', 'shorts']);
  return { hairStyle: pick(freeS.length ? freeS : STYLES), outfit, bottom, top: pick(TOPS), bottomColor: pick(BOTTOMS), legs: pick(BOTTOMS),
    shoes: pick([0x6b4a3a, 0x222222, 0xf0f0f0, 0x8a5a3a]), hair: pick(HAIR), clip: Math.random() < 0.5 ? pick(CLIPS) : null,
    accent: pick(ACCENTS), eye: pick(EYES), ribbon: pick(RIBBONS), socks: pick([0xf4f4f4, 0x2f3a52, 0x222222]), longSocks: Math.random() < 0.3 };
}
function lookToPerson(l) { return makePerson({ eye: pick(EYES), ...l }); }

// 運命の女の子 10名
const FATED = [
  { id: 'haruka', move: 'pause', hearts: 5, time: 35, name: '春香', look: { hairStyle: 'long', outfit: 'blouse', bottom: 'pleat', top: 0xfaf8f2, bottomColor: 0x4a5a86, ribbon: 0x5a8ad0, hair: 0x3a2a20, clip: 0x9fd0ff, shoes: 0x6b4a3a, eye: 0x5a7ab0 }, clue: '水色の髪飾り', pattern: 'parallel',
    hint: '「歩幅を合わせてくれる人が、好き。」', how: '同じ段に並んで3歩いっしょに歩き、そのままアクション。' },
  { id: 'mio', move: 'normal', hearts: 3, time: 25, name: '澪', look: { hairStyle: 'bob', outfit: 'blazer', bottom: 'pleat', top: 0x3e4a66, bottomColor: 0x5a5f6e, accent: 0xc83a4a, hair: 0x15100f, shoes: 0x222222, eye: 0x4a3a4a, longSocks: true, socks: 0x22242c }, clue: '黒髪のボブ', pattern: 'still',
    hint: '「追いかけられると、逃げたくなる。」', how: 'すれ違った後、3秒その場で動かずに待つ。戻ってきて隣に来たらアクション。' },
  { id: 'sakura', move: 'run', hearts: 5, time: 30, name: '咲良', look: { hairStyle: 'pony', outfit: 'hoodie', bottom: 'pleat', top: 0xf4c4cc, bottomColor: 0xd8cbb4, hair: 0x7a5236, clip: 0xff8aa8, shoes: 0xf0f0f0, sneaker: true, eye: 0x8a5a4a }, clue: '桃色の髪飾り', pattern: 'drop',
    hint: '「あれ…何か、落としたかも。」', how: '彼女の落とし物がある段でアクションして拾い、彼女に追いついて（1段以内）アクション。' },
  { id: 'nagi', move: 'normal', hearts: 4, time: 35, name: '凪', look: { hairStyle: 'wavy', outfit: 'cardigan', bottom: 'flare', top: 0xc6daee, bottomColor: 0x8fb07a, inner: 0xffffff, hair: 0x5a3c28, shoes: 0x8a5a3a, eye: 0x5a7a4a }, clue: '若草色のスカート', pattern: 'view',
    hint: '「景色の見える場所で、少し立ち止まりたい。」', how: '彼女が踊り場か石段の端で景色を眺めている間に、同じ段へ行ってアクション。' },
  { id: 'kotone', move: 'run', hearts: 4, time: 30, name: '琴音', look: { hairStyle: 'side', outfit: 'tee', bottom: 'pants', top: 0xfaf6ea, accent: 0xf0c020, legs: 0x4a5f86, hair: 0x2a1d18, clip: 0xffd23f, shoes: 0xf0f0f0, sneaker: true, eye: 0x9a6a3a }, clue: '黄色の髪飾り', pattern: 'ahead',
    hint: '「行き先で待っていてくれたら、運命を信じる。」', how: '彼女を追い越して行き先（石段の端）で先に待ち、着いたらアクション。' },
  { id: 'yui', move: 'pace', hearts: 3, time: 35, name: '結衣', look: { hairStyle: 'half', outfit: 'coat', top: 0xb89cc8, accent: 0xfaf6f0, hair: 0x3a2a20, clip: 0xffffff, shoes: 0x6b4a3a, eye: 0x8a4a6a, tights: 0x3a3440 }, clue: '藤色の上着', pattern: 'glance',
    hint: '「何度か振り返るのは、気づいてほしいから。」', how: '彼女が振り返った瞬間にアクション。これを3回（振り返っていない時に押すとやり直し）。' },
  { id: 'chihiro', move: 'pause', hearts: 5, time: 35, name: '千尋', look: { hairStyle: 'braids', outfit: 'sailor', bottom: 'pleat', top: 0xfbfbf8, accent: 0x283a66, ribbon: 0xd03040, bottomColor: 0x283a66, hair: 0x5a3c28, clip: 0x9be0a8, shoes: 0x3a2a24, eye: 0x5a7a4a }, clue: '若葉色の髪飾り', pattern: 'behind',
    hint: '「一歩うしろを、そっとついてきて。」', how: '彼女と同じ向きで、ちょうど1段うしろを4歩ついて歩き、アクション。' },
  { id: 'rin', move: 'pace', hearts: 1, time: 30, name: '凛', look: { hairStyle: 'hime', outfit: 'knit', bottom: 'flare', top: 0x2f3a5c, bottomColor: 0x3c3a46, hair: 0x120d0d, shoes: 0x222222, eye: 0x3a3a6a, longSocks: true, socks: 0x22242c }, clue: '紺の装い', pattern: 'again',
    hint: '「もう一度、正面から会えたなら。」', how: '彼女を追い越してから向き直り、正面から向かい合ってすれ違う瞬間（1段以内）にアクション。' },
  { id: 'hinata', move: 'normal', hearts: 1, time: 15, name: '陽向', look: { hairStyle: 'short', outfit: 'jumper', bottom: 'pleat', top: 0xffffff, bottomColor: 0x8a2e3a, accent: 0x8a2e3a, hair: 0x8a5a36, clip: 0xffd23f, shoes: 0x8a5a3a, eye: 0x9a6a3a }, clue: '臙脂のスカート', pattern: 'instant',
    hint: '「すれ違う、その一瞬がすべて。」', how: 'すれ違いのスローモーション中、彼女が真横に来た瞬間（1段以内）にアクション。' },
  { id: 'tsumugi', move: 'pace', hearts: 5, time: 30, name: '紬', look: { hairStyle: 'twin', outfit: 'dress', top: 0xa8dcc8, accent: 0xffffff, hair: 0x2a1d18, clip: 0x9fd0ff, shoes: 0xf0f0f0, eye: 0x4a6a9a }, clue: 'ツインテール', pattern: 'dance',
    hint: '「楽しい人が好き。上って、下りて、また上って。」', how: '彼女から2段以内で ▲ ▼ ▲ と踏み、続けてアクション。' },
];

function makeAgent(look, fated = false) {
  const p = lookToPerson(look);
  scene.add(p.root);
  if (!fated) addUmbrella(p); // 運命の人は傘を差さない（顔がよく見えるように）
  return { p, look, s: 0, idx: 0, dir: -1, cad: 0.6, t: 0, lane: -0.85, state: 'walk', stopT: 0, glance: 0, fated, face: -1 };
}
function removeAgent(a) { scene.remove(a.p.root); }
function placeAgent(a, idx, dir) { a.idx = idx; a.s = idx; a.dir = dir; a.baseDir = dir; a.face = dir; a.t = Math.random() * a.cad; }

/* =========================================================
   サウンド
   ========================================================= */
const audio = initAudio;

/* =========================================================
   ゲーム状態
   ========================================================= */
const G = { mode: 'title' };
const held = { up: false, down: false };
const boyPos = new THREE.Vector3();
const STEP_DUR = 0.17, APPROACH_TIME = 30, MAX_HEART = 5;
let npcs = [], fated = null, fatedDef = null, dropItem = null;

const dropMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.015, 0.22), new THREE.MeshStandardMaterial({ color: 0xff9ab8, roughness: 0.8 }));
dropMesh.visible = false; dropMesh.castShadow = true; scene.add(dropMesh);
const dropGlow = new THREE.PointLight(0xff9ab8, 0, 2, 2); scene.add(dropGlow);

// 花びら（成就演出）
const petalGeo = new THREE.PlaneGeometry(0.06, 0.04);
const petalMat = new THREE.MeshBasicMaterial({ color: 0xffc0d8, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
const petals = new THREE.InstancedMesh(petalGeo, petalMat, 300); petals.visible = false; scene.add(petals);
const petalData = Array.from({ length: 300 }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: Math.random() * 6 }));

function album() { try { return JSON.parse(localStorage.getItem('stairway3d_album') || '{}'); } catch (e) { return {}; } }
function saveAlbum(id, ok) { const a = album(); a[id] = a[id] === 'love' ? 'love' : (ok ? 'love' : 'met'); localStorage.setItem('stairway3d_album', JSON.stringify(a)); }
function showBest() {
  const a = album(); const n = Object.values(a).filter(v => v === 'love').length;
  $('best').textContent = t('title.best', { n, total: FATED.length });
  renderAlbum();
}
function renderAlbum() { // 縁帳：結ばれた（落とした）運命の人だけを載せる
  const a = album(), won = FATED.filter(f => a[f.id] === 'love');
  $('album').innerHTML = won.length
    ? won.map(f => `<div class="card love"><b>${fd(f, 'name')}</b><span>${t('album.love')}</span><small>${fd(f, 'hint')}</small><small class="trait">${t('album.trait', { move: t('move.' + f.move), hearts: f.hearts, time: f.time })}</small><small class="how">${t('album.how', { how: fd(f, 'how') })}</small></div>`).join('')
    : `<p class="empty">${t('album.empty')}</p>`;
}

function toast(msg, ms = 1500) { const t = $('toast'); t.innerHTML = msg; t.style.opacity = 1; clearTimeout(toast.h); toast.h = setTimeout(() => t.style.opacity = 0, ms); }
function subtitle(msg, ms = 3200) { const t = $('subtitle'); t.innerHTML = msg; t.style.opacity = 1; clearTimeout(subtitle.h); subtitle.h = setTimeout(() => t.style.opacity = 0, ms); }
function hud() {
  if (G.phase === 'search') {
    $('who').textContent = t('hud.search');
    $('timer').textContent = ''; $('timer').classList.remove('warn'); $('hearts').classList.remove('last');
    $('hearts').textContent = '';
    $('mission').textContent = t('hud.searchMission');
  } else if (G.phase === 'approach') {
    $('who').textContent = fd(fatedDef, 'name');
    $('timer').textContent = t('hud.left', { s: Math.max(0, Math.ceil(G.left)) });
    $('timer').classList.toggle('warn', G.left <= 5);
    $('hearts').classList.toggle('last', G.heart === 1);
    $('hearts').textContent = '♥'.repeat(G.heart) + '♡'.repeat(G.maxHeart - G.heart);
    $('mission').innerHTML = fd(fatedDef, 'hint') + (G.progress ? `　<b>${G.progress}</b>` : '');
  }
}

/* ---------- おみくじ（運試し） ---------- */
const KUJI = [
  { n: 0, look: true, dir: true, hint: true },
  { n: 1, look: true, dir: true, hint: false },
  { n: 2, look: true, dir: false, hint: false },
  { n: 3, look: false, dir: true, hint: false },
  { n: 4, look: false, dir: false, hint: false },
];
function drawKuji() {
  const r = Math.random();
  return KUJI[r < 0.12 ? 0 : r < 0.32 ? 1 : r < 0.57 ? 2 : r < 0.82 ? 3 : 4];
}

function clearAgents() {
  npcs.forEach(removeAgent); npcs = [];
  if (fated) removeAgent(fated); fated = null;
}
// 1 ゲームの配置（運命の人・おみくじ・通りすがりの人）は乱数の種から作る。
// リワード広告で「やり直す」ときは同じ種を使い、まったく同じ場面からやり直す
function seededRandom(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }; }
function startGame(retry = false) {
  if (!retry) { G.seedStart = (Math.random() * 2 ** 31) | 0; G.retries = 0; pickWeather(); }
  audio(); // 音の初期化は乱数を使うので、種を入れる前に済ませる
  const rnd = Math.random; Math.random = seededRandom(G.seedStart);
  try { setupGame(retry); } finally { Math.random = rnd; }
  syncBanner();
}
function setupGame(retry) {
  $('gameover').classList.add('hidden'); document.body.classList.remove('over'); G.lastTick = 0; G.loseCause = null; G.offered = false; G.shareText = '';
  hideReward(); setPaused(false);
  clearAgents();
  const fi = (Math.random() * FATED.length) | 0;
  fatedDef = FATED[fi];
  const kuji = drawKuji();
  Object.assign(G, {
    mode: 'kuji', phase: 'search', idx: 0, prev: 0, stepT: 1, dir: 1, face: 1, jumpT: -1,
    time: 0, timeScale: 1, camCut: true, passing: false, passT: 0, stillT: 0, inputs: [],
    left: APPROACH_TIME, heart: MAX_HEART, maxHeart: MAX_HEART, progress: '', cnt: 0, picked: false, endT: -1, result: null,
    fatedT: 4 + Math.random() * 6, fromTop: Math.random() < 0.65, kuji, wave: 0,
  });
  // 通りすがりの女の子たち
  for (let i = 0; i < 5; i++) {
    const a = makeAgent(randomLook([fatedDef.look, ...npcs.map(x => x.look)]));
    a.cad = 0.45 + Math.random() * 0.35; a.lane = -0.9 - Math.random() * 1.3;
    placeAgent(a, 3 + ((Math.random() * (TOTAL - 4)) | 0), Math.random() < 0.5 ? 1 : -1);
    npcs.push(a);
  }
  boyPos.copy(posAt(0, LANE_BOY));
  boy.root.visible = true; boy.root.rotation.set(0, 0, 0); boy.head.rotation.x = 0; boy.body.rotation.set(0, 0, 0); setExpression(boy, 'open');
  dropMesh.visible = false; dropGlow.intensity = 0; petals.visible = false;
  ['title', 'clear'].forEach(id => $(id).classList.add('hidden'));
  $('bars').classList.remove('on');
  // おみくじ表示
  const lines = [];
  if (kuji.dir) lines.push(t('kuji.dir', { d: t(G.fromTop ? 'kuji.top' : 'kuji.bottom') }));
  if (kuji.look) lines.push(t('kuji.look', { v: fd(fatedDef, 'clue') }));
  if (kuji.hint) lines.push(t('kuji.hint', { v: fd(fatedDef, 'how') }));
  if (!lines.length) lines.push(t('kuji.none'));
  $('kujiK').textContent = t('kuji.' + kuji.n);
  $('kujiLines').innerHTML = lines.map(l => `<p>${l}</p>`).join('');
  if (retry) { beginWalk(); return; } // やり直しはおみくじを飛ばしてすぐ石段へ
  $('kujiScreen').classList.remove('hidden');
  sfx.kuji();
}
function beginWalk() {
  $('kujiScreen').classList.add('hidden');
  ['hud', 'pads', 'pauseBtn'].forEach(id => $(id).classList.remove('hidden'));
  G.mode = 'play'; syncBanner();
  hud(); const hh = clockHour(); toast(`${t('toast.place')}<br><small>${timeLabel(hh)}${WX.kind === 'clear' ? '' : t('sep.wx') + t('wx.' + WX.kind)}${t('sep.time')}${Math.floor(hh)}:${String(Math.floor(hh % 1 * 60)).padStart(2, '0')}</small>`, 2200);
}
function toTitle() {
  G.mode = 'title'; $('gameover').classList.add('hidden'); document.body.classList.remove('over');
  ['hud', 'pads', 'pauseBtn', 'clear', 'kujiScreen'].forEach(id => $(id).classList.add('hidden'));
  hideReward(); setPaused(false);
  $('title').classList.remove('hidden'); $('bars').classList.remove('on');
  boy.root.visible = false; clearAgents(); dropMesh.visible = false; petals.visible = false;
  showBest(); syncBanner();
}

/* ---------- 入力 ---------- */
function tryStep(d) {
  if (G.mode !== 'play' || paused || G.stepT < 1 || G.endT >= 0) return false;
  const n = G.idx + d;
  if (n < 0 || n > BOY_MAX) return false;
  G.prev = G.idx; G.idx = n; G.stepT = 0; G.stillT = 0;
  if (d !== G.dir && !G.passing) { G.dir = d; G.camCut = true; } else G.dir = d;
  G.face = d; sfx.step();
  G.inputs.push({ d, t: G.time }); if (G.inputs.length > 6) G.inputs.shift();
  return true;
}
function action() {
  if (paused) return;
  if (G.mode === 'kuji') { beginWalk(); return; }
  if (G.mode !== 'play' || G.endT >= 0) return;
  audio(); sfx.act();
  if (G.jumpT < 0) { G.jumpT = 0; G.wave = 0.8; }
  if (G.phase === 'approach' || (G.phase === 'search' && G.passing)) patternAction();
}
function bindHold(el, key) {
  const on = e => { e.preventDefault(); audio(); held[key] = true; el.classList.add('on'); tryStep(key === 'up' ? 1 : -1); };
  const off = () => { held[key] = false; el.classList.remove('on'); };
  el.addEventListener('pointerdown', on);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => el.addEventListener(ev, off));
}
bindHold($('bUp'), 'up'); bindHold($('bDown'), 'down');
$('bAct').addEventListener('pointerdown', e => { e.preventDefault(); $('bAct').classList.add('on'); action(); });
['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => $('bAct').addEventListener(ev, () => $('bAct').classList.remove('on')));
addEventListener('keydown', e => {
  const k = e.key;
  if (['ArrowUp', 'w', 'W'].includes(k)) { if (!held.up) { held.up = true; audio(); tryStep(1); } e.preventDefault(); }
  else if (['ArrowDown', 's', 'S'].includes(k)) { if (!held.down) { held.down = true; audio(); tryStep(-1); } e.preventDefault(); }
  else if ([' ', 'j', 'J', 'Enter'].includes(k)) { if (e.repeat) return; if (G.mode === 'title' && k === 'Enter') { if (!howtoOpen) withInterstitial(startGame); } else if (!paused) action(); e.preventDefault(); }
  else if (k === 'Escape' || k === 'p' || k === 'P') { if (paused) withInterstitial(() => setPaused(false)); else setPaused(true); }
});
addEventListener('keyup', e => {
  if (['ArrowUp', 'w', 'W'].includes(e.key)) held.up = false;
  if (['ArrowDown', 's', 'S'].includes(e.key)) held.down = false;
});
$('kujiGo').onclick = beginWalk;
$('albumBtn').onclick = () => $('albumWrap').classList.toggle('hidden');

/* ---------- 画面の移動と広告（広告はアプリのみ。Web 版では何も出ない） ----------
   バナー：タイトル・遊び方・ポーズ・結果画面だけ（プレイ中は操作ボタンと重なるので出さない）
   全画面広告：プレイ開始・タイトルへ戻る・ポーズからの再開・もう一度 のたびに毎回 */
let busy = false, paused = false, howtoOpen = false;
function syncBanner() { document.body.dataset.mode = G.mode; Ads.setBanner(!busy && (G.mode === 'title' || G.mode === 'clear' || paused)); }
async function withInterstitial(fn) {
  if (busy) return;
  busy = true; syncBanner();
  try { await Ads.showInterstitial(); } finally { busy = false; }
  fn(); syncBanner();
}
function openHowto() { howtoOpen = true; $('title').classList.add('hidden'); $('howto').classList.remove('hidden'); $('howto').scrollTop = 0; syncBanner(); }
function closeHowto() { howtoOpen = false; $('howto').classList.add('hidden'); if (location.hash === '#howto') history.replaceState(null, '', location.pathname + location.search); }
$('start').onclick = () => withInterstitial(startGame);
$('howtoBtn').onclick = openHowto;
$('howtoPlay').onclick = () => withInterstitial(() => { closeHowto(); startGame(); });
$('howtoBack').onclick = () => withInterstitial(() => { closeHowto(); toTitle(); });
$('retry').onclick = () => withInterstitial(startGame);
$('totitle').onclick = () => withInterstitial(toTitle);

// ポーズ（Ⅱボタン・Esc・Android の戻るボタン・アプリが裏に回ったとき）
function canPause() { return (G.mode === 'play' || G.mode === 'kuji') && !rewardOpen; }
function setPaused(on) {
  if (on === paused || (on && !canPause())) return;
  paused = on; held.up = held.down = false;
  $('pause').classList.toggle('hidden', !on);
  syncBanner();
}
$('pauseBtn').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); setPaused(true); });
$('resume').onclick = () => withInterstitial(() => setPaused(false));
$('pauseTitle').onclick = () => withInterstitial(() => { setPaused(false); toTitle(); });

// リワード広告：失恋（ゲームオーバー）したとき、広告を最後まで見たら同じ運命の人と最初からやり直せる（1 ゲーム 3 回まで）
const MAX_RETRY = 3, REWARD_SHOW = 6;
let rewardOpen = false, rewardT = 0, rewardBusy = false;
function showReward() {
  rewardOpen = true; rewardT = 0; rewardBusy = false;
  $('rewardText').innerHTML = t('reward.text', { n: MAX_RETRY - G.retries });
  $('rewardWatch').disabled = false; $('rewardWatch').textContent = t('reward.watch');
  $('rewardBar').style.width = '100%';
  $('reward').classList.remove('hidden');
}
function hideReward() { rewardOpen = false; $('reward').classList.add('hidden'); }
function updateReward(dt) {
  if (!rewardOpen || rewardBusy) return;
  rewardT += dt; $('rewardBar').style.width = `${Math.max(0, 1 - rewardT / REWARD_SHOW) * 100}%`;
  if (rewardT > REWARD_SHOW) hideReward(); // 数秒で自動的に消えて、結果画面へ進む
}
$('rewardSkip').onclick = hideReward;
$('rewardWatch').onclick = async () => {
  if (!rewardOpen || rewardBusy) return;
  rewardBusy = true; $('rewardWatch').disabled = true; $('rewardWatch').textContent = t('reward.loading');
  const r = await Ads.showRewarded();
  if (!rewardOpen) return;
  if (r === 'unavailable') { $('rewardText').textContent = t('reward.fail'); setTimeout(hideReward, 1500); return; }
  hideReward();
  if (r === 'rewarded') { G.retries++; startGame(true); } // 最後まで見たときだけ。途中で閉じたら結果画面へ
};

// 結果をシェア（アプリは端末の共有メニュー、Web は共有シート、なければ X の投稿画面）
$('share').onclick = async () => {
  const text = G.shareText || t('share.title'), url = SHARE_URL;
  const nativeShare = plugin('Share');
  if (nativeShare) { try { await nativeShare.share({ title: t('share.title'), text, url, dialogTitle: t('share.dialog') }); } catch (e) { /* キャンセル */ } }
  else if (navigator.share) { try { await navigator.share({ title: t('share.title'), text, url }); } catch (e) { /* キャンセル */ } }
  else window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, '_blank', 'noopener');
};

// Android の戻るボタン：プレイ中はポーズ（ポーズ中なら再開）、遊び方はタイトルへ、タイトル・結果画面ではアプリを閉じる
if (plugin('App')) {
  plugin('App').addListener('backButton', () => {
    if (busy || Ads.showing) return;
    if (rewardOpen) hideReward();
    else if (howtoOpen) withInterstitial(() => { closeHowto(); toTitle(); });
    else if (G.mode === 'title' || G.mode === 'clear') plugin('App').exitApp();
    else if (paused) withInterstitial(() => setPaused(false));
    else setPaused(true);
  });
}
// 別のアプリに切り替えたら自動でポーズして、音を止める
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { setPaused(true); suspendAudio(); } else resumeAudio();
});

// 言語の切り替え（タイトル画面）
{ // 言語メニュー（15 言語）
  const sel = $('langSel');
  for (const [code, label] of LANGS) { const o = document.createElement('option'); o.value = code; o.textContent = label; sel.appendChild(o); }
  sel.value = lang;
  sel.onchange = async () => { await setLang(sel.value); showBest(); drawMute(); };
}
// アプリ版はタイトル画面にバージョンを出す（どのビルドが入っているか分かるように）
if (window.APP_VERSION && window.APP_VERSION !== 'dev') $('buildInfo').textContent = window.APP_VERSION;
if (!NATIVE) $('playLink').classList.remove('hidden'); // Web 版だけ Google Play へのリンクを出す（アプリ用のファイルからは取り除く） @web-only
// EU など同意が必要な地域では、タイトル画面から広告の同意内容を変更できるようにする
Ads.initDone.then(() => { if (Ads.privacyOptionsRequired) $('adPrivacy').classList.remove('hidden'); });
$('adPrivacyLink').addEventListener('click', e => { e.preventDefault(); Ads.showPrivacyOptions(); });


/* =========================================================
   攻略パターン
   ========================================================= */
const B = () => G.idx;
function near(n) { return Math.abs(fated.idx - G.idx) <= n; }
function miss(msg = t('miss.default')) {
  if (!near(5)) { toast(t('miss.far'), 900); return; }
  G.heart--; sfx.bad(); toast(msg, 1000); hud(); hurtFlash();
  if (G.heart <= 0) lose(t('lose.heart'), 'heart');
}
function win() {
  if (G.endT >= 0) return;
  G.result = 'love'; G.endT = 0; sfx.love();
  fated.state = 'love'; $('bars').classList.add('on');
  setExpression(fated.p, 'happy'); setExpression(boy, 'happy');
  subtitle(t('say.win', { name: fd(fatedDef, 'name') }), 3500);
  petals.visible = true;
  const c = boy.root.position;
  petalData.forEach(d => { d.p.set(c.x + (Math.random() - 0.5) * 6, c.y + Math.random() * 6 + 1, c.z + (Math.random() - 0.5) * 6); d.v.set((Math.random() - 0.5) * 0.4, -0.4 - Math.random() * 0.4, (Math.random() - 0.5) * 0.4); });
}
// ゲームオーバー：理由をはっきり表示し、彼女が去っていく後ろ姿を見送る
function lose(msg, cause = 'gone') {
  if (G.endT >= 0) return;
  G.result = 'lost'; G.endT = 0; G.lostMsg = msg; G.loseCause = cause; sfx.lost();
  subtitle(msg, 4200);
  setExpression(boy, 'sad'); setExpression(fated.p, 'sad');
  fated.state = 'leave'; fated.dir = fated.baseDir; fated.face = fated.dir; fated.t = 0;
  $('goCause').textContent = t('cause.' + cause);
  $('gameover').classList.remove('hidden');
  document.body.classList.add('over');
  $('bars').classList.add('on');
  $('pads').classList.add('hidden'); $('hud').classList.add('hidden');
  G.camCut = true;
}
// ハートが減った時の画面の赤いフラッシュ
function hurtFlash() { const f = $('flash'); f.classList.add('on'); clearTimeout(hurtFlash.h); hurtFlash.h = setTimeout(() => f.classList.remove('on'), 120);
  const h = $('hearts'); h.classList.remove('shake'); void h.offsetWidth; h.classList.add('shake'); }
function onFatedStep() { // 彼女が一歩進む直前
  const p = fatedDef.pattern;
  if (G.phase !== 'approach') return;
  if (p === 'parallel') {
    G.cnt = (G.idx === fated.idx) ? G.cnt + 1 : 0;
    G.progress = G.cnt ? t('prog.parallel', { n: Math.min(G.cnt, 3) }) : '';
  }
  if (p === 'behind') {
    G.cnt = (G.idx === fated.idx - fated.baseDir && G.face === fated.baseDir) ? G.cnt + 1 : 0;
    G.progress = G.cnt ? t('prog.behind', { n: Math.min(G.cnt, 4) }) : '';
  }
  hud();
}
function patternAction() {
  const p = fatedDef.pattern, f = fated;
  if (G.phase === 'search') { // すれ違いの瞬間
    if (p === 'instant' && Math.abs(f.s - G.idx) <= 1.2) { win(); return; }
    return;
  }
  switch (p) {
    case 'parallel': if (G.cnt >= 3 && G.idx === f.idx) win(); else miss(); break;
    case 'still': if (f.state === 'wait' && Math.abs(G.idx - f.idx) <= 1) win(); else miss(); break;
    case 'drop':
      if (!G.picked && dropItem !== null && G.idx === dropItem) { G.picked = true; dropMesh.visible = false; dropGlow.intensity = 0; sfx.pick(); G.progress = t('prog.pick'); toast(t('prog.pick')); hud(); }
      else if (G.picked && near(1)) win(); else miss(); break;
    case 'view': if (f.state === 'gaze' && G.idx === f.idx) win(); else miss(); break;
    case 'ahead': if (G.waitedFirst && G.idx === G.endIdx && near(1)) win(); else miss(); break;
    case 'glance':
      if (f.glance > 0.5 && near(8)) {
        if (!f.glanceCounted) { f.glanceCounted = true; G.cnt++; sfx.good(); G.progress = t('prog.glance', { n: G.cnt }); hud(); if (G.cnt >= 3) win(); }
      } else { G.cnt = 0; G.progress = ''; miss(t('miss.timing')); }
      break;
    case 'behind': if (G.cnt >= 4 && G.idx === f.idx - f.baseDir) win(); else miss(); break;
    case 'again': {
      // 一度追い越してから向き直り、正面から向かい合ったときだけ（すれ違った直後に同じ段で向かい合っただけでは成就しない）
      const ahead = (G.idx - f.idx) * f.baseDir;
      if (G.overtook && G.face === -f.baseDir && ahead >= 0 && ahead <= 1) win(); else miss(); break;
    }
    case 'instant': miss(t('miss.instant')); break;
    case 'dance': {
      const r = G.inputs.slice(-3).map(x => x.d).join(',');
      const fresh = G.inputs.length >= 3 && G.time - G.inputs[G.inputs.length - 3].t < 3;
      if (r === '1,-1,1' && fresh && near(2)) win(); else miss(); break;
    }
  }
}

/* =========================================================
   エージェント更新
   ========================================================= */
function updateAgent(a, dt) {
  const f = a.fated && G.phase === 'approach' ? fatedDef.pattern : null;
  // 状態ごとの振る舞い
  if (a.state === 'walk') {
    a.t += dt;
    if (a.t >= (a.curCad || a.cad)) {
      a.t = 0;
      if (a.fated) onFatedStep();
      a.idx += a.dir; a.face = a.dir;
      if (f) moveTrait(a);
      if (!a.fated && Math.random() < 0.04) { a.state = 'pause'; a.stopT = 1.5 + Math.random() * 2; }
      if (a.fated && f === 'view' && a.idx === G.viewIdx) { a.state = 'gaze'; a.stopT = 9; subtitle(t('say.view', { name: fd(fatedDef, 'name') }), 2000); }
      if (a.fated && f === 'ahead' && a.idx === G.endIdx) { a.state = 'pause'; a.stopT = 2.0; }
    }
    if (f && a.move === 'run') { // 走り出す：6秒周期のうち2秒は駆け足
      a.mClock += dt; const running = (a.mClock % 6) < 2;
      a.curCad = running ? 0.26 : a.cad;
      if (running && !a.wasRunning) subtitle(t('say.run', { name: fd(fatedDef, 'name') }), 1200);
      a.wasRunning = running;
    }
  } else if (a.state === 'pause' || a.state === 'gaze') {
    a.stopT -= dt;
    if (a.stopT <= 0) { a.state = 'walk'; a.t = 0; }
  } else if (a.state === 'return') { // 「待つ」で戻ってくる
    a.t += dt;
    if (a.t >= 0.5) {
      a.t = 0;
      const d = Math.sign(G.idx - a.idx);
      if (Math.abs(G.idx - a.idx) <= 0) { a.state = 'wait'; a.stopT = 6; subtitle(t('say.wait', { name: fd(fatedDef, 'name') }), 2000); }
      else { a.idx += d; a.face = d; }
    }
  } else if (a.state === 'wait') {
    a.stopT -= dt; a.face = Math.sign(G.idx - a.idx) || -a.dir;
    if (a.stopT <= 0) { a.state = 'walk'; a.face = a.dir; }
  } else if (a.state === 'love') {
    a.face = -G.face;
  } else if (a.state === 'leave') { // 振り返らずに去っていく
    a.t += dt;
    if (a.t >= 0.5) { a.t = 0; a.idx += a.dir; a.face = a.dir; }
  }
  // 位置
  const mv = Math.sign(a.idx - a.s) * Math.min(Math.abs(a.idx - a.s), dt / 0.4);
  a.s += mv;
  const pos = posAtF(a.s, a.lane);
  a.p.root.position.copy(pos);
  const targetRot = a.state === 'love' ? -Math.PI / 2 : a.face > 0 ? 0 : Math.PI;
  a.p.root.rotation.y += (targetRot - a.p.root.rotation.y) * Math.min(1, dt * 8);
  animPerson(a.p, Math.abs(mv) > 1e-4, dt * 0.85);
  // 振り返り（結衣）
  if (f === 'glance' && a.state === 'walk') {
    a.gT = (a.gT || 0) + dt;
    const cyc = a.gT % 2.6; const g = cyc > 1.6 && cyc < 2.5 ? 1 : 0;
    if (g && !a.glance) a.glanceCounted = false;
    a.glance = g;
  } else a.glance = 0;
  a.p.head.rotation.y += ((a.glance ? 1.3 : 0) - a.p.head.rotation.y) * Math.min(1, dt * 10);
}

// 運命の子の歩き方の癖（すれ違い後）
function moveTrait(a) {
  a.stepN++;
  if (a.move === 'pause' && a.stepN % 5 === 0 && a.state === 'walk') { a.state = 'pause'; a.stopT = 2.2; }
  if (a.move === 'pace') { // 4段進んで2段戻る
    a.paceN++;
    if (a.dir === a.baseDir && a.paceN >= 4) { a.dir = -a.baseDir; a.paceN = 0; }
    else if (a.dir !== a.baseDir && a.paceN >= 2) { a.dir = a.baseDir; a.paceN = 0; }
  }
}

/* =========================================================
   更新
   ========================================================= */
function updatePlay(rdt) {
  const dt = rdt * G.timeScale;
  G.time += rdt;
  setTime(clockHour());

  // 主人公
  if (G.stepT < 1) G.stepT = Math.min(1, G.stepT + dt / STEP_DUR);
  else if (G.endT < 0) { if (held.up && !held.down) tryStep(1); else if (held.down && !held.up) tryStep(-1); }
  if (G.stepT >= 1) G.stillT += dt;
  const e = G.stepT * G.stepT * (3 - 2 * G.stepT);
  boyPos.copy(posAt(G.prev, LANE_BOY)).lerp(posAt(G.idx, LANE_BOY), e);
  let jumpH = 0;
  if (G.jumpT >= 0) { G.jumpT += dt; const k = G.jumpT / 0.4; jumpH = Math.sin(Math.PI * clamp(k, 0, 1)) * 0.25; if (k >= 1) G.jumpT = -1; }
  boy.root.position.set(boyPos.x, boyPos.y + jumpH + Math.sin(Math.PI * e) * 0.06, boyPos.z);
  let faceY = G.face > 0 ? 0 : Math.PI;
  if (G.result === 'love' && fated) faceY = Math.PI / 2;
  boy.root.rotation.y += (faceY - boy.root.rotation.y) * Math.min(1, dt * 12);
  animPerson(boy, G.stepT < 1, dt);
  if (G.wave > 0) { G.wave -= dt; boy.waving = true; boy.arms[1].rotation.x = -2.6; boy.arms[1].rotation.z = 0.3; } else boy.waving = false;

  // 通行人
  for (const a of npcs) {
    updateAgent(a, dt);
    a.p.root.visible = !(G.result === 'love' && Math.abs(a.s - G.idx) < 4);
    if (a.idx < -8 || a.idx > TOTAL + 8) {
      removeAgent(a);
      const n = makeAgent(randomLook([fatedDef.look, ...npcs.filter(x => x !== a).map(x => x.look)])); n.cad = 0.45 + Math.random() * 0.35; n.lane = -0.9 - Math.random() * 1.3;
      const top = Math.random() < 0.5; placeAgent(n, top ? TOTAL + 6 : -6, top ? -1 : 1);
      npcs[npcs.indexOf(a)] = n;
    }
  }

  // 運命の女の子の登場
  if (!fated && G.phase === 'search') {
    G.fatedT -= dt;
    if (G.fatedT <= 0) {
      fated = makeAgent({ ...fatedDef.look }, true);
      fated.cad = 0.62; fated.lane = -0.95;
      const top = G.fromTop;
      placeAgent(fated, top ? TOTAL + 5 : -5, top ? -1 : 1);
      G.prevRel = Math.sign(fated.s - G.idx);
    }
  }
  if (fated) {
    updateAgent(fated, dt);
    const rel = fated.s - G.idx;
    // すれ違い検出（運命の子の時だけアングルが変わる）
    if (G.phase === 'search' && !G.passing && Math.abs(rel) < 2.2 && G.idx >= 0) {
      if ((rel > 0 ? 1 : -1) === fated.dir * -1 || Math.abs(rel) < 1.2) {
        G.passing = true; G.passT = 0; G.camCut = true; G.passDir = G.dir;
        $('bars').classList.add('on'); sfx.fate(); saveAlbum(fatedDef.id, false);
        subtitle(t('say.fate'), 2400);
      }
    }
    if (G.passing) {
      G.passT += rdt; G.timeScale = 0.3;
      fated.p.head.rotation.y = lerp(fated.p.head.rotation.y, 0.6, 0.05);
      if (G.passT > 3.6 && G.endT < 0) {
        G.passing = false; G.timeScale = 1; G.camCut = true; $('bars').classList.remove('on');
        startApproach();
      }
    }
    if (G.phase === 'approach' && G.endT < 0) {
      G.left -= rdt;
      approachUpdate(dt);
      if (G.left <= 0) lose(t('lose.time', { name: fd(fatedDef, 'name') }), 'time');
      if (fated.idx < -9 || fated.idx > TOTAL + 9) lose(t('lose.gone', { name: fd(fatedDef, 'name') }), 'gone');
      // 残り5秒からカウントダウン
      const sec = Math.ceil(G.left); if (G.left > 0 && sec <= 5 && sec !== G.lastTick) { G.lastTick = sec; sfx.tick(); }
      hud();
    }
    // 見逃した（逃げられた）場合は、反対側から再登場
    if (G.phase === 'search' && !G.passing && (fated.idx < -9 || fated.idx > TOTAL + 9)) {
      const top = fated.idx < 0; placeAgent(fated, top ? TOTAL + 5 : -5, top ? -1 : 1);
    }
  }
  if (dropMesh.visible) { dropMesh.rotation.y += dt; dropGlow.intensity = 0.8 + Math.sin(G.time * 5) * 0.4; }

  // エンディング
  if (G.endT >= 0) {
    G.endT += rdt; G.timeScale = G.result === 'love' ? 0.6 : 1;
    if (G.result === 'love') updatePetals(rdt);
    // 失恋したら、後ろ姿を少し見届けてから「広告を見てやり直す？」を出す（アプリのみ）
    if (G.result === 'lost' && !G.offered && G.endT > 3 && Ads.rewardAvailable && G.retries < MAX_RETRY) { G.offered = true; showReward(); }
    updateReward(rdt);
    if (G.endT > (G.result === 'love' ? 5 : 5.5) && !rewardOpen) finish();
  }
}
function startApproach() {
  G.phase = 'approach'; G.left = fatedDef.time; G.heart = G.maxHeart = fatedDef.hearts; G.cnt = 0; G.progress = ''; G.stillT = 0;
  const p = fatedDef.pattern, f = fated;
  f.baseDir = f.dir; f.move = fatedDef.move; f.mClock = 0; f.paceN = 0; f.stepN = 0;
  subtitle(t('say.hint', { name: fd(fatedDef, 'name'), hint: fd(fatedDef, 'hint') }), 4200);
  if (p === 'drop') { dropItem = clamp(f.idx, 1, TOTAL); const q = posAt(dropItem, f.lane); dropMesh.position.set(q.x + 0.4, q.y + 0.02, q.z); dropMesh.visible = true; dropGlow.position.set(q.x, q.y + 0.3, q.z); }
  if (p === 'view') G.viewIdx = f.dir < 0 ? (f.idx > N1 ? N1 : 0) : (f.idx < N1 ? N1 : TOTAL);
  if (p === 'ahead') { G.endIdx = f.dir < 0 ? 0 : TOTAL; G.waitedFirst = false; }
  G.overtook = false;
  if (p === 'parallel' || p === 'behind') f.cad = 0.8;
  if (p === 'again' || p === 'ahead') f.cad = 0.75;
  if (p === 'dance' || p === 'glance') f.cad = 0.9;
  hud();
}
function approachUpdate(dt) {
  const p = fatedDef.pattern, f = fated;
  if (p === 'still') {
    if (f.state === 'walk' && G.stillT > 3 && Math.abs(f.idx - G.idx) < 14) { f.state = 'return'; f.t = 0; G.progress = t('prog.turn'); }
    if (f.state === 'return' && G.stillT < 0.05) { f.state = 'walk'; f.face = f.dir; G.progress = ''; }
  }
  if (p === 'ahead') {
    const before = (G.endIdx - f.idx) * f.baseDir > 0;
    if (G.idx === G.endIdx && before && !G.waitedFirst) { G.waitedFirst = true; G.progress = t('prog.ahead'); sfx.good(); }
    if (G.idx !== G.endIdx && f.state !== 'pause') G.waitedFirst = G.waitedFirst && G.idx === G.endIdx;
  }
  if (p === 'dance' && near(2) && f.state === 'walk') { f.state = 'pause'; f.stopT = 3; }
  if (p === 'again') {
    // 彼女と同じ向きに歩いて、彼女より先（1 段以上前）に出たら「追い越した」。また前に出られたら取り消し
    const ahead = (G.idx - f.idx) * f.baseDir;
    if (!G.overtook && ahead >= 1 && G.face === f.baseDir) { G.overtook = true; G.progress = t('prog.over'); sfx.good(); hud(); }
    else if (G.overtook && ahead < 0) { G.overtook = false; G.progress = ''; hud(); }
  }
}
function updatePetals(dt) {
  const o = new THREE.Object3D();
  petalData.forEach((d, i) => {
    d.p.addScaledVector(d.v, dt); d.r += dt * 3;
    d.p.x += Math.sin(d.r) * dt * 0.3;
    o.position.copy(d.p); o.rotation.set(d.r, d.r * 0.7, 0); o.updateMatrix(); petals.setMatrixAt(i, o.matrix);
  });
  petals.instanceMatrix.needsUpdate = true;
}

function finish() {
  G.mode = 'clear';
  const ok = G.result === 'love';
  saveAlbum(fatedDef.id, ok);
  const a = album(); const n = Object.values(a).filter(v => v === 'love').length;
  const name = fd(fatedDef, 'name'), retries = G.retries ? t('clear.retries', { n: G.retries }) : '';
  $('clearTitle').textContent = t(ok ? 'clear.love' : 'clear.lost');
  $('clearLabel').textContent = ok ? '' : t('go.label', { cause: t('cause.' + G.loseCause) });
  $('clear').classList.toggle('lost', !ok);
  $('gameover').classList.add('hidden'); document.body.classList.remove('over');
  $('clearmsg').innerHTML = ok
    ? t('clear.loveMsg', { name, time: G.time.toFixed(1), kuji: t('kuji.' + G.kuji.n) }) + retries
    : t('clear.lostMsg', { msg: G.lostMsg || '', name }) + retries;
  $('kuji').textContent = t(ok ? 'clear.kujiLove' : 'clear.kujiLost');
  $('kujitext').innerHTML = ok ? `${fd(fatedDef, 'hint')}<br><small>${t('clear.count', { n, total: FATED.length })}</small>`
    : `${fd(fatedDef, 'hint')}<br><small>${t('clear.tip', { how: fd(fatedDef, 'how') })}</small>`;
  G.shareText = t(ok ? 'share.love' : 'share.lost', { name, n, total: FATED.length, cause: t('cause.' + G.loseCause) }) + retries;
  ['hud', 'pads', 'pauseBtn'].forEach(id => $(id).classList.add('hidden'));
  $('bars').classList.remove('on'); $('subtitle').style.opacity = 0;
  $('clear').classList.remove('hidden');
  syncBanner();
}

/* =========================================================
   カメラ
   ========================================================= */
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
const tmpV = new THREE.Vector3(), tmpL = new THREE.Vector3();
function updateCamera(dt, now) {
  let wantPos, wantLook, rate = 4.5;
  if (G.mode === 'title' || G.mode === 'kuji') {
    const s = Math.sin(now / 5000);
    wantPos = tmpV.set(0.9 + s * 0.25, YT + 1.7, ZEND + 0.6);
    wantLook = tmpL.set(0.1 + s * 2, -4, 40);
    camPos.copy(wantPos); camLook.copy(wantLook);
  } else if (G.mode === 'cam') {
    camera.position.copy(G.camP); camera.lookAt(G.camT); placeSun(G.camT); return;
  } else {
    const b = boy.root.position;
    if (G.result === 'love' && fated) {
      // 成就：二人を横から
      const g = fated.p.root.position;
      const mx = (b.x + g.x) / 2, my = (b.y + g.y) / 2, mz = (b.z + g.z) / 2;
      const sway = Math.sin(G.endT * 0.4) * 0.4;
      wantPos = tmpV.set(mx + 0.4 + sway, my + 0.95, mz + 4.2);
      wantLook = tmpL.set(mx, my + 1.15, mz);
      rate = 2;
    } else if (G.result === 'lost' && fated) {
      // 失恋：うなだれる主人公の肩越しに、去っていく彼女を見送る（ゆっくり引いていく）
      const g = fated.p.root.position, away = Math.sign(g.z - b.z) || 1, pull = Math.min(1, G.endT / 5);
      wantPos = tmpV.set(b.x + 0.7 + pull * 0.6, b.y + 1.6 + pull * 1.4, b.z - away * (1.8 + pull * 2.2));
      wantLook = tmpL.set(lerp(b.x, g.x, 0.6), lerp(b.y, g.y, 0.6) + 1.2, lerp(b.z, g.z, 0.6));
      rate = 1.6;
      boy.head.rotation.x = lerp(boy.head.rotation.x, 0.45, 0.04); // うつむく
    } else if (G.passing && fated) {
      // すれ違い：プレイヤーの向こうを運命の子が通るアングル
      const g = fated.p.root.position;
      const back = G.passDir > 0 ? 1 : -1;
      wantPos = tmpV.set(b.x + 1.05, b.y + 1.5, b.z + back * 1.35);
      wantLook = tmpL.set(lerp(b.x, g.x, 0.75), lerp(b.y, g.y, 0.6) + 1.3, lerp(b.z, g.z, 0.6) - back * 0.3);
      rate = 2.5;
    } else if (G.dir > 0) {
      // 上る：プレイヤーの後ろから階段の上を見る
      wantPos = tmpV.set(b.x - 0.15, b.y + 1.9, b.z + 3.4);
      wantLook = tmpL.set(b.x * 0.4, b.y + 2.0, b.z - 6);
    } else {
      // 下る：通行人側（中央の手すりの左）から、石段の下からまっすぐ奥へ続く道と街並みを見通す（目線はほぼ水平）
      const cz = b.z - 3.6, cy = Math.max(b.y + 1.4, noseY(cz) + 1.55); // 後ろの段に埋まらない高さ
      wantPos = tmpV.set(-1.0, cy, cz);
      wantLook = tmpL.set(6.0, cy - 6.5, b.z + 40);
    }
    if (G.camCut) { camPos.copy(wantPos); camLook.copy(wantLook); G.camCut = false; }
    else { const k = 1 - Math.exp(-rate * dt); camPos.lerp(wantPos, k); camLook.lerp(wantLook, k); }
  }
  camera.position.copy(camPos); camera.lookAt(camLook);
  // カメラのすぐそばを通る通行人は、視界をふさがないよう見えなくする
  for (const a of npcs) { const q = a.p.root.position; a.p.root.visible = Math.hypot(q.x - camPos.x, q.z - camPos.z) > 2.4 || camPos.y - q.y > 2.4; }
  placeSun(G.mode === 'title' || G.mode === 'kuji' ? new THREE.Vector3(0, YT * 0.5, ZEND * 0.5) : boy.root.position);
}

/* =========================================================
   ループ
   ========================================================= */
let last = performance.now();
function frame(now) {
  const rdt = Math.min(0.05, (now - last) / 1000); last = now;
  if (G.mode === 'play' && !paused) updatePlay(rdt);
  else setTime(clockHour());
  // BGM の曲調を場面に合わせる
  setMood(G.mode === 'title' ? 'title' : G.mode === 'kuji' ? 'kuji'
    : G.result === 'love' ? 'love' : G.result === 'lost' ? 'lost'
    : G.mode === 'play' && (G.passing || G.phase === 'approach') ? 'fate' : G.mode === 'play' ? 'search' : 'title');
  setSlowmo(G.mode === 'play' && G.passing && !G.result);
  setNight(lightsOn);
  updateWeather(rdt);
  const tt = now / 1000;
  swingLanterns.forEach((l, i) => { l.rotation.z = Math.sin(tt * 1.3 + i) * 0.04; });
  if (U.time) U.time.value = tt;
  updateCamera(rdt, now);
  updateEnv(now);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
pickWeather(); WX.rainK = WX.kind === 'rain' ? 1 : 0; WX.bowK = WX.kind === 'rainbow' ? 1 : 0; todNow = -1;
setTime(clockHour()); updateEnv(1e9);
boy.root.visible = false;
showBest();
await Promise.race([audioReady, new Promise(r => setTimeout(r, 10000))]); // 音のデータができてから始める（念のため最大 10 秒）
$('loading').classList.add('hidden');
if (location.hash === '#howto') openHowto(); // 以前の howto.html から来たとき
syncBanner();
// 音のオン・オフ（最初の操作で音を鳴らし始める）
const muteBtn = $('mute');
const drawMute = () => { muteBtn.textContent = t(isMuted() ? 'mute.off' : 'mute.on'); muteBtn.classList.toggle('off', isMuted()); };
muteBtn.onclick = e => { e.stopPropagation(); initAudio(); toggleMute(); drawMute(); };
drawMute();
addEventListener('pointerdown', () => initAudio(), { once: true });
addEventListener('keydown', () => initAudio(), { once: true });
requestAnimationFrame(frame);

// テスト・デバッグ用（アプリ用のビルドでは scripts/build-web.js が @web-only の行を取り除く）
window.__stairway = { cam(p, q) { G.mode = 'cam'; G.camP = new THREE.Vector3(...p); G.camT = new THREE.Vector3(...q); }, get G() { return G; }, get fated() { return fated; }, get def() { return fatedDef; }, get dropItem() { return dropItem; }, FATED, TOTAL, tryStep, action, startGame, beginWalk, // @web-only
  forceFated(i) { fatedDef = FATED[i]; }, sim(sec) { for (let t = 0; t < sec && G.mode === 'play'; t += 0.05) updatePlay(0.05); }, held, get paused() { return paused; }, showReward }; // @web-only
