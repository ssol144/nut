"""
화면 글꼴(주아, OFL)을 게임에서 쓰는 글자만 남겨 woff2로 줄인다 (9-4 뒤 사용자 결정 "주아로 반영").
남기는 글자: 영문·숫자·기호(ASCII), 자주 쓰는 한글 2,350자(KS X 1001), src 안 코드에 쓴 모든 글자.
실행: python3 -I scripts/subset-font.py <Jua-Regular.ttf>   (필요: pip install fonttools brotli)
원본: https://github.com/google/fonts/tree/main/ofl/jua (라이선스 src/themes/mecha/font/OFL.txt)
"""
import os
import sys

from fontTools import subset

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'src', 'themes', 'mecha', 'font', 'jua.woff2')

chars = set(chr(c) for c in range(0x20, 0x7F))
for c in range(0xAC00, 0xD7A4):
    try:
        chr(c).encode('euc-kr')
        chars.add(chr(c))
    except UnicodeEncodeError:
        pass
for d, _, files in os.walk(os.path.join(ROOT, 'src')):
    for f in files:
        if f.endswith('.ts'):
            chars.update(ch for ch in open(os.path.join(d, f), encoding='utf-8').read() if ord(ch) > 0x7F)
chars.update('·×…★☆→←↑↓%‰°±※「」『』“”‘’—–')

opts = subset.Options()
opts.flavor = 'woff2'
opts.layout_features = ['*']
opts.name_IDs = ['*']
font = subset.load_font(sys.argv[1], opts)
s = subset.Subsetter(opts)
s.populate(text=''.join(sorted(chars)))
s.subset(font)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
subset.save_font(font, OUT, opts)
print(OUT, os.path.getsize(OUT) // 1024, 'KB,', len(chars), 'chars')
