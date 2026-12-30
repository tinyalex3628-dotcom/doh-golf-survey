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
  /* 올리기는 제목 옆 작은 버튼 하나로. 이 화면의 주인공은 달력과 갤러리라 「오늘」 카드가 설 자리가 없다
     (오늘 올린 것도 바로 아래 갤러리에 뜬다) */
  const today = sectionOf(body.querySelector('[data-today]'), body) || Array.from(body.children).find(e => e.querySelector('[data-up-more]') || /^오늘 스윙 \d+개 올렸어요/.test(e.textContent.trim())); if (today) today.remove();
  const month = root().querySelector('[data-pr-month]'), title = month && month.previousElementSibling;
  if (title && !root().querySelector('[data-pr-up]')) {
    title.style.flex = 'none';
    title.insertAdjacentHTML('afterend', '<button type="button" data-pr-up style="flex:none;margin:0 auto 0 -3px;min-height:44px;padding:0;border:0;background:none;cursor:pointer;display:flex;align-items:center;' + P_FONT + '"><span style="padding:6px 10px;border-radius:9px;background:var(--ns-green);color:#fff;white-space:nowrap;' + P_FONT + 'font-size:12px;font-weight:700;letter-spacing:-.02em">스윙 업로드</span></button>');
    tap(root().querySelector('[data-pr-up]'), () => go('2c'));
  }
  const box = document.createElement('div'), n = window.__SWINGS.length;
  box.setAttribute('data-gal2b', ''); box.setAttribute('style', 'flex:none;margin-top:26px');
  box.innerHTML = '<div style="display:flex;align-items:baseline;justify-content:space-between;padding:0 2px 11px"><b style="' + P_FONT
    + 'font-size:17px;font-weight:700;letter-spacing:-.03em;color:var(--ns-ink)">스윙 갤러리</b><span style="' + P_FONT + 'font-size:12px;color:var(--ns-ink3)">' + (n ? n + '개' : '') + '</span></div><div data-gal2b-in></div>';
  const inn = box.lastElementChild;
  inn.append(...Array.from(tplBody('ge').children).map(e => e.cloneNode(true)));
  body.appendChild(box);
  const up = inn.querySelector('[data-ge-upload]'); if (up) up.remove();      // 제목 옆 「스윙 업로드」가 같은 일을 한다
  galleryInto(inn);
}

/* 레슨기록 — 셋이 하는 말이 다르니 크기도 다르다
     ① 이번 주 남은 질문: 제일 크게. 그 안에 지금 할 수 있는 일 하나(질문하기 · 기다리는 중 · 다 씀)
     ② 규칙: 카드 밖에 작은 글씨 한 줄. 매번 읽을 말이 아니다
     ③ 최근 답변: 아래로 쭉 (runtime-v3.js 의 cmCard) */
function lessonAsk() {
  const body = scrollBody(), src = tplBody('2b'), w0 = src && src.querySelector('[data-cm="wait"]');
  if (!body || !w0) return miss('레슨기록 질문 카드');
  const { cap, left } = quota(), old = body.querySelector('[data-cm-quota]'); if (old) old.remove();
  const f = (px, wt, c) => P_FONT + 'font-size:' + px + 'px;font-weight:' + wt + ';color:var(--ns-' + c + ')', line = 'margin-top:14px;padding-top:12px;border-top:1px solid var(--ns-line);';
  const box = document.createElement('div'); box.setAttribute('data-lesson-ask', ''); box.setAttribute('style', 'flex:none;margin:0 0 22px');
  box.innerHTML = '<div style="background:var(--ns-card);border:1px solid var(--ns-line);border-radius:16px;padding:16px 17px 17px">'
    + '<div data-ls-n style="display:flex;align-items:flex-end;justify-content:space-between"><div><span style="display:block;' + f(13, 600, 'ink2') + '">이번 주 남은 질문</span>'
    + '<b style="display:block;margin-top:3px;line-height:1.15;letter-spacing:-.04em;' + f(32, 800, left ? 'green' : 'ink3') + '">' + left + '<span style="' + f(15, 600, 'ink3') + 'letter-spacing:-.01em"> / ' + cap + '회</span></b></div>'
    + '<span aria-hidden="true" style="display:flex;gap:5px;padding-bottom:9px">' + Array.from({ length: cap }, (_, i) => '<i style="width:30px;height:8px;border-radius:9px;background:var(--ns-' + (i < left ? 'green' : 'line') + ')"></i>').join('') + '</span></div>'
    + '<div data-cm="ask"><span style="display:block;margin-top:15px;padding:14px;border-radius:13px;background:var(--ns-green);text-align:center;' + P_FONT + 'font-size:14.5px;font-weight:700;color:#fff">프로에게 질문하기</span></div>'
    + '<div data-cm="used" style="' + line + f(13, 600, 'ink2') + '">월요일에 ' + cap + '회로 다시 채워져요</div></div>'
    + '<div data-cm-carry style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 3px 0;' + f(11.5, 500, 'ink3') + '"><span data-ls-tip>스윙을 올리면 질문할 수 있어요</span><span data-cm-rule-go style="margin-left:auto;font-weight:600">횟수 규칙 ›</span></div>';
  /* 기다리는 중 — 몇 시간 전에 보냈는지는 다른 층이 채운다. 카드 속 카드가 되지 않게 테두리만 벗긴다 */
  const wait = w0.cloneNode(true), card = wait.firstElementChild;
  Array.from(card.children).forEach(e => { if (/회 남음/.test(e.textContent)) e.remove(); }); card.setAttribute('style', line); box.firstElementChild.appendChild(wait);
  body.insertBefore(box, body.firstElementChild);
  if (S.cm !== 'none') box.querySelector('[data-ls-tip]').textContent = '월요일마다 ' + cap + '회로 채워져요'; else tap(box.querySelector('[data-ls-tip]'), () => go('2c'));
  if (S.cm === 'used') box.querySelector('[data-ls-tip]').remove();
  showVariant('cm', S.cm); wireAsk();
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
/* 홈과 같은 바탕 — 위의 옅은 초록이 아이보리로 빠지고, 그 위에 유리 같은 흰 카드가 뜬다.
   값은 홈 화면(2a)의 것을 그대로 쓴다. 홈을 바꾸면 여기도 같이 바꾼다 */
const GLASS = ['2b', '2i', '2e'];
function applyGlass() {
  if (!GLASS.includes(S.route)) return;
  const f = root(), body = scrollBody(); if (!f || !body) return;
  const sky = document.createElement('span'); sky.setAttribute('data-sky', '');
  sky.setAttribute('style', 'position:absolute;left:0;right:0;top:0;height:470px;background:linear-gradient(180deg,rgba(29,69,52,.20),rgba(29,69,52,.05) 60%,rgba(29,69,52,0));pointer-events:none;z-index:1');
  const kids = Array.from(f.children), at = kids.findIndex(e => e.contains(body));
  f.style.background = 'var(--ns-ivory)'; f.style.position = 'relative';
  kids.forEach((e, i) => { if (getComputedStyle(e).position === 'static') { e.style.position = 'relative'; e.style.zIndex = 2; }
    if (i <= at) { e.style.background = 'transparent'; e.style.borderBottom = '0'; }
    else if (/레슨기록/.test(e.textContent)) { e.style.background = 'rgba(255,255,255,.85)'; e.style.borderTop = '1px solid rgba(29,69,52,.08)'; Array.from(e.children).forEach(t => { t.style.background = 'none'; }); } });
  body.style.background = 'transparent'; body.style.maskImage = body.style.webkitMaskImage = 'none';
  body.querySelectorAll('div, span, a, button').forEach(e => { const c = e.style; if (!/^1[1-9]px$/.test(c.borderRadius) || e.closest('[data-gal2b]') || !/ns-card|ns-bg|rgb\(25[0-5], 2[45]\d/.test(c.background) || /dashed/.test(c.border)) return;
    if (e.parentElement.closest('[data-glass]')) return;
    e.setAttribute('data-glass', ''); c.background = 'rgba(255,255,255,.72)'; c.boxShadow = '0 10px 26px rgba(29,69,52,.10)'; if (!/ns-green/.test(c.border + c.borderColor)) c.border = '1px solid rgba(255,255,255,.85)'; });
  f.insertBefore(sky, f.firstChild);
}
const monthSwings = () => { const t = new Date(); return (window.__SWINGS || []).filter(r => { const d = new Date(r.at); return d.getMonth() === t.getMonth() && d.getFullYear() === t.getFullYear(); }).length; };
