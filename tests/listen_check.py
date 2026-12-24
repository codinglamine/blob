"""Gives voice/listen.py some recordings and shows what it makes of them:  python tests/listen_check.py a.wav name:b.wav"""
import base64, json, subprocess, sys, time, wave
from pathlib import Path

p = subprocess.Popen([sys.executable, "-u", str(Path(__file__).parent.parent / "voice" / "listen.py")], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, encoding="utf-8")
def say(**o): p.stdin.write(json.dumps(o) + "\n"); p.stdin.flush()
for what in sys.argv[1:]:
    name = what.startswith("name:")
    with wave.open(what.removeprefix("name:")) as w: data = w.readframes(w.getnframes())
    if name:
        t = time.time(); say(do="name", data=base64.b64encode(data[:16000 * 2 * 4]).decode())
        print(Path(what).name, json.loads(p.stdout.readline()), f"{time.time() - t:.1f} s"); continue
    say(do="begin", model="small.en"); t = time.time()
    for i in range(0, len(data) - 16000 * 2 * 5, 3200): say(do="sound", data=base64.b64encode(data[i:i + 3200]).decode()); time.sleep(0.1)
    e = time.time(); say(do="end")
    while True:
        m = json.loads(p.stdout.readline()); print(f"{time.time() - t:5.1f} s", m)
        if "text" in m or "error" in m: print(f"written {time.time() - e:.1f} s after the end"); break
p.kill()
