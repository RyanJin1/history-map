import { records } from '../data/records'
import { pretty, yearIndex } from './calendar'

type RecordEntry = {
  year: number
  value: number
  label: string
  note: string
  source: { title: string; url: string }
  households?: number | null
  date?: string | null
  qualifier?: string
}
type Series = { population?: RecordEntry[]; military?: RecordEntry[] }
const observations: Record<string, Series> = records

export function nearest<T extends { year: number }>(list: T[] | undefined, year: number) {
  const distance = (r: T) => Math.abs(yearIndex(r.year) - yearIndex(year))
  return list?.reduce<T | undefined>(
    (best, r) =>
      !best || distance(r) < distance(best) || (distance(r) === distance(best) && r.year < best.year)
        ? r
        : best,
    undefined,
  )
}
export function historicalStats(key: string | null, year: number) {
  const series = key ? observations[key] : undefined
  const pair = [nearest(series?.population, year), nearest(series?.military, year)]
  const max = Math.max(...pair.map((r) => r?.value || 0))
  return pair.map((r, i) => {
    if (!r) return { label: i ? '军队规模' : '人口', text: '未收录', height: 0, source: undefined }
    const unit = r.value >= 1e8 ? 1e8 : 1e4
    const short = Number((r.value / unit).toFixed(2)) + (unit === 1e8 ? '亿' : '万')
    const format = (n: string) =>
      (r.qualifier === '约' ? '约' : '') + n + (r.qualifier === '余' ? '余' : '') + '人'
    return {
      ...r,
      date: r.date || pretty(r.year),
      height: Math.sqrt(r.value / max),
      text: format(short),
      full: format(r.value.toLocaleString('zh-CN')),
    }
  })
}
