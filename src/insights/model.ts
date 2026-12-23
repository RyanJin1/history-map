import { fromIndex, yearIndex, eras, lastEraYear } from '../domain/calendar'
import { areasAt, currentCities, phaseAt, type Area } from '../domain/history'
import { contains } from '../domain/geometry'
import type { Atlas, Point } from '../domain/types'

export type Span = { start: number; end: number }
export type Stage = Span & { areas: Area[] }
export type Site = { name: string; xy: Point }
export type Seat = Site & { years: number; names: string[] }
export type Layer = Span & { area: Area; year: number }
export type Sampling = 'change' | 'era'
export type Metric = 'changes' | 'longest' | 'capitals' | 'border' | 'dominance' | 'center'
export const fullSpan = { start: -2070, end: 1949 }
export const years = ({ start, end }: Span) => yearIndex(end) - yearIndex(start) + 1

export function historyStages(atlas: Atlas): Stage[] {
  return atlas.phases.map((phase, i) => ({
    start: phase.year,
    end: fromIndex(yearIndex(atlas.phases[i + 1]?.year ?? 1950) - 1),
    areas: areasAt(atlas, phase.year, phase),
  }))
}
export function between(stages: Stage[], span: Span) {
  return stages
    .filter((s) => s.start <= span.end && s.end >= span.start)
    .map((s) => ({
      ...s,
      start: Math.max(span.start, s.start),
      end: Math.min(span.end, s.end),
    }))
}

function owner(areas: Area[], xy: Point) {
  const [x, y] = xy
  return areas.findLast(({ poly }) => {
    const [w, s, e, n] = poly.bounds
    return x >= w && x <= e && y >= s && y <= n && contains(poly, xy)
  })
}
export function trace(stages: Stage[], xy: Point) {
  const layers: Layer[] = []
  let changes = 0,
    covered = 0,
    longest = 0
  for (const stage of stages) {
    const area = owner(stage.areas, xy)
    if (!area) continue
    covered += years(stage)
    const prev = layers.at(-1)
    if (prev && yearIndex(prev.end) + 1 === yearIndex(stage.start)) {
      if (prev.area.key === area.key) {
        prev.end = stage.end
        longest = Math.max(longest, years(prev))
        continue
      }
      changes++
    }
    layers.push({ start: stage.start, end: stage.end, year: stage.start, area })
    longest = Math.max(longest, years(stage))
  }
  return { layers, changes, covered, longest, distinct: new Set(layers.map((l) => l.area.key)).size }
}
export function sampleLayers(stages: Stage[], xy: Point, mode: Sampling, history: Layer[]) {
  if (mode === 'change') return history
  const start = stages[0].start,
    end = stages.at(-1)!.end
  const samples: number[] = []
  for (const era of eras) {
    if (lastEraYear(era) < start || era.start > end) continue
    const first = Math.max(start, era.start),
      last = Math.min(end, lastEraYear(era))
    const focus = Math.min(last, Math.max(first, era.focus))
    // Prefer the usual focus year. A site can be outside that year's map.
    const near = stages
      .filter((s) => s.end >= first && s.start <= last)
      .map((s) => Math.min(s.end, Math.max(focus, s.start)))
      .sort((a, b) => Math.abs(a - focus) - Math.abs(b - focus))
    const selected = near.find((y) => history.some((l) => l.start <= y && l.end >= y))
    if (selected !== undefined) samples.push(selected)
  }
  return samples.flatMap((year) => {
    const stage = stages.find((s) => s.start <= year && s.end >= year)!
    const area = owner(stage.areas, xy)
    return area ? [{ year, start: year, end: year, area }] : []
  })
}

export const seatKey = ([x, y]: Point) => Math.round(x * 10) + ',' + Math.round(y * 10)
const seatCache = new WeakMap<Atlas, Map<string, Omit<Seat, 'years'> & { dates: number[] }>>()
export function seatsIn(atlas: Atlas, span: Span) {
  let index = seatCache.get(atlas)
  if (!index) {
    index = new Map()
    // City flags can change inside one territory stage. Dedupe a place per year.
    for (let t = yearIndex(fullSpan.start); t <= yearIndex(fullSpan.end); t++) {
      const y = fromIndex(t)
      for (const city of currentCities(atlas, phaseAt(atlas, y), y)) {
        if (!city.capital) continue
        const key = seatKey(city.xy)
        let seat = index.get(key)
        if (!seat) {
          seat = {
            xy: city.xy,
            name: landmarks.find((l) => seatKey(l.xy) === key)?.name || city.name,
            names: [],
            dates: [],
          }
          index.set(key, seat)
        }
        if (seat.dates.at(-1) !== y) seat.dates.push(y)
        if (!seat.names.includes(city.name)) seat.names.push(city.name)
      }
    }
    seatCache.set(atlas, index)
  }
  return [...index.values()]
    .map(({ dates, ...seat }) => ({
      ...seat,
      years: dates.filter((y) => y >= span.start && y <= span.end).length,
    }))
    .filter((s) => s.years > 0)
    .sort((a, b) => b.years - a.years)
}
export const landmarks: Site[] = [
  { name: '洛阳', xy: [112.451, 34.621] },
  { name: '西安', xy: [108.941, 34.341] },
  { name: '北京', xy: [116.401, 39.901] },
  { name: '成都', xy: [104.071, 30.571] },
  { name: '南京', xy: [118.801, 32.061] },
  { name: '杭州', xy: [120.151, 30.271] },
  { name: '广州', xy: [113.26, 23.13] },
  { name: '武汉', xy: [114.31, 30.59] },
  { name: '开封', xy: [114.311, 34.801] },
  { name: '太原', xy: [112.55, 37.87] },
  { name: '长沙', xy: [112.98, 28.19] },
  { name: '济南', xy: [117, 36.67] },
  { name: '昆明', xy: [102.71, 25.04] },
  { name: '福州', xy: [119.3, 26.08] },
  { name: '兰州', xy: [103.83, 36.06] },
  { name: '沈阳', xy: [123.43, 41.8] },
]
