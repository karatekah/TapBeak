using System;
using System.IO;
using System.Runtime.InteropServices;

// Read a local byte stream, not a URL. Only the first audio track is decoded.
// stdout: int64 duration in ms (0 if unknown), followed by 16 kHz mono s16le.
static class MediaReader
{
    const int MediaSource = -1, AllStreams = -2, FirstAudio = -3;
    const int InvalidStream = unchecked((int)0xc00d36b3);
    const int Error = 1, EndOfStream = 2, FormatChanged = 0x20;

    [DllImport("mfplat.dll", PreserveSig = false)]
    static extern void MFStartup(int version, int flags);
    [DllImport("mfplat.dll")]
    static extern int MFShutdown();
    [DllImport("mfplat.dll", CharSet = CharSet.Unicode, ExactSpelling = true, PreserveSig = false)]
    static extern void MFCreateFile(int access, int open, int flags, string file, out IntPtr stream);
    [DllImport("mfreadwrite.dll", PreserveSig = false)]
    static extern void MFCreateSourceReaderFromByteStream(IntPtr stream, IntPtr attributes, out IReader reader);
    [DllImport("mfplat.dll", PreserveSig = false)]
    static extern void MFCreateMediaType(out IntPtr type);
    [DllImport("mfplat.dll", PreserveSig = false)]
    static extern void MFInitMediaTypeFromWaveFormatEx(IntPtr type, ref WaveFormat format, int size);
    [DllImport("mfplat.dll", PreserveSig = false)]
    static extern void MFCreateWaveFormatExFromMFMediaType(IntPtr type, out IntPtr wave, out int size, int flags);
    [DllImport("ole32.dll")]
    static extern int PropVariantClear(ref Variant value);

    [StructLayout(LayoutKind.Sequential, Pack = 2)]
    struct WaveFormat
    {
        public ushort Tag, Channels;
        public int Rate, BytesPerSecond;
        public ushort Alignment, Bits, Extra;
    }

    [StructLayout(LayoutKind.Explicit, Size = 24)]
    struct Variant
    {
        [FieldOffset(0)] public ushort Type;
        [FieldOffset(8)] public long Duration;
    }

    // Unused COM methods reserve their slots in the Windows SDK vtables.
    [ComImport, Guid("70AE66F2-C809-4E4F-8915-BDCB406B7993"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IReader
    {
        void GetStreamSelection();
        void SetStreamSelection(int stream, bool selected);
        void GetNativeMediaType();
        void GetCurrentMediaType(int stream, out IntPtr type);
        void SetCurrentMediaType(int stream, IntPtr reserved, IntPtr type);
        void SetCurrentPosition();
        void ReadSample(int stream, int control, out int actual, out int flags, out long time, out ISample sample);
        void Flush();
        void GetServiceForStream();
        [PreserveSig] int GetPresentationAttribute(int stream, ref Guid key, out Variant value);
    }

    [ComImport, Guid("C40A00F2-B93A-4D80-AE8C-5A1C634F58E4"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface ISample
    {
        // IMFAttributes
        void GetItem(); void GetItemType(); void CompareItem(); void Compare();
        void GetUINT32(); void GetUINT64(); void GetDouble(); void GetGUID();
        void GetStringLength(); void GetString(); void GetAllocatedString();
        void GetBlobSize(); void GetBlob(); void GetAllocatedBlob(); void GetUnknown();
        void SetItem(); void DeleteItem(); void DeleteAllItems(); void SetUINT32();
        void SetUINT64(); void SetDouble(); void SetGUID(); void SetString();
        void SetBlob(); void SetUnknown(); void LockStore(); void UnlockStore();
        void GetCount(); void GetItemByIndex(); void CopyAllItems();
        // IMFSample
        void GetSampleFlags(); void SetSampleFlags(); void GetSampleTime(); void SetSampleTime();
        void GetSampleDuration(); void SetSampleDuration(); void GetBufferCount(); void GetBufferByIndex();
        void ConvertToContiguousBuffer(out IBuffer buffer);
    }

    [ComImport, Guid("045FA593-8799-42B8-BC8D-8968C6453507"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IBuffer
    {
        void Lock(out IntPtr data, out int capacity, out int length);
        void Unlock();
    }

    static long Duration(IReader reader)
    {
        var key = new Guid("6C990D33-BB8E-477A-8598-0D5D96FCD88A"); // MF_PD_DURATION
        Variant value;
        if (reader.GetPresentationAttribute(MediaSource, ref key, out value) < 0) return 0;
        try { return value.Type == 21 && value.Duration > 0 ? value.Duration / 10000 : 0; }
        finally { PropVariantClear(ref value); }
    }

    static void SelectAudio(IReader reader)
    {
        reader.SetStreamSelection(AllStreams, false);
        reader.SetStreamSelection(FirstAudio, true);
        var pcm = new WaveFormat {
            Tag = 1, Channels = 1, Rate = 16000, BytesPerSecond = 32000, Alignment = 2, Bits = 16
        };
        IntPtr type;
        MFCreateMediaType(out type);
        try
        {
            MFInitMediaTypeFromWaveFormatEx(type, ref pcm, Marshal.SizeOf(pcm));
            reader.SetCurrentMediaType(FirstAudio, IntPtr.Zero, type);
        }
        finally { Marshal.Release(type); }
    }

    // AAC can announce its final format on the first sample. Never forward
    // changed channel counts or sample rates under the original PCM contract.
    static bool StillPcm(IReader reader)
    {
        IntPtr type;
        reader.GetCurrentMediaType(FirstAudio, out type);
        try
        {
            int size;
            IntPtr wave;
            MFCreateWaveFormatExFromMFMediaType(type, out wave, out size, 0);
            try
            {
                if (size < Marshal.SizeOf(typeof(WaveFormat))) return false;
                var pcm = (WaveFormat)Marshal.PtrToStructure(wave, typeof(WaveFormat));
                return pcm.Tag == 1 && pcm.Channels == 1 && pcm.Bits == 16 && pcm.Rate == 16000;
            }
            finally { Marshal.FreeCoTaskMem(wave); }
        }
        finally { Marshal.Release(type); }
    }

    static int CopySample(ISample sample, Stream output, byte[] chunk)
    {
        IBuffer buffer;
        sample.ConvertToContiguousBuffer(out buffer);
        try
        {
            IntPtr data;
            int capacity, length;
            buffer.Lock(out data, out capacity, out length);
            try
            {
                if (length < 0 || length > capacity || (length & 1) != 0) throw new InvalidDataException();
                for (int offset = 0; offset < length;)
                {
                    int count = Math.Min(chunk.Length, length - offset);
                    Marshal.Copy(IntPtr.Add(data, offset), chunk, 0, count);
                    output.Write(chunk, 0, count);
                    offset += count;
                }
                return length;
            }
            finally { buffer.Unlock(); }
        }
        finally { Marshal.ReleaseComObject(buffer); }
    }

    static int Decode(IReader reader)
    {
        SelectAudio(reader);
        var chunk = new byte[32768];
        long duration = Duration(reader);
        long written = 0;
        using (var output = Console.OpenStandardOutput())
        {
            output.Write(BitConverter.GetBytes(duration), 0, 8);
            while (true)
            {
                ISample sample;
                int actual, flags;
                long time;
                reader.ReadSample(FirstAudio, 0, out actual, out flags, out time, out sample);
                try
                {
                    if ((flags & Error) != 0 || ((flags & FormatChanged) != 0 && !StillPcm(reader))) return 3;
                    if (sample != null)
                    {
                        // Preserve gaps reported by the source (for example a delayed audio track).
                        // A frame is 625 clock ticks at 16 kHz. Ignore ordinary codec jitter.
                        long start = time / 625 * 2;
                        if (start > written + 3200 && start <= duration * 32)
                        {
                            Array.Clear(chunk, 0, chunk.Length);
                            while (written < start)
                            {
                                int count = (int)Math.Min(start - written, chunk.Length);
                                output.Write(chunk, 0, count);
                                written += count;
                            }
                        }
                        written += CopySample(sample, output, chunk);
                    }
                    if ((flags & EndOfStream) != 0) return written > 0 ? 0 : 2;
                }
                finally { if (sample != null) Marshal.ReleaseComObject(sample); }
            }
        }
    }

    static int Read(string file)
    {
        IntPtr stream;
        MFCreateFile(1, 0, 0, file, out stream); // MF_ACCESSMODE_READ, MF_OPENMODE_FAIL_IF_NOT_EXIST
        try
        {
            IReader reader;
            MFCreateSourceReaderFromByteStream(stream, IntPtr.Zero, out reader);
            try { return Decode(reader); }
            finally { Marshal.ReleaseComObject(reader); }
        }
        finally { Marshal.Release(stream); }
    }

    static bool IsLocal(string file)
    {
        if (new DriveInfo(file).DriveType == DriveType.Network) return false;
        // Check from the drive down so a local junction cannot lead onto a share.
        int index = 3;
        while (true)
        {
            index = file.IndexOf('\\', index);
            string item = index < 0 ? file : file.Substring(0, index);
            if ((File.GetAttributes(item) & (FileAttributes.Offline | FileAttributes.ReparsePoint)) != 0) return false;
            if (index < 0) return File.Exists(file);
            index++;
        }
    }

    static int Main(string[] args)
    {
        try
        {
            if (args.Length != 1 || args[0].Length < 4 || args[0][1] != ':' || args[0][2] != '\\') return 3;
            var file = Path.GetFullPath(args[0]);
            if (!IsLocal(file)) return 5;
            MFStartup(0x20070, 1); // MF_VERSION, MFSTARTUP_NOSOCKET
            try { return Read(file); }
            finally { MFShutdown(); }
        }
        catch (COMException ex) { return ex.ErrorCode == InvalidStream ? 2 : 3; }
        catch (ArgumentException) { return 3; }
        catch (IOException) { return 3; }
        catch (UnauthorizedAccessException) { return 3; }
        catch (DllNotFoundException) { return 6; }
        catch (Exception) { return 4; }
    }
}
