"use strict";
/* ── 내 일정 — 회원이 직접 적는 골프 일정 ─────────────────────────────
   라운딩 · 스크린 같은 날을 회원이 「나의 코스」에서 적으면 왼쪽 물에 깃발로 서고,
   프로의 관리자 화면에 새 일정으로 뜬다. 프로가 「확인했어요」를 누르거나 한마디를
   남기면 여기로 돌아온다. 페이지를 옮기지 않고 나의 코스 위로 덮인다.
   자료: window.__DAYS = [{ id, day:'2027-01-03', kind, memo, seen_at, reply, replied_at }] — 서버는 golf_days 표
   프로가 정한 필드 날(__ROAD.fields)과는 따로다. 화면에서만 같이 선다. */
window.__DAYS = [];
const RD_KIND = { 라운딩: '#d8402a', 스크린: '#2b6ca3', 연습장: '#b3631a', 대회: '#7b4aa8', 기타: '#56675c' };
const dyNum = s => { const [y, m, d] = String(s).split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
const dyIso = n => new Date(n * 864e5).toISOString().slice(0, 10);
const dyKor = n => { const d = new Date(n * 864e5); return (d.getUTCMonth() + 1) + '월 ' + d.getUTCDate() + '일(' + '일월화수목금토'[d.getUTCDay()] + ')'; };
const dyD = n => { const k = n - rdToday(); return k > 0 ? 'D-' + k : k ? -k + '일 전' : '오늘'; };
/* 길에 세울 것 — 프로가 정한 날과 내가 적은 날. 깃발이 너무 많으면 길이 안 보여서 가까운 넷만 선다 */
const rdFlags = () => { const all = rdData().fields.map(f => ({ on: f.on, at: f.at || '필드', c: RD_KIND.라운딩 }))
    .concat(window.__DAYS.map(d => ({ on: dyNum(d.day), at: d.kind, c: RD_KIND[d.kind] || RD_KIND.기타, ok: !!d.seen_at })));
  const near = all.filter(f => f.on >= rdToday()).sort((a, b) => a.on - b.on).slice(0, 4); all.forEach(f => { f.show = near.includes(f); }); return all; };

/* 새로 온 한마디 — 읽었는지는 이 기기에 적는다 */
const dyRead = { all() { try { return JSON.parse(localStorage.getItem('ns-day-read')) || []; } catch (e) { return []; } },
  add(ids) { try { localStorage.setItem('ns-day-read', JSON.stringify([...new Set(this.all().concat(ids))].slice(-80))); } catch (e) {} } };
const dyNew = () => { const r = dyRead.all(); return window.__DAYS.filter(d => d.reply && !r.includes(d.id + d.replied_at)); };
const daySeen = () => dyRead.add(window.__DAYS.filter(d => d.reply).map(d => d.id + d.replied_at));

let dyRaw = '[]';
const dyGone = new Set();                              // 지우는 중인 것 — 그 사이 다시 읽어 와도 안 되살아나게
function loadDays() {
  if (!roadOn() || !window.NS || !NS.days) return Promise.resolve();
  return NS.days().then(list => { list = list.filter(d => !dyGone.has(d.id)); const raw = JSON.stringify(list); if (raw === dyRaw) return; dyRaw = raw;
    const n = window.__DAYS.map(d => d.id).join(); window.__DAYS = list; roadSync(n !== list.map(d => d.id).join());
    const tab = root().querySelector('[data-road-tab]');               // 다른 화면을 보는 중이면 탭에 점만 — 쓰던 것을 건드리지 않게
    if (tab && S.route !== 'rd') { const bar = tab.parentElement; tab.remove(); if (bar) addRoadTab(); } }).catch(() => {});
}

/* 적다 만 것 — 새 소식이 와서 화면이 다시 그려져도 남는다 */
let dyDraft = null, dyBusy = false;
const dyFresh = () => ({ kind: '라운딩', on: rdToday() + 1, memo: '' });
const dyEsc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
/* 고치기 — 위의 칸에 그대로 채워 준다. 프로가 본 표시와 한마디는 옛 내용에 단 것이라, 고치면 새 일정으로 다시 알린다 */
const dyEdit = id => { const d = window.__DAYS.find(q => q.id === id); dyDraft = d ? { id, kind: RD_KIND[d.kind] ? d.kind : '기타', on: dyNum(d.day), memo: d.memo || '' } : null; rdTop = 0; rdSheet(); };
function dayList() {
  const up = window.__DAYS.filter(d => dyNum(d.day) >= rdToday()).sort((a, b) => a.day < b.day ? -1 : 1);
  return up.length ? '<h4>다가오는 내 일정</h4>' + up.map(d => { const n = dyNum(d.day);
    return '<div class="dy-i" style="--fc:' + (RD_KIND[d.kind] || RD_KIND.기타) + '"><b>' + dyD(n) + '</b><div><strong>' + dyEsc(d.kind) + '</strong><span>' + dyKor(n) + (d.memo ? ' · ' + dyEsc(d.memo) : '') + '</span>'
      + (d.reply ? '<q><em>이도형 프로</em>' + dyEsc(d.reply) + '</q>' : '<span class="' + (d.seen_at ? 'ok' : '') + '">' + (d.seen_at ? '✓ 이도형 프로가 확인했어요' : '이도형 프로에게 보냈어요') + '</span>')
      + '</div>' + (dyDraft && dyDraft.id === d.id ? '<em class="dy-on">수정 중</em>' : '<div class="dy-b"><button type="button" data-dy-edit="' + dyEsc(d.id) + '" aria-label="' + dyEsc(d.kind) + ' 일정 수정">수정</button><button type="button" data-dy-del="' + dyEsc(d.id) + '" aria-label="' + dyEsc(d.kind) + ' 일정 지우기">지우기</button></div>') + '</div>'; }).join('') : '';
}
function dayHtml() {
  const f = dyDraft = dyDraft || dyFresh(), t = rdToday(), wd = new Date(t * 864e5).getUTCDay(), quick = [['오늘', t], ['내일', t + 1]];
  [['토요일', 6], ['일요일', 0]].forEach(([n, w]) => { const k = t + ((w - wd + 7) % 7); if (k > t + 1) quick.push([n, k]); });
  return '<div class="dy-k" role="group" aria-label="어떤 일정">' + Object.keys(RD_KIND).map(k => '<button type="button" data-dy-kind="' + k + '" style="--fc:' + RD_KIND[k] + '" aria-pressed="' + (k === f.kind) + '">' + k + '</button>').join('') + '</div>'
    + '<div class="dy-d">' + quick.map(([n, k]) => '<button type="button" data-dy-on="' + k + '" aria-pressed="' + (k === f.on) + '">' + n + '</button>').join('')
    + '<input type="date" data-dy-date aria-label="날짜" min="' + dyIso(t) + '" value="' + dyIso(f.on) + '"></div>'
    + '<input class="dy-m" data-dy-memo maxlength="40" aria-label="덧붙일 말" placeholder="어디서, 누구와? (안 적어도 돼요)" value="' + dyEsc(f.memo) + '">'
    + '<button type="button" class="dy-go" data-dy-add>' + (f.id ? '수정 완료' : '추가하기') + '</button>' + (f.id ? '<button type="button" class="dy-x" data-dy-x>수정 취소</button>' : '') + '<p class="dy-p">' + (f.id ? '바뀐 일정을 이도형 프로에게 다시 알려요' : '추가하면 이도형 프로도 함께 봐요') + '</p><div data-dy-list>' + dayList() + '</div>';
}
/* 창이 열려 있을 때 소식이 오면 목록만 바꾼다 — 쓰던 칸은 안 건드린다 */
const dayPatch = () => { const e = root().querySelector('[data-dy-list]'); if (e) e.innerHTML = dayList(); return !!e; };
function dayClick(t) {
  const mark = (sel, on) => root().querySelectorAll(sel).forEach(e => e.setAttribute('aria-pressed', on(e)));
  let b;
  if ((b = t.closest('[data-dy-kind]'))) { dyDraft.kind = b.dataset.dyKind; mark('[data-dy-kind]', e => e === b); }
  else if ((b = t.closest('[data-dy-on]'))) { dyDraft.on = +b.dataset.dyOn; mark('[data-dy-on]', e => e === b); root().querySelector('[data-dy-date]').value = dyIso(dyDraft.on); }
  else if ((b = t.closest('[data-dy-del]'))) { const d = window.__DAYS.find(q => q.id === b.dataset.dyDel); if (!d) return true;
    dyGone.add(d.id); window.__DAYS = window.__DAYS.filter(q => q !== d); dyRaw = ''; roadSync(true);
    /* 바로 지우지 않고 잠깐 기다린다 — 되돌리면 프로의 답도 그대로 살아 있게 */
    const put = () => { dyGone.delete(d.id); if (!window.__DAYS.includes(d)) window.__DAYS = window.__DAYS.concat(d); roadSync(true); };
    const kill = setTimeout(() => NS.delDay(d.id).catch(() => { put(); toast('지우지 못했어요 · 연결을 확인해주세요'); }), 4200);
    toast('일정을 지웠어요', { label: '되돌리기', fn: () => { clearTimeout(kill); put(); } }); }
  else if ((b = t.closest('[data-dy-edit]'))) dyEdit(b.dataset.dyEdit);
  else if (t.closest('[data-dy-x]')) dyEdit(null);
  else if (t.closest('[data-dy-add]')) dayAdd();
  else return false;
  return true;
}
function dayInput(t) {
  if (t.matches('[data-dy-memo]')) dyDraft.memo = t.value;
  if (t.matches('[data-dy-date]') && t.value) { dyDraft.on = dyNum(t.value); root().querySelectorAll('[data-dy-on]').forEach(e => e.setAttribute('aria-pressed', +e.dataset.dyOn === dyDraft.on)); }
}
function dayAdd() {
  const f = dyDraft; if (dyBusy) return;
  if (f.on < rdToday()) return toast('지난 날은 추가할 수 없어요');
  const old = f.id && window.__DAYS.find(d => d.id === f.id);
  if (old && dyNum(old.day) === f.on && old.kind === f.kind && (old.memo || '') === f.memo.trim()) return dyEdit(null);   // 바뀐 게 없다
  if (window.__DAYS.some(d => d !== old && dyNum(d.day) === f.on && d.kind === f.kind)) return toast('같은 날 같은 일정이 이미 있어요');
  dyBusy = true;
  NS.addDay({ day: dyIso(f.on), kind: f.kind, memo: f.memo.trim() || null }).then(d => {
    /* 새것이 저장된 뒤에만 옛것을 지운다 — 중간에 끊겨도 일정이 사라지지는 않는다 */
    if (old) { dyGone.add(old.id); NS.delDay(old.id).catch(() => { dyGone.delete(old.id); dyRaw = ''; if (!window.__DAYS.includes(old)) window.__DAYS = window.__DAYS.concat(old); roadSync(true); toast('예전 일정이 남아 있어요 · 지우기를 눌러주세요'); }); }
    window.__DAYS = window.__DAYS.filter(q => !old || q.id !== old.id).concat(d); dyRaw = ''; dyDraft = null;
    if (rdOpen === 'day') rdLeave();                      // 창을 걷어 길에 깃발이 선 것을 보여준다
    roadSync(true); roadPlop(); toast(dyKor(f.on) + ' ' + f.kind + (old ? '로 바꿨어요' : ' · 이도형 프로에게 알렸어요'));
  }).catch(() => toast((old ? '바꾸지' : '추가하지') + ' 못했어요 · 다시 눌러주세요')).then(() => { dyBusy = false; });
}

const DAY_CSS = `
.rd-day{position:absolute;left:14px;bottom:14px;z-index:3;display:flex;align-items:center;gap:5px;min-height:40px;border:0;border-radius:12px;padding:0 13px 0 10px;background:var(--ns-card);color:var(--ns-ink);font:700 13px var(--font-num);letter-spacing:-.02em;box-shadow:0 2px 0 rgba(29,42,36,.18);cursor:pointer}
.rd-day svg{width:15px;height:15px}
.rd-sheet.day>div{height:auto;max-height:85%}.rd-sheet.day .rd-body{padding-top:16px}
.dy-k,.dy-d{display:flex;gap:6px;margin-bottom:10px}
.dy-k button,.dy-d button{flex:1 1 0;min-width:0;min-height:44px;border:1px solid var(--ns-line);border-radius:12px;background:none;padding:0;font:600 13.5px var(--font-num);letter-spacing:-.02em;color:var(--ns-ink2);cursor:pointer;white-space:nowrap}
.dy-k [aria-pressed=true]{background:var(--fc);border-color:var(--fc);color:#fff;font-weight:700}
.dy-d [aria-pressed=true]{background:var(--ns-soft);border-color:var(--ns-green);color:var(--ns-green);font-weight:700}
.dy-d input{flex:0 0 132px}
.dy-d input,.dy-m{min-width:0;height:44px;box-sizing:border-box;border:1px solid var(--ns-line);border-radius:12px;background:none;padding:0 11px;font:500 16px var(--font-num);letter-spacing:-.03em;color:var(--ns-ink)}
.dy-m{width:100%;padding:0 13px}.dy-m::placeholder{color:#857d6c;font-size:14px}
.dy-go{width:100%;min-height:50px;margin-top:12px;border:0;border-radius:13px;background:var(--ns-green);color:#fff;font:700 15px var(--font-num);cursor:pointer}
.dy-p{margin:9px 0 0;text-align:center;font-size:12.5px;color:var(--ns-ink3)}
.dy-i{display:grid;grid-template-columns:54px minmax(0,1fr) auto;gap:10px;align-items:start;padding:10px 0}
.dy-i>b{padding:4px 0;border-radius:8px;background:var(--fc);color:#fff;text-align:center;font-size:12.5px}
.dy-i strong{display:block;font-size:14.5px;line-height:1.7}.dy-i span{display:block;font-size:12.5px;line-height:1.6;color:var(--ns-ink3);overflow-wrap:anywhere}.dy-i .ok{color:var(--ns-green);font-weight:700}
.dy-i q{display:block;margin-top:6px;padding:9px 11px;border-radius:12px;background:var(--ns-soft);font-size:13.5px;line-height:1.6;quotes:none;overflow-wrap:anywhere}.dy-i em{display:block;font-style:normal;font-size:12px;font-weight:700;color:var(--ns-green)}
.dy-i button{border:0;background:none;min-height:32px;padding:0 2px;font:500 12.5px var(--font-num);color:var(--ns-ink3);cursor:pointer}
.dy-b{display:flex;gap:4px}.dy-i .dy-b button{min-width:40px;min-height:40px}.dy-b [data-dy-edit]{color:var(--ns-green);font-weight:700}.dy-i .dy-on{padding-top:4px}
.dy-x{display:block;width:100%;min-height:42px;border:0;background:none;font:600 13.5px var(--font-num);color:var(--ns-ink3);cursor:pointer}
.rd-day:focus-visible,.rd-sheet button:focus-visible,.rd-sheet input:focus-visible{outline:2px solid #C98A2B;outline-offset:1px}`;
