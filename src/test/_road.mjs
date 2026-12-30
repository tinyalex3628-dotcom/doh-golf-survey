/* 나의 코스(징검다리 길) — 앱의 둘째 기둥. 예시 회원이 있는 시안 빌드로 본다.
     python3 build_v3.py && python3 build_v3.py --preview 를 먼저 돌린다
   ① 배포본에 탭이 있고, 스위치를 끄면 사라진다
   ② 켜면 탭바가 있는 화면 전부에 홈 옆 한 칸이 생기고, 다른 다섯 칸은 그대로 눌린다
   ③ 정한 기간에 맞춰 걷고, 기간이 다 되면 저절로 넘어간다. 프로가 승인하면 예상보다 빨리 넘어간다
   ③-2 손으로 끌면 앞길도 지나온 길도 볼 수 있다
   ④ 프로가 열면 건너간다 — 회원이 딴 화면에 있었어도 들어올 때 그 순간을 본다
   ⑤ 목표가 아직 없는 회원에게는 「준비 중」으로 선다
   ⑥ 질문하기는 진짜 질문 창을 연다
   오래 걸려서 둘로 나눠 동시에 돌릴 수 있다: node test/_road.mjs 1 & node test/_road.mjs 2 (안 적으면 전부) */
import { chromium } from 'playwright-core';
import path from 'node:path';
const HERE = path.dirname(new URL(import.meta.url).pathname);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let bad = 0; const PART = process.argv[2] || '12';
const check = (n, ok, more) => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', n, more === undefined ? '' : JSON.stringify(more)); };
const errs = [];
const open = async (file, ctx) => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
  await p.route(/^https?:/, r => r.abort()); await p.goto('file://' + path.join(HERE, '..', file), { waitUntil: 'domcontentloaded' }); return p; };
const TABBED = ['2a', '2b', '2g', '2i', '2e', '03', 'ge', '09'];
const bars = ids => { const out = {}; ids.forEach(id => { jump(id); const h = byText('홈').map(e => e.closest('[data-tab]') || e.parentElement).find(t => t.parentElement.childElementCount >= 4);
  out[id] = h ? [...h.parentElement.children].map(c => c.textContent.trim()).join(' ') : '탭바 없음'; }); return out; };

const c1 = await b.newContext({ viewport: { width: 390, height: 844 } });
let p = await open('nextswing-v3.html', c1); await p.waitForTimeout(500);
let r = await p.evaluate(bars, TABBED);
check('배포본에 탭이 있다', Object.values(r).every(t => t === '홈 나의 코스 연습기록 레슨기록 마이'), r);
await p.evaluate(() => { SHELF.road.on = false; jump('2a'); }); r = await p.evaluate(bars, TABBED);
check('끄면 사라진다', Object.values(r).every(t => t === '홈 연습기록 레슨기록 마이'), r); await p.evaluate(() => { SHELF.road.on = true; });
await c1.close();

const c2 = await b.newContext({ viewport: { width: 390, height: 844 } });
p = await open('nextswing-preview.html', c2);
await p.waitForFunction(() => window.__pv && rdWorld);
p.setDefaultTimeout(8000);
const run = s => p.evaluate(s => { for (let i = 0; i < s * 12; i++) rdWorld.step(1 / 12); return rdWorld.at; }, s);
r = await p.evaluate(bars, TABBED);
check('시안에는 홈 옆에 한 칸', Object.values(r).every(t => t === '홈 나의 코스 연습기록 레슨기록 마이'), r);
r = await p.evaluate(() => { const to = {}; ['홈', '연습기록', '레슨기록', '마이', '나의 코스'].forEach(t => { jump('rd'); if (t === '나의 코스') jump('2b'); byText(t).pop().click(); to[t] = S.route; }); return to; });
check('다섯 칸이 다 제자리로 간다', r['홈'] === '2a' && r['연습기록'] === '2b' && r['레슨기록'] === '2i' && r['마이'] === '2e' && r['나의 코스'] === 'rd', r);

const from = await run(1);
check('아래 카드가 없다', await p.evaluate(() => !document.querySelector('.rd-card,[data-rd-card]') && rdHost.parentElement.children.length === 3));
const met = async () => { const q = await p.evaluate(() => { scrollTo({ top: 0, behavior: 'instant' }); rdWorld.step(1 / 30); const t = document.querySelector('.rd-tag.pro').getBoundingClientRect(); return { x: t.left + t.width / 2, y: t.top + t.height / 2, t: document.querySelector('.rd-tag.pro').textContent }; }); await p.mouse.click(q.x, q.y); await p.waitForTimeout(400); return q.t; };
const shut = async () => { await p.click('[data-rd-back]'); await p.waitForTimeout(150); };
const line = () => p.evaluate(() => rdLine(rdData()));

/* 목표마다 정한 기간에 맞춰 걷고, 다 되면 저절로 넘어간다 (첫 목표 한 달, 닷새 지난 상태) */
const keep = () => p.evaluate(() => { window.__keep = JSON.stringify(__ROAD); }), undo = async () => { await p.evaluate(() => { const k = JSON.parse(window.__keep); Object.keys(__ROAD).forEach(q => delete __ROAD[q]); Object.assign(__ROAD, k); __ROADSKIP = 0; __pvSent(0); roadSync(true); return loadComments(); }); await run(1); };
if (PART.includes('1')) {
const skip = d => p.evaluate(d => { __ROADSKIP = d; roadSync(); }, d);
check('한 달 목표, 닷새째면 한 걸음', from === 1, from);
await keep();
await skip(10); check('보름이면 세 걸음', (await run(3)) === 3);
await skip(24); check('하루 전까지는 안 넘어간다', (await run(4)) === 6);
await skip(25); check('기간이 다 되면 저절로 다음 목표로', (await run(3)) === 7 && /백스윙 수정 지나왔어요다음 목표를 향해/.test(await p.textContent('.rd-pop i')) && await p.evaluate(() => !!__ROAD.goals[0].pass.auto && __ROAD.goals[0].pass.early === 0), await p.textContent('.rd-pop i'));
await undo(); await skip(400); check('오래 비워도 정해둔 데까지만', (await run(9)) === 21 && await p.evaluate(() => __ROAD.cur === 3 && rdBlank(__ROAD, 3)));
check('한꺼번에 가도 날짜는 제 날짜', await p.evaluate(() => { const g = __ROAD.goals, s = __ROAD.made; return g[0].pass.on === s + 30 && g[1].pass.on === s + 60 && g[2].pass.on === s + 120; }));
await undo();
await p.selectOption('#g0d', '90'); check('기간을 늘려도 서 있는 자리는 그대로', (await run(2)) === from);
r = await p.textContent('#p-in'); await p.selectOption('#g0d', '30');
check('언제 넘어가는지 프로에게 보인다', /그냥 두면 .*월 .*일.*저절로/.test(r) && /25일 빨리/.test(await p.textContent('#p-in')), r);
await undo();

/* 손으로 끌기 */
const at = await p.evaluate(() => { const h = rdHost.getBoundingClientRect(); return { x: h.left + h.width * .3, y: h.top + h.height * .5 }; });
const pull = async dy => { await p.mouse.move(at.x, at.y); await p.mouse.down(); for (let i = 1; i <= 8; i++) await p.mouse.move(at.x, at.y + dy * i / 8); await p.waitForTimeout(120); await p.mouse.up(); return p.evaluate(() => { rdWorld.step(1 / 30); return +rdWorld.look.toFixed(2); }); };
const lab = () => p.textContent('[data-rd-look]');
r = await pull(220); check('아래로 끌면 앞길이 보인다', r > .5 && (await lab()) === '내 자리로', r);
check('끌었다고 창이 열리지 않는다', await p.evaluate(() => !document.querySelector('.rd-sheet')));
for (let i = 0; i < 14; i++) r = await pull(230); check('끝까지 가면 도착에서 멈춘다', r > 5.5 && r < 7, r);
await p.click('[data-rd-look]'); await run(3); check('「내 자리로」 누르면 돌아온다', await p.evaluate(() => rdWorld.look === 0) && (await lab()) === '앞길 보기');
await p.evaluate(() => { __ROAD.goals[0].pass = { on: rdToday(), early: 9 }; __ROAD.cur = 2; __ROAD.step = 0; __ROAD.since = rdToday(); roadSync(true); }); await run(1);
r = await pull(-230); r = await pull(-230); check('위로 끌면 지나온 길이 보인다', r < -.5, r);
for (let i = 0; i < 5; i++) r = await pull(-230); const wasTag = await p.evaluate(() => [...document.querySelectorAll('.rd-tag.was')].filter(e => e.style.visibility === 'visible').map(e => e.textContent));
check('시작점에서 멈추고, 지나온 목표가 보인다', Math.abs(r + 2) < .06 && wasTag.includes('✓ 백스윙 수정 · 9일 빨리'), { r, wasTag });
await p.evaluate(() => { __ROAD.step = 1; roadSync(); }); await run(4); check('걷기 시작하면 회원에게 돌아온다', await p.evaluate(() => rdWorld.look === 0));
await undo();

}
if (PART.includes('2')) {
/* 프로를 누르면 전부 거기 있다 */
check('처음엔 눌러보라고 말한다', (await met()) === '저를 눌러보세요 ›');
r = await p.textContent('.rd-sheet'); const left = await p.evaluate(() => quota().left);   // 예시 질문이 이번 주인지는 요일마다 다르다
check('목표 · 답변 · 질문하기 · 스윙 보내기가 다 있다', /지금 할 연습백스윙 수정/.test(r) && /왼팔 많이/.test(r) && r.includes('질문하기이번 주 질문 ' + left + '회 남음') && /스윙 보내기/.test(r));
/* 보내기 → 확인 → 한 걸음 */
await p.click('[data-rd-send]'); await p.waitForTimeout(250);
check('보내면 확인을 기다린다', (await p.textContent('[data-rd-send]')) === '스윙 확인 중' && /확인을 기다려요/.test(await line()));
await shut();
check('조종판에 스윙이 왔다고 뜬다', /스윙을 보냈어요/.test(await p.textContent('#p-in')) && (await p.textContent('#p-open')) === '「백스윙 수정」 통과 승인');
await p.fill('#p-say', '톱 자세 좋아요'); await p.click('#p-one'); await p.waitForTimeout(250);
check('확인하면 한 걸음 나아간다', (await run(3)) === from + 1 && (await p.textContent('.rd-pop')).startsWith('확인!한 걸음 앞으로'), await p.textContent('.rd-pop'));
check('한 번 본 뒤엔 이름만', (await met()) === '이도형 프로 ›');
check('같이 남긴 말이 맨 위 답변', (await p.textContent('.rd-a p')) === '톱 자세 좋아요' && /오늘 한 걸음 전진/.test(await line()), await line());
await shut();
await p.click('#p-two'); await p.waitForTimeout(200);
check('두 걸음도 된다', (await run(4)) === from + 3 && /두 걸음 앞으로/.test(await p.textContent('.rd-pop i')));
await p.evaluate(() => { __ROAD.step = 5; roadSync(); });
check('한 걸음 전', (await run(5)) === 6 && /한 걸음 남았어요/.test(await line()), await line());
/* 승인하면 예상보다 빨리 */
await keep(); await p.click('#p-open'); await p.waitForTimeout(250);
check('승인하면 바로 건너가고 며칠 빠른지 뜬다', (await run(4)) === 7 && (await p.textContent('.rd-pop i')) === '백스윙 수정 통과예상보다 25일 빨리 왔어요\n다음 목표를 향해 나아가세요', await p.textContent('.rd-pop i'));
check('다음 목표는 오늘부터 센다', await p.evaluate(() => __ROAD.since === rdToday() && rdLand(__ROAD) === rdToday() + 30));
await undo();
await met(); await p.click('[data-rd-all]'); await p.waitForTimeout(150);
r = await p.textContent('.rd-sheet');
check('얼마나 왔는지 센다', /6걸음 왔어요/.test(r) && /1개월 · \d+\/\d+까지/.test(r) && /스윙을 확인하고 한 걸음 앞으로 보냈어요/.test(r));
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

await p.evaluate(() => { __ROAD.goals[0].pass = { on: rdToday(), early: 12, t: '<b>좋아요</b>' }; rdOpenSheet('goal'); });
r = await p.textContent('.rd-sheet');
check('목표는 정해둔 칸 전부 보인다', await p.evaluate(() => __ROAD.goals.filter(g => g.t).every(g => document.querySelector('.rd-sheet').textContent.includes(g.t))));
check('프로의 통과 한마디와 챙긴 기록이 있다', r.includes('<b>좋아요</b>') && r.includes('올린 스윙을 확인했어요') && r.includes('통과시켰어요') && r.includes('12일 빨리'));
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
r = await p.evaluate(() => { const t = [...document.querySelectorAll('.rd-tag')].map(e => e.textContent).join('|'); rdOpenSheet('ans'); const s = document.querySelector('.rd-sheet').innerText; rdOpenSheet(null); return { t, s, l: rdLine(rdData()) }; });
check('목표를 아직 안 받은 회원도 프로를 눌러 질문한다', /첫 목표 기다리는 중/.test(r.t) && /아직 목표가 설정되지 않았어요/.test(r.t) && /이도형 프로|눌러보세요|새 답변|확인 중/.test(r.t) && /질문하기/.test(r.s) && /목표를 정하면 시작해요/.test(r.l), r);
}
check('빠진 배선 없음', await p.evaluate(() => !window.__MISS.length), await p.evaluate(() => window.__MISS.slice(0, 4)));
console.log('JS 오류', errs.length ? errs : '없음'); if (errs.length) bad++;
console.log(bad ? '실패 ' + bad : '통과');
await b.close(); process.exitCode = bad ? 1 : 0;
