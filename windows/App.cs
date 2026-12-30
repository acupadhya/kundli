using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("LokaYantra")]
[assembly: AssemblyProduct("LokaYantra")]
[assembly: AssemblyVersion("1.0.0.0")]

// Shows the published app in a window of its own. Its service worker keeps a copy on the PC, so it works offline after
// the first start, and publishing the site also updates this app.
static class Program {
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int how);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr window);

    // The folder keeps the app's first name, so that nothing saved is left behind.
    // The environment variable, not the known folder, so that a test can use a folder of its own.
    public static readonly string Data = Path.Combine(Environment.GetEnvironmentVariable("LOCALAPPDATA"), "My Kundli");

    [STAThread] static void Main() {
        // One window is enough: bring forward the one that is open.
        var me = Process.GetCurrentProcess();
        var other = Process.GetProcessesByName(me.ProcessName).FirstOrDefault(p => p.Id != me.Id && p.SessionId == me.SessionId && p.MainWindowHandle != IntPtr.Zero);
        if (other != null) {
            if (IsIconic(other.MainWindowHandle)) ShowWindow(other.MainWindowHandle, 9);
            SetForegroundWindow(other.MainWindowHandle);
            return;
        }
        // The WebView2 files are inside this .exe.
        AppDomain.CurrentDomain.AssemblyResolve += (s, e) => {
            var bytes = Resource(new AssemblyName(e.Name).Name + ".dll");
            return bytes == null ? null : Assembly.Load(bytes);
        };
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        try {
            Start();
        } catch (Exception e) {
            MessageBox.Show(e.Message, "LokaYantra could not start", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }

    public static byte[] Resource(string name) {
        using (var from = Assembly.GetExecutingAssembly().GetManifestResourceStream(name)) {
            if (from == null) return null;
            var to = new MemoryStream();
            from.CopyTo(to);
            return to.ToArray();
        }
    }

    // Apart from Main, so that the WebView2 files are looked for only once they can be found.
    [MethodImpl(MethodImplOptions.NoInlining)] static void Start() {
        Directory.CreateDirectory(Data);
        var loader = Path.Combine(Data, "WebView2Loader.dll");
        var bytes = Resource("WebView2Loader.dll");
        if (!File.Exists(loader) || !File.ReadAllBytes(loader).SequenceEqual(bytes)) File.WriteAllBytes(loader, bytes);
        CoreWebView2Environment.SetLoaderDllFolderPath(Data);
        Application.Run(new Window());
    }
}

class Window : Form {
    const string Home = "https://acupadhya.github.io/kundli/";
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr window, int what, ref int value, int size);
    readonly WebView2 web = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(6, 16, 31) };

    static readonly string[] Themes = { "sky", "amber", "midnight", "knight", "white", "cream" };
    static readonly string Theme = Path.Combine(Program.Data, "theme.txt"); // the last one, for the next start
    string worn;

    public Window() {
        Text = "LokaYantra";
        Wear(File.Exists(Theme) ? File.ReadAllText(Theme) : Themes[0]);
        BackColor = Color.FromArgb(6, 16, 31);
        StartPosition = FormStartPosition.CenterScreen;
        var room = Screen.PrimaryScreen.WorkingArea;
        Size = new Size(Math.Min(room.Width, room.Width * 3 / 4), Math.Min(room.Height, room.Height * 9 / 10));
        MinimumSize = new Size(380, 480);
        Controls.Add(web);
        Load += Open;
    }

    protected override void OnHandleCreated(EventArgs e) {
        base.OnHandleCreated(e);
        int dark = 1;
        DwmSetWindowAttribute(Handle, 20, ref dark, 4); // a dark title bar
    }

    async void Open(object sender, EventArgs e) {
        try {
            await web.EnsureCoreWebView2Async(await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.Data, "Browser")));
        } catch (WebView2RuntimeNotFoundException) {
            MessageBox.Show("Windows needs the Microsoft Edge WebView2 Runtime for this app. Install it from Microsoft, then open LokaYantra again.", "LokaYantra");
            Close();
            return;
        } catch (Exception x) {
            MessageBox.Show(x.Message, "LokaYantra could not start", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
            return;
        }
        var page = web.CoreWebView2;
        page.Settings.IsStatusBarEnabled = false;
        page.Settings.AreDevToolsEnabled = false;
        // Other sites, WhatsApp and messages open outside.
        page.NavigationStarting += (s, a) => { if (!a.Uri.StartsWith(Home)) { a.Cancel = true; Outside(a.Uri); } };
        page.NewWindowRequested += (s, a) => { a.Handled = true; Outside(a.Uri); };
        // The page names its theme when it opens and when that is changed.
        page.WebMessageReceived += (s, a) => { if (a.Source.StartsWith(Home)) Wear(a.TryGetWebMessageAsString()); };
        page.Navigate(Home);
    }

    // Puts on the icon of a theme: the window's, and that of the app's shortcuts.
    void Wear(string theme) {
        if (theme == worn || !Themes.Contains(theme)) return;
        worn = theme;
        var bytes = Program.Resource(theme + ".ico");
        Icon = new Icon(new MemoryStream(bytes));
        try {
            var file = Path.Combine(Program.Data, theme + ".ico");
            File.WriteAllBytes(file, bytes);
            File.WriteAllText(Theme, theme);
            dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
            foreach (var folder in new[] { Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), Environment.GetFolderPath(Environment.SpecialFolder.Programs),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), @"Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar") }) {
                var link = Path.Combine(folder, "LokaYantra.lnk");
                if (!File.Exists(link)) continue;
                dynamic shortcut = shell.CreateShortcut(link);
                if (!string.Equals((string)shortcut.TargetPath, Application.ExecutablePath, StringComparison.OrdinalIgnoreCase)) continue;
                shortcut.IconLocation = file + ",0";
                shortcut.Save();
            }
        } catch (Exception) { /* the shortcuts keep the icon they have */ }
    }

    static void Outside(string address) {
        Uri to;
        if (!Uri.TryCreate(address, UriKind.Absolute, out to) || !new[] { "https", "http", "sms", "tel", "mailto" }.Contains(to.Scheme)) return;
        try {
            Process.Start(new ProcessStartInfo(to.AbsoluteUri) { UseShellExecute = true });
        } catch (System.ComponentModel.Win32Exception) { /* nothing on this PC opens it */ }
    }
}
