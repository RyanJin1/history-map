import { Matrix4, PerspectiveCamera } from 'three'
import { toYear } from '../domain/calendar'
import { clamp, type Point, type Polygon } from '../domain/types'
import type { Layer } from './model'
import { levelAt, stackLayout } from './stackLayout'

export type Orbit = { yaw: number; tilt: number; zoom: number }
export const initialOrbit: Orbit = { yaw: -0.29, tilt: 0.37, zoom: 1 }
type Target = {
  index: number
  face: Path2D
  labelX: number
  y: number
  x: number
  label: boolean
  power: number
}
export function hitLayer(canvas: HTMLCanvasElement, targets: Target[], x: number, y: number) {
  const label = targets.find((t) => t.label && x > t.labelX - 8 && Math.abs(t.y - y) < 17)
  if (label) return label.index
  const pin = targets
    .filter((t) => Math.abs(t.x - x) < 11 && Math.abs(t.y - y) < 8)
    .sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0]
  if (pin) return pin.index
  const ctx = canvas.getContext('2d')!
  ctx.save()
  ctx.resetTransform()
  const hit = targets.findLast((t) => ctx.isPointInPath(t.face, x, y, 'evenodd'))
  ctx.restore()
  return hit?.index
}

// Ramer–Douglas–Peucker in geographic coordinates. Preserve the full edge
// for the inspected plane and use lighter geometry for distant contours.
const simplified = new WeakMap<Polygon, number[][]>()
function distant(poly: Polygon) {
  const cached = simplified.get(poly)
  if (cached) return cached
  const rings = poly.rings.map((r) => {
    if (r.length < 16) return r
    const out: number[] = []
    function part(a: number, b: number) {
      const x = r[a],
        y = r[a + 1],
        dx = r[b] - x,
        dy = r[b + 1] - y
      const len = dx * dx + dy * dy
      let best = 0.115 ** 2,
        split = 0
      for (let i = a + 2; i < b; i += 2) {
        const u = r[i] - x,
          v = r[i + 1] - y
        const t = len ? clamp((u * dx + v * dy) / len, 0, 1) : 0
        const d = (u - t * dx) ** 2 + (v - t * dy) ** 2
        if (d > best) {
          best = d
          split = i
        }
      }
      if (split) {
        part(a, split)
        part(split, b)
      } else out.push(x, y)
    }
    part(0, r.length - 2)
    out.push(r.at(-2)!, r.at(-1)!)
    return out.length >= 6 ? out : r
  })
  simplified.set(poly, rings)
  return rings
}

// Transform every vertex through the same Three.js perspective camera. Use
// a vector pass so holes, islands and fine edges also work without WebGL.
function project(matrix: Matrix4, w: number, h: number) {
  const m = matrix.elements
  const point = (x: number, y: number, z: number): Point => {
    const d = 1 / (m[3] * x + m[7] * y + m[11] * z + m[15])
    return [
      ((1 + (m[0] * x + m[4] * y + m[8] * z + m[12]) * d) * w) / 2,
      ((1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) * d) * h) / 2,
    ]
  }
  return point
}
type Project = ReturnType<typeof project>
function contour(rings: number[][], point: Project, height: number) {
  const path = new Path2D()
  for (const ring of rings) {
    path.moveTo(...point(ring[0], height, ring[1]))
    for (let i = 2; i < ring.length; i += 2) path.lineTo(...point(ring[i], height, ring[i + 1]))
    path.closePath()
  }
  return path
}

function walls(
  c: CanvasRenderingContext2D,
  rings: number[][],
  point: Project,
  top: number,
  bottom: number,
  edge: string,
  bright: boolean,
) {
  const sides = new Path2D(),
    ribs = new Path2D()
  for (const ring of rings) {
    let a = point(ring.at(-2)!, top, ring.at(-1)!),
      b = point(ring.at(-2)!, bottom, ring.at(-1)!)
    let last = a
    for (let i = 0; i < ring.length; i += 2) {
      const p = point(ring[i], top, ring[i + 1]),
        q = point(ring[i], bottom, ring[i + 1])
      sides.moveTo(...a)
      sides.lineTo(...p)
      sides.lineTo(...q)
      sides.lineTo(...b)
      sides.closePath()
      if (bright && Math.hypot(last[0] - p[0], last[1] - p[1]) > 8) {
        ribs.moveTo(...p)
        ribs.lineTo(...q)
        last = p
      }
      a = p
      b = q
    }
  }
  c.fillStyle = edge + (bright ? '65' : '37')
  c.fill(sides, 'evenodd')
  if (bright) {
    c.strokeStyle = edge + '9e'
    c.lineWidth = 0.75
    c.stroke(ribs)
  }
}

function mesh(c: CanvasRenderingContext2D, face: Path2D, at: Project, xy: Point, y: number, ink: string) {
  c.save()
  c.clip(face, 'evenodd')
  c.beginPath()
  const [x, z] = xy
  for (let i = -54; i <= 54; i += 3) {
    c.moveTo(...at(x + i, y, z - 36))
    c.lineTo(...at(x + i, y, z + 36))
    c.moveTo(...at(x - 54, y, z + i))
    c.lineTo(...at(x + 54, y, z + i))
  }
  c.lineWidth = 0.7
  c.strokeStyle = ink + '47'
  c.stroke()
  c.restore()
}

function pinAndLabels(
  c: CanvasRenderingContext2D,
  targets: Target[],
  layers: Layer[],
  active: number,
  hover: number,
  w: number,
  h: number,
  at: Project,
  xy: Point,
  alpha: number,
) {
  const mobile = w < 560
  const [x] = at(xy[0], 0, xy[1])
  const top = Math.max(0, targets.at(-1)!.y - 32),
    base = Math.min(h, targets[0].y + 32)
  const line = (x1: number, y1: number, x2: number, y2: number, color: string, width = 1) => {
    c.beginPath()
    c.moveTo(x1, y1)
    c.lineTo(x2, y2)
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  c.save()
  const glow = c.createLinearGradient(x - 12, 0, x + 12, 0)
  glow.addColorStop(0, '#ffb35900')
  glow.addColorStop(0.5, '#ffba6040')
  glow.addColorStop(1, '#ffb35900')
  c.fillStyle = glow
  c.fillRect(x - 12, top, 24, base - top)
  c.shadowColor = '#ffb768'
  c.shadowBlur = 8
  line(x, top, x, base, '#ffe0a9', 1.4)
  c.shadowBlur = 0
  for (const t of targets) {
    const hot = t.index === active || t.index === hover
    c.beginPath()
    c.arc(t.x, t.y, hot ? 4 : 1.35, 0, 2 * Math.PI)
    c.fillStyle = hot ? '#fff7d9' : '#ffe7b8a6'
    c.fill()
    if (hot) {
      c.beginPath()
      c.ellipse(t.x, t.y, mobile ? 10 : 18, mobile ? 3 : 5, 0, 0, Math.PI * 2)
      c.strokeStyle = '#ffe8b4'
      c.lineWidth = 1.5
      c.stroke()
    }
  }
  // Declutter text only. Never remove geometry or its pointer targets.
  const used: number[] = []
  for (const t of [...targets].sort(
    (a, b) =>
      Number(b.index === active) - Number(a.index === active) ||
      Number(b.index === hover) - Number(a.index === hover) ||
      b.power - a.power,
  )) {
    const { index, y, labelX } = t
    if (y < 18 || y > h - 22 || used.some((at) => Math.abs(at - y) < (mobile ? 38 : 44))) continue
    used.push(y)
    t.label = true
    const { area, start, end } = layers[index],
      hot = index === active || index === hover
    const ink = area.ink
    c.globalAlpha = hot ? 1 : alpha * (0.64 + 0.36 * t.power)
    c.setLineDash(hot ? [] : [2, 5])
    line(t.x + 7, y, labelX - 11, y, ink + (hot ? 'aa' : '63'))
    c.setLineDash([])
    line(labelX - 10, y, labelX - 4, y, area.edge, 2)
    c.font = (hot ? '600 ' : '') + (mobile ? 13 : 16) + 'px system-ui'
    c.shadowColor = '#000'
    c.shadowBlur = 5
    c.fillStyle = ink
    c.fillText(area.key.length > 9 ? area.key.slice(0, 8) + '…' : area.key, labelX, y - 2, w - labelX - 5)
    c.font = (mobile ? 10 : 12) + 'px system-ui'
    c.fillStyle = hot ? '#fff0d9' : '#d7cbca'
    c.fillText(
      String(toYear(start)) + (start !== end ? '–' + toYear(end) : '') + '年',
      labelX,
      y + 14,
      w - labelX - 5,
    )
    c.shadowBlur = 0
  }
  c.restore()
}

export function createStack(canvas: HTMLCanvasElement, layers: Layer[], xy: Point, slices: boolean) {
  const layout = stackLayout(layers, slices)
  const ctx = canvas.getContext('2d')!
  const camera = new PerspectiveCamera(12, 1, 1, 50000)
  const spans = layers.map(
    ({
      area: {
        poly: {
          bounds: [w, s, e, n],
        },
      },
    }) => Math.hypot(0.876 * (e - w), n - s),
  )
  const widest = Math.max(...spans)
  return function draw(active: number, focus: number, hover: number, orbit: Orbit, progress: number) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      dpr = Math.min(devicePixelRatio || 1, 2)
    const targets: Target[] = []
    if (!w || !h || !layers.length) return targets
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const mobile = w < 560
    const labelX = w - (mobile ? 79 : 144)
    const { yaw, zoom } = orbit
    const tilt = orbit.tilt + (w < h ? 0.15 : 0)
    const distance = h / (2 * Math.tan((camera.fov * Math.PI) / 360))
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    camera.position.set(0, Math.sin(tilt) * distance, Math.cos(tilt) * distance)
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()
    const j = Math.floor(focus),
      k = Math.ceil(focus)
    const span = spans[j] + (spans[k] - spans[j]) * (focus - j)
    const size = Math.min(labelX * 0.82, h * 1.23) / Math.max(1, 0.66 * widest + 0.34 * span)
    const rot = new Matrix4()
      .makeRotationY(-yaw)
      .multiply(new Matrix4().makeScale(0.876 * size, 1, -size))
      .multiply(new Matrix4().makeTranslation(-xy[0], 0, -xy[1]))
    const vp = new Matrix4()
      .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .multiply(rot)
    const projectBase = project(vp, w, h)
    // Fit the actual outlines, including the far side of the highest layer.
    // Measure at full spread so the opening animation doesn't cancel itself.
    const levels = layout.map((_, i) => h * levelAt(layout, i, focus))
    let left = Infinity,
      right = -Infinity,
      low = -Infinity,
      high = Infinity
    for (const [i, layer] of layers.entries()) {
      const half = (h * layout[i].depth) / 2
      for (const ring of distant(layer.area.poly)) {
        for (let k = 0; k < ring.length; k += 2) {
          const [x, y] = projectBase(ring[k], levels[i] + half, ring[k + 1])
          left = Math.min(left, x)
          right = Math.max(right, x)
          high = Math.min(high, y)
          low = Math.max(low, half ? projectBase(ring[k], levels[i] - half, ring[k + 1])[1] : y)
        }
      }
    }
    const fit = Math.min(1, (labelX * 0.94) / Math.max(1, right - left), (h * 0.9) / Math.max(1, low - high))
    const [px, py] = projectBase(xy[0], levels[j] + (levels[k] - levels[j]) * (focus - j), xy[1])
    const follow = clamp((zoom - 1) / 0.65, 0, 1)
    const cx = ((left + right) / 2) * (1 - follow) + px * follow
    const cy = ((high + low) / 2) * (1 - follow) + py * follow
    const at: Project = (x, y, z) => {
      const [u, v] = projectBase(x, y, z)
      return [labelX / 2 + (u - cx) * fit * zoom, h / 2 + (v - cy) * fit * zoom]
    }
    const scale = 0.13 + 0.87 * progress
    ctx.lineJoin = 'round'
    for (const [i, layer] of layers.entries()) {
      const delta = Math.abs(i - focus)
      const power = Math.exp(-delta * 0.47)
      const selected = active === i,
        bright = selected || i === hover
      const { edge, ink, poly } = layer.area
      const center = levels[i] * scale
      const thickness = h * layout[i].depth * scale
      const top = center + thickness / 2,
        bottom = center - thickness / 2
      const [x, y] = at(xy[0], top, xy[1])
      const rings = bright ? poly.rings : distant(poly)
      const face = contour(rings, at, top)
      targets.push({ index: i, face, x, y, labelX, label: false, power })
      ctx.save()
      ctx.globalAlpha = bright ? 1 : progress * (0.22 + 0.67 * power)
      if (thickness > 0.65) {
        const lower = contour(distant(poly), at, bottom)
        ctx.strokeStyle = edge + 'be'
        ctx.lineWidth = bright ? 1.2 : 0.7
        ctx.stroke(lower)
        walls(ctx, distant(poly), at, top, bottom, edge, bright)
      }
      const tint = ctx.createLinearGradient(0, y - h * 0.11, 0, y + h * 0.11)
      tint.addColorStop(0, edge + (bright ? '85' : '12'))
      tint.addColorStop(1, edge + (bright ? 'dc' : '48'))
      ctx.fillStyle = tint
      ctx.fill(face, 'evenodd')
      if (bright) mesh(ctx, face, at, xy, top, ink)
      if (bright || power > 0.4) {
        ctx.shadowColor = edge
        ctx.shadowBlur = bright ? 14 : 5
        ctx.strokeStyle = edge
        ctx.lineWidth = bright ? 3 : 1.5
        ctx.stroke(face)
        ctx.shadowBlur = 0
      }
      ctx.lineWidth = bright ? 1.5 : 0.8
      ctx.strokeStyle = bright ? ink : edge
      ctx.stroke(face)
      ctx.restore()
    }
    pinAndLabels(ctx, targets, layers, active, hover, w, h, at, xy, progress)
    return targets
  }
}
