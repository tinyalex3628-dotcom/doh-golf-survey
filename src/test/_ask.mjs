/* 프로에게 질문하기 — 앱의 첫째 기둥.
   ① 예전에 답을 받은 회원도 새 스윙을 올리면 다시 질문할 수 있다 (버튼이 영영 사라졌었다)
   ② 적은 질문이 프로에게 간다 · 이미 답 받은 스윙에는 안 붙는다
   ③ 일주일에 두 번 · 월요일부터 센다 · 프로가 먼저 남긴 답은 횟수를 안 깎는다
   ④ 두 번 다 쓰면 못 보내고 언제 채워지는지 말한다
   ⑤ 취소하면 서버에서도 취소되고 횟수가 돌아온다 · 되돌릴 수 있다
   ⑥ 올라가는 중인 영상이 있으면 지난 영상에 잘못 붙이지 않는다 */
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const RAW = fs.readFileSync(path.join(HERE, '..', 'nextswing-v3.html'), 'utf8');
const A = RAW.indexOf('const SB_URL');
const B = RAW.indexOf('window.NS = NS;') + 'window.NS = NS;'.length;
const STUB = `
window.__LOG = []; window.__SW = [];
const NS = {
  ready: () => Promise.resolve({ id: 'u-1' }), isPro: () => false,
  mine: () => Promise.resolve(JSON.parse(JSON.stringify(window.__SW))), reviews: () => Promise.resolve([]),
  push: () => Promise.reject(new Error('no')), link: () => Promise.resolve(null),
  remove: () => Promise.resolve(), markRead: () => Promise.resolve(), people: () => Promise.resolve({}),
  want: (id, on) => { window.__LOG.push((on === false ? 'off ' : 'on ') + id);
    window.__SW.forEach(s => { if (s.id === id) s.want_comment = on !== false; }); return Promise.resolve(); },
  note: (id, t) => { window.__LOG.push('note ' + id + ' ' + t); return Promise.resolve(); },
  saveOpen: () => Promise.resolve(), setName: () => Promise.resolve(''), refresh: () => Promise.resolve(),
  down: () => false, named: () => true, nick: () => '테스터', who: () => ({ id: 'u-1' }),
};
window.NS = NS;`;
const HTML = RAW.slice(0, A) + STUB + RAW.slice(B);
const srv = http.createServer((q, r) => {
  if (/\.js$/.test(q.url)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(HTML);
}).listen(8898);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const ctx = await b.newContext({ viewport: { width: 430, height: 900 }, timezoneId: 'Asia/Seoul' });
const p = await ctx.newPage();
/* 수요일 낮으로 못 박는다 — 월요일에 돌리면 「이번 주 앞쪽」이 없어서 시험이 요일을 탄다 */
await p.clock.install({ time: new Date('2026-12-30T12:00:00+09:00') });
await p.addInitScript(() => { try { sessionStorage.setItem('ns-open-seen', '1'); } catch (e) {} });
const errs = []; p.on('pageerror', e => errs.push(String(e)));
let bad = 0;
const check = (n, ok, more) => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', n, more === undefined ? '' : JSON.stringify(more)); };

await p.goto('http://127.0.0.1:8898/'); await p.clock.runFor(800);
await p.click('[data-bgate-next]'); await p.click('[data-bgate-close]'); await p.clock.runFor(900);

const sw = (id, at, want, ans) => ({ id, view: '정면', path: 'x', size: 1, note: null, club: null,
  want_comment: want, seen_at: null, created_at: at + 'T10:00:00+09:00',
  comments: ans ? [{ id: 'c-' + id, body: '답', photos: [], created_at: ans + 'T09:00:00+09:00', read_at: ans + 'T09:30:00+09:00' }] : [] });
const load = async list => { await p.evaluate(l => { window.__SW = l; window.__LOG = []; window.__REMOTE = []; S.log.memo = ''; return loadComments(); }, list);
  await p.clock.runFor(300); await p.evaluate(() => jump('2i')); };
const st = () => p.evaluate(() => ({ cm: S.cm, left: quota().left, log: window.__LOG.slice(), route: S.route,
  btn: [...document.querySelectorAll('#stage *')].some(e => !e.childElementCount && e.getClientRects().length && e.textContent.trim() === '프로에게 질문하기'),
  toast: document.getElementById('toastbox').textContent }));

await load([sw('new', '2026-12-30'), sw('old', '2026-12-10', true, '2026-12-11')]);
let s = await st();
check('답을 받아본 회원에게도 질문 버튼이 있다', s.btn && s.cm === 'ask', s.cm);
check('지난 주 질문은 이번 주에 안 센다', s.left === 2, s.left);
await p.evaluate(() => askPro());
await p.fill('[data-ask-t]', '백스윙이 들려요');
await p.screenshot({ path: '/tmp/_ask.png' });
await p.click('[data-ask-go]'); await p.clock.runFor(200); s = await st();
check('질문이 새 스윙에만 붙어서 간다', JSON.stringify(s.log) === JSON.stringify(['on new', 'note new 백스윙이 들려요']), s.log);
check('한 번 줄고 기다리는 화면으로', s.left === 1 && s.route === 'pc2', { 남은: s.left, 화면: s.route });
await p.evaluate(() => loadComments()); await p.clock.runFor(200);
check('다시 불러와도 그대로', (await st()).left === 1);

await p.evaluate(() => document.querySelector('[data-pc-cancel]').click());
await p.click('[data-sheet-ok]'); await p.clock.runFor(200); s = await st();
check('취소가 서버까지 간다', s.log.includes('off new') && s.left === 2, s.toast);
await p.evaluate(() => loadComments()); await p.clock.runFor(200); s = await st();
check('취소가 안 되살아난다', s.cm === 'ask' && s.left === 2, s.cm);

await load([sw('a', '2026-12-30'), sw('b', '2026-12-28', false, '2026-12-29')]);
check('프로가 먼저 남긴 답은 안 깎는다', (await st()).left === 2);
await load([sw('a', '2026-12-28', true, '2026-12-28'), sw('b', '2026-12-27', true, '2026-12-28')]);
check('일요일 질문은 지난주 몫이다', (await st()).left === 1, (await st()).left);

await load([sw('a', '2026-12-30'), sw('b', '2026-12-29', true, '2026-12-29'), sw('c', '2026-12-28', true, '2026-12-28')]);
s = await st();
check('두 번 쓰면 다 쓴 카드', s.left === 0 && s.cm === 'used' && !s.btn, s.cm);
check('언제 채워지는지 보인다', await p.evaluate(() => document.querySelector('#stage').innerText.includes('월요일에 2회로 다시 채워져요')));
await p.evaluate(() => askPro()); s = await st();
check('더는 안 간다', !s.log.length && /월요일/.test(s.toast), s.toast);

await load([sw('a', '2026-12-30'), sw('b', '2026-12-29', true)]);
s = await st();
check('어제 질문을 기다리는 중에도 오늘 스윙으로 물을 수 있다', s.cm === 'ask' && s.btn && s.left === 1, s.cm);
await load([Object.assign(sw('b', '2026-12-29', true), { note: '힘이 안 빠져요' })]);
await p.evaluate(() => jump('pc2'));
check('다시 켜도 보낸 질문이 보인다', await p.evaluate(() => document.querySelector('#stage').innerText.includes('“힘이 안 빠져요”')));

console.log('프로가 먼저');
await load([sw('a', '2026-12-30'), sw('b', '2026-12-28', false, '2026-12-30')]); s = await st();
check('프로가 오늘 먼저 말했어도 질문할 수 있다', s.btn && s.left === 2 && await p.evaluate(() => !askBlock()), s);
const AT = (o, t) => Object.assign(o, { asked_at: t });      // 질문한 시각을 아는 서버
await load([AT(sw('b', '2026-12-28', false, '2026-12-29'), null)]); s = await st();
check('프로가 먼저 말한 그 스윙에도 물을 수 있다', s.btn && await p.evaluate(() => askPick()[0].remoteId === 'b'), s);
await load([sw('b', '2026-12-28', false, '2026-12-29')]);
check('시각을 모르는 서버에서는 새 스윙을 올리라고 한다', await p.evaluate(() => /먼저 스윙/.test((askBlock() || [''])[0])));
await load([AT(sw('b', '2026-12-20', true, '2026-12-22'), '2026-12-29T10:00:00+09:00')]);
check('먼저 한 말 뒤에 물으면 기다리는 중이고, 질문한 주에서 한 번 준다', await p.evaluate(() => __WAIT.length === 1 && !__COMMENTS[0].q && quota().left === 1));
await load([Object.assign(sw('q', '2026-12-28', true, '2026-12-29'), { note: '<i>왼팔</i>이 접혀요' }), sw('f', '2026-12-21', false, '2026-12-22')]);
const r2 = await p.evaluate(() => { const g = e => [...e.querySelectorAll('[data-cm-tag]')].map(x => x.textContent), ls = g(document.querySelector('#stage')), ask = document.querySelector('#stage [data-cm-asked]'); jump('rd'); rdOpenSheet('ans'); const sh = g(document.querySelector('.rd-sheet')); rdShut(); jump('2a'); const h = g(document.querySelector('#stage')); goCm('c-f'); const d = g(document.querySelector('#stage')); return { ls, sh, h, d, ask: ask.textContent, html: ask.childElementCount }; });
check('이름표가 네 화면에서 같다', r2.ls.join() === '내 질문,프로가 먼저' && r2.sh.join() === r2.ls.join() && r2.h[0] === '내 질문' && r2.d.join() === '프로가 먼저', r2);
check('물어본 말이 붙고 코드로 안 돈다', r2.ask === '“<i>왼팔</i>이 접혀요”' && r2.html === 0);
/* 서버에 칸이 아직 없어도 스윙이 사라지지 않는다 */
{ const src = fs.readFileSync(new URL('../sb.js', import.meta.url), 'utf8'), a = src.indexOf('  const SW_COLS'), b = src.indexOf('  async function mine()'), log = [];
  const fake = { from: () => ({ select: q => { log.push(/asked_at/.test(q)); return Promise.resolve(/asked_at/.test(q) ? { error: { code: '42703' } } : { data: [1] }); } }) };
  const f = new Function('client', src.slice(a, b) + 'return swings;')(() => fake), x = await f('id,', q => q), y = await f('id,', q => q);
  check('칸이 없으면 빼고 다시 읽고, 다음부터는 바로 읽는다', x.data && y.data && log.join() === 'true,false,false', log); }

await load([sw('old', '2026-12-29')]);
await p.evaluate(() => { window.__SWINGS.unshift({ id: 'x', at: Date.now(), view: '정면' }); askPro(); });
s = await st();
check('가는 중이면 기다리라고 한다', !s.log.length && /가는 중/.test(s.toast), s.toast);

console.log('JS 오류', errs.length ? errs : '없음', '· 빠진 배선', await p.evaluate(() => window.__MISS.slice(0, 4)));
if (errs.length) bad++;
console.log(bad ? '실패 ' + bad : '통과');
await b.close(); srv.close();
process.exitCode = bad ? 1 : 0;
