import { cellAt, type Analysis } from './grid'
import { seatKey, trace, landmarks, type Stage, type Metric, type Seat, type Site } from './model'
import type { icons } from '../features/icons'

// UI accents stay legible against charcoal. Only data marks use the light-to-dark scale.
export const metrics: Record<
  Metric,
  {
    label: string
    question: string
    reading: string
    describe: (n: number) => string
    icon: keyof typeof icons
    colors: string[]
    accent: string
    unit: string
  }
> = {
  changes: {
    label: '政权更替',
    question: '这里换过几次政权？',
    reading: '颜色越深，更替次数越多',
    describe: (n) => '政权更替 ' + n + ' 次',
    icon: 'changes',
    unit: '次',
    colors: ['#e1c2b1', '#d79882', '#c86a56', '#a43d40', '#741d32'],
    accent: '#e5a18a',
  },
  longest: {
    label: '连续统治',
    question: '同一政权最长统治了多少年？',
    reading: '颜色越深，连续统治时间越长',
    describe: (n) => '最长连续统治 ' + n + ' 年',
    icon: 'stable',
    unit: '年',
    colors: ['#c7dad0', '#8fc0b0', '#55a299', '#26776f', '#114b4e'],
    accent: '#8dcbbc',
  },
  capitals: {
    label: '建都年数',
    question: '这里当过多少年都城？',
    reading: '圆点越大、颜色越深，建都越久',
    describe: (n) => '累计建都 ' + n + ' 年',
    icon: 'palace',
    unit: '年',
    colors: ['#f5ddb0', '#eab872', '#d68a41', '#ac5729', '#80321e'],
    accent: '#efbf7a',
  },
  border: {
    label: '边境年数',
    question: '这里有多少年靠近政权边界？',
    reading: '颜色越深，处在边境的年数越多',
    describe: (n) => '靠近边界共 ' + n + ' 年',
    icon: 'border',
    unit: '年',
    colors: ['#dfc6ce', '#ce96a8', '#b96782', '#91375e', '#601f46'],
    accent: '#e5a1b4',
  },
  dominance: {
    label: '最大政权',
    question: '这里归属最大政权多少年？',
    reading: '颜色越深，归属年数越多',
    describe: (n) => '归属最大政权共 ' + n + ' 年',
    icon: 'overlap',
    unit: '年',
    colors: ['#e3ceab', '#d5ad74', '#bf844a', '#a15a31', '#763122'],
    accent: '#edbd86',
  },
  center: {
    label: '重心迁移',
    question: '最大政权的疆域重心如何移动？',
    reading: '线条由浅到深，时间由早到晚',
    describe: () => '',
    icon: 'center',
    unit: '',
    colors: ['#d8f4d9', '#a5dec7', '#6ebfae', '#3f9b92', '#257176'],
    accent: '#8ed6c2',
  },
}
export function scaleColor(colors: string[], ratio: number) {
  const f = Math.min(1, Math.max(0, ratio)) * (colors.length - 1)
  const i = Math.min(Math.floor(f), colors.length - 2)
  return [1, 3, 5].map((offset) => {
    const channel = (k: number) => parseInt(colors[k].slice(offset, offset + 2), 16)
    return Math.round(channel(i) + (channel(i + 1) - channel(i)) * (f - i))
  })
}
export function scaleTicks(max: number) {
  const count = max >= 1000 ? 2 : Math.min(4, max)
  return Array.from({ length: count + 1 }, (_, i) => Math.round((i * max) / (count || 1)))
}
export const keys = Object.keys(metrics) as Metric[]
// Reuse the exact city coordinate for the ranking, hover and layer detail.
// The raster cell containing it can fall on the other side of a boundary.
const histories = new WeakMap<Stage[], Map<string, ReturnType<typeof trace>>>()
export function valueAt(result: Analysis, seats: Seat[], metric: Metric, site: Site, stages: Stage[]) {
  if (metric === 'capitals') return seats.find((s) => seatKey(s.xy) === seatKey(site.xy))?.years
  if (metric === 'center') return
  if ((metric === 'changes' || metric === 'longest') && landmarks.some((l) => l.name === site.name)) {
    let cities = histories.get(stages)
    if (!cities) {
      cities = new Map()
      histories.set(stages, cities)
    }
    let history = cities.get(site.name)
    if (!history) {
      history = trace(stages, site.xy)
      cities.set(site.name, history)
    }
    return history.covered ? history[metric] : undefined
  }
  const i = cellAt(site.xy)
  return result.coverage[i] ? result[metric][i] : undefined
}
