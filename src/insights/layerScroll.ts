import { clamp } from '../domain/types'

// A short swipe should select one layer. Longer swipes use a wider stride
// so the trackpad's own momentum can slow down without skipping many layers.
export const settleMs = 160
const firstStep = 12
const stride = 96

type Input = Pick<WheelEvent, 'deltaMode' | 'deltaY' | 'timeStamp'>
export type LayerScroll = {
  time: number
  origin: number
  distance: number
  position: number
  index: number
}

export function advanceScroll(
  previous: LayerScroll | undefined,
  { deltaMode, deltaY, timeStamp }: Input,
  active: number,
  lastIndex: number,
): LayerScroll {
  const direction = -Math.sign(deltaY)
  const pixels = Math.abs(deltaY)
  const recent = previous && previous.index === active && timeStamp - previous.time < settleMs
  const continuing = recent && Math.sign(previous.distance) === direction

  // Line/page events and large single wheel ticks advance one layer.
  const tick = deltaMode !== 0 || pixels >= stride
  const origin = continuing && !tick ? previous.origin : active
  const distance = tick ? direction * (firstStep + stride / 2) : (continuing ? previous.distance : 0) - deltaY
  const travel = Math.abs(distance)
  const offset = travel < firstStep ? travel / (2 * firstStep) : 0.5 + (travel - firstStep) / stride
  const index = clamp(origin + direction * Math.round(offset), 0, lastIndex)
  let position = clamp(origin + direction * offset, 0, lastIndex)
  // A reversal must never pull the camera farther in the old direction.
  if (recent && !tick) {
    position = direction > 0 ? Math.max(position, previous.position) : Math.min(position, previous.position)
  }
  return { time: timeStamp, origin, distance, position, index }
}
