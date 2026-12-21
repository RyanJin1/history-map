import type { Area } from './history'
import type { Atlas, Phase, City } from './types'
import { contains } from './geometry'
// The atlas assigns capitals by year and has two editorial tiers. Within
// those groups favour well-known centres and avoid clusters of nearby labels.
const featuredPlaces: Record<string, string> = {
  sanguo: '洛阳 成都 建业 长安 汉中 江陵 襄阳 许昌 武昌 永安 邺城 合肥 番禺 建宁 吴郡 阆中',
  xihan: '长安 洛阳 敦煌 成都 临淄 番禺 武威',
  donghan: '洛阳 长安 许 成都 襄阳 邺 宛 番禺',
  tang: '长安 东都洛阳 扬州 益州 广州 幽州 凉州 沙州',
  beisong: '东京 西京 杭州 成都 江宁 泉州 广州',
  nansong: '临安 建康 襄阳 成都 泉州 广州 鄂州',
  yuan: '大都 上都 杭州 泉州 成都 哈拉和林 广州',
  ming: '顺天府 应天府 苏州 杭州 成都 广州 西安 武昌',
  qing: '京师 盛京 江宁 广州 西安 成都 拉萨 伊犁',
  roc: '南京 北平 上海 武汉 重庆 广州 西安 沈阳',
  prc: '北京 上海 广州 武汉 西安 重庆 沈阳',
}
export function representativeCities(area: Area, phase: Phase, atlas: Atlas, cities: City[]) {
  const key = phase.key,
    priority = featuredPlaces[key]?.split(' ') || []
  let candidates = cities
  if (key === 'prc') {
    // The final stage supplies only Beijing. Reuse existing coordinates,
    // without carrying over titles and capital flags from the previous era.
    const extra = atlas.cities.filter((c) => c.key === 'roc' && priority.includes(c.name))
    candidates = cities.concat(
      extra.map(({ name, xy }) => ({ name, xy, tier: 1, key: 'prc', info: '', now: '' })),
    )
  }
  const [west, south, east, north] = area.poly.bounds
  const span = Math.hypot((east - west) * 0.876, north - south)
  const valid = candidates.filter(
    (c) => contains(area.poly, c.xy) && !['赤壁', '崖山', '土木堡'].includes(c.name),
  )

  const chosen: City[] = []
  const distance = (a: City, b: City) => Math.hypot((a.xy[0] - b.xy[0]) * 0.876, a.xy[1] - b.xy[1])
  while (valid.length && chosen.length < 8) {
    let winner = -1,
      best = -Infinity
    valid.forEach((c, i) => {
      const rank = priority.indexOf(c.name)
      const nearest = chosen.reduce((d, v) => Math.min(d, distance(c, v)), span)
      if (
        chosen.some((v) => v.name === c.name) ||
        nearest < 0.04 ||
        (!c.capital && nearest < span * (rank < 0 ? 0.044 : 0.028))
      )
        return
      const weight =
        (c.capital ? 100 : 0) +
        (rank < 0 ? 0 : 13 - rank * 0.65) +
        (c.tier === 1 ? 6 : 0) +
        Math.min(1, (nearest / span) * 3) * 6
      if (weight > best) {
        winner = i
        best = weight
      }
    })
    if (winner < 0) break
    chosen.push(valid.splice(winner, 1)[0])
  }
  return chosen
}
