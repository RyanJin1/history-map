import type { City } from '../domain/types'
import type { historicalStats } from '../domain/statistics'
import type { ElevationGrid } from '../data/elevation'
import type { TerrainSample, TerrainSurface } from './terrain'
import type { Waterways } from './coast'
import type { Region } from './types'

export type ReliefMode = 'history' | 'terrain' | 'cities'
export type CityLabel = {
  city: City
  x: number
  y: number
  top: number
  left: number
  height: number
  width: number
  cx: number
  cy: number
}
export type ReliefBase = { area: Region; waterways: Waterways; sy: number; x: number; y: number; dpr: number }
export type ReliefState = {
  plot: HTMLCanvasElement
  area: Region
  year: number
  places: City[]
  records: ReturnType<typeof historicalStats>
  mode: ReliefMode
  hot: number
  yaw: number
  pitch: number
  dragging: boolean
  origin: { x: number; y: number; sy: number }
  w: number
  h: number
  dpr: number
  heights: number[]
  hitRadius: number
  points: ({ x: number; y: number; top: number } | CityLabel)[]
  terrainSheet?: HTMLImageElement
  waterways: Waterways
  grid?: ElevationGrid
  terrain: TerrainSurface | null
  sample: TerrainSample | null
}
