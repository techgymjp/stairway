#!/usr/bin/env python3
"""
須賀神社・男坂周辺の実データを、ゲーム用の軽量バイナリに変換する。

出典
  - 地形: 国土地理院 標高タイル（dem5a: 基盤地図情報 数値標高モデル 5mメッシュ）
          国土地理院 標高API（男坂周辺の1mレーザー標高で位置を特定）
  - 建物: 国土交通省 Project PLATEAU 3D都市モデル（新宿区・千代田区・港区 2025年度 建築物LOD1 3D Tiles）
  - 道路: Project PLATEAU 交通（道路）モデル LOD1（新宿区, MVT）

座標系（ゲーム内ローカル）
  原点 = 男坂の下端（石段の最下段の前、標高 H0）
  -Z  = 男坂を上る向き（方位 約215°）、+Z = 坂下へ続く道の向き（方位 約35°）
  +X  = 上る時の右手（神社側・西寄り）、Y = 標高 - H0

使い方: python3 tools/build_data.py <cache_dir>
出力: data/world.bin, data/world.json
"""
import json, math, os, struct, sys, urllib.request, concurrent.futures as cf
import numpy as np

CACHE = sys.argv[1] if len(sys.argv) > 1 else '/tmp/plateau_cache'
OUT = os.path.join(os.path.dirname(__file__), '..', 'data')
os.makedirs(CACHE, exist_ok=True); os.makedirs(OUT, exist_ok=True)

# ---- 基準（国土地理院データから特定した男坂の位置） ----
LAT0, LON0 = 35.685536, 139.72249            # 須賀神社（地図記号）
MLAT = 111320.0; MLON = 111320.0 * math.cos(math.radians(LAT0))
TOP_EN = (72.3, -60.1)                       # 男坂 上端（道路中心線 2711 の端点）
BOT_EN = (83.7, -44.1)                       # 男坂 下端（標高が下の道に揃う地点）
H0 = 21.9                                    # 下端の標高[m]
dE, dN = TOP_EN[0] - BOT_EN[0], TOP_EN[1] - BOT_EN[1]
L = math.hypot(dE, dN)
F = (dE / L, dN / L)                         # 上る向き
RIGHT = (F[1], -F[0])                        # 上る時の右手

def en_to_local(e, n):
    de, dn = e - BOT_EN[0], n - BOT_EN[1]
    return de * RIGHT[0] + dn * RIGHT[1], -(de * F[0] + dn * F[1])
def local_to_en(x, z):
    return BOT_EN[0] + x * RIGHT[0] - z * F[0], BOT_EN[1] + x * RIGHT[1] - z * F[1]
def ll_to_en(la, lo): return (lo - LON0) * MLON, (la - LAT0) * MLAT
def en_to_ll(e, n): return LAT0 + n / MLAT, LON0 + e / MLON

# 対象範囲（ローカル）
XMIN, XMAX, ZMIN, ZMAX = -2200, 2200, -800, 4200
corners = [local_to_en(x, z) for x in (XMIN, XMAX) for z in (ZMIN, ZMAX)]
lats = [en_to_ll(*c)[0] for c in corners]; lons = [en_to_ll(*c)[1] for c in corners]
LATMIN, LATMAX, LONMIN, LONMAX = min(lats), max(lats), min(lons), max(lons)
print('bbox', LATMIN, LATMAX, LONMIN, LONMAX)

def fetch(url, fn, binary=True):
    p = os.path.join(CACHE, fn)
    if os.path.exists(p): return open(p, 'rb').read()
    for _ in range(4):
        try:
            d = urllib.request.urlopen(url, timeout=60).read(); open(p, 'wb').write(d); return d
        except urllib.error.HTTPError as e:
            if e.code == 404: open(p, 'wb').write(b''); return b''
        except Exception: pass
    return b''

# =====================================================================
# 地形（dem5a z15、欠けは dem10b z14 で補完）
# =====================================================================
def tile_xy(la, lo, z):
    n = 2 ** z
    return (lo + 180) / 360 * n, (1 - math.log(math.tan(math.radians(la)) + 1 / math.cos(math.radians(la))) / math.pi) / 2 * n
Z = 15
tx0, ty1 = tile_xy(LATMIN, LONMIN, Z); tx1, ty0 = tile_xy(LATMAX, LONMAX, Z)
TX0, TX1, TY0, TY1 = int(tx0), int(tx1), int(ty0), int(ty1)
W, H = (TX1 - TX0 + 1) * 256, (TY1 - TY0 + 1) * 256
dem = np.full((H, W), np.nan, dtype=np.float32)
def load_tile(tx, ty):
    t = fetch(f'https://cyberjapandata.gsi.go.jp/xyz/dem5a/{Z}/{tx}/{ty}.txt', f'dem5a_{Z}_{tx}_{ty}.txt').decode()
    if not t: return tx, ty, None
    rows = [[float(v) if v != 'e' else np.nan for v in r.split(',')] for r in t.strip().split('\n')]
    return tx, ty, np.array(rows, dtype=np.float32)
with cf.ThreadPoolExecutor(8) as ex:
    for tx, ty, a in ex.map(lambda p: load_tile(*p), [(x, y) for x in range(TX0, TX1 + 1) for y in range(TY0, TY1 + 1)]):
        if a is not None: dem[(ty - TY0) * 256:(ty - TY0 + 1) * 256, (tx - TX0) * 256:(tx - TX0 + 1) * 256] = a
# 欠損（dem5aの範囲外）は dem10b で
if np.isnan(dem).any():
    for tx in range(TX0 // 2, TX1 // 2 + 1):
        for ty in range(TY0 // 2, TY1 // 2 + 1):
            t = fetch(f'https://cyberjapandata.gsi.go.jp/xyz/dem/14/{tx}/{ty}.txt', f'dem10b_14_{tx}_{ty}.txt').decode()
            if not t: continue
            a = np.array([[float(v) if v != 'e' else np.nan for v in r.split(',')] for r in t.strip().split('\n')], dtype=np.float32)
            up = np.repeat(np.repeat(a, 2, 0), 2, 1)
            y0, x0 = (ty * 2 - TY0) * 256, (tx * 2 - TX0) * 256
            for yy in range(512):
                Y = y0 + yy
                if not (0 <= Y < H): continue
                xs = slice(max(0, x0), min(W, x0 + 512)); sx = slice(xs.start - x0, xs.stop - x0)
                row = dem[Y, xs]; m = np.isnan(row); row[m] = up[yy, sx][m]
dem = np.where(np.isnan(dem), np.nanmin(dem), dem)
print('dem', dem.shape, float(dem.min()), float(dem.max()))
def elev_ll(la, lo):
    x, y = tile_xy(la, lo, Z); px, py = (x - TX0) * 256 - 0.5, (y - TY0) * 256 - 0.5
    i, j = int(math.floor(py)), int(math.floor(px)); fy, fx = py - i, px - j
    i = min(max(i, 0), H - 2); j = min(max(j, 0), W - 2)
    a, b, c, d = dem[i, j], dem[i, j + 1], dem[i + 1, j], dem[i + 1, j + 1]
    return float((a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy)
def elev_local(x, z): return elev_ll(*en_to_ll(*local_to_en(x, z))) - H0

def grid(xmin, xmax, zmin, zmax, step):
    nx, nz = int((xmax - xmin) / step) + 1, int((zmax - zmin) / step) + 1
    h = np.zeros((nz, nx), dtype=np.float32)
    for k in range(nz):
        for i in range(nx): h[k, i] = elev_local(xmin + i * step, zmin + k * step)
    return dict(xmin=xmin, zmin=zmin, step=step, nx=nx, nz=nz), h
terrain_near_meta, terrain_near = grid(-400, 400, -400, 700, 4)
terrain_far_meta, terrain_far = grid(XMIN, XMAX, ZMIN, ZMAX, 25)
print('terrain', terrain_near.shape, terrain_far.shape)

# 男坂の中心線に沿った断面（ゲームの足場用）
profile = [round(elev_local(0, z / 2), 3) for z in range(-160, 1200)]   # z = -80..600, 0.5m刻み

# =====================================================================
# 建物（PLATEAU LOD1 3D Tiles）
# =====================================================================
import DracoPy
WARDS = {
    '13104': 'https://assets.cms.plateau.reearth.io/assets/bd/858f21-55cb-46da-afcf-885d44eee90f/13104_shinjuku-ku_pref_2025_citygml_1_op_bldg_3dtiles_13104_shinjuku-ku_lod1/',
    '13101': 'https://assets.cms.plateau.reearth.io/assets/3f/e07412-5455-40c0-9f64-2ac43086a209/13101_chiyoda-ku_pref_2025_citygml_1_op_bldg_3dtiles_13101_chiyoda-ku_lod1/',
    '13103': 'https://assets.cms.plateau.reearth.io/assets/71/15d8f0-c4e1-4866-8df4-e66cac71c248/13103_minato-ku_pref_2025_citygml_1_op_bldg_3dtiles_13103_minato-ku_lod1/',
}
RLATMIN, RLATMAX, RLONMIN, RLONMAX = map(math.radians, (LATMIN, LATMAX, LONMIN, LONMAX))
def leaves(node, out):
    kids = node.get('children', [])
    r = node['boundingVolume']['region']
    if r[2] < RLONMIN or r[0] > RLONMAX or r[3] < RLATMIN or r[1] > RLATMAX: return
    if 'content' in node and not kids: out.append(node['content']['uri'])
    for c in kids: leaves(c, out)

A_WGS, E2 = 6378137.0, 6.69437999014e-3
def ecef_to_llh(x, y, z):
    lon = np.arctan2(y, x); p = np.hypot(x, y)
    lat = np.arctan2(z, p * (1 - E2))
    for _ in range(5):
        N = A_WGS / np.sqrt(1 - E2 * np.sin(lat) ** 2)
        h = p / np.cos(lat) - N
        lat = np.arctan2(z, p * (1 - E2 * N / (N + h)))
    return np.degrees(lat), np.degrees(lon), h

USAGE_CAT = {'住宅': 0, '共同住宅': 1, '店舗等併用住宅': 2, '店舗等併用共同住宅': 2, '作業所併用住宅': 0, '商業施設': 3, '業務施設': 4, '文教厚生施設': 5, '官公庁施設': 5, '宗教施設': 6}
buildings = []   # (verts local Nx3 float, faces Mx3 int, cat, height, name)
def parse_b3dm(raw):
    _, _, _, ftj, ftb, btj, btb = struct.unpack('<4sIIIIII', raw[:28])
    off = 28 + ftj + ftb; bt = json.loads(raw[off:off + btj]) if btj else {}; off += btj + btb
    glb = raw[off:]
    Lj = struct.unpack('<I', glb[12:16])[0]; js = json.loads(glb[20:20 + Lj])
    Lb = struct.unpack('<I', glb[20 + Lj:24 + Lj])[0]; binc = glb[28 + Lj:28 + Lj + Lb]
    rtc = np.array(js.get('extensions', {}).get('CESIUM_RTC', {}).get('center', [0, 0, 0]))
    out = []
    for mesh in js['meshes']:
        for prim in mesh['primitives']:
            ext = prim['extensions']['KHR_draco_mesh_compression']
            bv = js['bufferViews'][ext['bufferView']]
            m = DracoPy.decode(binc[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']])
            pts = np.asarray(m.points, dtype=np.float64)
            bid_attr = m.get_attribute_by_unique_id(ext['attributes']['_BATCHID'])
            bid = np.asarray(bid_attr['data']).reshape(-1).astype(np.int64)
            faces = np.asarray(m.faces, dtype=np.int64)
            # glTF(Y-up) -> 3D Tiles(Z-up) -> ECEF
            ecef = np.stack([pts[:, 0], -pts[:, 2], pts[:, 1]], 1) + rtc
            out.append((ecef, faces, bid))
    return bt, out

geoid_samples = []
def process_ward(code, base):
    ts = json.loads(fetch(base + 'tileset.json', f'{code}_tileset.json'))
    uris = []; leaves(ts['root'], uris)
    print(code, 'tiles', len(uris))
    def get(u): return u, fetch(base + u, f'{code}_' + u.replace('/', '_'))
    with cf.ThreadPoolExecutor(8) as ex: datas = list(ex.map(get, uris))
    for u, raw in datas:
        if not raw: continue
        bt, prims = parse_b3dm(raw)
        names = bt.get('gml:name', []); usage = bt.get('bldg:usage', []); mh = bt.get('bldg:measuredHeight', [])
        for ecef, faces, bid in prims:
            la, lo, h = ecef_to_llh(ecef[:, 0], ecef[:, 1], ecef[:, 2])
            e, n = (lo - LON0) * MLON, (la - LAT0) * MLAT
            de, dn = e - BOT_EN[0], n - BOT_EN[1]
            lx = de * RIGHT[0] + dn * RIGHT[1]; lz = -(de * F[0] + dn * F[1])
            fb = bid[faces[:, 0]]
            for b in np.unique(fb):
                fs = faces[fb == b]; vi = np.unique(fs)
                cx, cz = lx[vi].mean(), lz[vi].mean()
                if not (XMIN < cx < XMAX and ZMIN < cz < ZMAX): continue
                hb = h[vi]; base_h = hb.min(); top = hb.max() - base_h
                dist = math.hypot(cx, cz)
                # 遠くの低い建物は間引く（見えないため）
                if dist > 1300 and top < 12: continue
                if dist > 2600 and top < 25: continue
                remap = {v: i for i, v in enumerate(vi)}
                verts = np.stack([lx[vi], h[vi], lz[vi]], 1)
                f2 = np.vectorize(remap.get)(fs)
                cat = USAGE_CAT.get(usage[b] if b < len(usage) else '', 7)
                name = names[b] if b < len(names) and names[b] else ''
                if dist < 500:
                    geoid_samples.append(base_h - (elev_local(cx, cz) + H0))
                buildings.append([verts, f2, cat, top, name])
for code, base in WARDS.items(): process_ward(code, base)
GEOID = float(np.median(geoid_samples))
print('buildings', len(buildings), 'geoid offset', GEOID)
for b in buildings: b[0][:, 1] -= GEOID + H0

# 頂点の重複をまとめる（flatShadingで描くので共有してよい）
pos, idx, col = [], [], []
nv = 0
for verts, faces, cat, top, name in buildings:
    key = {}; vmap = []
    q = np.round(verts * 20).astype(np.int64)
    for i, k in enumerate(map(tuple, q)):
        if k not in key: key[k] = len(key); pos.append(verts[i]); col.append(cat)
        vmap.append(key[k])
    vmap = np.array(vmap)
    for f in faces:
        a, b, c = vmap[f] + nv
        if a != b and b != c and a != c: idx.append((a, b, c))
    nv += len(key)
pos = np.array(pos, dtype=np.float32); idx = np.array(idx, dtype=np.uint32); col = np.array(col, dtype=np.uint8)
print('verts', len(pos), 'tris', len(idx))
bmin = pos.min(0); bmax = pos.max(0); scale = (bmax - bmin) / 65535.0
qpos = np.round((pos - bmin) / scale).astype(np.uint16)
names = sorted(set((b[4], round(float(b[0][:, 0].mean()), 1), round(float(b[0][:, 2].mean()), 1)) for b in buildings if b[4] and math.hypot(b[0][:, 0].mean(), b[0][:, 2].mean()) < 400))

# =====================================================================
# 道路面（PLATEAU 交通モデル LOD1 MVT）
# =====================================================================
import mapbox_vector_tile as mvt, mapbox_earcut as earcut
ROAD = 'https://assets.cms.plateau.reearth.io/assets/08/751798-019e-4e74-b127-fc6d9c7c6aa9/13104_shinjuku-ku_pref_2025_citygml_1_op_tran_mvt_lod1/{z}/{x}/{y}.mvt'
RZ = 16
rxmin, rxmax, rzmin, rzmax = -350, 350, -350, 650
rc = [en_to_ll(*local_to_en(x, z)) for x in (rxmin, rxmax) for z in (rzmin, rzmax)]
a0, b1 = tile_xy(min(c[0] for c in rc), min(c[1] for c in rc), RZ); a1, b0 = tile_xy(max(c[0] for c in rc), max(c[1] for c in rc), RZ)
road_pos, road_idx = [], []
def tile_ll(z, px, py):
    n = 2 ** z; return math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * py / n)))), px / n * 360 - 180
for X in range(int(a0), int(a1) + 1):
    for Y in range(int(b0), int(b1) + 1):
        raw = fetch(ROAD.format(z=RZ, x=X, y=Y), f'road_{RZ}_{X}_{Y}.mvt')
        if not raw: continue
        try: d = mvt.decode(raw)
        except Exception: continue
        for lname, layer in d.items():
            ext = layer['extent']
            for f in layer['features']:
                g = f['geometry']
                polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'] if g['type'] == 'MultiPolygon' else []
                for poly in polys:
                    rings = []
                    for ring in poly:
                        pts = []
                        for c in ring:
                            la, lo = tile_ll(RZ, X + c[0] / ext, Y + 1 - c[1] / ext)
                            pts.append(en_to_local(*ll_to_en(la, lo)))
                        rings.append(pts)
                    flat = np.array([p for r in rings for p in r], dtype=np.float64)
                    if len(flat) < 3: continue
                    ends = np.cumsum([len(r) for r in rings]).astype(np.uint32)
                    tri = earcut.triangulate_float64(flat, ends)
                    base = len(road_pos)
                    for x, z in flat: road_pos.append((x, elev_local(x, z) + 0.06, z))
                    road_idx.extend(tri.reshape(-1, 3).tolist() if hasattr(tri, 'reshape') else [tri[i:i + 3] for i in range(0, len(tri), 3)])
                    road_idx[-len(tri) // 3:] = [[a + base, b + base, c + base] for a, b, c in road_idx[-len(tri) // 3:]]
road_pos = np.array(road_pos, dtype=np.float32); road_idx = np.array(road_idx, dtype=np.uint32).reshape(-1, 3)
print('roads', len(road_pos), len(road_idx))

# =====================================================================
# 書き出し
# =====================================================================
blobs, meta, off = [], {}, 0
def put(name, arr, **kw):
    global off
    b = np.ascontiguousarray(arr).tobytes(); pad = (-len(b)) % 4
    blobs.append(b + b'\0' * pad)
    meta[name] = dict(offset=off, length=len(b), dtype=str(arr.dtype), shape=list(arr.shape), **kw); off += len(b) + pad
put('terrainNear', terrain_near, **terrain_near_meta)
put('terrainFar', terrain_far, **terrain_far_meta)
put('bldPos', qpos, min=bmin.tolist(), scale=scale.tolist())
put('bldIdx', idx)
put('bldCat', col)
put('roadPos', road_pos); put('roadIdx', road_idx)
meta['profile'] = dict(z0=-80, step=0.5, h=profile)
meta['origin'] = dict(lat=en_to_ll(*BOT_EN)[0], lon=en_to_ll(*BOT_EN)[1], H0=H0, bearingUp=math.degrees(math.atan2(F[0], F[1])) % 360, geoid=GEOID)
meta['names'] = names
meta['credits'] = ['国土地理院 標高タイル（基盤地図情報 数値標高モデル）', '国土交通省 Project PLATEAU 3D都市モデル（新宿区・千代田区・港区）']
open(os.path.join(OUT, 'world.bin'), 'wb').write(b''.join(blobs))
json.dump(meta, open(os.path.join(OUT, 'world.json'), 'w'), ensure_ascii=False)
print('written', off / 1e6, 'MB')
