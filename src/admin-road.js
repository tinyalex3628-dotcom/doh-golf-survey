"use strict";
/* ── 나의 코스 관리 ──────────────────────────────────────────────────
   회원마다 목표와 기간을 깔아 두고, 좋아지면 앞당겨 보내 주는 자리.
     · 왼쪽 목록은 챙길 사람이 위로 온다 — 찾아다니지 않게
     · 오른쪽에서 고치면 저절로 저장된다 — 저장 단추가 없다
     · 도착함에서 스윙을 보다가도 그 자리에서 보낼 수 있다 (cwInboxBox)
     · 회원이 적은 라운딩 · 스크린 일정이 종과 「새 일정」에 뜨고, 확인이나 한마디를 돌려준다 (golf_days 표)
   셈은 회원 앱과 같은 파일(road-core.js)을 쓴다.
   켜고 끄기: shelf.js 의 road 한 줄 — build_admin.py 가 그것을 읽어 ROAD_ON 으로 넣는다. */
const CW = { ready: false, busy: false, err: null, missing: false, map: {}, sel: null, open: false, f: 'all', q: '', say: {}, ord: null, nav: null,
  dirty: {}, fly: {}, bad: {}, timer: {}, undo: null, undoT: 0, days: [], dSay: {}, dFix: {}, dBusy: {} };
const cwLive = () => typeof ROAD_APP === 'undefined' || ROAD_APP;   // 회원 앱에도 열렸나
const cwOn = () => typeof ROAD_ON !== 'undefined' && ROAD_ON;
const cwx = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const cwDays = [7, 14, 21, 30, 60, 90, 120, 180];
const cwDate = n => { const d = new Date(n * 864e5); return (d.getUTCMonth() + 1) + '월 ' + d.getUTCDate() + '일(' + '일월화수목금토'[d.getUTCDay()] + ')'; };
const cwIso = n => new Date(n * 864e5).toISOString().slice(0, 10);
const cwUnIso = s => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };

/* 자주 쓰는 목표 묶음 — 빈 칸부터 차례로 들어간다. 넣고 나서 고치면 된다 */
const CW_SETS = [
  ['처음 시작', [['그립 고치기', '왼손 마디 두 개 보이게', 14], ['어드레스 잡기', '공과의 거리 일정하게', 14], ['백스윙 수정', '톱에서 왼팔이 접히지 않게', 30]]],
  ['거리 늘리기', [['백스윙 회전', '왼쪽 어깨가 턱 밑까지', 30], ['하체 먼저 내려오기', '손보다 왼쪽 골반이 먼저', 30], ['피니시 버티기', '왼발로 3초 서 있기', 14]]],
  ['숏게임', [['50m 어프로치', '손목 고정하고 몸통으로', 30], ['벙커 탈출', '공 뒤 모래를 치기', 14], ['퍼팅 거리감', '10걸음 거리 두 번에 넣기', 14]]],
];

/* ── 읽고 쓰기 ── */
function cwLoad(force) {
  if (!cwOn() || CW.busy || (CW.ready && !force)) return;
  CW.busy = true; CW.err = null; CW.missing = false;
  (NS.roads ? NS.roads() : Promise.reject(new Error('서버 연결 코드가 예전 것이에요'))).then(all => {
    Object.keys(all).forEach(id => { if (!CW.dirty[id] && !CW.fly[id]) CW.map[id] = rdRead(id, all[id]); });
    /* 회원 앱이 아직이면 일정을 적을 데가 없다 — 표를 찾지도 않는다 */
    return cwLive() ? NS.days(true).then(l => { CW.days = l; }) : 0;
  }).catch(e => { CW.err = (e && e.message) || '알 수 없는 오류';
    CW.missing = /42P01|PGRST205|42501/.test((e && e.code) || '') || /(roads|golf_days).*(does not exist|schema cache)/i.test(CW.err);
  }).then(() => { CW.busy = false; CW.ready = true; CW.ord = null; render(); });
}
const cwGet = id => CW.map[id] ? rdSettle(CW.map[id]) : (CW.map[id] = rdNew(id));
/* 저장 — 고친 뒤 잠깐 기다렸다 한 번에. 실패하면 남겨 두고 알린다. 조용히 잃지 않는다 */
function cwSave(id, wait) {
  CW.dirty[id] = true; clearTimeout(CW.timer[id]); CW.timer[id] = setTimeout(() => cwFlush(id), wait || 0); cwStat();
}
async function cwFlush(id) {
  clearTimeout(CW.timer[id]); if (CW.fly[id]) return; CW.fly[id] = true;
  while (CW.dirty[id]) { CW.dirty[id] = false; const d = JSON.parse(JSON.stringify(CW.map[id])); delete d.id;
    try { await NS.saveRoad(id, d); CW.bad[id] = false; } catch (e) { CW.dirty[id] = CW.bad[id] = true; toast('저장 못 했어요 · 연결을 확인하고 「다시 저장」을 눌러주세요'); break; } }
  CW.fly[id] = false; cwStat();
}
function cwStat() {
  const el = document.querySelector('[data-cw-stat]'), id = CW.sel; if (!el) return;
  const bad = Object.keys(CW.bad).filter(k => CW.bad[k]);
  el.className = 'cw-stat' + (bad.length ? ' bad' : '');
  el.innerHTML = bad.length ? '저장 안 됨 <button type="button" data-cw-retry>다시 저장</button>' : CW.dirty[id] || CW.fly[id] ? '저장 중…' : '고치면 바로 저장돼요';
}
addEventListener('beforeunload', e => { const left = Object.keys(CW.dirty).filter(k => CW.dirty[k] || CW.fly[k]); if (!left.length) return; left.forEach(cwFlush); e.preventDefault(); e.returnValue = ''; });
document.addEventListener('visibilitychange', () => { if (document.hidden) Object.keys(CW.dirty).filter(k => CW.dirty[k]).forEach(cwFlush); });

/* ── 회원이 적은 일정 ── */
const cwDayN = d => cwUnIso(d.day);
const cwDaysOf = id => CW.days.filter(d => d.owner === id && cwDayN(d) >= rdToday()).sort((a, b) => a.day < b.day ? -1 : 1);
const cwDayNew = id => CW.days.filter(d => !d.seen_at && cwDayN(d) >= rdToday() && (!id || d.owner === id)).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
const cwDayT = d => cwDate(cwDayN(d)) + ' ' + d.kind;
/* 콘솔을 켜 두면 1분마다, 다른 창에 갔다 오면 바로 새 일정을 읽는다. 쓰던 칸은 건드리지 않는다 */
function cwDayPull() {
  if (CW.err && !CW.missing && !document.hidden) return cwLoad(true);      // 처음에 못 읽었으면 다시 해본다
  if (!cwOn() || !cwLive() || !CW.ready || CW.err || document.hidden || Object.values(CW.dBusy).some(Boolean)) return;
  NS.days(true).then(l => { if (JSON.stringify(l) === JSON.stringify(CW.days)) return;
    const had = CW.days.map(d => d.id), come = l.filter(d => !d.seen_at && !had.includes(d.id)); CW.days = l; cwDayPaint();
    if (come.length) toast(cwName(come[0].owner) + '님이 ' + cwDayT(come[0]) + ' 일정을 추가했어요' + (come.length > 1 ? ' · 외 ' + (come.length - 1) + '건' : ''));
  }).catch(() => {});                                  // 못 읽었으면 다음 번에
}
setInterval(cwDayPull, 60000); document.addEventListener('visibilitychange', cwDayPull);
function cwDayPaint() {
  const n = document.querySelector('[data-bell-n]'), e = document.querySelector('[data-cw-days]'), on = document.activeElement; if (n) n.outerHTML = bellN();
  const f = document.querySelector('[data-cw-fresh]'); if (f) f.innerHTML = cwFreshIn();
  cwPatch(); if (!e || !CW.sel) return;
  const id = on && e.contains(on) && on.dataset.cwDsay, at = id && on.selectionStart; e.innerHTML = cwDaysIn(CW.sel);
  const back = id && e.querySelector('[data-cw-dsay="' + id + '"]'); if (back) { back.focus(); back.setSelectionRange(at, at); }
}
/* 확인만 해도 되고, 한마디를 적으면 회원 화면에 답으로 뜬다 */
function cwDayOk(id) {
  const d = CW.days.find(q => q.id === id), t = (CW.dSay[id] || '').trim(); if (!d || CW.dBusy[id]) return;
  const was = Object.assign({}, d), now = new Date().toISOString(); CW.dBusy[id] = true;
  d.seen_at = now; if (t) { d.reply = t; d.replied_at = now; } CW.dSay[id] = ''; CW.dFix[id] = false; cwDayPaint();
  NS.markDay(id, t).then(() => toast(cwName(d.owner) + '님에게 ' + (t ? '한마디를 보냈어요' : '확인했다고 알렸어요')))
    .catch(() => { Object.assign(d, was); CW.dSay[id] = t; toast('보내지 못했어요 · 연결을 확인하고 다시 눌러주세요'); }).then(() => { CW.dBusy[id] = false; cwDayPaint(); });
}
const CW_DSAY = ['잘 다녀오세요! 끝나면 어땠는지 알려주세요', '가기 전에 스윙 하나 보내주세요. 봐드릴게요'];
function cwDaysIn(id) {
  const l = cwDaysOf(id); if (!l.length) return '';
  return '<section><h3>회원이 적은 일정</h3>' + l.map(d => { const k = cwDayN(d) - rdToday(), write = !d.reply || CW.dFix[d.id], x = cwx(d.id);
    return '<div class="cw-d' + (d.seen_at ? '' : ' new') + '"><b>' + (k ? 'D-' + k : '오늘') + '</b><div><strong>' + cwx(cwDayT(d)) + '</strong>' + (d.memo ? '<p>' + cwx(d.memo) + '</p>' : '')
      + (write ? '<div class="cw-say"><input data-cw-dsay="' + x + '" value="' + cwx(CW.dSay[d.id] || '') + '" maxlength="60" placeholder="한마디 (안 적어도 돼요)" aria-label="일정에 남길 한마디"><button type="button" class="' + (d.seen_at ? '' : 'go') + '" data-cw-dok="' + x + '"' + (d.seen_at ? ' data-seen' : '') + '>' + (CW.dSay[d.id] || d.seen_at ? '보내기' : '확인했어요') + '</button></div>'
        + '<div class="quick">' + CW_DSAY.map((t, i) => '<button type="button" data-cw-dq="' + x + '" data-i="' + i + '">' + t + '</button>').join('') + '</div>'
        : '<p class="said">“' + cwx(d.reply) + '” <button type="button" data-cw-dfix="' + x + '">고치기</button></p>') + '</div></div>'; }).join('') + '</section>';
}

/* 앱을 열기만 해도 이름 없는 임시 계정이 하나 생긴다(배포할 때 들르는 점검 프로그램도 그렇다).
   이름도 스윙도 없으면 회원이 아니다 — 여기서 걸러야 「신규 회원」이 진짜 가입한 사람만 남는다 */
/* 일정을 적은 계정은 이름이 없어도, 프로 계정이어도 보인다 — 종에는 떴는데 목록에 없으면 찾을 수가 없다 */
const cwRoster = () => { const l = crmRoster().filter(m => m.nick || m.real || m.n || cwDaysOf(m.id).length || (CW.map[m.id] && rdHas(CW.map[m.id])));
  [...new Set(CW.days.map(d => d.owner))].filter(id => cwDaysOf(id).length && !l.some(m => m.id === id)).forEach(id => { const p = (IN.people || []).find(q => q.id === id) || {};
    l.push({ id, nick: p.nickname, real: p.real_name, name: (p.nickname || '회원 ' + id.slice(0, 4)) + (p.is_pro ? ' (프로 계정)' : ''), n: 0, cm: 0, wait: 0, unseen: 0, joinDays: p.is_pro || !p.created_at ? null : crmDays(new Date(p.created_at).getTime()) }); });
  return l; };
/* 새 일정 — 나의 코스와 대시보드 맨 위에 그대로 펼쳐 둔다. 확인을 누르면 사라진다 */
const cwFreshIn = () => { const l = cwOn() && cwLive() && CW.ready && !CW.err && IN.pro ? cwDayNew() : []; if (!l.length) return '';
  return '<section class="cw-fresh"><h3>새 일정 <b>' + l.length + '</b></h3>' + l.map(d => { const k = cwDayN(d) - rdToday();
    return '<div><em>' + (k ? 'D-' + k : '오늘') + '</em><p><b>' + cwx(cwName(d.owner)) + '</b> 님 · ' + cwx(cwDayT(d)) + (d.memo ? '<span>' + cwx(d.memo) + '</span>' : '') + '</p><button type="button" data-cw-open="' + cwx(d.owner) + '">한마디</button><button type="button" class="go" data-cw-dok="' + cwx(d.id) + '">확인했어요</button></div>'; }).join('') + '</section>'; };
const cwFresh = () => '<div data-cw-fresh>' + cwFreshIn() + '</div>';
const CW_NEW = 14;                                    // 가입하고 이만큼까지 신규
/* 아직 답을 못 받은 요청 — 오래 기다린 것부터 */
const cwReq = id => (IN.list || []).filter(s => s.owner === id && s.want_comment && !(s.comments || []).length).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
/* ── 회원 한 사람의 지금 ── */
const cwPend = id => (IN.list || []).filter(s => s.owner === id && !s.seen_at && !(s.comments || []).length);
function cwInfo(m) {
  const r = cwGet(m.id), now = rdToday(), done = r.cur >= r.goals.length, has = rdHas(r), no = !done && rdBlank(r, r.cur);
  const left = done || no ? null : rdLand(r) - now, nextNo = left != null && r.cur + 1 < r.goals.length && rdBlank(r, r.cur + 1);
  /* 마지막으로 말을 건 날 — 코스에 남긴 말 · 보내준 걸음 · 스윙 답변 */
  const said = [].concat(r.says.map(s => s.on), r.moves.map(v => v.on), r.goals.filter(g => g.pass && !g.pass.auto).map(g => g.pass.on));
  (IN.list || []).forEach(s => { if (s.owner === m.id) (s.comments || []).forEach(c => said.push(rdDay(new Date(c.created_at)))); });
  const last = said.length ? Math.max(...said) : r.made || null, quiet = last == null ? null : now - last;
  const days = cwDaysOf(m.id), fresh = cwDayNew(m.id).length, field = r.fields.concat(days.map(d => ({ on: cwDayN(d), at: d.kind }))).filter(f => f.on >= now).sort((a, b) => a.on - b.on)[0], fd = field ? field.on - now : null, tags = [];
  if (m.wait) tags.push({ k: 'swing', t: '답 기다림 ' + m.wait, hot: 1 }); else if (m.unseen) tags.push({ k: 'swing', t: '스윙 확인 ' + m.unseen, hot: 1 });
  if (fresh) tags.push({ k: 'day', t: '새 일정' + (fresh > 1 ? ' ' + fresh : ''), hot: 1 });
  if (!has) tags.push({ k: 'goal', t: '목표 정하기' }); else if (no) tags.push({ k: 'goal', t: '다음 목표 없음' });
  else if (done) tags.push({ k: 'goal', t: '일곱 칸 완주' }); else if (nextNo && left <= 14) tags.push({ k: 'goal', t: left + '일 뒤 다음 목표 없음' });
  if (fd != null && fd <= 7) tags.push({ k: 'field', t: (fd ? 'D-' + fd : '오늘') + ' ' + (field.at || '필드') });
  if (has && quiet >= 7) tags.push({ k: 'quiet', t: '연락한 지 ' + quiet + '일' });
  if (left != null && left <= 7) tags.push({ k: 'soon', t: left + '일 뒤 넘어감', soft: nextNo });
  const RANK = { swing: 0, day: .5, goal: 1, field: 2, quiet: 3, soon: 4 };
  return { fresh: m.joinDays != null && m.joinDays <= CW_NEW, req: cwReq(m.id), m, r, done, no, has, left, tags, todo: tags.some(t => t.k !== 'soon' && t.k !== 'field'), rank: tags.length ? RANK[tags[0].k] : 9 };
}
const CW_F = [['all', '전체'], ['new', '신규 회원'], ['ask', '답변 요청'], ['swing', '스윙 볼 것'], ['day', '새 일정'], ['goal', '목표 정할 것'], ['quiet', '연락한 지 7일 넘음'], ['field', '필드 7일 안'], ['soon', '곧 넘어감']];
const cwHit = (i, f) => f === 'all' || (f === 'new' ? i.fresh : f === 'ask' ? i.req.length > 0 : false) || i.tags.some(t => t.k === f);
/* 누를 때마다 줄이 뛰면 다음 사람을 놓친다 — 순서는 들어올 때 · 새로고침할 때만 다시 세운다 */
function cwAll() {
  const all = cwRoster().map(cwInfo);
  if (!CW.ord) CW.ord = all.slice().sort((a, b) => a.rank - b.rank || (a.left == null ? 999 : a.left) - (b.left == null ? 999 : b.left) || a.m.name.localeCompare(b.m.name, 'ko')).map(i => i.m.id);
  const at = id => { const k = CW.ord.indexOf(id); return k < 0 ? 1e6 : k; };
  return all.sort((a, b) => at(a.m.id) - at(b.m.id));
}
const cwShown = all => all.filter(i => cwHit(i, CW.f) && (!CW.q || (i.m.name + ' ' + (i.m.real || '')).toLowerCase().includes(CW.q.toLowerCase())))
  .sort((a, b) => CW.f === 'new' ? a.m.joinDays - b.m.joinDays : CW.f === 'ask' ? new Date(a.req[0].created_at) - new Date(b.req[0].created_at) : 0);
const cwTodoN = () => !cwOn() || !CW.ready || !IN.ready || IN.err || CW.err ? 0 : cwRoster().map(cwInfo).filter(i => i.todo).length;

/* ── 그리기 ── */
const cwTrack = r => '<div class="cw-track">' + r.goals.map((g, i) => i < r.cur ? '<i class="ok"></i>' : i === r.cur && g.t ? '<i class="on"><u style="width:' + Math.round(rdStep(r) / RD_S * 100) + '%"></u></i>' : '<i class="' + (g.t ? 'set' : '') + '"></i>').join('') + '</div>';
const cwNow = i => i.done ? '일곱 칸을 다 건넜어요' : !i.has ? '아직 목표가 없어요' : i.no ? (i.r.cur + 1) + '번 칸이 비어 있어요' : (i.r.cur + 1) + ' ' + i.r.goals[i.r.cur].t;
function cwRow(i) {
  const dn = CW.f === 'day' && cwDayNew(i.m.id);
  const { m, r } = i, go = !i.done && !i.no, q = CW.f === 'ask' ? i.req[0] : null, qd = q && crmDays(new Date(q.created_at).getTime());
  return '<div class="cw-row' + (CW.sel === m.id ? ' on' : '') + '" data-cw-sel="' + cwx(m.id) + '"><span class="av">' + cwx(m.name[0]) + '</span>'
    + '<div class="who"><b>' + cwx(m.name) + '</b><div class="tags">' + (i.fresh ? '<em class="new">' + (m.joinDays ? m.joinDays + '일 전 가입' : '오늘 가입') + '</em>' : '') + (i.tags.slice(0, 2).map(t => '<em class="' + (t.hot ? 'hot' : t.k) + '">' + cwx(t.t) + '</em>').join('') || '<em class="fine">잘 가고 있어요</em>') + '</div></div>'
    + (q ? '<div class="mid ask"><p><b>' + cwx(q.note || '남긴 말 없이 스윙만 보냈어요') + '</b></p><span>' + (qd ? qd + '일째 기다림' : '오늘 옴') + (i.req.length > 1 ? ' · 요청 ' + i.req.length + '개' : '') + '</span></div><div class="act"><button type="button" class="go wide" data-cw-swing="' + cwx(m.id) + '">답하러 가기</button></div></div>'
    : dn && dn.length ? '<div class="mid ask"><p><b>' + cwx(cwDayT(dn[0])) + '</b></p><span>' + cwx(dn[0].memo || '') + (dn.length > 1 ? ' · 새 일정 ' + dn.length + '개' : '') + '</span></div><div class="act"><button type="button" class="go wide" data-cw-sel="' + cwx(m.id) + '">보고 답하기</button></div></div>'
    : '<div class="mid"><p><b>' + cwx(cwNow(i)) + '</b>' + (go ? '<span>' + rdMd(rdLand(r)) + '까지</span>' : '') + '</p>' + cwTrack(r) + '</div>'
    + '<div class="act">' + (go ? '<button type="button" data-cw-step="' + cwx(m.id) + '"' + (rdStep(r) >= RD_P ? ' disabled' : '') + '>한 걸음</button><button type="button" class="go" data-cw-pass="' + cwx(m.id) + '">통과</button>' : '<button type="button" class="wide" data-cw-sel="' + cwx(m.id) + '">목표 정하기</button>') + '</div></div>');
}
const cwListIn = all => { const l = cwShown(all); return l.map(cwRow).join('') || '<p class="cw-none">' + (CW.q ? '그 이름의 회원이 없어요' : CW.f === 'new' ? '최근 2주 안에 가입한 회원이 없어요' : CW.f === 'ask' ? '답을 기다리는 요청이 없어요' : CW.f === 'day' ? '새로 적은 일정이 없어요' : '여기 해당하는 회원이 없어요') + '</p>'; };
const cwChipsIn = all => CW_F.filter(([k]) => k !== 'day' || cwLive()).map(([k, n]) => '<button type="button" data-cw-f="' + k + '" aria-pressed="' + (CW.f === k) + '">' + n + ' <b>' + all.filter(i => cwHit(i, k)).length + '</b></button>').join('');

/* 지금 목표 · 보내기 */
function cwActIn(i) {
  const { m, r } = i, g = r.goals[r.cur], st = rdStep(r), pend = cwPend(m.id).length;
  if (i.done || i.no) return '<b class="cur">' + cwx(cwNow(i)) + '</b><p>' + (i.done ? '목표를 모두 마친 회원이에요.' : '아래에 목표를 적으면 오늘부터 걷기 시작해요. 회원에게는 「아직 목표가 설정되지 않았어요」로 보입니다.') + '</p>'
    + (r.cur ? '<div class="btns one"><button type="button" data-cw-undo1="' + cwx(m.id) + '">한 걸음 뒤로</button></div>' : '');
  const fast = rdPlan(r) - rdToday();
  return '<span class="lab">지금 목표</span><b class="cur">' + cwx(g.t) + '</b><div class="steps">' + Array.from({ length: RD_S }, (_, k) => '<i' + (k < st ? ' class="on"' : '') + '></i>').join('') + '</div>'
    + '<p>그냥 두면 <b>' + cwDate(rdLand(r)) + '</b>에 저절로 다음 목표로 넘어가요.' + (fast > 0 ? ' 지금 통과시키면 <b>' + fast + '일 빨라요.</b>' : '') + '</p>'
    + (pend ? '<p class="pend">안 본 스윙이 ' + pend + '개 있어요 <button type="button" data-cw-swing="' + cwx(m.id) + '">보러 가기 ›</button></p>' : '')
    + '<div class="btns"><button type="button" class="go" data-cw-pass="' + cwx(m.id) + '">통과 승인</button><button type="button" data-cw-step="' + cwx(m.id) + '"' + (st >= RD_P ? ' disabled' : '') + '>한 걸음 앞으로</button><button type="button" data-cw-undo1="' + cwx(m.id) + '"' + (!r.cur && !st ? ' disabled' : '') + '>한 걸음 뒤로</button></div>';
}
const cwEnd = (r, i) => !r.goals[i].t || i < r.cur || r.goals.slice(r.cur, i).some(g => !g.t) ? '' : rdMd(rdEnd(r, i)) + '까지';
function cwGoalsIn(r) {
  return r.goals.map((g, i) => i < r.cur
    ? '<div class="cw-g ok"><i>✓</i><div><b>' + cwx(g.t || '이름 없음') + '</b><span>' + (g.pass ? rdMd(g.pass.on) + (g.pass.auto ? ' 지나옴' : ' 통과') + (rdEarly(g.pass) ? ' · ' + rdEarly(g.pass) : '') : '통과') + '</span></div></div>'
    : '<div class="cw-g' + (i === r.cur ? ' on' : '') + (g.t ? '' : ' no') + '" data-cw-g="' + i + '"><i>' + (i + 1) + '</i><div><div class="gt"><input data-cw-k="t" value="' + cwx(g.t) + '" maxlength="14" list="cw-names" placeholder="아직 안 정함" aria-label="' + (i + 1) + '번 목표">'
      + '<select data-cw-k="d" aria-label="' + (i + 1) + '번 목표 기간">' + (cwDays.includes(g.d) ? cwDays : cwDays.concat(g.d)).map(d => '<option value="' + d + '"' + (d === g.d ? ' selected' : '') + '>' + rdSpan(d) + '</option>').join('') + '</select>'
      + '<span class="ends" data-cw-end="' + i + '">' + cwEnd(r, i) + '</span>'
      + '<button type="button" class="up" data-cw-up="' + i + '" title="위 칸과 바꾸기" aria-label="' + (i + 1) + '번 목표를 위로"' + (i > r.cur + 1 && g.t ? '' : ' disabled') + '>↑</button></div>'
      + '<input class="memo" data-cw-k="memo" value="' + cwx(g.memo) + '" maxlength="30" placeholder="회원에게 보일 한 줄 (안 적어도 돼요)" aria-label="' + (i + 1) + '번 목표 설명"></div></div>').join('');
}
const cwFieldsIn = r => r.fields.map((f, i) => '<div class="cw-f" data-cw-fd="' + i + '"><input type="date" data-cw-k="on" value="' + cwIso(f.on) + '" aria-label="필드 날짜"><input data-cw-k="at" value="' + cwx(f.at) + '" maxlength="10" placeholder="예) 첫 라운드" aria-label="필드 이름"><button type="button" data-cw-fx="' + i + '" aria-label="필드 날짜 지우기">×</button></div>').join('')
  + (r.fields.length < 3 ? '<button type="button" class="cw-add" data-cw-fa>필드 날짜 추가</button>' : '');
function cwLogIn(r) {
  const out = [];
  if (r.made) out.push([r.made, '목표를 정했어요']);
  r.says.forEach(s => { if (!s.mv) out.push([s.on, '“' + s.t + '”']); });
  r.moves.forEach(v => out.push([v.on, (v.sw ? '스윙 확인 · ' : '') + rdN(v.n || 1) + ' 앞으로' + (v.t ? ' · “' + v.t + '”' : '')]));
  r.goals.forEach(g => { if (g.pass) out.push([g.pass.on, '「' + g.t + '」 ' + (g.pass.auto ? '기간이 다 돼 넘어감' : '통과') + (rdEarly(g.pass) ? ' · ' + rdEarly(g.pass) : '')]); });
  return out.map((o, i) => [o, i]).sort((a, b) => b[0][0] - a[0][0] || b[1] - a[1]).slice(0, 10).map(([o]) => '<div><time>' + rdAgo(o[0]) + '</time><span>' + cwx(o[1]) + '</span></div>').join('') || '<p>아직 없어요</p>';
}
function cwDetailIn(i) {
  const { m, r } = i, others = cwRoster().filter(x => x.id !== m.id && rdHas(cwGet(x.id)));
  return '<header>' + (S.view === 'mo' ? '<button type="button" class="bk" data-cw-close aria-label="목록으로">‹</button>' : '') + '<div><b>' + cwx(m.name) + '</b><span>' + cwx([m.real, m.joinDays != null ? '가입 ' + m.joinDays + '일째' : '', '스윙 ' + m.n].filter(Boolean).join(' · ')) + '</span></div>'
    + (m.n ? '<button type="button" data-cw-swing="' + cwx(m.id) + '">스윙 보기</button>' : '') + '<button type="button" data-cw-next>다음 사람 ›</button></header>'
    + '<div class="cw-act" data-cw-act>' + cwActIn(i) + '</div>'
    + '<div data-cw-days>' + cwDaysIn(m.id) + '</div>'
    + '<section><h3>한 줄 남기기</h3><div class="cw-say"><input data-cw-say value="' + cwx(CW.say[m.id] || '') + '" maxlength="60" placeholder="예) 오늘 톱 자세 좋았어요. 이대로 10번만 더" aria-label="회원에게 남길 한 줄"><button type="button" data-cw-send>남기기</button></div></section>'
    + '<section><h3>목표 일곱 칸<span class="cw-stat" data-cw-stat></span></h3><p>두세 칸만 적어도 돼요. 기간이 지나면 다음 칸으로 저절로 넘어갑니다.</p>'
    + '<select class="cw-set" data-cw-set aria-label="목표 묶음 넣기"><option value="">목표 묶음 가져오기…</option><optgroup label="자주 쓰는 묶음">' + CW_SETS.map((s, k) => '<option value="s' + k + '">' + s[0] + ' (' + s[1].map(g => g[0]).join(' → ') + ')</option>').join('') + '</optgroup>'
    + (others.length ? '<optgroup label="다른 회원 목표 그대로">' + others.map(o => '<option value="m' + cwx(o.id) + '">' + cwx(o.name) + ' (' + cwx(cwGet(o.id).goals.filter(g => g.t).map(g => g.t).join(' → ')) + ')</option>').join('') + '</optgroup>' : '') + '</select>'
    + '<div data-cw-goals>' + cwGoalsIn(r) + '</div></section>'
    + '<section><h3>필드 나가는 날</h3><div data-cw-fields>' + cwFieldsIn(r) + '</div></section>'
    + '<section><h3>챙긴 기록</h3><div class="cw-log" data-cw-log>' + cwLogIn(r) + '</div></section>';
}
/* 목표 이름 자동완성 — 회원들에게 이미 쓴 것이 먼저 */
function cwKnown() {
  const by = {}; CW_SETS.forEach(s => s[1].forEach(([t, memo, d]) => { by[t] = { memo, d }; }));
  Object.values(CW.map).forEach(r => r.goals.forEach(g => { if (g.t && (g.memo || !by[g.t])) by[g.t] = { memo: g.memo, d: g.d }; })); return by;
}
const cwWaitBox = t => '<div class="cw-wait">' + t + '</div>';
function cwSetup() {
  return '<div class="cw-wait"><div class="cw-setup"><b>한 번만 해두면 됩니다</b><p>회원들 목표' + (cwLive() ? '와 일정을' : '를') + ' 담을 자리를 만들고, 회원이 자기 계정을 프로로 바꾸지 못하게 막습니다. 아래를 복사해서 Supabase 의 SQL Editor 에 붙여넣고 실행한 뒤 「다시 불러오기」를 눌러주세요.</p>'
    + '<textarea readonly aria-label="붙여넣을 내용">' + cwx(typeof ROAD_SQL === 'undefined' ? '' : ROAD_SQL) + '</textarea><div><button type="button" class="go" data-cw-copy>복사하기</button><button type="button" data-cw-reload>다시 불러오기</button></div></div></div>';
}
function cwPage() {
  if (!IN.ready) { inLoad(); return cwWaitBox('회원 명부를 불러오는 중…'); }
  if (IN.err || !IN.pro) return pageInbox();                     // 연결 오류 · 프로 표시 안내는 도착함 것을 그대로 쓴다
  if (!CW.ready) { cwLoad(); return cwWaitBox('회원 코스를 불러오는 중…'); }
  if (CW.missing) return cwSetup();
  if (CW.err) return cwWaitBox('코스를 불러오지 못했어요<br><small>' + cwx(CW.err) + '</small><br><button type="button" data-cw-reload>다시 시도</button>');
  const all = cwAll(), mo = S.view === 'mo'; if (!all.length) return cwWaitBox('아직 회원이 없어요');
  let i = all.find(x => x.m.id === CW.sel); if (!i && !mo) { i = cwShown(all)[0] || all[0]; CW.sel = i.m.id; }
  const names = '<datalist id="cw-names">' + Object.keys(cwKnown()).map(t => '<option value="' + cwx(t) + '">').join('') + '</datalist>';
  const side = i ? '<aside class="cw-side" data-cw-side>' + cwDetailIn(i) + '</aside>' : '';
  if (mo && CW.open && i) return '<div class="cw mo">' + side + names + '</div>';
  const n = all.filter(x => x.todo).length;
  return '<div class="cw' + (mo ? ' mo' : '') + '"><div class="cw-main">' + cwFresh() + '<div class="cw-head"><div><h2>' + (n ? '챙길 회원 ' + n + '명' : '챙길 회원이 없어요') + '</h2><span>전체 ' + all.length + '명</span></div>'
    + '<input type="search" data-cw-q value="' + cwx(CW.q) + '" placeholder="이름으로 찾기" aria-label="회원 이름으로 찾기"><button type="button" data-cw-reload>새로고침</button></div>'
    + (cwLive() ? '' : '<p class="cw-note">회원 앱에는 아직 안 보여요. 미리 채워 두는 중이고, 기간은 목표를 적은 날부터 흘러가요.</p>') + '<div class="cw-chips" data-cw-chips>' + cwChipsIn(all) + '</div><div class="cw-list" data-cw-list>' + cwListIn(all) + '</div></div>' + (mo ? '' : side) + names + '</div>';
}

/* 도착함 — 스윙을 보고 답한 자리에서 바로 보낸다 */
function cwInboxBox(id) {
  if (!cwOn() || !CW.ready || CW.err) return '';
  const m = cwRoster().find(x => x.id === id); if (!m) return '';
  const i = cwInfo(m), go = !i.done && !i.no;
  return '<div class="cw-ib" data-cw-ib="' + cwx(id) + '"><div><span>나의 코스</span><b>' + cwx(cwNow(i)) + '</b>' + (go ? '<small>' + rdStep(i.r) + '/' + RD_S + '걸음 · ' + rdMd(rdLand(i.r)) + '까지</small>' : '') + '</div>'
    + (go ? '<button type="button" data-cw-step="' + cwx(id) + '"' + (rdStep(i.r) >= RD_P ? ' disabled' : '') + '>한 걸음</button><button type="button" class="go" data-cw-pass="' + cwx(id) + '">통과</button>' : '') + '<button type="button" data-cw-open="' + cwx(id) + '">' + (go ? '목표 보기' : '목표 정하기') + '</button></div>';
}

/* 바뀐 데만 다시 그린다 — 통째로 그리면 쓰던 칸을 잃는다 */
function cwPatch(form) {
  const put = (s, h) => { const e = document.querySelector(s); if (e) e.innerHTML = h; };
  document.querySelectorAll('[data-cw-ib]').forEach(e => { e.outerHTML = cwInboxBox(e.dataset.cwIb); });
  if (S.nav !== 'road' || !CW.ready || CW.err) return;
  const all = cwAll(), i = all.find(x => x.m.id === CW.sel);
  put('[data-cw-list]', cwListIn(all)); put('[data-cw-chips]', cwChipsIn(all));
  if (!i) return;
  if (form) { put('[data-cw-side]', cwDetailIn(i)); cwStat(); return; }
  put('[data-cw-act]', cwActIn(i)); put('[data-cw-log]', cwLogIn(i.r));
  document.querySelectorAll('[data-cw-end]').forEach(e => { e.textContent = cwEnd(i.r, +e.dataset.cwEnd); });
  document.querySelectorAll('[data-cw-g]').forEach(e => { const k = +e.dataset.cwG, g = i.r.goals[k], up = e.querySelector('[data-cw-up]'); e.classList.toggle('no', !g.t); if (up) up.disabled = !(k > i.r.cur + 1 && g.t); });
}

/* ── 하는 일 ── */
const cwName = id => { const m = cwRoster().find(x => x.id === id); return m ? m.name : '회원'; };
/* 되돌리기 — 회원에게 바로 뜨는 일이라 잘못 눌렀을 때 물릴 수 있어야 한다 */
function cwUndoBar(id, was, text) {
  let b = document.getElementById('cwundo'); if (!b) { b = document.createElement('div'); b.id = 'cwundo'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
  CW.undo = { id, was }; b.innerHTML = '<span></span><button type="button" data-cw-revert>되돌리기</button>'; b.firstChild.textContent = text; b.classList.add('on');
  clearTimeout(CW.undoT); CW.undoT = setTimeout(cwUndoOff, 9000);
}
function cwUndoOff() { CW.undo = null; clearTimeout(CW.undoT); const b = document.getElementById('cwundo'); if (b) b.classList.remove('on'); }
function cwDo(id, o) {
  const r = cwGet(id), was = JSON.stringify(r), pend = cwPend(id);
  const res = rdMove(r, o.n || 1, { all: o.all, t: o.t, sw: o.sw || (o.stamp && pend.length) }); if (!res) return;
  if (o.stamp) pend.forEach(s => { s.seen_at = new Date().toISOString(); NS.seen(s.id).catch(() => { s.seen_at = null; toast('확인 알림을 못 보냈어요'); cwPatch(); }); });
  if (o.t) CW.say[id] = '';
  cwSave(id); cwPatch(true);
  cwUndoBar(id, was, cwName(id) + '님 ' + (res.pass ? '「' + res.pass.t + '」 통과' + (rdEarly(res.pass.pass) ? ' · ' + rdEarly(res.pass.pass) : '') : rdN(res.n) + ' 앞으로'));
}
/* 물어보고 보내기 — 통과는 늘, 한 걸음은 안 본 스윙이 있을 때만 묻는다 */
function cwAsk(id, all) {
  const r = cwGet(id), g = r.goals[r.cur], nx = r.goals[r.cur + 1], pend = cwPend(id).length, fast = rdPlan(r) - rdToday(); if (!g || !g.t) return;
  const old = document.getElementById('askcw'); if (old) old.remove();
  const box = document.createElement('div'); box.id = 'askcw';
  box.innerHTML = '<form class="as-card" role="dialog" aria-label="앞으로 보내기"><span class="as-t">' + cwx(cwName(id)) + '님 ' + (all ? '「' + cwx(g.t) + '」 통과시킬까요?' : '한 걸음 보낼까요?') + '</span>'
    + '<p class="as-p">' + (all ? (fast > 0 ? (cwLive() ? '회원 화면에 <b>예상보다 ' + fast + '일 빨리 왔어요</b>가 뜹니다. ' : '예상보다 <b>' + fast + '일 빨라요.</b> ') : '') + (!nx ? '마지막 목표예요.' : nx.t ? '다음 목표 「' + cwx(nx.t) + '」는 오늘부터 시작해요.' : '<b>다음 칸이 비어 있어요.</b> 회원은 거기서 기다리게 됩니다.') : (cwLive() ? '회원 화면에서 바로 한 걸음 나아갑니다.' : '한 걸음 앞으로 보냅니다.')) + '</p>'
    + '<input name="t" maxlength="60" value="' + cwx(CW.say[id] || '') + '" placeholder="같이 남길 한 줄 (안 적어도 돼요)" aria-label="같이 남길 한 줄">'
    + (pend ? '<label><input type="checkbox" name="stamp" checked> 안 본 스윙 ' + pend + '개도 「확인했어요」로 알리기</label>' : '')
    + '<button class="as-go" type="submit">' + (all ? '통과시키기' : '한 걸음 보내기') + '</button><button class="as-alt" type="button" data-no>취소</button></form>';
  const from = document.activeElement, shut = () => { box.remove(); removeEventListener('keydown', esc1); if (from && from.isConnected) from.focus(); }, esc1 = e => { if (e.key === 'Escape') shut(); };
  addEventListener('keydown', esc1);
  box.addEventListener('click', e => { if (e.target === box || e.target.closest('[data-no]')) shut(); });
  box.addEventListener('submit', e => { e.preventDefault(); const f = e.target; shut(); cwDo(id, { all, t: f.t.value.trim(), stamp: !!(f.stamp && f.stamp.checked) }); });
  document.body.appendChild(box); requestAnimationFrame(() => box.classList.add('on')); box.querySelector('.as-go').focus();
}
/* 묶음 넣기 — 지금 칸부터 처음 나오는 빈 칸에 차례로 */
function cwFill(id, v) {
  const r = cwGet(id), was = JSON.stringify(r), src = v[0] === 's' ? CW_SETS[+v.slice(1)][1].map(([t, memo, d]) => ({ t, memo, d })) : cwGet(v.slice(1)).goals.filter(g => g.t); let n = 0;
  src.forEach(g => { const i = r.goals.findIndex((q, k) => k >= r.cur && !q.t); if (i < 0) return; r.goals[i].memo = g.memo || ''; r.goals[i].d = g.d; rdSetGoal(r, i, g.t); n++; });
  if (!n) return toast('빈 칸이 없어요');
  cwSave(id); cwPatch(true); cwUndoBar(id, was, '목표 ' + n + '개를 넣었어요' + (n < src.length ? ' · 칸이 모자라 ' + (src.length - n) + '개는 못 넣었어요' : ''));
}
function cwGoTo(id) { S.bell = false; CW.sel = id; CW.open = true; if (S.nav !== 'road') { S.back.push({ nav: S.nav, card: S.card, mtab: S.mtab }); S.nav = 'road'; } render(); const e = document.querySelector('[data-cw-side]'); if (e) e.scrollTop = 0; }
function cwSay(id) { const el = document.querySelector('[data-cw-say]'), t = (CW.say[id] || '').trim(); if (!t) return el && el.focus();
  const r = cwGet(id), was = JSON.stringify(r); r.says.push({ on: rdToday(), t }); CW.say[id] = ''; if (el) el.value = ''; cwSave(id); cwPatch(); cwUndoBar(id, was, cwName(id) + '님에게 남겼어요'); }

document.addEventListener('click', e => {
  const t = e.target; if (!cwOn() || !t.closest) return; const at = k => { const x = t.closest('[data-cw-' + k + ']'); return x && !x.disabled ? x : null; }, d = k => at(k).dataset['cw' + k[0].toUpperCase() + k.slice(1)]; let r;
  if (at('step')) { const id = d('step'); if (cwPend(id).length) return cwAsk(id, false); return cwDo(id, { n: 1, sw: S.nav === 'inbox', t: S.nav === 'road' && id === CW.sel ? (CW.say[id] || '').trim() : '' }); }
  if (at('pass')) return cwAsk(d('pass'), true);
  if (at('undo1')) { const id = d('undo1'), was = JSON.stringify(r = cwGet(id)); rdUndoStep(r); cwSave(id); cwPatch(true); return cwUndoBar(id, was, cwName(id) + '님 한 걸음 뒤로'); }
  if (at('revert')) { const u = CW.undo; cwUndoOff(); if (!u) return; CW.map[u.id] = JSON.parse(u.was); cwSave(u.id); cwPatch(true); return toast('되돌렸어요'); }
  if (at('swing')) { const s = cwReq(d('swing'))[0] || IN.list.find(x => x.owner === d('swing') && !(x.comments || []).length) || IN.list.find(x => x.owner === d('swing')); if (!s) return; IN.sel = s.id; S.back.push({ nav: S.nav, card: S.card, mtab: S.mtab }); S.nav = 'inbox'; return render(); }
  if (at('ask')) { IN.sel = d('ask'); S.bell = false; if (S.nav !== 'inbox') { S.back.push({ nav: S.nav, card: S.card, mtab: S.mtab }); S.nav = 'inbox'; } return render(); }
  if (at('dok')) return cwDayOk(d('dok'));
  if (at('dq')) { const e = at('dq'), id = d('dq'), i = document.querySelector('[data-cw-dsay="' + id + '"]'); CW.dSay[id] = i.value = CW_DSAY[+e.dataset.i]; document.querySelector('[data-cw-dok="' + id + '"]').textContent = '보내기'; return i.focus(); }
  if (at('dfix')) { const id = d('dfix'); CW.dFix[id] = true; CW.dSay[id] = CW.days.find(q => q.id === id).reply; cwDayPaint(); return document.querySelector('[data-cw-dsay="' + id + '"]').focus(); }
  if (at('open')) return cwGoTo(d('open'));
  if (at('close')) { CW.open = false; return render(); }
  if (at('next')) { const l = cwShown(cwAll()), k = l.findIndex(i => i.m.id === CW.sel); if (!l.length) return; return cwGoTo(l[(k + 1) % l.length].m.id); }
  if (at('retry')) return Object.keys(CW.bad).filter(k => CW.bad[k]).forEach(cwFlush);
  if (at('reload')) { CW.ready = false; CW.ord = null; IN.ready = false; cwLoad(true); return inLoad(true); }
  if (at('copy')) { const a = document.querySelector('.cw-setup textarea'); a.select(); return (navigator.clipboard ? navigator.clipboard.writeText(a.value) : Promise.reject()).catch(() => document.execCommand('copy')).then(() => toast('복사했어요')); }
  if (at('f')) { CW.f = d('f'); CW.ord = null; return cwPatch(); }
  if (at('send')) return cwSay(CW.sel);
  if (at('fa')) { r = cwGet(CW.sel); r.fields.push({ on: rdToday() + 14, at: '' }); cwSave(CW.sel); return cwPatch(true); }
  if (at('fx')) { r = cwGet(CW.sel); const was = JSON.stringify(r); r.fields.splice(+d('fx'), 1); cwSave(CW.sel); cwPatch(true); return cwUndoBar(CW.sel, was, '필드 날짜를 지웠어요'); }
  if (at('up')) { r = cwGet(CW.sel); const i = +d('up'), g = r.goals; if (i > r.cur + 1) { [g[i - 1], g[i]] = [g[i], g[i - 1]]; cwSave(CW.sel); cwPatch(true); } return; }
  if (at('sel')) cwGoTo(d('sel'));
});
document.addEventListener('input', e => {
  const t = e.target, D = t.dataset; if (!D || !cwOn()) return;
  if (D.cwQ !== undefined) { CW.q = t.value.trim(); const all = cwAll(); document.querySelector('[data-cw-list]').innerHTML = cwListIn(all); return; }
  if (D.cwSay !== undefined) { CW.say[CW.sel] = t.value; return; }
  if (D.cwDsay !== undefined) { CW.dSay[D.cwDsay] = t.value; const b = document.querySelector('[data-cw-dok="' + D.cwDsay + '"]'); if (b) b.textContent = t.value.trim() || b.dataset.seen !== undefined ? '보내기' : '확인했어요'; return; }
  if (!D.cwK) return; const r = cwGet(CW.sel), g = t.closest('[data-cw-g]'), f = t.closest('[data-cw-fd]');
  if (g) { const i = +g.dataset.cwG; if (D.cwK === 't') rdSetGoal(r, i, t.value); else if (D.cwK === 'd') rdSetDays(r, i, t.value); else r.goals[i].memo = t.value; }
  if (f) { const x = r.fields[+f.dataset.cwFd]; if (D.cwK === 'on') { if (!t.value) return; x.on = cwUnIso(t.value); } else x.at = t.value; }
  if (CW.undo && CW.undo.id === CW.sel) cwUndoOff();             // 그 뒤에 고친 것까지 물리면 안 된다
  cwSave(CW.sel, 600); cwPatch();
});
document.addEventListener('change', e => {
  const t = e.target, D = t.dataset; if (!D || !cwOn()) return;
  if (D.cwSet !== undefined && t.value) return cwFill(CW.sel, t.value);
  /* 아는 이름을 골랐으면 설명과 기간도 따라온다 */
  const g = D.cwK === 't' && t.closest('[data-cw-g]'); if (!g) return; const r = cwGet(CW.sel), i = +g.dataset.cwG, q = r.goals[i]; if (!q.t || q.memo) return;
  const by = {}; CW_SETS.forEach(s => s[1].forEach(([n, memo, d]) => { by[n] = { memo, d }; })); Object.values(CW.map).forEach(m => m.goals.forEach(x => { if (x !== q && x.t && x.memo) by[x.t] = x; })); const k = by[q.t]; if (!k) return;
  q.memo = k.memo; rdSetDays(r, i, k.d); g.querySelector('[data-cw-k=memo]').value = q.memo; g.querySelector('[data-cw-k=d]').value = q.d; cwSave(CW.sel, 600); cwPatch();
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.target.dataset && e.target.dataset.cwSay !== undefined) cwSay(CW.sel);
  if (e.key === 'Enter' && !e.isComposing && e.target.dataset && e.target.dataset.cwDsay && e.target.value.trim()) cwDayOk(e.target.dataset.cwDsay); });

/* 켜져 있을 때만 메뉴에 한 칸 */
if (cwOn()) {
  NAV[0][1].splice(1, 0, ['road', '나의 코스', 'M12 15V3.5l6 2.6-6 2.6M4.5 17.5a7.5 3 0 1 0 15 0 7.5 3 0 1 0-15 0']);
  TILES.splice(1, 0, { k: 'road', t: '나의 코스', d: '회원별 목표 · 기간 · 통과 승인', tone: 'fb' });
}
/* 정기 피드백을 끄면 메뉴 · 대시보드 · 할 일에서 같이 빠진다 (shelf.js 의 fb) */
if (!FB_ON) [NAV[1][1], TILES, TODAY].forEach(l => { const i = l.findIndex(x => (x.k || x[0]) === 'fb'); if (i >= 0) l.splice(i, 1); });
/* render() 가 그린 뒤 부른다 */
/* 어느 화면에서 켜도 읽는다 — 종은 늘 떠 있는데 첫 화면(대시보드)에서만 안 읽어 새 일정이 안 떴다. 프로로 확인된 뒤에만 읽는다 */
function cwAfter() { if (!cwOn()) return; if (S.nav !== 'road' && IN.ready && !IN.err && IN.pro) cwLoad(); if (CW.nav !== S.nav) { if (S.nav === 'road' && CW.nav) { CW.ord = null; CW.nav = S.nav; cwPatch(); } CW.nav = S.nav; } cwStat(); }

document.head.insertAdjacentHTML('beforeend', `<style>
.cw,.cw *,.cw-ib,.cw-wait,.cw-fresh,.cw-fresh *{box-sizing:border-box}
.cw-fresh{margin-bottom:18px;border:1px solid rgba(192,57,43,.35);border-radius:14px;background:var(--ns-card);color:var(--ns-ink);overflow:hidden;word-break:keep-all}
[data-cw-fresh]:empty{display:none}.mobox .cw-fresh p{flex-basis:70%}.mobox .cw-fresh button{flex:1}
.cw-fresh h3{margin:0;padding:13px 16px 11px;font-size:15px;font-weight:700}.cw-fresh h3 b{color:var(--ns-danger)}
.cw-fresh>div{display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding:11px 16px;border-top:1px solid var(--ns-line)}
.cw-fresh em{flex:none;font-style:normal;font-weight:700;font-size:12px;color:#fff;background:var(--ns-danger);border-radius:7px;padding:3px 8px}
.cw-fresh p{flex:1 1 190px;min-width:0;margin:0;font-size:14px;line-height:1.5}.cw-fresh p span{display:block;font-size:12.5px;color:var(--ns-ink3)}
.cw-fresh button{font:inherit;cursor:pointer;min-height:40px;border:1px solid var(--ns-line);border-radius:10px;background:var(--ns-card);color:var(--ns-ink);font-weight:700;font-size:13px;padding:0 13px;white-space:nowrap}
.cw-fresh button.go{background:var(--ns-green);border-color:var(--ns-green);color:#fff}
.cw{flex:1;min-width:0;min-height:0;display:flex;background:var(--ns-bg);color:var(--ns-ink);font-size:14px;word-break:keep-all}
.cw button,.cw input,.cw select,.cw-ib button,.cw-wait button{font:inherit;color:inherit}
.cw button,.cw-ib button,.cw-wait button{cursor:pointer;min-height:40px;border:1px solid var(--ns-line);border-radius:10px;background:var(--ns-card);font-weight:700;font-size:13px;padding:0 13px;white-space:nowrap}
.cw button.go,.cw-ib button.go,.cw-wait button.go{background:var(--ns-green);border-color:var(--ns-green);color:#fff}
.cw button:disabled,.cw-ib button:disabled{opacity:.38;cursor:default}
.cw :focus-visible,.cw-ib :focus-visible,#askcw :focus-visible,#cwundo :focus-visible{outline:2px solid #C98A2B;outline-offset:1px}
.cw h2,.cw h3,.cw p{margin:0}
.cw-main{flex:1;min-width:0;overflow-y:auto;padding:22px 22px 40px}
.cw-head{display:flex;align-items:center;gap:10px;margin-bottom:14px}.cw-head>div{flex:1;min-width:0;display:flex;align-items:baseline;gap:9px}
.cw-head h2{font-size:22px;font-weight:700;letter-spacing:-.03em}.cw-head span{font-size:13px;color:var(--ns-ink3)}
.cw input,.cw select{min-width:0;height:40px;border:1px solid var(--ns-line);border-radius:10px;background:var(--ns-card);padding:0 11px;font-size:14px}
.cw input::placeholder{color:#8B8473}
.cw-head input{width:180px}
.cw-chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}
.cw .cw-chips button{min-height:36px;font-weight:600;color:var(--ns-ink2)}.cw-chips b{font-weight:800}
.cw .cw-chips [aria-pressed=true]{background:var(--ns-ink);border-color:var(--ns-ink);color:#fff}
.cw .cw-note{margin:0 0 12px;padding:10px 14px;border-radius:10px;background:var(--ns-sand);color:var(--ns-bronze);font-size:13px;font-weight:600;line-height:1.5}
.cw-list{background:var(--ns-card);border:1px solid var(--ns-line);border-radius:14px;overflow:hidden}
.cw-row{display:grid;grid-template-columns:36px minmax(120px,1fr) minmax(150px,1.35fr) 142px;gap:13px;align-items:center;padding:12px 14px;border-bottom:1px solid var(--ns-line);cursor:pointer}
.cw-row:last-child{border:0}.cw-row:hover{background:#FBF8F1}.cw-row.on{background:var(--ns-soft);box-shadow:inset 3px 0 0 var(--ns-green)}
.cw-row .av{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:var(--ns-green);color:#fff;font-size:14px;font-weight:700}
.cw-row .who{min-width:0}.cw-row .who>b{display:block;font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cw .tags{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}
.cw .tags em{font-style:normal;font-size:11.5px;font-weight:700;border-radius:6px;padding:2px 7px;white-space:nowrap;background:var(--ns-sand);color:var(--ns-bronze)}
.cw .tags .hot{background:var(--ns-danger);color:#fff}.cw .tags .new{background:var(--ns-ink);color:#fff}.cw .tags .soon{background:var(--ns-soft);color:var(--ns-green)}.cw .tags .field{background:#F9E7E3;color:#A83325}.cw .tags .fine{background:none;padding-left:0;font-weight:500;color:var(--ns-ink3)}
.cw-row .mid{min-width:0}.cw-row .mid p{display:flex;gap:8px;align-items:baseline;font-size:13px;margin-bottom:7px}.cw-row .mid b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}.cw-row .mid span{flex:none;margin-left:auto;font-size:12px;color:var(--ns-ink3)}
.cw-row .ask b{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;line-height:1.45}.cw-row .ask p{margin-bottom:3px}.cw-row .ask span{margin:0}
.cw-track{display:flex;gap:3px}.cw-track i{flex:1;height:7px;border-radius:9px;background:#EFEBE2;overflow:hidden}.cw-track .set{background:#CFC8B8}.cw-track .ok{background:var(--ns-green)}.cw-track .on{background:#BFD3C5}.cw-track u{display:block;height:100%;background:var(--ns-green)}
.cw-row .act{display:grid;grid-template-columns:1fr 1fr;gap:6px}.cw .cw-row .act button{padding:0}.cw-row .act .wide{grid-column:1/-1}
.cw-none{padding:36px 16px!important;text-align:center;color:var(--ns-ink3)}
.cw-side{flex:none;width:clamp(400px,36vw,500px);overflow-y:auto;background:var(--ns-card);border-left:1px solid var(--ns-line);padding:18px 20px 48px}
.cw-side header{display:flex;align-items:center;gap:7px;margin-bottom:14px}.cw-side header div{flex:1;min-width:0}.cw-side header b{display:block;font-size:19px;letter-spacing:-.03em}.cw-side header span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12.5px;color:var(--ns-ink3)}
.cw button.bk{border:0;background:none;font-size:26px;font-weight:400;padding:0;width:40px;min-height:44px}
.cw-act{background:var(--ns-soft);border-radius:14px;padding:15px 16px}.cw-act .lab{font-size:12px;font-weight:700;color:var(--ns-green)}.cw-act .cur{display:block;font-size:19px;letter-spacing:-.03em;line-height:1.4}
.cw-act p{font-size:13px;line-height:1.6;color:var(--ns-ink2)}.cw-act p b{color:var(--ns-ink)}
.cw-act .steps{display:flex;gap:4px;margin:9px 0 9px}.cw-act .steps i{flex:1;height:8px;border-radius:9px;background:#D5E2D8}.cw-act .steps .on{background:var(--ns-green)}
.cw .pend button{border:0;background:none;min-height:32px;padding:0 4px;color:var(--ns-danger)}
.cw-act .btns{display:grid;grid-template-columns:1.2fr 1fr 1fr;gap:7px;margin-top:12px}.cw-act .btns.one{grid-template-columns:auto;justify-content:start}.cw .cw-act .btns button{min-height:46px;padding:0 6px}
.cw section{margin-top:24px}.cw h3{display:flex;align-items:baseline;gap:8px;font-size:15px;font-weight:700;margin-bottom:8px}.cw section>p{font-size:12.5px;color:var(--ns-ink3);margin:-3px 0 9px}
.cw-stat{margin-left:auto;font-size:12px;font-weight:500;color:var(--ns-ink3)}.cw-stat.bad{color:var(--ns-danger);font-weight:700}.cw .cw-stat button{min-height:30px;margin-left:5px}
.cw-say{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:7px}
.cw-d{display:grid;grid-template-columns:50px minmax(0,1fr);gap:11px;padding:12px 0;border-top:1px solid var(--ns-line)}.cw-d.new{margin:0 -12px;padding:12px;border:0;border-radius:12px;background:#FBF1E0}.cw-d.new+.cw-d.new{margin-top:7px}
.cw-d>b{align-self:start;padding:4px 0;border-radius:7px;text-align:center;font-size:12.5px;background:var(--ns-sand);color:var(--ns-ink2)}.cw-d.new>b{background:var(--ns-danger);color:#fff}
.cw-d strong{display:block;font-size:14.5px;line-height:1.7}.cw-d p{font-size:13px;line-height:1.6;color:var(--ns-ink2);overflow-wrap:anywhere}.cw-d .cw-say{margin-top:8px}
.cw-d .quick{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}.cw .cw-d .quick button{min-height:34px;padding:0 10px;font-size:12px;font-weight:500;background:none;white-space:normal;text-align:left}
.cw .cw-d .said button{border:0;background:none;min-height:30px;padding:0 5px;font-size:12.5px;color:var(--ns-green)}
.cw select.cw-set{width:100%;font-weight:600;color:var(--ns-green);margin-bottom:6px}
.cw-g{display:grid;grid-template-columns:28px minmax(0,1fr);gap:10px;padding:10px 0;border-top:1px solid var(--ns-line)}
.cw-g>i{width:28px;height:28px;margin-top:6px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:12.5px;font-weight:700;background:var(--ns-sand);color:var(--ns-ink2)}
.cw-g.on>i{background:var(--ns-green);color:#fff}.cw-g.ok{padding:7px 0}.cw-g.ok>i{margin:0;background:none;color:var(--ns-green)}.cw-g.ok>div{display:flex;align-items:center;gap:8px;font-size:13.5px}.cw-g.ok span{margin-left:auto;font-size:12.5px;color:var(--ns-ink3)}
.cw-g .gt{display:grid;grid-template-columns:minmax(0,1fr) 84px 62px 34px;gap:6px;align-items:center}.cw-g .gt input{font-weight:700}.cw-g select{padding:0 6px}.cw-g .ends{font-size:12px;color:var(--ns-ink3);text-align:right;white-space:nowrap}
.cw-g.no .gt select,.cw-g.no .memo,.cw-g.no .ends{display:none}.cw-g.no .gt{grid-template-columns:minmax(0,1fr) 34px}
.cw .cw-g .up{border:0;background:none;padding:0;min-height:40px;font-size:15px;color:var(--ns-ink3)}.cw .cw-g .up:disabled{visibility:hidden}
.cw-g .memo{width:100%;margin-top:6px;height:36px;font-size:13px;color:var(--ns-ink2);background:transparent}
.cw-f{display:grid;grid-template-columns:148px minmax(0,1fr) 40px;gap:7px;margin-bottom:7px}.cw .cw-f button{border:0;background:none;padding:0;font-size:20px;font-weight:400;color:var(--ns-ink3)}.cw .cw-add{width:100%}
.cw-log>div{display:flex;gap:12px;padding:6px 0;font-size:13px;line-height:1.55}.cw-log time{flex:none;width:52px;color:var(--ns-ink3)}.cw-log span{min-width:0}
.cw-wait{flex:1;display:grid;place-content:center;justify-items:center;gap:12px;padding:30px;text-align:center;line-height:1.7;font-size:14px;color:var(--ns-ink3);background:var(--ns-bg);word-break:keep-all}
.cw-setup{max-width:560px;text-align:left;color:var(--ns-ink2)}.cw-setup b{font-size:19px;color:var(--ns-ink)}.cw-setup p{margin:8px 0 14px}.cw-setup textarea{width:100%;height:190px;border:0;border-radius:12px;background:#1D2420;color:#DCE7DE;padding:14px;font:12px/1.6 ui-monospace,Menlo,monospace}.cw-setup div{display:flex;gap:8px;margin-top:10px}
.cw-ib{display:flex;flex-wrap:wrap;align-items:center;gap:7px;padding:12px 14px;border-radius:12px;background:var(--ns-soft);word-break:keep-all}.cw-ib>div{flex:1 1 100%;min-width:0}.cw-ib span,.cw-ib small{display:block;font-size:11.5px;color:var(--ns-ink3)}.cw-ib span{font-weight:700;color:var(--ns-green)}.cw-ib b{font-size:14px;color:var(--ns-ink)}
#askcw{position:fixed;inset:0;z-index:250;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(20,24,22,0);transition:background .18s;word-break:keep-all}#askcw.on{background:rgba(20,24,22,.6)}#askcw.on .as-card{transform:none}
#askcw input[name=t]{width:100%;height:44px;border:1px solid var(--ns-line);border-radius:10px;padding:0 12px;font:inherit;font-size:14px;background:var(--ns-bg);color:var(--ns-ink)}#askcw label{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--ns-ink2);min-height:32px;cursor:pointer}#askcw [type=checkbox]{width:17px;height:17px;accent-color:var(--ns-green)}
#cwundo{position:fixed;left:50%;bottom:84px;z-index:240;display:flex;align-items:center;gap:14px;max-width:calc(100vw - 24px);padding:8px 8px 8px 18px;border-radius:12px;background:#1F2A22;color:#EDEDE8;font-size:13.5px;font-weight:600;transform:translate(-50%,16px);opacity:0;visibility:hidden;transition:opacity .18s,transform .18s}#cwundo.on{opacity:1;visibility:visible;transform:translate(-50%,0)}
#cwundo button{flex:none;min-height:38px;border:0;border-radius:9px;padding:0 13px;background:rgba(237,237,232,.16);color:#fff;font:inherit;font-weight:700;cursor:pointer}
@media(max-width:1240px){.cw:not(.mo) .cw-row{grid-template-columns:36px minmax(0,1fr) 142px}.cw:not(.mo) .mid{grid-column:2/-1;grid-row:2}}
@media(max-width:980px){.cw-side{width:400px}.cw:not(.mo) .cw-row{grid-template-columns:36px minmax(0,1fr)}.cw:not(.mo) .act{grid-column:2}.cw:not(.mo) .cw-head input{width:110px}}
.cw.mo .cw-main{padding:14px 12px 24px}.cw.mo .cw-head{flex-wrap:wrap}.cw.mo .cw-head input{order:3;width:100%}
.cw.mo .cw-chips{flex-wrap:nowrap;overflow-x:auto;margin-inline:-12px;padding-inline:12px;scrollbar-width:none}
.cw.mo .cw-row{grid-template-columns:36px minmax(0,1fr);row-gap:10px}.cw.mo .mid,.cw.mo .act{grid-column:1/-1}.cw.mo .cw-row .act button{min-height:44px}
.cw.mo input,.cw.mo select{font-size:16px;height:44px}.cw.mo .cw-side{width:100%;border:0;padding:12px 14px 40px}.cw.mo .cw-g .gt{grid-template-columns:minmax(0,1fr) 88px 34px}.cw.mo .cw-g .ends{grid-column:1/-1;grid-row:2;text-align:left}.cw.mo .cw-g.no .gt{grid-template-columns:minmax(0,1fr) 34px}.cw.mo .cw-f{grid-template-columns:142px minmax(0,1fr) 40px}
</style>`);
