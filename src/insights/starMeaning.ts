import { allVisible, category, type Hidden } from './relations'
import { yearIndex } from '../domain/calendar'
import { links, neighbors, persons, relation } from './chronicle'
import { other, political, type Edge, type Person } from './imperial'

// The earliest entry may only be the first surviving record of a branch.
const founders = new Set(
  '成汤 周武王 嬴政 刘邦 王莽 刘秀 曹丕 刘备 孙权 司马炎 司马睿 刘裕 拓跋珪 元善见 元宝炬 高洋 萧道成 萧衍 萧詧 陈霸先 宇文觉 杨坚 李渊 武则天 朱温 李存勖 石敬瑭 刘知远 郭威 李昪 赵匡胤 赵构 耶律阿保机 李元昊 完颜阿骨打 铁木真 忽必烈 朱元璋 努尔哈赤 皇太极'.split(
    ' ',
  ),
)
const coups = new Set(links.filter((e) => e.kind === 'coup').map((e) => e.to))

export const marks = new Map(
  persons.map((p) => {
    const years = p.terms.length
      ? p.terms.reduce((sum, t) => sum + yearIndex(t.end) - yearIndex(t.start), 0)
      : null
    const founder = founders.has(p.name)
    const restored = p.terms.length > 1
    const coup = coups.has(p)
    const description = [
      founder && (p.name === '努尔哈赤' ? '后金开国' : '开国'),
      restored && '复位',
      coup && '夺位',
    ]
      .filter(Boolean)
      .join(' · ')
    return [p, { years, founder, restored, coup, description }]
  }),
)

// Keep every immediate relationship. Beyond that, retain only the shortest
// trails reaching another court. Never turn succession into a family tie.
export function kinship(origin: Person, hidden: Hidden = allVisible) {
  const routes = new Map<Person, Edge[]>()
  const queue = [{ person: origin, trail: [] as Edge[], married: false, descending: false }]
  for (const { person, trail, married, descending } of queue) {
    for (const edge of neighbors.get(person)!) {
      if (hidden.has(category(edge)) || political(edge) || trail.includes(edge)) continue
      const spouse = edge.kind === 'marriage'
      const parent = (edge.kind === 'birth' || edge.kind === 'adopt') && edge.to === person
      if ((married && spouse) || (descending && parent)) continue
      const next = other(edge, person)
      if (next === origin) continue
      const route = [...trail, edge]
      if ((route.length === 1 || next.crest !== origin.crest) && !routes.has(next)) {
        routes.set(next, route)
      }
      if (route.length < 3)
        queue.push({ person: next, trail: route, married: married || spouse, descending: !spouse && !parent })
    }
  }
  const foreign = [...routes.keys()].filter((p) => p.crest !== origin.crest)
  const example = foreign.find((p) => p.house !== origin.house && p.terms.length) ?? foreign[0]
  return { ...trace(origin, routes.values()), routes, example }
}

export function trace(origin: Person, routes: Iterable<Edge[]>) {
  const hops = new Map<Person, number>([[origin, 0]])
  const paths = new Map<Edge, number>()
  for (const route of routes) {
    let node = origin
    for (const [i, link] of route.entries()) {
      node = other(link, node)
      paths.set(link, Math.min(paths.get(link) ?? Infinity, i + 1))
      hops.set(node, Math.min(hops.get(node) ?? Infinity, i + 1))
    }
  }
  return { hops, paths }
}

export function describeRoute(origin: Person, route: Edge[]) {
  let person = origin
  let text = origin.name
  for (const edge of route) {
    const label = relation(edge, person)
    person = other(edge, person)
    text += ' → ' + label + ' ' + person.name
  }
  return text + (person.crest !== origin.crest ? '（' + person.crest + '）' : '')
}

// Trace kinship first. Succession is one hop of visual context only and
// cannot create a new kinship path, even across dynasties.
export function spotlight(
  origin: Person,
  hidden: Hidden = allVisible,
  target?: Person,
  showTargetSuccession = false,
) {
  const family = kinship(origin, hidden)
  const path = target && family.routes.get(target)
  const direct = neighbors
    .get(origin)!
    .filter((e) => !hidden.has(category(e)) && (!target || other(e, origin) === target))
  const result = target ? trace(origin, path ? [path] : []) : family
  for (const edge of direct) {
    result.paths.set(edge, 1)
    result.hops.set(other(edge, origin), 1)
  }
  if (target && showTargetSuccession && !hidden.has('throne')) {
    for (const edge of neighbors.get(target)!) {
      if (!political(edge)) continue
      const next = other(edge, target)
      result.paths.set(edge, 1)
      if (!result.hops.has(next)) result.hops.set(next, 1)
    }
  }
  return { ...family, ...result }
}
