import { clamp } from '../domain/types'
import { houses, stars, type Star } from './chronicle'
import type { Person } from './imperial'
import { fade, panorama } from './galaxy'
import { front, orbit, starCamera, type Angle } from './stellarCamera'
import { allVisible, type Hidden } from './relations'
import { marks, spotlight } from './starMeaning'

export type Size = { w: number; h: number }
export type View = { center: number; zoom: number } & Angle
export const home: View = { center: 50, zoom: 1, ...front }
export function frame(center: number, scale: number, angle: Angle = front): View {
  const zoom = clamp(scale, 1, 80)
  const half = 50 / zoom
  return { center: clamp(center, half, 100 - half), zoom, ...orbit(angle.yaw, angle.tilt) }
}
export function geometry(size: Size, view: View) {
  const { w, h } = size
  const margin = Math.min(50, w * 0.055)
  const scale = ((w - margin * 2) * view.zoom) / 100
  const x = (t: number) => w / 2 + (t - view.center) * scale
  const y = (t: number) => 18 + ((h - 36) * t) / 100
  return { x, y, scale }
}

// At long range, put the larger headings in the dark space outside each
// branch. Short-lived courts reappear as the branches spread apart.
const headings: [name: string, x: number, y: number, from: number, to: number, compact?: boolean][] = [
  ['夏', 2, 34, 0, 5.7, true],
  ['商', 9, 28, 5.4, 12.6, true],
  ['西周', 14, 77, 12.5, 17, true],
  ['东周', 20, 30, 17, 26, true],
  ['秦', 26.5, 62, 25, 27, true],
  ['西汉', 29.3, 10, 26.5, 33, true],
  ['东汉', 34.3, 24, 32.7, 38, true],
  ['三国', 39, 32, 37, 41.5, true],
  ['两晋', 44, 89, 41, 48],
  ['南北朝', 51.3, 32, 47.5, 59.5, true],
  ['隋', 58, 24, 58, 61, true],
  ['唐', 62.6, 9, 59.8, 68.2, true],
  ['五代十国', 71.5, 84, 68, 74.4],
  ['辽', 75, 33, 69, 80],
  ['宋', 79, 84, 74, 87, true],
  ['金', 80, 22, 79.5, 84.8],
  ['元', 87.2, 19, 85.7, 90, true],
  ['明', 91, 12, 89.4, 96, true],
  ['清', 98, 12, 94.3, 100, true],
]
type Box = { x: number; y: number; w: number; h: number }
export function layout(size: Size, view: View, focus?: Person, hidden: Hidden = allVisible) {
  const relatives = focus && spotlight(focus, hidden)
  const { w, h } = size
  const { x, y, scale } = geometry(size, view)
  const zoom = view.zoom
  const spread = fade(2.25, 4.8, zoom)
  const portrait = fade(2.7, 5.2, zoom)
  const expansion = fade(1, 2.3, zoom)
  const span = Math.max(1, h - 36) * (1 - (1 - spread) * Math.min(0.46, (0.65 * h) / Math.max(1, w)))
  const top = (h - span) / 2
  const detail = zoom >= 4.8
  const space = starCamera(size, view, scale, span)
  const points = stars.map((s) => {
    const distant = panorama.get(s)!
    const height = distant.y + (s.y - distant.y) * spread
    const z = distant.z + (distant.detailZ - distant.z) * spread
    const position = space.place(s.x, height, z)
    return {
      ...s,
      position,
      ...space.project(position),
      strength: distant.strength,
      plane: distant.plane,
      highlight:
        !detail && s.fortune && !s.fortune.transition
          ? s.fortune.event.split('，').find((part) => /^[^，]{2,3}(之治|盛世|中兴|之乱|之变)$/.test(part))
          : undefined,
      lit: !!relatives?.hops.has(s.person),
    }
  })
  // Where two accessions share both a year and a level, separate their
  // hit targets horizontally. Preserve the common historical height.
  for (const [i, s] of points.entries()) {
    const prev = points[i - 1]
    if (prev && prev.x === s.x && prev.y === s.y) {
      const gap = Math.min(10, scale * 0.11)
      prev.position.x -= gap / zoom
      s.position.x += gap / zoom
      Object.assign(prev, space.project(prev.position))
      Object.assign(s, space.project(s.position))
    }
  }
  const coords = new Map(points.map((s) => [s.person, s]))
  const visible = points.filter((s) => s.px >= 0 && s.px <= w && s.py >= 0 && s.py <= h)
  if (space.angle) visible.sort((a, b) => b.distance - a.distance)
  const occupied: Box[] = []
  function reserve(cx: number, cy: number, width: number, height: number, offsets: number[]) {
    const left = clamp(cx - width / 2, 4, w - width - 4)
    for (const dy of offsets) {
      const top = cy + dy - height / 2
      if (top < 3 || top + height > h - 3) continue
      if (
        occupied.some((b) => left + width > b.x && left < b.x + b.w && top + height > b.y && top < b.y + b.h)
      )
        continue
      occupied.push({ x: left, y: top, w: width, h: height })
      return { left, top, width, height }
    }
  }
  const labels: {
    name: string
    left: number
    top: number
    width: number
    height: number
    from: number
    to: number
    font: number
    main: boolean
    color: string
    alpha: number
    anchor?: { px: number; py: number }
  }[] = []
  const turn = fade(0, 0.28, space.angle)
  if (zoom < 1.85) {
    if (turn) for (const s of visible) if (s.ruler) occupied.push({ x: s.px - 4, y: s.py - 4, w: 8, h: 8 })
    const groupNames = new Map([
      ['三国', '曹魏'],
      ['两晋', '东晋'],
      ['南北朝', '北魏'],
      ['五代十国', '后唐'],
    ])
    for (const [name, t, level, from, to, compact] of headings) {
      if (w < 800 && !compact) continue
      if (w < 540 && ['西周', '东汉', '隋', '元'].includes(name)) continue
      const house = houses.find((v) => v.name.startsWith(groupNames.get(name) ?? name))
      const member = house?.members.reduce((a, b) => (Math.abs(a.x - t) < Math.abs(b.x - t) ? a : b))
      const anchor = member && coords.get(member.person)
      const levelY = y(w < 540 && level < 40 ? level + 6 : level)
      const cx = x(t) + ((anchor?.px ?? x(t)) - x(t)) * turn
      const direction = level < 50 ? -1 : 1
      const cy = levelY + ((anchor?.py ?? levelY) + direction * Math.min(69, h * 0.13) - levelY) * turn
      if (cx < 0 || cx > w) continue
      const font = w < 540 ? 15 : compact ? Math.min(25, Math.max(19, w / 65)) : 16
      const box = reserve(
        cx,
        clamp(cy, 22, h - 22),
        name.length * (font + 2) + 13,
        font + 14,
        turn
          ? [0, direction * 32, direction * 64, direction * 96, -direction * 125, -direction * 155]
          : [0, 32, -32],
      )
      if (box)
        labels.push({
          ...box,
          anchor: turn && anchor ? { px: anchor.px, py: anchor.py } : undefined,
          name,
          from: Math.max(0, from - 0.65),
          to: Math.min(100, to + 0.65),
          font,
          main: !!compact,
          color: house?.color ?? '#dfb481',
          alpha: 1 - 0.45 * fade(1.35, 1.85, zoom),
        })
    }
  }
  if (zoom >= 1.85)
    for (const s of visible) {
      if (s.ruler || portrait > 0.22) occupied.push({ x: s.px - 6, y: s.py - 6, w: 12, h: 12 })
    }
  if (zoom >= 1.85 && !detail)
    for (const house of houses) {
      const xs = house.members.map((s) => coords.get(s.person)!.px)
      const a = Math.min(...xs),
        b = Math.max(...xs)
      if (b < 0 || a > w) continue
      const cx = (Math.max(0, a) + Math.min(b, w)) / 2
      const main = house.size >= 10 || ['秦', '隋', '晋国', '曹魏', '蜀汉', '孙吴'].includes(house.name)
      const font = w < 540 ? (main ? 15 : 12) : main ? 21 : 16
      const cy = house.members.reduce((sum, s) => sum + coords.get(s.person)!.py, 0) / house.size
      const offset = cy >= h / 2 ? 1 : -1
      const distance = (main ? 0.17 : 0.115) * h
      const box = reserve(cx, cy, house.name.length * (font + 1) + 13, font + 13, [
        distance * offset,
        (distance + 32) * offset,
        offset * 32,
        -distance * offset,
      ])
      if (box && zoom < 4.6)
        labels.push({
          ...box,
          name: house.name,
          from: house.first.x - 1.3,
          to: house.last.x + 1.3,
          font,
          main,
          color: house.color,
          alpha: (0.55 + 0.45 * fade(1.85, 2.2, zoom)) * (1 - fade(3.65, 4.8, zoom)),
        })
    }

  const names =
    zoom > 2.34
      ? visible
          .filter(
            (s) =>
              detail ||
              s.lit ||
              s.highlight ||
              (s.ruler &&
                (marks.get(s.person)!.founder ||
                  (!s.fortune?.transition && s.fortune?.level === 5) ||
                  zoom > 3.65)),
          )
          .sort((a, b) => score(b) - score(a))
          .flatMap((s) => {
            const event = zoom < 4.25 ? s.highlight : undefined
            const length = s.person.name.length
            const font = w < 540 ? 14 : 16
            const width = Math.max(length * font + 10, (event?.length ?? 0) * 13 + 10)
            const height = font + (event ? 23 : 8)
            const shift = width / 2 + 11
            const box =
              reserve(s.px, s.py, width, height, event ? [31, -31] : [23, -23]) ??
              reserve(s.px + shift, s.py, width, height, [0, 17, -17]) ??
              reserve(s.px - shift, s.py, width, height, [0, 17, -17]) ??
              (s.lit || s.ruler
                ? reserve(
                    s.px,
                    s.py,
                    width,
                    height,
                    s.lit ? [39, -39, 54, -54, 70, -70, 86, -86] : [39, -39, 54, -54],
                  )
                : undefined)
            return box ? [{ ...box, s, event }] : []
          })
      : []
  function score(s: Star & { lit: boolean; highlight?: string }) {
    return s.lit ? 8 - relatives!.hops.get(s.person)! : s.highlight ? 3 : s.ruler ? 2 : 1
  }
  return {
    coords,
    hidden,
    space,
    visible,
    labels,
    names,
    detail,
    scale,
    top,
    span,
    spread,
    portrait,
    expansion,
    left: x(0),
    nameAlpha: fade(2.25, 3, zoom),
  }
}
export type Layout = ReturnType<typeof layout>

// Only adjust a view the reader has already tilted. Evaluate the projected
// family rather than moving individual stars out of their historical positions.
export function readingAngle(size: Size, target: View, person: Person, hidden: Hidden = allVisible): Angle {
  if ((!target.yaw && !target.tilt) || !size.w || !size.h) return target
  const family = spotlight(person, hidden).hops
  const original = layout(size, target, person, hidden)
  let best: Angle = target
  let score = Infinity
  for (const [x, y] of [
    [0, 0],
    [0.21, 0],
    [-0.21, 0],
    [0, 0.21],
    [0, -0.21],
  ]) {
    const angle = orbit(target.yaw + x, target.tilt + y)
    const space = starCamera(size, { ...target, ...angle }, original.scale, original.span)
    const points = Array.from(family, ([p, hop]) => ({
      ...space.project(original.coords.get(p)!.position),
      hop,
    }))
    let cost = x || y ? 0.35 : 0
    for (const [i, p] of points.entries()) {
      if (p.px < 24 || p.px > size.w - 24 || p.py < 18 || p.py > size.h - 18)
        cost += p.hop === 0 ? 100 : 3 / p.hop
      for (let j = 0; j < i; j++) {
        const q = points[j]
        cost += Math.max(0, 1 - Math.hypot((p.px - q.px) / 62, (p.py - q.py) / 43)) ** 2 * 4
      }
    }
    if (cost < score) {
      best = angle
      score = cost
    }
    if (!score) break
  }
  return best
}
