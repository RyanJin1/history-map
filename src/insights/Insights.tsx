import { lazy, Suspense, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { MapData } from '../data/loader'
import { pretty } from '../domain/calendar'
import { Icon, css, Dialog } from '../features/ui'
import {
  historyStages,
  between,
  trace,
  fullSpan,
  landmarks,
  seatsIn,
  type Metric,
  type Site,
  type Stage,
  type Seat,
} from './model'
import { metrics, keys, valueAt } from './metrics'
import type { Analysis } from './grid'
import { HeatView } from './HeatView'
import { homeFor } from './heat'
import { useAnalysis } from './useAnalysis'
import { PeriodRange } from './PeriodRange'

import styles from './Insights.module.css'

const Layers = lazy(() => import('./Layers').then(({ Layers }) => ({ default: Layers })))
type Props = { data: MapData; year: number; close: () => void; jump: (year: number) => void }
function Samples({
  metric,
  result,
  seats,
  stages,
  select,
  mark,
}: {
  metric: Metric
  result: Analysis
  seats: Seat[]
  stages: Stage[]
  mark: (s?: Site) => void
  select: (site: Site, year?: number) => void
}) {
  const centers = metric === 'center'
  const samples = useMemo(() => {
    if (centers)
      return result.leaders
        .map(({ id, share, xy }, i) => {
          const stage = stages[i]
          const key = stage.areas.find((a) => a.id === id)!.key
          return {
            site: { name: '重心', xy },
            title: pretty(stage.start) + ' · ' + key,
            value: Math.round(share * 100),
            year: stage.start,
          }
        })
        .reverse()
    return (metric === 'capitals' ? seats : landmarks)
      .flatMap((site) => {
        const value = valueAt(result, seats, metric, site, stages)
        return value === undefined ? [] : [{ site, title: site.name, value, year: undefined }]
      })
      .sort((a, b) => b.value - a.value)
  }, [metric, centers, result, seats, stages])
  return (
    <div className={styles.samples}>
      <h3>{centers ? '最大政权 · 图示面积占比' : metric === 'capitals' ? '建都年数' : '城市对比'}</h3>
      <div key={metric} className={styles.ranking}>
        {samples.map(({ site, title, value, year }, i) => (
          <button
            key={i}
            onPointerEnter={() => mark(site)}
            onPointerLeave={() => mark()}
            onFocus={() => mark(site)}
            onBlur={() => mark()}
            title={title}
            onClick={() => select(site, year)}
          >
            <span>{title}</span>
            {!centers && (
              <i>
                <b style={{ width: (100 * value) / (samples[0].value || 1) + '%' }} />
              </i>
            )}
            <em>
              {value}
              {centers ? '%' : metrics[metric].unit}
            </em>
            <Icon name="right" size={12} />
          </button>
        ))}
        {!samples.length && <small>此时段暂无样本</small>}
      </div>
    </div>
  )
}

function Method({ close }: { close: () => void }) {
  return (
    <Dialog title="统计说明" close={close}>
      <div className={styles.notes}>
        <p>
          依据本图收录的疆域分期估算。每期沿用至下一期前一年，首尾年均计入，公元前后无零年。前 403
          年以前为推测范围，1949 年沿用 1948 年轮廓。
        </p>
        <h3>归属与连续时间</h3>
        <p>
          以地图的政权标识为准，含图中单列的地方势力和都护府。相邻两期均有记录且归属不同才计一次更替，空白会中断连续时长。更替次数不代表战争次数。
        </p>
        <p>
          热力图在 0.1°
          格网中心采样，每次调整时段后，图例会随之更新。颜色越深，次数越多或时间越长。黑色区域没有归属记录。边疆统计沿经纬线
          0.5° 内接触另一政权的年数，不跨越空白。地层按点选坐标查询原始轮廓，边缘处与格网可能有差异。
        </p>
        <h3>都城与重心</h3>
        <p>
          都城按图中逐年标记汇总，经纬度四舍五入至 0.1°
          后同址同年只计一次。最大政权指各期图中面积最大的政权。按纬度加权估算面积和重心。重心是几何位置，可能落在疆域外。
        </p>
        <h3>地层与时间</h3>
        <p>
          底部曲线表示各期所列政权数。“政权演变”展示每段连续归属首年的疆域，层厚按持续年数计算。“时代切片”从每个时代中选取最接近代表年且有记录的一年。没有记录的时代会跳过。选中层周围会自动拉开，间距不代表时长。
        </p>
        <a href="SOURCES.md" target="_blank" rel="noreferrer">
          数据来源与限制 ↗
        </a>
      </div>
    </Dialog>
  )
}
export function Insights({ data, year, close, jump }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [help, setHelp] = useState(false)
  const [metric, setMetric] = useState<Metric>('changes')
  const [span, setSpan] = useState(fullSpan)
  const [place, setPlace] = useState<{ site: Site; year: number }>()
  const [immersive, setImmersive] = useState(false)
  const [stack, showStack] = useState(false)
  const stagesAll = useMemo(() => historyStages(data.atlas), [data])
  const stages = useMemo(() => between(stagesAll, span), [stagesAll, span])
  const seats = useMemo(() => seatsIn(data.atlas, span), [data, span])
  const { result, error, retry } = useAnalysis(stages)
  const initialView = useMemo(() => homeFor(stagesAll), [stagesAll])
  const view = useRef(initialView)
  const [highlight, mark] = useState<Site>()
  const select = useCallback(
    (site: Site, requested = year) => {
      mark(undefined)
      setPlace({ site, year: requested })
      showStack(true)
    },
    [year],
  )
  const history = useMemo(() => place && trace(stages, place.site.xy), [place, stages])
  const info = metrics[metric]
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-label="山河洞察"
      className={immersive ? styles.dialog + ' ' + styles.immersive : styles.dialog}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return
        e.preventDefault()
        if (immersive) setImmersive(false)
        else if (stack) showStack(false)
        else close()
      }}
      style={css({ '--tone': info.accent })}
    >
      <header className={styles.head}>
        <div>
          <img src="seal.svg" width="31" height="31" alt="" />
          <strong>山河洞察</strong>
        </div>
        <div className={styles.tabs}>
          <button aria-pressed={!stack} onClick={() => showStack(false)}>
            <Icon name="heat" />
            历史热力图
          </button>
          <button
            aria-pressed={stack}
            onClick={() => {
              if (place) showStack(true)
              else select(landmarks.find((site) => trace(stages, site.xy).covered > 0) ?? landmarks[0])
            }}
          >
            <Icon name="layers" />
            历史地层
          </button>
        </div>
        <div>
          <button aria-label="统计说明" title="统计说明" onClick={() => setHelp(true)}>
            <Icon name="help" />
          </button>
          <button aria-label="退出洞察" onClick={close}>
            <Icon name="close" />
            <span>退出洞察</span>
          </button>
        </div>
      </header>
      {stack && place && history ? (
        <Suspense
          fallback={
            <div role="status" className={styles.empty}>
              正在展开地层…
            </div>
          }
        >
          <Layers
            immersive={immersive}
            setImmersive={setImmersive}
            help={help}
            site={place.site}
            year={place.year}
            stages={stages}
            history={history}
            jump={jump}
            back={() => showStack(false)}
          />
        </Suspense>
      ) : (
        <>
          <div className={styles.body}>
            <aside className={styles.sidebar}>
              <div className={styles.metrics}>
                {keys.map((k) => (
                  <button
                    key={k}
                    style={css({ '--accent': metrics[k].accent })}
                    aria-pressed={metric === k}
                    onClick={() => {
                      mark(undefined)
                      setMetric(k)
                    }}
                  >
                    <Icon name={metrics[k].icon} />
                    {metrics[k].label}
                  </button>
                ))}
              </div>
              {result && (
                <Samples
                  mark={mark}
                  metric={metric}
                  result={result}
                  stages={stages}
                  seats={seats}
                  select={select}
                />
              )}
            </aside>
            <div className={styles.stage}>
              <div className={styles.title}>
                <h2>{info.question}</h2>
              </div>
              <HeatView
                highlight={highlight}
                data={data}
                result={result}
                metric={metric}
                stages={stages}
                seats={seats}
                view={view}
                select={select}
              />
              {!result && (
                <div className={styles.empty} role="status">
                  {error ? (
                    <button onClick={retry}>统计加载失败，点击重试</button>
                  ) : (
                    '正在计算 ' + stages.length + ' 个分期…'
                  )}
                </div>
              )}
              <div className={styles.hint}>点选地点 · 展开历史地层</div>
            </div>
          </div>
          <PeriodRange
            all={stagesAll}
            stages={stages}
            result={result}
            span={span}
            change={(s) => {
              view.current = homeFor(between(stagesAll, s))
              setSpan(s)
              setPlace(undefined)
              mark(undefined)
            }}
          />
        </>
      )}
      {help && <Method close={() => setHelp(false)} />}
    </dialog>
  )
}
