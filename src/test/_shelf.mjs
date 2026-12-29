/* 보관함 — 꺼둔 기능.
   ① 꺼둔 기능의 말이 남은 화면 어디에도 안 보인다
   ② 못 걷은 입구가 있어도 go() 가 막는다
   ③ 켜면 원래 자리에 그대로 돌아온다 (보관함 층이 없던 때와 글자까지 같다)
   ④ 구독 안내는 마이 한 곳에 남아 있다
   ⑤ 로그아웃 — 서버를 끊고 기기 영상도 비운다 · 실패하면 그대로 둔다 · 계정 없으면 막는다 */
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const OFF = ['dict', 'ai', 'pro', 'then', 'noti', 'coupon', 'plan'];
const HERE = path.dirname(new URL(import.meta.url).pathname);
const RAW = fs.readFileSync(path.join(HERE, '..', 'nextswing-v3.html'), 'utf8');
const A = RAW.indexOf('const SB_URL');
const B = RAW.indexOf('window.NS = NS;') + 'window.NS = NS;'.length;
const STUB = `
window.__OUT = 0; window.__FAIL = false; window.__NAMED = true;
const NS = {
  ready: () => Promise.resolve({ id: 'u-1' }), isPro: () => false,
  mine: () => Promise.resolve(window.__SW || []), reviews: () => Promise.resolve([]),
  push: () => Promise.reject(new Error('no')), link: () => Promise.resolve(null),
  remove: () => Promise.resolve(), markRead: () => Promise.resolve(), want: () => Promise.resolve(),
  people: () => Promise.resolve({}), note: () => Promise.resolve(), saveOpen: () => Promise.resolve(),
  setName: () => Promise.resolve('테스터'), refresh: () => Promise.resolve(),
  signOut: () => { window.__OUT++; return window.__FAIL ? Promise.reject(new Error('연결이 끊겼어요')) : Promise.resolve(); },
  down: () => false, named: () => window.__NAMED, nick: () => '테스터', who: () => ({ id: 'u-1' }),
};
window.NS = NS;`;
const HTML = RAW.slice(0, A) + STUB + RAW.slice(B);
const srv = http.createServer((q, r) => {
  r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(HTML);
}).listen(8897);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const p = await (await b.newContext({ viewport: { width: 430, height: 900 } })).newPage();
await p.addInitScript(() => { try { sessionStorage.setItem('ns-open-seen', '1'); } catch (e) {} });
const errs = []; p.on('pageerror', e => errs.push(String(e)));
let navs = 0; p.on('framenavigated', f => { if (f === p.mainFrame()) navs++; });
let bad = 0;
const check = (name, ok, more) => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', name, more === undefined ? '' : JSON.stringify(more)); };

await p.goto('http://127.0.0.1:8897/'); await p.waitForTimeout(600);
await p.click('[data-bgate-next]'); await p.click('[data-bgate-close]'); await p.waitForTimeout(700);

const r = await p.evaluate(off => {
  const all = [...document.querySelectorAll('template[data-scr]')].map(t => t.dataset.scr);
  const gone = Object.values(SHELF).flatMap(f => f.screens);
  // 회원이 닿는 화면. r* · 01 · 02 · 6d 는 정기 피드백 예시 문서라 본문의 낱말을 따지지 않는다
  const live = all.filter(id => !gone.includes(id) && !/^(r\d|01|02|6d|17|fx|cx)$/.test(id));
  const vis = () => [...document.querySelectorAll('#stage *')]
    .filter(e => !e.childElementCount && e.textContent.trim() && e.getClientRects().length)
    .map(e => e.textContent.trim());
  const WORDS = /골프 사전|용어 찾아보기|AI 스윙분석|AI 분석|프로와 비교|나란히|알림 설정|쿠폰|플랜 관리|플랜 보기|결제|구독 안내|^구독$/;
  const shot = id => { jump(id); return { t: vis(), n: document.querySelectorAll('#stage *').length,
    tap: document.querySelectorAll('#stage [data-tapped]').length }; };
  const out = { 켜짐: Object.keys(SHELF).filter(k => SHELF[k].on), 남은말: [], 다름: [], 막힘: [] };

  for (const acct of ['new', 'used']) {
    loadAccount(acct);
    live.forEach(id => { shot(id).t.filter(t => WORDS.test(t) && !(id === '2e' && t === '구독 안내'))   // 여기 한 곳은 일부러 남겼다
      .forEach(t => out.남은말.push(acct + ' ' + id + ' : ' + t.slice(0, 40))); });
  }
  loadAccount('new');
  gone.forEach(id => { jump('2a'); go(id); if (S.route !== '2a') out.막힘.push(id); });

  // 켰을 때 = 보관함 층이 아예 없을 때
  off.forEach(k => { SHELF[k].on = true; });
  const on = live.map(shot), keep = {};
  Object.keys(SHELF_HIDE).forEach(k => { keep[k] = SHELF_HIDE[k]; SHELF_HIDE[k] = () => {}; });
  off.forEach(k => { SHELF[k].on = false; });
  live.forEach((id, i) => { if (JSON.stringify(shot(id)) !== JSON.stringify(on[i])) out.다름.push(id); });
  Object.assign(SHELF_HIDE, keep);

  // 하나씩 켜서 입구가 돌아오는지
  const back = (k, id, word) => { SHELF[k].on = true; const ok = shot(id).t.some(t => t.includes(word)); SHELF[k].on = false;
    return ok && !shot(id).t.some(t => t.includes(word)); };
  out.하나씩 = { 사전: back('dict', '2h', '골프 사전'), AI: back('ai', '03', 'AI 스윙분석'),
    비교: back('pro', '2a', '프로와 비교'), 그때: back('then', '09', '그때와 지금'),
    알림: back('noti', '2e', '알림 설정'), 쿠폰: back('coupon', '2e', '내 쿠폰함'), 구독: back('plan', '2e', '플랜 관리') };
  // 빈 껍데기 — 글자 없이 아이콘만 남은 카드
  jump('03');
  out.빈카드 = [...document.querySelectorAll('#stage *')].filter(e => e.querySelectorAll('svg').length >= 2
    && !e.textContent.trim()).length;
  jump('2e');
  const g = [...document.querySelectorAll('#stage *')].find(e => !e.childElementCount && e.textContent.trim() === '구독 안내');
  g.click(); out.구독안내 = S.route;
  return out;
}, OFF);
console.log('보관함');
check('꺼둔 일곱 가지', r.켜짐.length === 0, r.켜짐);
check('남은 말 없음', !r.남은말.length, r.남은말);
check('못 들어간다', !r.막힘.length, r.막힘);
check('켜면 원래와 똑같다', !r.다름.length, r.다름);
check('하나씩 켜고 끄기', Object.values(r.하나씩).every(Boolean), r.하나씩);
check('빈 카드 없음', r.빈카드 === 0, r.빈카드);
check('구독 안내는 마이에 남는다', r.구독안내 === '17', r.구독안내);

console.log('로그아웃');
const press = () => p.evaluate(() => { jump('2h');
  [...document.querySelectorAll('#stage *')].find(e => !e.childElementCount && /^로그아웃 · /.test(e.textContent.trim())).click(); });
const count = () => p.evaluate(async () => (await VAULT.list()).length);
await p.evaluate(async () => { await VAULT.add(new File(['x'], 'a.mp4', { type: 'video/mp4' }), '정면', null); await window.__vaultSync(); });
await p.evaluate(() => { window.__NAMED = false; }); await press();
check('계정이 없으면 계정부터', await p.evaluate(() => !!document.getElementById('join') && window.__OUT === 0));
await p.evaluate(() => { document.getElementById('join').remove(); window.__NAMED = true; window.__FAIL = true; });
await press();
check('안 간 영상을 알린다', /1개/.test(await p.textContent('[data-sheet-card]')));
await p.click('[data-sheet-ok]'); await p.waitForTimeout(300);
check('실패하면 영상이 남는다', await count() === 1);
await p.evaluate(() => { window.__FAIL = false; }); await press();
const n0 = navs; await p.click('[data-sheet-ok]'); await p.waitForTimeout(300);
check('기기 영상을 비운다', await count() === 0);
await p.waitForTimeout(1300);
check('처음부터 다시 뜬다', navs > n0);

console.log('JS 오류', errs.length ? errs : '없음');
if (errs.length) bad++;
console.log(bad ? '실패 ' + bad : '통과');
await b.close(); srv.close();
process.exitCode = bad ? 1 : 0;
