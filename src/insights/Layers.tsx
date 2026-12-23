import { useEffect, useMemo, useState, useRef, useLayoutEffect } from 'react'
import { pretty, toYear } from '../domain/calendar'
import { emblems } from '../domain/emblems'
import { css, Icon, Emblem } from '../features/ui'
import { Stack } from './Stack'
import { closestLayer } from './stackLayout'
import { sampleLayers, years, type Sampling, type Site, type Stage, type trace } from './model'
import styles from './Insights.module.css'

const modes: Record<Sampling, string> = { change: '政权演变', era: '时代切片' }
export function Layers({
  site,
  stages,
  history,
  year,
  jump,
  back,
  immersive,
  setImmersive,
  help,
}: {
  site: Site
  stages: Stage[]
  history: ReturnType<typeof trace>
  year: number
  jump: (year: number) => void
  back: () => void
  immersive: boolean
  setImmersive: (open: boolean) => void
  help: boolean
}) {
  const [mode, setMode] = useState<Sampling>('change')
  const [focus, setFocus] = useState(year)
  const [playing, play] = useState(false)
  const layers = useMemo(
    () => sampleLayers(stages, site.xy, mode, history.layers),
    [stages, site, mode, history],
  )
  const index = closestLayer(layers, focus)
  const current = layers[index]
  const choose = useMemo(
    () => (i: number) => {
      play(false)
      setFocus(layers[i].year)
    },
    [layers],
  )
  const stage = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    stage.current?.querySelector('canvas')?.focus({ preventScroll: true })
    if (!immersive) play(false)
  }, [immersive])
  function togglePlay() {
    if (layers.length < 2) return
    if (!playing && index === layers.length - 1) setFocus(layers[0].year)
    play(!playing)
  }
  useEffect(() => {
    const dialog = stage.current!.closest('dialog')!
    function key(e: KeyboardEvent) {
      if (
        e.code !== 'Space' ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        help ||
        e.target instanceof HTMLButtonElement
      )
        return
      e.preventDefault()
      if (!e.repeat) togglePlay()
    }
    dialog.addEventListener('keydown', key)
    return () => dialog.removeEventListener('keydown', key)
  })
  useEffect(() => {
    if (!playing || help) return
    if (index >= layers.length - 1) {
      play(false)
      return
    }
    const timer = setTimeout(() => setFocus(layers[index + 1].year), 1400)
    return () => clearTimeout(timer)
  }, [playing, layers, index, help])
  return (
    <>
      <div className={styles.body}>
        <aside className={styles.sidebar}>
          <button className={styles.back} onClick={back}>
            ← 返回热力图
          </button>
          <h2>{site.name}</h2>
          <div className={styles.coords}>
            {site.xy[0].toFixed(2)}°E　{site.xy[1].toFixed(2)}°N
          </div>
          <div className={styles.stats}>
            <div>
              <b>{history.changes}</b> 次<span>政权更替</span>
            </div>
            <div>
              <b>{history.distinct}</b> 个<span>不同政权</span>
            </div>
            <div>
              <b>{history.longest}</b> 年<span>最长连续</span>
            </div>
            <div>
              <b>{history.covered}</b> 年<span>有记录</span>
            </div>
          </div>
          {current && (
            <div className={styles.selected} style={css({ '--edge': current.area.ink })}>
              <strong>
                {emblems[current.area.key] && <Emblem name={current.area.key} size={36} />}
                {current.area.key}
              </strong>
              <span>
                {current.start === current.end
                  ? pretty(current.year)
                  : toYear(current.start) + '—' + pretty(current.end) + ' · ' + years(current) + ' 年'}
              </span>
              <small>{mode === 'change' ? '地层越厚，连续归属越久' : '每个时代选取一年'}</small>
              <button onClick={() => jump(current.year)}>
                查看 {pretty(current.year)}地图 <Icon name="right" size={14} />
              </button>
            </div>
          )}
        </aside>
        <div ref={stage} className={styles.stage}>
          <div className={styles.modes} role="group" aria-label="时间取样">
            {(Object.keys(modes) as Sampling[]).map((m) => (
              <button
                key={m}
                aria-pressed={mode === m}
                onClick={() => {
                  play(false)
                  setMode(m)
                }}
              >
                {modes[m]}
              </button>
            ))}
          </div>
          <div className={styles.stack}>
            {current ? (
              <Stack slices={mode !== 'change'} layers={layers} active={index} site={site} choose={choose} />
            ) : (
              <div className={styles.empty}>
                此处在所选切片中暂无记录<button onClick={back}>重新选点</button>
              </div>
            )}
          </div>
          <div className={styles.hint}>拖动旋转 · 滚轮换层 · 双击缩放 · 空格播放</div>
        </div>
      </div>
      <section className={styles.player} aria-label="地层时间轴">
        <div className={styles.playControls}>
          <button aria-label="上一层" disabled={!index} onClick={() => choose(index - 1)}>
            <Icon name="prev" />
          </button>
          <button
            aria-label={playing ? '暂停地层' : '播放地层'}
            disabled={layers.length < 2}
            onClick={togglePlay}
          >
            <Icon name={playing ? 'pause' : 'play'} />
          </button>
          <button aria-label="下一层" disabled={index >= layers.length - 1} onClick={() => choose(index + 1)}>
            <Icon name="next" />
          </button>
          <span>
            {current ? index + 1 : 0} / {layers.length} 层
          </span>
          {current && (
            <button
              title={immersive ? '退出沉浸' : '沉浸播放'}
              aria-label={immersive ? '退出沉浸' : '沉浸播放'}
              onClick={() => {
                if (!immersive && !playing) togglePlay()
                setImmersive(!immersive)
              }}
            >
              <Icon name={immersive ? 'exit' : 'full'} />
            </button>
          )}
        </div>
        {immersive && current && (
          <div className={styles.caption}>
            {site.name} · <strong style={{ color: current.area.ink }}>{current.area.key}</strong>　
            {current.start === current.end
              ? pretty(current.year)
              : toYear(current.start) + '—' + pretty(current.end)}
          </div>
        )}
        {current && (
          <div className={styles.scrub}>
            <div>
              {layers.map((l, i) => (
                <i
                  key={l.year}
                  style={{
                    background: l.area.edge,
                    opacity: i === index ? 1 : 0.47,
                    height: i === index ? 31 : 14,
                  }}
                />
              ))}
            </div>
            <input
              aria-label="选择地层"
              aria-valuetext={current.area.key + ' ' + pretty(current.year)}
              type="range"
              min={0}
              max={layers.length - 1}
              value={index}
              onChange={(e) => choose(+e.target.value)}
            />
            <span>{pretty(layers[0].year)}</span>
            <span>{pretty(layers.at(-1)!.year)}</span>
          </div>
        )}
      </section>
    </>
  )
}
