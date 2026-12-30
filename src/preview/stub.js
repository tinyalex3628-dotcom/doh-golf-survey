/* 시안용 가짜 서버 — 예시 회원 한 사람의 스윙과 답변 */
const __day = n => new Date(Date.now() - n * 864e5).toISOString();
const __swings = [
  { id: 's1', view: '정면', path: 'x', club: '7번 아이언', note: '백스윙 때 왼팔이 자꾸 접혀요', want_comment: true, seen_at: __day(1), created_at: __day(2),
    comments: [{ id: 'c1', body: '하체는 좋아졌어요. 톱에서 왼팔만 조금 더 펴 보세요. 거울 앞에서 천천히 10번이면 충분합니다.', photos: [], created_at: __day(1), read_at: __day(1) }] },
  { id: 's2', view: '측면', path: 'x', club: '드라이버', note: null, want_comment: false, seen_at: __day(5), created_at: __day(6), comments: [] },
  /* 프로가 먼저 해준 말 */
  { id: 's3', view: '정면', path: 'x', club: '7번 아이언', note: null, want_comment: false, seen_at: __day(9), created_at: __day(10),
    comments: [{ id: 'c3', body: '그립이 훨씬 편해 보입니다. 이대로 가세요.', photos: [], created_at: __day(9), read_at: __day(9) }] },
].map(s => Object.assign(s, { asked_at: s.want_comment ? s.created_at : null }));
const NS = { ready: () => Promise.resolve({ id: 'u-1' }), isPro: () => false, mine: () => Promise.resolve(JSON.parse(JSON.stringify(__swings))),
  push: () => Promise.reject(new Error('시안')), link: () => Promise.resolve(null), remove: () => Promise.resolve(), markRead: () => Promise.resolve(),
  want: (id, on) => { __swings.forEach(s => { if (s.id === id) { s.want_comment = on !== false; s.asked_at = s.want_comment ? new Date().toISOString() : null; } }); return Promise.resolve(); },
  people: () => Promise.resolve({}), note: () => Promise.resolve(), setName: () => Promise.resolve(''), reviews: () => Promise.resolve([]), readReview: () => Promise.resolve(),
  saveOpen: () => Promise.resolve(), refresh: () => Promise.resolve(), signOut: () => Promise.resolve(), down: () => false, named: () => true, nick: () => '주말골퍼', who: () => ({ id: 'u-1' }) };
/* 조종판이 쓰는 두 손잡이 — 회원이 보냈다 / 프로가 확인했다 */
window.__pvSent = on => { const w = __swings.filter(s => !s.seen_at && !s.comments.length);
  if (on && !w.length) __swings.unshift({ id: 'n' + Date.now(), view: '정면', path: 'x', club: '7번 아이언', note: null, want_comment: false, seen_at: null, created_at: new Date().toISOString(), comments: [] });
  if (!on) w.forEach(s => { s.seen_at = new Date().toISOString(); }); };
/* 내 일정 — 조종판이 회원마다 들고 있는 목록을 그대로 쓴다 */
window.__pvDays = [];
NS.days = () => Promise.resolve(JSON.parse(JSON.stringify(window.__pvDays)));
NS.addDay = d => { const r = Object.assign({ id: 'd' + Date.now(), created_at: new Date().toISOString(), seen_at: null, reply: null, replied_at: null }, d); window.__pvDays.push(r); if (window.__pvBell) window.__pvBell(); return Promise.resolve(Object.assign({}, r)); };
NS.delDay = id => { const i = window.__pvDays.findIndex(d => d.id === id); if (i >= 0) window.__pvDays.splice(i, 1); if (window.__pvBell) window.__pvBell(); return Promise.resolve(); };
window.NS = NS;
