import { Pixels, W, H } from './pixels.js'
// Everything is laid out on a sheet of 160 by 100, of which the columns from 28 to 140 are shown, each unit two pixels wide: curves and thin lines gain by it.
export const p = new Pixels(), S = 2, X0 = 28, CENTER = 78
export const sheet = fn => p.grow(X0*S,0,S,fn), dot = (x,y,c) => p.rect(x,y,1,1,c), half = v => Math.round(v*S)/S
export const ink = 0x241e2b
export function oval(x, y, w, h, c) {
  p.ell(x, y, w + 1, h + 1, ink, false)
  p.ell(x, y, w, h, c)
}
export { W, H }
