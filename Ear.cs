using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;

/// What is heard at one moment. Levels are in decibels, `Pitch` is a MIDI note, hits are how suddenly a band grew.
class Heard { public double Loud, Voice, Pitch, HitLow, HitMid; /* Sixteen bands from 40 to 12000 Hz, each as much wider as it is higher. */ public double[] Bars; }

/// Listens to what this computer plays (never to a microphone), and measures it thirty times a second.
/// Hears everything but this program itself. Sound is measured in memory and never kept.
class Ear
{
    const int Rate = 48000, Hop = 1600, Long = 4096, Short = 1024;
    int pid;
    /// Called with each measure, on the listening thread; not in silence.
    public Action<Heard> Each;
    /// Gets every sample too, to tell a voice and a guitar.
    public Judge Judge;

    public Ear() { var t = new Thread(Run) { IsBackground = true, Name = "ear" }; t.SetApartmentState(ApartmentState.MTA); t.Start(); }
    public void Listen(int program) => Volatile.Write(ref pid, program);

    void Run()
    {
        while (true)
        {
            int p = Volatile.Read(ref pid); if (p != 0) try { Hear(p); } catch (Exception x) when (x is COMException || x is TimeoutException || x is InvalidCastException) { Debug.WriteLine(x); }
            Thread.Sleep(p == 0 ? 200 : 1000); // speakers that were unplugged are looked for again
        }
    }

    void Hear(int p)
    {
        var client = Open(p); var format = new Format { Tag = 3, Channels = 2, Rate = Rate, BytesPerSecond = Rate * 8, Block = 8, Bits = 32 };
        using (var ready = new AutoResetEvent(false))
        try
        {
            Check(client.Initialize(0, 0x20000 | 0x40000 | unchecked((int)0x80000000), 2000000, 0, ref format, IntPtr.Zero));
            Check(client.SetEventHandle(ready.SafeWaitHandle.DangerousGetHandle()));
            var id = typeof(ICapture).GUID; Check(client.GetService(ref id, out object service)); var capture = (ICapture)service; Check(client.Start());
            var mid = new float[Long]; var side = new float[Long]; var raw = new float[0]; int at = 0, fresh = 0, still = 0;
            while (Volatile.Read(ref pid) == p)
            {
                // No packets come while nothing plays. What was heard before a rest says nothing of what comes after it.
                if (!ready.WaitOne(300)) { if (++still == 4) Judge?.Forget(); Check(capture.GetNextPacketSize(out _)); continue; }
                still = 0;
                while (Volatile.Read(ref pid) == p)
                {
                    // An error here means that the speakers changed: it is all begun anew.
                    Check(capture.GetNextPacketSize(out int size)); if (size == 0) break;
                    Check(capture.GetBuffer(out IntPtr data, out int frames, out int flags, IntPtr.Zero, IntPtr.Zero));
                    if (raw.Length < frames * 2) raw = new float[frames * 2];
                    if ((flags & 2) != 0) Array.Clear(raw, 0, frames * 2); else Marshal.Copy(data, raw, 0, frames * 2);
                    Check(capture.ReleaseBuffer(frames));
                    for (int i = 0; i < frames; i++)
                    {
                        mid[at] = (raw[i * 2] + raw[i * 2 + 1]) / 2; side[at] = (raw[i * 2] - raw[i * 2 + 1]) / 2; Judge?.Take(mid[at]); at = (at + 1) % Long;
                        if (++fresh == Hop) { fresh = 0; var h = Measure(mid, side, at); if (h != null) Each?.Invoke(h); }
                    }
                }
            }
        }
        finally { Judge?.Forget(); client.Stop(); Marshal.ReleaseComObject(client); }
    }

    readonly double[] re = new double[Long], im = new double[Long], m = new double[Long / 2], s = new double[Long / 2], v = new double[Long / 2], was = new double[Short / 2];
    /// One measure over the last samples, which end just before `end` in the rings. Null in silence.
    internal Heard Measure(float[] mid, float[] side, int end)
    {
        // Two real signals in one transform: mid as the real part, side as the imaginary one.
        double peak = 0;
        for (int i = 0; i < Long; i++) { double w = 0.5 - 0.5 * Math.Cos(2 * Math.PI * i / Long); int k = (end + i) % Long; re[i] = mid[k] * w; im[i] = side[k] * w; peak = Math.Max(peak, Math.Abs(mid[k])); }
        if (peak < 1e-6) return null;
        Transform(re, im, Long);
        for (int i = 1; i < Long / 2; i++)
        {
            double a = re[i], b = im[i], c = re[Long - i], d = im[Long - i];
            m[i] = Math.Sqrt((a + c) * (a + c) + (b - d) * (b - d)) / 2; s[i] = Math.Sqrt((b + d) * (b + d) + (c - a) * (c - a)) / 2; v[i] = Math.Sqrt(Math.Max(0, m[i] - s[i]));
        }
        double Band(double[] x, int from, int to) { double sum = 1e-18; for (int i = Bin(from); i < Bin(to); i++) sum += x[i] * x[i]; return sum; }
        var h = new Heard { Loud = Db(Band(m, 40, 12000) + Band(s, 40, 12000)), Voice = Db(Band(m, 250, 3500) + Band(s, 250, 3500)) };
        h.Bars = new double[16]; for (int i = 0; i < 16; i++) { int a = (int)(40 * Math.Pow(300, i / 16.0)), b = (int)(40 * Math.Pow(300, (i + 1) / 16.0)); h.Bars[i] = Db(Band(m, a, Math.Max(b, a + 24))); }
        // The note in the middle of the stage: the one whose overtones hold the most.
        double best = 0, note = 0;
        for (double n = 45; n < 81; n += 0.2)
        {
            double f = 440 * Math.Pow(2, (n - 69) / 12) * Long / Rate, sum = 0;
            for (int k = 1; k <= 8; k++) { int b = (int)Math.Round(f * k); sum += (Math.Max(v[b], Math.Max(v[b - 1], v[b + 1]) * 0.8)) * Math.Pow(0.86, k - 1); }
            if (sum > best) { best = sum; note = n; }
        }
        h.Pitch = note;
        // Hits come from a short window, so that they are on time.
        for (int i = 0; i < Short; i++) { int k = (end + Long - Short + i) % Long; re[i] = mid[k] * (0.5 - 0.5 * Math.Cos(2 * Math.PI * i / Short)); im[i] = 0; }
        Transform(re, im, Short);
        double Hit(int from, int to) { double grown = 0, sum = 1e-9; for (int i = Math.Max(1, from * Short / Rate); i <= to * Short / Rate; i++) { double x = Math.Sqrt(Math.Sqrt(re[i] * re[i] + im[i] * im[i])); grown += Math.Max(0, x - was[i]); sum += x + was[i]; } return grown / sum; }
        h.HitLow = Hit(40, 180); h.HitMid = Hit(250, 3000);
        for (int i = 0; i < Short / 2; i++) was[i] = Math.Sqrt(Math.Sqrt(re[i] * re[i] + im[i] * im[i]));
        return h;
    }
    static int Bin(int hertz) => hertz * Long / Rate;
    static double Db(double power) => 10 * Math.Log10(power);

    internal static void Transform(double[] re, double[] im, int n)
    {
        for (int i = 1, j = 0; i < n; i++) { int bit = n >> 1; for (; (j & bit) != 0; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { (re[i], re[j]) = (re[j], re[i]); (im[i], im[j]) = (im[j], im[i]); } }
        for (int len = 2; len <= n; len <<= 1)
        {
            double a = -2 * Math.PI / len, wr = Math.Cos(a), wi = Math.Sin(a);
            for (int i = 0; i < n; i += len) { double cr = 1, ci = 0; for (int k = i; k < i + len / 2; k++) { int q = k + len / 2; double xr = re[q] * cr - im[q] * ci, xi = re[q] * ci + im[q] * cr; re[q] = re[k] - xr; im[q] = im[k] - xi; re[k] += xr; im[k] += xi; (cr, ci) = (cr * wr - ci * wi, cr * wi + ci * wr); } }
        }
    }

    static void Check(int result) => Marshal.ThrowExceptionForHR(result);
    static IAudioClient Open(int pid)
    {
        IntPtr about = Marshal.AllocHGlobal(12), box = Marshal.AllocHGlobal(24);
        try
        {
            Marshal.WriteInt32(about, 0, 1); Marshal.WriteInt32(about, 4, pid); Marshal.WriteInt32(about, 8, 1);
            for (int i = 0; i < 24; i += 8) Marshal.WriteInt64(box, i, 0); Marshal.WriteInt16(box, 0, 65); Marshal.WriteInt32(box, 8, 12); Marshal.WriteIntPtr(box, 16, about); // a blob
            var id = typeof(IAudioClient).GUID; var done = new Done();
            Check(ActivateAudioInterfaceAsync(@"VAD\Process_Loopback", ref id, box, done, out var going));
            if (!done.Event.WaitOne(3000)) throw new TimeoutException();
            Check(going.GetActivateResult(out int result, out object client)); Check(result); return (IAudioClient)client;
        }
        finally { Marshal.FreeHGlobal(box); Marshal.FreeHGlobal(about); }
    }

    [StructLayout(LayoutKind.Sequential, Pack = 2)] struct Format { public short Tag, Channels; public int Rate, BytesPerSecond; public short Block, Bits, Extra; }
    [DllImport("Mmdevapi.dll", CharSet = CharSet.Unicode)] static extern int ActivateAudioInterfaceAsync(string device, ref Guid id, IntPtr about, IDone done, out IGoing going);
    [ComVisible(true)] class Done : IDone, IAgile { public readonly ManualResetEvent Event = new ManualResetEvent(false); public int ActivateCompleted(IGoing going) { Event.Set(); return 0; } }
    [ComImport, Guid("94ea2b94-e9cc-49e0-c0ff-ee64ca8f5b90"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IAgile { }
    [ComImport, Guid("41D949AB-9862-444A-80F6-C261334DA5EB"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IDone { [PreserveSig] int ActivateCompleted(IGoing going); }
    [ComImport, Guid("72A22D78-CDE4-431D-B8CC-843A71199B6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IGoing { [PreserveSig] int GetActivateResult(out int result, [MarshalAs(UnmanagedType.IUnknown)] out object found); }
    // The unnamed slots only keep the later methods at their places.
    [ComImport, Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioClient { [PreserveSig] int Initialize(int mode, int flags, long buffer, long period, ref Format format, IntPtr session); [PreserveSig] int GetBufferSize(out int frames); void C(); [PreserveSig] int GetCurrentPadding(out int frames); void E(); void F(); void G(); [PreserveSig] int Start(); [PreserveSig] int Stop(); void J(); [PreserveSig] int SetEventHandle(IntPtr ready); [PreserveSig] int GetService(ref Guid id, [MarshalAs(UnmanagedType.IUnknown)] out object service); }
    [ComImport, Guid("C8ADBD64-E71E-48a0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface ICapture { [PreserveSig] int GetBuffer(out IntPtr data, out int frames, out int flags, IntPtr position, IntPtr time); [PreserveSig] int ReleaseBuffer(int frames); [PreserveSig] int GetNextPacketSize(out int frames); }
}
