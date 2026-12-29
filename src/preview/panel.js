{
document.documentElement.classList.remove('ns-boot');
document.querySelector('.wrap').insertAdjacentHTML('beforeend', `<section class="ctl">
  <h2>프로님 조종판</h2>
  <p class="lead">① 폰에서 「스윙 보내기」 ② 여기서 확인하고 앞으로 보내주기 ③ 폰에서 회원이 나아갑니다. 프로님이 보내줄 때만 움직여요.</p>
  <button class="open" id="p-open"></button>
  <div class="row"><button id="p-two">두 걸음</button><button id="p-pass">바로 통과</button><button id="p-back">한 걸음 뒤로</button></div>
  <p class="when" id="p-in"></p>
  <h3>회원에게 남길 한 줄</h3><p>적어두고 앞으로 보내면 같이 갑니다. 말만 남겨도 됩니다.</p>
  <div class="say"><input id="p-say" maxlength="60" aria-label="회원에게 남길 한 줄" placeholder="예) 오늘 톱 자세 좋았어요. 이대로 10번만 더"><button id="p-send">남기기</button></div>
  <h3>회원</h3><p>사람마다 목표와 날짜가 다릅니다. 셋 다 예시예요.</p>
  <div class="pick" id="p-who"></div>
  <h3>징검다리 칸</h3><p>한 칸은 일곱 걸음입니다. 잠긴 칸도 이름은 회원에게 보입니다.</p>
  <div id="p-goals"></div><button class="add" id="p-addg">칸 추가</button>
  <h3>필드 나가는 날</h3><p>길옆에 깃발로 서고, 날이 갈수록 가까워집니다.</p>
  <div id="p-fields"></div><button class="add" id="p-addf">필드 날짜 추가</button>
  <h3>날짜 넘겨보기</h3><p id="p-when"></p>
  <div class="row two"><button id="p-d1">하루 뒤</button><button id="p-d7">일주일 뒤</button></div>
  <p class="foot">시안입니다. 여기서 바꾼 것은 이 기기에만 남고, 실제 앱에는 아직 없습니다. <button id="p-reset">처음 상태로</button></p>
</section>`);

const $ = id => document.getElementById(id);
const h = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const KEY = 'ns-road-preview3', real = rdDay(new Date());
const nd = n => new Date(n * 864e5), iso = n => nd(n).toISOString().slice(0, 10);
const kor = n => { const d = nd(n); return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${'일월화수목금토'[d.getUTCDay()]})`; };
const uniso = s => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
const line = () => { const t = $('p-say').value.trim(); $('p-say').value = ''; return t; };
const seed = () => ({ who: 0, skip: 0, list: [
  { id: 'a', name: '주말골퍼', shirt: '#ee6a4a', cur: 0, step: 2, sent: 0, moves: [{ on: real - 4, sw: 1 }, { on: real - 1, sw: 1, t: '왼팔 많이 펴졌어요. 거울 앞에서 하루 10번만 더 해봅시다' }], since: real - 5, made: real - 5, says: [{ on: real - 1, mv: 1, t: '왼팔 많이 펴졌어요. 거울 앞에서 하루 10번만 더 해봅시다' }], goals: [
    { t: '백스윙 수정', memo: '톱에서 왼팔이 접히지 않게', d: 14 }, { t: '하체 먼저 내려오기', memo: '손보다 왼쪽 골반이 먼저', d: 14 },
    { t: '임팩트 잡기', memo: '공을 먼저 치고 땅을 치기', d: 14 }, { t: '피니시 버티기', memo: '끝까지 서서 3초', d: 7 }, { t: '드라이버 방향', memo: '페어웨이 안에 떨어뜨리기', d: 21 }],
    fields: [{ on: real + 12, at: '첫 라운드' }] },
  { id: 'b', name: '백돌이탈출', shirt: '#f3f0e6', cur: 2, step: 4, sent: 1, moves: [{ on: real - 7, sw: 1 }, { on: real - 5, n: 2 }, { on: real - 2, sw: 1 }], since: real - 9, made: real - 26, says: [{ on: real - 3, t: '토요일 모임 전까지는 50m만 연습하세요' }], goals: [
    { t: '그립 고치기', memo: '왼손 마디 두 개 보이게', d: 7, pass: { on: real - 18, t: '이제 그립은 신경 안 써도 됩니다' } }, { t: '어드레스', memo: '공과의 거리 일정하게', d: 7, pass: { on: real - 9, t: '거리가 매번 똑같아졌어요' } },
    { t: '50m 어프로치', memo: '손목 고정하고 몸통으로', d: 14 }, { t: '벙커 탈출', memo: '공 뒤 모래를 치기', d: 14 }, { t: '퍼팅 거리감', memo: '5m 안에서 두 번에 끝내기', d: 14 }],
    fields: [{ on: real + 4, at: '회사 모임' }, { on: real + 25, at: '친구들과' }] },
  { id: 'c', name: '아이언맨', shirt: '#f0b840', cur: 0, step: 6, sent: 1, moves: [{ on: real - 12, sw: 1 }, { on: real - 8, n: 2 }, { on: real - 5, sw: 1 }, { on: real - 1, sw: 1, n: 2 }], since: real - 14, made: real - 14, says: [{ on: real, t: '이번 주 수업에서 확인하고 다음 칸 열어드릴게요' }], goals: [
    { t: '체중 이동', memo: '왼발로 끝까지 넘어가기', d: 14 }, { t: '7번 아이언 정타', memo: '10개 중 7개 맞히기', d: 14 },
    { t: '롱아이언', memo: '힘 빼고 같은 박자로', d: 21 }, { t: '코스 공략', memo: '홀마다 안전한 쪽 고르기', d: 14 }],
    fields: [{ on: real + 40, at: '봄 라운드' }] },
]});
const start = hot => {
let D = null;
try { D = hot && hot.list ? hot : JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
if (!D || !Array.isArray(D.list) || !D.list.length) D = seed();
window.claude?.hot?.snapshot?.(() => D);
const me = () => D.list[D.who];
/* 조종판의 값을 앱이 읽는 자리에 놓는다 — 실제로는 서버가 이 자리에 놓는다 */
const put = () => { const m = me(); window.__ROAD = m; window.__ROADSKIP = D.skip; S.nick = m.name; __pvSent(m.sent); try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} };
const see = () => { if (S.route !== 'rd') jump('rd'); const r = $('stage').getBoundingClientRect(); if (r.bottom < innerHeight * .5) scrollTo({ top: 0, behavior: 'smooth' }); };

const paint = () => { const m = me(), n = m.goals.length, done = m.cur >= n, last = m.step >= RD_P;
  $('p-open').disabled = done; $('p-open').textContent = done ? '길을 다 건넜습니다' : (m.sent ? '스윙 확인하고 ' : '') + (last ? `${m.cur + 1}번 칸 통과시키기` : '한 걸음 앞으로');
  $('p-two').disabled = done || m.step >= RD_P - 1; $('p-pass').disabled = done || last; $('p-back').disabled = !m.cur && !m.step;
  $('p-in').innerHTML = m.sent ? `<b>${h(m.name)}</b> 님이 스윙을 보냈어요. 확인을 기다리고 있어요.` : `${h(m.name)} 님이 새로 보낸 스윙이 없어요. 수업에서 봤으면 그냥 보내줘도 됩니다.`;
  $('p-when').innerHTML = `오늘을 <b>${kor(real + D.skip)}</b>로 보고 있어요${D.skip ? ` (${D.skip}일 뒤)` : ''}. 깃발만 가까워지고 회원은 그대로 서 있습니다.`;
  $('p-who').innerHTML = D.list.map((q, i) => `<button data-w="${i}" aria-pressed="${i === D.who}">${h(q.name)}</button>`).join(''); };
const forms = () => { const m = me();
  $('p-goals').innerHTML = m.goals.map((g, i) => `<div class="goal ${i < m.cur ? 'done' : i === m.cur ? 'now' : ''}"><span class="n">${i + 1}</span>
    <input class="t" id="g${i}t" data-g="${i}" data-k="t" value="${h(g.t)}" aria-label="${i + 1}번 칸 목표" maxlength="14">
    <button class="x" data-delg="${i}" aria-label="${i + 1}번 칸 지우기">×</button>
    <input class="memo" id="g${i}m" data-g="${i}" data-k="memo" value="${h(g.memo)}" placeholder="회원에게 보일 한 줄" aria-label="${i + 1}번 칸 설명" maxlength="30"></div>`).join('');
  $('p-addg').hidden = m.goals.length >= 6;
  $('p-fields').innerHTML = m.fields.map((f, i) => `<div class="field"><input type="date" id="f${i}d" data-f="${i}" data-k="on" value="${iso(f.on)}" aria-label="필드 날짜">
    <input id="f${i}t" data-f="${i}" data-k="at" value="${h(f.at)}" aria-label="필드 이름" maxlength="10"><button class="x" data-delf="${i}" aria-label="필드 날짜 지우기">×</button></div>`).join('');
  $('p-addf').hidden = m.fields.length >= 3; };
const soft = () => { put(); paint(); roadSync(); loadComments().then(() => { paint(); roadSync(); }); };
const full = () => { put(); paint(); forms(); loadComments().then(() => { if (S.route === 'rd') roadSync(true); else render(); }); };

/* 앞으로 보내기 — 적어둔 한 줄이 있으면 같이 간다. n 걸음, all 이면 이 칸을 통째로 통과 */
const send = (n, all) => { const m = me(), g = m.goals[m.cur], on = rdToday(), t = line(), sw = m.sent ? 1 : 0; if (!g) return; see(); roadPlop();
  const left = RD_P + 1 - m.step; if (all) n = left;
  m.moves.push({ on, sw, n, t }); if (t) m.says.push({ on, mv: 1, t }); m.sent = 0;
  if (n >= left) { g.pass = { on, t }; m.cur++; m.step = 0; m.since = on; } else m.step += n;
  forms(); soft(); };
$('p-open').onclick = () => send(1); $('p-two').onclick = () => send(2); $('p-pass').onclick = () => send(0, 1);
$('p-back').onclick = () => { const m = me(); see(); if (m.step) m.step--; else if (m.cur) { m.cur--; delete m.goals[m.cur].pass; m.step = RD_P; } const v = m.moves[m.moves.length - 1]; if (v) { if (v.n > 1) v.n--; else m.moves.pop(); } forms(); soft(); };
$('p-send').onclick = () => { const t = line(); if (!t) return $('p-say').focus(); me().says.push({ on: rdToday(), t }); see(); soft(); };
/* 폰의 「스윙 보내기」 — 시안이라 영상 고르기는 건너뛴다 */
roadSend = () => { me().sent = 1; soft(); toast('스윙을 보냈어요 · 프로가 확인하면 앞으로 가요'); };
const pass = k => { see(); D.skip += k; roadNight(); soft(); const f = me().fields.find(q => q.on === rdToday()); if (f) toast('오늘은 ' + (f.at || '필드') + ' 가는 날!'); };
$('p-d1').onclick = () => pass(1); $('p-d7').onclick = () => pass(7);
$('p-who').onclick = e => { const b = e.target.closest('[data-w]'); if (b) { D.who = +b.dataset.w; full(); see(); } };
$('p-addg').onclick = () => { me().goals.push({ t: '새 목표', memo: '', d: 14 }); full(); };
$('p-addf').onclick = () => { me().fields.push({ on: rdToday() + 14, at: '필드' }); full(); };
$('p-reset').onclick = () => { D = seed(); full(); render(); scrollTo({ top: 0 }); };
const ctl = document.querySelector('.ctl');
ctl.addEventListener('input', e => { const { g, f, k } = e.target.dataset, v = e.target.value; if (g !== undefined) me().goals[g][k] = v;
  else if (f !== undefined) { if (k === 'on') { if (!v) return; me().fields[f].on = uniso(v); } else me().fields[f].at = v; } else return; soft(); });
ctl.addEventListener('click', e => { const { delg, delf } = e.target.dataset, m = me();
  if (delg !== undefined) { if (m.goals.length <= 2) return; m.goals.splice(+delg, 1); if (+delg < m.cur || m.cur > m.goals.length) m.cur--; else if (+delg === m.cur) m.step = 0; full(); }
  if (delf !== undefined) { m.fields.splice(+delf, 1); full(); } });

put(); paint(); forms(); jump('rd');
window.__pv = { get D() { return D; } };
};
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? null);
}
