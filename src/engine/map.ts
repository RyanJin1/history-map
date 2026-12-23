import { createCoast, pathOf } from './coast'
import { clamp, type Polygon } from '../domain/types'
import type { MapData } from '../data/loader'
import type {
  Gestures,
  Engine,
  Camera,
  Region,
  Scene,
  Canvases,
  MapHost,
  MapEvents,
  MapControls,
} from './types'
import { createComparison } from './comparison'
import { createTerritories } from './territories'
import { createHover } from './hover'
import { drawLabels, type CityHit } from './labels'
import { controlsFor, fitMap, projection, unproject, zoomAt } from './camera'
import { createTransition } from './transition'

export function createEngine(
  { canvas, preview, aura, glow }: Canvases,
  { atlas, coastlines }: MapData,
  host: MapHost,
  events: MapEvents,
): Engine {
  const ctx = canvas.getContext('2d')!
  const view: Camera = { x: 110, y: 32, z: 1, sx: 1, sy: 1, ox: 0, oy: 0 }
  const camera = projection(view)
  const paths = new WeakMap<Polygon, Path2D>()
  function pathFor(poly: Polygon) {
    let path = paths.get(poly)
    if (!path) {
      path = pathOf(poly.rings)
      paths.set(poly, path)
    }
    return path
  }
  const coast = createCoast(atlas, coastlines)
  const waterYears = [
    ...new Set(
      [
        ...atlas.water.flatMap(([, , from, to]) => [from, to]),
        ...atlas.labels.flatMap(([, , , , , from, to]) => [from, to]),
      ].filter((n): n is number => typeof n === 'number'),
    ),
  ]
  let scene: Scene,
    layout = host.measure(),
    saved: { camera: Camera; era: Scene['era'] } | undefined
  let areas: Region[] = [],
    hits: CityHit[] = [],
    active: Region | null = null
  let destroyed = false,
    frame = 0,
    scrubbing = false
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const relief = new Image(),
    backdrop = new Image()
  const snapshot = () => ({ ...layout, active, phase: scene.phase, layers: scene.layers, year: scene.year })
  const { renderScene, drawBase, drawWater } = createTerritories(
    canvas,
    glow,
    camera,
    coast,
    snapshot,
    relief,
    backdrop,
    reduced,
  )
  const compare = createComparison(canvas, ctx, camera, drawBase, redraw, pathFor, () => layout)
  const hover = createHover(preview, aura, camera, snapshot, host, reduced, events.onHover, areaAt, cityAt)
  const transition = createTransition(ctx, renderScene, reduced, paint, () => layout)
  for (const img of [relief, backdrop])
    img.onload = () => {
      compare.invalidate()
      redraw()
    }
  reduced.addEventListener('change', redraw)
  document.fonts.load('40px Brush').then(redraw, redraw)
  function fit() {
    if (scene.comparison) compare.fit()
    else fitMap(view, scene.era, layout)
  }
  function home() {
    if (scene.comparison) return compare.center()
    const { era } = scene
    view.x = era.name === '三国' ? 109 : era.x
    view.y = era.y
    view.z = 1
    fit()
    redraw()
  }
  function resize() {
    layout = host.measure()
    canvas.width = Math.round(layout.width * layout.ratio)
    canvas.height = Math.round(layout.height * layout.ratio)
    fit()
    redraw()
  }
  function redraw() {
    if (destroyed) return
    transition.cancel()
    if (!frame) frame = requestAnimationFrame(draw)
  }
  let lastControls: MapControls | undefined
  function draw() {
    frame = 0
    if (!scene || !layout.width) return
    const controls = controlsFor(view, layout)
    if (
      !lastControls ||
      controls.zoom !== lastControls.zoom ||
      controls.kilometres !== lastControls.kilometres ||
      controls.scaleWidth !== lastControls.scaleWidth ||
      controls.handle !== lastControls.handle ||
      controls.dividerHeight !== lastControls.dividerHeight
    ) {
      lastControls = controls
      host.onControls(controls)
    }
    if (scene.comparison) {
      compare.draw()
      if (scene.layers.河流湖泊) {
        ctx.save()
        ctx.translate(camera.X(0), camera.Y(0))
        ctx.scale(view.sx, -view.sy)
        drawWater(ctx)
        ctx.restore()
      }
      hits = drawLabels(ctx, atlas, camera, layout, scene, [])
      return
    }
    const { width, height, ratio } = layout
    const key = [width, height, ratio, view.x, view.y, view.sx, view.ox, view.oy].join(',')
    const visible = transition.render(
      key,
      scene.phase,
      areas,
      scene.layers.政权疆域,
      active === null,
      scrubbing,
    )
    hover.refresh(visible)
  }
  function paint(visible: boolean) {
    hits = active ? [] : drawLabels(ctx, atlas, camera, layout, scene, areas)
    host.showGlow(visible)
  }
  function bound() {
    view.x = clamp(view.x, 64, 149)
    view.y = clamp(view.y, 10, 62)
    events.clearPopup()
    redraw()
  }
  function zoom(f: number, x?: number, y?: number) {
    zoomAt(view, f, x, y)
    fit()
    bound()
  }
  function cityAt(x: number, y: number) {
    return hits.find(
      (h) => Math.hypot(h.x - x, h.y - y) < 11 || (Math.abs(h.tx - x) < h.w / 2 && Math.abs(h.ty - y) < 10),
    )?.city
  }
  function areaAt(x: number, y: number) {
    if (!scene.layers.政权疆域) return
    const [lon, lat] = unproject(view, x, y)
    ctx.save()
    ctx.resetTransform()
    const found = areas.findLast((a) => {
      const [w, s, e, n] = a.poly.bounds
      return lon >= w && lon <= e && lat >= s && lat <= n && ctx.isPointInPath(a.path, lon, lat, 'evenodd')
    })
    ctx.restore()
    return found
  }
  const gestures: Gestures = {
    leave: hover.leave,
    zoom,
    hover(x, y) {
      if (!scene.comparison) hover.move(x, y)
    },
    pan(dx, dy) {
      view.x -= dx / view.sx
      view.y += dy / view.sy
      bound()
    },
    select(x, y) {
      if (scene.comparison) return
      const city = !scene.picking && cityAt(x, y),
        area = areaAt(x, y)
      if (city) events.onCity(city)
      else if (area) events.onSelect(area.id)
      else events.clearPopup()
    },
  }
  function focus(detail: Scene['detail']) {
    active = null
    hover.leave()
    if (!detail) return host.onFocus(null)
    if ('id' in detail) {
      active = areas.find((a) => a.id === detail.id) ?? null
      if (!active) return host.onFocus(null)
      const [w, s, e, n] = active.poly.bounds
      host.onFocus({
        kind: 'area',
        rail: layout.cardRight,
        base: {
          area: active,
          waterways: coast.waterways,
          x: camera.X((w + e) / 2),
          y: camera.Y((s + n) / 2),
          sy: view.sy,
          dpr: Math.min(2, layout.ratio),
        },
      })
    } else {
      const [x, y] = detail.xy
      if (detail.center) {
        view.x = clamp(x, 64, 149)
        view.y = clamp(y, 10, 62)
      }
      host.onFocus({
        kind: 'place',
        title: detail.title,
        lines: detail.lines,
        x: camera.X(x),
        y: camera.Y(y),
        width: layout.width,
        bottom: layout.bottom,
      })
    }
  }
  function update(next: Scene) {
    const prev = scene
    scene = next
    const newEra = prev?.era !== next.era
    const changed = prev?.phase !== next.phase || newEra
    if (changed) areas = next.areas.map((a) => ({ ...a, path: pathFor(a.poly) }))
    if (next.layers.地形晕渲 && !relief.src) {
      backdrop.src = 'assets/outer.webp'
      relief.src = 'assets/relief.webp'
    }
    if (
      !prev ||
      next.comparison ||
      prev.comparison ||
      prev.picking !== next.picking ||
      changed ||
      next.folded !== prev.folded ||
      next.detail !== prev.detail
    )
      layout = host.measure()
    if (!prev) {
      canvas.width = Math.round(layout.width * layout.ratio)
      canvas.height = Math.round(layout.height * layout.ratio)
    }
    if (newEra && !prev?.comparison && (!next.comparison || !prev)) {
      view.x = next.era.name === '三国' ? 109 : next.era.x
      view.y = next.era.y
      view.z = 1
      fitMap(view, next.era, layout)
    }
    const entering = !prev?.comparison && !prev?.picking && (next.comparison || next.picking)
    if (entering) saved = { camera: { ...view }, era: prev?.era ?? next.era }
    if (next.comparison) {
      if (!prev?.comparison) hover.leave()
      if (prev?.layers.地形晕渲 !== next.layers.地形晕渲) compare.invalidate()
      compare.update(next.comparison)
    } else if (prev?.comparison || (prev?.picking && !next.picking)) {
      compare.clear()
      if (saved?.era === next.era) Object.assign(view, saved.camera)
      else home()
      resize()
    } else if (next.picking && !prev?.picking) {
      redraw()
    }
    if (prev?.detail !== next.detail) {
      focus(next.detail)
      redraw()
    }
    const yearChanged = prev?.year !== next.year
    const waterChanged =
      prev && next.layers.河流湖泊 && waterYears.some((t) => next.year < t !== prev.year < t)
    if (
      changed ||
      waterChanged ||
      prev.layers !== next.layers ||
      prev.folded !== next.folded ||
      (yearChanged && (next.layers.都城 || next.layers.城邑))
    )
      redraw()
  }
  function destroy() {
    destroyed = true
    hover.destroy()
    transition.cancel()
    reduced.removeEventListener('change', redraw)
    backdrop.onload = relief.onload = null
    cancelAnimationFrame(frame)
  }
  return {
    gestures,
    update,
    resize,
    destroy,
    zoom,
    home,
    previewSplit: compare.previewSplit,
    preview(id) {
      hover.preview(areas.find((a) => a.id === id) ?? null)
    },
    setScrubbing(value) {
      scrubbing = value
    },
  }
}
