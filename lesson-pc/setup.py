# -*- coding: utf-8 -*-
"""설치 — 「설치하기.bat」 이 파이썬을 깔고 이 파일을 부른다. 몇 번을 다시 돌려도 된다(이미 된 것은 건너뛴다)"""
import os, shutil, socket, subprocess, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
WIN = sys.platform == 'win32'
ROOT = Path(os.environ.get('LESSON_ROOT') or Path(os.environ.get('PROGRAMDATA', 'C:/ProgramData')) / 'NextSwingLesson')    # 사용자 이름이 한글이어도 되게 영문 자리에
APP, VENV = ROOT / 'app', ROOT / 'venv'
PY = VENV / ('Scripts/python.exe' if WIN else 'bin/python')
FILES = ['lesson.py', 'tray.py', 'prompt.txt', 'terms.txt', 'requirements.txt']
ps = lambda s: subprocess.run(['powershell', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', s]).returncode == 0
def run(*a, **k): return subprocess.run([str(x) for x in a], **k).returncode == 0
def step(n, t): print(f'\n[{n}/7] {t}', flush=True)
class Stop(Exception): pass

def copy():
    """받은 폴더를 지워도 돌아가게 옮겨 둔다. 프로가 고친 요약 규칙 · 용어는 덮지 않는다"""
    try:
        socket.create_connection(('127.0.0.1', 47831), 1).close(); time.sleep(3)              # 돌고 있던 것은 끈다 — 다 깔고 새것이 다시 뜬다
    except OSError: pass
    APP.mkdir(parents=True, exist_ok=True)
    for f in FILES:
        if f in ('prompt.txt', 'terms.txt') and (APP / f).exists(): continue
        shutil.copyfile(HERE / f, APP / f)
def parts():
    if not PY.exists() and not run(sys.executable, '-m', 'venv', VENV): raise Stop('파이썬 방을 못 만들었어요')
    if not run(PY, '-m', 'pip', 'install', '--disable-pip-version-check', '-q', '--progress-bar', 'on', '-r', APP / 'requirements.txt'): raise Stop('부품을 못 받았어요. 인터넷을 확인해 주세요')
def model():
    code = "import sys;sys.path.insert(0,sys.argv[1]);import lesson as L;from huggingface_hub import snapshot_download as d;d(L.MODEL,local_dir=str(L.MODEL_DIR),allow_patterns=['config.json','preprocessor_config.json','model.bin','tokenizer.json','vocabulary.*'])"
    if not run(PY, '-c', code, APP): raise Stop('듣는 모델을 못 받았어요. 인터넷을 확인해 주세요')
def graphics():
    """진짜로 한 번 돌려 본다 — 부품이 빠졌으면 여기서 드러난다"""
    code = "import sys;sys.path.insert(0,sys.argv[1]);import lesson as L,numpy as n;L.start_log();e=L.Ear();e.load();e.pipe.transcribe(n.random.default_rng(0).normal(0,.05,16000*5).astype('float32'),**{**e.options(),'vad_filter':False,'clip_timestamps':[{'start':0,'end':5}]})[0].__iter__().__next__() if e.device=='cuda' else None;sys.exit(0 if e.device=='cuda' else 3)"
    r = subprocess.run([str(PY), '-c', code, str(APP)], capture_output=True, text=True, encoding='utf-8', errors='replace')
    if r.returncode == 0 or 'StopIteration' in r.stderr: print('  그래픽카드로 돌아가요.')
    else: print('  그래픽카드를 못 썼어요. 돌아가기는 하는데 느려요.\n  엔비디아 드라이버를 새로 깔고 이 설치를 다시 눌러주세요.'); (ROOT / '그래픽카드 오류.txt').write_text(r.stderr[-4000:], encoding='utf-8')
def claude():
    env = {k: v for k, v in os.environ.items() if not k.startswith('ANTHROPIC_')}; home = Path.home() / '.local/bin' / ('claude.exe' if WIN else 'claude')
    def find(): return home if home.exists() else next((p for p in [shutil.which('claude')] if p and Path(p).suffix.lower() not in ('.cmd', '.bat', '.ps1')), None)
    if not find(): ps('irm https://claude.ai/install.ps1 | iex')
    exe = find()
    if not exe: raise Stop('클로드를 못 깔았어요. 인터넷을 확인해 주세요')
    if run(exe, 'auth', 'status', stdout=subprocess.DEVNULL, env=env): return print('  이미 로그인돼 있어요.')
    print('  인터넷 창이 열리면 평소 쓰는 클로드 계정으로 로그인해 주세요.')
    if not run(exe, 'auth', 'login', env=env): raise Stop('클로드 로그인이 안 끝났어요')
def login():
    data = Path(os.environ.get('LESSON_DATA') or Path(os.environ.get('LOCALAPPDATA', '')) / 'NextSwingLesson')
    if (data / 'login.bin').exists(): return print('  이미 로그인돼 있어요.')
    if not run(PY, APP / 'tray.py', '--login'): raise Stop('로그인 창이 닫혔어요')
def icons():
    home = Path(os.environ.get('LESSON_HOME') or Path.home() / '레슨녹음'); home.mkdir(parents=True, exist_ok=True)
    if not WIN: return
    import winreg
    pyw, tray = VENV / 'Scripts/pythonw.exe', APP / 'tray.py'
    with winreg.CreateKey(winreg.HKEY_CURRENT_USER, r'Software\Microsoft\Windows\CurrentVersion\Run') as k: winreg.SetValueEx(k, 'NextSwingLesson', 0, winreg.REG_SZ, f'"{pyw}" "{tray}"')     # 컴퓨터를 켜면 저절로
    q = lambda s: "'" + str(s).replace("'", "''") + "'"
    if not ps("$ErrorActionPreference='Stop';$w=New-Object -ComObject WScript.Shell;"
       f"$a=$w.CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) '레슨녹음.lnk'));$a.TargetPath={q(home)};$a.Save();"
       f"$b=$w.CreateShortcut((Join-Path ([Environment]::GetFolderPath('Programs')) '레슨 요약.lnk'));$b.TargetPath={q(pyw)};$b.Arguments={q(chr(34) + str(tray) + chr(34))};$b.WorkingDirectory={q(APP)};$b.Save()"):
        print(f'  바탕화면 바로가기는 못 만들었어요. 폴더는 여기 있어요: {home}')
    subprocess.Popen([str(pyw), str(tray)], cwd=str(APP), creationflags=subprocess.DETACHED_PROCESS)

STEPS = [('프로그램 옮기기', copy), ('부품 받기 (1~2GB, 처음 한 번만 · 몇 분 걸려요)', parts), ('듣는 모델 받기 (약 1.6GB)', model), ('그래픽카드 시험', graphics),
         ('클로드', claude), ('콘솔 로그인', login), ('바탕화면 폴더와 자동 실행', icons)]
def main():
    print('\n  레슨 요약 설치\n  ' + '─' * 30)
    try:
        for i, (t, f) in enumerate(STEPS, 1): step(i, t); f()
    except Stop as e: print(f'\n  멈췄어요: {e}\n  고치고 「설치하기」를 다시 누르면 이어서 해요.'); return 1
    print('\n  다 됐어요!\n  바탕화면의 「레슨녹음」 폴더에 녹음을 옮기고, 이름을 「1229 김민준」 처럼 바꾸면 돼요.\n  화면 오른쪽 아래 시계 옆에 초록 깃발이 있으면 돌아가는 중이에요. (안 보이면 ∧ 를 눌러 보세요)'); return 0
if __name__ == '__main__': sys.exit(main())
