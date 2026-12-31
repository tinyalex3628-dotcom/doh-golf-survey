# -*- coding: utf-8 -*-
"""레슨 녹음 → 글 → 요약 → 관리자 콘솔 「레슨 요약」

  녹음기에서 「레슨녹음」 폴더로 바로 옮기고 이름을 「1229 김민준」 으로 바꾸면 (성함을 적기 전에는 안 건드린다)
    ① 이 컴퓨터 안에서 글로 바꾸고 (faster-whisper · 녹음은 밖으로 안 나간다)
    ② 그 글을 클로드가 요약하고 (claude -p · 이 컴퓨터에 로그인된 구독)
    ③ 요약만 서버에 올린다 (회원 이름은 파일 이름으로 콘솔이 찾는다)
    ④ 녹음은 「끝난 것/김민준/」 으로 옮겨 둔다. 지우지 않는다
  어디서 멈춰도 녹음은 폴더에 그대로 남고, 다시 켜면 하던 데부터 한다.
  화면(작업 표시줄 아이콘)은 tray.py, 설치는 setup.py."""
import ctypes, datetime as dt, hashlib, json, logging, os, re, shutil, subprocess, sys, tempfile, threading, time
import urllib.error, urllib.parse, urllib.request, uuid
from logging.handlers import RotatingFileHandler
from pathlib import Path

WIN = sys.platform == 'win32'
APP = Path(__file__).resolve().parent
# 회원 앱과 같은 서버 · 같은 공개용 키다 (src/sb.js). 이 키로는 로그인한 사람 것만 보이고, 비밀 키는 여기 없다
SB_URL = 'https://uwjrxfghmndakxqmrgfw.supabase.co'
SB_KEY = 'sb_publishable_OLQpZsz7HK7sDG3tsXb6ug_MEw-CbCN'
MAIL = '@beta.nextswing.app'

# 바탕화면 · 문서 폴더는 윈도우가 원드라이브로 올려버리는 일이 있다. 녹음은 그 밖에 둔다
HOME = Path(os.environ.get('LESSON_HOME') or Path.home() / '레슨녹음')
DATA = Path(os.environ.get('LESSON_DATA') or Path(os.environ.get('LOCALAPPDATA') or Path.home() / '.local/share') / 'NextSwingLesson')
# 윈도우 사용자 이름이 한글이면 그 아래 둔 모델을 못 여는 일이 있어, 모델은 영문 자리에 둔다
MODEL_DIR = Path(os.environ.get('LESSON_MODEL') or (Path(os.environ.get('PROGRAMDATA', 'C:/ProgramData')) / 'NextSwingLesson' if WIN else DATA) / 'model')
MODEL = 'mobiuslabsgmbh/faster-whisper-large-v3-turbo'
DONE, BAD = '끝난 것', '확인해주세요'
SOUND = {'.mp3', '.wav', '.m4a', '.wma', '.aac', '.flac', '.ogg', '.mp4'}
SCHEMA = {'type': 'object', 'additionalProperties': False, 'required': ['title', 'said', 'fixed', 'todo', 'next', 'unsure'], 'properties': {
    'title': {'type': 'string'}, 'said': {'type': 'string'}, 'next': {'type': 'string'},
    **{k: {'type': 'array', 'items': {'type': 'string'}} for k in ('fixed', 'todo', 'unsure')}}}

log = logging.getLogger('lesson')
def start_log():
    if log.handlers: return
    DATA.mkdir(parents=True, exist_ok=True)
    h = RotatingFileHandler(DATA / 'log.txt', maxBytes=500_000, backupCount=2, encoding='utf-8')
    h.setFormatter(logging.Formatter('%(asctime)s %(message)s', '%m-%d %H:%M:%S')); log.addHandler(h); log.setLevel(logging.INFO)

class Later(Exception):
    """지금은 못 한다 — 녹음은 그대로 두고 조금 뒤에 다시. who 가 있으면 프로가 할 일이다 (login 콘솔 · claude 클로드 · setup 설치)"""
    def __init__(self, msg, sec=60, who=None): super().__init__(msg); self.sec, self.who = sec, who
class Bad(Exception):
    """이 녹음은 다시 해도 안 된다 — 「확인해주세요」로 옮긴다"""


# ── 파일 이름 ──────────────────────────────────────────────────────
D4 = r'(?P<y>20\d\d)'
DATES = [re.compile(p) for p in (
    r'(?<!\d)' + D4 + r'\s*[-./_년]\s*(?P<m>\d{1,2})\s*[-./_월]\s*(?P<d>\d{1,2})(?!\d)일?',
    r'(?<!\d)' + D4 + r'(?P<m>\d\d)(?P<d>\d\d)(?!\d)',
    r'(?<!\d)(?P<y>\d\d)(?P<m>\d\d)(?P<d>\d\d)(?!\d)',                    # 녹음기가 붙이는 이름 (240101_1030)
    r'(?<!\d)(?P<m>\d{1,2})\s*월\s*(?P<d>\d{1,2})(?!\d)일?',
    r'(?<!\d)(?P<m>\d{1,2})\s*[-./_]\s*(?P<d>\d{1,2})(?!\d)',
    r'(?<!\d)(?P<m>\d\d)(?P<d>\d\d)(?!\d)')]

NONAME = re.compile(r'새|new|sony|rec|record|recording|recorder|voice|audio|sound|track|file|folder|memo|mic|녹음|음성|녹음파일|파일|메모|복사본|레슨|lesson', re.I)      # 녹음기가 붙이는 말 — 성함이 아니다

def read_name(rel, mtime, today=None):
    """「1229 김민준.mp3」 「1229/김민준.mp3」 → (날짜, '김민준'). 날짜가 없으면 녹음 파일의 시각"""
    today = today or dt.date.today()
    text, day, old = re.sub(r'\.[A-Za-z0-9]{2,4}$', '', rel.replace('\\', '/')).replace('/', ' '), None, False
    for rx in DATES:
        for m in rx.finditer(text):
            g = m.groupdict(); y = g.get('y')
            for year in ([int(y) + (2000 if len(y) == 2 else 0)] if y else [today.year, today.year - 1]):   # 1월에 12월 녹음을 옮기는 일이 있다
                try: t = dt.date(year, int(g['m']), int(g['d']))
                except ValueError: break
                if today - dt.timedelta(days=400) <= t <= today + dt.timedelta(days=1): day = t; break
                old = bool(y)                                                # 시계가 안 맞는 녹음기 — 뒤에 붙은 시각(1030)을 날짜로 읽지 않게 여기서 그만
            if day or old: text = text[:m.start()] + ' ' + text[m.end():]; break
        if day or old: break
    name = re.sub(r'\d+(?:(?:시|분|초)(?![가-힣]))?', ' ', text)
    name = re.sub(r'[()\[\]{}._\-+~,]+', ' ', name)
    name = ' '.join(name.split())
    name = re.sub(r'\s*(회원님|회원|님)$', '', name)
    name = ' '.join(t for t in name.split() if not NONAME.fullmatch(t))
    if re.fullmatch(r'[A-Za-z]?', name): name = ''
    return day or dt.date.fromtimestamp(mtime), name

safe = lambda s: re.sub(r'[<>:"/\\|?*\x00-\x1f]', '', s).strip(' .') or '이름 없음'

class Box:
    """「레슨녹음」 폴더 — 아직 안 한 것이 여기 있다. 한 것은 옮겨지므로 따로 적어 둘 장부가 없다"""
    def __init__(self, home=HOME, quiet=8): self.home, self.quiet, self.seen, self.nameless = Path(home), quiet, {}, 0
    def files(self):
        out = []
        for p in sorted(self.home.rglob('*')):
            rel = p.relative_to(self.home)
            if rel.parts[0] in (DONE, BAD) or p.suffix.lower() not in SOUND or p.name.startswith(('.', '~')) or not p.is_file(): continue
            out.append(p)
        return out
    def copied(self, p, now):
        """옮기는 중인 파일은 건드리지 않는다 — 크기가 한동안 그대로고 열려야 다 온 것이다"""
        s = p.stat(); key = (s.st_size, s.st_mtime); was = self.seen.get(p)
        if not was or was[0] != key: self.seen[p] = (key, now); return False
        if not s.st_size or now - was[1] < self.quiet: return False
        try:
            with open(p, 'r+b'): return True
        except OSError: return False
    def jobs(self, now=None, today=None):
        """같은 날 같은 사람 것이 여러 개면(녹음이 끊긴 것) 한 레슨으로 묶는다"""
        now = time.monotonic() if now is None else now; group, files, self.nameless = {}, self.files(), 0
        self.seen = {p: v for p, v in self.seen.items() if p in files}
        for p in files:
            try: ok = self.copied(p, now)
            except FileNotFoundError: continue
            rel = p.relative_to(self.home).as_posix(); day, name = read_name(rel, p.stat().st_mtime, today)
            if not name: self.nameless += 1; continue                       # 옮겨 놓고 이름을 바꾸는 중이다 — 성함이 붙을 때까지 기다린다
            group.setdefault((day, name), []).append((p, rel, name, ok))
        return [Job(day, v[0][2], [q[0] for q in v], v[0][1]) for (day, _), v in sorted(group.items(), key=lambda q: q[0]) if all(q[3] for q in v)]
    def away(self, job, folder, text=None):
        """끝난 것 / 확인해주세요 로 옮긴다"""
        to = self.home / folder / safe(job.name) if folder == DONE else self.home / folder
        to.mkdir(parents=True, exist_ok=True); stem = None
        for p in job.paths:
            base = p.stem if re.search(r'\d{3}|\d\D+\d', p.stem) else f'{job.day:%m%d} {p.stem}'            # 날짜 폴더에 있던 것은 이름에 날짜를 붙인다
            new, i = to / (base + p.suffix), 2
            while new.exists(): new = to / f'{base} ({i}){p.suffix}'; i += 1
            os.replace(p, new); stem = stem or new.stem; up = p.parent
            while up != self.home and not any(up.iterdir()): up.rmdir(); up = up.parent
        if text: (to / (stem + '.txt')).write_text(text, encoding='utf-8')

class Job:
    def __init__(self, day, name, paths, rel): self.day, self.name, self.paths, self.rel, self._id = day, name, paths, rel, None
    @property
    def label(self): return self.name or self.paths[0].name
    @property
    def id(self):
        """녹음 내용으로 만드는 번호 — 같은 녹음을 두 번 넣어도 한 장이다"""
        if not self._id:
            h = hashlib.sha256()
            for p in self.paths:
                with open(p, 'rb') as f:
                    for b in iter(lambda: f.read(1 << 20), b''): h.update(b)
            self._id = str(uuid.UUID(bytes=h.digest()[:16], version=4))
        return self._id


# ── ① 듣기 ─────────────────────────────────────────────────────────
class Ear:
    def __init__(self): self.pipe = None; self.device = None
    def load(self, device=None):
        if WIN:                                          # 엔비디아 부품은 파이썬 꾸러미로 깔았다 — 어디 있는지 알려준다
            for d in Path(sys.prefix, 'Lib/site-packages/nvidia').glob('*/bin'):
                if str(d) not in os.environ['PATH']: os.environ['PATH'] = str(d) + os.pathsep + os.environ['PATH']
                os.add_dll_directory(str(d))
        if not (MODEL_DIR / 'model.bin').is_file(): raise Later('듣는 부품이 덜 깔렸어요. 「설치하기」를 다시 눌러주세요', 600, 'setup')
        import ctranslate2
        from faster_whisper import BatchedInferencePipeline, WhisperModel
        self.device = device or ('cuda' if ctranslate2.get_cuda_device_count() else 'cpu')
        t = time.time(); self.pipe = BatchedInferencePipeline(WhisperModel(str(MODEL_DIR), device=self.device, compute_type='float16' if self.device == 'cuda' else 'int8'))
        log.info('모델 준비 %s %.0f초', self.device, time.time() - t)
    def free(self): self.pipe = None                     # 안 쓸 때는 그래픽카드를 비워 준다
    def options(self): return dict(language='ko', batch_size=8 if self.device == 'cuda' else 1, beam_size=5, vad_filter=True, condition_on_previous_text=False,
                                   without_timestamps=False, hotwords=' '.join((APP / 'terms.txt').read_text(encoding='utf-8').split()))
    def hear(self, path, tick=lambda pct: None):
        """→ (초, [(초, 말), …])"""
        try:
            if not self.pipe: self.load()
            return self._hear(path, tick)
        except Exception as e:
            t = str(e).lower()
            if 'out of memory' in t: self.free(); raise Later('그래픽카드가 바빠요. 게임이나 영상 편집을 끄면 바로 이어서 할게요', 120)
            if self.device == 'cuda' and any(k in t for k in ('cublas', 'cudnn', 'cuda', 'cudart')):       # 부품이 없거나 드라이버가 낡았다 — 느려도 멈추지는 않는다
                log.info('그래픽카드를 못 써서 CPU 로 한다: %s', e); self.load('cpu'); return self._hear(path, tick)
            raise
    def _hear(self, path, tick):
        segs, info = self.pipe.transcribe(str(path), **self.options()); out, last = [], None
        for s in segs:
            text = ' '.join(s.text.split()); tick(min(99, int(s.end / max(info.duration, 1) * 100)))
            if text and text != last and s.compression_ratio < 3: out.append((int(s.start), text))         # 같은 말 되풀이는 기계가 지어낸 것이다
            last = text
        return info.duration, out

def script(parts):
    """여러 파일을 한 줄로 잇는다 — 뒤 파일의 시각은 앞 파일 길이만큼 민다"""
    rows, base = [], 0
    for sec, lines in parts: rows += [f'[{(base + t) // 60:02d}:{(base + t) % 60:02d}] {x}' for t, x in lines]; base += int(sec)
    return '\n'.join(rows), round(base / 60)


# ── ② 요약 ─────────────────────────────────────────────────────────
def find_claude():
    for p in (os.environ.get('LESSON_CLAUDE'), Path.home() / '.local/bin' / ('claude.exe' if WIN else 'claude'), shutil.which('claude')):
        if p and Path(p).is_file() and Path(p).suffix.lower() not in ('.cmd', '.bat', '.ps1'): return str(p)
    raise Later('클로드가 안 깔려 있어요. 「설치하기」를 다시 눌러주세요', 600, 'setup')

def claude(args, text=None, sec=300):
    env = {k: v for k, v in os.environ.items() if not k.startswith('ANTHROPIC_')}         # 결제용 키가 있으면 그쪽으로 돈이 나간다 — 구독만 쓴다
    with tempfile.TemporaryDirectory() as d:
        return subprocess.run([find_claude(), *args], input=text, capture_output=True, text=True, encoding='utf-8', errors='replace', cwd=d, env=env, timeout=sec,
                              creationflags=subprocess.CREATE_NO_WINDOW if WIN else 0)

def hide(text, name):
    """클로드에게는 성함을 빼고 보낸다. 이름만 부른 것은 뒤에 님 · 씨가 붙었을 때만 (「하늘」 같은 이름이 흔한 말까지 지우지 않게)"""
    n = re.sub(r'\s', '', name); short = [n] + ([n[1:]] if re.fullmatch(r'[가-힣]{3,4}', n) else [])
    for s in [r'\s*'.join(map(re.escape, x)) + r'\s*(?:회원님|회원|님|씨)' for x in short if len(x) > 1] + ([r'\s*'.join(map(re.escape, n))] if len(n) > 2 else []): text = re.sub(s, '회원님', text, flags=re.I)
    return text

def summarize(text):
    if len(re.sub(r'\[\d+:\d+\]|\s', '', text)) < 120: raise Bad('말소리가 거의 없어요')
    try: r = claude(['-p', (APP / 'prompt.txt').read_text(encoding='utf-8'), '--output-format', 'json', '--json-schema', json.dumps(SCHEMA),
                     '--tools', '', '--no-session-persistence', '--safe-mode'], text)
    except subprocess.TimeoutExpired: raise Later('클로드가 답이 늦어요', 120)
    try: o = json.loads(r.stdout)
    except ValueError: o = {'is_error': True, 'result': (r.stdout + r.stderr).strip()[:300]}
    s = o.get('structured_output')
    if o.get('is_error') or not isinstance(s, dict):
        m = str(o.get('result') or o.get('subtype') or ''); log.info('클로드 실패 %s', m[:200]); low = m.lower()
        if any(k in low for k in ('/login', 'not logged in', 'log in', 'authentication', 'oauth')): raise Later('클로드 로그인이 풀렸어요', 300, 'claude')
        if 'limit' in low: raise Later('클로드 사용량을 다 썼어요. 다시 차면 이어서 할게요', 900)
        raise Later('클로드가 답하지 못했어요', 120)
    line = lambda t: ' '.join(str(t).split())
    many = lambda k, n: [x for x in map(line, s.get(k) or []) if x][:n]
    out = {'title': line(s.get('title', ''))[:60], 'body': {'said': line(s.get('said', '')), 'fixed': many('fixed', 3), 'todo': many('todo', 5), 'next': line(s.get('next', '')), 'unsure': many('unsure', 3)}}
    if not out['title'] or not (out['body']['fixed'] or out['body']['todo'] or out['body']['said']): raise Bad('레슨 내용을 못 찾았어요')
    return out


# ── ③ 서버 ─────────────────────────────────────────────────────────
def lock(b, on):
    """로그인 정보를 윈도우 계정으로 잠근다 — 파일을 가져가도 다른 컴퓨터에서는 못 연다"""
    if not WIN: return b
    class Blob(ctypes.Structure): _fields_ = [('n', ctypes.c_uint32), ('p', ctypes.POINTER(ctypes.c_char))]
    buf = ctypes.create_string_buffer(b, len(b)); a, z = Blob(len(b), ctypes.cast(buf, ctypes.POINTER(ctypes.c_char))), Blob(); f = ctypes.windll.crypt32
    if not (f.CryptProtectData if on else f.CryptUnprotectData)(ctypes.byref(a), None, None, None, None, 0, ctypes.byref(z)): raise OSError('잠금 실패')
    try: return ctypes.string_at(z.p, z.n)
    finally: ctypes.windll.kernel32.LocalFree(z.p)

class Server:
    def __init__(self, url=None, file=None): self.url, self.file, self.token, self.until = url or os.environ.get('LESSON_SB') or SB_URL, Path(file or DATA / 'login.bin'), None, 0
    def call(self, method, path, body=None, head=None):
        q = urllib.request.Request(self.url + path, method=method, data=None if body is None else json.dumps(body).encode(), headers={'apikey': SB_KEY, 'Content-Type': 'application/json', **({'Authorization': 'Bearer ' + self.token} if self.token else {}), **(head or {})})
        try:
            with urllib.request.urlopen(q, timeout=30) as r: t = r.read(); return json.loads(t) if t else None
        except urllib.error.HTTPError as e:
            t = e.read().decode('utf-8', 'replace'); log.info('서버 %s %s %s', e.code, path.split('?')[0], t[:200]); e.text = t; raise
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e: raise Later('인터넷이 끊겼어요. 연결되면 이어서 할게요', 60) from e
    def keep(self, r):
        self.token, self.until = r['access_token'], time.time() + r.get('expires_in', 3600) - 120
        self.file.parent.mkdir(parents=True, exist_ok=True); tmp = self.file.with_suffix('.new'); tmp.write_bytes(lock(json.dumps({'r': r['refresh_token'], 'u': r['user']['id']}).encode(), True)); os.replace(tmp, self.file); return r['user']['id']
    def login(self, name, pw):
        """비밀번호는 저장하지 않는다. 「로그인된 상태」만 잠가서 남긴다"""
        self.token = None
        try: uid = self.keep(self.call('POST', '/auth/v1/token?grant_type=password', {'email': name.strip().lower() + MAIL, 'password': pw}))
        except urllib.error.HTTPError as e: raise ValueError('아이디나 비밀번호가 달라요' if e.code == 400 else f'서버가 거절했어요 ({e.code})')
        me = self.call('GET', '/rest/v1/profiles?select=is_pro&id=eq.' + uid)
        if not (me and me[0].get('is_pro')): self.file.unlink(missing_ok=True); self.token = None; raise ValueError('프로 계정이 아니에요. 콘솔에 들어가는 아이디로 해주세요')
    def fresh(self):
        if self.token and time.time() < self.until: return
        try: k = json.loads(lock(self.file.read_bytes(), False))
        except (OSError, ValueError): raise Later('콘솔 아이디로 로그인해 주세요', 3600, 'login')
        self.token = None
        try: self.keep(self.call('POST', '/auth/v1/token?grant_type=refresh_token', {'refresh_token': k['r']}))
        except urllib.error.HTTPError as e:
            if e.code in (400, 401, 403): raise Later('로그인이 풀렸어요. 콘솔 아이디로 다시 로그인해 주세요', 3600, 'login')
            raise Later('서버가 잠깐 안 돼요', 120)
    def put(self, job, mins, s):
        """초안으로 올린다. 이미 올린 녹음이면 그대로 둔다 (프로가 고쳐 놓은 것을 덮지 않게)"""
        self.fresh(); row = {'id': job.id, 'file': f'{job.day:%m%d} {job.name}'[:120] + job.paths[0].suffix.lower(), 'day': job.day.isoformat(), 'mins': mins, 'title': s['title'], 'body': s['body']}
        try: return bool(self.call('POST', '/rest/v1/lessons?on_conflict=id&select=id', row, {'Prefer': 'resolution=ignore-duplicates,return=representation'}))
        except urllib.error.HTTPError as e:
            if e.code == 401: self.until = 0; raise Later('다시 로그인하는 중이에요', 5)
            if 'PGRST205' in e.text or '42P01' in e.text: raise Later('서버에 레슨 표가 아직 없어요', 1800)
            raise Later('서버가 받지 않았어요', 300)


# ── 한 바퀴 ────────────────────────────────────────────────────────
class Worker:
    """say(상태, 글, 알림) — 상태: idle · busy · stop · name(성함을 기다림)"""
    def __init__(self, say=lambda *a: None, box=None, ear=None, server=None, think=summarize): self.say, self.box, self.ear, self.server, self.think, self.wait, self.told = say, box or Box(), ear or Ear(), server or Server(), think, {}, {}
    def cache(self, job): return DATA / 'work' / (job.id + '.json')
    def one(self, job):
        f = self.cache(job); f.parent.mkdir(parents=True, exist_ok=True); t0 = time.time()
        try: c = json.loads(f.read_text(encoding='utf-8'))
        except (OSError, ValueError): c = {}
        keep = lambda: f.write_text(json.dumps(c, ensure_ascii=False), encoding='utf-8')
        if 'text' not in c:
            parts = []
            for i, p in enumerate(job.paths): parts.append(self.ear.hear(p, lambda pct: self.say('busy', f'{job.label} 듣는 중 {(i * 100 + pct) // len(job.paths)}%', None)))
            c['text'], c['mins'] = script(parts); keep(); log.info('듣기 끝 %s · %d분 녹음 · %.0f초', job.rel, c['mins'], time.time() - t0)
        if 'sum' not in c: self.say('busy', job.label + ' 요약하는 중', None); c['sum'] = self.think(hide(c['text'], job.name)); keep()
        new = self.server.put(job, c['mins'], c['sum'])
        try: self.box.away(job, DONE, c['text'])
        except PermissionError: raise Later(job.label + ' 녹음이 다른 프로그램에 열려 있어요. 닫으면 옮겨 둘게요', 30)
        f.unlink(missing_ok=True); log.info('끝 %s · %.0f초%s', job.rel, time.time() - t0, '' if new else ' · 이미 올린 녹음')
        self.say('idle', '', job.label + (' 레슨 요약이 콘솔에 올라갔어요' if new else ' 녹음은 전에 올린 거예요'))
    def turn(self, now=None):
        """폴더를 한 번 훑고 할 수 있는 것을 다 한다 → 한 개라도 했으면 True"""
        clock = time.monotonic() if now is None else now; did, left = False, None
        for job in self.box.jobs(now):
            key = tuple(job.paths)
            if self.wait.get(key, (0,))[0] > clock: left = self.wait[key][1]; continue
            try: self.one(job); did = True; self.wait.pop(key, None); self.told.clear()
            except Later as e:
                left = e; self.wait[key] = (clock + e.sec, e); log.info('기다림 %s · %s', job.rel, e); self.say('stop', str(e), None if self.told.get('m') == str(e) else str(e)); self.told['m'] = str(e)
                if e.who or '인터넷' in str(e): break                 # 다음 것도 똑같이 막힌다
            except Bad as e: self.box.away(job, BAD); self.cache(job).unlink(missing_ok=True); log.info('못 함 %s · %s', job.rel, e); self.say('idle', '', f'{job.label}: {e}. 「{BAD}」 폴더로 옮겼어요'); did = True
            except FileNotFoundError: continue                          # 그사이 프로가 옮겼다
            except Exception as e:
                n = self.wait.get(key, (0, 0, 0)); n = (n[2] if len(n) > 2 else 0) + 1; log.exception('오류 %s', job.rel); left = e
                if n >= 3: self.wait.pop(key, None); self.box.away(job, BAD); self.say('idle', '', f'{job.label}: 이 파일은 못 열었어요. 「{BAD}」 폴더로 옮겼어요'); did = True
                else: self.wait[key] = (clock + 60, e, n); self.say('stop', job.label + ' 다시 해볼게요', None)
        if left is None:
            n = self.box.nameless; self.say('name' if n else 'idle', f'성함을 적어 주세요 ({n}개)' if n else '', None)
        return did
    def again(self): self.wait.clear(); self.told.clear()               # 로그인을 다시 했을 때 — 기다리지 않고 바로
    def run(self, stop, pause=threading.Event()):
        self.box.home.mkdir(parents=True, exist_ok=True); idle = time.monotonic()
        while not stop.is_set():
            if not pause.is_set():
                try:
                    if self.turn(): idle = time.monotonic()
                except OSError: log.exception('폴더를 못 읽었다')
                if self.ear.pipe and time.monotonic() - idle > 60: self.ear.free()
            stop.wait(4)


def compare(path):
    """어느 모델이 내 녹음을 더 잘 알아듣나 — 진짜 녹음 하나로 재 본다"""
    global MODEL_DIR
    from huggingface_hub import snapshot_download
    for repo in (MODEL, 'Systran/faster-whisper-large-v3'):
        MODEL_DIR = Path(snapshot_download(repo)); ear = Ear(); ear.load(); t = time.time(); sec, lines = ear.hear(path)
        out = Path(path).with_name(Path(path).stem + ' ' + repo.split('/')[1] + '.txt'); out.write_text(script([(sec, lines)])[0], encoding='utf-8'); print(f'{repo}: {sec / 60:.0f}분 녹음을 {time.time() - t:.0f}초에 → {out.name}')

if __name__ == '__main__':
    start_log()
    if sys.argv[1:2] == ['--compare']: compare(sys.argv[2])
    elif sys.argv[1:2] == ['--once']:
        w = Worker(lambda *a: print(*[x for x in a if x])); w.box.jobs(); time.sleep(w.box.quiet + 1); w.turn()
