# Blob's hands: windows, mouse and keyboard. hands.js starts this and talks to it in lines of JSON; every line gets one back.
# It decides nothing. What is allowed is decided in driver.js, before anything comes here.
$ErrorActionPreference = 'Stop'
$utf8 = New-Object Text.UTF8Encoding $false
$in = New-Object IO.StreamReader ([Console]::OpenStandardInput()), $utf8
$out = New-Object IO.StreamWriter ([Console]::OpenStandardOutput()), $utf8; $out.AutoFlush = $true
Add-Type -TypeDefinition @'
using System; using System.Collections.Generic; using System.Runtime.InteropServices; using System.Text; using System.Threading;
public class Win { public long id; public string title, exe; public bool min; public int x, y, w, h; }
public static class H {
  struct RECT { public int l, t, r, b; } public struct POINT { public int x, y; }
  [StructLayout(LayoutKind.Sequential)] struct MOUSE { public int dx, dy; public uint data, flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] struct KEY { public ushort vk, scan; public uint flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit)] struct U { [FieldOffset(0)] public MOUSE m; [FieldOffset(0)] public KEY k; }
  [StructLayout(LayoutKind.Sequential)] struct INPUT { public uint type; public U u; }
  delegate bool Each(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(Each f, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint c);
  [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] static extern IntPtr GetLong(IntPtr h, int i);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowTextW(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
  [DllImport("user32.dll")] static extern void SwitchToThisWindow(IntPtr h, bool alt);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool on);
  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
  [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(POINT p);
  [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint f);
  [DllImport("user32.dll")] static extern bool GetCursorPos(out POINT p);
  [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] static extern uint SendInput(uint n, INPUT[] i, int size);
  [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int n);
  public static void Sharp() { SetThreadDpiAwarenessContext(new IntPtr(-4)); } // real dots, on every screen
  static Win Of(IntPtr h) {
    var s = new StringBuilder(400); GetWindowTextW(h, s, 400); uint pid; GetWindowThreadProcessId(h, out pid); string exe = "";
    try { exe = System.Diagnostics.Process.GetProcessById((int)pid).ProcessName; } catch { }
    RECT r; GetWindowRect(h, out r); return new Win { id = h.ToInt64(), title = s.ToString(), exe = exe, min = IsIconic(h), x = r.l, y = r.t, w = r.r - r.l, h = r.b - r.t };
  }
  public static Win[] All() { // what you would see in Alt+Tab, the one in front first
    var l = new List<Win>();
    EnumWindows((h, _) => {
      long ex = GetLong(h, -20).ToInt64(); int hidden; DwmGetWindowAttribute(h, 14, out hidden, 4);
      if (IsWindowVisible(h) && hidden == 0 && (ex & 0x80) == 0 && (GetWindow(h, 4) == IntPtr.Zero || (ex & 0x40000) != 0)) { var w = Of(h); if (w.title != "" && w.title != "Program Manager") l.Add(w); }
      return true;
    }, IntPtr.Zero); return l.ToArray();
  }
  public static Win Front() { return Of(GetForegroundWindow()); }
  public static Win At(int x, int y) { return Of(GetAncestor(WindowFromPoint(new POINT { x = x, y = y }), 2)); }
  public static POINT Cursor() { POINT p; GetCursorPos(out p); return p; }
  public static bool Focus(long id) {
    var h = new IntPtr(id); if (!IsWindow(h)) return false; if (IsIconic(h)) ShowWindow(h, 9); SwitchToThisWindow(h, true); Thread.Sleep(90); if (GetForegroundWindow() == h) return true;
    uint pid, a = GetWindowThreadProcessId(GetForegroundWindow(), out pid), b = GetCurrentThreadId(); AttachThreadInput(b, a, true); BringWindowToTop(h); SetForegroundWindow(h); AttachThreadInput(b, a, false); Thread.Sleep(90); return GetForegroundWindow() == h;
  }
  public static int Size() { return Marshal.SizeOf(typeof(INPUT)); } // 40 on a 64-bit Windows, or it takes nothing
  static void Send(params INPUT[] i) { if (SendInput((uint)i.Length, i, Size()) != i.Length) throw new Exception("Windows did not take it"); }
  static INPUT M(uint flags, int data) { var i = new INPUT { type = 0 }; i.u.m.flags = flags; i.u.m.data = unchecked((uint)data); return i; }
  static INPUT K(ushort vk, ushort scan, uint flags) { var i = new INPUT { type = 1 }; i.u.k.vk = vk; i.u.k.scan = scan; i.u.k.flags = flags; return i; }
  static void Glide(int x, int y) { POINT p; GetCursorPos(out p); for (int i = 1; i <= 12; i++) { double t = 1 - Math.Pow(1 - i / 12.0, 3); SetCursorPos((int)(p.x + (x - p.x) * t), (int)(p.y + (y - p.y) * t)); Thread.Sleep(12); } } // you can see where it goes
  public static void Click(int x, int y, bool right, int count) { Glide(x, y); Thread.Sleep(40); for (int i = 0; i < count; i++) { Send(M(right ? 8u : 2u, 0)); Thread.Sleep(30); Send(M(right ? 16u : 4u, 0)); Thread.Sleep(60); } }
  public static void Move(int x, int y) { Glide(x, y); }
  public static void Drag(int x, int y, int x2, int y2) { Glide(x, y); Send(M(2, 0)); Thread.Sleep(120); Glide(x2, y2); Thread.Sleep(120); Send(M(4, 0)); }
  public static void Wheel(int x, int y, int by) { Glide(x, y); for (int i = 0; i < Math.Abs(by); i++) { Send(M(0x800, by > 0 ? -120 : 120)); Thread.Sleep(35); } }
  public static void Type(string s) { foreach (char c in s) { if (c == '\r') continue; if (c == '\n') { Press(new ushort[] { 0x10, 0x0D }); continue; } Send(K(0, c, 4), K(0, c, 6)); Thread.Sleep(6); } } // a new line is Shift+Enter: Enter alone sends in many programs
  static bool Far(ushort k) { return (k >= 0x21 && k <= 0x28) || k == 0x2D || k == 0x2E || k == 0x5B; }
  public static void Press(ushort[] keys) { foreach (var k in keys) { Send(K(k, 0, Far(k) ? 1u : 0u)); Thread.Sleep(15); } Array.Reverse(keys); foreach (var k in keys) { Send(K(k, 0, Far(k) ? 3u : 2u)); Thread.Sleep(15); } }
}
'@
[H]::Sharp()
# His own hands (second.ps1), only when they are asked for. When a program comes to the front because of them, you get your window back.
$own = $false
function Use-Own { if (-not $script:own) { Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Drawing; . (Join-Path $PSScriptRoot 'second.ps1'); [H]::Sharp(); $script:own = $true } }
function Step-Own($o, [scriptblock]$do) { if ([Own]::Asleep($o.window)) { throw 'asleep' }; $r.lost = [Own]::Front($o.window, [Action]$do) }
# Is the place where the keyboard writes a password box? Then nothing is typed there.
function Test-Secret { try { Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes; return [bool][Windows.Automation.AutomationElement]::FocusedElement.Current.IsPassword } catch { return $false } }
while ($null -ne ($line = $in.ReadLine())) {
  $o = $null; $r = @{}
  try {
    $o = $line | ConvertFrom-Json; $r.id = $o.id
    switch ($o.do) {
      'apps' { $r.apps = @(Get-StartApps | ForEach-Object { @{ name = $_.Name; id = $_.AppID } }) }
      'windows' { $r.windows = @([H]::All()) }
      'front' { $r.front = [H]::Front(); $c = [H]::Cursor(); $r.cursor = @($c.x, $c.y); if ($null -ne $o.x) { $r.under = [H]::At($o.x, $o.y) }; if ($o.secret) { $r.secret = Test-Secret } }
      'focus' { $r.ok = [H]::Focus($o.window) }
      'click' { [H]::Click($o.x, $o.y, [bool]$o.right, [Math]::Max(1, [int]$o.count)) }
      'move' { [H]::Move($o.x, $o.y) }
      'drag' { [H]::Drag($o.x, $o.y, $o.x2, $o.y2) }
      'wheel' { [H]::Wheel($o.x, $o.y, $o.by) }
      'type' { [H]::Type([string]$o.text) }
      'press' { [H]::Press([uint16[]]@($o.keys)) }
      'own-look' { Use-Own; if (-not [Own]::Wake($o.window)) { throw 'gone' }; $r.shot = [Own]::Look($o.window, $o.long); $r.things = @([Own]::List($o.window, 180)); $r.win = @([H]::All() | Where-Object { $_.id -eq $o.window })[0]; $r.front = [H]::Front(); $r.asleep = [Own]::Asleep($o.window) }
      'own-seen' { Use-Own; $p = [Own]::Spot($o.window, $o.x, $o.y, $o.w, $o.h); $r.x = $p[0]; $r.y = $p[1]; $r.seen = [Own]::Seen($p[0], $p[1], $o.window) }
      'own-press' { Use-Own; Step-Own $o { $r.how = [Own]::Press($o.n, [bool]$o.open) } }
      'own-write' { Use-Own; Step-Own $o { $r.how = [Own]::Write($o.n, [string]$o.text, [bool]$o.add) } }
      'own-choose' { Use-Own; Step-Own $o { $r.how = [Own]::Choose($o.n, [string]$o.text) } }
      'own-tap' { Use-Own; Step-Own $o { $p = [Own]::Spot($o.window, $o.x, $o.y, $o.w, $o.h); [Own]::Tap($p[0], $p[1], [Math]::Max(1, [int]$o.count)) } }
      'own-roll' { Use-Own; Step-Own $o { $p = [Own]::Spot($o.window, $o.x, $o.y, $o.w, $o.h); [Own]::Roll($p[0], $p[1], $o.by) } }
      'own-drag' { Use-Own; Step-Own $o { $p = [Own]::Spot($o.window, $o.x, $o.y, $o.w, $o.h); $q = [Own]::Spot($o.window, $o.x2, $o.y2, $o.w, $o.h); [Own]::Drag($p[0], $p[1], $q[0], $q[1]) } }
      'own-key' { Use-Own; Step-Own $o { [Own]::Key([uint16]$o.key) } }
      default { throw 'unknown' }
    }
    if ($o.do -in 'click', 'move', 'drag', 'wheel', 'type', 'press') { $c = [H]::Cursor(); $r.cursor = @($c.x, $c.y) }
  } catch { $e = $_.Exception; while ($e.InnerException) { $e = $e.InnerException }; $r.error = $e.Message }
  $out.WriteLine(($r | ConvertTo-Json -Compress -Depth 4))
}
