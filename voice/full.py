"""Is something in full screen: a video, a game, a slide show? Blob can't see that itself, so this small program looks twice a
second and says it when it changes: {"full": [[left, top, right, bottom], ...]}, one for every screen that is taken.
It only looks at how big the window in front is, never at what is in it. It stops when Blob does."""
import ctypes
import json
import os
import sys
import threading
import time
from ctypes import wintypes as w

u, k = ctypes.windll.user32, ctypes.windll.kernel32
SHELL = {"Progman", "WorkerW", "Shell_TrayWnd", "Shell_SecondaryTrayWnd", "Windows.UI.Core.CoreWindow", "XamlExplorerHostIslandWindow"}
# Covers the screen for a moment, but isn't something you watch: Blob itself, the notch, a screenshot, the lock screen.
OTHERS = {"blob.exe", "pythonw.exe", "snippingtool.exe", "screenclippinghost.exe", "lockapp.exe", "logonui.exe"}
MINE = os.environ.get("BLOB_EXE", "").lower()


class Info(ctypes.Structure):
    _fields_ = [("size", w.DWORD), ("all", w.RECT), ("work", w.RECT), ("flags", w.DWORD)]


def setup():
    u.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))
    u.GetForegroundWindow.restype = w.HWND
    u.MonitorFromWindow.argtypes, u.MonitorFromWindow.restype = [w.HWND, w.DWORD], w.HANDLE
    u.GetMonitorInfoW.argtypes = [w.HANDLE, ctypes.POINTER(Info)]
    u.GetWindowLongW.argtypes = [w.HWND, ctypes.c_int]
    u.GetWindowRect.argtypes = [w.HWND, ctypes.POINTER(w.RECT)]
    u.GetClassNameW.argtypes = [w.HWND, w.LPWSTR, ctypes.c_int]
    u.GetWindowThreadProcessId.argtypes = [w.HWND, ctypes.POINTER(w.DWORD)]
    for f in (u.IsZoomed, u.IsIconic, u.IsWindowVisible):
        f.argtypes = [w.HWND]
    k.OpenProcess.restype = w.HANDLE
    k.QueryFullProcessImageNameW.argtypes = [w.HANDLE, w.DWORD, w.LPWSTR, ctypes.POINTER(w.DWORD)]
    k.CloseHandle.argtypes = [w.HANDLE]


def program(h):
    pid, name, size = w.DWORD(), ctypes.create_unicode_buffer(520), w.DWORD(520)
    u.GetWindowThreadProcessId(h, ctypes.byref(pid))
    p = k.OpenProcess(0x1000, False, pid.value)
    if not p:
        return ""
    k.QueryFullProcessImageNameW(p, 0, name, ctypes.byref(size))
    k.CloseHandle(p)
    return name.value.lower()


def covers(h):
    """The screen it is on, and whether it covers all of it. A maximised window doesn't count: that is just a big window."""
    r, i = w.RECT(), Info(size=ctypes.sizeof(Info))
    mon = u.MonitorFromWindow(h, 2)
    if not u.GetWindowRect(h, ctypes.byref(r)) or not u.GetMonitorInfoW(mon, ctypes.byref(i)):
        return mon, None
    a = i.all
    whole = r.left <= a.left and r.top <= a.top and r.right >= a.right and r.bottom >= a.bottom
    return mon, (a.left, a.top, a.right, a.bottom) if whole and not u.IsZoomed(h) and not u.IsIconic(h) and u.IsWindowVisible(h) else None


def look(taken):
    """taken: per screen the window that fills it. It stays taken while you work on another screen."""
    h = u.GetForegroundWindow()
    if h:
        path = program(h)
        if path != MINE and path.rsplit("\\", 1)[-1] not in OTHERS:      # those change nothing
            name = ctypes.create_unicode_buffer(64)
            u.GetClassNameW(h, name, 64)
            mon, area = covers(h)
            if area and name.value not in SHELL and not u.GetWindowLongW(h, -20) & 0x80:     # 0x80: a tool window
                taken[mon] = h
            else:
                taken.pop(mon, None)
    for mon, h in list(taken.items()):
        if covers(h)[0] != mon or not covers(h)[1]:
            del taken[mon]
    return sorted(covers(h)[1] for h in taken.values())


def main():
    def parent():
        sys.stdin.buffer.read()         # ends when Blob is gone
        os._exit(0)
    threading.Thread(target=parent, daemon=True).start()
    setup()
    taken, said, before = {}, None, None
    while True:
        now = look(taken)
        if now != said and (said is None or now == before):     # the first time at once; then twice the same, so not something that flashes by
            said = now
            print(json.dumps({"full": now}), flush=True)
        before = now
        time.sleep(0.5)


if __name__ == "__main__":
    main()
