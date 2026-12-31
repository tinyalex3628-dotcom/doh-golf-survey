{
document.documentElement.classList.remove('ns-boot');
document.querySelector('.wrap').insertAdjacentHTML('beforeend', `<section class="ctl" data-for="ls">
  <h2>레슨기록 시안</h2>
  <p class="lead">폰은 회원이 보는 앱입니다. 콘솔에서 「보내기」를 누르면 그 레슨이 날짜로 여기 올라옵니다. 폰에서 눌러 보세요.</p>
  <h3>다른 모습도 보기</h3>
  <div class="pick" id="p-ls"><button data-v="many" aria-pressed="true">레슨 네 번</button><button data-v="one">첫 레슨</button><button data-v="none">아직 없음</button></div>
  <p class="foot">레슨 내용은 지어낸 예시입니다. 실제 앱에는 아직 없습니다. <button id="p-road">나의 코스 조종판 열기</button></p>
</section><section class="ctl" data-for="rd">
  <h2>프로님 조종판</h2>
  <p class="lead">폰은 회원이 보는 앱입니다. 폰에서 뗏목 위 프로님을 누르면 목표와 답변이 나옵니다.</p>
  <div id="p-days"></div>
  <button class="open" id="p-open"></button>
  <div class="row"><button id="p-one">한 걸음 앞으로</button><button id="p-two">두 걸음</button><button id="p-back">한 걸음 뒤로</button></div>
  <p class="when" id="p-in"></p>
  <h3>회원에게 남길 한 줄</h3><p>적어두고 위 버튼을 누르면 같이 갑니다. 말만 남겨도 됩니다.</p>
  <div class="say"><input id="p-say" maxlength="60" aria-label="회원에게 남길 한 줄" placeholder="예) 오늘 톱 자세 좋았어요. 이대로 10번만 더"><button id="p-send">남기기</button></div>
  <h3>회원</h3><p>사람마다 목표와 날짜가 다릅니다. 셋 다 예시예요.</p>
  <div class="pick" id="p-who"></div>
  <h3>큰 징검다리 7개</h3><p>기간이 지나면 다음 목표로 알아서 넘어갑니다. 그 전에 좋아지면 승인해서 빨리 보내주세요. 모르는 칸은 비워두세요.</p>
  <div id="p-goals"></div>
  <h3>필드 나가는 날</h3><p>길옆에 깃발로 서고, 날이 갈수록 가까워집니다.</p>
  <div id="p-fields"></div><button class="add" id="p-addf">필드 날짜 추가</button>
  <h3>날짜 넘겨보기</h3><p id="p-when"></p>
  <div class="row"><button id="p-d1">하루 뒤</button><button id="p-d7">일주일 뒤</button><button id="p-d30">한 달 뒤</button></div>
  <p class="foot">시안입니다. 여기서 바꾼 것은 이 기기에만 남고, 실제 앱에는 아직 없습니다. <button id="p-reset">처음 상태로</button></p>
</section>`);

const $ = id => document.getElementById(id);
const h = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const KEY = 'ns-road-preview7', real = rdDay(new Date());
const nd = n => new Date(n * 864e5), iso = n => nd(n).toISOString().slice(0, 10);
const kor = n => { const d = nd(n); return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${'일월화수목금토'[d.getUTCDay()]})`; };
const uniso = s => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
const DAYS = [7, 14, 21, 30, 60, 90, 120, 180].map(v => [v, rdSpan(v)]);
const line = () => { const t = $('p-say').value.trim(); $('p-say').value = ''; return t; };
const seed = () => ({ who: 0, skip: 0, list: [
  { id: 'a', name: '주말골퍼', shirt: '#ee6a4a', cur: 0, step: 0, sent: 0, moves: [], since: real - 5, made: real - 5, says: [{ on: real - 1, t: '왼팔 많이 펴졌어요. 거울 앞에서 하루 10번만 더 해봅시다' }], goals: [
    { t: '백스윙 수정', memo: '톱에서 왼팔이 접히지 않게', d: 30 }, { t: '하체 먼저 내려오기', memo: '손보다 왼쪽 골반이 먼저', d: 30 },
    { t: '임팩트 잡기', memo: '공을 먼저 치고 땅을 치기', d: 60 }],
    fields: [{ on: real + 12, at: '첫 라운드' }] },
  { id: 'b', name: '백돌이탈출', shirt: '#f3f0e6', cur: 2, step: 1, sent: 1, moves: [{ on: real - 2, sw: 1 }], since: real - 9, made: real - 26, says: [{ on: real - 3, t: '토요일 모임 전까지는 50m만 연습하세요' }], goals: [
    { t: '그립 고치기', memo: '왼손 마디 두 개 보이게', d: 14, pass: { on: real - 18, early: 6, t: '이제 그립은 신경 안 써도 됩니다' } }, { t: '어드레스', memo: '공과의 거리 일정하게', d: 14, pass: { on: real - 9, early: 5, t: '거리가 매번 똑같아졌어요' } },
    { t: '50m 어프로치', memo: '손목 고정하고 몸통으로', d: 30 }, { t: '벙커 탈출', memo: '공 뒤 모래를 치기', d: 30 }],
    fields: [{ on: real + 4, at: '회사 모임' }, { on: real + 25, at: '친구들과' }] },
  { id: 'c', name: '아이언맨', shirt: '#f0b840', cur: 1, step: 0, sent: 1, moves: [], since: real - 14, made: real - 36, says: [{ on: real, t: '정타가 늘었어요. 영상 한 번 보내주면 보고 통과시켜 드릴게요' }], goals: [
    { t: '체중 이동', memo: '왼발로 끝까지 넘어가기', d: 30, pass: { on: real - 14, early: 8, t: '왼발에 잘 실립니다' } }, { t: '7번 아이언 정타', memo: '10개 중 7개 맞히기', d: 30 }],
    fields: [{ on: real + 40, at: '봄 라운드' }] },
]});
const start = hot => {
let D = null;
try { D = hot && hot.list ? hot : JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
if (!D || !Array.isArray(D.list) || !D.list.length) D = seed();
window.claude?.hot?.snapshot?.(() => D);
const me = () => D.list[D.who];
/* 조종판의 값을 앱이 읽는 자리에 놓는다 — 실제로는 서버가 이 자리에 놓는다 */
const put = () => { const m = me(); window.__ROAD = m; window.__ROADSKIP = D.skip; m.days = m.days || []; window.__pvDays = m.days; rdSettle(rdPad(m)); S.nick = m.name; __pvSent(m.sent); try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} };
const see = () => { if (S.route !== 'rd') jump('rd'); const r = $('stage').getBoundingClientRect(); if (r.bottom < innerHeight * .5) scrollTo({ top: 0, behavior: 'smooth' }); };

const paint = () => { const m = me(), n = m.goals.length, done = m.cur >= n, st = rdStep(m), no = !done && rdBlank(m, m.cur), off = done || no;
  $('p-open').disabled = off; $('p-open').textContent = done ? '길을 다 건넜습니다' : no ? `${m.cur + 1}번 목표를 먼저 정해주세요` : `「${m.goals[m.cur].t}」 통과 승인`;
  $('p-one').disabled = off || st >= RD_P; $('p-two').disabled = off || st >= RD_P - 1; $('p-back').disabled = !m.cur && !st;
  const fast = off ? 0 : rdPlan(m) - rdToday();
  $('p-in').innerHTML = (m.sent ? `<b>${h(m.name)}</b> 님이 스윙을 보냈어요. 확인을 기다립니다.<br>` : '') + (off ? '' : `그냥 두면 <b>${kor(rdLand(m))}</b>에 저절로 다음 목표로 넘어갑니다.${fast > 0 ? ` 지금 승인하면 예상보다 <b>${fast}일 빨리</b> 가요.` : ''}`);
  $('p-when').innerHTML = `오늘을 <b>${kor(real + D.skip)}</b>로 보고 있어요${D.skip ? ` (${D.skip}일 뒤)` : ''}. 정해둔 기간에 맞춰 걸어갑니다.`;
  $('p-who').innerHTML = D.list.map((q, i) => `<button data-w="${i}" aria-pressed="${i === D.who}">${h(q.name)}</button>`).join(''); };
/* 회원이 적은 일정이 프로에게 온 모습 */
const bell = () => { const m = me(), box = $('p-days'), was = document.activeElement && document.activeElement.dataset.dr, keep = {}; box.querySelectorAll('[data-dr]').forEach(e => { keep[e.dataset.dr] = e.value; });
  box.innerHTML = (m.days || []).filter(d => !d.seen_at && dyNum(d.day) >= rdToday()).map(d => `<div class="dayin"><b>${h(m.name)} 님이 일정을 추가했어요</b><span>${kor(dyNum(d.day))} ${h(d.kind)}${d.memo ? ' · ' + h(d.memo) : ''}</span>
    <div><input data-dr="${d.id}" maxlength="60" value="${h(keep[d.id] || '')}" placeholder="한마디 (안 적어도 돼요)" aria-label="일정에 남길 한마디"><button data-dok="${d.id}">확인했어요</button></div></div>`).join('');
  if (was) { const e = box.querySelector(`[data-dr="${was}"]`); if (e) e.focus(); } };
window.__pvBell = () => { bell(); try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} };
const forms = () => { bell(); const m = me();
  $('p-goals').innerHTML = m.goals.map((g, i) => `<div class="goal ${i < m.cur ? 'done' : i === m.cur ? 'now' : ''}"><span class="n">${i + 1}</span>
    <input class="t" id="g${i}t" data-g="${i}" data-k="t" value="${h(g.t)}" aria-label="${i + 1}번 칸 목표" maxlength="14" placeholder="아직 안 정함">
    <select id="g${i}d" data-g="${i}" data-k="d" aria-label="${i + 1}번 목표 기간"${g.t ? '' : ' hidden'}>${DAYS.map(([v, t]) => `<option value="${v}"${v === g.d ? ' selected' : ''}>${t}</option>`).join('')}</select>
    <input class="memo" id="g${i}m" data-g="${i}" data-k="memo" value="${h(g.memo)}" placeholder="회원에게 보일 한 줄" aria-label="${i + 1}번 칸 설명" maxlength="30"${g.t ? '' : ' hidden'}></div>`).join('');
  $('p-fields').innerHTML = m.fields.map((f, i) => `<div class="field"><input type="date" id="f${i}d" data-f="${i}" data-k="on" value="${iso(f.on)}" aria-label="필드 날짜">
    <input id="f${i}t" data-f="${i}" data-k="at" value="${h(f.at)}" aria-label="필드 이름" maxlength="10"><button class="x" data-delf="${i}" aria-label="필드 날짜 지우기">×</button></div>`).join('');
  $('p-addf').hidden = m.fields.length >= 3; };
const soft = () => { put(); paint(); roadSync(); loadComments().then(() => { paint(); roadSync(); }); };
const full = () => { put(); paint(); forms(); loadComments().then(() => { if (S.route === 'rd') roadSync(true); else render(); }); };

/* 앞으로 보내기 — 적어둔 한 줄이 있으면 같이 간다. n 걸음, all 이면 이 칸을 통째로 통과 */
const send = (n, all) => { const m = me(), g = m.goals[m.cur], t = line(), sw = m.sent ? 1 : 0; if (!g) return; see(); roadPlop();
  rdMove(m, n, { all, sw, t }); m.sent = 0;
  forms(); soft(); };
$('p-open').onclick = () => send(0, 1); $('p-one').onclick = () => send(1); $('p-two').onclick = () => send(2);
$('p-back').onclick = () => { const m = me(); see(); rdUndoStep(m); forms(); soft(); };
$('p-send').onclick = () => { const t = line(); if (!t) return $('p-say').focus(); me().says.push({ on: rdToday(), t }); me().sent = 0; see();   // 답을 했으면 스윙은 확인한 것이다
  soft(); };
/* 폰의 「스윙 보내기」 — 시안이라 영상 고르기는 건너뛴다 */
roadSend = () => { me().sent = 1; soft(); toast('스윙을 보냈어요 · 이도형 프로가 볼 거예요'); };
const pass = k => { see(); D.skip += k; roadNight(); soft(); forms(); const f = me().fields.find(q => q.on === rdToday()); if (f) toast('오늘은 ' + (f.at || '필드') + ' 가는 날!'); };
$('p-d1').onclick = () => pass(1); $('p-d7').onclick = () => pass(7); $('p-d30').onclick = () => pass(30);
$('p-who').onclick = e => { const b = e.target.closest('[data-w]'); if (b) { D.who = +b.dataset.w; full(); see(); } };
$('p-days').addEventListener('click', e => { const id = e.target.dataset.dok; if (!id) return; const d = me().days.find(q => q.id === id), t = $('p-days').querySelector(`[data-dr="${id}"]`).value.trim(), now = new Date().toISOString();
  d.seen_at = now; if (t) { d.reply = t; d.replied_at = now; } see(); roadPlop(); forms(); soft(); });
$('p-addf').onclick = () => { me().fields.push({ on: rdToday() + 14, at: '필드' }); full(); };
$('p-reset').onclick = () => { D = seed(); full(); render(); scrollTo({ top: 0 }); };
const ctl = document.querySelector('.ctl');
ctl.addEventListener('input', e => { const { g, f, k } = e.target.dataset, v = e.target.value; if (g !== undefined) { const m = me(); if (k === 'd') { rdSetDays(m, +g, v); return soft(); }   // 기간을 바꿔도 서 있는 자리는 그대로
    if (k === 't') { rdSetGoal(m, +g, v); $(`g${g}m`).hidden = $(`g${g}d`).hidden = !v.trim(); } else m.goals[g][k] = v; }
  else if (f !== undefined) { if (k === 'on') { if (!v) return; me().fields[f].on = uniso(v); } else me().fields[f].at = v; } else return; soft(); });
ctl.addEventListener('click', e => { const { delf } = e.target.dataset, m = me();
  if (delf !== undefined) { m.fields.splice(+delf, 1); full(); } });

put(); paint(); forms(); jump('rd');
/* 지금 다듬는 화면은 레슨기록이다 — 거기서 열고, 조종판도 보고 있는 화면 것만 */
const side = () => document.querySelectorAll('.ctl').forEach(e => { e.hidden = (e.dataset.for === 'rd') !== (S.route === 'rd'); });
const draw = render; render = function () { draw(); side(); };
const all = window.__pvLessons;
$('p-ls').onclick = e => { const v = e.target.dataset.v; if (!v) return; window.__pvLessons = v === 'many' ? all : v === 'one' ? all.slice(0, 1) : []; window.__LESSONS = []; S.les = 'les'; jump('2i'); loadLessons();
  $('p-ls').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === e.target)); };
$('p-road').onclick = () => jump('rd');
jump('2i');
window.__pv = { get D() { return D; } };
};
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? null);
}
