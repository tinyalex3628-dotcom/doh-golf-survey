"use strict";
/* ── 나의 코스 (징검다리 길) ─────────────────────────────────────────
   프로가 회원마다 목표를 일곱 칸까지 순서대로 깔아 두면, 회원은 그 길을 뒤에서
   따라가며 본다. 직접 조종하지는 못한다.
     · 목표마다 기간이 있다. 작은 돌은 그 속도로 저절로 걷는다
     · 기간이 다 되면 다음 목표로 저절로 넘어간다. 프로가 승인하면 예상보다 빨리 넘어간다
     · 손으로 끌면 앞길도 지나온 길도 볼 수 있다
     · 가는 길에 스윙을 보내면 프로가 한두 걸음 더 보내줄 수 있다
     · 화면에는 길만 있다. 목표 · 답변 · 스윙 보내기 · 질문하기는 프로를 누르면 나온다
     · 프로는 오른쪽 강에서 뗏목을 타고 응원한다. 누르면 프로 답변이 이 화면 위로 덮인다
     · 필드 나가는 날은 길옆 깃발(왼쪽 물)로 서고, 날이 갈수록 가까워진다. 회원이 적은 일정도 같이 선다 (days.js)

   켜고 끄기: shelf.js 의 road. 꺼져 있으면 하단 탭도 안 생긴다.
   자료: window.__ROAD = { id, cur, step, since, fix, moves:[{on, t, sw, n}], goals:[{t, memo, d, pass:{on, t, early, auto}}], fields:[{on, at}],
                           made, says:[{on, t}] }
         d = 그 목표에 잡은 날수 · cur = 지금 칸 · step = 프로가 더 보내준 걸음
         moves = 프로가 앞으로 보낸 기록
         (sw = 스윙을 보고 보냄, n = 몇 걸음, t = 같이 남긴 말. 그 말은 says 에도 mv 를 달아 넣는다)
         pass = 통과한 날과 그때 프로가 남긴 말 (early = 예상보다 며칠 빨리 · auto = 기간이 다 돼 저절로) · says = 프로가 남긴 한 줄 · made = 목표를 정한 날
         프로가 챙긴 흔적은 실제로 한 일만 적는다. 안 한 날을 한 것처럼 채우지 않는다.
         since · on 은 「1970년부터 며칠째」 숫자다. 없으면 「준비 중」으로 선다.
   3D 그림은 three.js 가 그린다. 이 화면에 처음 들어올 때만 불러온다. */
const roadName = () => '나의 코스';
const roadOn = () => SHELF.road.on;

const RD_EMPTY = { id: 'empty', empty: true, cur: 0, since: 0, fields: [],
  goals: [] };
const rdData = () => { const r = window.__ROAD; return rdSettle(rdPad(r && r.goals && r.goals.some(g => g.t) ? r : RD_EMPTY)); };
/* 서버에서 내 길을 읽는다. 프로가 고친 것이 앱을 켜 둔 채로도 들어오게 답변을 확인할 때 같이 부른다 */
let rdRaw = null;
function loadRoad() {
  if (!roadOn() || !window.NS || !NS.road) return Promise.resolve();
  return NS.road().then(d => { const raw = JSON.stringify(d); if (raw === rdRaw) return; rdRaw = raw;
    const was = window.__ROAD, me = NS.who && NS.who(); window.__ROAD = d ? rdRead((me && me.id) || 'me', d) : null;
    roadSync(!!was && !!d && was.fields.length !== window.__ROAD.fields.length); }).catch(() => {});   // 못 읽었으면 보던 길 그대로
}
const RD_FIRST = .72;                             // 출발하는 첫 돌 — 바로 눈앞이라 다른 큰 돌만 하면 화면을 다 차지한다
const RD_NONE = '아직 목표가 설정되지 않았어요';
/* 보낸 스윙 가운데 프로가 아직 안 본 것이 있나 — 관리자 화면의 「확인했어요」 도장이 지운다 */
const rdPending = () => (window.__SWINGS || []).some(r => r.remoteId && !(window.__SEEN || {})[r.remoteId] && !(window.__ANSWERED || {})[r.remoteId]);
/* 지금 어디쯤인지 한 줄 */
function rdLine(m) {
  if (m.empty) return '이도형 프로가 목표를 정하면 시작해요';
  if (m.cur >= m.goals.length) return '이도형 프로가 다음 길을 준비하고 있어요';
  if (rdBlank(m, m.cur)) return '이도형 프로가 다음 목표를 정하고 있어요';
  if (rdPending()) return '스윙 보냈어요 · 프로 확인을 기다려요';
  const now = (m.moves || []).filter(v => v.on === rdToday()).reduce((a, v) => a + (v.n || 1), 0), left = RD_P + 1 - rdStep(m), to = m.cur + 1 < m.goals.length ? '다음 목표' : '도착';
  return now ? '오늘 ' + rdN(now) + ' 전진 · ' + rdN(left) + ' 남았어요' : to + '까지 ' + rdN(left);
}
/* 지금 서 있어야 할 자리 */
const rdStop = m => m.cur >= m.goals.length ? m.goals.length * (RD_P + 1)
  : m.cur * (RD_P + 1) + rdStep(m);

/* ── 어디까지 봤는지 ──
   프로가 칸을 열어준 건 회원이 앱을 안 보고 있을 때다. 다음에 들어왔을 때
   「열리는 순간」부터 보여주려고, 마지막으로 본 자리를 이 기기에 적어 둔다. */
const rdSeen = {
  key: id => 'ns-road-' + id,
  get(id) { try { return JSON.parse(localStorage.getItem(this.key(id))) || null; } catch (e) { return null; } },
  put(id, v) { try { localStorage.setItem(this.key(id), JSON.stringify(v)); } catch (e) {} },
};

/* ── 하단 탭에 한 칸 끼운다 ──
   탭바는 화면마다 HTML 에 박혀 있다(다섯 칸). 켜져 있을 때만 홈 옆에 넣는다. */
const RD_ICON = '<path d="M12 15V3.5l6 2.6-6 2.6"></path><ellipse cx="12" cy="17.5" rx="7.5" ry="3"></ellipse>';
function addRoadTab() {
  if (!roadOn()) return;
  const home = byText('홈').map(e => e.closest('[data-tab]') || e.parentElement)
    .find(t => t && t.parentElement && /레슨기록/.test(t.parentElement.textContent) && t.parentElement.childElementCount === 5);
  if (!home) return;
  const bar = home.parentElement, on = S.route === 'rd';
  const tab = (/var\(--ns-green2?\)/.test(home.getAttribute('style')) ? bar.lastElementChild : home).cloneNode(true);
  if (tab.dataset.tab) tab.dataset.tab = 'road';
  tab.setAttribute('data-road-tab', '');
  tab.querySelector('svg').innerHTML = RD_ICON;
  const lab = tab.lastElementChild; lab.textContent = roadName(); lab.style.whiteSpace = 'nowrap';
  if (on) { tab.style.color = 'var(--ns-green)'; tab.style.background = 'var(--ns-soft)'; tab.style.borderRadius = '10px'; lab.style.fontWeight = '600'; }
  /* 일정에 프로가 한마디를 남겼다 — 다른 화면에 있어도 보이게 */
  if (!on && dyNew().length) { tab.style.position = 'relative'; tab.insertAdjacentHTML('beforeend', '<i data-road-dot aria-label="새 답변" style="position:absolute;top:5px;left:calc(50% + 8px);width:7px;height:7px;border-radius:50%;background:#d8402a"></i>'); }
  bar.insertBefore(tab, home.nextElementSibling);
  tap(tab, () => { rdOpen = null; jump('rd'); });
}

const RD_CSS = `
.rd-host{position:absolute;inset:0;touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none;background:linear-gradient(#7fc4e6 0%,#bfe4ec 22%,#e9f5ea 34%,#5fbfbd 50%)}
.rd-host canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.rd-night{position:absolute;inset:0;background:#101f3a;opacity:0;pointer-events:none}
.rd-night.on{animation:rdnight 1.1s ease-in-out}
@keyframes rdnight{35%,55%{opacity:.62}}
.rd-tags{position:absolute;inset:0;pointer-events:none;overflow:hidden;font-family:var(--font-num);transition:opacity .2s}
.rd-tag{position:absolute;left:0;top:0;visibility:hidden;display:flex;align-items:center;gap:6px;white-space:nowrap;background:var(--ns-card);color:var(--ns-ink);
  border-radius:9px;padding:4px 10px;font-size:13px;font-weight:700;letter-spacing:-.02em;line-height:1.45;will-change:transform;box-shadow:0 2px 0 rgba(29,42,36,.18)}
.rd-tag svg{width:12px;height:12px;flex:none}
.rd-tag::after{content:"";position:absolute;left:var(--sx,50%);top:100%;width:2px;height:var(--stem,8px);background:var(--ns-card);margin-left:-1px}
.rd-tag.far{font-size:12px;padding:3px 8px;background:#eef3ec;color:#45584d}.rd-tag.far::after{background:#eef3ec}
.rd-tag.play{background:var(--fc,#d8402a);color:#fff}.rd-tag.play::after{background:var(--fc,#d8402a)}
.rd-tag.end{background:var(--ns-green);color:#fff}.rd-tag.end::after{background:var(--ns-green)}
.rd-pop{position:absolute;inset:112px 14px auto;text-align:center;pointer-events:none;opacity:0;color:#fff;font-family:var(--font-num);z-index:4}
.rd-pop.on{animation:rdpop 2.6s cubic-bezier(.2,1.4,.4,1)}
.rd-pop>b{display:block;font-size:56px;font-weight:900;line-height:1;letter-spacing:-.05em;-webkit-text-stroke:9px var(--ns-green);paint-order:stroke fill}
.rd-pop i{display:inline-block;font-style:normal;font-size:14px;font-weight:600;background:var(--ns-green);border-radius:16px;padding:8px 18px;margin-top:12px;line-height:1.45;white-space:pre-line}
.rd-pop i b{display:block;font-size:17px;font-weight:800}
@keyframes rdpop{0%{opacity:0;transform:scale(.4)}14%{opacity:1;transform:scale(1.08)}22%,82%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-16px)}}
.rd-go{display:flex;gap:4px;margin:9px 0 3px}
.rd-go i{flex:1;height:6px;border-radius:9px;background:#d5e2d8}.rd-go i.on{background:var(--ns-green)}
.rd-by>i{flex:none;width:28px;height:28px;border-radius:50%;background:var(--ns-green);color:#fff;display:grid;place-items:center;font-style:normal;font-size:12px;font-weight:700}
.rd-tag.me{background:#fff;font-size:12px;padding:3px 9px}.rd-tag.me::after{background:#fff}
.rd-tag.was{background:var(--ns-soft);color:var(--ns-green);font-size:12px;padding:3px 9px}.rd-tag.was::after{background:var(--ns-soft)}
.rd-tag.blank{background:rgba(238,243,236,.82);color:#5d6f64;font-weight:600}.rd-tag.blank::after{background:rgba(238,243,236,.82)}
.rd-tag.pro{background:var(--ns-green);color:#fff;font-size:12px;padding:3px 9px}.rd-tag.pro::after{background:var(--ns-green)}.rd-tag.pro.new{background:#d8402a}.rd-tag.pro.new::after{background:#d8402a}
.rd-sheet{position:absolute;inset:0;z-index:95;display:flex;align-items:flex-end;background:rgba(20,26,22,.28);font-family:var(--font-num);color:var(--ns-ink);word-break:keep-all}
/* 위로 나의 코스가 15% 남아 보인다 — 다른 페이지로 넘어간 게 아니라 그 위에 덮인 것이다 */
.rd-sheet>div{width:100%;height:85%;display:flex;flex-direction:column;background:var(--ns-card);border-radius:20px 20px 0 0;overflow:hidden;box-shadow:0 -10px 30px rgba(20,26,22,.22)}
.rd-sheet.in{animation:rddim .25s}.rd-sheet.in>div{animation:rdup .28s cubic-bezier(.2,.8,.3,1)}
@keyframes rdup{from{transform:translateY(100%)}}@keyframes rddim{from{background:rgba(20,26,22,0)}}
.rd-body{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:14px 18px 24px}
.rd-foot{flex:none;padding:10px 16px 14px;border-top:1px solid var(--ns-line)}
.rd-sum{margin-bottom:18px}
.rd-aim{padding:12px 14px;border-radius:14px;background:var(--ns-soft)}
.rd-aim span,.rd-aim b{display:block}.rd-aim span{font-size:12px;font-weight:600;color:var(--ns-green)}.rd-aim b{font-size:18px;font-weight:800;letter-spacing:-.03em;line-height:1.45}.rd-aim p{font-size:14px;line-height:1.55;color:var(--ns-ink2)}
.rd-a{padding:18px 0;border-bottom:1px solid var(--ns-line)}.rd-a:last-of-type{border:0}
.rd-by{display:flex;align-items:center;gap:9px;margin-bottom:8px;font-size:13px;font-weight:700}.rd-by small{padding:2px 7px;border-radius:7px;background:var(--ns-sand);font-size:12px;font-weight:600;color:var(--ns-ink2)}.rd-by time{margin-left:auto;font-size:12px;font-weight:500;color:var(--ns-ink3)}
.rd-a>p{font-size:15px;line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere;margin-bottom:8px}
.rd-now{display:flex;align-items:center;gap:9px;width:100%;box-sizing:border-box;min-height:44px;border:0;border-radius:12px;padding:0 13px;background:var(--ns-soft);font:500 14.5px var(--font-num);color:var(--ns-ink);text-align:left}
button.rd-now{cursor:pointer}.rd-now span{flex:none;font-size:12px;font-weight:600;color:var(--ns-green)}.rd-now b{flex:1;min-width:0;font-weight:700;letter-spacing:-.02em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rd-now i{font-style:normal;color:var(--ns-green)}
.rd-a.sm{padding:10px 0 11px}.rd-a.sm .rd-by{margin:0;min-height:32px}.rd-a.sm time{margin:0;order:-1}.rd-a.sm p{margin:0}.rd-a.sm .cmn-shots{margin-top:8px}
.rd-body button.rd-v{margin:0 0 0 auto;border:0;background:none;min-height:36px;padding:0;font:600 12.5px var(--font-num);color:var(--ns-green);cursor:pointer}
.rd-sh{flex:none;display:flex;align-items:center;gap:2px;padding:8px 18px 6px 8px;border-bottom:1px solid var(--ns-line)}.rd-sh b{font-size:17px;font-weight:800;letter-spacing:-.03em}
.rd-sh button{font:inherit;border:0;background:none;min-width:44px;min-height:44px;display:grid;place-items:center;padding:0;color:var(--ns-ink);cursor:pointer}.rd-sh svg{width:22px;height:22px}
.rd-g{position:relative;display:flex;gap:12px;padding-bottom:16px}
.rd-g:not(:last-child)::before{content:"";position:absolute;left:12.5px;top:26px;bottom:0;width:2px;background:var(--ns-line)}
.rd-g>i{flex:none;width:27px;height:27px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:12px;font-weight:700;background:var(--ns-sand);color:var(--ns-ink3)}
.rd-g.ok>i,.rd-g.on>i{background:var(--ns-green);color:#fff}
.rd-g div{min-width:0;flex:1}.rd-g b{display:block;font-size:15px;font-weight:700;line-height:1.7}
.rd-g span{display:block;font-size:12px;line-height:1.55;color:var(--ns-ink3)}.rd-g.on span:first-of-type{color:var(--ns-bronze);font-weight:700}
.rd-g q{display:block;margin-top:5px;padding:7px 10px;border-radius:10px;background:var(--ns-soft);font-size:13px;line-height:1.5;quotes:none}
.rd-page{flex:1;min-height:0;display:flex;flex-direction:column;background:var(--ns-card);font-family:var(--font-num);color:var(--ns-ink);word-break:keep-all}
.rd-page h4{margin:4px 0 10px;font-size:15px;font-weight:800;letter-spacing:-.02em}
.rd-vid{height:230px;border-radius:14px;overflow:hidden;background:#14181A}.rd-vid video{display:block;width:100%;height:100%;object-fit:contain}
.rd-by.ph{align-items:flex-start}.rd-by.ph>span,.rd-by.ph>time{line-height:28px}.rd-by.ph>time{margin:0}.rd-by.ph .cmn-shots{margin-left:auto;flex-wrap:nowrap}
.rd-page button:focus-visible{outline:2px solid #C98A2B;outline-offset:1px}
.rd-sheet h4{margin:8px 0 6px;padding-top:16px;border-top:1px solid var(--ns-line);font-size:15px;font-weight:800;letter-spacing:-.02em}
.rd-l{display:flex;gap:12px;padding:7px 0;font-size:13px;line-height:1.5}.rd-l time{flex:none;width:52px;color:var(--ns-ink3)}.rd-l span{min-width:0}
.rd-foot{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.rd-foot button{min-height:50px;border-radius:13px;border:1px solid var(--ns-line);background:var(--ns-card);font:700 14px/1.3 var(--font-num);color:var(--ns-ink);cursor:pointer}
.rd-foot button.go{background:var(--ns-green);border-color:var(--ns-green);color:#fff}.rd-foot button.go small{color:#cfe0d5}.rd-foot button.wait{background:var(--ns-sand);border-color:var(--ns-sand);color:var(--ns-ink2)}
.rd-foot small{display:block;font-size:11px;font-weight:500;color:var(--ns-ink3)}
.rd-g.no b{font-weight:500;color:var(--ns-ink3)}
.rd-none{position:absolute;inset:34% 24px auto;text-align:center;font-family:var(--font-num);font-size:14px;font-weight:600;color:var(--ns-ink)}
@media(prefers-reduced-motion:reduce){.rd-sheet.in,.rd-sheet.in>div{animation:none}.rd-night.on{animation:none}.rd-pop.on{animation-timing-function:linear}}`;

/* 3D 그림 도구 — 처음 들어올 때 한 번만 */
let rdLibP = null;
const rdLib = () => window.THREE ? Promise.resolve() : (rdLibP = rdLibP || new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = 'three.min.js'; s.onload = ok; s.onerror = () => { rdLibP = null; no(new Error('three')); };
  document.head.appendChild(s);
}));

/* ── 화면 ── */
let rdHost = null, rdWorld = null;
/* 창 모양 — 프로 답변 화면(pc1)도 같은 것을 쓴다 */
function rdStyle() { if (!document.getElementById('rd-css')) document.head.insertAdjacentHTML('beforeend', '<style id="rd-css">' + RD_CSS + DAY_CSS + '</style>'); }
function roadHost() {
  if (rdHost) return rdHost;
  rdStyle();
  rdHost = document.createElement('div');
  rdHost.className = 'rd-host';
  /* 프로를 누르면 답변 창 */
  /* 손으로 끌기 — 아래로 끌면 앞길, 위로 끌면 지나온 길. 살짝 눌렀다 뗀 것은 누르기다 */
  let pd = null, slid = false;
  rdHost.addEventListener('pointerdown', e => { if (!e.isPrimary) return; slid = false; pd = { id: e.pointerId, y: e.clientY, y0: e.clientY, t: e.timeStamp, v: 0 }; if (rdWorld) rdWorld.fling(0); });
  rdHost.addEventListener('pointermove', e => { if (!pd || e.pointerId !== pd.id || !rdWorld) return;
    if (!slid) { if (Math.abs(e.clientY - pd.y0) < 7) return; slid = true; pd.y = e.clientY; pd.t = e.timeStamp; try { rdHost.setPointerCapture(pd.id); } catch (x) {} return; }
    const k = rdHost.getBoundingClientRect().height / rdHost.clientHeight || 1, dy = (e.clientY - pd.y) / k, dt = Math.max(1, e.timeStamp - pd.t);
    rdWorld.drag(dy); pd.v = pd.v * .4 + dy / dt * 600; pd.y = e.clientY; pd.t = e.timeStamp; });
  const drop = e => { if (!pd || e.pointerId !== pd.id) return; if (slid && rdWorld) rdWorld.fling(e.type === 'pointerup' && e.timeStamp - pd.t < 80 ? pd.v : 0); pd = null; };
  rdHost.addEventListener('pointerup', drop); rdHost.addEventListener('pointercancel', drop);
  rdHost.addEventListener('click', e => { if (slid) { slid = false; return; } const b = rdHost.getBoundingClientRect(), k = b.width / rdHost.clientWidth || 1;
    if (rdWorld && rdWorld.onPro((e.clientX - b.left) / k, (e.clientY - b.top) / k)) rdOpenSheet('ans');
    else if (rdWorld && rdWorld.onBlank((e.clientX - b.left) / k, (e.clientY - b.top) / k)) toast(RD_NONE + ' · 이도형 프로가 정하면 여기에 떠요'); });
  rdHost.innerHTML = '<canvas aria-hidden="true"></canvas><div class="rd-night"></div><div class="rd-tags"></div>'
    + '<div class="rd-pop" aria-live="polite"><b>뾱!</b><i></i></div>';
  return rdHost;
}
const rdAgain = (el, c) => { el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
const roadNight = () => { if (rdHost) rdAgain(rdHost.querySelector('.rd-night'), 'on'); };

/* 스윙 보내기 — 올리는 화면으로 간다 (시안은 이 함수를 바꿔 끼운다) */
function roadSend() { go('2c'); }

function wireRoad() {
  const box = root().querySelector('[data-rd-scene]'), host = roadHost();
  box.insertBefore(host, box.firstChild);
  setText('[data-rd-name]', roadName());
  tap(root().querySelector('[data-rd-day]'), () => rdOpenSheet('day'));
  tap(root().querySelector('[data-rd-look]'), () => rdWorld && (rdWorld.away ? rdWorld.home() : rdWorld.peek()));
  if (rdOpen) rdSheet();                         // 읽는 중에 새 소식이 와서 화면이 다시 그려져도 닫히지 않게
  if (rdWorld) return rdWorld.enter();
  rdLib().then(() => { if (!rdWorld) rdWorld = makeRoad(host); if (host.isConnected) rdWorld.enter(); })
    .catch(() => { if (!host.querySelector('.rd-none')) host.insertAdjacentHTML('beforeend', '<p class="rd-none">길 그림을 불러오지 못했어요</p>'); });
}

/* 프로가 회원에게 한 말 전부 — 스윙에 단 답변 + 나의 코스에 남긴 한 줄. 새것부터 */
const roadTold = () => (rdData().says || []).map((s, i) => ({ on: s.on, i, t: s.t }))
  .concat((window.__COMMENTS || []).map(c => ({ on: rdDay(new Date(c.at)), i: -1, at: +new Date(c.at), t: c.body || '사진으로 답했어요', c })))
  .concat(window.__DAYS.filter(d => d.reply).map(d => ({ on: rdDay(new Date(d.replied_at)), i: -1, at: +new Date(d.replied_at), t: d.reply, d })))
  .sort((a, b) => b.on - a.on || b.i - a.i || (b.at || 0) - (a.at || 0));
/* 프로가 챙긴 기록 — 목표·통과·한 줄에, 앱에 이미 있는 「스윙 확인」과 「답변」을 합친다 */
function roadLog() {
  const m = rdData(), out = [], day = t => rdDay(new Date(t));
  if (m.made) out.push([m.made, '목표 ' + m.goals.filter(g => g.t).length + '개를 정했어요']);
  (m.says || []).forEach(s => { if (!s.mv) out.push([s.on, '“' + s.t + '”']); });
  const moved = new Set();
  (m.moves || []).forEach(v => { if (v.sw) moved.add(v.on); out.push([v.on, (v.sw ? '스윙을 확인하고 ' : '') + rdN(v.n || 1) + ' 앞으로 보냈어요' + (v.t ? ' · “' + v.t + '”' : '')]); });
  m.goals.forEach(g => { if (g.pass && !g.pass.auto) out.push([g.pass.on, '「' + g.t + '」 통과시켰어요' + (rdEarly(g.pass) ? ' · ' + rdEarly(g.pass) : '')]); });
  Object.values(window.__SEEN || {}).forEach(t => { if (!moved.has(day(t))) out.push([day(t), '올린 스윙을 확인했어요']); });
  (window.__COMMENTS || []).forEach(c => out.push([day(c.at), '스윙에 답변을 남겼어요']));
  window.__DAYS.forEach(d => { if (d.seen_at) out.push([day(d.seen_at), rdMd(dyNum(d.day)) + ' ' + d.kind + ' 일정을 ' + (d.reply ? '보고 한마디 남겼어요' : '확인했어요')]); });
  return out.sort((a, b) => b[0] - a[0]).slice(0, 12);
}
/* ── 덮는 창 — 답변(ans) · 목표 전체(goal) ──
   페이지를 옮기지 않는다. 위로 나의 코스가 보이는 채로 덮고, 뒤로 누르면 걷힌다. 폰의 뒤로가기도 같다. */
let rdOpen = null, rdTop = 0, rdFrom = null;
function rdOpenSheet(k) {
  if (k === 'goal' && rdData().empty) return toast('프로가 목표를 정하면 여기서 볼 수 있어요');
  rdFrom = rdOpen === 'ans' && k === 'goal' ? 'ans' : null;
  if (!rdOpen) { try { localStorage.setItem('ns-road-met', '1'); } catch (e) {} try { history.pushState({ rdSheet: 1 }, ''); } catch (e) {} }
  const slide = !rdOpen; rdOpen = k; rdTop = 0; rdSheet(slide);
}
const rdShut = () => { rdOpen = null; dyDraft = null; root().querySelectorAll('.rd-sheet').forEach(x => x.remove()); if (rdWorld && rdHost.isConnected) rdWorld.sync(); };
const rdBackTo = () => { if (rdFrom) { rdOpen = rdFrom; rdFrom = null; rdTop = 0; rdSheet(); return true; } };
const rdLeave = () => { if (rdBackTo()) return; if (history.state && history.state.rdSheet) history.back(); else rdShut(); };
addEventListener('popstate', () => { if (!rdOpen || S.route !== 'rd') return; if (rdBackTo()) { try { history.pushState({ rdSheet: 1 }, ''); } catch (e) {} } else rdShut(); });
function rdSheet(slide) {
  const x = t => String(t || '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), ans = rdOpen === 'ans', day = rdOpen === 'day', name = ans ? '이도형 프로' : day ? '일정 추가하기' : '내 목표', told = roadTold();
  const wait = rdPending();
  root().querySelectorAll('.rd-sheet').forEach(e => e.remove());
  const box = document.createElement('div'); box.className = 'rd-sheet' + (day ? ' day' : '') + (slide ? ' in' : '');
  box.innerHTML = '<div role="dialog" aria-label="' + name + '"><div class="rd-sh"><button type="button" data-rd-back aria-label="뒤로"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"></path></svg></button><b>'
    + name + '</b></div><div class="rd-body">' + (ans ? rdAnsHtml(x, told) : day ? dayHtml() : rdGoalHtml(x)) + '</div>'
    + (ans ? '<div class="rd-foot"><button type="button" data-rd-ask2>질문하기<small>이번 주 ' + quota().left + '회 남음</small></button><button type="button" class="' + (wait ? 'wait' : 'go') + '" data-rd-send>' + (wait ? '스윙 확인 중' : '스윙 보내기') + '</button></div>' : '') + '</div>';
  box.addEventListener('click', e => { const t = e.target, v = t.closest('[data-rd-cm]'); e.stopPropagation();
    if (t === box || t.closest('[data-rd-back]')) rdLeave();
    else if (day && dayClick(t)) return;
    else if (t.closest('[data-rd-ask2]')) askPro();
    else if (t.closest('[data-rd-send]')) wait ? toast('보낸 스윙을 프로가 보고 있어요') : roadSend();
    else if (t.closest('[data-rd-all]')) rdOpenSheet('goal');
    else if (v) goCm(v.dataset.rdCm); });
  if (day) box.addEventListener('input', e => dayInput(e.target));
  if (ans) daySeen();
  const body = box.querySelector('.rd-body');
  if (ans) told.forEach((a, i) => { if (!a.c) return; seeCm(a.c); if (a.c.photos.length) wireShots(body.querySelector('[data-rd-i="' + i + '"]'), a.c.photos); });
  root().style.position = 'relative'; root().appendChild(box);
  body.scrollTop = rdTop; body.addEventListener('scroll', () => { rdTop = body.scrollTop; });
}
/* 답변 — 프로가 한 말이 주인공이다. 지금 할 연습은 한 줄로만 두고(누르면 목표 전체), 말은 새것부터 촘촘히 쌓는다 */
function rdAnsHtml(x, told) {
  const m = rdData(), done = m.cur >= m.goals.length, no = !done && rdBlank(m, m.cur), g = m.goals[m.cur], tag = m.empty ? 'div' : 'button';
  return '<' + tag + (m.empty ? '' : ' type="button" data-rd-all') + ' class="rd-now"><span>지금 할 연습</span><b>' + (done ? '도착했어요' : no ? RD_NONE : x(g.t)) + '</b>' + (m.empty ? '' : '<i>›</i>') + '</' + tag + '>'
    + (told.map((a, i) => '<div class="rd-a sm" data-rd-i="' + i + '"><div class="rd-by"><time>' + rdAgo(a.on) + '</time>' + (a.d ? '<small>' + rdMd(dyNum(a.d.day)) + ' ' + x(a.d.kind) + '</small>' : '')
      + (a.c ? '<button type="button" class="rd-v" data-rd-cm="' + x(a.c.id) + '">내 스윙이랑 같이 보기 ›</button>' : '') + '</div><p>' + x(a.t) + '</p>' + (a.c && a.c.photos.length ? shotStrip(a.c.photos, true) : '') + '</div>').join('')
      || '<div class="rd-a"><p>아직 받은 답변이 없어요.</p></div>');
}
/* 목표 전체 — 정해둔 칸은 전부 보여준다 */
function rdGoalHtml(x) {
  const m = rdData(), n = m.goals.length, all = n * (RD_P + 1), got = rdStop(m), ok = Math.min(m.cur, n);
  return '<div class="rd-aim rd-sum"><span>지금까지</span><b>' + got + '걸음 왔어요</b><p>' + (ok ? '목표 ' + ok + '개 통과 · ' : '') + (got < all ? '도착까지 ' + (all - got) + '걸음' : '길 하나를 다 건넜어요') + '</p></div>' + m.goals.map((g, i) => { const ok = i < m.cur, on = i === m.cur, p = ok && g.pass;
      if (!g.t && !ok) return '<div class="rd-g no' + (on ? ' on' : '') + '"><i>' + (i + 1) + '</i><div><b>' + RD_NONE + '</b></div></div>';
      return '<div class="rd-g ' + (ok ? 'ok' : on ? 'on' : '') + '"><i>' + (ok ? '✓' : i + 1) + '</i><div><b>' + x(g.t || '이름 없음') + '</b><span>'
        + (ok ? (p ? rdMd(p.on) + (p.auto ? ' 지나옴' : ' 통과') + (rdEarly(p) ? ' · ' + rdEarly(p) : '') : '통과') : rdSpan(g.d) + (m.goals.slice(m.cur, i).every(q => q.t) ? ' · ' + rdMd(rdEnd(m, i)) + '까지' : '')) + '</span>'
        + (on ? '<span>' + rdLine(m) + '</span>' : '') + (g.memo ? '<span>' + x(g.memo) + '</span>' : '') + (p && p.t ? '<q>' + x(p.t) + '</q>' : '') + '</div></div>'; }).join('')
    + '<h4>이도형 프로가 챙긴 기록</h4>' + (roadLog().map(l => '<div class="rd-l"><time>' + rdAgo(l[0]) + '</time><span>' + x(l[1]) + '</span></div>').join('') || '<div class="rd-l">아직 없어요</div>');
}
/* 자료가 바뀌었다 (프로가 칸을 열었거나 목표를 고쳤다) */
function roadSync(rebuild) {
  if (rdOpen && S.route === 'rd' && !(rdOpen === 'day' && dayPatch())) rdSheet();
  if (rdWorld && rdHost.isConnected) rdWorld.sync(rebuild);
}

/* 뾱 — 짧은 소리 하나 */
let rdAc = null;
function roadPlop() {
  try {
    rdAc = rdAc || new (window.AudioContext || window.webkitAudioContext)();
    const o = rdAc.createOscillator(), g = rdAc.createGain(), t = rdAc.currentTime;
    o.type = 'sine'; o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(980, t + .085);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.32, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + .15);
    o.connect(g).connect(rdAc.destination); o.start(t); o.stop(t + .17);
  } catch (e) {}
}

/* ── 3D ───────────────────────────────────────────────────────────── */
function makeRoad(host) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const P = RD_P, SP = 17;                       // SP = 칸 사이 거리
  const tags = host.querySelector('.rd-tags'), pop = host.querySelector('.rd-pop');
  const me = rdData;
  const gl = new THREE.WebGLRenderer({ canvas: host.querySelector('canvas'), antialias: true, alpha: true });
  const cx = z => 2.6 * Math.sin(z * .075) + 1.1 * Math.sin(z * .031 + 1);
  const uz = u => -u * SP;
  const stopU = s => { const i = Math.floor(s / (P + 1)), k = s - i * (P + 1); return i + (k ? .19 + (k - 1) * .124 : 0); };
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const sc = new THREE.Scene();
  sc.fog = new THREE.Fog(0xd9efe9, 34, 110);
  const cam = new THREE.PerspectiveCamera(52, 1, .1, 400);
  sc.add(new THREE.HemisphereLight(0xffffff, 0x86b59a, .72));
  const sun = new THREE.DirectionalLight(0xfff0d0, .62);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 26, bottom: -14, near: 1, far: 60 });
  sun.shadow.bias = -.002; sun.shadow.radius = 3;
  sc.add(sun, sun.target);

  const mat = (c, o) => new THREE.MeshPhongMaterial(Object.assign({ color: c, flatShading: true, shininess: 0 }, o));
  const mesh = (g, m, x = 0, y = 0, z = 0, sh = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = sh; o.receiveShadow = true; return o; };
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  /* 네모반듯하지 않게 — 같은 자리 점은 같은 만큼 흔든다 */
  const rough = (g, a) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const h = Math.sin(x * 12.9 + z * 78.2 + y * 3.1) * 43758.5, f = h - Math.floor(h) - .5; if (Math.hypot(x, z) > .05) p.setXYZ(i, x + f * a, y, z - f * a); }
    g.computeVertexNormals(); return g; };

  /* 물 */
  const sea = mesh(new THREE.PlaneGeometry(160, 420), new THREE.MeshBasicMaterial({ color: 0x4fb8ba }), 0, -.35, -120, false);
  sea.rotation.x = -Math.PI / 2; sc.add(sea);
  const wet = new THREE.Mesh(new THREE.PlaneGeometry(160, 420), new THREE.ShadowMaterial({ opacity: .2, color: 0x0c3d4a }));
  wet.rotation.x = -Math.PI / 2; wet.position.set(0, -.33, -120); wet.receiveShadow = true; sc.add(wet);

  const land = new THREE.Group(), road = new THREE.Group(); sc.add(land, road);
  const inst = (g, m, list, cols) => { const o = new THREE.InstancedMesh(g, m, list.length); const d = new THREE.Object3D(), c = new THREE.Color();
    list.forEach((q, i) => { d.position.set(q[0], q[1], q[2]); d.scale.set(q[3], q[4] || q[3], q[3]); d.rotation.y = q[5] || 0; d.updateMatrix(); o.setMatrixAt(i, d.matrix); if (cols) o.setColorAt(i, c.set(cols[i % cols.length])); });
    o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; return o; };

  /* 양쪽 잔디 언덕 · 모래 · 나무 */
  const edge = (z, s) => cx(z) + s * (8.6 + 1.5 * Math.sin(z * .19 + s) + .8 * Math.sin(z * .43));
  const strip = (cols, colr) => { const zs = []; for (let z = 26; z >= -230; z -= 3) zs.push(z);
    const pos = [], w = cols.length; zs.forEach(z => cols.forEach(f => pos.push(...f(z)))); const ix = [];
    for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j; ix.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
    const o = new THREE.Mesh(g, mat(colr, { side: THREE.DoubleSide })); o.receiveShadow = true; return o; };
  [-1, 1].forEach(s => {
    land.add(strip([z => [edge(z, s) - s * .9, -.6, z], z => [edge(z, s) + s * .7, .12, z]], 0xf0dcae));
    land.add(strip([z => [edge(z, s) + s * .5, .05, z], z => [edge(z, s) + s * 1.2, .5, z], z => [edge(z, s) + s * 7, .9 + .5 * Math.sin(z * .2), z],
      z => [edge(z, s) + s * 18, 2.2 + Math.sin(z * .13 + s), z], z => [edge(z, s) + s * 60, 5, z]], 0x7dbb62));
  });
  const cone = [], trunk = [], ball = [], bush = [], sand = [];
  for (let z = 16; z > -215; z -= 3.1) [-1, 1].forEach(s => {
    if (rnd() < .2) return;
    const off = 3 + rnd() * 13, x = edge(z, s) + s * off, y = .55 + off * .09, k = .8 + rnd() * .75;
    if (rnd() < .55) { trunk.push([x, y + .5 * k, z, k]); cone.push([x, y + 1.9 * k, z, 1.25 * k, 1.5 * k, rnd() * 6], [x, y + 3.1 * k, z, .92 * k, 1.35 * k, rnd() * 6]); }
    else { trunk.push([x, y + .6 * k, z, k]); ball.push([x, y + 2.2 * k, z, 1.35 * k, 1.25 * k, rnd() * 6], [x + .8 * k, y + 1.7 * k, z + .3, .8 * k, .8 * k, rnd() * 6]); }
    if (rnd() < .5) bush.push([edge(z, s) + s * (1.6 + rnd()), .6, z + rnd() * 2, .35 + rnd() * .35]);
    if (rnd() < .13) sand.push([edge(z - 1, s) + s * 4.2, .86, z - 1.5, 1.9, 1.9, 0]);
  });
  land.add(inst(new THREE.CylinderGeometry(.14, .2, 1.3, 6), mat(0x7a5636), trunk), inst(new THREE.ConeGeometry(1, 1.5, 7), mat(0xffffff), cone, ['#3f8f5b', '#358150', '#4c9c60']),
    inst(new THREE.IcosahedronGeometry(1, 1), mat(0xffffff), ball, ['#69b055', '#5aa352', '#7dbd58']), inst(new THREE.IcosahedronGeometry(1, 0), mat(0x5ba556), bush));
  const pit = inst(new THREE.CylinderGeometry(1, 1.1, .12, 11), mat(0xf5e5bd), sand); pit.castShadow = false; land.add(pit);

  /* 먼 산과 구름은 카메라를 따라온다 */
  const sky = new THREE.Group(); sc.add(sky);
  [[-70, 34, '#a9d3c4'], [-28, 26, '#bcdfd0'], [22, 38, '#aed7c6'], [66, 27, '#c0e1d3'], [-105, 40, '#bcdfd0'], [104, 36, '#aed7c6']].forEach(([x, r, c]) => {
    const h = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: c, fog: false })); h.scale.set(r, r * .42, r * .5); h.position.set(x, -3, -150); sky.add(h); });
  const cloudM = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), clouds = [];
  [[-34, 34, 1.1], [16, 43, .8], [44, 31, 1.3]].forEach(([x, y, k]) => { const g = new THREE.Group();
    [[0, 0, 4.2], [4.3, -.7, 3], [-4.4, -.8, 2.8], [1.9, 1.5, 3]].forEach(([a, b, r]) => { const o = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), cloudM); o.position.set(a, b, 0); o.scale.y = .62; g.add(o); });
    g.position.set(x, y, -140); g.scale.setScalar(k); sky.add(g); clouds.push(g); });

  /* 잔물결 */
  const rip = []; for (let i = 0; i < 150; i++) { const z = 14 - rnd() * 190; rip.push([cx(z) + (rnd() - .5) * 15, 0, z, .5 + rnd() * .9]); }
  const ripple = inst(new THREE.BoxGeometry(1, .01, .06), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .38 }), rip);
  ripple.position.y = -.31; ripple.castShadow = false; sc.add(ripple);

  /* ── 걷는 사람 (뒤에서 본다) ── */
  const man = new THREE.Group(), body = new THREE.Group(); man.add(body); sc.add(man);
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10);
  const shirt = mat(0xee6a4a, { flatShading: false }), skin = mat(0xf0c39c, { flatShading: false }), pant = mat(0x34495a, { flatShading: false }), white = mat(0xfffdf6, { flatShading: false }), bagm = mat(0x234030, { flatShading: false });
  const limb = (x, y, parts) => { const g = new THREE.Group(); g.position.set(x, y, 0); parts.forEach(o => g.add(o)); body.add(g); return g; };
  const legL = limb(-.2, 1, [mesh(cap(.17, .55), pant, 0, -.42, 0), mesh(new THREE.BoxGeometry(.28, .18, .48), white, 0, -.88, -.07)]);
  const legR = limb(.2, 1, [mesh(cap(.17, .55), pant, 0, -.42, 0), mesh(new THREE.BoxGeometry(.28, .18, .48), white, 0, -.88, -.07)]);
  body.add(mesh(cap(.38, .5), shirt, 0, 1.45, 0), mesh(new THREE.CylinderGeometry(.38, .37, .1, 16), white, 0, 1.12, 0));
  const armL = limb(-.46, 1.76, [mesh(cap(.13, .2), shirt, 0, -.12, 0), mesh(cap(.1, .42), skin, 0, -.42, 0), mesh(new THREE.SphereGeometry(.13, 12, 10), white, 0, -.74, 0)]);
  const armR = limb(.46, 1.76, [mesh(cap(.13, .2), shirt, 0, -.12, 0), mesh(cap(.1, .42), skin, 0, -.42, 0), mesh(new THREE.SphereGeometry(.12, 12, 10), skin, 0, -.74, 0)]);
  armL.rotation.z = -.14; armR.rotation.z = .14;
  const head = new THREE.Group(); head.position.y = 2.33; body.add(head);
  head.add(mesh(new THREE.SphereGeometry(.34, 20, 16), skin), mesh(new THREE.SphereGeometry(.37, 20, 12, 0, 7, 0, 1.5), white, 0, .05, 0), mesh(new THREE.BoxGeometry(.5, .05, .34), white, 0, .08, -.42), mesh(new THREE.CylinderGeometry(.375, .375, .07, 20), bagm, 0, .07, 0));
  /* 가방 · 금테 · 입구는 윗면 높이가 서로 달라야 한다 — 같으면 두 색이 번갈아 비쳐 회오리처럼 보인다 */
  const bag = new THREE.Group(); bag.position.set(.05, 1.42, .52); bag.rotation.set(.1, 0, -.42); body.add(bag);
  bag.add(mesh(new THREE.CylinderGeometry(.27, .22, 1.25, 14), bagm), mesh(new THREE.CylinderGeometry(.285, .285, .13, 14), mat(0xd9b36a, { flatShading: false }), 0, .58, 0), mesh(new THREE.CylinderGeometry(.235, .235, .04, 14), mat(0x1d2a24), 0, .65, 0, false), mesh(new THREE.BoxGeometry(.3, .42, .12), mat(0x2f5642), 0, -.12, .23));
  [[-.1, .05, .5, 0xe9edf0], [.1, .02, .62, 0xe9edf0], [0, -.1, .42, 0xe9edf0], [.02, .13, .78, 0x1d2a24]].forEach(([x, z, l, c], i) => { bag.add(mesh(new THREE.CylinderGeometry(.018, .018, l, 6), mat(0xc9d2d6), x, .62 + l / 2, z)); bag.add(mesh(i === 3 ? new THREE.SphereGeometry(.13, 10, 8) : new THREE.BoxGeometry(.17, .1, .06), mat(c), x + .04, .64 + l, z)); });
  man.scale.setScalar(1.12);

  /* ── 프로 — 길을 밟지 않는다. 뗏목을 타고 회원 옆에 떠서 따라가며 응원한다 ── */
  const pro = new THREE.Group(), pm = man.clone(true), pb = pm.children[0], proShirt = mat(0x234030, { flatShading: false }), dark = mat(0x1d2a24);
  pm.traverse(o => { if (o.material === shirt) o.material = proShirt; });
  pb.remove(pb.children[7]);                       // 골프백은 회원 것만
  const proL = pb.children[4], proR = pb.children[5], proHead = pb.children[6];
  [-.12, .12].forEach(x => proHead.add(mesh(new THREE.SphereGeometry(.045, 8, 8), dark, x, .0, -.33, false)));
  const wood = [mat(0xa9794a), mat(0xb98755)], logG = new THREE.CylinderGeometry(.21, .21, 2.7, 9).rotateX(Math.PI / 2), plank = new THREE.BoxGeometry(2.2, .09, .26), rope = mat(0xe8d6a8);
  for (let i = 0; i < 5; i++) pro.add(mesh(logG, wood[i % 2], (i - 2) * .42, 0, i % 2 ? .08 : -.06));
  [-.85, .85].forEach(z => pro.add(mesh(plank, rope, 0, .22, z)));
  pm.position.y = .2; pro.add(pm); sc.add(pro);
  const wake = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.72, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .4 }));
  wake.rotation.x = -Math.PI / 2; wake.position.y = -.1; wake.scale.y = 1.12; pro.add(wake);
  /* 뗏목 자리 — 오른쪽 강, 회원보다 조금 앞. 큰 돌 옆은 피하고 큰 돌과 큰 돌 사이에 뜬다
     (u 의 소수 자리 .3 ~ .7 이 그 사이다). 왼쪽 물은 필드 깃발 자리로 비워 둔다 */
  const raftTo = () => { let u = man.position.z / -SP + .45; const i = Math.floor(u), f = u - i;
    u = f < .3 ? i + .3 : f > .7 ? (f < .9 ? i + .7 : i + 1.3) : u; const z = uz(u);
    return [Math.min(cx(z) + 4.9, edge(z, 1) - 2.7), z]; };

  /* ── 돌 · 자물쇠 · 깃발 ── */
  const stoneG = rough(new THREE.CylinderGeometry(2.35, 2.75, .85, 11), .34), turfG = rough(new THREE.CylinderGeometry(2.02, 2.2, .16, 11), .26), pebG = rough(new THREE.CylinderGeometry(.66, .8, .5, 7), .17);
  const foamG = new THREE.RingGeometry(2.75, 3.15, 28), foamM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .42 }), foamS = new THREE.RingGeometry(.8, .98, 16);
  const ON = new THREE.Color('#e8dcc4'), OFF = new THREE.Color('#8fa3a6'), GRASS = new THREE.Color('#86c665'), DULL = new THREE.Color('#a9b9ba');
  const flat = (g, x, z) => { const o = new THREE.Mesh(g, foamM); o.rotation.x = -Math.PI / 2; o.position.set(x, -.3, z); return o; };
  const lockOf = () => { const g = new THREE.Group(), gold = mat(0xf2b134, { shininess: 60 }); const sh = new THREE.Group();
    sh.add(mesh(new THREE.TorusGeometry(.36, .095, 8, 18, Math.PI), mat(0xe8eef0, { flatShading: false })), mesh(new THREE.CylinderGeometry(.095, .095, .3, 8), mat(0xe8eef0), -.36, -.13, 0), mesh(new THREE.CylinderGeometry(.095, .095, .3, 8), mat(0xe8eef0), .36, -.13, 0));
    sh.position.y = .55; g.add(sh, mesh(new THREE.BoxGeometry(1.15, .95, .42), gold, 0, 0, 0), mesh(new THREE.CylinderGeometry(.13, .13, .46, 12).rotateX(Math.PI / 2), mat(0x5b3d0c), 0, .06, 0), mesh(new THREE.BoxGeometry(.1, .3, .46), mat(0x5b3d0c), 0, -.12, 0)); g.userData.sh = sh; return g; };
  const flagOf = (c, h = 3.6) => { const g = new THREE.Group(), cl = mesh(new THREE.PlaneGeometry(1.5, .95, 8, 1).translate(.75, 0, 0), mat(c, { side: THREE.DoubleSide, flatShading: false }), .05, h - .5, 0);
    g.add(mesh(new THREE.CylinderGeometry(.05, .05, h, 8), white, 0, h / 2, 0), cl); g.userData.cl = cl; return g; };
  const isle = (r, c) => { const g = new THREE.Group(), k = r / 2.35; const a = mesh(stoneG, mat('#e8dcc4'), 0, -.12, 0), b = mesh(turfG, mat('#86c665'), 0, .36, 0), d = mesh(new THREE.CylinderGeometry(1.35, 1.35, .05, 20), mat('#a7dc80'), 0, .45, 0, false), f = flat(foamG, 0, 0);
    g.add(a, b, d, f); g.scale.set(k, 1, k); const fl = flagOf(c); fl.position.y = .45; fl.scale.set(1 / k, 1, 1 / k); g.add(fl); g.userData.cl = fl.userData.cl; return g; };

  let pebs = [], from0 = 0, bigT = -9;
  let stones = [], flags = [], fin = null, at = 0, hop = null, camU = 0, look = 0, lookT = null, vel = 0, homing = false, held = 0, lab = '', sparks = [], built = null, shown = 0, hold = 0, joy = 0;
  const posOf = s => { const u = stopU(s), z = uz(u); return new THREE.Vector3(cx(z), Number.isInteger(u) ? .44 : .08, z); };

  /* 밟고 온 작은 돌에는 이끼가 낀다 — 온 만큼 초록이 된다 */
  const moss = () => pebs.forEach((o, s) => o.material.color.set(s <= at ? '#8fce6a' : s % 2 ? '#cfc7b4' : '#dbd3c0'));
  /* 길을 깐다. from = 마지막으로 본 자리(칸 번호 · 돌 번호) */
  const build = from => {
    road.clear(); pebs = []; stones = []; flags = []; const m = me(), n = m.goals.length;
    shown = Math.min(from ? from.cur : m.cur, m.cur);
    m.goals.forEach((g, i) => { const z = uz(i), x = cx(z), q = new THREE.Group(), a = mesh(stoneG, mat('#fff'), 0, -.12, 0), b = mesh(turfG, mat('#fff'), 0, .36, 0), op = i <= shown;
      q.position.set(x, 0, z); q.rotation.y = i * 1.7; if (!i) q.scale.set(RD_FIRST, 1, RD_FIRST); a.material.color.copy(op ? ON : OFF); b.material.color.copy(op ? GRASS : DULL); q.add(a, b, flat(foamG, 0, 0)); road.add(q);
      const lk = lockOf(); lk.position.set(x, 1.9, z); lk.visible = !op && !!g.t; road.add(lk); stones.push({ a, b, lk, open: op, t: 1 }); });
    for (let s = 1; s < n * (P + 1); s++) if (s % (P + 1)) { const v = posOf(s), o = mesh(pebG, mat(s % 2 ? '#cfc7b4' : '#dbd3c0'), v.x, -.15, v.z); o.rotation.y = s * 2.1; pebs[s] = o; road.add(o, flat(foamS, v.x, v.z)); }
    fin = isle(3.1, '#e2a834'); fin.position.set(cx(uz(n)), 0, uz(n) - .6); road.add(fin);
    rdFlags().forEach(q => { const f = isle(1.75, q.c); road.add(f); flags.push(f); });
    placeFlags(true); shirt.color.set(m.shirt || '#ee6a4a');
    at = Math.min(from ? from.at : 1e9, rdStop(m)); hop = null; from0 = at; moss(); camU = stopU(at); look = vel = 0; lookT = null; homing = false; hold = from && from.at < rdStop(m) ? .7 : 0;
    man.position.copy(posOf(at)); const rt = raftTo(); pro.position.set(rt[0], -.2, rt[1]); built = m.id; retag();
  };
  /* 필드 날 → 길 위의 자리. 그날쯤 어느 칸에 가 있을지로 정한다 */
  const fieldU = on => { const m = me(), n = m.goals.length; let i = m.cur, e = (i < n ? rdStep(m) / (P + 1) * m.goals[i].d : 0) + (on - rdToday());
    while (i < n && e > m.goals[i].d) { e -= m.goals[i].d; i++; } return i >= n ? n + .12 : i + e / m.goals[i].d; };
  /* 깃발 섬은 모두 왼쪽 물에. 날짜가 붙어 있으면 겹치지 않게 뒤엣것을 조금 민다 */
  const placeFlags = now => { let was = 1e9; rdFlags().map((f, j) => [f, j]).sort((a, b) => a[0].on - b[0].on).forEach(([f, j]) => { const o = flags[j]; if (!o) return; o.visible = f.show; if (!f.show) return;
    const u = Math.max(fieldU(f.on), stopU(rdStop(me())) + .13), z = Math.min(uz(u), was - 4.6); was = z; o.userData.to = [cx(z) - 4.9, z]; if (now) o.position.set(o.userData.to[0], 0, z); }); };

  const burst = (v, big) => { if (calm) return; const cs = ['#f2b134', '#ffffff', '#ee6a4a', '#86c665']; for (let i = 0; i < (big ? 34 : 18); i++) { const o = new THREE.Mesh(new THREE.BoxGeometry(.2, .2, .06), new THREE.MeshBasicMaterial({ color: cs[i % 4] }));
      o.position.copy(v); const a = Math.random() * 6.3, p = 2 + Math.random() * 4; o.userData = { v: new THREE.Vector3(Math.cos(a) * p, 4 + Math.random() * 5, Math.sin(a) * p), t: 0 }; sc.add(o); sparks.push(o); } };
  /* 칸에 내려앉은 순간 */
  const landed = i => { const m = me(), was = m.goals[i - 1], nx = m.goals[i]; if (!was || m.empty) return; const box = pop.querySelector('i');
    box.innerHTML = '<b></b><span></span>'; box.firstChild.textContent = (was.t || '이번 칸') + (was.pass && was.pass.auto ? ' 지나왔어요' : ' 통과'); box.lastChild.textContent = (rdEarly(was.pass) ? '예상보다 ' + rdEarly(was.pass) + ' 왔어요\n' : '') + (!nx ? '도착했어요' : nx.t ? '다음 목표를 향해 나아가세요' : '다음 목표는 프로가 정하고 있어요'); shout('뾱!'); };
  /* 프로가 확인하고 작은 돌만큼 보내준 순간 */
  const nudge = k => { const m = me(), v = (m.moves || [])[(m.moves || []).length - 1]; if (m.empty) return; const box = pop.querySelector('i');
    box.innerHTML = '<b></b><span></span>'; box.firstChild.textContent = rdN(k) + ' 앞으로'; const left = P + 1 - rdStep(m); box.lastChild.textContent = (m.cur + 1 < m.goals.length ? '다음 목표까지 ' : '도착까지 ') + rdN(left) + ' 남았어요';
    burst(man.position.clone().setY(1.6)); shout(v && v.on === rdToday() ? (v.sw ? '확인!' : '좋아요!') : '오늘도!'); };
  const shout = t => { pop.firstElementChild.textContent = t; rdAgain(pop, 'on'); roadPlop();
    tags.style.opacity = 0; clearTimeout(tagT); tagT = setTimeout(() => { tags.style.opacity = 1; }, 2300); };   // 큰 글자 뒤로 이름표가 비치지 않게

  /* 이름표 — 가까운 것부터 놓고, 겹치면 옆이나 위의 빈자리로 */
  let tagEls = [], tagT = 0;
  const LOCK = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><rect x="2.5" y="7" width="11" height="7.5" rx="1.5" fill="currentColor"/><path d="M5 7V4.8a3 3 0 0 1 6 0V7"/></svg>';
  const met = () => { try { return localStorage.getItem('ns-road-met'); } catch (e) { return 1; } };
  const retag = () => { const m = me(), out = []; tags.textContent = '';
    { let told = 0;   // 목표를 아직 안 받은 회원에게도 같은 말을 한다 — 질문하기 · 스윙 보내기가 프로를 눌러야 열린다
       m.goals.forEach((g, i) => { if (i > m.cur) out.push({ c: g.t ? (i > m.cur + 1 ? ' far' : '') : ' far blank', lock: !!g.t, pri: i === m.cur + 1 ? 3 : g.t ? 1.5 : told ? .5 : 1, t: g.t || (told++ ? '?' : RD_NONE), v: () => [cx(uz(i)), g.t ? 3.05 : 1.5, uz(i)] }); });
      const long = out.find(o => o.t === RD_NONE); if (long) out.push(Object.assign({}, long, { t: '?', pri: .4, but: long })); }   // 설명 놓을 자리가 없으면 물음표라도
    /* 지나온 목표는 뒤로 끌어 볼 때만 */
    if (!m.empty) m.goals.forEach((g, i) => { if (i < m.cur) out.push({ c: ' was', pri: 2.2, on: () => look < -.2, t: '✓ ' + (g.t || '지나온 목표') + (rdEarly(g.pass) ? ' · ' + rdEarly(g.pass) : ''), v: () => [cx(uz(i)), 1.5, uz(i)] }); });
    /* 지금 하는 목표는 회원 머리 위에 */
    if (m.cur < m.goals.length) out.push({ c: ' me', pri: 4, t: m.empty ? '첫 목표 기다리는 중' : rdBlank(m, m.cur) ? '다음 목표 기다리는 중' : m.goals[m.cur].t + ' 중', v: () => [man.position.x, man.position.y + 3.1, man.position.z] });
    out.push({ c: ' pro' + (S.unread || dyNew().length ? ' new' : ''), pro: 1, pri: 2.5, t: S.unread || dyNew().length ? '새 답변 ›' : rdPending() ? '스윙 확인 중' : met() ? '이도형 프로 ›' : '저를 눌러보세요 ›', v: () => [pro.position.x, 3.2, pro.position.z] });
    rdFlags().forEach((f, j) => { const d = f.on - rdToday(); if (f.show) out.push({ c: ' play', fc: f.c, pri: 2, t: (d ? 'D-' + d : '오늘') + ' ' + f.at + (f.ok ? ' ✓' : ''), v: () => flags[j] ? [flags[j].position.x, 4.4, flags[j].position.z] : [0, 0, 99] }); });
    if (m.cur < m.goals.length && !m.empty) out.push({ c: ' end', t: '도착', v: () => [fin.position.x, 4.4, fin.position.z] });
    out.forEach(o => { const el = o.el = document.createElement('div'); el.className = 'rd-tag' + o.c; if (o.fc) el.style.setProperty('--fc', o.fc); if (o.lock) el.innerHTML = LOCK; el.append(o.t); tags.append(el); o.w = el.offsetWidth; o.hh = el.offsetHeight; }); tagEls = out; };
  const vv = new THREE.Vector3(), TOP = 46;
  const drawTags = () => { /* 머리줄 글자와 단추 자리는 비워 둔다 */
    const put = [{ l: 0, r: 136, t: 44, b: 96 }, { l: W - 92, r: W, t: 44, b: 96 }, { l: 0, r: 142, t: H - 58, b: H }], floor = H - 24;
    tagEls.map(o => { const [x, y, z] = o.v(); vv.set(x, y, z); const dist = cam.position.z - z; vv.project(cam); return { o, dist, x: (vv.x * .5 + .5) * W, y: (-vv.y * .5 + .5) * H, ok: dist > 4 && dist < 92 && (!o.on || o.on()) }; })
      .sort((a, b) => (b.o.pri || 0) - (a.o.pri || 0) || a.dist - b.dist).forEach(q =>   /* 다음 목표 → 필드 날 → 나머지 목표 순으로 자리를 잡는다 */ { const { o } = q, base = q.y - o.hh - 8, mid = q.x - o.w / 2; let hit = null;
        if (q.ok && q.x > -30 && q.x < W + 30 && q.y < floor) { const side = o.w / 2 - 16;
          /* 프로 이름표는 머리 바로 위에만 — 높이 올리면 줄이 목표 글씨를 가로지른다 */
          for (const up of o.pro ? [0] : [0, 28, 56, 84]) for (const dx of o.pri === 2 ? [-side, -side / 2, 0, side / 2] : [0, -side / 2, side / 2, -side, side]) { if (hit) break; const L = Math.max(8, Math.min(W - o.w - 8, mid + dx)), t = base - up;
            if (t < TOP || put.some(p => L < p.r + 4 && L + o.w > p.l - 4 && t < p.b + 4 && t + o.hh > p.t - 4)) continue; hit = [L, t]; }
          /* 위가 꽉 찼으면 돌 바로 옆에 */
          const gap = 150 / q.dist + 12, y = q.y + 160 / q.dist - o.hh / 2;
          for (const L of [q.x + gap, q.x - gap - o.w]) if (!hit && L > 6 && L + o.w < W - 6 && y > TOP && !put.some(p => L < p.r + 4 && L + o.w > p.l - 4 && y < p.b + 3 && y + o.hh > p.t - 3)) hit = [L, y, 1]; }
        if (!hit || (o.but && o.but.el.style.visibility === 'visible')) { o.el.style.visibility = 'hidden'; return; }
        const [l, top, beside] = hit; put.push({ l, r: l + o.w, t: top, b: top + o.hh }); o.el.style.visibility = 'visible';
        o.el.style.setProperty('--sx', Math.max(10, Math.min(o.w - 10, q.x - l)) + 'px'); o.el.style.setProperty('--stem', (beside ? 0 : 8 + base - top) + 'px'); o.el.style.transform = `translate(${l.toFixed(1)}px,${top.toFixed(1)}px)`; }); };

  /* 위 머리줄이 덮는 만큼은 화면으로 치지 않는다 */
  let W = 0, H = 0;
  /* 끌기 — 보고 있는 자리의 물길이 손가락을 그대로 따라오게, 거기서 한 칸이 화면 몇 픽셀인지 재서 움직인다 */
  const slide = dy => { if (!W) return; const z = uz(camU + look), py = q => { vv.set(cx(q), 0, q).project(cam); return -vv.y * .5 * H; }, px = Math.max(4, py(z) - py(z - 1));
    look = Math.max(-camU, Math.min(Math.max(0, me().goals.length - camU - .35), look + dy / px / SP)); };
  const fit = () => { if (!host.isConnected || !host.clientWidth) return;
    W = host.clientWidth; H = host.clientHeight; const top = 70, see = H - top - 40;
    gl.setSize(W, H, false); cam.aspect = W / see; cam.setViewOffset(W, see, 0, -top, W, H); };
  new ResizeObserver(fit).observe(host);

  let last = 0, T = 0, run = false;
  const frame = t => { if (!host.isConnected) { run = false; return; } requestAnimationFrame(frame); if (!document.hidden) step(Math.min(.05, (t - last) / 1000)); last = t; };
  const step = dt => { T += dt; const m = me(), goal = rdStop(m);
    if (hold > 0) hold -= dt;
    /* 걷기 — 돌에서 돌로 폴짝 */
    else if (!hop && at !== goal) { const dir = Math.sign(goal - at), to = at + dir, stone = to % (P + 1) === 0, left = Math.abs(goal - at);
      hop = { a: posOf(at), b: posOf(to), to, t: 0, dur: calm ? .01 : dir < 0 ? .13 : stone ? .62 : left > 7 ? .2 : left > 2 ? .34 : .55, h: stone && dir > 0 ? 1.9 : .62, stone: stone && dir > 0 }; }
    let sw = 0;
    if (hop) { hop.t = Math.min(1, hop.t + dt / hop.dur); const k = hop.t; man.position.lerpVectors(hop.a, hop.b, k); man.position.y += Math.sin(k * Math.PI) * hop.h; sw = Math.sin(k * Math.PI) * (hop.to % 2 ? 1 : -1);
      const dx = hop.b.x - hop.a.x, dz = hop.b.z - hop.a.z; const ry = Math.atan2(-dx, -dz) * (dz > 0 ? 0 : 1); man.rotation.y += (ry - man.rotation.y) * Math.min(1, dt * 10);
      if (k === 1) { at = hop.to; const i = at / (P + 1); if (hop.stone && i > shown) { shown = i; burst(hop.b.clone().setY(1.2), true); landed(i); bigT = T; } if (at === goal) { if (at > from0 && !hop.stone && T - bigT > 2.6) nudge(at - from0); from0 = at; } hop = null; moss(); remember(); } }
    else { man.position.copy(posOf(at)); body.scale.y = calm ? 1 : 1 + Math.sin(T * 2.4) * .012; man.rotation.y *= .95; head.rotation.y = calm ? 0 : Math.sin(T * .7) * .28; }
    legL.rotation.x = sw * .95; legR.rotation.x = -sw * .95; armL.rotation.x = -sw * .8; armR.rotation.x = sw * .8; bag.rotation.x = .1 + Math.abs(sw) * .08;
    /* 프로 */
    const rt = raftTo(), e = Math.min(1, dt * 1.7), gx = (rt[0] - pro.position.x) * e;
    pro.position.x += gx; pro.position.z += (rt[1] - pro.position.z) * e; pro.position.y = -.2 + (calm ? 0 : Math.sin(T * 1.7) * .07);
    pro.rotation.z = calm ? 0 : Math.sin(T * 1.3) * .035; pro.rotation.x = calm ? 0 : Math.sin(T * 1.05 + 1) * .025;
    pm.rotation.y = Math.PI - .4;                     // 회원 쪽을 본다
    /* 회원이 걸으면 두 팔 들어 응원하고, 서 있을 땐 가끔 손을 흔든다 */
    joy = hop ? 1.4 : Math.max(0, joy - dt); const both = !calm && joy > 0, wave = !calm && T % 5 < 1.9;
    pm.position.y = .2 + (both ? Math.abs(Math.sin(T * 7)) * .22 : 0);
    proR.rotation.z = both || wave ? 2.5 + Math.sin(T * 11) * .3 : .14; proL.rotation.z = both ? -2.5 + Math.sin(T * 11) * .3 : -.14;
    /* 자물쇠 */
    stones.forEach((s, i) => { const open = i <= m.cur; if (open !== s.open && hold <= 0) { s.open = open; s.t = 0; if (open) { burst(new THREE.Vector3(s.lk.position.x, 2, s.lk.position.z)); roadPlop(); } }
      if (s.t >= 1) s.lk.visible = !s.open && !rdBlank(m, i);
      if (s.t < 1) { s.t = Math.min(1, s.t + dt / .7); const k = s.open ? s.t : 1 - s.t; s.a.material.color.copy(OFF).lerp(ON, k); s.b.material.color.copy(DULL).lerp(GRASS, k); s.lk.visible = k < 1; s.lk.userData.sh.position.y = .55 + Math.min(1, k * 3) * .3; s.lk.userData.sh.rotation.y = Math.min(1, k * 3) * 1.1; const z = k < .35 ? 1 + k : Math.max(.001, 1.35 * (1 - (k - .35) / .65)); s.lk.scale.setScalar(z); }
      if (!calm) { s.lk.rotation.y = Math.sin(T * 1.3 + i) * .45; s.lk.position.y = 1.9 + Math.sin(T * 1.8 + i) * .12; } });
    /* 깃발 */
    [...flags, fin].forEach(f => { if (f.userData.to) { f.position.x += (f.userData.to[0] - f.position.x) * Math.min(1, dt * 4); f.position.z += (f.userData.to[1] - f.position.z) * Math.min(1, dt * 4); }
      if (!calm) { const p = f.userData.cl.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(T * 5 - p.getX(i) * 3.2) * .13 * p.getX(i)); p.needsUpdate = true; } });
    sparks = sparks.filter(o => { const u = o.userData; u.t += dt; u.v.y -= 13 * dt; o.position.addScaledVector(u.v, dt); o.rotation.x += dt * 9; o.rotation.z += dt * 6; if (u.t > 1.5) { sc.remove(o); o.geometry.dispose(); o.material.dispose(); return false; } return true; });
    if (!calm) { ripple.position.x = Math.sin(T * .5) * .4; clouds.forEach((c, i) => { c.position.x += dt * (.35 + i * .12); if (c.position.x > 75) c.position.x = -75; }); foamM.opacity = .36 + Math.sin(T * 1.6) * .09; }
    /* 카메라 — 뒤에서 따라가고, 「앞길 보기」면 끝까지 훑고 돌아온다 */
    const u = man.position.z / -SP; camU += (u - camU) * Math.min(1, dt * 4);
    if (lookT !== null) { lookT += dt; const far = Math.max(0, m.goals.length - camU - .35), k = lookT / (1.4 + far * .75); look = far * (k < .45 ? .5 - .5 * Math.cos(k / .45 * Math.PI) : k < .6 ? 1 : k < 1 ? .5 + .5 * Math.cos((k - .6) / .4 * Math.PI) : 0); if (k >= 1) { lookT = null; look = 0; } }
    if (hop && look && lookT === null && T - held > .6) homing = true;      // 걷기 시작하면 회원에게 돌아온다
    if (homing) { vel = 0; look *= Math.exp(-dt * 5); if (Math.abs(look) < .01) { look = 0; homing = false; } }
    else if (vel) { slide(vel * dt); vel *= Math.exp(-dt * 3.4); if (Math.abs(vel) < 12) vel = 0; }
    const say = away() ? '내 자리로' : '앞길 보기'; if (say !== lab || !built) { lab = say; const el = document.querySelector('[data-rd-look] span'); if (el) el.textContent = say; }
    const z = uz(camU + look), x = cx(z); cam.position.set(cx(z + 6) * .75 + .5, 12.97, z + 14.24); cam.lookAt(cx(z - 10) * .8, -.6, z - 10.6);
    sky.position.set(cam.position.x * .9, 0, cam.position.z); sun.target.position.set(x, 0, z - 6); sun.position.set(x - 11, 19, z + 4);
    if (W) { gl.render(sc, cam); drawTags(); } };
  const away = () => lookT === null && !homing && Math.abs(look) > .2;
  const remember = () => { const m = me(); if (!m.empty) rdSeen.put(m.id, { cur: shown, at, day: rdToday() }); };

  return {
    enter() { const m = me();
      if (built !== m.id) { const seen = rdSeen.get(m.id); build(seen); if (seen && seen.day < rdToday()) roadNight(); }
      fit(); retag(); placeFlags(true); lab = ''; pop.classList.remove('on'); clearTimeout(tagT); tags.style.opacity = 1; remember();
      if (!run) { run = true; last = performance.now(); requestAnimationFrame(frame); } },
    sync(rebuild) { fit(); if (rebuild || built !== me().id) build(rebuild ? null : rdSeen.get(me().id)); else { shown = Math.min(shown, me().cur); retag(); placeFlags(); } remember(); },
    /* (x, y) 가 프로 몸이나 이름표 위인가 */
    onPro(x, y) { if (!pro.visible || !W) return false;
      const at = h => { vv.set(pro.position.x, h, pro.position.z).project(cam); return [(vv.x * .5 + .5) * W, (-vv.y * .5 + .5) * H]; };
      const [hx, hy] = at(3), [, fy] = at(-.3), r = Math.max(26, (fy - hy) * .42), o = tagEls.find(t => t.pro), b = o && o.el.style.visibility === 'visible' && o.el.getBoundingClientRect(), h = host.getBoundingClientRect(), k = h.width / W;
      return (Math.abs(x - hx) < r && y > hy - 8 && y < fy + 8) || !!(b && x > (b.left - h.left) / k - 6 && x < (b.right - h.left) / k + 6 && y > (b.top - h.top) / k - 9 && y < (b.bottom - h.top) / k + 9); },
    /* (x, y) 가 빈 징검다리나 그 이름표 위인가 */
    onBlank(x, y) { const m = me(); return !!W && m.goals.some((g, i) => { if (g.t || i <= m.cur) return false; const z = uz(i), at = h => { vv.set(cx(z), h, z).project(cam); return [(vv.x * .5 + .5) * W, (-vv.y * .5 + .5) * H, vv.z]; };
      const [sx, sy, sz] = at(.3), [, ty] = at(2.6), r = Math.max(24, 900 / (cam.position.z - z)); return sz < 1 && Math.abs(x - sx) < r && y > ty - 14 && y < sy + r * .5; }); },
    /* 시험이 자리를 재는 창구 */
    spots() { const { x, z } = pro.position, u = z / -SP; return { pro: { side: x - cx(z), dry: edge(z, 1) - .9 - 1.1 - x, gap: u - Math.floor(u), ahead: man.position.z - z }, flags: flags.filter(f => f.visible).map(f => f.position.x - cx(f.position.z)) }; },
    peek() { vel = 0; homing = false; look = 0; lookT = 0; }, step,
    drag(dy) { lookT = null; homing = false; vel = 0; held = T; slide(dy); }, fling(v) { vel = calm ? 0 : v; if (v) homing = false; held = T; },
    home() { homing = true; }, get away() { return away(); }, get look() { return look; }, get at() { return at; },
  };
}
