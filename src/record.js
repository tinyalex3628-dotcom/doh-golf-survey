"use strict";
/* ── 연습기록 = 달력 + 스윙 갤러리 · 레슨기록 = 프로에게 받은 것 ──────────
   하단 탭이 여섯이라 많았고, 「내가 한 것」이 연습기록과 스윙 두 곳에 나뉘어 있었다.
     · 스윙 갤러리는 연습기록 아래쪽으로 들어온다. 스윙 탭은 없앤다
     · 연습기록 아래에 있던 프로 답변은 레슨기록으로 간다 (정기 피드백은 껐다 — shelf.js 의 fb)
   화면 HTML 은 안 고친다. 그릴 때 옮겨 담는다 — shelf.js 의 swing 을 켜면 전처럼 갈라진다. */
const swMerged = () => !SHELF.swing.on;
const lessonHome = () => swMerged() || !SHELF.fb.on ? '2i' : '2f';
const tplBody = id => Array.from(document.querySelector('template[data-scr="' + id + '"]').content.querySelectorAll('div'))
  .find(e => /overflow-y:\s*auto/.test(e.getAttribute('style') || ''));
/* el 을 품은, body 바로 밑의 칸 */
const sectionOf = (el, body) => { while (el && el.parentElement !== body) el = el.parentElement; return el; };

/* 갤러리로 가는 길은 여럿이다(홈 · 마이 · 올리고 난 뒤). 어디서 오든 연습기록의 갤러리 자리로 */
function galleryRoute() { if (swMerged() && S.route === 'ge') { S.route = '2b'; S.toGal = true; } }
function galleryScroll() {
  if (!S.toGal) return; S.toGal = false;
  const b = scrollBody(), g = b && b.querySelector('[data-gal2b]');
  if (g) b.scrollTop += g.getBoundingClientRect().top - b.getBoundingClientRect().top - 12;
}
/* 다시 그려도 보던 자리는 그대로 — 갤러리가 화면 아래쪽이라 맨 위로 튀면 못 쓴다 */
function renderKeep() { const b = scrollBody(), y = b ? b.scrollTop : 0; render(); const n = scrollBody(); if (n) n.scrollTop = y; }

function dropSwingTab() {
  if (!swMerged()) return;
  const tab = byText('스윙').map(e => e.closest('[data-tab]') || e.parentElement)
    .find(t => t && t.parentElement && t.parentElement.childElementCount >= 5 && /레슨기록/.test(t.parentElement.textContent));
  if (tab) tab.remove();
}

/* 연습기록 — 프로 답변부터 아래를 걷고 그 자리에 갤러리 */
function recordMerge() {
  const body = scrollBody(), cm = body && sectionOf(body.querySelector('[data-cm]'), body);
  if (!cm) return miss('연습기록 프로 답변 자리');
  while (cm.nextElementSibling) cm.nextElementSibling.remove();
  cm.remove();
  const today = sectionOf(body.querySelector('[data-today]'), body); if (today) today.style.marginTop = '18px';   // 달력에 딱 붙어 있었다
  const box = document.createElement('div'), n = window.__SWINGS.length;
  box.setAttribute('data-gal2b', ''); box.setAttribute('style', 'flex:none;margin-top:26px');
  box.innerHTML = '<div style="display:flex;align-items:baseline;justify-content:space-between;padding:0 2px 11px"><b style="' + P_FONT
    + 'font-size:17px;font-weight:700;letter-spacing:-.03em;color:var(--ns-ink)">스윙 갤러리</b><span style="' + P_FONT + 'font-size:12px;color:var(--ns-ink3)">' + (n ? n + '개' : '') + '</span></div><div data-gal2b-in></div>';
  const inn = box.lastElementChild;
  inn.append(...Array.from(tplBody('ge').children).map(e => e.cloneNode(true)));
  body.appendChild(box);
  const up = inn.querySelector('[data-ge-upload]'); if (up) up.remove();      // 바로 위 「오늘」 카드가 같은 일을 한다
  galleryInto(inn);
}

/* 레슨기록 › 프로 답변 — 질문하기 · 기다리는 중 카드가 맨 위에 선다 */
function lessonAsk() {
  const body = scrollBody(), src = tplBody('2b'), cm = src && sectionOf(src.querySelector('[data-cm]'), src);
  if (!body || !cm) return miss('레슨기록 질문 카드');
  body.style.fontFamily = 'var(--font-num)';                   // 글씨는 나의 코스의 답변 창과 같게
  const box = cm.cloneNode(true); box.removeAttribute('data-lock'); box.setAttribute('data-lesson-ask', '');
  box.style.margin = '0 0 12px'; box.firstElementChild.remove();
  body.insertBefore(box, body.firstElementChild);
  showVariant('cm', S.cm); wireAsk();
  if (S.cm === 'arrived') box.remove();
}
/* 받은 답변이 없을 때 — 질문 카드는 남기고 그 아래만 비운다 */
function lessonNone() {
  const body = scrollBody(), box = body && body.querySelector('[data-lesson-ask]'); if (!body) return;
  Array.from(body.children).forEach(e => { if (e !== box) e.remove(); });
  body.insertAdjacentHTML('beforeend', '<div style="padding:44px 24px;text-align:center;display:flex;flex-direction:column;gap:8px;' + P_FONT + '"><b style="font-size:14px;color:var(--ns-ink2)">아직 받은 답변이 없어요</b>'
    + '<span style="font-size:12.5px;line-height:1.7;color:var(--ns-ink3)">스윙을 올리고 질문하면 이도형 프로가 직접 답해드려요</span></div>');
}
/* 두 칸의 차례 — 매주 오가는 프로 답변이 먼저, 한 달에 한 번인 정기 피드백이 뒤 */
function lessonOrder() {
  if (!swMerged()) return;
  const bar = els().find(e => e.childElementCount === 2 && /background:\s*#F1EDE4/i.test(e.getAttribute('style') || ''));
  if (bar && /정기 피드백/.test(bar.firstElementChild.textContent)) bar.appendChild(bar.firstElementChild);
}
const monthSwings = () => { const t = new Date(); return (window.__SWINGS || []).filter(r => { const d = new Date(r.at); return d.getMonth() === t.getMonth() && d.getFullYear() === t.getFullYear(); }).length; };
