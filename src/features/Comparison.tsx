import styles from './Comparison.module.css'
import type { PairScene } from '../engine/types'
import { useRef, useMemo, useState, type PointerEvent } from 'react'
import { useStore } from 'zustand'
import type { AtlasStore } from '../state/atlas'
import { clamp, type Atlas } from '../domain/types'
import { areasAt, compareSide, phaseAt, type Side } from '../domain/history'
import {
  compareDate,
  eras,
  fromIndex,
  lastEraYear,
  periodAt,
  pretty,
  range,
  validYear,
  yearIndex,
} from '../domain/calendar'
import { measureTerritory, displayArea } from '../domain/geometry'
import { polityDates } from '../data/chronology'
import { polityEmblem } from '../domain/emblems'
import { css, Dialog, Emblem, Icon } from './ui'

export function useComparison(atlas: Atlas, store: AtlasStore) {
  const current = useStore(store, (s) => (s.comparing ? s.comparison : null))
  const left = current?.sides[0],
    right = current?.sides[1]
  const a = useMemo(() => left && compareSide(atlas, left), [atlas, left])
  const b = useMemo(() => right && compareSide(atlas, right), [atlas, right])
  return useMemo(
    () => (current && a && b ? { ...current, sides: [a, b] as [Side, Side] } : null),
    [a, b, current],
  )
}

function Editor({
  atlas,
  side,
  apply,
}: {
  atlas: Atlas
  side: Side
  apply: (year: number, key: string) => void
}) {
  const [sign, setSign] = useState(Math.sign(side.y))
  const [when, setWhen] = useState(String(Math.abs(side.y)))
  const [key, setKey] = useState(side.key)
  const year = sign * Number(when)
  const valid = validYear(year) && Number(when) > 0
  const era = periodAt(valid ? year : side.y)
  const choices = valid ? areasAt(atlas, year) : []
  const value = choices.find((a) => a.key === key)?.key ?? choices[0]?.key ?? ''
  return (
    <form
      className={styles.compareEdit}
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) apply(year, value)
      }}
    >
      <label>
        时期
        <select
          name="period"
          value={era.i}
          onChange={(e) => {
            const y = eras[+e.target.value].focus
            setSign(Math.sign(y))
            setWhen(String(Math.abs(y)))
            setKey('')
          }}
        >
          {eras.map((e) => (
            <option key={e.i} value={e.i}>
              {e.name}　{range(e)}
            </option>
          ))}
        </select>
      </label>
      <div className={styles.dateEdit}>
        <label>
          纪年
          <select name="calendar" value={sign} onChange={(e) => setSign(+e.target.value)}>
            <option value="-1">公元前</option>
            <option value="1">公元</option>
          </select>
        </label>
        <label>
          年份
          <input
            type="number"
            min="1"
            max="2070"
            name="when"
            inputMode="numeric"
            required
            value={when}
            onChange={(e) => setWhen(e.target.value)}
          />
        </label>
      </div>
      <label>
        政权
        <select name="polity" disabled={!valid} value={value} onChange={(e) => setKey(e.target.value)}>
          {choices.map((a) => (
            <option key={a.id} value={a.key}>
              {polityEmblem(a.name, era.name) || a.name}
            </option>
          ))}
        </select>
      </label>
      <div className={styles.stageHint}>
        {!valid
          ? '请输入前 2070 年至 1949 年之间的年份，跳过 0 年。'
          : year < -403
            ? '早期疆界为推测范围'
            : year === 1949
              ? '沿用 1948 年的图示轮廓'
              : '疆域阶段 · ' + pretty(phaseAt(atlas, year).year)}
      </div>
      <button type="submit" disabled={!valid}>
        应用
      </button>
    </form>
  )
}

function Notes({ sides, common }: { sides: PairScene['sides']; common: number }) {
  const [a, b] = sides
  return (
    <>
      <h3>图示面积</h3>
      <p>
        左侧独有约 {displayArea(measureTerritory(a.poly) - common)} · 共有约 {displayArea(common)} ·
        右侧独有约 {displayArea(measureTerritory(b.poly) - common)}
      </p>
      <p>
        两侧共用同一比例尺。面积按所选图形的经纬度范围分条估算，叠加时金色为共有范围。都护府等单列区域单独选取。边界为示意，面积只供图内比较。
      </p>
      <p>
        起讫年代采用下列年表的纪年口径，包含中断期。不同资料对建国、更名与易代的划分可能有差异。都城取当年图形内标为都城的地点。
      </p>
      <p>人口取该政权最接近所选年份的已收录记录。户籍、估算与统计口径可能不同。下列年份为史料记录时间。</p>
      {sides.map((s, i) => {
        const r = s.population,
          dates = polityDates.get(s.key)
        return (
          <div key={i}>
            <h3>
              {s.name} · {compareDate(s.y)}
            </h3>
            <p>
              图示阶段 {compareDate(s.stage.year)}。
              {r.source ? (
                <>
                  {[r.date, r.label, r.full].join(' · ')}。{r.note}{' '}
                  <a href={r.source.url} target="_blank" rel="noopener noreferrer">
                    {r.source.title} ↗
                  </a>
                </>
              ) : (
                '暂无人口记录。'
              )}
            </p>
            {dates && (
              <p>
                起讫年代 {dates.years}　
                <a href={dates.url} target="_blank" rel="noopener noreferrer">
                  {dates.title} ↗
                </a>
              </p>
            )}
          </div>
        )
      })}
    </>
  )
}

export function Comparison({
  scene,
  atlas,
  store,
  controls,
  previewSplit,
}: {
  scene: PairScene
  atlas: Atlas
  store: AtlasStore
  controls: import('../engine/types').MapControls
  previewSplit: (value: number) => void
}) {
  const { sides, overlay, split } = scene
  const [a, b] = sides
  const [panel, setPanel] = useState<0 | 1 | 'notes' | null>(null)
  const common = useMemo(
    () => Math.min(measureTerritory(a.poly, b.poly), measureTerritory(a.poly), measureTerritory(b.poly)),
    [a.poly, b.poly],
  )
  const only = (s: Side, label: string) => (a.name !== b.name && s.name.length <= 3 ? s.name : label) + '独有'
  const divide = (n: number) => store.compare({ split: clamp(n, 0, 100) })
  const draft = useRef<number | null>(null)
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.parentElement!.getBoundingClientRect()
    const value = clamp(((e.clientX - r.left) / r.width) * 100, 0, 100)
    draft.current = value
    e.currentTarget.style.left = value + '%'
    e.currentTarget.setAttribute('aria-valuenow', String(Math.round(value)))
    previewSplit(value)
  }
  function control(i: 0 | 1) {
    const side = sides[i],
      name = i ? '右侧' : '左侧'
    const emblem = polityEmblem(side.area.name, side.e.name)
    const min = yearIndex(side.e.start),
      max = yearIndex(lastEraYear(side.e)),
      y = yearIndex(side.y)
    return (
      <div
        className={styles.compareSide + ' ' + (i ? styles.rightSide : styles.leftSide)}
        style={css({ '--part': (100 * (y - min)) / (max - min || 1) + '%' })}
      >
        <button
          aria-haspopup="dialog"
          aria-label={name + ' ' + side.name + ' ' + compareDate(side.y) + '，选择年份与政权'}
          onClick={() => setPanel(i)}
        >
          {emblem && <Emblem name={emblem} size={40} />}
          <span>
            <strong>{side.name}</strong>
            <small>{compareDate(side.y)}</small>
          </span>
          <Icon name="down" size={15} />
        </button>
        <input
          type="range"
          min={min}
          max={max}
          value={y}
          disabled={min === max}
          aria-label={name + '年份'}
          aria-valuetext={compareDate(side.y)}
          onChange={(e) => store.setSide(i, fromIndex(+e.target.value), side.key)}
        />
      </div>
    )
  }
  return (
    <section id="compareView" className={styles.compareView} aria-label="跨朝代疆域对比">
      <div
        id="divider"
        className={styles.divider}
        tabIndex={0}
        role="slider"
        aria-label="分屏位置"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(split)}
        hidden={overlay}
        style={css({ left: split + '%', height: controls.dividerHeight, '--handle': controls.handle + 'px' })}
        onPointerDown={(e) => {
          if (e.button === 0) {
            e.currentTarget.setPointerCapture(e.pointerId)
            drag(e)
          }
        }}
        onLostPointerCapture={() => {
          if (draft.current !== null) divide(draft.current)
          draft.current = null
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) drag(e)
        }}
        onKeyDown={(e) => {
          const value = (
            { ArrowLeft: split - 2, ArrowRight: split + 2, Home: 0, End: 100 } as Record<string, number>
          )[e.key]
          if (value !== undefined) {
            e.preventDefault()
            divide(value)
          }
        }}
      >
        <span>
          <svg
            width="24"
            height="20"
            viewBox="0 0 24 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M8 6l-4 4 4 4m8-8 4 4-4 4" />
          </svg>
        </span>
      </div>
      <div id="compareSides" className={styles.compareSides}>
        {control(0)}
        <button
          id="swap"
          className={styles.swap}
          aria-label="交换左右政权"
          title="交换左右政权"
          onClick={() => {
            const [l, r] = store.getState().comparison.sides
            store.compare({ sides: [r, l] })
          }}
        >
          <Icon name="swap" />
        </button>
        {control(1)}
      </div>
      <div id="overlapKey" className={styles.overlapKey} hidden={!overlay}>
        <span>{only(a, '左侧')}</span>
        <span>{common ? '共有约 ' + displayArea(common) : '无重合'}</span>
        <span>{only(b, '右侧')}</span>
      </div>
      <div className={'paper ' + styles.comparisonData} id="comparisonData">
        <button
          id="compareNotes"
          className={styles.compareNotes}
          title="数据与口径说明"
          aria-label="数据与口径说明"
          onClick={() => setPanel('notes')}
        >
          <Icon name="help" />
        </button>
        <div id="compareTable" className={styles.compareTable}>
          <div className={styles.compareRow + ' ' + styles.compareHead}>
            {['政权', '都城', '图示面积', '人口', '起讫年代'].map((k) => (
              <span key={k}>{k}</span>
            ))}
          </div>
          {sides.map((s, i) => (
            <div
              className={styles.compareRow + ' ' + (i ? styles.rightSide : styles.leftSide)}
              title={s.name + ' · ' + compareDate(s.y)}
              key={i}
            >
              <strong>{s.name}</strong>
              <span>{s.seats.map((c) => c.name).join('、') || '未收录'}</span>
              <span>约 {displayArea(measureTerritory(s.poly))}</span>
              <span>
                {s.population.source ? (
                  <>
                    {s.population.text}
                    <small>公元{s.population.date}</small>
                  </>
                ) : (
                  '未收录'
                )}
              </span>
              <span>{polityDates.get(s.key)?.years || '未收录'}</span>
            </div>
          ))}
        </div>
      </div>
      {panel !== null && (
        <Dialog
          title={panel === 'notes' ? '对比 · 数据说明' : (panel ? '右' : '左') + '侧 · 选择年份与政权'}
          close={() => setPanel(null)}
        >
          {panel === 'notes' ? (
            <Notes sides={sides} common={common} />
          ) : (
            <div className={panel ? styles.rightSide : styles.leftSide}>
              <Editor
                atlas={atlas}
                side={sides[panel]}
                apply={(year, key) => {
                  store.setSide(panel, year, key)
                  setPanel(null)
                }}
              />
            </div>
          )}
        </Dialog>
      )}
    </section>
  )
}
