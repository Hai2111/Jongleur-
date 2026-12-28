// What is heard thirty times a second, as a player notices it: each stroke, how open the voice is, how long a note is held, and the pace.
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, mean = l => l.reduce((a, b) => a + b, 0) / l.length
const DT = 1 / 30
/** How far back, in measures, the hits are laid over themselves to find the beat, in how many ranges of the sound, and how fast what was found is forgotten: half of it in a quarter of a minute. */
const REACH = 250, RANGES = 6, FADE = 0.999
/** What a beat fits on, as multiples of itself, and how much each counts. What fits on three quarters or two thirds of it speaks against it. */
/** How much the beat found before is believed over a new one: at 0.04 it slipped seven times a minute, at 0.3 it is slow to put itself right. */
const HOLD = 0.2
const ON = [[0.5, 0.5], [1, 1], [2, 1], [3, 0.4], [4, 0.8], [8, 0.5], [4 / 3, -0.5], [2 / 3, -0.3]]

export class Ear {
  constructor() { Object.assign(this, { t: 0, n: 0, usual: null, near: 0, bright: -20, still: 0, was: 0, sings: false, even: null, ripple: 1.2, open: 0, tuned: 0, drawn: 0, tail: 0, strokes: 0, stroke: -9, force: 0, full: 0.4 }); this.anew() }
  /** No beat is known, and none was heard. */
  anew() { Object.assign(this, { hits: [], period: 0, beatAt: 0, laid: 0, doubts: 0, bars: null, even6: new Float64Array(RANGES), up: new Float64Array(RANGES), fits: Array.from({ length: RANGES }, () => new Float64Array(REACH)), rises: Array.from({ length: RANGES }, () => new Float32Array(REACH)) }) }
  /** After a rest another song may begin, as loud and as fast as it likes. */
  forget() { this.usual = this.even = null; this.n = 0; this.anew(); this.sings = false; this.drawn = 0; this.full = 0.4 }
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
    this.hits.push(Math.max(0, kick - u.kick) * 1.5 + Math.max(0, pluck - u.pluck)); if (this.hits.length > 400) this.hits.shift()
    const up = this.up; up[0] = kick; up[1] = pluck; up[2] = up[3] = up[4] = up[5] = 0; const first = !this.bars; this.bars ??= new Float64Array(16)
    for (let i = 0; i < 16; i++) { const b = Math.max(m[5 + i], loud - 45); if (!first) up[2 + (i >> 2)] += Math.max(0, b - this.bars[i]); this.bars[i] = b }
    this.lay(up); if (this.laid % 15 === 0 && this.laid > 120) this.pace()
  }
  /** Lays what just rose over what rose in the last eight seconds. Each range is kept for itself: a steady cymbal and a steady bass tell the same beat, added together they blur it. */
  lay(up) {
    const n = ++this.laid, at = n % REACH, turn = at + REACH
    for (let c = 0; c < RANGES; c++) {
      const own = this.rises[c], fit = this.fits[c], v = up[c] - (this.even6[c] = lerp(this.even6[c], up[c], Math.max(1 / 90, 1 / (n + 1)))); own[at] = v
      for (let L = 0; L <= at; L++) fit[L] = fit[L] * FADE + v * own[at - L]
      for (let L = at + 1; L < REACH; L++) fit[L] = fit[L] * FADE + v * own[turn - L]
    }
  }
  /** One song may follow another without a rest, and a song may change its pace. Where the hits of the last six seconds no longer fit the beat that was found, but plainly fit another, what was heard before is soon forgotten. */
  doubt() {
    const h = this.hits, end = h.length - 1; if (!this.period || end < 210) return
    const n = 180, from = end - n + 1; let mid = 0, own = 1e-9; for (let i = from; i <= end; i++) mid += h[i] / n
    for (let i = from; i <= end; i++) own += (h[i] - mid) ** 2
    const fit = L => { let s = 0; for (let i = from + L; i <= end; i++) s += (h[i] - mid) * (h[i - L] - mid); return s / own * n / (n - L) }
    const L = this.period / DT, near = Math.max(...[L, L * 2].flatMap(x => [fit(Math.floor(x)), fit(Math.ceil(x))])); let other = -1; for (let q = 12; q < 100; q += 2) other = Math.max(other, fit(q))
    this.doubts = near < 0.45 * other && other > 0.3 ? this.doubts + 1 : Math.max(0, this.doubts - 1)
    if (this.doubts > 2) for (const f of this.fits) for (let i = 0; i < REACH; i++) f[i] *= 0.3
  }
  /** The beat, in seconds: the spacing at which the hits heard so far fit best on one another, then where on it they fall. The same way as in Vườn Mèo, where it was measured on 58 songs. */
  pace() {
    const all = new Float64Array(REACH), [a, b, ...rest] = this.fits, own = 2.25 * a[0] + b[0] + 1e-9
    for (let L = 0; L < REACH; L++) { all[L] = (2.25 * a[L] + b[L]) / own / 3; for (const f of rest) all[L] += f[L] / (f[0] + 1e-9) / 6 }
    // Far spacings were laid over one another less often, so they count for more.
    const like = L => { const k = Math.floor(L), f = L - k; return k + 1 < REACH && this.laid > L + 40 ? (all[k] * (1 - f) + all[k + 1] * f) * (1 + Math.min(1, L / (this.laid - L))) : 0 }
    if (!this.hits.some(v => v > 0)) { this.period = 0; return } // nothing was struck at all
    this.doubt(); let best = 0, gap = 0
    for (let i = 0; i < 211; i++) {
      const L = 9 + i * 0.1; let sum = 0.3; for (const [k, w] of ON) sum += w * like(L * k); sum *= Math.exp(-0.5 * (Math.log2(L * DT / 0.55) / 0.8) ** 2)
      // Bands keep their pace: what was found stays unless something else is plainly better.
      if (this.period && Math.min(Math.abs(Math.log2(L * DT / this.period)), Math.abs(Math.log2(L * DT * 2 / this.period))) < 0.04) sum *= 1.08
      if (sum > best) { best = sum; gap = L }
    }
    if (!gap) return
    if (gap * DT < 0.428) gap *= 2 // above 140 beats a minute he plays to every second beat
    // The beat is looked for near where the last one leads, so that it does not slip to the off-beat.
    const h = this.hits, end = h.length - 1, due = this.period ? (this.t - this.beatAt) / DT : 0, at = i => { const k = Math.floor(i), f = i - k; return k < 0 || k >= end ? 0 : h[k] * (1 - f) + h[k + 1] * f }
    let top = -1, off = 0
    for (let p = 0; p < gap; p += 0.25) { let s = 0, g = 1; for (let i = end - p; i >= 0 && g > 0.1; i -= gap, g *= 0.85) s += g * Math.max(at(i), at(i - 1) * 0.6, at(i + 1) * 0.6); if (this.period) s *= 1 + HOLD * Math.cos((p - due) / gap * 2 * Math.PI); if (s > top) { top = s; off = p } }
    this.period = gap * DT; this.beatAt = this.t - off * DT
  }
}
