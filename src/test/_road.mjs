/* 나의 코스(징검다리 길) — 앱의 둘째 기둥. 아직 꺼져 있어서 시안 빌드로 본다.
     python3 build_v3.py && python3 build_v3.py --preview 를 먼저 돌린다
   ① 배포본에는 탭이 안 생긴다 (꺼져 있다)
   ② 켜면 탭바가 있는 화면 전부에 홈 옆 한 칸이 생기고, 다른 다섯 칸은 그대로 눌린다
   ③ 날짜로는 안 움직인다. 회원이 보내고 프로가 확인해야 한 걸음 간다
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
const run = s => p.evaluate(s => { for (let i = 0; i < s * 30; i++) rdWorld.step(1 / 30); return rdWorld.at; }, s);
r = await p.evaluate(bars, TABBED);
check('시안에는 홈 옆에 한 칸', Object.values(r).every(t => t === '홈 나의 코스 연습기록 스윙 레슨기록 마이'), r);
r = await p.evaluate(() => { const to = {}; ['홈', '연습기록', '스윙', '레슨기록', '마이', '나의 코스'].forEach(t => { jump('rd'); if (t === '나의 코스') jump('2b'); byText(t).pop().click(); to[t] = S.route; }); return to; });
check('여섯 칸이 다 제자리로 간다', r['홈'] === '2a' && r['연습기록'] === '2b' && r['스윙'] === 'ge' && r['레슨기록'] === '2f' && r['마이'] === '2e' && r['나의 코스'] === 'rd', r);

const from = await run(1);
await p.evaluate(() => { __ROADSKIP = 60; roadSync(); });
check('날짜만 지나서는 안 움직인다', (await run(3)) === from, from);
/* 보내기 → 확인 → 한 걸음 */
const line = () => p.textContent('[data-rd-l]'), btn = () => p.textContent('[data-rd-send]');
check('처음엔 「스윙 보내기」', (await btn()) === '스윙 보내기' && /다음 목표까지/.test(await line()), await line());
await p.click('[data-rd-send]'); await p.waitForTimeout(250);
check('보내면 확인을 기다린다', (await btn()) === '확인 중' && /확인을 기다려요/.test(await line()) && (await run(2)) === from, await line());
check('조종판에 스윙이 왔다고 뜬다', /스윙을 보냈어요/.test(await p.textContent('#p-in')) && (await p.textContent('#p-open')) === '스윙 확인하고 한 걸음 앞으로');
await p.fill('#p-say', '톱 자세 좋아요'); await p.click('#p-open'); await p.waitForTimeout(250);
check('확인하면 한 걸음 나아간다', (await run(3)) === from + 1 && (await p.textContent('.rd-pop')).startsWith('확인!한 걸음 앞으로'), await p.textContent('.rd-pop'));
check('같이 남긴 말이 최근 답변에 뜬다', (await p.textContent('[data-rd-p]')) === '톱 자세 좋아요' && (await btn()) === '스윙 보내기' && /오늘 한 걸음 전진/.test(await line()), await line());
await p.click('#p-two'); await p.waitForTimeout(200);
check('두 걸음도 된다', (await run(4)) === from + 3 && /두 걸음 앞으로/.test(await p.textContent('.rd-pop i')));
await p.evaluate(() => { __ROAD.step = 6; roadSync(); });
check('다음 목표 바로 앞에서 멈춘다', (await run(5)) === 6);
await p.click('[data-rd-more]');
r = await p.textContent('.rd-sheet');
check('얼마나 왔는지 센다', /6걸음 왔어요/.test(r) && /이번 주/.test(r) && /한 걸음 남았어요/.test(r) && /스윙을 확인하고 한 걸음 앞으로 보냈어요/.test(r));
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

await p.evaluate(() => { __ROAD.goals[0].pass = { on: rdToday(), t: '<b>좋아요</b>' }; document.querySelector('[data-rd-more]').click(); });
r = await p.textContent('.rd-sheet');
check('목표는 정해둔 칸 전부 보인다', await p.evaluate(() => __ROAD.goals.every(g => document.querySelector('.rd-sheet').textContent.includes(g.t))));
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
r = await p.evaluate(() => { const c = document.querySelector('[data-rd-card]'), t = document.querySelector('[data-rd-p]'); return { h: c.offsetHeight, one: getComputedStyle(t).textOverflow === 'ellipsis' && t.offsetHeight < 24 }; });
r = await p.evaluate(() => { const at = [], keep = [__ROAD.cur, __ROAD.step, window.__ROADSKIP]; window.__ROADSKIP = 0;
  for (let c = 0; c <= __ROAD.goals.length; c++) for (const d of [0, 2, 4, 6]) { __ROAD.cur = c; __ROAD.step = d; roadSync(true); for (let i = 0; i < 6; i++) rdWorld.step(.5); at.push(rdWorld.spots()); }
  [__ROAD.cur, __ROAD.step, window.__ROADSKIP] = keep; roadSync(true); return at; });
check('프로는 늘 오른쪽 강, 큰 돌 사이에 있다', r.every(q => q.pro.side > 0 && q.pro.dry > 0 && q.pro.gap >= .29 && q.pro.gap <= .71 && q.pro.ahead > 0), r.find(q => !(q.pro.side > 0 && q.pro.dry > 0 && q.pro.gap >= .29 && q.pro.gap <= .71 && q.pro.ahead > 0)));
check('필드 깃발은 왼쪽 물에 선다', r.every(q => q.flags.every(f => f < 0)));
r = await p.evaluate(() => { const c = document.querySelector('[data-rd-card]'), t = document.querySelector('[data-rd-p]'); return { h: c.offsetHeight, one: getComputedStyle(t).textOverflow === 'ellipsis' && t.offsetHeight < 24 }; });
check('아래 카드는 작고 답변은 한 줄', r.h < 130 && r.one, r);
await p.click('[data-rd-say]'); await p.waitForTimeout(350); await p.click('[data-rd-ask2]');
check('질문하기가 진짜로 이어진다', await p.evaluate(() => !!document.querySelector('[data-ask-sheet]') || /스윙|질문/.test(document.getElementById('toastbox').textContent)), await p.textContent('#toastbox'));
await p.evaluate(() => { rdShut(); __ROAD = null; jump('2a'); jump('rd'); }); await run(1);
check('목표가 없으면 준비 중', (await p.textContent('[data-rd-t]')) === '길을 만들고 있어요' && await p.evaluate(() => !document.querySelector('.rd-tag')));
check('빠진 배선 없음', await p.evaluate(() => !window.__MISS.length), await p.evaluate(() => window.__MISS.slice(0, 4)));
console.log('JS 오류', errs.length ? errs : '없음'); if (errs.length) bad++;
console.log(bad ? '실패 ' + bad : '통과');
await b.close(); process.exitCode = bad ? 1 : 0;
