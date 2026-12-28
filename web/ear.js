// What is heard thirty times a second, as a player notices it: each stroke, how open the voice is, how long a note is held, and the pace.
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, mean = l => l.reduce((a, b) => a + b, 0) / l.length
const DT = 1 / 30, SPAN = 240

export class Ear {
  constructor() { Object.assign(this, { t: 0, n: 0, usual: null, near: 0, bright: -20, still: 0, was: 0, sings: false, even: null, ripple: 1.2, open: 0, tuned: 0, drawn: 0, tail: 0, strokes: 0, stroke: -9, force: 0, hits: [], period: 0, lost: 0, beatAt: 0, full: 0.4 }) }
  /** After a rest another song may begin, as loud and as fast as it likes. */
  forget() { this.usual = this.even = null; this.n = 0; this.hits = []; this.period = 0; this.lost = 0; this.sings = false; this.drawn = 0; this.full = 0.4 }
  /** `m` is loudness, that of the voice's range, the note, how suddenly the low and the middle grew, then sixteen bands from low to high; all but the last two of the five in decibels or half tones. */
  hear(m) {
    const [loud, voice, pitch, kick, pluck] = m, k = Math.max(1 / 750, 1 / ++this.n); this.t += DT
    // A song's quiet first seconds must not pass for its usual loudness.
    if (!this.usual || loud > this.usual.loud + 9) { this.usual = { loud, voice, kick, pluck }; this.near = voice; this.n = 30 }
    const u = this.usual; if (loud > u.loud - 14) { u.loud = lerp(u.loud, loud, k); u.voice = lerp(u.voice, voice, k); u.kick = lerp(u.kick, kick, k); u.pluck = lerp(u.pluck, pluck, k) }
    else if (loud > -60) { const s = 1 / 300; u.loud = lerp(u.loud, loud, s); u.voice = lerp(u.voice, voice, s); u.kick = lerp(u.kick, kick, s); u.pluck = lerp(u.pluck, pluck, s) } // a song that stays quiet after a loud one gets a measure of its own
    if (pluck > u.pluck * 1.25 + 0.015 && this.t - this.stroke > 0.12) { this.strokes++; this.stroke = this.t; this.force = clamp(pluck / (u.pluck * 3)) }
    // A voice lifts the middle of the sound above the song's usual, fills the range over the bass, and never keeps a pitch as still as a string does. Whether it is a voice at all is told by the model, once a second.
    this.near = lerp(this.near, voice, 0.045); this.bright = lerp(this.bright, mean(m.slice(12, 17)) - mean(m.slice(8, 11)), 0.03); this.still = lerp(this.still, Math.abs(pitch - this.was) < 0.12 ? 1 : 0, 0.03); this.was = pitch
    this.sings = this.near - u.voice + clamp(0.7 * (this.bright + 11), -4, 2) - 3 * this.still + 1 > (this.sings ? -3 : -1)
    // The mouth: how far the voice's range stands above or below its middle of the last half second, which is where the syllables are.
    const v = mean(m.slice(12, 17)); this.even = lerp(this.even ?? v, v, 0.06); this.ripple = lerp(this.ripple, Math.abs(v - this.even), 0.02)
    const open = this.sings ? clamp(0.5 + (v - this.even) / (Math.max(1.2, this.ripple) * 3)) : 0; this.open = lerp(this.open, open, open > this.open ? 0.75 : 0.5)
    // A long note stays on one pitch, an octave aside, and no syllable cuts it; a few stray measures do not end it.
    const off = ((pitch - this.tuned) % 12 + 18) % 12 - 6
    if (this.sings && Math.abs(off) < 1.4 && v > this.even - Math.max(2.5, this.ripple * 1.6)) { this.drawn += DT; this.tail = 0; this.tuned += off * 0.08 } else if (!this.sings || ++this.tail > 4) { this.drawn = 0; this.tail = 0; this.tuned = pitch }
    this.full = lerp(this.full, clamp((this.near - u.voice + 5) / 8), 0.03) // how full the song is just now, against its usual
    this.hits.push(Math.max(0, kick - u.kick) * 1.5 + Math.max(0, pluck - u.pluck)); if (this.hits.length > SPAN) this.hits.shift()
    if (this.hits.length === SPAN && this.n % 15 === 0) this.pace()
  }
  /** The beat, in seconds: how far the last eight seconds have to be moved to fall on themselves. */
  pace() {
    const h = this.hits, m = mean(h); let best = 0, at = 0
    for (let lag = 11; lag < 31; lag++) { let s = 0; for (let i = lag; i < SPAN; i++) s += (h[i] - m) * (h[i - lag] - m); s /= SPAN - lag; if (s > best) { best = s; at = lag } }
    // Where no beat has been found for some seconds, the old one is over.
    if (!at) { if (++this.lost > 10) this.period = 0; return } this.lost = 0
    // Two neighbours tell where between the steps the top lies.
    const of = lag => { let s = 0; for (let i = lag; i < SPAN; i++) s += (h[i] - m) * (h[i - lag] - m); return s / (SPAN - lag) }, a = of(at - 1), c = of(at + 1), lag = at + clamp((a - c) / (2 * (a - 2 * best + c) || 1), -0.5, 0.5)
    this.period = this.period && Math.abs(lag * DT / this.period - 1) < 0.12 ? lerp(this.period, lag * DT, 0.3) : lag * DT
    // The beat falls where the hits of the last seconds lie one lag apart.
    let top = -1, back = 0; for (let o = 0; o < lag; o++) { let s = 0; for (let k = 0; k < 8; k++) s += h[Math.round(SPAN - 1 - o - k * lag)] ?? 0; if (s > top) { top = s; back = o } }
    this.beatAt = this.t - back * DT
  }
}
