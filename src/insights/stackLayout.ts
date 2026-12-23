import { yearIndex } from '../domain/calendar'
import { clamp } from '../domain/types'
import { years, type Span } from './model'

// Vertical units are fractions of the initial viewport. The time axis is
// linear, with an additional air gap between adjacent samples for picking.
// A moving gap opens around the camera; it never stretches a layer's depth.
export function stackLayout(layers: Span[], slices: boolean) {
  if (!layers.length) return []
  const first = yearIndex(layers[0].start)
  const duration = yearIndex(layers.at(-1)!.end) - first + 1
  const longest = Math.max(...layers.map(years))
  const timeHeight = Math.min(0.34, (0.13 * duration) / longest)
  return layers.map((layer, i) => {
    const depth = slices ? 0 : (years(layer) * timeHeight) / duration
    const center = (yearIndex(layer.start) - first + years(layer) * 0.5) / duration
    const position = layers.length === 1 ? 0.5 : i / (layers.length - 1)
    return { depth, base: (center - 0.5) * timeHeight + (position - 0.5) * (0.46 - timeHeight) }
  })
}
export function levelAt(layout: ReturnType<typeof stackLayout>, i: number, focus: number) {
  const j = Math.floor(focus)
  const anchor = layout[j].base + (layout[Math.ceil(focus)].base - layout[j].base) * (focus - j)
  const spread = layout.length < 4 ? 0.11 : 0.205
  return layout[i].base - anchor * 0.095 + spread * Math.tanh((i - focus) * 0.9)
}

export function closestLayer(layers: Span[], year: number) {
  const x = yearIndex(year)
  let distance = Infinity,
    selected = 0
  for (const [i, layer] of layers.entries()) {
    const d = Math.abs(x - clamp(x, yearIndex(layer.start), yearIndex(layer.end)))
    if (d < distance) {
      selected = i
      distance = d
    }
  }
  return selected
}
