using System;
using System.Diagnostics;
using System.IO;
using System.Security.Cryptography;

// The main process provides the digest from the signed release, never from the cache.
static class ApplyUpdate
{
    static int Main(string[] args)
    {
        int parent;
        if (args.Length != 3 || !Int32.TryParse(args[2], out parent) || parent <= 0) return 1;
        try
        {
            var file = Path.GetFullPath(args[0]);
            // Deny writes and replacement from the final hash through process creation.
            using (var stream = File.Open(file, FileMode.Open, FileAccess.Read, FileShare.Read))
            using (var sha = SHA256.Create())
            {
                var digest = BitConverter.ToString(sha.ComputeHash(stream)).Replace("-", "").ToLowerInvariant();
                if (digest != args[1]) return 2;
                var info = new ProcessStartInfo(file, "/S /UPDATE=" + parent);
                info.UseShellExecute = false;
                info.WorkingDirectory = Path.GetDirectoryName(file);
                using (Process installer = Process.Start(info)) return installer == null ? 3 : 0;
            }
        }
        catch (Exception) { return 3; }
    }
}
