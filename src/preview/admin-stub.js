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
  const ok = v => Promise.resolve(v === undefined ? undefined : JSON.parse(JSON.stringify(v))), find = id => swings.find(s => s.id === id);
  return { ready: () => ok({ id: 'pro' }), refresh: () => ok(true), isPro: () => true, all: () => ok(swings), profiles: () => ok(people), people: () => ok(Object.fromEntries(people.map(p => [p.id, p.nickname]))),
    roads: () => ok(roads), saveRoad: (id, d) => { roads[id] = JSON.parse(JSON.stringify(d)); return new Promise(r => setTimeout(r, 250)); },
    days: () => ok(days), markDay: (id, t) => { const d = days.find(q => q.id === id); d.seen_at = new Date().toISOString(); if (t) { d.reply = t; d.replied_at = d.seen_at; } return new Promise(r => setTimeout(r, 150)); },
    link: () => ok(null), seen: id => { find(id).seen_at = new Date().toISOString(); return ok(); }, comment: (id, body, photos) => { find(id).comments.push({ id: 'n' + Date.now(), body, photos, created_at: new Date().toISOString(), read_at: null }); return ok({}); },
    setPlan: () => ok(), setResearch: () => ok(), reviews: () => ok([]), sendReview: () => ok({}), signIn: () => ok(), signUp: () => ok(), down: () => false, named: () => true, nick: () => '이도형', who: () => ({ id: 'pro' }) };
})();
window.NS = NS;
