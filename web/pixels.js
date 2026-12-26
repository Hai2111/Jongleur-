// A tiny pixel canvas: flat shapes with stepped shading, and groups that get a dark outline of their own.
export const W = 224, H = 200
const FILLED = 1 << 24, GLOW = 1 << 25, FAR = 1 << 26
const scale = (c, r, g, b) => Math.min(255, (c >> 16 & 255) * r) << 16 | Math.min(255, (c >> 8 & 255) * g) << 8 | Math.min(255, (c & 255) * b)
const memo = f => { const m = new Map(); return c => { let v = m.get(c); if (v === undefined) m.set(c, v = f(c)); return v } }
export const dark = memo(c => scale(c, 0.8, 0.74, 0.84))
export const light = memo(c => { const k = 0.38; return Math.round((c >> 16 & 255) * (1 - k) + 255 * k) << 16 | Math.round((c >> 8 & 255) * (1 - k) + 250 * k) << 8 | Math.round((c & 255) * (1 - k) + 225 * k) })
export const mix = (a, b, k) => [16, 8, 0].reduce((o, s) => o | Math.round((a >> s & 255) * (1 - k) + (b >> s & 255) * k) << s, 0)

export class Pixels {
  constructor() { this.base = new Uint32Array(W * H); this.layer = new Uint32Array(W * H); this.to = this.base; this.ox = this.oy = 0; this.glow = false; this.slant = this.over = 0; this.z = null }
  /** Draws everything `s` times as large about the point x, y, on the same grid: shapes gain pixels, not blocks. */
  grow(x, y, s, fn) { const was = this.z; this.z = s === 1 ? null : { x: x + this.ox, y: y + this.oy, s }; fn(); this.z = was }
  /** Runs a shape that was already brought to its large size and place. */
  big(fn) { const { z, ox, oy, over } = this; this.z = null; this.ox = this.oy = 0; if (over) this.over = Math.round(2 * (z.y + (over / 2 - z.y) * z.s)); fn(); this.z = z; this.ox = ox; this.oy = oy; this.over = over }
  to2(x, y) { const { z } = this; return [z.x + (x + this.ox - z.x) * z.s, z.y + (y + this.oy - z.y) * z.s] }
  /** One single pixel, however large the rest is drawn. */
  dot(x, y, c) { if (this.z) { const [X, Y] = this.to2(x, y); this.big(() => this.px(X, Y, c)) } else this.px(x, y, c) }
  px(x, y, c) {
    if (this.z) return this.rect(Math.round(x), Math.round(y), 1, 1, c)
    x = Math.floor(x + this.ox + 0.5); y = Math.floor(y + this.oy + 0.5); if (this.over) y = this.over - y; if (this.slant) { x -= Math.round((y - this.cy) * this.slant); y += Math.round((x - this.cx) * this.slant) } if (x < 0 || y < 0 || x >= W || y >= H) return
    this.to[y * W + x] = c | FILLED | (this.glow ? GLOW : 0)
    if (this.to === this.layer) { if (x < this.x0) this.x0 = x; if (x > this.x1) this.x1 = x; if (y < this.y0) this.y0 = y; if (y > this.y1) this.y1 = y }
  }
  /** Whether shapes go straight onto the grid: not enlarged, tilted or upside down, and shifted by whole pixels. */
  plain() { return !this.slant && !this.over && Number.isInteger(this.ox) && Number.isInteger(this.oy) }
  /** Widens what the figure covers by the pixels a..b of row y. */
  cover(a, b, y) { if (a < this.x0) this.x0 = a; if (b > this.x1) this.x1 = b; if (y < this.y0) this.y0 = y; if (y > this.y1) this.y1 = y }
  rect(x, y, w, h, c) {
    if (this.z) { const [X, Y] = this.to2(x, y).map(Math.round), [X1, Y1] = this.to2(x + w, y + h).map(Math.round); return this.big(() => this.rect(X, Y, Math.max(1, X1 - X), Math.max(1, Y1 - Y), c)) } x = Math.round(x); y = Math.round(y)
    if (!this.plain()) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c); return }
    x += this.ox; y += this.oy; const { to } = this, a = Math.max(0, x), b = Math.min(W, x + Math.ceil(w)), e = Math.min(H, y + Math.ceil(h)), v = c | FILLED | (this.glow ? GLOW : 0); if (!(a < b)) return
    for (let j = Math.max(0, y); j < e; j++) { for (let i = j * W + a, n = j * W + b; i < n; i++) to[i] = v; if (to === this.layer) this.cover(a, b - 1, j) }
  }
  /** An ellipse; shaded ones are lit from the upper left. */
  ell(cx, cy, rx, ry, c, shade = true) {
    if (this.z) { const [X, Y] = this.to2(cx, cy), { s } = this.z; return this.big(() => this.ell(X, Y, rx * s, ry * s, c, shade)) }
    cx = Math.round(cx * 2) / 2; cy = Math.round(cy * 2) / 2
    if (this.plain()) {
      const { to, ox, oy } = this, own = to === this.layer, bits = FILLED | (this.glow ? GLOW : 0), mid = c | bits, low = shade ? dark(c) | bits : mid, high = shade ? light(c) | bits : mid, RX = rx + 0.3, RY = ry + 0.3
      for (let y = Math.max(Math.ceil(cy - ry), -oy), yn = Math.min(cy + ry, H - 1 - oy); y <= yn; y++) {
        const v = (y - cy) / RY, vv = v * v, tilt = v * 0.86, row = (y + oy) * W + ox; let some = false, a = 0, b = 0
        // One colour: the row is known from its ends.
        if (!shade) { const half = Math.min(rx, RX * Math.sqrt(1 - vv)); a = Math.max(Math.ceil(cx - half), -ox); b = Math.min(Math.floor(cx + half), W - 1 - ox); if (a > b) continue; for (let i = row + a, e = row + b; i <= e; i++) to[i] = mid; if (own) this.cover(a + ox, b + ox, y + oy); continue }
        for (let x = Math.max(Math.ceil(cx - rx), -ox), xn = Math.min(cx + rx, W - 1 - ox); x <= xn; x++) { const u = (x - cx) / RX; if (u * u + vv > 1) { if (some) break; continue } if (!some) { some = true; a = x } b = x; const k = u * 0.5 + tilt; to[row + x] = k > 0.5 ? low : k < -0.6 ? high : mid }
        if (own && some) this.cover(a + ox, b + ox, y + oy)
      }
      return
    }
    // Tilted or upside down, as every head is: the shades are looked up once, and nothing is asked twice.
    const { to, ox, oy, over, slant, cx: mx, cy: my } = this, own = to === this.layer, bits = FILLED | (this.glow ? GLOW : 0), mid = c | bits, low = shade ? dark(c) | bits : mid, high = shade ? light(c) | bits : mid, RX = rx + 0.3, RY = ry + 0.3
    for (let y = Math.ceil(cy - ry); y <= cy + ry; y++) { const v = (y - cy) / RY, vv = v * v, tilt = v * 0.86, Y0 = Math.floor(y + oy + 0.5); for (let x = Math.ceil(cx - rx); x <= cx + rx; x++) {
      const u = (x - cx) / RX; if (u * u + vv > 1) continue
      let X = Math.floor(x + ox + 0.5), Y = over ? over - Y0 : Y0; if (slant) { X -= Math.round((Y - my) * slant); Y += Math.round((X - mx) * slant) } if (X < 0 || Y < 0 || X >= W || Y >= H) continue
      const k = u * 0.5 + tilt; to[Y * W + X] = k > 0.5 ? low : k < -0.6 ? high : mid; if (own) this.cover(X, X, Y)
    } }
  }
  line(x0, y0, x1, y1, r, c) { if (this.z) { const [a, b] = this.to2(x0, y0), [d, e] = this.to2(x1, y1), s = this.z.s; return this.big(() => this.line(a, b, d, e, r * s, c)) } const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))); let wx = NaN, wy = NaN
    // A disc snaps to half pixels, so one that lands where the last one did would only repeat it.
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (r < 1) { this.px(x, y, c); continue } const hx = Math.round(x * 2), hy = Math.round(y * 2); if (hx === wx && hy === wy) continue; wx = hx; wy = hy; this.ell(x, y, r, r, c, false) } }
  poly(p, c) {
    if (this.z) { const q = p.map(([x, y]) => this.to2(x, y)); return this.big(() => this.poly(q, c)) }
    let top = Infinity, end = -Infinity; const n = p.length, xs = [], paint = typeof c === 'function', flat = this.plain(), { to, ox, oy } = this, v = paint ? 0 : c | FILLED | (this.glow ? GLOW : 0)
    for (let i = 0; i < n; i++) { const y = p[i][1]; if (y < top) top = y; if (y > end) end = y }
    for (let y = Math.ceil(top); y <= end; y++) {
      xs.length = 0
      for (let i = 0; i < n; i++) { const x0 = p[i][0], y0 = p[i][1], q = p[i + 1 === n ? 0 : i + 1], x1 = q[0], y1 = q[1]; if ((y0 <= y) !== (y1 <= y)) { const x = x0 + (y - y0) / (y1 - y0) * (x1 - x0); let k = xs.length; while (k > 0 && xs[k - 1] > x) { xs[k] = xs[k - 1]; k-- } xs[k] = x } }
      for (let i = 0; i + 1 < xs.length; i += 2) {
        let a = Math.round(xs[i]), b = Math.round(xs[i + 1]); if (!flat || paint) { for (let x = a; x <= b; x++) this.px(x, y, paint ? c(x, y) : c); continue }
        const Y = y + oy; a = Math.max(0, a + ox); b = Math.min(W - 1, b + ox); if (Y < 0 || Y >= H || a > b) continue
        for (let k = Y * W + a, m = Y * W + b; k <= m; k++) to[k] = v; if (to === this.layer) this.cover(a, b, Y)
      }
    }
  }
  at(x, y, fn) { const [a, b] = [this.ox, this.oy]; const k = this.z?.s ?? 1; this.ox += Math.round(x * k) / k; this.oy += Math.round(y * k) / k; fn(); this.ox = a; this.oy = b }
  /** While `over` is set all is drawn upside down, rows 0 and `over` changing places. */
  tilt(x, y, a, fn) { let over = this.over; if (this.z) { [x, y] = this.to2(x, y); if (over) over = Math.round(2 * (this.z.y + (over / 2 - this.z.y) * this.z.s)) } else { x += this.ox; y += this.oy } this.cx = Math.round(x); this.cy = over ? over - Math.round(y) : Math.round(y); this.slant = a; fn(); this.slant = 0 }
}
