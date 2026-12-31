"use strict";
/* ── 레슨기록 = 레슨한 날마다 한 장 · 답변기록 = 프로 답변 ──────────────
   하단 「레슨기록」 탭(2i)을 둘로 가른다. 켜고 끄기: shelf.js 의 lesson 한 줄.
     · 레슨기록: 레슨 녹음을 정리한 요약이 날짜별로 선다. 맨 위 한 장(가장 최근)만 크게 —
       지금 연습할 것이 거기 있다. 지난 것은 날짜로 찾는다
     · 답변기록: 전에 있던 화면 그대로다 (질문 카드 + 최근 답변, record.js)
     · 한 장을 누르면 상세(ls). 모양은 답변 상세(pc1)와 같은 이름표(rd-*)를 쓴다
   요약 한 장: { id, day:'2026-12-29', mins, title, body:{ fixed[], said, todo[], next }, read } */
window.__LESSONS = [];
const lsOn = () => SHELF.lesson.on;
const lsNew = () => window.__LESSONS.filter(l => !l.read).length;
const lsDate = d => new Date(d + 'T00:00:00');
const lsAgo = d => { const n = Math.round((new Date().setHours(0, 0, 0, 0) - lsDate(d)) / 864e5); return n <= 0 ? '오늘' : n === 1 ? '어제' : n < 14 ? n + '일 전' : ''; };
/* 처음 들어오면 새로 온 쪽을 먼저 편다. 한 번 고른 칸은 상세에 다녀와도 그대로다 */
const lsView = () => S.les || (lsNew() ? 'les' : S.unread ? 'ans' : window.__LESSONS.length ? 'les' : 'ans');
/* 「답변을 보러 가는」 길은 전부 여기로 — 홈의 남은 질문 · 최근 답변 */
const goAns = () => { S.les = 'ans'; go('2i'); };

function loadLessons() {
  if (!lsOn() || !window.NS || !NS.lessons) return;
  NS.lessons().then(l => {
    const was = JSON.stringify(window.__LESSONS);
    window.__LESSONS = l.map(x => ({ id: x.id, day: x.day, mins: x.mins, title: x.title, body: x.body || {}, read: x.read_at })).sort((a, b) => a.day < b.day ? 1 : -1);
    if (JSON.stringify(window.__LESSONS) !== was && ['2a', '2b', '2i', '2e'].includes(S.route)) renderKeep();
  }).catch(() => {});
}
function goLesson(id) {
  const l = window.__LESSONS.find(x => x.id === id); if (!l) return;
  S.lsId = id; if (!l.read) { l.read = new Date().toISOString(); if (window.NS && NS.readLesson) NS.readLesson(id); }
  go('ls');
}

/* 「집: 거울 앞에서…」 → 어디서 하는 연습인지 앞에 작은 표로 */
const lsTodo = t => { const m = /^(집|연습장|스크린|필드)\s*[:：]\s*/.exec(t); return '<li>' + (m ? '<em>' + m[1] + '</em>' : '') + '<span>' + safe(m ? t.slice(m[0].length) : t) + '</span></li>'; };
const lsTodos = (l, n) => '<ul class="ls-do">' + (l.body.todo || []).slice(0, n || 9).map(lsTodo).join('') + '</ul>';

const LS_CSS = `
.ls-seg{display:flex;gap:4px;padding:4px;border-radius:13px;background:rgba(29,69,52,.09)}
.ls-seg button{flex:1;min-height:40px;border:0;border-radius:10px;background:none;display:flex;align-items:center;justify-content:center;gap:6px;font:600 14.5px var(--font-num);letter-spacing:-.02em;color:var(--ns-ink2);cursor:pointer}
.ls-seg [aria-selected=true]{background:var(--ns-green);color:#fff;font-weight:700}
.ls-seg i{min-width:19px;padding:0 5px;box-sizing:border-box;border-radius:9px;background:var(--ns-danger);font:700 11.5px/19px var(--font-num);color:#fff;text-align:center}
.ls-seg button:focus-visible,.ls-c:focus-visible,.ls-r:focus-visible{outline:2px solid #C98A2B;outline-offset:2px}
.ls-c,.ls-r{display:block;width:100%;box-sizing:border-box;text-align:left;color:var(--ns-ink);cursor:pointer;word-break:keep-all;overflow-wrap:anywhere}
.ls-when{display:flex;align-items:center;gap:7px;font-size:13.5px;font-weight:700;color:var(--ns-green)}.ls-when small{font-size:13px;font-weight:500;color:var(--ns-ink3)}
.ls-when u{margin-left:auto;padding:3px 9px;border-radius:8px;background:var(--ns-green);font-size:12px;font-weight:700;color:#fff;text-decoration:none}
.ls-c>b{display:block;margin:7px 0 15px;font-size:22px;font-weight:800;line-height:1.36;letter-spacing:-.04em}
.ls-c>span.l{display:block;padding-top:13px;border-top:1px solid var(--ns-line);font-size:13px;font-weight:600;color:var(--ns-ink3)}
.ls-c>span.go{display:block;margin-top:16px;padding:14px;border-radius:13px;background:var(--ns-green);text-align:center;font-size:14.5px;font-weight:700;color:#fff}
.ls-do{list-style:none;margin:0;padding:0}.ls-do li{display:flex;align-items:flex-start;gap:8px;padding-top:9px;font-size:15px;line-height:1.55}
.ls-do li::before{content:"";flex:none;width:6px;height:6px;margin:9px 1px 0;border-radius:50%;background:var(--ns-green)}
.ls-do em{flex:none;order:2;margin:2px 0 0 auto;padding:1px 7px;border-radius:7px;background:var(--ns-sand);font-size:12px;font-style:normal;font-weight:600;line-height:1.6;color:var(--ns-ink2)}.ls-do span{min-width:0}
.ls-r{display:flex;align-items:center;gap:14px}
.ls-r>i{flex:none;width:44px;text-align:center;font-style:normal;font-size:12px;font-weight:600;line-height:1.35;color:var(--ns-ink3)}.ls-r>i b{display:block;font-size:23px;font-weight:800;letter-spacing:-.04em;line-height:1.1;color:var(--ns-ink)}
.ls-r>span{flex:1;min-width:0;padding-left:14px;border-left:1px solid var(--ns-line);font-size:15px;font-weight:700;letter-spacing:-.02em;line-height:1.45}
.ls-r u{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:7px;background:var(--ns-green);font-size:11px;font-weight:700;color:#fff;text-decoration:none;vertical-align:1px}
.ls-r svg{flex:none;width:16px;height:16px;color:var(--ns-ink3)}
.ls-top{padding:6px 0 20px}.ls-top b{display:block;margin-top:5px;font-size:24px;font-weight:800;line-height:1.34;letter-spacing:-.045em;overflow-wrap:anywhere}
.ls-sec{padding:18px 0 19px;border-top:1px solid var(--ns-line)}.rd-page .ls-sec h4{margin:0 0 4px;font-size:16px}
.ls-fix{list-style:none;margin:0;padding:0;counter-reset:f}.ls-fix li{display:flex;gap:11px;padding-top:10px;font-size:15.5px;line-height:1.6;counter-increment:f;overflow-wrap:anywhere}
.ls-fix li::before{content:counter(f);flex:none;width:23px;height:23px;margin-top:1px;border-radius:50%;background:var(--ns-soft);font-size:12.5px;font-weight:800;line-height:23px;text-align:center;color:var(--ns-green)}
.rd-page .ls-do li{font-size:15.5px}.rd-page .ls-do li::before{margin-top:10px}
.ls-say{margin:0 0 20px;padding:15px 16px 16px;border-radius:14px;background:var(--ns-soft)}.ls-say .rd-by{margin-bottom:7px}.ls-say p{margin:0;font-size:16px;font-weight:600;line-height:1.6;letter-spacing:-.02em;overflow-wrap:anywhere}
.ls-say+.ls-sec{padding-top:0;border-top:0}
.ls-sec>p{margin:9px 0 0;font-size:15.5px;line-height:1.6}
.ls-note{margin:2px 0 6px;font-size:12px;line-height:1.6;color:var(--ns-ink3)}`;
function lsStyle() { rdStyle(); if (!document.getElementById('ls-css')) document.head.insertAdjacentHTML('beforeend', '<style id="ls-css">' + LS_CSS + '</style>'); }

/* render() 의 한 층 — 보관함(정기 피드백 막대를 걷는다) 다음, 바탕(유리 카드) 앞 */
function applyLesson() {
  if (!lsOn()) return;
  lsStyle();
  if (S.route !== '2i') {                                      // 다른 화면에 있어도 새 요약이 온 걸 알게
    const tab = lsNew() && byText('레슨기록').map(e => e.closest('[data-tab]') || e.parentElement).find(t => t && t.parentElement && /마이/.test(t.parentElement.textContent) && t.parentElement.childElementCount >= 4);
    if (tab) { tab.style.position = 'relative'; tab.insertAdjacentHTML('beforeend', '<i data-ls-dot aria-label="새 레슨 요약" style="position:absolute;top:5px;left:calc(50% + 8px);width:7px;height:7px;border-radius:50%;background:#d8402a"></i>'); }
    return;
  }
  const v = S.les = lsView(), body = scrollBody(), head = body.previousElementSibling;
  const seg = document.createElement('div'); seg.className = 'ls-seg'; seg.setAttribute('role', 'tablist');
  seg.innerHTML = [['les', '레슨기록', lsNew()], ['ans', '답변기록', (window.__COMMENTS || []).filter(c => !c.read).length]].map(([k, t, n]) =>
    '<button type="button" role="tab" data-ls-seg="' + k + '" aria-selected="' + (k === v) + '">' + t + (n ? '<i aria-label="새것 ' + n + '개">' + n + '</i>' : '') + '</button>').join('');
  head.appendChild(seg);
  seg.querySelectorAll('button').forEach(b => tap(b, () => { if (S.les === b.dataset.lsSeg) return; S.les = b.dataset.lsSeg; render(); }));
  if (v === 'les') lsList(body);
}
function lsList(body) {
  const l = window.__LESSONS, f = 'font-family:var(--font-num);', y = new Date().getFullYear();
  if (!l.length) { body.innerHTML = '<div data-ls-none style="padding:96px 24px;text-align:center;' + f + '"><b style="display:block;font-size:16px;color:var(--ns-ink)">아직 레슨 요약이 없어요</b><span style="display:block;margin-top:8px;font-size:14px;line-height:1.65;color:var(--ns-ink3);word-break:keep-all">레슨을 받고 나면 그날 고친 것과<br>연습할 것이 여기 정리돼요</span></div>'; return; }
  const day = (x, w) => { const d = lsDate(x.day); return (d.getFullYear() === y ? '' : d.getFullYear() + '년 ') + md(d) + (w ? ' ' + DOW[d.getDay()] + '요일' : ''); };
  const card = 'border-radius:16px;background:var(--ns-card);border:1px solid var(--ns-line);' + f, a = l[0], ago = lsAgo(a.day), have = (a.body.todo || []).length;
  body.innerHTML = '<div role="button" tabindex="0" class="ls-c" data-ls-open="' + safe(a.id) + '" style="padding:18px 18px 18px;' + card + '"><span class="ls-when">' + day(a, 1) + (ago ? '<small>' + ago + '</small>' : '') + (a.read ? '' : '<u>새 레슨</u>') + '</span>'
    + '<b>' + safe(a.title) + '</b>' + (have ? '<span class="l">연습할 것</span>' + lsTodos(a, 3) : '') + '<span class="go">레슨 내용 보기</span></div>'
    + (l.length > 1 ? '<div style="display:flex;align-items:baseline;justify-content:space-between;padding:26px 2px 11px;' + f + '"><b style="font-size:17px;font-weight:700;letter-spacing:-.03em;color:var(--ns-ink)">지난 레슨</b><span style="font-size:12.5px;color:var(--ns-ink3)">' + (l.length - 1) + '번</span></div>' : '')
    + l.slice(1).map(x => { const d = lsDate(x.day);
      return '<div role="button" tabindex="0" class="ls-r" data-ls-open="' + safe(x.id) + '" style="margin-bottom:9px;padding:14px 14px 14px 12px;' + card + '"><i><b>' + d.getDate() + '</b>' + (d.getMonth() + 1) + '월 ' + DOW[d.getDay()] + '</i><span>' + safe(x.title) + (x.read ? '' : '<u>새 레슨</u>') + '</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"></path></svg></div>'; }).join('');
  body.querySelectorAll('[data-ls-open]').forEach(e => { tap(e, () => goLesson(e.dataset.lsOpen)); e.addEventListener('keydown', k => { if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); goLesson(e.dataset.lsOpen); } }); });
}

/* 상세 — 읽는 차례대로: 무슨 레슨이었나 → 프로 한마디 → 고친 것 → 연습할 것 → 다음 */
function applyLs() {
  lsStyle();
  const l = window.__LESSONS.find(x => x.id === S.lsId) || window.__LESSONS[0], box = root().querySelector('[data-ls-page]');
  const head = '<div class="rd-sh"><button type="button" data-ls-back aria-label="뒤로"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"></path></svg></button><b>레슨기록</b></div>';
  if (!l) box.innerHTML = head + '<div class="rd-body"><p style="font-size:15px">아직 레슨 요약이 없어요.</p></div>';
  else {
    const b = l.body, d = lsDate(l.day), sec = (t, h) => '<section class="ls-sec"><h4>' + t + '</h4>' + h + '</section>', wait = rdPending();
    box.innerHTML = head + '<div class="rd-body"><div class="ls-top"><span class="ls-when">' + md(d) + ' ' + DOW[d.getDay()] + '요일' + (l.mins ? '<small>' + l.mins + '분 레슨</small>' : '') + '</span><b>' + safe(l.title) + '</b></div>'
      + (b.said ? '<div class="ls-say"><div class="rd-by"><i>이</i><span>이도형 프로</span></div><p>“' + safe(b.said) + '”</p></div>' : '')
      + ((b.fixed || []).length ? sec('이날 고친 것', '<ol class="ls-fix">' + b.fixed.map(t => '<li><span>' + safe(t) + '</span></li>').join('') + '</ol>') : '')
      + ((b.todo || []).length ? sec('연습할 것', lsTodos(l)) : '')
      + (b.next ? sec('다음 레슨', '<p>' + safe(b.next) + '</p>') : '')
      + '<p class="ls-note">레슨 녹음을 정리하고 이도형 프로가 확인한 내용이에요.</p></div>'
      + '<div class="rd-foot"><button type="button" data-ls-ask>질문하기<small>이번 주 질문 ' + quota().left + '회 남음</small></button><button type="button" class="' + (wait ? 'wait' : 'go') + '" data-ls-up>' + (wait ? '스윙 확인 중' : '스윙 보내기') + '</button></div>';
    tap(box.querySelector('[data-ls-ask]'), askPro);
    tap(box.querySelector('[data-ls-up]'), () => wait ? toast('보낸 스윙을 프로가 보고 있어요') : roadSend());
  }
  tap(box.querySelector('[data-ls-back]'), back);
}
