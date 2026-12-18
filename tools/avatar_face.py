"""给“照着照片捏脸”准备一张空白脸：把 doll.glb 的脸从正面拍平，抹掉五官，再记下脸的厚度。
先跑 avatar_parts.py，再跑：uv run --no-project --python 3.12 --with numpy --with pillow python tools/avatar_face.py
产出：assets/avatar/face.png，上半张是空白脸的颜色，下半张是深度（0–255 对应 z 0–0.45）。
坐标：x −0.42–0.42，y 1.06–1.90，和 js/facemold.js 里的 BOX 一致。"""
import json,struct,io,numpy as np
from PIL import Image
b=open('assets/avatar/doll.glb','rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[28+n:]
def acc(i):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); k={'VEC3':3,'VEC2':2,'SCALAR':1}[a['type']]; t={5126:'f4',5125:'u4',5123:'u2',5122:'i2',5120:'i1',5121:'u1'}[a['componentType']]
    st=v.get('byteStride'); sz=np.dtype(t).itemsize
    if st and st!=k*sz: r=np.stack([np.frombuffer(B[o+q*st:o+q*st+k*sz],t) for q in range(a['count'])])
    else: r=np.frombuffer(B,t,a['count']*k,o).reshape(-1,k)
    r=r.astype(float); 
    if a.get('normalized'): r=r/{'i2':32767,'i1':127,'u2':65535,'u1':255}[t]
    return r
m=[x for x in j['meshes'] if x['name']=='body'][0]['primitives'][0]; P=acc(m['attributes']['POSITION']); U=acc(m['attributes']['TEXCOORD_0']); I=acc(m['indices']).astype(int).reshape(-1,3)
nd=[x for x in j['nodes'] if 'mesh' in x][0]; P=P*np.array(nd.get('scale',[1,1,1]))+np.array(nd.get('translation',[0,0,0]))
iv=j['bufferViews'][j['images'][0]['bufferView']]; tex=np.asarray(Image.open(io.BytesIO(B[iv.get('byteOffset',0):iv.get('byteOffset',0)+iv['byteLength']])).convert('RGB')).astype(float); mk=np.asarray(Image.open('assets/avatar/mask.png').convert('RGB')).astype(float)
S=1024; X0,X1,Y0,Y1=-.42,.42,1.06,1.90
Z=np.full((S,S),-9.); C=np.zeros((S,S,3)); M=np.zeros((S,S,3)); TI=np.full((S,S),-1)
sx=lambda p:(p[:,0]-X0)/(X1-X0)*S; sy=lambda p:(Y1-p[:,1])/(Y1-Y0)*S
for ti,t in enumerate(I):
    p=P[t]; 
    if p[:,1].max()<Y0: continue
    x=sx(p);y=sy(p); x0,x1=int(max(0,np.floor(x.min()))),int(min(S-1,np.ceil(x.max()))); y0,y1=int(max(0,np.floor(y.min()))),int(min(S-1,np.ceil(y.max())))
    if x1<=x0 or y1<=y0: continue
    XX,YY=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1)); D=(y[1]-y[2])*(x[0]-x[2])+(x[2]-x[1])*(y[0]-y[2])
    if abs(D)<1e-9: continue
    a=((y[1]-y[2])*(XX-x[2])+(x[2]-x[1])*(YY-y[2]))/D; c=((y[2]-y[0])*(XX-x[2])+(x[0]-x[2])*(YY-y[2]))/D; d=1-a-c
    z=a*p[0,2]+c*p[1,2]+d*p[2,2]; ok=(a>=-.001)&(c>=-.001)&(d>=-.001)&(z>Z[y0:y1+1,x0:x1+1])
    if not ok.any(): continue
    u=(a[...,None]*U[t[0]]+c[...,None]*U[t[1]]+d[...,None]*U[t[2]])[ok]; yy,xx=YY[ok],XX[ok]; Z[yy,xx]=z[ok]; TI[yy,xx]=ti
    C[yy,xx]=tex[np.clip((u[:,1]*tex.shape[0]).astype(int),0,tex.shape[0]-1),np.clip((u[:,0]*tex.shape[1]).astype(int),0,tex.shape[1]-1)]
    M[yy,xx]=mk[np.clip((u[:,1]*mk.shape[0]).astype(int),0,mk.shape[0]-1),np.clip((u[:,0]*mk.shape[1]).astype(int),0,mk.shape[1]-1)]

def fill(v, w):      # 没有数据的地方，用周围的颜色平滑补上
    v = v * w[..., None]; lv = [(v, w)]
    while lv[-1][0].shape[0] > 2:
        a, b = lv[-1]; a = a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]; b = b[::2, ::2] + b[1::2, ::2] + b[::2, 1::2] + b[1::2, 1::2]; k = np.maximum(b, 1); lv.append((a / k[..., None], b / k))
    out = lv[-1][0] / np.maximum(lv[-1][1], 1e-6)[..., None]
    for a, b in lv[-2::-1]:
        h = a.shape[0]; up = np.stack([np.asarray(Image.fromarray(out[..., c].astype('f4')).resize((h, h), Image.BICUBIC)) for c in range(a.shape[2])], -1); out = a + up * (1 - np.minimum(b, 1))[..., None] if True else out
    return out
def soft(a, r):
    k = np.exp(-np.arange(-3 * r, 3 * r + 1) ** 2 / (2 * r * r)); k /= k.sum()
    for ax in (0, 1): a = np.apply_along_axis(lambda m: np.convolve(np.pad(m, 3 * r, 'edge'), k, 'valid'), ax, a)
    return a
yy, xx = np.mgrid[:S, :S]; ax = np.abs(xx - 509)
hair = M[..., 0] > 127; skin = (M[..., 1] > 127) & ~hair & (Z > 0)
grow = lambda m, r: soft(m.astype(float), r) > .04
feat = ((ax > 55) & (yy > 455) & (yy < 630)) | ((ax > 60) & (yy > 350) & (yy < 455) & (ax < 330)) | ((ax < 95) & (yy > 700) & (yy < 780)) | ((ax < 45) & (yy > 625) & (yy < 695)) | (yy > 800)
out = (yy > 840) | (ax > 330)
good = skin & ~grow(hair, 4) & ~out
u, t = ax / 330, (yy - 600) / 240
basis = np.stack([u ** (2 * a) * t ** b for a in range(4) for b in range(6 - a)], -1)
def smooth(v, w):      # 左右对称的平滑曲面，离得太远的点（碎发、阴影缝）自动剔掉
    w = w.copy(); sel = np.zeros_like(w); sel[::4, ::4] = True
    for _ in range(6):
        q = w & sel; c = np.linalg.lstsq(basis[q], v[q], rcond=None)[0]; e = np.abs(v - basis @ c); w &= e < max(2.2 * e[q].std(), 1e-3)
    return basis @ c
good &= (yy > 250); w = good & ~feat
def mirror(v, w):      # 被头发挡住的半边，用另半边翻过来
    mx = np.clip(1018 - xx, 0, S - 1); v2, w2 = v[yy, mx], w[yy, mx]; k = w + w2 * (w == 0); return np.where((w == 0)[..., None], v2, v), k
small = lambda a: a[::4, ::4]
blank = small(np.stack([smooth(C[..., c], w) for c in range(3)], -1)); near = soft(np.maximum(small(w), small(w)[:, ::-1]).astype(float), 12); edge = (1 - np.clip(near * 4, 0, 1))[..., None]      # 离真实数据太远的地方不硬猜
blank = np.clip(blank, [220, 165, 139], 255) * (1 - edge) + np.array([222, 168, 142]) * edge
fit = smooth(Z, good | (feat & (Z > 0) & ~grow(hair, 4) & ~out))
ok = ((skin | feat) & (Z > 0) & ~grow(hair, 4) & ~out & (np.abs(Z - fit) < np.where(yy < 480, .01, .03))).astype(float)
depth = soft(fill(*mirror(np.repeat(Z[..., None], 3, 2), ok))[::4, ::4], 1)
img = np.concatenate([blank, np.clip(depth / .45, 0, 1) * 255], 0)
Image.fromarray(img.round().astype('u1')).save('assets/avatar/face.png', optimize=True)
import os; print('face.png', os.path.getsize('assets/avatar/face.png') // 1024, 'KB')
