/* 나의 코스(징검다리 길) — 앱의 둘째 기둥. 아직 꺼져 있어서 시안 빌드로 본다.
     python3 build_v3.py && python3 build_v3.py --preview 를 먼저 돌린다
   ① 배포본에는 탭이 안 생긴다 (꺼져 있다)
   ② 켜면 탭바가 있는 화면 전부에 홈 옆 한 칸이 생기고, 다른 다섯 칸은 그대로 눌린다
   ③ 날이 가면 걷다가 다음 칸 앞에서 멈춘다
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
check('오래 지나도 다음 칸 앞에서 멈춘다', (await run(6)) === 6, { 처음: from });
check('회원에게 왜 멈췄는지 말한다', /프로가 열어주면/.test(await p.textContent('[data-rd-m]')));

await p.evaluate(() => { jump('2a'); __ROAD.cur = 1; __ROAD.since = rdToday(); });
await p.evaluate(() => jump('rd'));
const before = await p.evaluate(() => rdWorld.at), after = await run(4);
check('딴 화면에 있을 때 열어도 들어오면 건너간다', before === 6 && after === 7, { before, after });
check('무엇을 통과했는지 뜬다', (await p.textContent('.rd-pop i')) === '백스윙 수정 통과이제 하체 먼저 내려오기');

await p.evaluate(() => { localStorage.setItem('ns-road-z', JSON.stringify({ cur: 0, at: 3, day: rdToday() - 2 })); __ROAD = Object.assign({}, __ROAD, { id: 'z', cur: 1 }); jump('2a'); jump('rd'); });
const b2 = await p.evaluate(() => rdWorld.at);
check('앱을 껐다 켜도 마지막 본 자리에서 이어 걷는다', b2 === 3 && (await run(6)) === 7, b2);

await p.evaluate(() => { __ROAD.goals[0].pass = { on: rdToday(), t: '<b>좋아요</b>' }; document.querySelector('[data-rd-more]').click(); });
r = await p.textContent('.rd-sheet');
check('목표는 정해둔 칸 전부 보인다', await p.evaluate(() => __ROAD.goals.every(g => document.querySelector('.rd-sheet').textContent.includes(g.t))));
check('프로의 통과 한마디와 챙긴 기록이 있다', r.includes('<b>좋아요</b>') && r.includes('올린 스윙을 확인했어요') && r.includes('통과시켰어요'));
await p.click('.rd-sheet button');
await p.evaluate(() => { document.querySelector('[data-rd-ask]').click(); });
check('질문하기가 진짜로 이어진다', await p.evaluate(() => !!document.querySelector('[data-ask-sheet]') || /스윙|질문/.test(document.getElementById('toastbox').textContent)), await p.textContent('#toastbox'));
await p.evaluate(() => { __ROAD = null; jump('2a'); jump('rd'); }); await run(1);
check('목표가 없으면 준비 중', (await p.textContent('[data-rd-t]')) === '길을 만들고 있어요' && await p.evaluate(() => !document.querySelector('.rd-tag')));
check('빠진 배선 없음', await p.evaluate(() => !window.__MISS.length), await p.evaluate(() => window.__MISS.slice(0, 4)));
console.log('JS 오류', errs.length ? errs : '없음'); if (errs.length) bad++;
console.log(bad ? '실패 ' + bad : '통과');
await b.close(); process.exitCode = bad ? 1 : 0;
