/* 시안용 가짜 서버 — 예시 회원 아홉 명. 고친 것은 이 창에만 남고 새로 열면 처음으로 돌아간다 */
const NS = (() => {
  const ago = d => new Date(Date.now() - d * 864e5).toISOString(), t0 = (() => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); })();
  const P = [['a', '주말골퍼', '김민준', 21], ['b', '백돌이탈출', '박서연', 62], ['c', '아이언맨', '최지훈', 48], ['d', '싱글가자', '정하늘', 90], ['e', '버디한번만', '이수아', 34], ['f', '새벽티업', '오태양', 1], ['g', '퍼팅장인', '한지우', 75], ['h', '드라이버250', '윤도현', 55], ['i', '공좀맞자', null, 12]];
  const people = P.map(([id, nickname, real_name, d]) => ({ id: 'u-' + id, nickname, real_name, is_pro: false, plan: '베타', created_at: ago(d) }));
  /* 열기만 하고 간 임시 계정 — 목록에 나오면 안 된다 */
  people.push({ id: 'u-z', nickname: null, real_name: null, is_pro: false, plan: '베타', created_at: ago(.1) });
  const sw = (id, who, d, o) => Object.assign({ id, owner: 'u-' + who, path: 'x', view: '정면', club: '7번 아이언', size: 9e6, note: null, want_comment: false, seen_at: d > 2 ? ago(d - 1) : null, created_at: ago(d), comments: [] }, o);
  const cm = (d, body) => [{ id: 'c' + d + body.length, body, photos: [], created_at: ago(d), read_at: ago(d) }];
  const swings = [sw('s1', 'c', .2, { want_comment: true, note: '정타가 조금 늘었는데 아직 오른쪽으로 가요' }), sw('s2', 'b', .9, {}), sw('s3', 'a', 2.5, { seen_at: ago(2), comments: cm(2, '하체는 좋아졌어요. 톱에서 왼팔만 조금 더 펴 보세요.') }),
    sw('s4', 'd', 11, { comments: cm(10, '이대로 가세요. 리듬이 아주 좋습니다.') }), sw('s5', 'e', 4, { comments: cm(3, '머리 위치가 좋아졌어요.') }), sw('s6', 'g', 6, { comments: cm(5, '거리감이 일정해졌습니다.') }), sw('s7', 'h', 16, { comments: cm(15, '왼쪽 벽을 더 버텨 보세요.') }), sw('s8', 'b', 9, { comments: cm(8, '거리가 매번 똑같아졌어요.') })];
  const g = (t, memo, d, on, early) => Object.assign({ t, memo, d }, on ? { pass: { on: t0 - on, early: early || 0, auto: early ? 0 : 1 } } : {});
  const road = (cur, since, goals, o) => Object.assign({ cur, step: 0, fix: 0, since: t0 - since, made: t0 - 60, moves: [], says: [], fields: [], goals }, o);
  const roads = {
    'u-a': road(0, 5, [g('백스윙 수정', '톱에서 왼팔이 접히지 않게', 30), g('하체 먼저 내려오기', '손보다 왼쪽 골반이 먼저', 30), g('임팩트 잡기', '공을 먼저 치고 땅을 치기', 60)], { made: t0 - 5, fields: [{ on: t0 + 12, at: '첫 라운드' }], says: [{ on: t0 - 1, t: '거울 앞에서 하루 10번만 더 해봅시다' }] }),
    'u-b': road(2, 9, [g('그립 고치기', '왼손 마디 두 개 보이게', 14, 18, 6), g('어드레스 잡기', '공과의 거리 일정하게', 14, 9, 5), g('50m 어프로치', '손목 고정하고 몸통으로', 30), g('벙커 탈출', '공 뒤 모래를 치기', 30)], { step: 1, fields: [{ on: t0 + 4, at: '회사 모임' }, { on: t0 + 25, at: '친구들과' }], moves: [{ on: t0 - 2, sw: 1, n: 1, t: '' }] }),
    'u-c': road(1, 14, [g('체중 이동', '왼발로 끝까지 넘어가기', 30, 14, 8), g('7번 아이언 정타', '10개 중 7개 맞히기', 30)], { fields: [{ on: t0 + 40, at: '봄 라운드' }] }),
    'u-d': road(2, 26, [g('백스윙 회전', '왼쪽 어깨가 턱 밑까지', 30, 56), g('하체 먼저 내려오기', '손보다 왼쪽 골반이 먼저', 30, 26), g('드로우 구질', '클럽 길을 안에서 밖으로', 30), g('숏게임', '30m 안쪽 두 번에 넣기', 60)], {}),
    'u-e': road(1, 20, [g('어드레스 잡기', '공과의 거리 일정하게', 14, 20), g('백스윙 수정', '톱에서 왼팔이 접히지 않게', 30)], {}),
    'u-g': road(1, 8, [g('퍼팅 거리감', '10걸음 거리 두 번에 넣기', 14, 8, 4), g('50m 어프로치', '손목 고정하고 몸통으로', 30), g('벙커 탈출', '공 뒤 모래를 치기', 30)], {}),
    'u-h': road(1, 32, [g('피니시 버티기', '왼발로 3초 서 있기', 14, 32)], {}),
  };
  const iso = n => new Date((t0 + n) * 864e5).toISOString().slice(0, 10), day = (id, who, n, kind, memo, h, o) => Object.assign({ id, owner: 'u-' + who, day: iso(n), kind, memo, created_at: ago(h / 24), seen_at: null, reply: null, replied_at: null }, o);
  const days = [day('d1', 'a', 3, '라운딩', '남서울, 회사 분들이랑', 2), day('d2', 'e', 1, '스크린', null, 9), day('d3', 'g', 6, '라운딩', '첫 싱글 도전', 50, { seen_at: ago(2), reply: '퍼팅만 믿고 치세요. 잘 다녀오세요!', replied_at: ago(2) })];
  /* PC 가 올린 레슨 요약 초안 — 지어낸 예시다. 파일 이름은 「날짜 성함」 */
  const les = (id, file, n, mins, title, body, o) => Object.assign({ id, owner: null, file, day: iso(-n), mins, title, body, sent_at: null, read_at: null }, o), fn = (n, w) => { const d = iso(-n); return d.slice(5, 7) + d.slice(8) + ' ' + w + '.mp3'; };
  const lessons = [
    les('L1', fn(0, '김민준'), 0, 50, '톱에서 왼팔을 펴서 슬라이스 잡기', { said: '톱에서 왼팔이 펴져 있어야 돼요. 접히니까 엎어 치게 되고, 그래서 슬라이스가 나는 거예요.', fixed: ['톱에서 접히던 왼팔을 하프스윙으로 펴기. 왼팔이 땅과 평행할 때까지만 들어요.', '공이 오른발 쪽에 있어서 왼발 쪽으로 반 개 옮겼어요.'], todo: ['집: 거울 앞에서 톱 만들고 왼팔 확인, 하루 10번', '연습장: 7번 아이언 하프스윙 30개', '연습장: 드라이버는 5개만'], next: '하프스윙이 익으면 풀스윙으로 넘어가요. 연습한 영상 하나 보내주세요.', unsure: ['하프스윙 개수가 30개인지 13개인지 잘 안 들렸어요 (23분쯤)'] }),
    les('L2', fn(0, '이수아'), 0, 45, '퍼팅 거리감, 걸음 수로 맞추기', { said: '세게 치려고 하지 말고 뒤로 빼는 크기로 거리를 맞추세요.', fixed: ['손목으로 때리던 퍼팅을 어깨로 밀게 바꿨어요.', '공을 왼쪽 눈 바로 아래에 두고 서요.'], todo: ['집: 매트에서 세 걸음 거리 하루 20번', '연습장: 다섯 걸음, 열 걸음 번갈아 10번씩'], next: '짧은 어프로치를 볼게요.', unsure: [] }),
    les('L3', fn(1, '지우'), 1, 30, '벙커에서 공 뒤 모래 치기', { said: '공을 보지 말고 공 뒤 손가락 두 개 자리를 보세요.', fixed: ['클럽 얼굴을 먼저 열고 나서 잡게 했어요.'], todo: ['연습장: 모래에 선 긋고 선 맞히기 20번'], next: '', unsure: [] }),
    les('L4', fn(7, '박서연'), 7, 50, '하체가 먼저 내려오는 순서 익히기', { said: '손은 가만히 있어도 돼요. 왼쪽 골반이 먼저 돌면 손은 따라 내려옵니다.', fixed: ['내려올 때 손부터 쓰던 것을 왼쪽 골반부터 돌리기로 바꿨어요.'], todo: ['집: 의자에 엉덩이 대고 골반 돌리기 20번'], next: '왼팔 모양을 같이 볼게요.' }, { owner: 'u-b', sent_at: ago(6.8), read_at: ago(6.5) }),
    les('L5', fn(8, '최지훈'), 8, 50, '체중을 왼발로 끝까지 넘기기', { said: '피니시에서 오른발 뒤꿈치가 하늘을 봐야 돼요.', fixed: ['피니시에서 뒤로 넘어지던 것을 왼발로 버티게 했어요.'], todo: ['연습장: 피니시에서 3초 멈추기 20개'], next: '7번 아이언 정타를 볼게요.' }, { owner: 'u-c', sent_at: ago(7.9), read_at: null }),
  ];
  const wait = f => new Promise(r => setTimeout(() => { f(); r(); }, 250)), lf = id => lessons.find(l => l.id === id);
  const ok = v => Promise.resolve(v === undefined ? undefined : JSON.parse(JSON.stringify(v))), find = id => swings.find(s => s.id === id);
  return { ready: () => ok({ id: 'pro' }), refresh: () => ok(true), isPro: () => true, all: () => ok(swings), profiles: () => ok(people), people: () => ok(Object.fromEntries(people.map(p => [p.id, p.nickname]))),
    roads: () => ok(roads), saveRoad: (id, d) => { roads[id] = JSON.parse(JSON.stringify(d)); return new Promise(r => setTimeout(r, 250)); },
    days: () => ok(days), markDay: (id, t) => { const d = days.find(q => q.id === id); d.seen_at = new Date().toISOString(); if (t) { d.reply = t; d.replied_at = d.seen_at; } return new Promise(r => setTimeout(r, 150)); },
    lessons: () => ok(lessons), saveLesson: (id, p) => wait(() => Object.assign(lf(id), JSON.parse(JSON.stringify(p)))), sendLesson: (id, p) => wait(() => Object.assign(lf(id), JSON.parse(JSON.stringify(p)), { sent_at: new Date().toISOString(), read_at: null })),
    unsendLesson: id => wait(() => { lf(id).sent_at = null; }), delLesson: id => wait(() => { lessons.splice(lessons.indexOf(lf(id)), 1); }),
    link: () => ok(null), seen: id => { find(id).seen_at = new Date().toISOString(); return ok(); }, comment: (id, body, photos) => { find(id).comments.push({ id: 'n' + Date.now(), body, photos, created_at: new Date().toISOString(), read_at: null }); return ok({}); },
    setPlan: () => ok(), setResearch: () => ok(), reviews: () => ok([]), sendReview: () => ok({}), signIn: () => ok(), signUp: () => ok(), down: () => false, named: () => true, nick: () => '이도형', who: () => ({ id: 'pro' }) };
})();
window.NS = NS;
