import { clamp, type Phase } from '../domain/types'
import type { Region, Projection, Size, Layers, MapHost } from './types'
type Spot = {
  outline: Path2D
  x0: number
  y0: number
  cx: number
  cy: number
  x: number
  y: number
  r: number
  start: number
  last: number
}
export function createHover(
  preview: HTMLCanvasElement,
  aura: HTMLCanvasElement,
  { view, X, Y }: Projection,
  frame: () => Size & { layers: Layers; active: Region | null; phase: Phase },
  host: MapHost,
  reducedMotion: MediaQueryList,
  onHover: (id: number | null) => void,
  hit: (x: number, y: number) => Region | undefined,
  cityAt: (x: number, y: number) => unknown,
) {
  // Keep transient preview separate from the pinned selection and the breathing
  // border. Rasterize only the hovered bounds, once per region or view change.
  const previewCtx = preview.getContext('2d')!
  let hovered: Region | null = null,
    mapPointer: { x: number; y: number } | null = null,
    lightFrame = 0,
    spot: Spot | null = null
  // A single pulse originates at the point of entry. Only the soft pool of
  // light follows subsequent movements, and the loop sleeps once it settles.
  const light = aura.getContext('2d')!
  function castLight(now: number) {
    if (!spot || !hovered) return
    lightFrame = 0
    const { outline, x0, y0, start, r } = spot
    const target = mapPointer || spot
    const lag = 1 - Math.exp(-Math.max(1, now - spot.last) / 44)
    spot.last = now
    spot.cx += (target.x - spot.cx) * lag
    spot.cy += (target.y - spot.cy) * lag
    const t = clamp((now - start) / 720, 0, 1)
    const x = Math.round(spot.cx - r),
      y = Math.round(spot.cy - r)
    host.showAura({ x, y, width: 2 * r, height: 2 * r })
    light.clearRect(0, 0, aura.width, aura.height)
    light.save()
    light.scale(aura.width / (r * 2), aura.height / (r * 2))
    light.translate(-x, -y)
    light.clip(outline, 'evenodd')
    const g = light.createRadialGradient(spot.cx, spot.cy, 0, spot.cx, spot.cy, r)
    g.addColorStop(0, hovered.ink + '98')
    g.addColorStop(0.16, hovered.edge + '81')
    g.addColorStop(0.55, hovered.edge + '32')
    g.addColorStop(1, hovered.edge + '00')
    light.fillStyle = g
    light.fillRect(x, y, r * 2, r * 2)
    if (t < 1) {
      const radius = r * (1 - (1 - t) ** 2) * 0.88 + 2
      const wave = light.createRadialGradient(x0, y0, 0, x0, y0, radius)
      wave.addColorStop(0.25, hovered.edge + '00')
      wave.addColorStop(0.91, hovered.edge + '44')
      wave.addColorStop(0.99, hovered.ink + 'aa')
      wave.addColorStop(1, hovered.edge + '00')
      light.globalAlpha = (1 - t) ** 1.4
      light.fillStyle = wave
      light.fillRect(x, y, r * 2, r * 2)
    }
    light.restore()
    if (t < 1 || Math.hypot(target.x - spot.cx, target.y - spot.cy) > 0.35)
      lightFrame = requestAnimationFrame(castLight)
  }
  function previewArea(a: Region | null, refresh = false) {
    const { width, height, ratio, active, layers, phase } = frame()
    if (!layers.政权疆域 || !a?.path || active) a = null
    if (a === hovered && !refresh) {
      if (spot && !lightFrame) lightFrame = requestAnimationFrame(castLight)
      return
    }
    cancelAnimationFrame(lightFrame)
    lightFrame = 0
    spot = null
    host.showAura(null)
    if (hovered !== a) onHover(a?.id ?? null)
    hovered = a
    if (!a) {
      host.showPreview(null)
      return
    }

    const [west, south, east, north] = a.poly.bounds
    const x = Math.max(0, Math.floor(X(west) - 18)),
      y = Math.max(0, Math.floor(Y(north) - 18))
    const w = Math.min(width, Math.ceil(X(east) + 18)) - x,
      h = Math.min(height, Math.ceil(Y(south) + 18)) - y
    if (w <= 0 || h <= 0) {
      host.showPreview(null)
      return
    }
    host.showPreview({ x, y, width: w, height: h })
    preview.width = Math.round(w * ratio)
    preview.height = Math.round(h * ratio)
    const c = previewCtx
    c.save()
    c.scale(preview.width / w, preview.height / h)
    c.translate(-x, -y)
    const outline = new Path2D()
    outline.addPath(a.path, new DOMMatrix([view.sx, 0, 0, -view.sy, X(0), Y(0)]))
    c.lineJoin = 'round'
    if (a.role === 'protectorate' || phase.year < -403) c.setLineDash([5, 3])
    c.save()
    c.clip(outline, 'evenodd')
    const tint = c.createLinearGradient(x, y, x + w * 0.32, y + h)
    tint.addColorStop(0, a.edge + '52')
    tint.addColorStop(1, a.edge + '1e')
    c.fillStyle = tint
    c.fillRect(x, y, w, h)
    c.strokeStyle = a.edge
    c.shadowColor = a.edge
    c.shadowBlur = 17 * ratio
    c.lineWidth = 5
    c.stroke(outline)
    c.restore()
    c.strokeStyle = '#fff'
    c.lineWidth = 1.6
    c.shadowBlur = 6 * ratio
    c.shadowColor = a.edge
    c.stroke(outline)
    c.restore()
    if (reducedMotion.matches) return
    const { x: cx, y: cy } = mapPointer || { x: X(a.center[0]), y: Y(a.center[1]) }
    const r = Math.round(clamp(Math.sqrt(w * h) * 0.52, 95, 225))
    aura.width = aura.height = Math.round(2 * r * Math.min(1.5, ratio))
    const start = performance.now()
    spot = { outline, x0: cx, y0: cy, cx, cy, x: cx, y: cy, r, start, last: start }
    castLight(start)
  }

  function move(x: number, y: number, refresh = false) {
    mapPointer = { x, y }
    const region = hit(x, y)
    host.cursor(Boolean(cityAt(x, y) || region))
    previewArea(region ?? null, refresh)
  }
  return {
    move,
    preview: previewArea,
    leave() {
      mapPointer = null
      previewArea(null)
    },
    refresh(visible: Region[]) {
      if (mapPointer) move(mapPointer.x, mapPointer.y, true)
      else if (hovered) previewArea(visible.includes(hovered) ? hovered : null, true)
      if (!hovered && preview.width) preview.width = 0
    },
    destroy() {
      cancelAnimationFrame(lightFrame)
    },
  }
}
