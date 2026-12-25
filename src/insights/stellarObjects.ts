import { QuadraticBezierCurve3 } from 'three'
import type { Layout } from './stellarLayout'
import { political, type Edge } from './imperial'
import { marks } from './starMeaning'
import { category, categories } from './relations'

// Both the GPU and the selected-path overlay use the same spatial arc.
// Succession bows behind the family, kinship bows towards the reader.
export function relationArc(layout: Layout, e: Edge, highlight = false) {
  const kind = category(e)
  if (layout.hidden.has(kind)) return
  const crown = political(e)
  const alpha = highlight ? 1 : crown ? layout.spread : layout.portrait
  if (!alpha) return
  const a = layout.coords.get(e.from)!,
    b = layout.coords.get(e.to)!
  const { camera, zoom } = layout.space
  const margin = 60
  if (Math.max(a.px, b.px) < -margin || Math.min(a.px, b.px) > camera.right * 2 + margin) return
  const { color, dash } = categories[kind]
  const bend = (crown ? -1 : 1) * Math.min(a.position.distanceTo(b.position) * 0.19, 48 / zoom)
  const control = a.position.clone().lerp(b.position, 0.5)
  // Separate a succession line from a parallel family line, even on
  // steep slopes. A return to the throne bends in the other direction.
  const dx = b.position.x - a.position.x,
    dy = b.position.y - a.position.y
  const length = Math.hypot(dx, dy)
  if (length) {
    control.y += (bend * dx) / length
    control.x -= (bend * dy) / length
  }
  control.z += bend * (e.from.crest === e.to.crest ? 0.75 : 1.65)
  const curve = new QuadraticBezierCurve3(a.position, control, b.position)
  return { curve, color, dash, crown, opacity: alpha * (crown ? 0.89 : 0.62) }
}

export function starStyle(layout: Layout, s: Layout['visible'][number], highlight = false) {
  const { years, founder } = marks.get(s.person)!
  const { portrait, expansion, scale, space } = layout
  const near =
    (years === null ? (s.ruler ? 2.5 : 1.5) : 1.65 + Math.sqrt(years) * 0.32) *
    (1 + Math.min(1, scale / 75) * 0.7)
  const far =
    (founder ? 3.8 : near * (0.67 + 0.24 * s.depth)) *
    (1 + s.plane * 0.18) *
    Math.min(1, 0.5 + space.camera.right / 1000)
  const prominence = 0.55 + s.depth * 0.25
  const alpha = highlight ? 1 : s.ruler ? prominence + (1 - prominence) * expansion : portrait
  const foreshorten =
    1 + Math.min(1, space.angle) * Math.max(-0.23, Math.min(0.23, (0.375 - s.distance * 0.5 - 0.5) * 1.45))
  return { radius: (highlight ? near : far + (near - far) * expansion) * foreshorten, alpha }
}
