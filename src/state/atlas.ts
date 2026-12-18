import { createStore } from 'zustand/vanilla'
import { validYear } from '../domain/calendar'
import { areasAt, type Selection } from '../domain/history'
import { clamp, type Atlas } from '../domain/types'

import type { Detail, Layers } from '../engine/types'
export type { Detail } from '../engine/types'

const defaults: Layers = {
  政权疆域: true,
  都城: false,
  城邑: false,
  河流湖泊: false,
  周边标注: false,
  地形晕渲: false,
}
export type Layer = keyof typeof defaults
export type Pair = [Selection, Selection]
export type Comparison = { sides: Pair; split: number; overlay: boolean }
const yearOr = (s: string | null, fallback: number) => (validYear(Number(s)) ? Number(s) : fallback)
function selection(atlas: Atlas, y: number, key: string | null): Selection {
  const choices = areasAt(atlas, y)
  return { y, key: (choices.find((a) => a.key === key) ?? choices[0]).key }
}
export function parseLocation(atlas: Atlas, params: URLSearchParams) {
  const year = yearOr(params.get('year'), 240)
  const split = Number(params.get('split') ?? 50)
  const side = (name: string, fallback: number) =>
    selection(atlas, yearOr(params.get(name), fallback), params.get(name + 'Key'))
  const sides: Pair = [side('left', -100), side('right', 741)]
  return {
    year,
    comparing: params.get('compare') === '1',
    comparison: {
      sides,
      split: Number.isFinite(split) ? clamp(split, 0, 100) : 50,
      overlay: params.get('mode') === 'overlay',
    },
  }
}
type State = ReturnType<typeof parseLocation> & {
  layers: typeof defaults
  detail: Detail | null
  playing: boolean
  speed: number
}
export function createAtlasStore(atlas: Atlas, params: URLSearchParams) {
  const initial: State = {
    ...parseLocation(atlas, params),
    layers: defaults,
    detail: null,
    playing: false,
    speed: 1,
  }
  const store = createStore<State>(() => initial)
  function go(year: number, auto = false, detail: Detail | null = null) {
    if (validYear(year)) store.setState({ year, detail, playing: auto && year < 1949 })
  }
  function compare(change: Partial<Comparison>) {
    store.setState(({ comparison }) => ({ comparison: { ...comparison, ...change } }))
  }
  function setSide(i: 0 | 1, y: number, key: string) {
    if (!validYear(y)) return
    const sides: Pair = [...store.getState().comparison.sides]
    sides[i] = selection(atlas, y, key)
    compare({ sides })
  }
  function toggleLayer(key: Layer) {
    store.setState(({ layers }) => ({ layers: { ...layers, [key]: !layers[key] }, detail: null }))
  }
  function play() {
    const { year, playing } = store.getState()
    store.setState({ playing: !playing, detail: null, year: year === 1949 ? -2070 : year })
  }
  return Object.assign(store, { go, compare, setSide, toggleLayer, play })
}
export type AtlasStore = ReturnType<typeof createAtlasStore>

export function writeLocation(url: URL, { year, comparing, comparison }: State) {
  const p = url.searchParams
  p.set('year', String(year))
  for (const k of ['compare', 'left', 'right', 'leftKey', 'rightKey', 'mode', 'split']) p.delete(k)
  if (comparing) {
    p.set('compare', '1')
    comparison.sides.forEach((s, i) => {
      const key = i ? 'right' : 'left'
      p.set(key, String(s.y))
      p.set(key + 'Key', s.key)
    })
    if (comparison.overlay) p.set('mode', 'overlay')
    if (comparison.split !== 50) p.set('split', String(Math.round(comparison.split)))
  }
  return url
}
export function syncLocation(store: AtlasStore, atlas: Atlas) {
  if (location.protocol === 'file:') return
  let timer: number | undefined
  function restore() {
    store.setState({
      ...parseLocation(atlas, new URLSearchParams(location.search)),
      detail: null,
      playing: false,
    })
    clearTimeout(timer)
  }
  const unsubscribe = store.subscribe((next, prev) => {
    if (next.year === prev.year && next.comparison === prev.comparison && next.comparing === prev.comparing)
      return
    clearTimeout(timer)
    timer = window.setTimeout(
      () => history.replaceState(null, '', writeLocation(new URL(location.href), store.getState())),
      150,
    )
  })
  window.addEventListener('popstate', restore)
  return () => {
    unsubscribe()
    clearTimeout(timer)
    window.removeEventListener('popstate', restore)
  }
}
