using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;

// A message-only owner lets Windows ask for the phrase when the destination
// actually reads it. Keep clipboard handles in this process, never in Electron.
sealed class ClipboardPaste : NativeWindow
{
    const uint Text = 1, Bitmap = 2, OemText = 7, Dib = 8, Unicode = 13, FileDrop = 15,
        Locale = 16, DibV5 = 17, Registered = 0xc000;
    [DllImport("user32.dll")] static extern bool OpenClipboard(IntPtr window);
    [DllImport("user32.dll")] static extern bool CloseClipboard();
    [DllImport("user32.dll")] static extern bool EmptyClipboard();
    [DllImport("user32.dll")] static extern IntPtr GetClipboardOwner();
    [DllImport("user32.dll")] static extern IntPtr GetClipboardData(uint format);
    [DllImport("user32.dll")] static extern IntPtr SetClipboardData(uint format, IntPtr memory);
    [DllImport("user32.dll")] static extern bool IsClipboardFormatAvailable(uint format);
    [DllImport("user32.dll")] static extern int CountClipboardFormats();
    [DllImport("user32.dll")] static extern uint EnumClipboardFormats(uint previous);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern uint RegisterClipboardFormat(string name);
    [DllImport("ole32.dll")] static extern IntPtr OleDuplicateData(IntPtr source, ushort format, uint flags);
    [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr bitmap);
    [DllImport("kernel32.dll")] static extern IntPtr GlobalAlloc(uint flags, UIntPtr size);
    [DllImport("kernel32.dll")] static extern IntPtr GlobalLock(IntPtr memory);
    [DllImport("kernel32.dll")] static extern bool GlobalUnlock(IntPtr memory);
    [DllImport("kernel32.dll")] static extern IntPtr GlobalFree(IntPtr memory);
    [DllImport("kernel32.dll")] static extern UIntPtr GlobalSize(IntPtr memory);

    readonly Dictionary<uint, IntPtr> saved = new Dictionary<uint, IntPtr>();
    IntPtr phrase;
    bool rendered;

    static IntPtr Allocate(byte[] data)
    {
        var memory = GlobalAlloc(2, (UIntPtr)data.Length);
        if (memory == IntPtr.Zero) return IntPtr.Zero;
        var buffer = GlobalLock(memory);
        if (buffer == IntPtr.Zero) { GlobalFree(memory); return IntPtr.Zero; }
        Marshal.Copy(data, 0, buffer, data.Length);
        GlobalUnlock(memory);
        return memory;
    }

    bool Save()
    {
        // Leave unsupported handles and large payloads alone. Use keyboard input instead.
        long remaining = 64 * 1024 * 1024;
        for (uint format = EnumClipboardFormats(0); format != 0; format = EnumClipboardFormats(format))
        {
            if (format != Text && format != Bitmap && format != OemText && format != Dib &&
                format != Unicode && format != FileDrop && format != Locale && format != DibV5 &&
                format < Registered) return false;
            var data = GetClipboardData(format);
            if (data == IntPtr.Zero) return false;
            if (format != Bitmap)
            {
                long size = (long)GlobalSize(data).ToUInt64();
                if (size <= 0 || size > remaining) return false;
                remaining -= size;
            }
            var copy = OleDuplicateData(data, (ushort)format, 0);
            if (copy == IntPtr.Zero) return false;
            saved.Add(format, copy);
        }
        return saved.Count == CountClipboardFormats();
    }

    protected override void WndProc(ref Message message)
    {
        const int WM_RENDERFORMAT = 0x0305;
        if (message.Msg == WM_RENDERFORMAT && message.WParam.ToInt64() == Unicode)
        {
            if (phrase != IntPtr.Zero && SetClipboardData(Unicode, phrase) != IntPtr.Zero)
            {
                phrase = IntPtr.Zero;
                rendered = true;
            }
            return;
        }
        base.WndProc(ref message);
    }

    void Restore()
    {
        // A new copy changes the owner. Check under the clipboard lock as well.
        for (int i = 0; i < 40 && GetClipboardOwner() == Handle; i++)
        {
            if (!OpenClipboard(Handle)) { Thread.Sleep(10); continue; }
            try
            {
                if (GetClipboardOwner() != Handle || !EmptyClipboard()) return;
                foreach (uint format in new List<uint>(saved.Keys))
                    if (SetClipboardData(format, saved[format]) != IntPtr.Zero) saved.Remove(format);
            }
            finally { CloseClipboard(); }
            return;
        }
    }

    // null means we could not stage a paste and sent no keys. Never retry after Ctrl+V.
    public bool? TryPaste(string text, Func<bool> focused, Func<bool> send)
    {
        CreateHandle(new CreateParams { Parent = new IntPtr(-3) });
        bool published = false;
        try
        {
            var exclude = RegisterClipboardFormat("ExcludeClipboardContentFromMonitorProcessing");
            if (exclude == 0 || !OpenClipboard(Handle)) return null;
            try
            {
                if (!Save()) return null;
                phrase = Allocate(Encoding.Unicode.GetBytes(text + "\0"));
                if (phrase == IntPtr.Zero || !EmptyClipboard()) return null;
                published = true;
                var flag = Allocate(new byte[4]);
                if (flag == IntPtr.Zero) return null;
                if (SetClipboardData(exclude, flag) == IntPtr.Zero) { GlobalFree(flag); return null; }
                SetClipboardData(Unicode, IntPtr.Zero);
                if (!IsClipboardFormatAvailable(Unicode)) return null;
            }
            finally { CloseClipboard(); }

            if (!focused() || GetClipboardOwner() != Handle || !send()) return false;
            var timer = Stopwatch.StartNew();
            while (!rendered && timer.ElapsedMilliseconds < 750 && GetClipboardOwner() == Handle)
            {
                Application.DoEvents();
                Thread.Sleep(5);
            }
            // A clipboard monitor can request the data before the editor processes Ctrl+V.
            if (rendered) Thread.Sleep(150);
            return rendered;
        }
        finally
        {
            if (published) Restore();
            if (phrase != IntPtr.Zero) GlobalFree(phrase);
            foreach (var entry in saved)
                if (entry.Key == Bitmap) DeleteObject(entry.Value);
                else GlobalFree(entry.Value);
            DestroyHandle();
        }
    }
}
