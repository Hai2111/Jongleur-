import { p, W, H, sheet, half, CENTER } from './sheet.js'
import { cat } from './body.js'
import { stool, floor, compose } from './stage.js'
import { speaker } from './speaker.js'
import { LONG, absent, greet, haunt, keep, sign } from './hello.js'
import { Ear } from './ear.js'

const ear = new Ear()
const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d')
const frame = ctx.createImageData(W, H), rgba = new Uint32Array(frame.data.buffer)
const { sin, cos, abs, round, min, max, PI } = Math
const pose = { fret: 0, legs: [] }
let plays = 0, down = true, off = 0, change = 0, time = 0, quiet = 0, stale = 3, stroke = 1, volume = 0, strength = 0, beat = 0
let sungFor = 99, playedFor = 99, greeted = false, drowsy = 0, gone = false, nap = 0, lamp = 1, plan = [], mood = 50, bored = false, soul = 0, hand = 0, aim = 5, buzz = 0, fret = 0, note = 9, fade = 0, ground = 0, lastMask = '', lastWidth = 0

// By loudness and pitch alone a guitar passes for a singer, so the mouth waits for the net: of clips with a voice it found 83 in 100, of those without 7.
// A guitar is heard better still: 96 in 100, and in none of those without. Nothing else wakes the cat.
const SUNG = -4.6, PLAYED = -3, HOLD = 4, DOZE = 6
// He wakes at once or a second after the guitar is heard; left waiting for ten minutes and fast asleep, up to two seconds after.
const FORGOTTEN = 600
function feed({ heard, level = 0, voice, guitar }) {
  if (Number.isFinite(guitar)) gLogit = guitar
  if (Number.isFinite(voice)) {
    vLogit = voice
    judgeTick++
  }
  if (guitar > PLAYED) gHeard = HOLD
  if (voice > SUNG) vHeard = HOLD
  if (guitar > PLAYED || (voice > SUNG && !resting())) {
    if (drowsy >= DOZE && !nap) nap = Math.random() * (gone ? 3 : 2)
    nap = max(0, nap-1) // told once a second
    if (!nap) {
      gone = false
      if (voice > SUNG) sungFor = 0
      if (guitar > PLAYED) playedFor = 0
    }
  }
  if (heard) {
    ear.hear(heard)
    if (heard[0] > -75) {
      const u = ear.usual, kick = heard[3], pluck = heard[4], his = gHeard > 0
      boxLoud = boxSil > .3 ? heard[0] : boxLoud + (heard[0] - boxLoud) * .35
      boxSil = 0
      lowBand += (min(1, max(0, ((heard[5] + heard[6]) * .5 - heard[1] + 18) / 16)) - lowBand) * .06
      const lowW = max(min(1, max(0, (kick / (kick + pluck + .01) - .15) / .35)), lowBand)
      if (kick > u.kick * 1.35 + .02) {
        const ks = min(1, max(0, (kick - u.kick) / max(u.kick * 2.5, .06)))
        if (ear.t - lowAt >= .12) { lowAt = ear.t; drum = min(1, drum + ks * lowW * .42) }
        const s = his ? ks * lowW : ks
        if (s > .08 && s > hitPeak) hitPeak = s
      }
      if (!his && drum < .15 && pluck > u.pluck * 1.35 + .02) {
        const s = min(1, max(0, (pluck - u.pluck) / max(u.pluck * 2.5, .06))) * .85
        if (s > .08 && s > hitPeak) hitPeak = s
      }
    } else boxSil = 1
    stale = heard[0] > -75 ? 0 : 3
    const rise = heard[3]+heard[4]
    accent = rise > attacks*1.5+.04 && ear.n > 31
    attacks += (rise-attacks)*.15
    level = max(level, 10 ** (heard[0] / 20))
  }
  peak = max(peak, level)
  if (level > .00018) {
    quiet = 0
    strength = min(1, Math.sqrt(level * 4))
  }
}

const verse = ['D...D...', 'D...D.D.', 'D.D...DU', 'D...DU..']
const chorus = ['D.DU.UDU', 'DUD.DUDU', 'D.DUD.DU', 'DUDU.UD.']
let pattern = verse[0], barAt = -1, barsLeft = 0, end = 8, single = -4, lastSlot = -8
let peak = 0, levelNow = 0, usual = 0, attacks = 0, accent = false, heardStrokes = 0, waiting = true
let reach = 2.4, inChorus = false, barDrive = .3, section = .3, barSpan = 2.67, pluckGap = .6, prevPluck = -9

function startBar(bar) {
  barAt = bar
  const rel = usual > 1e-4 ? levelNow / usual : 1
  const barFull = min(1, max(0, ear.full + (rel - 1) * .25))
  inChorus = inChorus ? barFull >= .44 : barFull >= .5
  if (!barsLeft) barsLeft = inChorus ? 4 : 2
  const choices = inChorus ? chorus : verse
  let i = ((bar + Math.floor(barFull * choices.length)) % choices.length + choices.length) % choices.length
  if (choices[i] === pattern) i = (i + 1) % choices.length
  pattern = choices[i]
  end = --barsLeft ? 8 : inChorus ? 6 : barFull < .28 ? 2 : 4
  if (bar - single >= 6 && (barFull < .35 || (!inChorus && bar - single >= 8) || bar - single >= 12)) {
    single = bar
    end = 1
  }
  let hits = 1
  for (let k = 1; k < end; k++) if (pattern[k] === 'D' || pattern[k] === 'U') hits++
  barSpan = 8 / hits
  barDrive = inChorus ? .55 + .45 * barFull : .08 + .34 * barFull
}

function direction(slot) {
  const i = slot & 7
  if (!i) return 1
  if (bored || i >= end || (i & 1 && (waiting || slot - lastSlot > 2))) return 0
  return pattern[i] === 'D' ? 1 : pattern[i] === 'U' ? -1 : 0
}

function strike(way, hard) {
  stroke = 0
  waiting = false
  down = way > 0
  const span = bored ? max(1.8, reach * .92) : min(5, max(1.85, reach * (.68 + .48 * hard) * (down ? 1 : .84)))
  aim = way * span
  buzz = .35 + .65 * hard
  if (hard > .75 && note > 2.5) note = 0
}

function strum(dt, idle, was) {
  const period = ear.period, slot = Math.floor(beat * 2), bar = Math.floor(beat / 4)
  // Before the ear locks onto a beat, only answer an audible attack.
  const pluck = ear.strokes !== heardStrokes || (!period && accent && stroke > .3)
  accent = false
  heardStrokes = ear.strokes
  if (pluck) {
    if (prevPluck > -5 && ear.t > prevPluck) {
      pluckGap += (min(1.5, max(.18, ear.t - prevPluck)) - pluckGap) * .4
    }
    prevPluck = ear.t
  }
  // A picture between two hearings is no silence.
  if (peak || stale >= .16) levelNow += (peak - levelNow) * min(1, dt * 12)
  usual += (levelNow - usual) * min(1, dt * .65)
  peak = 0
  const gap = ear.t - ear.stroke
  const sustained = ear.sings && ear.drawn > .9 && gap > .45
  const thin = gap > max(.55, period) && ear.full < .28
  const pause = idle || !strings() || quiet >= .12 || stale >= .16 || levelNow < usual * .3 ||
    (!pluck && (sustained || thin || gap > max(2.4, period * 4)))
  if (pause) waiting = true
  if (period && bar !== barAt) startBar(bar)

  // Eased amplitude: grows with fullness/level/force, shrinks with stroke speed, section changes arrive over ~1 bar.
  const rel = usual > 1e-4 ? levelNow / usual : 1
  const loud = min(1, max(0, (rel - .45) / 1.15))
  const live = min(1, max(0, .45 * ear.full + .35 * loud + .2 * ear.force))
  section += ((period ? barDrive : live) - section) * min(1, dt / max(.5, (period || .6) * 1.4))
  const energy = period ? .7 * section + .3 * live : live
  const stepSec = period ? (bored ? 4 : barSpan * .5) * period : pluckGap
  const u = min(1, max(0, (stepSec - .12) / .68))
  const cap = 1.8 + 3.2 * u * (2 - u)
  const target = bored ? 1.8 : 1.8 + (cap - 1.8) * energy
  reach += (target - reach) * min(1, dt / max(.3, (period || .6) * .9))
  reach = min(5, max(1.8, reach))

  const speed = min(2.4, dt * 66)
  const way = period ? (slot !== was ? direction(slot) : 0) : pluck && (!bored || stroke > 2) ? 1 : 0
  if (!pause && way && hand * way <= 0 && abs(hand) <= 1.5 + speed) {
    const i = slot & 7
    const meter = !period ? 1 : !i ? 1 : i === 2 || i === 6 ? .88 : i & 1 ? .45 : .68
    const hard = bored ? .1 : min(1, max(.15, (period ? (.45 * soul + .55 * energy) * meter : ear.force * .7 + .3 * energy) * (way > 0 ? 1 : .82)))
    strike(way, hard)
    lastSlot = slot
  }

  // The two halves of a swing meet on the actual beat frame, even if the tempo changes.
  const swing = period ? max(.05, min(.13, period * .25)) : .1
  const next = pause || !period ? 0 : direction(slot + 1)
  const until = (slot / 2 + .5 - beat) * period
  // With nobody at the guitar he holds his own, a paw laid on it, and only sings.
  const follow = min(3.6, max(1.65, reach * (down ? .74 : .64)))
  const rest = idle ? 1 : !strings() ? 3.5 : pause ? 0 : !period ? -min(2.6, max(1.5, reach * .7)) : waiting ? -min(2.6, max(1.5, reach * .65)) : down ? follow : -follow
  const release = min(1, max(0, (stroke - swing) / (period ? min(.32, period * .65) : .2)))
  let goal = aim * sin(min(1, stroke / swing) * PI / 2)
  goal += (rest - goal) * release * release * (3 - 2 * release)
  let clear = !period && !pause ? sin(release * PI) : 0
  if (next) {
    const ready = next * aim > 0 && stroke < swing ? 0 : min(1, max(0, (period * .5 - until) / max(.02, period * .5 - swing)))
    const ni = (slot + 1) & 7
    const nMeter = !ni ? 1.12 : ni === 2 || ni === 6 ? 1.05 : ni & 1 ? .74 : .94
    const prepSpan = bored ? max(1.8, reach * .92) : min(5, swing * 40, max(1.85, reach * nMeter * (next > 0 ? 1 : .84)))
    const prep = -next * prepSpan * sin(min(1, until / swing) * PI / 2)
    goal += (prep - goal) * ready * ready * (3 - 2 * ready)
    if (release > .5 || next * aim > 0 || waiting) clear = sin(ready * PI)
  }
  const hitGoal = half(hand) === 0 ? way * .5 : 0
  const targetHand = stroke === 0 ? hitGoal : goal
  hand += max(-speed, min(speed, targetHand - hand))
  off = stroke === 0 ? 0 : off + (clear - off) * min(1, dt * 18)
  // Left open, the strings ring on for a second; only a hand laid on them stops them.
  buzz = max(0, buzz - dt * (pause && stroke > .4 && abs(hand) < 1.5 ? 6 : 1.1))
}

// An old lamp with a loose wire: [how bright, for how long]. Never more than three changes a second, and none of them hard, for the sake of the eyes.
const between = (a, b) => a + Math.random()*(b-a)
const STRIKE = () => [[.5,.35],[.1,.4],[.7,.35],[.3,.4]]
const TROUBLE = [
  () => [[between(.3,.55),between(.5,2.5)]],
  () => [[.05,between(.4,1.4)],[.5,.4]],
  () => [[.35,.35],[.85,.35],[.2,.4],[.7,.35]],
]
function wire(dt, lit, empty) {
  if (!lit) plan = [] // out while he sleeps; it has to strike again
  else if (!plan.length) plan = fade < .1 ? STRIKE() : [[1,empty ? between(1,4) : between(3,11)],...TROUBLE[Math.floor(Math.random()*3)]()]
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
    blue = (asleep ? between(25,50) : bored || idle ? between(8,13) : between(18,35)) * (1 + .8*joy - .55*gloom)
  }
  if (!unsung) sigh = 9
  // In slowly, held for a moment; then it all goes out of him, and he sits slumped for a while before he pulls himself together.
  const soft = t => { t = max(0,min(1,t)); return t*t*(3-2*t) }
  const past = sigh-1.55, air = past < 0 ? soft(sigh/1.3) : 1-soft(past/.8), out = past > 0 && past < 2.6 ? bump(past,2.6) : 0, slump = past < 0 ? 0 : soft(past/.9)*(1-soft((past-2.4)/1.3))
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
  const tune = sigh > 4.5 && peg > 1.2 && peg < 4 ? min(1,(peg-1.2)*3,(4-peg)*3) : 0
  walk(dt, idle, asleep, air, out)
  // Now and then he swivels on the stool to one side, stays a while, and comes back.
  if ((stay -= dt) < 0) {
    side = side || asleep ? 0 : Math.random() < .5 ? -1 : 1
    stay = side ? between(3,6) : idle || bored ? between(3,7) : between(8,18)
  }
  const turn = beat*PI/2, lean = body.to(idle ? 0 : sin(turn)*soul*1.6, dt)
  const drop = asleep ? min(1,(drowsy-DOZE)/3) : 0, breath = asleep ? sin(time*1.5) : sin(time*2.2)
  const nod = skull.to((idle ? 1+drop*2 : bored ? 1.5 : cos(beat*PI*2)*soul*1.5) - 2.2*air + 2.4*slump, dt)
  const wide = asleep || held || blink < 0 ? 0 : woke < .7 ? 1.15 : sigh > .5 && past < 1.9 ? .08 : slump > .1 ? .32 : bored ? .4 : tune > .5 ? .3 : yawn < 2.6 ? 1-bump(yawn,2.6) : soul > .62 ? 0 : idle ? .62-.35*min(1,drowsy/DOZE) : .62
  Object.assign(pose, {
    lean, nod, breath: (breath+1)/2 *(1-air) + 2.6*air - .7*slump, lids: max(0,min(1.15,lids.to(wide,dt))),
    say, chin, tune, yaw: max(-1,min(1,waist.to(asleep || tune ? 0 : side,dt))),
    headTilt: .07*slump + (tune ? .07*tune : idle ? -.05*drop : bored ? .04 : held ? -.12 : .05*soul*sin(turn-.5)),
    look: look.to(tune ? 1 : eye,dt), brow: bored ? .6 : woke < .7 ? 1 : idle ? .9 : max(.6,soul), smile: idle || bored ? -1 : 0, mask, out, slump, sigh: asleep ? -1 : past/2.6,
    yawn: yawn < 2.6 ? bump(yawn,2.6) : 0,
    ears: twitch.map(t => (t < 0 ? sin(-t/.3*PI) : 0) + (woke < .7 ? .6 : bored || idle ? -.5 : 0) + .4*air - .5*slump),
    hair: max(-3,min(3,lock.to(-lean*1.2 - body.v*.12,dt))), scarf: max(-3,min(3,wool.to(-body.v*.35,dt))),
    tail: tail.to(asleep ? .1*breath : idle ? .35*sin(time*1.1) : bored ? (time%2.2 < .3 ? 1 : -.2) : sin(turn*2)*soul, dt),
    shoulder: (idle ? 0 : max(0,1-stroke*5)*soul) + 2.2*air - .8*slump,
  })
}

/** When the guitar has the stage to itself: the light gathers on him then. */
let soloing = 0            // 0..1, eased
let vLogit = -9, judgeTick = 0, lastTick = 0
let soloPos = 0, soloOn = false, soloArmed = false
let soloDur = 0, soloCool = 0, soloWait = 0, soloDrive = 0
let songAge = 0, idleFor = 0, voiceTime = 0, hadVoice = false
let leadHits = 0, leadMiss = 0, voiceBack = 0
let hitRate = 0, baseRate = 0, prevEarStrokes = -1, prevBar = -1

function solo(dt, idle, voiced) {
  if (dt <= 0) return
  if (soloCool > 0) soloCool = Math.max(0, soloCool - dt)

  const dEar = prevEarStrokes < 0 ? 0 : ear.strokes >= prevEarStrokes ? ear.strokes - prevEarStrokes : ear.strokes
  prevEarStrokes = ear.strokes
  const bar = Math.floor(beat / 4)
  const barCrossed = prevBar >= 0 && bar > prevBar
  prevBar = bar

  const ticked = judgeTick !== lastTick
  if (ticked) lastTick = judgeTick

  if (idle) {
    idleFor += dt
    if (soloOn) { soloOn = false; soloCool = 8 }
    soloArmed = false; soloWait = 0; soloDrive = 0; hitRate = 0
    leadHits = 0; leadMiss = 0; voiceBack = 0
    if (idleFor >= 3) {
      songAge = 0; voiceTime = 0; hadVoice = false; baseRate = 0; vLogit = -9
    }
  } else {
    idleFor = 0
    songAge += dt

    const hits = (stroke === 0 ? 0.5 : 0) + Math.min(3, dEar) * 0.5
    hitRate += (hits / dt - hitRate) * Math.min(1, dt / 2.5)
    if (!soloOn) {
      const tau = songAge < 3 ? 1.5 : Math.min(25, songAge * 1.5)
      baseRate += (hitRate - baseRate) * Math.min(1, dt / tau)
    }

    const rel = usual > 1e-4 ? levelNow / usual : 1
    const quietNow = rel < 0.88 || ear.full < 0.48
    const sLoud = Math.max(0, Math.min(1, (rel - 1.0) / 0.35))
    const sFull = Math.max(0, Math.min(1, (ear.full - 0.62) / 0.28))
    const freshForce = ear.t - ear.stroke < 1.2 ? ear.force : 0
    const sForce = Math.max(0, Math.min(1, (freshForce - 0.45) / 0.45))
    const rateRel = hitRate / Math.max(1.2, baseRate)
    const sRate = Math.max(0, Math.min(1, (rateRel - 1.08) / 0.52)) * Math.max(0, Math.min(1, (hitRate - 1.2) / 1.8))

    const strong = sLoud * 0.55 + sFull * 0.45
    const lively = sRate * 0.65 + sForce * 0.35
    const raw = quietNow ? 0 : Math.max(strong, lively) * 0.8 + Math.min(strong, lively) * 0.2
    soloDrive += (raw - soloDrive) * Math.min(1, dt / 1.2)

    const hasGuitar = strings()

    if (ticked) {
      const vBack = vLogit > -1.5 || vLogit > gLogit
      if (vLogit > -2 || (vLogit > -3 && vLogit > gLogit)) {
        voiceTime++
        if (voiceTime >= 15) hadVoice = true
      }
      if (soloOn) {
        voiceBack = vBack ? voiceBack + 1 : 0
      } else if (soloCool <= 0) {
        const lead = hasGuitar && gLogit > -3 && vLogit < -2.5 && gLogit - vLogit >= 1.6
        if (lead) { leadHits++; leadMiss = 0 }
        else if (leadHits > 0 && leadMiss === 0 && !vBack) leadMiss = 1
        else { leadHits = 0; leadMiss = 0 }
      } else {
        leadHits = 0; leadMiss = 0
      }
    }

    const eligible = hadVoice || songAge >= 40
    const inst = !hadVoice && (songAge >= 60 || voiceTime < 3)

    if (soloOn) {
      soloDur += dt
      const peakEnd = inst && soloDur >= 6 && soloDrive < 0.34
      if (soloDur >= 60 || (soloDur >= 3 && (voiceBack >= 2 || !hasGuitar || peakEnd))) {
        soloOn = false
        soloCool = 8
        leadHits = 0; leadMiss = 0; voiceBack = 0
      }
    } else {
      const need = soloArmed ? 3 : soloDrive >= 0.38 ? 3 : 4
      const ready = hasGuitar && eligible && soloCool <= 0 && leadHits >= need
      if (!ready || (inst && soloDrive < (soloArmed ? 0.5 : 0.62))) {
        soloArmed = false
        soloWait = 0
      } else {
        soloArmed = true
      }

      if (soloArmed) {
        soloWait += dt
        const phase = ((beat % 4) + 4) % 4
        if (!ear.period || phase < 0.25 || phase > 3.85 || barCrossed || soloWait >= 2) {
          soloOn = true
          soloArmed = false
          soloWait = 0
          soloDur = 0
          voiceBack = 0
          leadHits = 0
          leadMiss = 0
        }
      }
    }
  }

  soloPos = soloOn ? Math.min(1, soloPos + dt / 1.2) : Math.max(0, soloPos - dt / 0.8)
  soloing = soloPos * soloPos * (3 - 2 * soloPos)
}

// He lives on guitar songs. Unfed he grows gloomy and fades away; his stool, the lamp and the record player stay and wait for him.
// So many seconds a full heart lasts without a guitar: from where it begins, five minutes.
const LASTS = 500
let heart = .6                       // 0 gone .. 1 as happy as can be
let gloom = 0, joy = 0
let gLogit = PLAYED, gHeard = 0, vHeard = 0
let warm = 0, glow = 0

const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x
const ease = (v, to, tau, dt) => v + (to - v) * (1 - Math.exp(-dt / tau))

function feedHeart(dt, idle) {
  dt = min(max(dt, 0), .25)
  gHeard = max(0, gHeard - dt)
  vHeard = max(0, vHeard - dt)

  const sound = quiet < 1 && strength > .06
  const sure = min(1.2, max(0, (gLogit - PLAYED) / 4))
  const feeding = strings() && !idle && drowsy < DOZE && sound && sure > 0

  warm = ease(warm, feeding ? 1 : 0, feeding ? 20 : 15, dt)
  if (feeding) {
    const loud = min(1.2, (strength - .06) / .64)
    const strokes = .6 + .55 * clamp01(attacks * 6)
    const dose = min(1.5, loud * strokes * sure)
    heart = min(1, heart + .0025 * dose * warm * dt)
  } else {
    heart = max(0, heart - dt / LASTS)
  }

  // Called back to an empty stool he is there within some seconds.
  glow = ease(glow, feeding ? .72 : 0, feeding ? (heart < .1 ? 3 : 18) : 10, dt)
  if (!feeding && glow < .001) glow = 0
  gloom = ease(gloom, clamp01((.55 - heart) / .35), 20, dt)
  joy = ease(joy, clamp01((heart - .6) / .3), 20, dt)
}

function seen() {
  const t = clamp01(heart / .35)
  return max(t * t * (3 - 2 * t), glow)
}

/** He has faded away: the stool, the lamp and the record player are left alone until a guitar is heard. */
const vacant = () => seen() < .1

// The speaker beside him plays all that is neither guitar nor singing.
let box = 0, thump = 0
let boxLoud = -80, boxSil = 1, lowBand = 0, drum = 0, lowAt = -9, hitPeak = 0, hitGap = 1

function amp(dt) {
  boxSil = min(1, boxSil + dt)
  drum *= Math.exp(-dt / 2)
  const silent = boxSil > .3 || !ear.usual
  if (silent) { lowBand *= Math.exp(-dt / .5); hitPeak = 0 }
  const ref = max(ear.usual ? ear.usual.loud : -55, -55)
  const loud = silent ? 0 : min(1, max(0, (boxLoud - ref + 18) / 24))
  const his = gHeard > 0
  const target = his ? min(.6, (drum * .55 + lowBand * .28) * loud) : loud
  box += (target - box) * (1 - Math.exp(-dt / (target > box ? .15 : .6)))
  if (box < .001 && !target) box = 0
  thump *= Math.exp(-dt / .09)
  hitGap = min(1, hitGap + dt)
  if (hitPeak > 0 && hitGap >= .125) { thump = max(thump, hitPeak); hitGap = 0 }
  if (thump < .001) thump = 0
  hitPeak = 0
}

function strings() { return playedFor < HOLD }
const greeting = () => !greeted && time < LONG, slow = () => resting() && !greeting() && box <= .05
// Only a guitar keeps him up. Where it is silent for a line or two he sings on.
const GRACE = 10
function resting() { return !strength || quiet >= 2 || playedFor >= GRACE }
// What is drawn is seen a moment after it was heard, so he is that much ahead.
const LATE = .055
function step(dt = !slow() ? 1 / 30 : drowsy >= DOZE && !vacant() ? .2 : .1) {
  time += dt
  quiet += dt
  stale += dt
  sungFor += dt
  playedFor += dt
  drowsy = resting() ? drowsy + dt : 0
  if (!resting()) greeted = true // once cut short, the greeting does not come back halfway through
  if (quiet > 3 && ear.usual) ear.forget()
  if (drowsy > FORGOTTEN) gone = true
  stroke += dt
  const idle = resting(), voiced = stale < .16 && sungFor < HOLD && ear.sings && soloing < .5 // a crying lead guitar passes for a singer
  const asleep = drowsy >= DOZE
  const plays1 = !idle && quiet < .2, empty = vacant()
  // The lamp burns for him, and flickers over the stool when he is gone; the stage is there only when he plays.
  fade = plays1 || empty ? min(1,fade+dt) : max(0,fade-dt/2)
  ground = plays1 ? min(1,ground+dt) : max(0,ground-dt/2)
  wire(dt, plays1 || empty, empty)
  volume += ((quiet < .2 ? strength : 0) - volume) * min(1, dt * 4)
  // How much he gives himself to it: more the fuller the song. But now and then, nobody knows why, he has had enough of it for a while.
  mood -= idle || soloing > 0 ? 0 : dt
  if (soloing > 0 && bored) {
    bored = false
    mood = 35 + Math.random()*70
  }
  if (mood < 0) {
    bored = !bored
    mood = bored ? (5 + Math.random()*8) * (1 - .5*joy + .9*gloom) : 35 + Math.random()*70
  }
  soul += ((idle ? 0 : bored ? .08 : min(1, (.45 + .55*ear.full) * (1 + .35*joy - .45*gloom))) - soul) * min(1, dt*1.5)
  const was = Math.floor(beat*2)
  if (!idle && quiet < .2) {
    const off = ear.period ? (ear.t + LATE - ear.beatAt)/ear.period - beat : 0
    beat = max(beat, beat + dt/(ear.period || .6) + max(-.5*dt, min(.5*dt, (off - round(off))*dt*3)))
  }
  strum(dt,idle,was)
  solo(dt, idle, voiced)
  feedHeart(dt, idle)
  amp(dt)
  const held = voiced && ear.drawn > .85
  note += dt
  // One chord to a bar, held still; a little before the next the fingers let go and slide there.
  const bar = Math.floor((beat+.3)/4)
  change += ((!idle && strings() && beat > 1 && (beat+.3)%4 < .4 ? 1 : 0) - change) * min(1, dt*18)
  plays += ((!idle && strings() ? 1 : 0) - plays) * min(1, dt*3)
  if (!strings() && voiced && ear.drawn > .7 && note > 2.5) note = 0
  fret += ((idle || !strings() ? 0 : [0, 5, 2, -2][bar % 4]) - fret) * min(1, dt*14)
  Object.assign(pose, {
    idle, voiced: !!voiced, mouth: voiced ? ear.open : 0,
    plead: 0, hit: stroke === 0, asleep, gone, bored, soul, down: !idle && !voiced, 
    strum: half(hand), buzz, downstroke: down, change,
    fret: half(fret),
    fade, ground, lamp, box, thump, plays, reach, solo: soloing, gloom, joy, seen: seen(), strumX: half(-1.5*off), light: round(200 * fade * lamp * (.92 + volume * .08 + .015 * sin(time * 2))) / 200
  })
  live(dt, { idle, asleep, held, voiced: !!voiced })
  if (greeting()) { greet(time, pose); pose.ground = pose.fade }
  else if (pose.seen < 1) {
    // He leaves as he came, as a ghost: paler and thinner, and a little off his stool.
    pose.ghost = min(1, (1-pose.seen)*1.5)
    pose.shows = pose.seen
    pose.float = 5*(1-pose.seen)**2
  }
  else if (pose.ghost > 0) {
    // A guitar that starts in the middle of the greeting calls him to life within a moment, not at a stroke.
    pose.ghost = max(0, pose.ghost - dt*1.4)
    pose.shows += (1 - pose.shows)*min(1, dt*5)
    pose.float *= max(0, 1 - dt*5)
  }
  pose.eyesClosed = pose.lids < .12
  draw()
  return pose
}

const LETTERS = [['1..','1..','11.','1.1','1.1'],['...','.11','1.1','1.1','.11'],['1','.','1','1','1'],['...','111','.1.','1..','111'],['...','111','.1.','1..','111']]
/** What he says when he sighs: "haizz", letter after letter on a breath that rises and thins out. */
function haizz(t) {
  let x = CENTER+22
  if (t < .8) for (const [a,b,k] of [[0,0,1],[3,-1,.7],[-2,1,.6]]) p.ell(CENTER+20+t*9+a,32-t*4+b,sin(t/.8*PI)*2*k,sin(t/.8*PI)*1.4*k,0xb4c4cc,false)
  LETTERS.forEach((rows, i) => {
    const age = t-i*.09
    if (age > 0 && age < .95) {
      const y = 25-i*1.2-age*7+sin(age*7+i)*.7, left = x+age*3, each = c => rows.forEach((row,j) => [...row].forEach((q,k) => q === '1' && c(left+k,y+j)))
      each((a,b) => p.rect(half(a)-.5,half(b)-.5,2,2,0x30202c))
      each((a,b) => p.rect(half(a),half(b),1,1,age > .72 ? 0x93a4b0 : 0xffefd2))
    }
    x += rows[0].length+1.5
  })
}

function draw() {
  const away = pose.seen < .02, ghostly = pose.ghost > 0 && !away
  p.base.fill(0)
  if (pose.ground) floor(pose)
  sheet(()=>{
    speaker(pose, time)
    stool(pose, time)
    if (ghostly) keep()
    if (away) return
    if (ghostly) p.at(0, -half(pose.float), () => cat(pose, time)); else cat(pose, time)
  })
  // Sample only the figure, before adding scenery or the sleeping z: 56 by 50 cells for the window, so that it knows where to take the mouse.
  if (host && (canvas.clientWidth !== lastWidth || time >= nextMask)) {
    let mask = ''
    const look = () => { for (let y=2;y<H;y+=4) for (let x=2;x<W;x+=4) mask += p.base[y*W+x] ? '1' : '0' }
    if (ghostly && pose.shows < .2) absent(look); else look() // nobody can touch what does not show yet
    if (mask !== lastMask || canvas.clientWidth !== lastWidth) host.postMessage('mask:'+mask)
    lastMask = mask
    lastWidth = canvas.clientWidth
    nextMask = time + .1
  }
  const z = (drowsy-DOZE)%7
  if (!away) sheet(()=>{
    if (note < 1.6 && !pose.idle) {
      const x = CENTER+28+half(sin(note*4)*2), y = 37-half(note*14)
      p.ell(x+.5,y+.5,1.4,1,0xffd27a,false)
      p.rect(x+1.5,y-5,.5,6,0xffd27a)
      p.rect(x+2,y-5,1.5,1,0xffd27a)
    }
    if (greeting()) sign(time)
    if (ghostly) absent(() => sign(time))
    if (pose.sigh > 0 && pose.sigh < 1.35) haizz(pose.sigh)
    if (pose.asleep && z<2) {
      const y = 17-half(z*5)
      p.rect(CENTER+29,y,5,1,0xffefd2)
      p.line(CENTER+33,y,CENTER+29,y+4,.5,0xffefd2)
      p.rect(CENTER+29,y+4,5,1,0xffefd2)
    }
  })
  compose(rgba, pose, time)
  if (ghostly) haunt(rgba, pose, time, to => compose(to, pose, time))
  ctx.putImageData(frame,0,0)
}

window.cat = { feed, step, pose, ear }
const host = window.chrome?.webview
host?.addEventListener('message', e=>feed(e.data))
let last = 0, nextMask = 0
// At rest it sleeps between two pictures: asking for every one the screen could show costs more than drawing them.
function tick(now) {
  const every = !slow() ? 1000/30 : drowsy >= DOZE && !vacant() ? 200 : 100
  if (now-last >= every-1) {
    step(Math.min(.25,(now-last)/1000))
    last = now
  }
  if (slow() && (!fade || vacant())) setTimeout(()=>tick(performance.now()),every)
  else requestAnimationFrame(tick)
}
requestAnimationFrame(tick)
