// Scale subdivisions give even short periods room on the slider.
const periods: [number, string, number, number, number, number][] = [
  [-2070, '夏', -2070, 112, 34.9, 6.7],
  [-1600, '商', -1250, 113.5, 35.5, 12],
  [-1046, '西周', -1000, 113.3, 36, 15],
  [-770, '春秋', -600, 113.5, 34.8, 17],
  [-475, '战国', -300, 113, 34, 22],
  [-221, '秦', -214, 111, 32, 28],
  [-202, '西汉', -60, 106, 34, 31],
  [25, '东汉', 105, 106, 34, 31],
  [220, '三国', 240, 110, 30.8, 27.2],
  [280, '西晋', 282, 110, 32, 28],
  [317, '东晋十六国', 376, 110, 33, 28],
  [420, '南北朝', 500, 110, 33, 29],
  [581, '隋', 609, 110, 33, 30],
  [618, '唐', 713, 102, 34, 34],
  [907, '五代十国', 943, 110, 33, 31],
  [960, '北宋', 1060, 109, 35, 32],
  [1127, '南宋', 1142, 109, 35, 32],
  [1279, '元', 1290, 106, 40, 49],
  [1368, '明', 1421, 111, 36, 42],
  [1644, '清', 1759, 108, 37, 45],
  [1912, '中华民国', 1912, 106, 37, 44],
  [1949, '新中国', 1949, 106, 36, 42],
]
export const eras = periods.map(([start, name, focus, x, y, h], i) => ({ start, name, focus, x, y, h, i }))
export const toYear = (y: number) => (y < 0 ? '前' + -y : y)
export const pretty = (y: number) => toYear(y) + '年'
export const yearName = (y: number) => (y < -841 ? '约' : '') + '公元' + pretty(y)
export const periodAt = (y: number) => eras.findLast((e) => y >= e.start) ?? eras[0]

export type Era = (typeof eras)[number]
export function range(e: Era) {
  if (e.start === 1949) return '1949年10月1日'
  return (e.start < -841 ? '约' : '') + toYear(e.start) + '—' + pretty(eras[e.i + 1].start)
}

export const validYear = (y: number) => Number.isInteger(y) && y !== 0 && y >= -2070 && y <= 1949
export const yearIndex = (y: number) => (y > 0 ? y - 1 : y)
export const fromIndex = (n: number) => (n >= 0 ? n + 1 : n)
export const lastEraYear = (e: Era) => (e.i === 21 ? 1949 : fromIndex(yearIndex(eras[e.i + 1].start) - 1))
export const compareDate = (y: number) => (y < -841 ? '约' : '') + pretty(y)
export const headingFor = (y: number) =>
  y >= 9 && y < 24
    ? '新朝'
    : y >= -206 && y < -202
      ? '楚汉之争'
      : y === 1949
        ? '新中国成立'
        : periodAt(y).name
export function position(edges: number[], y: number) {
  const i = periodAt(y).i
  if (i === 21) return 1
  const start = yearIndex(eras[i].start)
  return (
    edges[i] + ((edges[i + 1] - edges[i]) * (yearIndex(y) - start)) / (yearIndex(eras[i + 1].start) - start)
  )
}
export function yearFor(edges: number[], p: number) {
  const i = edges.findLastIndex((x) => x <= p)
  if (i >= 21) return 1949
  if (i < 0) return -2070
  const start = yearIndex(eras[i].start)
  return fromIndex(
    Math.round(start + ((p - edges[i]) / (edges[i + 1] - edges[i])) * (yearIndex(eras[i + 1].start) - start)),
  )
}
