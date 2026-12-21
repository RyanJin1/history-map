import styles from './Timeline.module.css'
import { useLayoutEffect, useEffect, useRef, useState } from 'react'
import { useStore } from 'zustand'
import { clamp } from '../domain/types'
import {
  position,
  yearFor,
  periodAt,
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
    ['民国', 20],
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
  store: AtlasStore
  menu: boolean
  toggleSpeed: () => void
  onScrub: (on: boolean) => void
  pick: (name: string, choices: Era[]) => void
}
export function Timeline({ store, menu, toggleSpeed, onScrub, pick }: Props) {
  const { year, speed, playing, comparing } = useStore(store)
  usePlayback(store, playing)
  const era = periodAt(year)
  const scrub = useRef<HTMLDivElement>(null),
    bands = useRef<HTMLDivElement>(null),
    out = useRef<HTMLOutputElement>(null)
  const offset = useRef(0)
  const [width, setWidth] = useState(0)
  const [edges, setEdges] = useState(() => eras.map((e) => e.i / 21))
  const [labelWidth, setLabelWidth] = useState(0)
  const groups = groupByWidth(width)
  useLayoutEffect(() => {
    const bar = scrub.current!
    const measure = () => setWidth(bar.getBoundingClientRect().width)
    const observer = new ResizeObserver(measure)
    observer.observe(bar)
    measure()
    return () => observer.disconnect()
  }, [])
  useLayoutEffect(() => {
    if (comparing || !width) return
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
  }, [width, groups.length, comparing])
  useLayoutEffect(() => {
    setLabelWidth(out.current!.offsetWidth)
  }, [year, width, comparing])
  const p = position(edges, year),
    x = p * width
  const shift = clamp(x, labelWidth / 2 - 10, width - labelWidth / 2 + 10) - x
  const selected = groups.findLastIndex(([, i]) => i <= era.i)
  const scrubAt = (clientX: number) => {
    const rect = scrub.current!.getBoundingClientRect()
    store.go(
      clientX >= rect.right - 0.5
        ? 1949
        : clientX <= rect.left + 0.5
          ? -2070
          : yearFor(edges, clamp((clientX - rect.left - offset.current) / rect.width, 0, 1)),
    )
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
      </div>
      <div className={styles.time}>
        <div
          id="scrub"
          className={styles.scrub}
          ref={scrub}
          tabIndex={0}
          role="slider"
          aria-label="历史年份"
          aria-valuemin={-2070}
          aria-valuemax={1949}
          aria-valuenow={year}
          aria-valuetext={yearName(year) + ' ' + era.name}
          style={css({ '--progress': p, '--cursor': x + 'px' })}
          onPointerDown={(e) => {
            offset.current = (e.target as Element).closest('#pointer')
              ? e.clientX - e.currentTarget.getBoundingClientRect().left - x
              : 0
            e.currentTarget.setPointerCapture(e.pointerId)
            onScrub(true)
            scrubAt(e.clientX)
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) scrubAt(e.clientX)
          }}
          onLostPointerCapture={() => onScrub(false)}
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
                    hidden={Math.abs(left - x - shift) < labelWidth / 2 + 24}
                    style={{ transform: y === -2070 ? 'none' : y === 1949 ? 'translateX(-100%)' : undefined }}
                  >
                    {visible ? toYear(y) : ''}
                  </b>
                </span>
              )
            })}
          </div>
          <div id="line" className={styles.line} />
          <div id="pointer" className={styles.pointer}>
            <output ref={out} style={css({ '--shift': shift + 'px' })}>
              {compareDate(year)}
            </output>
            <div />
          </div>
        </div>
        <div id="bands" className={styles.bands} ref={bands}>
          {groups.map(([name, i], j) => {
            const length = i === 20 ? 3 : name.length,
              small = groups.length === 9,
              wrap = small && width < 352 && length === 4
            const title = i === 20 && year === 1949 ? '新中国' : name
            const end = groups[j + 1]?.[1] ?? 21
            return (
              <button
                key={i}
                className={selected === j ? styles.on : ''}
                aria-current={selected === j || undefined}
                aria-label={title}
                style={css({ '--flex': small ? (wrap ? 2 : length) : 0.65 + 0.43 * length })}
                onClick={() => {
                  if (title === '新中国') store.go(1949)
                  else if (end - i === 1) store.go(eras[i].focus)
                  else pick(name, eras.slice(i, end === 21 ? 22 : end))
                }}
              >
                {wrap ? name.slice(0, 2) + '\n' + name.slice(2) : title}
              </button>
            )
          })}
        </div>
      </div>
    </footer>
  )
}
