import { p as canvas, half, W, H, X0, S, CENTER } from './sheet.js'
import { Pixels } from './pixels.js'

let p = canvas
// How far he is turned to one side, -1 to 1, and where a point of his face goes then: the middle travels most, the rim not at all.
let yaw = 0, aloft = 0 // aloft: how far all of him is lifted, which what is drawn beforehand cannot know
const turned = (x, far) => half(x+yaw*far*(1-(x/19)**2))

// Cache opaque runs only, so the stool still shows through the gaps.
function sprite(draw) {
  p = new Pixels()
  p.grow(X0*S,0,S,()=>p.at(CENTER,0,draw))
  const runs = []
  for (let i=0;i<W*H;) {
    if (!p.base[i]) { i++; continue }
    const start = i
    while (p.base[i] && Math.floor(i/W) === Math.floor(start/W)) i++
    runs.push({ start, pixels: p.base.slice(start,i) })
  }
  p = canvas
  return (x,y)=>{
    const offset = S*(x+(y+aloft)*W)
    for (const run of runs) p.base.set(run.pixels,run.start+offset)
  }
}

const ink = 0x2b2230, black = 0x2b2734, slate = 0x474152, shine = 0x6c6576
const cream = 0xfbe6cc, white = 0xfff8ea, sand = 0xd6ae98, pink = 0xeda596
const rose = 0xb8656a, brown = 0x5a3638, rust = 0x9a5a40, amber = 0xcf8a4e
const hide = 0x74473f, tan = 0xa06a52
const honey = 0xe9b06c, gold = 0xf6d59c
const navy = 0x33455a, denim = 0x466a7a, blue = 0x6d95a0, sky = 0xb4d0cd
const straw = 0xdea25c, oak = 0xc07a42, warmth = 0xf2c384, wine = 0x9c4a50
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

function ear(s, flick, gloom, joy) {
  const x = s*(15.2-2*flick+5*gloom-1.2*joy), y = 3.6-1.5*Math.min(1,flick)+4*gloom-1.2*joy, drop = 4*gloom
  p.poly([[s*4.5,11],[s*9,7.2+drop*.5],[x-.4*s,y],[x+.2*s,y],[s*16.2,7+drop*.5],[s*17,11.5+drop],[s*17.6,18],[s*12,20]],ink)
  p.poly([[s*6,11],[s*9.5,8+drop*.5],[x-.4*s,y+1.4],[x,y+1.4],[s*15.6,7.5+drop*.5],[s*16.3,12+drop],[s*16.8,18],[s*12,19]],black)
  p.poly([[s*10,10.5+drop*.4],[x-s*.8,y+3.2],[x,y+3.5],[s*15.4,12+drop],[s*15.4,16]],rose)
  p.poly([[s*11.5,11+drop*.4],[x-s*.9,y+5],[s*14.4,12.5+drop],[s*14.2,15]],pink)
  for (const k of [0,1]) stroke(s*(11.3+k*1.2),12+drop*.4-k,s*(12.6+k*.9),y+7.5-k,cream)
}

function curtain(s, swing, gloom) {
  const poly = (pts,c) => p.poly(pts.map(([x,y]) => [turned(x,3),y]),c), stroke = (x,y,u,v,c) => p.line(turned(x,3),y,turned(u,3),v,.25,c)
  // Parted in the middle, it sweeps off the brow and falls to either side, the longest lock at the cheek.
  const a = s<0 ? 0 : -1
  poly([[0,7],[s*4,7.1],[s*8,8],[s*12,10],[s*15,12.8],[s*17,16.2],[s*17.8,19.5],[s*18+swing*.6,22.5],
    [s*17+swing*.8,26+a],[s*15,19],[s*13+swing*.7,22.5+a],[s*11.5,16.5],
    [s*8.5+swing*.5,19+a],[s*6,14.5],[s*3.5+swing*.3,15+a],[0,10]],black)
  poly([[s*1.5,8.6],[s*5,8.6],[s*9.5,10],[s*13.5,12.8],[s*16,17.5],[s*12,14],[s*7,11]],slate)
  // Strands run with the fall of each lock.
  stroke(s*2,10.8,s*5,13,slate)
  stroke(s*6,12.5,s*8.5,17,slate)
  stroke(s*11,14.5,s*13,20.5,slate)
  stroke(s*16,18,s*16.8+swing*.7,23.5,slate)
  stroke(s*3.5,9,s*7,9.8,shine)
  stroke(s*8.5,10.6,s*11.5,12.3,shine)
  if (s>0) {
    stroke(0,7.5,-.5,10.5,ink)
    // Two hairs that never lie down.
    const up = 4.4+2*gloom
    stroke(0,7,-1.2+swing*.2,5.6+gloom,black)
    stroke(-1.2+swing*.2,5.6+gloom,-3+swing*.4,up+.6,black)
    stroke(.5,7,1.2+swing*.2,5.4+gloom,black)
    stroke(1.2+swing*.2,5.4+gloom,2.6+swing*.5,up,black)
  }
}

function eye(s, pose, time) {
  const { gloom = 0, joy = 0, plead = 0 } = pose
  const x = turned(s*7,3.5), low = 26
  const h = half(pose.lids*(4.8-1.1*gloom+1.1*joy+.9*plead)), top = low-h
  const pupil = x+half(Math.max(-1.5,Math.min(1.5,1.2*pose.look+yaw))), arch = Math.max(0,pose.brow)
  const inner = 20.2-1.6*arch-gloom-.5*plead-joy, outer = 20.4+gloom-plead-joy
  for (const o of [0,.5]) stroke(x-2*s,inner+o,x+s,outer-.6+o,brown)
  stroke(x+s,outer-.6,x+2.5*s,outer,brown)
  if (h > 0) {
    fill(x,top+h/2,s*yaw > .4 ? 2.5 : 3,h/2,white)
    // Clip the iris under the lid so it stays round through a blink.
    for (let y=0;y<h;y+=.5) {
      const w = half(Math.sqrt(Math.max(0,4.6+1.6*plead-(y-2-.4*plead)**2)))
      p.rect(pupil-w,low-.5-y,2*w+.5,.5,y<1 ? gold : y<1+joy ? honey : y<2.5+joy ? amber : rust)
      if (y>=.5) p.rect(pupil-1-.5*plead,low-.5-y,2.5+plead,.5,black)
    }
    if (h>=2) p.rect(pupil-1-.5*plead,top+.5+.5*plead,1+.5*plead,Math.min(h-1,1+.5*plead),white)
    stroke(x-1.5,low+.5,x+1.5,low+.5,sand)
    if (plead>.15 && h>=3) {
      p.rect(pupil+1,low-1.5,.5*plead,.5*plead,white)
      const y = low-.5+half(.35*plead*Math.sin(time*19))
      stroke(x-2*plead,y,x+2*plead,y,white)
    }
  }
  // The upper lid, turned down a little at both ends; shut, it hangs as a soft arc.
  const bend = !h ? -1.5 : pose.bored ? 0 : 1, w = (s*yaw > .4 ? 3 : 3.5)-(h ? .5 : 0)     // the far eye looks narrower
  if (h) {
    p.line(x-1.5,top,x+1.5,top,.5,ink)
    p.line(x-w,top+bend,x-1.5,top,.5,ink)
    p.line(x+1.5,top,x+w,top+bend,.5,ink)
  } else {
    stroke(x-1.5,top,x+1.5,top,ink)
    stroke(x-1.5,top+.5,x+1.5,top+.5,ink)
    for (const k of [-1,1]) {
      stroke(x+k*1.5,top,x+k*3,top-.5,ink)
      stroke(x+k*3,top-.5,x+k*w,top-1.5,ink)
    }
  }
}

// The size of each mouth wide open, as half width and half height: tall for a, broad for e and i, round for o, small for u.
const VOWELS = { a: [4,3.4], e: [5,2.2], i: [5,1.6], o: [3,3.2], u: [1.9,2], m: [0,0] }
function muzzle({ mouth, yawn, smile, say = 'a', gloom = 0, joy = 0 }) {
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
      stroke(s,29,s*2.5,29+.5*gloom,brown)
      stroke(s*2.5,29+.5*gloom,s*3.5,28.5-smile*(1-gloom-joy)+2*gloom-.75*joy,brown)
    }
  }
  p.poly([[-1.5,26],[1.5,26],[0,28]],rose)
  p.rect(-.5,26,1,.5,pink)
}

const SLIM = .95
function face(pose, time) {
  const { gloom = 0, joy = 0 } = pose
  p.at(-yaw,0,()=>{ for (const s of sides) ear(s*SLIM,pose.ears[s<0 ? 0 : 1],gloom,joy) })
  // A round skull with soft cheeks: outline, shade below and to the right, light fur.
  fill(0,21.2,17,14.6,ink)
  for (const s of sides) fill(s*8,26,9.1,8,ink)
  fill(0,21.4,16.5,14,sand)
  for (const s of sides) fill(s*8,26,8.6,7.5,sand)
  fill(-.5,21.5,16,12.2,cream)
  for (const s of sides) fill(s*8-.5,25.5,8.1,6.8,cream)
  // Two small tufts at each cheek.
  for (const s of sides) {
    p.poly([[s*15,26.5],[s*18.4,29],[s*15.5,29.5],[s*17,32],[s*12,32]],ink)
    p.poly([[s*14.5,27],[s*17.3,28.8],[s*14.5,29.5],[s*15.8,31.3],[s*11.5,31.5]],s<0 ? cream : sand)
  }
  for (const s of sides) curtain(s*SLIM,pose.hair*(1-.65*gloom),gloom)
  p.at(0,-2*(pose.chin ?? 0),()=>{
    for (const s of sides) {
      eye(s*SLIM,pose,time)
      const x = turned(s*11.5,3)
      fill(x,28,2.5+.5*pose.soul+.5*joy,1.3+.5*joy,0xf5cdb4)
      fill(x,28,1.6+.5*pose.soul+.5*joy,.8+.5*joy,pink)
      if (joy>.1) fill(x,28,2*joy,joy,0xf18683)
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
    for (let i=0;i<3;i++) p.rect(x-3+i*2,y,2,2,(i+j)%2 ? (i===2 ? 0xcfc4bd : white) : i===0 ? slate : black)
    if (j===5) for (let i=-2;i<=2;i++) p.rect(x+i,50,.5,i%2 ? 1 : 1.5,i%2 ? slate : white)
  }
  for (let i=-6;i<6;i++) {
    const x = i*2, y = 35-half((i+.5)**2*.08)+half((pose.gloom || 0)*(3-.08*(i+.5)**2))
    p.rect(x,y-.5,2,7,ink)
    for (let j=0;j<3;j++) p.rect(x,y+j*2,2,2,(i+j)&1 ? (j===1 ? slate : black) : j===2 ? sky : j===0 ? 0xcfc4bd : white)
  }
  oval(10,38,3.5,3,black)
  p.rect(7.5,36,2.5,2.5,white)
  p.rect(10,38.5,2.5,2,sky)
}

function shirt() {
  p.poly([[-15,59],[-16,43],[-15,38],[-8,35],[8,35],[15,38],[16,43],[15,59],[0,61]],ink)
  p.poly([[-14.5,58.5],[-15,43],[-13,39],[-7,37],[7,37],[13,39],[15,43],[14.5,58.5],[0,60]],denim)
  p.poly([[-15,45],[-15,38.5],[-8,35.5],[8,35.5],[15,38.5],[15,45],[10,48],[0,53]],blue)
  for (const s of sides) {
    p.poly([[0,41],[s*10,37],[s*8,45],[s*4,43],[0,47]],navy)
    p.poly([[s,41],[s*9,38],[s*7.5,44],[s*4,42]],sky)
  }
  stroke(0,46,0,52,sky)
  p.rect(1,47,1,1,white)
}

const hips = sprite(()=>{
  oval(0,60,15.5,6,black)
  for (const s of sides) {
    fill(s*7.5,60,7.5,5,slate)
    stroke(s*2,60,s*5,62,black)
    stroke(s*4,60,s*6.5,61,shine)
  }
})

const dusk = 0x565064
const knees = sides.map(s=>sprite(()=>{
  // Bent towards us: a lit top, a front that runs on into the shin, and the cloth pulled into folds behind it.
  fill(0,63.7,5.4,5,slate)
  fill(-.5,62.2,4.4,3.2,dusk)
  p.poly([[-4,62],[-2.5,60.2],[0,59.5],[2,59.9],[0,60.4],[-2,61.2]],shine)
  stroke(4.8,65,2.3,66.8,black)
  stroke(4.6,66.8,2.8,68,black)
  stroke(-4.6,66,-2.8,67.2,black)
  if (s>0) {
    // A small patch sewn on a little askew.
    p.poly([[-2,62.3],[1.6,61.7],[2.4,65],[-1.3,65.6]],0x3f5a70)
    stroke(-1.8,62.3,1.6,61.7,0x557a8c)
    for (const [x,y] of [[-2.5,63.2],[-2.1,64.7],[2.4,62.3],[2.8,63.8],[-.6,61.6],[1,66]]) p.rect(x,y,.5,.5,sand)
  }
}))

const filled = 1<<24
// Shift each row of the trouser leg about the knee, keeping the hem over the shoe.
function shin(kx, ky, dx, y) {
  const height = S*(y-ky), center = S*(p.ox-X0+kx+(ky+aloft)*W)
  for (let i=0;i<=height+S;i++) {
    const t = i/height, c = center+i*W+Math.round(S*dx*t)
    const r = Math.round(S*(4.6-1.1*t+.7*Math.exp(-t*t*30)+.45*Math.sin(Math.PI*Math.min(1,Math.max(0,t)))))+(i>=height-1 ? 1 : 0)
    p.base[c-r-1] = p.base[c+r+1] = ink|filled
    p.base.fill(slate|filled,c-r,c+r-2)
    p.base.fill(black|filled,c+r-2,c+r+1)
    p.base.fill(dusk|filled,c-r+1,c-r+(i<height-3 ? 4 : 2))
    if (i>10 && i<height*.62) p.base[c-r+1] = shine|filled
  }
}

function leg(s, { x: swing, y: lift, turn, knee }, waist) {
  const kx = half(s*12+2.5*yaw+.08*swing), ky = half(64-knee)
  const x = half(s*10+1.5*yaw+swing), dx = x-kx
  // The swing already lifts the ankle along an arc. Only add the remaining vertical motion.
  const length = s<0 ? 12 : 15
  const drop = Math.sqrt(Math.max(0,length*length+4-dx*dx))
  const y = ky+Math.max(1,half(drop+.3*(lift+knee+Math.abs(swing)*.25)))
  const hip = waist+s*6
  p.line(hip,61,kx,ky,6.2,ink)
  p.line(hip,61,kx,ky,5.7,slate)
  stroke(hip-s*2,61,hip+s,62.5,black)
  stroke(hip-s,60,hip+s*2,61,shine)

  shin(kx,ky,dx,y)
  stroke(x-3,y-2,x+1,y-1,black)
  stroke(x-3.5,y-1,x-1,y-.5,shine)
  knees[s<0 ? 0 : 1](kx,ky-64)
  shoe(s,x,y+3,-s*turn)
}

function shoe(s, x, y, angle) {
  p.at(half(x),half(y),()=>p.tilt(0,-2.5,angle,()=>{
    // A striped sock shows above the shoe.
    p.rect(-4,-6,8,4,ink)
    for (let i=0;i<3;i++) {
      p.rect(-3.5,-5.5+i,7,1,i%2 ? wine : cream)
      p.rect(2,-5.5+i,1.5,1,i%2 ? 0x7c3a42 : sand)
    }
    oval(s*2,0,7,3.5,brown)
    fill(s*2,-.5,6.5,2.5,hide)
    fill(s*4.8,-.4,3.2,1.9,tan)
    fill(s*5.6,-1,1.6,.7,0xc08a6a)
    stroke(s*2.4,-2,s*1.8,1,brown)
    p.rect(s*2-6,1,12,1.5,cream)
    p.rect(s*2-5,2.5,10,.5,sand)
    for (let i=-4;i<=5;i+=1.5) p.rect(s*2+i,1.5,.5,.5,sand)
    for (let i=0;i<=2;i++) stroke(s*(i*1.2-.6),-2.5+i*.25,s*(i*1.2-1),-1.2+i*.25,cream)
  }))
}

const seatTop = 61*S*W, seat = new Uint32Array(15*S*W)
const tailX = new Float32Array(97), tailY = new Float32Array(97)
// The swing runs down the tail: every link follows the one before it a little later, so the end lashes after the root.
const LINKS = 9, links = new Float64Array(LINKS)
let tailAt = 0
function tail(swing, gloom, joy, time) {
  const dt = Math.min(.1,Math.max(0,time-tailAt)), curl = 1-.75*gloom+.25*joy
  tailAt = time
  links[0] = swing*(1-.7*gloom) + joy*.35*Math.sin(time*5)
  for (let rest=dt;rest>0;rest-=.02) for (let i=LINKS-1;i>0;i--) links[i] += (links[i-1]-links[i])*Math.min(rest,.02)*22
  // Save the stool edge where the tail slips behind it.
  seat.set(p.base.subarray(seatTop,seatTop+seat.length))
  // Out from behind him and down, then round and up again to the tip.
  let x = 13, y = 63
  for (let i=0;i<=96;i++) {
    const t = i/96, k = t*(LINKS-1), n = Math.min(LINKS-2,Math.floor(k)), sway = links[n]+(links[n+1]-links[n])*(k-n)
    const bend = t*t*(3-2*t), angle = 1.02-2.75*curl*bend-.62*sway*t
    tailX[i] = x
    tailY[i] = y
    x += Math.cos(angle)*.29
    y += Math.sin(angle)*.29
  }
  for (let layer=0;layer<3;layer++) {
    for (let i=0;i<=96;i++) {
      const t = i/96, r = 2.6-.5*t-.7*t**6, tip = i>=74
      if (layer===0) fill(tailX[i],tailY[i],r+.5,r+.5,ink)
      else if (layer===1) fill(tailX[i],tailY[i],r,r,tip ? sand : black)
      else fill(tailX[i]-.4,tailY[i]-.5,r*.55,r*.55,i>=76 ? cream : slate)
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
    p.rect(x,r+.5,.5,.5,0x7c4534)
    p.rect(x,-r,.5,2*r,gold)
    if (i<2 || i>74) continue
    // The burst: each ring lies a little further in, and the ends of the body are rings too.
    const end = Math.min(i-1,75-i)/2
    p.rect(x,-r+.5,.5,2*r-1,oak)
    if (end>1) p.rect(x,-r+1.5,.5,Math.max(.5,2*r-3),amber)
    if (end>2.5) p.rect(x,-r+2.5,.5,Math.max(.5,2*r-5.5),straw)
    if (end>4.5) p.rect(x,-r+3.5,.5,Math.max(.5,2*r-8.5),honey)
  }
  // Grain: a few long fibres of the spruce, never quite straight.
  for (const [x,y,l] of [[-23,-4.5,9],[-25,-1.5,6],[-24,2,8],[-15,4.5,7],[-22,5.5,5],[-13,-6,5],[1,-5.5,5],[2,-3.5,4]]) {
    stroke(x,y,x+l*.55,y,straw)
    stroke(x+l*.55,y+.5,x+l,y+.5,straw)
  }
  // Gloss where the lamp catches the lower bout.
  stroke(-25,-5.5,-22.5,-8,warmth)
  stroke(-24,-5.5,-21.5,-8,warmth)
  stroke(-20.5,-8.5,-19,-9,warmth)
  p.poly([[-7,5],[0,2],[6,2],[4,5],[1,7],[-4,7.5]],0x4a2c30)
  stroke(-3,6.5,3.5,4,0x7a4640)
  // The rosette: brown, gold, a ring of small tiles, gold.
  fill(-5,0,6,6,rust)
  fill(-5,0,5.5,5.5,gold)
  fill(-5,0,5,5,brown)
  for (let a=0;a<12;a++) p.rect(-5+half(4.6*Math.cos(a*Math.PI/6)),half(4.6*Math.sin(a*Math.PI/6)),.5,.5,a%2 ? gold : blue)
  fill(-5,0,4,4,black)
  fill(-4.5,.7,3,2.8,0x1c1722)
  p.rect(-20,-4,2.5,8,brown)
  p.rect(-20,-4,.5,8,0x7a4640)
}

function neck() {
  p.rect(0,-2.5,45,5.5,ink)
  p.rect(0,-2,45,4,brown)
  for (let x=2;x<44;x+=2+x*.075) p.rect(x,-2,.5,4,0x8c5c44)
  // Inlays, and a lighter edge along the neck.
  for (const x of [15,23,33]) p.rect(x,0,.5,.5,cream)
  p.rect(0,-2,45,.5,0x7a4c44)
  p.poly([[44,-2],[53,-4],[56,-3],[56,3.5],[53,4],[44,2.5]],ink)
  p.poly([[44,-1.5],[53,-3],[55,-2.5],[55,2.5],[53,3],[44,2]],0x7c4636)
  p.poly([[46,-1.2],[53,-2.4],[54,-2],[54,0],[46,0]],rust)
  p.rect(44,-2,1,4.5,white)
  for (let x=47;x<=53;x+=3) for (const s of sides) {
    stroke(x,s*1.5,x,s*4,ink)
    oval(x,s*4,1,.5,gold)
    p.rect(x,s*1.5,.5,.5,gold)
  }
}

function strings(pose, time) {
  // A stroke down sounds them all; the way up only brushes the thin ones, which lie lowest.
  const wave = half(Math.sin(time*92)*pose.buzz*1.4)
  for (let i=-1;i<=1;i++) {
    const y = i*1.5, mid = y+(pose.downstroke || i>=0 ? wave : 0)
    stroke(-19,y,-1,mid,white)
    stroke(-1,mid,44,i,0xcda878)
  }
}

function cuff(x, y, a, b, w) {
  const band = (from, to, r, c) => p.poly([[from,-r],[to,-r],[to,r],[from,r]].map(([l,n]) => [x+a*(w+l)-b*n,y+b*(w+l)+a*n]),c)
  band(-1.5,2.5,4,ink)
  band(-1,2,3.5,sky)
  band(1.5,2,3.5,blue)
  band(-1,-.5,3.5,white)
  p.rect(x+a*(w+.5)+b*1.5,y+b*(w+.5)-a*1.5,.5,.5,navy)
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
}

function fretArm(pose, lean, top, shift, angle) {
  const tune = pose.tune ?? 0
  const grip = (30+pose.fret)*(1-tune)+49*tune, elbow = 19+pose.lean*.5+7*tune
  const d = Math.hypot(grip-elbow,8), a = (grip-elbow)/d, b = -8/d, w = d-5
  // Match the two shears of the guitar at the elbow and the cuff.
  const x = elbow+10*angle, y = 65-(x+5)*angle
  const wx = x+(a+b*angle)*w, wy = y+b*w-(wx-x)*angle
  sleeve(1,lean,top,shift+x,y,shift+wx,wy)
  p.at(shift,55,()=>p.tilt(-5,0,-angle,()=>cuff(elbow,10,a,b,w)))
  return grip
}

function sleeve(s, lean, top, x, y, wx, wy) {
  const start = lean+s*14, bend = s<0 ? x-3 : (x+start)*.5+1
  // Paint each layer round the bend in one pass so the elbow has no seam.
  for (let layer=0;layer<3;layer++) {
    const grow = layer===0 ? .5 : layer===1 ? 0 : -.95
    const shade = layer===0 ? ink : layer===1 ? denim : blue
    const up = layer===2 ? -.8 : 0
    for (let i=0;i<=16;i++) {
      const t = i/16, k = 1-t, r = 4.65-.8*t+grow
      fill(start*k*k+2*bend*t*k+x*t*t,top*k*k+2*(y-1)*t*k+y*t*t+up,r,r,shade)
    }
    for (let i=1;i<=12;i++) {
      const t = i/12, r = 3.85-.95*t+grow
      fill(x+(wx-x)*t,y+(wy-y)*t+up+.65*t*(1-t),r,r,shade)
    }
  }
  fill(lean+s*12,top-.5,3.5,3.6,blue)
  fill(lean+s*12.5,top-3.5,2.6,1.7,blue)
  stroke(lean+s*12,top-6,lean+s*15.5,top-5,ink)
  const seam = lean+(s<0 ? -14 : 16.5)
  stroke(seam,top-3.5,seam-s,top-2,denim)
  stroke(seam-s,top-2,seam-1.5*s,top,denim)
  stroke(lean+s*12,top+2,lean+s*14,top+3.5,navy)
  if (s>0) stroke(x-1,y-2,x+1,y-1,denim)
}

function strum(pose, lean, top, angle) {
  const x = -23+lean*.15, y = 49.5+8*(angle-.3)
  // Resolve the little wrist arc along and across the tilted strings.
  const s = pose.strum, along = -2.2+pose.strumX-.045*s*s, scale = 1/Math.sqrt(1+angle*angle)
  const u = -5+(along+angle*s)*scale, v = 55+(s-angle*along)*scale
  const dx = u-x, dy = v-y-.26*s, d = Math.hypot(dx,dy), a = dx/d, b = dy/d
  const wx = u-5*a, wy = v-5*b-.26*s
  p.poly([[-16+lean,top],[-8.5+lean,top+1],[-7.5+lean*.5,y+.5],[-10,y+3],[-17,y+2]],ink)
  p.poly([[-16+lean,top],[-9+lean,top+1],[-8+lean*.5,y],[-10.5,y+3],[-17,y+2]],denim)
  sleeve(-1,lean,top,x,y,wx,wy)
  stroke(-16+lean,top-2,x-1.5,y-3,sky)
  stroke(x-1,y-2,x+1.5,y-.5,denim)
  stroke(x-1.5,y-.5,x+.5,y+.5,denim)
  cuff(x,y,a,b,d-5)
  paw(u,v,3.9)
}

const torso = sprite(shirt)
// The neck points up, higher the more he means it, and sinks when he nods off. One picture of the guitar for each step of the angle.
const guitars = new Map()
const slope = pose => Math.round(((.25+.05*pose.plays)+.09*pose.soul*pose.plays-.025*pose.nod+.015*pose.lean-.05*yaw)*50)/50
function instrument(x, y, angle) {
  if (!guitars.has(angle)) guitars.set(angle,sprite(()=>p.at(0,55,()=>p.tilt(-5,0,-angle,()=>{
    soundboard()
    neck()
  }))))
  guitars.get(angle)(x,y)
}

export function cat(pose, time) {
  yaw = pose.yaw
  aloft = p.oy
  const { gloom = 0, joy = 0 } = pose
  const lean = half(pose.lean+yaw), lift = half(pose.breath*.5), shift = half(pose.lean/3+yaw*1.5)
  p.at(CENTER,0,()=>{
    p.at(-yaw*2,0,()=>tail(pose.tail,gloom,joy,time))
    const waist = half(lean*.5)
    hips(waist,0)
    leg(-1,pose.legs[0],waist)
    leg(1,pose.legs[1],waist)
    const angle = slope(pose), rise = lift+half(pose.shoulder*.5-2*gloom+1.5*joy), top = 43-rise
    torso(lean,-rise)
    const grip = fretArm(pose,lean,top,shift,angle)
    const dy = -lift+half(1.5*gloom-joy)
    p.at(lean,dy,()=>{
      scarf(pose)
      // Leave one pixel above the raised ear at the peak of a nod.
      const tilt = pose.headTilt+.115*gloom
      const earTop = 4-1.5*Math.min(1,Math.max(pose.ears[0],pose.ears[1]))+4*gloom-1.5*joy
      const limit = Math.ceil((.5-earTop+19*Math.abs(tilt))*S)/S-dy
      p.at(0,Math.max(limit,half(pose.nod+gloom)),()=>p.tilt(0,32,tilt,()=>face(pose,time)))
    })
    p.at(shift,55,()=>p.tilt(-5,0,-angle,()=>{
      instrument(shift,0,angle)
      strings(pose,time)
      fretHand(pose,grip)
    }))
    p.at(shift,0,()=>strum(pose,lean-shift,top,angle))
  })
}
