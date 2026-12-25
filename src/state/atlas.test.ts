import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { addEarlyHistory } from '../data/early'
import { timelineStages } from '../domain/timeline'
import { periodAt, yearIndex } from '../domain/calendar'
import type { Atlas } from '../domain/types'
import { representativeCities } from '../domain/cities'
import { contains } from '../domain/geometry'
import { fitPair, projection } from '../engine/camera'
import { compareSide, areasAt, phaseAt, currentCities } from '../domain/history'
import { createAtlasStore, writeLocation, parseLocation } from './atlas'

const raw = readFileSync('assets/atlas.js', 'utf8')
const atlas: Atlas = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1))
addEarlyHistory(atlas)

it('所有阶段都可按年份查询，阶段标识和图形均可用', () => {
  for (const p of atlas.phases) {
    expect(phaseAt(atlas, p.year)).toBe(p)
    const areas = areasAt(atlas, p.year)
    expect(areas.length).toBeGreaterThan(0)
    for (const a of areas) {
      expect(a.key).toBeTruthy()
      expect(a.edge).toMatch(/^#[0-9a-f]{6}$/i)
      expect(a.poly.rings.length).toBeGreaterThan(0)
      expect(a.poly).not.toHaveProperty('path')
    }
  }
})
it('地图年、疆域阶段和史料记录独立', () => {
  const shu = compareSide(atlas, { y: 240, key: '蜀汉' })
  expect(shu.stage.year).toBeLessThanOrEqual(240)
  expect(shu.seats.map((c) => c.name)).toContain('成都')
  expect(shu.population.source && shu.population.year).toBe(263)
})
it('不同实例互不影响，对比链接往返保留主图、未知参数和锚点', () => {
  const url = new URL('http://localhost/?year=-1&compare=1&variant=A&left=0&right=741&split=150#map')
  const a = createAtlasStore(atlas, url.searchParams),
    b = createAtlasStore(atlas, url.searchParams)
  const right = a.getState().comparison.sides[1]
  a.setSide(0, 240, '蜀汉')
  a.toggleLayer('地形晕渲')
  a.compare({ overlay: true, split: 30 })
  expect(a.getState().comparison.sides[1]).toBe(right)
  expect(b.getState().comparison.sides[0].y).toBe(-1)
  expect(b.getState().year).toBe(741)
  expect(b.getState().comparison.split).toBe(100)
  expect(b.getState().layers.地形晕渲).toBe(false)
  writeLocation(url, a.getState())
  expect(parseLocation(atlas, url.searchParams).comparison).toEqual(a.getState().comparison)
  a.endComparison()
  writeLocation(url, a.getState())
  expect(url.search).toBe('?year=741&variant=A')
  expect(url.hash).toBe('#map')
})

it('代表城市在疆域内且不重复，1949 年不会沿用之前的都城标记', () => {
  for (const [year, name, capital] of [
    [240, '蜀汉', '成都'],
    [1949, '中华人民共和国', '北京'],
  ] as const) {
    const phase = phaseAt(atlas, year)
    const area = areasAt(atlas, year).find((a) => a.name === name)!
    const cities = representativeCities(area, phase, atlas, currentCities(atlas, phase, year))
    expect(cities.filter((c) => c.capital).map((c) => c.name)).toEqual([capital])
    expect(cities.every((c) => contains(area.poly, c.xy))).toBe(true)
    expect(new Set(cities.map((c) => c.name)).size).toBe(cities.length)
    expect(cities.map((c) => c.name)).toContain(year === 240 ? '汉中' : '上海')
  }
})

it('分屏适配包含双方疆域，交换顺序或窗口变化保留用户视角', () => {
  const sides = [compareSide(atlas, { y: -100, key: '西汉' }), compareSide(atlas, { y: 741, key: '唐' })]
  const view = { x: 0, y: 0, z: 2, sx: 1, sy: 1, ox: 0, oy: 0 }
  const layout = {
    width: 375,
    height: 812,
    ratio: 2,
    bottom: 0,
    cardRight: 0,
    cardBottom: 0,
    compareTop: 140,
    compareBottom: 600,
  }
  fitPair(view, sides, layout, true)
  const { X, Y } = projection(view)
  for (const {
    poly: {
      bounds: [w, s, e, n],
    },
  } of sides) {
    expect(X(w)).toBeGreaterThan(0)
    expect(X(e)).toBeLessThan(layout.width)
    expect(Y(n)).toBeGreaterThan(layout.compareTop)
    expect(Y(s)).toBeLessThan(layout.compareBottom)
  }
  const initial = { ...view }
  fitPair(view, sides.reverse(), layout, true)
  expect(view).toEqual(initial)
  view.z = 2
  view.x += 1
  fitPair(view, sides, { ...layout, width: 1200 }, false)
  expect(view).toMatchObject({ x: initial.x + 1, y: initial.y, z: 2 })
})

it('固定选中政权后主时间轴仅更新当前侧，交换后按新的当前年继续播放', () => {
  const store = createAtlasStore(atlas, new URLSearchParams('year=240'))
  store.go(240, false, { id: areasAt(atlas, 240).find((a) => a.key === '蜀汉')!.id })
  store.startComparison()
  const pin = store.getState().comparison.sides[0]
  expect(pin).toEqual({ y: 240, key: '蜀汉' })
  expect(store.getState().comparison.overlay).toBe(true)
  store.go(241, true)
  expect(store.getState().comparison.sides[1]).toEqual({ y: 241, key: '蜀汉' })
  store.go(713)
  const current = store.getState().comparison.sides[1]
  expect(current).toEqual({ y: 713, key: '唐' })
  expect(store.getState().comparison.sides[0]).toBe(pin)
  store.compare({ sides: [current, pin] })
  expect(store.getState().year).toBe(240)
  store.go(1949)
  store.play()
  expect(store.getState().comparison.sides).toEqual([current, { y: -2070, key: '夏' }])
  store.endComparison()
  expect(store.getState()).toMatchObject({ year: -2070, comparing: false, playing: false })
})

it('阶段标签与地图共用时间边界、势力名称和代表色，没有零年或阶段断档', () => {
  const stages = timelineStages(atlas)
  expect(stages).toHaveLength(atlas.phases.length)
  for (const [i, s] of stages.entries()) {
    expect(s.title.length).toBeGreaterThan(0)
    expect(s.title.length).toBeLessThanOrEqual(8)
    expect(s.era).toBe(periodAt(s.end))
    expect(s.number).toBe(stages[i - 1]?.era === s.era ? stages[i - 1].number + 1 : 1)
    if (stages[i + 1]?.era !== s.era) expect(s.number).toBe(s.count)
    expect(s.states).toEqual(
      areasAt(atlas, s.end)
        .filter((a) => a.role !== 'protectorate')
        .map(({ name, edge }) => ({ name, edge })),
    )
    expect(phaseAt(atlas, s.end).year).toBe(s.start)
    if (i) expect(yearIndex(s.start) - yearIndex(stages[i - 1].end)).toBe(1)
  }
  expect(stages.find((s) => s.start === -60)?.years).toBe('前60—8年')
  expect(stages.find((s) => s.start === 263)).toMatchObject({
    years: '263—264年',
    title: '魏灭蜀汉',
    number: 5,
    count: 6,
  })
  expect(stages.at(-1)?.years).toBe('1949年')
})
