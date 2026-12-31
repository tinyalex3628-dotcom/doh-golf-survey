# -*- coding: utf-8 -*-
"""python3 test/test_lesson.py — 윈도우 · 그래픽카드 없이 볼 수 있는 것은 다 본다 (듣기만 흉내)"""
import datetime as dt, http.server, json, os, re, sys, tempfile, threading, unittest, urllib.parse
from pathlib import Path
T = tempfile.TemporaryDirectory(); os.environ.update(LESSON_HOME=T.name + '/h', LESSON_DATA=T.name + '/d', LESSON_MODEL=T.name + '/m')
sys.path.insert(0, str(Path(__file__).resolve().parents[1])); sys.dont_write_bytecode = True
import lesson as L
TODAY = dt.date(2027, 1, 3); MT = dt.datetime(2026, 12, 20, 12).timestamp()
GOOD = {'title': '왼팔 펴기', 'body': {'said': '펴세요', 'fixed': ['왼팔'], 'todo': ['집: 거울 10번'], 'next': '', 'unsure': []}}

class Names(unittest.TestCase):
    def test_names(self):
        for f, day, name in [
            ('1229 김민준.mp3', '2026-12-29', '김민준'), ('0102 김민준.mp3', '2027-01-02', '김민준'), ('1229/김민준.mp3', '2026-12-29', '김민준'), ('12월 29일/김민준.MP3', '2026-12-29', '김민준'),
            ('12-29 김민준.mp3', '2026-12-29', '김민준'), ('12.29 김민준 회원님.wav', '2026-12-29', '김민준'), ('2026-12-29 김민준.mp3', '2026-12-29', '김민준'), ('20261229_김민준.mp3', '2026-12-29', '김민준'),
            ('261229_1030 김민준.mp3', '2026-12-29', '김민준'), ('김민준 1229.mp3', '2026-12-29', '김민준'), ('1229 김민준 (2).mp3', '2026-12-29', '김민준'), ('1229 김민준 2.mp3', '2026-12-29', '김민준'),
            ('1229 김한일.mp3', '2026-12-29', '김한일'), ('12월 29일 김일도.mp3', '2026-12-29', '김일도'), ('1229김민준.mp3', '2026-12-29', '김민준'), ('12월29일일도.mp3', '2026-12-29', '일도'), ('1229 10시 이시우.mp3', '2026-12-29', '이시우'), ('1229 분이.mp3', '2026-12-29', '분이'),
            ('김민준.mp3', '2026-12-20', '김민준'), ('1399 김민준.mp3', '2026-12-20', '김민준'), ('240101_1030.mp3', '2026-12-20', ''), ('190101_1030 김민준.mp3', '2026-12-20', '김민준'), ('1229.mp3', '2026-12-29', ''), ('REC00012.MP3', '2026-12-20', ''), ('새 녹음 3.m4a', '2026-12-20', ''), ('261229_1030_01.mp3', '2026-12-29', ''), ('261229_1030 - 복사본.mp3', '2026-12-29', ''), ('녹음/1229 김민준.mp3', '2026-12-29', '김민준'), ('FOLDER01/261229_1030 김민준.mp3', '2026-12-29', '김민준'), ('1229 David Kim.m4a', '2026-12-29', 'David Kim')]:
            with self.subTest(f): d, n = L.read_name(f, MT, TODAY); self.assertEqual((d.isoformat(), n), (day, name))

class Base(unittest.TestCase):
    def setUp(self):
        self.t = tempfile.TemporaryDirectory(dir=T.name); self.h = Path(self.t.name) / '레슨녹음'; self.h.mkdir(); self.box = L.Box(self.h, quiet=5); L.DATA = Path(self.t.name) / 'data'
    def put(self, name, data=b'abc'): p = self.h / name; p.parent.mkdir(parents=True, exist_ok=True); p.write_bytes(data); os.utime(p, (MT, MT)); return p
    def tree(self): return sorted(p.relative_to(self.h).as_posix() for p in self.h.rglob('*') if p.is_file())

class Folder(Base):
    def test_waits_until_copied(self):
        self.put('1229 김민준.mp3', b'a'); j = lambda t: len(self.box.jobs(t, TODAY)); self.assertEqual(j(0), 0); self.assertEqual(j(3), 0)
        self.put('1229 김민준.mp3', b'ab'); self.assertEqual(j(6), 0); self.assertEqual(j(10), 0); self.assertEqual(j(12), 1)
    def test_empty_and_other_files_are_left(self):
        self.put('1229 빈것.mp3', b''); self.put('메모.txt'); self.put('._1229 김.mp3'); self.put('끝난 것/김/1201 김.mp3'); self.put('확인해주세요/1201 김.mp3'); self.box.jobs(0, TODAY); self.assertEqual(self.box.jobs(99, TODAY), [])
    def test_same_day_same_person_is_one_lesson(self):
        self.put('1229 김민준.mp3', b'1'); self.put('1229 김민준 2.mp3', b'2'); self.put('1229 이서연.mp3', b'3'); self.put('1230 김민준.mp3', b'4'); self.box.jobs(0, TODAY)
        self.assertEqual([(str(j.day), j.name, len(j.paths)) for j in self.box.jobs(9, TODAY)], [('2026-12-29', '김민준', 2), ('2026-12-29', '이서연', 1), ('2026-12-30', '김민준', 1)])
    def test_waits_for_the_name(self):
        a = self.put('261229_1030.mp3', b'1'); self.put('REC001.mp3', b'2'); self.box.jobs(0, TODAY); self.assertEqual((self.box.jobs(99, TODAY), self.box.nameless), ([], 2))
        a.rename(self.h / '261229_1030 김민준.mp3'); self.box.jobs(100, TODAY); j, = self.box.jobs(109, TODAY); self.assertEqual((j.name, str(j.day), self.box.nameless), ('김민준', '2026-12-29', 1))
    def test_away_never_overwrites(self):
        self.put('끝난 것/김민준/1229 김민준.mp3', b'old'); self.put('1229/김민준.mp3', b'new'); self.box.jobs(0, TODAY); self.box.away(self.box.jobs(9, TODAY)[0], L.DONE, '글')
        self.assertEqual(self.tree(), ['끝난 것/김민준/1229 김민준 (2).mp3', '끝난 것/김민준/1229 김민준 (2).txt', '끝난 것/김민준/1229 김민준.mp3']); self.assertEqual((self.h / '끝난 것/김민준/1229 김민준.mp3').read_bytes(), b'old'); self.assertFalse((self.h / '1229').exists())

class Fake(http.server.BaseHTTPRequestHandler):
    rows, tokens, log, fail, pro = {}, {'r0'}, [], [], True
    def log_message(self, *a): pass
    def out(self, code, o): b = json.dumps(o).encode(); self.send_response(code); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def go(self):
        F = Fake; n = int(self.headers.get('Content-Length') or 0); body = json.loads(self.rfile.read(n)) if n else None; u = urllib.parse.urlparse(self.path); F.log.append((self.command, u.path, body, self.headers.get('Authorization')))
        if F.fail: return self.out(*F.fail.pop(0))
        if u.path == '/auth/v1/token':
            if 'password' in u.query and body['password'] != 'right': return self.out(400, {'msg': 'bad'})
            if 'refresh' in u.query and body['refresh_token'] not in F.tokens: return self.out(400, {'msg': 'used'})
            F.tokens = {'r%d' % (len(F.log))}; return self.out(200, {'access_token': 'A%d' % len(F.log), 'refresh_token': next(iter(F.tokens)), 'expires_in': 3600, 'user': {'id': 'U'}})
        if not (self.headers.get('Authorization') or '').startswith('Bearer A'): return self.out(401, {'code': 'PGRST301'})
        if u.path == '/rest/v1/profiles': return self.out(200, [{'is_pro': F.pro}])
        if u.path == '/rest/v1/lessons':
            if body['id'] in F.rows: return self.out(200, [])
            F.rows[body['id']] = body; return self.out(201, [{'id': body['id']}])
        self.out(404, {})
    do_GET = do_POST = go

class Ear:
    def __init__(self): self.n, self.pipe, self.err = 0, None, []
    def free(self): pass
    def hear(self, p, tick):
        self.n += 1; tick(50)
        if self.err: raise self.err.pop(0)
        return 600, [(0, '왼팔을 펴세요'), (65, p.name)]

class Round(Base):
    def setUp(self):
        super().setUp(); Fake.rows, Fake.log, Fake.fail, Fake.tokens, Fake.pro = {}, [], [], set(), True
        self.s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Fake); threading.Thread(target=self.s.serve_forever, daemon=True).start(); self.addCleanup(self.s.server_close); self.addCleanup(self.s.shutdown)
        self.sv = L.Server(f'http://127.0.0.1:{self.s.server_port}', L.DATA / 'login.bin'); self.sv.login('Pro', 'right'); self.sent, self.said, self.ear, self.think = [], [], Ear(), lambda t: json.loads(json.dumps(GOOD))
        self.w = L.Worker(lambda *a: self.said.append(a), self.box, self.ear, self.sv, lambda t: (self.sent.append(t), self.think(t))[1]); self.now = 0
    def turn(self, sec=10): self.now += sec; return self.w.turn(self.now)
    def notes(self): return [a[2] for a in self.said if a[2]]
    def test_one_round(self):
        self.put('1229 김민준.mp3', b'1'); self.put('1229 김민준 2.mp3', b'2'); self.turn(); self.assertTrue(self.turn()); r, = Fake.rows.values()
        self.assertEqual((r['file'], r['day'][5:], r['mins'], r['title'], r['body']), ('1229 김민준.mp3', '12-29', 20, '왼팔 펴기', GOOD['body'])); self.assertNotIn('owner', r); self.assertNotIn('sent_at', r)
        self.assertEqual(self.tree(), ['끝난 것/김민준/1229 김민준 2.mp3', '끝난 것/김민준/1229 김민준 2.txt', '끝난 것/김민준/1229 김민준.mp3']); t = (self.h / '끝난 것/김민준/1229 김민준 2.txt').read_text('utf-8'); self.assertIn('[01:05] ', t); self.assertIn('[11:05] ', t)
        self.assertNotIn('김민준', self.sent[0]); self.assertIn('김민준', t)
        self.assertEqual(list((L.DATA / 'work').iterdir()), []); self.assertIn('올라갔어요', self.notes()[0]); self.assertNotIn('왼팔을 펴세요', json.dumps(Fake.log, ensure_ascii=False))           # 받아쓴 글은 서버로 안 간다
    def test_same_recording_twice(self):
        self.put('1229 김민준.mp3'); self.turn(); self.turn(); self.put('1229 김민준.mp3'); self.turn(); self.turn(); self.assertEqual(len(Fake.rows), 1); self.assertIn('전에 올린', self.notes()[-1]); self.assertEqual(len([x for x in self.tree() if x.endswith('.mp3')]), 2)
    def test_server_down_does_not_listen_again(self):
        self.put('1229 김민준.mp3'); self.turn(); Fake.fail = [(500, {})]; self.assertFalse(self.turn()); self.assertEqual(self.tree(), ['1229 김민준.mp3']); self.turn(); self.assertEqual(self.ear.n, 1); self.assertTrue(self.turn(400)); self.assertEqual((self.ear.n, len(Fake.rows)), (1, 1))
    def test_offline(self): self.put('1229 김민준.mp3'); self.turn(); self.sv.url = 'http://127.0.0.1:9'; self.assertFalse(self.turn()); self.turn(70); self.assertEqual(len(self.notes()), 1); self.assertIn('인터넷', self.notes()[0]); self.assertEqual(self.said[-1][0], 'stop')
    def test_flag_asks_for_the_name(self): self.put('261229_1030.mp3'); self.turn(); self.turn(); self.assertEqual(self.said[-1][:2], ('name', '성함을 적어 주세요 (1개)')); self.assertEqual(self.ear.n, 0)
    def test_no_table(self): self.put('1229 김민준.mp3'); self.turn(); Fake.fail = [(404, {'code': 'PGRST205'})]; self.turn(); self.assertIn('레슨 표', self.notes()[0])
    def test_expired_token_is_renewed(self): self.put('1229 김민준.mp3'); self.turn(); self.sv.token = 'old'; self.turn(); self.assertTrue(self.turn()); self.assertEqual(len(Fake.rows), 1)
    def test_login_lost_then_again(self): self.put('1229 김민준.mp3'); self.turn(); Fake.tokens = set(); self.sv.until = 0; self.turn(); self.assertIn('다시 로그인', self.notes()[0]); L.Server(self.sv.url, self.sv.file).login('pro', 'right'); self.w.again(); self.assertTrue(self.turn())
    def test_wrong_password_and_member(self):
        with self.assertRaisesRegex(ValueError, '비밀번호'): self.sv.login('pro', 'x')
        Fake.pro = False
        with self.assertRaisesRegex(ValueError, '프로 계정'): self.sv.login('member', 'right')
        self.assertFalse(self.sv.file.exists())
    def test_password_is_not_kept(self): self.assertNotIn(b'right', self.sv.file.read_bytes())
    def test_silent_recording(self):
        def quiet(t): raise L.Bad('말소리가 거의 없어요')
        self.think = quiet; self.put('1229 김민준.mp3'); self.turn(); self.turn(); self.assertEqual(self.tree(), ['확인해주세요/1229 김민준.mp3']); self.assertEqual(Fake.rows, {})
    def test_broken_file_does_not_block_the_next(self):
        self.put('1229 가.mp3', b'1'); self.put('1229 나.mp3', b'2'); self.turn(); self.ear.err = [RuntimeError('깨짐')]; self.turn(); self.assertEqual(len(Fake.rows), 1)
        for _ in range(2): self.ear.err = [RuntimeError('깨짐')]; self.turn(70)
        self.assertIn('확인해주세요/1229 가.mp3', self.tree())
    def test_failed_answer_keeps_recording(self):
        def no(t): raise L.Later('클로드 사용량을 다 썼어요', 900)
        ok, self.think = self.think, no; self.put('1229 김민준.mp3'); self.turn(); self.turn(); self.turn(); self.assertEqual(self.tree(), ['1229 김민준.mp3']); self.think = ok; self.assertTrue(self.turn(900)); self.assertEqual(self.ear.n, 1)

class Claude(Base):
    TALK = '[00:00] ' + '왼팔을 펴고 천천히 올려 보세요 ' * 12
    def fake(self, out, code=0):
        p = Path(self.t.name) / 'claude'; p.write_text('#!/bin/sh\ncat > "%s/in"\nenv > "%s/env"\npwd > "%s/cwd"\nprintf "%%s\\n" "$@" > "%s/args"\ncat <<\'X\'\n%s\nX\nexit %d\n' % (*[self.t.name] * 4, out, code), 'utf-8'); p.chmod(0o755); os.environ['LESSON_CLAUDE'] = str(p); self.addCleanup(os.environ.pop, 'LESSON_CLAUDE', None)
    def ok(self, **k): return json.dumps({'is_error': False, 'structured_output': {'title': ' 왼팔\n펴기 ', 'said': '', 'fixed': ['a', ' ', 'b', 'c', 'd'], 'todo': ['집: 10번'], 'next': '', 'unsure': [], **k}}, ensure_ascii=False)
    def test_ok(self):
        self.fake(self.ok()); os.environ['ANTHROPIC_API_KEY'] = 'k'; self.addCleanup(os.environ.pop, 'ANTHROPIC_API_KEY'); r = L.summarize(self.TALK); self.assertEqual((r['title'], r['body']['fixed']), ('왼팔 펴기', ['a', 'b', 'c'])); rd = lambda n: (Path(self.t.name) / n).read_text('utf-8')
        self.assertNotIn('ANTHROPIC_API_KEY', rd('env')); self.assertIn('왼팔을', rd('in')); self.assertNotIn('왼팔을 펴고 천천히', rd('args')); self.assertNotEqual(rd('cwd').strip(), os.getcwd()); self.assertIn('--safe-mode', rd('args'))
    def test_errors(self):
        for msg, who, word in [('Not logged in · Please run /login', 'claude', '로그인'), ("You've hit your limit · resets 3pm", None, '사용량'), ('API Error: 529 overloaded', None, '답하지')]:
            with self.subTest(msg): self.fake(json.dumps({'is_error': True, 'result': msg}), 1); self.assertRaises(L.Later, L.summarize, self.TALK)
            try: L.summarize(self.TALK)
            except L.Later as e: self.assertEqual(e.who, who); self.assertIn(word, str(e))
        self.fake('이건 JSON 이 아니다'); self.assertRaises(L.Later, L.summarize, self.TALK)
    def test_nothing(self): self.assertRaises(L.Bad, L.summarize, '[00:00] 네'); self.fake(self.ok(fixed=[], todo=[], said='')); self.assertRaises(L.Bad, L.summarize, self.TALK)

class Hide(unittest.TestCase):
    def test_names(self):
        for t, n, out in [('김민준 회원님 왼팔', '김민준', '회원님 왼팔'), ('민준 씨 펴세요', '김민준', '회원님 펴세요'), ('김 민준님', '김민준', '회원님'), ('김민준이 왔네', '김민준', '회원님이 왔네'), ('하늘을 보고 하늘님', '김하늘', '하늘을 보고 회원님'), ('어깨가 현이 아니라', '현이', '어깨가 현이 아니라'), ('David Kim, 왼팔', 'david kim', '회원님, 왼팔')]:
            with self.subTest(t): self.assertEqual(L.hide(t, n), out)

class Listen(unittest.TestCase):
    def test_missing_model(self):
        with self.assertRaises(L.Later) as e: L.Ear().hear('x')
        self.assertEqual(e.exception.who, 'setup')

if __name__ == '__main__': unittest.main()
