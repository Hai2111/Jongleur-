import { Pixels, mix } from './pixels.js'
import { p, S, X0, W, H, ink } from './sheet.js'

const { sin, cos, sqrt, abs, floor: flr, ceil, round, min, max, asin, atan2, PI } = Math
const FILLED = 1 << 24
const N = W * H
const W2 = W * 2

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

const STOOL_X = 76
const LEG_ANG = 0.76
const RING_Y = 81.2
const RING_R = 20.6

// Mild 3D projection matching the stage's vertical foreshortening.
function projStool(dx, y, dz) {
  const k = 1 / (1 - dz * 0.0085)
  return [(STOOL_X + dx * k - X0) * S, (y + dz * 0.15 * k) * S]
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
    const [x1, y1] = projStool(23.2 * ca, 93.3, 23.2 * sa)
    const scale = front ? 1.0 : 0.84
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
        // Overhead lamp sits near x=80, so inner faces of both legs catch the highlight.
        const cyl = max(0, 0.58 - (u + 0.38 * side) * 0.46)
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
    const cx = 96, cy = 132.5, rx = 41, ry = 7.4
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
        const horiz = max(0, 1 - ((x - 99) / 42) ** 2)
        const bevel = fromBot < 1.6 ? 0.28 : fromBot > 4.2 ? 0.82 : 0.62
        const v = min(1, max(0, bevel * (0.35 + 0.65 * horiz)))
        put(x, y, pickBand(rimD, v, x, y), pickBand(rimL, v, x, y))
      }
    }
  }

  function drawCushion() {
    const cx = 96, topY = 121, botY = 127.5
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
      for (let x = 54; x <= 138; x++) {
        if (inside(x, y, 1.05)) put(x, y, inkD, inkL)
      }
    }
    for (let y = 113; y <= 136; y++) {
      for (let x = 55; x <= 137; x++) {
        if (!inside(x, y, 0)) continue
        const dx = x - cx
        const inTop = (dx / 38.8) ** 2 + ((y - topY) / 6.8) ** 2 <= 1
        let v
        if (inTop) {
          const d2 = ((x - 99) / 36) ** 2 + ((y - 120.2) / 6.4) ** 2
          const crease = (abs(dx + 9) < 1.2 || abs(dx - 12) < 1.2) && y > 118 && y < 125 ? -0.10 : 0
          v = min(1, max(0.18, 0.94 - d2 * 0.58 + crease))
        } else {
          const edgeBot = botY + 7 * sqrt(max(0, 1 - (dx / 40.2) ** 2))
          const t = min(1, max(0, (edgeBot - y) / 7.5))
          const horiz = max(0, 1 - ((x - 99) / 44) ** 2)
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

export function stool(pose, time) {
  const light = pose.fade > 0 ? pose.light : 0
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
  const ru = (x + 3.5) / 31.5
  const rv = (y - 1.8) / 5.2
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
  const MID = 85
  const tmpIdx = []
  const tmpMat = []
  const tmpPool = []
  const tmpOcc = []
  const tmpX = []
  const tmpY = []
  const tmpDit = []
  const tmpTop = []

  for (let Y = (MID - 9) * S; Y < H; Y++) {
    for (let X = 0; X < W; X++) {
      const x = X / S + X0 - 80
      const y = Y / S - MID
      const nx = x / 51, ny = y / 9
      const top = nx * nx + ny * ny
      const nyRim = (y - 3) / 9
      const rim = nx * nx + nyRim * nyRim
      const inRim = top > 1 && y >= 0 && (rim <= 1 || (y <= 3 && nx * nx <= 1))
      if (top > 1 && !inRim) continue

      let mat, pool, occ = 0, isTop = 0
      if (inRim) {
        const yEdge = 9 * sqrt(max(0, 1 - nx * nx))
        const dy = y - yEdge
        const cyl = max(0.04, 1 - (x / 50) ** 2)
        if (dy < 0.55) {
          mat = 4
          pool = cyl * 0.92
        } else if (dy >= 2.45) {
          mat = 7
          pool = cyl * 0.65
        } else {
          // The edge is a row of piano keys, seen narrower towards the sides as the round goes away.
          const key = asin(max(-1, min(1, nx))) * 21, n = flr(key), u = key - n, black = ((n % 7) + 7) % 7
          mat = u < 0.13 || (dy < 1.6 && u < 0.36 && black !== 0 && black !== 3) || (dy < 1.6 && u > 0.8 && black !== 6 && black !== 2) ? 6 : 5
          pool = 0.25 + cyl * 0.6
        }
      } else {
        isTop = 1
        mat = classifyTop(x, y)
        const p0 = max(0, 1 - ((x + 1) / 45) ** 2 - ((y - 0.3) / 8.3) ** 2)
        pool = 0.12 + 0.88 * p0
        // Static contact occlusion at back feet and beneath stool center.
        const fL = max(0, 1 - ((x + 18.8) / 4.2) ** 2 - ((y - 6.2) / 1.4) ** 2)
        const fR = max(0, 1 - ((x - 10.8) / 4.2) ** 2 - ((y - 6.2) / 1.4) ** 2)
        occ = min(0.55, (fL + fR) * 0.42)
      }

      tmpIdx.push(Y * W + X)
      tmpMat.push(mat)
      tmpPool.push(pool)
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

export function floor(pose) {
  const light = pose.fade > 0 ? pose.light : 0
  const shX = -4.5 + (pose.lean || 0) * 0.9
  const shY = 3.2
  const shStr = 0.4 * min(1, light * 1.15)
  const out = boards.base
  const { count, idx, mat, pool, occ, x, y, dit, isTop } = STAGE

  for (let k = 0; k < count; k++) {
    let lit = pool[k] * light
    if (isTop[k]) {
      let shade = occ[k]
      if (shStr > 0.004) {
        const dx = (x[k] - shX) / 21
        const dy = (y[k] - shY) / 3.8
        const d2 = dx * dx + dy * dy
        if (d2 < 1) shade += (1 - d2) * shStr
      }
      if (shade > 0) lit *= max(0.12, 1 - shade)
    }
    let b = (lit * (BANDS - 1) + dit[k]) | 0
    if (b < 0) b = 0
    else if (b >= BANDS) b = BANDS - 1
    out[idx[k]] = STAGE_PAL[mat[k] * BANDS + b]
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

function buildOverlays() {
  const coneLevel = new Uint8Array(N)
  const shadowMap = new Uint8Array(N)
  for (let Y = 0, i = 0; Y < H; Y++) {
    const sy = Y / S
    const hw = 15 + 0.39 * sy
    const topFade = min(1, (sy + 1.5) / 6.5)
    const botFade = max(0, min(1, (85.5 - sy) / 11.5))
    const vFall = 1 - sy * 0.0052
    for (let X = 0; X < W; X++, i++) {
      const sx = X / S + X0
      if (botFade > 0) {
        const u = abs(sx - 80) / hw
        if (u < 1) {
          const c = (1 - u * u) * topFade * botFade * vFall
          coneLevel[i] = round(c * 63)
        }
      }
      if (sy >= 86) {
        const baseSh = max(0, 1 - ((sx - 76) / 24.5) ** 2 - ((sy - 93.2) / 4.2) ** 2)
        const fl = max(0, 1 - ((sx - 56.5) / 4.6) ** 2 - ((sy - 96.0) / 1.5) ** 2)
        const fr = max(0, 1 - ((sx - 95.5) / 4.6) ** 2 - ((sy - 96.0) / 1.5) ** 2)
        const bl = max(0, 1 - ((sx - 61.2) / 3.8) ** 2 - ((sy - 91.2) / 1.3) ** 2)
        const br = max(0, 1 - ((sx - 90.8) / 3.8) ** 2 - ((sy - 91.2) / 1.3) ** 2)
        const a = round(min(94, baseSh * 64 + (fl + fr) * 44 + (bl + br) * 30))
        if (a > 1) shadowMap[i] = a
      }
    }
  }
  return { coneLevel, shadowMap }
}

const { coneLevel, shadowMap } = buildOverlays()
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

/** The finished picture: the cat over the stage over the light, for `rgba` of W by H. */
export function compose(rgba, pose, time) {
  const fade = pose.fade
  const lit = fade > 0 ? pose.light : 0
  const off = 1 - lit
  const base = p.base
  const brd = boards.base

  if (lit > 0.004) updateConeLut(lit)

  // Gentle cat/stool tint: max ~5% cooler/darker when off, max ~11% warm top rim when lit.
  const rMul = (256 * (1 - 0.05 * off) + 0.5) | 0
  const gMul = (256 * (1 - 0.04 * off) + 0.5) | 0
  const bMul = (256 * (1 - 0.01 * off) + 0.5) | 0
  const rimOut = (256 * 0.065 * lit + 0.5) | 0
  const rimIn = (256 * 0.112 * lit + 0.5) | 0
  const opaqueStage = fade >= 0.999
  const showCone = lit > 0.004

  for (let Y = 0, i = 0; Y < H; Y++) {
    const rowB = (Y & 3) << 2
    const rimZone = rimIn > 0 && Y < 180
    for (let X = 0; X < W; X++, i++) {
      const cat = base[i]
      if (cat) {
        let r = (cat >> 16) & 255
        let g = (cat >> 8) & 255
        let b = cat & 255
        if (off > 0.004) {
          r = (r * rMul) >> 8
          g = (g * gMul) >> 8
          b = (b * bMul) >> 8
        }
        if (rimZone) {
          if (Y > 0 && !base[i - W]) {
            r += ((255 - r) * rimOut) >> 8
            g += ((228 - g) * rimOut) >> 8
            b += ((168 - b) * rimOut) >> 9
          } else if (Y > 1 && !base[i - W2]) {
            r += ((255 - r) * rimIn) >> 8
            g += ((224 - g) * rimIn) >> 8
            b += ((160 - b) * rimIn) >> 9
          }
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

      if (showCone) {
        const ci = coneLevel[i]
        rgba[i] = ci ? coneLut[(ci << 4) | rowB | (X & 3)] : 0
      } else {
        rgba[i] = 0
      }
    }
  }

  if (lit <= 0.04) return
  for (let k = 0; k < MOTE_COUNT; k++) {
    const speed = 0.8 + (k % 3) * 0.35
    const y = 8 + ((k * 19.3 + time * speed) % 66)
    const hw = 11 + 0.32 * y
    const x = 80 + hw * 0.66 * sin(k * 2.17 + time * (0.12 + (k & 3) * 0.03))
    const X = flr((x - X0) * S), Y = flr(y * S)
    if (X < 0 || Y < 0 || X >= W || Y >= H) continue
    const i = Y * W + X
    if (base[i] || coneLevel[i] < 14) continue
    const pulse = 0.45 + 0.55 * sin(k * 1.9 + time * 0.6)
    const vFade = min(1, (y - 8) / 7, (74 - y) / 8)
    const add = round(lit * pulse * vFade * 68)
    if (add < 6) continue
    const curA = rgba[i] >>> 24
    rgba[i] = (min(140, curA + add) << 24) | 0x00c0ecff
  }
}
