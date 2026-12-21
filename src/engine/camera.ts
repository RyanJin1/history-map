import { clamp, type Point } from '../domain/types'
import type { Era } from '../domain/calendar'
import type { Side } from '../domain/history'
import type { Camera, MapControls, MapLayout, Projection } from './types'

export function projection(view: Camera): Projection {
  return { view, X: (x) => view.ox + (x - view.x) * view.sx, Y: (y) => view.oy + (view.y - y) * view.sy }
}
export function unproject(view: Camera, x: number, y: number): Point {
  return [view.x + (x - view.ox) / view.sx, view.y - (y - view.oy) / view.sy]
}
export function zoomAt(view: Camera, factor: number, x = view.ox, y = view.oy) {
  const z = clamp(view.z * factor, 0.65, 10)
  view.x += ((x - view.ox) / view.sx) * (1 - view.z / z)
  view.y -= ((y - view.oy) / view.sy) * (1 - view.z / z)
  view.z = z
}
export function fitMap(view: Camera, era: Era, { width, height, bottom }: MapLayout) {
  const usable = Math.max(1, (bottom > 0 ? bottom : height) - 10)
  const narrow = width <= 760
  view.oy = usable * 0.5 + (narrow && height > 520 ? 18 : 0)
  const span = era.name === '三国' ? 35.8 : era.h * 1.24
  const scale = Math.min(usable / era.h, (width - 20) / (0.876 * span))
  view.ox = width / 2 + (narrow ? 0 : Math.min(61, width * 0.045, (width - 0.876 * scale * span) / 2))
  view.sy = scale * view.z
  view.sx = view.sy * 0.876
}
export function fitPair(
  view: Camera,
  sides: readonly Side[],
  { width, compareTop, compareBottom }: MapLayout,
  center: boolean,
) {
  const [aw, as, ae, an] = sides[0].poly.bounds,
    [bw, bs, be, bn] = sides[1].poly.bounds
  const west = Math.min(aw, bw),
    east = Math.max(ae, be),
    north = Math.max(an, bn),
    south = Math.min(as, bs)
  if (center) {
    view.x = (west + east) / 2
    view.y = (south + north) / 2
    view.z = 1
  }
  const top = compareTop + 6,
    room = Math.max(60, compareBottom - 44 - top)
  view.ox = width / 2
  view.oy = top + room / 2
  view.sy =
    view.z *
    Math.min(
      Math.max(100, width - (width < 680 ? 56 : 168)) / (0.876 * (east - west)),
      room / (north - south),
    )
  view.sx = view.sy * 0.876
}
export function controlsFor(view: Camera, layout: MapLayout): MapControls {
  const km = (111.2 * Math.cos((view.y * Math.PI) / 180)) / view.sx
  const kilometres = [1, 2, 5, 10, 20, 50, 100, 200, 300, 500, 1000, 2000].find((x) => x / km >= 46) || 2000
  return {
    zoom: view.z,
    scaleWidth: kilometres / km,
    kilometres,
    handle: view.oy,
    dividerHeight: layout.compareBottom - 8,
  }
}
