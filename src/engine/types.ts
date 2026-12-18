import type { Area, Side } from '../domain/history'
import type { City, Phase, Point } from '../domain/types'
import type { Era } from '../domain/calendar'

export type Layers = Record<'政权疆域' | '都城' | '城邑' | '河流湖泊' | '周边标注' | '地形晕渲', boolean>
export type Detail = { id: number } | { title: string; lines: string[]; xy: Point; center?: boolean }
export type PairScene = { sides: [Side, Side]; overlay: boolean; split: number }
export type Scene = {
  year: number
  era: Era
  phase: Phase
  areas: Area[]
  cities: City[]
  folded: boolean
  comparison: PairScene | null
  layers: Layers
  detail: Detail | null
}
export type MapEvents = {
  onSelect: (id: number) => void
  onCity: (city: City) => void
  onHover: (id: number | null) => void
  clearPopup: () => void
}
export interface Engine {
  update(scene: Scene): void
  destroy(): void
  resize(): void
  home(): void
  zoom(factor: number): void
  previewSplit(value: number): void
  preview(id: number | null): void
  setScrubbing(on: boolean): void
}
