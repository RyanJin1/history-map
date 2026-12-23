import { stackLayout, levelAt, closestLayer } from './stackLayout'
import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { addEarlyHistory } from '../data/early'
import type { Atlas, Shape } from '../domain/types'
import { valueAt, scaleTicks, scaleColor, keys, metrics } from './metrics'
import { aggregate } from './aggregate'
import { scan, cellAt } from './grid'
import { historyStages, between, trace, sampleLayers, years, landmarks, fullSpan, seatsIn } from './model'

const raw = readFileSync('assets/atlas.js', 'utf8')
const atlas: Atlas = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1))
addEarlyHistory(atlas)
const all = historyStages(atlas)

it('分期覆盖整个时间轴，跨公元时没有零年', () => {
  expect(all.reduce((n, s) => n + years(s), 0)).toBe(4019)
  expect(between(all, { start: -1, end: 1 }).reduce((n, s) => n + years(s), 0)).toBe(2)
  expect(years(all.at(-1)!)).toBe(1)
  expect(all.every((s) => years(s) > 0)).toBe(true)
})
it('相同归属跨分期合并，未知区间不产生更替，也不延长连续时间', () => {
  const a = all.find((s) => s.start === 220)!
  const b = all.find((s) => s.start === 280)!
  const events = [a, a, { areas: [] }, a, b].map(({ areas }, i) => ({ start: i + 1, end: i + 1, areas }))
  const history = trace(events, landmarks[0].xy)
  expect(history).toMatchObject({ longest: 2, covered: 4, changes: 1, distinct: 2 })
  expect(history.layers.map((l) => [l.start, l.end])).toEqual([
    [1, 2],
    [4, 4],
    [5, 5],
  ])
})
it('格网扫描保留内孔、离岛和正确的东西界', () => {
  const shape: Shape = {
    bounds: [100, 34, 105, 36],
    rings: [
      [100, 34, 102, 34, 102, 36, 100, 36],
      [100.5, 34.5, 101.5, 34.5, 101.5, 35.5, 100.5, 35.5],
      [104, 34, 105, 34, 105, 35, 104, 35],
    ],
  }
  const spans = scan(shape)
  const has = (n: number) => spans.some((from, i) => i % 2 === 0 && from <= n && n < spans[i + 1])
  expect(has(cellAt([100.2, 35]))).toBe(true)
  expect(has(cellAt([101, 35]))).toBe(false)
  expect(has(cellAt([104.5, 34.6]))).toBe(true)
  expect(has(cellAt([102.5, 35]))).toBe(false)
})
it('聚合按年份加权，边界不计入海岸，空缺不会引入更替', () => {
  const i = cellAt([110, 30])
  const spans = [Uint32Array.of(i, i + 10), Uint32Array.of(i + 8, i + 10)]
  const result = aggregate(
    [
      {
        start: -1,
        end: 1,
        areas: [
          [0, 1],
          [1, 2],
        ],
      },
      { start: 2, end: 4, areas: [[0, 1]] },
      { start: 5, end: 5, areas: [[1, 2]] },
      { start: 6, end: 6, areas: [[0, 2]] },
    ],
    spans,
  )
  expect(result.changes[i]).toBe(0)
  expect(result.changes[i + 9]).toBe(2)
  expect(result.coverage[i]).toBe(6)
  expect(result.border[i]).toBe(0)
  expect(result.border[i + 7]).toBe(2)
  expect(result.longest[i]).toBe(5)
  expect(result.dominance[i + 9]).toBe(5)
  expect(result.leaders[0].share).toBeCloseTo(0.8)
  expect(result.leaders[0].xy[0]).toBeCloseTo(110.4)
})
it('三国时期成都的归属与都城标记分开统计', () => {
  const range = { start: 220, end: 279 }
  const stages = between(all, range),
    xy = landmarks.find((l) => l.name === '成都')!.xy
  const history = trace(stages, xy)
  expect(history.layers.map((l) => l.area.key)).toContain('蜀汉')
  expect(seatsIn(atlas, range).find((s) => s.name === '成都')?.years).toBe(42)
  expect(sampleLayers(stages, xy, 'era', history.layers)).toMatchObject([{ year: 240 }])
})

it('时代切片保留中华民国和中华人民共和国的代表年份', () => {
  const xy = landmarks.find((l) => l.name === '洛阳')!.xy
  const layers = sampleLayers(all, xy, 'era', trace(all, xy).layers)
  expect(layers.every((l) => l.year !== 0 && l.year >= fullSpan.start && l.year <= fullSpan.end)).toBe(true)
  expect(layers.slice(-2)).toMatchObject([
    { year: 1912, area: { key: '中华民国' } },
    { year: 1949, area: { key: '中华人民共和国' } },
  ])
})

it('武汉的城市采样与该地点地层共用坐标，不会跳到邻近格网', () => {
  const city = landmarks.find((l) => l.name === '武汉')!
  const history = trace(all, city.xy)
  const blank = aggregate([], [])
  expect(history.covered).toBeGreaterThan(0)
  expect(valueAt(blank, [], 'changes', city, all)).toBe(history.changes)
  expect(valueAt(blank, [], 'longest', city, all)).toBe(history.longest)
})

it.each(keys)('%s 色阶随数值增加逐渐变深，最深处与空白底图可区分', (metric) => {
  const { colors } = metrics[metric]
  const brightness = (t: number) => {
    const [r, g, b] = scaleColor(colors, t)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  for (let i = 1; i <= 32; i++) expect(brightness(i / 32)).toBeLessThan(brightness((i - 1) / 32))
  expect(brightness(1)).toBeGreaterThan(30)
})
it('图例覆盖数值范围，短时段的刻度不重复', () => {
  expect(scaleTicks(0)).toEqual([0])
  expect(scaleTicks(1)).toEqual([0, 1])
  expect(scaleTicks(3)).toEqual([0, 1, 2, 3])
  expect(scaleTicks(67)).toEqual([0, 17, 34, 50, 67])
  expect(scaleTicks(3157)).toEqual([0, 1579, 3157])
})

it('堆叠保留全部归属段，厚度与年数成正比，聚焦时上下层互不穿插', () => {
  const layers = trace(all, landmarks[0].xy).layers
  const stack = stackLayout(layers, false)
  expect(stack).toHaveLength(layers.length)
  expect(stack.length).toBeGreaterThan(5)
  for (let i = 1; i < stack.length; i++) {
    expect(stack[i].depth / stack[0].depth).toBeCloseTo(years(layers[i]) / years(layers[0]))
    for (const focus of [0, i - 0.5, stack.length - 1]) {
      expect(levelAt(stack, i, focus) - levelAt(stack, i - 1, focus)).toBeGreaterThan(
        (stack[i].depth + stack[i - 1].depth) / 2,
      )
    }
  }
})
it('断档时定位到最近归属，跨公元无零年，单年取样不推算厚度', () => {
  const layers = [
    { start: -1, end: 1 },
    { start: 11, end: 11 },
  ]
  const stack = stackLayout(layers, false)
  expect(stack[0].depth).toBeCloseTo(stack[1].depth * 2)
  expect(closestLayer(layers, 9)).toBe(1)
  expect(closestLayer(layers, -1)).toBe(0)
  expect(stackLayout(layers, true).every((s) => s.depth === 0)).toBe(true)
})
