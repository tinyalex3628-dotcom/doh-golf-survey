/* 연습기록 · 레슨기록 · 내 일정 — 먼저: build_v3.py --preview · build_admin.py --preview
   ① 갤러리가 연습기록 안에 있고, 어디서 가든 그 자리로 간다  ② 걸러 봐도 화면이 안 튄다
   ③ 레슨기록은 프로 답변 하나다 · 질문 카드가 맨 위  ④ 일정은 나의 코스 위에서 적고 깃발로 선다
   ⑤ 프로가 확인하고 한마디 남기면 회원에게 돌아온다  ⑥ 실패를 숨기지 않고, 쓰던 글을 안 잃는다 */
import { chromium } from 'playwright-core';
import path from 'node:path';
const HERE = path.dirname(new URL(import.meta.url).pathname), errs = []; let bad = 0;
const check = (n, ok, more) => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', n, more === undefined ? '' : JSON.stringify(more)); };
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const open = async (f, w, h) => { const p = await (await b.newContext({ viewport: { width: w, height: h }, timezoneId: 'Asia/Seoul' })).newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => errs.push(String(e)));
  await p.route(/^https?:/, r => r.abort()); await p.goto('file://' + path.join(HERE, '..', f), { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(500); return p; };
let p = await open('nextswing-preview.html', 390, 844), r; await p.waitForFunction(() => window.__pv && rdWorld); await p.evaluate(() => { SHELF.lesson.on = false; S.les = null; jump('rd'); });   // 아직 안 연 기능은 끄고 본다 (_lesson.mjs 가 따로 본다)
const text = () => p.evaluate(() => document.querySelector('#stage').innerText);

console.log('연습기록');
r = await p.evaluate(() => { jump('2b'); const b = scrollBody(); return { gal: !!b.querySelector('[data-gal2b]'), old: /프로 답변|정기 피드백/.test(b.innerText), tab: byText('스윙').some(e => e.closest('[data-tab]')) }; });
check('갤러리가 들어왔고 프로 답변은 없다', r.gal && !r.old && !r.tab, r);
r = await p.evaluate(() => { jump('2a'); go('ge'); const b = scrollBody(), g = b.querySelector('[data-gal2b]').getBoundingClientRect().top - b.getBoundingClientRect().top; return { at: S.route, g: Math.round(g), end: b.scrollTop + b.clientHeight >= b.scrollHeight - 2 }; });
check('갤러리로 가면 연습기록의 갤러리 자리다', r.at === '2b' && (r.g < 40 || r.end), r);

console.log('레슨기록');
r = await p.evaluate(() => { jump('2a'); byText('레슨기록').pop().click(); const b = scrollBody(); return { at: S.route, fb: /정기 피드백/.test(document.querySelector('#stage').innerText), first: b.firstElementChild.hasAttribute('data-lesson-ask') }; });
check('프로 답변 하나로 열린다', r.at === '2i' && !r.fb, r);
r = await p.evaluate(() => { go('2f'); const a = S.route; SHELF.fb.on = true; jump('2i'); const back = /정기 피드백/.test(document.querySelector('#stage').innerText); SHELF.fb.on = false; return { a, back }; });
check('정기 피드백은 못 들어간다 · 켜면 돌아온다', r.a === '2i' && r.back, r);

console.log('답변 화면');
r = await p.evaluate(async () => { jump('rd'); rdOpenSheet('ans'); const f = s => { const e = document.querySelector(s), c = getComputedStyle(e); return [c.fontFamily.split(',')[0], c.fontSize, c.lineHeight, c.color].join(); };
  const a = [f('.rd-sheet .rd-a p'), f('.rd-sheet .rd-sh b')]; document.querySelector('.rd-sheet [data-rd-cm]').click(); await new Promise(r => setTimeout(r, 200));
  const b = [f('.rd-page .rd-a p'), f('.rd-page .rd-sh b')], serif = [...document.querySelectorAll('.rd-page *')].filter(e => /Hahmlet/.test(getComputedStyle(e).fontFamily)).length;
  const o = { at: S.route, same: a.join() === b.join(), a, serif, vid: !!document.querySelector('[data-pc-video] video') }; document.querySelector('[data-pc-back]').click(); o.back = S.route; return o; });
check('나의 코스 창과 글씨 · 크기가 같고, 뒤로 가면 코스다', r.at === 'pc1' && r.same && !r.serif && r.vid && r.back === 'rd', r);

r = await p.evaluate(() => { const gone = Object.values(SHELF).filter(f => !f.on).flatMap(f => f.screens), out = new Set();
  [...document.querySelectorAll('template[data-scr]')].map(t => t.dataset.scr).filter(i => !gone.includes(i)).forEach(id => { jump(id); document.querySelectorAll('#stage *').forEach(e => { const f = getComputedStyle(e).fontFamily.split(',')[0]; if (!/Pretendard/.test(f)) out.add(id + ' ' + f); }); });
  return [...out]; });
check('모든 화면이 한 글씨다', !r.length, r);
/* 글꼴에 없는 글자는 폰의 다른 글씨로 뜬다 — 자주 쓰는데 빠져 있던 글자들 */
r = await p.evaluate(async () => { const c = document.createElement('canvas').getContext('2d'), w = (t, f) => { c.font = '40px ' + f; return c.measureText(t).width; }; await Promise.all([400, 600, 700].map(k => document.fonts.load(k + ' 40px Pretendard', '또')));
  return [...'또강뜻떠덕량견뾱꿨쨌'].filter(t => w(t, 'Pretendard, monospace') !== w('가', 'Pretendard, monospace')); });
check('회원 · 프로가 쓸 만한 글자가 다 들어 있다', !r.length, r);

r = await p.evaluate(() => { jump('2a'); const off = !document.querySelector('[data-notice-dot]'); NOTICE.on = true; NOTICE.s = '골프 일정'; localStorage.removeItem('ns-notice'); jump('2a'); const a = !!document.querySelector('[data-notice-dot]'); loadAccount('new'); go('nt'); const c = document.querySelector('[data-notice]'), n = document.querySelectorAll('[data-notice]').length; let u = null; window.open = x => { u = x; }; c.click(); jump('2a'); loadAccount('used'); const b = !!document.querySelector('[data-notice-dot]'); NOTICE.on = false; return { off, a, n, t: /골프 일정/.test(c.innerText), u, b }; });
check('공지는 꺼 두면 안 보이고, 켜면 — 종에 점, 알림함에 카드, 보면 점이 꺼진다', r.off && r.a && r.n === 1 && r.t && r.u === 'privacy.html' && !r.b, r);

console.log('홈 · 연습기록');
r = await p.evaluate(() => { const rd = window.__COMMENTS.map(c => c.read); window.__COMMENTS.forEach(c => { c.read = c.read || c.at; }); const ac = S.acct; S.acct = 'new'; jump('2a'); const t = document.querySelector('#stage').innerText; S.acct = ac; window.__COMMENTS.forEach((c, i) => { c.read = rd[i]; }); toast('지웠어요', { label: '되돌리기', fn() {} }); const on = getComputedStyle(document.getElementById('toastbox')).pointerEvents;
  jump('2b'); const b = document.querySelector('[data-pr-up]'), s = document.querySelector('#stage').innerText, h = b.firstElementChild.getBoundingClientRect().height; b.click(); return { t: /최근 답변/.test(t) && /남은 질문/.test(t) && !/스윙 분석|받은 프로 답변/.test(t), on, h, big: /오늘 스윙 올리기/.test(s), to: S.route }; });
check('홈 문구가 바뀌고 스윙 분석 칸이 없다', r.t, r);
r.z = await p.evaluate(() => { jump('2i'); const z = s => { const e = document.querySelector(s); return e ? parseFloat(getComputedStyle(e).fontSize) : 0; }; return { n: z('[data-ls-n] b'), tip: z('[data-cm-carry]'), one: (document.querySelector('#stage').innerText.match(/남은 질문|회 남음/g) || []).length }; }); await p.evaluate(() => jump('2c'));
check('레슨기록은 남은 횟수가 제일 크고 규칙이 제일 작다 · 횟수는 한 번만', r.z.n >= 30 && r.z.tip < 12 && r.z.one === 1, r.z);
 check('올리기는 제목 옆 작은 버튼 하나', r.h < 34 && !r.big && r.to === '2c', r);
await p.waitForTimeout(4500); check('사라진 안내창이 그 아래를 막지 않는다', r.on === 'auto' && await p.evaluate(() => getComputedStyle(document.getElementById('toastbox')).pointerEvents === 'none'));

r = await p.evaluate(() => { jump('2a'); const home = getComputedStyle([...document.querySelectorAll('#stage span')].find(e => /470px/.test(e.getAttribute('style')))).backgroundImage;
  return ['2b', '2i', '2e'].filter(id => { jump(id); const s = document.querySelector('[data-sky]'); return !s || getComputedStyle(s).backgroundImage !== home || !document.querySelector('[data-glass]') || getComputedStyle(scrollBody()).backgroundColor !== 'rgba(0, 0, 0, 0)'; }); });
check('연습기록 · 레슨기록 · 마이가 홈과 같은 바탕이다', !r.length, r);

console.log('내 일정');
await p.evaluate(() => { if (rdOpen) rdShut(); jump('rd'); }); await p.waitForTimeout(200);
await p.click('[data-rd-day]'); await p.waitForTimeout(350);
r = await p.evaluate(() => { const s = document.querySelector('.rd-sheet>div').getBoundingClientRect(), h = document.querySelector('#stage>div').getBoundingClientRect(); return { at: S.route, top: (s.top - h.top) / h.height }; });
check('페이지를 안 옮기고 위로 덮인다', r.at === 'rd' && r.top > .1, r);
await p.click('[data-dy-kind=스크린]'); await p.fill('[data-dy-memo]', '<b>강남</b> 친구들');
await p.evaluate(() => { window.__pvDays.push({ id: 'far', day: dyIso(rdToday() + 30), kind: '대회', memo: null, seen_at: null, reply: null, replied_at: null }); return loadDays(); });
check('적는 중에 소식이 와도 쓰던 글이 남는다', (await p.inputValue('[data-dy-memo]')) === '<b>강남</b> 친구들' && /대회/.test(await p.textContent('[data-dy-list]')));
await p.evaluate(() => { window.__add = NS.addDay; NS.addDay = () => Promise.reject(new Error('net')); }); await p.click('[data-dy-add]'); await p.waitForTimeout(150);
check('못 보내면 말하고 글을 남긴다', /추가하지 못했어요/.test(await p.textContent('body')) && (await p.inputValue('[data-dy-memo]')) === '<b>강남</b> 친구들');
await p.evaluate(() => { NS.addDay = window.__add; }); await p.click('[data-dy-add]'); await p.waitForTimeout(400);
r = await p.evaluate(() => { rdWorld.step(1 / 30); return { shut: !document.querySelector('.rd-sheet'), tag: [...document.querySelectorAll('.rd-tag.play')].map(e => e.textContent), bell: document.querySelector('#p-days').textContent }; });
check('창이 걷히고 깃발이 선다', r.shut && r.tag.some(t => t === 'D-1 스크린'), r.tag);
check('프로에게 간다 · 적은 글이 코드로 안 돈다', /일정을 추가했어요/.test(r.bell) && /<b>강남<\/b>/.test(r.bell));
await p.click('[data-rd-day]'); await p.click('[data-dy-kind=스크린]'); await p.click('[data-dy-add]'); await p.waitForTimeout(150);
check('같은 날 같은 일정은 한 번만', await p.evaluate(() => window.__DAYS.filter(d => d.kind === '스크린').length === 1)); await p.click('[data-rd-back]'); await p.waitForTimeout(200);

const id = await p.evaluate(() => window.__DAYS.find(d => d.kind === '스크린').id);
await p.fill('[data-dr="' + id + '"]', '거리보다 방향만 보세요'); await p.click('[data-dok="' + id + '"]'); await p.evaluate(() => loadDays()); await p.waitForTimeout(200);
r = await p.evaluate(() => { rdWorld.step(1 / 30); const pro = document.querySelector('.rd-tag.pro').textContent, ok = [...document.querySelectorAll('.rd-tag.play')].some(e => e.textContent === 'D-1 스크린 ✓'); jump('2b'); return { pro, ok, dot: !!document.querySelector('[data-road-dot]') }; });
check('한마디가 오면 프로 이름표와 탭이 알려준다', /새 답변/.test(r.pro) && r.ok && r.dot, r);
r = await p.evaluate(() => { jump('rd'); rdOpenSheet('ans'); const t = document.querySelector('.rd-sheet').innerText; rdShut(); jump('2b'); return { t: /거리보다 방향만 보세요/.test(t) && /스크린/.test(t), dot: !!document.querySelector('[data-road-dot]') }; });
check('프로를 누르면 읽히고 점이 꺼진다', r.t && !r.dot, r);

/* 수정 — 새것이 저장된 뒤에만 옛것이 빠지고, 프로에게는 새 일정으로 다시 간다 */
const days = () => p.evaluate(() => window.__pvDays.map(d => [d.id, d.day, d.kind, d.memo, d.seen_at].join('|')));
await p.evaluate(() => { jump('rd'); rdOpenSheet('day'); }); const d0 = await days();
await p.click('[data-dy-edit=far]');
r = await p.evaluate(() => ({ k: document.querySelector('[data-dy-kind][aria-pressed=true]').dataset.dyKind, d: document.querySelector('[data-dy-date]').value === dyIso(rdToday() + 30), go: document.querySelector('[data-dy-add]').textContent, on: /수정 중/.test(document.querySelector('[data-dy-list]').textContent) }));
check('수정을 누르면 적어둔 내용이 칸에 채워진다', r.k === '대회' && r.d && r.go === '수정 완료' && r.on, r);
await p.click('[data-dy-x]'); check('취소하면 그대로다', (await days()).join() === d0.join() && (await p.textContent('[data-dy-add]')) === '추가하기');
await p.click('[data-dy-edit=far]'); await p.click('[data-dy-add]'); await p.waitForTimeout(150); check('안 바꾸고 누르면 프로에게 다시 안 알린다', (await days()).join() === d0.join());
await p.click('[data-dy-edit=far]'); await p.fill('[data-dy-memo]', '남서울'); await p.evaluate(() => { window.__add = NS.addDay; NS.addDay = () => Promise.reject(new Error('net')); }); await p.click('[data-dy-add]'); await p.waitForTimeout(150);
check('저장이 안 되면 예전 일정이 그대로 남는다', (await days()).join() === d0.join() && (await p.inputValue('[data-dy-memo]')) === '남서울' && /바꾸지 못했어요/.test(await p.textContent('body')));
await p.evaluate(() => { NS.addDay = window.__add; }); await p.fill('[data-dy-date]', await p.evaluate(() => dyIso(rdToday() + 20))); await p.click('[data-dy-add]'); await p.waitForTimeout(400);
r = await p.evaluate(() => loadDays().then(() => { const l = window.__DAYS.filter(d => d.kind === '대회'), s = window.__pvDays.filter(d => d.kind === '대회'); return { n: l.length, s: s.length, on: l[0].day === dyIso(rdToday() + 20), memo: l[0].memo, seen: s[0].seen_at, shut: !document.querySelector('.rd-sheet') }; }));
check('수정하면 하나만 남고 새 일정으로 다시 간다', r.n === 1 && r.s === 1 && r.on && r.memo === '남서울' && !r.seen && r.shut, r);

await p.evaluate(() => { jump('rd'); rdOpenSheet('day'); }); await p.click('[data-dy-del="' + id + '"]');
check('지우면 바로 빠진다', await p.evaluate(id => !window.__DAYS.some(d => d.id === id), id));
await p.evaluate(() => [...document.querySelectorAll('*')].find(e => !e.childElementCount && e.textContent.trim() === '되돌리기').click());
check('되돌리면 답까지 살아 있다', await p.evaluate(id => window.__DAYS.some(d => d.id === id && d.reply), id));
await p.waitForTimeout(4500); check('되돌린 것은 서버에서도 안 지워진다', await p.evaluate(id => window.__pvDays.some(d => d.id === id), id));
r = await p.evaluate(() => { for (let i = 2; i < 9; i++) window.__pvDays.push({ id: 'm' + i, day: dyIso(rdToday() + i), kind: '연습장', memo: null, seen_at: null, reply: null, replied_at: null }); return loadDays().then(() => rdFlags().filter(f => f.show).length); });
check('깃발은 가까운 넷까지만', r === 4, r); await p.close();

console.log('프로 화면');
p = await open('nextswing-admin-preview.html', 1440, 900); await p.evaluate(() => document.querySelectorAll('#askseen').forEach(e => e.remove()));
const n0 = +(await p.textContent('[data-bell-n]'));
check('정기 피드백 메뉴가 없다', !/정기 피드백/.test(await p.evaluate(() => document.querySelector('[data-nav=road]').parentElement.parentElement.innerText)));
await p.click('[data-bell]'); await p.click('[data-cw-open=u-a]'); check('종에서 누르면 그 회원이 열린다', await p.evaluate(() => CW.sel === 'u-a' && !S.bell));
await p.fill('[data-cw-dsay=d1]', '쓰던 말');
await p.evaluate(() => { const l = NS.days; NS.days = () => l().then(a => a.concat({ id: 'd9', owner: 'u-g', day: cwIso(rdToday() + 2), kind: '라운딩', memo: '<i>x</i>', created_at: new Date().toISOString(), seen_at: null, reply: null, replied_at: null })); cwDayPull(); }); await p.waitForTimeout(300);
r = await p.evaluate(() => ({ v: document.querySelector('[data-cw-dsay=d1]').value, f: document.activeElement.dataset.cwDsay, n: +document.querySelector('[data-bell-n]').textContent, t: document.getElementById('toast').textContent }));
check('켜 둔 채로 새 일정이 오면 알리고, 쓰던 말은 남는다', r.v === '쓰던 말' && r.f === 'd1' && r.n === n0 + 1 && /퍼팅장인/.test(r.t), r);
await p.evaluate(() => { window.__m = NS.markDay; NS.markDay = () => Promise.reject(new Error('net')); }); await p.click('[data-cw-dok=d1]'); await p.waitForTimeout(200);
check('못 보내면 말하고 그대로 둔다', (await p.inputValue('[data-cw-dsay=d1]')) === '쓰던 말' && /보내지 못했어요/.test(await p.textContent('#toast')) && await p.evaluate(() => !CW.days.find(d => d.id === 'd1').seen_at));
await p.evaluate(() => { NS.markDay = window.__m; }); await p.click('[data-cw-dok=d1]'); await p.waitForTimeout(350);
check('한마디를 보내면 새 일정에서 빠진다', /“쓰던 말”/.test(await p.textContent('[data-cw-days]')) && +(await p.textContent('[data-bell-n]')) === n0 && await p.evaluate(() => !cwInfo(cwRoster().find(m => m.id === 'u-a')).tags.some(t => t.k === 'day')));
await p.click('[data-cw-dfix=d1]'); check('고칠 수 있다', (await p.inputValue('[data-cw-dsay=d1]')) === '쓰던 말');
console.log('JS 오류', errs.length ? errs : '없음'); if (errs.length) bad++; console.log(bad ? '실패 ' + bad : '통과'); await b.close(); process.exitCode = bad ? 1 : 0;
