import { expect, it } from 'vitest'
import { advanceScroll, settleMs, type LayerScroll } from './layerScroll'

function gesture(start = 10) {
  let previous: LayerScroll | undefined
  let timeStamp = 0
  return (deltaY: number, elapsed = 16, deltaMode = 0) => {
    timeStamp += elapsed
    previous = advanceScroll(previous, { deltaMode, deltaY, timeStamp }, previous?.index ?? start, 20)
    return previous
  }
}

it('连续慢滑即使超过 220 毫秒也能累计，细小位移会先推动镜头', () => {
  const move = gesture()
  expect(move(-0.5).position).toBeGreaterThan(10)
  for (let i = 0; i < 22; i++) expect(move(-0.5, 32).index).toBe(10)
  expect(move(-0.5, 32).index).toBe(11)
})

it('停顿后不继承上次手势，反向无需等待', () => {
  const move = gesture()
  expect(move(-10).index).toBe(10)
  expect(move(-5, settleMs + 1).index).toBe(10)
  expect(move(-8).index).toBe(11)
  const reverse = move(4)
  expect(move(4).position).toBeLessThanOrEqual(reverse.position)
  expect(move(4).index).toBe(10)
})

it('快速滑动可连续跨层，惯性尾段不会逐个事件跳层', () => {
  const move = gesture()
  for (let i = 0; i < 8; i++) move(-40, 8)
  expect(move(-3).index).toBe(14)
  expect(move(-1).index).toBe(14)
  expect(move(12).index).toBe(13)
})

it('按行、按页和大步长鼠标滚轮每次换一层，到达两端可以立即折返', () => {
  const move = gesture(19)
  expect(move(-120).index).toBe(20)
  expect(move(-120).position).toBe(20)
  expect(move(3, 10, 1).index).toBe(19)
  expect(move(1, 10, 2).index).toBe(18)
  const first = gesture(0)
  expect(first(72).position).toBe(0)
  expect(first(-12).index).toBe(1)
})
