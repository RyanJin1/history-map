import styles from './Timeline.module.css'
import { useLayoutEffect, useEffect, useRef, useState, useMemo, type PointerEvent } from 'react'
import { useStore } from 'zustand'
import { clamp, type Atlas } from '../domain/types'
import { timelineStages } from '../domain/timeline'
import { StagePreview, StagePicker } from './TimelineStages'
import {
  position,
  yearFor,
  periodAt,
  range,
  eras,
  compareDate,
  toYear,
  yearName,
  fromIndex,
  yearIndex,
  type Era,
} from '../domain/calendar'
import type { AtlasStore } from '../state/atlas'
import { css, Icon } from './ui'
function groupByWidth(available: number): [string, number][] {
  if (window.innerWidth <= 760 || available < 510)
    return [
      ['夏商周', 0],
      ['春秋战国', 3],
      ['秦汉', 5],
      ['三国两晋', 8],
      ['南北朝', 11],
      ['隋唐', 12],
      ['宋元', 14],
      ['明清', 18],
      ['近代', 20],
    ]
  if (available < 920)
    return [
      ['夏', 0],
      ['商', 1],
      ['周', 2],
      ['春秋战国', 3],
      ['秦', 5],
      ['两汉', 6],
      ['三国', 8],
      ['两晋', 9],
      ['南北朝', 11],
      ['隋唐', 12],
      ['五代', 14],
      ['宋', 15],
      ['元', 17],
      ['明', 18],
      ['清', 19],
      ['近代', 20],
    ]
  return [
    ['夏', 0],
    ['商', 1],
    ['西周', 2],
    ['春秋', 3],
    ['战国', 4],
    ['秦', 5],
    ['西汉', 6],
    ['东汉', 7],
    ['三国', 8],
    ['两晋', 9],
    ['南北朝', 11],
    ['隋', 12],
    ['唐', 13],
    ['五代十国', 14],
    ['北宋', 15],
    ['南宋', 16],
    ['元', 17],
    ['明', 18],
    ['清', 19],
    ['近代', 20],
  ]
}

function usePlayback(store: AtlasStore, playing: boolean) {
  useEffect(() => {
    if (!playing) return
    let frame: number,
      last = performance.now(),
      elapsed = 0
    function step(now: number) {
      const { year, speed, playing } = store.getState()
      if (!playing) return
      elapsed += Math.min(120, now - last) * speed
      last = now
      const era = periodAt(year),
        next = eras[era.i + 1]
      if (!next) return
      const span = yearIndex(next.start) - yearIndex(era.start)
      const unit = clamp(span * 32, 3500, 11000) / span
      const inc = Math.floor(elapsed / unit)
      if (inc) {
        elapsed -= inc * unit
        store.go(Math.min(fromIndex(yearIndex(year) + inc), next.start), true)
      }
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [store, playing])
}

type Props = {
  atlas: Atlas
  store: AtlasStore
  menu: boolean
  toggleCompare: () => void
  toggleSpeed: () => void
  onScrub: (on: boolean) => void
  pick: (name: string, choices: Era[]) => void
}
export function Timeline({ atlas, store, menu, toggleSpeed, toggleCompare, onScrub, pick }: Props) {
  const { year, speed, playing, comparing, comparison } = useStore(store)
  usePlayback(store, playing)
  const era = periodAt(year)
  const scrub = useRef<HTMLDivElement>(null),
    bands = useRef<HTMLDivElement>(null),
    out = useRef<HTMLButtonElement>(null)
  const stages = useMemo(() => timelineStages(atlas), [atlas])
  const stageIndex = stages.findLastIndex((s) => s.start <= year)
  const current = stages[stageIndex]
  const [picker, setPicker] = useState(false)
  const [preview, setPreview] = useState<number | 'current' | null>(null)
  const drag = useRef<{ id: number; start: number; offset: number; moved: boolean } | null>(null)
  const dismiss = useRef<number | undefined>(undefined)
  useEffect(() => () => clearTimeout(dismiss.current), [])
  const [width, setWidth] = useState(0)
  const [edges, setEdges] = useState(() => eras.map((e) => e.i / 21))
  const [labelWidth, setLabelWidth] = useState(0)
  const [hint, setHint] = useState<{ start: number; touch?: boolean } | null>(null)
  useEffect(() => {
    if (!hint?.touch) return
    const timer = window.setTimeout(() => setHint(null), 2000)
    return () => window.clearTimeout(timer)
  }, [hint])
  const groups = groupByWidth(width)
  const hintIndex = groups.findIndex(([, i]) => i === hint?.start)
  const hintEnd = groups[hintIndex + 1]?.[1] ?? eras.length
  useLayoutEffect(() => {
    const bar = scrub.current!
    const measure = () => setWidth(bar.getBoundingClientRect().width)
    const observer = new ResizeObserver(measure)
    observer.observe(bar)
    measure()
    return () => observer.disconnect()
  }, [])
  useLayoutEffect(() => {
    if (!width) return
    const rect = scrub.current!.getBoundingClientRect(),
      row = bands.current!
    if (!row.offsetWidth) {
      setEdges(eras.map((e) => e.i / (eras.length - 1)))
      return
    }
    const gap = parseFloat(getComputedStyle(row).columnGap)
    const values = Array(22).fill(1)
    groups.forEach(([, i], j) => {
      const r = row.children[j].getBoundingClientRect(),
        stop = groups[j + 1]?.[1] ?? 21
      for (let k = i; k < stop; k++)
        values[k] = (r.x - rect.x + ((r.width + gap) * (k - i)) / (stop - i)) / rect.width
    })
    setEdges(values)
  }, [width, groups.length])
  useLayoutEffect(() => {
    setLabelWidth(out.current!.offsetWidth)
  }, [year, width, comparing])
  const p = position(edges, year),
    x = p * width
  const shift = clamp(x, labelWidth / 2 - 10, width - labelWidth / 2 + 10) - x
  const pinned = comparison.sides[0]
  const pinX = position(edges, pinned.y) * width
  const pinLabelX = clamp(pinX, 45, width - 45)
  const showPinLabel = comparing && Math.abs(pinLabelX - x - shift) > labelWidth / 2 + 54
  const selected = groups.findLastIndex(([, i]) => i <= era.i)
  const previewYear = preview === 'current' ? year : preview
  const previewIndex =
    previewYear === null || hint || picker || menu || playing
      ? -1
      : previewYear === year
        ? stageIndex
        : stages.findLastIndex((s) => s.start <= previewYear)
  const stage = stages[previewIndex]
  const nextStage = stages[previewIndex + 1]
  const previewX = previewYear === null ? x : position(edges, previewYear) * width
  const previewWidth = Math.min(286, width)
  const yearAt = (clientX: number, offset = 0) => {
    const rect = scrub.current!.getBoundingClientRect()
    if (clientX >= rect.right - 0.5) return 1949
    if (clientX <= rect.left + 0.5) return -2070
    return yearFor(edges, clamp((clientX - rect.left - offset) / rect.width, 0, 1))
  }
  function showPreview(value: number | 'current' | null) {
    clearTimeout(dismiss.current)
    setPreview(value)
  }
  // The year badge is also a drag handle. A stationary click opens the
  // stage list, so short-lived phases stay reachable even on narrow screens.
  const isHandle = (e: PointerEvent<HTMLElement>) =>
    e.currentTarget === out.current || !!(e.target as Element).closest('#pointer')
  const gestures = {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (!e.isPrimary || e.button !== 0) return
      setHint(null)
      const handle = isHandle(e)
      const offset = handle ? e.clientX - scrub.current!.getBoundingClientRect().left - x : 0
      drag.current = { id: e.pointerId, start: e.clientX, offset, moved: false }
      e.currentTarget.setPointerCapture(e.pointerId)
      onScrub(true)
      if (!handle) store.go(yearAt(e.clientX))
      else if (playing) store.setState({ playing: false })
      showPreview('current')
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const active = drag.current
      if (active) {
        if (active.id !== e.pointerId || (!active.moved && Math.abs(e.clientX - active.start) < 3)) return
        active.moved = true
        store.go(yearAt(e.clientX, active.offset))
      } else if (e.pointerType !== 'touch') {
        const handle = isHandle(e)
        showPreview(handle ? 'current' : yearAt(e.clientX))
      }
    },
    onPointerLeave(e: PointerEvent<HTMLElement>) {
      if (!drag.current && e.pointerType !== 'touch') showPreview(null)
    },
    onLostPointerCapture(e: PointerEvent<HTMLElement>) {
      if (drag.current?.id !== e.pointerId) return
      drag.current = null
      onScrub(false)
      dismiss.current = window.setTimeout(() => setPreview(null), 1800)
    },
    onBlur() {
      if (!drag.current) showPreview(null)
    },
  }
  const skipClick = useRef(false)
  function openPicker() {
    showPreview(null)
    setHint(null)
    store.setState({ playing: false, detail: null })
    setPicker(true)
  }
  let lastX = -Infinity
  return (
    <footer className={'paper ' + styles.footer}>
      <div id="playbar" className={styles.playbar}>
        <button
          id="prev"
          className={styles.prev}
          title="上一时期"
          aria-label="上一时期"
          disabled={!era.i}
          onClick={() => store.go(eras[era.i - 1].focus)}
        >
          <Icon name="prev" />
        </button>
        <button
          id="play"
          className={styles.play}
          title={playing ? '暂停' : '播放'}
          aria-label={playing ? '暂停' : '播放'}
          aria-pressed={playing}
          onClick={store.play}
        >
          <Icon name={playing ? 'pause' : 'play'} size={22} />
        </button>
        <button
          id="next"
          className={styles.next}
          title="下一时期"
          aria-label="下一时期"
          disabled={year === 1949}
          onClick={() => store.go(eras[era.i + 1].focus)}
        >
          <Icon name="next" />
        </button>
        <button
          id="speed"
          className={styles.speed}
          aria-controls="menu"
          aria-expanded={menu}
          title="播放速度"
          onClick={toggleSpeed}
        >
          <span>{speed}×</span>
          <span>
            <Icon name="down" size={13} />
          </span>
        </button>
        <button
          id={comparing ? 'exitCompare' : 'compare'}
          className={styles.compare}
          title={comparing ? '结束对比' : '固定当前政权并对比'}
          aria-label={comparing ? '结束对比' : '跨朝代疆域对比'}
          onClick={toggleCompare}
        >
          <Icon name={comparing ? 'close' : 'compare'} size={16} />
          <span>{comparing ? '结束对比' : '对比'}</span>
        </button>
      </div>
      <div className={styles.time} style={css({ '--cursor': x + 'px' })}>
        <button
          id="stageLabel"
          className={styles.readout}
          ref={out}
          aria-haspopup="dialog"
          aria-expanded={picker}
          aria-label={'选择疆域阶段，' + compareDate(year) + ' ' + era.name + ' ' + current.title}
          style={css({ '--shift': shift + 'px' })}
          {...gestures}
          onPointerDown={(e) => {
            skipClick.current = false
            gestures.onPointerDown(e)
          }}
          onPointerUp={() => {
            skipClick.current = !!drag.current?.moved
          }}
          onClick={(e) => {
            if (!e.detail || !skipClick.current) openPicker()
          }}
        >
          <time>{compareDate(year)}</time>
          <span>{current.title.startsWith(era.name) ? current.title : era.name + ' · ' + current.title}</span>
          <Icon name="up" size={13} />
        </button>
        <div
          id="scrub"
          className={styles.scrub}
          ref={scrub}
          tabIndex={0}
          role="slider"
          aria-label="历史年份"
          aria-keyshortcuts="PageUp PageDown"
          aria-valuemin={-2070}
          aria-valuemax={1949}
          aria-valuenow={year}
          aria-valuetext={
            yearName(year) +
            ' ' +
            era.name +
            ' ' +
            current.title +
            '，第' +
            current.number +
            '阶段，共' +
            current.count +
            '阶段'
          }
          style={css({ '--progress': p })}
          {...gestures}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && preview !== null) {
              e.preventDefault()
              showPreview(null)
              return
            }
            if (e.key === 'PageUp' || e.key === 'PageDown') {
              e.preventDefault()
              const next = stages[stageIndex + (e.key === 'PageDown' ? 1 : -1)]
              if (next) store.go(next.start)
            }
            if (['ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown'].includes(e.key))
              showPreview('current')
          }}
        >
          <div id="ticks" className={styles.ticks}>
            {[
              -2070, -1600, -1046, -770, -475, -221, 25, 220, 317, 420, 581, 618, 907, 960, 1127, 1279, 1368,
              1644, 1912, 1949,
            ].map((y) => {
              const left = position(edges, y) * width,
                visible = y === 1949 || (left - lastX > 66 && width - left > 65)
              if (visible) lastX = left
              return (
                <span key={y} style={{ left }}>
                  <b
                    hidden={
                      Math.abs(left - x - shift) < labelWidth / 2 + 24 ||
                      (showPinLabel && Math.abs(left - pinLabelX) < 64)
                    }
                    style={{ transform: y === -2070 ? 'none' : y === 1949 ? 'translateX(-100%)' : undefined }}
                  >
                    {visible ? toYear(y) : ''}
                  </b>
                </span>
              )
            })}
          </div>
          <div id="line" className={styles.line} />
          {comparing && (
            <div
              id="reference"
              className={styles.reference}
              style={{ left: pinX }}
              title={'固定参照 · ' + pinned.key + ' ' + compareDate(pinned.y)}
            >
              {showPinLabel && (
                <span style={{ left: pinLabelX - pinX }}>
                  <Icon name="pin" size={14} />
                  {compareDate(pinned.y)}
                </span>
              )}
              <i className={Math.abs(pinX - x) < 15 ? styles.merged : undefined} />
            </div>
          )}
          {stage && (
            <div
              className={styles.phaseSpan}
              style={{
                left: position(edges, stage.start) * width,
                width: (position(edges, nextStage?.start ?? 1949) - position(edges, stage.start)) * width,
              }}
            />
          )}
          {stage && previewYear !== year && <i className={styles.ghost} style={{ left: previewX }} />}
          <div id="pointer" className={styles.pointer}>
            <div />
          </div>
        </div>
        {stage && previewYear !== null && (
          <StagePreview
            stage={stage}
            next={nextStage}
            year={previewYear}
            x={clamp(previewX, previewWidth / 2, width - previewWidth / 2)}
          />
        )}
        {picker && (
          <StagePicker
            stages={stages}
            current={current}
            select={(y) => {
              setPicker(false)
              store.go(y)
            }}
            close={() => setPicker(false)}
          />
        )}
        <div id="bands" className={styles.bands} ref={bands}>
          {groups.map(([name, i], j) => {
            const length = i === 20 ? 3 : name.length,
              small = groups.length === 9,
              wrap = small && width < 352 && length === 4
            const end = groups[j + 1]?.[1] ?? eras.length
            const grouped = end - i > 1
            return (
              <button
                key={i}
                className={selected === j ? styles.on : ''}
                aria-current={selected === j || undefined}
                aria-label={name}
                aria-haspopup={grouped ? 'dialog' : undefined}
                aria-describedby={hintIndex === j ? 'eraHint' : undefined}
                style={css({ '--flex': small ? (wrap ? 2 : length) : 0.65 + 0.43 * length })}
                onPointerEnter={(e) => {
                  if (e.pointerType !== 'touch') setHint({ start: i })
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType !== 'touch') setHint(null)
                }}
                onPointerDown={(e) => {
                  if (e.pointerType === 'touch' && !grouped) setHint({ start: i, touch: true })
                }}
                onFocus={(e) => {
                  if (e.currentTarget.matches(':focus-visible')) setHint({ start: i })
                }}
                onBlur={() => setHint(null)}
                onKeyDown={(e) => {
                  if (hint && e.key === 'Escape') {
                    e.preventDefault()
                    setHint(null)
                  }
                }}
                onClick={() => {
                  if (!grouped) return store.go(eras[i].focus)
                  setHint(null)
                  pick(name, eras.slice(i, end))
                }}
              >
                {wrap ? name.slice(0, 2) + '\n' + name.slice(2) : name}
              </button>
            )
          })}
        </div>
        {hint && hintIndex >= 0 && (
          <div
            id="eraHint"
            role="tooltip"
            className={styles.eraHint}
            style={{
              left: clamp(((edges[hint.start] + (edges[hintEnd] ?? 1)) * width) / 2, 105, width - 105),
            }}
          >
            {eras.slice(hint.start, hintEnd).map((item) => (
              <div key={item.i}>
                <span>{item.name}</span>
                <span>{range(item)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </footer>
  )
}
