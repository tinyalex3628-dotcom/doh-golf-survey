/* 관리자 「나의 코스」 — 먼저: build_admin.py · build_admin.py --preview · build_v3.py --preview
   ① 꺼져 있으면 메뉴도 도착함 칸도 없다  ② 챙길 사람이 위로 온다  ③ 고치면 저장되고 쓰던 칸을 안 잃는다
   ④ 통과는 물어보고, 되돌릴 수 있다  ⑤ 도착함에서 바로 보낸다  ⑥ 저장 실패를 숨기지 않는다
   ⑦ 표가 없으면 할 일을 알려준다  ⑧ 여기서 저장한 것이 회원 앱에 그대로 뜬다 */
import { chromium } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
const HERE = path.dirname(new URL(import.meta.url).pathname), errs = []; let bad = 0;
const check = (n, ok, more) => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', n, more === undefined ? '' : JSON.stringify(more)); };
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const open = async (f, w = 1440, h = 900) => { const p = await (await b.newContext({ viewport: { width: w, height: h }, timezoneId: 'Asia/Seoul' })).newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => errs.push(String(e)));
  await p.route(/^https?:/, r => r.abort()); await p.goto('file://' + path.join(HERE, '..', f), { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(400); return p; };
const row = id => '[data-cw-list] [data-cw-sel="u-' + id + '"]', saved = (p, id) => p.evaluate(async id => (await NS.roads())['u-' + id], id), rest = p => p.waitForTimeout(1000);

/* 배포본에 가짜 서버만 끼운다 */
const real = fs.readFileSync(path.join(HERE, '..', 'nextswing-admin.html'), 'utf8'), stub = fs.readFileSync(path.join(HERE, '..', 'preview', 'admin-stub.js'), 'utf8'), T = fs.mkdtempSync(path.join(os.tmpdir(), 'cw-'));
const cutIn = h => { const z = 'window.NS = NS;', i = h.indexOf('const SB_URL'); return h.slice(0, i) + stub + h.slice(h.indexOf(z, i) + z.length); };
fs.writeFileSync(T + '/off.html', cutIn(real.replace('const ROAD_ON = true', 'const ROAD_ON = false')));
fs.writeFileSync(T + '/new.html', cutIn(real).replace('roads: () => ok(roads)', "roads: () => window.__made ? ok({}) : Promise.reject(Object.assign(new Error('x'), { code: '42501' }))"));
const at = f => path.relative(path.join(HERE, '..'), T + '/' + f);
let p = await open(at('new.html'));
for (const n of ['home', 'inbox', 'members', 'stats']) { await p.evaluate(n => { S.nav = n; render(); }, n); await p.waitForTimeout(120); }
check('표를 만들기 전에도 다른 화면은 멀쩡하다', await p.evaluate(() => !document.querySelector('[data-cw-ib]') && !!document.querySelector('[data-nav=road]') && document.getElementById('frame').textContent.length > 200));
await p.evaluate(() => { document.querySelectorAll('#askseen').forEach(e => e.remove()); S.nav = 'road'; render(); }); await p.waitForTimeout(150);
const sql = await p.inputValue('.cw-setup textarea'); check('첫 화면이 표 만들기 · 구멍 막기를 한 번에 준다', /public\.roads/.test(sql) && /guard_profile/.test(sql) && /golf_days/.test(sql) && (sql.match(/^grant select/gm) || []).length === 2);
await p.evaluate(() => { window.__made = 1; }); await p.click('[data-cw-reload]'); await p.waitForTimeout(400);
check('권한이 없을 때도 표 만들기를 띄우고, 다시 불러오면 목록이 열린다', await p.evaluate(() => document.querySelectorAll('.cw-row').length === 9 && !/아직 안 보여요/.test(document.getElementById('frame').textContent) && !document.querySelector('[data-nav=fb]')));
await p.screenshot({ path: process.env.SHOT || T + '/a.png' }); await p.close();
fs.writeFileSync(T + '/home.html', cutIn(real)); p = await open(at('home.html'));
check('첫 화면(대시보드)에서 켜도 종에 새 일정이 뜬다', await p.evaluate(() => S.nav === 'home' && CW.ready && cwDayNew().length > 0 && +document.querySelector('[data-bell-n]').textContent >= cwDayNew().length));
await p.click('[data-bell]'); check('종을 누르면 누가 적었는지 보인다', /님이 일정을 추가했어요/.test(await p.evaluate(() => document.getElementById('frame').innerText)));
const f = await p.evaluate(() => { S.bell = false; render(); const n = cwDayNew().length, h = document.querySelector('[data-cw-fresh]').innerText; const me = IN.people.find(q => q.is_pro) || (IN.people.push({ id: 'pro-x', is_pro: true, nickname: '프로' }), IN.people.at(-1));
  CW.days.push({ id: 'dp', owner: me.id, day: cwIso(rdToday() + 2), kind: '스크린', created_at: new Date().toISOString() }, { id: 'dq', owner: 'zz-none', day: cwIso(rdToday() + 2), kind: '대회', created_at: new Date().toISOString() });
  S.nav = 'road'; CW.ord = null; render(); const all = cwAll(); return { n, h, bell: +document.querySelector('[data-bell-n]').textContent === cwDayNew().length + bellAsk().length, chip: document.querySelector('[data-cw-f=day] b').textContent, rows: all.filter(i => ['zz-none', me.id].includes(i.m.id)).map(i => i.m.name), top: document.querySelectorAll('.cw-fresh>div').length }; });
check('대시보드와 나의 코스 맨 위에 새 일정이 펼쳐진다', f.n === 2 && /확인했어요/.test(f.h) && f.top === 4, f);
check('프로 계정 · 이름 없는 계정이 적은 일정도 목록에서 찾는다', f.chip === '4' && f.rows.length === 2 && f.rows.some(x => /프로 계정/.test(x)) && f.bell);
await p.click('.cw-fresh [data-cw-dok=d1]'); await p.waitForTimeout(300); check('확인하면 그 줄이 사라진다', await p.evaluate(() => document.querySelectorAll('.cw-fresh>div').length === 3));
const real1 = await p.evaluate(() => { const names = Object.values(M).map(m => m.name).concat(['48시간', '알림톡']), out = [], live = new Set(IN.people.map(q => q.nickname));
  ['pc', 'mo'].forEach(v => ['home', 'inbox', 'road', 'members', 'stats', 'queue', 'pay', 'sched', 'set', 'member'].forEach(n => { S.view = v; S.nav = n; S.bell = v === 'pc'; render(); const t = document.getElementById('frame').innerText;
    names.filter(x => !live.has(x) && t.includes(x)).forEach(x => out.push(v + ' ' + n + ' ' + x)); })); S.bell = false; S.view = 'pc'; S.nav = 'home'; render(); return { out, nav: [...document.querySelectorAll('[data-nav]')].map(e => e.dataset.nav) }; });
check('가짜 회원 · 요금 · 안 돌아가는 메뉴가 어디에도 없다', !real1.out.length && !real1.nav.some(n => ['queue', 'pay', 'sched', 'set'].includes(n)), real1.out);
await p.evaluate(() => document.querySelectorAll('#askseen').forEach(e => e.remove())); await p.click('[data-home] [data-cw-f=goal]'); check('대시보드 숫자를 누르면 그 회원들만 나온다', await p.evaluate(() => S.nav === 'road' && CW.f === 'goal' && document.querySelector('[data-cw-f=goal]').getAttribute('aria-pressed') === 'true'));
await p.close(); p = await open(at('off.html'));
check('꺼져 있으면 메뉴에 없다', await p.evaluate(() => !document.querySelector('[data-nav=road]') && cwInboxBox('x') === ''));
await p.close();

p = await open('nextswing-admin-preview.html'); await p.click('[data-nav=road]'); await p.evaluate(() => { S.back = []; });   // 시안은 지금 다듬는 화면에서 열린다
let r = await p.evaluate(() => [...document.querySelectorAll('[data-cw-list] .who b')].map(e => e.textContent));
check('스윙 볼 사람 → 새 일정 → 목표 정할 사람 → 잘 가는 사람', r.length === 9 && r.slice(0, 2).sort().join() === '백돌이탈출,아이언맨' && r.slice(2, 4).sort().join() === '버디한번만,주말골퍼' && r.slice(4, 7).sort().join() === '공좀맞자,드라이버250,새벽티업', r);
await p.click('[data-cw-f=new]'); r = await p.evaluate(() => [...document.querySelectorAll('[data-cw-list] .who')].map(e => e.textContent));
check('신규 회원 — 최근 가입한 사람부터, 열기만 한 계정은 빠진다', r.length === 2 && /^새벽티업1일 전 가입/.test(r[0]) && /^공좀맞자12일 전/.test(r[1]), r);
await p.evaluate(() => { const s = IN.list.find(x => x.id === 's2'); s.want_comment = true; s.note = '<i>거리</i>가 줄었어요'; s.created_at = new Date(Date.now() - 3 * 864e5).toISOString(); }); await p.click('[data-cw-f=ask]');
r = await p.evaluate(() => [...document.querySelectorAll('[data-cw-list] .cw-row')].map(e => e.querySelector('.who b').textContent + '|' + e.querySelector('.ask').textContent + '|' + e.querySelector('.act').textContent));
check('답변 요청 — 오래 기다린 사람부터, 남긴 말이 바로 보인다', r.length === 2 && r[0] === '백돌이탈출|<i>거리</i>가 줄었어요3일째 기다림|답하러 가기' && /^아이언맨/.test(r[1]), r);
await p.click('[data-cw-list] [data-cw-swing="u-b"]'); check('답하러 가면 그 요청이 열린다', await p.evaluate(() => S.nav === 'inbox' && IN.sel === 's2')); await p.evaluate(() => { document.querySelectorAll('#askseen').forEach(e => e.remove()); const s = IN.list.find(x => x.id === 's2'); s.want_comment = false; IN.sel = null; S.nav = 'road'; render(); });
await p.click('[data-cw-f=goal]'); check('거르개', await p.evaluate(() => document.querySelectorAll('[data-cw-list] .cw-row').length === 4)); await p.click('[data-cw-f=all]');
await p.fill('[data-cw-q]', '한지우'); check('실명으로도 찾는다', await p.evaluate(() => document.querySelectorAll('[data-cw-list] .cw-row').length === 1 && document.activeElement.dataset.cwQ !== undefined)); await p.fill('[data-cw-q]', '');

/* 새 회원에게 목표 넣기 */
await p.click(row('i')); await p.click('[data-cw-g="0"] [data-cw-k=t]'); await p.keyboard.type('백스윙 수정', { delay: 5 });
check('치는 동안 칸을 안 잃는다', await p.evaluate(() => document.activeElement.value === '백스윙 수정') && /백스윙 수정/.test(await p.textContent(row('i'))));
await p.keyboard.press('Tab'); await p.waitForTimeout(80);
check('아는 목표면 설명이 따라온다', (await p.inputValue('[data-cw-g="0"] .memo')) === '톱에서 왼팔이 접히지 않게');
await p.selectOption('[data-cw-g="0"] [data-cw-k=d]', '60'); await rest(p); r = await saved(p, 'i');
check('저절로 저장된다', r.goals[0].t === '백스윙 수정' && r.goals[0].d === 60 && r.cur === 0 && !('id' in r) && /바로 저장/.test(await p.textContent('[data-cw-stat]')));
await p.selectOption('[data-cw-set]', 's2'); await rest(p); r = await saved(p, 'i');
check('묶음은 빈 칸부터 들어간다', r.goals.map(g => g.t).join() === '백스윙 수정,50m 어프로치,벙커 탈출,퍼팅 거리감,,,');
await p.click('[data-cw-up="2"]'); await rest(p); check('순서 바꾸기', (await saved(p, 'i')).goals[1].t === '벙커 탈출');
await p.click(row('f')); await p.selectOption('[data-cw-set]', 'mu-a'); await rest(p); r = await saved(p, 'f');
check('다른 회원 목표를 그대로 가져온다 (진행은 안 따라온다)', r.goals.filter(g => g.t).length === 3 && r.cur === 0 && r.moves.length === 0 && !r.goals.some(g => g.pass));

/* 이름을 지웠다 다시 써도 걷던 자리는 그대로 */
await p.click(row('g')); r = await p.evaluate(() => rdLand(CW.map['u-g'])); await p.fill('[data-cw-g="1"] [data-cw-k=t]', ''); await p.fill('[data-cw-g="1"] [data-cw-k=t]', '30m 어프로치');
check('목표 이름을 고쳐도 날짜는 그대로', r === await p.evaluate(() => rdLand(CW.map['u-g'])));

/* 한 걸음 · 되돌리기 */
let st = await p.evaluate(() => rdStep(CW.map['u-g'])); await p.click(row('g') + ' [data-cw-step]'); await rest(p);
check('한 걸음은 바로 간다', await p.evaluate(() => rdStep(CW.map['u-g'])) === st + 1 && (await saved(p, 'g')).moves.length === 1);
await p.click('[data-cw-revert]'); await rest(p); check('되돌리면 저장까지 되돌아간다', await p.evaluate(() => rdStep(CW.map['u-g'])) === st && (await saved(p, 'g')).moves.length === 0);

/* 통과 — 안 본 스윙이 있는 회원 */
await p.click(row('b') + ' [data-cw-pass]'); r = await p.textContent('#askcw');
check('통과는 먼저 묻는다', /백돌이탈출님 「50m 어프로치」 통과시킬까요/.test(r) && /일 빨리/.test(r) && /안 본 스윙 1개/.test(r) && (await saved(p, 'b')).cur === 2);
await p.keyboard.press('Escape'); check('Esc 는 취소', await p.evaluate(() => !document.getElementById('askcw') && CW.map['u-b'].cur === 2));
await p.click(row('b') + ' [data-cw-pass]'); await p.fill('#askcw [name=t]', '<b>좋아요</b>'); await p.click('#askcw .as-go'); await rest(p); r = await saved(p, 'b');
check('통과 · 한 줄 · 스윙 확인이 같이 간다', r.cur === 3 && r.goals[2].pass.t === '<b>좋아요</b>' && r.goals[2].pass.early > 0 && r.says.some(s => s.mv) && r.moves.at(-1).sw === 1 && await p.evaluate(() => !!IN.list.find(s => s.id === 's2').seen_at));
check('적은 글이 코드로 안 돈다', await p.evaluate(() => ![...document.querySelectorAll('.cw-log b')].length));
const doc = r;

/* 한 줄 · 필드 */
await p.click(row('h')); await p.fill('[data-cw-say]', '왼쪽 벽 좋아졌어요'); await p.keyboard.press('Enter'); await p.click('[data-cw-fa]'); await p.fill('[data-cw-fd="0"] [data-cw-k=at]', '송년 모임'); await rest(p); r = await saved(p, 'h');
check('한 줄과 필드 날짜', r.says[0].t === '왼쪽 벽 좋아졌어요' && r.fields[0].at === '송년 모임' && (await p.inputValue('[data-cw-say]')) === '');

/* 저장 실패 */
await p.evaluate(() => { window.__ok = NS.saveRoad; NS.saveRoad = () => Promise.reject(new Error('net')); }); await p.click(row('e')); await p.click('[data-cw-act] [data-cw-step]'); await rest(p);
check('저장 못 하면 말한다', /저장 안 됨/.test(await p.textContent('[data-cw-stat]'))); await p.evaluate(() => { NS.saveRoad = window.__ok; }); await p.click('[data-cw-retry]'); await rest(p);
check('다시 저장된다', (await saved(p, 'e')).moves.length === 1 && !/안 됨/.test(await p.textContent('[data-cw-stat]')));

/* 도착함 */
await p.click('[data-nav=inbox]'); await p.click('[data-as-no]'); await p.fill('[data-in-txt]', '쓰던 답'); await p.click('[data-cw-ib] [data-cw-step]'); await p.click('#askcw .as-go'); await rest(p);
check('도착함에서 바로 보내고, 쓰던 답은 남는다', (await saved(p, 'c')).moves.at(-1).sw === 1 && (await p.inputValue('[data-in-txt]')) === '쓰던 답');
await p.click('[data-cw-open]'); check('목표 보기로 넘어간다', await p.evaluate(() => S.nav === 'road' && CW.sel === 'u-c'));

/* 표가 없을 때 */
await p.evaluate(() => { NS.roads = () => Promise.reject(Object.assign(new Error("Could not find the table 'public.roads' in the schema cache"), { code: 'PGRST205' })); }); await p.click('[data-cw-reload]'); await p.waitForTimeout(300);
check('표가 없으면 붙여넣을 것을 준다', /create table if not exists public\.roads/.test(await p.inputValue('.cw-setup textarea'))); await p.close();

/* 폰 */
p = await open('nextswing-admin-preview.html?view=mo'.split('?')[0], 390, 844); await p.click('[data-v=mo]'); await p.click('[data-nav=road]'); await p.click('.cw-row');
r = await p.evaluate(() => { const e = document.querySelector('.cw-side'); e.scrollTop = 400; return { s: e.scrollTop, over: document.documentElement.scrollWidth - innerWidth, wide: e.scrollWidth - e.clientWidth }; });
check('폰에서 끝까지 내려가고 옆으로 안 밀린다', r.s === 400 && r.over <= 0 && r.wide <= 0, r); await p.click('[data-cw-close]'); check('목록으로 돌아온다', await p.evaluate(() => !!document.querySelector('.cw-row'))); await p.close();

/* 회원 앱이 같은 것을 읽는다 */
p = await open('nextswing-preview.html', 390, 844); await p.waitForFunction(() => window.__pv && rdWorld);
r = await p.evaluate(async d => { NS.road = () => Promise.resolve(d); await loadRoad(); return { cur: __ROAD.cur, t: __ROAD.goals[3].t, told: roadTold()[0].t, line: rdLine(rdData()), html: (rdOpenSheet('goal'), document.querySelector('.rd-sheet').textContent) }; }, doc);
check('관리자가 저장한 것이 회원 앱에 뜬다', r.cur === 3 && r.t === '벙커 탈출' && r.told === '<b>좋아요</b>' && /50m 어프로치.*일 빨리/.test(r.html), r.line);
r = await p.evaluate(async () => { NS.road = () => Promise.reject(new Error('net')); await loadRoad(); return __ROAD.cur; }); check('못 읽어도 보던 길은 남는다', r === 3);
console.log('JS 오류', errs.length ? errs : '없음'); if (errs.length) bad++; console.log(bad ? '실패 ' + bad : '통과'); await b.close(); process.exitCode = bad ? 1 : 0;
