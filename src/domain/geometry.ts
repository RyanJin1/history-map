import type { Shape, Point } from './types'
// Even-odd scanlines account for disjoint islands and interior holes. Weight
// longitude spans by the spherical area of each narrow latitude strip.
const areaMeasures = new WeakMap<Shape, number>()
function sliceIntervals(poly: Shape, y: number) {
  const points = []
  for (const ring of poly.rings) {
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      if (ring[i + 1] > y !== ring[j + 1] > y)
        points.push(ring[i] + ((ring[j] - ring[i]) * (y - ring[i + 1])) / (ring[j + 1] - ring[i + 1]))
    }
  }
  return points.sort((a, b) => a - b)
}
export function measureTerritory(a: Shape, b = a) {
  if (a === b && areaMeasures.has(a)) return areaMeasures.get(a)!
  const [aw, as, ae, an] = a.bounds,
    [bw, bs, be, bn] = b.bounds
  const south = Math.max(as, bs),
    north = Math.min(an, bn)
  if (north <= south || ae <= bw || be <= aw) return 0
  const rad = Math.PI / 180,
    step = (north - south) / 640
  let sum = 0
  for (let line = 0; line < 640; line++) {
    const y = south + (line + 0.5) * step
    const l = sliceIntervals(a, y),
      r = a === b ? l : sliceIntervals(b, y)
    let span = 0
    for (let i = 0, j = 0; i + 1 < l.length && j + 1 < r.length;) {
      span += Math.max(0, Math.min(l[i + 1], r[j + 1]) - Math.max(l[i], r[j]))
      if (l[i + 1] < r[j + 1]) i += 2
      else j += 2
    }
    sum += span * rad * (Math.sin((y + step / 2) * rad) - Math.sin((y - step / 2) * rad))
  }
  // Adjacent shapes may interpolate a shared edge in opposite directions.
  const raw = sum * 6371 ** 2
  const km = raw < 1e-6 ? 0 : raw
  if (a === b) areaMeasures.set(a, km)
  return km
}
export function displayArea(km: number) {
  if (!km) return '0 km²'
  if (km < 1) return '不足 1 km²'
  return km < 10000
    ? Math.round(km).toLocaleString('zh-CN') + ' km²'
    : Number((km / 10000).toFixed(km < 100000 ? 2 : 1)) + ' 万 km²'
}

export function contains(poly: Shape, [x, y]: Point) {
  const cuts = sliceIntervals(poly, y)
  for (let i = 0; i + 1 < cuts.length; i += 2) if (x >= cuts[i] && x <= cuts[i + 1]) return true
  return false
}
