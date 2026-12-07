// キャラクター（すべてオリジナルデザイン）
// アニメ調トゥーン＋輪郭線、描き込みの顔（まばたき・笑顔）、房で作る髪、揺れ
import * as THREE from 'three';

const lerp = (a, b, t) => a + (b - a) * t;

/* ---------- トゥーン ---------- */
const gradientMap = (() => {
  const d = new Uint8Array([90, 170, 255]);
  const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();
const matCache = new Map();
function toon(color) {
  const k = 'c' + color;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshToonMaterial({ color, gradientMap }));
  return matCache.get(k);
}
const outlineMat = new THREE.MeshBasicMaterial({ color: 0x2a1c1c, side: THREE.BackSide });
function outlined(mesh, w = 0.012) {
  mesh.castShadow = true;
  const g = mesh.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
  const r = g.boundingSphere.radius || 0.1;
  const o = new THREE.Mesh(g, outlineMat);
  o.scale.setScalar(1 + w / r);
  o.raycast = () => {};
  mesh.add(o);
  return mesh;
}
function M(geo, color, line = 0.012) { return outlined(new THREE.Mesh(geo, toon(color)), line); }
const hex = c => '#' + c.toString(16).padStart(6, '0');

/* ---------- 顔テクスチャ ---------- */
// 球のUVで正面(-Z)は u=0.75。キャンバス 1024x512 の x=768 が顔の中心。
function faceCanvas(o, mode) {
  const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = hex(o.skin); g.fillRect(0, 0, W, H);
  const cx = 768, ey = 272, dx = o.boy ? 58 : 60;
  // 頬
  for (const s of [-1, 1]) {
    const gr = g.createRadialGradient(cx + s * 78, ey + 52, 2, cx + s * 78, ey + 52, 34);
    gr.addColorStop(0, o.boy ? 'rgba(255,140,130,.25)' : 'rgba(255,120,140,.45)'); gr.addColorStop(1, 'rgba(255,120,140,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(cx + s * 78, ey + 52, 36, 20, 0, 0, 7); g.fill();
  }
  const line = '#2a1a1a';
  // 眉
  g.strokeStyle = hex(o.brow); g.lineCap = 'round'; g.lineWidth = o.boy ? 9 : 6;
  for (const s of [-1, 1]) {
    g.beginPath();
    const by = ey - (o.boy ? 58 : 64) + (mode === 'happy' ? -4 : 0);
    g.moveTo(cx + s * (dx - 30), by + (o.boy ? 4 : 2)); g.quadraticCurveTo(cx + s * dx, by - 8, cx + s * (dx + 30), by + 6); g.stroke();
  }
  // 目
  const ew = o.boy ? 26 : 30, eh = o.boy ? 34 : 42;
  for (const s of [-1, 1]) {
    const x = cx + s * dx;
    if (mode === 'blink') {
      g.strokeStyle = line; g.lineWidth = 7; g.beginPath(); g.moveTo(x - ew, ey + 6); g.quadraticCurveTo(x, ey + 16, x + ew, ey + 6); g.stroke();
      continue;
    }
    if (mode === 'happy') {
      g.strokeStyle = line; g.lineWidth = 8; g.beginPath(); g.moveTo(x - ew, ey + 10); g.quadraticCurveTo(x, ey - 22, x + ew, ey + 10); g.stroke();
      continue;
    }
    // 白目
    g.fillStyle = '#fffdf8'; g.beginPath(); g.ellipse(x, ey + 4, ew, eh, 0, 0, 7); g.fill();
    // 虹彩
    const ir = g.createLinearGradient(0, ey - eh, 0, ey + eh);
    ir.addColorStop(0, '#1a1010'); ir.addColorStop(0.45, hex(o.eye)); ir.addColorStop(1, '#ffffff');
    g.fillStyle = ir; g.beginPath(); g.ellipse(x + s * 2, ey + 8, ew * 0.78, eh * 0.86, 0, 0, 7); g.fill();
    g.fillStyle = '#140c0c'; g.beginPath(); g.ellipse(x + s * 2, ey + 10, ew * 0.36, eh * 0.42, 0, 0, 7); g.fill();
    // ハイライト
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x + s * 2 - 9, ey - 6, 8, 10, -0.4, 0, 7); g.fill();
    g.beginPath(); g.ellipse(x + s * 2 + 9, ey + 24, 4, 4, 0, 0, 7); g.fill();
    // まつげ・上まぶた
    g.strokeStyle = line; g.lineWidth = o.boy ? 7 : 9;
    g.beginPath(); g.moveTo(x - ew - 4, ey - eh * 0.35); g.quadraticCurveTo(x, ey - eh - 10, x + ew + 4, ey - eh * 0.35); g.stroke();
    if (!o.boy) { g.lineWidth = 5; g.beginPath(); g.moveTo(x + s * (ew + 2), ey - eh * 0.4); g.lineTo(x + s * (ew + 12), ey - eh * 0.6); g.stroke(); }
    g.lineWidth = 3; g.beginPath(); g.moveTo(x - ew * 0.7, ey + eh + 2); g.quadraticCurveTo(x, ey + eh + 8, x + ew * 0.7, ey + eh + 2); g.stroke();
  }
  // 鼻
  g.strokeStyle = 'rgba(160,90,80,.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx + 2, ey + 52); g.lineTo(cx - 3, ey + 60); g.stroke();
  // 口
  g.strokeStyle = '#7a3030'; g.lineWidth = 5;
  if (mode === 'happy') {
    g.fillStyle = '#a03a40'; g.beginPath(); g.moveTo(cx - 18, ey + 80); g.quadraticCurveTo(cx, ey + 104, cx + 18, ey + 80); g.closePath(); g.fill();
    g.fillStyle = '#ff9aa8'; g.beginPath(); g.ellipse(cx, ey + 92, 8, 4, 0, 0, 7); g.fill();
  } else {
    g.beginPath(); g.moveTo(cx - 12, ey + 82); g.quadraticCurveTo(cx, ey + 89, cx + 12, ey + 82); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/* ---------- 髪 ---------- */
function strand(len, r, color, line = 0.008) {
  const geo = new THREE.ConeGeometry(r, len, 7, 1); geo.translate(0, -len / 2, 0); // 付け根が原点、下に垂れる
  return M(geo, color, line);
}
function buildHair(head, o) {
  const hairC = o.hair;
  const sway = new THREE.Group(); head.add(sway);
  const cap = M(new THREE.SphereGeometry(0.168, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), hairC, 0.01);
  cap.position.set(0, 0.012, 0.008); cap.scale.set(1.02, 1.0, 1.04); head.add(cap);
  const back = M(new THREE.SphereGeometry(0.166, 20, 14), hairC, 0.01);
  back.scale.set(1.0, 0.98, 0.9); back.position.set(0, -0.005, 0.03); head.add(back);
  // 前髪
  const n = o.boy ? 6 : 7;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) - 0.5;
    const s = strand(o.boy ? 0.085 : 0.1, 0.038, hairC);
    s.position.set(t * 0.24, 0.115, -0.13 + Math.abs(t) * 0.05);
    s.rotation.set(-0.35, 0, -t * 0.7 + (i % 2 ? 0.08 : -0.08));
    head.add(s);
  }
  // サイドの髪
  for (const sd of [-1, 1]) {
    const s = strand(o.boy ? 0.11 : (o.bob ? 0.2 : 0.24), 0.04, hairC);
    s.position.set(sd * 0.145, 0.06, -0.06); s.rotation.set(-0.05, 0, sd * 0.12); head.add(s);
  }
  if (o.boy) { // ふんわりした短髪＋襟足、てっぺんに少しだけ跳ねた毛
    const crown = M(new THREE.SphereGeometry(0.172, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), hairC, 0.01);
    crown.position.set(0, 0.035, 0.015); crown.scale.set(1.06, 0.82, 1.08); head.add(crown);
    for (let i = 0; i < 5; i++) { // 襟足：下向きに寝かせる
      const t = i / 4 - 0.5;
      const s = strand(0.1, 0.045, hairC);
      s.position.set(t * 0.2, 0.0, 0.15 - Math.abs(t) * 0.04); s.rotation.set(0.32, 0, -t * 0.5); head.add(s);
    }
    for (let i = 0; i < 3; i++) { // 後頭部の毛流れ
      const s = strand(0.11, 0.05, hairC);
      s.position.set((i - 1) * 0.09, 0.12, 0.11); s.rotation.set(0.9, 0, (i - 1) * 0.3); head.add(s);
    }
    const ahoge = strand(0.08, 0.012, hairC, 0.004); // アホ毛
    ahoge.position.set(0.02, 0.19, -0.02); ahoge.rotation.set(Math.PI - 0.5, 0, 0.3); head.add(ahoge);
  }
  if (o.longHair) {
    for (let i = 0; i < 9; i++) {
      const t = i / 8 - 0.5;
      const s = strand(0.48 + Math.abs(t) * -0.1, 0.06, hairC, 0.01);
      s.position.set(t * 0.26, 0.02, 0.1 + (0.25 - Math.abs(t)) * 0.08);
      s.rotation.set(0.12, 0, t * 0.25);
      sway.add(s);
    }
  }
  if (o.bob) {
    const b = M(new THREE.SphereGeometry(0.19, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.72), hairC, 0.01);
    b.position.set(0, 0.0, 0.03); b.scale.set(1, 1.0, 0.95); head.add(b);
  }
  if (o.pony) {
    const tie = M(new THREE.TorusGeometry(0.035, 0.014, 8, 16), o.clip ?? 0xd04060, 0.004); tie.position.set(0, 0.08, 0.17); tie.rotation.x = 1.2; head.add(tie);
    const tail = strand(0.36, 0.07, hairC, 0.01); tail.position.set(0, 0.09, 0.18); tail.rotation.x = 0.35; sway.add(tail);
  }
  if (o.clip) {
    const c = M(new THREE.BoxGeometry(0.075, 0.022, 0.022), o.clip, 0.004);
    c.position.set(0.11, 0.1, -0.1); c.rotation.set(0.2, 0.5, 0.55); head.add(c);
    const st = M(new THREE.SphereGeometry(0.02, 8, 6), o.clip, 0.004); st.position.set(0.075, 0.12, -0.12); head.add(st);
  }
  return sway;
}

/* ---------- 体 ---------- */
function limb(r, len, color, line = 0.008) {
  const m = M(new THREE.CapsuleGeometry(r, len, 4, 10), color, line);
  m.position.y = -len / 2 - r * 0.3; return m;
}
function pleatedSkirt(color) {
  const geo = new THREE.CylinderGeometry(0.15, 0.3, 0.36, 24, 1, true);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = p.getY(i);
    const a = Math.atan2(z, x), k = (Math.round(a / (Math.PI * 2) * 24) % 2) ? 1.06 : 0.96;
    const kk = y < 0 ? k : 1;
    p.setXYZ(i, x * kk, y, z * kk);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ color, gradientMap, side: THREE.DoubleSide }));
  m.castShadow = true; return outlined(m, 0.008);
}

export function makePerson(o) {
  o = { skin: 0xf6d2b8, eye: 0x6b4a3a, brow: 0x3a2a20, socks: 0xf4f4f4, ...o };
  if (!o.brow || o.brow === 0x3a2a20) o.brow = o.hair;
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const legs = [], arms = [];
  const legLen = o.boy ? 0.6 : 0.58;
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.085, 0.82, 0); body.add(hip);
    if (o.skirt) {
      hip.add(limb(0.052, legLen, o.skin));
      const sock = limb(0.056, 0.26, o.socks); sock.position.y = -0.62; hip.add(sock);
    } else {
      hip.add(limb(0.064, legLen, o.legs));
    }
    const shoe = M(new THREE.CapsuleGeometry(0.055, 0.12, 4, 8), o.shoes, 0.006); shoe.rotation.x = Math.PI / 2; shoe.scale.set(1, 1, 0.75); shoe.position.set(0, -0.79, -0.05); hip.add(shoe);
    if (o.boy) { const sole = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.23), toon(0xffffff)); sole.position.set(0, -0.83, -0.05); hip.add(sole); }
    legs.push(hip);
    const sh = new THREE.Group(); sh.position.set(s * (o.boy ? 0.2 : 0.18), 1.3, 0); body.add(sh);
    sh.add(limb(o.boy ? 0.05 : 0.044, 0.38, o.sleeve ?? o.top));
    const hand = M(new THREE.SphereGeometry(0.045, 12, 8), o.skin, 0.006); hand.position.y = -0.5; sh.add(hand);
    arms.push(sh);
  }
  // 胴
  const torso = M(new THREE.CapsuleGeometry(o.boy ? 0.165 : 0.145, 0.3, 4, 14), o.top);
  torso.scale.set(1, 1, 0.7); torso.position.y = 1.12; body.add(torso);
  if (o.boy) {
    const pel = M(new THREE.CapsuleGeometry(0.15, 0.06, 4, 10), o.legs); pel.scale.set(1.1, 1, 0.75); pel.position.y = 0.86; body.add(pel);
    // パーカーのフード・紐・Tシャツ
    const hood = M(new THREE.TorusGeometry(0.12, 0.05, 8, 18, Math.PI * 1.3), o.top, 0.008); hood.position.set(0, 1.36, 0.06); hood.rotation.set(-1.2, 0, Math.PI * 1.15); body.add(hood);
    const tee = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.3), toon(o.inner ?? 0xf4f4f0)); tee.position.set(0, 1.16, -0.103); tee.rotation.y = Math.PI; body.add(tee);
    for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.16, 4), toon(0xffffff)); st.position.set(s * 0.04, 1.22, -0.105); body.add(st); }
    if (o.bag) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.62, 0.012), toon(0x3a2a20)); strap.position.set(0, 1.12, -0.105); strap.rotation.z = 0.75; body.add(strap);
      const bag = M(new THREE.BoxGeometry(0.26, 0.2, 0.09), o.bag); bag.position.set(-0.17, 0.92, 0.06); body.add(bag);
    }
  } else {
    // ブラウス＋カーディガン＋リボン
    const blouse = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.28), toon(o.inner ?? 0xffffff)); blouse.position.set(0, 1.17, -0.092); blouse.rotation.y = Math.PI; body.add(blouse);
    const collar = M(new THREE.TorusGeometry(0.075, 0.018, 6, 16, Math.PI), o.inner ?? 0xffffff, 0.004); collar.position.set(0, 1.31, -0.03); collar.rotation.set(Math.PI / 2 + 0.3, 0, 0); body.add(collar);
    const rc = o.ribbon ?? o.clip ?? 0x6b7fb0;
    for (const s of [-1, 1]) { const w = M(new THREE.ConeGeometry(0.03, 0.06, 4), rc, 0.004); w.position.set(s * 0.03, 1.3, -0.1); w.rotation.set(0, 0, s * Math.PI / 2); body.add(w); }
    const knot = M(new THREE.SphereGeometry(0.014, 6, 6), rc, 0.003); knot.position.set(0, 1.3, -0.105); body.add(knot);
    if (o.skirt) { const sk = pleatedSkirt(o.skirt); sk.position.y = 0.82; body.add(sk); }
    else { const pel = M(new THREE.CapsuleGeometry(0.14, 0.06, 4, 10), o.legs); pel.scale.set(1.1, 1, 0.75); pel.position.y = 0.86; body.add(pel); }
    if (o.bag) { const bag = M(new THREE.BoxGeometry(0.2, 0.16, 0.07), o.bag); bag.position.set(0.19, 0.95, 0); body.add(bag); }
  }
  // 頭（やや大きめの等身）
  const head = new THREE.Group(); head.position.y = 1.52; body.add(head);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.12, 8), toon(o.skin)); neck.position.y = -0.14; head.add(neck);
  const faces = { open: faceCanvas(o, 'open'), blink: faceCanvas(o, 'blink'), happy: faceCanvas(o, 'happy') };
  const faceMat = new THREE.MeshToonMaterial({ map: faces.open, gradientMap });
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.155, 32, 24), faceMat);
  face.scale.set(0.96, 1.04, 0.98); face.castShadow = true; outlined(face, 0.008); head.add(face);
  const sway = buildHair(head, o);
  return { root, body, legs, arms, head, sway, faces, faceMat, phase: 0, blinkT: 2 + Math.random() * 3, expr: 'open', t: Math.random() * 10 };
}

export function setExpression(p, e) { p.expr = e; p.faceMat.map = p.faces[e === 'happy' ? 'happy' : 'open']; p.faceMat.needsUpdate = true; }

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
  if (p.sway) { p.sway.rotation.x = (moving ? 0.12 + Math.sin(p.phase * 2) * 0.06 : Math.sin(p.t * 1.5) * 0.03); p.sway.rotation.z = Math.sin(p.t * 1.1) * 0.03; }
  // まばたき
  if (p.expr !== 'happy') {
    p.blinkT -= dt;
    const want = p.blinkT < 0 ? 'blink' : 'open';
    if (p.blinkT < -0.12) p.blinkT = 2 + Math.random() * 3.5;
    if (p.faceMat.map !== p.faces[want]) { p.faceMat.map = p.faces[want]; }
  }
}
