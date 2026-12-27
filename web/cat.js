import { p, W, H, sheet, half } from './sheet.js'
import { cat } from './body.js'
import { stool, floor, compose } from './stage.js'
import { Ear } from './ear.js'

const ear = new Ear()
const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d')
const frame = ctx.createImageData(W, H), rgba = new Uint32Array(frame.data.buffer)
const { sin, cos, abs, round, min, max, PI } = Math
const pose = { fret: 0, legs: [] }
let down = true, off = 0, change = 0, time = 0, quiet = 0, stale = 3, stroke = 1, volume = 0, strength = 0, beat = 0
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

// Down on the beat and up between, as most pop songs are strummed. The arm never stops: at 0 it goes the same way, clear of the strings.
const WAY = [1,0,1,-1,0,-1,1,-1], LAZY = [1,0,0,0,1,0,0,0]
function strike(way, hard) {
  stroke = 0
  down = way > 0
  aim = way * (2 + 4*hard)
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

// What hangs on him follows him late and swings past: hair, scarf, tail. Small steps, or a slow clock would throw it about.
const loose = (k, d) => ({ at: 0, v: 0, k, d, to(goal, dt) {
  for (let n = Math.ceil(dt/.034), h = dt/n; n; n--) { this.v += ((goal - this.at)*this.k - this.v*this.d)*h; this.at += this.v*h }
  return this.at
} })
const body = loose(60,11), skull = loose(90,10), lock = loose(70,5), wool = loose(38,4), tail = loose(22,4), look = loose(120,20), lids = loose(500,42), waist = loose(14,6.5)
let side = 0, stay = 6, blink = 3, twitch = [4,7], glance = 5, eye = 0, sigh = 9, blue = 20, unsung = 9, mask = 1, yawn = 9, woke = 9, slept = false, hush = true
let say = 'a', shut = true, chin = 0, peg = 9
const bump = (t, long) => t < long ? sin(t/long*PI)**2 : 0

// Two legs, each with a foot that swings from the knee (x), lifts (y) and turns at the toes (turn), and a knee that bobs.
const legs = [0,1].map(() => ({ x: loose(45,5), y: loose(160,16), turn: loose(160,16), knee: loose(160,15) }))
function walk(dt, idle, asleep, air, out) {
  const near = (b, long) => max(0,1-b*long), startled = woke < .35 ? 1 : 0
  legs.forEach((leg, i) => {
    let x = 0, y = 0, turn = 0, knee = 0
    if (asleep) {
      // They hang loose, and one of them runs after something in a dream now and then.
      const dream = time % 17 < 1.4 && i ? sin(time*22) : 0
      x = 1.5*dream; turn = -.12 + .15*dream
    } else if (idle || bored) {
      // Nothing to do: one leg dangles to and fro, the other foot turns at the ankle.
      x = i ? 4*sin(time*2.1) : 0
      y = i ? -abs(sin(time*2.1)) : 0
      turn = i ? .16*sin(time*2.1-.6) : .14*max(0,sin(time*.9))
    } else {
      // The right foot keeps the beat; the left joins on every other one when the song carries him, and he stamps on the first of the bar.
      const hit = i ? near(beat%1,3.2) : soul > .6 ? near((beat+1)%2,2.6) : 0, first = i && beat%4 < 1 ? 1.5 : 1
      turn = .3*hit*(.5+.5*soul)*first; knee = 1.6*hit*soul*first; y = -1*hit*soul*(first-.5)
      x = i ? 1.2*sin(beat*PI/2)*soul : 0
    }
    // A sigh stretches them out and lets them drop; a fright pulls both up.
    x += (i ? 2.5 : -1)*air*(idle || bored ? 1 : .4); y += out - 4*startled; knee += 3*startled + air
    pose.legs[i] = { x: leg.x.to(x,dt), y: leg.y.to(y,dt), turn: leg.turn.to(turn,dt), knee: leg.knee.to(knee,dt) }
  })
}

/** Everything that moves by itself, whatever is played; `idle`, `asleep`, `held` and `voiced` are what he does now. */
function live(dt, { idle, asleep, held, voiced }) {
  // He starts out of his sleep, and sighs when a song is over.
  if (slept && !asleep) woke = 0
  if (idle && !hush && !asleep) blue = 1
  slept = asleep
  hush = idle
  woke += dt
  blink = blink < -.16 ? between(2,6.5) : blink - dt
  twitch = twitch.map(t => t < -.3 ? between(3,14) : t - dt)
  if ((glance -= dt) < 0) {
    glance = between(1.5,5)
    eye = asleep ? 0 : idle || bored ? [-1,-.5,.5,1][Math.floor(Math.random()*4)]*(Math.random() < .3 ? 0 : 1) : 0
  }
  // Life weighs on him: every so often a long breath in, and out again. Never while he sings; seldom in his sleep.
  sigh += dt
  unsung = voiced && ear.open > .15 ? 0 : unsung + dt
  if ((blue -= dt) < 0 && unsung > 1.5) {
    sigh = 0
    blue = asleep ? between(25,50) : bored ? between(4,7) : idle ? between(4,8) : between(18,35)
  }
  const inhale = bump(min(sigh,1.1),2.2), out = sigh > 1.1 && sigh < 3.4 ? bump(sigh-1.1,2.3) : 0, air = sigh < 1.1 ? inhale : max(0,1-(sigh-1.1)*1.4)
  // The scarf stays up over his nose; he only pulls it down to sing, and not even then when he has had enough.
  mask += ((unsung < 2.5 && !bored ? 0 : 1) - mask) * min(1,dt*6)
  yawn = idle && !asleep && drowsy > DOZE-3 && drowsy < DOZE-.4 && !gone ? drowsy-(DOZE-3) : 9
  // A new shape of the mouth for each syllable, as the ear tells only how far it is open.
  const open = voiced && ear.open > .15
  if (open && shut) say = 'aeiou'.replace(say,'')[Math.floor(Math.random()*4)]
  shut = !open
  chin += ((voiced && (held || soul > .75 && ear.open > .75) ? 1 : 0) - chin) * min(1,dt*5)
  // Left alone and still awake, or bored between two songs, he turns a peg and listens.
  peg = idle && !asleep && yawn > 2.6 ? peg + dt : 0
  const tune = peg > 1.2 && peg < 4 ? min(1,(peg-1.2)*3,(4-peg)*3) : 0
  walk(dt, idle, asleep, air, out)
  // Now and then he swivels on the stool to one side, stays a while, and comes back.
  if ((stay -= dt) < 0) {
    side = side || asleep ? 0 : Math.random() < .5 ? -1 : 1
    stay = side ? between(3,6) : idle || bored ? between(3,7) : between(8,18)
  }
  const turn = beat*PI/2, lean = body.to(idle ? 0 : sin(turn)*soul*1.6, dt)
  const drop = asleep ? min(1,(drowsy-DOZE)/3) : 0, breath = asleep ? sin(time*1.5) : sin(time*2.2)
  const nod = skull.to((idle ? 1+drop*2 : bored ? 1.5 : cos(beat*PI*2)*soul*1.5) - 2.5*air + 1.5*out, dt)
  const wide = asleep || held || blink < 0 ? 0 : woke < .7 ? 1.15 : sigh < 3.4 && sigh > .5 ? .12 : bored ? .4 : tune > .5 ? .3 : yawn < 2.6 ? 1-bump(yawn,2.6) : soul > .62 ? 0 : idle ? .62-.35*min(1,drowsy/DOZE) : .62
  Object.assign(pose, {
    lean, nod, breath: (breath+1)/2 *(1-air) + 2.4*air, lids: max(0,min(1.15,lids.to(wide,dt))),
    say, chin, tune, yaw: max(-1,min(1,waist.to(asleep || tune ? 0 : side,dt))),
    headTilt: tune ? .07*tune : idle ? -.05*drop : bored ? .04 : held ? -.12 : .05*soul*sin(turn-.5),
    look: look.to(tune ? 1 : eye,dt), brow: bored ? .6 : woke < .7 ? 1 : idle ? .9 : max(.6,soul), smile: idle || bored ? -1 : 0, mask, out, sigh,
    yawn: yawn < 2.6 ? bump(yawn,2.6) : 0,
    ears: twitch.map(t => (t < 0 ? sin(-t/.3*PI) : 0) + (woke < .7 ? .6 : bored || idle ? -.5 : 0)),
    hair: max(-3,min(3,lock.to(-lean*1.2 - body.v*.12,dt))), scarf: max(-3,min(3,wool.to(-body.v*.35,dt))),
    tail: tail.to(asleep ? .1*breath : idle ? .35*sin(time*1.1) : bored ? (time%2.2 < .3 ? 1 : -.2) : sin(turn*2)*soul, dt),
    shoulder: (idle ? 0 : max(0,1-stroke*5)*soul) + 1.5*air,
  })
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
  const asleep = drowsy >= DOZE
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
  // Kept time, the hand is a pendulum that crosses the strings just on the beat. Without a beat it waits above them, falls through at each stroke and goes back.
  const kept = !idle && ear.period && quiet < .2, far = 2.2+3.6*soul
  const goal = idle ? 1 : kept ? far*sin(beat*PI*(bored ? 1 : 2)) : stroke < .22 ? aim : -abs(aim)*.7
  hand += (goal - hand) * min(1, dt*(kept || stroke < .22 ? 26 : 6))
  const near = round(beat*2)
  off += ((kept && !(bored ? LAZY : WAY)[near % 8] ? 1 : 0) - off) * min(1, dt*18)
  buzz = max(0, buzz - dt*2.2)
  note += dt
  // One chord to a bar, held still; a little before the next the fingers let go and slide there.
  const bar = Math.floor((beat+.3)/4)
  change += ((!idle && beat > 1 && (beat+.3)%4 < .4 ? 1 : 0) - change) * min(1, dt*18)
  fret += ((idle ? 0 : [0, 5, 2, -2][bar % 4]) - fret) * min(1, dt*14)
  Object.assign(pose, {
    idle, voiced: !!voiced, mouth: voiced ? ear.open : 0,
    hit: stroke === 0, asleep, gone, bored, soul, down: !idle && !voiced, 
    strum: half(hand), buzz, downstroke: down, change,
    fret: half(fret),
    fade, lamp, strumX: half(-2.5*off), light: fade * lamp * (.92 + volume * .08 + .015 * sin(time * 2))
  })
  live(dt, { idle, asleep, held, voiced: !!voiced })
  pose.eyesClosed = pose.lids < .12
  draw()
  return pose
}

function draw() {
  p.base.fill(0)
  if (pose.fade) floor(pose)
  sheet(()=>{
    stool(pose, time)
    cat(pose, time)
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
      const x = 104+half(sin(note*4)*2), y = 37-half(note*14)
      p.ell(x+.5,y+.5,1.4,1,0xffd27a,false)
      p.rect(x+1.5,y-5,.5,6,0xffd27a)
      p.rect(x+2,y-5,1.5,1,0xffd27a)
    }
    // His sigh drifts off, a little cloud that thins out.
    if (pose.out > .05) {
      const t = (pose.sigh-1.1)/2.3, x = 98+t*12, y = 31-t*5, r = pose.out*2.2
      for (const [a,b,k] of [[0,0,1],[3,-1,.7],[-2,1,.6]]) p.ell(x+a,y+b,r*k,r*k*.7,0xb4c4cc,false)
    }
    if (pose.asleep && z<2) {
      const y = 17-half(z*5)
      p.rect(105,y,5,1,0xffefd2)
      p.line(109,y,105,y+4,.5,0xffefd2)
      p.rect(105,y+4,5,1,0xffefd2)
    }
  })
  compose(rgba, pose, time)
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
