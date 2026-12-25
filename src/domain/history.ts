import { periodAt, fromIndex, yearIndex } from './calendar'
import { mapPalette, polityColors } from './colors'
import { polityKey } from './polity'
import { periodEmblem, polityEmblem } from './emblems'
import type { Atlas, City, Phase } from './types'
import { historicalStats } from './statistics'
import { contains } from './geometry'

export const phaseAt = (atlas: Atlas, y: number) =>
  atlas.phases.findLast((p) => y >= p.year) ?? atlas.phases[0]
export function areasAt(atlas: Atlas, year: number, phase = phaseAt(atlas, year), era = periodAt(year)) {
  return phase.areas.map(([id, role]) => {
    const poly = atlas.polys[id],
      original = poly.name
    let name = original,
      center = poly.center
    if (era.name === '三国') {
      name = { 魏: '曹魏', 吴: '孙吴' }[name] || name
      center =
        ({ 魏: [113.84, 37.95], 吴: [114.98, 26.61], 蜀汉: [104.42, 27.84] }[original] as [number, number]) ||
        center
    }
    if (year === 1949) name = '中华人民共和国'
    const key = polityKey(name, era.name)
    // Dependencies without an independent colour use the period's hue and a dashed edge.
    const edge = polityColors[key] || polityColors[periodEmblem(year)]
    return { id, key, poly, role, name, center, ...mapPalette(edge) }
  })
}
function citiesAt(atlas: Atlas, phase: Phase) {
  return atlas.cities.filter((c) => c.key === phase.key && (!c.stage || phase.year === c.stage))
}
function isCapital(c: City, at: number) {
  if (!c.capital) return false
  const keys: Record<string, string[]> = {
    sanguo: ['洛阳', at >= 221 && at < 263 ? '成都' : '', at < 229 || at === 265 ? '武昌' : '建业'],
    donghan: [at < 190 ? '洛阳' : at < 196 ? '长安' : '许'],
    xijin: [at < 311 ? '洛阳' : '长安', at >= 304 ? '成都' : ''],
    tang: [at >= 690 && at < 705 ? '东都洛阳' : '长安'],
    ming: [at < 1421 ? '应天府' : '顺天府', at >= 1636 ? '沈阳' : ''],
    roc: [at < 1928 ? '北平' : at >= 1938 && at < 1946 ? '重庆' : '南京'],
    nansong: ['临安', at < 1153 ? '会宁府' : at < 1214 ? '中都' : at < 1234 ? '汴京' : ''],
    nanbei: ['建康', at < 494 ? '平城' : at < 534 ? '洛阳' : '长安', at >= 534 && at < 577 ? '邺' : ''],
    sui: ['大兴', at >= 605 ? '东都洛阳' : ''],
    zhanguo: [
      at < -383 ? '雍城' : at < -350 ? '栎阳' : '咸阳',
      '邯郸',
      '临淄',
      '蓟城',
      at < -361 ? '安邑' : '大梁',
      at < -375 ? '阳翟' : '新郑',
      at < -278 ? '郢都' : at < -241 ? '陈郢' : '寿春',
    ],
  }
  return !keys[c.key] || keys[c.key].includes(c.name)
}

export type Area = ReturnType<typeof areasAt>[number]
export function historyStages(atlas: Atlas) {
  return atlas.phases.map((phase, i) => ({
    start: phase.year,
    end: fromIndex(yearIndex(atlas.phases[i + 1]?.year ?? 1950) - 1),
    areas: areasAt(atlas, phase.year, phase),
  }))
}

export function currentCities(atlas: Atlas, phase: Phase, year: number) {
  return citiesAt(atlas, phase)
    .filter((c) => (!c.start || year >= c.start) && (!c.end || year < c.end))
    .map((c) => ({ ...c, capital: isCapital(c, year) }))
    .sort((a, b) => Number(b.capital) - Number(a.capital) || (a.tier ?? 1) - (b.tier ?? 1))
}
export type Selection = { y: number; key: string }
export function compareSide(atlas: Atlas, { y, key }: Selection) {
  const stage = phaseAt(atlas, y),
    e = periodAt(y)
  const all = areasAt(atlas, y, stage, e)
  const area = all.find((a) => a.key === key) || all[0]
  const seats = currentCities(atlas, stage, y).filter((c) => c.capital && contains(area.poly, c.xy))
  return {
    y,
    key: area.key,
    e,
    stage,
    area,
    poly: area.poly,
    seats,
    name: polityEmblem(area.name, e.name) || area.name,
    population: historicalStats(area.role === 'protectorate' ? null : area.key, y)[0],
  }
}
export type Side = ReturnType<typeof compareSide>
