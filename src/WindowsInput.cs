using System;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Automation;

// This process runs outside Electron so a slow accessibility provider cannot block the UI.
sealed class Target
{
    const uint GA_ROOT = 2;

    [StructLayout(LayoutKind.Sequential)]
    struct GuiThreadInfo
    {
        public int Size, Flags;
        public IntPtr Active, Focus, Capture, Menu, MoveSize, Caret;
        public int Left, Top, Right, Bottom;
    }

    [DllImport("user32.dll")]
    static extern bool GetGUIThreadInfo(uint thread, ref GuiThreadInfo info);

    [DllImport("user32.dll")]
    static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll")]
    static extern uint GetWindowThreadProcessId(IntPtr window, out int processId);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    static extern int GetClassName(IntPtr window, StringBuilder name, int capacity);

    [DllImport("user32.dll")]
    static extern IntPtr GetAncestor(IntPtr window, uint flags);

    [DllImport("user32.dll")]
    static extern int GetWindowLong(IntPtr window, int index);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    static extern IntPtr SendMessageTimeout(IntPtr window, uint message, IntPtr wParam,
        string text, uint flags, uint timeout, out IntPtr result);

    // INPUT on Windows x64, for paste shortcuts and Unicode input.
    [StructLayout(LayoutKind.Explicit, Size = 40)]
    struct Input
    {
        [FieldOffset(0)] public uint Type;
        [FieldOffset(8)] public ushort Key;
        [FieldOffset(10)] public ushort Scan;
        [FieldOffset(12)] public uint Flags;
    }

    [DllImport("user32.dll")]
    static extern uint SendInput(uint count, Input[] inputs, int size);

    [DllImport("user32.dll")]
    static extern short GetAsyncKeyState(int key);

    public readonly IntPtr Window;
    public readonly int ProcessId;
    readonly IntPtr focus;
    readonly AutomationElement field;

    Target(IntPtr window, int processId, IntPtr focus, AutomationElement field)
    {
        Window = window;
        ProcessId = processId;
        this.focus = focus;
        this.field = field;
    }

    // A hosted editor can belong to a different process. Bind to the actual keyboard
    // destination in the foreground window, including child windows across processes.
    static IntPtr KeyboardFocus(IntPtr window)
    {
        var info = new GuiThreadInfo { Size = Marshal.SizeOf(typeof(GuiThreadInfo)) };
        return GetGUIThreadInfo(0, ref info) && info.Active == window &&
            GetAncestor(info.Focus, GA_ROOT) == window ? info.Focus : IntPtr.Zero;
    }

    static bool IsTextField(AutomationElement element, IntPtr focus)
    {
        if (element == null || !element.Current.HasKeyboardFocus || !element.Current.IsEnabled ||
            element.Current.IsPassword) return false;
        var type = element.Current.ControlType;
        if (type == ControlType.Edit || type == ControlType.Document || HasEditableText(element)) return true;

        // Some composition hosts expose only a focused pane above the actual input
        // window. Require that exact parent/child pair and never type blindly into it.
        const uint GA_PARENT = 1;
        var pane = new IntPtr(element.Current.NativeWindowHandle);
        if (type != ControlType.Pane || pane == IntPtr.Zero || GetAncestor(focus, GA_PARENT) != pane ||
            GetAncestor(pane, GA_ROOT) == pane || ExposesText(element)) return false;
        var child = AutomationElement.FromHandle(focus);
        return child != null && child.Current.ControlType == ControlType.Pane && child.Current.IsEnabled &&
            child.Current.HasKeyboardFocus && !child.Current.IsPassword && !ExposesText(child);
    }

    static bool ExposesText(AutomationElement element)
    {
        return true.Equals(element.GetCurrentPropertyValue(AutomationElement.IsTextPatternAvailableProperty)) ||
            true.Equals(element.GetCurrentPropertyValue(AutomationElement.IsValuePatternAvailableProperty));
    }

    static bool HasEditableText(AutomationElement element)
    {
        object pattern;
        return element.TryGetCurrentPattern(TextPattern.Pattern, out pattern) &&
            false.Equals(((TextPattern)pattern).DocumentRange.GetAttributeValue(TextPattern.IsReadOnlyAttribute));
    }

    public static Target Capture(int ownProcess)
    {
        var window = GetForegroundWindow();
        int pid;
        if (window == IntPtr.Zero || GetWindowThreadProcessId(window, out pid) == 0 ||
            pid == ownProcess) return null;

        var focus = KeyboardFocus(window);
        if (focus == IntPtr.Zero) return null;
        var field = AutomationElement.FocusedElement;
        // On the first accessibility query Chromium may expose only an unfocused pane.
        // Wait for its field, never retarget an already identified control.
        for (int retry = 0; retry < 8 && (field == null ||
            (field.Current.ControlType == ControlType.Pane &&
             !field.Current.HasKeyboardFocus)); retry++)
        {
            Thread.Sleep(40);
            if (GetForegroundWindow() != window) return null;
            field = AutomationElement.FocusedElement;
        }
        if (!IsTextField(field, focus) || field.Current.ProcessId == ownProcess ||
            KeyboardFocus(window) != focus || GetForegroundWindow() != window) return null;
        return new Target(window, pid, focus, field);
    }

    bool StillFocused()
    {
        var current = AutomationElement.FocusedElement;
        if (!IsTextField(current, focus) || !Automation.Compare(field, current)) return false;
        // Do not interrupt a mouse selection or a held keyboard shortcut.
        foreach (int key in new[] { 1, 2, 16, 17, 18, 91, 92 })
            if (GetAsyncKeyState(key) < 0) return false;
        return KeyboardFocus(Window) == focus && GetForegroundWindow() == Window;
    }

    static bool PasteShortcut()
    {
        const uint KEYBOARD = 1, UP = 2;
        const ushort CONTROL = 0x11, V = 0x56;
        var keys = new[] {
            new Input { Type = KEYBOARD, Key = CONTROL },
            new Input { Type = KEYBOARD, Key = V },
            new Input { Type = KEYBOARD, Key = V, Flags = UP },
            new Input { Type = KEYBOARD, Key = CONTROL, Flags = UP }
        };
        return SendInput((uint)keys.Length, keys, Marshal.SizeOf(typeof(Input))) == keys.Length;
    }

    // Browser and WPF fields often share a window handle with the rest of the page.
    bool TypeText(AutomationElement current, string text)
    {
        if (current.Current.ControlType == ControlType.Pane && !ExposesText(current))
            return StillFocused() && new ClipboardPaste().TryPaste(text, StillFocused, PasteShortcut) == true;

        var readOnly = current.GetCurrentPropertyValue(ValuePattern.IsReadOnlyProperty, true);
        bool writable = readOnly == AutomationElement.NotSupported ? HasEditableText(current) : false.Equals(readOnly);
        if (!writable || !StillFocused()) return false;

        bool? pasted = new ClipboardPaste().TryPaste(text, StillFocused, PasteShortcut);
        if (pasted.HasValue) return pasted.Value;

        const uint KEYBOARD = 1, UNICODE = 4, UP = 2;
        var events = new Input[text.Length * 2];
        for (int i = 0; i < text.Length; i++)
        {
            events[2*i] = new Input { Type = KEYBOARD, Scan = text[i], Flags = UNICODE };
            events[2*i+1] = new Input { Type = KEYBOARD, Scan = text[i], Flags = UNICODE | UP };
        }
        return StillFocused() &&
            SendInput((uint)events.Length, events, Marshal.SizeOf(typeof(Input))) == events.Length;
    }

    public bool Insert(string text)
    {
        if (String.IsNullOrWhiteSpace(text) || GetForegroundWindow() != Window) return false;
        foreach (char ch in text) if (Char.IsControl(ch)) return false;
        // Short dictations can finish before the user releases the stop shortcut.
        for (int i = 0; i < 25 && (GetAsyncKeyState(16) < 0 || GetAsyncKeyState(17) < 0 ||
             GetAsyncKeyState(18) < 0); i++) Thread.Sleep(10);
        var current = AutomationElement.FocusedElement;
        if (current == null || !Automation.Compare(field, current)) return false;

        var handle = new IntPtr(current.Current.NativeWindowHandle);
        var name = new StringBuilder(128);
        if (handle != IntPtr.Zero && GetClassName(handle, name, name.Capacity) == 0) return false;
        var type = name.ToString().ToLowerInvariant();
        if (type != "edit" && !type.StartsWith("windowsforms10.edit.") &&
            !type.StartsWith("richedit")) return TypeText(current, text);

        const int GWL_STYLE = -16, ES_PASSWORD = 0x20, ES_READONLY = 0x800;
        const uint EM_REPLACESEL = 0xC2, SMTO_ABORTIFHUNG = 2;
        if ((GetWindowLong(handle, GWL_STYLE) & (ES_PASSWORD | ES_READONLY)) != 0 ||
            GetAncestor(handle, GA_ROOT) != Window || !StillFocused()) return false;

        // Address this control directly, preserve undo and leave the clipboard untouched.
        IntPtr result;
        return SendMessageTimeout(handle, EM_REPLACESEL, new IntPtr(1), text,
            SMTO_ABORTIFHUNG, 500, out result) != IntPtr.Zero;
    }

    [MTAThread]
    static void Main(string[] args)
    {
        int owner = int.Parse(args[0]);
        Target target = null;
        string command;
        while ((command = Console.ReadLine()) != null)
        {
            if (command == "clear")
            {
                target = null;
                continue;
            }
            try
            {
                if (command == "capture")
                {
                    target = Capture(owner);
                    Console.WriteLine(target == null ? "skip" : "ready");
                    continue;
                }
                var destination = target;
                target = null;
                bool inserted = destination != null && command.StartsWith("insert ") &&
                    destination.Insert(Encoding.UTF8.GetString(Convert.FromBase64String(command.Substring(7))));
                Console.WriteLine(inserted ? "ok" : "skip");
            }
            catch (Exception)
            {
                // Windows can remove a control during a UI Automation query.
                target = null;
                Console.WriteLine("skip");
            }
        }
    }
}
