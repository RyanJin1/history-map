import type { Point, Shape } from '../domain/types'
import type { Stage } from './model'

export const west = 57,
  north = 61,
  resolution = 10,
  columns = 890,
  rows = 470
export const cells = columns * rows
export function cellAt([x, y]: Point) {
  const col = Math.floor((x - west) * resolution),
    row = Math.floor((north - y) * resolution)
  return col < 0 || col >= columns || row < 0 || row >= rows ? -1 : row * columns + col
}
export type Frame = { start: number; end: number; areas: [number, number][] }
export function frames(stages: Stage[]): Frame[] {
  const keys = new Map<string, number>()
  return stages.map(({ start, end, areas }) => ({
    start,
    end,
    areas: areas.map(({ id, key }) => {
      if (!keys.has(key)) keys.set(key, keys.size + 1)
      return [id, keys.get(key)!]
    }),
  }))
}
export type Weight = { id: number; share: number; xy: Point }
export type Analysis = {
  changes: Uint16Array
  longest: Uint16Array
  border: Uint16Array
  dominance: Uint16Array
  coverage: Uint16Array
  leaders: Weight[]
}

// Scan-convert at build time. Every pair is a half-open interval of cell indices.
// Even-odd crossings handle holes and disjoint islands alike.
export function scan(poly: Shape) {
  const cuts = Array.from({ length: rows }, () => [] as number[])
  const rowOf = (y: number) => Math.max(0, Math.min(rows, Math.floor((north - y) * resolution + 0.5)))
  for (const ring of poly.rings) {
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const a = ring[i + 1],
        b = ring[j + 1]
      for (let row = rowOf(Math.max(a, b)); row < rowOf(Math.min(a, b)); row++) {
        const y = north - (row + 0.5) / resolution
        const x = ring[i] + ((ring[j] - ring[i]) * (y - a)) / (b - a)
        cuts[row].push(Math.min(columns, Math.max(0, Math.ceil((x - west) * resolution - 0.5))))
      }
    }
  }
  return cuts.flatMap((line, row) => line.sort((a, b) => a - b).map((x) => row * columns + x))
}
