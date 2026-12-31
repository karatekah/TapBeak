using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Automation;
using System.Windows.Forms;

// Run explicitly on an interactive desktop. Never send test text to another window.
class WindowsInputTests
{
    [DllImport("user32.dll")]
    static extern uint GetClipboardSequenceNumber();

    [DllImport("user32.dll")]
    static extern IntPtr SetParent(IntPtr child, IntPtr parent);

    sealed class FocusablePane : Panel
    {
        public FocusablePane()
        {
            SetStyle(ControlStyles.Selectable, true);
            AccessibleRole = AccessibleRole.Pane;
        }
    }

    static void Check(bool condition, string description)
    {
        if (!condition) throw new Exception(description);
        Console.WriteLine("PASS " + description);
    }

    [STAThread]
    static void Main(string[] args)
    {
        if (args.Length == 2 && args[0] == "--hosted")
        {
            using (var box = new TextBox { Top = 50 })
            using (var timer = new Timer { Interval = 50 })
            {
                SetParent(box.Handle, new IntPtr(long.Parse(args[1])));
                Environment.ExitCode = 1;
                if (!box.Focus()) return;
                int ticks = 0;
                timer.Tick += delegate {
                    if (box.Text == "¡Hola!") Environment.ExitCode = 0;
                    if (Environment.ExitCode == 0 || ++ticks == 120) Application.ExitThread();
                };
                timer.Start();
                Application.Run();
            }
            return;
        }
        if (args.Length == 1)
        {
            // Never inject test input outside the Chromium fixture that launched us.
            int browserPid = int.Parse(args[0]);
            bool inserted = Task.Run(() => {
                var target = Target.Capture(0);
                if (target == null || target.ProcessId != browserPid)
                {
                    Console.Error.WriteLine("The Chromium fixture did not have a captured input field.");
                    return false;
                }
                if (target.Insert("¡Hola!")) return true;
                Console.Error.WriteLine("The captured input field did not accept the paste.");
                return false;
            }).Result;
            Environment.ExitCode = inserted ? 0 : 1;
            return;
        }
        using (var form = new Form { Text = "TapBeak input test · Keep this window focused" })
        {
            form.Width = 480;
            var field = new TextBox { Dock = DockStyle.Top, Text = "antes [selección] después" };
            var editor = new System.Windows.Controls.TextBox();
            form.Controls.Add(new System.Windows.Forms.Integration.ElementHost {
                Dock = DockStyle.Bottom, Child = editor
            });
            form.Controls.Add(field);
            form.Shown += async delegate {
                try
                {
                    await Task.Delay(150);
                    form.Activate();
                    for (int i = 0; Form.ActiveForm != form && i < 50; i++) await Task.Delay(100);
                    Check(Form.ActiveForm == form && field.Focus(), "test window owns the keyboard");
                    var window = form.Handle;
                    uint clipboard = GetClipboardSequenceNumber();
                    var pid = Process.GetCurrentProcess().Id;
                    var target = await Task.Run(() => Target.Capture(0));
                    Check(target != null && target.Window == window && target.ProcessId == pid,
                          "captures the active application and window");
                    Check(await Task.Run(() => Target.Capture(pid)) == null,
                          "ignores the dictation window");
                    field.Select(6, 11);
                    Check(await Task.Run(() => target.Insert("¡Buenos días!")),
                          "delivers a Spanish dictation");
                    Check(field.Text == "antes ¡Buenos días! después",
                          "only the selection is replaced");
                    field.Select(field.TextLength, 0);
                    var next = await Task.Run(() => Target.Capture(0));
                    Check(next != null && next.Window == window &&
                          await Task.Run(() => next.Insert(" ¿Qué tal?")) &&
                          field.Text == "antes ¡Buenos días! después ¿Qué tal?",
                          "a second dictation inserts only the latest phrase");
                    Check(clipboard == GetClipboardSequenceNumber(), "native insertion preserves the clipboard");
                    field.ReadOnly = true;
                    Check(!await Task.Run(() => next.Insert("blocked")), "rejects a read-only destination");
                    field.ReadOnly = false;

                    editor.Focus();
                    await Task.Delay(100);
                    var managed = await Task.Run(() => Target.Capture(0));
                    Check(managed != null && managed.Window == window, "captures a windowless text field");
                    Check(!await Task.Run(() => next.Insert("blocked")), "rejects a different field in the same window");
                    var original = Clipboard.GetText();
                    bool hadImage = Clipboard.ContainsImage();
                    Check(await Task.Run(() => managed.Insert("¡Año 2026!")), "sends Unicode text");
                    await Task.Delay(250);
                    Check(editor.Text == "¡Año 2026!", "the field receives the full phrase");
                    Check(Clipboard.GetText() == original && Clipboard.ContainsImage() == hadImage,
                          "the previous clipboard is restored after pasting");
                    field.UseSystemPasswordChar = true;
                    field.Focus();
                    Check(await Task.Run(() => Target.Capture(0)) == null, "rejects password fields");

                    using (var pane = new FocusablePane { Top = 45 })
                    {
                        form.Controls.Add(pane);
                        Check(pane.Focus() && await Task.Run(() => Target.Capture(0)) == null,
                              "a focused pane alone does not qualify for a paste");
                    }

                    // Like a hosted WebView, the editor and its top-level window have different PIDs.
                    using (var child = Process.Start(new ProcessStartInfo(Application.ExecutablePath,
                        "--hosted " + window.ToInt64()) { UseShellExecute = false, CreateNoWindow = true }))
                    {
                        bool ready = false;
                        for (int i = 0; i < 50 && !child.HasExited && !ready; i++)
                        {
                            await Task.Delay(100);
                            ready = await Task.Run(() => {
                                var focused = AutomationElement.FocusedElement;
                                return focused != null && focused.Current.ProcessId == child.Id;
                            });
                        }
                        Check(ready, "the hosted field owns keyboard focus");
                        var hosted = await Task.Run(() => Target.Capture(0));
                        Check(hosted != null && hosted.Window == window &&
                              await Task.Run(() => hosted.Insert("¡Hola!")) &&
                              await Task.Run(() => child.WaitForExit(3000)) && child.ExitCode == 0,
                              "delivers to a text field hosted in a separate process");
                    }
                }
                catch (Exception error)
                {
                    Console.Error.WriteLine(error);
                    Environment.ExitCode = 1;
                }
                finally { form.Close(); }
            };
            Application.Run(form);
        }
    }
}
