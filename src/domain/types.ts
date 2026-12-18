export type Point = [number, number]
export type Shape = { rings: number[][]; bounds: [number, number, number, number] }
export type Polygon = Shape & { name: string; center: Point; area: number }
export type Phase = {
  year: number
  key: string
  desc: string
  areas: [number, string, string?][]
  neighbors: [string, number, number][]
}
export type City = {
  key: string
  name: string
  now: string
  xy: Point
  info: string
  capital?: boolean
  stage?: number
  start?: number
  end?: number
  tier?: number
}
export type Atlas = {
  phases: Phase[]
  polys: Polygon[]
  cities: City[]
  events: [number, string, string, number, number][]
  water: [string, number, number | null, number | null, number[][]][]
  labels: [string, number, number, number, string, number?, number?][]
}
export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(n, b))
export const modernPlace = (c: City) => (c.now && c.now !== c.name ? '今' + c.now : '')
