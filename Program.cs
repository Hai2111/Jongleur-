using System;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Win32;

// Without this, .NET runs the bare csc build in 4.0 mode, with its old defaults.
[assembly: System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.8")]
[assembly: System.Reflection.AssemblyTitle("Jongleur")]
[assembly: System.Reflection.AssemblyProduct("Jongleur")]
[assembly: System.Reflection.AssemblyVersion("1.0.0.0")]

/// The see-through window on the desktop: it shows web/index.html and tells it what is heard. Only the cat takes the mouse.
class Buddy : Form
{
    const string Instance = "Jongleur", Page = "https://jongleur.example/";
    const int Transparent = 0x20, ExStyle = -20, Least = 112, Most = 896;
    static readonly string Home = AppDomain.CurrentDomain.BaseDirectory, PlaceFile = Path.Combine(Home, "window.txt");
    readonly Ear ear = new Ear();
    readonly System.Windows.Forms.Timer clock = new System.Windows.Forms.Timer { Interval = 33 };
    CoreWebView2Controller view;
    /// Where the cat is, as the page last told: 56 by 50 cells of 0 and 1.
    string mask;
    Point grab; Rectangle home; bool dragging; int ticks;

    Buddy()
    {
        Text = Instance; FormBorderStyle = FormBorderStyle.None; ShowInTaskbar = false; TopMost = true; StartPosition = FormStartPosition.Manual;
        Settle(); SystemEvents.DisplaySettingsChanged += (s, e) => { if (!IsDisposed) BeginInvoke(new Action(Settle)); };
        // An empty region: no blur, but the page's own transparency counts.
        var blur = new Blur { Flags = 3, On = true, Region = CreateRectRgn(0, 0, -1, -1) }; DwmEnableBlurBehindWindow(Handle, ref blur); SetLayeredWindowAttributes(Handle, 0, 255, 2);
        ear.Each = h => Tell("{\"heard\":[" + string.Join(",", new[] { h.Loud, h.Voice, h.Pitch, h.HitLow, h.HitMid }.Concat(h.Bars).Select(v => v.ToString("0.###", CultureInfo.InvariantCulture))) + "]}");
        ear.Judge = new Judge(Path.Combine(Home, "ear-model", "mn04.onnx"), (voice, guitar) => Tell(string.Format(CultureInfo.InvariantCulture, "{{\"voice\":{0:0.00},\"guitar\":{1:0.00}}}", voice, guitar)));
        clock.Tick += (s, e) => { Drag(); if (++ticks % 3 == 0 && !dragging) Look(); if (ticks % 30 == 0 && Covered()) SetWindowPos(Handle, (IntPtr)(-1), 0, 0, 0, 0, 0x213); };
        Load += async (s, e) => { try { await Open(); } catch (Exception x) { Fail(x); } };
        Resize += (s, e) => { if (view != null) view.Bounds = ClientRectangle; };
        Move += (s, e) => view?.NotifyParentWindowPositionChanged();
        FormClosed += (s, e) => view?.Close();
    }
    void Tell(string message) { try { BeginInvoke(new Action(() => view?.CoreWebView2.PostWebMessageAsJson(message))); } catch (InvalidOperationException) { } } // closing

    async Task Open()
    {
        var environment = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Home, "webview-data"), new CoreWebView2EnvironmentOptions("--disable-background-networking --disable-component-update"));
        view = await environment.CreateCoreWebView2ControllerAsync(Handle); var web = view.CoreWebView2;
        web.SetVirtualHostNameToFolderMapping("jongleur.example", Path.Combine(Home, "web"), CoreWebView2HostResourceAccessKind.Deny);
        web.Settings.IsZoomControlEnabled = web.Settings.AreDefaultContextMenusEnabled = web.Settings.IsStatusBarEnabled = false;
        // Nothing is asked of the network.
        web.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
        web.WebResourceRequested += (s, e) => { if (!e.Request.Uri.StartsWith(Page, StringComparison.Ordinal)) e.Response = environment.CreateWebResourceResponse(null, 403, "Forbidden", ""); };
        web.NavigationStarting += (s, e) => { if (!e.Uri.StartsWith(Page, StringComparison.Ordinal)) e.Cancel = true; };
        web.WebMessageReceived += (s, e) => { string word = e.TryGetWebMessageAsString(); if (word == "bye") { Close(); return; } if (word.Length == 2805 && word.StartsWith("mask:")) mask = word.Substring(5); };
        web.ProcessFailed += (s, e) => { if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited) Fail(new Exception("The browser inside has stopped: " + e.Reason)); else if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited) web.Reload(); };
        web.NavigationCompleted += (s, e) =>
        {
            // The window itself takes the mouse, so that the browser never takes the keyboard.
            var child = GetWindow(Handle, 5); if (child != IntPtr.Zero) EnableWindow(child, false);
            clock.Start(); ear.Listen(Process.GetCurrentProcess().Id);
        };
        view.DefaultBackgroundColor = Color.Transparent; view.Bounds = ClientRectangle; web.Navigate(Page + "index.html");
    }
    void Fail(Exception x) { MessageBox.Show("Jongleur could not start.\n\n" + x.Message, Instance, MessageBoxButtons.OK, MessageBoxIcon.Error); Close(); }

    // ---- the place ----
    /// The picture is 224 by 200, and at first each of its pixels is one of the screen's, or two where these are very small.
    static int Tall(int wide) => wide * 25 / 28;
    /// Where it was left, or the corner over the taskbar where that place is gone.
    void Settle() { var area = Screen.PrimaryScreen.WorkingArea; int wide = 224 * Math.Max(1, (int)Math.Round(DeviceDpi / 144.0)), tall = Tall(wide); Bounds = LastPlace() ?? new Rectangle(area.Right - wide, area.Bottom - tall, wide, tall); }
    static Rectangle? LastPlace()
    {
        try { var n = File.ReadAllText(PlaceFile).Split(',').Select(int.Parse).ToArray(); var r = new Rectangle(n[0], n[1], n[2], Tall(n[2])); return n[2] >= Least && n[2] <= Most && Screen.AllScreens.Any(s => s.Bounds.Contains(r.X + r.Width / 2, r.Y + r.Height / 2)) ? r : (Rectangle?)null; }
        catch (Exception x) when (x is IOException || x is FormatException || x is OverflowException || x is IndexOutOfRangeException || x is UnauthorizedAccessException) { return null; }
    }
    void Keep() { try { File.WriteAllText(PlaceFile, Left + "," + Top + "," + Width); } catch (Exception x) when (x is IOException || x is UnauthorizedAccessException) { Debug.WriteLine(x); } }

    // ---- the mouse ----
    protected override bool ShowWithoutActivation => true;
    /// Never active, no entry in Alt+Tab, drawn by the page alone, and at first nothing for the mouse.
    protected override CreateParams CreateParams { get { var p = base.CreateParams; p.ExStyle |= 0x08000000 | 0x200000 | 0x80000 | 0x80 | Transparent; return p; } }
    bool Hits(Point p) => mask != null && ClientRectangle.Contains(p) && mask[p.Y * 50 / ClientSize.Height * 56 + p.X * 56 / ClientSize.Width] == '1';
    protected override void WndProc(ref Message m)
    {
        if (m.Msg == 0x21) { m.Result = (IntPtr)3; return; } // clicked, it stays inactive
        if (m.Msg != 0x201 && m.Msg != 0x204) { base.WndProc(ref m); return; }
        if (!Hits(PointToClient(Cursor.Position))) return;
        if (m.Msg == 0x204) Menu(); else { Capture = true; grab = Cursor.Position; home = Bounds; dragging = true; }
    }
    void Drag()
    {
        if (!dragging) return;
        Location = new Point(home.X + Cursor.Position.X - grab.X, home.Y + Cursor.Position.Y - grab.Y);
        if (GetAsyncKeyState(SystemInformation.MouseButtonsSwapped ? 2 : 1) >= 0) { Capture = dragging = false; Keep(); }
    }
    protected override void OnMouseWheel(MouseEventArgs e)
    {
        if (dragging || !Hits(e.Location)) return; int w = Math.Max(Least, Math.Min(Most, Width + Math.Sign(e.Delta) * 28)), h = Tall(w); var area = Screen.FromControl(this).WorkingArea;
        Bounds = new Rectangle(Math.Min(area.Right - w, Math.Max(area.Left, Left + e.X - e.X * w / Width)), Math.Min(area.Bottom - h, Math.Max(area.Top, Top + e.Y - e.Y * h / Height)), w, h); Keep();
    }
    /// Ten times a second: open to the mouse only where the cat is. He stays, also over a program that fills the screen.
    void Look()
    {
        int style = GetWindowLong(Handle, ExStyle), next = Hits(PointToClient(Cursor.Position)) ? style & ~Transparent : style | Transparent; if (style != next) SetWindowLong(Handle, ExStyle, next);
    }
    /// Whether a program that fills the screen lies above him. What is only cloaked, or lets the mouse through, hides nothing.
    bool Covered()
    {
        var screen = Screen.FromControl(this).Bounds; var h = Handle;
        for (int i = 0; i < 200 && (h = GetWindow(h, 3)) != IntPtr.Zero; i++)
            if (IsWindowVisible(h) && (GetWindowLong(h, ExStyle) & Transparent) == 0 && GetWindowRect(h, out var r) && Rectangle.FromLTRB(r.X, r.Y, r.Width, r.Height).Contains(screen) && !(DwmGetWindowAttribute(h, 14, out int cloaked, 4) == 0 && cloaked != 0)) return true;
        return false;
    }
    new void Menu()
    {
        const string run = @"Software\Microsoft\Windows\CurrentVersion\Run"; var menu = new ContextMenuStrip(); ToolStripMenuItem start;
        using (var key = Registry.CurrentUser.OpenSubKey(run)) start = new ToolStripMenuItem("Start with Windows") { Checked = key?.GetValue(Instance) != null };
        start.Click += (s, e) =>
        {
            try { using (var key = Registry.CurrentUser.CreateSubKey(run)) if (start.Checked) key.DeleteValue(Instance, false); else key.SetValue(Instance, "\"" + Application.ExecutablePath + "\""); }
            catch (Exception x) when (x is IOException || x is UnauthorizedAccessException || x is System.Security.SecurityException) { MessageBox.Show(x.Message, Instance); }
        };
        menu.Items.Add(start); menu.Items.Add("Quit", null, (s, e) => Close()); menu.Closed += (s, e) => BeginInvoke(new Action(menu.Dispose)); menu.Show(Cursor.Position);
        // This window is never active, so without this the menu never learns of a click elsewhere, or of Esc.
        SetForegroundWindow(menu.Handle);
    }

    struct Blur { public int Flags; public bool On; public IntPtr Region; public bool Max; }
    [DllImport("dwmapi.dll")] static extern int DwmEnableBlurBehindWindow(IntPtr h, ref Blur how);
    [DllImport("gdi32.dll")] static extern IntPtr CreateRectRgn(int l, int t, int r, int b);
    [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr h, int key, byte alpha, int flags);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int index);
    [DllImport("user32.dll")] static extern int SetWindowLong(IntPtr h, int index, int value);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, int command);
    /// The rectangle comes back as left, top, right, bottom.
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out Rectangle edges);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int t, int flags);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int which, out int value, int size);
    [DllImport("user32.dll")] static extern bool EnableWindow(IntPtr h, bool enabled);
    [DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();

    [STAThread]
    static void Main()
    {
        using (new Mutex(true, Instance, out bool first)) if (first) { SetProcessDPIAware(); Application.EnableVisualStyles(); Application.Run(new Buddy()); }
    }
}
