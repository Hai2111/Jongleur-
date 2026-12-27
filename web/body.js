import { p as canvas, half, W, H, X0, S } from './sheet.js'
import { Pixels } from './pixels.js'

let p = canvas
// How far he is turned to one side, -1 to 1, and where a point of his face goes then: the middle travels most, the rim not at all.
let yaw = 0
const turned = (x, far) => half(x+yaw*far*(1-(x/19)**2))

// Cache opaque runs only, so the stool still shows through the gaps.
function sprite(draw) {
  p = new Pixels()
  p.grow(X0*S,0,S,()=>p.at(76,0,draw))
  const runs = []
  for (let i=0;i<W*H;) {
    if (!p.base[i]) { i++; continue }
    const start = i
    while (p.base[i] && Math.floor(i/W) === Math.floor(start/W)) i++
    runs.push({ start, pixels: p.base.slice(start,i) })
  }
  p = canvas
  return (x,y)=>{
    const offset = S*(x+y*W)
    for (const run of runs) p.base.set(run.pixels,run.start+offset)
  }
}

const ink = 0x2b2230, black = 0x2b2734, slate = 0x474152, shine = 0x6c6576
const cream = 0xfbe6cc, white = 0xfff8ea, sand = 0xd6ae98, pink = 0xeda596
const rose = 0xb8656a, brown = 0x5a3638, rust = 0x9a5a40, amber = 0xcf8a4e
const hide = 0x74473f, tan = 0xa06a52
const honey = 0xe9b06c, gold = 0xf6d59c
const navy = 0x33455a, denim = 0x466a7a, blue = 0x6d95a0, sky = 0xb4d0cd
const sides = [-1, 1]

function fill(x, y, w, h, color) {
  p.ell(x, y, w, h, color, false)
}

function oval(x, y, w, h, color) {
  fill(x, y, w+.5, h+.5, ink)
  fill(x, y, w, h, color)
}

function stroke(x, y, u, v, color) {
  p.line(x, y, u, v, .25, color)
}

function ear(s, flick) {
  const x = s*(17-2.5*flick), y = 4-1.5*Math.min(1,flick)
  p.poly([[s*5,12],[x-2.5*s,y+1],[x-s,y],[x+.5*s,y+1],[s*17.5,12],[s*18,18]],ink)
  p.poly([[s*6.5,12],[x-2*s,y+2],[x-s,y+1],[x,y+2],[s*17,13],[s*17,18]],black)
  p.poly([[s*8.5,12],[x-2*s,y+3.5],[x-s,y+3.5],[s*16,14],[s*16,17]],rose)
  p.poly([[s*10,12],[x-2.5*s,y+5],[s*14.5,14]],pink)
}

function curtain(s, swing) {
  const poly = (pts,c) => p.poly(pts.map(([x,y]) => [turned(x,3),y]),c), stroke = (x,y,u,v,c) => p.line(turned(x,3),y,turned(u,3),v,.25,c)
  // Parted in the middle, it sweeps off the brow and falls to either side, the longest lock at the cheek.
  const a = s<0 ? 0 : -1
  poly([[0,8.5],[s*9,8.2],[s*14,10.5],[s*17,14.5],[s*18,19],[s*18+swing*.6,22.5],
    [s*17+swing*.8,26+a],[s*15,19],[s*13+swing*.7,22.5+a],[s*11.5,16.5],
    [s*8.5+swing*.5,19+a],[s*6,14.5],[s*3.5+swing*.3,15+a],[0,10]],black)
  poly([[s*2,10],[s*6,9.7],[s*10.5,10.8],[s*14.5,14],[s*16,18],[s*12,14],[s*7,11.8]],slate)
  // Strands run with the fall of each lock.
  stroke(s*2,10.8,s*5,13,slate)
  stroke(s*6,12.5,s*8.5,17,slate)
  stroke(s*11,14.5,s*13,20.5,slate)
  stroke(s*16,18,s*16.8+swing*.7,23.5,slate)
  stroke(s*4,10,s*7,10.3,shine)
  stroke(s*8.5,11,s*11.5,12.8,shine)
  if (s>0) {
    stroke(0,8.5,-.5,11.5,ink)
    stroke(-2+swing*.3,6,.5,8.5,black)
    stroke(-1.5+swing*.3,6,1,8.5,black)
    stroke(3+swing*.4,6.5,1,8.5,black)
  }
}

function eye(s, pose) {
  const x = turned(s*7,3.5), h = half(6.5*pose.lids), low = 26, top = low-h
  const pupil = x+half(Math.max(-1.5,Math.min(1.5,1.2*pose.look+yaw))), arch = Math.max(0,pose.brow)
  p.line(x-2*s,18-1.5*arch,x+s,17.5,.5,brown)
  stroke(x+s,17.5,x+2.5*s,18,brown)
  if (h > 0) {
    fill(x,top+h/2,s*yaw > .4 ? 3 : 3.5,h/2,white)
    // Clip the iris under the lid so it stays round through a blink.
    for (let y=0;y<h;y+=.5) {
      const w = half(Math.sqrt(Math.max(0,7.5-(y-2.7)**2)))
      p.rect(pupil-w,low-.5-y,2*w+.5,.5,y<1 ? gold : y<2.5 ? amber : rust)
      if (y>=1) p.rect(pupil-1,low-.5-y,2.5,.5,black)
    }
    if (h>=2) p.rect(pupil-1,top+.5,1,1,white)
    stroke(x-1.5,low+.5,x+1.5,low+.5,sand)
  }
  // The upper lid, turned down a little at both ends; shut, it hangs as a soft arc.
  const bend = !h ? -1.5 : pose.bored ? 0 : 1, w = s*yaw > .4 ? 3 : 3.5     // the far eye looks narrower
  p.line(x-1.5,top,x+1.5,top,.5,ink)
  p.line(x-w,top+bend,x-1.5,top,.5,ink)
  p.line(x+1.5,top,x+w,top+bend,.5,ink)
}

// The size of each mouth wide open, as half width and half height: tall for a, broad for e and i, round for o, small for u.
const VOWELS = { a: [4,3.4], e: [5,2.2], i: [5,1.6], o: [3,3.2], u: [1.9,2], m: [0,0] }
function muzzle({ mouth, yawn, smile, say = 'a' }) {
  const open = say==='m' && !yawn ? 0 : Math.max(yawn,mouth)
  for (const s of sides) fill(s*2,28.5,3+open,2.5+open,white)
  if (open>.05) {
    // Even a soft note opens it enough to be seen.
    const k = .4+.6*Math.sqrt(open), [W,T] = yawn ? [4,3.5] : VOWELS[say], w = W*k, h = T*k, y = 28+h
    oval(0,y,w,h,brown)
    if (h>1.2 && w>2) p.rect(-half(w*.6),y-h+.5,2*half(w*.6),1,white)
    if (say==='i' && !yawn) p.rect(-half(w*.6),y+h-1.5,2*half(w*.6),1,white)
    else if (h>1.5) fill(0,y+h*.55,w*.6,h*.4,pink)
  } else {
    for (const s of sides) {
      stroke(0,28,s,29,brown)
      stroke(s,29,s*2.5,29,brown)
      stroke(s*2.5,29,s*3.5,28.5-smile,brown)
    }
  }
  p.poly([[-1.5,26],[1.5,26],[0,28]],rose)
  p.rect(-.5,26,1,.5,pink)
}

const SLIM = .95
function face(pose) {
  p.at(-yaw,0,()=>{ for (const s of sides) ear(s*SLIM,pose.ears[s<0 ? 0 : 1]) })
  // A round skull with soft cheeks: outline, shade below and to the right, light fur.
  fill(0,22,17,13.2,ink)
  for (const s of sides) fill(s*8,26,9.1,8,ink)
  fill(0,22,16.5,12.7,sand)
  for (const s of sides) fill(s*8,26,8.6,7.5,sand)
  fill(-.5,21.5,16,12.2,cream)
  for (const s of sides) fill(s*8-.5,25.5,8.1,6.8,cream)
  for (const s of sides) curtain(s*SLIM,pose.hair)
  p.at(0,-2*(pose.chin ?? 0),()=>{
    for (const s of sides) {
      eye(s*SLIM,pose)
      const x = turned(s*11.5,3)
      fill(x,28,2+.5*pose.soul,1,pink)
      stroke(x+s,27,s*23+yaw*1.5,25.5,white)
      stroke(x+s,29,s*22+yaw*1.5,30.5,white)
    }
    p.at(yaw*4,0,()=>muzzle(pose))
  })
  if (pose.mask>.05) veil(pose)
}

// How far the face reaches to either side at height y.
const girth = y => Math.max(17*Math.sqrt(Math.max(0,1-((y-22)/13.2)**2)),8+9.1*Math.sqrt(Math.max(0,1-((y-26)/8)**2)))

/** The scarf pulled up over his mouth, just below the nose. It lies on the head and moves with it, and blows out when he breathes or mumbles into it. */
function veil(pose) {
  const puff = half(Math.max(pose.out,pose.mouth*.6,pose.yawn)), down = half((1-pose.mask)*7)
  for (let y=28;y<36;y+=.5) {
    const w = half(girth(Math.min(y,33.5)))
    for (let x=-w;x<=w;x+=.5) {
      const u = x-yaw*4, edge = 28.5+down+Math.min(2.5,(u/9)**2)-(Math.abs(u)<4 ? puff*.5 : 0)
      if (y<edge) continue
      if (y<edge+.5 || Math.abs(x)>w-.5) { p.rect(x,y,.5,.5,ink); continue }
      const i = Math.floor((u+48)/3), j = Math.floor((y-28.5-down-(u/9)**2+puff+12)/3), odd = (i+j)&1
      const dim = x>9 || y>33 || (y>32+puff && Math.abs(u)<6)
      p.rect(x,y,.5,.5,odd ? (dim ? black : slate) : dim ? 0xd3c9c0 : white)
    }
  }
}

function scarf(pose) {
  for (let j=0;j<6;j++) {
    const x = 10+j*.6+pose.scarf*(j/5)**2, y = 38+2*j
    p.rect(x-3.5,y,7,2.5,ink)
    for (let i=0;i<3;i++) p.rect(x-3+i*2,y,2,2,(i+j)%2 ? white : black)
    if (j===5) for (let i=-2;i<=2;i++) p.rect(x+i,50,.5,1.5,white)
  }
  for (let i=-6;i<6;i++) {
    const x = i*2, y = 35-half((i+.5)**2*.08)
    p.rect(x,y-.5,2,7,ink)
    for (let j=0;j<3;j++) p.rect(x,y+j*2,2,2,(i+j)&1 ? black : j===2 ? sky : white)
  }
  oval(10,38,3.5,3,black)
  p.rect(7.5,36,2.5,2.5,white)
  p.rect(10,38.5,2.5,2,sky)
}

function shirt() {
  p.poly([[-16,54],[-17,43],[-14,39],[-7,36],[7,36],[15,39],[18,45],[16,59],[-14,60]],ink)
  p.poly([[-15,54],[-16,43],[-13,39.5],[-7,37],[7,37],[14,39.5],[17,45],[15,58],[-14,59]],denim)
  p.poly([[-15,45],[-13,40],[0,37],[13,40],[10,48],[0,53]],blue)
  for (const s of sides) {
    p.poly([[0,41],[s*10,37],[s*8,45],[s*4,43],[0,47]],navy)
    p.poly([[s,41],[s*9,38],[s*7.5,44],[s*4,42]],sky)
  }
  stroke(0,46,0,52,sky)
  p.rect(1,47,1,1,white)
}

function leg(s, { x: swing, y: lift, turn, knee }) {
  const kx = s*12+swing*.25+yaw*2.5, ky = 64-knee, x = s*10+swing+yaw*1.5, y = (s<0 ? 75 : 79)+lift
  p.line(s*6,62,kx,ky,6.3,ink)
  p.line(kx,ky,x,y,4.8,ink)
  p.line(s*6,62,kx,ky,5.8,slate)
  p.line(kx,ky,x,y,4.3,slate)
  p.line(kx-2.5,ky+1,x-2.5,y-1,.75,shine)
  p.rect(x-4.5,y-1,9,2,navy)
  stroke(x-4,y-1,x+4,y-1,shine)
  if (s>0) {
    p.rect(kx-3,ky+3,5,4,navy)
    for (let i=-3;i<2;i+=2) p.rect(kx+i,ky+3,1,.5,blue)
  }
  shoe(s,x,y+3,-s*turn)
}

function shoe(s, x, y, angle) {
  p.at(half(x),half(y),()=>p.tilt(-s*3,2,angle,()=>{
    oval(s*2,0,7,3.5,brown)
    fill(s*2,-.5,6.5,2.5,hide)
    fill(s*5,-.5,3,1.5,tan)
    p.rect(s*2-6,1,12,1.5,cream)
    p.rect(s*2-5,2.5,10,.5,sand)
    for (let i=0;i<=2;i+=2) stroke(s*i,-2.5,s*(i-.5),-1,cream)
  }))
}

const seatTop = 61*S*W, seat = new Uint32Array(15*S*W)
const tailX = new Float32Array(97), tailY = new Float32Array(97)
function tail(swing) {
  // Save the stool edge where the tail slips behind it.
  seat.set(p.base.subarray(seatTop,seatTop+seat.length))
  // Sample the bend once, then paint the outline, fur and highlight.
  for (let i=0;i<=96;i++) {
    // One bent line: out from under the seat, down, and up again at the tip.
    const t=i/96, u=1-t, a=u**3, b=3*u*u*t, c=3*u*t*t, d=t**3
    tailX[i]=14*a+27*b+22*c+(31+swing*2)*d+swing*3*t
    tailY[i]=64*a+62*b+85*c+(69-Math.abs(swing))*d
  }
  for (let layer=0;layer<3;layer++) {
    for (let i=0;i<=96;i++) {
      const r=2.5-i/90, tip=i>=84
      if (layer===0) fill(tailX[i],tailY[i],r+.5,r+.5,ink)
      else if (layer===1) fill(tailX[i],tailY[i],r,r,tip ? sand : black)
      else fill(tailX[i],tailY[i]-.5,r*.45,r*.45,tip ? cream : slate)
    }
  }
  for (let i=0;i<seat.length;i++) if (seat[i]) p.base[seatTop+i] = seat[i]
}

// Half-height of the soundboard from the lower bout to the neck.
const profile = [2,6,8,9.5,10.5,11.5,12,12.5,13,13,13.5,13.5,13.5,13.5,
  13,13,12.5,12,11.5,10.5,9.5,9,8.5,8,8,8,8.5,9,9.5,10,10,10,10,9.5,
  9,8,7,5.5,3]

function soundboard() {
  for (let i=0;i<=76;i++) {
    const x = i/2-29, r = (profile[i>>1]+profile[(i+1)>>1])*.46
    p.rect(x,-r-.5,.5,2*r+3.5,ink)
    if (!i || i===76) continue
    p.rect(x,-r,.5,2*r+2,rust)
    p.rect(x,-r,.5,2*r,gold)
    if (i>1 && i<75) {
      p.rect(x,-r+1,.5,2*r-2,amber)
      p.rect(x,-r+1,.5,2*r-4,honey)
    }
  }
  p.poly([[-7,5],[0,2],[6,2],[4,5],[1,7],[-4,7.5]],brown)
  fill(-5,0,5.5,5.5,rust)
  fill(-5,0,5,5,gold)
  fill(-5,0,4.5,4.5,brown)
  fill(-5,0,4,4,black)
  p.rect(-20,-5,3,10,brown)
  p.rect(-18.5,-3,.5,6,white)
}

function neck() {
  p.rect(0,-2.5,45,5.5,ink)
  p.rect(0,-2,45,4,brown)
  for (let x=2;x<44;x+=2+x*.075) p.rect(x,-2,.5,4,amber)
  p.poly([[44,-2],[53,-4],[56,-3],[56,3.5],[53,4],[44,2.5]],ink)
  p.poly([[44,-1.5],[53,-3],[55,-2.5],[55,2.5],[53,3],[44,2]],rust)
  p.rect(44,-2,1,4.5,white)
  for (let x=47;x<=53;x+=3) for (const s of sides) {
    stroke(x,s*1.5,x,s*4,ink)
    oval(x,s*4,1,.5,gold)
    fill(x,s*1.5,.5,.5,white)
  }
}

function strings(pose, time) {
  // A stroke down sounds them all; the way up only brushes the thin ones, which lie lowest.
  const wave = half(Math.sin(time*92)*pose.buzz*1.4)
  for (let i=-1;i<=1;i++) {
    const y = i*1.5, mid = y+(pose.downstroke || i>=0 ? wave : 0)
    stroke(-19,y,-1,mid,white)
    stroke(-1,mid,44,i,gold)
  }
}

/** A limb that tapers from one joint to the next: outline, shade, and light on its upper side. */
function limb(x, y, r, u, v, q, shade, light, shine) {
  const n = Math.ceil(Math.hypot(u-x,v-y)*1.4)
  for (const [grow,dy,c] of [[.5,0,ink],[0,0,shade],[-1,-.8,light]])
    for (let i=0;i<=n;i++) { const t = i/n; fill(x+(u-x)*t,y+(v-y)*t+dy,(r+(q-r)*t)+grow,(r+(q-r)*t)+grow,c) }
  if (shine) stroke(x+(u-x)*.15-.5,y+(v-y)*.15-r*.75,x+(u-x)*.75-.5,y+(v-y)*.75-q*.75,shine)
}

/** A long sleeve from the elbow to the wrist, closed by a cuff the paw comes out of. */
function sleeve(x, y, u, v) {
  const d = Math.hypot(u-x,v-y), a = (u-x)/d, b = (v-y)/d, w = d-5
  limb(x,y,3.9,x+a*w,y+b*w,2.9,denim,blue)
  // Square to the arm and a little wider than the sleeve.
  const band = (from, to, r, c) => p.poly([[from,-r],[to,-r],[to,r],[from,r]].map(([l,n]) => [x+a*(w+l)-b*n,y+b*(w+l)+a*n]),c)
  band(-1.5,2.5,4,ink)
  band(-1,2,3.5,sky)
  band(1.5,2,3.5,blue)
}

/** A round soft paw. */
function paw(x, y, r) {
  oval(x,y,r,r*.94,sand)
  fill(x-.5,y-.5,r-.6,r*.94-.6,cream)
}

function fretHand(pose, x) {
  // Pressing, the paw lies snug on the neck; between two chords it opens and stands off a little.
  const free = pose.change
  if (free>.3) for (const k of [-1,1]) oval(x+k*2,-2.4-free,1.4,1.5,cream)
  paw(x,1+free,4)
  for (const d of [-1.2,1.2]) stroke(x+d,-2.2+free,x+d,-.8+free,sand)
}

function play(pose, time, shift, angle) {
  const tune = pose.tune ?? 0
  const grip = (30+pose.fret)*(1-tune)+49*tune, elbow = 19+pose.lean*.5+7*tune
  sleeve(elbow,10,grip,2)
  instrument(shift,0,angle)
  strings(pose,time)
  fretHand(pose,grip)
}

function strum(pose, lean, lift, angle) {
  // The forearm swings from the elbow, square to the strings, and the wrist flicks a bit further than the arm.
  const x = -23.5+lean*.6, y = 50.5-pose.shoulder+pose.strum*.12, top = 43-lift
  const u = -7+pose.strumX+pose.strum*angle, v = 55.5+pose.strum, bend = v-pose.strum*.35
  const d = Math.hypot(u-x,v-y), a = (u-x)/d, b = (v-y)/d
  limb(-13.5+lean,top,4.8,x,y,3.9,denim,blue,sky)
  // The sleeve is set in at the shoulder and creases where the arm bends.
  stroke(-11+lean,top-4,-9.5+lean,top+1.5,navy)
  stroke(x-2.5,y-2.5,x,y-1,navy)
  stroke(x-3,y-.5,x-.5,y+.5,navy)
  sleeve(x,y,u,bend)
  paw(u,v,3.9)
  for (const k of [-.9,.9]) stroke(u+a*2.2-b*k,v+b*2.2+a*k,u+a*3.4-b*k,v+b*3.4+a*k,sand)
}

const torso = sprite(shirt)
// The neck points up, higher the more he means it, and sinks when he nods off. One picture of the guitar for each step of the angle.
const guitars = new Map()
const slope = pose => Math.round((.3+.09*pose.soul-.025*pose.nod+.015*pose.lean-.05*yaw)*50)/50
function instrument(x, y, angle) {
  if (!guitars.has(angle)) guitars.set(angle,sprite(()=>p.at(0,55,()=>p.tilt(-5,0,-angle,()=>{
    soundboard()
    neck()
  }))))
  guitars.get(angle)(x,y)
}

export function cat(pose, time) {
  yaw = pose.yaw
  const lean = half(pose.lean+yaw), lift = half(pose.breath*.5), shift = half(pose.lean/3+yaw*1.5)
  p.at(76,0,()=>{
    p.at(-yaw*2,0,()=>tail(pose.tail))
    leg(-1,pose.legs[0])
    leg(1,pose.legs[1])
    const angle = slope(pose), reach = 7*(pose.tune ?? 0), elbow = 65-(24+reach)*angle
    limb(13.5+lean,43-lift,4.6,19+reach,elbow,3.8,denim,blue,sky)
    stroke(17+reach,elbow-3,20+reach,elbow-1.5,navy)
    torso(lean,-lift)
    p.at(lean,-lift,()=>{
      scarf(pose)
      p.at(0,half(pose.nod),()=>p.tilt(0,32,pose.headTilt,()=>face(pose)))
    })
    p.at(shift,55,()=>p.tilt(-5,0,-angle,()=>play(pose,time,shift,angle)))
    p.at(shift,0,()=>strum(pose,lean-shift,lift,angle))
  })
}
