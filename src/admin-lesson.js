"use strict";
/* ── 레슨 요약 보내기 ────────────────────────────────────────────────
   PC 가 녹음을 정리해 올린 초안을 한 장씩 훑고 「보내기」를 누르는 자리. 켜고 끄기: shelf.js 의 lesson (admin).
     · 한 번에 한 장만 크게. 왼쪽은 이름과 날짜뿐이다
     · 녹음 파일 이름(날짜 성함)으로 회원을 찾아 둔다. 못 찾았거나 둘 이상이면 고르기 전에는 못 보낸다
     · 글은 누르면 바로 고쳐진다. 저장 단추는 없다
     · 보내면 다음 사람이 뜬다. 잘못 보냈으면 「보낸 것」에서 거둔다
   한 장: { id, owner, file, day, mins, title, body:{ fixed[], said, todo[], next, unsure[] }, sent_at, read_at } */
const LP = { list: [], ready: false, busy: false, err: null, sel: null, open: false, tab: 'wait', t: {}, rev: 0, sure: null, sending: null };
const lpOn = () => typeof LESSON_ON !== 'undefined' && LESSON_ON;
const lpx = t => cwx(t);
const lpGet = id => LP.list.find(l => l.id === id);
/* 회원이 정해진 것부터 — 바로 보낼 수 있다. 그 안에서는 먼저 한 레슨부터 */
const lpWait = () => LP.list.filter(l => !l.sent_at).map(l => [l, lpOwner(l) ? 0 : 1]).sort(([a, x], [b, y]) => x - y || (a.day < b.day ? -1 : a.day > b.day ? 1 : 0)).map(q => q[0]);
const lpSent = () => LP.list.filter(l => l.sent_at).sort((a, b) => a.sent_at < b.sent_at ? 1 : -1);
const lpDay = d => { const t = new Date(d + 'T00:00:00'); return (t.getMonth() + 1) + '월 ' + t.getDate() + '일 ' + '일월화수목금토'[t.getDay()] + '요일'; };

/* ── 누구 레슨인가 ── 파일 이름의 성함과 회원의 실명·닉네임을 견준다 */
const lpKey = s => String(s || '').replace(/\s+/g, '').replace(/(회원님|회원|님)$/, '').toLowerCase();
const lpFileName = l => lpKey(String(l.file || '').replace(/\.[a-z0-9]+$/i, '').replace(/\d+(?:시|분|초)(?![가-힣])/g, ' ').replace(/\d+[년월일]?/g, ' ').replace(/[./_\-()]+/g, ' ').trim());
const lpPeople = () => (IN.people || []).filter(p => !p.is_pro && (p.real_name || p.nickname));
const lpWho = p => p.real_name || p.nickname;
const lpNick = p => p.real_name && p.nickname ? p.nickname : '';
function lpGuess(l) {
  const n = lpFileName(l), all = lpPeople(); if (!n) return { sure: null, may: [] };
  const same = all.filter(p => lpKey(p.real_name) === n || lpKey(p.nickname) === n);
  if (same.length === 1) return { sure: same[0].id, may: same };
  return { sure: null, may: same.length ? same : all.filter(p => [p.real_name, p.nickname].some(v => v && (lpKey(v).includes(n) || n.includes(lpKey(v))))).slice(0, 3) };
}
const lpOwner = l => { const id = l.owner || (l.sent_at ? null : lpGuess(l).sure); return id && (IN.people || []).find(p => p.id === id) || null; };
const lpTitle = l => { const p = lpOwner(l); return p ? lpWho(p) : ''; };

/* ── 읽고 저장하기 ── */
function lpLoad(force) {
  if (LP.busy || (LP.ready && !force) || !lpOn() || !NS.lessons) return;
  LP.busy = true; const rev = LP.rev, first = !LP.ready || !!LP.err; let diff = first;
  NS.lessons(true).then(l => {
    /* 읽는 사이에 고쳤거나 저장을 기다리는 글이 있으면 서버 것으로 덮지 않는다 */
    if (LP.rev !== rev || LP.sending || Object.keys(LP.t).length) return;
    if (JSON.stringify(l) !== JSON.stringify(LP.list)) { LP.list = l; diff = true; } LP.err = null;
  }).catch(e => { LP.err = (e && e.message) || '불러오지 못했어요'; }).then(() => { LP.busy = false; LP.ready = true; if (diff) lpPaint(); });
}
function lpSave(id) {
  LP.rev++; clearTimeout(LP.t[id]); LP.t[id] = setTimeout(() => lpFlush(id), 700); lpStat('저장하는 중…');
}
function lpFlush(id) {
  const l = lpGet(id); clearTimeout(LP.t[id]); if (!l) return Promise.resolve();
  return NS.saveLesson(id, { owner: l.owner || null, title: l.title, body: l.body }).then(() => { delete LP.t[id]; lpStat('저장했어요'); })
    .catch(e => { LP.t[id] = setTimeout(() => lpFlush(id), 5000); lpStat('저장을 못 했어요. 연결되면 다시 저장할게요', 1); throw e; });
}
const lpStat = (t, bad) => { const e = document.querySelector('[data-lp-stat]'); if (e) { e.textContent = t; e.classList.toggle('bad', !!bad); } };
/* 다른 메뉴에서 쓰던 글이 안 날아가게 — 이 화면일 때만 통째로 다시 그린다 */
const lpPaint = () => { if (S.nav === 'lesson' || S.nav === 'home') { const a = document.activeElement; if (a && a.closest && a.closest('.lp-sheet') && a.tagName === 'TEXTAREA') return; } render(); };
setInterval(() => { if (!document.hidden && lpOn() && IN.pro) lpLoad(true); }, 60000);

/* ── 화면 ── */
function lpPage() {
  if (!IN.ready || !LP.ready) { if (IN.ready && !IN.err && IN.pro) lpLoad(); if (IN.err || (IN.ready && !IN.pro)) return pageInbox(); return '<div class="lp"><p class="lp-none">불러오는 중…</p></div>'; }
  if (IN.err || !IN.pro) return pageInbox();
  if (LP.err && !LP.list.length) return '<div class="lp"><p class="lp-none"><b>레슨 요약을 못 불러왔어요</b>' + lpx(LP.err) + '<button type="button" data-lp-again>다시 불러오기</button></p></div>';
  const mo = S.view === 'mo', w = lpWait(), s = lpSent(), list = LP.tab === 'sent' ? s : w;
  if (!list.some(l => l.id === LP.sel)) { LP.sel = list.length ? list[0].id : null; if (mo) LP.open = false; }
  const cur = lpGet(LP.sel), side = '<aside class="lp-side"><div class="lp-tabs" role="tablist">' + [['wait', '보낼 것', w.length], ['sent', '보낸 것', 0]].map(([k, t, n]) => '<button type="button" role="tab" data-lp-tab="' + k + '" aria-selected="' + (LP.tab === k) + '">' + t + (n ? ' <b>' + n + '</b>' : '') + '</button>').join('') + '</div>'
    + '<div class="lp-list">' + list.map(l => { const n = lpTitle(l);
      return '<button type="button" class="lp-row' + (l.id === LP.sel && !mo ? ' on' : '') + '" data-lp-open="' + lpx(l.id) + '"><b' + (n ? '' : ' class="q"') + '>' + (n ? lpx(n) : '누구 레슨인지 골라주세요') + '</b><span>' + lpDay(l.day) + (l.sent_at ? (l.read_at ? ' · 읽음' : ' · 아직 안 읽음') : '') + '</span></button>'; }).join('')
    + (list.length ? '' : '<p class="lp-none">' + (LP.tab === 'sent' ? '아직 보낸 요약이 없어요.' : '<b>다 보냈어요</b>녹음 파일을 PC에 옮기면 정리해서 여기에 올려둘게요.') + '</p>') + '</div></aside>';
  if (mo) return '<div class="lp mo">' + (LP.open && cur ? lpSheet(cur) : side) + '</div>';
  return '<div class="lp">' + side + (cur ? lpSheet(cur) : '<main class="lp-main"></main>') + '</div>';
}
const lpArea = (k, v, ph, i) => '<textarea rows="1" data-lp-k="' + k + '"' + (i == null ? '' : ' data-lp-i="' + i + '"') + ' placeholder="' + ph + '" aria-label="' + ph + '">' + lpx(v) + '</textarea>';
function lpSheet(l) {
  const b = l.body || (l.body = {}), p = lpOwner(l), g = p ? null : lpGuess(l), sent = !!l.sent_at;
  /* 줄 더하기는 제목 옆에 작게 — 칸마다 한 줄씩 차지하면 읽을 글이 밀린다 */
  const add = (t, k) => t + '<button type="button" class="lp-add" data-lp-add="' + k + '" aria-label="' + t + ' 한 줄 추가">+ 추가</button>';
  const rows = (k, ph) => (b[k] || []).map((t, i) => '<div class="lp-li">' + lpArea(k, t, ph, i) + '<button type="button" data-lp-del="' + k + '" data-lp-i="' + i + '" aria-label="이 줄 지우기">×</button></div>').join('');
  const sec = (t, h) => '<section><h3>' + t + '</h3>' + h + '</section>';
  const pick = '<select data-lp-who aria-label="회원 고르기"><option value="">' + (p ? '다른 회원으로 바꾸기' : '전체 회원에서 고르기') + '</option>' + lpPeople().sort((x, y) => lpWho(x) < lpWho(y) ? -1 : 1).map(q => '<option value="' + lpx(q.id) + '">' + lpx(lpWho(q)) + (lpNick(q) ? ' (' + lpx(lpNick(q)) + ')' : '') + '</option>').join('') + '</select>';
  return '<main class="lp-main"><div class="lp-scroll"><div class="lp-sheet">'
    + (S.view === 'mo' ? '<button type="button" class="lp-back" data-lp-back>‹ 목록</button>' : '')
    + (p ? '<header><div><h2>' + lpx(lpWho(p)) + '</h2>' + (lpNick(p) ? '<small>' + lpx(lpNick(p)) + '</small>' : '') + '</div><p>' + lpDay(l.day) + (l.mins ? ' · ' + l.mins + '분 레슨' : '') + '</p>' + (sent ? '' : pick) + '</header>'
      : '<header class="ask"><h2>누구 레슨인가요?</h2><p>' + lpDay(l.day) + (l.mins ? ' · ' + l.mins + '분 레슨' : '') + ' · 파일 이름 「' + lpx(l.file || '없음') + '」</p>'
        + (g.may.length ? '<div class="lp-may">' + g.may.map(q => '<button type="button" data-lp-pick="' + lpx(q.id) + '">' + lpx(lpWho(q)) + (lpNick(q) ? '<small>' + lpx(lpNick(q)) + '</small>' : '') + '</button>').join('') + '</div>' : '') + pick + '</header>')
    + (!sent && (b.unsure || []).length ? '<div class="lp-chk"><b>잘 안 들린 곳</b><ul>' + b.unsure.map(t => '<li>' + lpx(t) + '</li>').join('') + '</ul><small>회원에게는 안 보여요</small></div>' : '')
    + '<div class="lp-tt">' + lpArea('title', l.title, '레슨 제목') + '</div>'
    + sec('프로 한마디', lpArea('said', b.said, '회원에게 남길 한마디')) + sec(add('고친 것', 'fixed'), rows('fixed', '고친 것')) + sec(add('연습할 것', 'todo'), rows('todo', '연습할 것')) + sec('다음 레슨', lpArea('next', b.next, '다음에 할 것'))
    + '</div></div><footer class="lp-foot"><div>' + (sent
      ? '<span>' + (l.read_at ? '회원이 읽었어요' : '아직 안 읽었어요') + '<i data-lp-stat>고치면 회원 화면도 바로 바뀌어요</i></span><button type="button" class="sub" data-lp-un>거두기</button>'
      : '<button type="button" class="sub" data-lp-drop>지우기</button><span><i data-lp-stat></i></span><button type="button" class="go" data-lp-send' + (p ? '' : ' disabled') + '>' + (p ? lpx(lpWho(p)) + ' 님에게 보내기' : '회원을 먼저 골라주세요') + '</button>') + '</div></footer></main>';
}
/* 글 길이만큼 칸이 자란다 */
const lpFit = e => { e.style.height = 'auto'; e.style.height = e.scrollHeight + 'px'; };
const lpFitAll = () => document.querySelectorAll('.lp textarea').forEach(lpFit);
/* 글씨가 늦게 실리거나 창 폭이 바뀌면 줄 수가 달라진다 */
if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', lpFitAll); addEventListener('resize', lpFitAll);

/* ── 하는 일 ── */
function lpSend(id) {
  const l = lpGet(id), p = l && lpOwner(l); if (!p || LP.sending) return;
  l.owner = p.id; ['fixed', 'todo'].forEach(k => { l.body[k] = (l.body[k] || []).map(t => t.trim()).filter(Boolean); });
  if (!l.title.trim()) return toast('제목을 적어주세요');
  LP.rev++; LP.sending = id; clearTimeout(LP.t[id]); delete LP.t[id];
  const w = lpWait(), i = w.findIndex(x => x.id === id), next = w[i + 1] || w[i - 1], btn = document.querySelector('[data-lp-send]'); if (btn) { btn.disabled = true; btn.textContent = '보내는 중…'; }
  /* 「잘 안 들린 곳」은 프로만 보는 메모다 — 회원에게 가는 본문에서 뺀다 */
  const body = { fixed: l.body.fixed, said: (l.body.said || '').trim(), todo: l.body.todo, next: (l.body.next || '').trim() };
  NS.sendLesson(id, { owner: p.id, title: l.title.trim(), body }).then(() => { l.body = body; l.sent_at = new Date().toISOString(); l.read_at = null; LP.sel = next ? next.id : null; if (S.view === 'mo') LP.open = false; toast(lpWho(p) + ' 님에게 보냈어요'); })
    .catch(() => { lpSave(id); toast('보내지 못했어요 · 연결을 확인하고 다시 눌러주세요'); }).then(() => { LP.sending = null; delete SCROLLS.lesson; render(); });
}
/* 되돌리기 어려운 일은 두 번 눌러야 한다 — 창을 띄우지 않고 그 단추가 되묻는다 */
function lpSure(k, t) {
  const b = document.querySelector('[data-lp-' + k + ']'); if (LP.sure === b) { LP.sure = null; return true; }
  const was = b.textContent; LP.sure = b; b.textContent = t; b.classList.add('sure'); setTimeout(() => { if (LP.sure === b) { LP.sure = null; b.textContent = was; b.classList.remove('sure'); } }, 4000); return false;
}
function lpUnsend(id) {
  const l = lpGet(id), was = l.sent_at; if (!lpSure('un', '회원 앱에서 사라져요. 한 번 더 누르면 거둬요')) return;
  LP.rev++; l.sent_at = null; LP.tab = 'wait'; LP.sel = id; render();
  NS.unsendLesson(id).catch(() => { l.sent_at = was; render(); toast('거두지 못했어요 · 연결을 확인해 주세요'); });
}
function lpDrop(id) {
  const l = lpGet(id); if (!lpSure('drop', '한 번 더 누르면 지워요')) return; LP.rev++;
  const was = LP.list.slice(); clearTimeout(LP.t[id]); delete LP.t[id]; LP.list = LP.list.filter(x => x !== l); LP.open = false; render();
  NS.delLesson(id).catch(() => { LP.list = was; render(); toast('지우지 못했어요 · 연결을 확인해 주세요'); });
}
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('.lp button, .lp-bar'); if (!t) return; const d = t.dataset, l = lpGet(LP.sel);
  if (d.lpOpen || d.lpGo) { LP.tab = lpGet(d.lpOpen || d.lpGo).sent_at ? 'sent' : 'wait'; LP.sel = d.lpOpen || d.lpGo; LP.open = true; delete SCROLLS.lesson; if (d.lpGo) { S.back.push({ nav: S.nav, card: S.card, mtab: S.mtab }); S.nav = 'lesson'; } return render(); }
  if (d.lpTab) { LP.tab = d.lpTab; LP.sel = null; LP.open = false; return render(); }
  if (d.lpAgain !== undefined) { LP.ready = false; return lpLoad(true); }
  if (!l) return;
  if (d.lpPick) { l.owner = d.lpPick; lpSave(l.id); return render(); }
  if (d.lpDel) { l.body[d.lpDel].splice(+d.lpI, 1); lpSave(l.id); return render(); }
  if (d.lpAdd) { (l.body[d.lpAdd] = l.body[d.lpAdd] || []).push(''); render(); const a = document.querySelectorAll('.lp [data-lp-k="' + d.lpAdd + '"]'); return a[a.length - 1].focus(); }
  if (d.lpBack !== undefined) { LP.open = false; return render(); }
  if (d.lpSend !== undefined) return lpSend(l.id);
  if (d.lpUn !== undefined) return lpUnsend(l.id);
  if (d.lpDrop !== undefined) return lpDrop(l.id);
});
document.addEventListener('input', e => {
  const k = e.target.dataset && e.target.dataset.lpK, l = k && lpGet(LP.sel); if (!l) return; lpFit(e.target);
  const v = e.target.value.replace(/\n+/g, ' ');
  if (k === 'title') l.title = v; else if (e.target.dataset.lpI != null) l.body[k][+e.target.dataset.lpI] = v; else l.body[k] = v;
  lpSave(l.id);
});
document.addEventListener('change', e => { const l = e.target.dataset && e.target.dataset.lpWho !== undefined && lpGet(LP.sel); if (l && e.target.value) { l.owner = e.target.value; lpSave(l.id); render(); } });

/* 대시보드 — 보낼 것이 있을 때만 한 줄로 뜬다 */
function lpHome() {
  if (!lpOn() || !LP.ready) return ''; const w = lpWait(); if (!w.length) return '';
  return '<button type="button" class="lp-bar" data-lp-go="' + lpx(w[0].id) + '"><span><b>보낼 레슨 요약 ' + w.length + '건</b>' + w.slice(0, 4).map(l => lpx(lpTitle(l) || '회원 고르기')).join(' · ') + (w.length > 4 ? ' 외' : '') + '</span><i>보러 가기</i></button>';
}
/* render() 가 그린 뒤 부른다 */
function lpAfter() { if (!lpOn()) return; lpFitAll(); if (IN.ready && !IN.err && IN.pro) lpLoad(); }
if (lpOn()) NAV[0][1].splice(1, 0, ['lesson', '레슨 요약', 'M12 3.5a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0v-5a3 3 0 0 0-3-3zM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3']);

document.head.insertAdjacentHTML('beforeend', `<style>
.lp,.lp *{box-sizing:border-box}
.lp{flex:1;min-width:0;min-height:0;display:flex;background:var(--ns-bg);color:var(--ns-ink);word-break:keep-all}
.lp button,.lp textarea,.lp select{font:inherit;color:inherit}.lp button{cursor:pointer}.lp h2,.lp h3,.lp p{margin:0}
.lp :focus-visible,.lp-bar:focus-visible{outline:2px solid #C98A2B;outline-offset:1px}
.lp-side{flex:none;width:268px;display:flex;flex-direction:column;min-height:0;border-right:1px solid var(--ns-line);background:var(--ns-card)}
.lp-tabs{flex:none;display:flex;gap:4px;padding:14px 14px 10px}
.lp-tabs button{flex:1;min-height:42px;border:0;border-radius:10px;background:none;font-size:14px;font-weight:600;color:var(--ns-ink3)}
.lp-tabs [aria-selected=true]{background:var(--ns-sand);color:var(--ns-ink);font-weight:700}.lp-tabs b{color:var(--ns-danger)}
.lp-list{flex:1;min-height:0;overflow-y:auto;padding:0 10px 16px}
.lp-row{display:block;width:100%;padding:13px 14px;border:0;border-radius:12px;background:none;text-align:left}
.lp-row b{display:block;font-size:17px;font-weight:700;letter-spacing:-.02em;line-height:1.35}.lp-row b.q{font-size:14.5px;color:var(--ns-danger)}
.lp-row span{display:block;margin-top:2px;font-size:13px;color:var(--ns-ink3)}
.lp-row.on{background:var(--ns-green);color:#fff}.lp-row.on b.q{color:#fff}.lp-row.on span{color:rgba(255,255,255,.72)}
.lp-none{padding:30px 16px;font-size:13.5px;line-height:1.7;color:var(--ns-ink3)}.lp-none b{display:block;font-size:15px;color:var(--ns-ink)}.lp-none button{display:block;margin-top:12px;min-height:42px;padding:0 16px;border:1px solid var(--ns-line);border-radius:10px;background:var(--ns-card);font-weight:700}
.lp-main{flex:1;min-width:0;display:flex;flex-direction:column}.lp-scroll{flex:1;min-height:0;overflow-y:auto}
.lp-sheet{max-width:680px;margin:0 auto;padding:36px 28px 40px}
.lp-sheet header{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 14px;margin-bottom:22px}.lp-sheet header>div{display:flex;align-items:baseline;gap:9px}
.lp-sheet h2{font-size:30px;font-weight:800;letter-spacing:-.045em;line-height:1.25}.lp-sheet header small{font-size:14px;color:var(--ns-ink3)}
.lp-sheet header p{font-size:15px;color:var(--ns-ink2)}
.lp-sheet select{margin-left:auto;max-width:100%;min-height:40px;border:0;border-radius:10px;background:none;font-size:13px;font-weight:600;color:var(--ns-ink3);cursor:pointer}
.lp-sheet .ask{display:block}.lp-sheet .ask p{margin:5px 0 14px}.lp-sheet .ask select{margin:0;width:100%;min-height:48px;padding:0 12px;border:1px solid var(--ns-line);background:var(--ns-card);font-size:15px;color:var(--ns-ink)}
.lp-may{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px}.lp-may button{min-height:52px;padding:0 18px;border:1.5px solid var(--ns-green);border-radius:12px;background:var(--ns-card);font-size:16px;font-weight:700}.lp-may small{margin-left:7px;font-size:13px;font-weight:500;color:var(--ns-ink3)}
.lp-chk{margin-bottom:18px;padding:14px 16px;border-radius:13px;background:#FBF1DC;font-size:14px;line-height:1.6;color:#5C4313}.lp-chk ul{margin:3px 0 4px;padding-left:18px}.lp-chk small{font-size:12.5px;color:#7D5D2E}
.lp textarea{display:block;width:100%;resize:none;overflow:hidden;border:1px solid transparent;border-radius:10px;background:none;padding:8px 11px;font-size:16px;line-height:1.6;letter-spacing:-.01em}
.lp textarea:hover{background:var(--ns-bg)}.lp textarea:focus{border-color:var(--ns-green);background:#fff;outline:0}
.lp-tt,.lp-sheet section{background:var(--ns-card)}.lp-tt{padding:16px 14px 6px;border-radius:16px 16px 0 0;border:1px solid var(--ns-line);border-bottom:0}.lp-tt textarea{font-size:22px;font-weight:800;letter-spacing:-.04em;line-height:1.4}
.lp-sheet section{padding:9px 14px 9px;border:1px solid var(--ns-line);border-width:0 1px}.lp-sheet section:last-child{border-bottom-width:1px;border-radius:0 0 16px 16px;padding-bottom:18px}
.lp h3{padding:0 12px;font-size:13px;font-weight:700;color:var(--ns-green)}
.lp-li{position:relative}.lp-li textarea{padding-left:27px;padding-right:42px}.lp-li::before{content:"";position:absolute;left:13px;top:19px;width:6px;height:6px;border-radius:50%;background:var(--ns-green)}
.lp-li button{position:absolute;right:2px;top:1px;width:38px;height:40px;border:0;background:none;font-size:19px;color:var(--ns-ink3);opacity:0}.lp-li:hover button,.lp-li:focus-within button,.mo .lp-li button{opacity:1}
.lp h3{display:flex;align-items:center;min-height:30px}.lp-add{margin-left:auto;min-height:30px;padding:0 0 0 14px;border:0;background:none;font-size:13px!important;font-weight:600;color:var(--ns-ink3)!important;opacity:0}section:hover .lp-add,section:focus-within .lp-add,.mo .lp-add{opacity:1}
.lp-foot{flex:none;border-top:1px solid var(--ns-line);background:var(--ns-card)}.lp-foot>div{display:flex;align-items:center;gap:14px;max-width:680px;margin:0 auto;padding:13px 28px}
.lp-foot span{flex:1;min-width:0;font-size:13.5px;color:var(--ns-ink2)}.lp-foot i{font-style:normal;font-size:13px;color:var(--ns-ink3)}.lp-foot i.bad{color:var(--ns-danger)}.lp-foot span i:not(:first-child){margin-left:10px}
.lp-foot .sub{flex:none;min-height:44px;padding:0 4px;border:0;background:none;font-size:14px;font-weight:600;color:var(--ns-ink3)}
.lp-foot .sub.sure{color:var(--ns-danger);font-weight:700}
.lp-foot .go{flex:none;min-width:290px;min-height:54px;padding:0 24px;border:0;border-radius:14px;background:var(--ns-green);font-size:17px;font-weight:800;letter-spacing:-.02em;color:#fff}.lp-foot .go:disabled{background:var(--ns-sand);color:var(--ns-ink3);cursor:default}
.lp.mo .lp-side{width:100%;border:0;background:none}.lp.mo .lp-row{margin-bottom:8px;border:1px solid var(--ns-line);background:var(--ns-card)}.lp.mo .lp-sheet{padding:8px 14px 26px}.lp.mo .lp-sheet header{margin-bottom:14px}.lp.mo .lp-sheet header:not(.ask) select{margin-left:-4px}.lp.mo h2{font-size:25px}
.lp.mo .lp-tt{padding-left:6px;padding-right:6px}.lp.mo section{padding-left:6px;padding-right:6px}
.lp-back{min-height:44px;padding:0 10px 0 0;border:0;background:none;font-size:14px!important;font-weight:600;color:var(--ns-ink2)!important}
.lp.mo .lp-foot>div{padding:10px 14px;gap:10px}.lp.mo .lp-foot .go{flex:1;min-width:0;padding:0 10px}.lp.mo .lp-foot span:has(+.go){display:none}
.lp-bar{display:flex;align-items:center;gap:14px;width:100%;padding:17px 18px;border:0;border-radius:14px;background:var(--ns-green);color:#fff;font:inherit;text-align:left;cursor:pointer;word-break:keep-all}
.lp-bar span{flex:1;min-width:0;font-size:13.5px;line-height:1.5;color:rgba(255,255,255,.78)}.lp-bar b{display:block;font-size:17px;font-weight:800;letter-spacing:-.02em;color:#fff}.lp-bar i{flex:none;font-style:normal;font-size:14px;font-weight:700}
</style>`);
