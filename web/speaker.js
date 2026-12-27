// Open walnut suitcase turntable and the notes from its record.
import { p, ink } from './sheet.js'

const walnut = 0x74473f, wood = 0xa06a52, honey = 0xe9b06c, gold = 0xf6d59c
const teal = 0x466a7a, thread = 0x6d95a0, cream = 0xffefd2, red = 0xb86860
const notes = Array.from({ length: 4 }, () => ({ born: -Infinity, power: 0, id: 0 }))
let last = 0, quiet = 1, angle = 3.8, arm = 0, previous = 0
let count = 0, emitted = -Infinity, now = 0, playing = false, hop = 0

export function speaker(pose, time) {
  const dt = Math.max(0, time - last)
  now = last = time
  playing = pose.box > .05
  // Integrate the slowing platter even on the longer sleep frames.
  const speed = Math.max(0, 1 - quiet / .6)
  quiet = playing ? 0 : quiet + dt
  const spin = playing ? dt : Math.min(dt, speed * .6) * (speed + Math.max(0, 1 - quiet / .6)) / 2
  angle = (angle + spin * Math.PI * 33 / 30) % (2 * Math.PI)
  if (playing) arm = Math.min(1, arm + dt * 4)
  else if (quiet > .2) arm = Math.max(0, arm - Math.min(dt, quiet - .2) * 4)

  const hit = playing ? pose.thump ?? 0 : 0
  hop = hit > .55 ? 1 : 0
  if (hit > .04 && hit >= previous && time - emitted >= .3 - 1e-9) {
    const n = notes[count % 4]
    if (time - n.born >= 1.6) {
      n.born = emitted = time
      n.power = hit
      n.id = count++
    }
  }
  previous = hit
  p.big(draw)
}

function draw() {
  p.oy = -hop
  // Padded lid and brass hinges.
  p.rect(9,133,30,16,ink)
  p.rect(7,135,34,14,ink)
  p.rect(9,134,30,14,honey)
  p.rect(8,135,32,13,wood)
  p.rect(10,136,28,11,walnut)
  p.rect(11,137,26,10,teal)
  p.rect(12,138,24,1,thread)
  for (let x = 12; x <= 32; x += 20) {
    p.rect(x,144,4,3,ink)
    p.rect(x+1,144,2,2,gold)
    p.rect(x-2,166,6,4,ink)
  }

  for (let i = 0; i < 5; i++) {
    p.rect(8-i,146+i*3,32+i*2,4,ink)
    p.rect(9-i,147+i*3,30+i*2,3,honey)
  }
  p.rect(4,159,40,8,ink)
  p.rect(6,167,36,1,ink)
  p.rect(5,160,38,6,walnut)
  p.rect(6,160,36,4,wood)
  p.rect(6,160,36,1,gold)
  p.rect(18,162,12,4,ink)
  p.rect(20,162,8,2,wood)
  p.rect(17,162,2,2,honey)
  p.rect(29,162,2,2,honey)
  p.rect(36,162,4,4,ink)
  if (playing) p.rect(37,163,2,2,cream)

  p.ell(21,153,14,6,walnut,false)
  p.ell(21,152,14,6,ink,false)
  p.ell(21,152,12,5,0x484354,false)
  p.ell(21,152,11,4,ink,false)
  p.ell(21,152,5,2.5,red,false)
  p.px(21,152,cream)
  p.px(21+3*Math.cos(angle),152+1.5*Math.sin(angle),gold)
  for (let i = -2; i <= 2; i++) {
    const a = angle + i * .09
    p.px(21+12*Math.cos(a),152+5*Math.sin(a),cream)
    p.px(21+9*Math.cos(a),152+3.5*Math.sin(a),thread)
  }

  const x = Math.round(38-10*arm), y = Math.round(157-3*arm*arm)
  p.ell(37,148,2,2,ink,false)
  p.line(37,148,x,y,1,ink)
  p.line(37,148,x,y,.5,cream)
  p.px(37,148,honey)
  p.rect(x-2,y-1,5,3,ink)
  p.rect(x-1,y-1,3,2,gold)
  p.oy = 0

  for (let i = 0; i < notes.length; i++) {
    const n = notes[i], t = (now - n.born) / 1.6
    if (t >= 1) continue
    const x = Math.round(20 - 9*t + 5*Math.sin(t*7 + n.id*2))
    const y = Math.round(149 - (74 + 5*n.power)*t)
    const size = Math.round((7 + 4*n.power) * Math.min(1, (1-t)*4))
    if (size < 2) continue
    const kind = n.id % 3
    glyph(x,y,size,kind,1,ink)
    glyph(x,y,size,kind,0,kind === 0 ? cream : kind === 1 ? honey : thread)
  }
}

function glyph(x,y,h,kind,b,c) {
  const r = h >= 8 ? 2 : 1, w = h >= 9 ? 2 : 1
  p.ell(x,y,r+.5+b,r+b,c,false)
  p.rect(x+r-w+1-b,y-h-b,w+2*b,h+1+2*b,c)
  if (kind === 1 && h >= 5) {
    p.ell(x+6,y-1,r+.5+b,r+b,c,false)
    p.rect(x+r+7-w-b,y-h-1-b,w+2*b,h+1+2*b,c)
    p.rect(x+r-b,y-h-b,4+2*b,2+2*b,c)
    p.rect(x+r+3-b,y-h-1-b,4+2*b,2+2*b,c)
  } else if (kind === 0 && h >= 5) {
    p.rect(x+r-b,y-h-b,3+2*b,2+2*b,c)
    p.rect(x+r+2-b,y-h+1-b,2+2*b,3+2*b,c)
  }
}
