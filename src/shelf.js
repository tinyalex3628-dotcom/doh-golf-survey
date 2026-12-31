"use strict";
/* ── 보관함(기능 스위치) ─────────────────────────────────────────────
   안 쓰는 기능은 지우지 않고 여기서 끈다.
   화면(screens-v3.json)과 배선(runtime-v3.js)은 그대로 있고, 들어가는
   입구만 그릴 때마다 걷어낸다.

   ▶ 되살리기: 아래에서 그 줄의 on 을 true 로 바꾸고 다시 빌드한다. 끝.
     끄기 전 모습 그대로 돌아온다. 무엇이 어디 있었는지는 SHELF.md 에 있다.

   screens 는 그 기능만 쓰는 화면이다 — 못 걷어낸 입구가 있어도 go() 가 막는다.
   (jump() 는 안 막는다. 개발용 화면 목록과 시험은 꺼진 화면도 열어봐야 한다) */
const SHELF = {
  dict:   { on: false, name: '골프 사전',              screens: ['16'] },
  ai:     { on: false, name: 'AI 분석',                screens: ['04', '05', '06', '07', 'e1', 'e2', 'e3'] },
  pro:    { on: false, name: '프로와 비교',            screens: ['12', '13'] },
  then:   { on: false, name: '그때와 지금 나란히 보기', screens: ['cg', '11'] },
  noti:   { on: false, name: '알림 설정',              screens: ['ns'] },
  coupon: { on: false, name: '쿠폰함',                 screens: ['cp'] },
  /* 등급 자체를 끈다. 이 앱은 돈 받고 파는 앱이 아니라 내 회원을 관리하는 앱이 됐다 */
  plan:   { on: false, name: '구독 · 결제 · 등급',     screens: ['17', '18', '22', '23', '24'] },
  /* 하단의 따로 있던 스윙 탭. 갤러리는 연습기록 안으로 들어갔다 (record.js) — 켜면 두 탭으로 다시 갈라진다 */
  swing:  { on: false, name: '스윙 탭 (연습기록과 합침)', screens: [] },
  /* 한 달치를 모아 보내던 월간 요약. 레슨기록은 프로 답변 하나로 간다. admin = 관리자 메뉴 */
  fb:     { on: false, admin: false, name: '정기 피드백 (월간 요약)', screens: ['2f', 'fx', 'ar', 'r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8'] },
  /* 홈 맨 아래 바로가기 칸. 올리기는 홈 맨 위 버튼, 갤러리는 연습기록에 있어서 두 번 있을 이유가 없다 */
  htile:  { on: false, name: '홈의 스윙 분석 칸',     screens: [] },
  /* 상태바의 「베타」 표식. 시험판이 아니라 레슨 회원이 쓰는 앱이 됐다 (beta-gate.js 는 이제 처음 안내) */
  beta:   { on: false, name: '베타 표식',              screens: [] },
  /* on = 회원 앱의 탭(road.js), admin = 관리자 메뉴(build_admin.py 가 읽는다). 2026-12-30 회원 앱에 열었다 */
  road:   { on: true, admin: true, name: '나의 코스 (징검다리 길)', screens: ['rd'] },
  /* 레슨 녹음을 정리한 요약. on = 회원 앱의 레슨기록/답변기록 두 칸(lesson.js), admin = 관리자 「레슨 요약」 메뉴(build_admin.py 가 읽는다).
     시안에서만 켜져 있다 — 여는 순서는 SHELF.md */
  lesson: { on: false, admin: false, name: '레슨 요약 (녹음 정리)', screens: ['ls'] },
};
const shelved = id => Object.values(SHELF).find(f => !f.on && f.screens.includes(id)) || null;

/* 라벨에서 위로 올라가 조건에 맞는 칸을 찾는다. 못 찾으면 null — 그 화면엔 없는 것이다 */
function shelfUp(label, test) {
  for (const leaf of byText(label)) {
    let el = leaf;
    while (el && el !== root() && !test(el)) el = el.parentElement;
    if (el && el !== root()) return el;
  }
  return null;
}
const styleHas = re => el => re.test(el.getAttribute('style') || '');

/* 목록 한 줄 — 옆에 붙은 구분선도 같이 걷는다. 안 그러면 선이 두 겹으로 남는다 */
function shelfRow(label) {
  const row = shelfUp(label, styleHas(/padding:\s*1[01]px 2px/));
  if (!row) return;
  const line = e => e && /height:\s*1px/.test(e.getAttribute('style') || '');
  const next = row.nextElementSibling, prev = row.previousElementSibling;
  if (line(next)) next.remove(); else if (line(prev)) prev.remove();
  row.remove();
}
/* 홈 바로가기 타일 — 남은 타일이 알아서 줄을 채운다 */
function shelfTile(label) {
  const t = shelfUp(label, styleHas(/calc\(50% - 4px\)/));
  if (t) t.remove();
}
/* 마이 퀵 메뉴 칸 — 남은 수만큼 다시 나눈다 */
function shelfQuick(label) {
  const c = shelfUp(label, el => styleHas(/grid-template-columns/)(el.parentElement || el));
  if (!c) return;
  const grid = c.parentElement;
  c.remove();
  grid.style.gridTemplateColumns = 'repeat(' + grid.childElementCount + ', 1fr)';
}
const shelfDrop = sel => root().querySelectorAll(sel).forEach(e => e.remove());
const shelfText = (from, to) => byText(from).forEach(e => { e.textContent = to; });

const SHELF_HIDE = {
  swing() {},                      // record.js 가 그릴 때 합친다
  htile() {
    if (S.route !== '2a') return;
    const t = shelfUp('스윙 분석', styleHas(/calc\(50% - 4px\)/)), row = t && t.parentElement;
    if (t) t.remove();
    if (row && !row.childElementCount) row.remove();            // 빈 줄이 아래 여백으로 남지 않게
  },
  beta() {},                       // beta-gate.js 가 스위치를 보고 안 붙인다
  lesson() {},                     // 켜져 있을 때만 칸을 가른다 (lesson.js)
  road() {},                       // 켜져 있을 때만 탭을 넣으니 걷을 것이 없다
  fb() {
    if (S.route === '2i') {                                    // 한 칸만 남는 전환 막대는 필요 없다
      const bar = els().find(e => e.childElementCount === 2 && /background:\s*#F1EDE4/i.test(e.getAttribute('style') || ''));
      if (bar) bar.remove();
    }
    if (S.route === '2a') {                                    // 예시 계정의 홈 맨 위는 정기 피드백 카드다
      const h = root().querySelector('[data-h-hero]'), box = h && /정기 피드백/.test(h.textContent) && sectionOf(h, scrollBody());
      if (box) box.remove();
    }
    if (S.route === '2b') { const l = byText('피드백일')[0], row = l && l.parentElement.parentElement;   // 달력에 찍히는 점은 초록 하나뿐이다
      if (l) { l.textContent = '기록한 날'; Array.from(row.children).forEach(e => { if (!e.contains(l)) e.remove(); }); } }
    if (S.route === 'cx') {
      const c = sectionOf(byText('정기 피드백과 뭐가 다른가요')[0], scrollBody());
      if (c) c.remove();
      shelfText('한 달치를 모아 보는 게 아니라, 방금 올린 그 하나를 봅니다.', '방금 올린 그 스윙 하나를 자세히 봅니다.');
      els().forEach(e => e.childNodes.forEach(n => { if (n.nodeType === 3 && /리포트를 한 달 기다릴 필요 없어요/.test(n.data)) n.data = n.data.replace(/리포트를 한 달 기다릴 필요 없어요\.?\s*/, ''); }));
    }
    if (S.route === 'cs') { const q = shelfUp('정기 피드백은 언제 받나요?', el => el.hasAttribute('data-cs-faq')); if (q) q.remove(); }
    shelfDrop('[data-nt-row="fb"], [data-lockwrap="fb"]');
  },
  dict() {
    shelfTile('골프 사전');
    shelfRow('골프 사전');
    shelfQuick('골프 사전');
  },
  ai() {
    shelfDrop('[data-swtool="ai"]');
    shelfDrop('[data-nt-row="ai"]');
    shelfText('AI · 업로드 · 갤러리', '업로드 · 갤러리');
    if (S.route === '03') {
      // 글자 칸만 지우면 아이콘과 화살표가 빈 카드로 남는다 — 둘 다 품은 칸까지 올라간다
      const c = shelfUp('AI 스윙분석 + 설문', el => el.querySelectorAll('svg').length >= 2);
      if (c) c.remove();
      shelfText('AI 분석으로 시작하거나, 원하는 화면으로 바로 가세요.', '원하는 화면으로 바로 가세요.');
    }
  },
  pro() {
    shelfTile('프로와 비교');
    shelfDrop('[data-swtool="cmp"]');
    shelfDrop('[data-sw-pro]');
    if (S.route === '03') {
      const c = shelfUp('프로와 비교하기', styleHas(/border:\s*1px solid/));
      if (c) c.remove();
    }
  },
  then() {
    shelfDrop('[data-swcmp]');
    shelfText('나중에 나란히 봐요', '프로에게 물어봐요');               // 빈 갤러리 안내 3단계
    shelfText('한 달 전 스윙과 오늘 스윙을 붙여서 볼 수 있어요.', '올린 스윙에 이도형 프로가 직접 답변을 남겨요.');
    /* 처음 온 사람에게 하는 약속 — 지금 못 하는 일은 말하지 않는다 */
    els().filter(e => !e.childElementCount && /예전 스윙과 나란히 놓고 볼 수 있어요/.test(e.textContent))
      .forEach(e => { e.textContent = e.textContent
        .replace('날짜별로 쌓이고, 나중에 예전 스윙과 나란히 놓고 볼 수 있어요', '날짜별로 쌓여요'); });
  },
  noti() {
    shelfRow('알림 설정');
    shelfDrop('[data-nt-tosetting]');
  },
  coupon() {
    shelfRow('쿠폰함');
    shelfRow('내 쿠폰함');
  },
  plan() {
    shelfTile('구독');
    shelfTile('구독 안내');
    if (S.route === '2h') {
      shelfRow('구독 안내');
      const n = root().querySelector('[data-pl-name]');          // 이름 카드의 「플랜 Coaching」 줄
      const row = n && n.parentElement;
      if (row) { if (row.previousElementSibling) row.previousElementSibling.remove(); row.remove(); }
    }
    shelfText('월 1회 · Elite', '월 1회');
    if (S.route === '2b') byText('플랜 보기').forEach(e => e.remove());
    shelfDrop('[data-ex-plan]');
    shelfDrop('[data-nt-row="pay"]');
    if (S.route === '2e') {
      const card = shelfUp('MY PLAN', styleHas(/background:\s*#17301F/i));
      if (card) card.remove();
      shelfQuick('구독 안내');
      shelfText('약관 · 결제 · 해지', '약관 · 회원 탈퇴');
    }
    if (S.route === 'tm') {
      shelfText('약관 · 결제 · 해지', '약관 · 회원 탈퇴');
      const pay = root().querySelector('[data-tm-pay]');
      if (pay) pay.parentElement.remove();
      const know = root().querySelector('[data-tm-know]');
      if (know) know.parentElement.remove();
      shelfDrop('[data-tm-doc="refund"]');
    }
    if (S.route === 'cs') {
      const q = shelfUp('결제를 취소하고 싶어요', el => el.hasAttribute('data-cs-faq'));
      if (q) q.remove();
      const pl = byText('플랜').find(e => e.nextElementSibling);   // 「내 정보」의 등급 줄
      if (pl) pl.parentElement.remove();
      shelfText('결제 · 환불처럼 기록이 남아야 하는 문의는 메일이 좋아요.', '기록이 남아야 하는 문의는 메일이 좋아요.');
    }
  },
};

/* render() 의 한 층. 배선이 다 끝난 뒤에 돈다 — 먼저 걷으면 배선이 「못 찾았다」고 한다 */
function applyShelf() {
  Object.keys(SHELF).forEach(k => {
    if (SHELF[k].on) return;
    try { SHELF_HIDE[k](); }
    catch (e) { window.__MISS.push(S.route + ' : 보관함 ' + k + ' — ' + e.message); }
  });
}
