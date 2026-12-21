import { clamp } from '../domain/types'
import type { ReliefState } from './reliefTypes'
import { drawRelief } from './relief'
const easeLift = (t: number) => 1 - (1 - clamp(t, 0, 1)) ** 3
export function animateRelief(state: ReliefState) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const opened = performance.now()
  let frame = 0,
    disposed = false,
    switched = -Infinity
  function schedule() {
    if (!disposed && !frame) frame = requestAnimationFrame(tick)
  }
  function tick(now: number) {
    frame = 0
    const elapsed = motion.matches ? Infinity : now - opened
    const change = motion.matches ? 1 : clamp((now - switched) / 390, 0, 1)
    const transition = easeLift(change)
    state.heights = state.records.map(
      (r, i) => r.height * easeLift((elapsed - 295 - i * 68) / 490) * transition,
    )
    drawRelief(state, easeLift(elapsed / 580), easeLift((elapsed - 380) / 340) * transition)
    if (elapsed < 930 || change < 1) schedule()
  }
  motion.addEventListener('change', schedule)
  schedule()
  return {
    schedule,
    switchTab() {
      switched = performance.now()
      schedule()
    },
    destroy() {
      disposed = true
      cancelAnimationFrame(frame)
      motion.removeEventListener('change', schedule)
    },
  }
}
