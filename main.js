// 運命の階段　須賀神社の奇跡 — 3D版
// 舞台：東京・四谷 須賀神社の男坂（寸法・配置は写真をもとにした近似）
import * as THREE from 'three';
import { Sky } from './lib/Sky.js';
import { OrbitControls } from './lib/OrbitControls.js';

const $ = id => document.getElementById(id);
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
scene.fog = new THREE.Fog(0xc9d6e3, 60, 900);
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 8000);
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
const treadTex = concreteTex('#a3a39e', [3.4 / 1.2, 0.3 / 1.2]);
const landingTex = concreteTex('#a3a39e', [3.4 / 1.2, 1.6 / 1.2]);
const riserTex = concreteTex('#8b8c88', [3.4 / 1.2, 0.17 / 1.2]);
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
  tread: new THREE.MeshStandardMaterial({ map: treadTex, roughness: 0.92 }),
  landing: new THREE.MeshStandardMaterial({ map: landingTex, roughness: 0.92 }),
  riser: new THREE.MeshStandardMaterial({ map: riserTex, roughness: 0.95 }),
  side: new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.95 }),
  nosing: new THREE.MeshStandardMaterial({ color: 0x55575a, roughness: 0.8 }),
  parapet: new THREE.MeshStandardMaterial({ map: parapetTex, roughness: 0.9 }),
  stone: new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.95 }),
  asphalt: new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.95 }),
  ground: new THREE.MeshStandardMaterial({ color: 0x55565a, roughness: 1 }),
  gravel: new THREE.MeshStandardMaterial({ map: gravelTex, roughness: 1 }),
  paving: new THREE.MeshStandardMaterial({ map: pavingTex, roughness: 0.9 }),
  rail: new THREE.MeshStandardMaterial({ color: 0xc0262d, roughness: 0.4, metalness: 0.35 }),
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
   男坂（石段）
   ========================================================= */
const R = 0.165, T = 0.30, LD = 1.6, N1 = 20, N2 = 19, TOTAL = N1 + N2, SW = 3.4;
const treads = [];
{ let z = 0, y = 0;
  for (let i = 1; i <= TOTAL; i++) { const d = i === N1 ? LD : T; y += R; treads.push({ zf: z, zb: z - d, y, zc: z - d / 2, d }); z -= d; } }
const ZEND = treads[TOTAL - 1].zb, YT = treads[TOTAL - 1].y;
function groundAt(z) {
  if (z >= 0) return z > 20 ? -(z - 20) * 0.07 : 0;
  if (z <= ZEND) return YT;
  for (const t of treads) if (z <= t.zf && z > t.zb) return t.y;
  return YT;
}
for (let i = 0; i < TOTAL; i++) {
  const t = treads[i];
  const top = i === N1 - 1 ? M.landing : M.tread;
  const m = new THREE.Mesh(new THREE.BoxGeometry(SW, t.y, t.d), [M.side, M.side, top, M.side, M.riser, M.side]);
  m.position.set(0, t.y / 2, t.zc); m.receiveShadow = true; m.castShadow = true; scene.add(m);
  box(SW, 0.012, 0.05, M.nosing, 0, t.y + 0.006, t.zf - 0.03, scene, false);
  // 左右の縁石（ささら）
  for (const s of [-1, 1]) box(0.22, 0.2, t.d, M.parapet, s * (SW / 2 + 0.11), t.y + 0.1 - 0.05, t.zc);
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
    new THREE.Vector3(x, tE.y + h, tE.zf - 0.6),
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
buildRail(-SW / 2 + 0.08, true);

/* =========================================================
   石垣・擁壁（右側）と建物（左側）
   ========================================================= */
{
  const wallTop = YT + 1.0;
  const st = stoneTex.clone(); st.needsUpdate = true; st.repeat.set(-ZEND / 4, wallTop / 4);
  const wm = new THREE.MeshStandardMaterial({ map: st, roughness: 0.95 });
  box(0.6, wallTop, -ZEND + 0.6, wm, SW / 2 + 0.52, wallTop / 2, ZEND / 2 + 0.3);
  // 擁壁の上の台地
  const st2 = stoneTex.clone(); st2.needsUpdate = true; st2.repeat.set(26 / 4, YT / 4);
  const bm = new THREE.MeshStandardMaterial({ map: st2, roughness: 0.95 });
  const blk = new THREE.Mesh(new THREE.BoxGeometry(26, YT, -ZEND + 0.6), [M.side, M.side, M.gravel, M.side, bm, M.side]);
  blk.position.set(SW / 2 + 0.82 + 13, YT / 2, ZEND / 2 + 0.3); blk.receiveShadow = true; scene.add(blk);
  // 擁壁上のフェンス
  for (let z = 0; z > ZEND; z -= 2) box(0.04, 1.1, 0.04, M.steel, SW / 2 + 0.6, wallTop + 0.55, z);
  box(0.03, 0.03, -ZEND, M.steel, SW / 2 + 0.6, wallTop + 1.1, ZEND / 2);
  box(0.03, 0.03, -ZEND, M.steel, SW / 2 + 0.6, wallTop + 0.6, ZEND / 2);
}
// 左：マンション
function building(x, z, w, d, h, fi, baseY = 0) {
  const tex = FACADES[fi % FACADES.length];
  const mapA = tex.map.clone(); mapA.needsUpdate = true; mapA.repeat.set(Math.max(1, Math.round(Math.max(w, d) / 7)), Math.max(1, Math.round(h / 11)));
  const emA = tex.emissive.clone(); emA.needsUpdate = true; emA.repeat.copy(mapA.repeat);
  const mat = new THREE.MeshStandardMaterial({ map: mapA, emissiveMap: emA, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.85 });
  windowMats.push(mat);
  const roof = new THREE.MeshStandardMaterial({ color: 0x77736d, roughness: 0.95 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [mat, mat, roof, roof, mat, mat]);
  m.position.set(x, baseY + h / 2, z); m.castShadow = true; m.receiveShadow = true; scene.add(m);
  if (h < 20 && w > 4 && srand() < 0.7) { box(1.2, 0.8, 0.8, M.steel, x + sr(-w / 4, w / 4), baseY + h + 0.4, z + sr(-d / 4, d / 4)); }
  if (srand() < 0.4) box(w + 0.2, 0.3, d + 0.2, roof, x, baseY + h + 0.15, z, scene, false);
  return m;
}
building(-SW / 2 - 0.4 - 4.5, -6.2, 9, 12, 12.5, 0);
building(-SW / 2 - 0.4 - 4.5, ZEND - 5, 9, 9, YT + 6, 3);
// 左側の低い塀と植え込み
for (let i = 0; i < TOTAL; i += 1) {
  const t = treads[i];
  box(0.2, 0.9, t.d, M.parapet, -SW / 2 - 0.3, t.y + 0.45 - 0.05, t.zc);
}

/* =========================================================
   下の道路と街並み
   ========================================================= */
// 横の道（T字路）
{
  const at = asphaltTex.clone(); at.needsUpdate = true; at.repeat.set(1, 16); at.rotation = Math.PI / 2; at.center.set(0.5, 0.5);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(120, 5), new THREE.MeshStandardMaterial({ map: at, roughness: 0.95 }));
  road.rotation.x = -Math.PI / 2; road.position.set(0, 0.002, 3.1); road.receiveShadow = true; scene.add(road);
}
// 坂下へ続く道
{
  const at = asphaltTex.clone(); at.needsUpdate = true; at.repeat.set(1, 10);
  quad([-2.6, 0.003, 5.6], [2.6, 0.003, 5.6], [-2.6, 0.003, 20], [2.6, 0.003, 20], new THREE.MeshStandardMaterial({ map: at, roughness: 0.95 }), 1, 2);
  const at2 = asphaltTex.clone(); at2.needsUpdate = true;
  quad([-2.6, 0.003, 20], [2.6, 0.003, 20], [-2.6, -(160 - 20) * 0.07 + 0.003, 160], [2.6, -(160 - 20) * 0.07 + 0.003, 160], new THREE.MeshStandardMaterial({ map: at2, roughness: 0.95 }), 1, 20);
}
// 地面
quad([-400, -0.01, -400], [400, -0.01, -400], [-400, -0.01, 20], [400, -0.01, 20], M.ground);
quad([-1200, -0.01, 20], [1200, -0.01, 20], [-1200, -(2000 - 20) * 0.07, 2000], [1200, -(2000 - 20) * 0.07, 2000], M.ground);

// 道沿いの家並み
function streetRow(side) {
  let z = 6.2;
  while (z < 150) {
    const d = sr(6, 12), w = sr(7, 12), h = sr(6, 16);
    const zc = z + d / 2, gy = groundAt(zc + d / 2);
    building(side * (2.9 + w / 2 + sr(0, 0.6)), zc, w, d - 0.4, h + 2, (srand() * 7) | 0, gy - 2);
    z += d;
  }
}
streetRow(-1); streetRow(1);
// 横の道の向かい・両脇
for (let x = -60; x < 60; x += 0) {
  const w = sr(7, 12);
  if (Math.abs(x + w / 2) > 3.6 && !(x + w > -3.6 && x < 3.6)) building(x + w / 2, 5.6 + 5, w - 0.4, 9.5, sr(7, 15), (srand() * 7) | 0);
  x += w;
}
for (let x = -60; x < -SW / 2 - 9.5; x += 0) { const w = sr(7, 11); building(x + w / 2, -5.5, w - 0.4, 10, sr(7, 14), (srand() * 7) | 0); x += w; }
for (let x = SW / 2 + 26; x < 60; x += 0) { const w = sr(7, 11); building(x + w / 2, -5.5, w - 0.4, 10, sr(7, 14), (srand() * 7) | 0); x += w; }
// 台地の上の家（右）
for (let i = 0; i < 5; i++) building(SW / 2 + 6 + i * 4.2, -2 - (i % 2) * 6, 3.6, 5, sr(5, 8), (srand() * 7) | 0, YT);

// 遠景の街（インスタンス）
{
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
  const groups = [[], [], [], []];
  for (let k = 0; k < 900; k++) {
    const z = 150 + Math.pow(srand(), 0.8) * 1500;
    const x = (srand() - 0.5) * (200 + z * 1.4);
    if (Math.abs(x) < 4 && z < 200) continue;
    const big = srand() < 0.08;
    groups[k % 4].push({ x, z, w: sr(10, 30), d: sr(10, 30), h: big ? sr(40, 90) : sr(8, 30) });
  }
  for (let k = 0; k < 14; k++) groups[k % 4].push({ x: sr(-260, 260) - 120, z: sr(1300, 1700), w: sr(40, 70), d: sr(40, 70), h: sr(170, 250) }); // 新宿方面の高層ビル
  groups.forEach((list, gi) => {
    const mat = facadeMats[gi];
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    const o = new THREE.Object3D();
    list.forEach((b, i) => { o.position.set(b.x, groundAt(b.z) - 2, b.z); o.scale.set(b.w, b.h + 2, b.d); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    scene.add(im);
  });
}

/* =========================================================
   電柱と電線
   ========================================================= */
const poles = [];
function utilityPole(x, z) {
  const gy = groundAt(z);
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 10, 10), M.pole);
  p.position.set(x, gy + 5, z); p.castShadow = true; scene.add(p);
  box(1.4, 0.08, 0.08, M.steel, x, gy + 9.2, z);
  box(1.0, 0.08, 0.08, M.steel, x, gy + 8.4, z);
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.8, 10), M.steel); tr.position.set(x + Math.sign(-x) * 0.4, gy + 7.4, z); scene.add(tr);
  // 街灯
  const arm = cylBetween(new THREE.Vector3(x, gy + 5.6, z), new THREE.Vector3(x - Math.sign(x) * 1.2, gy + 6.0, z), 0.04, M.steel);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d8, emissiveIntensity: 0 }));
  lamp.position.set(x - Math.sign(x) * 1.3, gy + 5.95, z); scene.add(lamp); windowMats.push(lamp.material);
  poles.push({ x, z, gy });
}
[-1, 1].forEach(s => { for (let z = 8; z < 150; z += 17) utilityPole(s * 3.2, z + (s > 0 ? 7 : 0)); });
utilityPole(-SW / 2 - 0.9, 1.0);
utilityPole(SW / 2 + 0.9, 1.0);
for (const s of [-1, 1]) {
  const row = poles.filter(p => Math.sign(p.x) === s).sort((a, b) => a.z - b.z);
  for (let i = 0; i < row.length - 1; i++) for (const [h, dx] of [[9.2, 0.6], [9.2, -0.6], [8.4, 0.4]]) {
    const a = row[i], b = row[i + 1];
    wire(new THREE.Vector3(a.x + dx, a.gy + h, a.z), new THREE.Vector3(b.x + dx, b.gy + h, b.z), 0.5);
  }
}
// 石段の上を横切る電線
wire(new THREE.Vector3(-SW / 2 - 0.9, 9.2, 1.0), new THREE.Vector3(SW / 2 + 0.9, 9.2, 1.0), 0.15);
wire(new THREE.Vector3(-SW / 2 - 0.9, 9.0, 1.0), new THREE.Vector3(12, YT + 9, -6), 0.6);
wire(new THREE.Vector3(SW / 2 + 0.9, 8.4, 1.0), new THREE.Vector3(-14, 9, -6), 0.7);
wire(new THREE.Vector3(-SW / 2 - 0.9, 8.4, 1.0), new THREE.Vector3(-3.2, 8.4, 8), 0.2);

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
for (const i of [3, 9, 15, 25, 31, 37]) {
  const t = treads[i]; const z = t.zc;
  cylBetween(new THREE.Vector3(0, t.y, z), new THREE.Vector3(0, t.y + 4.4, z), 0.035, M.bamboo);
  swingLanterns.push(chochin(0, t.y + 3.6, z, 1));
  if (i % 2) swingLanterns.push(chochin(0, t.y + 2.75, z, 0.9));
}
// 坂上のゲート（看板）
{
  const z = ZEND + 0.15;
  for (const s of [-1, 1]) cylBetween(new THREE.Vector3(s * (SW / 2 + 0.2), YT, z), new THREE.Vector3(s * (SW / 2 + 0.2), YT + 5.2, z), 0.07, M.steel);
  box(SW + 0.8, 0.12, 0.12, M.steel, 0, YT + 4.6, z);
  box(1.8, 0.48, 0.06, M.sign, 0, YT + 5.0, z, scene, false);
  box(0.06, 0.6, 0.06, M.steel, -0.8, YT + 4.9, z); box(0.06, 0.6, 0.06, M.steel, 0.8, YT + 4.9, z);
}
// 擁壁沿いの奉納提灯（インスタンス）
{
  const sGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.4, 16, 1, true);
  const list = [];
  for (let z = -0.5; z > ZEND + 0.3; z -= 0.45) for (const h of [2.6, 3.1]) list.push(new THREE.Vector3(SW / 2 + 0.55, Math.max(groundAt(z), 0) + h + YT * 0.0 + (YT + 1.0 - groundAt(z)) * 0.0 + 1.2, z));
  // 高さは擁壁上部基準で並べる
  list.forEach(p => { p.y = groundAt(p.z) + (p.y - groundAt(p.z)); });
  const im = new THREE.InstancedMesh(sGeo, M.smallLantern, list.length);
  const o = new THREE.Object3D();
  list.forEach((p, i) => { o.position.copy(p); o.rotation.y = Math.PI / 2; o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  im.castShadow = true; scene.add(im);
  for (let z = -0.5; z > ZEND; z -= 3.0) cylBetween(new THREE.Vector3(SW / 2 + 0.55, groundAt(z), z), new THREE.Vector3(SW / 2 + 0.55, groundAt(z) + 3.6, z), 0.03, M.steel);
  wire(new THREE.Vector3(SW / 2 + 0.55, 3.55 + 0.2, -0.5), new THREE.Vector3(SW / 2 + 0.55, YT + 3.55 + 0.2, ZEND + 0.3), 0.05, 0x333333);
}

/* =========================================================
   木々
   ========================================================= */
const leafGeo = new THREE.IcosahedronGeometry(1, 1);
{ const p = leafGeo.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.85 + Math.random() * 0.3; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } leafGeo.computeVertexNormals(); }
function tree(x, z, s = 1, y = null) {
  const gy = y ?? groundAt(z);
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
for (let z = -1.5; z > ZEND; z -= 3.2) tree(SW / 2 + 2.6 + sr(0, 2), z, sr(0.9, 1.3), YT);
for (let i = 0; i < 6; i++) tree(sr(4, 20), sr(-10, -2), sr(0.8, 1.3), YT);
for (let i = 0; i < 14; i++) { const s = srand() < 0.5 ? -1 : 1; tree(s * sr(6, 18), ZEND - sr(2, 30), sr(1.2, 1.9), YT); }
tree(-SW / 2 - 1.2, -0.2, 0.7, 0);

/* =========================================================
   境内：鳥居・社殿
   ========================================================= */
// 境内地面
{
  const top = new THREE.Mesh(new THREE.BoxGeometry(60, YT, 50), [M.side, M.side, M.gravel, M.side, M.stone, M.side]);
  top.position.set(0, YT / 2, ZEND - 25); top.receiveShadow = true; scene.add(top);
  const pt = pavingTex.clone(); pt.needsUpdate = true; pt.repeat.set(1, 8);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 18), new THREE.MeshStandardMaterial({ map: pt, roughness: 0.9 }));
  path.rotation.x = -Math.PI / 2; path.position.set(0, YT + 0.01, ZEND - 9); path.receiveShadow = true; scene.add(path);
}
function torii(z) {
  const g = new THREE.Group(); g.position.set(0, YT, z); scene.add(g);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 4.3, 16), M.torii); p.position.set(s * 1.75, 2.15, 0); p.castShadow = true; g.add(p);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.3, 16), M.torii); base.position.set(s * 1.75, 0.15, 0); g.add(base);
  }
  box(4.4, 0.22, 0.26, M.torii, 0, 3.4, 0, g);
  const kasagi = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.3, 0.42), M.torii); kasagi.position.set(0, 4.42, 0); kasagi.castShadow = true; g.add(kasagi);
  for (const s of [-1, 1]) { const tip = box(0.5, 0.3, 0.42, M.torii, s * 2.8, 4.5, 0, g); tip.rotation.z = s * 0.25; }
  box(5.0, 0.2, 0.34, M.torii, 0, 4.15, 0, g);
  box(0.4, 0.7, 0.08, M.plaque, 0, 3.8, 0.2, g, false);
}
torii(ZEND - 4);
// 石灯籠
function stoneLantern(x, z) {
  const g = new THREE.Group(); g.position.set(x, YT, z); scene.add(g);
  const parts = [[0.5, 0.25, 0.5, 0.12], [0.18, 1.0, 0.18, 0.75], [0.55, 0.15, 0.55, 1.3]];
  for (const [w, h, d, y] of parts) box(w, h, d, M.torii, 0, y, 0, g);
  const fire = box(0.4, 0.4, 0.4, new THREE.MeshStandardMaterial({ color: 0x8f8a82, emissive: 0xffb050, emissiveIntensity: 0 }), 0, 1.58, 0, g);
  windowMats.push(fire.material);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.35, 4), M.torii); roof.position.y = 1.95; roof.rotation.y = Math.PI / 4; g.add(roof);
}
for (const s of [-1, 1]) { stoneLantern(s * 2.2, ZEND - 9); stoneLantern(s * 2.2, ZEND - 13); }
// 社殿
const HAIDEN_Z = ZEND - 19;
{
  const g = new THREE.Group(); g.position.set(0, YT, HAIDEN_Z); scene.add(g);
  box(10, 0.7, 8.5, M.stone, 0, 0.35, 0, g);
  box(8, 3.4, 6, M.wood, 0, 0.7 + 1.7, -0.3, g);
  // 正面の格子戸・柱
  for (let i = -2; i <= 2; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 3.4, 10), M.vermilion); p.position.set(i * 1.9, 2.4, 3.2); p.castShadow = true; g.add(p); }
  box(7.8, 0.25, 0.3, M.vermilion, 0, 3.9, 3.2, g);
  box(7.0, 0.2, 0.2, M.vermilion, 0, 3.1, 3.2, g);
  box(1.6, 1.0, 0.12, M.plaque.clone(), 0, 4.55, 3.35, g, false).rotation.z = 0;
  // 屋根（切妻）
  const shape = new THREE.Shape(); shape.moveTo(-6, 0); shape.lineTo(0, 2.8); shape.lineTo(6, 0); shape.lineTo(5.6, -0.25); shape.lineTo(0, 2.45); shape.lineTo(-5.6, -0.25); shape.closePath();
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 9.4, bevelEnabled: false }), M.copper);
  roof.position.set(0, 4.15, -5.0); roof.castShadow = true; roof.receiveShadow = true; g.add(roof);
  const fill = new THREE.Shape(); fill.moveTo(-5.3, 0); fill.lineTo(0, 2.45); fill.lineTo(5.3, 0); fill.closePath();
  const gable = new THREE.Mesh(new THREE.ExtrudeGeometry(fill, { depth: 9.0, bevelEnabled: false }), M.wood); gable.position.set(0, 4.05, -4.8); g.add(gable);
  box(0.4, 0.4, 9.6, M.copper, 0, 4.15 + 2.75, -0.3, g);
  // 賽銭箱・鈴
  box(1.6, 0.8, 0.7, M.wood, 0, 1.1, 3.9, g);
  for (let i = 0; i < 6; i++) box(0.05, 0.04, 0.66, M.black, -0.65 + i * 0.26, 1.52, 3.9, g);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), M.gold); bell.position.set(0, 3.55, 3.4); g.add(bell);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 8), new THREE.MeshStandardMaterial({ color: 0xd8b04a, roughness: 0.8 })); rope.position.set(0, 2.4, 3.4); g.add(rope);
  for (const s of [-1, 1]) { const strip = box(0.05, 0.9, 0.02, M.white, s * 0.3, 3.5, 3.33, g, false); strip.rotation.z = s * 0.05; }
}

/* =========================================================
   空・光
   ========================================================= */
const sky = new Sky(); sky.scale.setScalar(5000); scene.add(sky);
const U = sky.material.uniforms;
U.turbidity.value = 6; U.rayleigh.value = 1.6; U.mieCoefficient.value = 0.004; U.mieDirectionalG.value = 0.8;
if (U.cloudCoverage) { U.cloudCoverage.value = 0.35; U.cloudDensity.value = 0.45; }
const envScene = new THREE.Scene(); const envSky = new Sky(); envSky.material = sky.material; envSky.scale.setScalar(5000); envScene.add(envSky);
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
for (const [x, y, z, c, d] of [[0, treads[6].y + 3.2, treads[6].zc, 0xffb060, 9], [0, treads[28].y + 3.2, treads[28].zc, 0xffb060, 9], [-2.0, 5.9, 1.0, 0xfff0d8, 14], [0, YT + 3, HAIDEN_Z + 6, 0xffb060, 14]]) {
  const l = new THREE.PointLight(c, 0, d, 1.6); l.position.set(x, y, z); scene.add(l); nightLights.push(l);
}
// 星
const stars = new THREE.Points(
  new THREE.BufferGeometry().setFromPoints(Array.from({ length: 900 }, () => new THREE.Vector3().setFromSphericalCoords(3500, Math.random() * 1.35, Math.random() * Math.PI * 2))),
  new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false }));
scene.add(stars);

const fogDay = new THREE.Color(0xc6d3e0), fogSet = new THREE.Color(0xd9a588), fogNight = new THREE.Color(0x10141f);
const sunWarm = new THREE.Color(0xff9a50), sunWhite = new THREE.Color(0xfff4e4);
let todNow = -1, envDirty = 0;
function setTime(t) {
  if (Math.abs(t - todNow) < 0.0005) return; todNow = t;
  const elev = t < 0.5 ? 50 - (t / 0.5) * 47 : 3 - ((t - 0.5) / 0.5) * 15;
  const az = 24;
  const sp = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elev), THREE.MathUtils.degToRad(az));
  U.sunPosition.value.copy(sp);
  const night = smooth(0.58, 0.9, t);
  const sunI = smooth(-2, 8, elev);
  sun.intensity = sunI * 3.2;
  sun.color.copy(sunWarm).lerp(sunWhite, smooth(4, 30, elev));
  sun.userData.dir = sp;
  moon.intensity = night * 0.45;
  hemi.intensity = 0.55 * (1 - night) + 0.12;
  hemi.color.set(0xbcd4ff).lerp(new THREE.Color(0x30406a), night);
  hemi.groundColor.set(0x5a5048).lerp(new THREE.Color(0x0c0c14), night);
  const fc = t < 0.5 ? fogDay.clone().lerp(fogSet, smooth(0.25, 0.5, t)) : fogSet.clone().lerp(fogNight, smooth(0.5, 0.85, t));
  scene.fog.color.copy(fc);
  renderer.toneMappingExposure = lerp(0.55, 0.75, night) * (t > 0.4 && t < 0.65 ? 0.95 : 1);
  M.lantern.emissiveIntensity = 0.05 + smooth(0.45, 0.8, t) * 2.0;
  M.smallLantern.emissiveIntensity = 0.05 + smooth(0.45, 0.8, t) * 1.8;
  windowMats.forEach(m => m.emissiveIntensity = smooth(0.5, 0.85, t) * 1.3);
  nightLights.forEach(l => l.intensity = smooth(0.5, 0.85, t) * 6);
  stars.material.opacity = smooth(0.7, 0.95, t);
  scene.environmentIntensity = lerp(1, 0.15, night);
  envDirty = 1;
}
function updateEnv(now) {
  if (!envDirty || now - (updateEnv.last || 0) < 400) return;
  updateEnv.last = now; envDirty = 0;
  const rt = pmrem.fromScene(envScene, 0, 1, 10000);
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
function std(c, r = 0.8) { return new THREE.MeshStandardMaterial({ color: c, roughness: r }); }
function limb(r, len, mat) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), mat); m.position.y = -len / 2 - r * 0.3; m.castShadow = true; return m; }
function makePerson(o) {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const skin = std(0xf0c6a4, 0.7);
  const legs = [], arms = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.09, 0.84, 0); body.add(hip);
    const leg = limb(0.065, 0.62, std(o.legs)); hip.add(leg);
    if (o.skirt) { leg.material = skin; }
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.25), std(o.shoes, 0.6)); shoe.position.set(0, -0.8, -0.04); shoe.castShadow = true; hip.add(shoe);
    legs.push(hip);
    const sh = new THREE.Group(); sh.position.set(s * 0.21, 1.34, 0); body.add(sh);
    const arm = limb(0.048, 0.42, std(o.sleeve)); sh.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), skin); hand.position.y = -0.56; sh.add(hand);
    arms.push(sh);
  }
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.32, 4, 12), std(o.top)); torso.scale.set(1, 1, 0.68); torso.position.y = 1.14; torso.castShadow = true; body.add(torso);
  if (o.inner) { const inner = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.4, 0.02), std(o.inner)); inner.position.set(0, 1.18, -0.115); body.add(inner); }
  if (o.skirt) { const sk = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.3, 0.42, 16), std(o.skirt)); sk.position.y = 0.78; sk.castShadow = true; body.add(sk); }
  else { const pel = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.08, 4, 10), std(o.legs)); pel.scale.set(1.1, 1, 0.75); pel.position.y = 0.86; body.add(pel); }
  if (o.bag) { const bag = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.36, 0.12), std(o.bag)); bag.position.set(0, 1.18, 0.17); bag.castShadow = true; body.add(bag); }
  const head = new THREE.Group(); head.position.y = 1.56; body.add(head);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 8), skin); neck.position.y = -0.12; head.add(neck);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.125, 20, 16), skin); face.scale.set(0.95, 1.05, 1); face.castShadow = true; head.add(face);
  const hairM = std(o.hair, 0.6);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.138, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.58), hairM); hair.position.set(0, 0.02, 0.012); hair.castShadow = true; head.add(hair);
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), hairM); hairBack.scale.set(1.02, 0.95, 0.92); hairBack.position.set(0, 0.0, 0.035); head.add(hairBack);
  const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.05), hairM); fringe.position.set(0, 0.07, -0.11); fringe.rotation.x = 0.3; head.add(fringe);
  if (o.pony) { const pt = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.22, 4, 8), hairM); pt.position.set(0, -0.02, 0.16); pt.rotation.x = 0.4; pt.castShadow = true; head.add(pt); }
  if (o.bob) { const bb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.75), hairM); bb.position.set(0, 0.0, 0.025); bb.scale.set(1, 1.0, 1); head.add(bb); }
  if (o.longHair) { const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.3, 4, 10), hairM); back.scale.set(1.1, 1, 0.55); back.position.set(0, -0.16, 0.07); back.castShadow = true; head.add(back); }
  if (o.clip) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.02), std(o.clip, 0.4)); c.position.set(0.09, 0.08, -0.08); c.rotation.z = 0.5; head.add(c); }
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), std(0x1a1210, 0.3)); e.position.set(s * 0.045, 0.0, -0.118); head.add(e); }
  return { root, body, legs, arms, head, phase: 0 };
}
function animPerson(p, moving, dt, jumpK = 0) {
  if (moving) p.phase += dt * 11;
  const a = moving ? Math.sin(p.phase) * 0.6 : lerp(Math.sin(p.phase) * 0.6, 0, 0.5);
  if (!moving) p.phase = lerp(p.phase, Math.round(p.phase / Math.PI) * Math.PI, Math.min(1, dt * 8));
  p.legs[0].rotation.x = a - jumpK * 0.7; p.legs[1].rotation.x = -a - jumpK * 0.3;
  p.arms[0].rotation.x = -a * 0.8 - jumpK * 2.2; p.arms[1].rotation.x = a * 0.8 - jumpK * 0.4;
}
// 主人公：男の子（オリジナルデザイン）
const boy = makePerson({ legs: 0x3b4252, top: 0x2f6f9f, inner: 0xf4f4f0, sleeve: 0x2f6f9f, shoes: 0xf0f0f0, hair: 0x1d1714, bag: 0x7a4f2a });
scene.add(boy.root);

/* =========================================================
   位置系
   ========================================================= */
const PLAZA = 11, BOY_MAX = TOTAL + 3;
const LANE_BOY = 0.85;
function posAt(i, lane) {
  if (i <= 0) { const z = 1.3 - i * 0.9; return new THREE.Vector3(lane, groundAt(z), z); }
  if (i <= TOTAL) { const t = treads[i - 1]; return new THREE.Vector3(lane, t.y, t.zc); }
  const k = i - TOTAL;
  return new THREE.Vector3(lane * Math.max(0.2, 1 - k / PLAZA), YT, ZEND - k * 1.3 + 0.15);
}
function posAtF(s, lane) { const a = Math.floor(s), f = s - a; return posAt(a, lane).lerp(posAt(a + 1, lane), f); }

/* =========================================================
   女の子たち（すべてオリジナルデザイン）
   ========================================================= */
const HAIR = [0x1c1512, 0x3a2a20, 0x5a3c28, 0x7a5236, 0x2a1d18];
const TOPS = [0xf2efe8, 0xe8dcc8, 0xc9d8e8, 0xf0c9c9, 0xd6e6c8, 0x8a9bb8, 0xefe3a8, 0xb89cc8, 0x5c6f8a, 0xf6f6f6];
const BOTTOMS = [0x5d6b8a, 0x3e3a46, 0x9a7b5c, 0x6b8a7a, 0x2f3a52, 0xc8b8a0, 0x8a4a4a];
const CLIPS = [0x9fd0ff, 0xffd23f, 0xff9ab8, 0xffffff, 0x9be0a8];
const pick = a => a[(Math.random() * a.length) | 0];
function randomLook() {
  const style = pick(['long', 'pony', 'bob', 'long']);
  return { legs: 0xf0c6a4, top: pick(TOPS), sleeve: null, skirt: Math.random() < 0.75 ? pick(BOTTOMS) : null, pants: null, shoes: pick([0x6b4a3a, 0x222222, 0xf0f0f0, 0x8a5a3a]),
    hair: pick(HAIR), longHair: style === 'long', pony: style === 'pony', bob: style === 'bob', clip: Math.random() < 0.4 ? pick(CLIPS) : null };
}
function lookToPerson(l) {
  const o = { ...l, sleeve: l.sleeve ?? l.top };
  if (!o.skirt) o.legs = pick(BOTTOMS);
  return makePerson(o);
}

// 運命の女の子 10名
const FATED = [
  { id: 'haruka', move: 'pause', hearts: 5, time: 35, name: '春香', look: { top: 0xf2efe8, skirt: 0x5d6b8a, hair: 0x3a2a20, longHair: true, clip: 0x9fd0ff, shoes: 0x6b4a3a }, clue: '水色の髪飾り', pattern: 'parallel',
    hint: '「歩幅を合わせてくれる人が、好き。」', how: '同じ段に並んで3歩いっしょに歩き、そのままアクション。' },
  { id: 'mio', move: 'normal', hearts: 3, time: 25, name: '澪', look: { top: 0x8a9bb8, skirt: 0x2f3a52, hair: 0x1c1512, bob: true, shoes: 0x222222 }, clue: '黒髪のボブ', pattern: 'still',
    hint: '「追いかけられると、逃げたくなる。」', how: 'すれ違った後、3秒その場で動かずに待つ。戻ってきて隣に来たらアクション。' },
  { id: 'sakura', move: 'run', hearts: 5, time: 30, name: '咲良', look: { top: 0xf0c9c9, skirt: 0xc8b8a0, hair: 0x7a5236, pony: true, clip: 0xff9ab8, shoes: 0xf0f0f0 }, clue: '桃色の髪飾り', pattern: 'drop',
    hint: '「あれ…何か、落としたかも。」', how: '彼女の落とし物がある段でアクションして拾い、彼女に追いついて（1段以内）アクション。' },
  { id: 'nagi', move: 'normal', hearts: 4, time: 35, name: '凪', look: { top: 0xc9d8e8, skirt: 0x6b8a7a, hair: 0x5a3c28, longHair: true, shoes: 0x8a5a3a }, clue: '若草色のスカート', pattern: 'view',
    hint: '「景色の見える場所で、少し立ち止まりたい。」', how: '彼女が踊り場か石段の端で景色を眺めている間に、同じ段へ行ってアクション。' },
  { id: 'kotone', move: 'run', hearts: 4, time: 30, name: '琴音', look: { top: 0xefe3a8, skirt: 0x3e3a46, hair: 0x2a1d18, pony: true, clip: 0xffd23f, shoes: 0x222222 }, clue: '黄色の髪飾り', pattern: 'ahead',
    hint: '「行き先で待っていてくれたら、運命を信じる。」', how: '彼女を追い越して行き先（石段の端）で先に待ち、着いたらアクション。' },
  { id: 'yui', move: 'pace', hearts: 3, time: 35, name: '結衣', look: { top: 0xb89cc8, skirt: 0x5d6b8a, hair: 0x3a2a20, bob: true, clip: 0xffffff, shoes: 0x6b4a3a }, clue: '藤色の上着', pattern: 'glance',
    hint: '「何度か振り返るのは、気づいてほしいから。」', how: '彼女が振り返った瞬間にアクション。これを3回（振り返っていない時に押すとやり直し）。' },
  { id: 'chihiro', move: 'pause', hearts: 5, time: 35, name: '千尋', look: { top: 0xd6e6c8, skirt: 0x9a7b5c, hair: 0x5a3c28, longHair: true, clip: 0x9be0a8, shoes: 0xf0f0f0 }, clue: '若葉色の髪飾り', pattern: 'behind',
    hint: '「一歩うしろを、そっとついてきて。」', how: '彼女と同じ向きで、ちょうど1段うしろを4歩ついて歩き、アクション。' },
  { id: 'rin', move: 'pace', hearts: 1, time: 30, name: '凛', look: { top: 0x5c6f8a, skirt: 0x2f3a52, hair: 0x1c1512, longHair: true, shoes: 0x222222 }, clue: '紺の装い', pattern: 'again',
    hint: '「もう一度、正面から会えたなら。」', how: '彼女を追い越してから向き直り、正面から向かい合ってすれ違う瞬間（1段以内）にアクション。' },
  { id: 'hinata', move: 'normal', hearts: 1, time: 15, name: '陽向', look: { top: 0xf6f6f6, skirt: 0x8a4a4a, hair: 0x7a5236, bob: true, clip: 0xffd23f, shoes: 0x8a5a3a }, clue: '臙脂のスカート', pattern: 'instant',
    hint: '「すれ違う、その一瞬がすべて。」', how: 'すれ違いのスローモーション中、彼女が真横に来た瞬間（1段以内）にアクション。' },
  { id: 'tsumugi', move: 'pace', hearts: 5, time: 30, name: '紬', look: { top: 0xe8dcc8, skirt: 0x6b8a7a, hair: 0x2a1d18, pony: true, clip: 0x9fd0ff, shoes: 0xf0f0f0 }, clue: 'ポニーテール', pattern: 'dance',
    hint: '「楽しい人が好き。上って、下りて、また上って。」', how: '彼女から2段以内で ▲ ▼ ▲ と踏み、続けてアクション。' },
];

const MOVE_LABEL = { normal: 'まっすぐ歩く', pause: 'ときどき立ち止まる', run: 'ときどき走り出す', pace: '行ったり来たりする' };
function makeAgent(look, fated = false) {
  const p = lookToPerson({ legs: 0xf0c6a4, sleeve: null, ...look });
  scene.add(p.root);
  return { p, look, s: 0, idx: 0, dir: -1, cad: 0.6, t: 0, lane: -0.85, state: 'walk', stopT: 0, glance: 0, fated, face: -1 };
}
function removeAgent(a) { scene.remove(a.p.root); }
function placeAgent(a, idx, dir) { a.idx = idx; a.s = idx; a.dir = dir; a.baseDir = dir; a.face = dir; a.t = Math.random() * a.cad; }

/* =========================================================
   サウンド
   ========================================================= */
let ac = null;
function audio() { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } } if (ac && ac.state === 'suspended') ac.resume(); }
function tone(f, dur = 0.08, type = 'triangle', vol = 0.1, slide = 0, delay = 0) {
  if (!ac) return; const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noiseHit(dur = 0.05, vol = 0.08, freq = 900) {
  if (!ac) return; const n = ac.sampleRate * dur | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ac.createBufferSource(); s.buffer = b; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = ac.createGain(); g.gain.value = vol; s.connect(f).connect(g).connect(ac.destination); s.start();
}
const sfx = {
  step: () => noiseHit(0.05, 0.12, 700 + Math.random() * 300),
  act: () => tone(660, 0.12, 'sine', 0.05, 200),
  good: () => { tone(1047, 0.25, 'sine', 0.05); tone(1319, 0.3, 'sine', 0.05, 0, 0.08); },
  bad: () => tone(330, 0.3, 'triangle', 0.06, -120),
  pick: () => { tone(1568, 0.08, 'square', 0.035); tone(2093, 0.2, 'square', 0.035, 0, 0.07); },
  fate: () => { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 1.8, 'sine', 0.045, 0, i * 0.22)); },
  love: () => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 1.6, 'sine', 0.05, 0, i * 0.12)); },
  lost: () => { [523, 494, 440, 392].forEach((f, i) => tone(f, 0.9, 'sine', 0.05, 0, i * 0.3)); },
  kuji: () => { tone(1760, 0.6, 'sine', 0.05); tone(2637, 0.9, 'sine', 0.03, 0, 0.1); },
};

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
  $('best').textContent = `結ばれた運命の人：${n} / ${FATED.length}`;
  renderAlbum();
}
function renderAlbum() {
  const a = album();
  $('album').innerHTML = FATED.map(f => {
    const st = a[f.id];
    return `<div class="card ${st || ''}"><b>${st ? f.name : '？？？'}</b><span>${st === 'love' ? '♥ 成就' : st === 'met' ? '出会った' : '未遭遇'}</span>${st ? `<small>${f.hint}</small><small class="trait">${MOVE_LABEL[f.move]}／♥${f.hearts}／${f.time}秒</small>` : ''}${st === 'love' || st === 'met' ? `<small class="how">攻略：${f.how}</small>` : ''}</div>`;
  }).join('');
}

function toast(msg, ms = 1500) { const t = $('toast'); t.innerHTML = msg; t.style.opacity = 1; clearTimeout(toast.h); toast.h = setTimeout(() => t.style.opacity = 0, ms); }
function subtitle(msg, ms = 3200) { const t = $('subtitle'); t.innerHTML = msg; t.style.opacity = 1; clearTimeout(subtitle.h); subtitle.h = setTimeout(() => t.style.opacity = 0, ms); }
function hud() {
  if (G.phase === 'search') {
    $('who').textContent = '運命の人を探して';
    $('timer').textContent = '';
    $('hearts').textContent = '';
    $('mission').textContent = '石段を行き交う人の中に、運命の人がいる。';
  } else if (G.phase === 'approach') {
    $('who').textContent = fatedDef.name;
    $('timer').textContent = `残り ${Math.max(0, G.left).toFixed(0)}秒`;
    $('hearts').textContent = '♥'.repeat(G.heart) + '♡'.repeat(G.maxHeart - G.heart);
    $('mission').innerHTML = fatedDef.hint + (G.progress ? `　<b>${G.progress}</b>` : '');
  }
}

/* ---------- おみくじ（運試し） ---------- */
const KUJI = [
  { k: '大吉', look: true, dir: true, hint: true },
  { k: '中吉', look: true, dir: true, hint: false },
  { k: '小吉', look: true, dir: false, hint: false },
  { k: '吉', look: false, dir: true, hint: false },
  { k: '末吉', look: false, dir: false, hint: false },
];
function drawKuji() {
  const r = Math.random();
  return KUJI[r < 0.12 ? 0 : r < 0.32 ? 1 : r < 0.57 ? 2 : r < 0.82 ? 3 : 4];
}

function clearAgents() {
  npcs.forEach(removeAgent); npcs = [];
  if (fated) removeAgent(fated); fated = null;
}
function startGame() {
  audio();
  clearAgents();
  const fi = (Math.random() * FATED.length) | 0;
  fatedDef = FATED[fi];
  const kuji = drawKuji();
  Object.assign(G, {
    mode: 'kuji', phase: 'search', idx: 0, prev: 0, stepT: 1, dir: 1, face: 1, jumpT: -1,
    time: 0, timeScale: 1, camCut: true, passing: false, passT: 0, stillT: 0, inputs: [],
    left: APPROACH_TIME, heart: MAX_HEART, maxHeart: MAX_HEART, progress: '', cnt: 0, picked: false, endT: -1, result: null,
    tod: 0.28 + Math.random() * 0.26, fatedT: 4 + Math.random() * 6, fromTop: Math.random() < 0.65, kuji, wave: 0,
  });
  // 通りすがりの女の子たち
  for (let i = 0; i < 5; i++) {
    const a = makeAgent(randomLook());
    a.cad = 0.45 + Math.random() * 0.35; a.lane = -0.5 - Math.random() * 0.9;
    placeAgent(a, 3 + ((Math.random() * (TOTAL - 4)) | 0), Math.random() < 0.5 ? 1 : -1);
    npcs.push(a);
  }
  boyPos.copy(posAt(0, LANE_BOY));
  boy.root.visible = true; boy.root.rotation.set(0, 0, 0); boy.body.rotation.set(0, 0, 0);
  dropMesh.visible = false; dropGlow.intensity = 0; petals.visible = false;
  controls.enabled = false;
  ['title', 'clear', 'explorePanel'].forEach(id => $(id).classList.add('hidden'));
  $('bars').classList.remove('on');
  // おみくじ表示
  const lines = [];
  if (kuji.dir) lines.push(`待ち人　${G.fromTop ? '上より' : '下より'}来たる`);
  if (kuji.look) lines.push(`目印　${fatedDef.clue}`);
  if (kuji.hint) lines.push(`縁　${fatedDef.how}`);
  if (!lines.length) lines.push('待ち人　来たる。ただし、しるしは無し。');
  $('kujiK').textContent = kuji.k;
  $('kujiLines').innerHTML = lines.map(l => `<p>${l}</p>`).join('');
  $('kujiScreen').classList.remove('hidden');
  sfx.kuji();
}
function beginWalk() {
  $('kujiScreen').classList.add('hidden');
  ['hud', 'pads'].forEach(id => $(id).classList.remove('hidden'));
  G.mode = 'play';
  hud(); toast('須賀神社　男坂');
}
function toTitle() {
  G.mode = 'title'; controls.enabled = false;
  ['hud', 'pads', 'clear', 'explorePanel', 'kujiScreen'].forEach(id => $(id).classList.add('hidden'));
  $('title').classList.remove('hidden'); $('bars').classList.remove('on');
  boy.root.visible = false; clearAgents(); dropMesh.visible = false; petals.visible = false;
  showBest();
}
function startExplore() {
  G.mode = 'explore';
  $('title').classList.add('hidden'); $('explorePanel').classList.remove('hidden');
  boy.root.visible = true; boyPos.copy(posAt(14, LANE_BOY)); boy.root.position.copy(boyPos); boy.root.rotation.y = 0;
  controls.enabled = true; setView('top');
  setTime(+$('tod').value);
}

/* ---------- 入力 ---------- */
function tryStep(d) {
  if (G.mode !== 'play' || G.stepT < 1 || G.endT >= 0) return false;
  const n = G.idx + d;
  if (n < 0 || n > BOY_MAX) return false;
  G.prev = G.idx; G.idx = n; G.stepT = 0; G.stillT = 0;
  if (d !== G.dir && !G.passing) { G.dir = d; G.camCut = true; } else G.dir = d;
  G.face = d; sfx.step();
  G.inputs.push({ d, t: G.time }); if (G.inputs.length > 6) G.inputs.shift();
  return true;
}
function action() {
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
  else if ([' ', 'j', 'J', 'Enter'].includes(k)) { if (e.repeat) return; if (G.mode === 'title' && k === 'Enter') startGame(); else action(); e.preventDefault(); }
});
addEventListener('keyup', e => {
  if (['ArrowUp', 'w', 'W'].includes(e.key)) held.up = false;
  if (['ArrowDown', 's', 'S'].includes(e.key)) held.down = false;
});
$('start').onclick = startGame; $('retry').onclick = startGame; $('totitle').onclick = toTitle;
$('kujiGo').onclick = beginWalk;
$('explore').onclick = startExplore; $('exitExplore').onclick = toTitle;
$('albumBtn').onclick = () => $('albumWrap').classList.toggle('hidden');
$('tod').oninput = e => setTime(+e.target.value);

/* ---------- 散策モード ---------- */
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.enabled = false; controls.maxDistance = 120; controls.minDistance = 1;
const VIEWS = {
  top: [[0.9, YT + 1.6, ZEND + 0.4], [0.2, -6, 40]],
  bottom: [[0.3, 1.5, 9.5], [0, 4.5, -8]],
  side: [[-9, 9, 2], [0, 3, -6]],
  shrine: [[3, YT + 2.5, ZEND - 7], [0, YT + 3, HAIDEN_Z]],
};
function setView(v) { const [p, t] = VIEWS[v]; camera.position.set(...p); controls.target.set(...t); controls.update(); }
document.querySelectorAll('#explorePanel .presets button').forEach(b => b.onclick = () => setView(b.dataset.v));

/* =========================================================
   攻略パターン
   ========================================================= */
const B = () => G.idx;
function near(n) { return Math.abs(fated.idx - G.idx) <= n; }
function miss(msg = '…伝わらなかったみたい') {
  if (!near(5)) { toast('遠すぎて気づいてもらえない', 900); return; }
  G.heart--; sfx.bad(); toast(msg, 1000); hud();
  if (G.heart <= 0) lose('彼女は戸惑って、去っていった。');
}
function win() {
  if (G.endT >= 0) return;
  G.result = 'love'; G.endT = 0; sfx.love();
  fated.state = 'love'; $('bars').classList.add('on');
  subtitle(`${fatedDef.name}「……また、会えたね。」`, 3500);
  petals.visible = true;
  const c = boy.root.position;
  petalData.forEach(d => { d.p.set(c.x + (Math.random() - 0.5) * 6, c.y + Math.random() * 6 + 1, c.z + (Math.random() - 0.5) * 6); d.v.set((Math.random() - 0.5) * 0.4, -0.4 - Math.random() * 0.4, (Math.random() - 0.5) * 0.4); });
}
function lose(msg) {
  if (G.endT >= 0) return;
  G.result = 'lost'; G.endT = 0; G.lostMsg = msg; sfx.lost();
  subtitle(msg, 3000);
}
function onFatedStep() { // 彼女が一歩進む直前
  const p = fatedDef.pattern;
  if (G.phase !== 'approach') return;
  if (p === 'parallel') {
    G.cnt = (G.idx === fated.idx) ? G.cnt + 1 : 0;
    G.progress = G.cnt ? `並んで ${Math.min(G.cnt, 3)}歩` : '';
  }
  if (p === 'behind') {
    G.cnt = (G.idx === fated.idx - fated.baseDir && G.face === fated.baseDir) ? G.cnt + 1 : 0;
    G.progress = G.cnt ? `うしろを ${Math.min(G.cnt, 4)}歩` : '';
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
      if (!G.picked && dropItem !== null && G.idx === dropItem) { G.picked = true; dropMesh.visible = false; dropGlow.intensity = 0; sfx.pick(); G.progress = '落とし物を拾った'; toast('落とし物を拾った'); hud(); }
      else if (G.picked && near(1)) win(); else miss(); break;
    case 'view': if (f.state === 'gaze' && G.idx === f.idx) win(); else miss(); break;
    case 'ahead': if (G.waitedFirst && G.idx === G.endIdx && near(1)) win(); else miss(); break;
    case 'glance':
      if (f.glance > 0.5 && near(8)) {
        if (!f.glanceCounted) { f.glanceCounted = true; G.cnt++; sfx.good(); G.progress = `目が合った ${G.cnt}/3`; hud(); if (G.cnt >= 3) win(); }
      } else { G.cnt = 0; G.progress = ''; miss('タイミングが違ったみたい'); }
      break;
    case 'behind': if (G.cnt >= 4 && G.idx === f.idx - f.baseDir) win(); else miss(); break;
    case 'again': {
      const ahead = (G.idx - f.idx) * f.baseDir;
      if (G.face === -f.baseDir && ahead >= 0 && ahead <= 1) win(); else miss(); break;
    }
    case 'instant': miss('もう、あの瞬間は過ぎてしまった'); break;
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
      if (a.fated && f === 'view' && a.idx === G.viewIdx) { a.state = 'gaze'; a.stopT = 9; subtitle(`${fatedDef.name}は景色を眺めている`, 2000); }
      if (a.fated && f === 'ahead' && a.idx === G.endIdx) { a.state = 'pause'; a.stopT = 2.0; }
    }
    if (f && a.move === 'run') { // 走り出す：6秒周期のうち2秒は駆け足
      a.mClock += dt; const running = (a.mClock % 6) < 2;
      a.curCad = running ? 0.26 : a.cad;
      if (running && !a.wasRunning) subtitle(`${fatedDef.name}が駆け出した！`, 1200);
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
      if (Math.abs(G.idx - a.idx) <= 0) { a.state = 'wait'; a.stopT = 6; subtitle(`${fatedDef.name}「……あの、」`, 2000); }
      else { a.idx += d; a.face = d; }
    }
  } else if (a.state === 'wait') {
    a.stopT -= dt; a.face = Math.sign(G.idx - a.idx) || -a.dir;
    if (a.stopT <= 0) { a.state = 'walk'; a.face = a.dir; }
  } else if (a.state === 'love') {
    a.face = -G.face;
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
  G.tod = Math.min(0.68, G.tod + rdt * 0.0012);
  setTime(G.tod);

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
  if (G.wave > 0) { G.wave -= dt; boy.arms[1].rotation.x = -2.6; boy.arms[1].rotation.z = 0.3; } else boy.arms[1].rotation.z = 0;

  // 通行人
  for (const a of npcs) {
    updateAgent(a, dt);
    a.p.root.visible = !(G.result === 'love' && Math.abs(a.s - G.idx) < 4);
    if (a.idx < -8 || a.idx > TOTAL + 8) {
      removeAgent(a);
      const n = makeAgent(randomLook()); n.cad = 0.45 + Math.random() * 0.35; n.lane = -0.5 - Math.random() * 0.9;
      const top = Math.random() < 0.5; placeAgent(n, top ? TOTAL + 6 : -6, top ? -1 : 1);
      npcs[npcs.indexOf(a)] = n;
    }
  }

  // 運命の女の子の登場
  if (!fated && G.phase === 'search') {
    G.fatedT -= dt;
    if (G.fatedT <= 0) {
      fated = makeAgent({ legs: 0xf0c6a4, ...fatedDef.look }, true);
      fated.cad = 0.62; fated.lane = -0.85;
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
        subtitle('――この人だ。', 2400);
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
      if (G.left <= 0) lose(`${fatedDef.name}の姿は、人混みに消えた。`);
      if (fated.idx < -9 || fated.idx > TOTAL + 9) lose(`${fatedDef.name}は行ってしまった。`);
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
    if (G.endT > (G.result === 'love' ? 5 : 3)) finish();
  }
}
function startApproach() {
  G.phase = 'approach'; G.left = fatedDef.time; G.heart = G.maxHeart = fatedDef.hearts; G.cnt = 0; G.progress = ''; G.stillT = 0;
  const p = fatedDef.pattern, f = fated;
  f.baseDir = f.dir; f.move = fatedDef.move; f.mClock = 0; f.paceN = 0; f.stepN = 0;
  subtitle(`${fatedDef.name}　${fatedDef.hint}`, 4200);
  if (p === 'drop') { dropItem = clamp(f.idx, 1, TOTAL); const q = posAt(dropItem, f.lane); dropMesh.position.set(q.x + 0.4, q.y + 0.02, q.z); dropMesh.visible = true; dropGlow.position.set(q.x, q.y + 0.3, q.z); }
  if (p === 'view') G.viewIdx = f.dir < 0 ? (f.idx > N1 ? N1 : 0) : (f.idx < N1 ? N1 : TOTAL);
  if (p === 'ahead') { G.endIdx = f.dir < 0 ? 0 : TOTAL; G.waitedFirst = false; }
  if (p === 'parallel' || p === 'behind') f.cad = 0.8;
  if (p === 'again' || p === 'ahead') f.cad = 0.75;
  if (p === 'dance' || p === 'glance') f.cad = 0.9;
  hud();
}
function approachUpdate(dt) {
  const p = fatedDef.pattern, f = fated;
  if (p === 'still') {
    if (f.state === 'walk' && G.stillT > 3 && Math.abs(f.idx - G.idx) < 14) { f.state = 'return'; f.t = 0; G.progress = '振り向いた…！'; }
    if (f.state === 'return' && G.stillT < 0.05) { f.state = 'walk'; f.face = f.dir; G.progress = ''; }
  }
  if (p === 'ahead') {
    const before = (G.endIdx - f.idx) * f.baseDir > 0;
    if (G.idx === G.endIdx && before && !G.waitedFirst) { G.waitedFirst = true; G.progress = '先回りした'; sfx.good(); }
    if (G.idx !== G.endIdx && f.state !== 'pause') G.waitedFirst = G.waitedFirst && G.idx === G.endIdx;
  }
  if (p === 'dance' && near(2) && f.state === 'walk') { f.state = 'pause'; f.stopT = 3; }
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
  $('clearTitle').textContent = ok ? '恋愛成就' : 'すれ違いのまま…';
  $('clearmsg').innerHTML = ok
    ? `運命の人　<b>${fatedDef.name}</b>　と結ばれた。<br>タイム ${G.time.toFixed(1)}秒　／　おみくじ ${G.kuji.k}`
    : `運命の人は　<b>${fatedDef.name}</b>　だった。<br>${G.lostMsg || ''}`;
  $('kuji').textContent = ok ? '縁結び' : '未練';
  $('kujitext').innerHTML = ok ? `${fatedDef.hint}<br><small>結ばれた運命の人 ${n} / ${FATED.length}</small>`
    : `${fatedDef.hint}<br><small>攻略：${fatedDef.how}</small>`;
  ['hud', 'pads'].forEach(id => $(id).classList.add('hidden'));
  $('bars').classList.remove('on'); $('subtitle').style.opacity = 0;
  $('clear').classList.remove('hidden');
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
  } else if (G.mode === 'explore') {
    controls.update(); placeSun(controls.target); return;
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
      // 下る：階段の上から下を見る
      wantPos = tmpV.set(b.x - 0.15, b.y + 2.6, b.z - 3.2);
      wantLook = tmpL.set(b.x * 0.4, b.y - 1.2, b.z + 6);
    }
    if (G.camCut) { camPos.copy(wantPos); camLook.copy(wantLook); G.camCut = false; }
    else { const k = 1 - Math.exp(-rate * dt); camPos.lerp(wantPos, k); camLook.lerp(wantLook, k); }
  }
  camera.position.copy(camPos); camera.lookAt(camLook);
  placeSun(G.mode === 'title' || G.mode === 'kuji' ? new THREE.Vector3(0, YT * 0.5, ZEND * 0.5) : boy.root.position);
}

/* =========================================================
   ループ
   ========================================================= */
let last = performance.now();
function frame(now) {
  const rdt = Math.min(0.05, (now - last) / 1000); last = now;
  if (G.mode === 'play') updatePlay(rdt);
  else if (G.mode === 'title' || G.mode === 'kuji') setTime(0.4);
  const tt = now / 1000;
  swingLanterns.forEach((l, i) => { l.rotation.z = Math.sin(tt * 1.3 + i) * 0.04; });
  if (U.time) U.time.value = tt;
  updateCamera(rdt, now);
  updateEnv(now);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
setTime(0.4); updateEnv(1e9);
boy.root.visible = false;
showBest();
$('loading').classList.add('hidden');
requestAnimationFrame(frame);

// テスト・デバッグ用
window.__stairway = { get G() { return G; }, get fated() { return fated; }, get def() { return fatedDef; }, get dropItem() { return dropItem; }, FATED, TOTAL, tryStep, action, startGame, beginWalk,
  forceFated(i) { fatedDef = FATED[i]; }, sim(sec) { for (let t = 0; t < sec && G.mode === 'play'; t += 0.05) updatePlay(0.05); }, held };
