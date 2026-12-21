import styles from './MapDetail.module.css'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Focus, Scene } from '../engine/types'
import type { ReliefMode } from '../engine/reliefTypes'
import { elevationStops } from '../engine/terrain'
import { clamp, modernPlace, type Atlas } from '../domain/types'
import { representativeCities } from '../domain/cities'
import { compareDate, pretty } from '../domain/calendar'
import { historicalStats } from '../domain/statistics'
import { css, Icon } from './ui'
import { useRelief } from './useRelief'

type Props = { focus: Focus; scene: Scene; atlas: Atlas; close: () => void }
export function MapDetail({ focus, scene, atlas, close }: Props) {
  if (focus.kind === 'place') return <Place focus={focus} close={close} />
  if (!scene.detail || !('id' in scene.detail) || scene.detail.id !== focus.base.area.id) return null
  return <Relief key={focus.base.area.id} focus={focus} scene={scene} atlas={atlas} close={close} />
}
function Place({ focus, close }: { focus: Extract<Focus, { kind: 'place' }>; close: () => void }) {
  const popup = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState({ left: 0, top: 0 })
  useLayoutEffect(() => {
    const { width, bottom, x, y } = focus
    const { offsetWidth: w, offsetHeight: h } = popup.current!
    const maxY = bottom - h - 14
    let left = x + 16,
      top = y - h / 2
    if (left + w > width - 10) {
      if (x >= w + 26) left = x - w - 16
      else top = y + 26 <= maxY ? y + 26 : y - h - 26
    }
    setPosition({ left: clamp(left, 10, width - w - 10), top: clamp(top, 10, maxY) })
  }, [focus])
  return (
    <div
      id="popup"
      role="region"
      aria-label="地图详情"
      className={'paper ' + styles.popup}
      ref={popup}
      style={position}
    >
      <button aria-label="关闭" onClick={close}>
        <Icon name="close" size={17} />
      </button>
      <strong>{focus.title}</strong>
      <p>
        {focus.lines.map((line, i) => (
          <span key={i}>
            {i > 0 && <br />}
            {line}
          </span>
        ))}
      </p>
    </div>
  )
}

const tabs = {
  history: ['人口与兵力', '拖动旋转 · 点选柱子查看详情'],
  terrain: ['地势', '拖动旋转 · 点选查看海拔'],
  cities: ['代表城市', '拖动旋转 · 点选城市查看详情'],
}
const descriptions: Record<string, string> = {
  曹魏: '曹丕于 220 年称帝，定都洛阳。265 年，司马炎代魏建晋。',
  蜀汉: '221 年刘备在成都称帝，国号汉。263 年魏军入蜀，刘禅降魏。',
  孙吴: '孙权先受封吴王，229 年称帝。280 年晋军攻入建业，孙皓降晋。',
}
const percent = (z: number) => Math.sqrt(z / 6500) * 100 + '%'
const ramp = elevationStops.map(([z, color]) => color + ' ' + percent(z)).join(',')
function Relief({ focus, scene, atlas, close }: Props & { focus: Extract<Focus, { kind: 'area' }> }) {
  const { base, rail } = focus,
    { area } = base,
    { year, phase, cities } = scene
  const records = useMemo(
    () => historicalStats(area.role === 'protectorate' ? null : area.key, year),
    [area, year],
  )
  const places = useMemo(() => representativeCities(area, phase, atlas, cities), [area, phase, atlas, cities])
  const { plot, reading, controller } = useRelief(base, year, places, records, close)
  const { mode, hot, ready, failed, sample, limit } = reading
  const hasRecords = records.some((r) => r.source)
  const text = useRef<HTMLParagraphElement>(null)
  useLayoutEffect(() => {
    if (text.current) text.current.scrollTop = 0
  }, [hot, mode])
  function readout() {
    if (mode === 'history') {
      const summary = (r: (typeof records)[number]) =>
        r.source ? [r.date, r.label, r.full].join(' · ') : r.label + '未收录'
      const record = records[hot],
        description = (phase.key === 'sanguo' && descriptions[area.name]) || phase.desc
      const info = record
        ? summary(record)
        : hasRecords
          ? '地图 ' + pretty(year) + ' · 各项取最近的史料记录'
          : '本图暂未收录该政权的人口与兵力'
      const detail = record?.source
        ? record.source.title +
          '　' +
          record.note +
          (record.households ? ' 另记 ' + record.households.toLocaleString('zh-CN') + ' 户。' : '')
        : hasRecords
          ? '柱高按人数平方根缩放 · 点选查看原数与统计范围'
          : description
      return { info, detail, aria: records.map(summary).join('，') }
    }
    if (mode === 'terrain') {
      const info = failed
        ? '高程数据加载失败'
        : !ready
          ? '加载地势…'
          : sample
            ? (sample.height <= -200
                ? '低于或等于 −200 米'
                : '海拔约 ' + Math.round(sample.height / 10) * 10 + ' 米') +
              '　' +
              sample.lon.toFixed(2) +
              '°E · ' +
              sample.lat.toFixed(2) +
              '°N'
            : '现代地势 · 高度夸张显示 · 点选查看海拔'
      return { info, detail: '', aria: '海拔单位为米。可拖动调整观察角度。' }
    }
    const shown = places.slice(0, limit),
      city = shown[hot]
    const aria = shown.map((p) => (p.capital ? '都城' : '') + p.name).join('，') || '暂无城市记录'
    if (city)
      return {
        aria,
        info: [city.capital ? '都城' : '', city.name, modernPlace(city)].filter(Boolean).join(' · '),
        detail: city.info || city.xy[0].toFixed(2) + '°E · ' + city.xy[1].toFixed(2) + '°N',
      }
    const capitals = shown.filter((c) => c.capital).map((c) => c.name)
    const label = capitals.length ? '★ 都城 ' + capitals.join('、') : year < -1046 ? '代表遗址' : '代表城市'
    return {
      aria,
      info: shown.length ? compareDate(year) + ' · ' + label : '本图暂未收录该区域的代表城市',
      detail: shown.length ? '点选地名查看详情' : '',
    }
  }
  const { info, aria, detail } = readout()
  return (
    <div
      id="popup"
      role="region"
      aria-label="地图详情"
      className={'paper ' + styles.popup + ' ' + styles.relief}
      style={css({ '--accent': area.edge, '--rail': rail + 'px' })}
    >
      <button className={styles.dismiss} aria-label="关闭立体地图" onClick={close}>
        <Icon name="close" size={19} />
      </button>
      <div className={styles.reliefHead}>
        <strong>{area.name}</strong>
        <div className={styles.reliefTabs}>
          {(Object.keys(tabs) as ReliefMode[]).map((tab) => (
            <button
              key={tab}
              data-view={tab}
              aria-pressed={tab === mode}
              onClick={() => controller.current?.select(tab)}
            >
              {tabs[tab][0]}
            </button>
          ))}
        </div>
      </div>
      <div className={styles.reliefFigure}>
        <canvas
          ref={plot}
          tabIndex={0}
          title={tabs[mode][1]}
          aria-label={'立体疆域 · ' + tabs[mode][1]}
          aria-description={aria}
          onPointerDown={(e) => {
            if (e.button !== 0) return
            e.currentTarget.setPointerCapture(e.pointerId)
            controller.current?.input.down(e.nativeEvent.offsetX, e.nativeEvent.offsetY)
          }}
          onPointerMove={(e) => {
            e.currentTarget.style.cursor =
              controller.current?.input.move(e.nativeEvent.offsetX, e.nativeEvent.offsetY) ?? 'grab'
          }}
          onPointerUp={(e) => {
            controller.current?.input.up(e.nativeEvent.offsetX, e.nativeEvent.offsetY)
            e.currentTarget.style.cursor = 'grab'
          }}
          onPointerCancel={(e) => {
            controller.current?.input.cancel()
            e.currentTarget.style.cursor = 'grab'
          }}
          onPointerLeave={(e) => {
            if (e.pointerType !== 'touch') controller.current?.input.leave()
          }}
          onBlur={() => controller.current?.input.leave()}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
              e.preventDefault()
              e.stopPropagation()
              controller.current?.input.step(e.key === 'ArrowRight' ? 1 : -1)
            }
          }}
        />
      </div>
      <div className={styles.elevationKey} hidden={mode !== 'terrain' || !ready}>
        <div style={{ background: 'linear-gradient(90deg,' + ramp + ')' }} />
        {[0, 500, 2000, 4000, 6500].map((z) => (
          <span key={z} style={{ left: percent(z) }}>
            {z === 6500 ? '6500 m' : z}
          </span>
        ))}
      </div>
      <div className={styles.reliefInfo} aria-live="polite">
        {info}
      </div>
      <p ref={text} hidden={mode === 'terrain'}>
        {detail}
      </p>
      <div className={styles.reliefSources} hidden={mode !== 'history' || !hasRecords}>
        {records.map((r, i) => {
          if (!r.source) return null
          const label = (i ? '兵力' : '人口') + '出处 ↗',
            title = label + ' ' + r.source.title
          return (
            <a
              key={i}
              href={r.source.url}
              target="_blank"
              rel="noopener noreferrer"
              title={title}
              aria-label={title}
            >
              {label}
            </a>
          )
        })}
      </div>
    </div>
  )
}
