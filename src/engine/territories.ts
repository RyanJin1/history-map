import { clamp, type Phase } from '../domain/types'
import type { Layers, Projection, Region, Size } from './types'
import type { createCoast } from './coast'
type Frame = Size & { active: Region | null; layers: Layers; year: number }
export function createTerritories(
  canvas: HTMLCanvasElement,
  glow: HTMLCanvasElement,
  { view, X, Y }: Projection,
  { waterways, shore, atlasShore }: ReturnType<typeof createCoast>,
  frame: () => Frame,
  relief: HTMLImageElement,
  backdrop: HTMLImageElement,
  reducedMotion: MediaQueryList,
) {
  function drawBase(c: CanvasRenderingContext2D, visible: { path: Path2D }[], stage: Phase) {
    const { width, height, ratio, layers } = frame()
    const historical = atlasShore(stage.year)
    // Draw the shore first, then let the actual territory outline take its
    // place wherever the source uses slightly different simplification.
    c.clearRect(0, 0, width, height)
    c.save()
    c.translate(X(0), Y(0))
    c.scale(view.sx, -view.sy)
    c.lineWidth = 0.85 / view.sx
    c.strokeStyle = layers.地形晕渲 ? '#51444988' : '#383437'
    for (const segments of [shore, historical.segments]) {
      for (const { west, east, south, north, path } of segments) {
        if (X(east) >= -1 && X(west) <= width + 1 && Y(north) <= height + 1 && Y(south) >= -1) c.stroke(path)
      }
    }
    c.globalCompositeOperation = 'destination-out'
    c.lineWidth = 0.4
    c.strokeStyle = '#000'
    for (const a of visible) {
      c.fill(a.path, 'evenodd')
      c.stroke(a.path)
    }
    c.globalCompositeOperation = 'destination-over'
    if (layers.地形晕渲) {
      c.save()
      c.clip(historical.land, 'evenodd')
      c.setTransform(ratio, 0, 0, ratio, 0, 0)
      if (relief.naturalWidth) c.drawImage(relief, X(58), Y(65), 100 * view.sx, 62 * view.sy)
      if (backdrop.naturalWidth) c.drawImage(backdrop, X(0), Y(84), 180 * view.sx, 102 * view.sy)
      c.restore()
    }
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    c.fillStyle = '#030304'
    c.fillRect(0, 0, width, height)
    c.restore()
  }
  function fillArea(c: CanvasRenderingContext2D, a: Region, active: Region | null) {
    const [west, south, east, north] = a.poly.bounds
    const gradient = c.createLinearGradient(west, north, east, south)
    gradient.addColorStop(0, a.fill + 'b5')
    gradient.addColorStop(0.54, a.fill + '65')
    gradient.addColorStop(1, a.fill + '94')
    c.globalAlpha = a.role === 'protectorate' ? 0.32 : active && a !== active ? 0.34 : 1
    c.fillStyle = gradient
    c.fill(a.path, 'evenodd')
    if (active === a) {
      c.fillStyle = a.fill + '88'
      c.fill(a.path, 'evenodd')
    }
  }
  function strokeArea(
    c: CanvasRenderingContext2D,
    a: Region,
    stage: Phase,
    active: Region | null,
    halo = false,
  ) {
    const minor = a.role === 'protectorate'
    const s = view.sx,
      focus = active === a
    c.save()
    if (stage.year < -403 || minor) c.setLineDash([5 / s, 3 / s])
    c.globalAlpha = active && !focus ? 0.32 : minor ? 0.57 : 1
    if (halo) {
      c.strokeStyle = a.edge + 'aa'
      c.shadowColor = a.edge
      c.shadowBlur = focus ? 12 : 7
      c.lineWidth = (focus ? 5 : 3.2) / s
      c.stroke(a.path)
      c.shadowBlur = 2
      c.strokeStyle = a.edge
      c.lineWidth = (focus ? 2.8 : 1.8) / s
      c.stroke(a.path)
    } else {
      c.lineWidth = (focus ? 1.85 : 1.12) / s
      c.strokeStyle = focus ? '#fff' : a.ink
      c.stroke(a.path)
    }
    c.restore()
  }
  function drawWater(c: CanvasRenderingContext2D) {
    const { year, layers } = frame()
    const s = view.sx
    if (layers.河流湖泊) {
      for (const { lake, rank, from, to, path } of waterways) {
        if ((from != null && year < from) || (to && year >= to) || rank > Math.max(3, s / 7)) continue
        if (lake) {
          c.fillStyle = '#5c626e'
          c.fill(path, 'evenodd')
        } else {
          c.lineWidth = ((rank === 1 ? 1.25 : rank === 2 ? 0.84 : 0.6) * clamp(s / 21, 0.75, 1.6)) / s
          c.strokeStyle = rank === 1 ? '#a8a6ae99' : rank === 2 ? '#a29da876' : '#9a94a15b'
          c.stroke(path)
        }
      }
    }
  }
  function renderScene(surface: HTMLCanvasElement, regions: Region[], stage: Phase) {
    const { width, height, ratio, layers, active } = frame()
    if (surface.width !== canvas.width) surface.width = canvas.width
    if (surface.height !== canvas.height) surface.height = canvas.height
    const c = surface.getContext('2d')!,
      s = view.sx
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    c.lineJoin = 'round'
    c.lineCap = 'round'
    const visible = layers.政权疆域
      ? regions.filter(
          ({
            poly: {
              bounds: [west, south, east, north],
            },
          }) => X(east) >= -24 && X(west) <= width + 24 && Y(north) <= height + 24 && Y(south) >= -24,
        )
      : []
    drawBase(c, visible, stage)
    c.save()
    c.translate(X(0), Y(0))
    c.scale(s, -view.sy)
    for (const a of visible) fillArea(c, a, active)
    c.globalAlpha = 1
    drawWater(c)
    if (visible.length) {
      // Blur only at half CSS resolution. The core stays sharp on retina screens.
      const g = glow.getContext('2d')!
      const w = Math.ceil(width / 2),
        h = Math.ceil(height / 2)
      if (glow.width !== w || glow.height !== h) {
        glow.width = w
        glow.height = h
      }
      g.resetTransform()
      g.clearRect(0, 0, w, h)
      g.lineJoin = 'round'
      g.lineCap = 'round'
      // Use the actual CSS-to-bitmap ratios, including odd viewport sizes.
      g.setTransform((s * w) / width, 0, 0, (-view.sy * h) / height, (X(0) * w) / width, (Y(0) * h) / height)
      for (const a of visible) strokeArea(g, a, stage, active, true)
      c.save()
      c.setTransform(ratio, 0, 0, ratio, 0, 0)
      if (!reducedMotion.matches) c.globalAlpha = 0.68
      c.drawImage(glow, 0, 0, width, height)
      c.restore()
      for (const a of visible) strokeArea(c, a, stage, active)
    }
    c.restore()
    return visible
  }
  return { drawBase, drawWater, renderScene }
}
