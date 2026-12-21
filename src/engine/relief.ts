import type { ReliefState } from './reliefTypes'
import { clamp, type Point } from '../domain/types'
import { drawRepresentativeCities } from './cities'
import { drawHistoricalBars } from './bars'
import { terrainSurface, markTerrain } from './terrain'
// Orthographic camera. Longitude and latitude span the local ground plane.
// Both the side walls and the data prisms share its vertical axis.
export function drawRelief(state: ReliefState, rise: number, alpha: number) {
  if (state.w !== state.plot.clientWidth || state.h !== state.plot.clientHeight) {
    state.terrain = state.sample = null
    state.w = state.plot.clientWidth
    state.h = state.plot.clientHeight
    state.plot.width = Math.round(state.w * state.dpr)
    state.plot.height = Math.round(state.h * state.dpr)
  }
  const { area, w, h, dpr, plot, mode, terrainSheet, grid, origin } = state
  if (!w || !h) return
  const c = plot.getContext('2d')!
  const [west, south, east, north] = area.poly.bounds
  const mx = (west + east) / 2,
    my = (south + north) / 2
  const yaw = state.yaw * rise,
    pitch = state.pitch * rise
  const co = Math.cos(yaw),
    si = Math.sin(yaw),
    tilt = Math.cos(pitch)
  const compact = w < 530 || h < 280
  const heightCap = Math.min(compact ? 108 : 152, h * 0.245)
  const depth = Math.min(w * 0.05, h * 0.074, 34) * Math.sin(pitch)
  const pad = Math.min(h * 0.12, compact ? 32 : 42)
  const ranges = [Infinity, Infinity, -Infinity, -Infinity]
  for (const ring of area.poly.rings) {
    for (let i = 0; i < ring.length; i += 2) {
      const x = (ring[i] - mx) * 0.876,
        y = my - ring[i + 1]
      const u = co * x - si * y,
        v = (si * x + co * y) * tilt
      ranges[0] = Math.min(ranges[0], u)
      ranges[2] = Math.max(ranges[2], u)
      ranges[1] = Math.min(ranges[1], v)
      ranges[3] = Math.max(ranges[3], v)
    }
  }
  const barHeight = (heightCap * Math.sin(pitch)) / Math.sin(0.87)
  const terrain = mode === 'terrain' && grid
  const lift = terrain ? Math.min(h * 0.17, w * 0.14, 86) * Math.sin(pitch) : 0
  const room = Math.max(12, h - 2 * pad - depth - lift)
  const scale = Math.min(
    Math.max(20, w - (compact ? 40 : 98)) / (ranges[2] - ranges[0]),
    room / (ranges[3] - ranges[1]),
  )
  const minY = scale * ranges[1] - lift
  const k = origin.sy * (1 - rise) + scale * rise
  const cx = origin.x * (1 - rise) + (w - scale * (ranges[0] + ranges[2])) * 0.5 * rise
  const cy = origin.y * (1 - rise) + (h - depth - minY - scale * ranges[3]) * 0.5 * rise
  const matrix = new DOMMatrix()
    .translate(cx, cy)
    .scale(k, k * tilt)
    .rotate((yaw * 180) / Math.PI)
    .scale(0.876, -1)
    .translate(-mx, -my)
  const project = (x: number, y: number): Point => [
    matrix.a * x + matrix.c * y + matrix.e,
    matrix.b * x + matrix.d * y + matrix.f,
  ]

  const face = new Path2D()
  face.addPath(area.path, matrix)
  c.resetTransform()
  c.clearRect(0, 0, plot.width, plot.height)
  c.save()
  c.scale(dpr, dpr)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.globalAlpha = 0.18 + 0.82 * rise
  c.save()
  c.translate(0, depth)
  c.shadowBlur = 30 * dpr
  c.shadowColor = area.edge + '95'
  c.fillStyle = '#080a10'
  c.fill(face, 'evenodd')
  c.strokeStyle = area.edge + 'aa'
  c.lineWidth = 1.4
  c.stroke(face)
  c.restore()
  // Bucket adjacent wall faces by light direction. Draw the far sides first.
  const walls: Path2D[] = []
  const wallLevels = 20
  for (const ring of area.poly.rings) {
    let [x, y] = project(ring[ring.length - 2], ring[ring.length - 1])
    for (let i = 0; i < ring.length; i += 2) {
      const [u, v] = project(ring[i], ring[i + 1])
      const len = Math.hypot(u - x, v - y)
      if (len > 0) {
        const band = Math.floor((9 * Math.abs((u - x) * 0.85 + (v - y) * 0.52)) / len)
        const row = Math.floor(
          clamp(((y + v) / 2 - cy - scale * ranges[1]) / (scale * (ranges[3] - ranges[1])), 0, 1) *
            wallLevels,
        )
        const p = (walls[row * 10 + band] ||= new Path2D())
        p.moveTo(x, y)
        p.lineTo(u, v)
        p.lineTo(u, v + depth)
        p.lineTo(x, y + depth)
        p.closePath()
      }
      x = u
      y = v
    }
  }
  for (let i = 0; i < walls.length; i++) {
    if (!walls[i]) continue
    const pct = 12 + (i % 10) * 3
    c.fillStyle = c.strokeStyle = 'color-mix(in srgb,' + area.edge + ' ' + pct + '%,#05070b)'
    c.lineWidth = 0.65
    c.fill(walls[i])
    c.stroke(walls[i])
  }
  const tint = c.createLinearGradient(0, cy - h * 0.32, 0, cy + h * 0.32)
  tint.addColorStop(0, 'color-mix(in srgb,' + area.edge + ' 56%,#080b10)')
  tint.addColorStop(0.58, 'color-mix(in srgb,' + area.fill + ' 78%,#070b12)')
  tint.addColorStop(1, 'color-mix(in srgb,' + area.edge + ' 49%,#080b10)')
  c.fillStyle = tint
  c.fill(face, 'evenodd')
  c.save()
  c.clip(face, 'evenodd')
  c.save()
  c.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f)
  if (terrainSheet?.naturalWidth) {
    c.save()
    c.scale(1, -1)
    c.globalCompositeOperation = 'screen'
    c.globalAlpha = 0.72 * rise
    c.drawImage(terrainSheet, 58, -65, 100, 62)
    c.restore()
  }
  c.restore()
  c.shadowColor = area.edge
  c.shadowBlur = 18 * dpr
  c.lineWidth = 6
  c.strokeStyle = area.edge
  c.stroke(face)
  c.restore()
  c.save()
  c.shadowColor = area.edge
  c.shadowBlur = 7 * dpr
  c.strokeStyle = area.ink
  c.lineWidth = 1.65
  c.stroke(face)
  c.restore()
  const bw = Math.min(compact ? 18 : 29, w * 0.05, h * 0.09)
  if (mode === 'history') {
    drawHistoricalBars(c, state, alpha, barHeight, bw, co, si, tilt, compact)
  } else if (mode === 'cities') {
    drawRepresentativeCities(c, state, project, alpha, compact)
  } else if (terrain) {
    const model = state.terrain || terrainSurface(state, matrix, k, lift, terrain, face)
    c.globalAlpha = alpha
    c.drawImage(model.surface, 0, 0, model.surface.width / model.ratio, model.surface.height / model.ratio)
    markTerrain(c, state.sample)
    if (rise === 1) state.terrain = model
  }
  c.restore()
}
