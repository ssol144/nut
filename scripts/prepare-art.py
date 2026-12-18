"""
사용자가 준 AI 그림(zip을 푼 폴더)을 게임용 그림으로 만든다 (9단계).
- 오른쪽 아래 AI 표시(✦)를 지우고, 그림 둘레 빈 곳을 잘라낸 뒤 게임에서 쓰는 크기로 줄여 webp로 저장한다.
- 그림이 바뀌었을 때만 개발 PC에서 실행하고 결과(src/themes/mecha/assets)를 커밋한다. APK 빌드 때는 실행하지 않는다.
실행: python3 -I scripts/prepare-art.py <첫 zip 폴더> <추가 zip 폴더>
필요: Python 3, Pillow, numpy, scipy
"""
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'src', 'themes', 'mecha', 'assets')
SRC = sys.argv[1:]


def find(rel):
    for d in SRC:
        p = os.path.join(d, rel)
        if os.path.exists(p):
            return p
    raise FileNotFoundError(rel)


def sprite(rel, keep=0.04):
    """투명 배경 그림: 작은 조각(AI 표시 등) 지우고 둘레 자르기"""
    a = np.array(Image.open(find(rel)).convert('RGBA'))
    al = a[..., 3]
    m = al > 60
    lab, n = ndimage.label(m)
    if n:
        sz = ndimage.sum(m, lab, range(1, n + 1))
        big = sz.max()
        h, w = m.shape
        keepmask = np.zeros_like(m)
        for i, s in enumerate(sz, 1):
            if s < big * keep:
                continue
            ys, xs = np.where(lab == i)
            if s < big * 0.15 and ys.mean() > h * 0.82 and xs.mean() > w * 0.78:
                continue
            keepmask |= lab == i
        keepmask = ndimage.binary_dilation(keepmask, iterations=3)
        a[..., 3] = np.where(keepmask, al, 0)
    im = Image.fromarray(a)
    return im.crop(im.getbbox())


def split(rel):
    """한 장에 여러 개가 그려진 그림 → 왼쪽부터 조각 목록"""
    a = np.array(Image.open(find(rel)).convert('RGBA'))
    m = ndimage.binary_closing(a[..., 3] > 60, iterations=4)
    lab, n = ndimage.label(m)
    sz = ndimage.sum(m, lab, range(1, n + 1))
    parts = []
    for i, s in enumerate(sz, 1):
        if s < sz.max() * 0.2:
            continue
        ys, xs = np.where(lab == i)
        parts.append((xs.min(), Image.fromarray(a).crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))))
    return [p for _, p in sorted(parts, key=lambda t: t[0])]


def fit(im, max_side):
    s = max_side / max(im.size)
    return im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)


def background(rel):
    """배경: AI 표시(오른쪽 아래 반투명 흰 별, 756×1344 기준 중심 (636, 1224), 반지름 25.5, 불투명도 0.30)를
    거꾸로 계산해 지우고 720×1280으로"""
    im = np.array(Image.open(find(rel)).convert('RGB')).astype(float)
    h, w, _ = im.shape
    sx, sy = w / 756, h / 1344
    cx, cy, r = 636 * sx, 1224 * sy, 25.5 * sx
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    v = (np.abs(xx - cx) / r) ** (2 / 3) + (np.abs(yy - cy) / r) ** (2 / 3)
    a = 0.30 * np.clip((1.0 - v) * 8 + 0.5, 0, 1)[..., None]
    im = np.clip((im - a * 255) / (1 - a), 0, 255)
    return Image.fromarray(im.astype('uint8')).resize((720, 1280), Image.LANCZOS)


def player():
    """양손 총을 든 햄스터. 위쪽 총구 불꽃은 지운다 (레이저가 그 자리에서 나감). 게임 크기 높이 140"""
    im = sprite('양손 위로쏘는_.png')
    a = np.array(im)
    a[: int(a.shape[0] * 0.29), :, 3] = 0
    im = Image.fromarray(a)
    return fit(im.crop(im.getbbox()), 140)


def save(im, name, q=86):
    os.makedirs(OUT, exist_ok=True)
    p = os.path.join(OUT, name + '.webp')
    im.save(p, 'WEBP', quality=q, method=6)
    print(name, im.size, os.path.getsize(p) // 1024, 'KB')


B = '배경/배경_'
for name, rel in [
    ('bg-1', B + '달 기지 외곽.png'),
    ('bg-2', B + '화성_격자x.png'),
    ('bg-3', B + '소행성 벨트 채굴장.png'),
    ('bg-4', B + '기계행성코어.png'),
    ('bg-5', B + '보라블랙홀.png'),
    ('bg-boss', B + '야행성 별빛 정원 (보스,피날레).png'),
]:
    save(background(rel), name, 80)

# 2안 적 (옆모습, 오른쪽을 봄)
for name, rel in [
    ('critter-chick', '적병아리_측면.png'),
    ('critter-cheese', '적치즈_측면.png'),
    ('critter-slime', '적슬라임_측면.png'),
    ('critter-pot', '적항아리_측면.png'),
    ('critter-crow', '적까마귀_측면.png'),
    ('critter-owl', '적부엉이_측면.png'),
    ('critter-bug', '적곤충_측면.png'),
    ('critter-larva', '적애벌레 측면.png'),
]:
    save(fit(sprite(rel), 144), name)

# 1안 열차 (옆모습, 기관차는 오른쪽이 앞)
T = '적/적1안 열차/'
for name, rel in [
    ('loco-1', T + '열차앞칸_문베이스.png'),
    ('loco-2', T + '열차앞칸_레드 마스 데저트.png'),
    ('loco-3', T + '열차앞칸_애스터로이드 벨트.png'),
    ('loco-4', T + '열차앞칸_머신 플래닛.png'),
    ('loco-5', T + '퍼플 블랙홀.png'),
]:
    save(fit(sprite(rel), 256), name)
save(fit(sprite(T + '열차중간칸_짧은버전.png'), 160), 'car')

save(fit(sprite('적/적_2안/아이템상자.png'), 144), 'supply')
save(fit(sprite('적/적_2안/적_연결고리2.png'), 128), 'link')
save(player(), 'player')
save(fit(sprite('해바라기씨,창고/창고+방어막.png'), 360), 'warehouse')
save(fit(sprite('미사일.png'), 44), 'missile')
save(fit(sprite('회전 드론 1개.png'), 46), 'drone')
coin, nut = split('토큰 정면.png')
save(fit(coin, 48), 'coin')
save(fit(nut, 48), 'nut')
