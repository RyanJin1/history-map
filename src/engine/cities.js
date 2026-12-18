import { clamp } from '../domain/types'
// The atlas assigns capitals by year and has two editorial tiers. Within
// those groups favour well-known centres and avoid clusters of nearby labels.
const featuredPlaces = {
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
export function representativeCities(area, { phase, atlas, cities, ctx }) {
  const key = phase.key,
    priority = featuredPlaces[key]?.split(' ') || []
  let candidates = cities
  if (key === 'prc') {
    // The final stage supplies only Beijing. Reuse existing coordinates,
    // without carrying over titles and capital flags from the previous era.
    const extra = atlas.cities.filter((c) => c.key === 'roc' && priority.includes(c.name))
    candidates = cities.concat(extra.map(({ name, xy }) => ({ name, xy, tier: 1 })))
  }
  const [west, south, east, north] = area.poly.bounds
  const span = Math.hypot((east - west) * 0.876, north - south)
  const path = area.path
  ctx.save()
  ctx.resetTransform()
  const valid = candidates.filter(
    (c) => ctx.isPointInPath(path, ...c.xy, 'evenodd') && !['赤壁', '崖山', '土木堡'].includes(c.name),
  )
  ctx.restore()
  const chosen = []
  const distance = (a, b) => Math.hypot((a.xy[0] - b.xy[0]) * 0.876, a.xy[1] - b.xy[1])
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

export function drawRepresentativeCities(c, state, project, alpha, compact) {
  const { w, h, places, area, hot } = state
  const size = compact ? 13 : 15,
    boxHeight = size + 12
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '600 ' + size + 'px -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif'
  const pins = places.map((city) => {
    const [x, y] = project(...city.xy)
    return { city, x, y, width: Math.ceil(c.measureText(city.name).width) + 18 + (city.capital ? 17 : 0) }
  })
  const placed = []
  for (const pin of pins) {
    const { x, y, width } = pin
    let best,
      score = Infinity
    for (const extra of [0, 24, 48, 80, 118]) {
      for (const [sx, sy] of [
        [0, -1],
        [1, -1],
        [-1, -1],
        [1, 0],
        [-1, 0],
        [0, 1],
        [1, 1],
        [-1, 1],
      ]) {
        const cx = clamp(x + sx * (width / 2 + 12 + extra), width / 2 + 2, w - width / 2 - 2)
        const cy = clamp(
          y + sy * (boxHeight / 2 + 16 + extra * 0.72),
          boxHeight / 2 + 2,
          h - boxHeight / 2 - 2,
        )
        const left = cx - width / 2,
          top = cy - boxHeight / 2
        if (
          placed.some(
            (p) => Math.abs(p.cx - cx) < (width + p.width) / 2 + 6 && Math.abs(p.cy - cy) < boxHeight + 5,
          )
        )
          continue
        if (pins.some((p) => Math.abs(p.x - cx) < width / 2 + 8 && Math.abs(p.y - cy) < boxHeight / 2 + 8))
          continue
        const cost = Math.hypot(cx - x, cy - y) + (sy === 1 ? 8 : 0)
        if (cost < score) {
          score = cost
          best = { ...pin, cx, cy, left, top, height: boxHeight }
        }
      }
      if (best) break
    }
    if (!best) break
    placed.push(best)
  }
  state.points = placed
  c.globalAlpha = alpha
  placed.forEach(({ x, y, cx, cy }, i) => {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(cx, cy)
    c.strokeStyle = hot === i ? '#fff' : area.ink + 'bd'
    c.lineWidth = hot === i ? 1.6 : 1
    c.stroke()
  })
  placed.forEach(({ city, x, y, cx, cy, left, top, width, height }, i) => {
    const selected = hot === i,
      ink = city.capital ? '#f0ce8a' : area.ink
    c.save()
    c.shadowColor = selected ? ink : area.edge
    c.shadowBlur = selected ? 15 : 6
    c.fillStyle = '#090c13'
    c.strokeStyle = selected ? '#fff' : ink
    c.lineWidth = 1.5
    c.beginPath()
    c.arc(x, y, selected || city.capital ? 6 : 4.4, 0, Math.PI * 2)
    c.fill()
    c.stroke()
    c.shadowBlur = 0
    c.fillStyle = ink
    c.beginPath()
    c.arc(x, y, city.capital ? 3 : 1.8, 0, Math.PI * 2)
    c.fill()
    c.beginPath()
    c.roundRect(left, top, width, height, 5)
    c.fillStyle = selected ? ink : '#080a10ed'
    c.fill()
    c.lineWidth = 1
    c.strokeStyle = selected ? '#fff' : ink + (city.capital ? 'b0' : '69')
    c.stroke()
    c.fillStyle = selected ? '#090a10' : city.capital ? ink : '#f3f3f4'
    if (city.capital) c.fillText('★', left + 15, cy)
    c.fillText(city.name, cx + (city.capital ? 8.5 : 0), cy + 0.5)
    c.restore()
  })
}
