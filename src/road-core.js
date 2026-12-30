"use strict";
/* ── 나의 코스 — 셈 ──────────────────────────────────────────────────
   회원 앱(road.js)과 관리자(admin-road.js)가 같은 파일을 쓴다.
   따로 두면 프로가 보는 날짜와 회원이 보는 날짜가 어긋난다.
   화면은 여기 없다. 자료의 모양은 road.js 머리말에 있다. */

/* ── 날짜 ── */
const rdDay = d => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
const rdToday = () => rdDay(new Date()) + (window.__ROADSKIP || 0);

const RD_P = 6;                                  // 칸과 칸 사이 작은 돌
/* 큰 징검다리는 늘 일곱 개. 프로가 두세 개만 정했으면 나머지는 빈 칸으로 깔아 둔다 */
const RD_BIG = 7, rdPad = m => { while (m.goals.length < RD_BIG) m.goals.push({ t: '', memo: '', d: 30 }); return m; };
const rdBlank = (m, i) => !(m.goals[i] && m.goals[i].t);
const rdSpent = m => m.empty ? 0 : Math.max(0, rdToday() - m.since);
/* 걸음 — 목표마다 정한 기간(d 일)을 일곱 걸음으로 나눠 저절로 걷는다. 기간이 다 되면 다음 목표로 저절로 넘어간다.
   프로가 더 보내준 만큼(step) 앞당겨지고, 통과를 승인하면 그 자리에서 넘어간다.
   fix = 기간을 중간에 바꿨을 때 서 있던 자리를 지키는 값. 목표가 빈 칸이면 안 간다 */
const RD_S = RD_P + 1;
const rdAuto = m => m.empty || m.cur >= m.goals.length || rdBlank(m, m.cur) ? 0 : Math.floor(rdSpent(m) * RD_S / m.goals[m.cur].d);
const rdStep = m => Math.max(0, Math.min(RD_P, (m.step || 0) + (m.fix || 0) + rdAuto(m)));
const rdDue = (m, n) => m.since + Math.max(0, Math.ceil((RD_S - n) * m.goals[m.cur].d / RD_S));
const rdLand = m => rdDue(m, (m.step || 0) + (m.fix || 0));   // 이대로면 다음 목표에 닿는 날
const rdPlan = m => rdDue(m, m.fix || 0);                     // 처음 예상한 날 — 얼마나 빨라졌는지는 여기서 잰다
/* 기간이 다 된 목표를 넘긴다. 날짜만으로 정해지므로 언제 몇 번을 열어도 같은 자리가 나온다 */
function rdSettle(m) {
  while (!m.empty && m.cur < m.goals.length && !rdBlank(m, m.cur) && rdToday() >= rdLand(m)) {
    const on = rdLand(m); m.goals[m.cur].pass = { on, auto: 1, early: rdPlan(m) - on }; m.cur++; m.step = m.fix = 0; m.since = on; }
  return m;
}
/* i 번째 목표가 끝날 것으로 보이는 날 */
const rdEnd = (m, i) => { let e = rdLand(m); for (let k = m.cur + 1; k <= i; k++) e += m.goals[k].d; return e; };
const rdSpan = d => d % 30 === 0 ? d / 30 + '개월' : d % 7 ? d + '일' : d / 7 + '주';
const rdEarly = p => p && p.early > 0 ? p.early + '일 빨리' : '';
const rdN = n => n < 5 ? ['', '한', '두', '세', '네'][n] + ' 걸음' : n + '걸음';
const rdAgo = n => { const d = rdToday() - n; return d <= 0 ? '오늘' : d === 1 ? '어제' : d + '일 전'; };
const rdMd = n => { const d = new Date(n * 864e5); return (d.getUTCMonth() + 1) + '/' + d.getUTCDate(); };


/* ── 프로가 하는 일 ── 전부 m 을 그 자리에서 고친다. 저장은 부르는 쪽이 한다 */
const rdNew = id => rdPad({ id, cur: 0, step: 0, fix: 0, since: rdToday(), moves: [], says: [], fields: [], goals: [] });
/* 서버에서 온 것을 읽을 때 — 빠진 칸을 채우고, 기간이 다 된 목표를 넘긴다 */
const rdRead = (id, d) => { const m = Object.assign(rdNew(id), d || {}); m.id = id; rdPad(m); return rdSettle(m); };
const rdHas = m => m.goals.some(g => g.t);
/* 앞으로 — n 걸음, all 이면 이 목표를 통과. sw = 스윙을 보고 보냄, t = 같이 남기는 말 */
function rdMove(m, n, o) {
  const g = m.goals[m.cur], on = rdToday(), t = (o && o.t) || '', left = RD_S - rdStep(m);
  if (!g || !g.t) return null;
  if (o && o.all) n = left;
  m.moves.push({ on, sw: o && o.sw ? 1 : 0, n: Math.min(n, left), t }); if (t) m.says.push({ on, mv: 1, t });
  if (n < left) { m.step = (m.step || 0) + n; return { n }; }
  g.pass = { on, t, early: rdPlan(m) - on }; m.cur++; m.step = m.fix = 0; m.since = on;
  return { pass: g };
}
/* 한 걸음 뒤로 — 첫 걸음이면 앞 목표로 돌아간다 */
function rdUndoStep(m) {
  if (rdStep(m)) m.step = rdStep(m) - 1 - rdAuto(m) - (m.fix || 0);
  else if (m.cur) { m.cur--; delete m.goals[m.cur].pass; m.since = rdToday(); m.step = 0; m.fix = RD_P; }
  const v = m.moves[m.moves.length - 1]; if (v && v.on === rdToday()) { if (v.n > 1) v.n--; else m.moves.pop(); }
}
/* 기간 바꾸기 — 서 있는 자리는 그대로 */
function rdSetDays(m, i, d) {
  const at = rdStep(m); m.goals[i].d = +d;
  if (i === m.cur) m.fix = at - (m.step || 0) - rdAuto(m);
}
/* 목표 이름 — 비어 있던 칸을 채우면 오늘부터 걷는다. 이름을 지웠다 다시 쓰는 것은 고치는 중이라 걷던 자리를 지킨다 */
function rdSetGoal(m, i, t) {
  const g = m.goals[i], was = !!g.t; g.t = String(t).trimStart();
  const has = !!g.t.trim(); if (!has) g.t = '';
  if (i === m.cur && was && !has) m.hold = { on: rdToday(), since: m.since, step: m.step, fix: m.fix };
  if (i === m.cur && !was && has) { const h = m.hold; delete m.hold;
    if (h && h.on === rdToday()) { m.since = h.since; m.step = h.step; m.fix = h.fix; } else { m.since = rdToday(); m.step = m.fix = 0; } }
  if (has && !m.made) m.made = rdToday();
}

/* ── 질문과 프로가 먼저 한 말 ── 회원 앱과 관리자가 같은 셈을 쓴다.
   횟수는 회원이 질문한 것만 센다. 그래서 「그 말이 질문에 대한 답인가」를 한 곳에서 정한다.
   asked_at 은 서버가 적는다(supabase/asked.sql). 그 칸이 아직 없으면 달린 말은 전부 답으로 본다. */
const askAt = sw => sw.want_comment ? +new Date(sw.asked_at || sw.created_at) : 0;
const askIsAns = (sw, c) => !!askAt(sw) && (!sw.asked_at || +new Date(c.created_at) >= askAt(sw));
const askWait = sw => !!askAt(sw) && !(sw.comments || []).some(c => askIsAns(sw, c));
/* 이 스윙에 새로 질문할 수 있나 — 스윙 하나에 질문 하나. 프로가 먼저 말한 스윙은 시각을 아는 서버에서만 된다 */
const askFree = sw => !sw.want_comment && (!(sw.comments || []).length || 'asked_at' in sw);
