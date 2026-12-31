# -*- coding: utf-8 -*-
"""작업 표시줄 아이콘 — 컴퓨터를 켜면 뜨고, 뒤에서 lesson.py 를 돌린다.
   초록 = 기다리는 중 · 노랑 = 정리하는 중 · 파랑 = 성함을 기다리는 중 · 빨강 = 봐줄 일이 있다 (올려 보면 무슨 일인지 적혀 있다)"""
import os, socket, subprocess, sys, threading, webbrowser
import lesson as L

CONSOLE = 'https://tinyalex3628-dotcom.github.io/doh-golf-survey/admin.html'
PORT = 47831      # setup.py 와 같은 번호
COLOR = {'idle': '#21402F', 'busy': '#D9962B', 'stop': '#C0392B', 'name': '#2F6FB0'}

def picture(state):
    from PIL import Image, ImageDraw
    im = Image.new('RGBA', (64, 64)); d = ImageDraw.Draw(im); d.ellipse((1, 1, 63, 63), fill=COLOR[state])
    d.line((27, 13, 27, 45), fill='white', width=5); d.polygon([(29, 13), (47, 21), (29, 30)], fill='white'); d.ellipse((17, 43, 47, 53), outline='white', width=4)    # 깃발과 홀
    return im

def alone():
    """두 개가 뜨면 같은 녹음을 두 번 만진다 — 먼저 뜬 것만 남긴다"""
    s = socket.socket()
    try: s.bind(('127.0.0.1', PORT)); s.listen(1); return s
    except OSError: return None

def open_path(p): os.startfile(p) if L.WIN else subprocess.Popen(['xdg-open', str(p)])

def ask_login():
    """콘솔 아이디로 한 번만. 비밀번호는 저장하지 않는다"""
    import tkinter as tk
    w = tk.Tk(); w.title('레슨 요약 — 로그인'); w.resizable(False, False); w.configure(bg='#FFFDF9', padx=26, pady=22); F = 'Malgun Gothic'; ok = []
    tk.Label(w, text='콘솔에 들어가는 아이디로 로그인', font=(F, 14, 'bold'), bg='#FFFDF9', fg='#1D2420').pack(anchor='w')
    tk.Label(w, text='처음 한 번만 하면 돼요. 비밀번호는 저장하지 않아요.', font=(F, 10), bg='#FFFDF9', fg='#686253').pack(anchor='w', pady=(4, 12))
    def field(t, **k): tk.Label(w, text=t, font=(F, 10), bg='#FFFDF9', fg='#4A4638').pack(anchor='w'); e = tk.Entry(w, font=(F, 13), width=28, relief='solid', bd=1, **k); e.pack(fill='x', ipady=6, pady=(2, 10)); return e
    who, pw = field('아이디'), field('비밀번호', show='●'); msg = tk.Label(w, text='', font=(F, 10), bg='#FFFDF9', fg='#C0392B', wraplength=320, justify='left'); msg.pack(anchor='w')
    def go(*_):
        btn.config(state='disabled', text='확인하는 중…'); w.update()
        try: L.Server().login(who.get(), pw.get()); ok.append(1); w.destroy()
        except (ValueError, L.Later) as e: msg.config(text=str(e)); btn.config(state='normal', text='로그인'); pw.delete(0, 'end'); pw.focus()
    btn = tk.Button(w, text='로그인', font=(F, 12, 'bold'), bg='#21402F', fg='white', activebackground='#1D4534', activeforeground='white', relief='flat', command=go); btn.pack(fill='x', ipady=8, pady=(8, 0))
    w.bind('<Return>', go); w.after(100, who.focus_force); w.eval('tk::PlaceWindow . center'); w.mainloop()
    return bool(ok)

class Tray:
    def __init__(self, lock):
        import pystray as P
        self.state, self.text, self.line = None, '', '새 녹음을 기다리는 중'; self.stop, self.pause = threading.Event(), threading.Event()
        threading.Thread(target=lambda: (lock.accept(), self.quit()), daemon=True).start()      # 새로 설치할 때 setup.py 가 두드리면 비켜 준다
        self.worker = L.Worker(self.say); it = P.MenuItem
        self.icon = P.Icon('NextSwingLesson', picture('idle'), '레슨 요약', P.Menu(
            it(lambda i: '잠깐 멈췄어요' if self.pause.is_set() else self.line, None, enabled=False), P.Menu.SEPARATOR,
            it('레슨녹음 폴더 열기', lambda *_: open_path(L.HOME), default=True), it('콘솔 열기', lambda *_: webbrowser.open(CONSOLE)), P.Menu.SEPARATOR,
            it('콘솔 아이디로 로그인', lambda *_: self.side('--login')), it('클로드 로그인', lambda *_: self.side('--claude')),
            it('잠깐 멈추기', self.rest, checked=lambda i: self.pause.is_set()), it('기록 보기', lambda *_: open_path(L.DATA / 'log.txt')), it('끝내기', self.quit)))
    def say(self, *a):
        try: self.show(*a)
        except Exception: L.log.exception('아이콘을 못 바꿨다')                                # 그림 때문에 녹음 정리가 멈추면 안 된다
    def show(self, state, text, note):
        if state != self.state: self.state = state; self.icon.icon = picture(state)
        if text != self.text: self.text = text; self.icon.title = ('레슨 요약 · ' + text)[:120] if text else '레슨 요약'      # 윈도우는 127자까지만 받는다
        line = '새 녹음을 기다리는 중' if state == 'idle' else '레슨을 정리하는 중' if state == 'busy' else text
        if line != self.line: self.line = line; self.icon.update_menu()                         # 메뉴를 자꾸 새로 만들면 열어 둔 메뉴가 닫힌다
        if note: self.icon.notify(note[:250], '레슨 요약')
    def side(self, how):
        """로그인은 딴 창에서 — 끝나면 기다리지 않고 바로 이어서 한다"""
        def go(): subprocess.run([sys.executable, __file__, how]); self.worker.again()
        threading.Thread(target=go, daemon=True).start()
    def rest(self, *_): (self.pause.clear if self.pause.is_set() else self.pause.set)(); self.icon.update_menu()
    def quit(self, *_): self.stop.set(); self.icon.stop()
    def run(self):
        def ready(icon):
            icon.visible = True; threading.Thread(target=self.worker.run, args=(self.stop, self.pause), daemon=True).start()
        self.icon.run(ready)

if __name__ == '__main__':
    L.start_log()
    if '--login' in sys.argv: sys.exit(0 if ask_login() else 1)
    if '--claude' in sys.argv: sys.exit(subprocess.run([L.find_claude(), 'auth', 'login'], creationflags=subprocess.CREATE_NEW_CONSOLE if L.WIN else 0).returncode)
    lock = alone()
    if lock: Tray(lock).run()
