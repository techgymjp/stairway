// キャラクター（すべてオリジナルデザイン）
// アニメ調のセル塗り（2階調＋リムライト）＋輪郭線、描き込みの顔（まばたき・笑顔・悲しみ）、
// 髪型 12 種・服装 10 種を組み合わせて、登場人物ごとに違う見た目にする
import * as THREE from 'three';

const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ---------- セル塗りのマテリアル ---------- */
// 景色の露出・トーンマップに左右されず、肌や服をアニメの色のまま見せる
export const CEL = {
  dir: { value: new THREE.Vector3(0.3, 0.9, 0.4).normalize() },
  lit: { value: new THREE.Color(1, 1, 1) },
  shade: { value: new THREE.Color(0.8, 0.74, 0.86) },
};
const NIGHT = new THREE.Color(0.46, 0.52, 0.72), EVE = new THREE.Color(1.0, 0.84, 0.72), MORN = new THREE.Color(1.0, 0.93, 0.9);
const SHADE = new THREE.Color(0.8, 0.73, 0.86);
export function setCelLight(dir, elev = 40, morning = false) {
  CEL.dir.value.copy(dir).normalize();
  const day = sstep(-6, 10, elev), low = 1 - sstep(4, 26, elev);
  const c = new THREE.Color(1, 1, 1).lerp(morning ? MORN : EVE, low * day);
  CEL.lit.value.copy(NIGHT).lerp(c, day);
  CEL.shade.value.copy(CEL.lit.value).multiply(SHADE);
}
const celVS = `
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
varying vec3 vN; varying vec2 vUv; varying vec3 vW;
void main() {
  vUv = uv; vN = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz;
  vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}`;
const celFS = `
uniform vec3 color; uniform sampler2D map; uniform float useMap; uniform float soft;
uniform vec3 cDir; uniform vec3 cLit; uniform vec3 cShade;
varying vec3 vN; varying vec2 vUv; varying vec3 vW;
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  vec3 c = color; if (useMap > 0.5) c *= texture2D(map, vUv).rgb;
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  float k = max(smoothstep(-0.04, 0.08, dot(n, cDir)), soft);
  vec3 col = c * mix(cShade, cLit, k);
  vec3 v = normalize(cameraPosition - vW);
  col += pow(1.0 - max(dot(n, v), 0.0), 4.0) * 0.14 * cLit;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
function celMat(color, { map = null, soft = 0, side = THREE.FrontSide } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      color: { value: new THREE.Color(color) }, map: { value: map }, useMap: { value: map ? 1 : 0 }, soft: { value: soft },
      cDir: CEL.dir, cLit: CEL.lit, cShade: CEL.shade, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    },
    vertexShader: celVS, fragmentShader: celFS, fog: true, side,
  });
}
const matCache = new Map();
function cel(color) { const k = 'c' + color; if (!matCache.has(k)) matCache.set(k, celMat(color)); return matCache.get(k); }
const celDouble = c => { const k = 'd' + c; if (!matCache.has(k)) matCache.set(k, celMat(c, { side: THREE.DoubleSide })); return matCache.get(k); };

const outlineMat = new THREE.MeshBasicMaterial({ color: 0x2a1c22, side: THREE.BackSide });
function outlined(mesh, w = 0.01) {
  mesh.castShadow = true;
  if (!w) return mesh;
  const g = mesh.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
  const r = g.boundingSphere.radius || 0.1;
  const o = new THREE.Mesh(g, outlineMat);
  o.scale.setScalar(1 + w / r); o.raycast = () => {}; o.castShadow = false;
  mesh.add(o);
  return mesh;
}
function M(geo, color, line = 0.01, double = false) { return outlined(new THREE.Mesh(geo, double ? celDouble(color) : cel(color)), line); }
const hex = c => '#' + c.toString(16).padStart(6, '0');
const shadeHex = (c, k) => { const x = new THREE.Color(c); x.offsetHSL(0, 0, k); return x.getHex(); };

/* ---------- 顔テクスチャ ---------- */
// 球のUVで正面(-Z)は u=0.75。キャンバス 1024x512 の x=768 が顔の中心。
function faceCanvas(o, mode) {
  const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = hex(o.skin); g.fillRect(0, 0, W, H);
  const boy = !!o.boy;
  const cx = 768, ey = 270, dx = boy ? 56 : 60;
  const line = '#2a1a1e';
  // 頬（女の子は斜線入りの照れ）
  for (const s of [-1, 1]) {
    const bx = cx + s * 80, by = ey + 56;
    const gr = g.createRadialGradient(bx, by, 2, bx, by, 38);
    gr.addColorStop(0, boy ? 'rgba(255,150,140,.18)' : 'rgba(255,120,140,.5)'); gr.addColorStop(1, 'rgba(255,120,140,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(bx, by, 40, 22, 0, 0, 7); g.fill();
    if (!boy) { g.strokeStyle = 'rgba(230,90,110,.45)'; g.lineWidth = 3; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(bx + i * 12 - 4, by + 6); g.lineTo(bx + i * 12 + 4, by - 6); g.stroke(); } }
  }
  // 眉
  g.strokeStyle = hex(o.brow); g.lineCap = 'round'; g.lineWidth = boy ? 10 : 6;
  for (const s of [-1, 1]) {
    const by = ey - (boy ? 62 : 70) + (mode === 'happy' ? -4 : 0);
    const inner = cx + s * (dx - 34), outer = cx + s * (dx + 30);
    g.beginPath();
    if (mode === 'sad') { g.moveTo(inner, by - 10); g.quadraticCurveTo(cx + s * dx, by - 6, outer, by + 8); }
    else if (boy) { g.moveTo(inner, by + 6); g.lineTo(cx + s * (dx + 6), by - 2); g.lineTo(outer, by + 2); } // きりっとした直線眉
    else { g.moveTo(inner, by + 2); g.quadraticCurveTo(cx + s * dx, by - 10, outer, by + 6); }
    g.stroke();
  }
  // 目
  const ew = boy ? 27 : 33, eh = boy ? 32 : 50;
  const irisCol = new THREE.Color(o.eye), irisLight = irisCol.clone().lerp(new THREE.Color(1, 1, 1), 0.55);
  for (const s of [-1, 1]) {
    const x = cx + s * dx;
    if (mode === 'blink') {
      g.strokeStyle = line; g.lineWidth = 7; g.beginPath(); g.moveTo(x - ew, ey + 6); g.quadraticCurveTo(x, ey + 18, x + ew, ey + 6); g.stroke();
      if (!boy) { g.lineWidth = 4; g.beginPath(); g.moveTo(x + s * ew, ey + 6); g.lineTo(x + s * (ew + 10), ey); g.stroke(); }
      continue;
    }
    if (mode === 'happy') {
      g.strokeStyle = line; g.lineWidth = 8; g.beginPath(); g.moveTo(x - ew, ey + 12); g.quadraticCurveTo(x, ey - 24, x + ew, ey + 12); g.stroke();
      continue;
    }
    // 白目
    g.fillStyle = '#fffdfb'; g.beginPath(); g.ellipse(x, ey + 4, ew, eh, 0, 0, 7); g.fill();
    // 虹彩：上が濃く、下が明るいグラデーション
    const iy = ey + (mode === 'sad' ? 14 : 8);
    const ir = g.createLinearGradient(0, iy - eh, 0, iy + eh);
    ir.addColorStop(0, '#1a1012'); ir.addColorStop(0.4, hex(irisCol.getHex())); ir.addColorStop(1, hex(irisLight.getHex()));
    g.fillStyle = ir; g.beginPath(); g.ellipse(x + s * 2, iy, ew * 0.8, eh * 0.86, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(20,10,14,.6)'; g.lineWidth = 2.5; g.stroke();
    g.fillStyle = '#140c10'; g.beginPath(); g.ellipse(x + s * 2, iy + 3, ew * 0.34, eh * 0.4, 0, 0, 7); g.fill();
    // ハイライト（女の子は大きめ＋きらめき）
    g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(x + s * 2 - ew * 0.32, iy - eh * 0.36, boy ? 6 : 10, boy ? 7 : 13, -0.4, 0, 7); g.fill();
    g.beginPath(); g.ellipse(x + s * 2 + ew * 0.3, iy + eh * 0.42, boy ? 3 : 5, boy ? 3 : 5, 0, 0, 7); g.fill();
    if (!boy) { g.globalAlpha = 0.55; g.beginPath(); g.ellipse(x + s * 2, iy + eh * 0.55, ew * 0.45, 5, 0, 0, 7); g.fill(); g.globalAlpha = 1; }
    if (mode === 'sad') { // 伏し目：上まぶたを下げる
      g.fillStyle = hex(o.skin); g.fillRect(x - ew - 8, ey - eh - 20, ew * 2 + 16, eh * 0.7 + 20);
      g.strokeStyle = line; g.lineWidth = 8; g.beginPath(); g.moveTo(x - ew - 4, ey - eh * 0.3 + 4); g.quadraticCurveTo(x, ey - eh * 0.42, x + ew + 4, ey - eh * 0.3 + 4); g.stroke();
      g.fillStyle = 'rgba(170,220,255,.85)'; g.beginPath(); g.ellipse(x + s * (ew - 6), ey + eh + 10, 5, 9, 0, 0, 7); g.fill(); // 涙
      continue;
    }
    // 上まぶた・まつげ
    g.strokeStyle = line; g.lineCap = 'round';
    if (boy) { // 切れ長：目尻が少し上がる
      g.lineWidth = 9; g.beginPath(); g.moveTo(x - s * (ew + 2), ey - eh * 0.45); g.quadraticCurveTo(x, ey - eh - 8, x + s * (ew + 8), ey - eh * 0.75); g.stroke();
      g.lineWidth = 3; g.beginPath(); g.moveTo(x - ew * 0.5, ey + eh + 3); g.lineTo(x + ew * 0.6, ey + eh + 1); g.stroke();
    } else {
      // たれ目気味のやさしい上まぶた（目頭が高く、目尻へ下がる）
      g.lineWidth = 9; g.beginPath(); g.moveTo(x - s * (ew - 2), ey - eh * 0.62); g.quadraticCurveTo(x + s * 6, ey - eh - 16, x + s * (ew + 8), ey - eh * 0.1); g.stroke();
      g.lineWidth = 4; // 目尻のまつげ
      g.beginPath(); g.moveTo(x + s * (ew + 6), ey - eh * 0.12); g.lineTo(x + s * (ew + 16), ey + eh * 0.02); g.stroke();
      g.beginPath(); g.moveTo(x + s * (ew + 2), ey - eh * 0.4); g.lineTo(x + s * (ew + 14), ey - eh * 0.34); g.stroke();
      g.lineWidth = 3; g.beginPath(); g.moveTo(x - ew * 0.6, ey + eh + 4); g.quadraticCurveTo(x, ey + eh + 9, x + ew * 0.6, ey + eh + 4); g.stroke();
    }
  }
  // 鼻
  g.strokeStyle = 'rgba(170,100,95,.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx + 2, ey + 52); g.lineTo(cx - 3, ey + 59); g.stroke();
  // 口
  g.strokeStyle = '#8a3a40'; g.lineWidth = 5; g.lineCap = 'round';
  if (mode === 'happy') {
    g.fillStyle = '#a83a46'; g.beginPath(); g.moveTo(cx - 18, ey + 80); g.quadraticCurveTo(cx, ey + 106, cx + 18, ey + 80); g.closePath(); g.fill();
    g.fillStyle = '#ff9aaa'; g.beginPath(); g.ellipse(cx, ey + 94, 8, 4, 0, 0, 7); g.fill();
  } else if (mode === 'sad') {
    g.beginPath(); g.moveTo(cx - 12, ey + 88); g.quadraticCurveTo(cx, ey + 80, cx + 12, ey + 88); g.stroke();
  } else if (boy) { // 少しだけ口角を上げる
    g.beginPath(); g.moveTo(cx - 12, ey + 84); g.quadraticCurveTo(cx + 2, ey + 89, cx + 13, ey + 81); g.stroke();
  } else { // ω 型の小さな口
    g.beginPath(); g.moveTo(cx - 13, ey + 82); g.quadraticCurveTo(cx - 6, ey + 89, cx, ey + 83); g.quadraticCurveTo(cx + 6, ey + 89, cx + 13, ey + 82); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/* ---------- 髪 ---------- */
function strand(len, r, color, line = 0.006) {
  const geo = new THREE.ConeGeometry(r, len, 8, 1); geo.translate(0, -len / 2, 0); // 付け根が原点、下に垂れる
  return M(geo, color, line);
}
// 後ろ髪のカーテン（半円筒、下へ広がる）
function curtain(rTop, rBot, len, color, arc = Math.PI * 1.25, wave = 0) {
  const geo = new THREE.CylinderGeometry(rTop, rBot, len, 28, 6, true, -arc / 2, arc); // 背中側（+Z）を中心に
  geo.translate(0, -len / 2, 0);
  { // 毛先をギザギザに、房の段差をつける
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i); let y = p.getY(i); const a = Math.atan2(z, x), d = -y / len;
      const k = 1 + Math.sin(a * 9) * wave * d + Math.abs(Math.sin(a * 7)) * 0.05 * d;
      if (d > 0.99) y += (Math.round(a / (arc / 28)) % 2 ? 0.06 : 0) * len;
      p.setXYZ(i, x * k, y, z * k);
    }
    geo.computeVertexNormals();
  }
  return M(geo, color, 0.008, true);
}
function braid(len, color, n = 7) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) { const b = M(new THREE.SphereGeometry(0.034 - i * 0.002, 10, 8), color, 0.005); b.position.y = -i * len / n; b.scale.set(1, 1.3, 1); g.add(b); }
  return g;
}
function tie(color) { return M(new THREE.TorusGeometry(0.03, 0.013, 8, 14), color, 0.004); }
function bow(color, s = 1) {
  const g = new THREE.Group();
  for (const sd of [-1, 1]) { const w = M(new THREE.ConeGeometry(0.035 * s, 0.07 * s, 4), color, 0.004); w.rotation.z = sd * Math.PI / 2; w.position.x = sd * 0.035 * s; g.add(w); }
  g.add(M(new THREE.SphereGeometry(0.016 * s, 8, 6), color, 0.003));
  return g;
}
function buildHair(head, o) {
  const H = o.hair, st = o.hairStyle;
  const sway = new THREE.Group(); head.add(sway);
  // 頭を包む殻（顔より 1.5cm 以上外側にして、顔と重ならないようにする）
  const cap = M(new THREE.SphereGeometry(0.178, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.52), H, 0.009);
  cap.position.set(0, 0.012, 0.012); cap.scale.set(1.03, 1.0, 1.05); cap.rotation.x = 0.42; head.add(cap); // おでこ側を上げる
  const back = M(new THREE.SphereGeometry(0.176, 24, 16, 0, Math.PI, 0, Math.PI * 0.78), H, 0.009);
  back.position.set(0, 0.0, 0.012); back.scale.set(1.03, 1.0, 1.06); head.add(back);
  // 前髪
  if (st === 'hime') { // ぱっつん
    const f = M(new THREE.CylinderGeometry(0.176, 0.184, 0.1, 24, 1, true, Math.PI * 0.62, Math.PI * 0.76), H, 0.006, true);
    f.position.set(0, 0.1, 0.012); head.add(f);
  } else {
    const n = o.boy ? 7 : 9;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) - 0.5;
      const s = strand(o.boy ? 0.13 : 0.115, o.boy ? 0.046 : 0.042, H);
      s.position.set(t * 0.26, 0.15, -0.135 + Math.abs(t) * 0.06);
      const swept = o.boy ? 0.38 : st === 'side' || st === 'wavy' ? 0.2 : 0;
      s.rotation.set(0.22, 0, -t * 0.6 + swept + (i % 2 ? 0.07 : -0.07));
      if (!o.boy) s.scale.set(1.25, 0.9, 0.55); // 女の子は平たい房でやわらかく
      head.add(s);
    }
  }
  // 横の髪
  const sideLen = { hime: 0.3, bob: 0.2, short: 0.12, boy: 0.1 }[st] ?? 0.22;
  for (const sd of [-1, 1]) {
    const s = strand(sideLen, 0.042, H);
    s.position.set(sd * 0.155, 0.07, -0.07); s.rotation.set(-0.05, 0, sd * 0.1); head.add(s);
  }
  if (o.boy) { // 襟足と後頭部の毛流れ（すっきりした短髪）
    for (let i = 0; i < 5; i++) { const t = i / 4 - 0.5; const s = strand(0.1, 0.046, H); s.position.set(t * 0.2, 0.0, 0.16 - Math.abs(t) * 0.04); s.rotation.set(0.3, 0, -t * 0.5); head.add(s); }
    for (let i = 0; i < 3; i++) { const s = strand(0.1, 0.05, H); s.position.set((i - 1) * 0.09, 0.13, 0.12); s.rotation.set(0.95, 0, (i - 1) * 0.3); head.add(s); }
    return sway;
  }
  const acc = o.clip ?? 0xd04060;
  switch (st) {
    case 'long': case 'hime': case 'half': case 'wavy': {
      const c = curtain(0.17, st === 'wavy' ? 0.22 : 0.18, st === 'half' ? 0.4 : 0.46, H, Math.PI * 1.25, st === 'wavy' ? 0.08 : 0);
      c.position.set(0, 0.02, 0.012); sway.add(c);
      if (st === 'half') { const b = bow(acc, 1.3); b.position.set(0, 0.08, 0.19); head.add(b); }
      break;
    }
    case 'pony': {
      const tt = tie(acc); tt.position.set(0, 0.1, 0.18); tt.rotation.x = 1.1; head.add(tt);
      const tail = strand(0.4, 0.075, H, 0.008); tail.position.set(0, 0.1, 0.19); tail.rotation.x = 0.35; sway.add(tail);
      break;
    }
    case 'side': {
      const tt = tie(acc); tt.position.set(0.14, 0.05, 0.12); tt.rotation.set(1.1, 0, 0.6); head.add(tt);
      const tail = strand(0.36, 0.07, H, 0.008); tail.position.set(0.15, 0.05, 0.13); tail.rotation.set(0.25, 0, 0.25); sway.add(tail);
      break;
    }
    case 'twin': {
      for (const sd of [-1, 1]) {
        const tt = tie(acc); tt.position.set(sd * 0.15, 0.08, 0.08); tt.rotation.set(0, Math.PI / 2, 0); head.add(tt);
        const tail = strand(0.34, 0.065, H, 0.008); tail.position.set(sd * 0.17, 0.08, 0.09); tail.rotation.set(0.15, 0, sd * 0.35); sway.add(tail);
      }
      break;
    }
    case 'braids': {
      for (const sd of [-1, 1]) {
        const b = braid(0.3, H); b.position.set(sd * 0.13, -0.08, 0.05); b.rotation.set(-0.35, 0, sd * 0.1); sway.add(b);
        const tt = tie(acc); tt.position.set(sd * 0.13 + sd * 0.02, -0.36, -0.06); tt.rotation.x = Math.PI / 2; sway.add(tt);
      }
      break;
    }
    case 'bob': {
      const c = curtain(0.182, 0.2, 0.2, H, Math.PI * 1.5); c.position.set(0, 0.02, 0.012); head.add(c);
      break;
    }
    case 'bun': {
      const b = M(new THREE.SphereGeometry(0.075, 16, 12), H, 0.008); b.position.set(0, 0.16, 0.12); head.add(b);
      const tt = tie(acc); tt.position.set(0, 0.12, 0.1); tt.rotation.x = 0.9; head.add(tt);
      for (let i = 0; i < 4; i++) { const t = i / 3 - 0.5; const s = strand(0.07, 0.04, H); s.position.set(t * 0.18, -0.01, 0.15); s.rotation.set(0.3, 0, -t * 0.4); head.add(s); }
      break;
    }
    case 'short': default: {
      for (let i = 0; i < 5; i++) { const t = i / 4 - 0.5; const s = strand(0.09, 0.045, H); s.position.set(t * 0.22, -0.01, 0.15 - Math.abs(t) * 0.04); s.rotation.set(0.28, 0, -t * 0.5); head.add(s); }
    }
  }
  if (o.clip && st !== 'half') { // 髪飾り（ピン＋花）
    const c = M(new THREE.BoxGeometry(0.075, 0.02, 0.02), o.clip, 0.004);
    c.position.set(0.115, 0.115, -0.11); c.rotation.set(0.2, 0.5, 0.55); head.add(c);
    const fl = M(new THREE.SphereGeometry(0.022, 10, 8), o.clip, 0.004); fl.position.set(0.08, 0.135, -0.125); head.add(fl);
  }
  return sway;
}

/* ---------- 体・服 ---------- */
function limb(r, len, color, line = 0.007) {
  const m = M(new THREE.CapsuleGeometry(r, len, 4, 10), color, line);
  m.position.y = -len / 2 - r * 0.3; return m;
}
function flare(rTop, rBot, len, color, pleats = 0) {
  const geo = new THREE.CylinderGeometry(rTop, rBot, len, 28, 1, true);
  if (pleats) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = p.getY(i);
      const a = Math.atan2(z, x), k = (Math.round(a / (Math.PI * 2) * pleats) % 2) ? 1.06 : 0.96;
      const kk = y < 0 ? k : 1; p.setXYZ(i, x * kk, y, z * kk);
    }
    geo.computeVertexNormals();
  }
  return M(geo, color, 0.007, true);
}
// 前面に貼る薄い板（ブラウスの V、ボタンの列など）
function plate(w, h, color, x, y, z, parent, rotZ = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), cel(color)); m.position.set(x, y, z); m.rotation.set(0, Math.PI, rotZ); parent.add(m); return m;
}

export function makePerson(o) {
  o = { skin: 0xffe4d4, eye: 0x6b4a3a, socks: 0xf4f4f4, outfit: 'blouse', bottom: 'pleat', hairStyle: 'long', ...o };
  if (o.boy) o.hairStyle = 'boy';
  if (!o.brow) o.brow = shadeHex(o.hair, -0.05);
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const legs = [], arms = [];
  const boy = !!o.boy, of = o.outfit;
  const longLower = of === 'dress' || of === 'coat';
  const pantsLeg = !boy && (o.bottom === 'pants') || boy;
  const legLen = boy ? 0.6 : 0.58;
  const shortSleeve = of === 'tee' || of === 'sailorS';
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.085, 0.82, 0); body.add(hip);
    if (pantsLeg) hip.add(limb(boy ? 0.064 : 0.058, legLen, o.legs ?? 0x2a2c33));
    else {
      hip.add(limb(0.05, legLen, o.tights ?? o.skin));
      if (o.bottom === 'shorts') { const sh = limb(0.068, 0.16, o.bottomColor); sh.position.y = -0.08; hip.add(sh); }
      const sock = limb(0.055, o.longSocks ? 0.36 : 0.18, o.socks); sock.position.y = o.longSocks ? -0.58 : -0.68; hip.add(sock);
    }
    const shoe = M(new THREE.CapsuleGeometry(0.055, 0.12, 4, 8), o.shoes, 0.006); shoe.rotation.x = Math.PI / 2; shoe.scale.set(1, 1, 0.75); shoe.position.set(0, -0.79, -0.05); hip.add(shoe);
    if (boy || o.sneaker) { const sole = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.23), cel(0xffffff)); sole.position.set(0, -0.83, -0.05); hip.add(sole); }
    legs.push(hip);
    const sh = new THREE.Group(); sh.position.set(s * (boy ? 0.215 : 0.175), 1.3, 0); body.add(sh);
    const sleeveCol = o.sleeve ?? o.top;
    if (shortSleeve) { sh.add(limb(boy ? 0.055 : 0.05, 0.12, sleeveCol)); const fore = limb(0.04, 0.3, o.skin); fore.position.y = -0.3; sh.add(fore); }
    else sh.add(limb(boy ? 0.052 : 0.045, 0.38, sleeveCol));
    if (of === 'sailor') { const cuff = M(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10), o.accent, 0.003); cuff.position.y = -0.42; sh.add(cuff); }
    const hand = M(new THREE.SphereGeometry(0.044, 12, 8), o.skin, 0.005); hand.position.y = -0.5; sh.add(hand);
    arms.push(sh);
  }
  // 胴
  const torso = M(new THREE.CapsuleGeometry(boy ? 0.172 : 0.142, boy ? 0.32 : 0.29, 4, 14), o.top);
  torso.scale.set(1, 1, 0.7); torso.position.y = 1.12; body.add(torso);
  const fz = boy ? -0.118 : -0.098; // 胴の前面
  const pel = M(new THREE.CapsuleGeometry(boy ? 0.15 : 0.135, 0.06, 4, 10), pantsLeg ? (o.legs ?? 0x2a2c33) : (o.bottomColor ?? o.top)); pel.scale.set(1.1, 1, 0.75); pel.position.y = 0.86; body.add(pel);
  if (boy) {
    // 開いたジャケット＋白T＋ネックレス風のチェーン
    plate(0.13, 0.34, o.inner ?? 0xf6f6f2, 0, 1.14, fz - 0.002, body);
    for (const s of [-1, 1]) { const lap = plate(0.035, 0.32, shadeHex(o.top, 0.1), s * 0.072, 1.14, fz - 0.004, body, s * 0.12); lap.renderOrder = 1; }
    const col = M(new THREE.TorusGeometry(0.1, 0.03, 8, 18, Math.PI * 1.2), o.top, 0.006); col.position.set(0, 1.35, 0.03); col.rotation.set(-1.25, 0, Math.PI * 1.1); body.add(col);
    if (o.bag) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.66, 0.012), cel(0x2a2224)); strap.position.set(0, 1.12, fz - 0.008); strap.rotation.z = 0.75; body.add(strap);
      const bag = M(new THREE.BoxGeometry(0.26, 0.2, 0.09), o.bag); bag.position.set(-0.18, 0.92, 0.06); body.add(bag);
    }
  } else {
    const inner = o.inner ?? 0xffffff, acc = o.accent ?? 0x6b7fb0;
    switch (of) {
      case 'blazer': // ブレザー＋リボン
        plate(0.085, 0.2, inner, 0, 1.23, fz - 0.002, body);
        for (const s of [-1, 1]) plate(0.03, 0.22, shadeHex(o.top, -0.07), s * 0.05, 1.21, fz - 0.004, body, s * 0.25);
        for (const y of [1.06, 0.98]) { const b = M(new THREE.SphereGeometry(0.011, 6, 6), 0xd8c070, 0.002); b.position.set(0.03, y, fz - 0.006); body.add(b); }
        { const b = bow(acc, 0.9); b.position.set(0, 1.3, fz - 0.012); body.add(b); }
        break;
      case 'sailor': case 'sailorS': { // セーラー服：襟とスカーフ
        const col = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.17), celDouble(acc)); col.position.set(0, 1.3, 0.1); col.rotation.x = -0.25; body.add(col);
        for (const s of [-1, 1]) plate(0.035, 0.2, acc, s * 0.05, 1.25, fz - 0.003, body, s * 0.35);
        const b = bow(o.ribbon ?? 0xd03040, 1.2); b.position.set(0, 1.2, fz - 0.014); body.add(b);
        break; }
      case 'cardigan': // カーディガン＋ブラウスの襟
        { const c = M(new THREE.TorusGeometry(0.07, 0.016, 6, 16, Math.PI), inner, 0.004); c.position.set(0, 1.31, -0.03); c.rotation.set(Math.PI / 2 + 0.3, 0, 0); body.add(c); }
        plate(0.012, 0.3, shadeHex(o.top, -0.1), 0, 1.12, fz - 0.002, body);
        for (const y of [1.2, 1.12, 1.04, 0.96]) { const b = M(new THREE.SphereGeometry(0.01, 6, 6), 0xfaf6ee, 0.002); b.position.set(0.012, y, fz - 0.006); body.add(b); }
        if (o.ribbon) { const b = bow(o.ribbon, 0.8); b.position.set(0, 1.3, fz - 0.01); body.add(b); }
        break;
      case 'hoodie': { // パーカー
        const h = M(new THREE.TorusGeometry(0.11, 0.045, 8, 18, Math.PI * 1.3), o.top, 0.007); h.position.set(0, 1.35, 0.06); h.rotation.set(-1.2, 0, Math.PI * 1.15); body.add(h);
        for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.15, 4), cel(0xffffff)); st.position.set(s * 0.035, 1.22, fz - 0.004); body.add(st); }
        plate(0.16, 0.08, shadeHex(o.top, -0.06), 0, 0.98, fz - 0.003, body); // ポケット
        break; }
      case 'dress': // ワンピース（ウエストのリボン）
        { const belt = M(new THREE.TorusGeometry(0.135, 0.016, 6, 24), acc, 0.004); belt.rotation.x = Math.PI / 2; belt.position.y = 0.95; belt.scale.set(1, 0.72, 1); body.add(belt);
          const b = bow(acc, 0.9); b.position.set(0.06, 0.95, -0.1); body.add(b);
          const c = M(new THREE.TorusGeometry(0.07, 0.014, 6, 16, Math.PI), inner, 0.003); c.position.set(0, 1.31, -0.03); c.rotation.set(Math.PI / 2 + 0.3, 0, 0); body.add(c); }
        break;
      case 'coat': // ロングコート＋マフラー
        { const muf = M(new THREE.TorusGeometry(0.085, 0.04, 8, 18), acc, 0.006); muf.rotation.x = Math.PI / 2; muf.position.y = 1.34; body.add(muf);
          const tail = M(new THREE.BoxGeometry(0.07, 0.22, 0.03), acc, 0.004); tail.position.set(0.06, 1.2, fz - 0.03); body.add(tail);
          for (const y of [1.15, 1.05, 0.95]) for (const s of [-1, 1]) { const b = M(new THREE.SphereGeometry(0.011, 6, 6), shadeHex(o.top, -0.2), 0.002); b.position.set(s * 0.05, y, fz - 0.004); body.add(b); } }
        break;
      case 'knit': // タートルネックのニット
        { const n = M(new THREE.CylinderGeometry(0.06, 0.07, 0.08, 14), o.top, 0.005); n.position.y = 1.36; body.add(n);
          for (let i = 0; i < 5; i++) plate(0.012, 0.3, shadeHex(o.top, -0.06), (i - 2) * 0.035, 1.12, fz - 0.002, body); }
        break;
      case 'tee': // T シャツ（胸にワンポイント）
        { const c = M(new THREE.TorusGeometry(0.06, 0.01, 6, 16), shadeHex(o.top, -0.1), 0.002); c.rotation.x = Math.PI / 2; c.position.y = 1.35; body.add(c);
          const star = M(new THREE.CircleGeometry(0.035, 5), acc, 0); star.position.set(-0.04, 1.2, fz - 0.004); star.rotation.y = Math.PI; body.add(star); }
        break;
      case 'jumper': // ジャンパースカート（胸当て＋肩ひも）
        plate(0.2, 0.16, o.bottomColor, 0, 1.0, fz - 0.003, body);
        for (const s of [-1, 1]) plate(0.035, 0.3, o.bottomColor, s * 0.07, 1.2, fz - 0.004, body, s * 0.05);
        { const c = M(new THREE.TorusGeometry(0.072, 0.016, 6, 16, Math.PI), 0xffffff, 0.004); c.position.set(0, 1.31, -0.03); c.rotation.set(Math.PI / 2 + 0.3, 0, 0); body.add(c);
          const b = bow(o.ribbon ?? 0xd8b040, 0.8); b.position.set(0, 1.3, fz - 0.012); body.add(b); }
        break;
      default: // ブラウス＋リボン
        { plate(0.1, 0.28, inner, 0, 1.17, fz + 0.006, body);
          const c = M(new THREE.TorusGeometry(0.072, 0.016, 6, 16, Math.PI), inner, 0.004); c.position.set(0, 1.31, -0.03); c.rotation.set(Math.PI / 2 + 0.3, 0, 0); body.add(c);
          const b = bow(o.ribbon ?? acc, 0.9); b.position.set(0, 1.3, fz - 0.012); body.add(b); }
    }
    // スカート
    if (longLower) { const sk = flare(0.14, of === 'coat' ? 0.26 : 0.29, of === 'coat' ? 0.56 : 0.5, of === 'coat' ? o.top : (o.bottomColor ?? o.top), of === 'dress' ? 0 : 0); sk.position.y = 0.92 - (of === 'coat' ? 0.28 : 0.25); body.add(sk); }
    else if (o.bottom === 'pleat') { const sk = flare(0.15, 0.3, 0.36, o.bottomColor, 24); sk.position.y = 0.82; body.add(sk); }
    else if (o.bottom === 'flare') { const sk = flare(0.15, 0.34, 0.58, o.bottomColor); sk.position.y = 0.71; body.add(sk); }
    if (o.bag) { const bag = M(new THREE.BoxGeometry(0.2, 0.16, 0.07), o.bag); bag.position.set(0.19, 0.95, 0); body.add(bag); }
  }
  // 頭（女の子はやや大きめの頭身でかわいく、男の子は小さめで背を高く）
  const head = new THREE.Group(); head.position.y = 1.52; body.add(head);
  head.scale.setScalar(boy ? 0.98 : 1.07);
  if (boy) root.scale.setScalar(1.05);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.044, 0.12, 8), cel(o.skin)); neck.position.y = -0.14; head.add(neck);
  const faces = { open: faceCanvas(o, 'open'), blink: faceCanvas(o, 'blink'), happy: faceCanvas(o, 'happy'), sad: faceCanvas(o, 'sad') };
  const faceMat = celMat(0xffffff, { map: faces.open, soft: 0.55 });
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.155, 32, 24), faceMat);
  face.scale.set(0.96, 1.04, 0.98); face.castShadow = true; outlined(face, 0.007); head.add(face);
  const sway = buildHair(head, o);
  return { root, body, legs, arms, head, sway, faces, faceMat, phase: 0, blinkT: 2 + Math.random() * 3, expr: 'open', t: Math.random() * 10 };
}

function showFace(p, key) { if (p.faceMat.uniforms.map.value !== p.faces[key]) p.faceMat.uniforms.map.value = p.faces[key]; }
export function setExpression(p, e) { p.expr = e in p.faces ? e : 'open'; showFace(p, p.expr); }

export function animPerson(p, moving, dt, jumpK = 0) {
  p.t += dt;
  if (moving) p.phase += dt * 11;
  else p.phase = lerp(p.phase, Math.round(p.phase / Math.PI) * Math.PI, Math.min(1, dt * 8));
  const a = Math.sin(p.phase) * 0.6;
  p.legs[0].rotation.x = a - jumpK * 0.7; p.legs[1].rotation.x = -a - jumpK * 0.3;
  p.arms[0].rotation.x = -a * 0.8 - jumpK * 2.2; p.arms[1].rotation.x = a * 0.8 - jumpK * 0.4;
  p.arms[0].rotation.z = -0.08; if (!p.waving) p.arms[1].rotation.z = 0.08;
  // 呼吸・上下動
  p.body.position.y = moving ? Math.abs(Math.sin(p.phase)) * 0.025 : Math.sin(p.t * 2) * 0.006;
  // 髪の揺れ
  if (p.sway) { p.sway.rotation.x = (moving ? 0.1 + Math.sin(p.phase * 2) * 0.05 : Math.sin(p.t * 1.5) * 0.03); p.sway.rotation.z = Math.sin(p.t * 1.1) * 0.03; }
  // まばたき（笑顔・悲しい顔の時はしない）
  if (p.expr === 'open') {
    p.blinkT -= dt;
    if (p.blinkT < -0.12) p.blinkT = 2 + Math.random() * 3.5;
    showFace(p, p.blinkT < 0 ? 'blink' : 'open');
  }
}
