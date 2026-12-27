import { Pixels } from './pixels.js'
import { p, S, X0, W, H, ink, CENTER } from './sheet.js'

const { sin, cos, sqrt, abs, floor: flr, ceil, round, min, max, asin, atan2, PI } = Math
const FILLED = 1 << 24
const N = W * H
const W2 = W * 2

// Keep the colour blends in the frame loop allocation-free.
function mix(a, b, k) {
  const t = 1 - k
  return (round((a >> 16 & 255) * t + (b >> 16 & 255) * k) << 16)
    | (round((a >> 8 & 255) * t + (b >> 8 & 255) * k) << 8)
    | round((a & 255) * t + (b & 255) * k)
}

export const boards = new Pixels()

const BAYER = new Uint8Array([
   0,  8,  2, 10,
  12,  4, 14,  6,
   3, 11,  1,  9,
  15,  7, 13,  5,
])

// Only near a step do two tones mingle: elsewhere they stay flat.
const dither = (x, y) => 0.32 + 0.36 * (15.5 - BAYER[((y & 3) << 2) | (x & 3)]) / 16

function makeRamp(c0, c1, c2, steps) {
  const out = new Uint32Array(steps)
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1)
    out[i] = (t < 0.5 ? mix(c0, c1, t * 2) : mix(c1, c2, (t - 0.5) * 2)) | FILLED
  }
  return out
}

const pickBand = (ramp, v, x, y) => {
  const n = ramp.length - 1
  const b = (v * n + dither(x, y)) | 0
  return ramp[b < 0 ? 0 : b > n ? n : b]
}

// --- Stool (pre-baked once in both dark ambient and lamp-lit states) ---

const CX = (CENTER - X0) * S
const MID = 88, DEPTH = 9.5, RADIUS = 49.5
const shadowMap = new Uint8Array(N)
const LEG_ANG = 0.76
const RING_Y = 81.2
const RING_R = 20.6

// Mild 3D projection matching the stage's vertical foreshortening.
function projStool(dx, y, dz) {
  const k = 1 / (1 - dz * 0.0085)
  return [(CENTER + dx * k - X0) * S, (y + dz * 0.15 * k) * S]
}

function legRadius(t) {
  if (t < 0.09) return 3.3
  if (t < 0.19) return 3.3 - 1.0 * sin((t - 0.09) / 0.10 * PI)
  if (t < 0.35) return 2.4 + 1.2 * sin((t - 0.19) / 0.16 * PI)
  if (t < 0.43) return 2.35 + 0.8 * sin((t - 0.35) / 0.08 * PI)
  if (t < 0.56) return 2.55 - (t - 0.43) * 1.1
  if (t < 0.64) return 2.4 + 0.65 * sin((t - 0.56) / 0.08 * PI)
  if (t < 0.91) return 2.4 - (t - 0.64) * 2.2
  return 1.85 + (t - 0.91) * 5.0
}

function buildStool() {
  const darkBuf = new Uint32Array(N)
  const litBuf = new Uint32Array(N)
  const inkD = ink | FILLED
  const inkL = 0x2a202b | FILLED

  const woodFD = makeRamp(0x3a2122, 0x764532, 0xab7147, 5)
  const woodFL = makeRamp(0x412525, 0x8d5438, 0xd4965c, 5)
  const woodBD = makeRamp(0x2d1b20, 0x52312a, 0x744736, 4)
  const woodBL = makeRamp(0x331f24, 0x623a2f, 0x8c573f, 4)
  const brassFD = makeRamp(0x5e4124, 0xa87c3e, 0xdab366, 5)
  const brassFL = makeRamp(0x6b4a28, 0xc49449, 0xf8e29e, 5)
  const brassBD = makeRamp(0x422d1e, 0x6f502e, 0x956f3f, 4)
  const brassBL = makeRamp(0x4c3422, 0x825e35, 0xb0864d, 4)
  const leathD = makeRamp(0x3b1923, 0x723037, 0xaf5f54, 5)
  const leathL = makeRamp(0x431c26, 0x8a3c40, 0xd58667, 5)
  const rimD = makeRamp(0x351e21, 0x6d402f, 0xa46b44, 5)
  const rimL = makeRamp(0x3c2224, 0x844f36, 0xcb8e58, 5)

  const put = (x, y, d, l) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return
    const i = y * W + x
    darkBuf[i] = d
    litBuf[i] = l
  }

  function drawLeg(side, front) {
    const a = front ? (side > 0 ? LEG_ANG : PI - LEG_ANG) : (side > 0 ? -LEG_ANG : -PI + LEG_ANG)
    const ca = cos(a), sa = sin(a)
    const [x0, y0] = projStool(17.5 * ca, 67.5, 17.5 * sa)
    const [x1, y1] = projStool((front ? 23.2 : 18.5) * ca, 88.35, 23.2 * sa)
    const scale = front ? 1.0 : 0.72
    const ys = flr(y0), ye = ceil(y1)
    const wD = front ? woodFD : woodBD
    const wL = front ? woodFL : woodBL
    const bD = front ? brassFD : brassBD
    const bL = front ? brassFL : brassBL

    for (let y = ys; y <= ye + 1; y++) {
      const t = min(1, max(0, (y - y0) / (y1 - y0)))
      const cx = x0 + (x1 - x0) * t
      const rw = legRadius(t) * scale + 1.05
      for (let x = flr(cx - rw); x <= ceil(cx + rw); x++) put(x, y, inkD, inkL)
    }
    for (let y = ys; y <= ye; y++) {
      const t = min(1, max(0, (y - y0) / (y1 - y0)))
      const cx = x0 + (x1 - x0) * t
      const rw = legRadius(t) * scale
      const slope = (legRadius(min(1, t + 0.02)) - legRadius(max(0, t - 0.02))) * 2.2
      const aoTop = t < 0.14 ? 0.55 + (t / 0.14) * 0.45 : 1
      const aoRing = front && t > 0.59 && t < 0.69 ? 0.68 + ((t - 0.59) / 0.10) * 0.32 : 1
      const ferrule = t >= 0.91
      for (let x = flr(cx - rw); x <= ceil(cx + rw); x++) {
        const u = (x - cx) / max(0.5, rw)
        if (abs(u) > 1) continue
        const cyl = max(0, 0.58 - (u * side + 0.1) * 0.46)
        const v = min(1, max(0, (cyl + slope * 0.16) * aoTop * aoRing))
        put(x, y, pickBand(ferrule ? bD : wD, v, x, y), pickBand(ferrule ? bL : wL, v, x, y))
      }
    }
  }

  function drawRing(from, to, front) {
    const bD = front ? brassFD : brassBD
    const bL = front ? brassFL : brassBL
    const ry = front ? 1.55 : 1.15
    for (let pass = 0; pass < 2; pass++) {
      const pad = pass === 0 ? 1.05 : 0
      for (let a = from; a <= to; a += 0.012) {
        const [px, py] = projStool(RING_R * cos(a), RING_Y, RING_R * sin(a))
        const glint = front ? max(0, cos(a - 1.35)) * 0.38 + max(0, cos(a - 2.1)) * 0.22 : 0.18
        for (let dy = -ceil(ry + pad); dy <= ceil(ry + pad); dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const d = abs(dy) / (ry + pad)
            if (d > 1 || (abs(dx) === 1 && d > 0.72)) continue
            const x = round(px + dx), y = round(py + dy)
            if (pass === 0) {
              put(x, y, inkD, inkL)
            } else {
              const tube = 0.58 - (dy / max(1, ry)) * 0.42
              const v = min(1, max(0, tube * (front ? 0.85 : 0.72) + glint * (dy <= 0 ? 1 : 0.3)))
              put(x, y, pickBand(bD, v, x, y), pickBand(bL, v, x, y))
            }
          }
        }
      }
    }
    if (front) {
      for (const a of [LEG_ANG, PI - LEG_ANG]) {
        const [bx, by] = projStool(RING_R * cos(a), RING_Y, RING_R * sin(a))
        const cx = round(bx), cy = round(by)
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            put(cx + dx, cy + dy, abs(dy) === 2 ? inkD : brassBD[1], abs(dy) === 2 ? inkL : brassBL[1])
          }
        }
        put(cx, cy - 1, brassFD[4], brassFL[4])
      }
    }
  }

  function drawWoodRim() {
    const cx = CX, cy = 132.5, rx = 41, ry = 7.4
    for (let y = flr(cy - ry - 2); y <= ceil(cy + ry + 2); y++) {
      for (let x = flr(cx - rx - 2); x <= ceil(cx + rx + 2); x++) {
        const nx = (x - cx) / (rx + 1.1), ny = (y - cy) / (ry + 1.1)
        if (nx * nx + ny * ny <= 1) put(x, y, inkD, inkL)
      }
    }
    for (let y = flr(cy - ry); y <= ceil(cy + ry); y++) {
      for (let x = flr(cx - rx); x <= ceil(cx + rx); x++) {
        const nx = (x - cx) / rx, ny = (y - cy) / ry
        if (nx * nx + ny * ny > 1) continue
        const edgeY = cy + ry * sqrt(max(0, 1 - nx * nx))
        const fromBot = edgeY - y
        const horiz = max(0, 1 - ((x - cx) / 42) ** 2)
        const bevel = fromBot < 1.6 ? 0.28 : fromBot > 4.2 ? 0.82 : 0.62
        const v = min(1, max(0, bevel * (0.35 + 0.65 * horiz)))
        put(x, y, pickBand(rimD, v, x, y), pickBand(rimL, v, x, y))
      }
    }
  }

  function drawCushion() {
    const cx = CX, topY = 121, botY = 127.5
    const inside = (x, y, pad) => {
      const dx = x - cx
      const rxT = 39 + pad, ryT = 7 + pad
      const rxB = 40 + pad, ryB = 7 + pad
      if ((dx / rxT) ** 2 + ((y - topY) / ryT) ** 2 <= 1) return true
      if ((dx / rxB) ** 2 + ((y - botY) / ryB) ** 2 <= 1) return true
      if (y >= topY && y <= botY) {
        const rx = rxT + (rxB - rxT) * ((y - topY) / (botY - topY))
        return abs(dx) <= rx
      }
      return false
    }

    for (let y = 112; y <= 137; y++) {
      for (let x = cx - 42; x <= cx + 42; x++) {
        if (inside(x, y, 1.05)) put(x, y, inkD, inkL)
      }
    }
    for (let y = 113; y <= 136; y++) {
      for (let x = cx - 41; x <= cx + 41; x++) {
        if (!inside(x, y, 0)) continue
        const dx = x - cx
        const inTop = (dx / 38.8) ** 2 + ((y - topY) / 6.8) ** 2 <= 1
        let v
        if (inTop) {
          const d2 = ((x - cx) / 36) ** 2 + ((y - 120.2) / 6.4) ** 2
          const crease = (abs(dx + 9) < 1.2 || abs(dx - 12) < 1.2) && y > 118 && y < 125 ? -0.10 : 0
          v = min(1, max(0.18, 0.94 - d2 * 0.58 + crease))
        } else {
          const edgeBot = botY + 7 * sqrt(max(0, 1 - (dx / 40.2) ** 2))
          const t = min(1, max(0, (edgeBot - y) / 7.5))
          const horiz = max(0, 1 - ((x - cx) / 44) ** 2)
          const piping = t > 0.72 ? 0.14 : 0
          v = min(1, max(0.05, (0.14 + t * 0.56 + piping) * (0.42 + 0.58 * horiz)))
        }
        put(x, y, pickBand(leathD, v, x, y), pickBand(leathL, v, x, y))
      }
    }
    // Antique brass upholstery tacks along the curved leather-to-wood seam.
    for (let k = 0; k < 9; k++) {
      const a = 0.14 * PI + (k / 8) * 0.72 * PI
      const tx = round(cx + 38.5 * cos(a))
      const ty = round(botY + 5.8 * sin(a))
      put(tx, ty, brassFD[4], brassFL[4])
      put(tx + 1, ty, brassFD[2], brassFL[2])
      put(tx, ty + 1, inkD, inkL)
      put(tx + 1, ty + 1, inkD, inkL)
    }
  }

  // Painter's order: back legs -> back ring -> front legs -> front ring -> rim -> cushion.
  drawLeg(-1, false)
  drawLeg(1, false)
  drawRing(PI, PI * 2, false)
  drawLeg(-1, true)
  drawLeg(1, true)
  drawRing(0, PI, true)
  drawWoodRim()
  drawCushion()

  let count = 0
  for (let i = 0; i < N; i++) if (darkBuf[i]) count++
  const idx = new Int32Array(count)
  const xs = new Uint8Array(count)
  const ys = new Uint8Array(count)
  const dark = new Uint32Array(count)
  const lit = new Uint32Array(count)
  const cur = new Uint32Array(count)
  for (let y = 0, i = 0, k = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      if (!darkBuf[i]) continue
      idx[k] = i
      xs[k] = x
      ys[k] = y
      dark[k] = darkBuf[i]
      lit[k] = litBuf[i]
      cur[k] = darkBuf[i]
      k++
    }
  }
  return { count, idx, xs, ys, dark, lit, cur }
}

const STOOL = buildStool()
let stoolLightQ = -1

function lampLight(pose) {
  if (!pose.solo) return pose.light
  const lamp = pose.lamp ?? 1
  const steady = lamp > 0 ? pose.light / lamp : pose.fade
  return pose.light + (steady - pose.light) * pose.solo * 0.5
}

export function stool(pose, time) {
  const light = pose.fade > 0 ? lampLight(pose) : 0
  const q = round(light * 32)
  if (q !== stoolLightQ) {
    stoolLightQ = q
    const { count, dark, lit, cur } = STOOL
    if (q === 0) {
      cur.set(dark)
    } else if (q === 32) {
      cur.set(lit)
    } else {
      const w = q / 32
      for (let k = 0; k < count; k++) cur[k] = mix(dark[k] & 0xffffff, lit[k] & 0xffffff, w) | FILLED
    }
  }
  const { count, idx, xs, ys, cur } = STOOL
  if (p.to === p.base && !p.ox && !p.oy && !p.slant && !p.over) {
    const out = p.base
    for (let k = 0; k < count; k++) out[idx[k]] = cur[k]
  } else {
    p.big(() => {
      for (let k = 0; k < count; k++) p.px(xs[k], ys[k], cur[k] & 0xffffff)
    })
  }
}

// --- Round Wooden Stage & Worn Persian Rug (precomputed geometry + banded Bayer dithering) ---

const BANDS = 6
const MAT_PALETTES = [
  makeRamp(0x46303a, 0x92603f, 0xd99a5c, BANDS), // 0: wood plank A
  makeRamp(0x493239, 0x986543, 0xe0a263, BANDS), // 1: wood plank B
  makeRamp(0x432e38, 0x8b5b3d, 0xd29356, BANDS), // 2: wood plank C
  makeRamp(0x35232d, 0x6c4433, 0xa56c45, BANDS), // 3: plank seam / joint
  makeRamp(0x3b242a, 0x7c4e3a, 0xc9905c, BANDS), // 4: stage rim bevel top
  makeRamp(0x7d6a66, 0xc9b79c, 0xfff1d2, BANDS), // 5: rim, white keys
  makeRamp(0x241a26, 0x2c2029, 0x3a2b30, BANDS), // 6: rim, black keys and gaps
  makeRamp(0x171018, 0x24171e, 0x332024, BANDS), // 7: stage rim bottom edge
  makeRamp(0x1f2433, 0x2f3f50, 0x476274, BANDS), // 8: rug dark binding
  makeRamp(0x4d3f3b, 0xa88a62, 0xf0d3a0, BANDS), // 9: rug faded gold border
  makeRamp(0x24303c, 0x3d5e6c, 0x6d95a0, BANDS), // 10: rug faded indigo
  makeRamp(0x3a2230, 0x7c4146, 0xb86860, BANDS), // 11: rug crimson field
  makeRamp(0x432a34, 0x965a50, 0xd9937a, BANDS), // 12: rug worn motif
  makeRamp(0x2a3a44, 0x4d7480, 0x86b0b2, BANDS), // 13: rug central medallion
  makeRamp(0x4d423f, 0x958069, 0xd8c3a0, BANDS), // 14: rug fringe
]

const STAGE_PAL = new Uint32Array(MAT_PALETTES.length * BANDS)
for (let m = 0; m < MAT_PALETTES.length; m++) STAGE_PAL.set(MAT_PALETTES[m], m * BANDS)

const hash1 = n => { const v = sin(n * 127.1 + 31.7) * 43758.5; return v - flr(v) }

function classifyTop(x, y) {
  const ru = x / 33
  const rv = y / 6.9
  const r2 = ru * ru + rv * rv
  if (r2 <= 1) {
    const r = sqrt(r2)
    const ang = atan2(rv, ru)
    if (r > 0.92) return 8
    if (r > 0.78) return r > 0.82 && r < 0.88 && cos(ang * 24) > 0.55 ? 11 : 9
    if (r > 0.72) return 10
    if (r > 0.40) {
      const motif = abs(sin(ru * 13)) + abs(sin(rv * 6.5)) < 0.34
      return motif ? 12 : 11
    }
    const sc = r + 0.025 * cos(ang * 8)
    if (sc > 0.31) return 9
    if (r < 0.11) return 9
    return r > 0.23 ? 10 : 13
  }
  if (r2 <= 1.11 && abs(rv) < 0.50 && ((round(y * S) & 1) === 0)) return 14

  const far = y + 34
  const u = x / far * 5.6
  const plank = flr(u)
  const du = (0.5 / far) * 5.6
  const seam = u - plank < du * 1.15
  const joint = abs(y - (hash1(plank + 19) * 13 - 6.5)) < 0.28
  if (seam || joint) return 3
  return ((plank % 3) + 3) % 3
}

function buildStage() {
  const tmpIdx = []
  const tmpMat = []
  const tmpPool = []
  const tmpOcc = []
  const tmpX = []
  const tmpY = []
  const tmpDit = []
  const tmpTop = []

  for (let Y = (MID - DEPTH) * S; Y < H; Y++) {
    for (let X = 0; X < W; X++) {
      const x = X / S + X0 - CENTER
      const y = Y / S - MID
      const nx = x / RADIUS, ny = y / DEPTH
      const top = nx * nx + ny * ny
      const nyRim = (y - 1.9) / DEPTH
      const rim = nx * nx + nyRim * nyRim
      const inRim = top > 1 && y >= 0 && (rim <= 1 || (y <= 1.9 && nx * nx <= 1))
      if (top > 1 && !inRim) continue

      let mat, pool, occ = 0, isTop = 0
      if (inRim) {
        const yEdge = DEPTH * sqrt(max(0, 1 - nx * nx))
        const dy = y - yEdge
        const cyl = max(0.04, 1 - (x / RADIUS) ** 2)
        if (dy < 0.35) {
          mat = 4
          pool = cyl * 0.92
        } else if (dy >= 1.62) {
          mat = 7
          pool = cyl * 0.65
        } else {
          // The edge is a row of piano keys, seen narrower towards the sides as the round goes away.
          const key = asin(max(-1, min(1, nx))) * 21, n = flr(key), u = key - n, black = ((n % 7) + 7) % 7
          mat = u < 0.13 || (dy < 1.12 && u < 0.36 && black !== 0 && black !== 3) || (dy < 1.12 && u > 0.8 && black !== 6 && black !== 2) ? 6 : 5
          pool = 0.25 + cyl * 0.6
        }
      } else {
        isTop = 1
        mat = classifyTop(x, y)
        const p0 = max(0, 1 - (x / 45) ** 2 - (y / 8.3) ** 2)
        pool = 0.23 + 0.77 * p0 + 0.19 * ny
        const cast = max(0, 1 - (x / 25) ** 2 - ((y - 1.6) / 4.8) ** 2)
        const front = max(0, 1 - ((abs(x) - 19.5) / 4) ** 2 - ((y - 4) / 1.25) ** 2)
        const back = max(0, 1 - ((abs(x) - 12) / 3.3) ** 2 - ((y + 1.5) / 1.1) ** 2)
        const box = max(0, 1 - ((x + 36) / 9) ** 2 - ((y + 2.7) / 1.8) ** 2)
        occ = min(0.85, cast * 0.48 + front * 0.8 + back * 0.7 + box * 0.7)
        shadowMap[Y * W + X] = round(occ * 160)
      }

      tmpIdx.push(Y * W + X)
      tmpMat.push(mat)
      tmpPool.push(pool * (1 - occ))
      tmpOcc.push(occ)
      tmpX.push(x)
      tmpY.push(y)
      tmpDit.push(dither(X, Y))
      tmpTop.push(isTop)
    }
  }

  return {
    count: tmpIdx.length,
    idx: Int32Array.from(tmpIdx),
    mat: Uint8Array.from(tmpMat),
    pool: Float32Array.from(tmpPool),
    occ: Float32Array.from(tmpOcc),
    x: Float32Array.from(tmpX),
    y: Float32Array.from(tmpY),
    dit: Float32Array.from(tmpDit),
    isTop: Uint8Array.from(tmpTop),
  }
}

const STAGE = buildStage()
const farColors = STAGE_PAL.map(c => mix(c, 0x25304e, 0.19) | FILLED)
const night = STAGE_PAL.map(c => {
  const l = ((c >> 16 & 255) + 2 * (c >> 8 & 255) + (c & 255)) / 1020
  return mix(0x030719, 0x344663, l) | FILLED
})
const spot = STAGE.x.map((x, k) => STAGE.isTop[k]
  ? max(0, 1 - (x / 22) ** 2 - (STAGE.y[k] / 4.6) ** 2) : 0)
const poolColors = new Uint32Array(night.length * 11)
for (let j = 0; j < night.length; j++) {
  for (let b = 0; b <= 10; b++) poolColors[j * 11 + b] = mix(night[j], 0xf4f8ff, b / 10) | FILLED
}

export function floor(pose) {
  const light = pose.fade > 0 ? lampLight(pose) : 0
  const solo = pose.solo || 0
  const out = boards.base
  const { count, idx, mat, pool, occ, y, dit } = STAGE

  for (let k = 0; k < count; k++) {
    const lit = pool[k] * light
    let b = (lit * (BANDS - 1) + dit[k]) | 0
    if (b < 0) b = 0
    else if (b >= BANDS) b = BANDS - 1
    const j = mat[k] * BANDS + b
    let color = y[k] < -2 ? farColors[j] : STAGE_PAL[j]
    if (solo) {
      let target = night[j]
      if (spot[k]) {
        const intensity = spot[k] * light * (1 - 0.35 * occ[k])
        target = poolColors[j * 11 + min(10, (intensity * 11 + dit[k]) | 0)]
      }
      color = solo === 1 ? target : mix(color, target, solo) | FILLED
    }
    out[idx[k]] = occ[k] ? mix(color, 0x1c1528, occ[k] * 0.64) | FILLED : color
  }
}

// --- Light Cone, Contact Shadow & Dust Motes ---

const CONE_ALPHA = new Uint8Array([0, 24, 44, 64, 84, 104])
const CONE_BGR = new Uint32Array([
  0x00000000,
  0x0070b8f0,
  0x007ec8f8,
  0x008ed6fc,
  0x009ee2ff,
  0x00aeecff,
])

const exposure = new Uint8Array(N)
function buildOverlays() {
  const veil = new Uint8Array(N)
  const focus = new Uint8Array(N)
  const fullBeam = new Uint16Array(N)
  const wide = new Float32Array(N)
  const narrow = new Float32Array(N)
  const fall = new Float32Array(H)
  const coneIndex = new Uint16Array(N)
  for (let Y = 0, i = 0; Y < H; Y++) {
    const sy = Y / S
    const hw = 15 + 0.39 * sy
    const topFade = min(1, sy / 5)
    const botFade = max(0, min(1, (85.5 - sy) / 11.5))
    const vFall = 1 - sy * 0.0052
    fall[Y] = topFade * botFade * vFall
    for (let X = 0; X < W; X++, i++) {
      const sx = X / S + X0
      const dx = sx - CENTER
      const radius = sqrt((dx / 49) ** 2 + ((sy - 49) / 46) ** 2)
      const t = max(0, min(1, (1 - radius) * 1.85))
      veil[i] = round(140 * t * t * (3 - 2 * t))
      wide[i] = dx / hw
      // Small steps without dots: neither an edge nor freckles may show on his face.
      exposure[i] = round(16 * max(0, 1 - wide[i] ** 2) * vFall)
      narrow[i] = dx / (18 + 0.065 * sy)
      focus[i] = round(255 * min(1, max(0, (26 - abs(dx)) / 13)) * min(1, max(0, (82 - sy) / 15)))
      const strength = max(0, 1 - narrow[i] ** 2) * fall[Y]
      fullBeam[i] = 141 * flr(strength * 5 + dither(X, Y)) + veil[i]
      if (botFade > 0) {
        const u = abs(dx) / hw
        if (u < 1) {
          const c = (1 - u * u) * topFade * botFade * vFall
          coneIndex[i] = (round(c * 63) << 4) | ((Y & 3) << 2) | (X & 3)
        }
      }
    }
  }
  return { coneIndex, veil, focus, wide, narrow, fall, fullBeam }
}

const { coneIndex, veil, focus, wide, narrow, fall, fullBeam } = buildOverlays()
const soloColors = new Uint32Array(6 * 141)
const gain = new Int32Array(512)
const white = new Int32Array(512)
const cool = new Int32Array(512)

// Composite the beam over the veil in straight alpha, independent of desktop colour.
function prepareSolo(solo, fade, lit) {
  for (let i = 0; i < 512; i++) {
    const f = (i & 255) / 255
    const shine = solo * lit * f
    const w = shine * (i >= 256 ? 0.86 : 0.045)
    gain[i] = round(4096 * (1 - 0.34 * solo * (1 - f)) * (1 - w))
    white[i] = round(4096 * 255 * w) + 2048
    cool[i] = round(4096 * shine * 0.018)
  }
  for (let band = 0; band <= 5; band++) {
    const beam = CONE_ALPHA[band] * (1 + solo * 0.65) * (1 + (lit - 1) * solo)
    const color = mix(CONE_BGR[band], 0xffffff, solo)
    for (let v = 0; v <= 140; v++) {
      const a = beam + v * solo * fade * (1 - beam / 255) ** 2
      soloColors[band * 141 + v] = a ? (round(a) << 24) | mix(0x1c0c06, color, beam / a) : 0
    }
  }
}
const coneLut = new Uint32Array(64 * 16)
let coneLitQ = -1

function updateConeLut(lit) {
  const q = round(lit * 255)
  if (q === coneLitQ) return
  coneLitQ = q
  const k = q / 255
  for (let lv = 0; lv < 64; lv++) {
    const val = (lv / 63) * k * 5
    const base = lv << 4
    for (let b = 0; b < 16; b++) {
      let s = (val + 0.25 + 0.5 * (15.5 - BAYER[b]) / 16) | 0
      if (s <= 0) { coneLut[base | b] = 0; continue }
      if (s > 5) s = 5
      coneLut[base | b] = (CONE_ALPHA[s] << 24) | CONE_BGR[s]
    }
  }
}

const SHADOW_BGR = 0x001e1822
const SHADOW_R = 34, SHADOW_G = 24, SHADOW_B = 30
const MOTE_COUNT = 8

// Bleach the finished frame so the beam and shadows fade along with the figure.
function bleach(rgba, seen) {
  const loss = round(256 * min(1, (1-seen)*2))
  const keep = 256-loss
  for (let i=0; i<N; i++) {
    const pixel = rgba[i]
    if (!pixel) continue
    const r = pixel & 255, g = pixel >> 8 & 255, b = pixel >> 16 & 255
    const grey = ((r + 2*g + b)*7 >> 5) + 12
    const base = grey*loss + 128
    rgba[i] = (round((pixel >>> 24)*seen) << 24)
      | ((b*keep + base + 20*loss) >> 8 << 16)
      | ((g*keep + base + 10*loss) >> 8 << 8)
      | ((r*keep + base) >> 8)
  }
}

const BANDS_LIT = 25
const red = new Uint8Array(BANDS_LIT * 256), green = new Uint8Array(BANDS_LIT * 256), blue = new Uint8Array(BANDS_LIT * 256)
function prepareLight(fade, lit, solo, asleep) {
  // The lamp already includes the stage fade, except during the greeting.
  const beam = min(1, lit) * (1 - solo)
  const night = max(0, fade - lit) * (1 - solo)
  const day = 1 - solo - beam - night
  const rest = day * (asleep ? .85 : .96)
  const off = solo * (1 - lit)
  const sr = round(256 * (solo - .05 * off))
  const sg = round(256 * (solo - .04 * off))
  const sb = round(256 * (solo - .01 * off))
  for (let step = 0; step < BANDS_LIT; step++) {
    const band = step / 4
    const warm = beam * band / 6
    const r = rest + .49 * night + .77 * beam + .29 * warm
    const g = rest + .57 * night + .82 * beam + .19 * warm
    const b = rest + .02 * day + .75 * night + .94 * beam - .04 * warm
    const edge = max(0, band - 3) * beam
    for (let v = 0; v < 256; v++) {
      const j = step * 256 + v
      red[j] = min(255, v * r + 8 * warm + 3 * edge + (v * sr >> 8) + .5)
      green[j] = min(255, v * g + 5 * warm + 2 * edge + 3 * night + (v * sg >> 8) + .5)
      blue[j] = min(255, v * b + 8 * night + (v * sb >> 8) + .5)
    }
  }
}

/** The finished picture: the cat over the stage over the light, for `rgba` of W by H. */
export function compose(rgba, pose, time) {
  const seen = pose.seen ?? 1
  if (seen <= 0) {
    rgba.fill(0)
    return
  }
  const fade = pose.fade
  const solo = fade > 0 ? pose.solo || 0 : 0
  const lit = fade > 0 ? lampLight(pose) : 0
  const base = p.base
  const brd = boards.base

  if (solo) prepareSolo(solo, fade, lit)
  else if (lit > 0.004) updateConeLut(lit)

  prepareLight(fade, lit, solo, pose.asleep)
  const ledY = 163 - (pose.thump > .55 ? 1 : 0)
  const opaqueStage = fade >= 0.999
  const showCone = lit > 0.004
  const bandLight = lit + (1 - lit) * solo

  for (let Y = 0, i = 0; Y < H; Y++) {
    const rowB = (Y & 3) << 2
    for (let X = 0; X < W; X++, i++) {
      const cat = base[i]
      if (cat) {
        let r = (cat >> 16) & 255
        let g = (cat >> 8) & 255
        let b = cat & 255
        if (!(X >= 37 && X < 39 && Y >= ledY && Y < ledY + 2 && pose.box > .05 && !solo)) {
          let band = exposure[i]
          if (band && showCone) {
            const above = base[i - W]
            if (!above || !base[i - W2] || (above !== cat && above === (FILLED | 0x2b2230))) band = min(24, band + 12)
            else if (!base[i + W] || base[i + W] === (FILLED | 0x2b2230)) band = max(0, band - 4)
          }
          const j = band << 8
          r = red[j + r]
          g = green[j + g]
          b = blue[j + b]
        }
        if (solo) {
          const j = focus[i] + (Y > 0 && !base[i - W] ? 256 : 0)
          const m = gain[j], w = white[j], c = cool[j]
          r = (r * m + w) >> 12
          g = (g * m + w + (255 - g) * c * 2) >> 12
          b = (b * m + w + (255 - b) * c * 5) >> 12
        }
        rgba[i] = 0xff000000 | (b << 16) | (g << 8) | r
        continue
      }

      const st = fade > 0 ? brd[i] : 0
      if (st) {
        if (opaqueStage) {
          rgba[i] = 0xff000000 | ((st & 255) << 16) | (st & 65280) | ((st >> 16) & 255)
        } else {
          const sh = shadowMap[i]
          if (!sh) {
            rgba[i] = (round(255 * fade) << 24) | ((st & 255) << 16) | (st & 65280) | ((st >> 16) & 255)
          } else {
            const aC = (sh / 255) * (1 - fade)
            const outA = fade + aC
            const inv = 1 / outA
            const r = round((((st >> 16) & 255) * fade + SHADOW_R * aC) * inv)
            const g = round((((st >> 8) & 255) * fade + SHADOW_G * aC) * inv)
            const b = round(((st & 255) * fade + SHADOW_B * aC) * inv)
            rgba[i] = (round(outA * 255) << 24) | (b << 16) | (g << 8) | r
          }
        }
        continue
      }

      const sh = shadowMap[i]
      if (sh) {
        rgba[i] = (sh << 24) | SHADOW_BGR
        continue
      }

      if (!solo) {
        rgba[i] = showCone ? coneLut[coneIndex[i]] : 0
      } else if (solo === 1) {
        rgba[i] = soloColors[fullBeam[i]]
      } else {
        const u = wide[i] + (narrow[i] - wide[i]) * solo
        const strength = max(0, 1 - u * u) * fall[Y]
        const threshold = (15.5 - BAYER[rowB | (X & 3)]) / 16
        const band = min(5, (strength * 5 * bandLight + 0.5 + (threshold - 0.5) * (0.5 - 0.14 * solo)) | 0)
        rgba[i] = soloColors[band * 141 + veil[i]]
      }
    }
  }

  for (let k = 0; lit > 0.04 && k < MOTE_COUNT; k++) {
    const speed = 0.8 + (k % 3) * 0.35
    const y = 8 + ((k * 19.3 + time * speed) % 66)
    const hw = 11 + 0.32 * y
    const x = CENTER + (hw * 0.66 * (1 - solo) + 19 * solo) * sin(k * 2.17 + time * (0.12 + (k & 3) * 0.03))
    const X = flr((x - X0) * S), Y = flr(y * S)
    if (X < 0 || Y < 0 || X >= W || Y >= H) continue
    const i = Y * W + X
    if (base[i]) continue
    if (solo ? abs(wide[i] + (narrow[i] - wide[i]) * solo) >= 0.98 : coneIndex[i] < (14 << 4)) continue
    const pulse = (0.45 + 0.55 * sin(k * 1.9 + time * 0.6)) * (1 - solo) + solo * 1.15
    const vFade = min(1, (y - 8) / 7, (74 - y) / 8)
    const add = round(lit * pulse * vFade * 68)
    if (add < 6) continue
    const curA = rgba[i] >>> 24
    rgba[i] = (min(140 + 90 * solo, curA + add) << 24) | (solo ? mix(0xc0ecff, 0xffffff, solo) : 0xc0ecff)
  }
  if (seen < 1) bleach(rgba, seen)
}
