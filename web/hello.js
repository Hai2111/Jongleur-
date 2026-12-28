import { p, ink, W, H, CENTER, X0, S } from './sheet.js'

// He is the ghost of an old stage. First the record player turns by itself and he shows, pale and afloat; then the lamp
// finds him and he comes to life; and before he asks for a song he tells who he is.
const HAUNT = 3, TALE = 2.4, END = 7.5, HOLD = 3.64
export const LONG = HAUNT + TALE + END


function ease(t, a, b) {
  const u = Math.max(0, Math.min(1, (t-a)/(b-a)))
  return u*u*(3-2*u)
}

const after = t => t-HAUNT < HOLD ? t-HAUNT : Math.max(HOLD, t-HAUNT-TALE)

export function greet(now, pose) {
  if (now >= LONG) return
  const t = after(now), back = ease(t, 6.6, END)
  const blend = (value, idle) => value*(1-back) + idle*back
  const haunt = .3*ease(now,.5,.9) - .16*ease(now,.9,1.05) + .12*ease(now,1.05,1.3) - .16*ease(now,2.6,2.9)
  const lamp = haunt*(1-ease(t,0,.3)) + .62*ease(t,.06,.42) - .37*ease(t,.42,.76) + .75*ease(t,.76,1.2)
  pose.fade = blend(ease(now,0,1.2), pose.fade)
  // How much of a ghost he is, how much of him shows, and how high he floats.
  pose.ghost = 1 - ease(t,.7,1.75)
  pose.shows = .62*ease(now,1.1,2.5) + .38*(1-pose.ghost)
  pose.float = (6 + .8*Math.sin(now*2.6))*(1-ease(t,.95,1.5)) - .9*(ease(t,1.42,1.54)-ease(t,1.54,1.85))
  pose.box = Math.max(pose.box, .8*(ease(now,.25,.7)-ease(t,.1,.6)))
  if (now > .7 && now < 2.7) pose.thump = Math.max(pose.thump, .5*Math.max(0,Math.sin(now*7)))
  pose.lamp = blend(lamp, pose.lamp)
  pose.light = blend(.94*lamp, pose.light)

  const wake = ease(t,1.2,1.49)
  const start = wake - ease(t,1.49,1.98)
  const glance = ease(t,4,4.32) - ease(t,4.32,4.78)
  const plead = ease(t,4.46,4.98) - ease(t,6.3,6.6)
  pose.plead = plead
  pose.brow = blend(.65 + 1.05*plead, pose.brow)
  const shy = ease(t,5.08,5.86)
  const flick = ease(t,5.68,5.8) - ease(t,5.8,6.06)
  const ears = -.65 + .94*wake + .43*start - .38*shy
  pose.ears[0] = blend(ears, pose.ears[0])
  pose.ears[1] = blend(ears + 1.1*flick, pose.ears[1])
  pose.nod = blend(3*(1-wake) - 1.2*start + 1.5*glance + .5*shy - 1.5*plead, pose.nod)
  pose.lids = blend(.87*ease(t,1.25,1.48) + .25*start - .2*glance + .16*plead, pose.lids)
  pose.look = blend(1.2*glance, pose.look)
  pose.yaw = blend(.43*glance, pose.yaw)
  pose.headTilt = blend(-.08*(1-wake) + .06*glance - .11*plead - .04*shy, pose.headTilt)
  pose.mask = blend(1-ease(t,1.49,2.16), pose.mask)
  pose.smile = blend(.6*ease(t,2.65,3.43) - .4*shy, pose.smile)
  pose.yawn = blend(0, pose.yawn)
  if (t < 7.3) pose.asleep = false

  const lift = ease(t,2.2,2.57)
  const stroke = ease(t,2.57,3.22)
  const rest = ease(t,3.22,3.64)
  const tap = ease(t,2.49,2.8) - ease(t,2.8,2.98)
  const foot = pose.legs[1]
  foot.y = blend(-3*tap, foot.y)
  foot.turn = blend(.29*tap, foot.turn)
  foot.knee = blend(1.4*tap, foot.knee)
  pose.strum = blend(1 - 5.5*lift + 9*stroke - 3.5*rest, pose.strum)
  pose.strumX = blend(-1.5*(lift-stroke) - .8*(stroke-rest), pose.strumX)
  pose.shoulder = blend(start + lift - stroke, pose.shoulder)
  pose.buzz = blend(.8*(ease(t,2.82,2.94)-ease(t,2.94,3.68)), pose.buzz)
  if (t >= 2.57 && t < 3.68) pose.downstroke = true
}

// One bit per ink pixel, with room below the baseline for descenders.
const font = {
  f: [7,8,8,30,8,8,8], e: [0,0,14,17,31,16,14], d: [1,1,15,17,17,17,15],
  m: [0,0,26,21,21,21,21], a: [0,0,14,1,15,17,15], g: [0,0,15,17,17,17,15,1,14],
  u: [0,0,17,17,17,17,15], i: [4,0,12,4,4,4,14], t: [8,8,30,8,8,9,6],
  r: [0,0,22,25,16,16,16], s: [0,0,15,16,14,1,30], o: [0,0,14,17,17,17,14],
  n: [0,0,30,17,17,17,17], p: [0,0,30,17,17,17,30,16,16], l: [12,4,4,4,4,4,14],
  w: [0,0,17,17,21,21,10], y: [0,0,17,17,17,17,15,1,14],
  h: [16,16,30,17,17,17,17], v: [0,0,17,17,17,10,4], ',': [0,0,0,0,0,0,8,8,16]
}
const rise = x => Math.floor(x/21)
const advance = c => c === ' ' || c === ',' ? 3 : c === 'i' ? 4 : 6
function write(lines) {
  const letters = []
  lines.forEach((line, row) => {
    let x = Math.round((83 - [...line].reduce((width,c) => width+advance(c),0))/2)
    for (const c of line) {
      if (c !== ' ') {
        const dots = []
        font[c].forEach((bits,y) => {
          const left = c === 'i' ? x-1 : x
          for (let i=0; i<5; i++) if (bits & (16 >> i)) dots.push((5+row*11+y-rise(x+2))*W + left+i)
        })
        letters.push(dots)
      }
      x += advance(c)
    }
  })
  return letters
}
const tale = write(['the show', 'is long over,', 'i never left']), wish = write(['will you', 'feed me with', 'a guitar song,', 'please'])

// Cache only opaque spans so the chipped corners leave the stage visible.
const filled = 1 << 24
const card = []
for (let y=-3; y<51; y++) {
  const row = new Uint32Array(82)
  for (let x=0; x<82; x++) {
    const v = y+rise(x)
    const chip = x < 3 ? 3-x : x > 77 ? x-77 : x === 12 || x === 13 ? 1 : 0
    if (v < chip || v >= 51) continue
    const edge = x < 2 || x >= 80 || v < chip+2 || v >= 49
    row[x] = filled | (edge ? ink : v >= 47 ? 0xad7045 : v === chip+2 ? 0xffe2a5 : 0xf0ca8a)
  }
  if (y === 6 || y === 7) row.fill(filled | 0xd8a86c, y === 6 ? 4 : 9, y === 6 ? 11 : 14)
  if (y === 40 || y === 39) row.fill(filled | 0xd8a86c, y === 40 ? 65 : 71, y === 40 ? 74 : 76)
  for (let x=0; x<82; x++) {
    if (!row[x]) continue
    const start = x
    while (row[x]) x++
    card.push({ offset: y*W+start, pixels: row.subarray(start,x) })
  }
}

export function sign(now) {
  const t = now-HAUNT, turn = HOLD+TALE
  if (t < 2.8 || now >= LONG) return
  // It goes down for a moment and comes back with the other side to the front.
  const sink = 1-ease(t,2.8,3.16) + ease(t,turn-.3,turn-.05) - ease(t,turn-.05,turn+.2) + ease(after(now),6.6,END)
  const origin = (147 + Math.round(57*sink))*W + (CENTER-X0)*S + 36
  for (const span of card) {
    if (origin+span.offset >= W*H) break
    p.base.set(span.pixels, origin+span.offset)
  }
  const second = t >= turn-.05, letters = second ? wish : tale
  const count = Math.min(letters.length, Math.floor((t-(second ? turn+.1 : 2.98))*20)+1)
  for (let i=0; i<count; i++) for (const d of letters[i]) if (origin+d < W*H) p.base[origin+d] = filled | ink
}

const without = new Uint32Array(W*H), empty = new Uint32Array(W*H)
/** Before he is drawn: keeps the stage as it stands without him. */
export function keep() { without.set(p.base) }
/** Runs `fn` on the stage without him. */
export function absent(fn) { const all = p.base; p.base = without; fn(); p.base = all }
/** Lays him over the finished picture `out` as a ghost: pale, half seen through, waving a little, and thinner towards his feet. `alone(to)` paints the stage without him. */
export function haunt(out, pose, time, alone) {
  const all = p.base, him = out.slice(); absent(() => alone(empty))
  const g = pose.ghost, a0 = pose.shows
  for (let y=0, i=0; y<H; y++) {
    const wave = Math.round(1.7*g*Math.sin(y*.11 + time*3.4)), thin = 1 - g*ease(y,118,172)
    for (let x=0; x<W; x++, i++) {
      const X = x+wave, j = i+wave
      if (X < 0 || X >= W || all[j] === without[j]) { out[i] = empty[i]; continue }
      const c = him[j], r = c&255, gr = c>>8&255, b = c>>16&255, l = .3*r+.55*gr+.15*b, k = .85*g, edge = all[j-W] ? 0 : 60*g
      const R = r+(l*.72+34-r)*k+edge*.6, G = gr+(l*.92+52-gr)*k+edge, B = b+(l*.98+82-b)*k+edge, a = Math.min(1,a0*thin+edge/300*a0)
      const u = empty[i], ua = (u>>>24)/255, o = a+ua*(1-a); if (o <= 0) { out[i] = 0; continue }
      const m = (v,q) => Math.min(255,Math.round((v*a + q*ua*(1-a))/o))
      out[i] = (Math.round(o*255)<<24 | m(B,u>>16&255)<<16 | m(G,u>>8&255)<<8 | m(R,u&255))>>>0
    }
  }
}
