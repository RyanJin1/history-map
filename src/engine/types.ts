import type { ReliefBase } from './reliefTypes'
import type { Area, Side } from '../domain/history'
import type { City, Phase, Point } from '../domain/types'
import type { Era } from '../domain/calendar'

export type Layers = Record<'政权疆域' | '都城' | '城邑' | '河流湖泊' | '周边标注' | '地形晕渲', boolean>
export type Detail = { id: number } | { title: string; lines: string[]; xy: Point; center?: boolean }
export type PairScene = { sides: [Side, Side]; overlay: boolean; split: number; picking: boolean }
export type Scene = {
  year: number
  era: Era
  phase: Phase
  areas: Area[]
  cities: City[]
  folded: boolean
  picking: boolean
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
  gestures: Gestures
  update(scene: Scene): void
  destroy(): void
  resize(): void
  home(): void
  zoom(factor: number): void
  previewSplit(value: number): void
  preview(id: number | null): void
  setScrubbing(on: boolean): void
}
export type Region = Area & { path: Path2D }

export type Camera = { x: number; y: number; z: number; ox: number; oy: number; sx: number; sy: number }
export type Projection = { view: Camera; X: (lon: number) => number; Y: (lat: number) => number }
export type Size = { width: number; height: number; ratio: number }
export type MapLayout = Size & {
  bottom: number
  cardRight: number
  cardBottom: number
  compareTop: number
  compareBottom: number
}
export type MapControls = {
  zoom: number
  scaleWidth: number
  kilometres: number
  handle: number
  dividerHeight: number
}
export type Focus =
  | { kind: 'area'; base: ReliefBase; rail: number }
  | { kind: 'place'; title: string; lines: string[]; x: number; y: number; width: number; bottom: number }
export type Canvases = {
  canvas: HTMLCanvasElement
  glow: HTMLCanvasElement
  preview: HTMLCanvasElement
  aura: HTMLCanvasElement
}
export type OverlayBox = { x: number; y: number; width: number; height: number }
export type MapHost = {
  measure: () => MapLayout
  onControls: (controls: MapControls) => void
  onFocus: (focus: Focus | null) => void
  showGlow: (on: boolean) => void
  showPreview: (bounds: OverlayBox | null) => void
  showAura: (bounds: OverlayBox | null) => void
  cursor: (pointer: boolean) => void
}

export type Gestures = {
  leave: () => void
  hover: (x: number, y: number) => void
  select: (x: number, y: number) => void
  pan: (dx: number, dy: number) => void
  zoom: (factor: number, x: number, y: number) => void
}
