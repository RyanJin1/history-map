import { useLayoutEffect, useRef, useState } from 'react'
import { loadTexture, requestElevation } from '../data/elevation'
import type { City } from '../domain/types'
import type { historicalStats } from '../domain/statistics'
import { animateRelief } from '../engine/reliefAnimation'
import { interact } from '../engine/reliefInteraction'
import type { ReliefBase, ReliefMode, ReliefState } from '../engine/reliefTypes'
import type { TerrainSample } from '../engine/terrain'

type Readout = {
  mode: ReliefMode
  hot: number
  sample: TerrainSample | null
  failed: boolean
  ready: boolean
  limit: number
}
function attach(
  plot: HTMLCanvasElement,
  base: ReliefBase,
  year: number,
  places: City[],
  records: ReturnType<typeof historicalStats>,
  notify: (value: Readout) => void,
  close: () => void,
) {
  const box = plot.getBoundingClientRect(),
    parent = plot.closest('main')!.getBoundingClientRect()
  const limit = plot.clientHeight < 180 ? 4 : plot.clientWidth < 500 ? 6 : 8
  const state: ReliefState = {
    year,
    plot,
    area: base.area,
    waterways: base.waterways,
    dpr: base.dpr,
    records,
    places: places.slice(0, limit),
    origin: { sy: base.sy, x: base.x + parent.left - box.left, y: base.y + parent.top - box.top },
    mode: 'history',
    hot: -1,
    yaw: -0.23,
    pitch: 0.87,
    w: 0,
    h: 0,
    heights: [0, 0],
    points: [],
    hitRadius: 0,
    terrain: null,
    sample: null,
    dragging: false,
  }
  let disposed = false,
    failed = false,
    loadId = 0
  const animation = animateRelief(state)
  const observer = new ResizeObserver(animation.schedule)
  observer.observe(plot)
  let last: Readout | undefined
  function refresh() {
    if (disposed) return
    const { mode, hot, sample } = state
    const ready = !!state.grid
    if (
      !last ||
      last.mode !== mode ||
      last.hot !== hot ||
      last.sample !== sample ||
      last.failed !== failed ||
      last.ready !== ready
    ) {
      last = { mode, hot, sample, failed, ready, limit }
      notify(last)
    }
    animation.schedule()
  }
  const input = interact(state, refresh, close)
  loadTexture().then(
    (img) => {
      if (disposed) return
      state.terrainSheet = img
      state.terrain = null
      animation.schedule()
    },
    () => {
      /* The outline and elevation grid work without the shaded texture. */
    },
  )
  refresh()
  return {
    input,
    select(mode: ReliefMode) {
      if (mode === state.mode && !failed) return
      const id = ++loadId
      state.mode = mode
      state.points = []
      failed = false
      input.reset()
      animation.switchTab()
      if (mode === 'terrain' && !state.grid) {
        requestElevation().then(
          (grid) => {
            if (!disposed && id === loadId) {
              state.grid = grid
              refresh()
            }
          },
          () => {
            if (!disposed && id === loadId) {
              failed = true
              refresh()
            }
          },
        )
      }
    },
    destroy() {
      disposed = true
      animation.destroy()
      observer.disconnect()
    },
  }
}
export function useRelief(
  base: ReliefBase,
  year: number,
  places: City[],
  records: ReturnType<typeof historicalStats>,
  close: () => void,
) {
  const plot = useRef<HTMLCanvasElement>(null)
  const controller = useRef<ReturnType<typeof attach> | null>(null)
  const dismiss = useRef(close)
  const [reading, setReading] = useState<Readout>({
    mode: 'history',
    hot: -1,
    sample: null,
    failed: false,
    ready: false,
    limit: 8,
  })
  useLayoutEffect(() => {
    dismiss.current = close
  }, [close])
  useLayoutEffect(() => {
    const control = attach(plot.current!, base, year, places, records, setReading, () => dismiss.current())
    controller.current = control
    return () => {
      control.destroy()
      controller.current = null
    }
  }, [base, year, places, records])
  return { plot, reading, controller }
}
