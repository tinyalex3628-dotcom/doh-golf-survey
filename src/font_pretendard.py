# -*- coding: utf-8 -*-
"""앱 글씨 = Pretendard 하나. font-pretendard.css 를 만든다 (회원 앱 · 관리자 공용).

   왜 2,350자인가 — 화면에 박힌 글자만 넣으면 회원 메모 · 프로 답변에 나오는 「또」「뜻」 같은
   글자가 폰의 다른 글씨로 떠서 한 낱말 안에서도 글씨가 섞인다. 완성형(KS X 1001) 한글 전부와
   우리 코드에 나오는 글자를 다 넣는다.
   다시 만들기: python3 font_pretendard.py  (fontTools · brotli 필요)"""
import base64, glob, io, os
from fontTools import subset
from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))
keep = {bytes([a, b]).decode('euc-kr') for a in range(0xB0, 0xC9) for b in range(0xA1, 0xFF)}   # 완성형 한글 2,350자
keep |= {chr(c) for c in range(0x20, 0x7F)} | {chr(c) for c in range(0x3131, 0x3164)}             # 영문·숫자 · ㄱㄴㅏㅑ
keep |= set('·×÷±°′″–—‘’“”…→←↑↓↔○●◦•−≤≥①②③④⑤⑥⑦⑧⑨⑩✓✕★☆▲▼▶◀■□「」『』〈〉《》₩%‰©®')
for p in ['screens-v3.json', 'road-screen.html'] + sorted(os.path.basename(f) for f in glob.glob(os.path.join(HERE, '*.js'))) + ['build_v3.py', 'build_admin.py']:
    if p != 'supabase-umd.js': keep |= set(open(os.path.join(HERE, p), encoding='utf-8').read())
css = []
for wt, fn in [(400, 'Pretendard-Regular.woff2'), (600, 'Pretendard-SemiBold.woff2'), (700, 'Pretendard-Bold.woff2')]:
    f = TTFont(os.path.join(HERE, 'fonts', fn))
    o = subset.Options(layout_features=['kern', 'liga', 'calt', 'ccmp', 'locl', 'tnum', 'case'], hinting=False, desubroutinize=True, notdef_outline=True)
    s = subset.Subsetter(options=o); s.populate(text=''.join(keep)); s.subset(f)
    f.flavor = 'woff2'; b = io.BytesIO(); f.save(b)
    print(wt, len(f.getBestCmap()), '자', len(b.getvalue()) // 1024, 'KB')
    css.append("@font-face{font-family:'Pretendard';font-style:normal;font-weight:%d;font-display:swap;src:url(data:font/woff2;base64,%s) format('woff2')}" % (wt, base64.b64encode(b.getvalue()).decode()))
open(os.path.join(HERE, 'font-pretendard.css'), 'w', encoding='utf-8').write('\n'.join(css) + '\n')
