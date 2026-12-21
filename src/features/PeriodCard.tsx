import styles from './PeriodCard.module.css'
import type { Area } from '../domain/history'
import type { City, Phase } from '../domain/types'
import { headingFor, periodAt, range } from '../domain/calendar'
import { periodEmblem, polityEmblem, emblems } from '../domain/emblems'
import { polityColors } from '../domain/colors'
import { css, Emblem, Icon } from './ui'

type Props = {
  year: number
  phase: Phase
  cities: City[]
  areas: Area[]
  hovered: number | null
  active?: number
  folded: boolean
  toggle: () => void
  preview: (id: number | null) => void
  select: (id: number) => void
  open: (name: string) => void
}
export function PeriodCard({
  year,
  phase,
  cities,
  areas,
  hovered,
  active,
  folded,
  toggle,
  preview,
  select,
  open,
}: Props) {
  const heading = headingFor(year),
    era = periodAt(year),
    mark = periodEmblem(year)
  const label = mark + ' · ' + emblems[mark].motif
  const main = areas.filter((a) => a.role !== 'protectorate')
  return (
    <aside
      id="card"
      className={'paper ' + styles.card + (folded ? ' ' + styles.folded : '')}
      style={css({ '--accent': polityColors[mark] })}
    >
      <div className={styles.intro}>
        <img src="assets/peaks.svg" alt="" />
        <button
          id="fold"
          className={styles.fold}
          aria-controls="period-detail"
          aria-expanded={!folded}
          title="收起或展开时代信息"
          aria-label="收起或展开时代信息"
          onClick={toggle}
        >
          <Icon name="up" />
        </button>
        <button
          id="emblem"
          className={styles.emblem}
          aria-haspopup="dialog"
          data-name={mark}
          aria-label={label + '，查看历代徽记'}
          title={label}
          onClick={() => open('历代徽记')}
        >
          <Emblem name={mark} size={54} />
        </button>
        <h1 className={heading.length === 4 ? styles.medium : heading.length > 4 ? styles.long : ''}>
          {heading}
        </h1>
        <div id="years" className={styles.years}>
          {heading === '新朝' ? '9—23年' : heading === '楚汉之争' ? '前206—前202年' : range(era)}
        </div>
      </div>
      <div className={styles.detail} id="period-detail">
        <div id="list" className={styles.list}>
          {main.map((a) => {
            const seat =
              phase.key === 'sanguo'
                ? (
                    {
                      曹魏: '洛阳',
                      蜀汉: '成都',
                      孙吴: year < 229 || year === 265 ? '武昌' : '建业',
                      晋: '洛阳',
                    } as Record<string, string>
                  )[a.name]
                : main.length === 1 && year !== 1949
                  ? cities.find((c) => c.capital)?.name
                  : ''
            const emblem = main.length > 1 && polityEmblem(a.name, era.name)
            return (
              <button
                key={a.id}
                className={styles.row + (hovered === a.id ? ' preview' : '')}
                style={css({ '--accent': a.edge })}
                aria-current={active === a.id || undefined}
                aria-label={seat ? a.name + '，都城' + seat : undefined}
                onPointerEnter={(e) => {
                  if (e.pointerType !== 'touch') preview(a.id)
                }}
                onPointerLeave={() => preview(null)}
                onFocus={(e) => {
                  if (e.currentTarget.matches(':focus-visible')) preview(a.id)
                }}
                onBlur={() => preview(null)}
                onClick={() => select(a.id)}
              >
                <span
                  className={styles.swatch + (emblem ? ' ' + styles.marked : '')}
                  style={css({ '--fill': a.fill })}
                >
                  {emblem && <Emblem name={emblem} size={20} />}
                </span>
                <strong>{a.name}</strong>
                {seat && (
                  <small title="都城">
                    <Icon name="capital" size={16} />
                    {seat}
                  </small>
                )}
                <Icon name="right" size={15} />
              </button>
            )
          })}
        </div>
        <button id="events" className={styles.events} onClick={() => open(era.name + ' · 大事记')}>
          <Icon name="scroll" />
          大事记
          <span>
            <Icon name="right" size={16} />
          </span>
        </button>
      </div>
    </aside>
  )
}
