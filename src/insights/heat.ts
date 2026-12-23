import { clamp, type Point } from '../domain/types'
import { pretty } from '../domain/calendar'
import { pathOf } from '../engine/coast'
import type { MapData } from '../data/loader'
import type { Metric, Site, Stage, Seat } from './model'
import { columns, north, west, rows, resolution, cellAt, type Analysis } from './grid'
import { metrics, scaleColor } from './metrics'

export type View = { lon: number; lat: number; zoom: number }
export function homeFor(stages: Stage[]): View {
  const bounds = stages.flatMap((s) => s.areas.map((a) => a.poly.bounds))
  const w = Math.min(...bounds.map((b) => b[0])),
    e = Math.max(...bounds.map((b) => b[2]))
  const n = Math.max(...bounds.map((b) => b[3])),
    s = Math.min(...bounds.map((b) => b[1]))
  return { lon: (w + e) / 2, lat: (n + s) / 2, zoom: Math.min(86 / (e - w), 45 / (n - s), 7) }
}
export type Hit = Site & {
  x: number
  y: number
  label?: string
  year?: number
  labelWidth?: number
  labelY?: number
}
export function projection(w: number, h: number, view: View) {
  // On portrait screens, leave room below the map for the legend and controls.
  const portrait = w < 580 && h >= 300
  const available = portrait ? h - 136 : h
  const sy = Math.min(w / (92 * 0.876), available / 51) * view.zoom,
    sx = sy * 0.876
  const x0 = w * 0.5 - sx * view.lon,
    y0 = h * 0.5 - (portrait ? 28 : 0) + sy * view.lat
  return {
    sx,
    sy,
    x0,
    y0,
    at: ([lon, lat]: Point): Point => [x0 + sx * lon, y0 - sy * lat],
    inverse: (x: number, y: number): Point => [(x - x0) / sx, (y0 - y) / sy],
  }
}
export function basePaths({ atlas, coastlines }: MapData) {
  const rivers = atlas.water
    .filter(([kind, rank]) => kind !== 'lakes' && rank === 1)
    .map((w) => pathOf(w[4], false))
  return { coast: pathOf(coastlines, false), rivers }
}

export function texture(result: Analysis, metric: Metric, seats: Seat[]) {
  const dots = metric === 'capitals' || metric === 'center'
  const values = dots ? result.coverage : result[metric]
  const colors = metrics[metric].colors
  const max =
    metric === 'capitals'
      ? seats[0]?.years || 0
      : metric === 'center'
        ? result.leaders.length
        : values.reduce((a, b) => Math.max(a, b), 0)
  const ramp = dots ? [] : Array.from({ length: max + 1 }, (_, n) => scaleColor(colors, n / (max || 1)))
  const canvas = document.createElement('canvas')
  canvas.width = columns
  canvas.height = rows
  const c = canvas.getContext('2d')!,
    image = c.createImageData(columns, rows)
  for (let i = 0; i < values.length; i++) {
    if (!result.coverage[i]) continue
    const n = values[i],
      j = i * 4
    const rgb = dots ? [64, 55, 57] : ramp[n]
    const boundary =
      !result.coverage[i - 1] ||
      !result.coverage[i + 1] ||
      !result.coverage[i + columns] ||
      !result.coverage[i - columns]
    for (let k = 0; k < 3; k++) image.data[j + k] = rgb[k] + (dots && boundary ? 65 : 0)
    image.data[j + 3] = dots && !boundary ? 85 : 255
  }
  c.putImageData(image, 0, 0)
  return { canvas, max }
}
export function drawHeat(
  canvas: HTMLCanvasElement,
  view: View,
  paths: ReturnType<typeof basePaths>,
  layer: ReturnType<typeof texture> | undefined,
  metric: Metric,
  sites: Site[],
  seats: Seat[],
  stages: Stage[],
  result?: Analysis,
) {
  const c = canvas.getContext('2d')!,
    w = canvas.clientWidth,
    h = canvas.clientHeight
  const dpi = Math.min(2, devicePixelRatio || 1)
  if (canvas.width !== Math.round(w * dpi) || canvas.height !== Math.round(h * dpi)) {
    canvas.width = Math.round(w * dpi)
    canvas.height = Math.round(h * dpi)
  }
  const { sx, sy, x0, y0, at, inverse } = projection(w, h, view)
  c.setTransform(dpi, 0, 0, dpi, 0, 0)
  c.clearRect(0, 0, w, h)
  c.save()
  c.translate(x0, y0)
  c.scale(sx, -sy)
  c.strokeStyle = '#302a2e'
  c.lineWidth = 0.85 / sx
  c.stroke(paths.coast)
  c.restore()
  if (layer) {
    const [x, y] = at([west, north])
    const width = (columns * sx) / resolution,
      height = (rows * sy) / resolution
    c.save()
    c.imageSmoothingEnabled = true
    c.drawImage(layer.canvas, x, y, width, height)
    c.restore()
    c.save()
    c.translate(x0, y0)
    c.scale(sx, -sy)
    c.lineWidth = 0.7 / sx
    c.strokeStyle = metric === 'center' || metric === 'capitals' ? '#dac7af32' : '#45253435'
    for (const river of paths.rivers) c.stroke(river)
    c.restore()
  }
  const points: Hit[] = []
  if (!result || !layer) return { points, inverse, at }
  const stars = metric === 'capitals'
  const trail = metric === 'center'
  const anchors = stars ? seats : sites
  const labels: { x: number; y: number; w: number }[] = []
  function dot(x: number, y: number, size: number, color: string) {
    c.beginPath()
    c.arc(x, y, size, 0, Math.PI * 2)
    c.fillStyle = color
    c.fill()
  }
  function label(x: number, y: number, name: string, color: string) {
    c.font = '500 ' + (w < 550 ? 11 : 13) + 'px system-ui'
    const len = c.measureText(name).width
    if (
      x < 0 ||
      x + len > w ||
      y < 14 ||
      y > h - 14 ||
      labels.some((l) => Math.abs(l.y - y) < 19 && x < l.x + l.w + 8 && x + len + 8 > l.x)
    )
      return
    labels.push({ x, y, w: len })
    c.lineJoin = 'round'
    c.lineWidth = 3.5
    c.strokeStyle = '#090709ce'
    c.textBaseline = 'middle'
    c.strokeText(name, x, y)
    c.fillStyle = color
    c.fillText(name, x, y)
    return len
  }
  if (trail) {
    let previous: Point | undefined
    result.leaders.forEach(({ xy, id }, i) => {
      const [x, y] = at(xy)
      const name = stages[i].areas.find((a) => a.id === id)!.key
      const year = stages[i].start
      const fraction = i / Math.max(1, result.leaders.length - 1)
      const color = 'rgb(' + scaleColor(metrics.center.colors, fraction).join(',') + ')'
      if (previous) {
        c.beginPath()
        c.moveTo(...previous)
        c.lineTo(x, y)
        c.strokeStyle = color
        c.lineWidth = 1.7
        c.globalAlpha = 1
        c.stroke()
        c.globalAlpha = 1
      }
      dot(x, y, 2.3, color)
      previous = [x, y]
      points.push({ xy, x, y, name: '重心', year, label: pretty(year) + ' · ' + name })
    })
    for (const [p, title] of [
      [points[0], '起'],
      [points.at(-1)!, '止'],
    ] as const) {
      if (points.length === 1 && title === '止') continue
      dot(p.x, p.y, 5.5, '#dbf9d4')
      dot(p.x, p.y, 4, title === '起' ? metrics.center.colors[0] : metrics.center.colors.at(-1)!)
      label(p.x + 8, p.y - 10, (points.length === 1 ? '' : title + ' · ') + pretty(p.year!), '#d4ffe9')
    }
  }
  anchors.forEach((site, i) => {
    const [x, y] = at(site.xy)
    if (!stars && !result.coverage[cellAt(site.xy)]) return
    if (!stars && i > 6 && view.zoom < 1.4) return
    points.push({ ...site, x, y })
  })
  // The city glyph uses the same value for its area and its colour.
  points.forEach((p, i) => {
    if (p.year !== undefined) return
    const fraction = stars ? seats[i].years / layer.max : 0
    const r = stars ? 2.5 + Math.sqrt(fraction) * (w < 550 ? 5 : 9) : 2.5
    const fill = stars ? 'rgb(' + scaleColor(metrics.capitals.colors, fraction).join(',') + ')' : '#fff4d8'
    dot(p.x, p.y, r + 1.3, stars ? '#ffdfab' : '#1e1115')
    dot(p.x, p.y, r, fill)
  })
  for (const p of points) {
    if (p.year !== undefined) continue
    p.labelY = p.y - (stars ? 14 : 8)
    p.labelWidth = label(p.x + 7, p.labelY, p.name, stars ? '#ffe7b0' : '#f9efea')
  }
  return { points, inverse, at }
}
export function pick(geometry: ReturnType<typeof drawHeat>, x: number, y: number, snap: number): Hit {
  let closest: Hit | undefined
  for (const hit of geometry.points) {
    const distance = Math.hypot(hit.x - x, hit.y - y)
    if (distance <= snap) {
      closest = hit
      snap = distance
    }
  }
  if (snap > 5) {
    const named = geometry.points.find(
      (p) =>
        p.labelWidth && x >= p.x + 6 && x <= p.x + 8 + p.labelWidth && Math.abs((p.labelY ?? p.y) - y) < 8,
    )
    if (named) return named
  }
  return closest ?? { x, y, xy: geometry.inverse(x, y), name: '选定地点' }
}
export function zoomView(view: View, w: number, h: number, factor: number, x: number, y: number) {
  const [lon, lat] = projection(w, h, view).inverse(x, y)
  const zoom = clamp(view.zoom * factor, 0.6, 12),
    f = view.zoom / zoom
  return {
    zoom,
    lon: clamp(lon + (view.lon - lon) * f, 58, 145),
    lat: clamp(lat + (view.lat - lat) * f, 15, 60),
  }
}
