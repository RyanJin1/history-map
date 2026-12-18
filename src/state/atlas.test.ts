import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { addEarlyHistory } from '../data/early'
import type { Atlas } from '../domain/types'
import { compareSide, areasAt, phaseAt } from '../domain/history'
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
  expect(b.getState().comparison.sides[0].y).toBe(-100)
  expect(b.getState().comparison.split).toBe(100)
  expect(b.getState().layers.地形晕渲).toBe(false)
  writeLocation(url, a.getState())
  expect(parseLocation(atlas, url.searchParams).comparison).toEqual(a.getState().comparison)
  a.setState({ comparing: false })
  writeLocation(url, a.getState())
  expect(url.search).toBe('?year=-1&variant=A')
  expect(url.hash).toBe('#map')
})
