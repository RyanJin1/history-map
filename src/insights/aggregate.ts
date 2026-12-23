import { yearIndex } from '../domain/calendar'
import { cells, columns, north, west, resolution, type Frame, type Analysis } from './grid'

// Each cell uses the last covering polygon, as in main-map hit testing.
export function aggregate(stages: Frame[], spans: Uint32Array[]): Analysis {
  const grid = () => new Uint16Array(cells)
  const changes = grid(),
    longest = grid(),
    coverage = grid(),
    dominance = grid(),
    border = grid(),
    run = grid()
  let prev = grid(),
    owner = grid()
  const weights = new Float64Array(65536),
    xs = new Float64Array(weights.length),
    ys = new Float64Array(weights.length)
  const leaders = stages.map(({ start, end, areas }) => {
    owner.fill(0)
    const duration = yearIndex(end) - yearIndex(start) + 1
    for (const [id, key] of areas) {
      const line = spans[id]
      for (let i = 0; i < line.length; i += 2) owner.fill(key, line[i], line[i + 1])
      weights[key] = xs[key] = ys[key] = 0
    }
    let sum = 0
    for (let row = 0; row < cells; row += columns) {
      const y = north - (row / columns + 0.5) / resolution,
        w = Math.cos((y * Math.PI) / 180)
      for (let i = row; i < row + columns; i++) {
        const k = owner[i]
        if (!k) continue
        sum += w
        weights[k] += w
        xs[k] += w * (i - row + 0.5)
        ys[k] += w * y
        coverage[i] += duration
        if (prev[i] && prev[i] !== k) changes[i]++
        run[i] = (prev[i] === k ? run[i] : 0) + duration
        longest[i] = Math.max(longest[i], run[i])
        // Look for a shared border within five grid steps. Stop at unknown land.
        for (const step of [-1, 1, -columns, columns]) {
          let j = i
          for (let n = 0; n < 5; n++) {
            j += step
            if (!owner[j]) break
            if (owner[j] !== k) {
              border[i] += duration
              break
            }
          }
          if (owner[j] && owner[j] !== k) break
        }
      }
    }
    const [id, k] = areas.reduce((a, b) => (weights[a[1]] >= weights[b[1]] ? a : b))
    if (weights[k]) for (let i = 0; i < cells; i++) if (owner[i] === k) dominance[i] += duration
    const temp = owner
    owner = prev
    prev = temp
    return {
      id,
      share: sum ? weights[k] / sum : 0,
      xy: [west + xs[k] / (weights[k] || 1) / resolution, ys[k] / (weights[k] || 1)] as [number, number],
    }
  })
  return { changes, longest, border, coverage, dominance, leaders }
}
