import type { Area } from '../domain/history'
import type { ReliefState } from './reliefTypes'
// Bar heights describe the entire polity, not the location of each prism.
export function drawHistoricalBars(
  c: CanvasRenderingContext2D,
  state: ReliefState,
  alpha: number,
  barHeight: number,
  bw: number,
  co: number,
  si: number,
  tilt: number,
  compact: boolean,
) {
  const { w, h, area, records, hot, dpr } = state
  if (!records.some((r) => r.source)) {
    state.points = []
    return
  }
  const gap = Math.min(w * 0.47, compact ? 165 : 255)
  const short = h < 190
  const y = Math.min(h - (short ? 38 : compact ? 52 : 66), h * 0.62)
  const cap = Math.max(0, Math.min(y - (short ? 25 : 40), barHeight * 1.25))
  state.hitRadius = Math.min(gap * 0.47, 66)
  state.points = records.map((r, i) => ({
    x: w / 2 + (i - 0.5) * gap,
    y,
    top: y - (r.source ? state.heights[i] * cap : 0),
  }))
  c.globalAlpha = alpha
  c.strokeStyle = area.ink + '85'
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(state.points[0].x, y)
  c.lineTo(state.points[1].x, y)
  c.stroke()
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  state.points.forEach(({ x, top }, i) => {
    const r = records[i]
    if (r.source) drawPrism(c, area, x, y, top, bw, co, si, tilt, hot === i, dpr)
    function write(text: string, position: number, size: number, color: string) {
      c.font = '600 ' + size + 'px -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif'
      c.lineWidth = 4
      c.strokeStyle = '#05070bda'
      c.fillStyle = color
      c.strokeText(text, x, position, gap - 5)
      c.fillText(text, x, position, gap - 5)
    }
    const base = y + bw * 0.5 + (short ? 6 : 11)
    write(r.text, top - (short ? 14 : compact ? 22 : 32), compact ? 16 : 22, r.source ? '#fff' : '#b9b8bf')
    write(r.label, base, compact ? 13 : 16, hot === i ? '#fff' : area.ink)
    if (r.source && r.date)
      write(r.date, base + (short ? 14 : compact ? 18 : 23), compact ? 12 : 14, '#e7e7eb')
  })
}
function drawPrism(
  c: CanvasRenderingContext2D,
  area: Area,
  x: number,
  y: number,
  top: number,
  w: number,
  co: number,
  si: number,
  tilt: number,
  hot: boolean,
  dpr: number,
) {
  c.save()
  const vertices = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([u, v]) => [((u * co - v * si) * w) / 2, ((u * si + v * co) * w * tilt) / 2])
  c.translate(x, y)
  const z = top - y
  function panel(points: number[][], fill: string | CanvasGradient, stroke: string) {
    c.beginPath()
    for (const [u, v] of points) c.lineTo(u, v)
    c.closePath()
    c.fillStyle = fill
    c.fill()
    c.strokeStyle = stroke
    c.lineWidth = 0.85
    c.stroke()
  }
  c.shadowBlur = (hot ? 20 : 10) * dpr
  c.shadowColor = area.edge
  panel(
    vertices.map(([u, v]) => [u * 1.35, v * 1.35]),
    area.edge + '59',
    area.ink + '88',
  )
  c.shadowBlur = 0
  if (z < -0.01) {
    for (let i = 0; i < 4; i++) {
      const [a, b] = vertices[i],
        [u, v] = vertices[(i + 1) % 4]
      if (u >= a) continue
      const g = c.createLinearGradient(0, 0, 0, z)
      g.addColorStop(0, area.fill + 'cf')
      g.addColorStop(0.6, i === 2 ? area.edge : area.fill)
      g.addColorStop(1, i === 2 ? area.ink : area.edge)
      panel(
        [
          [a, b],
          [u, v],
          [u, v + z],
          [a, b + z],
        ],
        g,
        area.ink + 'ce',
      )
    }
    c.shadowBlur = (hot ? 23 : 12) * dpr
    c.shadowColor = area.edge
    panel(
      vertices.map(([u, v]) => [u, v + z]),
      hot ? '#fff' : area.ink,
      '#fff',
    )
  }
  c.restore()
}
