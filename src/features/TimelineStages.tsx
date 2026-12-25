import { useState } from 'react'
import { compareDate, eras } from '../domain/calendar'
import type { TimelineStage } from '../domain/timeline'
import { Dialog, Icon } from './ui'
import styles from './Timeline.module.css'

function Polities({ stage, compact = false }: { stage: TimelineStage; compact?: boolean }) {
  const { states } = stage
  const shown: TimelineStage['states'] = []
  let length = 0
  for (const state of states) {
    const name = compact && state.name.length > 6 ? state.name.split('（')[0] : state.name
    if (compact && shown.length && (shown.length === 4 || length + name.length > 15)) break
    shown.push({ name, edge: state.edge })
    length += name.length
  }
  return (
    <span className={styles.polities}>
      {shown.map(({ name, edge }, i) => (
        <span key={i}>
          <i style={{ background: edge }} />
          {name}
        </span>
      ))}
      {shown.length < states.length && <small>+{states.length - shown.length}</small>}
    </span>
  )
}

export function StagePreview({
  stage,
  next,
  year,
  x,
}: {
  stage: TimelineStage
  next?: TimelineStage
  year: number
  x: number
}) {
  const { title, era, number, count, years } = stage
  return (
    <div className={styles.stagePreview} role="tooltip" id="stagePreview" style={{ left: x }}>
      <div className={styles.previewTop}>
        <span>
          {era.name} · {compareDate(year)}
        </span>
        <small>
          阶段 {number} / {count}
        </small>
      </div>
      <div className={styles.steps} aria-hidden>
        {Array.from({ length: count }, (_, i) => (
          <i key={i} className={i + 1 === number ? styles.current : i < number ? styles.past : ''} />
        ))}
      </div>
      <div className={styles.stageTitle}>
        <strong>{title}</strong>
        <small>图示 {years}</small>
      </div>
      <Polities stage={stage} compact />
      {next && (
        <div className={styles.nextStage}>
          下一阶段
          <span>
            {compareDate(next.start)} · {next.title}
          </span>
        </div>
      )}
    </div>
  )
}

export function StagePicker({
  stages,
  current,
  select,
  close,
}: {
  stages: TimelineStage[]
  current: TimelineStage
  select: (year: number) => void
  close: () => void
}) {
  const [period, setPeriod] = useState(current.era.i)
  const choices = stages.filter((s) => s.era.i === period)
  return (
    <Dialog title="疆域阶段" close={close}>
      <div className={styles.stageFilter}>
        <select value={period} aria-label="选择时期" onChange={(e) => setPeriod(Number(e.target.value))}>
          {eras.map((era) => (
            <option key={era.i} value={era.i}>
              {era.name}
            </option>
          ))}
        </select>
        <span>{choices.length} 个阶段</span>
      </div>
      <div key={period} className={styles.stageList}>
        {choices.map((s) => (
          <button key={s.start} aria-pressed={s === current} onClick={() => select(s.start)}>
            <span className={styles.stageTitle}>
              <strong>{s.title}</strong>
              <small>{s.years}</small>
              {s === current && <Icon name="check" size={16} />}
            </span>
            <Polities stage={s} />
          </button>
        ))}
      </div>
    </Dialog>
  )
}
