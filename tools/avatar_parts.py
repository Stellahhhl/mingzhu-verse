"""把 mingzhu.glb 分区，给“测测我”的小人换装用。
用法（仓库根目录）：uv run --no-project --python 3.12 --with numpy --with pillow python tools/avatar_parts.py
产出：assets/avatar/doll.glb（身体 / 马尾 / 发圈 / 眼镜 四块）和 mask.png（贴图分区 R=头发和裤子 G=皮肤 B=外套）。"""
import json, struct, io, sys
import numpy as np
from PIL import Image, ImageFilter
BODY, TAIL, BAND, GLASS = 0, 1, 2, 3
b = open('assets/models/mingzhu.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]
def acc(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    k = {'VEC3': 3, 'VEC2': 2, 'SCALAR': 1}[a['type']]
    return np.frombuffer(B, {5126: 'f4', 5125: 'u4', 5123: 'u2'}[a['componentType']], a['count'] * k, o).reshape(-1, k)
pr = j['meshes'][0]['primitives'][0]; A = pr['attributes']
P, N, U, T = acc(A['POSITION']), acc(A['NORMAL']), acc(A['TEXCOORD_0']), acc(pr['indices']).reshape(-1, 3).astype(int)
turn = lambda a: np.stack([-a[:, 2], a[:, 1], a[:, 0]], 1)      # 原模型脸朝 +X，转成朝 +Z
P, N = turn(P), turn(N)
v = j['bufferViews'][j['images'][0]['bufferView']]
im = Image.open(io.BytesIO(B[v['byteOffset']:v['byteOffset'] + v['byteLength']])).convert('RGB')
R = 2048
tex = np.asarray(im.resize((R, R), Image.LANCZOS)).astype(float)
# ---- 每个像素对应模型上的哪个位置 ----
pos = np.full((R, R, 3), np.nan); tid = np.zeros((R, R), int)
for ti, t in enumerate(T):
    uv = U[t] * R - 0.5; x0, y0 = np.floor(uv.min(0)).astype(int); x1, y1 = np.ceil(uv.max(0)).astype(int)
    x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, R - 1), min(y1, R - 1)
    X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); a, c, d = uv
    D = (c[1] - d[1]) * (a[0] - d[0]) + (d[0] - c[0]) * (a[1] - d[1])
    if abs(D) < 1e-9: continue
    u = ((c[1] - d[1]) * (X - d[0]) + (d[0] - c[0]) * (Y - d[1])) / D; w = ((d[1] - a[1]) * (X - d[0]) + (a[0] - d[0]) * (Y - d[1])) / D; q = 1 - u - w
    m = (u > -.02) & (w > -.02) & (q > -.02)
    pos[Y[m], X[m]] = u[m][:, None] * P[t[0]] + w[m][:, None] * P[t[1]] + q[m][:, None] * P[t[2]]; tid[Y[m], X[m]] = ti
x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]; r, g, bl = tex[..., 0], tex[..., 1], tex[..., 2]; L = .3 * r + .59 * g + .11 * bl
ok = ~np.isnan(x)
# ---- 眼镜：在脸的前面、颜色不是皮肤 ----
C = P[T].mean(1); uc = (U[T].mean(1) * (R - 1)).astype(int); tc = tex[uc[:, 1], uc[:, 0]]; tn = N[T].mean(1)
sat = tc[:, 0] - tc[:, 2]; tl = tc @ [.3, .59, .11]
face = (sat > 45) & (tl > 95) & (C[:, 1] > 60) & (C[:, 1] < 86) & (C[:, 2] > 4) & (tn[:, 2] > 0)
fz = {}
for i in np.where(face)[0]:
    k = (round(C[i, 0]), round(C[i, 1])); fz[k] = max(fz.get(k, -99), C[i, 2])
F = np.array([[a, b2, c2] for (a, b2), c2 in fz.items()])
def front(px, py):
    d = (F[:, 0] - px) ** 2 + (F[:, 1] - py) ** 2; o = np.argsort(d)[:5]; return np.median(F[o, 2])
fr = np.array([front(*c[:2]) for c in C]); dz = C[:, 2] - fr
# 每个三角形取 7 个点的平均颜色，比只看中心准
W = np.array([[1/3, 1/3, 1/3], [.8, .1, .1], [.1, .8, .1], [.1, .1, .8], [.45, .45, .1], [.1, .45, .45], [.45, .1, .45]])
su = (np.einsum('kv,tvc->tkc', W, U[T]) * (R - 1)).astype(int); tc = np.median(tex[su[..., 1], su[..., 0]], 1); sat = tc[:, 0] - tc[:, 2]; tl = tc @ [.3, .59, .11]
cx, cy, cz = np.abs(C[:, 0]), C[:, 1], C[:, 2]
eye = ((cx - 7.2) / 5.6) ** 2 + ((cy - 72.6) / 3.6) ** 2 < 1
part = np.zeros(len(T), 'u1')
area = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) / 2
gl = (cz > 9) & (cy > 65.5) & (cy < 76.9) & (
    ((cx < 12.4) & (dz > 1.0) & (sat < 60)) |
    ((cx < 3.6) & (cy > 70) & (cy < 75.5) & (sat < 64)) |
    ((cx > 2.5) & (cx < 12.8) & (cy < 72.5) & ~eye & (sat < 62)) |
    ((cx >= 12.2) & (cx < 17.2) & (cy > 72.6) & (dz > .6) & ((sat < 13) | ((sat < 30) & (tl > 70)))))
gl &= ~((cx < 5) & (dz < .9) & (tn[:, 2] > .3) & np.where(cy < 70.5, sat > 64, (area > .55) | (sat > 50)))      # 鼻梁上贴着脸的大三角形是脸，不能拆
lid = ((cx - 8.0) / 6.6) ** 2 + ((cy - 73) / 3.6) ** 2 < 1
gl &= ~(lid & (cx > 9) & (dz < 2.2) & (tn[:, 2] > .15) & (area > .22))      # 眼白、眼角也是脸
gl |= (cx > 9.5) & (cx < 15.5) & (cy > 72.2) & (cy < 77.2) & (cz > 9) & (dz > .25) & (sat < 34) & (area < .22) & ~((tl > 150) & lid)
gl |= (cx > 11.6) & (cx < 17) & (cy > 72.6) & (cy < 77) & (cz > 9) & (sat < 14) & (tl < 62)      # 镜腿是发青的黑，头发偏棕
gl |= (cx > 11.5) & (cx < 14.2) & (cy > 72.5) & (cy < 76.5) & (dz > 3.5) & (tl > 68) & (sat < 46)
bridge = (cx < 6.6) & (cy > 69.3) & (cy < 76.9) & (cz > 12) & ~((cx < 1.7) & (cy <= 71.2))      # 鼻梁一带：脸的三角形都大，镜框的都小
gl = np.where(bridge, (area < .9) | (dz > .9), gl) & ~((cx < 2.3) & (cy <= 71.2) & (area > .6))
gl |= (cx > .9) & (cx < 3) & (cy > 69.8) & (cy <= 71.6) & (cz > 15) & (area < .6) & (sat < 58)
gl &= ~((area > 1.3) & (tn[:, 2] > .3))      # 镜框都是小三角形，大块的是眼白和脸
gl |= bridge & (dz > .9)
part[gl] = GLASS
dark = (tl < 135) & (sat > 7)
part[(cz < -9.2) & (cy < 59.5) & dark & (cy > 36)] = TAIL
part[(cz < -13.2) & (cy < 63.2) & dark & (cy > 36)] = TAIL
part[(cz < -7) & (cy > 57) & (cy < 63.2) & dark & (tl < 70)] = TAIL      # 马尾根部的碎片
part[(cz < -7.5) & (cy > 59.6) & (cy < 68) & (tl > 105) & (sat > 8) & (cx < 6.5)] = BAND
# 补漏：三条边里有两条挨着同一块，就归进那一块
key = np.unique(np.round(P, 3), axis=0, return_inverse=True)[1].ravel()[T]; E = {}
for t, k in enumerate(key):
    for a, c in ((0, 1), (1, 2), (2, 0)): E.setdefault((min(k[a], k[c]), max(k[a], k[c])), []).append(t)
nb = [[] for _ in T]
for l in E.values():
    for a in l: nb[a] += [c for c in l if c != a]
for _ in range(3):
    old = part.copy()
    for t in range(len(T)):
        q = old[nb[t]] if nb[t] else []
        for k in (TAIL, BAND, GLASS):
            if old[t] != k and (np.sum(np.array(q) == k) >= 2) and not (k == GLASS and (sat[t] > 75 or area[t] > .5 or bridge[t] or (cx[t] < 2.3 and cy[t] < 72 and area[t] > .6) or (lid[t] and cx[t] > 9 and tn[t, 2] > .15))): part[t] = k
part[(part == BODY) & (cz < -8) & (cy > 58.5) & (cy < 64) & (tl < 62)] = TAIL
# 拆掉马尾以后悬空的碎片一起拿走
par = list(range(key.max() + 1))
def find(a):
    while par[a] != a: par[a] = par[par[a]]; a = par[a]
    return a
for k in key[part == BODY]: a = find(k[0]); par[find(k[1])] = a; par[find(k[2])] = a
rt = np.array([find(k[0]) for k in key]); cnt = np.bincount(rt[part == BODY], minlength=key.max() + 1)
part[(part == BODY) & (cnt[rt] < 150) & (cz < -6) & (cy > 45) & (cy < 70)] = TAIL
print('三角形', np.bincount(part))
# 帽子后面原来和马尾粘在一起，拆开后有个洞：按洞口一圈的弧度补一块布
tv, bv = set(key[part == TAIL].ravel()), part == BODY
rim = np.array([P[T[t, c]] for t in np.where(bv & (tl > 85) & (sat < 34) & (cz < -8) & (cy > 44) & (cy < 61.5))[0] for c in range(3) if key[t, c] in tv])
ra = np.arctan2(rim[:, 0], -(rim[:, 2] + 1.5)); rr = np.hypot(rim[:, 0], rim[:, 2] + 1.5); print('帽子的洞', len(rim), rim.min(0).round(1), rim.max(0).round(1))
ga, gy = np.meshgrid(np.linspace(ra.min(), ra.max(), 15), np.linspace(rim[:, 1].min(), rim[:, 1].max(), 13)); ga, gy = ga.ravel(), gy.ravel()
wt = 1 / (((ga[:, None] - ra) * 18) ** 2 + (gy[:, None] - rim[:, 1]) ** 2 + .6) ** 1.5; gr = (wt * rr).sum(1) / wt.sum(1) - .12
PP = np.stack([np.sin(ga) * gr, gy, -np.cos(ga) * gr - 1.5], 1); NP = np.stack([np.sin(ga), ga * 0 + .1, -np.cos(ga)], 1)
q0 = np.arange(12 * 15).reshape(12, 15)[:, :14].ravel(); TP = np.concatenate([np.stack([q0, q0 + 15, q0 + 1], 1), np.stack([q0 + 1, q0 + 15, q0 + 16], 1)]) + len(P)

# ---- 贴图分区 ----
d = r - bl; ax = np.abs(x)
with np.errstate(invalid='ignore'):
    eyeT = ((ax - 7.2) / 6.2) ** 2 + ((y - 72.8) / 4.4) ** 2 < 1; eyeT &= z > 8
    brow = (y > 76) & (y < 82) & (ax > 2) & (ax < 14) & (z > 12) & (L < 120)
    skin = (d > 38) & (L > 62) & ((y > 54) | ((ax > 13) & (y > 26) & (y < 42))) & ~(eyeT & (L < 120))
    skin &= ~((y > 82) & (z > 8) & (L < 125))
    skin |= (ax > 14.5) & (y > 26) & (y < 40) & (L > 120) & (d > 4) & ~((y > 37.5) & (d < 22))      # 手上的高光
    skin |= (y > 60) & (y < 92) & (z > 8) & (L > 165) & (d > 8) & ~eyeT & (part[tid] == BODY)      # 额头、鼻尖的高光
    low = (part[tid] == TAIL) | ((y > 51) & (ax > 6.5) & (z > 1) & (L < 78) & (d > 11))      # 肩膀以下只有马尾和脸侧碎发算头发，衣服褶皱不算
    hair = (y > 37) & (L < 140) & (d > 8) & ~skin & ~eyeT & ((y > 61.5) | low)
    pants = (y > 5.2) & (y < 34) & (L < 135) & (d > 1) & (d < 34) & ~skin
    coat = (y > 29) & (y < 67) & (L > 38) & (d > 1.5) & (d < 40) & (part[tid] != BAND) & ((L > 72) | (y < 61.5)) & ~((ax > 14) & (y < 41) & (L < 80)) & ~((ax > 14.5) & (y < 37)) & ~((ax < 5.6) & (y > 57) & (z > 4)) & ~skin & ~hair & ~((ax < 3.4) & (z > 0))
with np.errstate(invalid='ignore'):      # 胳膊挡住的腰侧原本没画，补成外套
    flank = ok & (part[tid] == BODY) & (ax > 9) & (ax < 13.6) & (y > 31) & (y < 53) & ~skin
tex[flank & ((L < 115) | (d < 1))] = np.array([172., 158, 157]); coat |= flank; hair &= ~flank; pants &= ~flank
# ---- 脸颊上的脏印：只在脸颊范围里，比周围明显暗的细线，用周围的颜色补上 ----
with np.errstate(invalid='ignore'):
    cheek = ok & (d > 25) & (L > 45) & (y > 57) & (y < 71) & (ax > 6.8) & (ax < 17) & (z > 3) & ~eyeT
with np.errstate(invalid='ignore'):      # 鼻梁、眼周：拆掉镜框后留在脸上的印子
    nose = ok & (part[tid] == BODY) & (y > 68) & (y < 77.5) & (ax < 13) & (z > 11) & ~(((ax - 7.2) / 5.2) ** 2 + ((y - 73) / 3.9) ** 2 < 1)
def blur(a, k): return np.asarray(Image.fromarray(a.clip(0, 255).astype('u1')).filter(ImageFilter.GaussianBlur(k))).astype(float)
def fill(img, good, k):      # 只用好的像素做模糊，再拿来补坏的
    w = blur(good * 255., k) / 255.; return blur(img * good[..., None], k) / np.maximum(w, .02)[..., None], w
small = tex.copy()
for zone, cut in ((cheek, 13), (nose, 16)):
    for _ in range(2):
        l2 = small @ [.3, .59, .11]; d2 = small[..., 0] - small[..., 2]; good = zone & (d2 > 45) & (l2 > 80)
        base, w = fill(small, good, 16); bad = zone & (w > .03) & ((base @ [.3, .59, .11] - l2 > cut) | (d2 < 46) & (l2 < 190))
        bad = (blur(np.asarray(Image.fromarray((bad * 255).astype('u1')).filter(ImageFilter.MaxFilter(5))).astype(float), 1.5) / 255. * zone)[..., None]
        small = small * (1 - bad) + base * bad
print('修补像素', int((np.abs(small - tex).sum(2) > 12).sum()))
mk = np.stack([hair | pants, skin, coat], 2) & ok[..., None]
mi = Image.fromarray((mk * 255).astype('u1'))
for _ in range(3):       # 往贴图缝隙外扩一点，接缝处才不会漏出原色
    g2 = np.asarray(mi.filter(ImageFilter.MaxFilter(3))); a0 = np.asarray(mi); mi = Image.fromarray(np.where(ok[..., None], a0, g2))
mi = mi.filter(ImageFilter.MedianFilter(3)).resize((1024, 1024), Image.BOX)
mi.save('assets/avatar/mask.png', optimize=True)
for n2, m in (('头发', hair & ok), ('皮肤', skin & ok), ('外套', coat & ok), ('裤子', pants & ok)): print(n2, np.median(tex[m], 0))

# ---- 导出换装专用模型：四块网格共用一份顶点，贴图缩到 2048 ----
buf = io.BytesIO(); Image.fromarray(small.clip(0, 255).astype('u1')).save(buf, 'JPEG', quality=86, optimize=True); jpg = buf.getvalue()
blob = b''; views = []; accs = []
def add(raw, **a):
    global blob
    blob += b'\0' * (-len(blob) % 4); views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(raw)}); blob += raw
    if a: accs.append({'bufferView': len(views) - 1, **a})
cu = np.argwhere(coat & ok & (np.abs(L - 182) < 2) & (y > 45) & (y < 55))[0]; P = np.concatenate([P, PP]); N = np.concatenate([N, NP]); U = np.concatenate([U, np.tile((cu[::-1] + .5) / R, (len(PP), 1))])
P2 = (P * .02).astype('<f4')
add(P2.tobytes(), componentType=5126, count=len(P), type='VEC3', min=P2.min(0).tolist(), max=P2.max(0).tolist())
nn = np.concatenate([np.round(N / np.linalg.norm(N, axis=1, keepdims=True).clip(1e-6) * 127), np.zeros((len(N), 1))], 1).astype('i1')
add(nn.tobytes(), componentType=5120, normalized=True, count=len(P), type='VEC3'); views[-1]['byteStride'] = 4
add(np.round(U * 65535).astype('<u2').tobytes(), componentType=5123, normalized=True, count=len(P), type='VEC2')
ms = []
for k, name in enumerate(('body', 'tail', 'band', 'glass', 'patch')):
    t = (TP if name == 'patch' else T[part == k]).astype('<u2').ravel(); add(t.tobytes(), componentType=5123, count=len(t), type='SCALAR')
    ms.append({'name': name, 'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2}, 'indices': len(accs) - 1, 'material': 0}]})
add(jpg); blob += b'\0' * (-len(blob) % 4)
G = {'asset': {'version': '2.0'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'], 'scene': 0, 'scenes': [{'nodes': [0, 1, 2, 3, 4]}],
     'nodes': [{'mesh': i, 'name': m['name']} for i, m in enumerate(ms)], 'meshes': ms, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}],
     'images': [{'bufferView': len(views) - 1, 'mimeType': 'image/jpeg'}], 'textures': [{'source': 0}],
     'materials': [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': .86}}]}
js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open('assets/avatar/doll.glb', 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + blob)
