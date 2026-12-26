"""古着のプリントのひび割れマスクを作る（実寸で作る：横36cm×縦46cm、0.15mm/px）。
見本（古着のラバープリント）の割れ方に合わせる:
  ・縦に長く続く細い線（生地の編み目に沿って割れる）。少しうねり、ところどころ小さく折れ、かすれて途切れる
  ・縦の線から横へ短い線が出て、となりの線にぶつかって止まる（T字）。細長いマス目になる
  ・多い所と少ない所がある
出力は RGB の PNG：R＝ひび（白い所はインクが抜ける）、G＝インクのうすれ（ゆるいムラ）、B＝0
  python3 -I gen_cracks.py <出力png> [seed=11] [量=1.0]
"""
import sys
import math
import cv2
import numpy as np

dst = sys.argv[1]
SEED = int(sys.argv[2]) if len(sys.argv) > 2 else 11
AMT = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
W_MM, H_MM, MMPX, SS = 360.0, 460.0, 0.15, 2
W, H = round(W_MM / MMPX), round(H_MM / MMPX)
S = SS / MMPX                      # 描くときの px/mm
rng = np.random.default_rng(SEED)


def fbm(scales, w=W, h=H, seed=0, aniso=1.0):
    r = np.random.default_rng(SEED * 1000 + seed)
    out = np.zeros((h, w), np.float32)
    tot = 0
    for i, s in enumerate(scales):
        gw, gh = max(2, int(W_MM / s) + 2), max(2, int(H_MM / (s * aniso)) + 2)
        n = cv2.resize(r.random((gh, gw)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
        a = 0.5 ** i
        out += n * a
        tot += a
    return out / tot


# ひびの多い所・少ない所（0〜1）
dens_small = fbm([70, 28], w=W // 8, h=H // 8, seed=1)
dens = np.clip(0.14 + np.clip((dens_small - 0.36) * 3.4, 0, 1), 0, 1)
DG = 0.25                           # ぶつかり判定のマス（mm）
occ = np.zeros((int(H_MM / DG) + 2, int(W_MM / DG) + 2), np.int32)


def dens_at(x, y):
    return float(dens[min(dens.shape[0] - 1, max(0, int(y / H_MM * dens.shape[0]))), min(dens.shape[1] - 1, max(0, int(x / W_MM * dens.shape[1])))])


cracks = []                         # (pts[N,2] mm, width[N] mm, 濃さ)


def grow(x, y, base, L, cid, w0, vertical, free_start=True):
    """base：進む向き（ラジアン。0＝下、π＝上、±π/2＝横）。L：長さ mm"""
    step = 0.1
    n = int(L / step)
    ang = base + rng.normal(0, 0.05)
    drift = rng.normal(0, 0.012 if vertical else 0.05)
    pts = [(x, y)]
    hit = False
    k, sig = (0.3, 0.036) if vertical else (0.5, 0.11)
    for i in range(n):
        ang += -k * (ang - base - drift) * step + sig * math.sqrt(step) * rng.normal()
        if rng.random() < (0.012 if vertical else 0.03):      # 小さな折れ
            ang += rng.normal(0, 0.32 if vertical else 0.45)
        x += math.sin(ang) * step
        y += math.cos(ang) * step
        if not (0 <= x < W_MM and 0 <= y < H_MM):
            break
        pts.append((x, y))
        o = occ[int(y / DG), int(x / DG)]
        if o and o != cid and i > 6:
            hit = True
            break
        if vertical and i % 20 == 0 and dens_at(x, y) < 0.03 and rng.random() < 0.5:
            break                                              # ひびの無い所に入ったら早めに止まる
    p = np.array(pts, np.float32)
    m = len(p)
    if m < 8:
        return None
    s = np.arange(m) * step
    tl = float(rng.uniform(2.5, 7.0) if vertical else rng.uniform(0.8, 2.2))
    tap = np.ones(m, np.float32)
    if free_start:
        tap *= np.clip(s / tl, 0, 1) ** 0.8
    if not hit:
        tap *= np.clip((s[-1] - s) / tl, 0, 1) ** 0.8
    # 太さのゆらぎ、かすれて途切れる所
    nz = cv2.resize(rng.random((max(2, m // 25 + 2), 1)).astype(np.float32), (1, m), interpolation=cv2.INTER_CUBIC)[:, 0]
    wid = w0 * tap * (0.6 + 0.8 * nz) * (0.8 + 0.4 * rng.random(m).astype(np.float32))
    if vertical:
        gaps = rng.poisson(s[-1] / 22.0)
        for _ in range(gaps):
            c, g = rng.uniform(0, s[-1]), rng.uniform(0.5, 3.0)
            wid *= np.clip((np.abs(s - c) - g / 2) / 1.2, 0, 1)
    return p, wid


def commit(p, cid):
    occ[(p[:, 1] / DG).astype(int), (p[:, 0] / DG).astype(int)] = cid


# 1) 縦の長いひび
NP = int(1150 * AMT)
cid = 0
tries = 0
prim = []
while len(prim) < NP and tries < NP * 40:
    tries += 1
    x, y = rng.uniform(0, W_MM), rng.uniform(0, H_MM)
    if rng.random() > dens_at(x, y):
        continue
    cid += 1
    L = float(np.clip(rng.lognormal(math.log(24), 0.7), 5, 150))
    w0 = float(np.clip(rng.lognormal(math.log(0.17), 0.3), 0.09, 0.34))
    a = grow(x, y, 0.0, L * rng.uniform(0.3, 0.7), cid, w0, True, free_start=False)
    b = grow(x, y, math.pi, L * rng.uniform(0.3, 0.7), cid, w0, True, free_start=False)
    parts = [q for q in (a, b) if q is not None]
    if not parts:
        continue
    u = float(rng.uniform(0.4, 1.0))
    for p, wd in parts:
        commit(p, cid)
        cracks.append((p, wd, u))
        prim.append((p, wd, cid, w0, u))
# 2) 横の短いひび（縦のひびから出て、となりにぶつかって止まる）と、斜めの枝
for p, wd, pc, w0, u in list(prim):
    length = len(p) * 0.1
    for _ in range(rng.poisson(length / 26.0)):
        i = int(rng.integers(5, len(p) - 5)) if len(p) > 12 else None
        if i is None or wd[i] < 0.06:
            continue
        x, y = float(p[i, 0]), float(p[i, 1])
        if rng.random() > 0.25 + 0.75 * dens_at(x, y):
            continue
        side = 1 if rng.random() < 0.5 else -1
        diag = rng.random() < 0.4
        base = side * (math.pi / 2 + (rng.uniform(-0.9, 0.9) if diag else rng.normal(0, 0.16)))
        L = float(np.clip(rng.lognormal(math.log(3.0), 0.7), 0.8, 12))
        cid += 1
        q = grow(x, y, base, L, pc, w0 * rng.uniform(0.45, 0.75), False, free_start=False)
        if q is None:
            continue
        commit(q[0], cid)
        cracks.append((q[0], q[1], u * 0.8))

# 描く：線に沿って小さな円を並べる（太さがなめらかに変わる）。2倍で描いて縮める
big = np.zeros((H * SS, W * SS), np.uint8)
SH = 4
F = 1 << SH
for p, wd, u in cracks:
    col = int(255 * u)
    for (x, y), w in zip(p, wd):
        r = w / 2 * S
        if r < 0.3:
            continue
        cv2.circle(big, (int(x * S * F), int(y * S * F)), int(r * F), col, -1, cv2.LINE_AA, SH)
crack = cv2.resize(big, (W, H), interpolation=cv2.INTER_AREA)
# インクのうすれ：ゆるいムラ（ひびの多い所は少しだけ多め）
mot = fbm([60, 22, 8], seed=5, aniso=1.6)
mot = np.clip((mot - 0.36) * 2.4, 0, 1)
mot = np.clip(0.75 * mot + 0.25 * cv2.resize(dens, (W, H), interpolation=cv2.INTER_CUBIC), 0, 1)
cv2.imwrite(dst, crack, [cv2.IMWRITE_PNG_COMPRESSION, 9])
wear = cv2.resize((mot * 255).astype(np.uint8), (W // 12, H // 12), interpolation=cv2.INTER_AREA)
cv2.imwrite(dst.replace('.png', '-wear.png'), wear, [cv2.IMWRITE_PNG_COMPRESSION, 9])
out = crack
tot = sum(len(c[0]) for c in cracks) * 0.1
print(dst, out.shape, 'cracks', len(cracks), 'primaries', len(prim), 'total %.0f mm' % tot, 'coverage %.2f%%' % (100 * (crack > 60).mean()))
