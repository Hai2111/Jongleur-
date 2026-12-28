using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading;
using Windows.AI.MachineLearning;

/// Tells once a second how clearly somebody sings and how clearly a guitar is played: about -3 and above for one in front, -6 and below for none.
/// It asks mn04 of EfficientAT (Florian Schmid, MIT licence), which hears the last three seconds and knows 527 kinds of sound.
class Judge
{
    const int Rate = 32000, Fft = 1024, Long = 800, Hop = 320, Bands = 128;
    /// Where its list has singing, choir, rapping and vocal music; and guitar, electric and acoustic guitar.
    static readonly int[] Voices = { 27, 28, 36, 254 }, Guitars = { 140, 141, 143 };
    readonly Ring ring = new Ring(); readonly AutoResetEvent more = new AutoResetEvent(false); readonly Action<double, double> told; long done;

    public Judge(string model, Action<double, double> told) { this.told = told; new Thread(() => Run(model)) { IsBackground = true, Name = "judge", Priority = ThreadPriority.BelowNormal }.Start(); }
    /// One sample, 48000 times a second.
    public void Take(float v) { ring.Take(v); if (ring.Count - done >= Rate) { Interlocked.Add(ref done, Rate); more.Set(); } }

    volatile bool anew;
    /// Another song, or none: the last three seconds do not count any more.
    public void Forget() { ring.Clear(); anew = true; }

    void Run(string model) { while (true) { Hear(model); Thread.Sleep(5000); } }
    void Hear(string model)
    {
        try
        {
            using (var session = Start(model))
                for (var seen = new Seen(); ;)
                {
                    more.WaitOne(); if (anew) { anew = false; seen = new Seen(); } long end = Interlocked.Read(ref done); var sound = ring.Copy(3, end); double p = 0; foreach (var v in sound) p += v * v; if (p / sound.Length < 1e-9) continue;
                    var picture = Picture(sound, end, seen, out int moments); var bound = new LearningModelBinding(session); bound.Bind("picture", TensorFloat.CreateFromArray(new long[] { 1, 1, Bands, moments }, picture));
                    var said = ((TensorFloat)session.Evaluate(bound, "").Outputs["names"]).GetAsVectorView(); told(Voices.Max(i => (double)said[i]), Guitars.Max(i => (double)said[i]));
                }
        }
        // Without the model the cat never wakes, so it is tried again.
        catch (Exception x) when (x is COMException || x is IOException || x is UnauthorizedAccessException || x is ArgumentException) { Debug.WriteLine(x); }
    }

    /// The model on one thread. By itself it takes one for every core, and between two seconds these run in circles waiting for work, which costs more than the work does.
    internal static LearningModelSession Start(string file)
    {
        var how = new LearningModelSessionOptions(); if ((object)how is IThreads one) one.SetIntraOpNumThreadsOverride(1); if ((object)how is ISpinning rest) rest.SetIntraOpThreadSpinning(0);
        return new LearningModelSession(LearningModel.LoadFromFilePath(file), new LearningModelDevice(LearningModelDeviceKind.Cpu), how);
    }
    // From windows.ai.machinelearning.native.h.
    [ComImport, Guid("c71e953f-37b4-4564-8658-d8396866db0d"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IThreads { [PreserveSig] int SetIntraOpNumThreadsOverride(uint threads); }
    [ComImport, Guid("5da37a26-0526-414b-91e4-2a0fa3ddba40"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface ISpinning { [PreserveSig] int SetIntraOpThreadSpinning(byte allow); }


    /// The last three seconds of one signal, brought from 48000 samples a second to 32000: two for every three, the second of them half way between two of the old.
    class Ring
    {
        // `last` is written twice over, so that the newest always lie in one piece.
        const int Taps = 64; readonly float[] ring = new float[6 * Rate], last = new float[2 * Taps]; int at, tap, third; internal long Count;
        static readonly float[][] Way = { Slope(0), Slope(0.5) };
        static float[] Slope(double late)
        {
            var h = new float[Taps]; double sum = 0; for (int i = 0; i < Taps; i++) { double x = i - (Taps - 1) / 2.0 - late + 0.25, w = 0.5 + 0.5 * Math.Cos(2 * Math.PI * x / (Taps + 1)), a = 2 * 15400.0 / 48000 * x; h[i] = (float)((Math.Abs(a) < 1e-9 ? 1 : Math.Sin(Math.PI * a) / (Math.PI * a)) * w); sum += h[i]; }
            for (int i = 0; i < Taps; i++) h[i] /= (float)sum; return h;
        }
        public void Take(float v)
        {
            last[tap] = last[tap + Taps] = v; if (++tap == Taps) tap = 0; if (++third == 3) third = 0; if (third == 0) return;
            // After the first of three comes the one that falls on it, after the second the one half a step later.
            var h = Way[third - 1]; float sum = 0; for (int i = 0, from = tap; i < h.Length; i++) sum += last[from + i] * h[i]; lock (ring) { ring[at] = sum; at = (at + 1) % ring.Length; Count++; }
        }
        public void Clear() { lock (ring) Array.Clear(ring, 0, ring.Length); }
        /// Up to `seconds` that end at `end`, counted from the beginning; fewer while there have not been so many.
        public float[] Copy(int seconds, long end) { lock (ring) { var o = new float[Rate * (int)Math.Max(1, Math.Min(seconds, end / Rate))]; for (int i = 0; i < o.Length; i++) { long q = end - o.Length + i; o[i] = q < 0 ? 0 : ring[q % ring.Length]; } return o; } }
    }

    static readonly double[] Window = Enumerable.Range(0, Long).Select(i => 0.5 - 0.5 * Math.Cos(2 * Math.PI * i / (Long - 1))).ToArray();
    static readonly int[] From = new int[Bands], To = new int[Bands]; static readonly float[][] Banks = Mel();
    static float[][] Mel()
    {
        double M(double f) => 1127 * Math.Log(1 + f / 700); double step = M(15000) / (Bands + 1); var o = new float[Bands][];
        for (int b = 0; b < Bands; b++) { o[b] = new float[Fft / 2 + 1]; From[b] = Fft / 2; for (int i = 0; i < Fft / 2; i++) { double x = M(i * (double)Rate / Fft) / step - b; o[b][i] = (float)Math.Max(0, Math.Min(x, 2 - x)); if (o[b][i] > 0) { From[b] = Math.Min(From[b], i); To[b] = i + 1; } } }
        return o;
    }
    /// The strength of each band at each moment of the last three seconds of one signal: of a new second only what is new has to be worked out.
    internal class Seen { internal float[] Bands; internal long End; }
    /// What mn04 looks at: 128 bands, a hundred moments a second, brought to one loudness. `end` says where in the signal the sound ends.
    internal static float[] Picture(float[] sound, long end, Seen seen, out int moments)
    {
        int n = sound.Length - 1, all = moments = n / Hop + 1, step = Rate / Hop; var x = new double[n + Fft]; double p = 0; foreach (var v in sound) p += v * v; double gain = 0.1 / Math.Max(1e-6, Math.Sqrt(p / sound.Length)); gain *= gain;
        for (int i = 0; i < n; i++) x[i + Fft / 2] = sound[i + 1] - 0.97 * sound[i]; for (int i = 1; i <= Fft / 2; i++) { x[Fft / 2 - i] = x[Fft / 2 + i]; x[Fft / 2 + n - 1 + i] = x[Fft / 2 + n - 1 - i]; }
        var old = seen.Bands; var now = new float[Bands * all]; bool goes = old != null && old.Length == now.Length && seen.End + Rate == end;
        // The first two moments and the last of any stretch lean on its mirrored ends, so they are not carried over.
        var todo = Enumerable.Range(0, all).Where(t => !goes || t < 2 || t >= all - step - 1).ToArray(); if (goes) for (int t = 2; t < all - step - 1; t++) Array.Copy(old, (t + step) * Bands, now, t * Bands, Bands);
        double[] re = new double[Fft], im = new double[Fft], power = new double[Fft / 2], power2 = new double[Fft / 2]; int lead = (Fft - Long) / 2;
        // Two moments go through one transform.
        for (int q = 0; q < todo.Length; q += 2)
        {
            bool two = q + 1 < todo.Length; int t = todo[q] * Hop + lead, u = two ? todo[q + 1] * Hop + lead : 0; Array.Clear(re, 0, Fft); Array.Clear(im, 0, Fft); for (int i = 0; i < Long; i++) { re[lead + i] = x[t + i] * Window[i]; if (two) im[lead + i] = x[u + i] * Window[i]; }
            Transform(re, im); for (int i = 0; i < Fft / 2; i++) { power[i] = Power(re, im, i, Fft, false); power2[i] = two ? Power(re, im, i, Fft, true) : 0; }
            for (int s = 0; s < (two ? 2 : 1); s++) for (int b = 0; b < Bands; b++) { double sum = 0; var of = s == 0 ? power : power2; var bank = Banks[b]; for (int i = From[b]; i < To[b]; i++) sum += bank[i] * of[i]; now[todo[q + s] * Bands + b] = (float)sum; }
        }
        seen.Bands = now; seen.End = end; var o = new float[Bands * all]; for (int t = 0; t < all; t++) for (int b = 0; b < Bands; b++) o[b * all + t] = (float)((Math.Log(now[t * Bands + b] * gain + 1e-5) + 4.5) / 5); return o;
    }


    /// Turns two real signals at once, as the real and the imaginary part.
    internal static void Transform(double[] re, double[] im)
    {
        const int n = Fft; int half = n / 2;
        for (int i = 1, j = 0; i < n; i++) { int bit = half; for (; (j & bit) != 0; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { double x = re[i]; re[i] = re[j]; re[j] = x; x = im[i]; im[i] = im[j]; im[j] = x; } }
        for (int len = 2; len <= n; len <<= 1) { int h = len / 2, step = n / len; for (int i = 0; i < n; i += len) for (int k = 0, t = 0; k < h; k++, t += step) { int p = i + k, q = p + h; double c = Turn[2 * t], s = Turn[2 * t + 1], xr = re[q] * c - im[q] * s, xi = re[q] * s + im[q] * c; re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi; } }
    }
    static readonly double[] Turn = Turns(Fft);
    static double[] Turns(int n) { var w = new double[n]; for (int i = 0; i < n / 2; i++) { w[2 * i] = Math.Cos(-2 * Math.PI * i / n); w[2 * i + 1] = Math.Sin(-2 * Math.PI * i / n); } return w; }
    internal static double Power(double[] re, double[] im, int k, int n, bool second)
    {
        int j = (n - k) & (n - 1); double a = second ? im[k] + im[j] : re[k] + re[j], b = second ? re[j] - re[k] : im[k] - im[j]; return (a * a + b * b) / 4;
    }
}
