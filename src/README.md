# NEXT SWING · 베타 소스

`docs/index.html`(회원 앱)과 `docs/admin.html`(관리자 콘솔)은 **빌드 산출물**이다.
직접 고치지 말고 여기서 고친 뒤 다시 빌드해서 덮어쓴다.

## 빌드

```bash
cd src
python3 build_v3.py      # 회원 앱   → src/nextswing-v3.html
python3 build_v3.py --preview  # 시안 → src/nextswing-preview.html (안 연 기능 + 조종판, 서버에 안 붙음. docs/ 로 안 보낸다)
python3 build_admin.py   # 관리자    → src/nextswing-admin.html

cp nextswing-v3.html    ../docs/index.html
cp nextswing-admin.html ../docs/admin.html
cp preview/three.min.js ../docs/     # 나의 코스 3D — 그 화면에 들어올 때 앱이 불러온다
```

두 HTML은 폰트·CSS·JS·55개 화면을 통째로 담은 단일 파일이다. 외부 요청이 없다
(Supabase 만 예외). Vercel 은 `docs/` 를 그대로 서빙한다 — 빌드 명령은 `echo static`.

> `vercel.json` 에 주석 키(`"//"`)를 넣으면 **배포가 깨진다**. JSON 스키마 검사에
> 걸린다. 실제로 한 번 깨졌다.

## 파일

| 파일 | 하는 일 |
|---|---|
| `build_v3.py` | 회원 앱 조립. `screens-v3.json` + CSS + 런타임 → 단일 HTML |
| `build_admin.py` | 관리자 콘솔 조립 |
| `runtime-v3.js` | 회원 앱 런타임(~2700줄). 화면 배선·상태·서버 연동 전부 |
| `admin-inbox.js` | 관리자 「답변요청」(예전 이름 도착함) — 영상 작업대(확대·선 긋기·캡처)와 답장 |
| `admin-crm.js` | 회원 명부(상태·등급) + 주간 지표 다섯 + CSV — 전부 서버 데이터에서 계산 |
| `road-core.js` | 나의 코스 셈(날짜·걸음·통과). 회원 앱과 관리자가 **같은 파일**을 쓴다 |
| `font-pretendard.css` | 앱 글씨 — Pretendard 하나(한글 2,350자). `font_pretendard.py` 가 만든다. 명조(Hahmlet)는 2026-12 에 뺐다 |
| `lesson.js` | 레슨기록 탭을 레슨기록 / 답변기록 둘로 가르고, 레슨 요약을 날짜별로 보여준다. 콘솔 쪽은 `admin-lesson.js` (레슨 요약 보내기). **아직 시안에서만 켜져 있다** — `shelf.js` 의 `lesson` |
| `days.js` | 나의 코스 › 내 일정 — 회원이 적은 라운딩·스크린이 깃발로 서고 프로에게 간다 (`supabase/days.sql` 의 `golf_days` 표). 프로 쪽은 `admin-road.js` |
| `road-core.js` 의 `ask*` | 회원이 물어서 받은 답인지, 프로가 먼저 한 말인지 — 이름표·횟수·답 기다림이 모두 이걸로 갈린다. 질문한 시각은 `supabase/asked.sql` 이 적는다 (안 돌려도 앱은 돈다) |
| `record.js` | 연습기록에 갤러리를 합치고, 질문 카드를 레슨기록으로 옮긴다 |
| `admin-road.js` | 관리자 「나의 코스」 — 목표·기간·통과 승인, 도착함의 작은 칸. `shelf.js` 의 `road` 에서 `admin` 이 켜져 있어야 보인다 (회원 앱 탭은 `on`) |
| `admin-review.js` | 월간 요약 — 숫자·반복 주제는 기계가 세고, 마지막 한 줄은 프로가 쓴다 |
| `admin-runtime.js` | 관리자 나머지 화면(아직 설계도) |
| `shelf.js` | **보관함** — 꺼둔 기능의 스위치. 되살리는 법은 `SHELF.md` |
| `sb.js` | 서버 층. 회원 앱과 관리자가 **같은 파일**을 쓴다 |
| `vault.js` | 기기 보관함(IndexedDB). 영상은 여기 먼저 들어가고 그다음 서버로 |
| `beta-gate.js` | 첫 진입 베타 안내 두 장 + 상시 「베타」 표식 |
| `screens-v3.json` | 55개 화면 HTML (파이썬 생성기들이 만든 것) |
| `font_patch_beta.py` | 한글 글리프 부분집합. 새 한글 문구를 많이 넣었으면 다시 돌린다 |
| `swbuild/`, `engine/` | **스윙 분석 엔진 정본 — 절대 수정 금지** (아래) |

### 엔진은 건드리지 않는다

`swbuild/swing.bundle.js`, `swbuild/components/swing/swing.css`,
`engine/doh_rules.v1.json`, `engine/doh.vision.v1.example.json` 은 **다른 저장소가
정본**이다. 여기 있는 건 복사본이라 고쳐도 되돌아온다.
`engine-runtime.js` 는 이 프로토타입이 직접 쓴 감싸개라서 고쳐도 된다.

## 설계 원칙 두 가지

**① 화면은 아무것도 기억하지 않는다.**
55개 화면 HTML 에는 설계 때 넣은 예시 인물의 기록이 곳곳에 박혀 있다.
사실의 전부는 상태(`S`)와 보관함과 서버다. `applyMyFacts()` 가 매 렌더마다
그 사실을 화면에 찍는다. 화면마다 지우러 다니면 반드시 하나를 빠뜨린다.

홈 첫 화면(히어로)은 **프로 답변 한 바퀴가 지금 어디까지 왔는지**를 그린다 —
`homeHero()` 한 곳에서 네 갈래로 갈린다: 아직 안 올림 → 오늘 올림(요청 유도)
→ 답을 기다리는 중 → 답변 도착. 「기다리는 중」의 근거는 서버의
`swings.want_comment` 라서 새로고침해도 폰을 바꿔도 남는다.
홈의 숫자(연습일 · 영상 · 연속)는 `myStats()` 가 올린 날짜에서 직접 센다.

`render()` 의 층 순서 — 앞 층이 만든 것을 뒤 층이 지울 수 있다:

```
공통 배선 → 화면 배선 → 등급 표시(applyFresh 포함) → 내 사실 → 잠금 → 보관함 → 터치 영역 → 범례
```

각 층은 try/catch 로 감싸져 있다. 한 층이 터져도 다음 층은 돈다 —
특히 `applyLock` 은 무슨 일이 있어도 돌아야 한다(배선 버그가 곧 등급 구멍이다).

**② 기기 먼저(local-first).**
영상은 IndexedDB 에 먼저 들어가고 그다음 서버로 간다. 타석은 지하가 많고
데이터가 자주 끊긴다. 전송이 실패해도 찍은 건 남아 있어야 하고 나중에 다시 간다.

읽기는 합쳐 읽는다 — 갤러리 거울(`__SWINGS`)에는 보관함과 서버(`NS.mine()`)를
합쳐 담는다. 폰을 바꾸면 보관함이 비어 있어도 서버 것이 보인다. 같은 스윙이
양쪽에 있으면 `remoteId` 로 겹침을 걸러 기기 것이 이긴다(원본과 썸네일이 거기
있다). 서버에만 있는 스윙은 서명 링크로 재생하고, 지우면 서버에서도 지운다.

## 시험

```bash
cd src && python3 build_v3.py && python3 build_admin.py
node test/_arrive.mjs         # 프로 답변이 회원에게 닿는가 (7단계)
node test/_xshot.mjs          # 관리자 영상 캡처 — 다른 출처 / 확대 / 선
node test/_beta_overlap.mjs   # 55개 화면 전수 — JS 오류·「베타」표식 겹침
node test/_gallery_remote.mjs # 폰을 바꿔도 갤러리가 서버에서 보이는가
node test/_road.mjs           # 나의 코스(징검다리) — 시안 빌드로 본다: build_v3.py --preview 먼저
node test/_record.mjs         # 연습기록·레슨기록·답변 화면·내 일정 — 두 시안 빌드 먼저
node test/_lesson.mjs         # 레슨 요약(회원 · 콘솔) — 네 가지 빌드를 다 해 두고
node test/_crm_road.mjs       # 관리자 나의 코스 — build_admin.py --preview 와 build_v3.py --preview 먼저
node test/_ask.mjs            # 프로에게 질문하기 — 주 2회 · 질문 글 · 취소
node test/_home_hero.mjs      # 홈 첫 화면이 답변 한 바퀴를 따라가는가
node test/_shots.mjs          # 프로가 붙인 사진 — 글이 먼저 · 스크롤 없이 · 눌러서 크게
node test/_opening.mjs        # 여는 화면 — 「얼마 만에 왔나」가 카드를 가르는가
node test/_seen.mjs           # 봤어요 도장 — CRM 이 찍고 회원이 보는 한 바퀴
node test/_crm_roster.mjs     # 회원 명부 — 상태 자동 분류 · 먼저 연락할 사람 · 등급
node test/_crm_stats.mjs      # 주간 지표 다섯 — 주 경계 · 지난주 대비 · CSV
node test/_quit.mjs           # 회원 탈퇴 — 관문 두 개 · 서버·기기 다 지움 · 실패 되돌림
node test/_review.mjs         # 월간 요약 — 셈 · 한 줄 없이 못 보냄 · 회원 수신
node test/_practice.mjs       # 연습기록 — 달력이 스크롤 없이 보이는가
node test/_shelf.mjs          # 보관함 — 꺼둔 기능의 입구가 없는가 · 켜면 그대로 돌아오는가 · 로그아웃
node test/_gallery.mjs        # 갤러리 — 날짜 묶음 · 필터 칩 · 클럽이 끝까지 가는가
```

> **테스트는 서버를 흉내 낸다.** 이 실행 환경의 프록시가 `*.supabase.co` 를
> 막는다(403). 그래서 각 테스트는 빌드된 HTML 에서 `sb.js` 부분만 잘라내고
> 가짜 `NS` 를 끼워 넣는다. `sb.js` 는 최상위 `const NS` 라서 `window.NS` 를
> 덮어써도 안 바뀐다 — HTML 을 잘라 끼우는 것이 유일한 방법이다.
>
> 영상 테스트는 **반드시 다른 출처**(별도 포트 HTTP 서버)로 해야 한다.
> `blob:` 로 하면 같은 출처라 캔버스 오염 버그가 안 잡힌다. 실제로 못 잡았다.

## 여는 화면 · 오늘의 한 장

앱을 열면 제일 먼저 나온다(`opening.js`). 머리(NS · NEXT SWING · 슬로건)는
고정이고 **가운데 한 장만 매번 바뀐다.** 슬로건은 요일마다 갈아 끼운다.

설계 원본은 `design/opening-screen.html`(아티팩트를 저장소에 넣은 것),
카드 스물둘과 갈래 아홉의 전문은 `design/README.md` 에 있다.

붙일 때 정한 것 —

- **세션에 한 번만** 뜬다(`sessionStorage: ns-open-seen`). 탭을 오갈 때마다
  뜨면 그건 관문이지 여는 화면이 아니다. 눌러서 건너뛸 수 있고 2.2초 뒤 스스로 닫힌다.
- **데이터를 기다렸다 고른다.** 스윙·답변이 와 있어야 카드가 제대로 갈린다.
  `__BOOTREADY` 를 최대 1.2초까지 기다리고, 늦으면 그냥 응원 카드로 연다.
- **못 세는 숫자는 0으로 둔다.** `fbIn`(정기 피드백)·`pct`(상위 %)는 베타에
  없는 값이라 0이고, 그래서 그 카드는 후보에서 아예 빠진다. 없는 숫자로
  그럴듯한 카드를 만들면 그 순간부터 앱을 못 믿는다.
- **기억은 서버에 둔다.** `profiles.open_mem` 에 마지막 방문일과 최근에 보여준
  카드·갈래를 적는다. 기기에만 두면 폰을 바꿀 때 리셋돼서, 스무 날 만에 온
  사람이 「처음 온 사람」이 된다. 기기(localStorage)에도 같이 적어 서버가
  죽어도 버틴다.
- 어느 카드가 왜 뽑혔는지는 `window.__OPENPICK` 에 남는다(시험이 읽는다).

## 월간 요약

한 달치를 한 장으로. **CRM 「정기 피드백」에서 만들고 회원 「레슨기록 › 정기
피드백」에서 읽는다.** 지키는 선이 셋 있다 —

1. **기계는 「중요한 것」을 안 고른다.** 대신 **「반복해서 말한 것」**만 센다.
   「이번 달 핵심은 어깨입니다」는 판단이고 「어깨 이야기를 세 번 하셨어요」는
   사실이다. 뒤엣것만 말한다.
   - 두 개 **이상의 답변에 걸쳐** 나와야 주제다. 한 답변에서 다섯 번
     말한 건 한 번 한 이야기다.
   - 같은 횟수면 `SW_TERMS`(스윙에서 실제로 쓰는 말)가 이긴다.
2. **문장은 프로가 고른다.** 기계는 주제어가 든 문장 둘을 미리 체크할 뿐이고,
   빼고 더하는 건 사람이 한다.
2.5 **작업대는 도착함과 같은 것을 쓴다** — 그 달 스윙을 골라 열고, 확대·선 긋기·
   캡처가 그대로 된다(`wbVideo()` 를 두 화면이 나눠 쓴다). 캡처한 사진은
   `reviews.photos` 로 요약에 같이 실린다.
3. **`pro_line` 이 없으면 못 보낸다** (DB 에서도 not null). 회원이 읽는
   마지막 문장은 언제나 사람이 쓴다. 회원 화면에서도 이 줄이 제일 큰 자리다.

`reviews.stats` 는 **보낸 시점의 숫자를 굳혀서** 넣는다 — 회원이 나중에 영상을
지우면 다시 세는 값이 바뀐다. 8월 요약이 9월에 다른 숫자가 되면 기록이 아니다.
한 회원에게 한 달에 한 장(`unique (owner, month)`), 다시 보내면 덮어쓴다.

### AI 초안 — 앱이 직접 부르지 않는 이유

「물어볼 글 복사하기」가 이번 달 답변 전부를 **완성된 프롬프트**로 만들어
클립보드에 담는다. ChatGPT·클로드에 붙여넣고 나온 초안을 **고쳐서** 쓴다.

앱이 AI 를 직접 부르지 않는 건 **브라우저에 넣는 열쇠는 누구나 꺼내 쓸 수
있기 때문**이다. 지금 구조(정적 HTML + Supabase)에는 열쇠를 숨길 자리가 없다.
서버(Edge Function)가 생기면 그때 앱 안에서 부르게 바꾼다 — 그때까지는
프롬프트 품질을 앱이 책임지고, 부르는 건 사람이 한다.

## 회원 탈퇴 (스토어 심사 필수)

앱 안에서 계정을 정말로 지울 수 있어야 양대 스토어 심사를 통과한다.
사업자 없이 지금 만들 수 있는 준비물이라 베타에 미리 넣었다.

「마이 › 약관 · 결제 · 해지」 맨 아래. **구독 해지와 갈라 놨다** —
해지는 「돈만 안 낸다」, 탈퇴는 「전부 지운다」다.

- 무엇이 사라지는지 **숫자로** 적고(영상 N개 · 답변 N개), 그다음
  **닉네임을 손으로 치게** 한다. 「정말요?」 한 번은 아무도 안 읽는다.
- 지우는 순서: **창고 파일 → 계정 → 로그아웃 → 기기 보관함**.
  표가 먼저 사라지면 파일 경로를 잃어서 못 지운다.
- 브라우저는 `auth.users` 를 못 건드리므로 `delete_own_account()`
  (SECURITY DEFINER) 를 부른다. profiles · swings · comments 는
  cascade 로 같이 사라진다.
- 실패하면 아무것도 안 지우고 시트를 그대로 둔다.

## 서버 (Supabase)

접근 규칙(RLS)이 보호한다 — 자기 것만 보이고, 프로만 전부 본다.
`sb_publishable_...` 키는 브라우저에 들어가는 게 정상이다.
**`service_role` / `sb_secret_` 키는 절대 클라이언트 코드에 넣지 않는다.**

스키마는 `../supabase/schema.sql` 참고.
