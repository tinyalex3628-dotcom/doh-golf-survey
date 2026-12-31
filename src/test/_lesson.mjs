/* 레슨 요약 — 먼저: build_v3.py · build_v3.py --preview · build_admin.py · build_admin.py --preview
   ① 실제 앱과 관리자에는 아직 안 보인다  ② 회원: 레슨기록/답변기록 두 칸 · 날짜별 · 상세 · 읽음
   ③ 답변을 보러 가는 길은 답변기록으로  ④ 콘솔: 파일 이름으로 회원 찾기 · 고치기 · 보내기 · 다음 사람
   ⑤ 회원을 모르면 못 보낸다 · 「잘 안 들린 곳」은 회원에게 안 간다  ⑥ 실패를 숨기지 않는다 */
import { chromium } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';
const HERE = path.dirname(new URL(import.meta.url).pathname), errs = []; let bad = 0;
const check = (n, ok, more) => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', n, more === undefined ? '' : JSON.stringify(more)); };
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const open = async (f, w, h) => { const p = await (await b.newContext({ viewport: { width: w, height: h }, timezoneId: 'Asia/Seoul' })).newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => errs.push(String(e.stack).slice(0, 300)));
  await p.route(/^https?:/, r => r.abort()); await p.goto('file://' + path.join(HERE, '..', f), { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(500); return p; };

console.log('꺼져 있을 때');
const live = n => fs.readFileSync(path.join(HERE, '..', n), 'utf8');
check('실제 빌드에서는 둘 다 꺼져 있다', /lesson: \{ on: false, admin: false/.test(live('nextswing-v3.html')) && /LESSON_ON = false/.test(live('nextswing-admin.html')));
let p = await open('nextswing-preview.html', 390, 844), r; await p.waitForFunction(() => window.__pv);
r = await p.evaluate(() => { SHELF.lesson.on = false; S.les = null; jump('2i'); const o = { seg: !!document.querySelector('.ls-seg'), ask: scrollBody().firstElementChild.hasAttribute('data-lesson-ask') }; go('ls'); o.at = S.route; SHELF.lesson.on = true; return o; });
check('끄면 레슨기록이 전과 같고 상세도 막힌다', !r.seg && r.ask && r.at === '2i', r);

console.log('회원 앱');
r = await p.evaluate(() => { S.les = null; jump('2a'); const dot = !!document.querySelector('[data-ls-dot]'); byText('레슨기록').pop().click(); const t = scrollBody().innerText;
  return { dot, at: S.route, seg: [...document.querySelectorAll('[data-ls-seg]')].map(e => e.innerText.replace(/\s+/g, '') + (e.getAttribute('aria-selected') === 'true' ? '*' : '')), n: document.querySelectorAll('[data-ls-open]').length, q: /남은 질문/.test(t), days: [...document.querySelectorAll('.ls-r i')].map(e => e.innerText.replace(/\s+/g, ' ')) }; });
check('새 요약이 오면 탭에 점이 뜨고, 누르면 레슨기록이 날짜별로 열린다', r.dot && r.at === '2i' && r.seg[0] === '레슨기록1*' && r.seg[1] === '답변기록' && r.n === 4 && !r.q && r.days.length === 3, r);
r = await p.evaluate(() => { const box = document.querySelector('.ls-c'), f = e => parseFloat(getComputedStyle(e).fontSize); return { big: f(box.querySelector('b')), small: f(document.querySelector('.ls-r>span')), glass: box.hasAttribute('data-glass') }; });
check('가장 최근 한 장이 제일 크다', r.big >= r.small + 5 && r.glass, r);
r = await p.evaluate(() => { document.querySelector('[data-ls-open]').click(); const t = document.querySelector('[data-ls-page]').innerText, o = { at: S.route, t: ['고친 것', '연습할 것', '다음 레슨', '이도형 프로'].filter(x => !t.includes(x)), read: !!window.__pvLessons[0].read_at }; document.querySelector('[data-ls-back]').click(); o.back = S.route; o.left = document.querySelector('[data-ls-seg=les]').innerText; return o; });
check('한 장을 열면 내용이 다 있고, 읽은 것으로 남고, 돌아오면 그 자리다', r.at === 'ls' && !r.t.length && r.read && r.back === '2i' && r.left === '레슨기록', r);
r = await p.evaluate(() => { document.querySelector('[data-ls-seg=ans]').click(); const a = scrollBody().innerText; goCm(); back(); const keep = S.les; jump('2a'); goAns(); return { ok: /남은 질문/.test(a) && /최근 답변/.test(a), keep, home: S.les, n: document.querySelectorAll('.ls-seg').length }; });
check('답변기록은 전에 있던 화면 그대로 · 상세에 다녀와도 · 홈에서 와도 답변기록', r.ok && r.keep === 'ans' && r.home === 'ans' && r.n === 1, r);
r = await p.evaluate(() => { const l = window.__LESSONS; const one = l[0]; one.title = '<img src=x onerror=boom()>'; one.body.fixed = ['<b>x</b>']; S.les = 'les'; jump('2i'); goLesson(one.id); const raw = document.querySelectorAll('[data-ls-page] img, [data-ls-page] .ls-fix b').length; window.__LESSONS = [{ id: 'z', day: '2026-01-02', title: '짧은 것', body: {}, read: 1 }]; goLesson('z'); const t = document.querySelector('[data-ls-page]').innerText; window.__LESSONS = []; S.les = 'les'; jump('2i'); return { raw, thin: !/undefined|null|고친 것|연습할 것/.test(t), none: !!document.querySelector('[data-ls-none]') }; });
check('글은 글로만 뜬다 · 빈 칸은 안 그린다 · 하나도 없으면 안내', !r.raw && r.thin && r.none, r);
r = await p.evaluate(() => { const o = []; ['les', 'ans'].forEach(k => { S.les = k; window.__LESSONS = []; loadLessons(); jump('2i'); }); jump('ls'); document.querySelectorAll('#stage *').forEach(e => { const f = getComputedStyle(e).fontFamily.split(',')[0]; if (!/Pretendard/.test(f)) o.push(e.tagName + f); }); return { o, miss: window.__MISS.filter(x => /레슨|2i|ls/.test(x)) }; });
check('글씨가 하나고 못 찾은 자리가 없다', !r.o.length && !r.miss.length, r);

console.log('콘솔');
p = await open('nextswing-admin-preview.html', 1440, 860); await p.waitForSelector('.lp-sheet');
const head = () => p.evaluate(() => ({ h: document.querySelector('.lp-sheet h2').innerText, go: (document.querySelector('[data-lp-send]') || {}).innerText, off: (document.querySelector('[data-lp-send]') || {}).disabled, n: document.querySelectorAll('.lp-row').length, badge: document.querySelector('[data-nav=lesson]').innerText.replace(/\D/g, '') }));
r = await head();
check('파일 이름의 성함으로 회원을 찾아 둔다', r.h === '김민준' && r.go === '김민준 님에게 보내기' && !r.off && r.n === 3 && r.badge === '3', r);
r = await p.evaluate(() => { const g = f => { const l = { file: f, day: '2026-12-29', body: {} }, p = lpOwner(l); return p ? p.id : 'may' + lpGuess(l).may.length; }; return ['1229 김민준.mp3', '12-29_김민준.mp3', '12월29일 김민준님.wav', '1229/김민준.mp3', '1229 주말골퍼.mp3', '1229 지우.mp3', '1229.mp3', '1229 홍길동.mp3'].map(g).concat(lpFileName({ file: '12월 29일 김한일.mp3' }), lpFileName({ file: '1229 일지매.mp3' })); });
check('이름을 조금 다르게 적어도 찾고, 모르면 비워 둔다', r.join() === 'u-a,u-a,u-a,u-a,u-a,may1,may0,may0,김한일,일지매', r);
await p.fill('[data-lp-k=title]', '왼팔 펴기'); await p.click('[data-lp-add=todo]'); await p.keyboard.type('물 자주 마시기'); await p.waitForTimeout(1200);
r = await p.evaluate(async () => { const l = (await NS.lessons(true)).find(x => x.id === 'L1'); return { t: l.title, todo: l.body.todo.length, stat: document.querySelector('[data-lp-stat]').innerText }; });
check('고치면 저절로 저장된다', r.t === '왼팔 펴기' && r.todo === 4 && r.stat === '저장했어요', r);
await p.click('[data-lp-send]'); await p.waitForTimeout(500); r = await head();
r.sent = await p.evaluate(async () => { const l = (await NS.lessons(true)).find(x => x.id === 'L1'); return { o: l.owner, at: !!l.sent_at, un: 'unsure' in l.body, t: l.title }; });
check('보내면 그 회원에게 가고 다음 사람이 바로 뜬다 · 「잘 안 들린 곳」은 안 간다', r.h === '이수아' && r.badge === '2' && r.sent.o === 'u-a' && r.sent.at && !r.sent.un && r.sent.t === '왼팔 펴기', r);
await p.evaluate(() => { window.__send = NS.sendLesson; NS.sendLesson = () => Promise.reject(new Error('x')); }); await p.click('[data-lp-send]'); await p.waitForTimeout(300); r = await head(); r.toast = await p.evaluate(() => document.querySelector('#toast').innerText);
check('실패하면 그대로 남고 알려준다', r.h === '이수아' && r.n === 2 && !r.off && /못했어요/.test(r.toast), r);
await p.evaluate(() => { NS.sendLesson = window.__send; }); await p.click('[data-lp-send]'); await p.waitForTimeout(500); r = await head();
check('회원을 모르면 보내기가 막혀 있다', r.h === '누구 레슨인가요?' && r.off, r);
await p.click('[data-lp-pick]'); r = await head(); check('비슷한 이름을 누르면 그 회원이 된다', r.h === '한지우' && !r.off, r);
await p.click('[data-lp-drop]'); r = await head(); const once = r.n; await p.click('[data-lp-drop]'); await p.waitForTimeout(100); r = await p.evaluate(() => ({ n: document.querySelectorAll('.lp-row').length, t: document.querySelector('.lp-list').innerText }));
check('지우기는 두 번 눌러야 한다 · 다 하면 다 보냈다고 한다', once === 1 && r.n === 0 && /다 보냈어요/.test(r.t), r);
await p.click('[data-lp-tab=sent]'); await p.click('[data-lp-un]'); await p.click('[data-lp-un]'); await p.waitForTimeout(400); r = await head();
check('보낸 것을 거두면 보낼 것으로 돌아온다', r.n === 1 && r.badge === '1' && !!r.go, r);
await p.click('[data-nav=home]'); await p.click('.lp-bar'); r = await head(); check('대시보드 한 줄을 누르면 바로 그 요약이다', !!r.h && r.n === 1, r);
r = await p.evaluate(() => { LP.list[0].title = '"><img src=x onerror=boom()>'; LP.list.forEach(l => { l.title = '"><img src=x>'; l.body.fixed = ['</textarea><img src=x>']; }); render(); return document.querySelectorAll('.lp img').length; }); check('글이 코드로 바뀌지 않는다', r === 0, r);

p = await open('nextswing-admin-preview.html?view=mo', 390, 844).catch(() => null);
if (!p) { p = await (await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Seoul' })).newPage(); }
await p.goto('file://' + path.join(HERE, '..', 'nextswing-admin-preview.html') + '?view=mo'); await p.waitForSelector('.lp-row');
r = await p.evaluate(() => { const tab = document.querySelector('[data-nav=lesson]').getBoundingClientRect(); document.querySelector('.lp-row').click(); const s = document.querySelector('[data-lp-send]').getBoundingClientRect(); return { tab: tab.bottom <= innerHeight, send: s.bottom <= innerHeight && s.width > 240, over: document.documentElement.scrollWidth - innerWidth, tall: document.documentElement.scrollHeight - innerHeight }; });
check('폰에서도 아래 메뉴와 보내기가 화면 안에 있다', r.tab && r.send && r.over <= 0 && r.tall <= 1, r);
check('터진 곳 없음', !errs.length, errs);
await b.close(); console.log(bad ? '실패! ' + bad : '전부 통과'); process.exit(bad ? 1 : 0);
