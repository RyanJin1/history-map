import { useState, useRef, type PointerEvent } from 'react'
import { pretty, fromIndex, yearIndex, toYear } from '../domain/calendar'
import { fullSpan, type Span, type Stage } from './model'
import styles from './Insights.module.css'
import type { Analysis } from './grid'

const presets: [string, number, number][] = [
  ['全部', -2070, 1949],
  ['先秦', -2070, -222],
  ['秦汉', -221, 219],
  ['魏晋南北朝', 220, 580],
  ['隋唐五代', 581, 959],
  ['宋元', 960, 1367],
  ['明清', 1368, 1911],
  ['近现代', 1912, 1949],
]
const first = yearIndex(fullSpan.start),
  last = yearIndex(fullSpan.end)
const percent = (year: number) => (100 * (yearIndex(year) - first)) / (last - first)

export function PeriodRange({
  span,
  change,
  all,
  stages,
  result,
}: {
  span: Span
  change: (s: Span) => void
  all: Stage[]
  stages: Stage[]
  result?: Analysis
}) {
  const [at, setAt] = useState<number>()
  const handle = useRef<keyof Span | null>(null)
  function move(k: keyof Span, y: number) {
    const next = k === 'start' ? Math.min(span.end, y) : Math.max(span.start, y)
    if (span[k] !== next) change({ ...span, [k]: next })
  }
  function pointer(e: PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    const index = Math.max(
      first,
      Math.min(last, Math.round(((e.clientX - rect.left) / rect.width) * (last - first)) + first),
    )
    const year = fromIndex(index)
    setAt(year)
    if (e.type === 'pointerdown') {
      if (e.button !== 0 || !e.isPrimary) return
      e.preventDefault()
      e.currentTarget.setPointerCapture(e.pointerId)
      handle.current = index <= (yearIndex(span.start) + yearIndex(span.end)) / 2 ? 'start' : 'end'
    }
    if (handle.current && e.currentTarget.hasPointerCapture(e.pointerId)) move(handle.current, year)
  }
  const counts = all.map((s) => new Set(s.areas.map((a) => a.key)).size)
  const max = Math.max(...counts)
  const start = percent(span.start),
    end = percent(span.end)
  const chart = all
    .map(
      (s, i) =>
        'V' +
        (43 - (counts[i] / max) * 39) +
        'H' +
        (i + 1 === all.length ? 1000 : percent(all[i + 1].start) * 10),
    )
    .join(' ')
  const path = 'M0 44' + chart + 'V44Z'
  const index = at === undefined ? -1 : all.findLastIndex((s) => s.start <= at)
  const local = at === undefined ? -1 : stages.findLastIndex((s) => s.start <= at)
  const leader = at !== undefined && at <= span.end ? result?.leaders[local] : undefined
  return (
    <section className={styles.range} aria-label="统计时段">
      <div className={styles.rangeHead}>
        <strong>
          {toYear(span.start)} — {pretty(span.end)}
        </strong>
        <div className={styles.presets}>
          {presets.map(([title, start, end]) => (
            <button
              key={title}
              aria-pressed={span.start === start && span.end === end}
              onClick={() => change({ start, end })}
            >
              {title}
            </button>
          ))}
        </div>
        <select
          aria-label="选择时段"
          value={presets.findIndex(([, a, b]) => a === span.start && b === span.end)}
          onChange={(e) => {
            const [, start, end] = presets[+e.target.value]
            change({ start, end })
          }}
        >
          <option disabled value="-1">
            自定义
          </option>
          {presets.map(([name], i) => (
            <option value={i} key={name}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <div
        className={styles.track}
        onPointerLeave={() => setAt(undefined)}
        onPointerDown={pointer}
        onPointerMove={pointer}
        onLostPointerCapture={() => {
          handle.current = null
        }}
      >
        <svg viewBox="0 0 1000 44" preserveAspectRatio="none" aria-label="各分期所列政权数">
          <defs>
            <linearGradient id="density" x2="0" y2="1">
              <stop stopColor="currentColor" stopOpacity=".66" />
              <stop offset="1" stopColor="currentColor" stopOpacity=".12" />
            </linearGradient>
            <clipPath id="selectedYears">
              <rect x={10 * start} width={Math.max(1, (end - start) * 10)} height={44} />
            </clipPath>
          </defs>
          <path d={path} fill="#30282b" stroke="#514245" strokeWidth=".7" />
          <path
            d={path}
            clipPath="url(#selectedYears)"
            fill="url(#density)"
            stroke="currentColor"
            strokeWidth="1"
          />
        </svg>
        <i className={styles.interval} style={{ left: start + '%', right: 100 - end + '%' }} />
        {(['start', 'end'] as const).map((k) => (
          <input
            key={k}
            type="range"
            min={first}
            max={last}
            value={yearIndex(span[k])}
            aria-label={k === 'start' ? '统计起年' : '统计止年'}
            aria-valuetext={pretty(span[k])}
            style={{ zIndex: k === 'start' && end > 97 ? 2 : 1 }}
            onChange={(e) => move(k, fromIndex(+e.target.value))}
          />
        ))}
        <div className={styles.ticks}>
          {[-2070, -1500, -1000, -500, 1, 500, 1000, 1500, 1949].map((y) => (
            <span key={y} style={{ left: percent(y) + '%' }}>
              {toYear(y)}
            </span>
          ))}
        </div>
        {index >= 0 && at !== undefined && (
          <div className={styles.stamp} style={{ left: 'clamp(85px,' + percent(at) + '%,100% - 85px)' }}>
            {pretty(at)} · {counts[index]} 个政权
            {leader && (
              <div>
                {stages[local].areas.find((a) => a.id === leader.id)?.key} · 约{' '}
                {Math.round(leader.share * 100)}%
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
