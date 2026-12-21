import { clamp } from '../domain/types'
import type { ReliefState } from './reliefTypes'
import { terrainSample } from './terrain'

export function pickLabel(state: ReliefState, x: number, y: number) {
  return state.points.findIndex((p) =>
    'left' in p
      ? Math.hypot(p.x - x, p.y - y) < 11 ||
        (x >= p.left - 2 && x <= p.left + p.width + 2 && y >= p.top - 2 && y <= p.top + p.height + 2)
      : Math.abs(p.x - x) < state.hitRadius && y >= p.top - 44 && y < p.y + 65,
  )
}
export function nextLabel(count: number, hot: number, direction: 1 | -1) {
  if (!count) return -1
  if (hot < 0) return direction === 1 ? 0 : count - 1
  return (hot + direction + count) % count
}
export function rotate(yaw: number, pitch: number, dx: number, dy: number) {
  return { yaw: clamp(yaw + dx * 0.004, -0.63, 0.63), pitch: clamp(pitch + dy * 0.004, 0.42, 1.13) }
}
export function interact(state: ReliefState, refresh: () => void, close: () => void) {
  let pinned = false
  let drag: { x: number; y: number; yaw: number; pitch: number } | null = null
  function clear() {
    state.sample = null
    state.hot = -1
    pinned = false
  }
  function cancel() {
    drag = null
    state.dragging = false
    state.terrain = null
    refresh()
  }
  function leave() {
    if (!drag && !pinned && (state.hot >= 0 || state.sample)) {
      clear()
      refresh()
    }
  }
  return {
    reset() {
      clear()
      cancel()
    },
    cancel,
    leave,
    down(x: number, y: number) {
      drag = { x, y, yaw: state.yaw, pitch: state.pitch }
    },
    move(x: number, y: number) {
      if (drag) {
        const dx = x - drag.x,
          dy = y - drag.y
        if (Math.hypot(dx, dy) >= 4 || state.dragging) {
          state.dragging = true
          state.terrain = null
          clear()
          Object.assign(state, rotate(drag.yaw, drag.pitch, dx, dy))
          refresh()
        }
        return 'grabbing'
      }
      if (state.mode === 'terrain') {
        const sample = terrainSample(state.terrain, x, y)
        if (!pinned && (sample || state.sample)) {
          state.sample = sample
          refresh()
        }
        return sample ? 'crosshair' : 'grab'
      }
      const i = pickLabel(state, x, y)
      if (!pinned && i !== state.hot) {
        state.hot = i
        refresh()
      }
      return i >= 0 ? 'pointer' : 'grab'
    },
    up(x: number, y: number) {
      if (!drag) return
      drag = null
      if (state.dragging) {
        cancel()
        return
      }
      if (state.mode === 'terrain') {
        const sample = terrainSample(state.terrain, x, y)
        const same =
          pinned &&
          sample &&
          state.sample &&
          Math.hypot(sample.x - state.sample.x, sample.y - state.sample.y) < 6
        state.sample = same ? null : sample
        pinned = !!state.sample
      } else {
        const i = pickLabel(state, x, y)
        if (i < 0 && state.mode === 'history') {
          close()
          return
        }
        pinned = i >= 0 && (!pinned || state.hot !== i)
        state.hot = pinned ? i : -1
      }
      refresh()
    },
    step(direction: 1 | -1) {
      pinned = false
      if (state.mode === 'terrain') {
        state.yaw = clamp(state.yaw + direction * 0.08, -0.63, 0.63)
        state.terrain = null
        state.sample = null
      } else {
        // Keyboard input can arrive before the first frame has built hit targets.
        const count =
          state.mode === 'cities'
            ? state.places.length
            : state.records.some((record) => record.source)
              ? state.records.length
              : 0
        state.hot = nextLabel(count, state.hot, direction)
      }
      refresh()
    },
  }
}
