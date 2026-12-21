import { clamp, type Point } from '../domain/types'
import type { ReliefState, CityLabel } from './reliefTypes'
export function drawRepresentativeCities(
  c: CanvasRenderingContext2D,
  state: ReliefState,
  project: (x: number, y: number) => Point,
  alpha: number,
  compact: boolean,
) {
  const { w, h, places, area, hot } = state
  const size = compact ? 13 : 15,
    boxHeight = size + 12
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '600 ' + size + 'px -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif'
  const pins = places.map((city) => {
    const [x, y] = project(...city.xy)
    return { city, x, y, width: Math.ceil(c.measureText(city.name).width) + 18 + (city.capital ? 17 : 0) }
  })
  const placed: CityLabel[] = []
  for (const pin of pins) {
    const { x, y, width } = pin
    let best,
      score = Infinity
    for (const extra of [0, 24, 48, 80, 118]) {
      for (const [sx, sy] of [
        [0, -1],
        [1, -1],
        [-1, -1],
        [1, 0],
        [-1, 0],
        [0, 1],
        [1, 1],
        [-1, 1],
      ]) {
        const cx = clamp(x + sx * (width / 2 + 12 + extra), width / 2 + 2, w - width / 2 - 2)
        const cy = clamp(
          y + sy * (boxHeight / 2 + 16 + extra * 0.72),
          boxHeight / 2 + 2,
          h - boxHeight / 2 - 2,
        )
        const left = cx - width / 2,
          top = cy - boxHeight / 2
        if (
          placed.some(
            (p) => Math.abs(p.cx - cx) < (width + p.width) / 2 + 6 && Math.abs(p.cy - cy) < boxHeight + 5,
          )
        )
          continue
        if (pins.some((p) => Math.abs(p.x - cx) < width / 2 + 8 && Math.abs(p.y - cy) < boxHeight / 2 + 8))
          continue
        const cost = Math.hypot(cx - x, cy - y) + (sy === 1 ? 8 : 0)
        if (cost < score) {
          score = cost
          best = { ...pin, cx, cy, left, top, height: boxHeight }
        }
      }
      if (best) break
    }
    if (!best) break
    placed.push(best)
  }
  state.points = placed
  c.globalAlpha = alpha
  placed.forEach(({ x, y, cx, cy }, i) => {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(cx, cy)
    c.strokeStyle = hot === i ? '#fff' : area.ink + 'bd'
    c.lineWidth = hot === i ? 1.6 : 1
    c.stroke()
  })
  placed.forEach(({ city, x, y, cx, cy, left, top, width, height }, i) => {
    const selected = hot === i,
      ink = city.capital ? '#f0ce8a' : area.ink
    c.save()
    c.shadowColor = selected ? ink : area.edge
    c.shadowBlur = selected ? 15 : 6
    c.fillStyle = '#090c13'
    c.strokeStyle = selected ? '#fff' : ink
    c.lineWidth = 1.5
    c.beginPath()
    c.arc(x, y, selected || city.capital ? 6 : 4.4, 0, Math.PI * 2)
    c.fill()
    c.stroke()
    c.shadowBlur = 0
    c.fillStyle = ink
    c.beginPath()
    c.arc(x, y, city.capital ? 3 : 1.8, 0, Math.PI * 2)
    c.fill()
    c.beginPath()
    c.roundRect(left, top, width, height, 5)
    c.fillStyle = selected ? ink : '#080a10ed'
    c.fill()
    c.lineWidth = 1
    c.strokeStyle = selected ? '#fff' : ink + (city.capital ? 'b0' : '69')
    c.stroke()
    c.fillStyle = selected ? '#090a10' : city.capital ? ink : '#f3f3f4'
    if (city.capital) c.fillText('★', left + 15, cy)
    c.fillText(city.name, cx + (city.capital ? 8.5 : 0), cy + 0.5)
    c.restore()
  })
}
