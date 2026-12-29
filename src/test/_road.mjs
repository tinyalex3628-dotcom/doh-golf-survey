/* 나의 코스(징검다리 길) — 앱의 둘째 기둥. 아직 꺼져 있어서 시안 빌드로 본다.
     python3 build_v3.py && python3 build_v3.py --preview 를 먼저 돌린다
   ① 배포본에는 탭이 안 생긴다 (꺼져 있다)
   ② 켜면 탭바가 있는 화면 전부에 홈 옆 한 칸이 생기고, 다른 다섯 칸은 그대로 눌린다
   ③ 정한 기간에 맞춰 걷다가 코앞에서 멈춘다. 검사받고 프로가 승인해야 건넌다
   ④ 프로가 열면 건너간다 — 회원이 딴 화면에 있었어도 들어올 때 그 순간을 본다
   ⑤ 목표가 아직 없는 회원에게는 「준비 중」으로 선다
   ⑥ 질문하기는 진짜 질문 창을 연다 */
import { chromium } from 'playwright-core';
import path from 'node:path';
const HERE = path.dirname(new URL(import.meta.url).pathname);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let bad = 0;
const check = (n, ok, more) => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', n, more === undefined ? '' : JSON.stringify(more)); };
const errs = [];
const open = async (file, ctx) => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
  await p.route(/^https?:/, r => r.abort()); await p.goto('file://' + path.join(HERE, '..', file), { waitUntil: 'domcontentloaded' }); return p; };
const TABBED = ['2a', '2b', '2g', '2f', '2i', '2e', '03', 'ge', '09'];
const bars = ids => { const out = {}; ids.forEach(id => { jump(id); const h = byText('홈').map(e => e.closest('[data-tab]') || e.parentElement).find(t => t.parentElement.childElementCount >= 5);
  out[id] = h ? [...h.parentElement.children].map(c => c.textContent.trim()).join(' ') : '탭바 없음'; }); return out; };

const c1 = await b.newContext({ viewport: { width: 390, height: 844 } });
let p = await open('nextswing-v3.html', c1); await p.waitForTimeout(500);
let r = await p.evaluate(bars, TABBED);
check('배포본에는 탭이 없다', Object.values(r).every(t => t === '홈 연습기록 스윙 레슨기록 마이'), r);
await c1.close();

const c2 = await b.newContext({ viewport: { width: 390, height: 844 } });
p = await open('nextswing-preview.html', c2);
await p.waitForFunction(() => window.__pv && rdWorld);
p.setDefaultTimeout(8000);
const run = s => p.evaluate(s => { for (let i = 0; i < s * 12; i++) rdWorld.step(1 / 12); return rdWorld.at; }, s);
r = await p.evaluate(bars, TABBED);
check('시안에는 홈 옆에 한 칸', Object.values(r).every(t => t === '홈 나의 코스 연습기록 스윙 레슨기록 마이'), r);
r = await p.evaluate(() => { const to = {}; ['홈', '연습기록', '스윙', '레슨기록', '마이', '나의 코스'].forEach(t => { jump('rd'); if (t === '나의 코스') jump('2b'); byText(t).pop().click(); to[t] = S.route; }); return to; });
check('여섯 칸이 다 제자리로 간다', r['홈'] === '2a' && r['연습기록'] === '2b' && r['스윙'] === 'ge' && r['레슨기록'] === '2f' && r['마이'] === '2e' && r['나의 코스'] === 'rd', r);

const from = await run(1);
check('아래 카드가 없다', await p.evaluate(() => !document.querySelector('.rd-card,[data-rd-card]') && rdHost.parentElement.children.length === 2));
const met = async () => { const q = await p.evaluate(() => { scrollTo({ top: 0, behavior: 'instant' }); rdWorld.step(1 / 30); const t = document.querySelector('.rd-tag.pro').getBoundingClientRect(); return { x: t.left + t.width / 2, y: t.top + t.height / 2, t: document.querySelector('.rd-tag.pro').textContent }; }); await p.mouse.click(q.x, q.y); await p.waitForTimeout(400); return q.t; };
const shut = async () => { await p.click('[data-rd-back]'); await p.waitForTimeout(150); };
const line = () => p.evaluate(() => rdLine(rdData()));

/* 목표마다 정한 기간에 맞춰 걷는다 */
const skip = d => p.evaluate(d => { __ROADSKIP = d; roadSync(); }, d);
await skip(4); check('2주 목표면 아흐레 지나 세 걸음', (await run(3)) === 3);
await skip(9); check('기간이 차면 다음 목표 코앞', (await run(4)) === 6);
await skip(90); check('더 지나도 코앞에서 멈춘다', (await run(4)) === 6);
await skip(0); await run(4);
await p.selectOption('#g0d', '28'); check('기간을 바꿔도 서 있는 자리는 그대로', (await run(2)) === from);
r = await p.textContent('#p-in'); await p.selectOption('#g0d', '14');
check('언제쯤 닿을지 프로에게 보인다', /이대로면 .*월 .*일/.test(r), r);
await run(1);

/* 프로를 누르면 전부 거기 있다 */
check('처음엔 눌러보라고 말한다', (await met()) === '저를 눌러보세요 ›');
r = await p.textContent('.rd-sheet');
check('목표 · 답변 · 질문하기 · 스윙 보내기가 다 있다', /지금 할 연습백스윙 수정/.test(r) && /왼팔 많이/.test(r) && /질문하기이번 주 2회 남음/.test(r) && /스윙 보내기/.test(r));
/* 보내기 → 확인 → 한 걸음 */
await p.click('[data-rd-send]'); await p.waitForTimeout(250);
check('보내면 확인을 기다린다', (await p.textContent('[data-rd-send]')) === '스윙 확인 중' && /확인을 기다려요/.test(await line()));
await shut();
check('조종판에 스윙이 왔다고 뜬다', /스윙을 보냈어요/.test(await p.textContent('#p-in')) && (await p.textContent('#p-open')) === '스윙 확인하고 한 걸음 앞으로');
await p.fill('#p-say', '톱 자세 좋아요'); await p.click('#p-open'); await p.waitForTimeout(250);
check('확인하면 한 걸음 나아간다', (await run(3)) === from + 1 && (await p.textContent('.rd-pop')).startsWith('확인!한 걸음 앞으로'), await p.textContent('.rd-pop'));
check('한 번 본 뒤엔 이름만', (await met()) === '이도형 프로 ›');
check('같이 남긴 말이 맨 위 답변', (await p.textContent('.rd-a p')) === '톱 자세 좋아요' && /오늘 한 걸음 전진/.test(await line()), await line());
await shut();
await p.click('#p-two'); await p.waitForTimeout(200);
check('두 걸음도 된다', (await run(4)) === from + 3 && /두 걸음 앞으로/.test(await p.textContent('.rd-pop i')));
await p.evaluate(() => { __ROAD.step = 6; roadSync(); });
check('다음 목표 코앞에서 멈춘다', (await run(5)) === 6);
/* 코앞 — 검사 → 돌려보냄 → 다시 → 승인 */
check('코앞이면 검사받으라고 한다', (await met()) === '검사받으세요 ›' && /통과 검사 받기/.test(await p.textContent('[data-rd-send]')), await line());
await p.click('[data-rd-req]'); await p.waitForTimeout(200);
check('영상 없이도 청할 수 있다', (await p.textContent('[data-rd-send]')) === '검사 중' && /검사를 기다리고/.test(await line()) && /영상 없이 요청했어요/.test(await p.textContent('#p-in')) && /통과 승인/.test(await p.textContent('#p-open')));
await shut(); await p.click('#p-two'); await p.waitForTimeout(250);
check('조금 더 연습하라고 돌려보낸다', (await run(2)) === 6 && (await met()) === '조금만 더! ›' && (await p.textContent('.rd-a p')) === '조금만 더 다듬고 다시 보내주세요' && /다시 검사 받기/.test(await p.textContent('[data-rd-send]')));
await p.click('[data-rd-send]'); await p.waitForTimeout(250); await shut();
await p.evaluate(() => { window.__keep = JSON.stringify(__ROAD); }); await p.click('#p-open'); await p.waitForTimeout(250);
check('승인하면 건너간다', (await run(4)) === 7 && /백스윙 수정 통과/.test(await p.textContent('.rd-pop i')) && await p.evaluate(() => !__ROAD.req && !__ROAD.redo && !__ROAD.sent));
await p.evaluate(() => { Object.assign(__ROAD, JSON.parse(window.__keep), { sent: 0, req: 0 }); __pvSent(0); roadSync(true); return loadComments(); }); await run(1);
await met(); await p.click('[data-rd-all]'); await p.waitForTimeout(150);
r = await p.textContent('.rd-sheet');
check('얼마나 왔는지 센다', /6걸음 왔어요/.test(r) && /2주 목표 · 6일째/.test(r) && /코앞이에요/.test(r) && /스윙을 확인하고 한 걸음 앞으로 보냈어요/.test(r));
check('큰 징검다리 일곱, 안 정한 넷은 설명이 붙는다', await p.evaluate(() => document.querySelectorAll('.rd-g').length === 7 && [...document.querySelectorAll('.rd-g.no')].filter(e => /아직 목표가 설정되지 않았어요/.test(e.textContent)).length === 4));
await p.goBack(); await p.waitForTimeout(150);
check('목표에서 뒤로 가면 프로 창으로', await p.evaluate(() => /지금 할 연습/.test(document.querySelector('.rd-sheet').textContent)));
await p.goBack(); await p.waitForTimeout(150);
check('폰 뒤로가기로도 창만 걷힌다', await p.evaluate(() => S.route === 'rd' && !document.querySelector('.rd-sheet')));

await p.evaluate(() => { jump('2a'); __ROAD.cur = 1; __ROAD.step = 0; __ROAD.since = rdToday(); });
await p.evaluate(() => jump('rd'));
const before = await p.evaluate(() => rdWorld.at), after = await run(4);
check('딴 화면에 있을 때 열어도 들어오면 건너간다', before === 6 && after === 7, { before, after });
check('무엇을 통과했는지 뜬다', (await p.textContent('.rd-pop i')) === '백스윙 수정 통과다음 목표를 향해 나아가세요');

await p.evaluate(() => { localStorage.setItem('ns-road-z', JSON.stringify({ cur: 0, at: 3, day: rdToday() - 2 })); __ROAD = Object.assign({}, __ROAD, { id: 'z', cur: 1 }); jump('2a'); jump('rd'); });
const b2 = await p.evaluate(() => rdWorld.at);
check('앱을 껐다 켜도 마지막 본 자리에서 이어 걷는다', b2 === 3 && (await run(6)) === 7, b2);

await p.evaluate(() => { __ROAD.goals[0].pass = { on: rdToday(), t: '<b>좋아요</b>' }; rdOpenSheet('goal'); });
r = await p.textContent('.rd-sheet');
check('목표는 정해둔 칸 전부 보인다', await p.evaluate(() => __ROAD.goals.filter(g => g.t).every(g => document.querySelector('.rd-sheet').textContent.includes(g.t))));
check('프로의 통과 한마디와 챙긴 기록이 있다', r.includes('<b>좋아요</b>') && r.includes('올린 스윙을 확인했어요') && r.includes('통과시켰어요'));
await p.click('[data-rd-back]'); await p.waitForTimeout(150);
check('뒤로 누르면 나의 코스로', await p.evaluate(() => S.route === 'rd' && !document.querySelector('.rd-sheet')));

/* 프로를 누르면 답변 창 */
r = await p.evaluate(() => { window.__COMMENTS[0].read = null; S.unread = 1; roadSync(); rdWorld.step(1 / 30);
  const t = document.querySelector('.rd-tag.pro').getBoundingClientRect(), h = rdHost.getBoundingClientRect(); return { x: t.left + t.width / 2, y: t.top + t.height / 2, t: document.querySelector('.rd-tag.pro').textContent, far: rdWorld.onPro(h.width / 2, h.height - 20) }; });
check('안 읽은 답변이 있으면 이름표가 말한다', r.t === '새 답변 ›' && !r.far, r);
await p.mouse.click(r.x, r.y); await p.waitForTimeout(450);
r = await p.evaluate(() => { const s = document.querySelector('.rd-sheet>div'), f = document.querySelector('#stage>div').getBoundingClientRect(); return s && { top: +((s.getBoundingClientRect().top - f.top) / f.height).toFixed(2), txt: s.textContent, unread: S.unread, route: S.route }; });
check('프로를 누르면 답변이 덮이고 위로 10~15% 가 남는다', r && r.route === 'rd' && r.top >= .1 && r.top <= .16, r && r.top);
check('지금 할 연습과 받은 답변이 다 있다', /지금 할 연습/.test(r.txt) && /하체는 좋아졌어요/.test(r.txt) && /그립이 훨씬/.test(r.txt) && /왼팔 많이/.test(r.txt));
check('열면 읽음이 된다', r.unread === 0);
await p.evaluate(() => render());
check('읽는 중에 다시 그려져도 안 닫힌다', await p.evaluate(() => !!document.querySelector('.rd-sheet')));
await p.click('[data-rd-cm]'); await p.waitForTimeout(150);
check('내 스윙이랑 같이 보기', await p.evaluate(() => S.route === 'pc1'));
await p.evaluate(() => back()); await p.waitForTimeout(100);
check('돌아오면 읽던 창 그대로', await p.evaluate(() => S.route === 'rd' && !!document.querySelector('.rd-sheet')));
await p.click('[data-rd-back]'); await p.waitForTimeout(150);
/* 자리 */
r = await p.evaluate(() => { const at = [], keep = [__ROAD.cur, __ROAD.step, __ROAD.since]; __ROAD.since = rdToday();
  for (let c = 0; c <= __ROAD.goals.length; c++) for (const d of [0, 2, 4, 6]) { __ROAD.cur = c; __ROAD.step = d; roadSync(true); for (let i = 0; i < 6; i++) rdWorld.step(.5); at.push(rdWorld.spots()); }
  [__ROAD.cur, __ROAD.step, __ROAD.since] = keep; roadSync(true); return at; });
check('프로는 늘 오른쪽 강, 큰 돌 사이에 있다', !r.some(q => !(q.pro.side > 0 && q.pro.dry > 0 && q.pro.gap >= .29 && q.pro.gap <= .71 && q.pro.ahead > 0)), r.find(q => !(q.pro.side > 0 && q.pro.dry > 0 && q.pro.gap >= .29 && q.pro.gap <= .71 && q.pro.ahead > 0)));
check('필드 깃발은 왼쪽 물에 선다', r.every(q => q.flags.length && q.flags.every(f => f < 0)));
/* 빈 칸 */
await p.evaluate(() => { __ROAD.cur = 2; __ROAD.step = 6; __ROAD.since = rdToday(); roadSync(true); }); await run(2);
r = await p.evaluate(() => [...document.querySelectorAll('.rd-tag.blank')].filter(e => e.style.visibility === 'visible').map(e => e.textContent));
check('길 위 빈 칸에도 설명이 붙는다', r[0] === '아직 목표가 설정되지 않았어요' && r.filter(x => x[0] === '아').length === 1, r);
await p.evaluate(() => { __ROAD.cur = 3; __ROAD.step = 0; __ROAD.since = rdToday() - 40; roadSync(); });
check('빈 칸에 서면 저절로도 안 간다', (await run(6)) === 21 && /정하고 있어요/.test(await line()) && /다음 목표는 프로가 정하고 있어요/.test(await p.textContent('.rd-pop i')), await line());
await p.evaluate(() => { __ROAD.since = rdToday(); __ROAD.cur = 0; __ROAD.step = 2; roadSync(true); }); await run(1);
await met(); await p.click('[data-rd-ask2]');
check('질문하기가 진짜로 이어진다', await p.evaluate(() => !!document.querySelector('[data-ask-sheet]') || /스윙|질문/.test(document.getElementById('toastbox').textContent)), await p.textContent('#toastbox'));
await p.evaluate(() => { rdShut(); __ROAD = null; jump('2a'); jump('rd'); }); await run(1);
check('목표가 없으면 준비 중', await p.evaluate(() => !document.querySelector('.rd-tag') && /목표를 정하면 시작해요/.test(rdLine(rdData()))));
check('빠진 배선 없음', await p.evaluate(() => !window.__MISS.length), await p.evaluate(() => window.__MISS.slice(0, 4)));
console.log('JS 오류', errs.length ? errs : '없음'); if (errs.length) bad++;
console.log(bad ? '실패 ' + bad : '통과');
await b.close(); process.exitCode = bad ? 1 : 0;
