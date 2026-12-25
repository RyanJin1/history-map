import { neighbors, relation } from './chronicle'
import { other, political, type Edge, type Person } from './imperial'

export const categories = {
  birth: { name: '亲子', color: '#eec097', dash: [] },
  marriage: { name: '婚配', color: '#ef9eac', dash: [6, 4] },
  sibling: { name: '同辈', color: '#8fdcd5', dash: [3, 4] },
  adopt: { name: '收养', color: '#cec4eb', dash: [1, 4] },
  throne: { name: '帝位更替', color: '#ffcc52', dash: [7, 4] },
}
export type Category = keyof typeof categories
export type Hidden = ReadonlySet<Category>
export const allVisible: Hidden = new Set()
export function category(edge: Edge): Category {
  return edge.kind === 'coup' ? 'throne' : edge.kind
}

// Keep distinct roles on the same node, including a return to the throne.
export function directRelations(origin: Person, hidden: Hidden) {
  const groups = new Map<Person, Edge[]>()
  for (const edge of neighbors.get(origin)!) {
    if (hidden.has(category(edge))) continue
    const person = other(edge, origin)
    const edges = groups.get(person) ?? []
    if (!edges.some((e) => relation(e, origin) === relation(edge, origin))) edges.push(edge)
    groups.set(person, edges)
  }
  return groups
}

export function relationSides(origin: Person, hidden: Hidden) {
  const left: Person[] = [],
    right: Person[] = []
  const groups = directRelations(origin, hidden)
  const flexible: Person[] = []
  for (const [person, edges] of groups) {
    const next = edges.find(political) ?? edges.find((e) => e.kind === 'birth' || e.kind === 'adopt')
    if (!next) flexible.push(person)
    else (next.from === origin ? right : left).push(person)
  }
  for (const person of flexible) (left.length <= right.length ? left : right).push(person)
  // A shared horizontal line makes the sequence of reigns easy to follow.
  for (const side of [left, right]) {
    const crown = side.filter((p) => groups.get(p)!.some(political))
    const rest = side.filter((p) => !crown.includes(p))
    rest.splice(Math.ceil(rest.length / 2), 0, ...crown)
    side.splice(0, side.length, ...rest)
  }
  return { left, right, groups }
}
