using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Web.Script.Serialization;

// One local GGUF transcription per process. Keep this beside transcribe.dll
// to isolate its ggml plugins from whisper.cpp's different ggml build.
static class Transcribe
{
    const string Lib = "transcribe.dll";
    const int Cpu = 1, Vulkan = 3;
    enum Timestamps { None = 0, Segment = 2, Word = 3 }

    // transcribe.cpp 0.6.0, include/transcribe.h, Windows x64. Native
    // initializers fill the remaining fields and the leading struct_size.
    [StructLayout(LayoutKind.Explicit, Size = 24)]
    struct Backends { [FieldOffset(16)] public uint Allowed; }
    [StructLayout(LayoutKind.Explicit, Size = 32)]
    struct Load { [FieldOffset(8)] public int Backend; }
    [StructLayout(LayoutKind.Explicit, Size = 112)]
    struct Run
    {
        [FieldOffset(12)] public Timestamps Timing;
        [FieldOffset(32)] public IntPtr Language;
    }
    [StructLayout(LayoutKind.Explicit, Size = 48)]
    struct Word
    {
        [FieldOffset(8)] public long Start;
        [FieldOffset(16)] public long End;
        [FieldOffset(40)] public IntPtr Text;
    }
    [StructLayout(LayoutKind.Explicit, Size = 56)]
    struct Segment
    {
        [FieldOffset(8)] public long Start;
        [FieldOffset(16)] public long End;
        [FieldOffset(40)] public IntPtr Text;
    }

    [DllImport(Lib)] static extern IntPtr transcribe_version();
    [DllImport(Lib)] static extern void transcribe_log_set(IntPtr callback, IntPtr data);
    [DllImport(Lib)] static extern void transcribe_backend_init_params_init(out Backends p);
    [DllImport(Lib)] static extern int transcribe_init_backends_ex(ref Backends p);
    [DllImport(Lib)] static extern void transcribe_model_load_params_init(out Load p);
    [DllImport(Lib)] static extern int transcribe_open(byte[] path, ref Load p, IntPtr options, out IntPtr session);
    [DllImport(Lib)] static extern void transcribe_session_free(IntPtr session);
    [DllImport(Lib)] static extern IntPtr transcribe_get_model(IntPtr session);
    [DllImport(Lib)] static extern IntPtr transcribe_model_backend(IntPtr model);
    [DllImport(Lib)] static extern void transcribe_run_params_init(out Run p);
    [DllImport(Lib)] static extern int transcribe_run(IntPtr session, float[] pcm, int length, ref Run p);
    [DllImport(Lib)] static extern IntPtr transcribe_full_text(IntPtr session);
    [DllImport(Lib)] static extern int transcribe_n_words(IntPtr session);
    [DllImport(Lib)] static extern int transcribe_n_segments(IntPtr session);
    [DllImport(Lib)] static extern void transcribe_word_init(out Word word);
    [DllImport(Lib)] static extern void transcribe_segment_init(out Segment segment);
    [DllImport(Lib)] static extern int transcribe_get_word(IntPtr session, int index, ref Word word);
    [DllImport(Lib)] static extern int transcribe_get_segment(IntPtr session, int index, ref Segment segment);

    static string Utf8(IntPtr pointer)
    {
        int size = 0;
        while (Marshal.ReadByte(pointer, size) != 0) size++;
        byte[] bytes = new byte[size];
        Marshal.Copy(pointer, bytes, 0, size);
        return Encoding.UTF8.GetString(bytes).Trim();
    }

    // Only the canonical 44-byte WAV header written by encodeWav is accepted.
    static float[] ReadAudio()
    {
        using (var input = new BinaryReader(Console.OpenStandardInput()))
        {
            byte[] header = input.ReadBytes(44);
            int bytes = BitConverter.ToInt32(header, 40);
            if (Encoding.ASCII.GetString(header, 0, 4) != "RIFF" ||
                BitConverter.ToInt32(header, 4) != bytes + 36 ||
                Encoding.ASCII.GetString(header, 8, 8) != "WAVEfmt " ||
                BitConverter.ToInt32(header, 16) != 16 ||
                BitConverter.ToInt16(header, 20) != 1 || BitConverter.ToInt16(header, 22) != 1 ||
                BitConverter.ToInt32(header, 24) != 16000 || BitConverter.ToInt16(header, 34) != 16 ||
                Encoding.ASCII.GetString(header, 36, 4) != "data" || bytes <= 0 || bytes % 2 != 0)
                throw new InvalidDataException();

            byte[] data = input.ReadBytes(bytes);
            if (data.Length != bytes) throw new EndOfStreamException();
            float[] samples = new float[bytes / 2];
            for (int i = 0; i < samples.Length; i++)
                samples[i] = BitConverter.ToInt16(data, i * 2) / 32768f;
            return samples;
        }
    }

    static void Check(int status)
    {
        if (status != 0) throw new InvalidOperationException();
    }

    static List<object> Cues(IntPtr session, Timestamps timing)
    {
        var cues = new List<object>();
        // The WORD accessor groups Parakeet SentencePiece tokens.
        // A point timestamp can be a real word.
        if (timing == Timestamps.Word)
        {
            int count = transcribe_n_words(session);
            Word word;
            transcribe_word_init(out word);
            for (int i = 0; i < count; i++)
            {
                Check(transcribe_get_word(session, i, ref word));
                string text = Utf8(word.Text);
                if (text.Length > 0) cues.Add(new { startMs = word.Start, endMs = word.End, text });
            }
        }
        else if (timing == Timestamps.Segment)
        {
            int count = transcribe_n_segments(session);
            Segment segment;
            transcribe_segment_init(out segment);
            for (int i = 0; i < count; i++)
            {
                Check(transcribe_get_segment(session, i, ref segment));
                string text = Utf8(segment.Text);
                if (text.Length > 0) cues.Add(new { startMs = segment.Start, endMs = segment.End, text });
            }
        }
        return cues;
    }

    static int Main(string[] args)
    {
        try
        {
            if (args.Length != 4 || (args[3] != "cpu" && args[3] != "gpu")) return 1;
            Timestamps timing;
            switch (args[2])
            {
                case "text": timing = Timestamps.None; break;
                case "segments": timing = Timestamps.Segment; break;
                case "words": timing = Timestamps.Word; break;
                default: return 1;
            }

            float[] samples = ReadAudio();
            if (Utf8(transcribe_version()) != "0.6.0") return 1;
            transcribe_log_set(IntPtr.Zero, IntPtr.Zero);
            // A CPU retry must never load a faulty GPU driver.
            bool gpu = args[3] == "gpu";
            Backends backends;
            transcribe_backend_init_params_init(out backends);
            backends.Allowed = gpu ? 1u | 4u : 1u;
            Check(transcribe_init_backends_ex(ref backends));
            Load load;
            transcribe_model_load_params_init(out load);
            load.Backend = gpu ? Vulkan : Cpu;
            IntPtr session;
            Check(transcribe_open(Encoding.UTF8.GetBytes(args[0] + "\0"), ref load, IntPtr.Zero, out session));
            IntPtr language = IntPtr.Zero;
            try
            {
                Run run;
                transcribe_run_params_init(out run);
                if (args[1] != "auto") language = Marshal.StringToHGlobalAnsi(args[1]);
                run.Language = language;
                run.Timing = timing;
                Check(transcribe_run(session, samples, samples.Length, ref run));
                string device = Utf8(transcribe_model_backend(transcribe_get_model(session)));
                string backend = device.StartsWith("Vulkan", StringComparison.OrdinalIgnoreCase) ? "gpu" : "cpu";
                string text = Utf8(transcribe_full_text(session));
                var cues = Cues(session, timing);
                if (timing != Timestamps.None && text.Length > 0 && cues.Count == 0) return 1;
                string json = new JavaScriptSerializer().Serialize(new { text, backend, cues });
                byte[] bytes = Encoding.UTF8.GetBytes(json);
                Console.OpenStandardOutput().Write(bytes, 0, bytes.Length);
                return 0;
            }
            finally
            {
                Marshal.FreeHGlobal(language);
                transcribe_session_free(session);
            }
        }
        catch (Exception) { return 1; } // Never print audio, transcripts or paths on failure.
    }
}
