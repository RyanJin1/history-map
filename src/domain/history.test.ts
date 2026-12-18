import { expect, it } from 'vitest'
import { eras, yearFor, position, validYear, fromIndex, yearIndex, periodAt } from './calendar'
import { polityKey } from './polity'
import { historicalStats, nearest } from './statistics'
import { contains, measureTerritory } from './geometry'
import type { Shape } from './types'

it('所有年份都能在分段时间轴上往返，公元前后无零年', () => {
  const edges = eras.map((e) => e.i / (eras.length - 1))
  for (let y = -2070; y <= 1949; y++) {
    if (!y) continue
    expect(yearFor(edges, position(edges, y))).toBe(y)
  }
  expect(validYear(0)).toBe(false)
  expect(fromIndex(yearIndex(-1) + 1)).toBe(1)
  expect(periodAt(1949).name).toBe('新中国')
})
it('区分复用简称的政权', () => {
  expect(polityKey('晋', '春秋')).toBe('晋国')
  expect(polityKey('晋', '三国')).toBe('西晋')
  expect(polityKey('晋', '五代十国')).toBe('河东晋')
})
it('时间相同距离取较早记录，人口和兵力独立选择', () => {
  expect(nearest([{ year: 3 }, { year: -2 }], 1)?.year).toBe(-2)
  expect(historicalStats('蜀汉', 240).map((r) => r.source && r.value)).toEqual([940000, 102000])
  expect(historicalStats('明', 1578).map((r) => r.source && r.year)).toEqual([1578, 1392])
  expect(historicalStats(null, 240).map((r) => r.text)).toEqual(['未收录', '未收录'])
})
const box = (w: number, s: number, e: number, n: number): Shape => ({
  bounds: [w, s, e, n],
  rings: [[w, n, e, n, e, s, w, s]],
})
it('边界相接的地区没有重叠，交集与顺序无关', () => {
  const a = box(0, 0, 2, 2),
    b = box(2, 0, 4, 2),
    c = box(1, 1, 3, 4)
  expect(measureTerritory(a, b)).toBe(0)
  expect(measureTerritory(a, c)).toBeCloseTo(measureTerritory(c, a), 6)
  expect(measureTerritory(a, c)).toBeCloseTo(measureTerritory(box(1, 1, 2, 2)), 6)
})
it('内洞不计入面积或都城归属', () => {
  const outer = box(0, 0, 4, 4),
    hole = box(1, 1, 3, 3)
  const shape = { ...outer, rings: [...outer.rings, ...hole.rings] }
  expect(contains(shape, [2, 2])).toBe(false)
  expect(contains(shape, [0.5, 2])).toBe(true)
  expect(measureTerritory(shape, hole)).toBe(0)
  expect(measureTerritory(shape)).toBeCloseTo(measureTerritory(outer) - measureTerritory(hole), 4)
})
