import { Pixels, W, mix } from './pixels.js'
import { Ear } from './ear.js'

const ear = new Ear(), p = new Pixels()
const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d')
const frame = ctx.createImageData(160, 100), rgba = new Uint32Array(frame.data.buffer)
const { sin, cos, round, min, max, PI } = Math
const pose = { fret: 0 }
let time = 0, quiet = 0, stale = 3, stroke = 1, volume = 0, strength = 0, beat = 0
let sungFor = 9, playedFor = 9, drowsy = 0, gone = false, nap = 0, fade = 0, lastMask = '', lastWidth = 0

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
    if (!stale && ear.strokes !== count) stroke = 0
    level = max(level, 10 ** (heard[0] / 20))
  }
  if (level > .00018) {
    quiet = 0
    strength = min(1, Math.sqrt(level * 4))
  }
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
  volume += ((quiet < .2 ? strength : 0) - volume) * min(1, dt * 4)
  if (!idle && quiet < .2) beat += dt / (ear.period || .6)
  const held = voiced && ear.drawn > .85
  Object.assign(pose, {
    idle, voiced: !!voiced, mouth: voiced ? ear.open : 0,
    asleep, gone, down: !idle && !voiced, eyesClosed: asleep || held || time % 4.7 < .14,
    tilt: held ? -.11 : 0,
    sway: idle ? 0 : round(sin(beat * PI / 2) * volume * 3),
    nod: round(idle ? drop*4 + sin(time * 2) * .7 : cos(beat * PI * (volume < .45 ? 1 : 2)) * volume),
    strum: !idle && playedFor < HOLD && stroke < .23 ? round(-sin(stroke * 2 * PI / .23) * (1 + 3 * ear.force)) : 0,
    fret: [0, 5, 2, -2][Math.floor(beat / 12) % 4],
    light: fade * (.92 + volume * .08 + .015 * sin(time * 2))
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

function head() {
  for (const s of [-1, 1]) {
    const earShape = (x, y, w, h, c) => p.poly([[s*x,y],[s*(x+w),y+h],[s*(x-14),y+h-4]],c)
    earShape(21, 9, 3, 23, ink)
    earShape(20, 12, 2, 19, fur)
    earShape(19, 16, 1, 13, 0xd78b7b)
  }
  oval(0, 34, 23, 16, fur)
  p.ell(0, 40, 19, 9, cream, false)
  for (const s of [-1, 1]) {
    const shape = (points,c) => p.poly(points.map(([x,y]) => [s*x,y]), c)
    shape([[0,19],[4,16],[12,17],[19,21],[23,28],[22,36],[18,31],[18,34],
      [11,29],[13,33],[5,28],[7,31],[1,26],[0,23]], black)
    shape([[2,20],[6,18],[13,19],[18,23],[12,21],[8,21],[14,25],[7,23]],0x423947)
    p.line(s*16,22,s*19,25,0,0x6d5960)
    const x = s*10, y = pose.down ? 37 : 35
    if (!pose.eyesClosed) {
      p.rect(x-3,y,7,3,0xfffbdf)
      p.rect(x-2,y,4,3,0x514041)
      p.rect(x-1,y,2,3,black)
      p.dot(x+1,y+1,cream)
    }
    p.rect(x-4,y-1,9,pose.eyesClosed ? 1 : 2,ink)
    p.rect(x-2,y-3,5,1,0xa18a79)
    p.rect(s*15-2,40,5,2,0xe6aa94)
    for (const d of [-1,1]) p.line(s*18,41+d,s*27,41+3*d,0,0x715555)
  }
  p.rect(-2,39,5,2,0x985c59)
  p.dot(0,41,ink)
  const h = round(pose.mouth*5)
  if (h) {
    p.ell(0,44,2,h/2,0x522638,false)
    if (h > 2) p.rect(-1,45,3,1,0xf69681)
  } else p.rect(-2,43,5,1,ink)
}

function check(x,y,cols,rows) {
  p.rect(x-1,y-1,cols*4+2,rows*4+2,ink)
  for (let i=0;i<cols;i++) for (let j=0;j<rows;j++)
    p.rect(x+i*4,y+j*4,4,4,[[black,0x99959a],[0x777982,0xfff7e3]][i%2][j%2])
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
  for (const d of [-2,0,2]) p.line(-18,72+d,43,60+d,0,0xffedb7)
  oval(grip,72-round(grip/5),4,4,fur)
  for (let i=-2;i<=2;i+=2) p.rect(grip+i,68-round(grip/5),1,3,cream)
  p.line(-18,61,-22,65,6,ink)
  p.line(-18,61,-22,65,5,blue)
  p.line(-22,65,-15,69+pose.strum,5,denim)
  oval(-12,71+pose.strum,5,4,fur)
  p.rect(-12,69+pose.strum,3,1,cream)
}

const boards = new Pixels()
// A tall round bar stool: the feet rest on its rung.
const LIFT = 13
function stool() {
  const wood = 0x8a5638, pale = 0xb67a4c
  for (const s of [-1,1]) {
    p.line(76+15*s,68,76+24*s,97,2,ink)
    p.line(76+15*s,68,76+24*s,97,1,wood)
  }
  p.rect(56,78,41,3,ink)
  p.rect(57,79,39,1,pale)
  p.rect(53,89,47,3,ink)
  p.rect(54,90,45,1,wood)
  p.ell(76,66,24,5,ink,false)
  p.ell(76,66,23,4,wood,false)
  p.ell(76,65,22,3,pale,false)
}

function draw() {
  p.base.fill(0)
  if (fade) for (let y=74;y<99;y++) {
    const w = round(69*Math.sqrt(1-((y-86)/13)**2))
    for (let x=-w;x<=w;x++) {
      const seam = y%5===0 || (x+160+Math.floor(y/5)*19)%39===0
      const glow = max(0,1-(x/61)**2-((y-85)/11)**2)
      boards.dot(80+x,y,seam ? 0x422d36 : mix(0x503642,0xe09a5e,glow*pose.light))
    }
  }
  if (fade) boards.ell(78,89,31,4,0x49303a,false)
  stool()
  for (const s of [-1,1]) {
    oval(76+11*s,81-LIFT,7,9,0x36384e)
    oval(76+13*s,88-LIFT,7,3,fur)
  }
  p.at(76+pose.sway,-LIFT,()=>{
    oval(0,65,19,15,blue)
    p.tilt(0,44,pose.tilt,()=>p.at(0,pose.nod,()=>p.grow(0,50,.84,head)))
    check(-16,49,8,2)
    p.line(-2,57,1,60,0,cream)
    p.line(4,57,1,60,0,cream)
    p.at(0,3,guitar)
    check(-13,53,2,3)
  })
  // Sample only the figure, before adding scenery or the sleeping z.
  if (host && (canvas.clientWidth !== lastWidth || time >= nextMask)) {
    let mask = ''
    for (let y=1;y<100;y+=2) for (let x=1;x<160;x+=2)
      mask += p.base[y*W+x] ? '1' : '0'
    if (mask !== lastMask || canvas.clientWidth !== lastWidth) host.postMessage('mask:'+mask)
    lastMask = mask
    lastWidth = canvas.clientWidth
    nextMask = time + .1
  }
  const z = (drowsy-DOZE)%7
  if (pose.asleep && z<2) {
    const y = 17-round(z*5)
    p.rect(105,y,5,1,cream)
    p.line(109,y,105,y+4,0,cream)
    p.rect(105,y+4,5,1,cream)
  }
  for (let y=0,i=0;y<100;y++) for (let x=0;x<160;x++,i++) {
    const cat = p.base[y*W+x], c = cat || (fade && boards.base[y*W+x])
    const shadow = y>=86 ? max(0,1-((x-76)/26)**2-((y-92)/4)**2) : 0
    if (c) rgba[i] = (round(cat ? 255 : 255*fade+85*shadow*(1-fade))<<24) | (c&255)<<16 | (c&65280) | (c>>16&255)
    else if (shadow) rgba[i] = (round(85*shadow)<<24)|0x281d21
    else {
      const edge = max(0,min(1,(14+.57*y-Math.abs(x-80))/12))
      const alpha = edge*pose.light*(115-y*.85)*max(0,min(1,y/8,(84-y)/10))
      rgba[i] = alpha < .5 ? 0 : (round(alpha)<<24) | 0x94dcff
    }
  }
  for (let k=0;fade && k<12;k++) {
    const y = 8+Math.floor((k*31+time*3)%65)
    const x = round(80+(.48*y+5)*sin(k*15+time*.21))
    if (!p.base[y*W+x]) rgba[y*160+x] = (round(fade*(130+65*sin(k+time)))<<24)|0xc3efff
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
