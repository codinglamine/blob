# Blob's own hands: they work in one window through the names of its buttons and fields, and by messages to that window. Your mouse,
# your keyboard and the window you are in stay yours. hands.ps1 loads this the first time it is needed. Like there, it decides nothing.
Add-Type -ReferencedAssemblies UIAutomationClient, UIAutomationTypes, WindowsBase, System.Drawing -TypeDefinition @'
using System; using System.Collections.Generic; using System.Drawing; using System.Drawing.Imaging; using System.IO; using System.Runtime.InteropServices; using System.Text; using System.Threading; using System.Windows.Automation;
public class Thing { public int n, x, y, w, h; public string name, kind, has; public bool on, off, secret; }
public class Shot { public string data; public int width, height, x, y, w, h; public bool blank; }
public static class Own {
  struct RECT { public int l, t, r, b; } struct POINT { public int x, y; }
  [StructLayout(LayoutKind.Sequential)] struct GUI { public int size, flags; public IntPtr active, focus, capture, menu, move, caret; public RECT at; }
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int t, uint f);
  [DllImport("user32.dll")] static extern bool PrintWindow(IntPtr h, IntPtr dc, uint how);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint c);
  [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] static extern IntPtr GetLong(IntPtr h, int i);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int n);
  [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint f);
  [DllImport("user32.dll")] static extern IntPtr FindWindowExW(IntPtr h, IntPtr after, IntPtr name, IntPtr title);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindowEnabled(IntPtr h);
  [DllImport("user32.dll")] static extern bool ScreenToClient(IntPtr h, ref POINT p);
  [DllImport("user32.dll")] static extern bool PostMessageW(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern bool GetGUIThreadInfo(uint thread, ref GUI g);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool on);
  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
  [DllImport("kernel32.dll")] static extern uint GetTickCount();
  [StructLayout(LayoutKind.Sequential)] struct LAST { public int size; public uint time; } [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LAST l);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassNameW(IntPtr h, StringBuilder s, int n);
  static List<AutomationElement> kept = new List<AutomationElement>(); static List<Thing> things = new List<Thing>(); static IntPtr of;
  static readonly ControlType[] KINDS = { ControlType.Button, ControlType.SplitButton, ControlType.Edit, ControlType.Document, ControlType.CheckBox, ControlType.RadioButton, ControlType.ComboBox, ControlType.ListItem, ControlType.DataItem, ControlType.MenuItem, ControlType.TabItem, ControlType.TreeItem, ControlType.Hyperlink, ControlType.Slider, ControlType.Spinner };
  static object Pattern(AutomationElement e, AutomationPattern p) { object o; try { return e.TryGetCurrentPattern(p, out o) ? o : null; } catch { return null; } }
  static string Short(string s, int n) { s = System.Text.RegularExpressions.Regex.Replace(s ?? "", "\\s+", " ").Trim(); return s.Length > n ? s.Substring(0, n) : s; }
  // Out of the taskbar, but behind the window you are in.
  public static bool Wake(long id) { var h = new IntPtr(id); if (!IsWindow(h)) return false; if (IsIconic(h)) { var f = GetForegroundWindow(); ShowWindow(h, 4); if (f != IntPtr.Zero && f != h) SetWindowPos(h, f, 0, 0, 0, 0, 0x13); Thread.Sleep(300); } return true; }
  // A place in the window, in dots of the screen as it is now: you may have moved it in between. Another size: then it all lies somewhere else.
  public static int[] Spot(long id, int x, int y, int w, int h) { RECT r; if (!GetWindowRect(new IntPtr(id), out r)) throw new Exception("gone"); if (Math.Abs(r.r - r.l - w) > 2 || Math.Abs(r.b - r.t - h) > 2) throw new Exception("changed"); of = new IntPtr(id); return new[] { r.l + x, r.t + y }; }
  static bool Many(AutomationElement e) { var k = e.Cached.ControlType; return k == ControlType.Hyperlink || k == ControlType.ListItem || k == ControlType.DataItem || k == ControlType.TreeItem; }
  // What can be pressed or filled in, in the order of the window. The numbers count until the next list.
  public static Thing[] List(long id, int most) {
    var h = of = new IntPtr(id); kept.Clear(); things.Clear(); RECT r; GetWindowRect(h, out r); var root = AutomationElement.FromHandle(h); var kinds = new List<Condition>(); foreach (var k in KINDS) kinds.Add(new PropertyCondition(AutomationElement.ControlTypeProperty, k));
    var c = new CacheRequest { AutomationElementMode = AutomationElementMode.Full, TreeScope = TreeScope.Element }; foreach (var p in new[] { AutomationElement.NameProperty, AutomationElement.ControlTypeProperty, AutomationElement.BoundingRectangleProperty, AutomationElement.IsEnabledProperty, AutomationElement.IsPasswordProperty, AutomationElement.HelpTextProperty }) c.Add(p);
    AutomationElementCollection all; using (c.Activate()) all = root.FindAll(TreeScope.Descendants, new AndCondition(new PropertyCondition(AutomationElement.IsOffscreenProperty, false), new OrCondition(kinds.ToArray())));
    // Too much for one list? Then the fields and buttons first, and as many of the links and rows as still fit.
    int room = all.Count; if (room > most) { room = most; foreach (AutomationElement e in all) if (!Many(e)) room--; }
    foreach (AutomationElement e in all) {
      if (things.Count >= most) break; if (Many(e) && room-- <= 0) continue; var b = e.Cached.BoundingRectangle; if (b.IsEmpty || b.Width < 4 || b.Height < 4 || b.Right < r.l || b.Left > r.r || b.Bottom < r.t || b.Top > r.b) continue;
      var t = new Thing { n = things.Count + 1, x = (int)(b.Left + b.Width / 2), y = (int)(b.Top + b.Height / 2), w = (int)b.Width, h = (int)b.Height, kind = e.Cached.ControlType.ProgrammaticName.Replace("ControlType.", "").ToLower(), secret = e.Cached.IsPassword, off = !e.Cached.IsEnabled };
      t.name = Short(e.Cached.Name, 90); if (t.name == "") t.name = Short(e.Cached.HelpText, 90);
      if (t.kind == "edit" || t.kind == "document" || t.kind == "combobox") { var v = t.secret ? null : Pattern(e, ValuePattern.Pattern) as ValuePattern; if (v != null) try { t.has = Short(v.Current.Value, 80); } catch { } }
      if (t.kind == "checkbox" || t.kind == "button") { var g = Pattern(e, TogglePattern.Pattern) as TogglePattern; if (g != null) try { t.on = g.Current.ToggleState == ToggleState.On; } catch { } }
      if (t.kind == "radiobutton" || t.kind == "tabitem") { var s = Pattern(e, SelectionItemPattern.Pattern) as SelectionItemPattern; if (s != null) try { t.on = s.Current.IsSelected; } catch { } }
      kept.Add(e); things.Add(t);
    }
    return things.ToArray();
  }
  // The thing with that number, if it is still what it was when Claude looked. A button can become another one in between.
  static AutomationElement Get(int n) {
    if (n < 1 || n > kept.Count) throw new Exception("gone"); var e = kept[n - 1]; string now; try { now = Short(e.Current.Name, 90); if (now == "") now = Short(e.Current.HelpText, 90); } catch { throw new Exception("gone"); }
    if (now != things[n - 1].name) throw new Exception("changed"); return e;
  }
  // The windows that lie over it and that you can't look through: not the see-through ones, like Blob's own sheets and the notch's.
  static List<RECT> Above(IntPtr h) {
    var l = new List<RECT>(); for (int i = 0; i < 400 && (h = GetWindow(h, 3)) != IntPtr.Zero; i++) { long ex = GetLong(h, -20).ToInt64(); int hidden = 0; RECT r; if (!IsWindowVisible(h) || IsIconic(h) || (ex & (0x20 | 0x80 | 0x80000)) != 0) continue; DwmGetWindowAttribute(h, 14, out hidden, 4); if (hidden == 0 && GetWindowRect(h, out r)) l.Add(r); } return l;
  }
  static bool Under(List<RECT> up, int x, int y) { foreach (var r in up) if (x >= r.l && x < r.r && y >= r.t && y < r.b) return true; return false; }
  // A web page (Ridge, Chrome, Discord, anything made with them) sleeps while other windows lie over all of it. What it shows then is old:
  // a button that says Next may have become Pay. So nothing is pressed there.
  public static bool Asleep(long id) {
    var h = new IntPtr(id); var c = new StringBuilder(80); GetClassNameW(h, c, 80); if (!c.ToString().StartsWith("Chrome_WidgetWin")) return false; RECT r; GetWindowRect(h, out r);
    var up = Above(h); for (int i = 1; i < 16; i++) for (int j = 1; j < 12; j++) if (!Under(up, r.l + (r.r - r.l) * i / 16, r.t + (r.b - r.t) * j / 12)) return false; return true;
  }
  // Some programs come to the front when something in them is pressed. Before it presses it waits until your hands are still for a moment
  // (three seconds at most), and while it does, this gives the front back to your window the instant it is taken. Gives how long you were without it.
  public static int Front(long id, Action act) {
    var mine = new IntPtr(id); var was = GetForegroundWindow(); for (int i = 0; i < 60; i++) { var l = new LAST(); l.size = 8; GetLastInputInfo(ref l); if (GetTickCount() - l.time > 300) break; Thread.Sleep(50); } was = GetForegroundWindow();
    uint pid, own; GetWindowThreadProcessId(mine, out own); bool guard = was != IntPtr.Zero && was != mine, over = false; int lost = 0; uint first = 0; GetWindowThreadProcessId(was, out first); if (first == own) guard = false;
    var t = new Thread(() => { var end = DateTime.MaxValue; while (DateTime.UtcNow < end) { if (over && end == DateTime.MaxValue) end = DateTime.UtcNow.AddMilliseconds(260); var f = GetForegroundWindow(); if (f != was && f != IntPtr.Zero) { uint a = GetWindowThreadProcessId(f, out pid); if (pid == own) { uint b = GetCurrentThreadId(); AttachThreadInput(b, a, true); SetForegroundWindow(was); AttachThreadInput(b, a, false); lost += 4; } } Thread.Sleep(4); } }); t.IsBackground = true; if (guard) t.Start();
    try { act(); } finally { over = true; if (guard) t.Join(900); } return lost;
  }
  public static bool Seen(int x, int y, long id) { return !Under(Above(new IntPtr(id)), x, y); } // or does another window lie over it?
  static string Within(ThreadStart f) { Exception bad = null; var t = new Thread(() => { try { f(); } catch (Exception e) { bad = e; } }); t.IsBackground = true; t.Start(); t.Join(1500); if (bad != null) throw bad; return ""; } // a button that opens a question only answers when that is closed
  public static string Press(int n, bool open) {
    var e = Get(n); var t = things[n - 1]; if (t.off) throw new Exception("off");
    var i = Pattern(e, InvokePattern.Pattern) as InvokePattern; var g = Pattern(e, TogglePattern.Pattern) as TogglePattern; var s = Pattern(e, SelectionItemPattern.Pattern) as SelectionItemPattern; var x = Pattern(e, ExpandCollapsePattern.Pattern) as ExpandCollapsePattern;
    if (open && i != null) { Within(() => i.Invoke()); return "invoke"; }
    if (s != null && t.kind != "button" && t.kind != "hyperlink" && t.kind != "menuitem") { Within(() => s.Select()); return "select"; }
    if (g != null && t.kind != "menuitem") { Within(() => g.Toggle()); return "toggle"; }
    if (i != null) { Within(() => i.Invoke()); return "invoke"; }
    if (x != null) { Within(() => { if (x.Current.ExpandCollapseState == ExpandCollapseState.Expanded) x.Collapse(); else x.Expand(); }); return "expand"; }
    var b = e.Current.BoundingRectangle; Tap((int)(b.Left + b.Width / 2), (int)(b.Top + b.Height / 2), open ? 2 : 1); return "tap";
  }
  // What is written goes in as a whole. Only a box that is a small document of its own (the message in a mail, a chat, a page in Notion)
  // has to be typed in, for it doesn't notice anything else; there it comes behind what is there already.
  public static string Write(int n, string text, bool add) {
    var e = Get(n); var t = things[n - 1]; if (e.Current.IsPassword) throw new Exception("secret"); var v = Pattern(e, ValuePattern.Pattern) as ValuePattern; string was = v == null ? "" : v.Current.Value ?? "";
    bool rich = t.kind == "document" || (e.Current.FrameworkId == "Chrome" && e.FindFirst(TreeScope.Children, Condition.TrueCondition) != null), line = text.IndexOf('\n') >= 0;
    if (v != null && !v.Current.IsReadOnly && !rich) { string want = add ? was + text : text; Within(() => v.SetValue(want)); Thread.Sleep(80); var now = (v.Current.Value ?? "").Replace("\r", ""); if (now == want.Replace("\r", "")) return ""; if (now != was) return "other"; }
    if (line || (was.Trim() != "" && !add) || e.Current.FrameworkId == "Chrome") throw new Exception("closed"); var b = e.Current.BoundingRectangle; Tap((int)(b.Left + b.Width / 2), (int)(b.Top + b.Height / 2), 1); Thread.Sleep(120); Key(0x23); Thread.Sleep(40); foreach (char c in text) { Char(c); Thread.Sleep(8); } return "typed";
  }
  // One of a drop-down list, by its name.
  public static string Choose(int n, string text) {
    var e = Get(n); var t = things[n - 1]; var v = Pattern(e, ValuePattern.Pattern) as ValuePattern; if (v != null && !v.Current.IsReadOnly) try { Within(() => v.SetValue(text)); Thread.Sleep(80); if ((v.Current.Value ?? "") == text) return "value"; } catch { }
    if (e.Current.FrameworkId == "Chrome") throw new Exception("closed"); // the list of a web page shuts the moment it isn't in front
    var x = Pattern(e, ExpandCollapsePattern.Pattern) as ExpandCollapsePattern; if (x == null) throw new Exception("closed"); Within(() => x.Expand()); Thread.Sleep(300);
    var name = new AndCondition(new PropertyCondition(AutomationElement.NameProperty, text), new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.ListItem)); var row = e.FindFirst(TreeScope.Descendants, name) ?? AutomationElement.FromHandle(of).FindFirst(TreeScope.Descendants, name);
    if (row != null) { var s = Pattern(row, SelectionItemPattern.Pattern) as SelectionItemPattern; var i = Pattern(row, InvokePattern.Pattern) as InvokePattern; if (s != null) Within(() => s.Select()); else if (i != null) Within(() => i.Invoke()); else row = null; } try { Within(() => x.Collapse()); } catch { } if (row == null) throw new Exception("not there"); return "row";
  }
  // The innermost part of the window at that place, the topmost first. p becomes a place in that part.
  static IntPtr Deep(ref POINT p) {
    var h = of; for (int i = 0; i < 16; i++) { IntPtr k = IntPtr.Zero, hit = IntPtr.Zero; RECT r; while (hit == IntPtr.Zero && (k = FindWindowExW(h, k, IntPtr.Zero, IntPtr.Zero)) != IntPtr.Zero) if (IsWindowVisible(k) && IsWindowEnabled(k) && GetWindowRect(k, out r) && p.x >= r.l && p.x < r.r && p.y >= r.t && p.y < r.b) hit = k; if (hit == IntPtr.Zero) break; h = hit; }
    ScreenToClient(h, ref p); return h;
  }
  static IntPtr At(int x, int y) { return new IntPtr((y << 16) | (x & 0xFFFF)); }
  public static void Tap(int x, int y, int count) { var p = new POINT { x = x, y = y }; var h = Deep(ref p); var l = At(p.x, p.y); PostMessageW(h, 0x200, IntPtr.Zero, l); Thread.Sleep(30); for (int i = 0; i < count; i++) { PostMessageW(h, i == 1 ? 0x203u : 0x201u, new IntPtr(1), l); Thread.Sleep(40); PostMessageW(h, 0x202, IntPtr.Zero, l); Thread.Sleep(50); } }
  // Press, move in small steps, let go. It lets go whatever happens, or the thing would stay stuck to the pointer.
  public static void Drag(int x, int y, int x2, int y2) {
    var a = new POINT { x = x, y = y }; var h = Deep(ref a); var z = new POINT { x = x2, y = y2 }; ScreenToClient(h, ref z); PostMessageW(h, 0x200, IntPtr.Zero, At(a.x, a.y)); Thread.Sleep(40); PostMessageW(h, 0x201, new IntPtr(1), At(a.x, a.y)); Thread.Sleep(120);
    try { for (int i = 1; i <= 24; i++) { double t = i / 24.0, e = t * t * (3 - 2 * t); PostMessageW(h, 0x200, new IntPtr(1), At((int)(a.x + (z.x - a.x) * e), (int)(a.y + (z.y - a.y) * e))); Thread.Sleep(16); } Thread.Sleep(120); } finally { PostMessageW(h, 0x202, IntPtr.Zero, At(z.x, z.y)); }
  }
  // A page that isn't in front doesn't feel the wheel. Those can be asked to scroll: the smallest part at that place that can.
  static bool Glide(int x, int y, int by) {
    AutomationElement best = null; double least = double.MaxValue; foreach (AutomationElement e in AutomationElement.FromHandle(of).FindAll(TreeScope.Descendants, new PropertyCondition(AutomationElement.IsScrollPatternAvailableProperty, true))) { try { var b = e.Current.BoundingRectangle; var q = (ScrollPattern)e.GetCurrentPattern(ScrollPattern.Pattern); if (b.Contains(x, y) && q.Current.VerticallyScrollable && b.Width * b.Height < least) { least = b.Width * b.Height; best = e; } } catch { } }
    if (best == null) return false; var p = (ScrollPattern)best.GetCurrentPattern(ScrollPattern.Pattern); double was = p.Current.VerticalScrollPercent, see = p.Current.VerticalViewSize, one = see >= 100 ? 0 : see / (100 - see) * 100 / 7; p.SetScrollPercent(ScrollPattern.NoScroll, Math.Max(0, Math.Min(100, was + one * by))); return true;
  }
  static bool Web() { var c = new StringBuilder(80); GetClassNameW(of, c, 80); return c.ToString().StartsWith("Chrome_WidgetWin"); }
  public static void Roll(int x, int y, int by) { if (Web()) { if (!Glide(x, y, by)) throw new Exception("closed"); return; } var p = new POINT { x = x, y = y }; var h = Deep(ref p); for (int i = 0; i < Math.Abs(by); i++) { PostMessageW(h, 0x20A, new IntPtr((by > 0 ? -120 : 120) << 16), At(x, y)); Thread.Sleep(30); } }
  static IntPtr Focus() { uint pid, t = GetWindowThreadProcessId(of, out pid); var g = new GUI(); g.size = Marshal.SizeOf(typeof(GUI)); return GetGUIThreadInfo(t, ref g) && g.focus != IntPtr.Zero && GetAncestor(g.focus, 2) == of ? g.focus : of; }
  public static void Key(ushort k) { if (Web() && GetForegroundWindow() != of) throw new Exception("closed"); var h = Focus(); PostMessageW(h, 0x100, new IntPtr(k), new IntPtr(1)); Thread.Sleep(30); PostMessageW(h, 0x101, new IntPtr(k), new IntPtr(unchecked((int)0xC0000001))); }
  static void Char(char c) { PostMessageW(Focus(), 0x102, new IntPtr(c), new IntPtr(1)); }
  // A picture of this window alone, also when another one lies over it.
  public static Shot Look(long id, int longest) {
    var h = new IntPtr(id); RECT r; GetWindowRect(h, out r); int w = r.r - r.l, t = r.b - r.t; if (w < 8 || t < 8) throw new Exception("gone"); double k = Math.Min(1.0, longest / (double)Math.Max(w, t));
    using (var b = new Bitmap(w, t, PixelFormat.Format32bppRgb)) {
      using (var g = Graphics.FromImage(b)) { var dc = g.GetHdc(); try { PrintWindow(h, dc, 2); } finally { g.ReleaseHdc(dc); } }
      bool blank = true; var first = b.GetPixel(w / 2, t / 2).ToArgb(); for (int i = 1; i < 24 && blank; i++) for (int j = 1; j < 24; j++) if (b.GetPixel(w * i / 24, t * j / 24).ToArgb() != first) { blank = false; break; }
      using (var s = new Bitmap(Math.Max(1, (int)(w * k)), Math.Max(1, (int)(t * k)))) { using (var g = Graphics.FromImage(s)) { g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic; g.DrawImage(b, 0, 0, s.Width, s.Height); }
        using (var m = new MemoryStream()) { ImageCodecInfo jpg = null; foreach (var c in ImageCodecInfo.GetImageEncoders()) if (c.MimeType == "image/jpeg") jpg = c; var q = new EncoderParameters(1); q.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, 82L); s.Save(m, jpg, q);
          return new Shot { data = Convert.ToBase64String(m.ToArray()), width = s.Width, height = s.Height, x = r.l, y = r.t, w = w, h = t, blank = blank }; } }
    }
  }
}
'@
