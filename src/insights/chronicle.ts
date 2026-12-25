import { yearIndex } from '../domain/calendar'
import { clamp } from '../domain/types'
import { fortunesFor, type Fortune } from './fortunes'
import { ancient, ancientEdges } from './earlyLineage'
import { people, edges, political, other, type Person, type Edge } from './imperial'

export const persons = [...ancient, ...people]
export const links = [...ancientEdges, ...edges]
export const index = new Map(persons.map((p) => [p.name, p]))
export const neighbors = new Map(persons.map((p) => [p, links.filter((e) => e.from === p || e.to === p)]))

// Units are portions of the panorama, not years. Space the busy periods
// by accession order while preserving simultaneous accessions on one axis.
const sections: [string, number, number][] = [
  ['夏商周', -2070, 0],
  ['春秋战国', -770, 17],
  ['秦汉', -221, 26],
  ['三国两晋', 220, 38],
  ['南北朝', 420, 48],
  ['隋唐', 581, 59],
  ['五代十国', 907, 68],
  ['宋辽金', 960, 74],
  ['元明清', 1271, 86],
]
export const epochs = sections.map(([name, year, left], i) => ({
  name,
  year,
  left,
  right: sections[i + 1]?.[2] ?? 100,
  end: sections[i + 1]?.[1] ?? 1912,
}))
const dates = [...new Set(people.flatMap((p) => p.terms.map((t) => t.start)))].sort((a, b) => a - b)
const time = new Map<number, number>()
for (const { left, right, year, end } of epochs) {
  const sequence = dates.filter((y) => y >= year && y < end)
  sequence.forEach((y, i) => {
    const linear = (yearIndex(y) - yearIndex(year)) / (yearIndex(end) - yearIndex(year))
    const order = (i + 0.5) / sequence.length
    time.set(y, left + (right - left) * (order * 0.65 + linear * 0.35))
  })
}
const positions = new Map<Person, number>()
for (const [house, left, right] of [
  ['夏', 0.4, 5.3],
  ['商', 5.6, 12.4],
  ['西周', 12.8, 16.8],
  ['东周', 17.1, 25.4],
] as const) {
  const members = ancient.filter((p) => p.house === house)
  members.forEach((p, i) => positions.set(p, left + ((right - left) * i) / (members.length - 1)))
}
for (const p of people) if (p.terms.length) positions.set(p, time.get(p.terms[0].start)!)

// Undated relatives take an approximate position near known family members.
// Repeated relaxation also distributes long bridges such as 刘启 → 刘秀.
const undated = people.filter((p) => !p.terms.length)
for (let i = 0; i < 24; i++) {
  for (const p of undated) {
    const samples: number[] = []
    for (const edge of neighbors.get(p)!) {
      const x = positions.get(other(edge, p))
      if (x === undefined) continue
      const step = edge.kind === 'birth' || edge.kind === 'adopt' ? 0.39 : edge.kind === 'sibling' ? 0.13 : 0
      samples.push(x + (p === edge.from ? -step : step))
    }
    if (samples.length) positions.set(p, clamp(samples.reduce((a, b) => a + b) / samples.length, 0.2, 99.8))
  }
}
const courts = [...new Set(persons.map((p) => p.house))]
export type Star = { person: Person; x: number; y: number; depth: number; ruler: boolean; fortune?: Fortune }
const rulers = new Set([
  ...ancient.filter((p) => p.title !== '太子'),
  ...people.filter((p) => p.terms.length),
])
const fortunes = new Map<Person, Fortune>()
for (const house of courts) {
  const sequence = [...rulers]
    .filter((p) => p.house === house)
    .sort((a, b) => positions.get(a)! - positions.get(b)!)
  for (const [p, fortune] of fortunesFor(house, sequence)) fortunes.set(p, fortune)
}

// In close-up, equal within-house grades share a height. Parallel courts
// must not gain or lose height just to separate their labels.
export const stars: Star[] = []
for (const [i, person] of persons.entries()) {
  const x = positions.get(person)!
  const ruler = rulers.has(person)
  const depth = Math.sin(i * 0.92) * 0.72 + Math.cos(i * 2.53) * 0.28
  const fortune = fortunes.get(person)
  const y = 50 - ((fortune?.level ?? 3) - 3) * 14
  stars.push({ person, x, y, depth, ruler, fortune })
}
const placed = stars.filter((s) => s.ruler)
for (const star of stars) {
  if (star.ruler) continue
  const { x, depth } = star
  const target = 50 + depth * 27
  // Keep simultaneous households distinct, including at narrow zoom levels.
  const close = placed.filter((s) => Math.abs(s.x - x) < 1)
  let y = target,
    best = -Infinity
  for (let row = 9; row <= 91; row += 0.75) {
    const separation = Math.min(1, ...close.map((s) => Math.hypot((s.x - x) * 2.3, (s.y - row) / 7.5)))
    const score = separation - Math.abs(row - target) * 0.025
    if (score > best) {
      y = row
      best = score
    }
  }
  star.y = y
  placed.push(star)
}
stars.sort((a, b) => a.x - b.x)
export const point = new Map(stars.map((s) => [s.person, s]))
export const houses = courts
  .flatMap((name) => {
    const members = stars.filter((s) => s.ruler && s.person.house === name)
    if (!members.length) return []
    const first = members[0],
      last = members.at(-1)!
    const x = (first.x + last.x) / 2
    const y = members.reduce((a, b) => a + b.y, 0) / members.length
    return [{ name, x, y, first, last, members, size: members.length, color: first.person.color }]
  })
  .sort((a, b) => b.size - a.size)

export const relationNames = {
  birth: '亲子',
  marriage: '婚配',
  adopt: '收养',
  sibling: '同辈',
  throne: '传位',
  coup: '夺位',
}
export function relation(edge: Edge, p: Person) {
  const n = other(edge, p)
  if (political(edge)) return p === edge.from ? '后任' : '前任'
  if (edge.kind === 'birth')
    return p === edge.from ? (n.female ? '女儿' : '儿子') : n.female ? '母亲' : '父亲'
  if (edge.kind === 'adopt') return p === edge.from ? '养子' : '养父'
  return relationNames[edge.kind]
}
