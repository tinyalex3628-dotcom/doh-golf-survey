# -*- coding: utf-8 -*-
"""NEXT SWING 관리자 콘솔 → 단일 HTML"""
import os, re, sys, json

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'handoff-v3', 'design_handoff_next_swing')
OUT = os.path.join(HERE, 'nextswing-admin.html')
# --preview: 아직 안 연 「나의 코스」 관리를 켜고 예시 회원으로 채운 시안. 서버에 안 붙고 docs/ 로도 안 간다
PREVIEW = '--preview' in sys.argv
if PREVIEW: OUT = os.path.join(HERE, 'nextswing-admin-preview.html')

fonts = open(os.path.join(HERE, 'font-pretendard.css'), encoding='utf-8').read()   # 회원 앱과 같은 글씨
data = open(os.path.join(HERE, 'admin-data.js'), encoding='utf-8').read()
rt = open(os.path.join(HERE, 'admin-runtime.js'), encoding='utf-8').read()
# 서버 — 회원 앱과 같은 연결 코드를 그대로 쓴다
sb_lib = open(os.path.join(HERE, 'supabase-umd.js'), encoding='utf-8').read()
sb_app = open(os.path.join(HERE, 'sb.js'), encoding='utf-8').read()
inbox = open(os.path.join(HERE, 'admin-inbox.js'), encoding='utf-8').read()
# 회원 명부 — 서버 데이터에서 상태(새싹·활성·침묵…)를 계산해 그린다
crm = open(os.path.join(HERE, 'admin-crm.js'), encoding='utf-8').read()
# 월간 요약 — 숫자와 반복 주제는 기계가, 마지막 한 줄은 프로가
rev = open(os.path.join(HERE, 'admin-review.js'), encoding='utf-8').read()
# 나의 코스 — shelf.js 의 road 한 줄에서 admin(관리자 메뉴)과 on(회원 앱 탭)을 읽는다.
# 회원 앱이 아직이면 관리자 화면이 「회원에게는 아직 안 보인다」고 알려준다
road_core = open(os.path.join(HERE, 'road-core.js'), encoding='utf-8').read()
road = open(os.path.join(HERE, 'admin-road.js'), encoding='utf-8').read()
shelf = open(os.path.join(HERE, 'shelf.js'), encoding='utf-8').read()
# 레슨 요약 보내기 — shelf.js 의 lesson 한 줄에서 admin 을 읽는다. 시안에서는 켠다
lesson = open(os.path.join(HERE, 'admin-lesson.js'), encoding='utf-8').read()
lesson_on = PREVIEW or re.search(r"lesson:\s*\{ on: (true|false), admin: (true|false)", shelf).group(2) == 'true'
sw = re.search(r"road:\s*\{ on: (true|false), admin: (true|false)", shelf)
road_app = PREVIEW or sw.group(1) == 'true'
road_on = road_app or sw.group(2) == 'true'
# 정기 피드백(월간 요약) 메뉴 — 회원 앱에서 껐으니 시안에서는 먼저 빼고, 실제 관리자는 앱에 적용할 때 뺀다
fb = re.search(r"fb:\s*\{ on: (true|false), admin: (true|false)", shelf)
fb_on = fb.group(1) == 'true' or (fb.group(2) == 'true' and not PREVIEW)
# 한 번에 붙여넣게 둘을 잇는다 — 표 만들기 + 회원이 스스로 프로가 되는 구멍 막기
road_sql = '\n'.join(open(os.path.join(HERE, '..', 'supabase', f), encoding='utf-8').read() for f in ['road.sql', 'fix-profiles.sql', 'asked.sql'] + (['days.sql'] if road_app else []))
road_flag = f"const LESSON_ON = {'true' if lesson_on else 'false'};\nconst ROAD_ON = {'true' if road_on else 'false'}, ROAD_APP = {'true' if road_app else 'false'}, FB_ON = {'true' if fb_on else 'false'}, ROAD_SQL = {json.dumps(road_sql, ensure_ascii=False)};"

CSS = """
/* 회원 앱과 같은 토큰을 쓴다. 프로가 보는 화면과 회원이 보는 화면의 색이
   달라지면, 프로가 '회원에게 뭐가 어떻게 보이는지'를 머릿속으로 못 그린다. */
:root{
  --ns-ink:#1D2420; --ns-ink2:#4A4638; --ns-ink3:#686253;
  --ns-green:#21402F; --ns-green2:#1D4534; --ns-bronze:#7D5D2E; --ns-danger:#C0392B;
  --ns-bg:#F3EFE8; --ns-card:#FFFDF9; --ns-sand:#EFE9DE; --ns-line:#E4DED2;
  --ns-soft:#F2F8F4; --ns-white:#FFFFFF;
  --font-num:'Pretendard',-apple-system,sans-serif;
}
*{box-sizing:border-box}
html,body{margin:0;height:100%}
body{background:#E9E5DD;font-family:'Pretendard',-apple-system,BlinkMacSystemFont,sans-serif;
  color:var(--ns-ink);-webkit-font-smoothing:antialiased}
button,textarea{font-family:inherit}

.top{position:sticky;top:0;z-index:20;display:flex;align-items:center;gap:12px;
  padding:11px 18px;background:#1F2A22;color:#EDEDE8}
.top b{font-size:13px;font-weight:700;letter-spacing:.04em}
.top .sub{font-size:11px;font-weight:400;color:rgba(237,237,232,.62)}
.vtab{font-size:12px;font-weight:600;color:rgba(237,237,232,.62);background:transparent;
  border:1px solid rgba(237,237,232,.24);border-radius:8px;padding:6px 13px;cursor:pointer}
.vtab.on{color:#1F2A22;background:#EDEDE8;border-color:#EDEDE8}
html.demo .top{display:none}

/* flex + justify-content:center 로 감싸면, 안쪽 3단이 max-content 로 부풀어
   왼쪽이 화면 밖으로 잘려 나간다. 가운데 정렬은 margin 으로 한다. */
.wrap{padding:14px}
html.pcmode,html.pcmode body{height:100%;overflow:hidden}
html.pcmode .wrap{padding:0}
/* PC — 창을 통째로 쓴다. 프로가 하루에 열 명씩 답하는 작업대라,
   가운데 좁은 상자에 가둬 놓으면 지난 답변이 계속 잘려서 매번 눌러 봐야 한다. */
.pcbox{width:100%;min-width:0;height:calc(100vh - 47px);min-height:560px;
  background:var(--ns-bg);overflow:hidden}
html.demo .pcbox{height:100vh}
/* 모바일 — 회원 앱 프로토타입과 같은 크기 */
.mobox{width:390px;margin:14px auto;height:760px;background:var(--ns-bg);border:1px solid #DDD6C8;
  border-radius:30px;overflow:hidden;box-shadow:0 18px 44px -26px rgba(38,40,42,.4)}
/* 진짜 폰에서 열면 이 틀 자체가 화면보다 넓어 가로로 밀린다.
   폰에서는 액자를 걷고 화면을 통째로 쓴다. */
@media (max-width:430px){
  .wrap{padding:0}
  .mobox{width:100%;margin:0;height:calc(100vh - 50px);height:calc(100dvh - 50px);border:0;border-radius:0;box-shadow:none}
}

#toast{position:fixed;left:50%;bottom:28px;transform:translate(-50%,14px);z-index:80;
  background:#1F2A22;color:#EDEDE8;font-size:12.5px;font-weight:500;border-radius:11px;
  padding:12px 18px;opacity:0;pointer-events:none;transition:opacity .18s,transform .18s}
#toast.show{opacity:1;transform:translate(-50%,0)}

.vbtn{flex:none;padding:8px 12px;border-radius:9px;border:1px solid var(--ns-line);
  background:var(--ns-card);font-size:11.5px;font-weight:700;color:var(--ns-ink2);
  cursor:pointer;user-select:none}
.vbtn:active{opacity:.7}
.vbtn-on{background:var(--ns-green);border-color:var(--ns-green);color:#fff}
input[type=range]{height:26px}

/* 도장 확인 — 회원에게 나가는 일이라 한 번 묻는다 */
#askseen,#asksurv{position:fixed;inset:0;z-index:250;display:flex;align-items:center;justify-content:center;
  background:rgba(20,24,22,0);transition:background .18s;padding:20px}
#askseen.on,#asksurv.on{background:rgba(20,24,22,.6)}
.as-card{width:100%;max-width:380px;background:var(--ns-card);border-radius:16px;
  padding:22px 22px 18px;display:flex;flex-direction:column;gap:9px;
  box-shadow:0 26px 60px -22px rgba(20,24,22,.55);transform:scale(.96);transition:transform .18s}
#askseen.on .as-card,#asksurv.on .as-card{transform:none}
.as-t{font-size:15.5px;font-weight:700;color:var(--ns-ink);letter-spacing:-.02em;line-height:1.5}
.as-p{font-size:12.5px;line-height:1.75;color:var(--ns-ink3)}
.as-p b{color:var(--ns-ink2);font-weight:700}
.as-go{width:100%;min-height:46px;margin-top:8px;border:0;border-radius:11px;cursor:pointer;
  background:var(--ns-green);color:#fff;font-family:inherit;font-size:13.5px;font-weight:700}
.as-go:active{opacity:.85}
.as-alt{width:100%;min-height:42px;border:1px solid var(--ns-line);border-radius:11px;
  cursor:pointer;background:var(--ns-card);font-family:inherit;font-size:12.5px;
  font-weight:700;color:var(--ns-ink2)}
.as-alt:active{opacity:.7}

textarea::placeholder{color:#A9A392}
::-webkit-scrollbar{width:9px;height:9px}
::-webkit-scrollbar-thumb{background:#D5CEC0;border-radius:9px;border:2px solid transparent;
  background-clip:content-box}
"""

html = f"""<script>
if (/[?&]demo(=|&|$)/.test(location.search)) document.documentElement.classList.add('demo');
</script>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>NEXT SWING · 관리자 콘솔</title>
<style>
{fonts}
{CSS}
</style>

<div class="top">
  <b>NEXT SWING</b><span class="sub">관리자 · 이도형 프로</span>
  <span style="flex:1"></span>
  <button class="vtab on" data-v="pc">PC</button>
  <button class="vtab" data-v="mo">모바일</button>
</div>
<div class="wrap"><div id="frame"></div></div>
<div id="over"></div>
<div id="toast"></div>

<script>
{sb_lib}
</script>
<script>
{sb_app}
</script>
<script>
{data}
</script>
<script>
{inbox}
</script>
<script>
{crm}
</script>
<script>
{rev}
</script>
<script>
{road_flag}
{road_core}
</script>
<script>
{road}
</script>
<script>
{lesson}
</script>
<script>
{rt}
</script>"""

if PREVIEW:
    a, b = 'const SB_URL', 'window.NS = NS;'
    i = html.index(a); j = html.index(b, i) + len(b)
    html = html[:i] + open(os.path.join(HERE, 'preview', 'admin-stub.js'), encoding='utf-8').read() + html[j:]
    html = html.replace("nav: 'home',  ", "nav: 'lesson',  ", 1).replace('<title>NEXT SWING · 관리자 콘솔</title>', '<title>나의 코스 관리 시안</title>\n<meta name="claude:search" content="골프 코치가 회원별 목표와 기간을 정하고 통과를 승인하는 관리자 화면 시안. 왼쪽은 챙길 회원 목록, 오른쪽은 목표 일곱 칸 편집칸이고, 예시 회원으로 채워져 있다. Golf coach admin console prototype for member goals.">', 1)
    html = '<!DOCTYPE html>\n<html lang="ko">\n' + html + '\n</html>'
open(OUT, 'w', encoding='utf-8').write(html)
print(f'관리자 콘솔 · {os.path.getsize(OUT)/1024:.0f} KB → {os.path.basename(OUT)}')
