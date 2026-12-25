"""
사용자가 준 AI 그림(zip을 푼 폴더)을 게임용 그림으로 만든다 (9단계).
- 오른쪽 아래 AI 표시(✦)를 지우고, 그림 둘레 빈 곳을 잘라낸 뒤 게임에서 쓰는 크기로 줄여 webp로 저장한다.
- 그림이 바뀌었을 때만 개발 PC에서 실행하고 결과(src/themes/mecha/assets)를 커밋한다. APK 빌드 때는 실행하지 않는다.
실행: python3 -I scripts/prepare-art.py <첫 zip 폴더> <추가 zip 폴더> <채팅 그림 폴더>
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


def split(rel, join=4):
    """한 장에 여러 개가 그려진 그림 → 왼쪽부터 조각 목록 (join px 안에 붙은 조각은 하나로)"""
    a = np.array(Image.open(find(rel)).convert('RGBA'))
    m = ndimage.binary_dilation(a[..., 3] > 60, iterations=join)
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

# 2안 적 정면 (아래로 내려올 때, 사용자 요청 "내려올 때는 앞을 봐야")
F = '적/적_2안/'
for name, rel in [
    ('critter-chick-front', F + '적3_병아리.png'),
    ('critter-cheese-front', F + '적5_치즈.png'),
    ('critter-slime-front', F + '적6_슬라임.png'),
    ('critter-pot-front', F + '적7_항아리.png'),
    ('critter-crow-front', F + '적4_까마귀.png'),
    ('critter-owl-front', F + '적8_부엉이.png'),
    ('critter-bug-front', F + '적1_곤충.png'),
    ('critter-larva-front', F + '적2_애벌레.png'),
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

# 카드 테두리 (등급색: 일반 초록, 희귀 보라, 영웅 주황, 전설 빨강). 가운데는 비어 있음, 9조각으로 늘려 씀
for name, rel in [
    ('frame-common', '카드 초록.png'),
    ('frame-rare', '카드보라.png'),
    ('frame-epic', '카드주황.png'),
    ('frame-legendary', '카드빨강.png'),
]:
    im = sprite(rel)
    save(im.resize((200, round(im.height * 200 / im.width)), Image.LANCZOS), name, 90)


def app_icons():
    """앱 아이콘 (앱아이콘_귀여운버전, 사용자 결정): 안드로이드 런처·시작 화면, 웹 아이콘"""
    src = Image.open(find('아이콘/앱아이콘_귀여운버전.png')).convert('RGB')
    bg = (30, 27, 58)
    res = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'res')

    def out(path, im):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        im.save(path, 'PNG', optimize=True)

    def masked(size, round_):
        im = src.resize((size * 4, size * 4), Image.LANCZOS)
        m = Image.new('L', im.size, 0)
        from PIL import ImageDraw

        d = ImageDraw.Draw(m)
        if round_:
            d.ellipse((0, 0, im.width - 1, im.height - 1), fill=255)
        else:
            d.rounded_rectangle((0, 0, im.width - 1, im.height - 1), radius=int(im.width * 0.18), fill=255)
        im = im.convert('RGBA')
        im.putalpha(m)
        return im.resize((size, size), Image.LANCZOS)

    for d, m in {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}.items():
        legacy = round(48 * m)
        layer = round(108 * m)
        out(f'{res}/mipmap-{d}/ic_launcher.png', masked(legacy, False))
        out(f'{res}/mipmap-{d}/ic_launcher_round.png', masked(legacy, True))
        # 적응형: 기기가 가운데 72/108만 보여 주므로 그림을 85/108 크기로 가운데에, 둘레는 바탕색
        b = Image.new('RGB', (layer, layer), bg)
        k = round(layer * 85 / 108)
        b.paste(src.resize((k, k), Image.LANCZOS), ((layer - k) // 2, (layer - k) // 2))
        out(f'{res}/mipmap-{d}/ic_launcher_background.png', b)
        out(f'{res}/mipmap-{d}/ic_launcher_foreground.png', Image.new('RGBA', (layer, layer), (0, 0, 0, 0)))
    splash = {
        'drawable/splash.png': (480, 320),
        'drawable-port-mdpi/splash.png': (320, 480),
        'drawable-port-hdpi/splash.png': (480, 800),
        'drawable-port-xhdpi/splash.png': (720, 1280),
        'drawable-port-xxhdpi/splash.png': (960, 1600),
        'drawable-port-xxxhdpi/splash.png': (1280, 1920),
        'drawable-land-mdpi/splash.png': (480, 320),
        'drawable-land-hdpi/splash.png': (800, 480),
        'drawable-land-xhdpi/splash.png': (1280, 720),
        'drawable-land-xxhdpi/splash.png': (1600, 960),
        'drawable-land-xxxhdpi/splash.png': (1920, 1280),
    }
    for p, (w, h) in splash.items():
        im = Image.new('RGB', (w, h), bg)
        s = round(min(w, h) * 0.5)
        ic = masked(s, False)
        im.paste(ic, ((w - s) // 2, (h - s) // 2), ic)
        out(f'{res}/{p}', im)
    pub = os.path.join(ROOT, 'public')
    out(os.path.join(pub, 'icon-192.png'), masked(192, False))
    out(os.path.join(pub, 'apple-touch-icon.png'), src.resize((180, 180), Image.LANCZOS))
    out(os.path.join(pub, 'favicon-32.png'), masked(32, False))
    print('앱 아이콘 저장')



# 3차로 받은 그림 (대화로 받은 webp, 투명 배경)
# 보스 5종 (옆모습, 오른쪽이 앞). 월드 색에 맞춰 배정: 1 달(푸른 해골) 2 화성(녹슨 숫양 뿔) 3 소행성(긴 해골 열차) 4 기계(톱니) 5 블랙홀(보라 수정)
for name, rel in [
    ('boss-1', '보스_해골.webp'),
    ('boss-2', '보스_숫양뿔.webp'),
    ('boss-3', '보스_긴해골.webp'),
    ('boss-4', '보스_톱니.webp'),
    ('boss-5', '보스_보라수정.webp'),
]:
    save(fit(sprite(rel), 150), name)

# 하단 탭 아이콘 5종 (한 장에 왼쪽부터 상점·스킬 카드·전투·퀘스트·랭킹), 버튼 아이콘 4종 (상자·자물쇠·일시정지·톱니)
for name, part in zip(['tab-shop', 'tab-cards', 'tab-battle', 'tab-quest', 'tab-ranking'], split('탭아이콘5.webp', 20)):
    save(fit(part, 64), name)
chest, lock, pause, gear = split('아이콘4.webp', 30)
def brighten(im, k=1.7):
    """어두운 남색 칸 위에서도 보이게 밝게 (자물쇠·톱니·상자)"""
    a = np.array(im).astype(float)
    a[..., :3] = np.clip(a[..., :3] * k + 20, 0, 255)
    return Image.fromarray(a.astype('uint8'))


chest, lock, pause, gear = [brighten(x) for x in (chest, lock, pause, gear)]
save(fit(chest, 48), 'chest')
# 열린(받은) 상자: 같은 그림을 금색으로
c = np.array(fit(chest, 48)).astype(float)
lum = c[..., :3].mean(-1, keepdims=True) / 255
c[..., :3] = np.clip(lum * np.array([255, 200, 70]) * 1.5, 0, 255)
save(Image.fromarray(c.astype('uint8')), 'chest-open')
save(fit(lock, 48), 'lock')
save(fit(pause, 46), 'pause')
save(fit(gear, 48), 'gear')

# 레이드 호위칸: 위에서 본 차 (오른쪽이 앞, 사용자 결정 "레이드 호위칸으로")
save(fit(sprite('위에서본차.webp'), 160), 'raid-car')

# 랜덤 보급 무기 (보급 캡슐 그림): 카드·상점 아이콘·로봇 위 룰렛 표시 64. 어두운 회색이라 남색 칸 위에서 보이게 밝게
gacha = sprite('랜덤보급무기.png')
save(brighten(fit(gacha, 64), 1.35), 'gacha')
# v0.10.6 사용자 요청: 상점 보급 캡슐도 같은 그림 (크게 보여서 큰 판)
save(brighten(fit(gacha, 180), 1.35), 'capsule')

# 화면 UI (9-4): 격납고 배경 + UI 키트 한 장(1024×1024, 투명)에서 좌표로 잘라냄
save(background('격납고배경.webp'), 'bg-lobby')
kit = Image.open(find('UI키트.webp')).convert('RGBA')
for name, box in [
    ('ui-btn-orange', (49, 49, 490, 207)),
    ('ui-btn-blue', (534, 49, 975, 207)),
    ('ui-btn-purple', (105, 236, 434, 392)),
    ('ui-btn-gray', (534, 236, 975, 392)),
    ('ui-panel', (49, 423, 490, 614)),
    ('ui-panel-on', (521, 410, 988, 627)),
    ('ui-topbar', (49, 716, 782, 834)),
    ('ui-tab-on', (809, 688, 988, 858)),
    ('ui-tabbar', (49, 865, 733, 982)),
]:
    save(kit.crop(box), name)
# 숫자 칸: 가운데 AI 표시(✦)가 있어서 깨끗한 세로줄로 가운데를 덮음
pill = np.array(kit.crop((772, 878, 975, 966)))
pill[:, 62:157] = pill[:, 58:59]
save(Image.fromarray(pill), 'ui-pill')

app_icons()
