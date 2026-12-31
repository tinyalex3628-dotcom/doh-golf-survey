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
/* 레슨 요약 — 지어낸 예시다. 프로가 「보내기」를 누른 것만 여기로 온다 */
const __ymd = n => { const d = new Date(Date.now() - n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
window.__pvLessons = [
  { id: 'L1', day: __ymd(1), mins: 50, title: '톱에서 왼팔을 펴서 슬라이스 잡기', read_at: null, body: { said: '톱에서 왼팔이 펴져 있어야 돼요. 접히니까 엎어 치게 되고, 그래서 슬라이스가 나는 거예요.',
    fixed: ['톱에서 접히던 왼팔을 하프스윙으로 펴기. 왼팔이 땅과 평행할 때까지만 들어요.', '공이 오른발 쪽에 있어서 왼발 쪽으로 반 개 옮겼어요.'],
    todo: ['집: 거울 앞에서 톱 만들고 왼팔 확인, 하루 10번', '연습장: 7번 아이언 하프스윙 30개', '연습장: 드라이버는 5개만'], next: '하프스윙이 익으면 풀스윙으로 넘어가요. 연습한 영상 하나 보내주세요.' } },
  { id: 'L2', day: __ymd(8), mins: 45, title: '하체가 먼저 내려오는 순서 익히기', read_at: __day(7), body: { said: '손은 가만히 있어도 돼요. 왼쪽 골반이 먼저 돌면 손은 따라 내려옵니다.',
    fixed: ['내려올 때 손부터 쓰던 것을 왼쪽 골반부터 돌리기로 바꿨어요.', '백스윙 때 오른쪽으로 밀리던 머리를 제자리에 뒀어요.'], todo: ['집: 의자에 엉덩이 대고 골반 돌리기 20번', '연습장: 발 모으고 7번 아이언 20개'], next: '왼팔 모양을 같이 볼게요.' } },
  { id: 'L3', day: __ymd(15), mins: 50, title: '그립 다시 잡기, 왼손 마디 두 개 보이게', read_at: __day(14), body: { said: '왼손을 위에서 덮어 잡으세요. 내려다봤을 때 마디 두 개가 보이면 맞아요.',
    fixed: ['왼손을 손바닥이 아니라 손가락으로 잡게 고쳤어요.'], todo: ['집: 티비 볼 때 그립만 잡았다 놓기 하루 20번'], next: '그립이 편해지면 내려오는 순서로 넘어가요.' } },
  { id: 'L4', day: __ymd(36), mins: 30, title: '첫 레슨, 어드레스와 공 위치', read_at: __day(35), body: { said: '', fixed: ['무릎을 조금 더 굽히고 엉덩이를 뒤로 뺐어요.', '공과 몸 사이는 주먹 두 개로 맞췄어요.'], todo: ['집: 거울 앞에서 어드레스 자세 하루 5번'], next: '' } },
];
NS.lessons = () => Promise.resolve(JSON.parse(JSON.stringify(window.__pvLessons)));
NS.readLesson = id => { const l = window.__pvLessons.find(x => x.id === id); if (l) l.read_at = l.read_at || new Date().toISOString(); return Promise.resolve(); };
window.NS = NS;
