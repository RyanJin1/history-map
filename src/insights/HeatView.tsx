import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { MapData } from '../data/loader'
import { clamp } from '../domain/types'
import { Icon } from '../features/ui'
import { bindGestures } from '../features/mapGestures'
import { cellAt, type Analysis } from './grid'
import {
  basePaths,
  drawHeat,
  homeFor,
  pick,
  projection,
  texture,
  zoomView,
  type View,
  type Hit,
} from './heat'
import { pretty } from '../domain/calendar'
import { metrics, valueAt, scaleTicks } from './metrics'
import { landmarks, type Stage, type Site, type Seat, type Metric } from './model'
import styles from './Insights.module.css'

function Legend({
  metric,
  max,
  stages,
  value,
}: {
  metric: Metric
  max: number
  stages: Stage[]
  value?: number
}) {
  const { colors, unit, reading } = metrics[metric]
  const trail = metric === 'center'
  const empty =
    metric === 'capitals'
      ? '此时段无都城记录'
      : metric === 'changes'
        ? '有记录的地点均未更换政权'
        : '有记录的地点均为 0 年'
  const positions = trail ? [0, max - 1] : scaleTicks(max)
  const limit = trail ? max - 1 : max
  return (
    <div className={styles.legend} role="group" aria-label="地图图例">
      <div className={styles.legendHead}>
        <strong>{max === 0 ? empty : !limit ? '仅有一个分期 · ' + pretty(stages[0].start) : reading}</strong>
        {!trail && metric !== 'capitals' && <span className={styles.missing}>无记录</span>}
      </div>
      {limit > 0 && (
        <>
          <div
            className={styles.ramp}
            style={{ background: 'linear-gradient(90deg,' + colors.join(',') + ')' }}
          >
            {value !== undefined && <i style={{ left: clamp((value / limit) * 100, 0, 100) + '%' }} />}
          </div>
          <div className={styles.scaleLabels}>
            {positions.map((n) => (
              <span key={n} style={{ left: (n / limit) * 100 + '%' }}>
                {trail ? (n === 0 ? '早 · ' : '晚 · ') + pretty(stages[n].start) : n + unit}
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

export function HeatView({
  data,
  result,
  metric,
  stages,
  seats,
  view,
  select,
  highlight,
}: {
  data: MapData
  result?: Analysis
  metric: Metric
  stages: Stage[]
  seats: Seat[]
  view: { current: View }
  highlight?: Site
  select: (site: Site, year?: number) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const controls = useRef<{ zoom: (f: number) => void; reset: () => void } | null>(null)
  const [hover, setHover] = useState<Hit>()
  const [message, setMessage] = useState('')
  const paths = useMemo(() => basePaths(data), [data])
  const layer = useMemo(() => result && texture(result, metric, seats), [result, metric, seats])
  const { describe, label } = metrics[metric]
  useLayoutEffect(() => {
    const node = canvas.current!
    let geometry: ReturnType<typeof drawHeat>,
      frame = 0
    function draw() {
      frame = 0
      geometry = drawHeat(node, view.current, paths, layer, metric, landmarks, seats, stages, result)
      if (highlight) {
        const [x, y] = geometry.at(highlight.xy)
        const ctx = node.getContext('2d')!
        ctx.save()
        ctx.strokeStyle = '#ffebbd'
        ctx.shadowColor = '#ffa15f'
        ctx.shadowBlur = 6
        ctx.lineWidth = 1.5
        for (const r of [6, 12]) {
          ctx.beginPath()
          ctx.arc(x, y, r, 0, Math.PI * 2)
          ctx.stroke()
        }
        ctx.restore()
      }
    }
    function schedule() {
      setHover(undefined)
      if (!frame) frame = requestAnimationFrame(draw)
    }
    draw()
    const measure = new ResizeObserver(schedule)
    measure.observe(node)
    function zoom(f: number, x = node.clientWidth / 2, y = node.clientHeight / 2) {
      view.current = zoomView(view.current, node.clientWidth, node.clientHeight, f, x, y)
      schedule()
    }
    controls.current = {
      zoom,
      reset() {
        view.current = homeFor(stages)
        schedule()
      },
    }
    const clear = () => {
      setHover(undefined)
      setMessage('')
    }
    const unbind = bindGestures(node, {
      zoom,
      leave: clear,
      pan(dx, dy) {
        const { sx, sy } = projection(node.clientWidth, node.clientHeight, view.current)
        const { lon, lat } = view.current
        view.current = {
          ...view.current,
          lon: clamp(lon - dx / sx, 58, 145),
          lat: clamp(lat + dy / sy, 15, 60),
        }
        schedule()
      },
      hover(x, y) {
        const hit = pick(geometry, x, y, 12)
        if (!result?.coverage[cellAt(hit.xy)] && !hit.label && hit.name === '选定地点') return clear()
        setMessage('')
        setHover(hit)
      },
      select(x, y) {
        const hit = pick(geometry, x, y, 16)
        if (!result) return
        if (!result.coverage[cellAt(hit.xy)] && !hit.label && hit.name === '选定地点') {
          setMessage('此处暂无分期记录')
          return
        }
        select(hit, hit.year)
      },
    })
    clear()
    return () => {
      measure.disconnect()
      unbind()
      cancelAnimationFrame(frame)
    }
  }, [layer, paths, metric, result, select, view, seats, stages, highlight])
  const point = hover ?? highlight
  const value = point && result && valueAt(result, seats, metric, point, stages)
  const marker =
    metric === 'center' && hover?.year !== undefined ? stages.findIndex((s) => s.start === hover.year) : value
  return (
    <>
      <canvas className={styles.canvas} aria-label={label + '地图'} ref={canvas} />
      <div className={styles.zoom}>
        <button aria-label="放大热力图" onClick={() => controls.current?.zoom(1.35)}>
          <Icon name="plus" />
        </button>
        <button aria-label="缩小热力图" onClick={() => controls.current?.zoom(1 / 1.35)}>
          <Icon name="minus" />
        </button>
        <button aria-label="热力图复位" onClick={() => controls.current?.reset()}>
          <Icon name="home" />
        </button>
      </div>
      {hover && result && (
        <div
          className={styles.tooltip}
          style={{
            left: clamp(hover.x + 16, 4, canvas.current!.clientWidth - 207),
            top: clamp(hover.y - 82, 2, canvas.current!.clientHeight - 83),
          }}
        >
          <strong>
            {hover.label ??
              (hover.name === '选定地点'
                ? hover.xy[0].toFixed(2) + '°E · ' + hover.xy[1].toFixed(2) + '°N'
                : hover.name)}
          </strong>
          <span>
            {value != null ? describe(value) : metric === 'capitals' ? '无都城标记' : '点击查看地层'}
          </span>
        </div>
      )}
      {message && (
        <div className={styles.toast} role="status">
          {message}
        </div>
      )}
      {layer && <Legend metric={metric} stages={stages} max={layer.max} value={marker} />}
    </>
  )
}
