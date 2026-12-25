import { clamp } from '../domain/types'
import type { ElevationGrid } from '../data/elevation'
import type { ReliefState } from './reliefTypes'
export type TerrainSample = { x: number; y: number; lon: number; lat: number; height: number }
export type TerrainSurface = {
  surface: HTMLCanvasElement
  rows: Uint16Array
  altitudes: Int16Array
  ratio: number
  inv: DOMMatrix
}
export const elevationStops: [number, string][] = [
  [0, '#193845'],
  [200, '#30665f'],
  [500, '#577d63'],
  [1000, '#8b8d64'],
  [2000, '#ad835e'],
  [3500, '#976e61'],
  [5000, '#d5bfa5'],
  [6500, '#fff7ed'],
]
const elevationRamp = new Uint8Array(7001 * 3)
for (let i = 1; i < elevationStops.length; i++) {
  const [lo, a] = elevationStops[i - 1],
    [hi, b] = elevationStops[i]
  for (let channel = 0; channel < 3; channel++) {
    const j = channel * 2 + 1
    const from = parseInt(a.slice(j, j + 2), 16),
      to = parseInt(b.slice(j, j + 2), 16)
    for (let z = lo; z <= hi; z++)
      elevationRamp[3 * z + channel] = Math.round(from + ((to - from) * (z - lo)) / (hi - lo))
  }
}
// Rasterize the same clipped footprint and time-filtered waterways used by
// the atlas. Project each screen column from back to front, retaining the
// original ground row for hit-testing even where a ridge hides a valley.
export function terrainSurface(
  state: ReliefState,
  matrix: DOMMatrix,
  scale: number,
  lift: number,
  elevationGrid: ElevationGrid,
  face: Path2D,
) {
  const { w, h, area, terrainSheet, waterways, year } = state
  const ratio = Math.min(state.dpr, state.dragging ? 0.85 : 1.8, Math.sqrt(1400000 / (w * h)))
  const width = Math.ceil(w * ratio),
    height = Math.ceil(h * ratio)
  const surface = document.createElement('canvas')
  surface.width = width
  surface.height = height
  const c = surface.getContext('2d', { willReadFrequently: true })!
  c.save()
  c.scale(ratio, ratio)
  c.clip(face, 'evenodd')
  c.fillStyle = '#131313'
  c.fillRect(0, 0, w, h)
  c.save()
  c.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f)
  if (terrainSheet?.naturalWidth) {
    c.save()
    c.scale(1, -1)
    c.drawImage(terrainSheet, 58, -65, 100, 62)
    c.restore()
  }
  c.strokeStyle = c.fillStyle = '#1333ff'
  for (const { lake, rank, from, to, path } of waterways) {
    if ((from != null && year < from) || (to != null && year >= to) || rank > clamp(scale / 15, 2, 4))
      continue
    c.lineWidth = (rank === 1 ? 1.25 : rank === 2 ? 0.9 : 0.55) / scale
    if (lake) c.fill(path, 'evenodd')
    else c.stroke(path)
  }
  c.restore()
  c.strokeStyle = '#ffffff'
  c.lineWidth = 2.7
  c.stroke(face)
  c.restore()
  const mask = c.getImageData(0, 0, width, height).data
  const image = c.createImageData(width, height),
    out = image.data
  const rows = new Uint16Array(width * height),
    altitudes = new Int16Array(width * height)
  const { metres, smooth, width: stride, height: lines } = elevationGrid
  const blend = clamp(1.15 - scale / 100, 0, 1)
  const previousTop = new Int32Array(width)
  const inv = matrix.inverse()
  const dx = (20 * inv.a) / ratio,
    dy = (-20 * inv.b) / ratio
  const accent = area.ink
    .slice(1)
    .match(/../g)!
    .map((v) => parseInt(v, 16))
  for (let y = 0; y < height; y++) {
    let gx = 20 * (inv.e - 57 + (inv.c * (y + 0.5)) / ratio) + dx * 0.5
    let gy = 20 * (61 - inv.f - (inv.d * (y + 0.5)) / ratio) + dy * 0.5
    for (let x = 0; x < width; x++, gx += dx, gy += dy) {
      const i = y * width + x,
        p = i * 4
      if (mask[p + 3] < 90) continue
      const u = clamp(gx, 0, stride - 1.001),
        v = clamp(gy, 0, lines - 1.001)
      const pos = (v | 0) * stride + (u | 0),
        fx = u % 1,
        fy = v % 1
      const a = metres[pos],
        b = metres[pos + 1],
        d = metres[pos + stride],
        e = metres[pos + stride + 1]
      const west = a * (1 - fy) + d * fy,
        east = b * (1 - fy) + e * fy
      const z = Math.round(west + (east - west) * fx)
      altitudes[i] = z
      const mean =
        (smooth[pos] * (1 - fx) + smooth[pos + 1] * fx) * (1 - fy) +
        (smooth[pos + stride] * (1 - fx) + smooth[pos + stride + 1] * fx) * fy
      const displacement = clamp(z + (mean - z) * blend, 0, 6500)
      const top = Math.max(0, y - Math.round((lift * ratio * displacement) / 6500))
      const prev = i - width
      const last = prev >= 0 && mask[prev * 4 + 3] >= 90 ? previousTop[x] : top - 1
      previousTop[x] = top
      const edge = clamp((mask[p] - 85) / 165, 0, 1)
      const river = clamp((mask[p + 2] - mask[p] - 5) / 215, 0, 1)
      const slope = east - west + (d - a) * (1 - fx) + (e - b) * fx
      const light = clamp(0.87 + slope * 0.00053 + (mask[p] - 19) * 0.01, 0.43, 1.48)
      const j = 3 * clamp(z, 0, 6500)
      const r = (elevationRamp[j] * light * (1 - river) + river * 107) * (1 - edge) + edge * accent[0]
      const g = (elevationRamp[j + 1] * light * (1 - river) + river * 194) * (1 - edge) + edge * accent[1]
      const blue = (elevationRamp[j + 2] * light * (1 - river) + river * 232) * (1 - edge) + edge * accent[2]
      const end = mask[p + width * 4 + 3] >= 90 ? top : y
      for (let row = Math.max(0, Math.min(last + 1, top)); row <= end; row++) {
        const k = row * width + x,
          offset = k * 4
        const shadow = row > top ? 0.28 - (0.15 * (row - top)) / (end - top) : 1
        out[offset] = r * shadow
        out[offset + 1] = g * shadow
        out[offset + 2] = blue * shadow
        out[offset + 3] = 255
        rows[k] = y + 1
      }
    }
  }
  c.putImageData(image, 0, 0)
  return { surface, rows, altitudes, ratio, inv }
}
type SamplingGrid = Pick<TerrainSurface, 'rows' | 'altitudes' | 'ratio'> & {
  surface: { width: number; height: number }
  inv: { transformPoint(point: { x: number; y: number }): { x: number; y: number } }
}
export function terrainSample(t: SamplingGrid | null, x: number, y: number) {
  if (!t) return null
  const col = Math.floor(x * t.ratio),
    row = Math.floor(y * t.ratio)
  if (col < 0 || col >= t.surface.width || row < 0 || row >= t.surface.height) return null
  const width = t.surface.width,
    ground = t.rows[row * width + col] - 1
  if (!(ground >= 0)) return null
  const point = t.inv.transformPoint({ x: (col + 0.5) / t.ratio, y: (ground + 0.5) / t.ratio })
  return { x, y, lon: point.x, lat: point.y, height: t.altitudes[ground * width + col] }
}
export function markTerrain(c: CanvasRenderingContext2D, sample: TerrainSample | null) {
  if (!sample) return
  const { x, y } = sample
  c.save()
  c.lineWidth = 1.5
  c.strokeStyle = '#fff'
  c.shadowColor = '#0b1016'
  c.shadowBlur = 4
  c.beginPath()
  c.arc(x, y, 6, 0, 2 * Math.PI)
  c.stroke()
  c.fillStyle = 'white'
  c.beginPath()
  c.arc(x, y, 2, 0, 2 * Math.PI)
  c.fill()
  c.restore()
}
