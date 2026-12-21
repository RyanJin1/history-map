import { expect, it } from 'vitest'
import { periodAt } from '../domain/calendar'
import { fitMap, projection, unproject, zoomAt } from './camera'
import { nextLabel, rotate } from './reliefInteraction'
import { terrainSample } from './terrain'
import type { Camera, MapLayout } from './types'

const layout: MapLayout = {
  width: 1360,
  height: 830,
  ratio: 2,
  bottom: 650,
  cardRight: 300,
  cardBottom: 400,
  compareTop: 100,
  compareBottom: 670,
}

it.each([layout, { ...layout, width: 375, height: 812 }])(
  '在 $width 像素宽的地图上缩放时鼠标下的经纬度不变',
  (size) => {
    const era = periodAt(240)
    const view: Camera = { x: 109, y: era.y, z: 1, sx: 1, sy: 1, ox: 0, oy: 0 }
    fitMap(view, era, size)
    const { X, Y } = projection(view)
    const px = X(104),
      py = Y(30)
    for (const [factor, zoom] of [
      [1.32, 1.32],
      [100, 10],
      [0.001, 0.65],
    ]) {
      zoomAt(view, factor, px, py)
      fitMap(view, era, size)
      expect(view.z).toBeCloseTo(zoom)
      expect(X(104)).toBeCloseTo(px)
      expect(Y(30)).toBeCloseTo(py)
      const [lon, lat] = unproject(view, px, py)
      expect(lon).toBeCloseTo(104)
      expect(lat).toBeCloseTo(30)
    }
  },
)

it('立体视角限制在可见角度，键盘选择可双向循环', () => {
  expect(rotate(0, 0.9, 500, -500)).toEqual({ yaw: 0.63, pitch: 0.42 })
  expect(rotate(0, 0.9, -500, 500)).toEqual({ yaw: -0.63, pitch: 1.13 })
  expect(nextLabel(0, -1, 1)).toBe(-1)
  expect(nextLabel(3, -1, -1)).toBe(2)
  expect(nextLabel(3, 0, -1)).toBe(2)
  expect(nextLabel(3, 2, 1)).toBe(0)
})

it('高程采样还原山脊对应的地面像素，并排除透明区域和越界坐标', () => {
  const grid = {
    surface: { width: 2, height: 2 },
    ratio: 2,
    rows: Uint16Array.of(0, 2, 1, 0),
    altitudes: Int16Array.of(30, 50, 75, 1234),
    inv: { transformPoint: ({ x, y }: { x: number; y: number }) => ({ x: 100 + x, y: 35 - y }) },
  }
  expect(terrainSample(grid, 0.6, 0.2)).toEqual({ x: 0.6, y: 0.2, lon: 100.75, lat: 34.25, height: 1234 })
  expect(terrainSample(grid, 0, 0)).toBeNull()
  expect(terrainSample(grid, 1, 0)).toBeNull()
  expect(terrainSample(grid, -0.1, 0.6)).toBeNull()
  expect(terrainSample(null, 0.6, 0.2)).toBeNull()
})
