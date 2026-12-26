import { Pixels, W, H, mix } from './pixels.js'
import { Ear } from './ear.js'

const ear = new Ear(), p = new Pixels()
const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d')
const frame = ctx.createImageData(W, H), rgba = new Uint32Array(frame.data.buffer)
const { sin, cos, round, min, max, PI } = Math
// Everything below is laid out on a sheet of 160 by 100, of which the columns from 28 to 140 are shown, each unit two pixels wide: curves and thin lines gain by it.
const S = 2, X0 = 28, sheet = fn => p.grow(X0*S,0,S,fn), dot = (x,y,c) => p.rect(x,y,1,1,c), half = v => round(v*S)/S
const pose = { fret: 0 }
let time = 0, quiet = 0, stale = 3, stroke = 1, volume = 0, strength = 0, beat = 0
let sungFor = 9, playedFor = 9, drowsy = 0, gone = false, nap = 0, lamp = 1, plan = [], mood = 50, bored = false, soul = 0, hand = 0, aim = 5, buzz = 0, fret = 0, note = 9, fade = 0, lastMask = '', lastWidth = 0

// By loudness and pitch alone a guitar passes for a singer, so the mouth waits for the net: of clips with a voice it found 83 in 100, of those without 7.
// A guitar is heard better still: 96 in 100, and in none of those without. Nothing else wakes the cat.
const SUNG = -4.6, PLAYED = -3, HOLD = 4, DOZE = 6
// Nobody knows when he wakes: after 2 to 20 seconds of music, or, left waiting for ten minutes and fast asleep, after half a minute to two.
const FORGOTTEN = 600
function feed({ heard, level = 0, voice, guitar }) {
  if (voice > SUNG || guitar > PLAYED) {
    if (drowsy >= DOZE && !nap) nap = gone ? 30 + Math.random()*90 : 2 + Math.random()*18
    nap = max(0, nap-1) // told once a second
    if (!nap) {
      gone = false
      if (voice > SUNG) sungFor = 0
      if (guitar > PLAYED) playedFor = 0
    }
  }
  if (heard) {
    const count = ear.strokes
    ear.hear(heard)
    stale = heard[0] > -75 ? 0 : 3
    if (!stale && ear.strokes !== count && !resting() && !ear.period) strike(1, ear.force)
    level = max(level, 10 ** (heard[0] / 20))
  }
  if (level > .00018) {
    quiet = 0
    strength = min(1, Math.sqrt(level * 4))
  }
}

// Down and up over the beat, as most pop songs are strummed; 0 is a hand that passes over the strings.
const WAY = [1,0,1,-1,0,-1,1,-1], LAZY = [1,0,0,0,1,0,0,0]
function strike(way, hard) {
  stroke = 0
  aim = way * (2 + 5*hard)
  buzz = max(buzz, .4 + .6*hard)
  if (hard > .75 && note > 2.5) note = 0
}

// An old lamp with a loose wire: [how bright, for how long]. Never more than three changes a second, and none of them hard, for the sake of the eyes.
const between = (a, b) => a + Math.random()*(b-a)
const STRIKE = () => [[.5,.35],[.1,.4],[.7,.35],[.3,.4]]
const TROUBLE = [
  () => [[between(.3,.55),between(.5,2.5)]],
  () => [[.05,between(.4,1.4)],[.5,.4]],
  () => [[.35,.35],[.85,.35],[.2,.4],[.7,.35]],
]
function wire(dt, lit) {
  if (!lit) plan = [] // out while he sleeps; it has to strike again
  else if (!plan.length) plan = fade < .1 ? STRIKE() : [[1,between(3,11)],...TROUBLE[Math.floor(Math.random()*3)]()]
  const to = plan.length ? plan[0][0] : 0
  if (plan.length && (plan[0][1] -= dt) <= 0) plan.shift()
  lamp += (to - lamp) * min(1, dt*11)
}

function resting() { return !strength || quiet >= 2 || min(sungFor, playedFor) >= HOLD }
function step(dt = drowsy >= DOZE ? .2 : resting() ? .1 : 1 / 30) {
  time += dt
  quiet += dt
  stale += dt
  sungFor += dt
  playedFor += dt
  drowsy = resting() ? drowsy + dt : 0
  if (drowsy > FORGOTTEN) gone = true
  stroke += dt
  const idle = resting(), voiced = stale < .16 && sungFor < HOLD && ear.sings
  const asleep = drowsy >= DOZE, drop = min(1,max(0,(drowsy-DOZE)/3))
  fade = !idle && quiet < .2 ? min(1,fade+dt) : max(0,fade-dt/2)
  wire(dt, !idle && quiet < .2)
  volume += ((quiet < .2 ? strength : 0) - volume) * min(1, dt * 4)
  // How much he gives himself to it: more the fuller the song. But now and then, nobody knows why, he has had enough of it for a while.
  mood -= idle ? 0 : dt
  if (mood < 0) {
    bored = !bored
    mood = bored ? 5 + Math.random()*8 : 35 + Math.random()*70
  }
  soul += ((idle ? 0 : bored ? .08 : .45 + .55*ear.full) - soul) * min(1, dt*1.5)
  if (!idle && quiet < .2) {
    const was = Math.floor(beat*2), off = ear.period ? (ear.t - ear.beatAt)/ear.period - beat : 0
    beat = max(beat, beat + dt/(ear.period || .6) + max(-.5*dt, min(.5*dt, (off - round(off))*dt*3)))
    const now = Math.floor(beat*2), way = (bored ? LAZY : WAY)[now % 8]
    if (now !== was && way && ear.period) strike(way, bored ? .1 : min(1, soul * (now % 4 ? .75 : 1)))
  }
  const held = voiced && ear.drawn > .85
  hand += ((idle ? 0 : stroke < 1.2 ? aim : aim*.4) - hand) * min(1, dt*(stroke < .2 ? 26 : 6))
  buzz = max(0, buzz - dt*2.2)
  note += dt
  fret += ((idle ? 0 : [0, 5, 2, -2][Math.floor(beat / 8) % 4]) - fret) * min(1, dt*9)
  Object.assign(pose, {
    idle, voiced: !!voiced, mouth: voiced ? ear.open : 0,
    hit: stroke === 0, asleep, gone, bored, soul, down: !idle && !voiced, eyesClosed: asleep || held || time % 4.7 < .14 || (soul > .62 && !bored),
    tilt: bored ? 0 : held ? -.12 : soul > .6 ? .05*sin(beat*PI/2) : 0,
    sway: idle ? 0 : half(sin(beat * PI / 2) * soul * 4),
    nod: half(idle ? drop*4 + sin(time * 2) * .7 : bored ? 2 : cos(beat * PI * 2) * soul * 1.8),
    strum: half(hand), buzz, finger: Math.floor(beat*2) % 3,
    tap: !idle && !bored && beat % 1 < .3 ? 2 : 0,
    fret: half(fret),
    light: fade * lamp * (.92 + volume * .08 + .015 * sin(time * 2))
  })
  draw()
  return pose
}

const ink = 0x241e2b, fur = 0xe5d4bb, cream = 0xffefd2, black = 0x191825
const blue = 0x7996ae, denim = 0x506581
function oval(x, y, w, h, c) {
  p.ell(x, y, w + 1, h + 1, ink, false)
  p.ell(x, y, w, h, c)
}

// Drawn for one side and mirrored, so that a line stays a line.
function head() {
  const hair = 0x211f2e, sheen = 0x4b4860, both = f => { f(-1); f(1) }, side = (s,pts,c) => p.poly(pts.map(([x,y]) => [s*x,y]),c)
  both(s => {
    side(s,[[6,24],[17,12],[21,31]],ink)
    side(s,[[8,24],[16,14],[19,30]],fur)
    side(s,[[11,24],[16,18],[17,27]],0xe09a90)
  })
  oval(0,36,19,12,fur)
  p.ell(0,40,15,7,cream,false)
  // The hair: parted in the middle, it lifts off the brow and falls to either side like a curtain, its ends turned out at the cheeks.
  both(s => {
    side(s,[[0,18],[4,16],[11,17],[17,21],[21,28],[22,35],[20,41],[17,36],[14,31],[9,28],[5,29],[3,25],[0,23]],ink)
    side(s,[[0,19],[4,17],[10,18],[16,22],[20,28],[21,34],[20,38],[18,33],[14,29],[9,26],[5,27],[4,23],[0,21]],hair)
    // Light along the strands, and a few that go their own way.
    p.line(s*4,19,s*10,20,0,sheen)
    p.line(s*10,20,s*16,25,0,sheen)
    p.line(s*5,22,s*12,24,0,0x37344a)
    p.line(s*12,24,s*18,31,0,0x37344a)
    p.line(s*5,27,s*4,31,0,hair)
    p.line(s*10,27,s*12,31,0,hair)
  })
  p.line(-2,15,-4,13,0,hair)
  p.line(1,17,3,14,0,hair)
  const y = 34 + (pose.down || pose.bored ? 1 : 0)
  both(s => {
    const x = s*8
    if (pose.eyesClosed) {
      p.line(x-3,y+1,x-1.5,y+2.2,.5,ink)
      p.line(x-1.5,y+2.2,x+1.5,y+2.2,.5,ink)
      p.line(x+1.5,y+2.2,x+3,y+1,.5,ink)
    } else {
      // Tired of the world: the lids hang half way. Bored, they hang lower, and he looks at nothing, off to the side.
      const top = y + (pose.bored ? 1 : 0), tall = pose.bored ? 2 : 3, at = x + (pose.bored ? 1 : pose.down ? -1 : 0)
      p.rect(x-3,top+1,7,tall,0xfffdf2)
      p.rect(at-1,top+1,3,tall,0x4a3830)
      p.rect(at,top+1,1,tall,black)
      if (!pose.bored) dot(at-1,top+1,0xffffff)
      p.rect(x-4,top,9,1,ink)
      dot(x+s*4,top+1,ink)
      p.rect(x-2,top+tall+1,5,1,0xc9ae96)
    }
    // The brows: drawn together and up when he means it, flat when he does not care.
    if (pose.bored) p.rect(x-2,y-2,5,1,0x6b5850)
    else p.line(x-s*3,y-3-(pose.soul > .5 ? 1 : 0),x+s*2,y-3,.5,0x6b5850)
    p.rect(s*13-1,y+5,3,2,0xf0b3a2)
    p.line(s*17,41,s*24,40,0,0x8a7468)
    p.line(s*17,43,s*23,44,0,0x8a7468)
  })
  p.rect(-1,39,3,1,0xc9736c)
  dot(0,40,0xc9736c)
  const h = round(pose.mouth*5)
  if (h > 1) {
    p.ell(0,43+h/4,3,1+h/2,ink,false)
    p.ell(0,43+h/4,2,h/2,0x7a2f3c,false)
    if (h > 2) p.rect(-1,43+round(h/2),3,1,0xf08c80)
  } else {
    p.rect(-3,42,3,1,ink)
    p.rect(1,42,3,1,ink)
    dot(0,41,ink)
  }
}

// A soft scarf in two folds, the check running along them, and a fringed end that hangs down.
const cloth = (i,j) => [[black,0x8e8d97],[0x6a6974,0xf6efe0]][i&1][j&1]
function scarf() {
  for (const [y,w] of [[54,17],[49,16]]) {
    p.ell(0,y,w+1,4,ink,false)
    for (let j=-3;j<3;j++) {
      const half = round(w*Math.sqrt(1-((j+.5)/3.4)**2))
      for (let x=-half;x<=half;x++) dot(x,y+j,cloth(Math.floor((x+40)/4),Math.floor((j+3)/3)))
    }
  }
  p.poly([[-14,54],[-4,54],[-5,69],[-15,69]],ink)
  for (let y=55;y<68;y++) for (let x=-13;x<=-6;x++) dot(x-(y>61?1:0),y,cloth(Math.floor((x+40)/4),Math.floor((y-55)/4)))
  for (let x=-14;x<=-7;x+=2) p.rect(x,68,1,3,0xd9d2c4)
}

function guitar() {
  const grip = 31 + pose.fret
  p.line(14,65,grip,68-grip/5,5,denim)
  for (const [x,y,r] of [[-15,73,13],[2,70,10]]) oval(x,y,r,r,0xa54b30)
  for (const [x,y,r] of [[-15,71,12],[2,68,9]]) p.ell(x,y,r,r,0xffbd61,false)
  p.ell(-5,70,8,9,0xffbd61,false)
  p.line(3,68,44,60,4,ink)
  p.line(3,68,44,60,3,0x70403a)
  for (let i=10;i<=41;i+=4) p.rect(i,65-round((i-3)/5),1,7,0xda9672)
  p.line(43,60,51,58,4,ink)
  p.line(43,60,51,58,3,0xac5935)
  for (const d of [-4,4]) for (let i=44;i<=51;i+=3) p.rect(i,60-round((i-43)/4)+d,2,2,cream)
  p.ell(-4,69,6,6,0xad5026,false)
  p.ell(-4,69,5,5,cream,false)
  p.ell(-4,69,4,4,ink,false)
  p.rect(-20,68,4,10,0x642e29)
  // A struck string swings: its middle stands off, now above, now below.
  const swing = pose.buzz > .25 ? (Math.floor(time*30) % 2 ? 1 : -1) : 0
  for (const d of [-2,0,2]) {
    const off = d ? swing : -swing, c = pose.buzz > .25 ? 0xfffbe8 : 0xffedb7
    p.line(-18,72+d,8,67+d+off,0,c)
    p.line(8,67+d+off,43,60+d,0,c)
  }
  oval(grip,72-round(grip/5),4,4,fur)
  for (let i=0;i<3;i++) p.rect(grip-2+i*2,68-round(grip/5)-(pose.finger===i && !pose.idle ? 1 : 0),1,3,cream)
  p.line(-18,61,-22,65,6,ink)
  p.line(-18,61,-22,65,5,blue)
  p.line(-22,65,-15,69+pose.strum,5,denim)
  oval(-12,71+pose.strum,5,4,fur)
  p.rect(-12,69+pose.strum,3,1,cream)
}

const boards = new Pixels()
// A tall bar stool: a leather cushion on four turned legs, and a brass ring for the feet.
const LIFT = 11
function stool() {
  const wood = 0x8f5a3a, pale = 0xc08552, back = 0x5c3a2c, brass = 0xc79a4e
  for (const s of [-1,1]) p.line(76+8*s,72,76+11*s,93,1,back)
  // The far half of the ring lies behind the front legs, the near one before them.
  const ring = (from,to,c,y) => { for (let a=from;a<=to;a+=.06) dot(76+round(19*cos(a)),y+round(3*sin(a)),c) }
  ring(PI,2*PI,0x8a6a38,82)
  for (const s of [-1,1]) {
    p.line(76+14*s,72,76+21*s,96,2,ink)
    p.line(76+14*s,72,76+21*s,96,1,wood)
    p.line(76+14*s-1,72,76+21*s-1,95,0,pale)
    p.rect(76+21*s-2,96,5,2,ink)
  }
  ring(0,PI,ink,84)
  ring(0,PI,brass,83)
  ring(PI*.55,PI*.8,0xf3d694,83)
  p.ell(76,71,22,4,ink,false)
  p.ell(76,71,21,3,pale,false)
  p.ell(76,68,21,5,ink,false)
  p.ell(76,68,20,4,0x8c3b3f,false)
  p.ell(74,67,17,2,0xb4575a,false)
  for (const s of [-1,1]) dot(76+17*s,71,0xf0cf90)
}

// A round stage: its boards run away from the eye, each with a tone of its own, and a worn rug lies in the middle.
const MID = 85, tone = n => { const v = Math.sin(n*127.1)*43758.5; return v - Math.floor(v) }
function floor() {
  for (let Y=(MID-9)*S;Y<H;Y++) for (let X=0;X<W;X++) {
    const x = X/S+X0-80, y = Y/S-MID, top = (x/51)**2 + (y/9)**2, rim = (x/51)**2 + ((y-3)/9)**2, i = Y*W+X
    boards.base[i] = 0
    if (top > 1 && (y < 0 || rim > 1)) continue
    if (top > 1) { boards.px(X,Y,(x/51)**2 + ((y-.7)/9)**2 <= 1 ? 0x9a664a : 0x3a2430); continue }
    const lit = max(0,1-(x/46)**2-(y/8.5)**2)*pose.light, step = Math.floor(lit*10)/10
    const far = y+30, u = x/far*4.5, n = Math.floor(u), seam = u-n < 2.6/far
    const joint = Math.abs(y/9 - (tone(n+50)*1.6-.8)) < .03, r = ((x+4)/30)**2 + ((y-3)/4.6)**2, band = r < .1 || (r > .3 && r < .4)
    if (r <= 1) boards.px(X,Y,mix(r > .88 ? 0x3d2030 : r > .66 ? 0x9a7a5c : band ? 0x7a4a48 : 0x5a2a3c, r > .88 ? 0x5e3040 : r > .66 ? 0xf0cf9a : band ? 0xe0a070 : 0xb8565f, step))
    else boards.px(X,Y,seam || joint ? mix(0x35202c,0x7a4a38,step) : mix(mix(0x4c313c,0x573942,tone(n)),mix(0xc9854f,0xe6a765,tone(n)),step))
  }
}

function draw() {
  p.base.fill(0)
  if (fade) floor()
  sheet(()=>{
    stool()
    for (const s of [-1,1]) {
      oval(76+11*s,81-LIFT,7,9,0x36384e)
      oval(76+13*s,88-LIFT-(s>0 ? pose.tap : 0),7,3,fur)
    }
    p.at(76+pose.sway,-LIFT,()=>{
      oval(0,65,18,15,blue)
      p.line(-3,57,0,61,0,0xbfd0dc)
      p.line(3,57,0,61,0,0xbfd0dc)
      for (let x=-15;x<=15;x+=3) p.rect(x,77,1,2,denim)
      p.tilt(0,46,pose.tilt,()=>p.at(0,pose.nod,head))
      p.at(0,3,guitar)
      scarf()
    })
  })
  // Sample only the figure, before adding scenery or the sleeping z: 56 by 50 cells for the window, so that it knows where to take the mouse.
  if (host && (canvas.clientWidth !== lastWidth || time >= nextMask)) {
    let mask = ''
    for (let y=2;y<H;y+=4) for (let x=2;x<W;x+=4)
      mask += p.base[y*W+x] ? '1' : '0'
    if (mask !== lastMask || canvas.clientWidth !== lastWidth) host.postMessage('mask:'+mask)
    lastMask = mask
    lastWidth = canvas.clientWidth
    nextMask = time + .1
  }
  const z = (drowsy-DOZE)%7
  sheet(()=>{
    if (note < 1.6 && !pose.idle) {
      const x = 104+half(sin(note*4)*2), y = 58-LIFT-half(note*14)
      p.ell(x+.5,y+.5,1.4,1,0xffd27a,false)
      p.rect(x+1.5,y-5,.5,6,0xffd27a)
      p.rect(x+2,y-5,1.5,1,0xffd27a)
    }
    if (pose.asleep && z<2) {
      const y = 17-half(z*5)
      p.rect(105,y,5,1,cream)
      p.line(109,y,105,y+4,.5,cream)
      p.rect(105,y+4,5,1,cream)
    }
  })
  for (let Y=0,i=0;Y<H;Y++) for (let X=0;X<W;X++,i++) {
    const x = X/S+X0, y = Y/S, cat = p.base[i], c = cat || (fade && boards.base[i])
    const shadow = y>=86 ? max(0,1-((x-76)/26)**2-((y-93)/4)**2) : 0
    if (c) rgba[i] = (round(cat ? 255 : 255*fade+85*shadow*(1-fade))<<24) | (c&255)<<16 | (c&65280) | (c>>16&255)
    else if (shadow) rgba[i] = (round(85*shadow)<<24)|0x281d21
    else {
      const edge = max(0,min(1,(14+.4*y-Math.abs(x-80))/10))
      const alpha = edge*pose.light*(120-y*.85)*max(0,min(1,y/8,(86-y)/10))
      rgba[i] = alpha < .5 ? 0 : (round(alpha)<<24) | 0x94dcff
    }
  }
  for (let k=0;fade && k<14;k++) {
    const y = 8+(k*31+time*3)%65, x = 80+(.34*y+5)*sin(k*15+time*.21), i = Math.floor(y*S)*W+Math.floor((x-X0)*S)
    if (!p.base[i]) rgba[i] = (round(fade*lamp*(130+65*sin(k+time)))<<24)|0xc3efff
  }
  ctx.putImageData(frame,0,0)
}

window.cat = { feed, step, pose, ear }
const host = window.chrome?.webview
host?.addEventListener('message', e=>feed(e.data))
let last = 0, nextMask = 0
// At rest it sleeps between two pictures: asking for every one the screen could show costs more than drawing them.
function tick(now) {
  const every = drowsy >= DOZE ? 200 : resting() ? 100 : 1000/30
  if (now-last >= every-1) {
    step(Math.min(.25,(now-last)/1000))
    last = now
  }
  if (resting() && !fade) setTimeout(()=>tick(performance.now()),every)
  else requestAnimationFrame(tick)
}
requestAnimationFrame(tick)
